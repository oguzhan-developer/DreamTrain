import { describe, it, expect } from 'vitest';
import { buildPlatformArea, doorPockets, moveOnPlatform, nearestDoor, inside, WALK } from '../../src/interior/PlatformWalk.js';

const PX = 2.15;
const W = 4.2;
const LEN = 80;
const R = 0.28;
const mk = (extra = {}) => buildPlatformArea({ platformX: PX, width: W, length: LEN, gaps: [{ side: -1, z0: -10.2, z1: 10.2 }, { side: 1, z0: 13.4, z1: 22.6 }], obstacles: [], ...extra });
const walk = (area, pos, dx, dz, n) => {
  for (let i = 0; i < n; i++) moveOnPlatform(area, pos, { dx, dz }, R);
  return pos;
};

describe('PlatformWalk', () => {
  it('raya doğru yürüyen iç kenarda durur', () => {
    const a = mk();
    for (const s of [-1, 1]) {
      const p = walk(a, { x: s * 3.5, z: 30 }, -s * 0.06, 0, 200);
      expect(Math.abs(p.x)).toBeGreaterThanOrEqual(PX + 0.75 - R);
      expect(Math.abs(p.x)).toBeLessThan(PX + 0.75 + 0.1);
    }
  });

  it('kapı cebinde iç kenar platformX+0.2 olur, cep dışında olmaz', () => {
    const a = doorPockets(mk(), [{ z: 20 }]);
    const inPocket = walk(a, { x: 3.5, z: 20 }, -0.06, 0, 200);
    expect(inPocket.x).toBeLessThan(PX + 0.25);
    expect(inPocket.x).toBeGreaterThanOrEqual(PX + WALK.pocketX);
    const outside = walk(a, { x: 3.5, z: 25 }, -0.06, 0, 200);
    expect(outside.x).toBeGreaterThanOrEqual(PX + 0.75);
  });

  it('peron ucunda |z| <= boy/2 - 0.6', () => {
    const a = mk();
    for (const e of [-1, 1]) {
      const p = walk(a, { x: 4, z: 0 }, 0, e * 0.06, 2000);
      expect(Math.abs(p.z)).toBeLessThanOrEqual(LEN / 2 - 0.6);
    }
  });

  it('parmaklık boşluğundan (bina önü) dışarı çıkılamaz', () => {
    const a = mk();
    const left = walk(a, { x: -4, z: 0 }, -0.06, 0, 300);
    expect(Math.abs(left.x)).toBeLessThanOrEqual(PX + W - WALK.gapDepth);
    const right = walk(a, { x: 4, z: 18 }, 0.06, 0, 300);
    expect(right.x).toBeLessThanOrEqual(PX + W - WALK.gapDepth);
  });

  it('engel kutusuna çapraz yürüyen yüzey boyunca kayar', () => {
    const a = mk({ obstacles: [{ x0: 4.0, x1: 4.6, z0: -1, z1: 1 }] });
    const p = { x: 3.0, z: -0.8 };
    walk(a, p, 0.03, 0.03, 40);
    expect(p.x).toBeLessThanOrEqual(4.0 - R + 1e-9);
    expect(p.x).toBeGreaterThan(3.6);
    expect(p.z).toBeGreaterThan(-0.8 + 0.5);
  });

  it('nearestDoor 1,2 m içinde en yakın kapıyı verir, dışında null', () => {
    const a = doorPockets(mk(), [{ z: 5 }, { z: 15 }]);
    expect(nearestDoor(a, { x: 3, z: 6 }, 1.2)).toEqual({ z: 5, side: 1 });
    expect(nearestDoor(a, { x: -3, z: 14.5 }, 1.2)).toEqual({ z: 15, side: -1 });
    expect(nearestDoor(a, { x: 3, z: 10 }, 1.2)).toBeNull();
    expect(nearestDoor(a, { x: 5.5, z: 5 }, 1.2)).toBeNull();
  });

  it('1000 rastgele harekette alan dışına çıkılmaz', () => {
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const a = doorPockets(mk({ obstacles: [{ x0: 3.6, x1: 4.2, z0: 8, z1: 9.8 }, { x0: -4.6, x1: -4.0, z0: -20, z1: -18 }] }), [{ z: 3 }, { z: -12 }, { z: 20 }]);
    const p = { x: 3.5, z: 0 };
    for (let i = 0; i < 1000; i++) {
      moveOnPlatform(a, p, { dx: (rnd() - 0.5) * 1.2, dz: (rnd() - 0.5) * 1.2 }, R);
      expect(inside(a, p.x, p.z, R)).toBe(true);
    }
  });

  it('hareketli engele (yolcu) çarpmaz, içindeyse çıkabilir', () => {
    const a = { ...mk(), dyn: [{ x0: 3.9, x1: 4.3, z0: 4.8, z1: 5.2 }] };
    const p = { x: 3.2, z: 5 };
    walk(a, p, 0.03, 0, 60);
    expect(p.x).toBeLessThanOrEqual(3.9 - R + 1e-9);
    const q = { x: 4.1, z: 5 }; // içine düşmüş
    walk(a, q, -0.03, 0, 40);
    expect(q.x).toBeLessThan(4.1);
  });
});
