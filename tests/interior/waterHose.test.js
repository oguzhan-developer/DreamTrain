import { describe, it, expect } from 'vitest';
import { HOSE, newHose, takeHose, dropEnd, pickEnd, departHose, attachValve, attachInlet, detachValve, detachInlet, returnHose, heldTypeOf, flowing, fillStep, hoseCost, leash, WATER_UNIT_PRICE } from '../../src/interior/WaterHose.js';
import { WATER } from '../../src/business/OperatingCosts.js';
import { BUSINESS } from '../../src/business/BusinessConfig.js';

const F = { id: 'pinar' };

describe('su borusu durum makinesi', () => {
  it('başlangıç: kangal standda, elde bir şey yok', () => {
    expect(newHose()).toEqual({ at: 'stand', valve: null, inlet: null, loose: false });
    expect(heldTypeOf(newHose())).toBeNull();
  });

  it('tam döngü: al → musluğa tak → vagona tak → musluktan çıkar → vagondan çıkar → standa as', () => {
    let h = takeHose(newHose());
    expect(heldTypeOf(h)).toBe('hose');
    h = attachValve(h, F);
    expect(heldTypeOf(h)).toBe('hoseEnd'); // öbür uç elde
    h = attachInlet(h, 1);
    expect(heldTypeOf(h)).toBeNull(); // iki uç takılı: eller boş
    expect(flowing(h, true)).toBe(true);
    expect(flowing(h, false)).toBe(false); // vana kapalı
    h = detachValve(h);
    expect(heldTypeOf(h)).toBe('hoseEnd');
    expect(flowing(h, true)).toBe(false);
    expect(returnHose(h)).toBeNull(); // bir ucu takılıyken standa asılmaz
    h = detachInlet(h);
    expect(heldTypeOf(h)).toBe('hose');
    expect(returnHose(h)).toEqual(newHose());
  });

  it('uçlar her sırayla takılır; dolu uca ikinci kez takılmaz', () => {
    let h = attachInlet(takeHose(newHose()), -1);
    expect(h.inlet).toBe(-1);
    expect(attachInlet(h, 1)).toBeNull();
    h = attachValve(h, F);
    expect(attachValve(h, { id: 'baska' })).toBeNull();
    expect(h.valve).toBe(F);
  });

  it('standdayken takılmaz, çıkarılmaz; elde değilken ikinci kez alınmaz', () => {
    const s = newHose();
    expect(attachValve(s, F)).toBeNull();
    expect(attachInlet(s, 1)).toBeNull();
    expect(detachValve(s)).toBeNull();
    expect(detachInlet(s)).toBeNull();
    expect(returnHose(s)).toBeNull();
    expect(takeHose(takeHose(s))).toBeNull();
  });
});

describe('tren kalkarken boru', () => {
  it('iki uç takılıyken: musluk ucu çıkar, boru vagonda kalır, öbür uç sarkar (elde değil)', () => {
    let h = attachInlet(attachValve(takeHose(newHose()), F), 1);
    h = departHose(h);
    expect(h).toMatchObject({ at: 'out', valve: null, inlet: 1, loose: true });
    expect(heldTypeOf(h)).toBeNull();
    expect(departHose(h)).toBeNull(); // sonraki durakta da takılı kalır
    expect(attachValve(h, F)).toBeNull(); // sarkan uç önce ele alınır
    h = pickEnd(h);
    expect(heldTypeOf(h)).toBe('hoseEnd');
    h = attachValve(h, F);
    expect(heldTypeOf(h)).toBeNull();
  });

  it('vagon ucu takılı, öbür uç elde: uç bırakılır, sarkar', () => {
    const h = departHose(attachInlet(takeHose(newHose()), -1));
    expect(h).toMatchObject({ inlet: -1, loose: true });
    expect(dropEnd(attachInlet(takeHose(newHose()), -1))).toMatchObject({ loose: true });
  });

  it('yalnız musluk ucu takılı: musluktan çıkar, kangal elde kalır; sarkan boru vagondan çıkarılınca kangal ele geçer', () => {
    expect(heldTypeOf(departHose(attachValve(takeHose(newHose()), F)))).toBe('hose');
    const h = detachInlet(departHose(attachInlet(attachValve(takeHose(newHose()), F), 1)));
    expect(heldTypeOf(h)).toBe('hose');
    expect(departHose(takeHose(newHose()))).toBeNull();
  });
});

describe('su borusu dolumu ve bedeli', () => {
  it('boş depo boruyla ~40 sn’de dolar; dolu depoya su girmez', () => {
    let w = 0;
    for (let t = 0; t < 39; t++) w = fillStep(w, 1).water;
    expect(w).toBeLessThan(WATER.fullAt);
    for (let t = 0; t < 3; t++) w = fillStep(w, 1).water;
    expect(w).toBe(WATER.max);
    expect(fillStep(WATER.max, 1)).toEqual({ water: WATER.max, added: 0 });
    expect(fillStep(50, 1, HOSE.flow * 1.4).added).toBeCloseTo(3.5); // ağaç: geniş boru
  });

  it('bedel pınarın tam dolum fiyatıyla orantılı, bakiye yetmezse bedava', () => {
    expect(WATER_UNIT_PRICE * WATER.max).toBeCloseTo(BUSINESS.costs.waterFill);
    expect(hoseCost(WATER.max)).toBeCloseTo(BUSINESS.costs.waterFill);
    expect(hoseCost(25, 0)).toBe(0);
    expect(hoseCost(0)).toBe(0);
  });
});

describe('boru boyu', () => {
  it('elde tutulan uç takılı uçtan boru boyundan öteye gidemez', () => {
    const a = { x: 0, z: 0 };
    expect(leash({ x: 3, z: 4 }, a, 10)).toMatchObject({ x: 3, z: 4, taut: false });
    const r = leash({ x: 30, z: 40 }, a, 10);
    expect(Math.hypot(r.x, r.z)).toBeCloseTo(10);
    expect(r.taut).toBe(true);
  });
});
