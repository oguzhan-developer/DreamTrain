// Seyyar satıcı Nuri'nin ürün tablosu: fiyat (prizma) ve etki tek yerde.
// Fiyat o ziyarette aynı ürünün her alışında artar; yeni ziyarette sayaç sıfırlanır.

import { BUSINESS } from '../business/BusinessConfig.js';
import { fxMul } from '../business/SkillTree.js';

export const PRICE_STEP = 0.5;

export const VENDOR_ITEMS = [
  { id: 'coal', icon: '⛏', name: 'Kömür çuvalı', base: BUSINESS.costs.coalSack, flat: true, effect: 'Kömür deposuna +10 kürek.', thanks: 'On kürek kömür depoda, yolunuz açık olsun!' },
  { id: 'medkit', icon: '💊', name: 'Yedek ilk yardım', base: 2, effect: 'Hasta yolcuyu çantaya koşmadan iyileştirir (1 kullanım).', thanks: 'Buyurun, cebinizde dursun. Hasta yolcu olursa çantaya koşmanıza gerek yok.' },
  { id: 'tea', icon: '☕', name: 'Çay', base: 1, effect: 'Bir yolcuya ikram et: morali yükselir, kızgınlığı geçer.', thanks: 'Taze demlendi! Kime götürürseniz gönlü olur.' },
  { id: 'blanket', icon: '🧣', name: 'Battaniye', base: 2, effect: 'Üşüyen ya da hasta yolcuyu hızla iyileştirir, moralini yükseltir.', thanks: 'Yumuşacık, kalın bir battaniye. Hasta yolcu çok sever.' },
  { id: 'ticketRoll', icon: '🧾', name: 'Adisyon kağıdı rulosu', base: 1, effect: 'Yedek bilet kağıdı: kabine dönmeden 4 bilet kesersin.', thanks: 'Yedek rulo hazır, 4 bilet kesersiniz.' },
  { id: 'extTube', icon: '🧯', name: 'Söndürücü dolum tüpü', base: 2, effect: 'Söndürücünün gazını tamamen doldurur.', thanks: 'Söndürücünüz dolu, yangına hazırsınız!' },
  { id: 'plank', icon: '🪵', name: 'Tahta', base: 1, effect: 'Kırık pencereyi kapatmak için.', thanks: 'Sağlam meşe. Kırık cama iyi gider.' },
  { id: 'lantern', icon: '🏮', name: 'Fener', base: 3, effect: 'Karanlık biyomlarda ve lambalar sönükken ışığı güçlendirir (yolculuk boyunca).', thanks: 'Karanlıkta yolunuzu gösterir, iyi yolculuklar!' },
  { id: 'maskCrate', icon: '😷', name: 'Maske kolisi', base: 2, effect: 'Kazan dairesindeki maske kolisini 6 maskeyle doldurur (Okyanus görevi).', thanks: 'Koliyi doldurdum, altı maske daha. Su altında işe yarar.' },
];

/** Güncel fiyat: taban × (1 + 0,5 × o ziyaretteki alış sayısı), yuvarlanmış (en az 1). `flat` ürünler (kömür çuvalı) sabit fiyatlıdır. */
let fxSource = () => null;
/** Game bağlar: işletmenin geliştirme ağacı etkileri (pazarlık, sabit fiyat, kömür toptancısı). Boşsa fiyatlar değişmez. */
export function setVendorFx(fn) {
  fxSource = typeof fn === 'function' ? fn : () => null;
}

/**
 * Güncel fiyat. fx: geliştirme ağacı etkileri (varsayılan: Game'in bağladığı kaynak).
 * İndirim yoksa eski tam sayı fiyat; indirimde 0,01 ◆ hassasiyet (yüzde 3 indirim 1 ◆'lık üründe de görünsün: 0,97).
 */
export function vendorPrice(item, bought = 0, fx = fxSource()) {
  const base = item.flat ? item.base * fxMul(fx, 'coalSack') : Math.max(1, Math.round(item.base * (1 + PRICE_STEP * fxMul(fx, 'priceStep', 0) * bought)));
  const m = fxMul(fx, 'shop');
  return base === item.base && m === 1 ? base : Math.max(0.5, Math.round(base * m * 100) / 100);
}

// Geriye uyumluluk: taban fiyatlar
export const VENDOR = Object.fromEntries(VENDOR_ITEMS.map((i) => [i.id, i.base]));
