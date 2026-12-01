import { describe, it, expect } from 'vitest';
import { priceBoardLines, newBought, recordBuy } from '../../src/gameplay/Kiosk.js';
import { VENDOR_ITEMS, vendorPrice } from '../../src/interior/vendorItems.js';

describe('büfe fiyat tabelası', () => {
  it('satır üretimi: ürün başına simge, ad ve taban fiyat', () => {
    const lines = priceBoardLines(VENDOR_ITEMS, {});
    expect(lines).toHaveLength(VENDOR_ITEMS.length);
    VENDOR_ITEMS.forEach((it, i) => {
      expect(lines[i]).toEqual({ icon: it.icon, name: it.name, price: it.base, bought: 0 });
    });
  });

  it('alıştan sonra yalnızca o ürünün fiyatı artar', () => {
    const bought = newBought();
    const before = priceBoardLines(VENDOR_ITEMS, bought);
    recordBuy(bought, 'coal');
    const after = priceBoardLines(VENDOR_ITEMS, bought);
    const coal = VENDOR_ITEMS.findIndex((i) => i.id === 'coal');
    expect(after[coal].price).toBeGreaterThan(before[coal].price);
    expect(after[coal].price).toBe(vendorPrice(VENDOR_ITEMS[coal], 1));
    expect(after[coal].bought).toBe(1);
    after.forEach((l, i) => {
      if (i !== coal) expect(l).toEqual(before[i]);
    });
  });

  it('sayaç durak başınadır: yeni durak sıfırlanmış fiyatlarla başlar', () => {
    const a = newBought();
    recordBuy(a, 'tea');
    recordBuy(a, 'tea');
    const b = newBought(); // yeni durak
    const tea = VENDOR_ITEMS.find((i) => i.id === 'tea');
    expect(vendorPrice(tea, a.tea)).toBeGreaterThan(vendorPrice(tea, b.tea || 0));
    expect(priceBoardLines(VENDOR_ITEMS, b).every((l) => l.bought === 0)).toBe(true);
    expect(a).not.toBe(b);
  });
});
