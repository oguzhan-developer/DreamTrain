import { describe, it, expect, vi, afterEach } from 'vitest';
import * as THREE from 'three';
import { StopSystem, STOP } from '../../src/gameplay/StopSystem.js';
import { InteriorGame } from '../../src/interior/InteriorGame.js';
import { CAR } from '../../src/interior/TrainLayout.js';
import { DoorLocks } from '../../src/interior/DoorCoordinator.js';

const bus = { emit() {} };
const doorU = [-36, -24, -12, 0];

function stopEnv() {
  const ss = new StopSystem(new THREE.Scene(), bus, { headless: true });
  ss.doorZs = () => doorU;
  const st = ss.plan(STOP.firstAt);
  st.group.position.set(0, 0, 0);
  st.state = 'stopped';
  st.announced = true;
  ss._lastTrainD = 0;
  return { ss, st };
}

function leaver(ss, st, side, z, player = null) {
  const fig = new THREE.Group();
  const body = new THREE.Group();
  let calls = 0;
  body.userData.updateWalk = () => calls++;
  fig.add(body);
  fig.position.set(side * 0.55, 0.9, z);
  st.group.add(fig);
  const token = {};
  ss.locks.tryAcquire(DoorLocks.key(z), token);
  if (player) st.player = player;
  ss.adoptLeaver(st, fig, body, side, token);
  return { fig, body, token, walks: () => calls };
}

describe('İnen yolcu: durmadan yürür, yumuşak kaybolur', () => {
  it('el sallama/bekleme yok: sürekli ilerler, bacak animasyonu çalışır, kilit ~1,5 m sonra bırakılır, solarak kaybolur', () => {
    const { ss, st } = stopEnv();
    const L = leaver(ss, st, 1, -12);
    const dt = 0.05;
    let lastPos = L.fig.position.clone();
    let stillT = 0;
    let maxStill = 0;
    let lockFreeAt = null;
    let scaleSeen = false;
    let goneAt = null;
    let inward = false;
    for (let t = 0; t < 150; t += dt) { // peronun ucuna kadar yürür
      ss.update(dt, 0, 0, []);
      st.state = 'stopped';
      if (!L.fig.visible) {
        goneAt = t;
        break;
      }
      const moved = L.fig.position.distanceTo(lastPos);
      stillT = moved < 0.2 * dt && st.walkers.find((w) => w.fig === L.fig).adopt.phase < 2 ? stillT + dt : 0; // yürüyüşü bitince durup raylara bakar
      maxStill = Math.max(maxStill, stillT);
      lastPos = L.fig.position.clone();
      if (lockFreeAt === null && !ss.locks.owns(L.token)) lockFreeAt = t;
      if (L.fig.scale.x < 0.99) scaleSeen = true;
      if (L.fig.rotation.y * 1 < 0 && Math.abs(Math.abs(L.fig.rotation.y) - Math.PI / 2) < 0.05 && Math.abs(L.fig.position.x) > STOP.platformX) inward = true; // trene dönük (el sallama)
    }
    expect(goneAt).toBeNull(); // tren duraktayken asla kaybolmaz
    expect(maxStill).toBeLessThan(0.3); // hiç durup beklemez
    expect(L.walks()).toBeGreaterThan(20); // bacak animasyonu sürekli çağrılır
    expect(lockFreeAt).not.toBeNull();
    expect(lockFreeAt).toBeLessThan(3); // eşikten ~1,5 m: ≈1,2 sn
    st.state = 'gone'; // kalkınca yumuşakça kaybolur
    for (let t = 0; t < 5 && L.fig.visible; t += dt) {
      ss.update(dt, 0, 0, []);
      if (L.fig.scale.x < 0.99) scaleSeen = true;
    }
    expect(L.fig.visible).toBe(false);
    expect(scaleSeen).toBe(true); // ani değil, küçülerek
  });

  it('oyuncu yolunda dursa da beklemez, yana kayıp geçer', () => {
    const { ss, st } = stopEnv();
    const L = leaver(ss, st, 1, -12, { x: STOP.platformX + 0.4, z: -12 });
    const dt = 0.05;
    for (let t = 0; t < 6; t += dt) {
      ss.update(dt, 0, 0, []);
      st.state = 'stopped';
    }
    expect(Math.abs(L.fig.position.z + 12)).toBeGreaterThan(2);
  });

  it('kalkışta inenler anında gizlenmez, yürümeye devam edip kaybolur', () => {
    const { ss, st } = stopEnv();
    const L = leaver(ss, st, -1, -24);
    for (let t = 0; t < 1; t += 0.05) ss.update(0.05, 0, 0, []);
    st.state = 'gone';
    ss.finalizeDeparture(st);
    expect(L.fig.visible).toBe(true);
    expect(ss.locks.owns(L.token)).toBe(false);
    for (let t = 0; t < 40 && L.fig.visible; t += 0.05) ss.update(0.05, 0, 0, []);
    expect(L.fig.visible).toBe(false);
  });

  it('bekleyen/binen peron figürünün holder\'ı bacak animasyonunu figüre iletir', () => {
    const { ss } = stopEnv();
    const { holder } = ss._figure('normal');
    expect(typeof holder.userData.updateWalk).toBe('function');
    expect(() => holder.userData.updateWalk(0.05)).not.toThrow();
  });
});

describe('İlk binen kapı ağzında takılmaz (InteriorGame._updateBoarder)', () => {
  function boarderCtx(player) {
    const locks = new DoorLocks();
    const owner = {};
    const car = { uCenter: 0, id: 1 };
    const snapped = [];
    const entryZ = 3;
    const n = {
      holder: new THREE.Group(),
      view: { car },
      seat: { x: 0.9, z: -1, facing: Math.PI / 2, side: 1, car },
      figure: { userData: { setPose() {} } },
      _sep: null,
      boarding: { phase: 0, t: 0, entryU: 6, owner, entryZ },
    };
    n.holder.position.set(0.45, 0, entryZ);
    locks.tryAcquire(DoorLocks.key(6), owner, 'board');
    const P = InteriorGame.prototype;
    const ctx = {
      game: { stops: { locks }, fps: { pos: player } },
      _legroomZ: P._legroomZ,
      _rowKey: P._rowKey,
      _snapBoarder: () => snapped.push(1),
    };
    return { ctx, n, snapped, locks, owner, P };
  }

  it('oyuncu kapı ağzında dururken bile ≤5 sn içinde içeri girer (bekçi/ışınlanma olmadan), kilit bırakılır', () => {
    const player = { u: 3, v: 0.3 }; // tam eşiğin içinde
    const { ctx, n, snapped, locks, owner, P } = boarderCtx(player);
    const dt = 0.05;
    let doneAt = null;
    let leftDoorAt = null;
    for (let t = 0; t < 30; t += dt) {
      P._updateBoarder.call(ctx, n, dt);
      if (leftDoorAt === null && !locks.owns(owner)) leftDoorAt = t;
      if (!n.boarding) {
        doneAt = t;
        break;
      }
    }
    expect(snapped.length).toBe(0);
    expect(leftDoorAt).not.toBeNull();
    expect(leftDoorAt).toBeLessThan(5);
    expect(doneAt).not.toBeNull();
    expect(n.holder.position.x).toBeCloseTo(0.9, 1);
  });
});

describe('Peron kenarı kapıya yaklaşma: deterministik öncelik (karşılıklı bekleme yok)', () => {
  const dus = [-30, -18];
  const mkFig = (x, z) => {
    const f = new THREE.Group();
    f.add(new THREE.Group());
    f.position.set(x, 0.9, z);
    return f;
  };

  function run(seed, stacked) {
    let a = seed >>> 0;
    const r = () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296);
    const ss = new StopSystem(new THREE.Scene(), bus, { headless: true });
    ss.doorZs = () => dus;
    const st = ss.plan(STOP.firstAt);
    st.group.position.set(0, 0, 0);
    st.state = 'stopped';
    st.announced = true;
    ss._lastTrainD = 0;
    const ws = [];
    for (let d = 0; d < 2; d++) {
      for (let i = 0; i < 5; i++) {
        const side = i % 2 ? 1 : -1;
        // kuyruktan ayrılmış, kapının iki yanında peron kenarı lanında (bazıları aynı noktada üst üste)
        const z = stacked ? dus[d] + (i < 3 ? -4.3 : 3.1) + (r() < 0.5 ? 0 : 0.02) : dus[d] - 4.5 + (i * 9) / 5 + r() * 0.3 + (side > 0 ? 0 : 0.05);
        const w = { fig: mkFig(side * 2.5, z), side, phase: r() * 6, variant: 'normal', lookId: `${d}${i}`, biome: null };
        st.waiting.push(w);
        w.walk = { delay: 0, phase: 1, edgeX: side * 2.5, entryU: dus[d], doorZ: dus[d], t: 0 };
        ss.locks.pickDoor([{ key: DoorLocks.key(dus[d]), cost: 0 }], w.walk);
        ws.push(w);
      }
    }
    const dt = 0.05;
    let minGap = Infinity;
    let t = 0;
    for (; t < 45; t += dt) {
      ss.update(dt, 0, 0, []);
      st.state = 'stopped';
      for (const w of ws) {
        const wk = w.walk;
        if (wk.entered && !wk.done) {
          wk.inT = (wk.inT || 0) + dt;
          if (wk.inT > 1.2) {
            ss.locks.releaseOwner(wk);
            wk.done = true;
          }
        }
      }
      if (t > 3 || !stacked) {
        for (let i = 0; i < ws.length; i++)
          for (let j = i + 1; j < ws.length; j++) {
            const A = ws[i];
            const B = ws[j];
            if (A.walk.entered || B.walk.entered || !A.fig.visible || !B.fig.visible || A.walk.phase === 2 || B.walk.phase === 2) continue;
            const gg = Math.hypot(A.fig.position.x - B.fig.position.x, A.fig.position.z - B.fig.position.z);
            minGap = Math.min(minGap, gg);
          }
      }
      if (ws.every((w) => w.walk.entered)) break;
    }
    return { t, minGap, all: ws.every((w) => w.walk.entered), forced: ws.filter((w) => w.walk.forced).length, hard: ws.some((w) => w.walk.prog?.age >= 60) };
  }

  for (const stacked of [false, true]) {
    it(`2 kapı × 5 binen (${stacked ? 'üst üste' : 'dağınık'}): hepsi <30 sn biner, ışınlanma/hard limit yok, figürler <0,4 m yaklaşmaz`, () => {
      for (let seed = 1; seed <= 20; seed++) {
        const o = run(seed, stacked);
        expect(o.all, `seed ${seed}`).toBe(true);
        expect(o.t, `seed ${seed}`).toBeLessThan(30);
        expect(o.forced, `seed ${seed}`).toBe(0);
        expect(o.hard).toBe(false);
        expect(o.minGap, `seed ${seed}`).toBeGreaterThanOrEqual(0.4);
      }
    });
  }
});

afterEach(() => vi.restoreAllMocks());

describe('Kuyruk kapısı = biniş kapısı (gerçek _spawnWaiting + kuyruk planı + boardWaiting + koltuk paylaştırma)', () => {
  const gap = CAR.gap;
  const doorU = [-36, -24, -12, 0];

  function scenario(seed, freePer, waiters) {
    let a = seed >>> 0;
    const r = () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296);
    vi.spyOn(Math, 'random').mockImplementation(r); // yerleşim/seçimler tohumlu: test tekrarlanabilir
    const ss = new StopSystem(new THREE.Scene(), bus, { headless: true });
    ss.doorZs = () => doorU;
    ss.trainLen = () => 60;
    ss.passengerCars = () => 4;
    const cars = [{ uStart: doorU[0] + gap / 2 - 11 }, ...doorU.map((u) => ({ uStart: u + gap / 2 }))]; // cars[k+1].uStart - gap/2 = doorU[k]
    const views = cars.map((c, i) => ({ seats: Array.from({ length: i === 0 ? 0 : freePer[i - 1] }, () => ({})) }));
    const free = (i) => views[i].seats.length;
    const share = (i) => (i < 0 || i >= cars.length ? 0 : free(i) / ((i > 0 ? 1 : 0) + (i < cars.length - 1 ? 1 : 0) || 1));
    ss.doorCaps = () => cars.slice(1).map((c, i) => Math.round(share(i) + share(i + 1)));
    const st = ss.plan(STOP.firstAt);
    st.group.position.set(0, 0, 0);
    st.state = 'stopped';
    st.announced = true;
    st.d = 1;
    st.biome = null;
    ss._lastTrainD = 0;
    ss._spawnWaiting(st, waiters);
    ss._planQueue(st);
    const total = views.reduce((n, v) => n + v.seats.length, 0);
    const count = ss.boardWaiting(st, total);
    const walkers = ss.claimBoarders(st);
    const queueDoor = walkers.map((wk) => wk.queueU);
    const ctx = { interior: { layout: { cars }, viewOf: (c) => views[cars.indexOf(c)] } };
    const alloc = InteriorGame.prototype._allocBoardSeats.call(ctx, walkers.slice(0, count));
    // InteriorGame._boardNow'ın kapı seçimi: koltuğun vagonunun, kuyruk kapısı olan kapısı
    const entry = walkers.map((wk, i) => {
      const c = alloc[i]?.carIdx;
      if (c === undefined) return null;
      const ds = [];
      if (c > 0) ds.push(cars[c].uStart - gap / 2);
      if (c < cars.length - 1) ds.push(cars[c + 1].uStart - gap / 2);
      return ds.find((u) => Math.abs(u - wk.queueU) < 0.05) ?? null;
    });
    return { ss, st, walkers, queueDoor, alloc, entry, count, r };
  }

  it('her binenin biniş kapısı kuyruk kapısıdır; peronda < 4 m yürür, ışınlanma yok, hepsi <60 sn biner', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const o = scenario(seed, [5, 4, 5, 4], 18);
      const { ss, st, walkers } = o;
      expect(o.count, `seed ${seed}`).toBeGreaterThan(10);
      o.entry.forEach((u, i) => {
        expect(u, `seed ${seed} #${i}`).not.toBeNull();
        expect(u, `seed ${seed} #${i}`).toBe(o.queueDoor[i]);
      });
      const items = st.waiting.filter((w) => w.walk);
      items.forEach((w, n) => {
        w.walk.entryU = w.walk.queueU;
        w.walk.doorZ = w.walk.queueU;
        ss.locks.pickDoor([{ key: DoorLocks.key(w.walk.queueU), cost: 0 }], w.walk);
        w.pathStart = w.fig.position.clone();
        w.path = 0;
        w.lastP = w.fig.position.clone();
      });
      const dt = 0.05;
      let t = 0;
      for (; t < 60; t += dt) {
        ss.update(dt, 0, 0, []);
        st.state = 'stopped';
        for (const w of items) {
          const wk = w.walk;
          w.path += w.fig.position.distanceTo(w.lastP);
          w.lastP.copy(w.fig.position);
          if (wk.entered && !wk.done) {
            wk.inT = (wk.inT || 0) + dt;
            if (wk.inT > 1.2) {
              ss.locks.releaseOwner(wk);
              wk.done = true;
            }
          }
        }
        if (items.every((w) => w.walk.entered)) break;
      }
      expect(items.every((w) => w.walk.entered), `seed ${seed}`).toBe(true);
      expect(items.filter((w) => w.walk.forced).length, `seed ${seed}`).toBe(0);
      expect(t, `seed ${seed}`).toBeLessThan(60);
      for (const w of items) expect(Math.abs(w.pathStart.z - w.walk.doorZ), `seed ${seed}`).toBeLessThan(4);
    }
  }, 20000); // 15 tohumlu ağır benzetim: tek başına ≈2,5 sn, tam takımın paralel yükünde 5 sn'yi aşabilir
});
