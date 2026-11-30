// Yemekli vagon mutfağı — saf mantık (Three.js bağımsız): tarifler, ocak ısısı, pişme kıvamı, bahşiş.

export const HEAT_MIN_PRESSURE = 0.4; // bunun altında ocak soğuk
export const FIRE_AT = 1.7; // yanık yemek bu kıvamı aşarsa yangın çıkar
export const TIP_BASE = 3;
export const TIP_PERFECT = 1.5;
export const TIP_BIOME = 1.5;
export const BIOME_RECIPE_CHANCE = 0.7;

/** Biyom id → tarif. Her ana biyomun bir yemeği var. */
export const RECIPES = {
  clouds: { name: 'Bulut pamuk şekeri', ingredients: ['kase', 'şeker'], cookTime: 25 },
  desert: { name: 'Hurmalı pilav', ingredients: ['tencere', 'pirinç', 'hurma'], cookTime: 40 },
  neon: { name: 'Neon erişte', ingredients: ['tencere', 'su', 'erişte'], cookTime: 35 },
  ocean: { name: 'Balık çorbası', ingredients: ['tencere', 'su', 'balık'], cookTime: 40 },
  cosmic: { name: 'Yıldız tozlu tatlı', ingredients: ['kase', 'krema', 'yıldız tozu'], cookTime: 45 },
  forest: { name: 'Mantar sote', ingredients: ['tava', 'mantar'], cookTime: 30 },
  ice: { name: 'Sıcak salep', ingredients: ['cezve', 'süt', 'salep'], cookTime: 35 },
  library: { name: 'Mürekkepli makarna', ingredients: ['tencere', 'makarna', 'mürekkep'], cookTime: 40 },
  volcano: { name: 'Közde ekmek', ingredients: ['tepsi', 'hamur'], cookTime: 30 },
  garden: { name: 'Çiçekli omlet', ingredients: ['tava', 'yumurta', 'çiçek'], cookTime: 30 },
  time: { name: 'Zaman keki', ingredients: ['kalıp', 'hamur', 'kum saati tozu'], cookTime: 45 },
  origami: { name: 'Kâğıt dürüm', ingredients: ['tava', 'lavaş', 'sebze'], cookTime: 30 },
};

export const FALLBACK_ID = 'generic';
export const FALLBACK = { name: 'Sebze çorbası', ingredients: ['tencere', 'su', 'sebze'], cookTime: 35 };

export function recipeById(id) {
  return RECIPES[id] || FALLBACK;
}

/** Kazan basıncı (0..1) → ocak ısısı (0..1) */
export function heatFrom(pressure) {
  if (!(pressure >= HEAT_MIN_PRESSURE)) return 0;
  return Math.min(1, Math.max(0, (pressure - HEAT_MIN_PRESSURE) / (1 - HEAT_MIN_PRESSURE)));
}

/** Kıvam → 'raw' | 'perfect' | 'ok' | 'burnt' */
export function grade(d) {
  if (d < 0.85) return 'raw';
  if (d <= 1.15) return 'perfect';
  if (d <= 1.4) return 'ok';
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

/** Ocak: malzemeler istenen sırada konur, hepsi konunca pişme başlar. */
export class Stove {
  constructor() {
    this.clear();
  }

  clear() {
    this.id = null;
    this.recipe = null;
    this.added = [];
    this.doneness = 0;
    this.fired = false;
  }

  /** Yeni tarif için ocağı hazırla (boşsa). */
  begin(id) {
    if (this.recipe) return false;
    this.id = id;
    this.recipe = recipeById(id);
    return true;
  }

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

  add(ing) {
    if (!this.recipe || this.added.includes(ing) || !this.recipe.ingredients.includes(ing)) return false;
    this.added.push(ing);
    return true;
  }

  get grade() {
    return grade(this.doneness);
  }

  /** @returns {{fire?: boolean, heat: number}} */
  update(dt, pressure01) {
    const heat = heatFrom(pressure01);
    if (!this.ready) return { heat: 0 };
    this.doneness += (dt * heat) / this.recipe.cookTime;
    if (!this.fired && this.doneness > FIRE_AT) {
      this.fired = true;
      return { fire: true, heat };
    }
    return { heat };
  }

  /** Yemeği al: ocak boşalır. Pişme başlamadıysa null. */
  take() {
    if (!this.ready) return null;
    const out = { recipeId: this.id, grade: this.grade, doneness: this.doneness };
    this.clear();
    return out;
  }
}
