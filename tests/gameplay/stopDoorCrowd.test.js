import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { StopSystem, STOP } from '../../src/gameplay/StopSystem.js';
import { DoorLocks } from '../../src/interior/WalkerQueue.js';

const bus = { emit() {} };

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

const fig = (x, z) => {
  const f = new THREE.Group();
  f.add(new THREE.Group());
  f.position.set(x, 0.9, z);
  return f;
};

/** Headless durak: 5 vagon → 4 körük kapısı (dünya z, istasyon z'si 0); kapı başına binen + inen, iç mekân yerine basit vekil */
function setup(seed, { boarders = 6, leavers = 4, player = null } = {}) {
  const r = rng(seed);
  const ss = new StopSystem(new THREE.Scene(), bus, { headless: true });
  const doorU = [-36, -24, -12, 0];
  ss.doorZs = () => doorU;
  const st = ss.plan(STOP.firstAt);
  st.group.position.set(0, 0, 0);
  st.state = 'stopped';
  st.announced = true;
  ss._lastTrainD = 0;
  if (player) st.player = player;
  const keys = doorU.map((u) => DoorLocks.key(u));
  const waiters = [];
  for (let d = 0; d < doorU.length; d++) {
    for (let i = 0; i < boarders; i++) {
      const side = r() < 0.5 ? -1 : 1;
      const w = { fig: fig(side * (STOP.platformX + 1.4 + r()), doorU[d] + (r() - 0.5) * 14), side, phase: r() * 6, variant: 'normal', lookId: `${d}-${i}`, biome: null };
      st.waiting.push(w);
      waiters.push({ w, d });
    }
  }
  ss.boardWaiting(st);
  const claimed = ss.claimBoarders(st);
  waiters.forEach(({ w, d: d0 }) => {
    const d = w.q ? w.q.door : d0; // kuyruğun kapısı (iç mekân da aynısını kullanır)
    const wk = w.walk;
    wk.entryU = doorU[d];
    wk.doorZ = doorU[d];
    ss.locks.pickDoor([{ key: keys[d], cost: 0 }], wk);
  });
  // inenler: iç mekândaki gibi kapıdan önce 'leave' sırasına girer, geçince peron figürüne devreder
  const leaving = [];
  for (let d = 0; d < doorU.length; d++) {
    for (let i = 0; i < leavers; i++) leaving.push({ d, side: r() < 0.5 ? -1 : 1, start: r() * 12, st: 'wait', token: {}, owner: {}, fig: fig(0, doorU[d]) });
  }
  ss.interiorAlighting = () => leaving.some((L) => L.st !== 'stepped'); // oyundaki gibi: içeride inen varken kapı erken bırakılmaz
  return { ss, st, doorU, keys, claimed, leaving, r };
}

function simulate(env, maxT = 300) {
  const { ss, st, doorU, keys, leaving } = env;
  const dt = 0.05;
  let violations = 0;
  let t = 0;
  const boarders = st.waiting.filter((w) => w.walk);
  for (; t < maxT; t += dt) {
    ss.locks.tick(dt);
    for (const L of leaving) {
      if (L.st === 'wait' && t >= L.start) {
        if (ss.locks.tryAcquire(keys[L.d], L.owner, 'leave')) {
          L.st = 'stepped';
          ss.locks.reassign(keys[L.d], L.owner, L.token);
          L.fig.position.x = L.side * 0.55;
          ss.adoptLeaver(st, L.fig, null, L.side, L.token);
          st.group.add(L.fig);
        }
      }
    }
    // iç mekân vekili: giren yolcu 1 sn sonra kapı kilidini bırakır (forced olanlar kilitsiz)
    for (const w of boarders) {
      const wk = w.walk;
      if (wk.entered && !wk.inDone) {
        wk.inT = (wk.inT || 0) + dt;
        if (wk.inT >= 1.2) {
          ss.locks.releaseOwner(wk);
          wk.inDone = true;
        }
      }
    }
    ss.update(dt, 0, 0, []); // locks.tick + _animate
    ss.locks.tick(0);
    st.state = 'stopped';
    // eşik: kapı önünde (peron kenarından treni doğru adım atan binen / henüz kenarda olan inen) aynı kapıda 2 kişi olmasın
    for (let d = 0; d < doorU.length; d++) {
      // aynı yönde akan binenler (≈1 m arayla) serbest; ihlal = karşı yönlü karşılaşma ya da iki inen
      let nb = 0;
      let nl = 0;
      for (const w of boarders) if (w.fig.visible && !w.walk.entered && w.walk.phase === 2 && Math.abs(w.walk.doorZ - doorU[d]) < 0.01 && Math.abs(w.fig.position.z - doorU[d]) < 0.8) nb++;
      for (const L of leaving) if (L.st === 'stepped' && L.fig.visible && L.d === d && Math.abs(L.fig.position.x) < STOP.platformX - 0.3) nl++;
      if ((nb && nl) || nl > 1) violations++;
    }
    const doneB = boarders.every((w) => w.walk.entered);
    const doneL = leaving.every((L) => L.st === 'stepped'); // durakta kaybolmazlar, inmiş olmaları yeter
    if (doneB && doneL && !ss.locks.map.size) break;
  }
  return { t, violations, boarded: boarders.filter((w) => w.walk.entered).length, total: boarders.length, forcedN: boarders.filter((w) => w.walk.forced).length };
}

describe('Durak kapı kalabalığı (headless StopSystem)', () => {
  it('çok yolcu: hepsi sınırlı sürede biner/iner, eşikte iki kişi olmaz', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const env = setup(seed);
      const o = simulate(env);
      expect(o.boarded, `seed ${seed}`).toBe(o.total);
      expect(o.violations, `seed ${seed}`).toBe(0);
      expect(o.t, `seed ${seed}`).toBeLessThan(280);
      expect(env.ss.locks.map.size).toBe(0);
    }
  }, 20000); // 30 tohumlu ağır benzetim: tek başına ≈1,5 sn, tam takımın paralel yükünde 5 sn'yi aşabilir

  it('kapı önünde donup kalan oyuncu bile kalıcı tıkanma yapmaz: yolcu yanından geçip içeri girer', () => {
    // oyuncu ilk kapının tam önünde peron kenarında durur
    const env = setup(7, { boarders: 3, leavers: 0, player: { x: STOP.platformX + 0.35, z: -36 } });
    const o = simulate(env, 200);
    expect(o.boarded).toBe(o.total);
    expect(o.t).toBeLessThan(60); // oyuncu ≈1,5 sn yolda durunca yanından geçilir: hard limite/bekçiye kalmaz
  });

  it('ready: kapıda yarım biniş/iniş varken false; kalkışta kesinleşir', () => {
    const env = setup(3);
    const { ss, st } = env;
    st.dwell = STOP.boardTime + 1;
    ss.update(0.05, 0, 0, []);
    st.state = 'stopped';
    st.dwell = STOP.boardTime + 1;
    expect(ss.ready(st)).toBe(false);
    expect(ss.toggleSwitch(0, 0).result).toBe('busy');
    for (let i = 0; i < 40; i++) ss.update(0.05, 0, 0, []);
    st.state = 'stopped';
    ss.finalizeDeparture(st);
    expect(st.waiting.filter((w) => w.walk).every((w) => w.walk.entered && !w.fig.visible)).toBe(true);
    expect(st.walkers.every((w) => !w.lock)).toBe(true);
    ss.locks.clear();
    expect(ss.doorBusy(st)).toBe(false);
    st.dwell = STOP.boardTime + 1;
    expect(ss.ready(st)).toBe(true);
    expect(ss.toggleSwitch(0, 0).result).toBe('depart');
  });
});
