import { describe, it, expect } from 'vitest';
import { WAGONS, CATALOG_ORDER, canBuy, buy, sanitizeCars, capacityOf, fareMultiplier, MAX_PASSENGER_CARS } from '../../src/business/WagonCatalog.js';
import { MAX_PASSENGER_CARS as LAYOUT_MAX } from '../../src/interior/TrainLayout.js';
import { Business } from '../../src/business/Business.js';
import { BUSINESS } from '../../src/business/BusinessConfig.js';

const base = ['cab', 'boiler', 'passenger'];

describe('WagonCatalog', () => {
  it('tasarım §5 tablosu', () => {
    expect(WAGONS.passenger).toMatchObject({ price: BUSINESS.firstWagonPrice, seats: 16, max: 5 });
    expect(WAGONS.dining).toMatchObject({ tables: 3 });
    expect(WAGONS.observation).toMatchObject({ reputation: 30 });
    expect(WAGONS.collection).toMatchObject({ reputation: 20 });
    for (const t of CATALOG_ORDER) {
      expect(WAGONS[t].price).toBeGreaterThan(0);
      expect(WAGONS[t].upkeep).toBeGreaterThan(0);
    }
    expect(WAGONS.passenger.price).toBeLessThan(WAGONS.dining.price); // ilk ek vagon en ucuz
    expect(CATALOG_ORDER).toEqual(['passenger', 'dining', 'observation', 'collection', 'vip', 'post', 'freight']);
    expect(MAX_PASSENGER_CARS).toBe(LAYOUT_MAX);
  });

  it('tüm vagonlar satın alınabilir (kurallar geçerliyse)', () => {
    const rich = { balance: 9999, reputation: 100 };
    for (const t of ['passenger', 'dining', 'observation', 'collection']) expect(canBuy(t, rich, base)).toEqual({ ok: true, reason: null });
    expect(canBuy('dining', rich, ['cab', 'boiler']).reason).toBe('requires');
    expect(canBuy('observation', { balance: 9999, reputation: 29 }, base).reason).toBe('reputation');
    expect(canBuy('collection', { balance: 9999, reputation: 19 }, base).reason).toBe('reputation');
    expect(canBuy('dining', rich, [...base, 'dining']).reason).toBe('max');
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
    // pahalı tür: bakiye yetmez
    expect(buy('dining', c, base).reason).toBe('balance');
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
  it('gözlem vagonu: bilet ücreti ×1,3 (kesildiği anda sabitlenir)', () => {
    expect(fareMultiplier(['cab', 'boiler', 'passenger'])).toBe(1);
    expect(fareMultiplier(['cab', 'boiler', 'passenger', 'observation'])).toBeCloseTo(1.3, 10);
    const b = new Business();
    const mul = fareMultiplier(['passenger', 'observation']);
    const t = b.issueTicket({ npcId: 'a', fromNo: 0, toNo: 2, fareMul: mul });
    expect(t.fare).toBe(5.2); // 2 ◆ × 2 durak × 1,3
    const u = b.issueTicket({ npcId: 'b', fromNo: 0, toNo: 2 });
    expect(u.fare).toBe(4);
    b.disembark(t.id);
    expect(b.tickets.collectibleTotal()).toBe(5.2);
  });

  it('bakım: WAGONS.upkeep kullanılır, bilinmeyen tür 0,5', async () => {
    const { maintenanceCost } = await import('../../src/business/OperatingCosts.js');
    const sum = ['passenger', 'dining', 'observation', 'collection'].reduce((s, t) => s + WAGONS[t].upkeep, BUSINESS.costs.maintLoco);
    expect(maintenanceCost(['passenger', 'dining', 'observation', 'collection'])).toBeCloseTo(sum, 5);
    expect(maintenanceCost(['mystery'])).toBeCloseTo(BUSINESS.costs.maintLoco + BUSINESS.costs.maintWagon, 5);
  });
});
