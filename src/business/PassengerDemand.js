// Durakta bekleyen yolcu sayısı (saf mantık): trendeki yolcu vagonu başına perCar.min–perCar.max kişi,
// tavan ×(0,8 + itibar/100) ve rota talep çarpanıyla ölçeklenir; toplam koltuğun capFrac'ını (%40) aşmaz.
// Böylece her yolcu vagonu hem kapasite hem talep (iş yükü ve gelir) getirir.
import { BUSINESS } from './BusinessConfig.js';
import { WAGONS } from './WagonCatalog.js';

/** @param cars trendeki yolcu vagonu sayısı (en az 1) */
export function demandRange(reputation = 0, demandMul = 1, cars = 1, stationMul = 1) {
  const { perCar, capFrac } = BUSINESS.demand;
  const rep = Math.min(100, Math.max(0, Number.isFinite(reputation) ? reputation : 0));
  const mul = Number.isFinite(demandMul) && demandMul > 0 ? demandMul : 1;
  const n = Math.max(1, Math.floor(Number.isFinite(cars) ? cars : 1));
  const sm = Number.isFinite(stationMul) && stationMul > 0 ? stationMul : 1; // bekleme salonu: bekleyen yolcu ve tavan aynı oranda esner
  const cap = Math.max(perCar.min, Math.floor(capFrac * WAGONS.passenger.seats * n * sm));
  const hi = Math.min(cap, Math.max(perCar.min, Math.ceil(perCar.max * n * (0.9 + rep / 200) * mul * sm - 1e-9)));
  const lo = Math.min(hi, Math.round(perCar.min * n * mul * sm));
  return { min: lo, max: hi };
}

/** @param {{reputation?: number, demandMul?: number, cars?: number, rand?: () => number}} opts rand: [0,1) (test için enjekte edilir) */
export function waitingPassengers({ reputation = 0, demandMul = 1, cars = 1, stationMul = 1, rand = Math.random } = {}) {
  const { min, max } = demandRange(reputation, demandMul, cars, stationMul);
  return min + Math.min(max - min, Math.floor(rand() * (max - min + 1)));
}
