// Geç oyun yatırımları (saf mantık; Three.js ve DOM yok). Tasarım: docs/isletme-tasarim.md §12.
// Yükseltmeler (vagon + lokomotif) kalıcı `business.upgrades`, istasyon yatırımları durak adına göre `business.stations[ad]` içindedir.
// Satın alma bir YATIRIM'dır (sefer defterine yazılmaz; bkz. Business.purchase). Sayılar BusinessConfig.BUSINESS.upgrades / .stations.
import { BUSINESS } from './BusinessConfig.js';
import { WAGONS } from './WagonCatalog.js';
import { fxMul } from './SkillTree.js';

const U = BUSINESS.upgrades;
export const MAX_LEVEL = U.maxLevel;

/**
 * target: etkilediği şey; requires: trende bulunması gereken vagon türü (lokomotif yükseltmeleri için yok);
 * perCar: bedel yolcu vagonu sayısıyla çarpılır.
 */
export const UPGRADES = {
  comfort: { id: 'comfort', icon: '🛋️', name: 'Konfor', target: 'passenger', requires: 'passenger', perCar: true },
  kitchen: { id: 'kitchen', icon: '🍳', name: 'Mutfak', target: 'dining', requires: 'dining', perCar: false },
  boiler: { id: 'boiler', icon: '♨️', name: 'Kazan verimi', target: 'loco', requires: null, perCar: false },
  cylinder: { id: 'cylinder', icon: '⚙️', name: 'Silindir', target: 'loco', requires: null, perCar: false },
};
export const UPGRADE_ORDER = ['comfort', 'kitchen', 'boiler', 'cylinder'];

export function defaultUpgrades() {
  const u = {};
  for (const id of UPGRADE_ORDER) u[id] = 0;
  return u;
}

const level = (x) => (Number.isFinite(x) ? Math.max(0, Math.min(MAX_LEVEL, Math.floor(x))) : 0);

export function sanitizeUpgrades(u) {
  const out = defaultUpgrades();
  if (u && typeof u === 'object') for (const id of UPGRADE_ORDER) out[id] = level(u[id]);
  return out;
}

const count = (types, t) => types.filter((x) => x === t).length;

/** Bir sonraki seviyenin bedeli (◆); azami seviyedeyse null. ctx.passengerCars: trendeki yolcu vagonu sayısı (konfor bedelini çarpar) */
export function upgradePrice(id, lvl, { passengerCars = 1 } = {}) {
  const d = UPGRADES[id];
  if (!d || lvl >= MAX_LEVEL) return null;
  const base = U[id].prices[lvl];
  return d.perCar ? base * Math.max(1, passengerCars) : base;
}

/**
 * Yükseltilebilir mi? business: { balance, upgrades }; layoutTypes: trendeki gerçek vagon türleri.
 * reason: 'unknown' | 'max' | 'requires' | 'balance'; price: bir sonraki seviyenin bedeli
 */
export function canUpgrade(id, business, layoutTypes = []) {
  const d = UPGRADES[id];
  if (!d) return { ok: false, reason: 'unknown' };
  const lvl = business?.upgrades?.[id] ?? 0;
  if (lvl >= MAX_LEVEL) return { ok: false, reason: 'max' };
  if (d.requires && !layoutTypes.includes(d.requires)) return { ok: false, reason: 'requires', need: d.requires };
  const price = Math.round(upgradePrice(id, lvl, { passengerCars: count(layoutTypes, 'passenger') }) * fxMul(business?.fx, 'workshop')); // ağaç: usta atölyesi
  if ((business?.balance ?? 0) < price) return { ok: false, reason: 'balance', price };
  return { ok: true, reason: null, price };
}

// ---------------------------------------------------------------------------------------------- etkiler
/** Birikimli etki dizisinden seviyenin toplam etkisi (0. seviyede 0) */
const atLevel = (arr, lvl) => (lvl > 0 ? arr[Math.min(lvl, arr.length) - 1] : 0);
const MAIN_FX = { comfort: U.comfort.fare, kitchen: U.kitchen.food, boiler: U.boiler.drain, cylinder: U.cylinder.topSpeed };
/** Yükseltmenin o seviyedeki ana etkisi: konfor bilet ücreti, mutfak satış (oran), kazan tüketim azalması (oran), silindir m/s */
export const upgradeEffect = (id, lvl) => atLevel(MAIN_FX[id] ?? [], level(lvl));
/** Bilet ücreti çarpanı (konfor; 5. seviyede +%30), tüm yolcu vagonlarına uygulanır */
export const comfortFareMul = (up) => 1 + atLevel(U.comfort.fare, level(up?.comfort));
/** Yolcunun başlangıç memnuniyeti (5. seviyede 1,15; üst sınır oyundaki 1,2) */
export const comfortHappyStart = (up) => Math.min(1.2, 1 + atLevel(U.comfort.happy, level(up?.comfort)));
/** Yemek / büfe satış çarpanı (mutfak; 5. seviyede +%45) */
export const kitchenMul = (up) => 1 + atLevel(U.kitchen.food, level(up?.kitchen));
/** Tam gaz hedef hızına eklenen m/s (silindir; 5. seviyede +4,5) */
export const topSpeedBonus = (up) => atLevel(U.cylinder.topSpeed, level(up?.cylinder));
/** Kazan tüketim çarpanı: kazan verimi (5. seviyede −%36) × yük vagonu gibi ağır vagonlar (WAGONS[t].drainExtra) */
export function drainMultiplier(up, layoutTypes = []) {
  let extra = 0;
  for (const t of layoutTypes) extra += WAGONS[t]?.drainExtra ?? 0;
  return Math.max(0.1, 1 - atLevel(U.boiler.drain, level(up?.boiler))) * (1 + extra);
}

// ---------------------------------------------------------------------------------------------- istasyon yatırımları
const L = BUSINESS.stations.lounge;
export const LOUNGE_MAX = L.prices.length;
export const loungeIcon = '🪑';

/** Kayıttaki istasyon kaydını güvenli biçime getirir: { 'Ad': { lounge: 1–LOUNGE_MAX } } (sıfır seviyeler atılır, en fazla `count` × 4 kayıt) */
export function sanitizeStations(s) {
  const out = {};
  if (!s || typeof s !== 'object') return out;
  let n = 0;
  for (const [name, rec] of Object.entries(s)) {
    if (typeof name !== 'string' || !name || name.length > 40 || !rec || typeof rec !== 'object') continue;
    const lounge = Number.isFinite(rec.lounge) ? Math.max(0, Math.min(LOUNGE_MAX, Math.floor(rec.lounge))) : 0;
    if (!lounge) continue;
    out[name] = { lounge };
    if (++n >= BUSINESS.stations.count * 4) break;
  }
  return out;
}

export const loungeLevel = (stations, name) => stations?.[name]?.lounge ?? 0;

/**
 * Eski kayıt ölçeği (ECON_V < 2: atölye 3, bekleme salonu 2 seviyeydi) → yeni seviye.
 * Her eski seviye, etkisi eskisinden az olmayan en yakın yeni seviyeye gider (konfor 1 → 2: +%10 → +%10, 2 → 4, 3 → 5).
 */
export const LEGACY_LEVEL = [0, 2, 4, 5];
export function legacyUpgrades(u) {
  if (!u || typeof u !== 'object') return u;
  const out = { ...u };
  for (const id of UPGRADE_ORDER) if (Number.isFinite(u[id]) && u[id] >= 1 && u[id] <= 3) out[id] = LEGACY_LEVEL[Math.floor(u[id])];
  return out;
}
export function legacyStations(s) {
  if (!s || typeof s !== 'object') return s;
  const out = {};
  for (const [name, rec] of Object.entries(s)) {
    const l = rec && typeof rec === 'object' ? rec.lounge : null;
    out[name] = Number.isFinite(l) && l >= 1 && l <= 2 ? { ...rec, lounge: LEGACY_LEVEL[Math.floor(l)] } : rec;
  }
  return out;
}
/** Bekleme salonu seviyesine göre o duraktaki bekleyen yolcu çarpanı (1 / 1,1 / 1,25 / 1,4 / 1,6) */
export const loungeMul = (lvl) => 1 + (L.boost[Math.max(0, Math.min(LOUNGE_MAX, lvl | 0)) - 1] ?? 0);
/** Bir sonraki bekleme salonu seviyesinin bedeli; azami seviyedeyse null */
export const loungePrice = (lvl) => (lvl >= LOUNGE_MAX ? null : L.prices[lvl]);

/** Bu durakta yatırım yapılabilir mi? reason: 'unknown' | 'max' | 'balance' */
export function canInvest(name, business) {
  if (typeof name !== 'string' || !name) return { ok: false, reason: 'unknown' };
  const lvl = loungeLevel(business?.stations, name);
  if (lvl >= LOUNGE_MAX) return { ok: false, reason: 'max' };
  const price = Math.round(loungePrice(lvl) * fxMul(business?.fx, 'invest')); // ağaç: müteahhit indirimi
  if ((business?.balance ?? 0) < price) return { ok: false, reason: 'balance', price };
  return { ok: true, reason: null, price };
}
