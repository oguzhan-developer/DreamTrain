import { describe, it, expect } from 'vitest';
import { dishSale, dishCost, saleFor, nextSnackDelay, pickSnackKind, canAskSnack, buffetPackPrice, buffetSale } from '../../src/business/FoodSales.js';
import { RECIPES, FALLBACK_ID } from '../../src/interior/KitchenSystem.js';
import { Business, sanitizeBusiness } from '../../src/business/Business.js';
import { BUSINESS, defaultBusiness } from '../../src/business/BusinessConfig.js';
import { MEAL_WAIT } from '../../src/interior/InteriorGame.js';

describe('yemek satışı', () => {
  it('her tarifte satış 8–12 ◆, maliyet 2–4 ◆, satış maliyetten büyük', () => {
    for (const id of [...Object.keys(RECIPES), FALLBACK_ID, 'bilinmeyen']) {
      expect(dishSale(id)).toBeGreaterThanOrEqual(8);
      expect(dishSale(id)).toBeLessThanOrEqual(12);
      expect(dishCost(id)).toBeGreaterThanOrEqual(2);
      expect(dishCost(id)).toBeLessThanOrEqual(4);
      expect(dishSale(id)).toBeGreaterThan(dishCost(id));
    }
  });

  it('çiğ ve yanık yemekte satış yok', () => {
    expect(saleFor('desert', 'perfect')).toBe(dishSale('desert'));
    expect(saleFor('desert', 'ok')).toBe(dishSale('desert'));
    expect(saleFor('desert', 'raw')).toBe(0);
    expect(saleFor('desert', 'burnt')).toBe(0);
  });

  it('sipariş sabrı 150 sn', () => {
    expect(MEAL_WAIT).toBe(150);
  });
});

describe('büfe', () => {
  it('varsayılan stok 0, sanitize bozuk veriyi düzeltir', () => {
    expect(defaultBusiness().buffet).toEqual({ tea: 0, sandwich: 0 });
    expect(sanitizeBusiness({ buffet: { tea: 4.7, sandwich: -3 } }).buffet).toEqual({ tea: 4, sandwich: 0 });
    expect(sanitizeBusiness({ buffet: 'x' }).buffet).toEqual({ tea: 0, sandwich: 0 });
    expect(sanitizeBusiness({ buffet: { tea: 1e9 } }).buffet.tea).toBe(BUSINESS.buffet.max);
  });

  it('5 çay 5 ◆, 5 sandviç 10 ◆; supplies giderine yazılır; bakiye yetmezse alınmaz', () => {
    const b = new Business({ balance: 20 });
    expect(b.buyBuffet('tea')).toBe(true);
    expect(b.buyBuffet('sandwich')).toBe(true);
    expect(b.buffet).toEqual({ tea: 5, sandwich: 5 });
    expect(b.balance).toBe(5);
    expect(b.economy.ledger.expense.supplies).toBe(15);
    expect(b.buyBuffet('sandwich')).toBe(false);
    expect(b.buffet.sandwich).toBe(5);
    expect(b.buyBuffet('pasta')).toBe(false);
  });

  it('al / geri koy / kayıt', () => {
    const b = new Business({ balance: 50 });
    expect(b.takeBuffet('tea')).toBe(false);
    b.buyBuffet('tea');
    expect(b.takeBuffet('tea')).toBe(true);
    expect(b.buffet.tea).toBe(4);
    b.returnBuffet('tea');
    expect(b.buffet.tea).toBe(5);
    b.takeBuffet('tea');
    const b2 = new Business(b.toSave());
    expect(b2.buffet).toEqual({ tea: 4, sandwich: 0 });
  });

  it('satış: config fiyatları; satış paketin birim maliyetinden fazla (food geliri)', () => {
    expect(buffetPackPrice('tea')).toBe(BUSINESS.buffet.price.tea);
    expect(buffetSale('tea')).toBe(BUSINESS.buffet.sale.tea);
    expect(buffetSale('sandwich')).toBe(BUSINESS.buffet.sale.sandwich);
    for (const k of ['tea', 'sandwich']) expect(buffetSale(k)).toBeGreaterThan(buffetPackPrice(k) / BUSINESS.buffet.pack);
    const b = new Business({ balance: 0 });
    b.earn(buffetSale('sandwich'), 'food');
    expect(b.economy.ledger.income.food).toBe(BUSINESS.buffet.sale.sandwich);
  });

  it('istek temposu: 90–180 sn, en fazla 2 aynı anda, yemekli vagon şart', () => {
    expect(nextSnackDelay(0)).toBe(90);
    expect(nextSnackDelay(1)).toBe(180);
    expect(['tea', 'sandwich']).toContain(pickSnackKind(0.2));
    expect(canAskSnack({ hasDining: false, active: 0 })).toBe(false);
    expect(canAskSnack({ hasDining: true, active: 1 })).toBe(true);
    expect(canAskSnack({ hasDining: true, active: 2 })).toBe(false);
  });
});
