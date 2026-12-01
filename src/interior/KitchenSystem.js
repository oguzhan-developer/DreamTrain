// Yemekli vagon mutfağı — saf mantık (Three.js bağımsız): tarifler, ocak ısısı, pişme kıvamı, bahşiş.

export const HEAT_MIN_PRESSURE = 0.4; // bunun altında ocak soğuk
export const FIRE_AT = 1.7; // yanık yemek bu kıvamı aşarsa yangın çıkar
export const TIP_BASE = 3;
export const TIP_PERFECT = 1.5;
export const TIP_BIOME = 1.5;
export const BIOME_RECIPE_CHANCE = 0.7;

/**
 * Malzeme dolabı: raf (1 sıvılar, 2 kuru, 3 taze, 4 rüya), renk ve kap şekli (jar/bottle/sack/box/basket).
 * id = tariflerde kullanılan ad; name = imleçte görünen ad.
 */
export const INGREDIENTS = [
  { id: 'su', name: 'Su', shelf: 1, color: 0x6ab8ff, shape: 'bottle' },
  { id: 'süt', name: 'Süt', shelf: 1, color: 0xf6f2ea, shape: 'bottle' },
  { id: 'krema', name: 'Krema', shelf: 1, color: 0xfff0b8, shape: 'jar' },
  { id: 'mürekkep', name: 'Mürekkep', shelf: 1, color: 0x2a2a7a, shape: 'bottle' },
  { id: 'zeytinyağı', name: 'Zeytinyağı', shelf: 1, color: 0x9aa020, shape: 'bottle' },
  { id: 'pirinç', name: 'Pirinç', shelf: 2, color: 0xf0e6c8, shape: 'sack' },
  { id: 'erişte', name: 'Erişte', shelf: 2, color: 0xe8c878, shape: 'box' },
  { id: 'makarna', name: 'Makarna', shelf: 2, color: 0xd8a040, shape: 'box' },
  { id: 'şeker', name: 'Şeker', shelf: 2, color: 0xff9ac8, shape: 'jar' },
  { id: 'salep', name: 'Salep', shelf: 2, color: 0xc89060, shape: 'jar' },
  { id: 'hamur', name: 'Hamur', shelf: 2, color: 0xf4ead8, shape: 'sack' },
  { id: 'lavaş', name: 'Lavaş', shelf: 2, color: 0xe0b070, shape: 'box' },
  { id: 'sebze', name: 'Sebze', shelf: 3, color: 0x58b848, shape: 'basket' },
  { id: 'mantar', name: 'Mantar', shelf: 3, color: 0xb88860, shape: 'basket' },
  { id: 'balık', name: 'Balık', shelf: 3, color: 0x7ab0d0, shape: 'box' },
  { id: 'yumurta', name: 'Yumurta', shelf: 3, color: 0xf8f0e0, shape: 'basket' },
  { id: 'çiçek', name: 'Çiçek', shelf: 3, color: 0xe85aa0, shape: 'basket' },
  { id: 'hurma', name: 'Hurma', shelf: 3, color: 0x6a3a1a, shape: 'jar' },
  { id: 'yıldız tozu', name: 'Yıldız tozu', shelf: 4, color: 0xffd23a, shape: 'jar' },
  { id: 'kum saati tozu', name: 'Kum saati tozu', shelf: 4, color: 0xd8a060, shape: 'jar' },
  { id: 'bulut özü', name: 'Bulut özü', shelf: 4, color: 0xb8d8ff, shape: 'bottle' },
];

export const SHELVES = 4;

export function ingredientById(id) {
  return INGREDIENTS.find((i) => i.id === id) || null;
}

/** Ocak üstündeki kap hep tava; tarifler yalnızca malzeme listesidir. */
export const VESSEL = 'Tava';

/** Biyom id → tarif. Her ana biyomun bir yemeği var. */
export const RECIPES = {
  clouds: { name: 'Bulut pamuk şekeri', ingredients: ['şeker', 'bulut özü'], cookTime: 25 },
  desert: { name: 'Hurmalı pilav', ingredients: ['pirinç', 'hurma', 'su'], cookTime: 40 },
  neon: { name: 'Neon erişte', ingredients: ['erişte', 'su', 'sebze'], cookTime: 35 },
  ocean: { name: 'Balık tava', ingredients: ['balık', 'zeytinyağı'], cookTime: 40 },
  cosmic: { name: 'Yıldız tozlu krep', ingredients: ['hamur', 'krema', 'yıldız tozu'], cookTime: 45 },
  forest: { name: 'Mantar sote', ingredients: ['mantar', 'zeytinyağı'], cookTime: 30 },
  ice: { name: 'Sıcak salep', ingredients: ['süt', 'salep'], cookTime: 35 },
  library: { name: 'Mürekkepli makarna', ingredients: ['makarna', 'mürekkep'], cookTime: 40 },
  volcano: { name: 'Közde ekmek', ingredients: ['hamur'], cookTime: 30 },
  garden: { name: 'Çiçekli omlet', ingredients: ['yumurta', 'çiçek'], cookTime: 30 },
  time: { name: 'Zaman keki', ingredients: ['hamur', 'şeker', 'kum saati tozu'], cookTime: 45 },
  origami: { name: 'Kâğıt dürüm', ingredients: ['lavaş', 'sebze'], cookTime: 30 },
};

export const FALLBACK_ID = 'generic';
export const FALLBACK = { name: 'Sebze sote', ingredients: ['sebze', 'zeytinyağı'], cookTime: 35 };

export function recipeById(id) {
  return RECIPES[id] || FALLBACK;
}

/** Kazan basıncı (0..1) → ocak ısısı (0..1) */
export function heatFrom(pressure) {
  if (!(pressure >= HEAT_MIN_PRESSURE)) return 0;
  return Math.min(1, Math.max(0, (pressure - HEAT_MIN_PRESSURE) / (1 - HEAT_MIN_PRESSURE)));
}

/**
 * Kıvam → 'raw' | 'perfect' | 'ok' | 'burnt'.
 * mods (Bakır Ocak Tavası): perfectWindow tam kıvam bandını (±0.15) genişletir, burn yanma eşiğini (1.4) uzaklaştırır.
 */
export function grade(d, { perfectWindow = 1, burn = 1 } = {}) {
  const pw = 0.15 * perfectWindow;
  if (d < 1 - pw) return 'raw';
  if (d <= 1 + pw) return 'perfect';
  if (d <= 1 + 0.4 * burn) return 'ok';
  return 'burnt';
}

/** Bahşiş (prizma): çiğ/yanık yok; tam kıvam ×1.5; biyom yemeği ×1.5 daha */
export function tipFor(g, isBiome = false) {
  if (g !== 'perfect' && g !== 'ok') return 0;
  return Math.round(TIP_BASE * (g === 'perfect' ? TIP_PERFECT : 1) * (isBiome ? TIP_BIOME : 1));
}

/** Memnuniyet değişimi */
export function moodFor(g) {
  return g === 'perfect' ? 0.3 : g === 'ok' ? 0.15 : -0.15;
}

/** Sipariş seçimi: ana biyomda %70 biyomun yemeği, aksi halde genel. { id, recipe, biome } */
export function pickRecipe(biomeId, rng = Math.random) {
  if (RECIPES[biomeId] && rng() < BIOME_RECIPE_CHANCE) return { id: biomeId, recipe: RECIPES[biomeId], biome: true };
  return { id: FALLBACK_ID, recipe: FALLBACK, biome: false };
}

/**
 * Ocak + tava: tava ocağa konmuşsa (panOnStove) malzemeler istenen sırada konur, hepsi konunca pişme başlar.
 * Yanlış malzeme tavayı boşaltır (tava ocakta kalır). Yemek alınınca tava ocakta boş kalır.
 */
export class Stove {
  constructor() {
    this.panOnStove = false;
    // yükseltme çarpanları: perfectWindow (tam kıvam bandı), burn (yanma/yangın eşiği), minHeat (düşük basınçta asgari ısı)
    this.mods = { perfectWindow: 1, burn: 1, minHeat: 0 };
    this.clear();
  }

  /** Tavadaki her şeyi at (tava ocakta kalır, durumu değişmez) */
  clear() {
    this.id = null;
    this.recipe = null;
    this.added = [];
    this.doneness = 0;
    this.fired = false;
  }

  placePan() {
    this.panOnStove = true;
  }

  /** Tavayı ocaktan al: içi boş olmalı */
  removePan() {
    if (!this.panOnStove || this.added.length) return false;
    this.clear();
    this.panOnStove = false;
    return true;
  }

  /** Tavadaki yarım kalmış malzemeleri boşalt (pişme başlamışsa yapılmaz). */
  emptyPan() {
    if (!this.panOnStove || !this.recipe || this.ready) return false;
    this.clear();
    return true;
  }

  /** Yeni tarif için tavayı hazırla (tava ocakta ve boşsa). */
  begin(id) {
    if (!this.panOnStove || this.recipe) return false;
    this.id = id;
    this.recipe = recipeById(id);
    return true;
  }

  /** Tavada malzeme ya da yemek var (tarif başlamış) */
  get busy() {
    return !!this.recipe;
  }

  /** Henüz konmamış malzemeler */
  get missing() {
    return this.recipe ? this.recipe.ingredients.filter((i) => !this.added.includes(i)) : [];
  }

  get ready() {
    return !!this.recipe && this.missing.length === 0;
  }

  /**
   * Malzeme koy. 'ok' | 'dup' (tavada zaten var) | 'wrong' (tava boşalır) | 'nopan' | 'norecipe' | 'cooking' (pişiyor, dolu)
   */
  add(ing) {
    if (!this.panOnStove) return 'nopan';
    if (!this.recipe) return 'norecipe';
    if (this.ready) return 'cooking';
    if (this.added.includes(ing)) return 'dup';
    if (!this.recipe.ingredients.includes(ing)) {
      this.clear();
      return 'wrong';
    }
    this.added.push(ing);
    return 'ok';
  }

  get grade() {
    return grade(this.doneness, this.mods);
  }

  /** Ocak ısısı: basınçtan gelen ısı, yükseltmeyle asgari ısıya kadar desteklenir */
  heatAt(pressure01) {
    return Math.max(heatFrom(pressure01), this.mods.minHeat || 0);
  }

  /** @returns {{fire?: boolean, heat: number}} */
  update(dt, pressure01) {
    const heat = this.heatAt(pressure01);
    if (!this.panOnStove || !this.ready) return { heat: 0 };
    this.doneness += (dt * heat) / this.recipe.cookTime;
    if (!this.fired && this.doneness > 1 + (FIRE_AT - 1) * (this.mods.burn || 1)) {
      this.fired = true;
      return { fire: true, heat };
    }
    return { heat };
  }

  /** Yemeği al: tava ocakta boş kalır. Pişme başlamadıysa null. */
  take() {
    if (!this.panOnStove || !this.ready) return null;
    const out = { recipeId: this.id, grade: this.grade, doneness: this.doneness };
    this.clear();
    return out;
  }
}
