// Biyom planı — hangi mesafede hangi biyomun olacağını belirler (saf mantık).
// Ana biyomlar karıştırılmış bir torbadan çekilir; 12 biyom bitince döngü sayısı artar ve torba yeniden karıştırılır.
// Ana biyomların arasına rastgele mikro-biyomlar eklenir. Gizli biyomlara yalnızca warp ile girilir.
import { CHUNK_LENGTH } from '../config/gameConfig.js';
import { MAIN_BIOME_IDS, MICRO_IDS, BIOME_CHUNKS, MICRO_CHUNKS, MICRO_CHANCE, getBiomeData } from '../config/biomeConfig.js';

export const SAFE_BEFORE_GATE = 160;
export const SAFE_AFTER_GATE = 190;

export class BiomePlan {
  constructor(rng) {
    this.rng = rng;
    this.reset();
  }

  reset({ firstBiome = null } = {}) {
    this.segments = [];
    this.bag = [];
    this.loop = 0;
    this.mainCount = 0;
    this.lastMain = null;
    this.lastMicro = null;
    this.pendingFirst = firstBiome;
    this.ensure(CHUNK_LENGTH * 30);
  }

  _drawMain() {
    if (this.pendingFirst) {
      const id = this.pendingFirst;
      this.pendingFirst = null;
      this.bag = this.rng.shuffle(MAIN_BIOME_IDS.filter((b) => b !== id));
      return id;
    }
    if (!this.bag.length) {
      if (this.mainCount > 0) this.loop++;
      const bag = this.rng.shuffle(MAIN_BIOME_IDS);
      if (bag[0] === this.lastMain) bag.push(bag.shift());
      this.bag = bag;
    }
    return this.bag.shift();
  }

  _append(id, chunks, extra = {}) {
    const start = this.segments.length ? this.segments[this.segments.length - 1].end : 0;
    const data = getBiomeData(id);
    const seg = {
      id,
      start,
      end: start + chunks * CHUNK_LENGTH,
      micro: !!data.micro,
      secret: !!data.secret,
      name: data.name,
      index: this.segments.length,
      loop: this.loop,
      ...extra,
    };
    this.segments.push(seg);
    return seg;
  }

  ensure(d) {
    let guard = 0;
    while ((!this.segments.length || this.segments[this.segments.length - 1].end <= d) && guard++ < 100) {
      const prev = this.segments[this.segments.length - 1];
      if (prev && !prev.micro && this.mainCount > 0 && this.rng.chance(MICRO_CHANCE)) {
        const pool = MICRO_IDS.filter((m) => m !== this.lastMicro);
        const micro = this.rng.pick(pool);
        this.lastMicro = micro;
        this._append(micro, this.rng.int(MICRO_CHUNKS.min, MICRO_CHUNKS.max));
        continue;
      }
      const id = this._drawMain();
      this.lastMain = id;
      this.mainCount++;
      this._append(id, this.rng.int(BIOME_CHUNKS.min, BIOME_CHUNKS.max));
    }
  }

  segmentAt(d) {
    this.ensure(d + 1);
    let lo = 0;
    let hi = this.segments.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.segments[mid].start <= d) lo = mid;
      else hi = mid - 1;
    }
    return this.segments[lo];
  }

  /** d'den sonraki ilk biyom kapısı (segment başlangıcı). */
  nextGateAfter(d) {
    return this.segmentAt(d).end;
  }

  distToGate(d) {
    return this.nextGateAfter(d) - d;
  }

  prevGate(d) {
    const seg = this.segmentAt(d);
    return seg.start > 0 ? seg.start : -Infinity;
  }

  isSafe(d) {
    if (d < 150) return true;
    const next = this.nextGateAfter(d);
    const prev = this.prevGate(d);
    return next - d < SAFE_BEFORE_GATE || d - prev < SAFE_AFTER_GATE;
  }

  nearGate(d, r = 30) {
    const next = this.nextGateAfter(d);
    const prev = this.prevGate(d);
    return next - d < r || d - prev < r;
  }

  /** Gizli biyom (veya debug ile herhangi bir biyom) için planı chunk sınırından itibaren yeniden kur. */
  warp(d, id, chunks = null) {
    const boundary = Math.floor(d / CHUNK_LENGTH) * CHUNK_LENGTH;
    this.segments = this.segments.filter((s) => s.start < boundary);
    const last = this.segments[this.segments.length - 1];
    if (last && last.end > boundary) last.end = boundary;
    const data = getBiomeData(id);
    const n = chunks || (data.micro ? this.rng.int(MICRO_CHUNKS.min + 1, MICRO_CHUNKS.max + 1) : this.rng.int(BIOME_CHUNKS.min, BIOME_CHUNKS.max));
    const s = this._append(id, n, { warped: true });
    if (!data.micro) {
      this.lastMain = id;
      this.bag = this.bag.filter((b) => b !== id);
    }
    this.ensure(boundary + CHUNK_LENGTH * 30);
    return s;
  }
}
