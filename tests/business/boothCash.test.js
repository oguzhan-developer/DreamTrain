import { describe, it, expect } from 'vitest';
import { Business } from '../../src/business/Business.js';

describe('gişe tezgâhındaki para', () => {
  it('teslim parası tezgâhta durur, alınınca bakiyeye geçer', () => {
    const b = new Business(null);
    const start = b.balance;
    b.economy.balance += 12; // settle sonrası gibi
    expect(b.holdCash(12)).toBe(12);
    expect(b.balance).toBeCloseTo(start);
    expect(b.counterCash).toBe(12);
    expect(b.releaseCash()).toBe(12);
    expect(b.balance).toBeCloseTo(start + 12);
    expect(b.counterCash).toBe(0);
    expect(b.releaseCash()).toBe(0);
  });

  it('alınmamış para kayıtta kaybolmaz', () => {
    const b = new Business(null);
    b.economy.balance += 8;
    b.holdCash(8);
    const saved = b.toSave();
    expect(saved.balance).toBeCloseTo(b.balance + 8);
    expect(new Business(saved).balance).toBeCloseTo(b.balance + 8);
  });

  it('bakiyeden fazlası tezgâha konmaz', () => {
    const b = new Business(null);
    const start = b.balance;
    expect(b.holdCash(start + 50)).toBeCloseTo(start);
    expect(b.counterCash).toBeCloseTo(start);
    expect(b.balance).toBe(0);
  });
});
