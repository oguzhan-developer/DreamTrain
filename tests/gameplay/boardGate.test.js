import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { StopSystem, STOP } from '../../src/gameplay/StopSystem.js';
import { QUEUE } from '../../src/gameplay/PlatformQueue.js';
import { BoardGate, BOARD, DoorLocks } from '../../src/interior/DoorCoordinator.js';

const bus = { emit() {} };
const fig = (x, z) => {
  const f = new THREE.Group();
  f.add(new THREE.Group());
  f.position.set(x, 0.9, z);
  return f;
};
const doorU = [-36, -24, -12, 0];

/** Headless durak + InteriorGame'in iniş/biniş kapısı yapıştırıcısının vekili (_boardPlatform / tick mantığı) */
function setup(seed, { waiters = 14, leavers = 8, stuckInside = false } = {}) {
  let a = seed >>> 0;
  const r = () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296);
  const ss = new StopSystem(new THREE.Scene(), bus, { headless: true });
  ss.doorZs = () => doorU;
  const st = ss.plan(STOP.firstAt);
  st.group.position.set(0, 0, 0);
  st.state = 'stopped';
  st.announced = true;
  st.d = 1; // tren yakın: kuyruk planı çalışır
  ss._lastTrainD = 0;
  for (let i = 0; i < waiters; i++) {
    const side = r() < 0.5 ? -1 : 1;
    st.waiting.push({ fig: fig(side * (STOP.platformX + 1.4 + r()), doorU[0] + r() * 40), side, phase: r() * 6, variant: 'normal', lookId: `w${i}`, biome: null });
  }
  const env = { ss, st, inside: leavers, gate: new BoardGate(), boardedAt: null, leaving: [], r };
  ss.interiorAlighting = () => stuckInside || env.inside > 0;
  for (let i = 0; i < leavers; i++) env.leaving.push({ d: i % doorU.length, side: r() < 0.5 ? -1 : 1, start: 1 + i * 0.9, done: false, token: {}, owner: {}, fig: fig(0, doorU[i % doorU.length]) });
  // stopArrive: iniş işaretlenir, _boardPlatform kapıya takılır
  ss._planQueue(st);
  if (ss.alighting(st)) env.gate.arm(st);
  else {
    ss.boardWaiting(st);
    env.boardedAt = 0;
  }
  return env;
}

function run(env, maxT = 60, onFrame = null) {
  const { ss, st } = env;
  const dt = 0.05;
  for (let t = 0; t < maxT; t += dt) {
    for (const L of env.leaving) {
      if (!L.done && t >= L.start && ss.locks.tryAcquire(DoorLocks.key(doorU[L.d]), L.owner, 'leave')) {
        L.done = true;
        env.inside--;
        ss.locks.reassign(DoorLocks.key(doorU[L.d]), L.owner, L.token);
        L.fig.position.x = L.side * 0.55;
        st.group.add(L.fig);
        ss.adoptLeaver(st, L.fig, null, L.side, L.token);
        L.at = t;
      }
    }
    const before = st.waiting.map((w) => ({ x: w.fig.position.x, z: w.fig.position.z }));
    ss.update(dt, 0, 0, []);
    st.state = 'stopped';
    const bs = env.gate.tick(dt, ss.alighting(st));
    if (bs) {
      env.boardedAt = t;
      env.lockHeldAtBoard = ss.platformAlighting(st);
      env.insideAtBoard = env.inside;
      ss.boardWaiting(st);
    }
    onFrame?.(t, before);
    if (env.boardedAt !== null && t > env.boardedAt + 2) break;
  }
}

describe('İniş bitmeden biniş başlamaz', () => {
  it('BoardGate: inen kalmayınca ya da alightMax dolunca açılır; inen yokken hemen', () => {
    const g = new BoardGate();
    const s = {};
    g.arm(s);
    expect(g.tick(1, true)).toBe(null);
    expect(g.tick(1, true)).toBe(null);
    expect(g.tick(1, false)).toBe(s);
    expect(g.pending).toBe(null);
    g.arm(s);
    expect(g.tick(BOARD.alightMax - 0.1, true)).toBe(null);
    expect(g.tick(0.2, true)).toBe(s);
  });

  it('inen yokken biniş hemen başlar', () => {
    const env = setup(1, { leavers: 0 });
    expect(env.boardedAt).toBe(0);
    expect(env.st.waiting.some((w) => w.walk)).toBe(true);
  });

  it('inen varken kimse yürümez; son inen kapıyı bırakınca biniş başlar', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const env = setup(seed);
      expect(env.boardedAt, `seed ${seed}`).toBe(null);
      run(env, 80, () => {
        if (env.boardedAt === null) expect(env.st.waiting.some((w) => w.walk), `seed ${seed}`).toBe(false);
      });
      expect(env.boardedAt, `seed ${seed} biniş başladı`).not.toBe(null);
      const lastRelease = Math.max(...env.leaving.map((L) => L.at));
      expect(env.boardedAt, `seed ${seed}`).toBeGreaterThanOrEqual(lastRelease);
      expect(env.insideAtBoard).toBe(0);
      expect(env.lockHeldAtBoard).toBe(false);
      expect(env.st.walkers.every((w) => !w.lock)).toBe(true);
      expect(env.st.waiting.some((w) => w.walk)).toBe(true);
    }
  });

  it('kuyruk noktaları ve yürüyüşü inenlerin kapı koridorundan uzak durur (kapı ekseni ± güvenli mesafe)', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const env = setup(seed);
      let minD = Infinity;
      const check = () => {
        if (env.boardedAt !== null) return;
        for (const w of env.st.waiting) for (const dz of doorU) minD = Math.min(minD, Math.abs(w.fig.position.z - dz));
      };
      check();
      run(env, 80, check);
      // inenlerin yolu: kapı ekseninde (z = kapı) peron içine düz; gövde payı 2×0,3 → en az 1,3 m boşluk
      expect(minD, `seed ${seed}`).toBeGreaterThanOrEqual(1.3);
      expect(QUEUE.doorClear).toBeGreaterThanOrEqual(1.4);
    }
  });

  it('iniş sürerken yeniden dizilen (kayan) kuyruk kapı koridoruna girmez', () => {
    const env = setup(5, { waiters: 16, leavers: 6 });
    const { ss, st } = env;
    // durak gerçek kapı konumlarına oturunca planlanan noktalar kayar: kapılar 6 m kayar
    ss.doorZs = () => doorU.map((u) => u + 6);
    st.qSig = null;
    const half = QUEUE.doorClear - 0.1;
    const doors = () => ss.doorZs();
    let entered = 0;
    let moved = 0;
    const start = st.waiting.map((w) => w.fig.position.z);
    run(env, 80, (t, before) => {
      if (env.boardedAt !== null) return;
      moved = Math.max(moved, ...st.waiting.map((w, i) => Math.abs(w.fig.position.z - start[i])));
      st.waiting.forEach((w, i) => {
        for (const dz of doors()) if (Math.abs(before[i].z - dz) >= half - 1e-6 && Math.abs(w.fig.position.z - dz) < half - 1e-6) entered++;
      });
    });
    expect(moved).toBeGreaterThan(2); // kuyruk gerçekten kaydı
    expect(entered).toBe(0);
  });

  it('inen takılırsa (içeride hiç inmezse) en geç alightMax sn sonra biniş yine de başlar', () => {
    const env = setup(2, { leavers: 0, stuckInside: true });
    expect(env.boardedAt).toBe(null);
    run(env, 60);
    expect(env.boardedAt).not.toBe(null);
    expect(env.boardedAt).toBeGreaterThanOrEqual(BOARD.alightMax - 0.2);
    expect(env.boardedAt).toBeLessThan(BOARD.alightMax + 0.5);
  });
});
