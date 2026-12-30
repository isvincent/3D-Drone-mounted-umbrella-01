// Tone.js 音訊：雨、風、旋翼、雷與介面音效（全部即時合成，無音檔）
const T = () => window.Tone;
export class Sound {
  constructor() { this.on = false; this.ready = false; }
  async start() {
    if (this.ready || !T()) return; const t = T();
    try {
      await t.start(); this.master = new t.Gain(.8).toDestination();
      this.duck = new t.Gain(1).connect(this.master);
      const noise = (type, f, ft) => { const n = new t.Noise(type).start(), fl = new t.Filter(f, ft), g = new t.Gain(0); n.chain(fl, g, this.duck); return { g, fl }; };
      this.rain = noise('pink', 5200, 'lowpass'); this.hiss = noise('white', 3800, 'highpass'); this.wind = noise('brown', 420, 'bandpass'); this.air = noise('pink', 900, 'bandpass'); this.city = noise('brown', 160, 'lowpass'); this.pat = noise('pink', 1500, 'bandpass');
      this.rot = new t.Oscillator(170, 'sawtooth').start(); this.rot2 = new t.Oscillator(256, 'triangle').start(); this.rf = new t.Filter(620, 'lowpass'); this.rg = new t.Gain(0); this.rot.connect(this.rf); this.rot2.connect(this.rf); this.rf.chain(this.rg, this.duck);
      this.rev = new t.Reverb({ decay: 2.4, wet: .3 }).connect(this.master);
      this.syn = new t.PolySynth(t.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: .005, decay: .22, sustain: .05, release: .5 }, volume: -15 }).connect(this.rev); this.syn.maxPolyphony = 64;
      this.mem = new t.MembraneSynth({ volume: -10, envelope: { decay: 1.6 } }).connect(this.rev); this.thN = new t.NoiseSynth({ noise: { type: 'brown' }, envelope: { attack: .06, decay: 2.8, sustain: 0 }, volume: 0 }).connect(this.rev);
      this.click = new t.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: .001, decay: .05, sustain: 0 }, volume: -20 }).connect(this.master);
      this.whoosh = new t.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: .12, decay: .5, sustain: 0 }, volume: -14 }).connect(this.rev);
      this.ready = true; this.on = true;
    } catch (e) { console.warn('音效無法啟動', e); }
  }
  toggle(v = !this.on) { this.on = v; if (this.ready) this.master.gain.rampTo(v ? .8 : 0, .2); return v; }
  speaking(v) { if (this.ready) this.duck.gain.rampTo(v ? .42 : 1, .4); }
  update(env, d, dist) {
    if (!this.ready || !this.on || (this.n = (this.n | 0) + 1) % 6) return; const r = Math.min(1, env.rain / 60), w = Math.min(1, env.speed / 20), f = Math.min(1, d.rpm / 6800), near = 1 / (1 + dist * dist * .02), s = (g, v) => g.gain.rampTo(v, .15);
    s(this.rain.g, r ** .6 * .24); s(this.hiss.g, r ** .8 * .05); s(this.wind.g, w ** 1.5 * .55); this.wind.fl.frequency.rampTo(260 + w * 520, .2); s(this.city.g, .16); s(this.pat.g, d.sheltering ? r * .22 * near : 0);
    s(this.rg, f * .045 * near); s(this.air.g, f * .16 * near); this.rot.frequency.rampTo(60 + d.rpm / 60 * 2, .1); this.rot2.frequency.rampTo(90 + d.rpm / 60 * 3.02, .1);
  }
  fx(k) {
    if (!this.ready || !this.on || T().getContext().state !== 'running') return; const t = T(), n = t.now(), L = this.last ??= {}; if (n - (L[k] ?? -9) < .12) return; L[k] = n; // 音訊尚未解鎖或同音過密時略過，避免聲部塞滿
    const p = (a, d = .12, gap = .09) => a.forEach((x, i) => this.syn.triggerAttackRelease(x, d, n + i * gap));
    try { ({ launch: () => p(['C5', 'E5', 'G5']), hover: () => p(['G5', 'C6']), open: () => this.whoosh.triggerAttackRelease(.4, n), fold: () => this.whoosh.triggerAttackRelease(.3, n), docked: () => p(['G5', 'E5', 'C5']), latch: () => this.click.triggerAttackRelease(.05, n), shake: () => this.whoosh.triggerAttackRelease(.7, n), warn: () => p(['A5', 'A5', 'A5'], .08, .16), click: () => this.click.triggerAttackRelease(.04, n), beep: () => this.syn.triggerAttackRelease('B5', .04, n, .3), walk: () => p(['E5', 'B5']), door: () => p(['E5', 'C5', 'G5', 'C6'], .2, .14), bell: () => p(['A5', 'E6'], .3), chime: () => p(['G4', 'B4', 'D5'], .3, .16), pop: () => p(['C6'], .05), water: () => p(['D5', 'F5', 'A5', 'D6'], .1, .06), horn: () => this.syn.triggerAttackRelease(['F4', 'A4'], .3, n), horn2: () => this.syn.triggerAttackRelease(['B4', 'D#5'], .18, n), strum: () => { const c = [['E3', 'B3', 'E4', 'G4', 'B4'], ['C3', 'G3', 'C4', 'E4', 'G4'], ['G3', 'B3', 'D4', 'G4', 'B4'], ['D3', 'A3', 'D4', 'F#4', 'A4']][this.ci = ((this.ci ?? -1) + 1) % 4]; c.forEach((x, i) => this.syn.triggerAttackRelease(x, .9, n + i * .045, .5)); }, bark: () => { this.mem.triggerAttackRelease('A3', .06, n); this.mem.triggerAttackRelease('G3', .06, n + .2); }, thud: () => this.mem.triggerAttackRelease('C2', .1, n, .4), thunder: () => { this.thN.triggerAttackRelease(2.6, n + .5); this.mem.triggerAttackRelease('C1', 1.6, n + .55); } })[k]?.(); } catch { /* 同一瞬間重複觸發時略過 */ }
  }
}
