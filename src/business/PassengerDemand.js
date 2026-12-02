// Durakta bekleyen yolcu sayısı (saf mantık): 3–6, itibar arttıkça tavan hafifçe yükselir.
import { BUSINESS } from './BusinessConfig.js';

/** @param {{reputation?: number, rand?: () => number}} opts rand: [0,1) (test için enjekte edilir) */
export function demandRange(reputation = 0) {
  const { min, max, repStep } = BUSINESS.demand;
  const rep = Math.min(100, Math.max(0, Number.isFinite(reputation) ? reputation : 0));
  return { min, max: max + Math.floor(rep / repStep) };
}

export function waitingPassengers({ reputation = 0, rand = Math.random } = {}) {
  const { min, max } = demandRange(reputation);
  return min + Math.min(max - min, Math.floor(rand() * (max - min + 1)));
}
