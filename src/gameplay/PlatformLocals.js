// Peron sakinleri (saf mantık, Three.js'e bağımlı değil): trene binmeyen, peronda gezinen ya da bankta oturan figürler.
// Figür = { position:{x,y,z}, rotation:{y}, visible, userData:{setPose,setRest,setFace,updateWalk,updateFace} }.
// Tüm koordinatlar durak yerel uzayındadır. Sol peron x<0, sağ peron x>0.
import { inside, PLATFORM_H } from '../interior/PlatformWalk.js';

/** Bankta koltuk başına z kaydırması (banka 1,85 m: iki koltuk), oturuş yükseklik farkı (bank minderi: H+0,4675; figür minderi 0,52) */
export const SEAT = { offsets: [-0.46, 0.46], dy: -0.0525, front: [0.85, 1.0, 0.68] };
export const LOCAL = { speed: 0.62, radius: 0.25, gap: 0.72, doorBand: 1.7, sitMin: 20, sitMax: 60, sitChance: 0.2 };

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const seatKey = (b, i) => `${Math.round(b.x * 100)}:${Math.round(b.z * 100)}:${i}`;

/** Bir bankın koltukları */
export function benchSeats(bench) {
  return SEAT.offsets.map((o, i) => ({ key: seatKey(bench, i), x: bench.x, z: bench.z + o, side: bench.side < 0 ? -1 : 1, bench, idx: i }));
}

/** from'a en yakın boş koltuk (taken: anahtar -> dolu mu). Boş yoksa null */
export function pickFreeSeat(seats, taken, from = null) {
  let best = null;
  let bd = Infinity;
  for (const s of seats) {
    if (taken(s.key)) continue;
    const d = from ? Math.hypot(from.x - s.x, from.z - s.z) : s.idx;
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

/** Koltuğun önünde (rayın tarafında) durulabilecek yürünebilir nokta; yoksa null */
export function standSpotFor(area, seat, radius = 0.25) {
  for (const f of SEAT.front) {
    const x = seat.x - seat.side * f;
    if (inside(area, x, seat.z, radius)) return { x, z: seat.z };
  }
  return null;
}

/** a -> b doğrusu boyunca yürünebilir mi (adım adım örneklenir); bands: kaçınılacak z aralıkları [{z, half}] */
export function segmentClear(area, a, b, radius = LOCAL.radius, bands = []) {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2));
  for (let i = 1; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n;
    const z = a.z + ((b.z - a.z) * i) / n;
    if (!inside(area, x, z, radius)) return false;
    for (const d of bands) if (Math.abs(z - d.z) < d.half) return false;
  }
  return true;
}

/** Gezinti hedefi: from'un aynı peron tarafında, yakın, düz yolu açık, kapı bantlarının ve diğer figürlerin dışında. Yoksa null */
export function pickWanderTarget(area, from, rng, { bands = [], others = [], maxDist = 14, tries = 10, noStand = [] } = {}) {
  const side = from.x < 0 ? -1 : 1;
  const x0 = area.platformX + 1.0;
  const x1 = area.platformX + area.width - 0.8;
  const zl = area.length / 2 - 3;
  for (let i = 0; i < tries; i++) {
    const x = side * (x0 + rng() * (x1 - x0));
    const z = Math.max(-zl, Math.min(zl, from.z + (rng() * 2 - 1) * maxDist));
    const t = { x, z };
    if (Math.hypot(x - from.x, z - from.z) < 2) continue;
    if (bands.some((d) => Math.abs(z - d.z) < d.half + 0.3)) continue;
    if (others.some((o) => Math.hypot(o.x - x, o.z - z) < 0.9)) continue;
    if (noStand.some((p) => Math.hypot(p.x - x, p.z - z) < p.r)) continue; // zıplatıcının üstünde durulmaz
    if (!inside(area, x, z, LOCAL.radius)) continue;
    if (!segmentClear(area, from, t, LOCAL.radius, bands.filter((d) => Math.abs(from.z - d.z) >= d.half))) continue;
    return t;
  }
  return null;
}

const REST = { sit: ['neutral', 'neutral', 'sleepy', 'happy'], other: ['neutral', 'neutral', 'happy', 'sleepy'] };

export class PlatformLocals {
  /** @param {{area:any, benches:any[], boards?:any[], rng?:()=>number}} o */
  constructor({ area, benches, boards = [], rng = Math.random }) {
    this.area = area;
    this.benches = benches;
    this.boards = boards;
    this.rng = rng;
    this.list = [];
    this.seats = new Map(); // koltuk anahtarı -> sahip (sakin ya da 'player')
    this.all = benches.flatMap(benchSeats);
    this.noStand = []; // durulmayacak daireler [{ x, z, r }] (zıplatıcılar); yürüyerek üstünden geçilebilir
  }

  taken = (key) => this.seats.has(key);

  /** n sakin yerleştirir; ~%55'i bankta oturur. makeFig(i) figür döndürür. */
  spawn(n, makeFig, others = []) {
    const want = Math.round(n * 0.55);
    let seated = 0;
    const usedBench = new Set();
    for (let i = 0; i < n; i++) {
      const fig = makeFig(i);
      const side = i % 2 ? 1 : -1;
      const l = { fig, side, state: 'idle', t: 1 + this.rng() * 4, seat: null, goal: null, target: null, blockT: 0, stuck: 0, faceT: this.rng() * 10 };
      let placed = false;
      if (seated < want) {
        // önce henüz kimsenin oturmadığı bank (iki tarafı dengeli), olmazsa boş bir koltuk
        const free = this.all.filter((s) => !this.taken(s.key));
        const pool = free.filter((s) => !usedBench.has(s.bench) && s.side === side);
        const alt = free.filter((s) => !usedBench.has(s.bench));
        const choices = pool.length ? pool : alt.length ? alt : [];
        if (choices.length) {
          const s = choices[Math.floor(this.rng() * choices.length)];
          usedBench.add(s.bench);
          this._sitDown(l, s);
          l.t = SEAT_T(this.rng);
          seated++;
          placed = true;
        }
      }
      if (!placed) {
        for (let k = 0; k < 20 && !placed; k++) {
          const sd = k % 2 ? -side : side;
          const x = sd * (this.area.platformX + 1.1 + this.rng() * (this.area.width - 2.2));
          const z = (this.rng() * 2 - 1) * (this.area.length / 2 - 4);
          if (!inside(this.area, x, z, LOCAL.radius)) continue;
          if (this.list.some((o) => o.state !== 'sit' && Math.hypot(o.fig.position.x - x, o.fig.position.z - z) < 1.2)) continue;
          if (others.some((o) => Math.hypot(o.x - x, o.z - z) < 1.2)) continue;
          if (this.noStand.some((p) => Math.hypot(p.x - x, p.z - z) < p.r)) continue;
          fig.position.x = x;
          fig.position.y = PLATFORM_H;
          fig.position.z = z;
          fig.rotation.y = this.rng() * Math.PI * 2;
          fig.userData.setPose?.('stand');
          l.side = x < 0 ? -1 : 1;
          placed = true;
        }
        if (!placed) continue;
      }
      this.list.push(l);
    }
    return this.list;
  }

  _sitDown(l, seat) {
    this.seats.set(seat.key, l);
    l.seat = seat;
    l.goal = null;
    l.state = 'sit';
    const f = l.fig;
    f.position.x = seat.x;
    f.position.y = PLATFORM_H + SEAT.dy;
    f.position.z = seat.z;
    f.rotation.y = (-seat.side * Math.PI) / 2;
    f.userData.setPose?.('sit');
  }

  _release(l) {
    if (l.seat && this.seats.get(l.seat.key) === l) this.seats.delete(l.seat.key);
    if (l.goal && this.seats.get(l.goal.key) === l) this.seats.delete(l.goal.key);
    l.goal = null;
  }

  // ------------------------------------------------------------ oyuncu koltuğu
  /** Oyuncunun oturabileceği, from'a en yakın boş koltuk (bank tamamen doluysa null). Gezinenin ayırttığı koltuk da doludur. */
  seatFor(bench, from) {
    return pickFreeSeat(benchSeats(bench), this.taken, from);
  }

  benchFull(bench) {
    return !this.seatFor(bench, null);
  }

  sitPlayer(seat) {
    this.releasePlayer();
    this.seats.set(seat.key, 'player');
    this.playerSeat = seat;
    // yanındaki oturanlar kısa süre gülümser
    for (const l of this.list) if (l.state === 'sit' && l.seat.bench === seat.bench) l.fig.userData.setFace?.('happy', 3.5);
  }

  releasePlayer() {
    if (this.playerSeat && this.seats.get(this.playerSeat.key) === 'player') this.seats.delete(this.playerSeat.key);
    this.playerSeat = null;
  }

  /** Oyuncunun çarpışma kutuları için yürüyen/ayakta sakinler */
  standing() {
    return this.list.filter((l) => l.state !== 'sit').map((l) => l.fig);
  }

  // ------------------------------------------------------------ güncelleme
  /** env: { bands:[{z,half}], others:[{x,z}], player:{x,z}|null, near:boolean (yüz/yürüyüş animasyonu) } */
  /** Tren kalkarken ayaktaki sakinlerin bir kısmı raya dönüp el sallar (oturanlar yerinde kalır) */
  waveGoodbye() {
    for (const l of this.list) {
      if (l.state === 'sit' || this.rng() > 0.6) continue;
      const arms = l.fig.userData.limbs?.filter((a) => a.kind === 'arm');
      if (!arms || !arms.length) continue;
      const arm = arms[Math.floor(this.rng() * arms.length)].obj;
      l.wave = { k: -this.rng() * 1.2, dur: 3 + this.rng() * 2, arm, z0: arm.rotation.z };
    }
  }

  /**
   * Trenden inen yolcu peron sakini olur. mode: 'sit' boş banka oturur (yer yoksa gezinir), 'wander' dolaşır,
   * 'rails' raylara dönüp bir süre bekler, sonra o da dolaşır. fig peron yüzeyinde, stop.group içinde olmalı.
   */
  adopt(fig, mode = 'wander') {
    const side = fig.position.x < 0 ? -1 : 1;
    const l = { fig, side, state: 'idle', t: 0, seat: null, goal: null, target: null, blockT: 0, stuck: 0, faceT: this.rng() * 10, look: fig.rotation.y };
    this.list.push(l);
    const env = { others: [], player: null };
    if (mode === 'rails') {
      l.look = (-side * Math.PI) / 2; // raylara döner
      l.t = 8 + this.rng() * 14;
    } else this._decide(l, [], env, mode === 'sit');
    return l;
  }

  tick(dt, env) {
    const bands = env.bands || [];
    for (const l of this.list) {
      const wv = l.wave;
      if (wv) {
        // durup raya döner (AI bekler), kolu kalkıp sallanır, sonra işine döner
        wv.k += dt;
        if (wv.k >= wv.dur) {
          wv.arm.rotation.z = wv.z0;
          l.wave = null;
        }
        else if (wv.k > 0) {
          const face = l.fig.position.x < 0 ? Math.PI / 2 : -Math.PI / 2;
          l.fig.rotation.y += wrap(face - l.fig.rotation.y) * Math.min(1, dt * 4);
        }
      } else this._ai(l, dt, bands, env);
      const u = l.fig.userData;
      if ((l.faceT -= dt) <= 0) {
        l.faceT = 8 + this.rng() * 14;
        const set = REST[l.state === 'sit' ? 'sit' : 'other'];
        u.setRest?.(set[Math.floor(this.rng() * set.length)]);
      }
      if (env.near) {
        u.updateWalk?.(dt);
        u.updateFace?.(dt);
        if (wv && wv.k > 0) {
          const t = wv.k;
          const e = Math.min(1, t / 0.4, (wv.dur - t) / 0.5);
          wv.arm.rotation.x += -2.7 * e; // kol yukarı
          wv.arm.rotation.z = wv.z0 + 0.45 * Math.sin(t * 9) * e; // bilekten sağa sola sallanır
        }
      }
    }
  }

  _blockers(l, env) {
    const out = [...(env.others || [])];
    if (env.player) out.push(env.player);
    for (const o of this.list) if (o !== l && o.state !== 'sit') out.push({ x: o.fig.position.x, z: o.fig.position.z });
    return out;
  }

  _ai(l, dt, bands, env) {
    const f = l.fig;
    if (l.state === 'sit') {
      if ((l.t -= dt) > 0) return;
      const spot = standSpotFor(this.area, l.seat);
      const blocked = spot && this._blockers(l, env).some((o) => Math.hypot(o.x - spot.x, o.z - spot.z) < 0.6);
      if (!spot || blocked) {
        l.t = 6;
        return;
      }
      this._release(l);
      f.position.x = spot.x;
      f.position.y = PLATFORM_H;
      f.position.z = spot.z;
      f.userData.setPose?.('stand');
      l.state = 'idle';
      l.t = 1 + this.rng() * 2;
      l.look = (-l.side * Math.PI) / 2;
      return;
    }
    if (l.state === 'idle') {
      this._turn(l, dt);
      if ((l.t -= dt) > 0) return;
      this._decide(l, bands, env);
      return;
    }
    // yürüyüş
    const tg = l.goal ? l.goal.spot : l.target;
    const dx = tg.x - f.position.x;
    const dz = tg.z - f.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.12) {
      this._arrive(l);
      return;
    }
    const ux = dx / dist;
    const uz = dz / dist;
    l.look = Math.atan2(ux, uz);
    this._turn(l, dt, 8);
    const ahead = { x: f.position.x + ux * 0.5, z: f.position.z + uz * 0.5 };
    const blockers = this._blockers(l, env);
    if (blockers.some((o) => Math.hypot(o.x - ahead.x, o.z - ahead.z) < LOCAL.gap && Math.hypot(o.x - f.position.x, o.z - f.position.z) > 0.2)) {
      if ((l.blockT += dt) > 2.2) this._giveUp(l);
      return;
    }
    l.blockT = 0;
    const step = Math.min(dist, LOCAL.speed * dt);
    const inBand = bands.some((d) => Math.abs(f.position.z - d.z) < d.half);
    const okAt = (x, z) => inside(this.area, x, z, LOCAL.radius) && (inBand || !bands.some((d) => Math.abs(z - d.z) < d.half));
    let moved = false;
    const nx = f.position.x + ux * step;
    const nz = f.position.z + uz * step;
    if (okAt(nx, nz)) {
      f.position.x = nx;
      f.position.z = nz;
      moved = true;
    } else if (okAt(nx, f.position.z)) {
      f.position.x = nx;
      moved = true;
    } else if (okAt(f.position.x, nz)) {
      f.position.z = nz;
      moved = true;
    }
    if (moved) l.stuck = 0;
    else if ((l.stuck += dt) > 1.2) this._giveUp(l);
  }

  _giveUp(l) {
    this._release(l);
    l.target = null;
    l.state = 'idle';
    l.t = 1.5 + this.rng() * 3;
    l.blockT = 0;
    l.stuck = 0;
  }

  _turn(l, dt, rate = 4) {
    if (l.look == null) return;
    const r = l.fig.rotation;
    const d = wrap(l.look - r.y);
    const s = Math.max(-rate * dt, Math.min(rate * dt, d));
    r.y += s;
  }

  _arrive(l) {
    const f = l.fig;
    if (l.goal) {
      const seat = l.goal.seat;
      const mine = this.seats.get(seat.key) === l;
      l.goal = null;
      if (mine) {
        this.seats.delete(seat.key);
        this._sitDown(l, seat);
        l.t = SEAT_T(this.rng);
        return;
      }
    }
    l.state = 'idle';
    l.target = null;
    l.t = 3 + this.rng() * 6;
    // dinlenme bakışı: rayın tarafı, sefer tablosu ya da peron boyunca
    const r = this.rng();
    const side = f.position.x < 0 ? -1 : 1;
    if (r < 0.5) l.look = (-side * Math.PI) / 2;
    else if (r < 0.8 && this.boards.length) {
      let b = this.boards[0];
      for (const c of this.boards) if (Math.hypot(c.x - f.position.x, c.z - f.position.z) < Math.hypot(b.x - f.position.x, b.z - f.position.z)) b = c;
      l.look = Math.atan2(b.x - f.position.x, b.z - f.position.z);
    } else l.look = this.rng() < 0.5 ? 0 : Math.PI;
  }

  _decide(l, bands, env, forceSit = false) {
    const f = l.fig;
    const here = { x: f.position.x, z: f.position.z };
    const others = this._blockers(l, env);
    const inBand = bands.some((d) => Math.abs(here.z - d.z) < d.half);
    // seyrek: boş bir banka oturmak
    if (!inBand && (forceSit || this.rng() < LOCAL.sitChance)) {
      const seats = this.all
        .filter((s) => !this.taken(s.key) && Math.hypot(s.x - here.x, s.z - here.z) < 18 && (s.side === (here.x < 0 ? -1 : 1)))
        .sort((a, b) => Math.hypot(a.x - here.x, a.z - here.z) - Math.hypot(b.x - here.x, b.z - here.z));
      for (const s of seats.slice(0, 3)) {
        const spot = standSpotFor(this.area, s);
        if (!spot || bands.some((d) => Math.abs(s.z - d.z) < d.half + 0.3)) continue;
        if (!segmentClear(this.area, here, spot, LOCAL.radius, bands.filter((d) => Math.abs(here.z - d.z) >= d.half))) continue;
        this.seats.set(s.key, l);
        l.goal = { seat: s, spot };
        l.state = 'walk';
        l.blockT = l.stuck = 0;
        return;
      }
    }
    const t = pickWanderTarget(this.area, here, this.rng, { bands, others, maxDist: inBand ? 6 : 14, noStand: this.noStand });
    if (t) {
      l.target = t;
      l.state = 'walk';
      l.blockT = l.stuck = 0;
    } else l.t = 2 + this.rng() * 3;
  }
}

const SEAT_T = (rng) => LOCAL.sitMin + rng() * (LOCAL.sitMax - LOCAL.sitMin);
