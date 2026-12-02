// İtibar (saf mantık). Tasarım: docs/isletme-tasarim.md §8. 0–100 arası; olay → delta.
export const REP = {
  min: 0,
  max: 100,
  events: {
    onTime: 0.23, // durak bekleme süresi dolmadan kalkış
    happy: 0.02, // yolcu memnun indi
    angry: -0.25, // yolcu kızgın indi
    missed: -2, // durak kaçırıldı
    damage: -1, // çarpma / yangın onarımı
    routeDone: 0.5, // hat tamamlandı
    contractDone: 0.1, // posta teslim edildi
    contractFail: -1, // teslim durağı kaçırıldı
  },
  happyAt: 0.8, // bu memnuniyet ve üstü: memnun iner
  angryAt: 0.3, // bunun altı: kızgın iner
};

/** Olayın itibar değişimi (bilinmeyen olay 0) */
export function repDelta(event) {
  return REP.events[event] ?? 0;
}

/** Yolcu inerken olay: kızgın bayrağı ya da memnuniyet < 0,3 → 'angry'; ≥ 0,8 → 'happy'; arası null */
export function disembarkEvent(happy = 1, angry = false) {
  if (angry || happy < REP.angryAt) return 'angry';
  if (happy >= REP.happyAt) return 'happy';
  return null;
}

/** İtibarı 0–100 arasına sınırlar (geçersiz → 0) */
export function clampRep(x) {
  return Math.min(REP.max, Math.max(REP.min, Number.isFinite(x) ? x : 0));
}

/** Biletin sınıfı: itibar eşiğinden sonra kesilen biletlerin yarısı Standart (rand: [0,1)) */
export function pickFareClass(reputation, rand = Math.random, standardAt = 25) {
  return reputation >= standardAt && rand() < 0.5 ? 'standard' : 'economy';
}
