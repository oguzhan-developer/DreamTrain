// Desen üreticisi — oynanış içeriğini mesafe ekseninde "beat"ler halinde üretir (saf mantık).
// Bir beat: [tepki mesafesi] → makas noktası s → çapraz ray (L) → engel satırı o.
// Adalet kuralı: trenin bulunabileceği HER şeritten (reachable), ya o şerit boştur ya da makas üzerinden boş bir şeride geçilebilir.
import { GAME } from '../config/gameConfig.js';
import { createZone, buildDirs, defaultWindow } from './SwitchSystem.js';
import { targetLane } from './TrackPath.js';
import { PACING } from '../config/difficultyConfig.js';
import { OBSTACLE_KINDS, GENERIC_BY_BEHAVIOR, biomeKinds } from './ObstacleCatalog.js';

const ALL_LANES = [0, 1, 2];

export const PASSENGER_WEIGHTS = { normal: 62, biome: 20, vip: 11, rare: 4, mystery: 3 };
export const CRYSTAL_WEIGHTS = { score: 72, life: 10, prism: 18 };

export class PatternGenerator {
  /**
   * @param {object} o
   * @param {import('../core/Random.js').Random} o.rng
   * @param {{add:(spec:object)=>void}} o.sink
   * @param {object} o.ctx  bağlam fonksiyonları (bkz. defaultContext)
   */
  constructor({ rng, sink, ctx }) {
    this.rng = rng;
    this.sink = sink;
    this.ctx = { ...defaultContext(), ...ctx };
    this.recordRows = false;
    this.rows = [];
    this.reset(0);
  }

  reset(startD) {
    this.cursor = startD;
    this.reachable = [false, true, false];
    this.rows.length = 0;
    this.beats = 0;
  }

  /** Warp sonrası: belirli mesafeden itibaren yeniden başla, bütün şeritler erişilebilir kabul edilir. */
  restartAt(d) {
    this.cursor = d;
    this.reachable = [true, true, true];
  }

  generateUntil(horizon) {
    let guard = 0;
    while (this.cursor < horizon && guard++ < 64) {
      const c = this.cursor;
      let next;
      const ev = this.ctx.planContent(c, this);
      if (ev && ev.generate) {
        next = ev.generate(this, c, ev);
      } else if (this.ctx.isSafe(c)) {
        next = this.calmBeat(c);
      } else {
        const biome = this.ctx.biomeAt(c);
        next = biome && biome.micro ? this.standardBeat(c, { obstacleScale: 0.55, rewardScale: 1.6 }) : this.standardBeat(c);
      }
      if (!(next > c)) next = c + 20; // güvenlik
      this.cursor = next;
      this.beats++;
    }
  }

  // ---------------------------------------------------------------- yardımcılar

  speedEstimate(scale = 1) {
    return Math.max(10, this.ctx.speed() * 1.06 * scale);
  }

  /** Dinamik engellerin kilitlenmesi için kullanılan karar süresi mesafesi (oyuncunun kabine yürüyebileceği süre). */
  windowDist(zone, speed) {
    return Math.min(zone.windowTime * this.ctx.windowScale(), 14) * speed;
  }

  emit(spec) {
    this.sink.add(spec);
    return spec;
  }

  pickSwitchType(stage, allowed = null) {
    const weights = { ...stage.switchTypes };
    if (allowed) for (const k of Object.keys(weights)) if (!allowed.includes(k)) delete weights[k];
    return this.rng.weighted(weights) || 'double';
  }

  /** Makas bölgesi yerleştir. lanesFilter: yalnızca bu şeritlerden çıkan çaprazlar. */
  placeSwitch(d, type = 'double', { only = null, lanesFilter = null, tag = null } = {}) {
    if (this.ctx.nearGate(d, 34)) return null;
    let dirs = buildDirs(type, only);
    if (lanesFilter) dirs = dirs.map((list, lane) => (lanesFilter(lane) ? list.filter((dir) => lanesFilter(targetLane(lane, dir))) : []));
    if (dirs.every((l) => l.length === 0)) return null;
    const zone = createZone({
      d,
      type,
      dirs,
      windowTime: defaultWindow(type),
      flickerPhase: this.rng.range(0, 1),
      tag,
    });
    this.emit({ kind: 'switch', zone });
    // erişilebilir şeritleri genişlet (çarpışmadan sağ çıkılabileceği için engelli hedefler de dahil)
    const next = this.reachable.slice();
    for (const lane of ALL_LANES) {
      if (!this.reachable[lane]) continue;
      for (const dir of dirs[lane]) next[targetLane(lane, dir)] = true;
    }
    zone._reachBefore = this.reachable.slice();
    this.reachable = next;
    return zone;
  }

  /** Bir engel kümesinin (B) adil olup olmadığı. */
  isFair(zone, reach, blocked) {
    for (const lane of ALL_LANES) {
      if (!reach[lane]) continue;
      if (!blocked.includes(lane)) continue;
      const opts = zone ? zone.dirs[lane] : [];
      const escape = opts.some((dir) => !blocked.includes(targetLane(lane, dir)));
      if (!escape) return false;
    }
    return true;
  }

  validBlocks(zone, reach, size) {
    const sets = size === 1 ? [[0], [1], [2]] : [[0, 1], [1, 2], [0, 2]];
    return sets.filter((b) => this.isFair(zone, reach, b));
  }

  pickKind(stage, behaviorFilter = null, { width = 1 } = {}) {
    const biome = this.ctx.biomeAt(this.cursor);
    const weights = { ...stage.behaviors };
    if (behaviorFilter) for (const k of Object.keys(weights)) if (!behaviorFilter.includes(k)) delete weights[k];
    const unlocked = new Set(Object.keys(stage.behaviors));
    for (let attempt = 0; attempt < 6; attempt++) {
      const beh = this.rng.weighted(weights) || 'static';
      let pool;
      if (beh === 'biome') {
        pool = biomeKinds(biome?.id).filter((k) => k.behavior !== 'illusion' && (unlocked.has(k.behavior) || k.behavior === 'static' || k.behavior === 'laneShift' || k.behavior === 'timed'));
        if (behaviorFilter) pool = pool.filter((k) => behaviorFilter.includes(k.behavior) || behaviorFilter.includes('biome'));
      } else {
        pool = (GENERIC_BY_BEHAVIOR[beh] || []).slice();
        // biyoma özel aynı davranışlı türler de karışsın
        pool.push(...biomeKinds(biome?.id).filter((k) => k.behavior === beh));
      }
      pool = pool.filter((k) => k.width === width);
      if (pool.length) return this.rng.pick(pool);
    }
    return OBSTACLE_KINDS.barrier;
  }

  /**
   * Engel satırı yerleştir.
   * @returns {number[]|null} engellenen şeritler
   */
  placeObstacleRow(o, zone, stage, opts = {}) {
    const reach = zone ? zone._reachBefore || this.reachable : this.reachable;
    const speed = opts.speed || this.speedEstimate();
    const allowed = opts.lanes || ALL_LANES;
    let size = this.rng.chance(opts.doubleChance ?? stage.doubleBlockChance) ? 2 : 1;
    let cands = this.validBlocks(zone, reach, size).filter((b) => b.every((l) => allowed.includes(l)));
    if (!cands.length && size === 2) {
      size = 1;
      cands = this.validBlocks(zone, reach, 1).filter((b) => b.every((l) => allowed.includes(l)));
    }
    if (opts.avoidLanes) cands = cands.filter((b) => !b.some((l) => opts.avoidLanes.includes(l)));
    if (!cands.length) return null;
    // Erişilebilir şeridi tehdit eden kümeleri tercih et
    const blocked = this.rng.weighted(cands, (b) => (b.some((l) => reach[l]) ? 3 : 1));

    const zoneLead = zone ? o - zone.d : 40;
    const wDist = zone ? this.windowDist(zone, speed) : 0;
    const lockRem = zoneLead + wDist + 8;

    // Takip eden engel: yalnızca tek şeritli ve her tek şeridin adil olduğu durumda
    const allSinglesFair = zone && this.validBlocks(zone, reach, 1).length === 3;
    const behaviorFilter = opts.behaviors || null;

    let record = blocked.slice();
    const forced = opts.kind ? OBSTACLE_KINDS[opts.kind] : null;
    if (!forced && blocked.length === 2 && blocked[1] - blocked[0] === 1 && this.rng.chance(0.35)) {
      const wide = this.pickKind(stage, behaviorFilter, { width: 2 });
      if (wide.width === 2) {
        this.emitObstacle(wide, blocked, o, { lockRem, speed });
        this.maybeIllusion(o, blocked, stage);
        this.logRow(o, zone, reach, record);
        return blocked;
      }
    }

    for (const lane of blocked) {
      let kind = forced || this.pickKind(stage, behaviorFilter);
      if (kind.behavior === 'tracking' && !(allSinglesFair && blocked.length === 1)) kind = OBSTACLE_KINDS.barrier;
      if (kind.behavior === 'tracking') record = 'any';
      this.emitObstacle(kind, [lane], o + (blocked.length > 1 ? this.rng.range(-1.5, 1.5) : 0), { lockRem, speed, glow: opts.glow });
    }
    this.maybeIllusion(o, blocked, stage);
    this.logRow(o, zone, reach, record);
    return blocked;
  }

  maybeIllusion(o, blocked, stage) {
    const biome = this.ctx.biomeAt(o);
    const ill = biomeKinds(biome?.id).filter((k) => k.behavior === 'illusion');
    if (!ill.length || !this.rng.chance(0.45)) return;
    const free = ALL_LANES.filter((l) => !blocked.includes(l));
    if (!free.length) return;
    this.emitObstacle(this.rng.pick(ill), [this.rng.pick(free)], o + this.rng.range(-2, 2), { lockRem: 0 });
  }

  emitObstacle(kind, lanes, d, { lockRem = 60, speed = 25, glow = false } = {}) {
    const rng = this.rng;
    const lane = lanes[0];
    const spec = { kind: 'obstacle', type: kind.id, behavior: kind.behavior, lanes: lanes.slice(), lane, d, params: {}, biome: this.ctx.biomeAt(d)?.id, glow };
    const p = spec.params;
    switch (kind.behavior) {
      case 'laneShift': {
        const others = ALL_LANES.filter((l) => l !== lane);
        p.startLane = rng.pick(others);
        p.keys = [
          { rem: lockRem + 70, lane: p.startLane },
          { rem: lockRem + 40, lane: rng.chance(0.5) ? p.startLane : rng.pick(ALL_LANES) },
          { rem: lockRem, lane },
        ];
        p.lockRem = lockRem;
        break;
      }
      case 'timed': {
        p.cycle = rng.range(18, 30);
        p.duty = 0.5;
        p.activeAtArrival = true;
        p.lockRem = lockRem;
        p.phase = rng.range(0, 1);
        break;
      }
      case 'falling': {
        p.markerRem = lockRem + 160;
        p.fallStart = lockRem + 45;
        p.fallEnd = lockRem + 5;
        p.height = 34;
        break;
      }
      case 'crossing': {
        p.dirSign = rng.sign();
        p.rate = rng.range(0.22, 0.32); // yanal m / ileri m
        break;
      }
      case 'tracking':
        p.lockRem = lockRem;
        break;
      case 'oncoming':
        p.k = rng.range(0.45, 0.7);
        break;
      default:
        break;
    }
    return this.emit(spec);
  }

  logRow(o, zone, reach, blocked) {
    if (!this.recordRows) return;
    this.rows.push({ d: o, dirs: zone ? zone.dirs.map((l) => l.slice()) : [[], [], []], reach: reach.slice(), blocked });
  }

  // ---------------------------------------------------------------- ödüller

  pickPassengerVariant(scale = 1) {
    const w = { ...PASSENGER_WEIGHTS };
    w.vip *= scale;
    w.rare *= scale;
    return this.rng.weighted(w);
  }

  pickCrystalVariant(extraPrism = 1) {
    const w = { ...CRYSTAL_WEIGHTS };
    if (this.ctx.lives() >= this.ctx.maxLives()) w.life = 0;
    w.prism *= extraPrism;
    return this.rng.weighted(w);
  }

  placePassengers(lane, d, count, variant = null, extra = {}) {
    for (let i = 0; i < count; i++) {
      this.emit({ kind: 'passenger', lane, d: d + i * 3.2, variant: variant || this.pickPassengerVariant(extra.rareScale || 1), biome: this.ctx.biomeAt(d)?.id, ...extra });
    }
  }

  placeCrystals(lane, d, count, variant = null, spacing = 3.5, extra = {}) {
    for (let i = 0; i < count; i++) {
      this.emit({ kind: 'crystal', lane, d: d + i * spacing, variant: variant || this.pickCrystalVariant(extra.prismScale || 1), ...extra });
    }
  }

  /** Çapraz ray boyunca kristal dizisi. */
  placeCrossoverCrystals(zone, lane, dir, variant = null) {
    const to = targetLane(lane, dir);
    if (to < 0) return;
    for (let i = 1; i <= 4; i++) {
      const t = i / 5;
      this.emit({ kind: 'crystal', lane: to, fromLane: lane, t, d: zone.d + t * GAME.crossoverLength, variant: variant || 'score' });
    }
  }

  placeRewards(zone, blocked, o, stage, scale = 1) {
    const rng = this.rng;
    const free = ALL_LANES.filter((l) => !blocked || !blocked.includes(l));
    if (!free.length) return;
    if (rng.chance(Math.min(0.95, stage.passengerChance * scale))) {
      // Makas gerektiren şeridi tercih et
      const lane = rng.weighted(free, (l) => (this.reachable[l] ? 1 : 0.4) + (zone && l !== 1 ? 0.6 : 0));
      this.placePassengers(lane, o + 5, rng.int(1, 3));
    }
    if (rng.chance(Math.min(0.9, stage.crystalChance * scale))) {
      if (zone && rng.chance(0.4)) {
        const lanes = ALL_LANES.filter((l) => zone.dirs[l].length);
        const lane = rng.pick(lanes);
        const dir = rng.pick(zone.dirs[lane]);
        if (!blocked || !blocked.includes(targetLane(lane, dir))) {
          this.placeCrossoverCrystals(zone, lane, dir);
          return;
        }
      }
      this.placeCrystals(rng.pick(free), o + 16, rng.int(1, 3));
    }
  }

  // ---------------------------------------------------------------- beat türleri

  standardBeat(c, opts = {}) {
    const stage = opts.stage || this.ctx.stage();
    const speed = this.speedEstimate(opts.speedScale || 1);
    const react = (opts.reaction ?? stage.reaction) * speed * PACING.switchSpread;
    let type = opts.switchType || this.pickSwitchType(stage);
    if (type === 'chain') return this.chainBeat(c, stage, speed, opts);
    const s = c + react;
    const only = type === 'single' ? this.rng.pick(['L', 'R']) : null;
    const zone = this.placeSwitch(s, type, { only });
    const o = s + GAME.crossoverLength + 6;
    let blocked = null;
    if (zone && this.rng.chance(stage.obstacleChance * (opts.obstacleScale ?? 1))) {
      blocked = this.placeObstacleRow(o, zone, stage, { speed, ...opts.rowOpts });
    }
    this.placeRewards(zone, blocked, o, stage, opts.rewardScale || 1);
    return o + 5;
  }

  chainBeat(c, stage, speed, opts = {}) {
    const n = this.rng.int(2, 3);
    let s = c + stage.reaction * speed * PACING.switchSpread;
    let o = s;
    for (let i = 0; i < n; i++) {
      const zone = this.placeSwitch(s, 'double', { tag: 'chain' });
      if (zone) zone.type = 'chain';
      o = s + GAME.crossoverLength + 6;
      let blocked = null;
      if (zone && this.rng.chance(stage.obstacleChance)) blocked = this.placeObstacleRow(o, zone, stage, { speed, doubleChance: stage.doubleBlockChance * 0.6, ...opts.rowOpts });
      if (i === n - 1) this.placeRewards(zone, blocked, o, stage, 1.3);
      s = o + Math.max(40, 5 * speed);
    }
    return o + 5;
  }

  /** Sakin beat: geçiş öncesi/sonrası güvenli bölge — engel yok. */
  calmBeat(c) {
    const rng = this.rng;
    const stage = this.ctx.stage();
    const speed = this.speedEstimate();
    const s = c + Math.max(70, 13 * speed) * PACING.beatSpacing * PACING.switchSpread; // sakin beat de %35 daha uzun; işletme modunda makaslar seyrek
    let zone = null;
    if (rng.chance(0.55)) zone = this.placeSwitch(s, rng.chance(0.5) ? 'single' : 'double', { only: rng.chance(0.5) ? rng.pick(['L', 'R']) : null });
    const o = s + GAME.crossoverLength + 6;
    if (rng.chance(0.8)) this.placePassengers(rng.pick(ALL_LANES), o, rng.int(2, 3));
    if (rng.chance(0.4)) this.placeCrystals(rng.pick(ALL_LANES), o + 14, 2, 'score');
    if (zone && rng.chance(0.35)) {
      const lanes = ALL_LANES.filter((l) => zone.dirs[l].length);
      const lane = rng.pick(lanes);
      this.placeCrossoverCrystals(zone, lane, rng.pick(zone.dirs[lane]), 'score');
    }
    void stage;
    return o + 6;
  }
}

export function defaultContext() {
  return {
    speed: () => 22,
    stage: () => null,
    windowScale: () => 1,
    biomeAt: () => ({ id: 'clouds', micro: false }),
    isSafe: () => false,
    nearGate: () => false,
    planContent: () => null,
    lives: () => 3,
    maxLives: () => 5,
  };
}
