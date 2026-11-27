// Trenin yanal yolunu tanımlayan saf mantık. Çapraz ray geometrisi de aynı eğri fonksiyonunu kullanır,
// bu yüzden tren makas geçişinde rayı birebir takip eder (ışınlanma yoktur).
import { laneX, GAME } from '../config/gameConfig.js';

/** Çapraz ray eğrisi: kosinüs yumuşatmalı S eğrisi. t ∈ [0,1] */
export function crossoverX(x0, x1, t) {
  const tt = t < 0 ? 0 : t > 1 ? 1 : t;
  const s = 0.5 - 0.5 * Math.cos(Math.PI * tt);
  return x0 + (x1 - x0) * s;
}

/** dx/dd — eğrinin eğimi (yön açısı için). */
export function crossoverSlope(x0, x1, t, length) {
  if (t <= 0 || t >= 1) return 0;
  return ((x1 - x0) * 0.5 * Math.PI * Math.sin(Math.PI * t)) / length;
}

export const DIR_DELTA = { L: -1, R: 1 };

export function targetLane(lane, dir) {
  const t = lane + DIR_DELTA[dir];
  return t >= 0 && t <= 2 ? t : -1;
}

export class TrainPath {
  constructor() {
    this.historyStep = 0.5;
    this.historySize = 256; // 128 m geçmiş
    this.history = new Float32Array(this.historySize * 2);
    this.reset();
  }

  reset(lane = 1, d = 0) {
    this.lane = lane;
    this.transition = null;
    this.historyHead = 0;
    this.historyCount = 0;
    this.lastHistoryD = -Infinity;
    this.history.fill(0);
    // Geçmişi düz hatla doldur ki vagonlar başlangıçta düzgün dursun
    for (let i = 0; i < this.historySize; i++) this._push(d - (this.historySize - 1 - i) * this.historyStep, laneX(lane));
  }

  /** Mantıksal şerit: geçiş sürerken hedef şerit. */
  laneAt(d) {
    if (this.transition && d >= this.transition.startD) return this.transition.toLane;
    return this.lane;
  }

  get targetLane() {
    return this.transition ? this.transition.toLane : this.lane;
  }

  get isTransitioning() {
    return !!this.transition;
  }

  beginTransition(toLane, startD, length = GAME.crossoverLength) {
    this.transition = { fromLane: this.lane, toLane, startD, length };
  }

  /** Mesafeye göre yanal konum. */
  xAt(d) {
    const tr = this.transition;
    if (!tr) return laneX(this.lane);
    const t = (d - tr.startD) / tr.length;
    if (t <= 0) return laneX(tr.fromLane);
    return crossoverX(laneX(tr.fromLane), laneX(tr.toLane), t);
  }

  slopeAt(d) {
    const tr = this.transition;
    if (!tr) return 0;
    const t = (d - tr.startD) / tr.length;
    return crossoverSlope(laneX(tr.fromLane), laneX(tr.toLane), t, tr.length);
  }

  /** Geçiş bittiyse şeridi sabitle ve geçmişe örnek ekle. */
  update(d) {
    const tr = this.transition;
    if (tr && d >= tr.startD + tr.length) {
      this.lane = tr.toLane;
      this.transition = null;
    }
    while (d - this.lastHistoryD >= this.historyStep) {
      const sd = this.lastHistoryD === -Infinity ? d : this.lastHistoryD + this.historyStep;
      this._push(sd, this._xForHistory(sd, d));
    }
  }

  _xForHistory(sd, d) {
    // Geçmiş örneği için konum (geçiş sırasında doğru eğriyi kullan)
    return this.xAt(Math.min(sd, d));
  }

  _push(d, x) {
    const i = this.historyHead;
    this.history[i * 2] = d;
    this.history[i * 2 + 1] = x;
    this.historyHead = (i + 1) % this.historySize;
    this.historyCount = Math.min(this.historyCount + 1, this.historySize);
    this.lastHistoryD = d;
  }

  /** Geçmişten belirli mesafedeki yanal konum (vagonlar için). */
  sampleHistory(d) {
    const n = this.historyCount;
    if (n === 0) return laneX(this.lane);
    // En yeni örnekten geriye doğru ara
    let newer = -1;
    for (let k = 0; k < n; k++) {
      const idx = (this.historyHead - 1 - k + this.historySize) % this.historySize;
      const hd = this.history[idx * 2];
      if (hd <= d) {
        if (newer < 0) return this.history[idx * 2 + 1];
        const nd = this.history[newer * 2];
        const nx = this.history[newer * 2 + 1];
        const hx = this.history[idx * 2 + 1];
        const t = nd === hd ? 0 : (d - hd) / (nd - hd);
        return hx + (nx - hx) * t;
      }
      newer = idx;
    }
    return this.history[newer * 2 + 1];
  }
}
