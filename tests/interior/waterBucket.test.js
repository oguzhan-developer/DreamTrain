import { describe, it, expect } from 'vitest';
import { BUCKET, newBucket, takeBucket, fillBucket, canPour, pourBucket, returnBucket, heldTypeOf, packBucket, unpackBucket } from '../../src/interior/WaterBucket.js';
import { WATER, WATER_PER_METER, bucketFillCost } from '../../src/business/OperatingCosts.js';
import { BUSINESS } from '../../src/business/BusinessConfig.js';

describe('su bidonu durum makinesi', () => {
  it('başlangıç: standda, boş', () => {
    expect(newBucket()).toEqual({ at: 'stand', full: false });
    expect(heldTypeOf(newBucket())).toBeNull();
  });

  it('boş → dolu → boş döngüsü', () => {
    let b = takeBucket(newBucket());
    expect(heldTypeOf(b)).toBe('bucket');
    b = fillBucket(b);
    expect(heldTypeOf(b)).toBe('bucketFull');
    const r = pourBucket(b, 40);
    expect(r.water).toBe(40 + WATER.bucket);
    expect(r.added).toBe(WATER.bucket);
    expect(heldTypeOf(r.bucket)).toBe('bucket');
  });

  it('standdaki bidon doldurulamaz/boşaltılamaz; elde olan tekrar alınamaz; dolu bidon tekrar dolmaz', () => {
    expect(fillBucket(newBucket())).toBeNull();
    expect(pourBucket({ at: 'stand', full: true }, 10)).toBeNull();
    const hand = takeBucket(newBucket());
    expect(takeBucket(hand)).toBeNull();
    expect(fillBucket(fillBucket(hand))).toBeNull();
    expect(pourBucket(hand, 10)).toBeNull(); // boş bidon boşaltılamaz
  });

  it('depo doluyken dolu bidon boşaltılmaz; üst sınırı aşmaz', () => {
    const full = fillBucket(takeBucket(newBucket()));
    expect(canPour(full, WATER.max)).toBe(false);
    expect(pourBucket(full, WATER.fullAt)).toBeNull();
    const r = pourBucket(full, 90);
    expect(r.water).toBe(WATER.max);
    expect(r.added).toBe(10);
  });

  it('standa bırakma yalnızca standın yanındayken (bakılan hedef stand)', () => {
    const hand = takeBucket(newBucket());
    expect(returnBucket(hand, false)).toBeNull();
    expect(returnBucket(hand, true)).toEqual({ at: 'stand', full: false });
    expect(returnBucket(newBucket(), true)).toBeNull(); // zaten standda
    const full = fillBucket(hand);
    expect(returnBucket(full, true)).toEqual({ at: 'stand', full: true }); // dolu bidon dolu hâlde durur
  });

  it('kayıt: eldeki bidon standına konmuş sayılır, dolu/boş korunur', () => {
    const full = fillBucket(takeBucket(newBucket()));
    expect(unpackBucket(packBucket(full))).toEqual({ at: 'stand', full: true });
    expect(unpackBucket(undefined)).toEqual({ at: 'stand', full: false });
  });
});

describe('su dengesi', () => {
  it('bir bidon ≈ 1,25 durak arası tüketim; 100 litrelik depo ≈ 4 bidon', () => {
    expect(WATER.bucket).toBe(25);
    const perStop = 1300 * WATER_PER_METER;
    expect(WATER.bucket / perStop).toBeCloseTo(1.25, 5);
    expect(WATER.max / WATER.bucket).toBe(4);
  });

  it('çeşme bedeli: tam dolumun bidon payı; bakiye yetmezse bedava', () => {
    expect(bucketFillCost(10)).toBe(BUSINESS.costs.waterFill * 0.25);
    expect(bucketFillCost(0)).toBe(0);
    expect(BUCKET.pourAt).toBeLessThan(BUCKET.pourTime);
  });
});
