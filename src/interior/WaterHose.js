// Su borusu durum makinesi (saf mantık; Three.js ve DOM yok).
// Akış: kazan dairesindeki standdan kangal alınır → perona inilir → bir uç peron çeşmesinin musluğuna, öbür uç kazan dairesinin
// dış duvarındaki su alma ağzına takılır → çeşmenin vanası açılınca depo yavaşça dolar. Geri toplarken: musluktan çıkar,
// vanayı kapat, vagondan çıkar, kangalı standa as. Uçlar hangi sırayla takılırsa takılsın; bir uç takılıyken öbür uç oyuncunun elindedir.
import { WATER, clamp } from '../business/OperatingCosts.js';
import { BUSINESS } from '../business/BusinessConfig.js';

export const HOSE = {
  length: 14, // m: takılı uçla oyuncunun eli arasındaki en büyük yatay açıklık
  flow: 2.5, // su/sn: vana açık, iki uç takılı (boş depo ≈ 40 sn'de dolar)
};

/**
 * Yeni oyunda boru standında, kangal hâlinde. loose: vagon ucu takılıyken öbür uç kimsenin elinde değil, vagonun dışında sarkar
 * (tren boru musluğa takılıyken kalkınca musluk ucu çıkar, boru vagonda kalır).
 */
export const newHose = () => ({ at: 'stand', valve: null, inlet: null, loose: false });

/** Standdan al (yalnızca standdaysa). Durum değişmezse null. */
export function takeHose(h) {
  return h.at === 'stand' ? { at: 'out', valve: null, inlet: null, loose: false } : null;
}

/** Bir ucu çeşmenin musluğuna tak (f: çeşme kimliği). Musluk ucu boşta olmalı; sarkan uç önce ele alınır. */
export function attachValve(h, f) {
  return h.at === 'out' && h.valve == null && !h.loose && f != null ? { ...h, valve: f } : null;
}

/** Elde tutulan uç bırakılır (vagon ucu takılı): uç vagonun dışında sarkar */
export function dropEnd(h) {
  return h.at === 'out' && h.inlet != null && h.valve == null && !h.loose ? { ...h, loose: true } : null;
}

/** Vagonda sarkan uç ele alınır */
export function pickEnd(h) {
  return h.at === 'out' && h.loose ? { ...h, loose: false } : null;
}

/**
 * Tren kalkıyor: musluktaki uç çıkar. Vagon ucu takılıysa boru vagonda kalır, öbür uç sarkar (elde tutuluyorsa da bırakılır).
 * Vagon ucu takılı değilse boru elde kalır (kangal). Değişiklik yoksa null.
 */
export function departHose(h) {
  if (h.at !== 'out') return null;
  if (h.inlet != null) return h.valve != null || !h.loose ? { ...h, valve: null, loose: true } : null;
  return h.valve != null ? { ...h, valve: null } : null;
}

/** Bir ucu vagonun su alma ağzına tak (side: -1 sol / 1 sağ duvar). */
export function attachInlet(h, side) {
  return h.at === 'out' && h.inlet == null && side ? { ...h, inlet: side } : null;
}

/** Musluktaki ucu çıkar: o uç oyuncunun eline geçer */
export function detachValve(h) {
  return h.at === 'out' && h.valve != null ? { ...h, valve: null } : null;
}

/** Vagondaki ucu çıkar: o uç oyuncunun eline geçer (sarkan uç da toplanır: kangal ele) */
export function detachInlet(h) {
  return h.at === 'out' && h.inlet != null ? { ...h, inlet: null, loose: false } : null;
}

/** Standa as: yalnızca iki ucu da serbest kangal elde iken */
export function returnHose(h) {
  return h.at === 'out' && h.valve == null && h.inlet == null ? newHose() : null;
}

/** Elde taşınan eşya: 'hose' (iki ucu serbest kangal) | 'hoseEnd' (bir ucu takılı, öbür uç elde) | null (standda, iki uç takılı ya da uç sarkıyor) */
export function heldTypeOf(h) {
  if (h.at !== 'out' || h.loose) return null;
  const n = (h.valve != null ? 1 : 0) + (h.inlet != null ? 1 : 0);
  return n === 0 ? 'hose' : n === 1 ? 'hoseEnd' : null;
}

/** Su depoya akıyor mu: iki uç takılı ve musluğun vanası açık */
export const flowing = (h, valveOpen) => h.at === 'out' && h.valve != null && h.inlet != null && !!valveOpen;

/** Boru dolu akarken dt saniyede depoya giren su: { water, added } (depo dolunca durur) */
export function fillStep(water, dt, rate = HOSE.flow) {
  if (water >= WATER.fullAt) return { water, added: 0 };
  const next = clamp(water + Math.max(0, dt) * rate, 0, WATER.max);
  return { water: next, added: next - water };
}

/** Su birim fiyatı (◆/su): pınar tam dolum fiyatının oranı (2 ◆ / 100 su) */
export const WATER_UNIT_PRICE = BUSINESS.costs.waterFill / WATER.max;

/** Biriken su bedeli (◆, kuruşa yuvarlı); bakiye yetmezse bedava: bakiye 0'da bile yolculuk sürer */
export function hoseCost(units, balance = Infinity) {
  const c = Math.round(Math.max(0, units) * WATER_UNIT_PRICE * 100) / 100;
  return balance < c ? 0 : c;
}

/** Oyuncunun eli takılı uçtan en fazla `len` uzaklaşabilir: (x, z) konumu sınırın içine çekilir. anchor: { x, z } */
export function leash(pos, anchor, len = HOSE.length) {
  const dx = pos.x - anchor.x;
  const dz = pos.z - anchor.z;
  const d = Math.hypot(dx, dz);
  if (d <= len || d === 0) return { x: pos.x, z: pos.z, taut: d >= len - 0.4 };
  return { x: anchor.x + (dx / d) * len, z: anchor.z + (dz / d) * len, taut: true };
}
