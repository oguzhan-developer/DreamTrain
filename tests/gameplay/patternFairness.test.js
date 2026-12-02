import { describe, it, expect } from 'vitest';
import { PatternGenerator } from '../../src/gameplay/PatternGenerator.js';
import { Random } from '../../src/core/Random.js';
import { STAGES, PACING } from '../../src/config/difficultyConfig.js';
import { targetLane } from '../../src/gameplay/TrackPath.js';
import { GAME } from '../../src/config/gameConfig.js';
import { EVENTS } from '../../src/director/EventCatalog.js';
import { MAIN_BIOME_IDS } from '../../src/config/biomeConfig.js';

// dense: engel olasılığı gerçek ayarda ~0,08 (nadir hat arızası); adalet testleri yoğun engelle (0,8) koşar ki satırlar gerçekten üretilsin.
// Makas aralığı PACING.switchSpread kadar uzadığı için ufuk aynı oranda uzatılır.
function run({ seed, stage, speed = 25, length = 20000, biome = 'neon', plan = null, dense = true }) {
  if (dense) stage = { ...stage, obstacleChance: 0.8 };
  length = Math.round(length * (plan ? 1 : PACING.switchSpread));
  const specs = [];
  const gen = new PatternGenerator({
    rng: new Random(seed),
    sink: { add: (s) => specs.push(s) },
    ctx: {
      speed: () => speed,
      stage: () => stage,
      biomeAt: () => ({ id: biome }),
      planContent: plan || (() => null),
    },
  });
  gen.recordRows = true;
  gen.reset(0);
  gen.generateUntil(length);
  return { gen, specs };
}

function checkRows(rows) {
  for (const r of rows) {
    if (r.blocked === 'any') {
      // her tek şeridin kaçışı olmalı
      for (const b of [0, 1, 2]) {
        for (const lane of [0, 1, 2]) {
          if (!r.reach[lane] || lane !== b) continue;
          expect(r.dirs[lane].some((dir) => targetLane(lane, dir) !== b)).toBe(true);
        }
      }
      continue;
    }
    for (const lane of [0, 1, 2]) {
      if (!r.reach[lane] || !r.blocked.includes(lane)) continue;
      const escape = r.dirs[lane].some((dir) => !r.blocked.includes(targetLane(lane, dir)));
      expect(escape, `şerit ${lane} kaçışsız: ${JSON.stringify(r)}`).toBe(true);
    }
  }
}

describe('PatternGenerator adalet', () => {
  for (const stage of STAGES) {
    it(`aşama "${stage.name}": her engel satırı kaçınılabilir`, () => {
      for (let seed = 1; seed <= 12; seed++) {
        for (const biome of MAIN_BIOME_IDS) {
          const { gen } = run({ seed: seed * 31 + biome.length, stage, biome, length: Math.round(4000 * PACING.beatSpacing) }); // beat'ler %35 seyrek: ufku aynı oranda uzat
          expect(gen.rows.length).toBeGreaterThan(0);
          checkRows(gen.rows);
        }
      }
    });
  }

  it('işletme modu: engeller nadir, makaslar seyrek', () => {
    for (const st of STAGES) expect(st.obstacleChance).toBeLessThanOrEqual(0.1);
    const { gen, specs } = run({ seed: 21, stage: STAGES[2], length: 12000, dense: false });
    const sw = specs.filter((s) => s.kind === 'switch').map((s) => s.zone.d);
    expect(sw.length).toBeGreaterThan(3);
    let gap = 0;
    for (let i = 1; i < sw.length; i++) gap += sw[i] - sw[i - 1];
    gap /= sw.length - 1;
    expect(gap).toBeGreaterThan(600); // ~600 m'den seyrek (hızlı oyunda ≈ 60 sn'den uzun)
    expect(gen.rows.length).toBeLessThan(sw.length * 0.3);
  });

  it('engeller çapraz ray bölgesinin içine yerleştirilmez', () => {
    const { specs } = run({ seed: 7, stage: STAGES[4] });
    const zones = specs.filter((s) => s.kind === 'switch').map((s) => s.zone);
    const obs = specs.filter((s) => s.kind === 'obstacle' && s.behavior !== 'illusion');
    for (const o of obs) {
      for (const z of zones) {
        const inside = o.d > z.d - 1 && o.d < z.d + GAME.crossoverLength + 1;
        expect(inside, `engel ${o.d} makas ${z.d}`).toBe(false);
      }
    }
  });

  it('hız arttıkça engel satırları arası mesafe artar', () => {
    const avgGap = (speed) => {
      const { gen } = run({ seed: 3, stage: STAGES[2], speed, length: 8000 });
      const ds = gen.rows.map((r) => r.d);
      let s = 0;
      for (let i = 1; i < ds.length; i++) s += ds[i] - ds[i - 1];
      return s / (ds.length - 1);
    };
    expect(avgGap(36)).toBeGreaterThan(avgGap(20));
  });

  it('dinamik engeller kilit mesafesinde son şeritlerine yerleşir', () => {
    const { specs } = run({ seed: 11, stage: STAGES[4], length: 8000 });
    const shifts = specs.filter((s) => s.kind === 'obstacle' && s.behavior === 'laneShift');
    expect(shifts.length).toBeGreaterThan(0);
    for (const s of shifts) expect(s.params.keys[s.params.keys.length - 1].lane).toBe(s.lane);
  });

  it('içerik olayları ile üretim de adil kalır', () => {
    const gameplay = EVENTS.filter((e) => e.generate);
    for (const def of gameplay) {
      let p = null;
      const plan = (d) => {
        if (!p) p = { id: def.id, def, d0: d, d1: def.length ? d + def.length : null, oneShot: !def.length, done: false };
        if (d >= p.d0 && (p.d1 === null || d < p.d1)) {
          if (p.oneShot) {
            if (p.done) return null;
            p.done = true;
          }
          return { ...p, state: p.state, generate: (g, c, ev) => { const n = def.generate(g, c, p); if (p.oneShot) p.d1 = n; return n; } };
        }
        return null;
      };
      const { gen, specs } = run({ seed: 5, stage: STAGES[3], biome: 'ocean', length: 1500, plan });
      checkRows(gen.rows);
      expect(specs.length).toBeGreaterThan(0);
    }
  });
});
