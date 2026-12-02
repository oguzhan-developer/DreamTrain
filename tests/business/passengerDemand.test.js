import { describe, it, expect } from 'vitest';
import { waitingPassengers, demandRange } from '../../src/business/PassengerDemand.js';
import { HealthSystem } from '../../src/gameplay/HealthSystem.js';
import { GAME } from '../../src/config/gameConfig.js';
import { Business } from '../../src/business/Business.js';
import { BUSINESS } from '../../src/business/BusinessConfig.js';
import { WAGONS } from '../../src/business/WagonCatalog.js';
import { SaveSystem, SAVE_KEY } from '../../src/systems/SaveSystem.js';

const P = BUSINESS.demand.perCar;
const SEATS = WAGONS.passenger.seats;
const D = { min: P.min, max: P.max, cap: Math.floor(BUSINESS.demand.capFrac * SEATS) };
const hiAt = (rep, mul = 1, cars = 1) => Math.min(Math.floor(BUSINESS.demand.capFrac * SEATS * cars), Math.max(P.min, Math.ceil(P.max * cars * (0.9 + rep / 200) * mul - 1e-9)));

describe('PassengerDemand', () => {
  it('düşük itibarda config aralığı; uçlar sınır değerleri verir', () => {
    expect(demandRange(10)).toEqual({ min: D.min, max: hiAt(10) });
    expect(waitingPassengers({ reputation: 10, rand: () => 0 })).toBe(D.min);
    expect(waitingPassengers({ reputation: 10, rand: () => 0.999 })).toBe(hiAt(10));
    for (let i = 0; i < 200; i++) {
      const n = waitingPassengers({ reputation: 10 });
      expect(n).toBeGreaterThanOrEqual(D.min);
      expect(n).toBeLessThanOrEqual(hiAt(10));
    }
  });

  it('itibar tavanı hafifçe yükseltir, 100 itibarda sınırlı kalır; geçersiz itibar 0 sayılır', () => {
    expect(demandRange(0).max).toBe(hiAt(0));
    expect(demandRange(0).max).toBeLessThanOrEqual(demandRange(50).max);
    expect(demandRange(50).max).toBeLessThanOrEqual(demandRange(100).max);
    expect(demandRange(100).max).toBe(D.cap); // tavan
    expect(demandRange(9999).max).toBe(D.cap);
    expect(demandRange(NaN)).toEqual({ min: D.min, max: hiAt(0) });
    expect(waitingPassengers({ reputation: 100, rand: () => 0.999 })).toBe(D.cap);
    expect(waitingPassengers({ reputation: 100, rand: () => 1 })).toBe(D.cap); // rand bire dayansa da taşmaz
  });
});

describe('Vagon sayısı talebi ölçekler', () => {
  it('yolcu vagonu sayısıyla bekleyen yolcu artar; tavan toplam koltuğun capFrac oranı', () => {
    let prev = 0;
    for (let cars = 1; cars <= 5; cars++) {
      const r = demandRange(100, 1, cars);
      expect(r.max).toBeGreaterThan(prev);
      expect(r.max).toBeLessThanOrEqual(BUSINESS.demand.capFrac * SEATS * cars);
      expect(r.max).toBe(hiAt(100, 1, cars));
      prev = r.max;
    }
    expect(demandRange(10, 1, 3).min).toBeGreaterThan(demandRange(10, 1, 1).min);
    expect(waitingPassengers({ reputation: 10, cars: 4, rand: () => 0.999 })).toBe(hiAt(10, 1, 4));
    expect(demandRange(10, 1, 0)).toEqual(demandRange(10, 1, 1)); // geçersiz sayı 1 vagon sayılır
  });
});

describe('Rota talep carpani', () => {
  it('carpan araligi olcekler, en fazla cap', () => {
    expect(demandRange(10, 1.2).max).toBe(hiAt(10, 1.2));
    expect(demandRange(10, 1.2).max).toBeGreaterThanOrEqual(demandRange(10, 1).max);
    expect(demandRange(10, 0.9).max).toBeLessThanOrEqual(demandRange(10, 1).max);
    expect(demandRange(10, 3).min).toBe(Math.min(demandRange(10, 3).max, Math.round(D.min * 3)));
    expect(demandRange(40, 1.4).max).toBe(hiAt(40, 1.4));
    expect(demandRange(10, 0)).toEqual(demandRange(10, 1));
    expect(waitingPassengers({ reputation: 100, demandMul: 1.4, rand: () => 0.999 })).toBe(D.cap);
  });
});

describe('Can bitmeyen hasar (işletme modu)', () => {
  it('lethal=false: hasar can götürmez, ölüm yok, yine "hit" döner', () => {
    const h = new HealthSystem();
    h.lethal = false;
    for (let i = 0; i < GAME.startLives + 3; i++) {
      h.update(10);
      expect(h.hit()).toBe('hit');
    }
    expect(h.lives).toBe(GAME.startLives);
    expect(h.dead).toBe(false);
  });

  it('kalkan yine bir çarpışmayı emer', () => {
    const h = new HealthSystem();
    h.lethal = false;
    h.addShield();
    expect(h.hit()).toBe('shielded');
  });

  it('varsayılan (lethal) davranış korunur ve reset lethal bayrağını silmez', () => {
    const h = new HealthSystem();
    expect(h.lethal).toBe(true);
    h.lethal = false;
    h.reset();
    expect(h.lethal).toBe(false);
  });
});

describe('Onarım gideri', () => {
  it('bakiye yetmezse ne kadar varsa o kadar düşer, eksiye inmez; repair satırına yazılır', () => {
    const b = new Business();
    b.economy.balance = BUSINESS.repair.crash - 1; // hasarı karşılamaya yetmez
    const paid = Math.min(BUSINESS.repair.crash, b.balance);
    expect(b.spend(paid, 'repair')).toBe(true);
    expect(b.balance).toBe(0);
    expect(b.economy.ledger.expense.repair).toBe(BUSINESS.repair.crash - 1);
    expect(b.spend(0.5, 'repair')).toBe(false); // bakiye boş
    expect(BUSINESS.repair.crash).toBeGreaterThan(BUSINESS.repair.fire);
  });
});

describe('business.cars kalıcılığı', () => {
  const memStore = (init = {}) => {
    const m = { ...init };
    return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => void (m[k] = String(v)), removeItem: (k) => void delete m[k] };
  };

  it('varsayılan dizilim tek yolcu vagonu; kayıttan sonra korunur', () => {
    const store = memStore();
    const s = new SaveSystem(store);
    expect(s.data.business.cars).toEqual(['passenger']);
    const b = new Business(s.data.business);
    b.setCars(['cab', 'boiler', 'passenger', 'passenger']);
    s.data.business = b.toSave();
    s.save();
    const s2 = new SaveSystem(store);
    expect(s2.data.business.cars).toEqual(['passenger', 'passenger']);
    expect(new Business(s2.data.business).cars).toEqual(['passenger', 'passenger']);
  });

  it('eski kayıtta cars yoksa varsayılan; bozuk liste onarılır', () => {
    const s = new SaveSystem(memStore({ [SAVE_KEY]: JSON.stringify({ version: 3, business: { balance: 50 } }) }));
    expect(s.data.business.cars).toEqual(['passenger']);
    const bad = new Business({ cars: ['x', 'dining', 'dining', 'cab', 'passenger', 7] });
    expect(bad.cars).toEqual(['dining', 'passenger']); // kabin/bilinmeyen atılır, tek yemekli
    expect(new Business({ cars: [] }).cars).toEqual(['passenger']);
    expect(new Business({ cars: 'abc' }).cars).toEqual(['passenger']);
  });

  it('satın alma bakiyeyi düşürür, sefer defterine yazmaz, istatistik tutar', () => {
    const b = new Business({ balance: 100 });
    expect(b.purchase(90)).toBe(true);
    expect(b.balance).toBe(10);
    expect(Object.values(b.economy.ledger.expense).every((x) => x === 0)).toBe(true);
    expect(b.stats.carsBought).toBe(1);
    expect(b.stats.invested).toBe(90);
    expect(b.purchase(90)).toBe(false);
    expect(b.balance).toBe(10);
    const again = new Business(b.toSave());
    expect(again.stats.invested).toBe(90);
  });
});
