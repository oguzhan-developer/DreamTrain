// Makas sistemi — saf oynanış mantığı (Three.js bağımsız).
// Makas bölgesi (zone): { d, type, dirs: [[...],[...],[...]] } — d noktasında çapraz ray başlar.
// Oyuncu karar penceresi açıkken yön seçer; pencere açılmadan kısa süre önce verilen girişler tamponda tutulur,
// makas noktası geçildikten sonra kısa bir "coyote" süresi boyunca verilen kararlar da kabul edilir.
import { GAME } from '../config/gameConfig.js';
import { targetLane } from './TrackPath.js';

let zoneId = 1;

export function createZone({ d, type = 'double', dirs, windowTime, hidden = false, flickerPhase = 0, tag = null }) {
  return {
    id: zoneId++,
    d,
    type,
    dirs,
    windowTime: windowTime ?? defaultWindow(type),
    hidden: hidden || type === 'hidden',
    flickerPhase,
    tag,
    // çalışma durumu
    windowOpen: false,
    decision: null,
    decisionTime: 0,
    decisionRem: Infinity,
    locked: false,
    lockRem: Infinity,
    throwStart: -1,
    resolved: false,
    executed: false,
    blade: null,
  };
}

export function defaultWindow(type) {
  switch (type) {
    case 'fast':
      return GAME.fastWindowTime;
    case 'delayed':
      return GAME.switchWindowTime + GAME.delayedThrowTime;
    case 'flicker':
      return GAME.switchWindowTime + GAME.flickerPeriod * 2;
    default:
      return GAME.switchWindowTime;
  }
}

/** Yön listesi oluşturucu: tür ve yön kısıtına göre her şeridin seçenekleri. */
export function buildDirs(type, only = null) {
  const dirs = [[], [], []];
  for (let lane = 0; lane < 3; lane++) {
    for (const dir of ['L', 'R']) {
      if (only && only !== dir) continue;
      if (targetLane(lane, dir) >= 0) dirs[lane].push(dir);
    }
  }
  return dirs;
}

export class SwitchSystem {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.zones = [];
    this.buffer = null; // { dir, time }
    this.windowScale = 1;
  }

  reset() {
    this.zones.length = 0;
    this.buffer = null;
  }

  add(zone) {
    // sıralı ekle
    let i = this.zones.length;
    while (i > 0 && this.zones[i - 1].d > zone.d) i--;
    this.zones.splice(i, 0, zone);
    return zone;
  }

  /** Belirli mesafeden sonraki bütün bölgeleri sil (warp/yeniden üretim). */
  clearAfter(d) {
    this.zones = this.zones.filter((z) => z.d < d);
  }

  /** Trenin önündeki çözülmemiş ilk bölge. */
  activeZone() {
    for (const z of this.zones) if (!z.resolved) return z;
    return null;
  }

  windowDistance(zone, speed) {
    return zone.windowTime * this.windowScale * speed;
  }

  /** Oyuncu girişi. */
  input(dir, now, trainD, speed, path) {
    const zone = this.activeZone();
    if (zone && zone.windowOpen && !zone.resolved) {
      this._decide(zone, dir, now, trainD, speed, path);
      return true;
    }
    this.buffer = { dir, time: now };
    this.cb.onBuffered?.(dir);
    return false;
  }

  /**
   * Kabindeki makas kolu: 'L' | 'R' | null (Düz). Yaklaşan ilk makasın kararını ayarlar.
   * @returns {boolean} bir makasa uygulandıysa true
   */
  setLever(dir, now, trainD, speed, path) {
    const zone = this.activeZone();
    if (!zone || zone.resolved || !zone.windowOpen) return false;
    if (dir === null) {
      if (zone.decision) {
        zone.decision = null;
        zone.locked = false;
        zone.lockRem = Infinity;
        this.cb.onDecision?.(zone, null, this._laneForZone(zone, path));
      }
      return true;
    }
    this._decide(zone, dir, now, trainD, speed, path);
    return zone.decision === dir;
  }

  _laneForZone(zone, path) {
    return path.laneAt(zone.d);
  }

  _decide(zone, dir, now, trainD, speed, path) {
    const lane = this._laneForZone(zone, path);
    const options = zone.dirs[lane] || [];
    if (!options.includes(dir)) {
      this.cb.onInvalid?.(zone, dir, lane);
      return;
    }
    if (zone.decision === dir) return;
    zone.decision = dir;
    zone.decisionTime = now;
    zone.decisionRem = speed > 0 ? (zone.d - trainD) / speed : 0;
    zone.locked = zone.type !== 'flicker';
    zone.lockRem = zone.locked ? zone.decisionRem : Infinity;
    zone.throwStart = now;
    this.cb.onDecision?.(zone, dir, lane);
  }

  flickerBlade(zone, now) {
    const phase = Math.floor((now + zone.flickerPhase) / GAME.flickerPeriod) % 2;
    return phase === 0 ? 'L' : 'R';
  }

  isPerfect(zone) {
    if (zone.type === 'flicker') return zone.lockRem >= 0 && zone.lockRem <= GAME.perfectWindow + GAME.flickerPeriod;
    const offset = zone.type === 'delayed' ? GAME.delayedThrowTime : 0;
    return zone.decisionRem >= offset && zone.decisionRem <= offset + GAME.perfectWindow;
  }

  update(trainD, speed, now, path) {
    // Süresi dolmuş tampon
    if (this.buffer && now - this.buffer.time > GAME.inputBufferTime) {
      this.cb.onBufferExpired?.(this.buffer.dir);
      this.buffer = null;
    }

    const zone = this.activeZone();
    if (!zone) return;

    const wDist = this.windowDistance(zone, speed);
    const wasOpen = zone.windowOpen;
    zone.windowOpen = trainD >= zone.d - wDist;
    if (zone.windowOpen && !wasOpen) this.cb.onWindowOpen?.(zone);

    if (zone.windowOpen && this.buffer) {
      const b = this.buffer;
      this.buffer = null;
      this._decide(zone, b.dir, now, trainD, speed, path);
    }

    // Titrek makas: bıçak L/R arasında gidip gelir, karar bıçak aynı yönü gösterdiğinde kilitlenir
    if (zone.type === 'flicker') {
      zone.blade = this.flickerBlade(zone, now);
      if (zone.decision && !zone.locked && zone.blade === zone.decision) {
        zone.locked = true;
        zone.lockRem = speed > 0 ? (zone.d - trainD) / speed : 0;
        this.cb.onLock?.(zone);
      }
    }

    if (trainD >= zone.d) {
      const lane = this._laneForZone(zone, path);
      const ready = this._ready(zone, now);
      if (zone.decision && ready && (zone.dirs[lane] || []).includes(zone.decision) && !path.isTransitioning) {
        const to = targetLane(lane, zone.decision);
        path.beginTransition(to, zone.d);
        zone.resolved = true;
        zone.executed = true;
        const perfect = this.isPerfect(zone);
        this.cb.onExecute?.(zone, zone.decision, lane, to, perfect);
        return;
      }
      const coyoteDist = GAME.coyoteTime * speed;
      if (trainD >= zone.d + coyoteDist) {
        zone.resolved = true;
        if (zone.decision && !ready) this.cb.onFail?.(zone, zone.decision);
        else this.cb.onPass?.(zone);
      }
    }
  }

  _ready(zone, now) {
    if (zone.type === 'delayed') return now - zone.throwStart >= GAME.delayedThrowTime;
    if (zone.type === 'flicker') return zone.locked;
    return true;
  }

  cleanup(trainD) {
    while (this.zones.length && this.zones[0].resolved && this.zones[0].d < trainD - 40) this.zones.shift();
  }
}
