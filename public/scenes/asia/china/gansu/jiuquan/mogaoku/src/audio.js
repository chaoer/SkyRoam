// WebAudio 现场合成：风、持续低音、五声音阶拨弦、磬
export class Soundscape {
  constructor() {
    this.ctx = null;
    this.on = false;
    this.master = null;
    this.bus = null;
    this.windGain = null;
    this.droneGain = null;
    this.lastPluck = 0;
    this.lastBell = 0;
    this.notes = [50, 54, 57, 59, 62, 64, 66, 69, 71, 74];
  }

  async start() {
    if (!this.ctx) this.init();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.on = true;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(.6, this.ctx.currentTime + 1.2);
    this.windGain.gain.linearRampToValueAtTime(.055, this.ctx.currentTime + 2);
    this.droneGain.gain.linearRampToValueAtTime(.05, this.ctx.currentTime + 2.5);
    return true;
  }

  async stop() {
    this.on = false;
    if (this.master) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.linearRampToValueAtTime(0, this.ctx.currentTime + .5);
    }
  }

  init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    const comp = this.ctx.createDynamicsCompressor();
    this.master.connect(comp);
    comp.connect(this.ctx.destination);
    // 简易混响
    const conv = this.ctx.createConvolver();
    const len = this.ctx.sampleRate * 2.6;
    const imp = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = imp.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * .6;
      }
    }
    conv.buffer = imp;
    this.bus = this.ctx.createGain();
    this.bus.gain.value = .5;
    this.bus.connect(conv);
    conv.connect(this.master);

    // 风
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 4, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < data.length; i++) {
      const w = Math.random() * 2 - 1;
      lp = lp * .985 + w * .015;
      data[i] = w * .4 + lp * 3.2;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = .55;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = .07;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 220;
    lfo.connect(lfoGain); lfoGain.connect(bp.frequency);
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;
    src.connect(bp); bp.connect(this.windGain); this.windGain.connect(this.bus);
    src.start(); lfo.start();

    // 持续低音
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0;
    const dlp = this.ctx.createBiquadFilter();
    dlp.type = 'lowpass'; dlp.frequency.value = 260;
    this.droneGain.connect(dlp); dlp.connect(this.bus);
    const freqs = [55, 82.5, 110.2];
    freqs.forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = i === 1 ? 'triangle' : 'sine';
      o.frequency.value = f;
      o.detune.value = i === 2 ? 7 : -4;
      const g = this.ctx.createGain();
      g.gain.value = i === 0 ? .5 : .18;
      o.connect(g); g.connect(this.droneGain);
      o.start();
    });
  }

  pluck(midi, when = 0) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime + when;
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    const o2 = this.ctx.createOscillator();
    o2.type = 'sine'; o2.frequency.value = f * 2.01;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(.09, t + .01);
    g.gain.exponentialRampToValueAtTime(.0001, t + 1.6);
    const g2 = this.ctx.createGain(); g2.gain.value = .3;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.bus);
    o.start(t); o2.start(t); o.stop(t + 1.7); o2.stop(t + 1.7);
  }

  bell(freq = 220, when = 0) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime + when;
    const partials = [1, 2.76, 5.4, 8.93];
    partials.forEach((p, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'sine'; o.frequency.value = freq * p;
      const g = this.ctx.createGain();
      const amp = [.08, .035, .02, .012][i];
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(amp, t + .008);
      g.gain.exponentialRampToValueAtTime(.0001, t + 4.5 - i * .6);
      o.connect(g); g.connect(this.bus);
      o.start(t); o.stop(t + 5);
    });
  }

  update(dt, playing) {
    if (!this.on || !playing) return;
    this.lastPluck += dt;
    if (this.lastPluck > 2.2 + Math.random() * 2.6) {
      this.lastPluck = 0;
      const n = this.notes[Math.floor(Math.random() * this.notes.length)];
      this.pluck(n, 0);
      if (Math.random() < .3) this.pluck(n + 7, .18);
    }
  }
}
