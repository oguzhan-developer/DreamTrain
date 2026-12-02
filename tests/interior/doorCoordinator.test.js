import { describe, it, expect } from 'vitest';
import { DoorLocks, Progress, DOOR } from '../../src/interior/DoorCoordinator.js';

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

describe('DoorLocks: kapı sırası', () => {
  it('inenler binenlerden önce geçer; aynı türde giriş sırası (FIFO)', () => {
    const L = new DoorLocks();
    const k = 1;
    const b1 = { n: 'b1' };
    const b2 = { n: 'b2' };
    const l1 = { n: 'l1' };
    expect(L.tryAcquire(k, b1, 'board')).toBe(true);
    expect(L.tryAcquire(k, b2, 'board')).toBe(false);
    expect(L.tryAcquire(k, l1, 'leave')).toBe(false);
    L.release(k, b1);
    expect(L.tryAcquire(k, b2, 'board')).toBe(false); // inen önde
    expect(L.tryAcquire(k, l1, 'leave')).toBe(true);
    L.release(k, l1);
    expect(L.tryAcquire(k, b2, 'board')).toBe(true);
  });

  it('istemeyen sıradan düşer, sahip bırakınca sıra bozulmaz', () => {
    const L = new DoorLocks();
    const a = {};
    const b = {};
    const c = {};
    L.tryAcquire(1, a, 'board');
    L.tryAcquire(1, b, 'board');
    L.tryAcquire(1, c, 'board');
    expect(L.queueOf(1)).toEqual([b, c]);
    for (let i = 0; i < 30; i++) {
      L.tryAcquire(1, c, 'board'); // yalnızca c ısrar eder
      L.tick(0.1);
    }
    expect(L.queueOf(1)).toEqual([c]);
    L.releaseOwner(a);
    expect(L.tryAcquire(1, c, 'board')).toBe(true);
  });

  it('yük dengeli kapı seçimi: eşit mesafede sıra uzamaz', () => {
    const L = new DoorLocks();
    const cnt = [0, 0];
    for (let i = 0; i < 20; i++) {
      const o = { i };
      const c = L.pickDoor([{ key: 0, cost: 5 }, { key: 1, cost: 5 }], o);
      cnt[c.key]++;
    }
    expect(Math.abs(cnt[0] - cnt[1])).toBeLessThanOrEqual(1);
    // çok daha yakın kapı yine tercih edilir (ceza sınırlı)
    const L2 = new DoorLocks();
    expect(L2.pickDoor([{ key: 0, cost: 1 }, { key: 1, cost: 20 }], {}).key).toBe(0);
  });
});

describe('Progress: bekçi', () => {
  it('hareket ederken takılmaz, durunca ve meşru bekleme yokken takılır', () => {
    const p = new Progress();
    for (let i = 0; i < 200; i++) expect(p.step(0.05, i * 0.08, 0)).toBe(false);
    let stuck = false;
    for (let i = 0; i < 100 && !stuck; i++) stuck = p.step(0.05, 16, 0);
    expect(stuck).toBe(true);
  });
  it('meşru beklemede takılma sayılmaz ama toplam süre sınırı vardır', () => {
    const p = new Progress();
    let t = 0;
    let stuck = false;
    while (!stuck && t < 200) {
      stuck = p.step(0.1, 0, 0, true);
      t += 0.1;
    }
    expect(t).toBeGreaterThan(DOOR.hardMax - 1);
    expect(t).toBeLessThan(DOOR.hardMax + 1);
  });
});

describe('Kapı stres testi (saf mantık)', () => {
  /** 5 vagon: 4 körük kapısı; kapı başına 6 binen + 4 inen, rastgele varış ve süreler, bazıları donar (bekçi çözer) */
  function run(seed) {
    const r = rng(seed);
    const L = new DoorLocks();
    const agents = [];
    for (let k = 0; k < 4; k++) {
      for (let i = 0; i < 10; i++) {
        const leave = i >= 6;
        agents.push({ key: k, kind: leave ? 'leave' : 'board', start: r() * 10, dur: 2 + r() * 4, frozen: r() < 0.1, st: 'new', x: 0, prog: new Progress(), forced: false });
      }
    }
    let violations = 0;
    let t = 0;
    const dt = 0.1;
    for (; t < 400 && agents.some((a) => a.st !== 'done'); t += dt) {
      L.tick(dt);
      for (const a of agents) {
        if (a.st === 'done' || t < a.start) continue;
        if (a.st === 'new' || a.st === 'wait') {
          const leaverQueued = a.kind === 'board' && L.queueOf(a.key).some((o) => o.kind === 'leave');
          if (L.tryAcquire(a.key, a, a.kind)) {
            if (leaverQueued) violations++; // inen sırada beklerken binen geçti
            a.st = 'in';
            a.t = 0;
            a.prog = new Progress();
          } else {
            a.st = 'wait';
            if (a.prog.step(dt, 0, 0, true)) {
              L.releaseOwner(a);
              a.st = 'done';
              a.forced = true;
            }
          }
        } else {
          if (!a.frozen) a.x += 1.3 * dt;
          a.t += dt;
          if (a.t >= a.dur && !a.frozen) {
            L.releaseOwner(a);
            a.st = 'done';
          } else if (a.prog.step(dt, a.x, 0, false)) {
            L.releaseOwner(a);
            a.st = 'done';
            a.forced = true;
          }
        }
      }
      for (let k = 0; k < 4; k++) {
        const inside = agents.filter((a) => a.key === k && a.st === 'in');
        if (inside.length > 1) violations++;
        if (inside.length === 1 && L.holder(k) !== inside[0]) violations++;
      }
    }
    return { t, violations, left: agents.filter((a) => a.st !== 'done').length, forced: agents.filter((a) => a.forced).length };
  }

  it('200 rastgele senaryo: hepsi sınırlı sürede biter, eşikte asla iki kişi yok, inen önce', () => {
    let totalForced = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const o = run(seed);
      expect(o.left, `seed ${seed}`).toBe(0);
      expect(o.violations, `seed ${seed}`).toBe(0);
      expect(o.t, `seed ${seed}`).toBeLessThan(200);
      totalForced += o.forced;
    }
    expect(totalForced).toBeGreaterThan(0); // donanlar bekçiyle çözülmüş
  });
});
