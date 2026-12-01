import { describe, it, expect } from 'vitest';
import { weightedPick, canStand } from '../../src/interior/PassengerLife.js';

describe('Yaşayan yolcular', () => {
  it('ağırlıklı seçim ağırlığı sıfır olanı seçmez', () => {
    for (let i = 0; i < 200; i++) {
      const v = weightedPick([['a', 0], ['b', 1], ['c', 0]], Math.random());
      expect(v).toBe('b');
    }
    expect(weightedPick([['a', 0]])).toBe(null);
  });

  it('ayakta yolcu sınırı: vagon başına 2, toplam ~%20', () => {
    const carA = {};
    const carB = {};
    const mk = (car, type) => ({ view: { car }, act: type ? { type } : null });
    const ten = Array.from({ length: 10 }, () => mk(carA));
    expect(canStand(ten, carA)).toBe(true);
    ten[0].act = { type: 'wander' };
    expect(canStand(ten, carA)).toBe(true);
    ten[1].act = { type: 'wander' };
    expect(canStand(ten, carA)).toBe(false); // vagonda 2 ayakta + toplam %20 doldu
    const many = [...Array.from({ length: 20 }, () => mk(carB)), mk(carA, 'wander'), mk(carA, 'wander')];
    expect(canStand(many, carA)).toBe(false); // vagon sınırı
    expect(canStand(many, carB)).toBe(true);
  });
});
