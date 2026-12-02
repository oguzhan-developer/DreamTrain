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
  for (const type of ['boiler', 'passenger', 'dining', 'observation']) {
    it(`${type}: ön kapıdan arka kapıya yürünebilir`, () => {
      const layout = new TrainLayout(1, { dining: true, observation: true, collection: true });
      const car = layout.carOfType(type);
      buildCar(car, TRAIN_SKINS.brass, fakeTex, {});
      const from = { u: car.uStart + 0.4, v: 0 };
      const to = { u: car.uEnd - 0.4, v: 0 };
      expect(layout.walkable(from.u, from.v, PLAYER.radius), 'ön kapı ağzı açık').toBe(true);
      expect(layout.walkable(to.u, to.v, PLAYER.radius), 'arka kapı ağzı açık').toBe(true);
      expect(reachable(layout, from, to), 'vagon boyunca kesintisiz yol').toBe(true);
    });
  }

  it('yemekli vagon: ortada ≥ 0,75 m koridor, ocağa, dolaba ve masalara ulaşılır', () => {
    const layout = new TrainLayout(1, { dining: true, observation: true, collection: true });
    const car = layout.carOfType('dining');
    const view = buildCar(car, TRAIN_SKINS.brass, fakeTex, {});
    // her kesitte kesintisiz yürünebilir genişlik (yarıçapsız) en az 0,75 m
    for (let lu = 1; lu <= car.len - 1; lu += 0.5) {
      let best = 0;
      let run = 0;
      for (let v = -1.55; v <= 1.55; v += 0.05) {
        run = layout.walkable(car.uStart + lu, v, 0) ? run + 0.05 : 0;
        best = Math.max(best, run);
      }
      expect(best, `kesit ${lu}`).toBeGreaterThanOrEqual(0.75);
    }
    const start = { u: car.uStart + 0.4, v: 0 };
    // ocak ve dolap önündeki duruş noktaları (koridor tarafı); nesneler görünür etkileşim kutularıdır
    const stoveSpot = { u: car.uStart + view.kitchen.z + car.len / 2, v: -0.45 };
    expect(layout.walkable(stoveSpot.u, stoveSpot.v, PLAYER.radius), 'ocak önü açık').toBe(true);
    expect(reachable(layout, start, stoveSpot)).toBe(true);
    const kinds = [];
    view.group.traverse((o) => o.userData.interact && kinds.push(o.userData.interact.kind));
    for (const k of ['stove', 'stoveCabinet', 'pan', 'pantryDoor', 'pantryShelf', 'ingredient', 'recipeNote']) expect(kinds, k).toContain(k);
    expect(kinds.filter((k) => k === 'ingredient').length).toBeGreaterThanOrEqual(20);
    // ocak (+ altındaki dolap), malzeme dolabı ve tarif notu önünde duruş noktaları açık ve ulaşılabilir
    const kz = view.kitchen.z;
    const spots = { 'ocak dolabı': kz, 'malzeme dolabı': kz + 1.5, 'tarif notu': view.kitchen.note.hit.position.z };
    for (const [name, z] of Object.entries(spots)) {
      const spot = { u: car.uStart + z + car.len / 2, v: -0.4 };
      expect(layout.walkable(spot.u, spot.v, PLAYER.radius), `${name} önü açık`).toBe(true);
      expect(reachable(layout, start, spot), `${name} önüne ulaşılır`).toBe(true);
    }
    // 3 masa, 2'şer koltuk; masa koltukları sıradan koltuk listesine karışmaz
    expect(view.tables.length).toBe(3);
    expect(view.diningSeats.length).toBe(6);
    expect(view.seats.length).toBe(0);
    for (const t of view.tables) {
      const aisle = { u: car.uCenter + t.z, v: 0 };
      expect(layout.walkable(aisle.u, aisle.v, PLAYER.radius), 'masa önü koridoru açık').toBe(true);
    }
  });

  it('kazan dairesinde kazan kapağına ve kömüre ulaşılabilir', () => {
    const layout = new TrainLayout(1, { dining: true, observation: true, collection: true });
    const car = layout.carOfType('boiler');
    buildCar(car, TRAIN_SKINS.brass, fakeTex, {});
    const start = { u: car.uStart + 0.4, v: 0 };
    // kapak ve kömür önündeki duruş noktaları (koridor tarafı)
    const firebox = { u: car.uEnd - 1.6, v: 0 };
    expect(reachable(layout, start, firebox)).toBe(true);
    expect(CAR.halfWidth).toBeGreaterThan(1);
  });
});
