// Su bidonu durum makinesi (saf mantık; Three.js ve DOM yok): stand → el → (çeşmede dolar) → (depoya boşalır) → stand.
// Kürek/kömür deseniyle aynı kural: sağ tıkla yalnızca standın yanındayken (bakılan hedef stand) geri konur.
import { WATER, clamp } from '../business/OperatingCosts.js';

export const BUCKET = {
  fillTime: 1.0, // sn: çeşmeden dolma animasyonu
  pourTime: 1.1, // sn: depoya boşaltma animasyonu
  pourAt: 0.55, // boşaltmada suyun depoya geçtiği an (sn)
};

/** Yeni oyunda bidon boş, standında */
export const newBucket = () => ({ at: 'stand', full: false });

/** Standdan al (yalnızca standdaysa). Durum değişmezse null. */
export function takeBucket(b) {
  return b.at === 'stand' ? { ...b, at: 'hand' } : null;
}

/** Çeşmeden doldur: elde ve boşsa */
export function fillBucket(b) {
  return b.at === 'hand' && !b.full ? { ...b, full: true } : null;
}

/** Depo bidonu kabul eder mi (dolu bidon elde, depo dolu değil) */
export const canPour = (b, water) => b.at === 'hand' && b.full && water < WATER.fullAt;

/** Depoya boşalt: { bucket, water, added } ya da null (dolu bidon elde değil / depo dolu) */
export function pourBucket(b, water, amount = WATER.bucket) {
  if (!canPour(b, water)) return null;
  const next = clamp(water + amount, 0, WATER.max);
  return { bucket: { ...b, full: false }, water: next, added: next - water };
}

/** Standa bırak: yalnızca elde ve bakılan hedef stand (nearStand) ise. Dolu bidon dolu hâlde durur. */
export function returnBucket(b, nearStand) {
  return b.at === 'hand' && nearStand ? { ...b, at: 'stand' } : null;
}

/** Elde taşınan eşya türü ('bucket' | 'bucketFull') ya da null */
export const heldTypeOf = (b) => (b.at === 'hand' ? (b.full ? 'bucketFull' : 'bucket') : null);

/** Kayıt: yalnızca dolu/boş saklanır; eldeki bidon standına konmuş sayılır (kürekteki standCoal gibi) */
export const packBucket = (b) => ({ full: !!b.full });
export const unpackBucket = (d) => ({ at: 'stand', full: !!d?.full });
