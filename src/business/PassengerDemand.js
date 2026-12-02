// Durakta bekleyen yolcu sayısı (saf mantık): 3–6, tavan ×(0,8 + itibar/100) ile ölçeklenir, en fazla 8.
// demandMul: rota talep çarpanı (Routes.js).
import { BUSINESS } from './BusinessConfig.js';

export function demandRange(reputation = 0, demandMul = 1) {
  const { min, max, cap } = BUSINESS.demand;
  const rep = Math.min(100, Math.max(0, Number.isFinite(reputation) ? reputation : 0));
  const mul = Number.isFinite(demandMul) && demandMul > 0 ? demandMul : 1;
  const hi = Math.min(cap, Math.max(min, Math.ceil(max * (0.8 + rep / 100) * mul - 1e-9)));
  const lo = Math.min(hi, Math.round(min * mul));
  return { min: lo, max: hi };
}

/** @param {{reputation?: number, demandMul?: number, rand?: () => number}} opts rand: [0,1) (test için enjekte edilir) */
export function waitingPassengers({ reputation = 0, demandMul = 1, rand = Math.random } = {}) {
  const { min, max } = demandRange(reputation, demandMul);
  return min + Math.min(max - min, Math.floor(rand() * (max - min + 1)));
}
