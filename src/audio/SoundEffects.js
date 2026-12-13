// Ses efektleri — hepsi sentezlenir. Her makas türünün kendine özgü metalik sesi vardır;
// yolcu, kristal, çarpışma ve özel olay sesleri birbirinden farklıdır. Motor sesi hıza göre değişir.
import { INSTRUMENTS, mtof } from './Instruments.js';

export class SoundEffects {
  constructor(audio) {
    this.audio = audio;
    this.whistleType = 'classic';
    this.engine = null;
    this.lastPlay = new Map();
  }

  get ctx() {
    return this.audio.ctx;
  }

  _ok(id, minGap = 0.03) {
    if (!this.audio.ready) return false;
    const now = this.audio.ctx.currentTime;
    const last = this.lastPlay.get(id) || -1;
    if (now - last < minGap) return false;
    this.lastPlay.set(id, now);
    return true;
  }

  _g(v = 1, dest = null) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    g.connect(dest || this.audio.sfxBus);
    return g;
  }

  _noise(t, dur, filterType, freq, q, peak, dest, attack = 0.002) {
    const ctx = this.ctx;
    const s = ctx.createBufferSource();
    s.buffer = this.audio.noise;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(dest || this.audio.sfxBus);
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
    return { s, f, g };
  }

  _tone(type, f0, f1, t, dur, peak, dest, attack = 0.005) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest || this.audio.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }

  _inst(name, midi, t, dur = 0.3, vel = 0.8, dest = null) {
    INSTRUMENTS[name](this.ctx, dest || this.audio.sfxBus, t, midi, dur, vel, this.audio.noise);
  }

  /** Genel kimlikli efekt çağrısı (biyom modülleri ve olaylar için). */
  play(id, opts = {}) {
    const fn = this[id];
    if (typeof fn === 'function') fn.call(this, opts);
  }

  // ---------------------------------------------------------------- makaslar
  switch({ type = 'double', perfect = false } = {}) {
    if (!this._ok('switch', 0.05)) return;
    const t = this.ctx.currentTime;
    const metal = { single: 1800, double: 1500, chain: 2200, flicker: 2600, delayed: 1200, fast: 3000, hidden: 2000 }[type] || 1500;
    this._noise(t, 0.08, 'bandpass', metal, 6, 0.5);
    this._tone('square', metal * 0.5, metal * 0.3, t, 0.06, 0.08);
    this._tone('triangle', 220, 140, t + 0.01, 0.12, 0.25);
    if (type === 'double' || type === 'chain') this._noise(t + 0.07, 0.07, 'bandpass', metal * 1.2, 6, 0.35);
    if (type === 'flicker') this._tone('sawtooth', 120, 60, t, 0.15, 0.06);
    if (type === 'delayed') this._tone('sawtooth', 300, 900, t, 0.35, 0.05);
    if (type === 'hidden') this._inst('glass', 96, t + 0.02, 0.4, 0.5);
    if (perfect) {
      this._inst('bell', 88, t + 0.04, 0.4, 0.7);
      this._inst('glass', 100, t + 0.09, 0.4, 0.5);
    }
  }

  decision({ dir }) {
    if (!this._ok('decision', 0.04)) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.05, 'bandpass', 2400, 8, 0.25);
    this._tone('square', dir === 'L' ? 700 : 880, null, t, 0.05, 0.05);
  }

  invalid() {
    if (!this._ok('invalid', 0.1)) return;
    const t = this.ctx.currentTime;
    this._tone('square', 140, 90, t, 0.12, 0.08);
  }

  fail() {
    if (!this._ok('fail', 0.2)) return;
    const t = this.ctx.currentTime;
    this._tone('sawtooth', 300, 110, t, 0.3, 0.08);
  }

  // ---------------------------------------------------------------- toplama
  passenger({ variant = 'normal', combo = 1 } = {}) {
    if (!this._ok('passenger', 0.035)) return;
    const t = this.ctx.currentTime;
    const base = 72 + Math.min(12, combo);
    if (variant === 'vip') {
      [0, 4, 7, 12].forEach((s, i) => this._inst('bell', base + s, t + i * 0.05, 0.3, 0.7));
    } else if (variant === 'rare') {
      [0, 7, 12, 16, 19].forEach((s, i) => this._inst('glass', base + s, t + i * 0.06, 0.4, 0.8));
    } else if (variant === 'mystery') {
      [0, 6, 1, 7].forEach((s, i) => this._inst('musicBox', base + s, t + i * 0.07, 0.3, 0.7));
    } else if (variant === 'ghost') {
      this._inst('choir', base, t, 0.4, 0.7);
      this._inst('glass', base + 12, t + 0.05, 0.4, 0.6);
    } else {
      this._inst('marimba', base, t, 0.15, 0.8);
      this._inst('marimba', base + 7, t + 0.06, 0.15, 0.7);
    }
  }

  crystal({ variant = 'score' } = {}) {
    if (!this._ok('crystal', 0.04)) return;
    const t = this.ctx.currentTime;
    const notes = { score: [88, 92, 95, 100], life: [76, 80, 83, 88], prism: [84, 88, 91, 96, 100, 103] }[variant] || [84, 91];
    notes.forEach((n, i) => this._inst('glass', n, t + i * 0.045, 0.4, 0.7));
  }

  orb({ step = 0 } = {}) {
    if (!this._ok('orb', 0.03)) return;
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
    this._inst('bell', 79 + scale[Math.min(scale.length - 1, step)], this.ctx.currentTime, 0.3, 0.7);
  }

  ring() {
    if (!this._ok('ring', 0.05)) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.6, 'bandpass', 1200, 1, 0.25, null, 0.2);
    [72, 79, 84].forEach((n, i) => this._inst('glass', n, t + i * 0.04, 0.5, 0.6));
  }

  life() {
    if (!this._ok('life', 0.1)) return;
    const t = this.ctx.currentTime;
    [72, 76, 79, 84].forEach((n, i) => this._inst('harp', n, t + i * 0.07, 0.6, 0.8));
  }

  // ---------------------------------------------------------------- hasar
  crash() {
    if (!this._ok('crash', 0.1)) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.6, 'lowpass', 1800, 0.5, 0.9);
    this._noise(t, 0.25, 'bandpass', 3500, 3, 0.4);
    this._tone('sine', 120, 40, t, 0.5, 0.7);
    this._tone('square', 400, 90, t, 0.25, 0.1);
  }

  shieldBlock() {
    if (!this._ok('shield', 0.1)) return;
    const t = this.ctx.currentTime;
    this._tone('sine', 900, 1800, t, 0.25, 0.2);
    this._inst('glass', 91, t, 0.5, 0.8);
    this._noise(t, 0.3, 'highpass', 4000, 1, 0.2);
  }

  nearMiss() {
    if (!this._ok('near', 0.15)) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.35, 'bandpass', 900, 2, 0.35, null, 0.08).f.frequency.exponentialRampToValueAtTime(3000, t + 0.3);
  }

  comboTier({ tier = 2 } = {}) {
    if (!this._ok('combo', 0.1)) return;
    const t = this.ctx.currentTime;
    const base = 67 + tier * 2;
    [0, 4, 7, 12].forEach((s, i) => this._inst('pluck', base + s, t + i * 0.04, 0.2, 0.7));
  }

  comboBreak() {
    if (!this._ok('cbreak', 0.2)) return;
    const t = this.ctx.currentTime;
    [79, 74, 70].forEach((n, i) => this._inst('pluck', n, t + i * 0.06, 0.15, 0.6));
  }

  // ---------------------------------------------------------------- yetenekler
  whistle() {
    if (!this._ok('whistle', 0.3)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const type = this.whistleType;
    const out = this._g(1);
    const voices = {
      classic: [[69, 1], [73, 0.8], [76, 0.7]],
      chord: [[64, 0.6], [68, 0.6], [71, 0.6], [75, 0.5], [78, 0.4]],
      flute: [[84, 1]],
      cosmic: [[60, 0.8], [67, 0.6], [79, 0.4]],
      toy: [[83, 1], [88, 0.6]],
    }[type] || [[69, 1], [73, 0.8], [76, 0.7]];
    const dur = type === 'toy' ? 0.35 : type === 'flute' ? 0.7 : 0.95;
    for (const [m, v] of voices) {
      const o = ctx.createOscillator();
      o.type = type === 'toy' ? 'square' : type === 'cosmic' ? 'sine' : 'triangle';
      const f = mtof(m);
      o.frequency.setValueAtTime(f * 0.94, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.08);
      if (type === 'flute') {
        o.frequency.setValueAtTime(f, t + 0.25);
        o.frequency.exponentialRampToValueAtTime(f * 1.12, t + 0.35);
      }
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.12 * v, t + 0.05);
      g.gain.setValueAtTime(0.12 * v, t + dur - 0.15);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = type === 'cosmic' ? 3 : 6;
      const lg = ctx.createGain();
      lg.gain.value = type === 'cosmic' ? 25 : 8;
      lfo.connect(lg).connect(o.detune);
      o.connect(g).connect(out);
      if (type === 'cosmic') g.connect(this.audio.sfxReverb);
      o.start(t);
      o.stop(t + dur + 0.05);
      lfo.start(t);
      lfo.stop(t + dur + 0.05);
    }
    // buhar tıslaması
    if (type === 'classic' || type === 'chord') this._noise(t, dur, 'highpass', 3000, 0.7, 0.07, null, 0.05);
  }

  // ---------------------------------------------------------------- dünya ve olaylar
  gate() {
    if (!this._ok('gate', 0.5)) return;
    const t = this.ctx.currentTime;
    const n = this._noise(t, 2.2, 'bandpass', 200, 2, 0.45, null, 1.2);
    n.f.frequency.exponentialRampToValueAtTime(6000, t + 2.0);
    [60, 64, 67, 71, 74].forEach((m, i) => this._inst('glass', m + 12, t + 1.0 + i * 0.06, 1, 0.6, this.audio.sfxReverb));
    this._tone('sine', 55, 110, t + 0.8, 1.6, 0.3);
  }

  gateApproach() {
    if (!this._ok('gateA', 2)) return;
    const t = this.ctx.currentTime;
    const n = this._noise(t, 3, 'bandpass', 150, 3, 0.12, null, 2.5);
    n.f.frequency.exponentialRampToValueAtTime(1200, t + 3);
  }

  warp() {
    if (!this._ok('warp', 0.5)) return;
    const t = this.ctx.currentTime;
    this._tone('sine', 80, 1600, t, 0.8, 0.3);
    const n = this._noise(t, 1.0, 'bandpass', 300, 2, 0.5, null, 0.2);
    n.f.frequency.exponentialRampToValueAtTime(8000, t + 0.8);
    [72, 76, 79, 83, 86].forEach((m, i) => this._inst('glass', m + 12, t + 0.3 + i * 0.05, 1, 0.7));
  }

  station() {
    if (!this._ok('station', 0.3)) return;
    const t = this.ctx.currentTime;
    [76, 72, 79, 84].forEach((m, i) => this._inst('bell', m, t + i * 0.18, 0.6, 0.7));
  }

  achievement() {
    if (!this._ok('ach', 0.3)) return;
    const t = this.ctx.currentTime;
    [72, 76, 79, 84, 88].forEach((m, i) => this._inst('harp', m, t + i * 0.06, 0.8, 0.8));
    this._inst('bell', 96, t + 0.32, 1.2, 0.7);
  }

  banner({ rarity = 'common' } = {}) {
    if (!this._ok('banner', 0.4)) return;
    const t = this.ctx.currentTime;
    const sets = { common: [79, 84], rare: [76, 83, 88], veryRare: [72, 79, 84, 91], legendary: [67, 74, 79, 86, 91, 98] };
    (sets[rarity] || sets.common).forEach((m, i) => this._inst('glass', m, t + i * 0.07, 0.6, 0.6));
  }

  ui({ kind = 'click' } = {}) {
    if (!this._ok('ui', 0.03)) return;
    const t = this.ctx.currentTime;
    if (kind === 'hover') this._tone('sine', 1400, 1500, t, 0.04, 0.025);
    else if (kind === 'back') this._tone('triangle', 700, 500, t, 0.08, 0.08);
    else this._tone('triangle', 900, 1200, t, 0.07, 0.08);
  }

  gameOver() {
    if (!this.audio.ready) return;
    const t = this.ctx.currentTime;
    [72, 67, 64, 60, 55].forEach((m, i) => this._inst('piano', m, t + i * 0.22, 0.8, 0.6));
    this._tone('sine', 220, 55, t, 1.5, 0.2);
  }

  // biyom modüllerinin kullanabileceği genel efektler
  whaleSong() {
    if (!this._ok('whale', 3)) return;
    const t = this.ctx.currentTime;
    const out = this._g(0.6);
    out.connect(this.audio.sfxReverb);
    for (let i = 0; i < 3; i++) {
      const o = this._tone('sine', 220 + i * 40, 160 + i * 70, t + i * 0.9, 1.6, 0.12, out, 0.4);
      o.frequency.exponentialRampToValueAtTime(330 + i * 30, t + i * 0.9 + 0.8);
    }
  }

  rumble() {
    if (!this._ok('rumble', 1)) return;
    const t = this.ctx.currentTime;
    this._noise(t, 2.5, 'lowpass', 160, 1, 0.6, null, 0.4);
    this._tone('sine', 50, 30, t, 2.2, 0.35, null, 0.3);
  }

  roar() {
    if (!this._ok('roar', 2)) return;
    const t = this.ctx.currentTime;
    const n = this._noise(t, 1.6, 'bandpass', 300, 2, 0.5, null, 0.25);
    n.f.frequency.exponentialRampToValueAtTime(140, t + 1.5);
    this._tone('sawtooth', 90, 55, t, 1.5, 0.12, null, 0.2);
  }

  chime() {
    if (!this._ok('chime', 0.5)) return;
    const t = this.ctx.currentTime;
    [84, 79, 76, 72].forEach((m, i) => this._inst('bell', m, t + i * 0.3, 1.5, 0.6));
  }

  whoosh() {
    if (!this._ok('whoosh', 0.4)) return;
    const t = this.ctx.currentTime;
    const n = this._noise(t, 1.2, 'bandpass', 400, 1.5, 0.35, null, 0.4);
    n.f.frequency.exponentialRampToValueAtTime(2500, t + 1.1);
  }

  /** Peron zıplatıcısı: yay "boing" sesi (yukarı kayan tını, kısa metal tıkırtı) */
  spring() {
    if (!this._ok('spring', 0.3)) return;
    const t = this.ctx.currentTime;
    this._tone('sine', 150, 560, t, 0.34, 0.28);
    this._tone('triangle', 300, 1100, t + 0.012, 0.24, 0.07);
    this._noise(t, 0.05, 'bandpass', 2400, 3, 0.1);
  }

  sparkle() {
    if (!this._ok('sparkle', 0.2)) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 6; i++) this._inst('glass', 88 + Math.floor(Math.random() * 12), t + i * 0.05, 0.4, 0.4);
  }

  // ---------------------------------------------------------------- tren içi
  /** Ahşap zemine ayak sesi; koşarken daha sert, eğilirken daha yumuşak */
  footstep({ run = false, soft = false, alt = false } = {}) {
    if (!this._ok('step', 0.12)) return;
    const t = this.ctx.currentTime;
    const v = (run ? 0.32 : 0.22) * (soft ? 0.5 : 1);
    const f = (alt ? 180 : 210) * (0.9 + Math.random() * 0.2);
    this._noise(t, 0.07, 'bandpass', f * 4, 1.2, v * 0.6);
    this._tone('sine', f, f * 0.6, t, 0.08, v * 0.5);
    this._noise(t + 0.01, 0.03, 'highpass', 3000, 0.7, v * 0.12); // tahta gıcırtısı
  }

  /** Peron ortamı: uzak kuş cıvıltısı (kısa, yüksek perdeli 2-3 nota) */
  birdTweet() {
    if (!this._ok('bird', 3)) return;
    const t = this.ctx.currentTime;
    const base = 2300 + Math.random() * 900;
    const n = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) this._tone('sine', base * (1 + i * 0.1), base * (1.3 + i * 0.08), t + i * 0.13, 0.09, 0.02);
  }

  /** Peron anonsu: kısa "dıt-dıt-dıt" */
  stationChime() {
    if (!this._ok('chime', 20)) return;
    const t = this.ctx.currentTime;
    [0, 0.2, 0.4].forEach((d) => this._tone('sine', 880, 880, t + d, 0.1, 0.04));
  }

  /** Kayar kapı: açılırken hava sesi + ray kızağı, kapanınca yumuşak çarpma */
  door({ open = true } = {}) {
    if (!this._ok(open ? 'doorOpen' : 'doorClose', 0.4)) return;
    const t = this.ctx.currentTime;
    const n = this._noise(t, 0.45, 'bandpass', open ? 900 : 1400, 1.2, 0.12, null, 0.05);
    n.f.frequency.exponentialRampToValueAtTime(open ? 1600 : 700, t + 0.4);
    this._noise(t, 0.35, 'bandpass', 2600, 5, 0.035, null, 0.04); // kızak
    if (!open) {
      this._tone('sine', 140, 90, t + 0.38, 0.12, 0.14);
      this._noise(t + 0.38, 0.05, 'lowpass', 600, 1, 0.12);
    }
  }

  /** Küreğe kömür alma (shovel=false) ve kazana atma (shovel=true) */
  coal({ throwIn = false } = {}) {
    if (!this._ok('coal', 0.15)) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 5; i++) this._noise(t + i * 0.035 + Math.random() * 0.02, 0.06, 'bandpass', 1800 + Math.random() * 1500, 3, 0.12);
    this._noise(t, 0.12, 'bandpass', 500, 2, 0.18); // kürek metali
    if (throwIn) {
      const w = this._noise(t + 0.12, 0.7, 'lowpass', 300, 1, 0.3, null, 0.08); // ateşin harlanması
      w.f.frequency.exponentialRampToValueAtTime(1200, t + 0.5);
    }
  }

  /** Gişe tezgâhından para alma: art arda madeni para şıngırtısı */
  coinPickup() {
    if (!this._ok('coinPickup', 0.2)) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 5; i++) {
      const f = 2600 + Math.random() * 1400;
      this._tone('sine', f, f * 0.98, t + i * 0.045, 0.12, 0.05);
      this._noise(t + i * 0.045, 0.03, 'highpass', 5000, 0.7, 0.04);
    }
    this._tone('triangle', 1320, 1760, t + 0.24, 0.18, 0.06); // cebe girer
  }

  /** Pınar vanası: el çarkının metal gıcırtısı (açarken yükselen, kapatırken alçalan) */
  valve({ open = true } = {}) {
    if (!this._ok('valve', 0.2)) return;
    const t = this.ctx.currentTime;
    const a = open ? 520 : 760;
    const b = open ? 760 : 480;
    for (let i = 0; i < 3; i++) this._tone('sawtooth', a + i * 40, b + i * 40, t + i * 0.11, 0.1, 0.018);
    this._noise(t, 0.35, 'bandpass', 2400, 6, 0.03, null, 0.02);
    this._noise(t + 0.3, 0.08, 'bandpass', 700, 3, 0.08); // çark dayanağa oturur
  }

  /** Su borusu rakoru: takarken iki metal tık ve conta sıkışması; çıkarırken tek gevşeme tıkı ve kısa su şıpırtısı */
  coupling({ on = true } = {}) {
    if (!this._ok('coupling', 0.12)) return;
    const t = this.ctx.currentTime;
    if (on) {
      this._noise(t, 0.05, 'bandpass', 1500, 5, 0.16);
      this._noise(t + 0.09, 0.06, 'bandpass', 1150, 5, 0.18);
      this._tone('sine', 180, 120, t + 0.09, 0.09, 0.06);
    } else {
      this._noise(t, 0.06, 'bandpass', 1250, 4, 0.14);
      this._noise(t + 0.05, 0.25, 'bandpass', 3200, 1.2, 0.03, null, 0.02);
    }
  }

  /** Su borusu kangalı: standdan alınırken / asılırken lastik sürtünmesi ve askının demir tıkı */
  hose({ hang = false } = {}) {
    if (!this._ok('hose', 0.15)) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.28, 'bandpass', 380, 1.4, 0.12, null, 0.03);
    this._noise(t + (hang ? 0.2 : 0.02), 0.05, 'bandpass', 900, 4, 0.12);
  }

  /**
   * Akan su döngüsü (her kare çağrılır). fill: depoya dolan su (0..1 depo seviyesi: dolarken perde yükselir — boş depoda
   * derin guruldama, dolarken incelir); pour: musluktan/boru ucundan yere akan su. vol 0..1 (uzaklıkla azaltılmış).
   * Çağrı kesilirse (menü, duraklatma, akış durdu) ses kendiliğinden ~0,3 sn'de söner.
   */
  water({ fill = 0, level = 0, pour = 0 } = {}) {
    if (!this.audio.ready) return;
    const ctx = this.ctx;
    if (!this._water) {
      const mk = (buf, type, f, q) => {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const bf = ctx.createBiquadFilter();
        bf.type = type;
        bf.frequency.value = f;
        bf.Q.value = q;
        const g = ctx.createGain();
        g.gain.value = 0;
        src.connect(bf).connect(g).connect(this.audio.sfxBus);
        src.start(0, Math.random());
        return { src, bf, g };
      };
      const lfo = ctx.createOscillator(); // guruldama: dolum filtresini titretir
      lfo.frequency.value = 5.5;
      const lfoG = ctx.createGain();
      lfoG.gain.value = 60;
      lfo.connect(lfoG);
      lfo.start();
      const fillN = mk(this.audio.pink || this.audio.noise, 'bandpass', 300, 2.2);
      lfoG.connect(fillN.bf.frequency);
      this._water = { fill: fillN, pour: mk(this.audio.noise, 'bandpass', 2600, 0.7), lfo, lfoG };
    }
    const w = this._water;
    const t = ctx.currentTime;
    const set = (param, v, tc = 0.12) => {
      param.cancelScheduledValues(t);
      param.setTargetAtTime(v, t, tc);
    };
    const lv = Math.max(0, Math.min(1, level));
    set(w.fill.g.gain, fill * 0.16);
    set(w.fill.bf.frequency, 220 + lv * 520, 0.4);
    set(w.lfoG.gain, 40 + lv * 90, 0.4);
    set(w.lfo.frequency, 4.5 + lv * 4, 0.4);
    set(w.pour.g.gain, pour * 0.07);
    // bekçi: yeni çağrı gelmezse sön
    w.fill.g.gain.setTargetAtTime(0, t + 0.3, 0.1);
    w.pour.g.gain.setTargetAtTime(0, t + 0.3, 0.1);
  }

  /** Söndürücü fısıltısı (basılı tutarken sık sık çağrılır) */
  spray() {
    if (!this._ok('spray', 0.05)) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.12, 'highpass', 2500, 0.6, 0.09, null, 0.02);
    this._noise(t, 0.12, 'bandpass', 900, 0.8, 0.04, null, 0.02);
  }

  /** Yolcu mırıltısı: anlamsız heceler (her yolcunun kendi ses perdesi) */
  voice({ pitch = 1, syllables = 6 } = {}) {
    if (!this._ok('voice', 0.25)) return;
    const t = this.ctx.currentTime;
    const base = 190 * pitch;
    for (let i = 0; i < syllables; i++) {
      const st = t + i * 0.085 + Math.random() * 0.02;
      const f = base * (0.85 + Math.random() * 0.45);
      this._tone('triangle', f, f * (0.9 + Math.random() * 0.25), st, 0.07, 0.07, null, 0.008);
      this._noise(st, 0.05, 'bandpass', f * (3 + Math.random() * 3), 6, 0.025);
    }
  }

  /** Kaçak yolcu kaçarken: hızlı küçük adımlar ve yükselen kıkırdama */
  stowawayFlee() {
    if (!this._ok('flee', 0.4)) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 7; i++) {
      const st = t + i * 0.075;
      this._noise(st, 0.04, 'bandpass', 900 + (i % 2) * 200, 2, 0.16 * (1 - i / 9));
      this._tone('sine', 240 - i * 8, 150, st, 0.04, 0.06);
    }
    // kıkırdama: kısa, yükselen, titrek heceler
    for (let i = 0; i < 4; i++) {
      const st = t + 0.12 + i * 0.11;
      const f = 520 + i * 70;
      const o = this._tone('triangle', f, f * 1.25, st, 0.08, 0.07, null, 0.004);
      o.detune.setValueAtTime(30, st);
      this._noise(st, 0.05, 'bandpass', f * 4, 7, 0.02);
    }
  }

  /** Durak anonsu: iki tonlu "ding-dong" ve ardından hoparlörden konuşan anonsçu mırıltısı */
  announce({ words = 8 } = {}) {
    if (!this._ok('announce', 2)) return;
    const t = this.ctx.currentTime;
    const out = this._g(0.9);
    out.connect(this.audio.sfxReverb);
    this._inst('bell', 79, t, 0.9, 0.7, out);
    this._inst('bell', 74, t + 0.42, 1.2, 0.7, out);
    // anonsçu: alçak perdeli, bant geçiren (hoparlör) mırıltı
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.value = 1100;
    lp.Q.value = 0.8;
    const g = this._g(1.0);
    lp.connect(g);
    for (let i = 0; i < words; i++) {
      const st = t + 1.25 + i * 0.13 + (i % 4 === 3 ? 0.12 : 0);
      const f = 140 * (0.88 + Math.random() * 0.3) * (i === words - 1 ? 0.85 : 1);
      this._tone('sawtooth', f, f * (0.92 + Math.random() * 0.15), st, 0.1, 0.045, lp, 0.01);
    }
  }

  /** Kalkışa hazır istasyon zili: peron çanı, hızlı üç vuruş + tek uzun vuruş (uzaktan, yumuşak; yankılı) */
  /** Gişe kasası: çekmece çınlaması, ardından tezgâhta kayan madeni para şıngırtıları */
  cashRegister() {
    if (!this._ok('cashRegister', 0.5)) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.06, 'bandpass', 1800, 3, 0.25); // çekmece mandalı
    this._tone('sine', 2490, 2490, t + 0.05, 0.35, 0.09); // kuru kasa çınlaması (yankısız)
    [0.32, 0.44, 0.53, 0.66, 0.74].forEach((d, i) => {
      this._tone('triangle', 3200 + i * 260, 2900 + i * 200, t + d, 0.09, 0.07);
      this._noise(t + d, 0.05, 'highpass', 5000, 0.8, 0.05);
    });
    this._noise(t + 0.3, 0.55, 'bandpass', 900, 0.8, 0.04, null, 0.05); // tezgâhta sürtünme
  }

  /** Varış: fren gıcırtısı ve buhar tahliyesi */
  brakeArrive() {
    if (!this._ok('brakeArrive', 3)) return;
    const t = this.ctx.currentTime;
    this._tone('sawtooth', 2350, 1750, t, 0.9, 0.035, null, 0.15);
    this._tone('sine', 3100, 2600, t + 0.1, 0.7, 0.025, null, 0.1);
    this._noise(t + 0.6, 1.6, 'highpass', 2500, 0.6, 0.22, null, 0.05);
  }

  stationBell() {
    if (!this._ok('stationBell', 4)) return;
    const t = this.ctx.currentTime;
    const out = this._g(0.55);
    out.connect(this.audio.sfxReverb);
    [0, 0.23, 0.46].forEach((d) => this._inst('bell', 86, t + d, 0.5, 0.6, out));
    this._inst('bell', 81, t + 0.85, 1.6, 0.7, out);
  }

  /** Bilet zımbası: metal klik ve kağıt hışırtısı */
  ticketPunch() {
    if (!this._ok('punch', 0.2)) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.03, 'bandpass', 3200, 6, 0.3);
    this._tone('square', 1800, 900, t, 0.03, 0.05);
    this._noise(t + 0.05, 0.18, 'highpass', 3500, 0.7, 0.06, null, 0.02);
  }

  /** Ocakta cızırtı: ısıyla yükselen kısa bir gürültü (pişerken ~0,4 sn'de bir çağrılır) */
  sizzle(level = 0.5) {
    if (!this._ok('sizzle', 0.2)) return;
    const t = this.ctx.currentTime;
    const k = Math.min(1, Math.max(0, level));
    this._noise(t, 0.45, 'highpass', 3000 + k * 3000, 0.7, 0.025 + k * 0.05, null, 0.05);
    this._noise(t, 0.3, 'bandpass', 5500, 2, 0.015 + k * 0.03, null, 0.03);
  }

  /** Tabak şıngırtısı: seramik ve metal tepsi */
  plateClink() {
    if (!this._ok('clink', 0.1)) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.04, 'bandpass', 4200, 8, 0.25);
    this._tone('sine', 2400, 2200, t, 0.12, 0.08);
    this._tone('sine', 3300, 3100, t + 0.04, 0.1, 0.05);
  }

  /** Görev tamamlandı: kısa, parlak bir başarı melodisi */
  taskDone() {
    if (!this._ok('taskDone', 0.25)) return;
    const t = this.ctx.currentTime;
    [72, 76, 79, 84].forEach((m, i) => this._inst('bell', m, t + i * 0.075, 0.45, 0.55));
    this._inst('glass', 91, t + 0.32, 0.6, 0.35);
  }

  // ---------------------------------------------------------------- motor
  startEngine() {
    if (!this.audio.ready || this.engine) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.audio.pink;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(lp).connect(g).connect(this.audio.sfxBus);
    src.start();
    const hum = ctx.createOscillator();
    hum.type = 'sawtooth';
    hum.frequency.value = 42;
    const hlp = ctx.createBiquadFilter();
    hlp.type = 'lowpass';
    hlp.frequency.value = 120;
    const hg = ctx.createGain();
    hg.gain.value = 0;
    hum.connect(hlp).connect(hg).connect(this.audio.sfxBus);
    hum.start();
    this.engine = { src, lp, g, hum, hg, clack: 0 };
  }

  stopEngine() {
    if (!this.engine) return;
    const t = this.ctx.currentTime;
    this.engine.g.gain.setTargetAtTime(0, t, 0.3);
    this.engine.hg.gain.setTargetAtTime(0, t, 0.3);
    const e = this.engine;
    setTimeout(() => {
      try {
        e.src.stop();
        e.hum.stop();
      } catch {
        /* zaten durdu */
      }
    }, 1500);
    this.engine = null;
  }

  /** Hıza bağlı motor sesi ve ray takırtısı */
  updateEngine(dt, speed, active, between = false) {
    const e = this.engine;
    if (!e) return;
    const t = this.ctx.currentTime;
    const k = active ? Math.min(1, speed / 38) : 0;
    e.g.gain.setTargetAtTime(active ? 0.1 + k * 0.12 : 0, t, 0.2);
    e.lp.frequency.setTargetAtTime(160 + k * 380, t, 0.2);
    e.hg.gain.setTargetAtTime(active ? 0.03 + k * 0.03 : 0, t, 0.2);
    e.hum.frequency.setTargetAtTime(36 + k * 30, t, 0.3);
    if (!active) return;
    // ray birleşimi takırtısı (her ~13 m'de iki tık)
    e.clack -= dt * speed;
    if (e.clack <= 0) {
      e.clack += 13;
      // vagonlar arası körükte tekerlek takırtısı çok daha net duyulur
      const k2 = between ? 2.6 : 1;
      this._noise(t, 0.04, 'bandpass', 1100, 4, 0.12 * k2);
      this._noise(t + 0.09, 0.04, 'bandpass', 950, 4, 0.1 * k2);
      if (between) {
        this._tone('sine', 95, 70, t, 0.08, 0.12);
        this._tone('sine', 90, 65, t + 0.09, 0.08, 0.1);
      }
    }
  }

  chuff(speed) {
    if (!this.engine || !this._ok('chuff', 0.06)) return;
    const t = this.ctx.currentTime;
    const v = 0.05 + Math.min(1, speed / 38) * 0.05;
    this._noise(t, 0.16, 'bandpass', 650, 1.5, v, null, 0.01);
  }
}
