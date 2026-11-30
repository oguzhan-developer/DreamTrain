import { describe, it, expect } from 'vitest';
import { Q, blockerAhead, yieldsTo, refugeOffset, DoorLocks } from '../../src/interior/WalkerQueue.js';
import { separate } from '../../src/interior/WalkerSeparation.js';

describe('blockerAhead', () => {
  it('yolun hemen önündeki yakın kişiyi bulur', () => {
    const o = { u: 0.6, v: 0.1 };
    expect(blockerAhead({ u: 0, v: 0, du: 1, dv: 0 }, [o])).toBe(o);
  });
  it('arkadakini, uzaktakini ve yan şeritteki kişiyi engel saymaz', () => {
    const me = { u: 0, v: 0, du: 1, dv: 0 };
    expect(blockerAhead(me, [{ u: -0.5, v: 0 }])).toBeNull(); // arkada
    expect(blockerAhead(me, [{ u: Q.ahead + 0.2, v: 0 }])).toBeNull(); // uzakta
    expect(blockerAhead(me, [{ u: 0.5, v: Q.body + 0.1 }])).toBeNull(); // yan şeritte
  });
  it('yanal yürüyüşte de (koridora çıkarken) çalışır', () => {
    const o = { u: 0.1, v: -0.6 };
    expect(blockerAhead({ u: 0, v: 0, du: 0, dv: -0.05 }, [o])).toBe(o);
  });
  it('en yakın engeli döndürür; durağan (yönsüz) yürüyen engel aramaz', () => {
    const a = { u: 0.7, v: 0 };
    const b = { u: 0.4, v: 0 };
    expect(blockerAhead({ u: 0, v: 0, du: 1, dv: 0 }, [a, b])).toBe(b);
    expect(blockerAhead({ u: 0, v: 0, du: 0, dv: 0 }, [a, b])).toBeNull();
  });
  it('iç içe geçmiş ikiliden yalnızca öncelikli olmayan durur (yön gözetmeden)', () => {
    const hi = { u: 0, v: 0, rank: 0, id: 0 };
    const lo = { u: 0.05, v: 0, rank: 1, id: 1 };
    expect(blockerAhead({ u: 0.05, v: 0, du: 1, dv: 0, rank: 1, id: 1 }, [hi])).toBe(hi); // yol veren, arkada kalsa da durur
    expect(blockerAhead({ u: 0, v: 0, du: -1, dv: 0, rank: 0, id: 0 }, [lo])).toBeNull(); // öncelikli uzaklaşır
  });
});

describe('yieldsTo / refugeOffset', () => {
  it('sıralaması büyük olan yol verir, eşitse kimliği büyük olan', () => {
    expect(yieldsTo({ rank: 3 }, { rank: 1 })).toBe(true);
    expect(yieldsTo({ rank: 1 }, { rank: 3 })).toBe(false);
    expect(yieldsTo({ rank: 1, id: 5 }, { rank: 1, id: 2 })).toBe(true);
  });
  it('koltuk sırası boşluğu koltuk tarafında |v| = refuge', () => {
    expect(0.1 + refugeOffset(1, 0.1)).toBeCloseTo(Q.refuge);
    expect(-0.2 + refugeOffset(-1, -0.2)).toBeCloseTo(-Q.refuge);
  });
});

describe('DoorLocks', () => {
  it('aynı anda tek kişi: ikinci alamaz, bırakınca alır', () => {
    const L = new DoorLocks();
    const k = DoorLocks.key(12.3);
    expect(L.tryAcquire(k, 'a')).toBe(true);
    expect(L.tryAcquire(k, 'a')).toBe(true); // sahibi yine alabilir
    expect(L.tryAcquire(k, 'b')).toBe(false);
    expect(L.busyFor(k, 'b')).toBe(true);
    expect(L.busyFor(k, 'a')).toBe(false);
    L.release(k, 'b'); // sahibi olmayan bırakamaz
    expect(L.holder(k)).toBe('a');
    L.release(k, 'a');
    expect(L.tryAcquire(k, 'b')).toBe(true);
  });
  it('iki yan kapı aynı körük kilidini paylaşır (anahtar yalnızca u\'ya bağlı)', () => {
    expect(DoorLocks.key(5.0004)).toBe(DoorLocks.key(5.0));
  });
  it('sahip devri, toplu bırakma ve zaman aşımı', () => {
    const L = new DoorLocks();
    L.tryAcquire(1, 'a');
    L.tryAcquire('row:x', 'a');
    L.reassign(1, 'a', 'tok');
    expect(L.holder(1)).toBe('tok');
    expect(L.owns('a')).toBe(true);
    L.releaseOwner('a');
    expect(L.owns('a')).toBe(false);
    expect(L.holder(1)).toBe('tok');
    L.tick(Q.lockMax + 1); // takılı kilit düşer
    expect(L.holder(1)).toBeNull();
  });
  it('kapıdan tek tek geçiş: sıradakiler kilit boşalana kadar bekler, hepsi sonunda geçer', () => {
    const L = new DoorLocks();
    const k = DoorLocks.key(0);
    const people = Array.from({ length: 5 }, (_, i) => ({ id: i, t: -1, done: false }));
    let inside = 0;
    let maxInside = 0;
    for (let step = 0; step < 600; step++) {
      for (const p of people) {
        if (p.done) continue;
        if (p.t < 0 && L.tryAcquire(k, p)) p.t = 0; // kapıya girer
        if (p.t >= 0) {
          p.t += 0.1;
          if (p.t >= 1) {
            L.releaseOwner(p); // 1 sn sonra içeri geçti
            p.done = true;
          }
        }
      }
      inside = people.filter((p) => p.t >= 0 && !p.done).length;
      maxInside = Math.max(maxInside, inside);
    }
    expect(maxInside).toBe(1);
    expect(people.every((p) => p.done)).toBe(true);
  });
});

// ------------------------------------------------------------------ separate() ile bütünleşik
function mk(id, u, v, du, speed, side = 1) {
  return { rank: id, id, u, v, pu: u, pv: v, side, du, speed, st: {} };
}
function run(walkers, seconds, { stopAt = null } = {}) {
  const dt = 1 / 30;
  let minD = 9;
  for (let t = 0; t < seconds; t += dt) {
    for (const w of walkers) {
      w.pu = w.u;
      w.pv = w.v;
      if (!w.done) w.u += w.du * w.speed * dt;
    }
    separate(walkers, dt);
    for (const w of walkers) if (w.st.hold) w.u = w.pu;
    for (let i = 0; i < walkers.length; i++) {
      for (let j = i + 1; j < walkers.length; j++) {
        const a = walkers[i];
        const b = walkers[j];
        const d = Math.hypot(b.u - a.u, b.v + b.st.off - (a.v + a.st.off));
        if (!a.st.ghostT && !b.st.ghostT) minD = Math.min(minD, d);
      }
    }
    if (stopAt) for (const w of walkers) if (stopAt(w)) w.done = true;
  }
  return { minD, walkers };
}

describe('separate: sıra ve bekleme', () => {
  it('yan kayma payı olmayan yerde (kapı/körük), yavaş öndekinin arkasında ≥0,5 m kalır (içinden geçmez)', () => {
    const lead = mk(0, 1, 0, 1, 0.3);
    const follow = mk(1, 0, 0, 1, 1.6);
    lead.maxOff = 0;
    follow.maxOff = 0;
    const r = run([lead, follow], 6);
    expect(r.minD).toBeGreaterThan(0.5);
    expect(follow.u).toBeLessThan(lead.u);
  });
  it('koridorda öndekini kenardan (≥0,45 m yanal) geçer, gövdeleri iç içe girmez', () => {
    const lead = mk(0, 1, 0, 1, 0.3);
    const follow = mk(1, 0, 0, 1, 1.6);
    const r = run([lead, follow], 6);
    expect(r.minD).toBeGreaterThan(0.45);
    expect(follow.u).toBeGreaterThan(lead.u);
  });
  it('arka arkaya binen kalabalık (aynı kapıdan) üst üste binmez', () => {
    const ws = [0, 1, 2, 3].map((i) => mk(i, -i * 0.4, 0, 1, 1.4)); // başta çok yakın dizilmiş
    const r = run(ws, 10);
    expect(r.minD).toBeGreaterThan(0.3);
  });
  it('yan kayma payı olmayan darboğazda yüz yüze gelenler bile kalıcı tıkanmaz (zaman aşımı ile çözülür)', () => {
    const a = mk(0, 0, 0, 1, 1.0);
    const b = mk(1, 3, 0, -1, 1.0, -1);
    a.maxOff = 0;
    b.maxOff = 0;
    const r = run([a, b], 25);
    expect(a.u).toBeGreaterThan(b.u); // karşıya geçtiler
  });
  it('2,5 sn bekleyen düşük öncelikli, koltuk sırası boşluğuna çekilir (refuge) ve öncelikli geçer', () => {
    const a = mk(0, 0, 0, 1, 0.9);
    const b = mk(1, 2.5, 0, -1, 0.9, 1);
    a.maxOff = 0.18; // vagon ucuna yakın: dar
    b.maxOff = 0.18;
    let refuged = false;
    const dt = 1 / 30;
    for (let t = 0; t < 20; t += dt) {
      for (const w of [a, b]) {
        w.pu = w.u;
        w.pv = w.v;
        w.u += w.du * w.speed * dt;
      }
      separate([a, b], dt);
      for (const w of [a, b]) if (w.st.hold) w.u = w.pu;
      if (b.st.refugeT > 0 || a.st.refugeT > 0) refuged = true;
    }
    expect(refuged).toBe(true);
    expect(a.u).toBeGreaterThan(b.u);
  });
  it('bekleyen kişi bırakıldığında (hold) yönünü korur ve engel kalkınca yürümeye devam eder', () => {
    const blocker = mk(0, 0.6, 0, 1, 0);
    const w = mk(1, 0, 0, 1, 1.2);
    blocker.maxOff = 0;
    w.maxOff = 0;
    run([blocker, w], 1);
    expect(w.u).toBeLessThan(0.3); // durdu
    blocker.du = 1;
    blocker.speed = 1.4;
    run([blocker, w], 3);
    expect(w.u).toBeGreaterThan(1);
  });
});
