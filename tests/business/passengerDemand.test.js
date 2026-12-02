import { describe, it, expect } from 'vitest';
import { waitingPassengers, demandRange } from '../../src/business/PassengerDemand.js';
import { HealthSystem } from '../../src/gameplay/HealthSystem.js';
import { GAME } from '../../src/config/gameConfig.js';
import { Business } from '../../src/business/Business.js';
import { BUSINESS } from '../../src/business/BusinessConfig.js';
import { SaveSystem, SAVE_KEY } from '../../src/systems/SaveSystem.js';

describe('PassengerDemand', () => {
  it('düşük itibarda 3–6 yolcu; uçlar sınır değerleri verir', () => {
    expect(demandRange(10)).toEqual({ min: 3, max: 6 }); // 6 x 0,9 = 5,4 -> 6
    expect(waitingPassengers({ reputation: 10, rand: () => 0 })).toBe(3);
    expect(waitingPassengers({ reputation: 10, rand: () => 0.999 })).toBe(6);
    for (let i = 0; i < 200; i++) {
      const n = waitingPassengers({ reputation: 10 });
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(6);
    }
  });

  it('itibar tavanı hafifçe yükseltir, 100 itibarda sınırlı kalır; geçersiz itibar 0 sayılır', () => {
    expect(demandRange(0).max).toBe(5); // 6 x 0,8 = 4,8
    expect(demandRange(50).max).toBe(8); // 6 x 1,3 = 7,8
    expect(demandRange(100).max).toBe(8); // tavan
    expect(demandRange(9999).max).toBe(8);
    expect(demandRange(NaN)).toEqual({ min: 3, max: 5 });
    expect(waitingPassengers({ reputation: 100, rand: () => 0.999 })).toBe(8);
    expect(waitingPassengers({ reputation: 100, rand: () => 1 })).toBe(8); // rand 1'e dayansa da taşmaz
  });
});

describe('Rota talep carpani', () => {
  it('carpan araligi olcekler, en fazla 8', () => {
    expect(demandRange(10, 1.2)).toEqual({ min: 4, max: 7 });
    expect(demandRange(10, 0.9)).toEqual({ min: 3, max: 5 });
    expect(demandRange(40, 1.4)).toEqual({ min: 4, max: 8 });
    expect(demandRange(10, 0)).toEqual({ min: 3, max: 6 });
    expect(waitingPassengers({ reputation: 100, demandMul: 1.4, rand: () => 0.999 })).toBe(8);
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
    b.economy.balance = 4;
    const paid = Math.min(BUSINESS.repair.crash, b.balance);
    expect(b.spend(paid, 'repair')).toBe(true);
    expect(b.balance).toBe(0);
    expect(b.economy.ledger.expense.repair).toBe(4);
    expect(b.spend(0.5, 'repair')).toBe(false); // bakiye boş
    expect(BUSINESS.repair).toEqual({ crash: 6, fire: 3 });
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
