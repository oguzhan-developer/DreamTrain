// Durakta alınan "yolculuğa devam" kaydının sürümü ve eski kayıtların dönüştürülmesi (saf mantık).
export const RESUME_VERSION = 2;

/**
 * Herhangi bir sürümdeki kaydı v2 biçimine getirir. v1 kayıtlarında olmayan alanlar güvenli varsayılanlarla doldurulur:
 * vagon sırası sayılardan kurulur, yolcuların koltuk/görünüm bilgisi boş kalır (rastgele yerleşir), dünya tohumu yoksa yeni dünya.
 */
export function normalizeResume(d) {
  if (!d || typeof d !== 'object') return null;
  if (d.v === RESUME_VERSION) return d;
  const cars = Array.isArray(d.cars)
    ? d.cars
    : ['cab', 'boiler', ...Array(d.cars?.passenger || 0).fill('passenger'), ...(d.cars?.observation ? ['observation'] : []), ...(d.cars?.collection ? ['collection'] : [])];
  return {
    v: RESUME_VERSION,
    legacy: true, // eski kayıt: dünya mesafeden değil baştan kurulur
    stopName: d.stopName || 'Rüya',
    stopNo: 0,
    nameBase: null,
    savedAt: d.savedAt || Date.now(),
    dist: d.dist || 0,
    seed: null,
    lane: 1,
    nextIn: 1200,
    runTime: d.runTime || 0,
    biome: d.biome,
    lives: d.lives ?? 3,
    shield: 0,
    run: d.run || {},
    sinceWagon: d.sinceWagon || 0,
    cars,
    npcs: (d.npcs || []).map((n) => ({ ...n, carIdx: null, seatIdx: null, lookId: null, destIn: n.destIn || 1 })),
    tasks: [],
    tour: null,
    pressure: d.pressure ?? 80,
    spareMedkit: d.spareMedkit || 0,
    standCoal: !!d.standCoal,
    bucketFull: !!d.bucketFull,
    masks: null,
  };
}
