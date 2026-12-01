import { describe, it, expect } from 'vitest';
import { RECIPES, FALLBACK, FALLBACK_ID, INGREDIENTS, heatFrom, grade, tipFor, pickRecipe, Stove } from '../../src/interior/KitchenSystem.js';
import { MAIN_BIOME_IDS } from '../../src/config/biomeConfig.js';

const withPan = (id) => {
  const s = new Stove();
  s.placePan();
  s.begin(id);
  return s;
};

describe('Mutfak sistemi', () => {
  it('ısı: %40 altında 0, sonra doğrusal', () => {
    expect(heatFrom(0)).toBe(0);
    expect(heatFrom(0.39)).toBe(0);
    expect(heatFrom(0.4)).toBe(0);
    expect(heatFrom(0.7)).toBeCloseTo(0.5);
    expect(heatFrom(1)).toBe(1);
    expect(heatFrom(1.5)).toBe(1);
  });

  it('kıvam eşikleri', () => {
    expect(grade(0.84)).toBe('raw');
    expect(grade(0.85)).toBe('perfect');
    expect(grade(1.15)).toBe('perfect');
    expect(grade(1.2)).toBe('ok');
    expect(grade(1.4)).toBe('ok');
    expect(grade(1.41)).toBe('burnt');
  });

  it('bahşiş: tam kıvam ×1.5, biyom yemeği ×1.5 daha, çiğ/yanık yok', () => {
    expect(tipFor('ok')).toBe(3);
    expect(tipFor('perfect')).toBe(5);
    expect(tipFor('perfect', true)).toBe(7);
    expect(tipFor('ok', true)).toBe(5);
    expect(tipFor('raw', true)).toBe(0);
    expect(tipFor('burnt')).toBe(0);
  });

  it('her ana biyomun tarifi var', () => {
    for (const id of MAIN_BIOME_IDS) {
      expect(RECIPES[id], id).toBeTruthy();
      expect(RECIPES[id].ingredients.length).toBeGreaterThan(0);
    }
    expect(FALLBACK.name).toBe('Sebze sote');
  });

  it('tarif seçimi: %70 biyom, aksi genel; mikro biyomda hep genel', () => {
    expect(pickRecipe('ice', () => 0.1).id).toBe('ice');
    expect(pickRecipe('ice', () => 0.1).biome).toBe(true);
    expect(pickRecipe('ice', () => 0.9).id).toBe(FALLBACK_ID);
    expect(pickRecipe('rainbow', () => 0).id).toBe(FALLBACK_ID);
  });

  it('malzeme tablosu: ~20 malzeme, 4 raf, benzersiz id; her tarif malzemesi tabloda var', () => {
    expect(INGREDIENTS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(INGREDIENTS.map((i) => i.id)).size).toBe(INGREDIENTS.length);
    expect(new Set(INGREDIENTS.map((i) => i.shelf))).toEqual(new Set([1, 2, 3, 4]));
    const ids = new Set(INGREDIENTS.map((i) => i.id));
    for (const [rid, r] of [...Object.entries(RECIPES), [FALLBACK_ID, FALLBACK]]) {
      expect(r.ingredients.length, rid).toBeGreaterThan(0);
      for (const ing of r.ingredients) expect(ids.has(ing), `${rid}: ${ing}`).toBe(true);
    }
  });

  it('tava ocakta değilse malzeme konmaz', () => {
    const s = new Stove();
    expect(s.begin('ice')).toBe(false);
    expect(s.add('süt')).toBe('nopan');
  });

  it('malzemeler her sırada konur, hepsi konmadan pişmez', () => {
    const s = withPan('ice');
    expect(s.add('salep')).toBe('ok');
    s.update(100, 1);
    expect(s.doneness).toBe(0);
    expect(s.add('süt')).toBe('ok');
    expect(s.ready).toBe(true);
    s.update(35, 1);
    expect(s.doneness).toBeCloseTo(1);
    expect(s.grade).toBe('perfect');
  });

  it('aynı malzeme ikinci kez reddedilir, tava boşalmaz', () => {
    const s = withPan('ice');
    s.add('salep');
    expect(s.add('salep')).toBe('dup');
    expect(s.added).toEqual(['salep']);
  });

  it('yanlış malzeme tavayı boşaltır, tava ocakta kalır', () => {
    const s = withPan('ice');
    s.add('salep');
    expect(s.add('balık')).toBe('wrong');
    expect(s.added).toEqual([]);
    expect(s.busy).toBe(false);
    expect(s.panOnStove).toBe(true);
  });

  it('doğru malzemelerin hepsi konunca pişme başlar; pişerken yeni malzeme konmaz', () => {
    const s = withPan('desert');
    for (const i of ['su', 'pirinç', 'hurma']) expect(s.add(i)).toBe('ok');
    expect(s.ready).toBe(true);
    s.update(10, 1);
    expect(s.doneness).toBeGreaterThan(0);
    expect(s.add('süt')).toBe('cooking');
    expect(s.ready).toBe(true);
  });

  it('yemek alınınca tava ocakta boş kalır', () => {
    const s = withPan('forest');
    expect(s.take()).toBe(null);
    s.add('mantar');
    s.add('zeytinyağı');
    s.update(30, 1);
    const d = s.take();
    expect(d.recipeId).toBe('forest');
    expect(d.grade).toBe('perfect');
    expect(s.busy).toBe(false);
    expect(s.panOnStove).toBe(true);
    expect(s.begin('ice')).toBe(true); // bir sonraki sipariş
  });

  it('yarım malzemeli tava boşaltılır; pişmeye başlayınca boşaltılmaz; boş tava ocaktan alınır', () => {
    const s = withPan('ice');
    expect(s.removePan()).toBe(true);
    s.placePan();
    s.begin('ice');
    s.add('süt');
    expect(s.removePan()).toBe(false);
    expect(s.emptyPan()).toBe(true);
    expect(s.added).toEqual([]);
    s.begin('ice');
    s.add('süt');
    s.add('salep');
    expect(s.emptyPan()).toBe(false);
  });

  it('düşük basınçta pişmez; ısı kıvamı yavaşlatır', () => {
    const s = withPan('volcano');
    s.add('hamur');
    s.update(60, 0.3);
    expect(s.doneness).toBe(0);
    s.update(30, 0.7); // ısı 0.5
    expect(s.doneness).toBeCloseTo(0.5);
  });

  it('yanık yemek 1.7 kıvamı aşınca bir kez yangın çıkarır', () => {
    const s = withPan('volcano');
    s.add('hamur');
    let fires = 0;
    for (let i = 0; i < 100; i++) if (s.update(1, 1).fire) fires++;
    expect(fires).toBe(1);
  });
});

describe('Bakır Ocak Tavası ve Basınç Valfi çarpanları', () => {
  it('varsayılan kıvam bantları değişmedi', async () => {
    const { grade } = await import('../../src/interior/KitchenSystem.js');
    expect([0.84, 0.85, 1.15, 1.16, 1.4, 1.41].map((d) => grade(d))).toEqual(['raw', 'perfect', 'perfect', 'ok', 'ok', 'burnt']);
  });

  it('tam kıvam penceresi ×1.6, yanma eşiği ×2', async () => {
    const { grade } = await import('../../src/interior/KitchenSystem.js');
    const m = { perfectWindow: 1.6, burn: 2 };
    expect(grade(0.77, m)).toBe('perfect');
    expect(grade(1.23, m)).toBe('perfect');
    expect(grade(1.7, m)).toBe('ok');
    expect(grade(1.81, m)).toBe('burnt');
  });

  it('asgari ısı düşük basınçta ocağı söndürmez; yangın eşiği uzar', async () => {
    const { Stove, FIRE_AT } = await import('../../src/interior/KitchenSystem.js');
    const s = new Stove();
    expect(s.heatAt(0.1)).toBe(0);
    s.mods.minHeat = 0.45;
    expect(s.heatAt(0.1)).toBe(0.45);
    s.mods.burn = 2;
    s.placePan();
    s.begin('clouds');
    for (const i of s.recipe.ingredients) s.add(i);
    s.doneness = FIRE_AT + 0.1;
    expect(s.update(0.01, 1).fire).toBeUndefined();
  });
});
