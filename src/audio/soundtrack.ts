import { planPhrase, PHRASE_BEATS } from './phrases';
import { chordMidi, degreeToMidi, midiToFreq, mulberry32 } from './theory';
import { DEFAULT_THEME, THEMES } from './themes';
import type { Theme, ThemeId } from './types';

export type SoundState = 'off' | 'waiting' | 'on';

const STORAGE_KEY = 'skyroam:v1:sound';
const MASTER_LEVEL = 0.62;
const TICK_MS = 400;
const LOOKAHEAD = 2.6;

type AudioContextCtor = typeof AudioContext;

function audioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const legacy = window as Window & { webkitAudioContext?: AudioContextCtor };
  return window.AudioContext ?? legacy.webkitAudioContext ?? null;
}

function readEnabled(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

function writeEnabled(on: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    /* 隐私模式下只保留内存状态 */
  }
}

/** 温和的房间混响：噪声尾巴做低通，避免高频“沙沙”声。 */
function createImpulse(ctx: AudioContext): AudioBuffer {
  const seconds = 3.2;
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const buffer = ctx.createBuffer(2, length, rate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let smoothed = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      smoothed = smoothed * 0.74 + white * 0.26;
      const decay = Math.pow(1 - i / length, 2.8);
      data[i] = smoothed * decay * (channel === 0 ? 0.5 : 0.46);
    }
  }
  return buffer;
}

function noiseBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let smooth = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    smooth = smooth * 0.965 + white * 0.035;
    data[i] = white * 0.22 + smooth * 1.8;
  }
  return buffer;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * 主站与场景共用的生成式配乐。
 *
 * 不是循环播放的音频文件，而是用 Web Audio 现场合成：
 * 大调五声音阶 + 温暖铺底 + 稀疏拨弦 + 轻钟声，随主题切换配器与和声。
 * 这样没有版权与体积负担，也不会出现循环接缝。
 */
export class Soundtrack {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private wet: GainNode | null = null;
  private player: ThemePlayer | null = null;
  private theme: Theme = THEMES[DEFAULT_THEME];
  private enabled = readEnabled();
  private started = false;
  private unlockBound = false;

  onChange: ((state: SoundState, label: string) => void) | null = null;

  constructor() {
    if (typeof window === 'undefined') return;
    this.bindUnlock();
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  get state(): SoundState {
    if (!this.enabled) return 'off';
    if (this.started && this.ctx?.state === 'running') return 'on';
    return 'waiting';
  }

  get themeLabel(): string {
    return this.theme.label;
  }

  /** 首次手势后自动开启；浏览器不允许无交互自动播放。 */
  private bindUnlock(): void {
    if (this.unlockBound) return;
    this.unlockBound = true;
    const tryStart = (event: Event): void => {
      if (!this.enabled) return;
      // 点在配乐按钮上时交给按钮自己的 click 处理，避免“第一次点是关闭”。
      const target = event.target;
      if (target instanceof Element && target.closest('.sound-toggle')) return;
      if (this.started && this.ctx?.state === 'running') return;
      void this.start();
    };
    window.addEventListener('pointerdown', tryStart, { passive: true });
    window.addEventListener('keydown', tryStart);
  }

  async start(): Promise<void> {
    if (!this.enabled) return;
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
    this.started = true;
    const now = ctx.currentTime;
    const master = this.master;
    if (master) {
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(MASTER_LEVEL, now, 1.4);
    }
    if (!this.player && master && this.wet) {
      this.player = new ThemePlayer(ctx, master, this.wet, this.theme);
      this.player.start();
    }
    this.emit();
  }

  stop(): void {
    this.started = false;
    const ctx = this.ctx;
    if (ctx && this.master) {
      this.master.gain.cancelScheduledValues(ctx.currentTime);
      this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.22);
    }
    const player = this.player;
    this.player = null;
    if (player) {
      window.setTimeout(() => player.dispose(1.4), 700);
    }
    if (ctx) {
      window.setTimeout(() => {
        if (!this.started) void ctx.suspend().catch(() => {});
      }, 1600);
    }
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

  setTheme(next: ThemeId | Theme): void {
    const theme = typeof next === 'string' ? THEMES[next] : next;
    if (!theme || theme.id === this.theme.id) return;
    this.theme = theme;
    if (this.player && this.ctx && this.master && this.wet) {
      this.player.dispose(1.8);
      this.player = new ThemePlayer(this.ctx, this.master, this.wet, theme);
      this.player.start();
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
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -20;
    limiter.knee.value = 24;
    limiter.ratio.value = 3;
    limiter.attack.value = 0.01;
    limiter.release.value = 0.35;
    master.connect(limiter);
    limiter.connect(ctx.destination);
    this.master = master;

    const send = ctx.createGain();
    send.gain.value = 0.32;
    const reverb = ctx.createConvolver();
    reverb.buffer = createImpulse(ctx);
    send.connect(reverb);
    reverb.connect(master);
    this.wet = send;
  }

  private onVisibility = (): void => {
    const ctx = this.ctx;
    if (!ctx) return;
    if (document.visibilityState === 'hidden') {
      if (ctx.state === 'running') void ctx.suspend().catch(() => {});
      return;
    }
    if (this.started && this.enabled) {
      void ctx
        .resume()
        .then(() => this.player?.resync())
        .catch(() => {});
    }
  };

  private emit(): void {
    this.onChange?.(this.state, this.theme.label);
  }
}

/**
 * 单个主题的演奏器：每 8 拍一个乐句，实时调度铺底、拨弦、钟声与空气声。
 * 换主题时旧演奏器淡出、新演奏器淡入，形成交叉淡化。
 */
class ThemePlayer {
  private readonly bus: GainNode;
  private readonly sources = new Set<AudioScheduledSourceNode>();
  private readonly rng: () => number;
  private readonly beatDur: number;
  private readonly phraseDur: number;
  private timer = 0;
  private nextPhraseAt = 0;
  private phraseIndex = 0;
  private disposed = false;

  constructor(
    private readonly ctx: AudioContext,
    destination: AudioNode,
    wet: AudioNode,
    private readonly theme: Theme,
  ) {
    this.bus = ctx.createGain();
    this.bus.gain.value = 0;
    this.bus.connect(destination);
    this.bus.connect(wet);
    this.beatDur = 60 / theme.tempo;
    this.phraseDur = PHRASE_BEATS * this.beatDur;
    this.rng = mulberry32(((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0));
  }

  start(): void {
    const now = this.ctx.currentTime;
    this.bus.gain.setValueAtTime(0, now);
    this.bus.gain.linearRampToValueAtTime(1, now + 2.6);
    this.startAir();
    this.nextPhraseAt = now + 0.35;
    this.tick();
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
  }

  resync(): void {
    this.nextPhraseAt = this.ctx.currentTime + 0.35;
  }

  dispose(fade = 1.2): void {
    if (this.disposed) return;
    this.disposed = true;
    window.clearInterval(this.timer);
    const now = this.ctx.currentTime;
    this.bus.gain.cancelScheduledValues(now);
    this.bus.gain.setTargetAtTime(0, now, Math.max(0.12, fade / 3));
    window.setTimeout(
      () => {
        for (const source of this.sources) {
          try {
            source.stop();
          } catch {
            /* 已经结束的源 */
          }
        }
        this.sources.clear();
        try {
          this.bus.disconnect();
        } catch {
          /* ignore */
        }
      },
      fade * 1000 + 3600,
    );
  }

  private tick(): void {
    if (this.disposed) return;
    const now = this.ctx.currentTime;
    if (this.nextPhraseAt < now - 0.5) this.nextPhraseAt = now + 0.25;
    let guard = 0;
    while (this.nextPhraseAt < now + LOOKAHEAD && guard++ < 6) {
      this.schedulePhrase(this.nextPhraseAt, this.phraseIndex);
      this.nextPhraseAt += this.phraseDur;
      this.phraseIndex++;
    }
  }

  private schedulePhrase(at: number, index: number): void {
    const theme = this.theme;
    const chord = theme.chords[index % theme.chords.length];
    for (const midi of chordMidi(theme.root, chord)) {
      this.pad(midi, at, this.phraseDur + 1.8);
    }

    if (this.rng() < theme.density) {
      const phrase = planPhrase(theme, index, this.rng);
      for (const note of phrase) {
        this.pluck(
          note.midi,
          at + note.beat * this.beatDur,
          note.duration * this.beatDur,
          note.velocity,
        );
      }
    }

    if (this.rng() < theme.bellChance) {
      const degree = index % 3 === 0 ? 10 : 12;
      this.bell(
        degreeToMidi(theme.root, theme.scale, degree),
        at + this.phraseDur * (0.25 + this.rng() * 0.5),
      );
    }

    if (theme.texture === 'water' && this.rng() < 0.55) {
      const beat = this.rng() * (PHRASE_BEATS - 2);
      this.droplet(at + beat * this.beatDur);
      if (this.rng() < 0.4) this.droplet(at + (beat + 1.6) * this.beatDur);
    }
  }

  private pad(midi: number, at: number, duration: number): void {
    const theme = this.theme;
    const freq = midiToFreq(midi);
    const level = 0.02 * theme.padLevel;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = theme.padCutoff;
    filter.Q.value = 0.35;

    const gain = this.ctx.createGain();
    const attack = 2.8;
    const release = 3.4;
    const holdUntil = Math.max(at + attack + 0.4, at + duration - release);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + attack);
    gain.gain.setValueAtTime(level, holdUntil);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);

    const pan = this.ctx.createStereoPanner();
    pan.pan.value = clamp((midi - 62) / 26, -1, 1) * theme.panWidth;

    const main = this.ctx.createOscillator();
    main.type = 'sine';
    main.frequency.value = freq;
    const warm = this.ctx.createOscillator();
    warm.type = 'triangle';
    warm.frequency.value = freq;
    warm.detune.value = 5;
    const warmGain = this.ctx.createGain();
    warmGain.gain.value = 0.38;

    main.connect(filter);
    warm.connect(warmGain);
    warmGain.connect(filter);
    filter.connect(gain);
    gain.connect(pan);
    pan.connect(this.bus);

    this.startSource(main, at, at + duration + 0.1);
    this.startSource(warm, at, at + duration + 0.1);
  }

  private pluck(midi: number, at: number, duration: number, velocity: number): void {
    const theme = this.theme;
    const freq = midiToFreq(midi);
    const level = 0.065 * theme.pluckLevel * velocity;
    const decay = clamp(duration * 1.5, 0.5, 2.8);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = theme.pluckCutoff;
    filter.Q.value = 0.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);

    const pan = this.ctx.createStereoPanner();
    pan.pan.value = clamp((midi - 62) / 20, -1, 1) * theme.panWidth;

    const body = this.ctx.createOscillator();
    body.type = theme.pluckWave;
    body.frequency.setValueAtTime(freq * 1.012, at);
    body.frequency.exponentialRampToValueAtTime(freq, at + 0.11);

    const airy = this.ctx.createOscillator();
    airy.type = 'sine';
    airy.frequency.value = freq * 2.005;
    const airyGain = this.ctx.createGain();
    airyGain.gain.value = 0.22;

    body.connect(filter);
    airy.connect(airyGain);
    airyGain.connect(filter);
    filter.connect(gain);
    gain.connect(pan);
    pan.connect(this.bus);

    this.startSource(body, at, at + decay + 0.05);
    this.startSource(airy, at, at + decay + 0.05);
  }

  private bell(midi: number, at: number): void {
    const theme = this.theme;
    const freq = midiToFreq(midi);
    const level = 0.03 * theme.bellLevel;
    const partials = [
      { ratio: 1, amp: 1, decay: 5.2 },
      { ratio: 2.01, amp: 0.34, decay: 3.9 },
      { ratio: 3.02, amp: 0.17, decay: 3.0 },
      { ratio: 4.18, amp: 0.08, decay: 2.3 },
    ];
    for (const partial of partials) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq * partial.ratio;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(level * partial.amp, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + partial.decay);
      osc.connect(gain);
      gain.connect(this.bus);
      this.startSource(osc, at, at + partial.decay + 0.1);
    }
  }

  private droplet(at: number): void {
    const freq = 720 + this.rng() * 520;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, at);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.56, at + 0.18);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(0.022 * this.theme.airLevel, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.42);
    osc.connect(gain);
    gain.connect(this.bus);
    this.startSource(osc, at, at + 0.5);
  }

  private startAir(): void {
    const theme = this.theme;
    if (theme.airLevel <= 0.01) return;
    const source = this.ctx.createBufferSource();
    source.buffer = noiseBuffer(this.ctx);
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 760 + theme.airLevel * 520;
    filter.Q.value = 0.42;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.007 * theme.airLevel;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.bus);
    source.start();
    lfo.start();
    this.sources.add(source);
    this.sources.add(lfo);
  }

  private startSource(source: AudioScheduledSourceNode, at: number, stopAt: number): void {
    this.sources.add(source);
    source.addEventListener(
      'ended',
      () => {
        this.sources.delete(source);
      },
      { once: true },
    );
    source.start(at);
    source.stop(stopAt);
  }
}
