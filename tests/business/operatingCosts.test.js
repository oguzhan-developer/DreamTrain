import { describe, it, expect } from 'vitest';
import { COAL, WATER, WATER_PER_METER, takeCoal, addSack, waterAfter, canRaisePressure, waterFillCost, freeCoalSack, maintenanceCost, affordable } from '../../src/business/OperatingCosts.js';
import { BUSINESS } from '../../src/business/BusinessConfig.js';
import { WAGONS } from '../../src/business/WagonCatalog.js';

describe('kömür stoğu', () => {
  it("başlangıç 12 kürek; her kürek stoktan 1 düşer; 0'da alınamaz", () => {
    expect(COAL.start).toBe(12);
    let s = COAL.start;
    for (let i = 0; i < 12; i++) {
      const r = takeCoal(s);
      expect(r.ok).toBe(true);
      s = r.stock;
    }
    expect(s).toBe(0);
    expect(takeCoal(0).ok).toBe(false);
  });

  it('çuval +10 kürek, 5 ◆', () => {
    expect(addSack(2)).toBe(12);
    expect(BUSINESS.costs.coalSack).toBe(5);
  });
});

describe('su', () => {
  it("bir durak arası (≈1300 m) ≈ 20 su; 0'ın altına düşmez", () => {
    expect(waterAfter(100, 1300)).toBeCloseTo(80, 5);
    expect(waterAfter(5, 99999)).toBe(0);
    expect(WATER_PER_METER).toBeCloseTo(20 / 1300, 8);
  });

  it('su < 15 iken basınç artmaz', () => {
    expect(canRaisePressure(14.9)).toBe(false);
    expect(canRaisePressure(15)).toBe(true);
  });

  it('doldurma config fiyatı; depo doluysa gerekmez', () => {
    expect(waterFillCost(40)).toBe(BUSINESS.costs.waterFill);
    expect(waterFillCost(WATER.max)).toBeNull();
  });

  it('bakiye su fiyatından azsa su vinci bedava (0 ◆); yetiyorsa fiyat; depo doluysa yine null', () => {
    expect(waterFillCost(40, BUSINESS.costs.waterFill - 0.01)).toBe(0);
    expect(waterFillCost(40, 0)).toBe(0);
    expect(waterFillCost(40, BUSINESS.costs.waterFill)).toBe(BUSINESS.costs.waterFill);
    expect(waterFillCost(WATER.max, 0)).toBeNull();
  });
});

describe('bedava kömür çuvalı', () => {
  it('yalnızca stok 0 ve bakiye çuval fiyatından azken', () => {
    expect(freeCoalSack(0, 0)).toBe(true);
    expect(freeCoalSack(0, BUSINESS.costs.coalSack - 0.01)).toBe(true);
    expect(freeCoalSack(0, BUSINESS.costs.coalSack)).toBe(false);
    expect(freeCoalSack(1, 0)).toBe(false);
    expect(freeCoalSack(0.5, 0)).toBe(true); // 1 küreğe yetmeyen stok = 0
  });
});

describe('bakım ve ödeme', () => {
  it('lokomotif + vagon başına bakım (WAGONS.upkeep)', () => {
    const L = BUSINESS.costs.maintLoco;
    const P = WAGONS.passenger.upkeep;
    expect(maintenanceCost([])).toBe(L);
    expect(maintenanceCost(['passenger'])).toBeCloseTo(L + P, 5);
    expect(maintenanceCost(['passenger', 'passenger', 'passenger'])).toBeCloseTo(L + 3 * P, 5);
  });

  it('bakiye yetmezse ne varsa o kadar (eksiye düşmez)', () => {
    expect(affordable(1.5, 0.7)).toBe(0.7);
    expect(affordable(1.5, 0)).toBe(0);
    expect(affordable(1.5, 10)).toBe(1.5);
  });
});
