export type SoundState = 'off' | 'waiting' | 'on';

const STORAGE_KEY = 'skyroam:v1:wind';
/** 与西湖场景一致的风声电平与低通截止。 */
const WIND_LEVEL = 0.045;
const WIND_CUTOFF = 340;

type AudioContextCtor = typeof AudioContext;

function audioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const legacy = window as Window & { webkitAudioContext?: AudioContextCtor };
  return window.AudioContext ?? legacy.webkitAudioContext ?? null;
}

function readEnabled(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

function writeEnabled(on: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    /* 隐私模式下只保留内存状态 */
  }
}

/** 这些场景已经自带环境音，主站风声让位，避免两层声音叠加。 */
export const SCENES_WITH_OWN_AUDIO: ReadonlySet<string> = new Set([
  'west-lake',
  'qingming-bianjing',
  'mogaoku',
]);

export function hasOwnAudio(sceneId: string): boolean {
  return SCENES_WITH_OWN_AUDIO.has(sceneId);
}

/**
 * 主站与场景共用的环境声。
 *
 * 直接复用西湖场景里的风声做法：2 秒白噪声循环 → 340Hz 低通 → 极低音量淡入。
 * 不做旋律、和声或钟声，只留一层安静的风。
 */
export class Soundtrack {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private source: AudioBufferSourceNode | null = null;
  private enabled = readEnabled();
  private started = false;
  private sceneSilent = false;
  private unlockBound = false;

  onChange: ((state: SoundState) => void) | null = null;

  constructor() {
    if (typeof window === 'undefined') return;
    this.bindUnlock();
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  get state(): SoundState {
    if (!this.enabled || this.sceneSilent) return 'off';
    if (this.started && this.ctx?.state === 'running') return 'on';
    return 'waiting';
  }

  /** 默认关闭；用户打开开关后，首次手势用来解锁音频上下文。 */
  private bindUnlock(): void {
    if (this.unlockBound) return;
    this.unlockBound = true;
    const tryStart = (event: Event): void => {
      if (!this.enabled || this.sceneSilent) return;
      // 点在声音按钮上时交给按钮自己的 click 处理，避免“第一次点是关闭”。
      const target = event.target;
      if (target instanceof Element && target.closest('.sound-toggle')) return;
      if (this.started && this.ctx?.state === 'running') return;
      void this.start();
    };
    window.addEventListener('pointerdown', tryStart, { passive: true });
    window.addEventListener('keydown', tryStart);
  }

  async start(): Promise<void> {
    if (!this.enabled || this.sceneSilent) return;
    if (!this.ctx) this.init();
    const ctx = this.ctx;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        this.emit();
        return;
      }
    }
    if (ctx.state !== 'running') {
      this.emit();
      return;
    }
    if (!this.source) this.createSource();
    this.started = true;
    this.fadeTo(WIND_LEVEL, 1.5);
    this.emit();
  }

  stop(): void {
    this.started = false;
    this.sceneSilent = false;
    this.fadeTo(0, 0.3);
    const ctx = this.ctx;
    const source = this.source;
    window.setTimeout(() => {
      if (this.started || !ctx) return;
      try {
        source?.stop();
      } catch {
        /* 已经停止 */
      }
      if (this.source === source) this.source = null;
      void ctx.suspend().catch(() => {});
    }, 900);
    this.emit();
  }

  /** 返回切换后的开关状态。 */
  toggle(): boolean {
    this.enabled = !this.enabled;
    writeEnabled(this.enabled);
    if (this.enabled) {
      void this.start();
    } else {
      this.stop();
    }
    return this.enabled;
  }

  /** 场景自带声音时让位；返回主站时恢复。 */
  setSceneSilent(silent: boolean): void {
    if (this.sceneSilent === silent) return;
    this.sceneSilent = silent;
    if (silent) {
      this.fadeTo(0, 0.25);
    } else if (this.started && this.enabled) {
      if (this.ctx?.state === 'suspended') void this.ctx.resume().catch(() => {});
      this.fadeTo(WIND_LEVEL, 0.8);
    }
    this.emit();
  }

  private init(): void {
    const AC = audioContextCtor();
    if (!AC) return;
    let ctx: AudioContext;
    try {
      ctx = new AC({ latencyHint: 'playback' });
    } catch {
      ctx = new AC();
    }
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.master = master;
    this.createSource();
  }

  /** 与西湖场景相同的风声：白噪声循环 + 340Hz 低通。 */
  private createSource(): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || this.source) return;

    const length = Math.floor(ctx.sampleRate * 2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = WIND_CUTOFF;
    source.connect(filter);
    filter.connect(master);
    source.start();
    this.source = source;
  }

  private fadeTo(level: number, seconds: number): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(level, ctx.currentTime, Math.max(0.05, seconds / 3));
  }

  private onVisibility = (): void => {
    const ctx = this.ctx;
    if (!ctx) return;
    if (document.visibilityState === 'hidden') {
      if (ctx.state === 'running') void ctx.suspend().catch(() => {});
      return;
    }
    if (this.started && this.enabled) {
      void ctx.resume().catch(() => {});
    }
  };

  private emit(): void {
    this.onChange?.(this.state);
  }
}
