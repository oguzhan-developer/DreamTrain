import { describe, it, expect } from 'vitest';
import { VENDOR_ITEMS, vendorPrice } from '../../src/interior/vendorItems.js';

describe('satıcı fiyatları', () => {
  it('en az 7 ürün ve benzersiz kimlik', () => {
    expect(VENDOR_ITEMS.length).toBeGreaterThanOrEqual(7);
    expect(new Set(VENDOR_ITEMS.map((i) => i.id)).size).toBe(VENDOR_ITEMS.length);
  });

  it('trende zaten bedava olan ya da hiç tükenmeyen şey satılmaz: söndürücü dolum tüpü (söndürücü kendiliğinden dolar), tahta (kazan dairesinde yığın)', () => {
    const ids = VENDOR_ITEMS.map((i) => i.id);
    expect(ids).not.toContain('extTube');
    expect(ids).not.toContain('plank');
  });

  it('aynı ürün her alışta pahalılaşır', () => {
    const med = VENDOR_ITEMS.find((i) => i.id === 'medkit');
    const p = [0, 1, 2, 3].map((n) => vendorPrice(med, n));
    expect(p).toEqual([2, 3, 4, 5]);
    for (let i = 1; i < p.length; i++) expect(p[i]).toBeGreaterThan(p[i - 1]);
  });

  it('kömür çuvalı sabit 5 ◆ (stoğa +10 kürek); alış sayısı fiyatı değiştirmez', () => {
    const coal = VENDOR_ITEMS.find((i) => i.id === 'coal');
    expect(coal.base).toBe(5);
    expect([0, 1, 2, 3].map((n) => vendorPrice(coal, n))).toEqual([5, 5, 5, 5]);
  });

  it('1 ◆ tabanlı ürün de artar ve en az 1 kalır', () => {
    const tea = VENDOR_ITEMS.find((i) => i.id === 'tea');
    expect(vendorPrice(tea, 0)).toBe(1);
    expect(vendorPrice(tea, 2)).toBe(2);
    expect(vendorPrice(tea, 4)).toBe(3);
  });
});
