// DREAM DIRECTOR — koşunun akışını yöneten merkezi sistem.
// - Oynanış ve karşılaşma olaylarını mesafe ekseninde PLANLAR (desen üreticisi içerik ufkuna ulaştığında).
// - Planlanan olaylar tren başlangıç noktasına vardığında başlar, bitiş noktasında biter.
// - Atmosferik olayları zaman ekseninde tetikler.
// - Nadirlik, cooldown, tekrar önleme, biyom uyumu, oyuncu performansı ve çakışma kurallarını uygular.
import { EVENTS, RARITY } from './EventCatalog.js';
import { PACING } from '../config/difficultyConfig.js';

export const PERF_WEIGHTS = { hit: -1, fail: -0.3, perfect: 0.25, passenger: 0.08, nearMiss: 0.15, crystal: 0.05 };

/** Son 20 saniyelik performans takibi. */
export class PerformanceTracker {
  constructor(window = 20) {
    this.window = window;
    this.samples = [];
  }

  reset() {
    this.samples.length = 0;
  }

  record(type, time) {
    const w = PERF_WEIGHTS[type];
    if (w === undefined) return;
    this.samples.push({ t: time, w, type });
  }

  prune(time) {
    while (this.samples.length && this.samples[0].t < time - this.window) this.samples.shift();
  }

  /** -1 (zorlanıyor) … +1 (çok iyi) */
  index(time) {
    this.prune(time);
    let s = 0;
    for (const x of this.samples) s += x.w;
    return Math.max(-1, Math.min(1, s / 2));
  }

  count(type, time) {
    this.prune(time);
    return this.samples.filter((x) => x.type === type).length;
  }

  mood(time) {
    const idx = this.index(time);
    if (idx < -0.35 || this.count('hit', time) >= 2) return 'struggling';
    if (idx > 0.5) return 'excelling';
    return 'normal';
  }
}

/**
 * Saf seçim fonksiyonu.
 * @param {Array} candidates olay tanımları
 * @param {object} ctx { time, biome, mood, history: [{id,time}], active: Set(ids), majorActive, isMicro }
 * @param {{weighted:Function}} rng
 */
export function selectEvent(candidates, ctx, rng) {
  const lastId = ctx.history.length ? ctx.history[ctx.history.length - 1].id : null;
  const recent = new Set(ctx.history.slice(-3).map((h) => h.id));
  const pool = [];
  for (const ev of candidates) {
    if (ctx.time < (ev.minTime || 0)) continue;
    if (ev.id === lastId) continue; // aynı olay arka arkaya gelmez
    const last = [...ctx.history].reverse().find((h) => h.id === ev.id);
    if (last && ctx.time - last.time < (ev.cooldown || 0)) continue;
    if (ev.biomes && !ev.biomes.includes(ctx.biome)) continue;
    if (ev.major && ctx.majorActive) continue;
    if (ctx.active && ctx.active.has(ev.id)) continue;
    if (ev.noMicro && ctx.isMicro) continue;
    let w = RARITY[ev.rarity]?.weight ?? 1;
    if (recent.has(ev.id)) w *= 0.35;
    if (ev.perf && ev.perf[ctx.mood]) w *= ev.perf[ctx.mood];
    if (ctx.mood === 'excelling' && (ev.rarity === 'rare' || ev.rarity === 'veryRare')) w *= 1.35;
    if (ctx.boost && ctx.boost[ev.id]) w *= ctx.boost[ev.id];
    if (ctx.encounterMult && (ev.category === 'encounter' || ev.encounter)) w *= ctx.encounterMult; // Keşif Hattı: dev karşılaşmalar sık
    if (w > 0) pool.push({ ev, w });
  }
  if (!pool.length) return null;
  const picked = rng.weighted(pool, (x) => x.w);
  return picked ? picked.ev : null;
}

let uid = 1;

export class DreamDirector {
  /**
   * @param {object} o
   * @param {import('../core/EventBus.js').EventBus} o.bus
   * @param {import('../core/Random.js').Random} o.rng
   * @param {object} o.ctx  { time(), trainD(), biomeId(), isMicro(), lives(), combo(), distToGate(d), isTransitioning() }
   */
  constructor({ bus, rng, ctx, events = EVENTS }) {
    this.bus = bus;
    this.rng = rng;
    this.ctx = ctx;
    this.events = events;
    this.perf = new PerformanceTracker(20);
    this.reset();
  }

  reset() {
    this.history = []; // {id, time}
    this.planned = []; // içerik olayları (d0, d1)
    this.activeAtmo = [];
    this.nextContentD = 0;
    this.nextAtmoTime = 7;
    this.lastEventTime = 0;
    this.lastHitTime = -100;
    this.relief = 0;
    this.encountered = new Set();
    this.forceQueue = [];
    this.boost = {};
  }

  get mood() {
    return this.perf.mood(this.ctx.time());
  }

  record(type) {
    const t = this.ctx.time();
    this.perf.record(type, t);
    if (type === 'hit') {
      this.lastHitTime = t;
      this.relief = 6; // saniye
      // Bir sonraki özel olayı ertele
      this.nextContentD = Math.max(this.nextContentD, this.ctx.trainD() + 260);
    }
  }

  get recovering() {
    return this.ctx.time() - this.lastHitTime < 5;
  }

  majorActive() {
    const d = this.ctx.trainD();
    if (this.planned.some((p) => p.def.major && p.d1 > d - 10)) return true;
    return this.activeAtmo.some((a) => a.def.major);
  }

  /** Debug / test: bir olayı zorla. */
  force(id) {
    const def = this.events.find((e) => e.id === id);
    if (def) this.forceQueue.push(def);
    return !!def;
  }

  // ------------------------------------------------------------ içerik planlama (desen üreticisi çağırır)

  planContent(d, gen) {
    // Süren plan
    for (const p of this.planned) {
      if (d >= p.d0 && (p.d1 === null || d < p.d1)) {
        if (p.oneShot) {
          if (p.done) continue;
          p.done = true;
        }
        return p;
      }
    }
    if (this.ctx.isSafeAt?.(d)) return null;
    // Zorla kuyruğu (debug)
    let def = null;
    if (this.forceQueue.length) {
      def = this.forceQueue.shift();
      if (def.category === 'atmospheric') {
        this.startAtmospheric(def);
        def = null;
      }
    }
    if (!def) {
      if (d < this.nextContentD) return null;
      if (this.recovering) return null;
      const t = this.ctx.time();
      // Yoğunluk: performansa göre olay aralığı
      const mood = this.mood;
      const gapChance = (mood === 'struggling' ? 0.4 : mood === 'excelling' ? 0.7 : 0.55) * PACING.eventChance;
      if (!this.rng.chance(gapChance)) {
        this.nextContentD = d + 60;
        return null;
      }
      const cands = this.events.filter((e) => e.category === 'gameplay' || e.category === 'encounter');
      def = selectEvent(
        cands,
        {
          time: t,
          biome: this.ctx.biomeIdAt ? this.ctx.biomeIdAt(d) : this.ctx.biomeId(),
          mood,
          history: this.history,
          majorActive: this.majorActive(),
          isMicro: this.ctx.isMicroAt ? this.ctx.isMicroAt(d) : false,
          boost: this.boost,
          encounterMult: this.ctx.routeMods?.()?.encounter ?? 1,
        },
        this.rng,
      );
      if (!def) {
        this.nextContentD = d + 80;
        return null;
      }
    }
    // Biyom kapısına yetecek mesafe var mı?
    const need = (def.length || 360) + 60;
    if (this.ctx.distToGate && this.ctx.distToGate(d) < need) {
      this.nextContentD = d + 40;
      if (this.forceQueue.length === 0 && def) this.forceQueue.unshift(def);
      return null;
    }
    const p = {
      uid: uid++,
      id: def.id,
      def,
      d0: d,
      d1: def.length ? d + def.length : null,
      oneShot: !def.length,
      done: false,
      started: false,
      ended: false,
      generate: (g, c, ev) => {
        const next = def.generate(g, c, ev);
        if (ev.oneShot) ev.d1 = next;
        return next;
      },
    };
    this.planned.push(p);
    this.history.push({ id: def.id, time: this.ctx.time() });
    const t = this.ctx.time();
    // Olaylar arası boşluk
    const spacing = (this.mood === 'struggling' ? 420 : this.mood === 'excelling' ? 200 : 300) * PACING.intervalSlow;
    this.nextContentD = (p.d1 ?? d + 200) + spacing * this.rng.range(0.7, 1.3);
    this.lastEventTime = t;
    this.bus?.emit('director:planned', { id: def.id, d0: p.d0 });
    return p;
  }

  /** Warp sonrası: ileri planları iptal et. */
  clearAfter(d) {
    this.planned = this.planned.filter((p) => p.d0 < d && p.started);
    for (const p of this.planned) if (p.d1 === null || p.d1 > d) p.d1 = d;
    this.nextContentD = d + 200;
  }

  // ------------------------------------------------------------ zaman güncellemesi

  update(dt) {
    const t = this.ctx.time();
    const d = this.ctx.trainD();
    if (this.relief > 0) this.relief -= dt;

    for (const p of this.planned) {
      if (!p.started && d >= p.d0) {
        p.started = true;
        this.encountered.add(p.id);
        this.bus?.emit('event:start', { id: p.id, def: p.def, plan: p });
      }
      if (p.started && !p.ended && p.d1 !== null && d >= p.d1) {
        p.ended = true;
        this.bus?.emit('event:end', { id: p.id, def: p.def, plan: p });
      }
    }
    this.planned = this.planned.filter((p) => !p.ended || d - (p.d1 ?? d) < 50);

    // Atmosferik olaylar
    for (const a of this.activeAtmo) {
      a.left -= dt;
      if (a.left <= 0 && !a.ended) {
        a.ended = true;
        this.bus?.emit('atmo:end', { id: a.def.id, def: a.def });
      }
    }
    this.activeAtmo = this.activeAtmo.filter((a) => !a.ended);

    if (t >= this.nextAtmoTime && !this.ctx.isTransitioning()) {
      // Uzun süre sakin kalındıysa beklenmedik bir gösteri
      const calmFor = t - this.lastEventTime;
      const boost = calmFor > 25 ? { spectacle: 3, giantCreature: 2.5, collapse: 2 } : {};
      const cands = this.events.filter((e) => e.category === 'atmospheric');
      const def = selectEvent(
        cands,
        {
          time: t,
          biome: this.ctx.biomeId(),
          mood: this.mood,
          history: this.history,
          majorActive: this.majorActive(),
          boost,
        },
        this.rng,
      );
      if (def) this.startAtmospheric(def);
      this.nextAtmoTime = t + this.rng.range(11, 20);
    }
  }

  startAtmospheric(def) {
    const t = this.ctx.time();
    const a = { def, left: def.duration || 12, ended: false };
    this.activeAtmo.push(a);
    this.history.push({ id: def.id, time: t });
    this.lastEventTime = t;
    this.encountered.add(def.id);
    this.bus?.emit('atmo:start', { id: def.id, def });
  }

  /** Aktif içerik olayı (trenin bulunduğu mesafede). */
  activeAt(d) {
    return this.planned.find((p) => p.started && !p.ended && d >= p.d0 && (p.d1 === null || d < p.d1)) || null;
  }

  upcoming() {
    return this.planned.filter((p) => !p.started).map((p) => ({ id: p.id, d0: Math.round(p.d0) }));
  }
}
