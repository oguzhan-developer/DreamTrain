import { describe, it, expect } from 'vitest';
import { BUSINESS, defaultBusiness } from '../../src/business/BusinessConfig.js';
import { WAGONS, CATALOG_ORDER, canBuy, sanitizeCars } from '../../src/business/WagonCatalog.js';
import { Business, sanitizeBusiness } from '../../src/business/Business.js';
import { UPGRADE_ORDER, MAX_LEVEL, canUpgrade, upgradePrice, upgradeEffect, comfortFareMul, comfortHappyStart, kitchenMul, topSpeedBonus, drainMultiplier, sanitizeUpgrades, sanitizeStations, loungeMul, loungePrice, canInvest, LOUNGE_MAX } from '../../src/business/Upgrades.js';
import { notchSpeed, drainFactor, driveTarget, NOTCH_COUNT, NOTCH_SPEED } from '../../src/business/TrainPhysics.js';
import { demandRange, waitingPassengers } from '../../src/business/PassengerDemand.js';
import { offersFor, canAccept } from '../../src/business/Contracts.js';
import { maintenanceCost } from '../../src/business/OperatingCosts.js';
import { PLAYERS, careerStats, simulateTrip, initialState, rng, lateCatalogTotal } from '../../src/business/EconomyModel.js';
import { STOP_NAMES } from '../../src/gameplay/StopSystem.js';

// Geç oyun yatırımları (bkz. docs/isletme-tasarim.md §12)
const base = ['cab', 'boiler', 'passenger'];
const info = (n, from = 1, to = 3) => ({ npcId: `n${n}`, name: `Y${n}`, fromNo: from, fromName: 'A', toNo: to, toName: 'B', cls: 'economy' });

describe('yükseltmeler: kurallar ve etkiler', () => {
  it('her yükseltme 5 seviye; bedel konfor için yolcu vagonu sayısıyla ölçeklenir', () => {
    expect(MAX_LEVEL).toBe(5);
    for (const id of UPGRADE_ORDER) expect(BUSINESS.upgrades[id].prices).toHaveLength(5);
    expect(upgradePrice('comfort', 0, { passengerCars: 1 })).toBe(BUSINESS.upgrades.comfort.prices[0]);
    expect(upgradePrice('comfort', 0, { passengerCars: 4 })).toBe(BUSINESS.upgrades.comfort.prices[0] * 4);
    expect(upgradePrice('kitchen', 1, { passengerCars: 4 })).toBe(BUSINESS.upgrades.kitchen.prices[1]);
    expect(upgradePrice('boiler', 5)).toBeNull();
  });

  it('kademeli merdiven: ilk seviye ilk seferlerde alınır (ilk sefer ≈ 15 ◆ kâr, 2. vagon 90 ◆), fiyat ve etki her seviyede artar', () => {
    for (const id of UPGRADE_ORDER) {
      const p = BUSINESS.upgrades[id].prices;
      expect(p[0], id).toBeGreaterThanOrEqual(25);
      expect(p[0], id).toBeLessThanOrEqual(60); // 2. yolcu vagonundan ucuz, 2–4 seferin kârı
      for (let l = 1; l < MAX_LEVEL; l++) {
        expect(p[l], `${id} ${l}`).toBeGreaterThan(p[l - 1]);
        expect(upgradeEffect(id, l + 1), `${id} ${l}`).toBeGreaterThan(upgradeEffect(id, l));
      }
      expect(upgradeEffect(id, 0)).toBe(0);
    }
    // geç oyunun para yutağı korunur: son iki seviye eski en pahalı iki seviye kadar
    expect(BUSINESS.upgrades.cylinder.prices.slice(-2)).toEqual([1700, 2600]);
  });

  it('canUpgrade: mutfak yemekli vagon ister; bakiye ve azami seviye', () => {
    const rich = { balance: 99999, upgrades: sanitizeUpgrades() };
    expect(canUpgrade('comfort', rich, base).ok).toBe(true);
    expect(canUpgrade('kitchen', rich, base)).toMatchObject({ ok: false, reason: 'requires', need: 'dining' });
    expect(canUpgrade('kitchen', rich, [...base, 'dining']).ok).toBe(true);
    expect(canUpgrade('boiler', rich, base).ok).toBe(true); // lokomotif yükseltmeleri vagon istemez
    expect(canUpgrade('cylinder', { ...rich, balance: 1 }, base).reason).toBe('balance');
    expect(canUpgrade('cylinder', { ...rich, upgrades: { cylinder: 4 } }, base).ok).toBe(true);
    expect(canUpgrade('cylinder', { ...rich, upgrades: { cylinder: 5 } }, base).reason).toBe('max');
    expect(canUpgrade('xyz', rich, base).reason).toBe('unknown');
  });

  it('etkiler (birikimli): 1. seviye küçük, 5. seviye konfor +%30 ücret, mutfak +%45, silindir +4,5 m/s, kazan −%36', () => {
    const u = (o) => sanitizeUpgrades(o);
    expect(comfortFareMul(u({ comfort: 1 }))).toBeCloseTo(1.05);
    expect(comfortFareMul(u({ comfort: 5 }))).toBeCloseTo(1.3);
    expect(comfortHappyStart(u({ comfort: 2 }))).toBeCloseTo(1.06);
    expect(comfortHappyStart(u({ comfort: 5 }))).toBeLessThanOrEqual(1.2);
    expect(kitchenMul(u({ kitchen: 1 }))).toBeCloseTo(1.08);
    expect(kitchenMul(u({ kitchen: 5 }))).toBeCloseTo(1.45);
    expect(topSpeedBonus(u({ cylinder: 1 }))).toBeCloseTo(1);
    expect(topSpeedBonus(u({ cylinder: 5 }))).toBeCloseTo(4.5);
    expect(drainMultiplier(u({ boiler: 1 }), base)).toBeCloseTo(0.92);
    expect(drainMultiplier(u({ boiler: 5 }), base)).toBeCloseTo(0.64);
    expect(drainMultiplier(u(), base)).toBe(1);
  });

  it('yük vagonu ağırlığı: kazan tüketimi +%30 (kazan verimiyle çarpılır)', () => {
    expect(drainMultiplier(sanitizeUpgrades(), [...base, 'freight'])).toBeCloseTo(1.3);
    expect(drainMultiplier(sanitizeUpgrades({ boiler: 2 }), [...base, 'freight'])).toBeCloseTo(0.85 * 1.3);
    expect(drainFactor(2, 3, { mul: 1.3 })).toBeCloseTo(drainFactor(2, 3) * 1.3);
  });

  it('silindir yalnızca tam gaz hedef hızını artırır', () => {
    expect(notchSpeed(NOTCH_COUNT - 1, 3)).toBe(NOTCH_SPEED[NOTCH_COUNT - 1] + 3);
    expect(notchSpeed(2, 3)).toBe(NOTCH_SPEED[2]);
    expect(driveTarget(NOTCH_COUNT - 1, { topBonus: 1.5 })).toBeCloseTo(NOTCH_SPEED[NOTCH_COUNT - 1] + 1.5);
    expect(driveTarget(NOTCH_COUNT - 1, { brake: true, topBonus: 4 })).toBe(0);
  });

  it('bozuk kayıt güvenli biçime gelir', () => {
    expect(sanitizeUpgrades({ comfort: 9, kitchen: -2, boiler: 'x', cylinder: 2.7 })).toEqual({ comfort: 5, kitchen: 0, boiler: 0, cylinder: 2 });
    expect(sanitizeUpgrades(null)).toEqual({ comfort: 0, kitchen: 0, boiler: 0, cylinder: 0 });
    expect(sanitizeStations({ 'Ay Işığı': { lounge: 9 }, Boş: { lounge: 0 }, '': { lounge: 1 }, X: 3 })).toEqual({ 'Ay Işığı': { lounge: 4 } });
    expect(sanitizeStations('x')).toEqual({});
  });
});

describe('istasyon yatırımı: bekleme salonu', () => {
  it('4 seviye, ilki 50 ◆: bekleyen yolcu +%10 / +%25 / +%40 / +%60, fiyat seviyeyle artar, tavan da esner', () => {
    expect(LOUNGE_MAX).toBe(4);
    expect(loungePrice(0)).toBe(50);
    for (let l = 1; l < LOUNGE_MAX; l++) expect(loungePrice(l)).toBeGreaterThan(loungePrice(l - 1));
    expect(loungePrice(LOUNGE_MAX)).toBeNull();
    expect([0, 1, 2, 3, 4].map(loungeMul)).toEqual([1, 1.1, 1.25, 1.4, 1.6]);
    const a = demandRange(40, 1, 5);
    const b = demandRange(40, 1, 5, loungeMul(4));
    expect(b.max).toBeGreaterThanOrEqual(Math.floor(a.max * 1.55));
    expect(b.max).toBeLessThanOrEqual(Math.ceil(a.max * 1.65));
    expect(demandRange(40, 1, 5, 1)).toEqual(a);
    // tavan: 5 vagonda %40 × 80 = 32; salonla 48
    expect(demandRange(100, 3, 5).max).toBe(32);
    expect(demandRange(100, 3, 5, 1.5).max).toBe(48);
    expect(waitingPassengers({ reputation: 40, cars: 3, stationMul: 1.5, rand: () => 0.999 })).toBeGreaterThan(waitingPassengers({ reputation: 40, cars: 3, rand: () => 0.999 }));
  });

  it('durak adına göre kayıt; en çok 4 seviye; bakiye kuralı; deftere yazılmaz', () => {
    expect(STOP_NAMES).toHaveLength(BUSINESS.stations.count);
    const b = new Business();
    b.economy.balance = 2000;
    expect(b.stationLevel('Ay Işığı')).toBe(0);
    for (let i = 0; i < 4; i++) expect(b.investStation('Ay Işığı')).toBe(true);
    expect(b.investStation('Ay Işığı')).toBe(false); // azami
    expect(b.stationLevel('Ay Işığı')).toBe(4);
    expect(b.stationLevel('Pamuk Tepe')).toBe(0);
    expect(b.balance).toBe(2000 - loungePrice(0) - loungePrice(1) - loungePrice(2) - loungePrice(3));
    expect(Object.values(b.economy.ledger.expense).reduce((x, y) => x + y, 0)).toBe(0);
    expect(b.stats.upgradesBought).toBe(4);
    b.economy.balance = 1;
    expect(canInvest('Pamuk Tepe', b).reason).toBe('balance');
    expect(b.investStation('Pamuk Tepe')).toBe(false);
  });
});

describe('Business: yükseltme satın alma ve kayıt', () => {
  it('upgrade: bakiyeden düşer, yatırımdır (deftere yazılmaz), seviye artar', () => {
    const b = new Business();
    b.economy.balance = 2000;
    b.cars = ['passenger', 'passenger'];
    const types = ['cab', 'boiler', ...b.cars];
    expect(b.upgrade('comfort', types)).toBe(true);
    expect(b.upgrades.comfort).toBe(1);
    expect(b.balance).toBe(2000 - BUSINESS.upgrades.comfort.prices[0] * 2);
    expect(b.stats.upgradesBought).toBe(1);
    expect(b.stats.carsBought).toBe(0);
    expect(b.upgrade('kitchen', types)).toBe(false); // yemekli vagon yok
    for (let i = 0; i < 4; i++) expect(b.upgrade('comfort', types, { force: true })).toBe(true);
    expect(b.upgrade('comfort', types, { force: true })).toBe(false); // azami
    expect(b.upgrades.comfort).toBe(5);
  });

  it('konfor bilet ücretini artırır (5. seviyede +%30; kesildiği anda sabit)', () => {
    const b = new Business();
    const t0 = b.issueTicket({ ...info(1), fareMul: 1 });
    b.upgrades.comfort = 5;
    const t3 = b.issueTicket({ ...info(2), fareMul: 1 });
    expect(t3.fare).toBeCloseTo(t0.fare * 1.3, 5);
    b.upgrades.comfort = 0;
    expect(b.tickets.get(t3.id).fare).toBeCloseTo(t0.fare * 1.3, 5);
  });

  it('kayıt gidiş-dönüş: upgrades ve stations korunur; eski kayıtta varsayılan', () => {
    const b = new Business();
    b.upgrades.boiler = 2;
    b.stations['Fener Koyu'] = { lounge: 1 };
    const b2 = new Business(JSON.parse(JSON.stringify(b.toSave())));
    expect(b2.upgrades).toEqual({ comfort: 0, kitchen: 0, boiler: 2, cylinder: 0 });
    expect(b2.stations).toEqual({ 'Fener Koyu': { lounge: 1 } });
    const old = sanitizeBusiness({ balance: 10 });
    expect(old.upgrades).toEqual(sanitizeUpgrades());
    expect(old.stations).toEqual({});
  });

  it('eski ölçekteki kayıt (atölye 3, salon 2 seviye) etkisi azalmadan yeni seviyelere çevrilir; yeni kayıt çevrilmez', () => {
    const old = new Business({ balance: 10, upgrades: { comfort: 1, kitchen: 2, boiler: 3, cylinder: 0 }, stations: { 'Ay Işığı': { lounge: 1 }, 'Pamuk Tepe': { lounge: 2 } } });
    expect(old.upgrades).toEqual({ comfort: 2, kitchen: 4, boiler: 5, cylinder: 0 });
    expect(old.stations).toEqual({ 'Ay Işığı': { lounge: 2 }, 'Pamuk Tepe': { lounge: 4 } });
    // eski etki: konfor +%10, mutfak +%30, kazan −%36; salon +%25 / +%50 → hiçbiri azalmaz
    expect(comfortFareMul(old.upgrades)).toBeGreaterThanOrEqual(1.1 - 1e-9);
    expect(kitchenMul(old.upgrades)).toBeGreaterThanOrEqual(1.3);
    expect(drainMultiplier(old.upgrades)).toBeLessThanOrEqual(0.64 + 1e-9);
    expect(loungeMul(2)).toBeGreaterThanOrEqual(1.25);
    expect(loungeMul(4)).toBeGreaterThanOrEqual(1.5);
    // kaydedilen kayıt yeni ölçekte: tekrar yüklenince seviyeler değişmez
    const again = new Business(JSON.parse(JSON.stringify(old.toSave())));
    expect(again.upgrades).toEqual(old.upgrades);
    expect(again.stations).toEqual(old.stations);
    expect(old.toSave().econV).toBe(2);
    expect(new Business({ ...defaultBusiness(), econV: 2, upgrades: { comfort: 1 } }).upgrades.comfort).toBe(1);
    // temizleme tekrarlanabilir: ikinci geçiş seviyeleri bir daha çevirmez
    const once = sanitizeBusiness({ upgrades: { comfort: 1 }, stations: { A: { lounge: 1 } } });
    expect(once.econV).toBe(2);
    expect(sanitizeBusiness(once).upgrades).toEqual(once.upgrades);
    expect(sanitizeBusiness(once).stations).toEqual(once.stations);
    expect(new Business(once).upgrades.comfort).toBe(2);
  });
});

describe('yeni vagonlar: VIP, posta, yük', () => {
  it('katalog: VIP itibar 50, 8 koltuk, ücret ×3; en fazla birer adet; yüksek bakım', () => {
    expect(CATALOG_ORDER).toEqual(['passenger', 'dining', 'observation', 'collection', 'vip', 'post', 'freight']);
    expect(WAGONS.vip).toMatchObject({ reputation: 50, seats: 8, fareMul: 3, max: 1 });
    expect(WAGONS.vip.upkeep).toBeGreaterThan(WAGONS.observation.upkeep);
    expect(WAGONS.post).toMatchObject({ slots: 2, max: 1 });
    expect(WAGONS.freight).toMatchObject({ drainExtra: 0.3, max: 1 });
    expect(canBuy('vip', { balance: 99999, reputation: 49 }, base).reason).toBe('reputation');
    expect(canBuy('vip', { balance: 99999, reputation: 50 }, base).ok).toBe(true);
    expect(canBuy('vip', { balance: 99999, reputation: 50 }, [...base, 'vip']).reason).toBe('max');
    expect(canBuy('post', { balance: 99999, reputation: 0 }, base).ok).toBe(true);
    for (const t of ['vip', 'post', 'freight']) expect(WAGONS[t].price).toBeGreaterThan(WAGONS.observation.price);
  });

  it('kalıcı dizilim: birer adet, bilinmeyen atılır', () => {
    expect(sanitizeCars(['passenger', 'vip', 'vip', 'post', 'freight', 'freight', 'zzz'])).toEqual(['passenger', 'vip', 'post', 'freight']);
  });

  it('bakım gideri yeni vagonları içerir', () => {
    expect(maintenanceCost(['passenger', 'vip'])).toBeCloseTo(BUSINESS.costs.maintLoco + WAGONS.passenger.upkeep + WAGONS.vip.upkeep);
  });

  it('posta vagonu: sözleşme yuvası +2, ödül ×1,5, varışta sabit gelir', () => {
    const b = new Business();
    b.reputation = 50;
    const plain = offersFor(10)[0];
    expect(b.offers(10)[0].reward).toBe(plain.reward);
    b.contracts = [
      { id: 'a', toNo: 20, dueNo: 20, reward: 5 },
      { id: 'b', toNo: 21, dueNo: 21, reward: 5 },
    ];
    expect(canAccept(plain, b).reason).toBe('full');
    b.setCars(['passenger', 'post']);
    expect(b.maxContracts).toBe(BUSINESS.contracts.maxActive + 2);
    expect(b.offers(10)[0].reward).toBeCloseTo(plain.reward * 1.5, 5);
    expect(b.acceptContract(b.offers(10)[0])).toBe(true);
    expect(b.acceptContract(b.offers(10)[1])).toBe(true);
    expect(b.contracts).toHaveLength(4);
    const before = b.economy.ledger.income.contract;
    expect(b.arrivalCargo()).toBe(BUSINESS.post.perArrival);
    expect(b.economy.ledger.income.contract - before).toBe(BUSINESS.post.perArrival);
    expect(new Business(JSON.parse(JSON.stringify(b.toSave()))).contracts).toHaveLength(4); // kayıt yeni limite sığar
  });

  it('yük vagonu: varışta other geliri', () => {
    const b = new Business();
    b.setCars(['passenger', 'freight']);
    expect(b.arrivalCargo()).toBe(BUSINESS.freight.perArrival);
    expect(b.economy.ledger.income.other).toBe(BUSINESS.freight.perArrival);
    b.setCars(['passenger']);
    expect(b.arrivalCargo()).toBe(0);
  });
});

/** Sabit durumdan ortalama sefer */
function avgTrip(start, route = 'short', player = 'mid', n = 300) {
  const sum = { net: 0, gross: 0, fuel: 0, pax: 0, minutes: 0, food: 0 };
  for (let s = 0; s < n; s++) {
    const st = initialState({ balance: 500, rep: 60, ...start });
    const r = simulateTrip(st, route, PLAYERS[player], rng(11000 + s));
    sum.net += r.net;
    sum.gross += r.gross;
    sum.pax += r.pax;
    sum.minutes += r.minutes;
    sum.food += r.inc.food;
    sum.fuel += r.exp.fuel;
  }
  for (const k of Object.keys(sum)) sum[k] /= n;
  return sum;
}

describe('ekonomi modeli: yeni hedeflerin etkisi', () => {
  const cars = { passenger: 3, dining: 1 };

  it('konfor en üst seviye: sefer geliri belirgin artar (+%30 ücret)', () => {
    const a = avgTrip({ cars });
    const b = avgTrip({ cars, up: { comfort: MAX_LEVEL } });
    expect(b.gross / a.gross).toBeGreaterThan(1.15);
  });

  it('mutfak en üst seviye: yemek geliri yaklaşık +%45', () => {
    const a = avgTrip({ cars }, 'short', 'good');
    const b = avgTrip({ cars, up: { kitchen: MAX_LEVEL } }, 'short', 'good');
    expect(b.food / a.food).toBeGreaterThan(1.35);
    expect(b.food / a.food).toBeLessThan(1.55);
  });

  it('silindir en üst seviye: sefer kısalır', () => {
    const a = avgTrip({ cars });
    const b = avgTrip({ cars, up: { cylinder: MAX_LEVEL } });
    expect(b.minutes).toBeLessThan(a.minutes * 0.95);
  });

  it('kazan verimi en üst seviye: yakıt gideri düşer; yük vagonu artırır', () => {
    const big = { passenger: 5, dining: 1, observation: 1, collection: 1 };
    const a = avgTrip({ cars: big }, 'long');
    const b = avgTrip({ cars: big, up: { boiler: MAX_LEVEL } }, 'long');
    const c = avgTrip({ cars: { ...big, freight: 1 } }, 'long');
    expect(b.fuel).toBeLessThan(a.fuel);
    expect(c.fuel).toBeGreaterThan(a.fuel);
  });

  it('bekleme salonu: bütün duraklarda en üst seviye → yolcu ve gelir artar', () => {
    const a = avgTrip({ cars: { passenger: 3 } });
    const b = avgTrip({ cars: { passenger: 3 }, lounge: Array(12).fill(LOUNGE_MAX) });
    expect(b.pax / a.pax).toBeGreaterThan(1.3);
    expect(b.gross).toBeGreaterThan(a.gross * 1.3);
  });

  it('VIP, posta ve yük vagonları (bakım düşüldükten sonra) net gelire katkı yapar', () => {
    const base5 = { passenger: 4, dining: 1 };
    const a = avgTrip({ cars: base5 });
    expect(avgTrip({ cars: { ...base5, vip: 1 } }).net).toBeGreaterThan(a.net);
    expect(avgTrip({ cars: { ...base5, post: 1 } }).net).toBeGreaterThan(a.net);
    expect(avgTrip({ cars: { ...base5, freight: 1 } }).net).toBeGreaterThan(a.net);
  });
});

describe('ekonomi modeli: geç oyun hedef eğrisi (orta oyuncu)', () => {
  const N = 20;
  const S = careerStats('mid', { n: N, trips: 70 });
  const med = S.med;
  const at = (t, f) => med(S.runs.map((r) => f(r.rows[t - 1])));

  it('30. seferde bakiye ≤ 1500 ◆; geç oyunda para yığılmaz (35–50. seferde ≤ 3000)', () => {
    expect(at(30, (r) => r.balance)).toBeLessThanOrEqual(1500);
    for (const t of [35, 40, 45, 50]) expect(at(t, (r) => r.balance), `sefer ${t}`).toBeLessThanOrEqual(3000);
  });

  it('25–50. seferler arasında her zaman alınacak hedef var; 60’ta her şey tamamlanmaya yakın', () => {
    for (let t = 25; t <= 50; t += 5) expect(at(t, (r) => r.lateDone), `sefer ${t}`).toBeLessThan(0.9);
    expect(at(60, (r) => r.lateDone)).toBeGreaterThanOrEqual(0.9);
    const done = med(S.runs.map((r) => r.miles.late));
    expect(done).toBeGreaterThanOrEqual(48);
    expect(done).toBeLessThanOrEqual(64);
    expect(lateCatalogTotal()).toBeGreaterThan(30000);
  });

  it('25–55. seferlerde 8 seferden uzun sessiz aralık yok (sürekli bir şey alınıyor)', () => {
    for (const run of S.runs.slice(0, 8)) {
      let last = 25;
      for (const r of run.rows) {
        if (r.trip < 25 || r.trip > 55) continue;
        if (r.buys.some((b) => !['stoker', 'conductor', 'waiter', 'technician'].includes(b))) last = r.trip;
        expect(r.trip - last, `sefer ${r.trip}`).toBeLessThanOrEqual(8);
      }
    }
  });

  it('erken oyun hedefleri bozulmadı: 2. vagon 3–5, yemekli 8–14', () => {
    expect(S.miles.passenger2).toBeGreaterThanOrEqual(3);
    expect(S.miles.passenger2).toBeLessThanOrEqual(5);
    expect(S.miles.dining).toBeGreaterThanOrEqual(8);
    expect(S.miles.dining).toBeLessThanOrEqual(14);
  });

  it('VIP alınır; vagon, yükseltme ve istasyon sınırları korunur; bakiye eksiye düşmez', () => {
    const r = S.runs[0];
    for (const row of r.rows) {
      expect(row.balance).toBeGreaterThanOrEqual(0);
      for (const t of ['vip', 'post', 'freight']) expect(row.cars[t]).toBeLessThanOrEqual(1);
      for (const id of UPGRADE_ORDER) expect(row.up[id]).toBeLessThanOrEqual(MAX_LEVEL);
      for (const l of row.lounge) expect(l).toBeLessThanOrEqual(LOUNGE_MAX);
    }
    expect(S.miles.vip).not.toBeNull();
  });
});

describe('yeni vagonlar: yerleşim ve peron', async () => {
  const { TrainLayout, CAR_TYPES } = await import('../../src/interior/TrainLayout.js');
  const { maxTrainLength, STOP, PLATFORM_LEN } = await import('../../src/gameplay/StopSystem.js');
  it('buildTypes / addCar yeni türleri sona ekler ve en uzun tren perona sığar', () => {
    const L = new TrainLayout(1);
    L.buildTypes(['cab', 'boiler', 'passenger', 'dining', 'passenger', 'passenger', 'passenger', 'passenger', 'observation', 'collection', 'vip', 'post', 'freight']);
    expect(L.extraTypes().slice(-3)).toEqual(['vip', 'post', 'freight']);
    expect(L.length).toBeCloseTo(maxTrainLength() + CAR_TYPES.dining.len + 1.3, 5); // yemekli vagon da var
    expect(L.length).toBeLessThanOrEqual(STOP.length - 16 + CAR_TYPES.dining.len + 1.3);
    expect(PLATFORM_LEN).toBeGreaterThanOrEqual(maxTrainLength() + 16);
    const L2 = new TrainLayout(1);
    expect(L2.addCar('vip')).not.toBeNull();
    expect(L2.addCar('vip')).toBeNull();
    expect(L2.addPassengerCar()).not.toBeNull();
    expect(L2.extraTypes()).toEqual(['passenger', 'passenger', 'vip']);
  });
});
