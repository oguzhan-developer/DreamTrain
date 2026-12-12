// Personel (saf mantık; Three.js ve DOM yok). Tasarım: docs/isletme-tasarim.md §10.
// business.staff = { stoker, conductor, waiter, technician } boolean; maaş her varışta düşer (defter: 'staff').

export const STAFF = {
  stoker: { id: 'stoker', icon: '🔥', name: 'Ateşçi', wage: 1, reputation: 15, requires: null },
  conductor: { id: 'conductor', icon: '🎫', name: 'Kondüktör', wage: 1.5, reputation: 25, requires: null },
  waiter: { id: 'waiter', icon: '🍽', name: 'Garson', wage: 1.5, reputation: 0, requires: 'dining' },
  technician: { id: 'technician', icon: '🔧', name: 'Teknisyen', wage: 1, reputation: 20, requires: null },
};
export const STAFF_ORDER = ['stoker', 'conductor', 'waiter', 'technician'];

/** Görev davranışı: ateşçi basınç eşiğinin altında `every` sn'de bir kürek; kondüktör/garson ilgili aralıkla */
export const STAFF_WORK = {
  stoker: { below: 35, every: 6 },
  conductor: { every: 20 },
  waiter: { every: 25 },
  technician: { maintMul: 0.6, repairMul: 0.7 }, // bakım −%40, onarım −%30
};

export function defaultStaff() {
  const s = {};
  for (const r of STAFF_ORDER) s[r] = false;
  return s;
}

export function sanitizeStaff(s) {
  const out = defaultStaff();
  if (s && typeof s === 'object') for (const r of STAFF_ORDER) out[r] = s[r] === true;
  return out;
}

/** İşe alınabilir mi? reason: 'unknown' | 'hired' | 'reputation' | 'requires' ; need: itibar ya da vagon türü */
export function canHire(role, business, layoutTypes = []) {
  const d = STAFF[role];
  if (!d) return { ok: false, reason: 'unknown' };
  if (business?.staff?.[role]) return { ok: false, reason: 'hired' };
  if (d.requires && !layoutTypes.includes(d.requires)) return { ok: false, reason: 'requires', need: d.requires };
  if ((business?.reputation ?? 0) < d.reputation) return { ok: false, reason: 'reputation', need: d.reputation };
  return { ok: true, reason: null };
}

/** Kilit nedeni için kısa simge metni (arayüz) */
export function staffLockIcon(chk) {
  if (!chk || chk.ok || chk.reason === 'hired') return '';
  if (chk.reason === 'reputation') return `⭐ ${chk.need}`;
  if (chk.reason === 'requires') return '🍽';
  return '🔒';
}

/** Toplam maaş (◆/varış) */
export function totalWage(staff) {
  let sum = 0;
  for (const r of STAFF_ORDER) if (staff?.[r]) sum += STAFF[r].wage;
  return Math.round(sum * 100) / 100;
}

/** Maaş sırası: her personel için bakiye yetiyorsa öder; yetmeyen işten ayrılır. spend(amount) → bool. */
export function payWages(staff, spend, mul = 1) {
  let paid = 0;
  const quit = [];
  for (const r of STAFF_ORDER) {
    if (!staff?.[r]) continue;
    const wage = Math.round(STAFF[r].wage * mul * 100) / 100; // mul: geliştirme ağacı maaş indirimi
    if (spend(wage)) paid = Math.round((paid + wage) * 100) / 100;
    else quit.push(r);
  }
  return { paid, quit };
}

/** Teknisyen indirimi: bakım −%40, onarım −%30 */
export function maintenanceWithStaff(cost, staff) {
  return Math.round(cost * (staff?.technician ? STAFF_WORK.technician.maintMul : 1) * 100) / 100;
}
export function repairWithStaff(cost, staff) {
  return Math.round(cost * (staff?.technician ? STAFF_WORK.technician.repairMul : 1) * 100) / 100;
}

/** Ateşçi küreği atar mı? (yalnızca düşük basınçta ve stok varken) */
export function stokerShouldShovel(pressure, coal) {
  return pressure < STAFF_WORK.stoker.below && coal >= 1;
}
