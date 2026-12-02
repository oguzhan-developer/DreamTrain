// Yemekli vagon satışları: elle hazırlanan yemeğin satış ücreti / malzeme maliyeti, büfe stoğu ve atıştırmalık isteği (saf mantık).
// Tasarım: docs/isletme-tasarim.md §6. Sayılar BusinessConfig.BUSINESS.food / .buffet'tedir.
import { BUSINESS } from './BusinessConfig.js';
import { recipeById } from '../interior/KitchenSystem.js';

export const BUFFET_KINDS = ['tea', 'sandwich'];
export const BUFFET_ICON = { tea: '☕', sandwich: '🥪' };
export const BUFFET_NAME = { tea: 'Çay', sandwich: 'Sandviç' };

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

/** Tarifin satış ücreti (◆): 8–12; malzeme sayısı ve pişme süresi arttıkça yükselir */
export function dishSale(recipeId) {
  const r = recipeById(recipeId);
  const { min, max } = BUSINESS.food.sale;
  return clamp(min + (r.ingredients.length - 1) * 2 + (r.cookTime >= 40 ? 1 : 0), min, max);
}

/** Tarifin malzeme maliyeti (◆): 2–4 (pişirmeye başlarken düşer) */
export function dishCost(recipeId) {
  const r = recipeById(recipeId);
  const { min, max } = BUSINESS.food.cost;
  return clamp(min + (r.ingredients.length - 1), min, max);
}

/** Servis edilen yemekten kazanç: yalnızca mükemmel/idare eder; çiğ ya da yanık yemekte 0 */
export function saleFor(recipeId, grade) {
  return grade === 'perfect' || grade === 'ok' ? dishSale(recipeId) : 0;
}

/** Büfe paketinin fiyatı (◆) ve içindeki adet */
export const buffetPackPrice = (kind) => BUSINESS.buffet.price[kind];
export const buffetSale = (kind) => BUSINESS.buffet.sale[kind];

/** Bir sonraki atıştırmalık isteğine kalan süre (sn): yolcu başına 90–180; r ∈ [0,1) */
export function nextSnackDelay(r = Math.random()) {
  const [a, b] = BUSINESS.buffet.askEvery;
  return a + clamp(r, 0, 1) * (b - a);
}

export function pickSnackKind(r = Math.random()) {
  return r < 0.5 ? 'tea' : 'sandwich';
}

/** Yolcu şimdi atıştırmalık isteyebilir mi? Yemekli vagon şart, aynı anda en fazla maxActive istek */
export function canAskSnack({ hasDining, active = 0 }) {
  return !!hasDining && active < BUSINESS.buffet.maxActive;
}
