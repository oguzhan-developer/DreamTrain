import { describe, it, expect } from 'vitest';
import { RECIPES, FALLBACK, FALLBACK_ID, heatFrom, grade, tipFor, pickRecipe, Stove } from '../../src/interior/KitchenSystem.js';
import { MAIN_BIOME_IDS } from '../../src/config/biomeConfig.js';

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
    expect(FALLBACK.name).toBe('Sebze çorbası');
  });

  it('tarif seçimi: %70 biyom, aksi genel; mikro biyomda hep genel', () => {
    expect(pickRecipe('ice', () => 0.1).id).toBe('ice');
    expect(pickRecipe('ice', () => 0.1).biome).toBe(true);
    expect(pickRecipe('ice', () => 0.9).id).toBe(FALLBACK_ID);
    expect(pickRecipe('rainbow', () => 0).id).toBe(FALLBACK_ID);
  });

  it('malzemeler her sırada konur, hepsi konmadan pişmez', () => {
    const s = new Stove();
    s.begin('ice');
    expect(s.add('salep')).toBe(true);
    expect(s.add('salep')).toBe(false);
    expect(s.add('balık')).toBe(false);
    s.update(100, 1);
    expect(s.doneness).toBe(0);
    s.add('cezve');
    s.add('süt');
    expect(s.ready).toBe(true);
    s.update(35, 1);
    expect(s.doneness).toBeCloseTo(1);
    expect(s.grade).toBe('perfect');
  });

  it('düşük basınçta pişmez; ısı kıvamı yavaşlatır', () => {
    const s = new Stove();
    s.begin('volcano');
    s.add('tepsi');
    s.add('hamur');
    s.update(60, 0.3);
    expect(s.doneness).toBe(0);
    s.update(30, 0.7); // ısı 0.5
    expect(s.doneness).toBeCloseTo(0.5);
  });

  it('yanık yemek 1.7 kıvamı aşınca bir kez yangın çıkarır', () => {
    const s = new Stove();
    s.begin('volcano');
    s.add('tepsi');
    s.add('hamur');
    let fires = 0;
    for (let i = 0; i < 100; i++) if (s.update(1, 1).fire) fires++;
    expect(fires).toBe(1);
  });

  it('take ocağı boşaltır', () => {
    const s = new Stove();
    expect(s.take()).toBe(null);
    s.begin('forest');
    s.add('tava');
    s.add('mantar');
    s.update(30, 1);
    const d = s.take();
    expect(d.recipeId).toBe('forest');
    expect(d.grade).toBe('perfect');
    expect(s.busy).toBe(false);
  });
});
