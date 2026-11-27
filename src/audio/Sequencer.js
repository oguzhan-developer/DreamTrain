// Müzik teorisi, besteci (desen üreticiler) ve parça çalar (lookahead zamanlayıcı).
// Melodiler rastgele frekanslardan değil, akor ilerlemesi + gam + motif tekrar/varyasyon yapısından üretilir.
import { Random } from '../core/Random.js';
import { INSTRUMENTS } from './Instruments.js';

export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  hijaz: [0, 1, 4, 5, 7, 8, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  pentatonic: [0, 2, 4, 7, 9],
  minorPentatonic: [0, 3, 5, 7, 10],
  wholeTone: [0, 2, 4, 6, 8, 10],
};

/** Gam derecesinden MIDI notası (derece gam uzunluğunu aşabilir). */
export function degreeToMidi(root, scale, degree) {
  const n = scale.length;
  const oct = Math.floor(degree / n);
  const idx = ((degree % n) + n) % n;
  return root + oct * 12 + scale[idx];
}

/** Akor dereceleri (üçlü/dörtlü) */
export function chordDegrees(rootDeg, size = 3) {
  const out = [];
  for (let i = 0; i < size; i++) out.push(rootDeg + i * 2);
  return out;
}

// Ritim şablonları: [başlangıç adımı, süre(adım)] — bir ölçü = 16 adım
export const RHYTHMS = [
  [[0, 4], [4, 2], [6, 2], [8, 4], [12, 4]],
  [[0, 6], [6, 2], [8, 8]],
  [[0, 2], [2, 2], [4, 2], [6, 2], [8, 4], [12, 2], [14, 2]],
  [[0, 3], [3, 3], [6, 2], [8, 4], [12, 4]],
  [[0, 8], [8, 8]],
  [[2, 2], [4, 2], [6, 4], [10, 2], [12, 4]],
  [[0, 4], [4, 4], [8, 2], [10, 2], [12, 4]],
  [[0, 2], [3, 3], [6, 2], [8, 2], [11, 3], [14, 2]],
];

const STRONG = [0, 2, 4, 7, -3];

/** Bir parçanın motifini üret: 4 ölçülük cümle, notalar akor köküne göre derece. */
export function makeMotif(seed, letter, opts = {}) {
  const rng = new Random(seed * 131 + letter.charCodeAt(0) * 7919);
  const rhythmIdx = opts.rhythm ?? rng.int(0, RHYTHMS.length - 1);
  const rhythmB = opts.rhythmB ?? rng.int(0, RHYTHMS.length - 1);
  const bars = [];
  let deg = rng.pick([0, 2, 4]);
  const genBar = (rh, cadence) => {
    const notes = [];
    for (let i = 0; i < rh.length; i++) {
      const [step, dur] = rh[i];
      const strong = step % 8 === 0;
      if (strong) {
        // güçlü vuruş: en yakın akor tonu
        let best = STRONG[0];
        for (const s of STRONG) if (Math.abs(s - deg) < Math.abs(best - deg)) best = s;
        deg = rng.chance(0.7) ? best : best + rng.pick([-2, 2]);
      } else {
        deg += rng.weighted({ '-2': 1, '-1': 3, 1: 3, 2: 1.2, 3: 0.4 }) * 1;
      }
      deg = Math.max(-3, Math.min(9, deg));
      notes.push({ step, dur, deg: Number(deg) });
    }
    if (cadence) {
      const last = notes[notes.length - 1];
      last.deg = rng.pick([0, 0, 2, 4]);
      last.dur = Math.max(last.dur, 16 - last.step);
    }
    return notes;
  };
  const rA = RHYTHMS[rhythmIdx];
  const rB = RHYTHMS[rhythmB];
  const b1 = genBar(rA, false);
  const b2 = genBar(rB, false);
  // A A' B cadence yapısı: 3. ölçü 1. ölçünün varyasyonu
  const b3 = b1.map((n) => ({ ...n, deg: n.deg + (rng.chance(0.5) ? 2 : 0) }));
  const b4 = genBar(RHYTHMS[rng.pick([1, 4, 6])], true);
  bars.push(b1, b2, b3, b4);
  return bars;
}

/**
 * Bir parçanın tek ölçüsü için olaylar.
 * @returns {Array<{step:number, midi:number, dur:number, vel:number}>}
 */
export function composeBar(track, part, partIndex, bar, motifs) {
  const scale = SCALES[track.scale] || SCALES.major;
  const form = track.form || 'AABA';
  const bpc = track.barsPerChord || 1;
  const progA = track.prog;
  const progB = track.progB || track.prog;
  const secLen = Math.max(progA.length, progB.length) * bpc;
  const secIdx = Math.floor(bar / secLen) % form.length;
  const letter = form[secIdx];
  const prog = letter === 'B' ? progB : progA;
  const inSec = bar % secLen;
  const chordDeg = prog[Math.floor(inSec / bpc) % prog.length];
  const oct = (part.octave || 0) * 12;
  const root = track.root + oct;
  const vel = part.vel ?? 0.8;
  const rng = new Random((track.seed || 1) * 977 + partIndex * 131 + bar * 17);
  const p = part.params || {};
  const ev = [];
  const chordMidi = (size = 3) => chordDegrees(chordDeg, size).map((d) => degreeToMidi(root, scale, d));

  switch (part.pattern) {
    case 'pad': {
      if (inSec % bpc !== 0) break;
      for (const m of chordMidi(p.size || 3)) ev.push({ step: 0, midi: m, dur: 16 * bpc, vel });
      break;
    }
    case 'block': {
      const steps = p.steps || [0, 8];
      const ch = chordMidi(p.size || 3);
      for (const s of steps) for (const m of ch) ev.push({ step: s, midi: m, dur: p.dur || 6, vel: vel * (s % 8 === 0 ? 1 : 0.75) });
      break;
    }
    case 'arp': {
      const rate = p.rate || 2;
      const span = p.span || 2;
      const tones = [];
      for (let o = 0; o < span; o++) for (const d of chordDegrees(chordDeg, p.size || 3)) tones.push(degreeToMidi(root, scale, d + o * scale.length));
      let seq = tones;
      if (p.order === 'down') seq = tones.slice().reverse();
      else if (p.order === 'updown') seq = tones.concat(tones.slice(1, -1).reverse());
      for (let s = 0, i = 0; s < 16; s += rate, i++) {
        if (p.skip && rng.chance(p.skip)) continue;
        const m = p.order === 'random' ? rng.pick(tones) : seq[i % seq.length];
        ev.push({ step: s, midi: m, dur: rate * (p.legato || 1), vel: vel * (s % 4 === 0 ? 1 : 0.72) });
      }
      break;
    }
    case 'bass': {
      const steps = p.steps || [0, 8];
      const notes = p.notes || steps.map(() => 'r');
      const r = degreeToMidi(root, scale, chordDeg);
      steps.forEach((s, i) => {
        const n = notes[i % notes.length];
        const m = n === '5' ? degreeToMidi(root, scale, chordDeg + 4) : n === 'o' ? r + 12 : n === '3' ? degreeToMidi(root, scale, chordDeg + 2) : r;
        const next = steps[i + 1] ?? 16;
        ev.push({ step: s, midi: m, dur: Math.max(1, (next - s) * (p.legato || 0.9)), vel: vel * (i === 0 ? 1 : 0.85) });
      });
      break;
    }
    case 'melody': {
      const motif = motifs.get(`${partIndex}:${letter}`) || motifs.set(`${partIndex}:${letter}`, makeMotif((track.seed || 1) + partIndex * 11, letter, p)).get(`${partIndex}:${letter}`);
      const phraseBar = inSec % 4;
      const notes = motif[phraseBar];
      const rest = p.rest || 0;
      for (const n of notes) {
        if (rest && rng.chance(rest)) continue;
        const d = chordDeg + n.deg + (letter === 'B' ? p.bLift ?? 2 : 0);
        ev.push({ step: n.step, midi: degreeToMidi(root, scale, d), dur: n.dur, vel: vel * (n.step % 8 === 0 ? 1 : 0.82) });
      }
      break;
    }
    case 'counter': {
      const steps = p.steps || [0, 8];
      for (const s of steps) {
        const d = chordDeg + rng.pick([2, 4, 6]);
        ev.push({ step: s, midi: degreeToMidi(root, scale, d), dur: p.dur || 8, vel });
      }
      break;
    }
    case 'ostinato': {
      const seq = p.seq || [0, 2, 4, 2];
      const rate = p.rate || 2;
      for (let s = 0, i = 0; s < 16; s += rate, i++) ev.push({ step: s, midi: degreeToMidi(root, scale, chordDeg + seq[i % seq.length]), dur: rate, vel: vel * (s % 4 === 0 ? 1 : 0.75) });
      break;
    }
    case 'sparkle': {
      const prob = p.prob ?? 0.3;
      for (let s = 0; s < 16; s += p.rate || 2) {
        if (!rng.chance(prob)) continue;
        const d = chordDeg + rng.pick([0, 2, 4, 7, 9]);
        ev.push({ step: s, midi: degreeToMidi(root, scale, d + (p.lift ?? 7)), dur: 4, vel: vel * rng.range(0.6, 1) });
      }
      break;
    }
    case 'drum': {
      const pat = p.pattern || 'x...x...x...x...';
      for (let s = 0; s < 16; s++) {
        const ch = pat[s % pat.length];
        if (ch === '.' || ch === undefined) continue;
        if (p.prob && !rng.chance(p.prob)) continue;
        const accent = ch === 'X' ? 1 : ch === 'o' ? 0.55 : 0.8;
        ev.push({ step: s, midi: p.pitch || 0, dur: ch === 'O' ? 4 : 1, vel: vel * accent });
      }
      break;
    }
    default:
      break;
  }
  return ev;
}

/** Bir parçayı Web Audio üzerinde zamanlayarak çalar. */
export class TrackPlayer {
  constructor(audio, track, output) {
    this.audio = audio;
    this.track = track;
    this.ctx = audio.ctx;
    this.out = output;
    this.stepDur = 60 / track.bpm / 4;
    this.layers = [0, 1, 2, 3].map(() => {
      const g = this.ctx.createGain();
      g.gain.value = 1;
      g.connect(this.out);
      return g;
    });
    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.value = track.reverb ?? 0.35;
    this.out.connect(this.reverbSend);
    this.reverbSend.connect(audio.reverbIn);
    this.step = 0;
    this.nextTime = 0;
    this.playing = false;
    this.motifs = new Map();
    this.barCache = new Map();
    this.stopAt = Infinity;
  }

  start(time) {
    this.nextTime = time;
    this.step = 0;
    this.playing = true;
    this.stopAt = Infinity;
  }

  stop(time) {
    this.stopAt = time;
  }

  /** dinamik katman kazançları: [taban, ritim, melodi, yoğunluk] */
  setLayerGains(g, time, tc = 0.8) {
    for (let i = 0; i < 4; i++) this.layers[i].gain.setTargetAtTime(g[i], time, tc);
  }

  schedule(until) {
    if (!this.playing) return;
    const swing = this.track.swing || 0;
    // Geride kaldıysa (takılma, arka plan) notaları yığmadan ileri atla
    const now = this.ctx.currentTime;
    if (this.nextTime < now - 0.05) {
      const skip = Math.ceil((now - this.nextTime) / this.stepDur);
      this.step += skip;
      this.nextTime += skip * this.stepDur;
    }
    while (this.nextTime < until && this.nextTime < this.stopAt) {
      const bar = Math.floor(this.step / 16);
      const s = this.step % 16;
      const t = this.nextTime + (s % 2 === 1 ? swing * this.stepDur : 0);
      let events = this.barCache.get(bar);
      if (!events) {
        events = this.track.parts.map((part, i) => composeBar(this.track, part, i, bar, this.motifs));
        this.barCache.set(bar, events);
        this.barCache.delete(bar - 2);
      }
      for (let pi = 0; pi < this.track.parts.length; pi++) {
        const part = this.track.parts[pi];
        const inst = INSTRUMENTS[part.inst];
        if (!inst) continue;
        const dest = this.layers[part.layer || 0];
        for (const e of events[pi]) {
          if (e.step !== s) continue;
          try {
            inst(this.ctx, part.gain ? this._partGain(pi, part, dest) : dest, t, e.midi, e.dur * this.stepDur, e.vel, this.audio.noise);
          } catch (err) {
            // tek bir notanın hatası müziği durdurmamalı
          }
        }
      }
      this.nextTime += this.stepDur;
      this.step++;
    }
    if (this.nextTime >= this.stopAt) this.playing = false;
  }

  _partGain(i, part, dest) {
    this._gains ||= {};
    if (!this._gains[i]) {
      const g = this.ctx.createGain();
      g.gain.value = part.gain;
      g.connect(dest);
      this._gains[i] = g;
    }
    return this._gains[i];
  }

  dispose() {
    this.playing = false;
    try {
      this.out.disconnect();
      this.reverbSend.disconnect();
    } catch {
      /* zaten bağlı değil */
    }
  }
}
