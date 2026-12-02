import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { StopSystem, STOP } from '../../src/gameplay/StopSystem.js';
import { InteriorGame } from '../../src/interior/InteriorGame.js';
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
    for (let t = 0; t < 40; t += dt) {
      ss.update(dt, 0, 0, []);
      st.state = 'stopped';
      if (!L.fig.visible) {
        goneAt = t;
        break;
      }
      const moved = L.fig.position.distanceTo(lastPos);
      stillT = moved < 0.2 * dt ? stillT + dt : 0;
      maxStill = Math.max(maxStill, stillT);
      lastPos = L.fig.position.clone();
      if (lockFreeAt === null && !ss.locks.owns(L.token)) lockFreeAt = t;
      if (L.fig.scale.x < 0.99) scaleSeen = true;
      if (L.fig.rotation.y * 1 < 0 && Math.abs(Math.abs(L.fig.rotation.y) - Math.PI / 2) < 0.05 && Math.abs(L.fig.position.x) > STOP.platformX) inward = true; // trene dönük (el sallama)
    }
    expect(goneAt).not.toBeNull();
    expect(maxStill).toBeLessThan(0.3); // hiç durup beklemez
    expect(L.walks()).toBeGreaterThan(20); // bacak animasyonu sürekli çağrılır
    expect(lockFreeAt).not.toBeNull();
    expect(lockFreeAt).toBeLessThan(3); // eşikten ~1,5 m: ≈1,2 sn
    expect(scaleSeen).toBe(true); // ani değil, küçülerek
    expect(inward).toBe(false);
  });

  it('oyuncu yolunda dursa da beklemez, yana kayıp geçer', () => {
    const { ss, st } = stopEnv();
    const L = leaver(ss, st, 1, -12, { x: STOP.platformX + 0.4, z: -12 });
    const dt = 0.05;
    for (let t = 0; t < 4; t += dt) {
      ss.update(dt, 0, 0, []);
      st.state = 'stopped';
    }
    expect(Math.abs(L.fig.position.z + 12)).toBeGreaterThan(2);
  });

  it('kalkışta inenler anında gizlenmez, yürümeye devam edip kaybolur', () => {
    const { ss, st } = stopEnv();
    const L = leaver(ss, st, -1, -24);
    for (let t = 0; t < 1; t += 0.05) ss.update(0.05, 0, 0, []);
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
