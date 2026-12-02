// Vagon kataloğu ve satın alma kuralları (saf mantık; Three.js ve DOM yok). Tasarım: docs/isletme-tasarim.md §5.
// Satın alma bir YATIRIM'dır: bakiyeden düşer ama sefer defterine (gider satırı) yazılmaz, böylece sefer kârı yanıltmaz;
// toplamı business.stats.invested / carsBought'ta tutulur.

import { MAX_PASSENGER_CARS, sanitizeCars } from './Cars.js';

export { MAX_PASSENGER_CARS, sanitizeCars };

/**
 * available: bu sürümde satın alınabiliyor mu (diğerleri katalogda soluk görünür; Faz 5+'da açılır).
 * requires: gereken vagon türü ve en az adedi; reputation: gereken itibar.
 */
export const WAGONS = {
  passenger: { type: 'passenger', name: 'Yolcu Vagonu', icon: '🚃', price: 90, upkeep: 0.5, seats: 16, max: MAX_PASSENGER_CARS, requires: null, reputation: 0, available: true },
  dining: { type: 'dining', name: 'Yemekli Vagon', icon: '🍽️', price: 220, upkeep: 1, tables: 3, max: 1, requires: { passenger: 1 }, reputation: 0, available: true },
  observation: { type: 'observation', name: 'Gözlem Vagonu', icon: '🔭', price: 160, upkeep: 0.7, touristBonus: 0.3, max: 1, requires: null, reputation: 30, available: true },
  collection: { type: 'collection', name: 'Koleksiyon Vagonu', icon: '🏆', price: 120, upkeep: 0.3, max: 1, requires: null, reputation: 20, available: true },
};
export const CATALOG_ORDER = ['passenger', 'dining', 'observation', 'collection'];

const count = (types, t) => types.filter((x) => x === t).length;

/**
 * Satın alınabilir mi? business: { balance, reputation } (Business örneği ya da düz nesne).
 * layoutTypes: trendeki gerçek vagon türleri (kabin/kazan dâhil olabilir).
 * reason: 'unknown' | 'unavailable' | 'max' | 'requires' | 'reputation' | 'balance'
 */
export function canBuy(type, business, layoutTypes = []) {
  const w = WAGONS[type];
  if (!w) return { ok: false, reason: 'unknown' };
  if (!w.available) return { ok: false, reason: 'unavailable' };
  if (count(layoutTypes, type) >= w.max) return { ok: false, reason: 'max' };
  if (w.requires) for (const [t, n] of Object.entries(w.requires)) if (count(layoutTypes, t) < n) return { ok: false, reason: 'requires' };
  if ((business?.reputation ?? 0) < w.reputation) return { ok: false, reason: 'reputation' };
  if ((business?.balance ?? 0) < w.price) return { ok: false, reason: 'balance' };
  return { ok: true, reason: null };
}

/**
 * Satın al: önce kurallar, sonra `attach()` (vagonu fiziksel olarak ekler; falsy dönerse hiçbir şey ödenmez), sonra bakiyeden düşer.
 * Başarıda { ok: true, price }. business.purchase(price) bakiyeden düşer (sefer defterine yazmaz).
 */
export function buy(type, business, layoutTypes = [], attach = () => true) {
  const chk = canBuy(type, business, layoutTypes);
  if (!chk.ok) return chk;
  if (!attach()) return { ok: false, reason: 'attach' };
  const price = WAGONS[type].price;
  if (!business.purchase(price)) return { ok: false, reason: 'balance' };
  return { ok: true, price };
}

/** Bilet ücreti çarpanı: trende gözlem vagonu varsa turist bonusu (×1.3). layoutTypes: trendeki vagon türleri. */
export function fareMultiplier(layoutTypes = []) {
  return layoutTypes.includes('observation') ? 1 + (WAGONS.observation.touristBonus || 0) : 1;
}

/** Vagon kartının ek bilgisi (arayüz için): kapasite satırı */
export function capacityOf(type) {
  const w = WAGONS[type];
  if (!w) return null;
  if (w.seats) return { icon: '🪑', n: w.seats };
  if (w.tables) return { icon: '🍽', n: w.tables };
  if (w.touristBonus) return { icon: '📷', n: `+%${Math.round(w.touristBonus * 100)}` };
  return null;
}
