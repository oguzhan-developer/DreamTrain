import { describe, it, expect } from 'vitest';
import { BUSINESS } from '../../src/business/BusinessConfig.js';
import { Business } from '../../src/business/Business.js';

// Ekonomi simülasyonu (saf hesap): kısa hat seferleri, BusinessConfig sayılarıyla.
// Her kariyer: 10 sefer; sefer = durak başına bekleyen yolcu binişi, 1–3 durak yolculuk (hat sonunda iner), bilet kesme,
// iniş, bahşiş, giderler (kömür çuvalı, durak başına su + bakım) ve Nuri'de hesaplaşma.

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function career(seed, [lo, hi], trips = BUSINESS.sim.trips) {
  const rand = rng(seed);
  const { stopsPerTrip: S, maxRide, wagons, tipChance } = BUSINESS.sim;
  const { coalSack, waterFill, maintLoco, maintWagon } = BUSINESS.costs;
  const b = new Business(null);
  const balances = [];
  let stopNo = 1;
  for (let trip = 0; trip < trips; trip++) {
    b.newRun();
    b.spend(coalSack, 'fuel');
    for (let i = 0; i < S; i++) {
      const board = lo + Math.floor(rand() * (hi - lo + 1));
      for (let k = 0; k < board; k++) {
        const ride = Math.min(1 + Math.floor(rand() * maxRide), S - i);
        const t = b.issueTicket({ npcId: `s${seed}-${trip}-${i}-${k}`, name: 'Yolcu', fromNo: stopNo + i, fromName: '', toNo: stopNo + i + ride, toName: '' });
        b.disembark(t.id);
        if (rand() < tipChance) b.earn(1, 'tips');
      }
      b.spend(waterFill, 'water');
      b.spend(maintLoco + maintWagon * wagons, 'maintenance');
    }
    stopNo += S;
    b.settle();
    balances.push(b.balance);
  }
  return balances;
}

/** Yüzlerce kariyerin sefer başına ortalama bakiyesi; ilk yolcu vagonu fiyatına ulaşılan sefer (1 tabanlı) */
function tripsToWagon(range, n = 400) {
  const sum = Array(BUSINESS.sim.trips).fill(0);
  for (let s = 1; s <= n; s++) career(s, range).forEach((v, i) => (sum[i] += v / n));
  const idx = sum.findIndex((v) => v >= BUSINESS.firstWagonPrice);
  return { trips: idx < 0 ? Infinity : idx + 1, curve: sum.map((v) => Math.round(v)) };
}

const LOW = tripsToWagon(BUSINESS.sim.demand.low);
const AVG = tripsToWagon(BUSINESS.sim.demand.avg);
const HIGH = tripsToWagon(BUSINESS.sim.demand.high);

describe(`ekonomi simülasyonu: ilk yolcu vagonu (${BUSINESS.firstWagonPrice} ◆) — düşük talep ${LOW.trips}, ortalama ${AVG.trips}, yüksek talep ${HIGH.trips} seferde`, () => {
  it(`ortalama talepte ${AVG.trips}. seferde ulaşılır (hedef 3–6)`, () => {
    expect(AVG.trips).toBeGreaterThanOrEqual(3);
    expect(AVG.trips).toBeLessThanOrEqual(6);
  });

  it('talep arttıkça vagona daha erken ulaşılır; düşük talepte de ulaşılır', () => {
    expect(HIGH.trips).toBeLessThanOrEqual(AVG.trips);
    expect(AVG.trips).toBeLessThanOrEqual(LOW.trips);
    expect(LOW.trips).toBeLessThanOrEqual(BUSINESS.sim.trips);
  });

  it('her sefer net kâr: bakiye seferden seferden artar, hiçbir senaryoda eksiye düşmez', () => {
    for (const range of Object.values(BUSINESS.sim.demand)) {
      for (let s = 1; s <= 50; s++) {
        const c = career(s, range);
        expect(Math.min(...c)).toBeGreaterThanOrEqual(0);
        expect(c[c.length - 1]).toBeGreaterThan(BUSINESS.startBalance);
      }
    }
  });
});
