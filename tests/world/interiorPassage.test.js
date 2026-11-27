// Gerçek vagon modelleriyle (engeller dahil) her vagonda ön kapıdan arka kapıya yürünebilir bir yol olduğunu doğrular.
import { describe, it, expect } from 'vitest';
import { TrainLayout, CAR } from '../../src/interior/TrainLayout.js';
import { buildCar } from '../../src/interior/CarBuilder.js';
import { TRAIN_SKINS } from '../../src/train/TrainSkins.js';
import { PLAYER } from '../../src/config/gameConfig.js';

if (typeof globalThis.document === 'undefined') {
  const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k, v) => ((t[k] = v), true) });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }) };
}

const fakeTex = { texture: null, canvas: { width: 1, height: 1 }, ctx: {} };

/** Izgara üzerinde BFS: (u0,v0) → (u1,v1) erişilebilir mi */
function reachable(layout, from, to, step = 0.1) {
  const key = (u, v) => `${Math.round(u / step)},${Math.round(v / step)}`;
  const seen = new Set([key(from.u, from.v)]);
  const q = [from];
  while (q.length) {
    const p = q.shift();
    if (Math.abs(p.u - to.u) < step * 1.5 && Math.abs(p.v - to.v) < step * 1.5) return true;
    for (const [du, dv] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const n = { u: p.u + du, v: p.v + dv };
      const k = key(n.u, n.v);
      if (seen.has(k) || !layout.walkable(n.u, n.v, PLAYER.radius)) continue;
      seen.add(k);
      q.push(n);
    }
  }
  return false;
}

describe('Tren içi geçiş', () => {
  for (const type of ['boiler', 'passenger', 'observation']) {
    it(`${type}: ön kapıdan arka kapıya yürünebilir`, () => {
      const layout = new TrainLayout(1);
      const car = layout.carOfType(type);
      buildCar(car, TRAIN_SKINS.brass, fakeTex, {});
      const from = { u: car.uStart + 0.4, v: 0 };
      const to = { u: car.uEnd - 0.4, v: 0 };
      expect(layout.walkable(from.u, from.v, PLAYER.radius), 'ön kapı ağzı açık').toBe(true);
      expect(layout.walkable(to.u, to.v, PLAYER.radius), 'arka kapı ağzı açık').toBe(true);
      expect(reachable(layout, from, to), 'vagon boyunca kesintisiz yol').toBe(true);
    });
  }

  it('kazan dairesinde kazan kapağına ve kömüre ulaşılabilir', () => {
    const layout = new TrainLayout(1);
    const car = layout.carOfType('boiler');
    buildCar(car, TRAIN_SKINS.brass, fakeTex, {});
    const start = { u: car.uStart + 0.4, v: 0 };
    // kapak ve kömür önündeki duruş noktaları (koridor tarafı)
    const firebox = { u: car.uEnd - 1.6, v: 0 };
    expect(reachable(layout, start, firebox)).toBe(true);
    expect(CAR.halfWidth).toBeGreaterThan(1);
  });
});
