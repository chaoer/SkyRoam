import type * as THREE from 'three';
import { TIMING } from '../config';
import type { CameraRig } from '../globe/camera';
import type { Stage } from '../core/stage';
import { assetUrl } from '../data/loader';
import type { SceneRecord } from '../data/types';
import type { Warp } from '../transition/warp';

interface PortalDeps {
  stage: Stage;
  rig: CameraRig;
  warp: Warp;
  onOpened?: (scene: SceneRecord) => void;
  onClosed?: (scene: SceneRecord) => void;
}

/** 单 iframe 复用 + 宿主 overlay 控件 + postMessage 协议。 */
export class Portal {
  private readonly root = document.getElementById('portal') as HTMLDivElement;
  private readonly iframe = document.getElementById('scene-frame') as HTMLIFrameElement;
  private readonly titleEl = document.getElementById('portal-title') as HTMLDivElement;
  private readonly loadingEl = document.getElementById('portal-loading') as HTMLDivElement;
  private readonly loadingText = document.getElementById(
    'portal-loading-text',
  ) as HTMLSpanElement;
  private readonly errorEl = document.getElementById('portal-error') as HTMLDivElement;
  private readonly backBtn = document.getElementById('portal-back') as HTMLButtonElement;
  private readonly backErrBtn = document.getElementById('portal-back-error') as HTMLButtonElement;
  private readonly retryBtn = document.getElementById('portal-retry') as HTMLButtonElement;

  private current: SceneRecord | null = null;
  private savedPose: THREE.Vector3 | null = null;
  private lastFocused: HTMLElement | null = null;
  private epoch = 0;
  private frameLoaded = false;
  private readyTimer = 0;
  private readyFallbackTimer = 0;
  private readonly reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private deps: PortalDeps) {
    this.backBtn.addEventListener('click', () => this.close());
    this.backErrBtn.addEventListener('click', () => this.close());
    this.retryBtn.addEventListener('click', () => this.reload());
    window.addEventListener('message', this.onMessage);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('popstate', this.onHistory);
    window.addEventListener('hashchange', this.onHistory);
  }

  get isOpen(): boolean {
    return this.current !== null;
  }

  get currentScene(): SceneRecord | null {
    return this.current;
  }

  async open(
    scene: SceneRecord,
    options: { pushHistory?: boolean; restorePose?: THREE.Vector3 } = {},
  ): Promise<void> {
    if (this.current) return;
    const epoch = ++this.epoch;
    this.current = scene;
    this.frameLoaded = false;
    this.savedPose = options.restorePose
      ? options.restorePose.clone()
      : this.deps.stage.camera.position.clone();
    this.lastFocused = document.activeElement as HTMLElement | null;

    this.deps.stage.pause();
    this.root.classList.remove('hidden');
    this.root.classList.remove('visible');
    this.errorEl.classList.add('hidden');
    this.loadingEl.classList.remove('hidden');
    this.loadingText.textContent = '正在穿越…';
    this.titleEl.textContent = `${scene.name.zh} · ${scene.adminNames.zh[1] ?? ''}`;
    this.iframe.title = scene.name.zh;

    const frameUrl = scene.embed?.origin ? scene.entry : assetUrl(scene.entryPath);
    if (!scene.embed?.origin) {
      let available = false;
      try {
        const probe = await fetch(frameUrl, { method: 'HEAD', cache: 'no-store' });
        available = probe.ok;
      } catch {
        available = false;
      }
      if (!available) {
        this.loadingEl.classList.add('hidden');
        this.errorEl.classList.remove('hidden');
        throw new Error(`场景入口不可用：${scene.entryPath}`);
      }
    }

    this.bindFrameEvents();
    this.iframe.src = frameUrl;
    this.startTimers();

    if (options.pushHistory) {
      const hash = `#/scene/${scene.id}`;
      if (window.location.hash !== hash) {
        window.history.pushState({ skyroam: scene.id }, '', hash);
      }
    }

    await this.deps.warp.play('in', this.reduceMotion ? 220 : TIMING.warpIn);
    this.deps.warp.clear();
    if (epoch !== this.epoch) return;
    this.root.classList.add('visible');
    this.focusFrame();
    this.deps.onOpened?.(scene);
  }

  close(options: { fromHistory?: boolean } = {}): void {
    const scene = this.current;
    if (!scene) return;
    const epoch = ++this.epoch;
    this.current = null;
    this.clearTimers();
    void this.finishClose(scene, epoch, options.fromHistory ?? false);
  }

  private async finishClose(
    scene: SceneRecord,
    epoch: number,
    fromHistory: boolean,
  ): Promise<void> {
    await this.deps.warp.play('out', this.reduceMotion ? 200 : TIMING.warpOut);
    this.deps.warp.clear();
    if (epoch !== this.epoch) return;

    this.root.classList.remove('visible');
    this.root.classList.add('hidden');
    this.loadingEl.classList.add('hidden');
    this.errorEl.classList.add('hidden');
    this.iframe.src = 'about:blank';

    this.deps.stage.resume();
    if (this.savedPose) this.deps.rig.setPose(this.savedPose);
    if (!fromHistory && window.location.hash.startsWith('#/scene/')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    this.deps.onClosed?.(scene);
    this.lastFocused?.focus?.();
  }

  private reload(): void {
    if (!this.current) return;
    this.errorEl.classList.add('hidden');
    this.loadingEl.classList.remove('hidden');
    this.loadingText.textContent = '正在重新加载…';
    this.frameLoaded = false;
    this.startTimers();
    const base = this.current.embed?.origin ? this.current.entry : assetUrl(this.current.entryPath);
    const sep = base.includes('?') ? '&' : '?';
    this.bindFrameEvents();
    this.iframe.src = `${base}${sep}retry=${Date.now()}`;
  }

  private bindFrameEvents(): void {
    this.iframe.onload = () => {
      if (!this.current) return;
      this.frameLoaded = true;
      // 场景首帧可能仍在计算/编译，等待 ready；progress 会续期，旧场景 6 秒后回退。
      this.scheduleReadyFallback();
    };
  }

  private scheduleReadyFallback(): void {
    window.clearTimeout(this.readyFallbackTimer);
    this.readyFallbackTimer = window.setTimeout(() => {
      if (this.current) this.hideLoading();
    }, 6000);
  }

  private startTimers(): void {
    this.clearTimers();
    this.readyTimer = window.setTimeout(() => {
      if (!this.current || this.frameLoaded) return;
      if (!this.loadingEl.classList.contains('hidden')) {
        this.loadingEl.classList.add('hidden');
        this.errorEl.classList.remove('hidden');
      }
    }, 15000);
  }

  private clearTimers(): void {
    window.clearTimeout(this.readyTimer);
    window.clearTimeout(this.readyFallbackTimer);
  }

  private hideLoading(): void {
    window.clearTimeout(this.readyFallbackTimer);
    this.loadingEl.classList.add('hidden');
    this.errorEl.classList.add('hidden');
  }

  private focusFrame(): void {
    try {
      this.iframe.focus();
    } catch {
      /* ignore */
    }
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && this.current) this.close();
  };

  private onMessage = (event: MessageEvent): void => {
    if (!this.current || event.source !== this.iframe.contentWindow) return;
    const data = event.data as { skyroam?: string; id?: string; label?: string } | null;
    if (!data || typeof data !== 'object') return;
    if (data.skyroam === 'ready') {
      this.frameLoaded = true;
      window.clearTimeout(this.readyFallbackTimer);
      this.hideLoading();
    }
    if (data.skyroam === 'progress' && typeof data.label === 'string') {
      this.loadingText.textContent = data.label;
      if (!this.loadingEl.classList.contains('hidden')) this.scheduleReadyFallback();
    }
    if (data.skyroam === 'exit') this.close();
  };

  private onHistory = (): void => {
    if (!this.current) return;
    const expected = `#/scene/${this.current.id}`;
    if (window.location.hash !== expected) this.close({ fromHistory: true });
  };
}
