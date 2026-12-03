// Gişenin bilet alış oranı (saf mantık): her durağın gişesi koçanları farklı orandan alır.
// Oran durak numarasından deterministiktir (aynı durakta değişmez, kaydet/yükle ile bozulmaz).
// Üç bant var (düşük / orta / yüksek); ardışık iki durak asla aynı banda düşmez.

export const BOOTH = {
  bands: [
    [0.75, 0.9], // düşük
    [0.95, 1.1], // orta
    [1.2, 1.35], // yüksek
  ],
  reach: 1.7, // memurla etkileşim mesafesi (m)
  z: -5.65, // gişe penceresi (durak yerel z; sol peron binası)
};

/** 32 bit karıştırıcı → [0, 1) */
function rnd(n) {
  let h = (n | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Durağın bandı (0 düşük, 1 orta, 2 yüksek): her adımda 1 ya da 2 ilerler, ardışıklar farklıdır */
export function boothBand(no) {
  const n = Math.max(0, Math.floor(no) || 0);
  let b = Math.floor(rnd(7) * 3);
  for (let i = 1; i <= n; i++) b = (b + 1 + (rnd(i * 31 + 5) < 0.5 ? 0 : 1)) % 3;
  return b;
}

/** Durağın alış oranı (iki ondalık) */
export function boothRate(no) {
  const [lo, hi] = BOOTH.bands[boothBand(no)];
  const u = rnd((Math.floor(no) || 0) * 131 + 17);
  return Math.round((lo + (hi - lo) * u) * 100) / 100;
}
