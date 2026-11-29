import { describe, it, expect } from 'vitest';
import { turnToward, wrapAngle, TURN_RATE } from '../../src/interior/turn.js';

describe('turnToward', () => {
  it('açıyı [-π, π] aralığına sarar', () => {
    expect(wrapAngle(3 * Math.PI)).toBeCloseTo(Math.PI, 5);
    expect(Math.abs(wrapAngle(-3 * Math.PI))).toBeCloseTo(Math.PI, 5);
    expect(wrapAngle(0.5)).toBeCloseTo(0.5, 5);
  });

  it('en kısa yönden döner (π sınırını aşarak)', () => {
    const o = { rotation: { y: 3.0 } };
    turnToward(o, -3.0, 1 / 60);
    expect(o.rotation.y).toBeGreaterThan(3.0); // 3.0 → π → -π tarafına, uzun yoldan değil
  });

  it('kare başına rate*dt değerinden fazla dönmez ve hedefi aşmaz', () => {
    const o = { rotation: { y: 0 } };
    const dt = 1 / 60;
    let prev = 0;
    let maxStep = 0;
    for (let i = 0; i < 120; i++) {
      turnToward(o, Math.PI, dt);
      maxStep = Math.max(maxStep, Math.abs(wrapAngle(o.rotation.y - prev)));
      prev = o.rotation.y;
      expect(Math.abs(wrapAngle(o.rotation.y - Math.PI))).toBeLessThanOrEqual(Math.PI + 1e-6);
    }
    expect(maxStep).toBeLessThanOrEqual(TURN_RATE * dt + 1e-9);
    expect(Math.abs(wrapAngle(o.rotation.y - Math.PI))).toBeLessThan(0.01);
  });

  it('90° dönüş yaklaşık 0.2–0.5 saniyede biter', () => {
    const o = { rotation: { y: 0 } };
    const dt = 1 / 60;
    let t = 0;
    while (Math.abs(wrapAngle(Math.PI / 2 - o.rotation.y)) > 0.08 && t < 2) {
      turnToward(o, Math.PI / 2, dt);
      t += dt;
    }
    expect(t).toBeGreaterThan(0.15);
    expect(t).toBeLessThan(0.5);
  });
});
