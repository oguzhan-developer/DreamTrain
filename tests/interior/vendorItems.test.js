import { describe, it, expect } from 'vitest';
import { VENDOR_ITEMS, vendorPrice } from '../../src/interior/vendorItems.js';

describe('satıcı fiyatları', () => {
  it('en az 8 ürün ve benzersiz kimlik', () => {
    expect(VENDOR_ITEMS.length).toBeGreaterThanOrEqual(8);
    expect(new Set(VENDOR_ITEMS.map((i) => i.id)).size).toBe(VENDOR_ITEMS.length);
  });

  it('aynı ürün her alışta pahalılaşır', () => {
    const coal = VENDOR_ITEMS.find((i) => i.id === 'coal');
    const p = [0, 1, 2, 3].map((n) => vendorPrice(coal, n));
    expect(p).toEqual([2, 3, 4, 5]);
    for (let i = 1; i < p.length; i++) expect(p[i]).toBeGreaterThan(p[i - 1]);
  });

  it('1 ◆ tabanlı ürün de artar ve en az 1 kalır', () => {
    const tea = VENDOR_ITEMS.find((i) => i.id === 'tea');
    expect(vendorPrice(tea, 0)).toBe(1);
    expect(vendorPrice(tea, 2)).toBe(2);
    expect(vendorPrice(tea, 4)).toBe(3);
  });
});
