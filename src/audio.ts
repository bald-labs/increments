/** Every sound is synthesised here; there are no samples. */
type Vowel = [number, number];
const OOH: Vowel = [330, 820];
const AAH: Vowel = [780, 1250];
const YAY: Vowel = [520, 1900];
const AWW: Vowel = [600, 900];

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);
// D dorian, naturally
const TUNE = [62, 0, 65, 67, 69, 0, 67, 65, 64, 0, 60, 64, 62, 0, 57, 0, 62, 64, 65, 67, 69, 72, 71, 67, 69, 0, 0, 67, 65, 64, 62, 0];

export class Sound {
  private ac: AudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private noise!: AudioBuffer;
  private creakGain!: GainNode;
  private creakOsc!: OscillatorNode;
  private grindGain!: GainNode;
  private hushGain!: GainNode;
  private hushOscs: OscillatorNode[] = [];
  private hushFilter!: BiquadFilterNode;
  private levGain!: GainNode;
  private lastCoin = 0;
  private step = 0;
  private nextStep = 0;
  volume = 0.6;
  muted = false;
  /** Set by the stage: what the band is doing. */
  band = { piper: 0, hype: 0, playing: false, act: 1 };

  unlock() {
    if (this.ac) { if (this.ac.state === 'suspended') void this.ac.resume(); return; }
    const AC = window.AudioContext;
    if (!AC) return;
    const ac = new AC();
    this.ac = ac;
    this.master = ac.createGain();
    // Fast limiter, then a fixed ceiling: a trebuchet, a dragon and 170 peasants must not hurt.
    const lim = ac.createDynamicsCompressor();
    lim.threshold.value = -14; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.16; lim.knee.value = 6;
    const ceiling = ac.createGain(); ceiling.gain.value = 0.62;
    this.sfx = ac.createGain(); this.sfx.gain.value = 0.8;
    this.sfx.connect(lim); lim.connect(ceiling); ceiling.connect(this.master); this.master.connect(ac.destination);
    this.applyVolume();
    this.noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // stick-slip creak: slow pulses through two woody resonances
    this.creakOsc = ac.createOscillator(); this.creakOsc.type = 'sawtooth'; this.creakOsc.frequency.value = 18;
    this.creakGain = ac.createGain(); this.creakGain.gain.value = 0;
    for (const [f, q, g] of [[420, 9, 1], [980, 12, 0.6], [1750, 14, 0.25]]) {
      const b = this.filter('bandpass', f, q); const gg = ac.createGain(); gg.gain.value = g;
      this.creakOsc.connect(b); b.connect(gg); gg.connect(this.creakGain);
    }
    this.creakGain.connect(this.sfx); this.creakOsc.start();
    // stone grind
    const n = this.loopNoise(); const lp = this.filter('lowpass', 240, 1);
    this.grindGain = ac.createGain(); this.grindGain.gain.value = 0;
    n.connect(lp); lp.connect(this.grindGain); this.grindGain.connect(this.sfx);
    // the crowd's rising "ooooOOOH"
    this.hushGain = ac.createGain(); this.hushGain.gain.value = 0;
    this.hushFilter = this.filter('bandpass', 360, 3);
    for (let i = 0; i < 6; i++) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 130 + i * 27; o.connect(this.hushFilter); o.start(); this.hushOscs.push(o); }
    this.hushFilter.connect(this.hushGain); this.hushGain.connect(this.sfx);
    // levitation shimmer
    this.levGain = ac.createGain(); this.levGain.gain.value = 0;
    for (const f of [587, 880, 1174, 1318]) { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f; const l = ac.createOscillator(); l.frequency.value = 3 + f / 400; const lg = ac.createGain(); lg.gain.value = 9; l.connect(lg); lg.connect(o.frequency); o.connect(this.levGain); o.start(); l.start(); }
    this.levGain.connect(this.sfx);
    this.nextStep = ac.currentTime + 0.1;
  }

  applyVolume() {
    if (this.ac) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ac.currentTime, 0.02);
  }
  suspend(hidden: boolean) { if (this.ac) void (hidden ? this.ac.suspend() : this.ac.resume()); }

  private filter(type: BiquadFilterType, f: number, q: number) { const b = this.ac!.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  private loopNoise() { const s = this.ac!.createBufferSource(); s.buffer = this.noise; s.loop = true; s.start(0, Math.random()); return s; }
  private env(peak: number, attack: number, dur: number, at = 0) {
    const g = this.ac!.createGain(); const t = this.ac!.currentTime + at;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
    g.connect(this.sfx); return g;
  }
  private tone(type: OscillatorType, f0: number, f1: number, peak: number, attack: number, dur: number, at = 0, dest?: (g: GainNode) => AudioNode) {
    if (!this.ac) return;
    const t = this.ac.currentTime + at; const o = this.ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + attack + dur);
    const g = this.env(peak, attack, dur, at); o.connect(dest ? dest(g) : g); o.start(t); o.stop(t + attack + dur + 0.05);
  }
  private burst(type: BiquadFilterType, f0: number, f1: number, q: number, peak: number, attack: number, dur: number, at = 0) {
    if (!this.ac) return;
    const t = this.ac.currentTime + at; const s = this.ac.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const b = this.filter(type, f0, q); b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + attack + dur);
    s.connect(b); b.connect(this.env(peak, attack, dur, at)); s.start(t, Math.random()); s.stop(t + attack + dur + 0.05);
  }

  /** Called every frame while the blade is under load. */
  strain(s: number, crowd: number, on: boolean) {
    if (!this.ac) return;
    const t = this.ac.currentTime; const k = on ? 1 : 0;
    this.creakOsc.frequency.setTargetAtTime(14 + s * s * 58 + Math.random() * 9, t, 0.03);
    this.creakGain.gain.setTargetAtTime(k * (0.14 + s * 0.5) * (0.55 + Math.random() * 0.45), t, 0.03);
    this.grindGain.gain.setTargetAtTime(k * (0.1 + s * 0.3), t, 0.05);
    this.hushFilter.frequency.setTargetAtTime(320 + s * 420, t, 0.05);
    this.hushOscs.forEach((o, i) => o.frequency.setTargetAtTime((118 + i * 26) * (1 + s * 0.75), t, 0.06));
    this.hushGain.gain.setTargetAtTime(k * s * s * (0.1 + crowd * 0.4), t, on ? 0.06 : 0.03);
  }
  float(on: boolean) { if (this.ac) this.levGain.gain.setTargetAtTime(on ? 0.05 : 0, this.ac.currentTime, 0.15); }

  private voices(v: Vowel, n: number, f0: number, bend: number, peak: number, attack: number, dur: number) {
    if (!this.ac) return;
    const ac = this.ac; const t = ac.currentTime;
    const out = this.env(peak, attack, dur);
    const a = this.filter('bandpass', v[0], 4); const b = this.filter('bandpass', v[1], 6); const bg = ac.createGain(); bg.gain.value = 0.6;
    a.connect(out); b.connect(bg); bg.connect(out);
    for (let i = 0; i < n; i++) {
      const o = ac.createOscillator(); o.type = 'sawtooth'; const f = f0 * (0.6 + Math.random() * 1.2); const late = Math.random() * 0.09;
      o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * bend * (0.92 + Math.random() * 0.16), t + attack + dur);
      const g = ac.createGain(); g.gain.value = 1.1 / Math.sqrt(n); o.connect(g); g.connect(a); g.connect(b); o.start(t + late); o.stop(t + attack + dur + 0.1);
    }
    const s = ac.createBufferSource(); s.buffer = this.noise; s.loop = true; const ng = ac.createGain(); ng.gain.value = 0.22; s.connect(ng); ng.connect(a); ng.connect(b); s.start(t, Math.random()); s.stop(t + attack + dur + 0.1);
  }
  gasp(size: number) { this.burst('bandpass', 700, 2600, 1.6, 0.12 + size * 0.22, 0.13, 0.12); this.voices(OOH, 3 + Math.round(size * 6), 230, 1.35, 0.22 + size * 0.5, 0.07, 0.42); }
  cheer(size: number) { this.voices(YAY, 5 + Math.round(size * 11), 250, 1.25, 0.3 + size * 0.75, 0.05, 0.6 + size * 1.1); if (size > 0.45) { this.voices(AAH, 9, 330, 0.9, 0.6 * size, 0.12, 1.5); this.burst('bandpass', 1500, 1100, 0.7, 0.24 * size, 0.1, 1.6); } }
  aww(size: number) { this.voices(AWW, 3 + Math.round(size * 7), 240, 0.62, 0.26 + size * 0.45, 0.06, 0.6); }

  ring(power: number, combo: number, act: number) {
    const base = (act === 1 ? 640 : 392) * 2 ** (([0, 2, 3, 5, 7, 9, 10, 12, 14][Math.min(combo, 8)]) / 12);
    [1, 2.76, 5.4, 8.93].forEach((r, i) => this.tone('sine', base * r, base * r * 0.997, (0.2 + power * 0.2) / (i + 1), 0.004, (0.8 + power * 1.1) / (1 + i * 0.5)));
    this.burst('bandpass', 2600, 5200, 3, 0.12 + power * 0.2, 0.01, 0.16);
  }
  thunk(power: number) { this.tone('sine', 170 + power * 30, 38, 0.6 + power * 0.4, 0.004, 0.2 + power * 0.32); this.burst('lowpass', 900, 160, 1, 0.4 + power * 0.4, 0.004, 0.14 + power * 0.3); }
  crumble() { for (let i = 0; i < 9; i++) this.burst('lowpass', 500 + Math.random() * 900, 200, 2, 0.3, 0.003, 0.07 + Math.random() * 0.1, i * 0.05 + Math.random() * 0.05); this.tone('sine', 70, 28, 0.8, 0.02, 0.9); }
  spine() { for (let i = 0; i < 7; i++) this.burst('bandpass', 1500 - i * 130, 900, 5, 0.75, 0.001, 0.032, i * 0.045 + (i > 4 ? 0.09 : 0)); this.tone('sawtooth', 320, 760, 0.13, 0.02, 0.26, 0.36); }
  nudge() { this.burst('bandpass', 800, 500, 4, 0.3, 0.004, 0.07); this.tone('triangle', 180, 90, 0.3, 0.003, 0.09); }
  coin() { if (!this.ac) return; const t = this.ac.currentTime; if (t - this.lastCoin < 0.035) return; this.lastCoin = t; const f = 1900 + Math.random() * 900; this.tone('square', f, f, 0.022, 0.001, 0.05); this.tone('sine', f * 1.5, f * 1.5, 0.075, 0.001, 0.17, 0.04); }
  buy() { [0, 1, 2, 3].forEach((i) => this.tone('sine', 1600 + i * 280, 1600 + i * 280, 0.08, 0.001, 0.12, i * 0.05)); this.thunk(0.1); }
  deny() { this.tone('square', 150, 120, 0.09, 0.005, 0.12); this.tone('square', 120, 90, 0.09, 0.005, 0.16, 0.12); }
  tick() { this.tone('triangle', 900, 700, 0.05, 0.001, 0.03); }
  squelch() { this.burst('bandpass', 300, 1500, 7, 0.7, 0.03, 0.2); this.burst('bandpass', 900, 250, 8, 0.6, 0.02, 0.18, 0.2); }
  crunch() { for (let i = 0; i < 4; i++) this.burst('bandpass', 1900, 1100, 2, 0.35, 0.002, 0.05, i * 0.16); }
  glug() { for (let i = 0; i < 5; i++) this.tone('sine', 190 + i * 32, 330 + i * 40, 0.26, 0.02, 0.07, i * 0.13); this.tone('sawtooth', 130, 62, 0.14, 0.03, 0.5, 0.8, (g) => { const f = this.filter('lowpass', 500, 5); f.connect(g); return f; }); }
  honk() { for (const at of [0, 0.17]) this.tone('sawtooth', 430, 330, 0.24, 0.01, 0.12, at, (g) => { const f = this.filter('bandpass', 950, 3); f.connect(g); return f; }); }
  moo(at = 0) { this.tone('sawtooth', 128, 98, 0.34, 0.16, 0.75, at, (g) => { const f = this.filter('lowpass', 520, 4); f.connect(g); return f; }); }
  grunt() { this.tone('sawtooth', 105, 78, 0.34, 0.03, 0.22, 0, (g) => { const f = this.filter('bandpass', 480, 2.4); f.connect(g); return f; }); }
  magic(big: boolean) { const n = big ? 10 : 5; for (let i = 0; i < n; i++) this.tone('sine', midi(74 + [0, 3, 7, 10, 12, 15, 19, 22, 24, 27][i]), midi(74 + [0, 3, 7, 10, 12, 15, 19, 22, 24, 27][i]), 0.09, 0.004, 0.3, i * 0.05); }
  launch() { this.burst('bandpass', 240, 1900, 1.2, 0.7, 0.16, 0.3); this.tone('sawtooth', 62, 190, 0.24, 0.05, 0.22); this.thunk(0.8); this.tone('triangle', 96, 90, 0.4, 0.002, 0.6, 0.18); }
  loaded() { for (let i = 0; i < 4; i++) this.burst('bandpass', 1200, 900, 8, 0.4, 0.001, 0.04, i * 0.07); this.tone('square', 392, 392, 0.05, 0.005, 0.12, 0.3); this.tone('square', 587, 587, 0.05, 0.005, 0.2, 0.42); }
  roar(big: number) { this.burst('lowpass', 900, 200, 1, 0.6 + big * 0.4, 0.08, 0.7); this.tone('sawtooth', 86, 46, 0.4, 0.05, 0.6, 0, (g) => { const f = this.filter('lowpass', 700, 3); f.connect(g); return f; }); this.burst('highpass', 1800, 900, 0.5, 0.15, 0.1, 0.6); }
  drumroll() { for (let i = 0; i < 16; i++) this.burst('bandpass', 320, 240, 1.5, 0.08 + i * 0.018, 0.002, 0.05, i * 0.045); }
  private brass(n: number, at: number, dur: number, peak = 0.1) { for (const d of [0.996, 1.004]) this.tone('sawtooth', midi(n) * d, midi(n) * d, peak, 0.03, dur, at, (g) => { const f = this.filter('lowpass', 1900, 2); f.connect(g); return f; }); }
  fanfare(big: boolean) { const n = big ? [[62, 0, 0.12], [62, 0.15, 0.12], [62, 0.3, 0.12], [69, 0.45, 0.35], [67, 0.85, 0.14], [69, 1.02, 0.14], [74, 1.2, 0.95], [66, 1.2, 0.95], [69, 1.2, 0.95]] : [[62, 0, 0.1], [66, 0.12, 0.1], [69, 0.24, 0.4]]; for (const [m, at, d] of n) this.brass(m, at, d); }
  womp() { [[67, 0], [66, 0.32], [65, 0.64], [64, 0.96]].forEach(([m, at], i) => this.tone('sawtooth', midi(m - 12), midi(m - 12) * (i === 3 ? 0.88 : 0.99), 0.22, 0.03, i === 3 ? 0.95 : 0.24, at, (g) => { const f = this.filter('bandpass', 620, 1.6); f.connect(g); return f; })); }
  page() { this.burst('highpass', 900, 4200, 0.7, 0.3, 0.12, 0.3); this.burst('bandpass', 2600, 700, 1, 0.22, 0.05, 0.22, 0.3); }
  bong() { [110, 164, 219, 331].forEach((f, i) => this.tone('sine', f, f * 0.995, 0.3 / (i + 1), 0.006, 2.2)); }

  /** Lute, tabor and (if you paid for it) bagpipes. */
  music() {
    const ac = this.ac;
    if (!ac || ac.state !== 'running') return;
    if (this.nextStep < ac.currentTime - 0.5) this.nextStep = ac.currentTime + 0.05;
    const { hype, piper, playing, act } = this.band;
    const beat = 60 / (108 + hype * 44) / 2;
    while (this.nextStep < ac.currentTime + 0.12) {
      const at = this.nextStep - ac.currentTime; const i = this.step % 32; const n = TUNE[i];
      if (n) {
        const up = act === 2 ? 0 : 12;
        this.tone('triangle', midi(n + up), midi(n + up) * 0.998, 0.05, 0.004, 0.24, at);
        if (piper && playing) this.tone('sawtooth', midi(n + 12) * 1.012, midi(n + 12), 0.026 * (1 + piper * 0.5), 0.015, beat * 0.9, at, (g) => { const f = this.filter('bandpass', 1500, 1.4); f.connect(g); return f; });
      }
      if (piper && playing && i % 8 === 0) for (const d of [50, 57]) this.tone('sawtooth', midi(d), midi(d), 0.026 * (1 + piper * 0.4), 0.05, beat * 8, at, (g) => { const f = this.filter('bandpass', 760, 1); f.connect(g); return f; });
      if (i % 4 === 0) this.tone('sine', 110, 52, 0.12 + hype * 0.22, 0.003, 0.13, at);
      if (hype > 0.35 && i % 4 === 2) this.burst('bandpass', 900, 600, 2, 0.07 + hype * 0.1, 0.002, 0.06, at);
      if (hype > 0.7 && i % 2 === 1) this.burst('highpass', 5200, 5200, 1, 0.045, 0.001, 0.03, at);
      if (i % 8 === 0) this.tone('triangle', midi(i % 16 ? 45 : 50), midi(i % 16 ? 45 : 50), 0.08, 0.005, 0.5, at);
      this.nextStep += beat; this.step++;
    }
  }
}
