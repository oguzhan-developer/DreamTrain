import { describe, it, expect } from 'vitest';
import { TRACKS } from '../../src/audio/MusicLibrary.js';
import { INSTRUMENTS } from '../../src/audio/Instruments.js';
import { composeBar, SCALES } from '../../src/audio/Sequencer.js';
import { MusicDirector } from '../../src/audio/MusicDirector.js';
import { BIOMES, MICRO_BIOMES } from '../../src/config/biomeConfig.js';
import { Random } from '../../src/core/Random.js';

describe('Müzik kütüphanesi', () => {
  it('her ana biyomda en az iki farklı parça var, toplam en az 24 biyom parçası', () => {
    let n = 0;
    for (const b of Object.values(BIOMES)) {
      const pool = b.music.filter((id) => TRACKS[id]);
      expect(pool.length, b.id).toBeGreaterThanOrEqual(2);
      n += pool.length;
    }
    expect(n).toBeGreaterThanOrEqual(24);
    for (const m of Object.values(MICRO_BIOMES)) expect(TRACKS[m.music[0]], m.id).toBeTruthy();
    for (const id of ['menu', 'gameover', 'enc_whale', 'enc_dragon']) expect(TRACKS[id]).toBeTruthy();
  });

  it('bütün partiler geçerli enstrüman ve gam kullanır, besteler nota üretir', () => {
    for (const t of Object.values(TRACKS)) {
      expect(SCALES[t.scale], t.id).toBeTruthy();
      const motifs = new Map();
      let notes = 0;
      t.parts.forEach((p, i) => {
        expect(INSTRUMENTS[p.inst], `${t.id}:${p.inst}`).toBeTypeOf('function');
        for (let bar = 0; bar < 16; bar++) {
          const ev = composeBar(t, p, i, bar, motifs);
          for (const e of ev) {
            expect(e.step).toBeGreaterThanOrEqual(0);
            expect(e.step).toBeLessThan(16);
            expect(Number.isFinite(e.midi)).toBe(true);
          }
          notes += ev.length;
        }
      });
      expect(notes, t.id).toBeGreaterThan(16);
    }
  });

  it('parçalar birbirinden farklıdır (ilk 4 ölçünün nota dizileri)', () => {
    const sig = new Set();
    for (const t of Object.values(TRACKS)) {
      const motifs = new Map();
      const s = t.parts.map((p, i) => [0, 1, 2, 3].map((b) => composeBar(t, p, i, b, motifs).map((e) => e.midi + ':' + e.step).join(',')).join('|')).join('#');
      sig.add(`${t.bpm}/${s}`);
    }
    expect(sig.size).toBe(Object.keys(TRACKS).length);
  });

  it('Music Director aynı parçayı arka arkaya seçmez (biyom değişse bile)', () => {
    const md = new MusicDirector({ ready: false }, new Random(4));
    let prev = null;
    const seq = ['clouds', 'clouds', 'neon', 'neon', 'clouds', 'ocean', 'ocean', 'ocean', 'clouds', 'clouds'];
    for (let k = 0; k < 20; k++) {
      for (const b of seq) {
        const id = md.pickForBiome(b);
        expect(id).not.toBe(prev);
        expect(BIOMES[b].music).toContain(id);
        md.history.push(id);
        prev = id;
      }
    }
  });
});
