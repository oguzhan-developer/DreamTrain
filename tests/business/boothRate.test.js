import { describe, it, expect } from 'vitest';
import { BOOTH, boothBand, boothRate } from '../../src/business/BoothRate.js';
import { TicketSystem } from '../../src/business/TicketSystem.js';
import { EconomySystem } from '../../src/business/EconomySystem.js';

const info = (n, from = 1, to = 3) => ({ npcId: `n${n}`, name: `Y${n}`, fromNo: from, toNo: to });

/** 2 tamamlanan + 1 geç biletli defter */
function book() {
  const tickets = new TicketSystem();
  const a = tickets.issue(info(1, 1, 3));
  const b = tickets.issue(info(2, 1, 4));
  const c = tickets.issue(info(3, 1, 2));
  tickets.complete(a.id);
  tickets.complete(b.id);
  tickets.late(c.id);
  return { tickets, eco: new EconomySystem({ tickets, balance: 10 }) };
}

describe('Gişe alış oranı', () => {
  it('deterministik ve bant aralığında', () => {
    for (let no = 0; no < 60; no++) {
      const r = boothRate(no);
      expect(r).toBe(boothRate(no));
      const [lo, hi] = BOOTH.bands[boothBand(no)];
      expect(r).toBeGreaterThanOrEqual(lo);
      expect(r).toBeLessThanOrEqual(hi);
    }
  });

  it('ardışık iki durak aynı banda düşmez; üç bant da görülür', () => {
    const seen = new Set();
    for (let no = 0; no < 60; no++) {
      seen.add(boothBand(no));
      expect(boothBand(no + 1)).not.toBe(boothBand(no));
    }
    expect(seen.size).toBe(3);
  });
});

describe('Gişede hesaplaşma (oranlı)', () => {
  it('önizleme = teslim tutarı; oran brüt ve geç kesintisine uygulanır', () => {
    for (const rate of [1, 0.8, 1.3]) {
      const { eco, tickets } = book();
      const base = eco.preview(tickets, 1);
      const p = eco.preview(tickets, rate);
      expect(p.gross).toBeCloseTo(base.gross * rate, 2);
      expect(p.refund).toBeCloseTo(base.refund * rate, 2);
      const before = eco.balance;
      const rep = eco.settle(tickets, { rate });
      expect(rep.rate).toBe(rate);
      expect(eco.balance).toBeCloseTo(before + p.collect, 2);
      expect(eco.settle(tickets, { rate })).toBeNull(); // ikinci kez ödenmez
    }
  });

  it('geçersiz oran 1 sayılır, bakiye eksiye düşmez', () => {
    const { eco, tickets } = book();
    const p = eco.preview(tickets, 1);
    eco.settle(tickets, { rate: -3 });
    expect(eco.balance).toBeCloseTo(10 + p.collect, 2);
    expect(eco.balance).toBeGreaterThanOrEqual(0);
  });
});
