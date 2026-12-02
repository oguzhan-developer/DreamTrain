// Tren fiziği: gaz kolu kademeleri, ağırlık (vagon sayısı) etkisi (saf mantık; Three.js ve DOM yok).
// Tasarım: docs/isletme-tasarim.md §4. Vagon sayısı = kabin ve kazan HARİÇ takılı vagonlar (başlangıç treni 1).

/** Gaz kolu kademeleri: 0 / ¼ / ½ / tam → hedef hız (m/s) */
export const NOTCH_SPEED = [0, 6, 10, 14];
export const NOTCH_COUNT = NOTCH_SPEED.length;
export const NOTCH_LABELS = ['0', '¼', '½', '1'];
export const DEFAULT_NOTCH = 2;
/**
 * Kazan tüketimi kademe çarpanı (saniye başına): 0 kademe = rölanti %30.
 * Metre başına maliyet (çarpan / hız) kademeyle artar: yavaş gitmek ekonomik, hızlı gitmek pahalı (bkz. test).
 */
export const NOTCH_DRAIN = [0.3, 0.38, 0.68, 1];

export const PHYSICS = {
  accelPerWagon: 0.08, // vagon başına ivme kaybı
  accelMin: 0.5, // en ağır trende bile ivmenin altı bu çarpan
  drainPerWagon: 0.18, // vagon başına kazan tüketimi artışı
  accelRate: 0.8, // hedefe yaklaşma hızı (1/sn) — hızlanırken
  brakeRate: 1.6, // yavaşlarken (ağırlık etkilemez: durak frenlemesi tahmin edilebilir kalır)
};

export const clampNotch = (n) => Math.max(0, Math.min(NOTCH_COUNT - 1, Math.round(Number.isFinite(n) ? n : DEFAULT_NOTCH)));

/** Kademenin hedef hızı (m/s) */
export const notchSpeed = (n, topBonus = 0) => NOTCH_SPEED[clampNotch(n)] + (clampNotch(n) === NOTCH_COUNT - 1 ? Math.max(0, topBonus || 0) : 0); // topBonus: silindir yükseltmesi, yalnızca tam gazda

const extra = (wagons) => Math.max(0, Math.floor(Number.isFinite(wagons) ? wagons : 1) - 1);

/** İvme çarpanı: 1 vagon = 1, her ek vagon −%8 (alt sınır 0,5) */
export function accelFactor(wagons) {
  return Math.max(PHYSICS.accelMin, 1 - PHYSICS.accelPerWagon * extra(wagons));
}

/** Kazan tüketim çarpanı: (1 + 0,18 × (vagon−1)) × kademe çarpanı. idle: durakta bekleme = rölanti */
export function drainFactor(wagons, notch, { idle = false, mul = 1 } = {}) {
  const k = idle ? NOTCH_DRAIN[0] : NOTCH_DRAIN[clampNotch(notch)];
  return (1 + PHYSICS.drainPerWagon * extra(wagons)) * k * (Number.isFinite(mul) && mul > 0 ? mul : 1); // mul: kazan verimi yükseltmesi ve ağır vagonlar (Upgrades.drainMultiplier)
}

/**
 * Hedef hız: gaz kademesi × basınç etkisi; fren varsa 0.
 * pressureFactor: 0..1 (InteriorGame.speedFactor: düşük basınçta hız düşer ama sıfırlanmaz).
 */
export function driveTarget(notch, { brake = false, pressureFactor = 1, topBonus = 0 } = {}) {
  if (brake) return 0;
  return notchSpeed(notch, topBonus) * pressureFactor;
}

/** Hızı hedefe doğru bir adım ilerlet (üstel yaklaşma). Hızlanma ağırlıkla yavaşlar, yavaşlama etkilenmez. */
export function stepSpeed(speed, target, dt, wagons = 1) {
  const rate = target < speed ? PHYSICS.brakeRate : PHYSICS.accelRate * accelFactor(wagons);
  return speed + (target - speed) * Math.min(1, dt * rate);
}
