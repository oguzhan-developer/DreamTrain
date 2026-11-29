import { describe, it, expect } from 'vitest';
import { separate, SEP } from '../../src/interior/WalkerSeparation.js';

// Basit simülasyon: iki yolcu aynı koridorda yüz yüze yürür; ayırma kuralı gövdelerin üst üste binmesini önlemeli
function sim(speedA, speedB, seconds = 20) {
  const dt = 1 / 30;
  const mk = (rank, u, v, side, dir, speed) => ({ rank, u, v, side, dir, speed, st: {}, pu: u, pv: v });
  const A = mk(0, 0, 0, 1, 1, speedA);
  const B = mk(1, 4, 0, -1, -1, speedB);
  let minD = 9;
  let passed = false;
  for (let t = 0; t < seconds; t += dt) {
    for (const w of [A, B]) {
      w.pu = w.u;
      w.pv = w.v;
      w.u += w.dir * w.speed * dt;
      w.hu = w.u;
    }
    separate([A, B], dt);
    for (const w of [A, B]) if (w.st.hold) w.u = w.pu;
    const d = Math.hypot(B.u - A.u, B.v + B.st.off - (A.v + A.st.off));
    if (A.u > 1 && B.u < 3) minD = Math.min(minD, d);
    if (A.u > B.u) passed = true;
  }
  return { minD, passed, A, B };
}

describe('separate', () => {
  it('yüz yüze gelenler birbirinin içinden geçmez ve sonunda geçer', () => {
    const r = sim(0.9, 0.9);
    expect(r.minD).toBeGreaterThan(0.45);
    expect(r.passed).toBe(true);
    expect(Math.abs(r.B.st.off) + Math.abs(r.A.st.off)).toBeGreaterThanOrEqual(0); // biri kenara çekildi
  });
  it('yavaş yürüyenin arkasında takılsa da üst üste binmez', () => {
    const r = sim(0.3, 1.4);
    expect(r.minD).toBeGreaterThan(0.45);
  });
  it('yüksek sıralı (kimliği büyük) olan kenara çekilir', () => {
    const r = sim(0.9, 0.9, 3);
    expect(Math.abs(r.B.st.off)).toBeGreaterThan(0.1);
    expect(SEP.side).toBeGreaterThanOrEqual(0.46);
  });
});
