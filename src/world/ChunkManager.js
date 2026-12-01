// Chunk yöneticisi: dünyayı 90 m'lik parçalara böler. Önde yeterli chunk üretir, gerideki chunk'ları
// slot havuzuna geri verir. Her chunk'ın ray görseli ve biyom prop'ları ilgili slot aralığına yazılır.
import { CHUNK_LENGTH, CHUNK_SLOTS, CHUNKS_AHEAD, CHUNKS_BEHIND } from '../config/gameConfig.js';
import { Random } from '../core/Random.js';
import { TrackManager } from './TrackManager.js';

export class ChunkManager {
  constructor({ plan, track, biomes, seed = 1 }) {
    this.plan = plan;
    this.track = track;
    this.biomes = biomes;
    this.seed = seed;
    this.slots = new Array(CHUNK_SLOTS).fill(null); // { index, biome }
    this.styleCache = new Map();
    this.created = 0;
  }

  reset(seed) {
    this.seed = seed;
    for (let s = 0; s < CHUNK_SLOTS; s++) if (this.slots[s]) this._release(s);
  }

  style(id) {
    if (!this.styleCache.has(id)) this.styleCache.set(id, TrackManager.styleFromPalette(this.biomes.data(id).palette));
    return this.styleCache.get(id);
  }

  update(trainD) {
    const cur = Math.floor(trainD / CHUNK_LENGTH);
    const lo = cur - CHUNKS_BEHIND;
    const hi = cur + CHUNKS_AHEAD;
    for (let s = 0; s < CHUNK_SLOTS; s++) {
      const c = this.slots[s];
      if (c && (c.index < lo || c.index > hi)) this._release(s);
    }
    for (let i = lo; i <= hi; i++) { // negatif chunk: başlangıç peronunun arkası
      if (!this.slots.some((c) => c && c.index === i)) this._create(i);
    }
  }

  _create(index) {
    const slot = this.slots.indexOf(null);
    if (slot < 0) return;
    const start = index * CHUNK_LENGTH;
    const end = start + CHUNK_LENGTH;
    const seg = this.plan.segmentAt(start + 1);
    const biome = seg.id;
    this.slots[slot] = { index, biome, start, end };
    this.track.populateChunk(slot, start, end, this.style(biome));
    const v = this.biomes.visual(biome);
    if (v) v.populate(slot, start, end, new Random((this.seed * 7919) ^ (index * 104729)));
    this.created++;
  }

  _release(slot) {
    const c = this.slots[slot];
    if (!c) return;
    this.track.clearChunk(slot);
    const v = this.biomes.visuals.get(c.biome);
    if (v) v.clear(slot);
    this.slots[slot] = null;
  }

  /** Belirli chunk'tan itibaren yeniden üret (warp). */
  regenerateFrom(index) {
    for (let s = 0; s < CHUNK_SLOTS; s++) {
      const c = this.slots[s];
      if (c && c.index >= index) this._release(s);
    }
  }

  get activeCount() {
    return this.slots.filter(Boolean).length;
  }
}
