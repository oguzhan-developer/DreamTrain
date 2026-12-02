// Rotalar (saf mantık; Three.js ve DOM yok). Tasarım: docs/isletme-tasarim.md §7.
// Seçili rota business.route'ta, rotadaki ilerleme business.routeLeg'dedir. Rota yalnızca durakta seçilir;
// sonraki duraktan itibaren geçerlidir (durak aralığı, talep, bilet ücreti, engel olasılığı çarpanları).

/**
 * stops: rotadaki durak sayısı; gap: duraklar arası ortalama mesafe (m);
 * demand / fare / obstacle: çarpanlar; requires: gereken vagon türü ve en az adedi; reputation: gereken itibar.
 */
export const ROUTES = {
  short: { id: 'short', name: 'Kısa Hat', icon: '🚉', stops: 3, gap: 1000, demand: 1, fare: 1, obstacle: 1, requires: null, reputation: 0 },
  long: { id: 'long', name: 'Uzun Hat', icon: '🛤️', stops: 5, gap: 1500, demand: 1.2, fare: 1.25, obstacle: 1.5, requires: { passenger: 2 }, reputation: 0 },
  scenic: { id: 'scenic', name: 'Manzara Hattı', icon: '🏞️', stops: 4, gap: 1300, demand: 0.9, fare: 1.6, obstacle: 1, requires: { observation: 1 }, reputation: 0 },
  storm: { id: 'storm', name: 'Fırtına Geçidi', icon: '⛈️', stops: 4, gap: 1400, demand: 1.4, fare: 1.5, obstacle: 3, requires: null, reputation: 40 },
};
export const ROUTE_ORDER = ['short', 'long', 'scenic', 'storm'];
export const DEFAULT_ROUTE = 'short';
export const GAP_SPREAD = 150; // durak aralığı: gap ± GAP_SPREAD

const count = (types, t) => types.filter((x) => x === t).length;

export function routeOf(id) {
  return ROUTES[id] || ROUTES[DEFAULT_ROUTE];
}

/** Geçerli rota kimliği (bozuk/bilinmeyen → varsayılan) */
export function sanitizeRoute(id) {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(ROUTES, id) ? id : DEFAULT_ROUTE;
}

/** Rotadaki ilerleme (0..stops-1) */
export function sanitizeLeg(leg, id) {
  const n = Number.isFinite(leg) ? Math.floor(leg) : 0;
  return Math.max(0, Math.min(routeOf(id).stops - 1, n));
}

/**
 * Seçilebilir mi? business: { reputation } ; layoutTypes: trendeki gerçek vagon türleri.
 * reason: 'unknown' | 'requires' | 'reputation'; need: eksik şey (vagon türü ya da itibar puanı)
 */
export function canSelect(id, business, layoutTypes = []) {
  const r = ROUTES[id];
  if (!r) return { ok: false, reason: 'unknown' };
  if (r.requires) for (const [t, n] of Object.entries(r.requires)) if (count(layoutTypes, t) < n) return { ok: false, reason: 'requires', need: { type: t, n } };
  if ((business?.reputation ?? 0) < r.reputation) return { ok: false, reason: 'reputation', need: r.reputation };
  return { ok: true, reason: null };
}

/** Rotanın durak aralığı (m): { min, max } */
export function gapRange(id) {
  const g = routeOf(id).gap;
  return { min: g - GAP_SPREAD, max: g + GAP_SPREAD };
}

/** Kilit nedeni için kısa simge metni (arayüz) */
export function lockIcon(chk) {
  if (!chk || chk.ok) return '';
  if (chk.reason === 'reputation') return `⭐ ${chk.need}`;
  if (chk.reason === 'requires') return `${chk.need.type === 'observation' ? '🔭' : '🚃'}${chk.need.n > 1 ? ` ×${chk.need.n}` : ''}`;
  return '🔒';
}
