import { describe, it, expect } from 'vitest';
import { WAGONS, CATALOG_ORDER, canBuy, buy, sanitizeCars, capacityOf, MAX_PASSENGER_CARS } from '../../src/business/WagonCatalog.js';
import { MAX_PASSENGER_CARS as LAYOUT_MAX } from '../../src/interior/TrainLayout.js';
import { Business } from '../../src/business/Business.js';

const base = ['cab', 'boiler', 'passenger'];

describe('WagonCatalog', () => {
  it('tasarım §5 tablosu', () => {
    expect(WAGONS.passenger).toMatchObject({ price: 90, upkeep: 0.5, seats: 16, max: 5 });
    expect(WAGONS.dining).toMatchObject({ price: 220, upkeep: 1, tables: 3 });
    expect(WAGONS.observation).toMatchObject({ price: 160, upkeep: 0.7, reputation: 30 });
    expect(WAGONS.collection).toMatchObject({ price: 120, upkeep: 0.3, reputation: 20 });
    expect(CATALOG_ORDER).toEqual(['passenger', 'dining', 'observation', 'collection']);
    expect(MAX_PASSENGER_CARS).toBe(LAYOUT_MAX);
  });

  it('bu sürümde yalnızca yolcu vagonu satın alınabilir', () => {
    const rich = { balance: 9999, reputation: 100 };
    expect(canBuy('passenger', rich, base)).toEqual({ ok: true, reason: null });
    for (const t of ['dining', 'observation', 'collection']) expect(canBuy(t, rich, base)).toEqual({ ok: false, reason: 'unavailable' });
    expect(canBuy('xyz', rich, base).reason).toBe('unknown');
  });

  it('bakiye yetmezse ve en fazla 5 yolcu vagonu', () => {
    expect(canBuy('passenger', { balance: 89.99, reputation: 0 }, base)).toEqual({ ok: false, reason: 'balance' });
    expect(canBuy('passenger', { balance: 90, reputation: 0 }, base).ok).toBe(true);
    const five = ['cab', 'boiler', ...Array(5).fill('passenger')];
    expect(canBuy('passenger', { balance: 9999 }, five)).toEqual({ ok: false, reason: 'max' });
    expect(canBuy('passenger', { balance: 9999 }, five.slice(0, -1)).ok).toBe(true);
  });

  it('buy: bakiyeden düşer, vagon eklenir; ekleme başarısızsa ödeme olmaz', () => {
    const b = new Business({ balance: 100 });
    let added = 0;
    const r = buy('passenger', b, base, () => ++added);
    expect(r).toEqual({ ok: true, price: 90 });
    expect(added).toBe(1);
    expect(b.balance).toBe(10);
    // yetmeyen bakiye: vagon eklenmez
    const r2 = buy('passenger', b, base, () => ++added);
    expect(r2).toEqual({ ok: false, reason: 'balance' });
    expect(added).toBe(1);
    // ekleme reddedilirse ödenmez
    const c = new Business({ balance: 100 });
    expect(buy('passenger', c, base, () => null)).toEqual({ ok: false, reason: 'attach' });
    expect(c.balance).toBe(100);
    // satın alınamayan tür
    expect(buy('dining', c, base).reason).toBe('unavailable');
    expect(c.balance).toBe(100);
  });

  it('sanitizeCars: en az 1 yolcu, en çok 5, özel vagonlar tekil', () => {
    expect(sanitizeCars(undefined)).toEqual(['passenger']);
    expect(sanitizeCars(['observation'])).toEqual(['passenger', 'observation']);
    expect(sanitizeCars(Array(9).fill('passenger'))).toHaveLength(5);
    expect(sanitizeCars(['passenger', 'dining', 'passenger', 'dining', 'collection'])).toEqual(['passenger', 'dining', 'passenger', 'collection']);
  });

  it('capacityOf kart satırı', () => {
    expect(capacityOf('passenger')).toEqual({ icon: '🪑', n: 16 });
    expect(capacityOf('xyz')).toBe(null);
  });
});
