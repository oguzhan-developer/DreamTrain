// Karşılıklı kaldırımlardan aynı körük kapısına biniş: iki taraf aynı anda kapı boşluğuna girip ortada çarpışmamalı.
// Gerçek peron yürüyüşü (StopSystem) + gerçek iç yürüyüş (InteriorGame._updateBoarder) aynı kapı kilidini paylaşarak birlikte çalışır.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { StopSystem, STOP } from '../../src/gameplay/StopSystem.js';
import { InteriorGame } from '../../src/interior/InteriorGame.js';
import { DoorLocks, FIRST_SIDE } from '../../src/interior/DoorCoordinator.js';
import { CAR } from '../../src/interior/TrainLayout.js';

const bus = { emit() {} };
const P = InteriorGame.prototype;

/**
 * spec: [{ side, z (kapıya göre peron konumu), lane (true: peron kenarında, kapıya yürüyor) }]
 * doors: kapıların u değerleri; her yolcu spec.door indeksli kapıya biner.
 */
function scene(spec, { doors = [0], seed = 1, player = { u: 1e4, v: 0 } } = {}) {
  let a = seed >>> 0;
  const r = () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296);
  const ss = new StopSystem(new THREE.Scene(), bus, { headless: true });
  ss.doorZs = () => doors;
  const st = ss.plan(STOP.firstAt);
  st.group.position.set(0, 0, 0);
  st.state = 'stopped';
  st.announced = true;
  ss._lastTrainD = 0;
  const people = spec.map((s, i) => {
    const doorU = doors[s.door || 0];
    const fig = new THREE.Group();
    fig.add(new THREE.Group());
    const edgeX = s.side * (STOP.platformX + 0.35);
    fig.position.set(s.lane ? edgeX : s.side * (STOP.platformX + 1.2 + r() * 0.8), 0.9, doorU + s.z);
    const w = { fig, side: s.side, phase: r() * 6, variant: 'normal', lookId: String(i), biome: null };
    const entryU = s.u ?? doorU; // s.u: aynı kapının öbür vagondan hesaplanmış (kayan nokta gürültülü) değeri
    w.walk = { delay: s.delay || 0, phase: s.lane ? 1 : 0, edgeX, entryU, doorZ: doorU, t: 0, side: s.side };
    st.waiting.push(w);
    ss.locks.pickDoor([{ key: DoorLocks.key(entryU), cost: 0 }], w.walk);
    // iç mekân: kapının iki yanındaki vagonlara dağılır (biri öndeki, biri arkadaki vagona gider: körükte yollar kesişir)
    const dir = s.dir ?? (i % 2 ? 1 : -1);
    const car = { uCenter: doorU, id: 1 + (s.door || 0) * 2 + (dir > 0 ? 1 : 0) };
    const row = Math.floor(i / 2);
    const seat = { x: (i % 4 < 2 ? 0.9 : -0.9), z: dir * (2 + row * 1.6), facing: dir > 0 ? 0 : Math.PI, side: i % 4 < 2 ? 1 : -1, car };
    return { w, spec: s, seat, car, doorU, n: null, enterT: null, phase2T: null, seatedT: null, holdFor: s.holdFor || 0 };
  });
  const snapped = [];
  const ctx = {
    game: { stops: { locks: ss.locks }, fps: { pos: player } },
    _legroomZ: P._legroomZ,
    _rowKey: P._rowKey,
    _snapBoarder: (n) => {
      snapped.push(n);
      ss.locks.releaseOwner(n.boarding?.owner);
      n.boarding = null;
    },
  };
  return { ss, st, people, ctx, snapped };
}

/** Benzetimi koşar; karşı taraflardan iki kişinin kapı bölgesinde en çok ne kadar yaklaştığını ölçer */
function run(env, maxT = 60) {
  const { ss, st, people, ctx } = env;
  const dt = 0.05;
  let t = 0;
  let minOpp = Infinity;
  for (; t < maxT; t += dt) {
    ss.update(dt, 0, 0, []);
    st.state = 'stopped';
    for (const p of people) {
      const wk = p.w.walk;
      if (p.phase2T == null && wk.phase === 2) p.phase2T = t;
      if (wk.entered && !p.n) {
        // InteriorGame: kapıdan giren figür iç mekânda kapı ağzında belirir (bkz. boardWalk → boarding)
        const holder = new THREE.Group();
        holder.position.set(wk.enteredX ?? p.spec.side * 0.45, 0, 0);
        p.n = { holder, view: { car: p.car }, seat: p.seat, figure: { userData: { setPose() {} } }, _sep: null, boarding: { phase: 0, t: 0, entryU: p.doorU, owner: wk, entryZ: 0 } };
        p.enterT = t;
      }
      // holdFor: koridor dolu (WalkerSeparation) — iç yolcu kapı ağzında bir süre bekler
      if (p.n) p.n._sep = p.holdFor > 0 && t - p.enterT < p.holdFor ? { hold: true } : null;
      if (p.n?.boarding) {
        P._updateBoarder.call(ctx, p.n, dt);
        if (!p.n.boarding && p.seatedT == null) p.seatedT = t;
      }
    }
    // kapı bölgesindeki kişiler (kapı merkezine göre x, dz): basamaktaki peron yolcusu ve körükteki iç yolcu
    const zone = [];
    for (const p of people) {
      const wk = p.w.walk;
      if (!wk.entered && wk.phase === 2) zone.push({ p, x: p.w.fig.position.x, z: p.w.fig.position.z - wk.doorZ });
      else if (p.n?.boarding && Math.abs(p.n.holder.position.z) < 1.2) zone.push({ p, x: p.n.holder.position.x, z: p.n.holder.position.z });
    }
    for (let i = 0; i < zone.length; i++)
      for (let j = i + 1; j < zone.length; j++) {
        const A = zone[i];
        const B = zone[j];
        if (A.p.spec.side === B.p.spec.side || A.p.doorU !== B.p.doorU) continue;
        minOpp = Math.min(minOpp, Math.hypot(A.x - B.x, A.z - B.z));
      }
    if (people.every((p) => p.seatedT != null)) break;
  }
  return { t, minOpp, forced: people.filter((p) => p.w.walk.forced).length, snapped: env.snapped.length, all: people.every((p) => p.seatedT != null) };
}

describe('Karşılıklı kaldırımdan aynı kapıya biniş', () => {
  it('ilk taraf sol peron', () => {
    expect(FIRST_SIDE).toBe(-1);
  });

  it('boş tren, iki kaldırımdan birer yolcu aynı anda kapıya gelir: ortada çarpışmazlar, önce sol biner', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const env = scene([{ side: 1, z: 1.2, lane: true }, { side: -1, z: -1.2, lane: true }], { seed });
      const o = run(env);
      expect(o.all, `seed ${seed}`).toBe(true);
      expect(o.forced + o.snapped, `seed ${seed}`).toBe(0);
      expect(o.minOpp, `seed ${seed}`).toBeGreaterThan(1.2); // karşı taraflar kapı bölgesinde hiç yan yana gelmez
      const [right, left] = env.people;
      expect(right.phase2T, `seed ${seed}`).toBeGreaterThan(left.enterT); // sağdaki, soldaki içeri girmeden basamağa çıkmaz
      expect(o.t, `seed ${seed}`).toBeLessThan(15);
    }
  });

  it('sağdaki kapıya önce gelse de sol peron binene kadar sırada bekler (binmez)', () => {
    const env = scene([{ side: 1, z: 0.9, lane: true }, { side: -1, z: -5, lane: true }]);
    const o = run(env);
    const [right, left] = env.people;
    expect(o.all).toBe(true);
    expect(o.forced + o.snapped).toBe(0);
    expect(right.phase2T).toBeGreaterThan(left.enterT);
    expect(o.minOpp).toBeGreaterThan(1.2);
  });

  it('3 sol + 3 sağ: önce soldakilerin hepsi, sonra sağdakiler; karşı taraflar kapıda hiç karşılaşmaz', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const spec = [];
      for (let i = 0; i < 6; i++) spec.push({ side: i % 2 ? 1 : -1, z: (i < 3 ? -1 : 1) * (1 + (i % 3) * 1.1), lane: false });
      const env = scene(spec, { seed });
      const o = run(env);
      expect(o.all, `seed ${seed}`).toBe(true);
      expect(o.forced + o.snapped, `seed ${seed}`).toBe(0);
      expect(o.minOpp, `seed ${seed}`).toBeGreaterThan(1.2);
      const lefts = env.people.filter((p) => p.spec.side === FIRST_SIDE);
      const rights = env.people.filter((p) => p.spec.side !== FIRST_SIDE);
      const lastLeftIn = Math.max(...lefts.map((p) => p.enterT));
      for (const p of rights) expect(p.phase2T, `seed ${seed}`).toBeGreaterThan(lastLeftIn);
      expect(o.t, `seed ${seed}`).toBeLessThan(40);
    }
  });

  it('iki kapı, iki taraf, karışık sıra: her kapıda karşı taraflar karşılaşmaz, kapılar birbirini beklemez', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const spec = [];
      for (let d = 0; d < 2; d++) for (let i = 0; i < 4; i++) spec.push({ door: d, side: (i + d + seed) % 2 ? 1 : -1, z: (i % 2 ? 1 : -1) * (1 + Math.floor(i / 2) * 1.2), lane: false });
      const env = scene(spec, { doors: [-12, 0], seed });
      const o = run(env);
      expect(o.all, `seed ${seed}`).toBe(true);
      expect(o.forced + o.snapped, `seed ${seed}`).toBe(0);
      expect(o.minOpp, `seed ${seed}`).toBeGreaterThan(1.2);
      expect(o.t, `seed ${seed}`).toBeLessThan(40);
    }
  });

  it('aynı kapının öndeki ve arkadaki vagondan hesaplanan u değeri aynı kilit anahtarını verir (uzun tren)', () => {
    const lens = [6, 7, 10, 10, 10, 9, 10, 10, 8, 8, 8, 10, 10, 10, 9];
    let u = 0;
    const cars = lens.map((l) => {
      const c = { uStart: u, uEnd: u + l };
      u = c.uEnd + CAR.gap;
      return c;
    });
    for (let i = 1; i < cars.length; i++) expect(DoorLocks.key(cars[i - 1].uEnd + CAR.gap / 2), `kapı ${i}`).toBe(DoorLocks.key(cars[i].uStart - CAR.gap / 2));
    expect(DoorLocks.key(70.45)).toBe(DoorLocks.key(70.44999999999999));
    expect(DoorLocks.key(70.45)).not.toBe(DoorLocks.key(70.35)); // komşu değerler ayrı kalır
  });

  it('uzun trende iki kaldırım aynı kapıyı farklı vagondan hesaplasa da tek kilit: aynı anda girmezler', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const env = scene([{ side: 1, z: 1.0, lane: true, u: 70.44999999999999 }, { side: -1, z: -1.0, lane: true, u: 70.45 }], { doors: [70.45], seed });
      const o = run(env);
      expect(o.all, `seed ${seed}`).toBe(true);
      expect(o.forced + o.snapped, `seed ${seed}`).toBe(0);
      expect(o.minOpp, `seed ${seed}`).toBeGreaterThan(1.2);
      const [right, left] = env.people;
      expect(right.phase2T, `seed ${seed}`).toBeGreaterThan(left.enterT);
    }
  });

  it('ilk binen körükte bekletilirse (koridor dolu) karşı taraf kapıya girmez, o çıkınca girer', () => {
    const env = scene([{ side: -1, z: -1.0, lane: true, holdFor: 2.5 }, { side: 1, z: 1.0, lane: true }]);
    const o = run(env);
    const [left, right] = env.people;
    expect(o.all).toBe(true);
    expect(o.forced + o.snapped).toBe(0);
    expect(o.minOpp).toBeGreaterThan(1.2);
    expect(right.phase2T).toBeGreaterThan(left.enterT + 2.5); // bekletme bitmeden basamağa çıkmadı
  });

  it('stres: 30 rastgele durak (1–3 kapı, 2–9 binen, iki taraf): hepsi biner, karşı taraflar kapıda karşılaşmaz', () => {
    for (let seed = 1; seed <= 30; seed++) {
      let a = seed * 7919;
      const r = () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296);
      const nd = 1 + Math.floor(r() * 3);
      const doors = [-24, -12, 0].slice(0, nd);
      const k = 2 + Math.floor(r() * 8);
      const spec = Array.from({ length: k }, () => ({ door: Math.floor(r() * nd), side: r() < 0.5 ? -1 : 1, z: (r() < 0.5 ? -1 : 1) * (0.8 + r() * 3), lane: r() < 0.4, delay: r() < 0.3 ? r() * 2 : 0 }));
      const env = scene(spec, { doors, seed });
      const o = run(env, 90);
      expect(o.all, `seed ${seed}`).toBe(true);
      expect(o.forced, `seed ${seed}`).toBe(0);
      expect(o.minOpp, `seed ${seed}`).toBeGreaterThan(1.0);
      expect(o.t, `seed ${seed}`).toBeLessThan(60);
    }
  });

  it('tek taraftan binenler eskisi gibi art arda akar (beklemeden)', () => {
    const spec = [0, 1, 2, 3].map((i) => ({ side: 1, z: (i % 2 ? 1 : -1) * (1 + Math.floor(i / 2) * 1.2), lane: true }));
    const env = scene(spec);
    const o = run(env);
    expect(o.all).toBe(true);
    expect(o.forced + o.snapped).toBe(0);
    expect(o.t).toBeLessThan(14);
  });
});
