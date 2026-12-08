import { planPhrase, PHRASE_BEATS } from './phrases';
import { chordMidi, degreeToMidi, midiToFreq, mulberry32 } from './theory';
import { DEFAULT_THEME, THEMES } from './themes';
import type { Theme, ThemeId, VoiceId } from './types';

export type SoundState = 'off' | 'waiting' | 'on';

const STORAGE_KEY = 'skyroam:v1:sound';
const MASTER_LEVEL = 0.7;
const TICK_MS = 300;
const LOOKAHEAD = 2.2;
const BEATS_PER_SEGMENT = 4;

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

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** 短而干净的混响：保留一点空间感，但不把音符糊成一片。 */
function createImpulse(ctx: AudioContext): AudioBuffer {
  const seconds = 2.1;
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const buffer = ctx.createBuffer(2, length, rate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let smoothed = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      smoothed = smoothed * 0.7 + white * 0.3;
      const decay = Math.pow(1 - i / length, 3.1);
      data[i] = smoothed * decay * (channel === 0 ? 0.48 : 0.44);
    }
  }
  return buffer;
}

function noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let smooth = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    smooth = smooth * 0.9 + white * 0.1;
    data[i] = white * 0.5 + smooth * 1.2;
  }
  return buffer;
}

/**
 * 主站与场景共用的生成式配乐。
 *
 * 明快向：中高音区、八分音符分解和弦、木琴/卡林巴/古筝/竹笛/钟琴等不同主奏，
 * 大调五声音阶与 I–IV–V 和声，速度 66–96 BPM；混响克制，没有低频 drone。
 * 全部现场合成，不加载音频文件。
 */
export class Soundtrack {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private wet: GainNode | null = null;
  private player: ThemePlayer | null = null;
  private theme: Theme = THEMES[DEFAULT_THEME];
  private enabled = readEnabled();
  private started = false;
  private silent = false;
  private unlockBound = false;

  onChange: ((state: SoundState, label: string) => void) | null = null;

  constructor() {
    if (typeof window === 'undefined') return;
    this.bindUnlock();
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  get state(): SoundState {
    if (!this.enabled || this.silent) return 'off';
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
      if (!this.enabled || this.silent) return;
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
    if (!this.enabled || this.silent) return;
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
      master.gain.setTargetAtTime(MASTER_LEVEL, now, 1.1);
    }
    if (!this.player && master && this.wet) {
      this.player = new ThemePlayer(ctx, master, this.wet, this.theme);
      this.player.start();
    }
    this.emit();
  }

  stop(): void {
    this.silent = false;
    this.started = false;
    const ctx = this.ctx;
    if (ctx && this.master) {
      this.master.gain.cancelScheduledValues(ctx.currentTime);
      this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.18);
    }
    const player = this.player;
    this.player = null;
    if (player) {
      window.setTimeout(() => player.dispose(1.2), 500);
    }
    if (ctx) {
      window.setTimeout(() => {
        if (!this.started) void ctx.suspend().catch(() => {});
      }, 1400);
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

  /**
   * 切换场景主题。传 null 表示该场景自带音频，主站配乐淡出并让位；
   * 返回主站时再传 'home' 淡入。
   */
  setTheme(next: ThemeId | Theme | null): void {
    if (next === null) {
      this.silent = true;
      const ctx = this.ctx;
      const master = this.master;
      if (ctx && master) {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(0, ctx.currentTime, 0.22);
      }
      const player = this.player;
      this.player = null;
      if (player) player.dispose(0.6);
      this.emit();
      return;
    }

    const theme = typeof next === 'string' ? THEMES[next] : next;
    if (!theme) return;
    const wasSilent = this.silent;
    if (theme.id === this.theme.id && !wasSilent) return;
    this.silent = false;
    this.theme = theme;
    this.emit();

    const ctx = this.ctx;
    const master = this.master;
    if (!this.started || !ctx || !master || !this.wet) return;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(MASTER_LEVEL, ctx.currentTime, 0.8);
    if (this.player) this.player.dispose(1.4);
    this.player = new ThemePlayer(ctx, master, this.wet, theme);
    this.player.start();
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
    limiter.threshold.value = -16;
    limiter.knee.value = 20;
    limiter.ratio.value = 2.5;
    limiter.attack.value = 0.008;
    limiter.release.value = 0.3;
    master.connect(limiter);
    limiter.connect(ctx.destination);
    this.master = master;

    const send = ctx.createGain();
    send.gain.value = 1;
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
    if (this.started && this.enabled && !this.silent) {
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
 * 单个主题的演奏器：每 8 拍一个乐句，和声每 4 拍换一次。
 * 分解和弦提供律动，旋律用场景专属音色，轻打击只出现在明快的场景。
 */
class ThemePlayer {
  private readonly bus: GainNode;
  private readonly wetSend: GainNode;
  private readonly sources = new Set<AudioScheduledSourceNode>();
  private readonly rng: () => number;
  private readonly beatDur: number;
  private readonly segmentDur: number;
  private readonly phraseDur: number;
  private shakerBuffer: AudioBuffer | null = null;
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
    this.wetSend = ctx.createGain();
    this.wetSend.gain.value = theme.reverb;
    this.bus.connect(this.wetSend);
    this.wetSend.connect(wet);
    this.beatDur = 60 / theme.tempo;
    this.segmentDur = BEATS_PER_SEGMENT * this.beatDur;
    this.phraseDur = PHRASE_BEATS * this.beatDur;
    this.rng = mulberry32(((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0));
  }

  start(): void {
    const now = this.ctx.currentTime;
    this.bus.gain.setValueAtTime(0, now);
    this.bus.gain.linearRampToValueAtTime(1, now + 1.6);
    this.startAir();
    this.nextPhraseAt = now + 0.25;
    this.tick();
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
  }

  resync(): void {
    this.nextPhraseAt = this.ctx.currentTime + 0.25;
  }

  dispose(fade = 1.0): void {
    if (this.disposed) return;
    this.disposed = true;
    window.clearInterval(this.timer);
    const now = this.ctx.currentTime;
    this.bus.gain.cancelScheduledValues(now);
    this.bus.gain.setTargetAtTime(0, now, Math.max(0.1, fade / 3));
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
          this.wetSend.disconnect();
        } catch {
          /* ignore */
        }
      },
      fade * 1000 + 3200,
    );
  }

  private tick(): void {
    if (this.disposed) return;
    const now = this.ctx.currentTime;
    if (this.nextPhraseAt < now - 0.5) this.nextPhraseAt = now + 0.2;
    let guard = 0;
    while (this.nextPhraseAt < now + LOOKAHEAD && guard++ < 6) {
      this.schedulePhrase(this.nextPhraseAt, this.phraseIndex);
      this.nextPhraseAt += this.phraseDur;
      this.phraseIndex++;
    }
  }

  private schedulePhrase(at: number, index: number): void {
    const theme = this.theme;
    for (let segment = 0; segment < 2; segment++) {
      const chord = theme.chords[(index * 2 + segment) % theme.chords.length];
      this.scheduleSegment(chord, at + segment * this.segmentDur, index * 2 + segment);
    }

    if (this.rng() < theme.density) {
      const phrase = planPhrase(theme, index, this.rng);
      for (const note of phrase) {
        this.voice(
          theme.voice,
          note.midi,
          at + note.beat * this.beatDur,
          note.duration * this.beatDur,
          note.velocity,
        );
      }
    }

    if (this.rng() < theme.bellChance) {
      const degree = index % 3 === 0 ? 10 : 12;
      this.voice(
        'bell',
        degreeToMidi(theme.root, theme.scale, degree),
        at + this.phraseDur * (0.3 + this.rng() * 0.4),
        1,
        0.7,
      );
    }

    if (theme.waterDrops && this.rng() < 0.55) {
      const beat = this.rng() * (PHRASE_BEATS - 2);
      this.droplet(at + beat * this.beatDur);
      if (this.rng() < 0.35) this.droplet(at + (beat + 1.6) * this.beatDur);
    }
  }

  private scheduleSegment(chord: { root: number }, at: number, chordIndex: number): void {
    const theme = this.theme;
    const tones = chordMidi(theme.root, chord);
    const high = tones.map((midi) => midi + 12);

    if (theme.backing === 'pad' || theme.backing === 'both') {
      this.pad(tones, at, this.segmentDur + 0.5);
    }
    if (theme.backing === 'arp-up' || theme.backing === 'arp-flow') {
      this.arpeggio(high, at, theme.backing);
    }
    if (theme.backing === 'both') {
      this.arpeggio(high, at, chordIndex % 2 === 0 ? 'arp-up' : 'arp-flow');
    }
    if (theme.backing === 'stabs') {
      this.stabs(high, at);
    }

    if (theme.pulse === 'shaker') {
      for (const beat of [0.5, 1.5, 2.5, 3.5]) {
        this.shaker(at + beat * this.beatDur);
      }
    } else if (theme.pulse === 'wood') {
      for (const beat of [1, 3]) {
        this.wood(at + beat * this.beatDur);
      }
    }
  }

  private arpeggio(tones: number[], at: number, mode: 'arp-up' | 'arp-flow'): void {
    const pattern =
      mode === 'arp-flow' ? [0, 2, 1, 3, 2, 3, 1, 2] : [0, 1, 2, 3, 2, 1, 2, 3];
    const level = 0.42 * this.theme.arpLevel;
    if (level <= 0) return;
    for (let i = 0; i < pattern.length; i++) {
      this.voice(
        this.theme.arpVoice,
        tones[pattern[i] % tones.length],
        at + i * 0.5 * this.beatDur,
        0.5 * this.beatDur,
        level,
      );
    }
  }

  private stabs(tones: number[], at: number): void {
    const level = 0.3 + 0.3 * this.theme.arpLevel;
    for (const beat of [0, 2]) {
      for (let i = 0; i < Math.min(3, tones.length); i++) {
        this.voice(
          this.theme.arpVoice,
          tones[i],
          at + beat * this.beatDur,
          0.4 * this.beatDur,
          level,
        );
      }
    }
  }

  private voice(
    id: VoiceId,
    midi: number,
    at: number,
    duration: number,
    velocity: number,
  ): void {
    const level = clamp(velocity, 0.05, 1);
    switch (id) {
      case 'kalimba':
        this.kalimba(midi, at, duration, level);
        break;
      case 'guzheng':
        this.guzheng(midi, at, duration, level);
        break;
      case 'marimba':
        this.marimba(midi, at, duration, level);
        break;
      case 'flute':
        this.flute(midi, at, duration, level);
        break;
      case 'bell':
        this.bell(midi, at, level);
        break;
    }
  }

  /** 卡林巴：明亮的金属簧片声，短促、颗粒感强。 */
  private kalimba(midi: number, at: number, duration: number, velocity: number): void {
    const freq = midiToFreq(midi);
    const level = 0.072 * velocity;
    const decay = clamp(duration * 1.6, 0.45, 1.3);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 6200;
    filter.Q.value = 0.4;
    const gain = this.envelope(at, level, 0.004, decay);
    const pan = this.panner(midi);
    const partials = [
      { ratio: 1, amp: 1 },
      { ratio: 3.0, amp: 0.17 },
    ];
    for (const partial of partials) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq * partial.ratio;
      const amp = this.ctx.createGain();
      amp.gain.value = partial.amp;
      osc.connect(amp);
      amp.connect(filter);
      this.startSource(osc, at, at + decay + 0.05);
    }
    filter.connect(gain);
    gain.connect(pan);
    pan.connect(this.bus);
  }

  /** 古筝：带轻微推弦的拨弦，音头更宽。 */
  private guzheng(midi: number, at: number, duration: number, velocity: number): void {
    const freq = midiToFreq(midi);
    const level = 0.075 * velocity;
    const decay = clamp(duration * 1.7, 0.6, 1.6);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 4600;
    filter.Q.value = 0.5;
    const gain = this.envelope(at, level, 0.005, decay);
    const pan = this.panner(midi);

    const body = this.ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(freq * 1.014, at);
    body.frequency.exponentialRampToValueAtTime(freq, at + 0.12);
    const overtone = this.ctx.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.value = freq * 2;
    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.value = 0.2;

    body.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(gain);
    gain.connect(pan);
    pan.connect(this.bus);
    this.startSource(body, at, at + decay + 0.05);
    this.startSource(overtone, at, at + decay + 0.05);
  }

  /** 木琴：温暖的木头敲击，衰减快。 */
  private marimba(midi: number, at: number, duration: number, velocity: number): void {
    const freq = midiToFreq(midi);
    const level = 0.078 * velocity;
    const decay = clamp(duration * 1.2, 0.35, 0.9);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 3800;
    const gain = this.envelope(at, level, 0.004, decay);
    const pan = this.panner(midi);

    const body = this.ctx.createOscillator();
    body.type = 'sine';
    body.frequency.value = freq;
    const overtone = this.ctx.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.value = freq * 4.01;
    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.value = 0.11;

    body.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(gain);
    gain.connect(pan);
    pan.connect(this.bus);
    this.startSource(body, at, at + decay + 0.05);
    this.startSource(overtone, at, at + decay * 0.6);
  }

  /** 竹笛：柔和的持续音，带一点颤音。 */
  private flute(midi: number, at: number, duration: number, velocity: number): void {
    const freq = midiToFreq(midi);
    const level = 0.05 * velocity;
    const hold = Math.max(0.12, duration - 0.18);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 3200;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.1);
    gain.gain.setValueAtTime(level, at + hold);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(0.25, duration));
    const pan = this.panner(midi);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const vibrato = this.ctx.createOscillator();
    vibrato.frequency.value = 5.2;
    const vibratoGain = this.ctx.createGain();
    vibratoGain.gain.value = 4;
    vibrato.connect(vibratoGain);
    vibratoGain.connect(osc.detune);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(pan);
    pan.connect(this.bus);
    this.startSource(osc, at, at + Math.max(0.3, duration) + 0.05);
    this.startSource(vibrato, at, at + Math.max(0.3, duration) + 0.05);
  }

  /** 钟琴：只取整数倍泛音，明亮而不阴森。 */
  private bell(midi: number, at: number, velocity: number): void {
    const freq = midiToFreq(midi);
    const level = 0.03 * velocity;
    const partials = [
      { ratio: 1, amp: 1, decay: 3.2 },
      { ratio: 2, amp: 0.32, decay: 2.5 },
      { ratio: 3, amp: 0.14, decay: 2.0 },
      { ratio: 4, amp: 0.06, decay: 1.6 },
    ];
    for (const partial of partials) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq * partial.ratio;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(level * partial.amp, at + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + partial.decay);
      osc.connect(gain);
      gain.connect(this.bus);
      this.startSource(osc, at, at + partial.decay + 0.05);
    }
  }

  /** 温暖的铺底：短起音、短释放，只做和声垫子，不做长音 drone。 */
  private pad(tones: number[], at: number, duration: number): void {
    const theme = this.theme;
    const level = 0.011 * theme.padLevel;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = theme.padCutoff;
    filter.Q.value = 0.3;
    for (const midi of tones) {
      const freq = midiToFreq(midi);
      const gain = this.ctx.createGain();
      const attack = 0.55;
      const release = 1.3;
      const holdUntil = Math.max(at + attack + 0.2, at + duration - release);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(level, at + attack);
      gain.gain.setValueAtTime(level, holdUntil);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
      const pan = this.panner(midi);

      const warm = this.ctx.createOscillator();
      warm.type = 'triangle';
      warm.frequency.value = freq;
      const body = this.ctx.createOscillator();
      body.type = 'sine';
      body.frequency.value = freq;
      body.detune.value = 4;
      const warmGain = this.ctx.createGain();
      warmGain.gain.value = 0.3;

      warm.connect(filter);
      body.connect(warmGain);
      warmGain.connect(filter);
      filter.connect(gain);
      gain.connect(pan);
      pan.connect(this.bus);
      this.startSource(warm, at, at + duration + 0.05);
      this.startSource(body, at, at + duration + 0.05);
    }
  }

  private shaker(at: number): void {
    if (!this.shakerBuffer) this.shakerBuffer = noiseBuffer(this.ctx, 0.08);
    const source = this.ctx.createBufferSource();
    source.buffer = this.shakerBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 4200;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.006, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.06);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.bus);
    this.startSource(source, at, at + 0.08);
  }

  private wood(at: number): void {
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1250, at);
    osc.frequency.exponentialRampToValueAtTime(720, at + 0.05);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.011, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
    osc.connect(gain);
    gain.connect(this.bus);
    this.startSource(osc, at, at + 0.12);
  }

  private droplet(at: number): void {
    const freq = 900 + this.rng() * 420;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, at);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.6, at + 0.16);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(0.012, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.38);
    osc.connect(gain);
    gain.connect(this.bus);
    this.startSource(osc, at, at + 0.45);
  }

  private startAir(): void {
    const theme = this.theme;
    if (theme.airLevel <= 0.01) return;
    const source = this.ctx.createBufferSource();
    source.buffer = noiseBuffer(this.ctx, 3);
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2600 + theme.airLevel * 700;
    filter.Q.value = 0.35;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.0022 * theme.airLevel;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 160;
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

  private envelope(
    at: number,
    level: number,
    attack: number,
    decay: number,
  ): GainNode {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(level, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    return gain;
  }

  private panner(midi: number): AudioNode {
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = clamp((midi - 70) / 22, -1, 1) * this.theme.panWidth;
    return pan;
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
