import { assetUrl } from '../data/loader';
import type { SceneManifest, SceneRecord } from '../data/types';

const TYPE_LABEL: Record<string, string> = {
  webgl: '三维场景',
  '3dgs': '3DGS 实景',
  video: '影像',
  html: '交互长卷',
};

export interface DestinationsHandlers {
  onSelect: (scene: SceneRecord) => void;
  isVisited: (id: string) => boolean;
}

/**
 * 目的地目录：底部抽屉式场景画廊，作为地球之外的第二个发现入口。
 * 主站不依赖它才能工作；它只负责让「有哪些地方可去」一眼可见。
 */
export class Destinations {
  private readonly root = document.getElementById('destinations') as HTMLElement;
  private readonly toggle = document.getElementById('destinations-toggle') as HTMLButtonElement;
  private readonly grid = document.getElementById('destinations-grid') as HTMLElement;
  private readonly summary = document.getElementById('destinations-summary') as HTMLElement;
  private readonly closeBtn = document.getElementById('destinations-close') as HTMLButtonElement;
  private readonly countEl = document.getElementById('destinations-count') as HTMLElement;
  private readonly cards = new Map<string, HTMLButtonElement>();
  private open = false;
  private hideTimer = 0;
  private lastFocused: HTMLElement | null = null;

  constructor(
    private manifest: SceneManifest,
    private handlers: DestinationsHandlers,
  ) {
    this.toggle.addEventListener('click', () => (this.open ? this.hide() : this.show()));
    this.closeBtn.addEventListener('click', () => this.hide());
    this.root.querySelector('[data-close]')?.addEventListener('click', () => this.hide());
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.open) this.hide();
    });
    this.render();
    this.refresh();
  }

  get isOpen(): boolean {
    return this.open;
  }

  show(): void {
    if (this.open) return;
    window.clearTimeout(this.hideTimer);
    this.open = true;
    this.lastFocused = document.activeElement as HTMLElement | null;
    this.root.classList.remove('hidden');
    this.root.classList.remove('open');
    // 强制一帧，让抽屉的位移过渡生效。
    void this.root.offsetHeight;
    this.root.classList.add('open');
    this.toggle.classList.add('active');
    this.toggle.setAttribute('aria-expanded', 'true');
    this.refresh();
    const first = this.grid.querySelector<HTMLButtonElement>('.dest-card');
    window.setTimeout(() => first?.focus({ preventScroll: true }), 180);
  }

  hide(): void {
    if (!this.open) return;
    this.open = false;
    this.root.classList.remove('open');
    this.toggle.classList.remove('active');
    this.toggle.setAttribute('aria-expanded', 'false');
    this.lastFocused?.focus?.({ preventScroll: true });
    window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => {
      this.root.classList.add('hidden');
    }, 320);
  }

  refresh(): void {
    const total = this.manifest.scenes.length;
    const visited = this.manifest.scenes.filter((scene) => this.handlers.isVisited(scene.id)).length;
    this.summary.textContent = `${visited} / ${total} 已云游`;
    this.countEl.textContent = String(total);
    for (const scene of this.manifest.scenes) {
      const card = this.cards.get(scene.id);
      if (!card) continue;
      const isVisited = this.handlers.isVisited(scene.id);
      card.classList.toggle('visited', isVisited);
      const flag = card.querySelector<HTMLElement>('.dest-flag');
      if (flag) flag.textContent = isVisited ? '已云游' : '';
    }
  }

  private render(): void {
    this.grid.textContent = '';
    for (const scene of this.manifest.scenes) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'dest-card';
      card.setAttribute('aria-label', `进入${scene.name.zh}${scene.desc?.zh ? `：${scene.desc.zh}` : ''}`);

      const thumb = document.createElement('span');
      thumb.className = 'dest-thumb';
      if (scene.thumbPath) {
        const img = document.createElement('img');
        img.src = assetUrl(scene.thumbPath);
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.addEventListener('error', () => {
          img.remove();
          thumb.classList.add('fallback');
          thumb.dataset.glyph = scene.name.zh.slice(0, 1);
        });
        thumb.appendChild(img);
      } else {
        thumb.classList.add('fallback');
        thumb.dataset.glyph = scene.name.zh.slice(0, 1);
      }
      const type = document.createElement('span');
      type.className = 'dest-type';
      type.textContent = TYPE_LABEL[scene.type] ?? '场景';
      thumb.appendChild(type);

      const body = document.createElement('span');
      body.className = 'dest-body';
      const name = document.createElement('span');
      name.className = 'dest-name';
      name.textContent = scene.name.zh;
      const meta = document.createElement('span');
      meta.className = 'dest-meta';
      const region = [scene.adminNames.zh[2], scene.adminNames.zh[3]].filter(Boolean).join(' · ');
      meta.textContent = region || scene.name.en;
      const teaser = document.createElement('span');
      teaser.className = 'dest-teaser';
      teaser.textContent = scene.desc?.zh ?? '';
      body.append(name, meta, teaser);

      const flag = document.createElement('span');
      flag.className = 'dest-flag';

      const go = document.createElement('span');
      go.className = 'dest-go';
      go.textContent = '云游 →';

      card.append(thumb, body, flag, go);
      card.addEventListener('click', () => {
        this.hide();
        this.handlers.onSelect(scene);
      });
      this.cards.set(scene.id, card);
      this.grid.appendChild(card);
    }
  }
}
