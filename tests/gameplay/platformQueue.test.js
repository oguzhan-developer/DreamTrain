import { describe, it, expect } from 'vitest';
import { planQueues, balanceDoors, QUEUE } from '../../src/gameplay/PlatformQueue.js';
import { buildPlatformArea, inside } from '../../src/interior/PlatformWalk.js';

const L = 96;
const PX = 2.15;
const W = 4.2;
const doors = [-30, -18, -6, 6, 18];
const area = buildPlatformArea({ platformX: PX, width: W, length: L, obstacles: [{ x0: PX + 2.4, x1: PX + 3.9, z0: -3, z1: 1 }, { x0: -PX - 3.9, x1: -PX - 2.4, z0: 12, z1: 15 }] });
const blockers = [{ x0: PX + 2, x1: PX + 4.3, z0: L / 2 - 10.5, z1: L / 2 - 5.5 }];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Peron kapı kuyrukları (saf)', () => {
  it('çakışma yok, peron sınırı ve engeller içinde, kapı önü boş, kapılar arasında dengeli', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const r = rng(seed);
      const n = 3 + Math.floor(r() * 30);
      const entries = Array.from({ length: n }, () => ({ side: r() < 0.5 ? -1 : 1, prefer: (r() - 0.5) * L }));
      const plan = planQueues({ entries, doors, length: L, platformX: PX, area, blockers });
      const placed = plan.filter(Boolean);
      expect(placed.length, `seed ${seed}`).toBe(n);
      plan.forEach((p, i) => {
        expect(Math.sign(p.x), `seed ${seed}`).toBe(entries[i].side);
        expect(inside(area, p.x, p.z, QUEUE.radius), `seed ${seed} sınır/engel`).toBe(true);
        expect(Math.abs(p.z)).toBeLessThanOrEqual(L / 2 - QUEUE.endPad + 1e-6);
        for (const dz of doors) expect(Math.abs(p.z - dz), `seed ${seed} kapı önü`).toBeGreaterThanOrEqual(QUEUE.doorClear - 0.05);
        if (p.x > 0) expect(p.x < PX + 2 || p.z < L / 2 - 10.5 - 0.3 || p.z > L / 2 - 5.5 + 0.3, 'salon').toBe(true);
      });
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) expect(Math.hypot(plan[i].x - plan[j].x, plan[i].z - plan[j].z), `seed ${seed} çakışma`).toBeGreaterThanOrEqual(QUEUE.minGap - 1e-6);
      for (const side of [-1, 1]) {
        const counts = doors.map(() => 0);
        plan.forEach((p, i) => {
          if (entries[i].side === side) counts[p.door]++;
        });
        expect(Math.max(...counts) - Math.min(...counts), `seed ${seed} denge`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('kapasiteye oranlı dağıtım: boş koltuğu olmayan kapıya yolcu atanmaz', () => {
    const entries = Array.from({ length: 6 }, (_, i) => ({ side: 1, prefer: i }));
    const d = balanceDoors(entries, [-12, 0, 12], [0, 5, 0]);
    expect(d.every((x) => x === 1)).toBe(true);
  });

  it('kapı yok: plan boş', () => {
    expect(planQueues({ entries: [{ side: 1 }], doors: [], length: L, platformX: PX })).toEqual([null]);
  });
});
