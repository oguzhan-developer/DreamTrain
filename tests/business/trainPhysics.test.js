import { describe, it, expect } from 'vitest';
import { NOTCH_SPEED, NOTCH_DRAIN, accelFactor, drainFactor, driveTarget, stepSpeed, clampNotch } from '../../src/business/TrainPhysics.js';

describe('gaz kolu', () => {
  it('4 kademe: 0 / ¼ / ½ / tam → 0 / 6 / 10 / 14 m/s', () => {
    expect(NOTCH_SPEED).toEqual([0, 6, 10, 14]);
    expect(driveTarget(0)).toBe(0);
    expect(driveTarget(3)).toBe(14);
    expect(driveTarget(9)).toBe(14); // sınırlandırılır
    expect(clampNotch(-2)).toBe(0);
  });

  it('fren hedefi sıfırlar; düşük basınç hızı düşürür', () => {
    expect(driveTarget(3, { brake: true })).toBe(0);
    expect(driveTarget(3, { pressureFactor: 0.5 })).toBe(7);
  });
});

describe('yakıt ekonomisi', () => {
  it('metre başına tüketim kademeyle artar (hızlı gitmek pahalı)', () => {
    const perM = (i) => NOTCH_DRAIN[i] / NOTCH_SPEED[i];
    expect(perM(2)).toBeGreaterThan(perM(1));
    expect(perM(3)).toBeGreaterThan(perM(2));
  });
});

describe('ağırlık', () => {
  it('başlangıç treninde (1 vagon) çarpanlar 1', () => {
    expect(accelFactor(1)).toBe(1);
    expect(drainFactor(1, 3)).toBe(1);
  });

  it('vagon başına ivme −%8, tüketim +%18', () => {
    expect(accelFactor(2)).toBeCloseTo(0.92, 5);
    expect(accelFactor(5)).toBeCloseTo(0.68, 5);
    expect(drainFactor(2, 3)).toBeCloseTo(1.18, 5);
    expect(drainFactor(5, 3)).toBeCloseTo(1.72, 5);
  });

  it('0 kademe rölanti %30; durakta bekleme de rölanti', () => {
    expect(drainFactor(1, 0)).toBeCloseTo(0.3, 5);
    expect(drainFactor(1, 3, { idle: true })).toBeCloseTo(0.3, 5);
    expect(drainFactor(1, 1)).toBeLessThan(drainFactor(1, 2));
  });

  it('daha çok vagon: daha yavaş hızlanır ve daha çok yakıt yakar', () => {
    const run = (wagons) => {
      let v = 0;
      for (let i = 0; i < 120 * 10; i++) v = stepSpeed(v, 14, 1 / 120, wagons); // 10 sn
      return v;
    };
    expect(run(5)).toBeLessThan(run(1));
    expect(run(3)).toBeLessThan(run(1));
    expect(run(5)).toBeLessThan(run(3));
    expect(drainFactor(5, 2)).toBeGreaterThan(drainFactor(1, 2));
  });

  it('yavaşlama ağırlıkla değişmez (durak frenlemesi tahmin edilebilir)', () => {
    expect(stepSpeed(10, 0, 0.1, 5)).toBe(stepSpeed(10, 0, 0.1, 1));
  });
});
