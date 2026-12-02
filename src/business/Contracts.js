// Posta sözleşmeleri (saf mantık; Three.js ve DOM yok). Tasarım: docs/isletme-tasarim.md §10.
// Durakta 2 teklif (durak no'suna göre deterministik): k = 1–3 durak ileri, ödül = base + perStop·k ◆.
// Kabul edilen sözleşme business.contracts'ta { id, toNo, dueNo, reward } olarak kayda yazılır.
import { BUSINESS } from './BusinessConfig.js';

const C = BUSINESS.contracts;

/** Durak no'su → [0, 2^32) sahte rastgele sayı (deterministik) */
function hash(n) {
  let x = (Math.imul((n | 0) + 0x9e3779b9, 0x85ebca6b) ^ 0x27d4eb2f) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) >>> 0;
  x = Math.imul(x ^ (x >>> 12), 0x297a2d39) >>> 0;
  return (x ^ (x >>> 15)) >>> 0;
}

export const contractReward = (k) => C.base + C.perStop * k;

/** stopNo durağındaki teklifler: farklı k değerli `offers` adet { id, fromNo, toNo, dueNo, k, reward } */
export function offersFor(stopNo) {
  const h = hash(stopNo);
  const out = [];
  for (let i = 0; i < C.offers; i++) {
    const k = 1 + ((h + i) % C.maxHops);
    out.push({ id: `p${stopNo}-${k}`, fromNo: stopNo, toNo: stopNo + k, dueNo: stopNo + k, k, reward: contractReward(k) });
  }
  return out;
}

/** Kayıttan okunan listeyi güvenli biçime getirir (bozuk girdiler atılır, en fazla maxActive) */
export function sanitizeContracts(list, max = C.maxActive) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const c of list) {
    if (!c || typeof c !== 'object' || typeof c.id !== 'string') continue;
    if (!Number.isFinite(c.toNo) || !Number.isFinite(c.reward)) continue;
    if (out.some((x) => x.id === c.id)) continue;
    const toNo = Math.floor(c.toNo);
    out.push({ id: c.id, toNo, dueNo: Number.isFinite(c.dueNo) ? Math.floor(c.dueNo) : toNo, reward: Math.max(0, c.reward) });
  }
  return out.slice(0, max);
}

/** Kabul edilebilir mi? reason: 'reputation' | 'full' | 'taken' ; need: itibar eşiği */
export function canAccept(offer, business) {
  const list = business?.contracts || [];
  if (list.some((c) => c.id === offer.id)) return { ok: false, reason: 'taken' };
  if ((business?.reputation ?? 0) < C.reputation) return { ok: false, reason: 'reputation', need: C.reputation };
  if (list.length >= (business?.maxContracts ?? C.maxActive)) return { ok: false, reason: 'full' };
  return { ok: true, reason: null };
}

/** Varışta: hedefi bu durak olanlar teslim edilir; hedefi geçmiş olanlar sessizce düşer. */
export function resolveArrival(list, stopNo) {
  const delivered = list.filter((c) => c.toNo === stopNo);
  const rest = list.filter((c) => c.toNo > stopNo);
  return { delivered, rest };
}

/** Kaçırılan durak: hedefi bu durak olanlar düşer (itibar cezası çağıranda). */
export function resolveMiss(list, stopNo) {
  const failed = list.filter((c) => c.toNo === stopNo);
  const rest = list.filter((c) => c.toNo !== stopNo);
  return { failed, rest };
}
