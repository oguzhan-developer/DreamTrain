import { describe, it, expect } from 'vitest';
import { BUSINESS } from '../../src/business/BusinessConfig.js';
import { WAGONS } from '../../src/business/WagonCatalog.js';
import { STAFF } from '../../src/business/Staff.js';
import { ROUTES } from '../../src/business/Routes.js';
import { PLAYERS, careerStats, simulateCareer, simulateTrip, initialState, rng } from '../../src/business/EconomyModel.js';

// Ekonomi dengesi (bkz. docs/isletme-tasarim.md §11): EconomyModel gerçek modüllerin fonksiyonlarıyla seferleri ve oyuncu
// ilerlemesini (para yettikçe vagon, rota, personel) simüle eder. Sayılar config'ten gelir; testte kopyalanmaz.

const N = 30;
const S = { weak: careerStats('weak', { n: N }), mid: careerStats('mid', { n: N }), good: careerStats('good', { n: N }) };
const med = S.mid.med;
const firstNet = (s) => med(s.runs.map((r) => r.rows[0].net));
const between = (x, lo, hi) => {
  expect(x).toBeGreaterThanOrEqual(lo);
  expect(x).toBeLessThanOrEqual(hi);
};

/** Sabit durumdan ortalama sefer (kontrollü karşılaştırma için) */
function avgTrip(start, route, player, n = 300) {
  let net = 0;
  let gross = 0;
  for (let s = 0; s < n; s++) {
    const r = simulateTrip(initialState(start), route, PLAYERS[player], rng(5000 + s));
    net += r.net;
    gross += r.gross;
  }
  return { net: net / n, gross: gross / n };
}

describe('ekonomi simülasyonu: ilerleme hedefleri', () => {
  it('ilk kısa sefer net kârı küçük ama hissedilir (orta +12…+25 ◆)', () => {
    between(firstNet(S.mid), 12, 25);
    between(firstNet(S.good), 12, 32);
    between(firstNet(S.weak), 3, 25);
  });

  it('2. yolcu vagonu: orta 3–5 seferde (iyi 2–6, zayıf ≤ 25)', () => {
    between(S.mid.miles.passenger2, 3, 5);
    between(S.good.miles.passenger2, 2, 6);
    expect(S.weak.miles.passenger2).toBeLessThanOrEqual(25);
  });

  it('yemekli vagon: orta 8–14. seferde alınır (iyi 6–16)', () => {
    between(S.mid.miles.dining, 8, 14);
    between(S.good.miles.dining, 6, 16);
  });

  it('yemekli vagon aldıktan sonra iyi oyuncunun sefer net geliri en az %40 artar', () => {
    const base = { rep: 30, cars: { passenger: 2 }, balance: 100 };
    const a = avgTrip(base, 'short', 'good');
    const b = avgTrip({ ...base, cars: { passenger: 2, dining: 1 } }, 'short', 'good');
    expect(b.net / a.net).toBeGreaterThanOrEqual(1.4);
  });

  it('tüm vagonlar + tüm rotalar açık: orta 25–45 sefer (iyi 10–45)', () => {
    between(S.mid.miles.all, 25, 45);
    between(S.good.miles.all, 10, 45);
  });

  it('sefer süresi (dk): orta oyuncu için ilk sefer ve ortalama makul', () => {
    const first = med(S.mid.runs.map((r) => r.rows[0].minutes));
    between(first, 5, 12);
    const avg = med(S.mid.runs.map((r) => r.rows.slice(0, 25).reduce((a, x) => a + x.minutes, 0) / 25));
    between(avg, 6, 20);
    const hours = med(S.mid.runs.map((r) => r.rows.slice(0, r.miles.all).reduce((a, x) => a + x.minutes, 0) / 60));
    between(hours, 2, 4); // orta oyuncu en çok 4 saatte
  });

  it('giderler orta oyuncuda brüt gelirin %25–55’i (ilk 10 sefer; sonra gelir vagonla büyür, oran düşer)', () => {
    const ratios = S.mid.runs.map((r) => {
      const rows = r.rows.slice(0, 10);
      return rows.reduce((a, x) => a + x.cost, 0) / rows.reduce((a, x) => a + x.gross, 0);
    });
    between(med(ratios), 0.25, 0.55);
  });

  it('oyuncu tipleri sıralı: iyi ≥ orta ≥ zayıf (ilk sefer ve 2. vagon)', () => {
    expect(firstNet(S.good)).toBeGreaterThanOrEqual(firstNet(S.mid));
    expect(firstNet(S.mid)).toBeGreaterThan(firstNet(S.weak));
    expect(S.good.miles.passenger2).toBeLessThanOrEqual(S.mid.miles.passenger2);
    expect(S.mid.miles.passenger2).toBeLessThanOrEqual(S.weak.miles.passenger2);
  });
});

describe('ekonomi simülasyonu: rota kimliği ve vagon geliri', () => {
  const stages = {
    long: { rep: 20, cars: { passenger: 2 } },
    scenic: { rep: 30, cars: { passenger: 2, observation: 1, dining: 1 } },
    storm: { rep: 40, cars: { passenger: 3, observation: 1, dining: 1 } },
  };
  const perMin = (st, route, player) => {
    let net = 0;
    let min = 0;
    for (let s = 0; s < 300; s++) {
      const r = simulateTrip(initialState(st), route, PLAYERS[player], rng(7000 + s));
      net += r.net;
      min += r.minutes;
    }
    return net / min;
  };

  it('her rota, açıldığı aşamada kısa hattan dakika başına daha kârlı (orta ve iyi)', () => {
    for (const player of ['mid', 'good']) {
      for (const [route, st] of Object.entries(stages)) {
        const s = { ...st, balance: 200 };
        expect(perMin(s, route, player), `${player}/${route}`).toBeGreaterThan(perMin(s, 'short', player));
      }
    }
  });

  it('fırtına yüksek risk yüksek ödül: orta oyuncuda uzun hattan daha kârlı', () => {
    const s = { ...stages.storm, balance: 200 };
    expect(perMin(s, 'storm', 'mid')).toBeGreaterThan(perMin(s, 'long', 'mid'));
  });

  it('her yolcu vagonu gelir getirir: vagon sayısı arttıkça sefer geliri artar', () => {
    let prev = 0;
    for (let n = 1; n <= 5; n++) {
      let gross = 0;
      for (let s = 0; s < 200; s++) gross += simulateTrip(initialState({ rep: 20, cars: { passenger: n }, balance: 200 }), 'short', PLAYERS.mid, rng(9000 + s)).gross;
      expect(gross / 200).toBeGreaterThan(prev);
      prev = gross / 200;
    }
  });
});

describe('ekonomi simülasyonu: personel', () => {
  const stage = {
    stoker: { rep: STAFF.stoker.reputation, cars: { passenger: 2 } },
    conductor: { rep: STAFF.conductor.reputation, cars: { passenger: 2 } },
    waiter: { rep: 30, cars: { passenger: 2, dining: 1 } },
    technician: { rep: STAFF.technician.reputation, cars: { passenger: 3 } },
  };

  it('her personel kilidinin açıldığı aşamada maaş, sefer başına brüt gelirin ≤ %12’si (orta)', () => {
    for (const role of Object.keys(stage)) {
      const st = { ...stage[role], balance: 200 };
      const { gross } = avgTrip(st, 'short', 'mid');
      const wage = STAFF[role].wage * ROUTES.short.stops;
      expect(wage / gross, role).toBeLessThanOrEqual(0.12);
    }
  });

  it('teknisyen 3+ yolcu vagonunda kendini amorti eder (orta ve zayıf)', () => {
    for (const p of ['mid', 'weak']) {
      const st = { ...stage.technician, balance: 200 };
      const a = avgTrip(st, 'short', p);
      const b = avgTrip({ ...st, staff: { technician: true } }, 'short', p);
      expect(b.net - a.net, p).toBeGreaterThanOrEqual(0);
    }
  });

  it('ateşçi / kondüktör / garson: maaş ek gelir ya da kurtarılan kayıpla yaklaşık başa baş ya da kârlı (orta, zayıf)', () => {
    for (const p of ['mid', 'weak']) {
      for (const role of ['stoker', 'conductor', 'waiter']) {
        const st = { ...stage[role], balance: 200 };
        const a = avgTrip(st, 'short', p);
        const b = avgTrip({ ...st, staff: { [role]: true } }, 'short', p);
        expect(b.net - a.net, `${p}/${role}`).toBeGreaterThanOrEqual(-1.5);
      }
    }
  });

  it('kariyerde orta oyuncu dört personeli de alır', () => {
    for (const role of Object.keys(stage)) expect(S.mid.staff[role], role).not.toBeNull();
  });
});

describe('ekonomi simülasyonu: zayıf oyuncu kilitlenmez', () => {
  it('bakiye, kömür ve su 0’dan başlasa da bakiye eksiye düşmez ve ilerler (bedava çuval / su vinci)', () => {
    for (const player of ['weak', 'mid']) {
      for (let seed = 1; seed <= 10; seed++) {
        const c = simulateCareer({ player, seed, trips: 20, start: { balance: 0, coal: 0, water: 0 } });
        expect(Math.min(...c.rows.map((r) => r.balance)), `${player}${seed}`).toBeGreaterThanOrEqual(0);
        expect(c.rows[c.rows.length - 1].balance, `${player}${seed}`).toBeGreaterThan(0);
        expect(c.rows.reduce((a, r) => a + r.gross, 0)).toBeGreaterThan(0);
      }
    }
  });

  it('zayıf oyuncunun bakiyesi 40 seferde artar ve ikinci yolcu vagonunu alır', () => {
    const w = S.weak.runs;
    expect(med(w.map((r) => r.rows[39].balance))).toBeGreaterThan(BUSINESS.startBalance);
    expect(med(w.map((r) => r.rows[39].cars.passenger))).toBeGreaterThanOrEqual(2);
  });
});

describe('ekonomi simülasyonu: tutarlılık', () => {
  it('bakiye eksiye düşmez, vagon sınırları korunur', () => {
    for (const player of Object.keys(PLAYERS)) {
      const c = simulateCareer({ player, seed: 7, trips: 40 });
      for (const r of c.rows) {
        expect(r.balance).toBeGreaterThanOrEqual(0);
        expect(r.cars.passenger).toBeLessThanOrEqual(WAGONS.passenger.max);
        for (const t of ['dining', 'observation', 'collection']) expect(r.cars[t]).toBeLessThanOrEqual(WAGONS[t].max);
      }
    }
  });

  it('aynı seed aynı kariyeri üretir (deterministik)', () => {
    const a = simulateCareer({ player: 'mid', seed: 3, trips: 15 });
    const b = simulateCareer({ player: 'mid', seed: 3, trips: 15 });
    expect(a.rows.map((r) => r.balance)).toEqual(b.rows.map((r) => r.balance));
  });
});
