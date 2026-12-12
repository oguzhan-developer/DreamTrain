// İşletme giderleri: kömür stoğu, kazan suyu, bakım (saf mantık; Three.js ve DOM yok).
// Sayılar BusinessConfig.BUSINESS.costs ve WagonCatalog'dan gelir (tek kaynak). Tasarım: docs/isletme-tasarim.md §3.
import { BUSINESS } from './BusinessConfig.js';
import { WAGONS } from './WagonCatalog.js';

export const COAL = {
  start: 12, // başlangıç kömür stoğu (kürek)
  sackShovels: 10, // Nuri'nin kömür çuvalı = +10 kürek
  max: 40,
};

export const WATER = {
  max: 100,
  start: 100,
  perStop: 20, // bir durak arası ortalama su tüketimi
  avgStopGap: 1300, // m (StopSystem gapMin/gapMax ortalaması)
  blockBelow: 15, // bu seviyenin altında basınç artmaz (kürek etkisiz)
  fullAt: 99.5, // bu seviyeden sonra pınar doldurmaz; dolu depoya bidon boşaltılmaz
  bucket: 25, // bir bidon = +25 su (bir durak arası ≈ 20 su; 100'lük depo ≈ 5 durak, bidon ≈ 1,25 durak)
};
/** Mesafe başına su tüketimi (1/m) */
export const WATER_PER_METER = WATER.perStop / WATER.avgStopGap;

export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

/** Kürek stoğundan 1 al. Stok yoksa { ok: false } */
export function takeCoal(stock) {
  if (!(stock >= 1)) return { ok: false, stock: Math.max(0, stock || 0) };
  return { ok: true, stock: stock - 1 };
}

/** Çuval alınca stoğa eklenir (üst sınırı aşmaz) */
export function addSack(stock, extra = 0, max = COAL.max) {
  return Math.min(max, (stock || 0) + COAL.sackShovels + extra); // extra / max: geliştirme ağacı (dolu çuval, geniş kömürlük)
}

export const coalSackPrice = () => BUSINESS.costs.coalSack;

/** Katedilen mesafeye göre su */
export function waterAfter(water, meters) {
  return clamp(water - Math.max(0, meters) * WATER_PER_METER, 0, WATER.max);
}

/** Basınç artırılabilir mi (su yeterli mi) */
export const canRaisePressure = (water) => water >= WATER.blockBelow;

/**
 * Pınardan doldurma bedeli (◆); depo zaten doluysa null.
 * Bakiye verilmişse ve su fiyatından azsa vinç bedava (0): bakiye 0'da bile yolculuk sürer.
 */
export function waterFillCost(water, balance = Infinity) {
  if (water >= WATER.fullAt) return null;
  return balance < BUSINESS.costs.waterFill ? 0 : BUSINESS.costs.waterFill;
}

/**
 * Perondaki çeşmeden bidonu doldurma bedeli (◆): pınar tam dolum fiyatının bidon payı (2 ◆ × 25/100 = 0,5 ◆).
 * Bakiye bundan azsa bedava: bakiye 0'da bile yolculuk sürer.
 */
export function bucketFillCost(balance = Infinity) {
  const c = Math.round(BUSINESS.costs.waterFill * (WATER.bucket / WATER.max) * 100) / 100;
  return balance < c ? 0 : c;
}

/** Bedava kömür çuvalı: stok bitti (0 kürek) ve bakiye çuval fiyatından az. Nuri durak başına en çok bir kez verir (çağıran sayar). */
export function freeCoalSack(stock, balance) {
  return !(stock >= 1) && (balance ?? 0) < coalSackPrice();
}

/** Durağa varışta bakım gideri: lokomotif + her vagonun bakım değeri. types: kabin/kazan hariç vagon türleri */
export function maintenanceCost(types = []) {
  let sum = BUSINESS.costs.maintLoco;
  for (const t of types) sum += WAGONS[t]?.upkeep ?? BUSINESS.costs.maintWagon;
  return Math.round(sum * 100) / 100;
}

/** Bakiyenin yettiği kadar öde (eksiye düşmez, kuruşa aşağı yuvarlanır) */
export function affordable(amount, balance) {
  return Math.floor(Math.max(0, Math.min(amount, balance)) * 100) / 100;
}
