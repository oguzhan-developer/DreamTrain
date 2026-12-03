// Biyom ambiyans sesleri: sürekli katmanlar (rüzgâr, yağmur, dalga, uğultu) + rastgele olaylar
// (kuş, kabarcık, buz çatlaması, saat tıkırtısı, sayfa hışırtısı, lav fokurtusu...). Biyom değişince crossfade.
import { mtof } from './Instruments.js';

const PRESETS = {
  clouds: { beds: [{ type: 'wind', f: 520, q: 0.7, gain: 0.35, lfo: 0.08 }], events: [{ kind: 'bird', every: [1.5, 4] }] },
  desert: { beds: [{ type: 'wind', f: 320, q: 0.5, gain: 0.4, lfo: 0.05 }, { type: 'hiss', f: 3500, gain: 0.08 }], events: [{ kind: 'gust', every: [4, 8] }] },
  neon: { beds: [{ type: 'rain', f: 4200, gain: 0.16 }, { type: 'hum', f: 55, gain: 0.05 }], events: [{ kind: 'drop', every: [0.15, 0.5] }, { kind: 'siren', every: [10, 20] }] },
  ocean: { beds: [{ type: 'waves', f: 480, gain: 0.45, lfo: 0.11 }], events: [{ kind: 'bubble', every: [0.5, 1.8] }] },
  cosmic: { beds: [{ type: 'drone', f: 55, gain: 0.08 }, { type: 'wind', f: 900, q: 2, gain: 0.08, lfo: 0.03 }], events: [{ kind: 'shimmer', every: [1.5, 4] }] },
  forest: { beds: [{ type: 'wind', f: 700, q: 0.6, gain: 0.18, lfo: 0.1 }, { type: 'crickets', f: 4600, gain: 0.025 }], events: [{ kind: 'bird', every: [1, 3] }] },
  ice: { beds: [{ type: 'wind', f: 900, q: 1.2, gain: 0.35, lfo: 0.13 }], events: [{ kind: 'crack', every: [3, 7] }] },
  library: { beds: [{ type: 'room', f: 200, gain: 0.08 }], events: [{ kind: 'tick', every: [1, 1] }, { kind: 'page', every: [3, 7] }] },
  volcano: { beds: [{ type: 'rumble', f: 90, gain: 0.55 }], events: [{ kind: 'lava', every: [0.6, 2] }, { kind: 'stones', every: [5, 10] }] },
  garden: { beds: [{ type: 'wind', f: 600, q: 0.6, gain: 0.15, lfo: 0.1 }, { type: 'bees', f: 210, gain: 0.02 }], events: [{ kind: 'bird', every: [1.2, 3.5] }] },
  time: { beds: [{ type: 'wind', f: 450, q: 0.7, gain: 0.25, lfo: 0.07 }], events: [{ kind: 'tick', every: [1, 1] }, { kind: 'leaves', every: [2, 5] }] },
  origami: { beds: [{ type: 'wind', f: 800, q: 0.8, gain: 0.12, lfo: 0.09 }], events: [{ kind: 'paper', every: [1.5, 4] }, { kind: 'shimmer', every: [4, 8] }] },
};

export class AmbientSounds {
  constructor(audio) {
    this.audio = audio;
    this.current = null;
    this.timers = [];
    this.id = null;
  }

  get ctx() {
    return this.audio.ctx;
  }

  setBiome(id, fade = 2.5) {
    if (!this.audio.ready || id === this.id) return;
    this.id = id;
    const preset = PRESETS[id] || PRESETS.clouds;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (this.current) {
      const old = this.current;
      old.out.gain.setTargetAtTime(0.0001, t, fade / 3);
      setTimeout(() => old.stop(), (fade + 1) * 1000);
    }
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.setTargetAtTime(1, t, fade / 3);
    out.connect(this.audio.ambientBus);
    const nodes = [];
    for (const b of preset.beds) nodes.push(...this._bed(b, out));
    this.current = {
      out,
      stop: () => {
        for (const n of nodes) {
          try {
            n.stop?.();
            n.disconnect?.();
          } catch {
            /* zaten durdu */
          }
        }
        try {
          out.disconnect();
        } catch {
          /* yok */
        }
      },
    };
    this.timers = preset.events.map((e) => ({ ...e, left: e.every[0] }));
  }

  stop() {
    if (this.current) {
      const c = this.current;
      c.out.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.5);
      setTimeout(() => c.stop(), 2000);
    }
    this.current = null;
    this.id = null;
    this.timers = [];
  }

  /**
   * Peron kalabalığı: 0 = yok, ~0.25 = tren peronda dururken içeriden hafifçe, 1 = peronda. Biyom ambiyansından bağımsız katman;
   * filtrelenmiş pembe gürültü (uğultu) + sözcük ritminde kısılıp açılan formant bantları + seyrek belirsiz mırıltı hecesi.
   */
  setCrowd(level) {
    if (!this.audio.ready || level === this._crowdLevel) return;
    this._crowdLevel = level;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (level > 0 && !this.crowd) this.crowd = this._buildCrowd();
    const c = this.crowd;
    if (!c) return;
    c.dieAt = level > 0 ? 0 : performance.now() + 4000;
    c.out.gain.setTargetAtTime(level > 0 ? 0.55 * level : 0.0001, t, level > 0 ? 0.9 : 0.8); // yumuşak aç/kıs
    c.level = level;
  }

  _buildCrowd() {
    const ctx = this.ctx;
    const out = ctx.createGain();
    out.gain.value = 0.0001;
    out.connect(this.audio.ambientBus);
    const nodes = [out];
    const add = (...n) => nodes.push(...n);
    // geniş uğultu
    const s0 = this._src(this.audio.pink);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const g0 = ctx.createGain();
    g0.gain.value = 0.3;
    s0.connect(lp).connect(g0).connect(out);
    add(s0, lp, g0);
    // iki formant bandı, birbirinden bağımsız yavaş (hece hızı) genlik dalgalanması: konuşma dokusu
    for (const [f, q, rate, depth] of [[480, 2.2, 3.1, 0.16], [1250, 2.8, 4.3, 0.1]]) {
      const s = this._src(this.audio.pink);
      s.playbackRate.value = 0.9 + Math.random() * 0.2;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f;
      bp.Q.value = q;
      const a = ctx.createGain();
      a.gain.value = depth;
      const l = ctx.createOscillator();
      l.frequency.value = rate;
      const lg = ctx.createGain();
      lg.gain.value = depth * 0.85;
      l.connect(lg).connect(a.gain);
      l.start();
      s.connect(bp).connect(a).connect(out);
      add(s, bp, a, l, lg);
    }
    return {
      out,
      nodes,
      level: 0,
      dieAt: 0,
      next: 0.8,
      stop() {
        for (const n of nodes) {
          try {
            n.stop?.();
            n.disconnect?.();
          } catch {
            /* zaten durdu */
          }
        }
      },
    };
  }

  /** Seyrek, belirsiz bir mırıltı: 2-4 heceli kısık perde, hoparlör değil insan sesi bandı */
  _murmur(c) {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const f0 = 95 + Math.random() * 120; // erkek/kadın arası temel perde
    const form = 500 + Math.random() * 500;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = form;
    bp.Q.value = 1.4;
    bp.connect(c.out);
    const n = 2 + Math.floor(Math.random() * 3);
    let at = 0;
    for (let i = 0; i < n; i++) {
      const d = 0.09 + Math.random() * 0.07;
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0 * (0.9 + Math.random() * 0.25), t + at);
      o.frequency.linearRampToValueAtTime(f0 * (0.85 + Math.random() * 0.3), t + at + d);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + at);
      g.gain.linearRampToValueAtTime(0.05, t + at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + at + d);
      o.connect(g).connect(bp);
      o.start(t + at);
      o.stop(t + at + d + 0.03);
      at += d + 0.03 + (i % 2 ? Math.random() * 0.06 : 0);
    }
    setTimeout(() => {
      try {
        bp.disconnect();
      } catch {
        /* yok */
      }
    }, (at + 0.3) * 1000);
  }

  _src(buf) {
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    s.start(0, Math.random() * 1.5);
    return s;
  }

  _bed(b, out) {
    const ctx = this.ctx;
    const nodes = [];
    const g = ctx.createGain();
    g.gain.value = b.gain;
    g.connect(out);
    nodes.push(g);
    const addLfo = (param, rate, depth, base) => {
      const l = ctx.createOscillator();
      l.frequency.value = rate;
      const lg = ctx.createGain();
      lg.gain.value = depth;
      l.connect(lg).connect(param);
      param.value = base;
      l.start();
      nodes.push(l, lg);
    };
    switch (b.type) {
      case 'wind':
      case 'waves': {
        const s = this._src(this.audio.pink);
        const f = ctx.createBiquadFilter();
        f.type = b.type === 'waves' ? 'lowpass' : 'bandpass';
        f.frequency.value = b.f;
        f.Q.value = b.q || 0.7;
        const a = ctx.createGain();
        s.connect(f).connect(a).connect(g);
        addLfo(f.frequency, b.lfo || 0.1, b.f * 0.45, b.f);
        addLfo(a.gain, (b.lfo || 0.1) * 1.3, 0.45, 0.6);
        nodes.push(s, f, a);
        break;
      }
      case 'hiss':
      case 'rain': {
        const s = this._src(this.audio.noise);
        const f = ctx.createBiquadFilter();
        f.type = 'highpass';
        f.frequency.value = b.f;
        s.connect(f).connect(g);
        nodes.push(s, f);
        break;
      }
      case 'rumble':
      case 'room': {
        const s = this._src(this.audio.pink);
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = b.f;
        s.connect(f).connect(g);
        addLfo(g.gain, 0.07, b.gain * 0.4, b.gain);
        nodes.push(s, f);
        break;
      }
      case 'hum':
      case 'drone': {
        for (const [mul, det] of [[1, 0], [1.5, 3], [2, -4]]) {
          const o = ctx.createOscillator();
          o.type = b.type === 'hum' ? 'sawtooth' : 'sine';
          o.frequency.value = b.f * mul;
          o.detune.value = det;
          const f = ctx.createBiquadFilter();
          f.type = 'lowpass';
          f.frequency.value = b.type === 'hum' ? 240 : 600;
          o.connect(f).connect(g);
          o.start();
          nodes.push(o, f);
        }
        break;
      }
      case 'crickets': {
        const o = ctx.createOscillator();
        o.frequency.value = b.f;
        const am = ctx.createGain();
        am.gain.value = 0;
        o.connect(am).connect(g);
        const l = ctx.createOscillator();
        l.type = 'square';
        l.frequency.value = 28;
        const lg = ctx.createGain();
        lg.gain.value = 0.5;
        l.connect(lg).connect(am.gain);
        o.start();
        l.start();
        nodes.push(o, am, l, lg);
        break;
      }
      case 'bees': {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = b.f;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = 600;
        o.connect(f).connect(g);
        addLfo(o.frequency, 7, 12, b.f);
        o.start();
        nodes.push(o, f);
        break;
      }
      default:
        break;
    }
    return nodes;
  }

  _blip(type, f0, f1, dur, peak, delay = 0) {
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + Math.min(0.02, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.current.out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  _burst(filter, f, q, dur, peak, attack = 0.005, delay = 0) {
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource();
    s.buffer = this.audio.noise;
    const fl = ctx.createBiquadFilter();
    fl.type = filter;
    fl.frequency.value = f;
    fl.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl).connect(g).connect(this.current.out);
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }

  _event(kind) {
    switch (kind) {
      case 'bird': {
        const base = 2200 + Math.random() * 1800;
        const n = 2 + Math.floor(Math.random() * 4);
        for (let i = 0; i < n; i++) this._blip('sine', base * (1 + Math.random() * 0.2), base * (1.3 + Math.random() * 0.4), 0.08 + Math.random() * 0.06, 0.03, i * 0.11);
        break;
      }
      case 'gust':
        this._burst('bandpass', 400 + Math.random() * 300, 0.8, 2.5, 0.12, 1.0);
        break;
      case 'drop':
        this._blip('sine', 1800 + Math.random() * 2500, 900, 0.04, 0.025);
        break;
      case 'siren':
        this._blip('triangle', 620, 880, 1.6, 0.012);
        this._blip('triangle', 880, 620, 1.6, 0.012, 1.6);
        break;
      case 'bubble': {
        const n = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) this._blip('sine', 300 + Math.random() * 300, 900 + Math.random() * 600, 0.07, 0.05, i * 0.07);
        break;
      }
      case 'shimmer':
        this._blip('sine', mtof(84 + Math.floor(Math.random() * 12)), mtof(84 + Math.floor(Math.random() * 12)) * 1.001, 1.4, 0.02);
        break;
      case 'crack':
        this._burst('highpass', 2500, 0.8, 0.12, 0.2);
        this._blip('triangle', 900, 120, 0.4, 0.05, 0.02);
        break;
      case 'tick':
        this._blip('square', 2400, 2300, 0.015, 0.03);
        this._blip('square', 1800, 1700, 0.015, 0.02, 0.5);
        break;
      case 'page':
        this._burst('bandpass', 3200, 0.6, 0.35, 0.06, 0.12);
        break;
      case 'lava':
        this._blip('sine', 70 + Math.random() * 60, 140 + Math.random() * 60, 0.18, 0.12);
        break;
      case 'stones':
        for (let i = 0; i < 4; i++) this._burst('lowpass', 900, 1, 0.12, 0.1, 0.003, i * 0.12 + Math.random() * 0.05);
        break;
      case 'leaves':
        this._burst('bandpass', 4200, 0.5, 0.6, 0.04, 0.2);
        break;
      case 'paper':
        for (let i = 0; i < 3; i++) this._burst('bandpass', 3800 + Math.random() * 1500, 2, 0.07, 0.05, 0.005, i * 0.06);
        break;
      default:
        break;
    }
  }

  update(dt) {
    const c = this.crowd;
    if (c) {
      if (c.level > 0 && this.audio.ready && (c.next -= dt) <= 0) {
        c.next = 0.7 + Math.random() * 2.2;
        try {
          this._murmur(c);
        } catch {
          /* mırıltı hatası sessizce geçilir */
        }
      }
      if (c.dieAt && performance.now() > c.dieAt) {
        c.stop();
        this.crowd = null;
      }
    }
    if (!this.current || !this.audio.ready) return;
    for (const tm of this.timers) {
      tm.left -= dt;
      if (tm.left <= 0) {
        tm.left = tm.every[0] + Math.random() * (tm.every[1] - tm.every[0]);
        try {
          this._event(tm.kind);
        } catch {
          /* tek bir ambiyans olayı hatası sessizce geçilir */
        }
      }
    }
  }
}
