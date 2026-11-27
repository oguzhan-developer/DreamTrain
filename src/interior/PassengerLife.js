// YAŞAYAN YOLCULAR — yolcuların boş zaman davranışları: pencereden bakma, uyuklama,
// koridorda gezinme, satıcıya gitme ve karşılıklı sohbet. Görevli/inen/hayalet yolcular katılmaz.
// Yolcu figürleri vagon grubunun yerel uzayında (x = yanal v, z = u - vagon merkezi) hareket eder.
import * as THREE from 'three';
import { CAR } from './TrainLayout.js';

const F = CAR.floorY;
const WALK_SPEED = 0.9; // m/sn
const NEAR_PLAYER = 1.15; // oyuncu bu kadar yakınsa gezinen yolcu durur ve kenara çekilir
const THINK = 0.2; // karar aralığı (sn)

/** Ağırlıklı seçim: [[değer, ağırlık], ...] */
export function weightedPick(items, r = Math.random()) {
  const total = items.reduce((s, x) => s + x[1], 0);
  if (total <= 0) return null;
  let k = r * total;
  for (const [v, w] of items) if ((k -= w) <= 0) return v;
  return items[items.length - 1][0];
}

/** Ayakta (gezinen/alışveriş yapan) yolcu sınırı: vagon başına 2, toplam yolcuların ~%20'si (en az 1) */
export function canStand(npcs, car) {
  const standing = npcs.filter((n) => n.act && (n.act.type === 'wander' || n.act.type === 'shop'));
  const inCar = standing.filter((n) => n.view.car === car).length;
  return inCar < 2 && standing.length < Math.max(1, Math.ceil(npcs.length * 0.2));
}

/** Figür y=0 iken +z'ye bakar (yüz aksesuarları +z'de); yerel (dx, dz) yönüne bakan y açısı */
const faceAngle = (dx, dz) => Math.atan2(dx, dz);
/** Açıyı [-π, π] aralığına sar */
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class PassengerLife {
  constructor(ig) {
    this.ig = ig;
    this.bigEventT = 0;
  }

  get game() {
    return this.ig.game;
  }

  reset() {
    this.bigEventT = 0;
  }

  /** Dış dünyada büyük bir olay: yolcular pencereye koşar */
  onBigEvent(secs = 20) {
    this.bigEventT = secs;
  }

  /** Yolcunun konuşmaya geldiğinde uyanması vb. — uyuyorsa true döner */
  wake(n) {
    if (!n.act) return false;
    const wasSleeping = n.act.type === 'sleep';
    this.endAct(n, true);
    return wasSleeping;
  }

  /** İnecek yolcuları koltuklarına geri al (iniş animasyonu koltuktan başlar) */
  recallAll(list) {
    for (const n of list) this.endAct(n, true);
  }

  /** Davranışı bitir; instant: koltuğa anında dön */
  endAct(n, instant = false) {
    const a = n.act;
    if (!a) return;
    if (a.blocker) n.view.car.blockers = n.view.car.blockers.filter((b) => b !== a.blocker);
    if (instant || a.type === 'sleep' || a.type === 'window' || a.type === 'chat') {
      n.holder.position.set(n.seat.x, F, n.seat.z);
      n.holder.rotation.y = n.seat.facing;
      n.figure.rotation.set(0, 0, 0);
      n.act = null;
      n.sleeping = false;
      if (n.moodIcon === '💤' || n.moodIcon === '💬' || n.moodIcon === '👀') {
        n.moodT = 0;
        if (!n.request) n.bubble.visible = false;
      }
      n.idleIn = 40 + Math.random() * 80;
      return;
    }
    // gezinmedeyken: koltuğa geri yürü
    a.phase = 'back';
  }

  update(dt) {
    if (this.bigEventT > 0) this.bigEventT -= dt;
    for (const n of this.ig.npcs) {
      if (n.ghost || n.leaving || !n.holder.visible || n.boardT > 0) continue;
      n.idleIn ??= 10 + Math.random() * 50;
      if (n.act) this._animate(n, dt);
      n.lifeT = (n.lifeT || 0) - dt;
      if (n.lifeT > 0) continue;
      n.lifeT = THINK;
      if (n.act) {
        // görev geldiyse davranışı kes (gezinen koltuğuna döner)
        if (n.request && n.act.phase !== 'back' && n.act.phase !== 'sit') this.endAct(n);
        continue;
      }
      if (n.request || n.dialogOpen) continue;
      n.idleIn -= THINK;
      if (n.idleIn > 0 && !(this.bigEventT > 0 && Math.random() < 0.004)) continue; // büyük olayda bazıları erkenden pencereye koşar
      this._choose(n);
    }
  }

  _choose(n) {
    const ig = this.ig;
    const vendorHere = ig.vendor && ig.vendor.view === n.view;
    const partner = this._partner(n);
    const standOk = canStand(ig.npcs, n.view.car);
    const big = this.bigEventT > 0;
    const type = weightedPick([
      ['window', big ? 5 : 2],
      ['sleep', big ? 0.5 : 2.5],
      ['wander', standOk ? 2 : 0],
      ['shop', standOk && vendorHere ? 4 : 0],
      ['chat', partner ? 2.5 : 0],
      ['sit', 2],
    ]);
    n.idleIn = 40 + Math.random() * 80;
    if (!type || type === 'sit') return;
    this._start(n, type, partner);
  }

  /** Aynı vagonda karşısında oturan (yüz yüze) ve boşta olan yolcu */
  _partner(n) {
    return this.ig.npcs.find((m) => m !== n && !m.ghost && !m.act && !m.request && !m.leaving && m.view === n.view && m.seat.side === n.seat.side && Math.abs(Math.abs(m.seat.z - n.seat.z) - 1) < 0.15) || null;
  }

  _start(n, type, partner) {
    const ig = this.ig;
    const len = n.view.car.len;
    switch (type) {
      case 'window':
        n.act = { type, t: 0, dur: 6 + Math.random() * 5 };
        if (this.bigEventT > 0) {
          ig.moodBubble(n, '👀', 5);
          if (Math.random() < 0.35) ig.popup(`${n.name}: "${['Şuna bakın!', 'Aman Tanrım, gördünüz mü?', 'İnanılmaz!'][Math.floor(Math.random() * 3)]}"`, 'hint');
        }
        break;
      case 'sleep':
        n.act = { type, t: 0, dur: 20 + Math.random() * 25 };
        n.sleeping = true;
        ig.moodBubble(n, '💤', n.act.dur);
        break;
      case 'chat':
        n.act = { type, t: 0, dur: 6 + Math.random() * 5, partner };
        partner.act = { type, t: 0, dur: n.act.dur, partner: n, follower: true };
        ig.moodBubble(n, '💬', 2.5);
        break;
      case 'wander':
      case 'shop': {
        let tz;
        let tx = 0;
        if (type === 'shop' && ig.vendor) {
          tz = ig.vendor.stallPos.z;
          tx = ig.vendor.stallPos.x;
        } else {
          tz = THREE.MathUtils.clamp(n.seat.z + (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 2.5), -len / 2 + 0.9, len / 2 - 0.9);
        }
        const blocker = { u0: 0, u1: 0, v0: 0, v1: 0 };
        n.view.car.blockers.push(blocker);
        n.act = { type, phase: 'stand', t: 0, x: n.seat.x, z: n.seat.z, tz, tx, pause: type === 'shop' ? 4 : 2 + Math.random() * 3, blocker, stepT: 0 };
        break;
      }
      default:
        break;
    }
  }

  _animate(n, dt) {
    const a = n.act;
    a.t += dt;
    const g = this.game;
    const fig = n.figure;
    const lerp = (x, y, k) => x + (y - x) * Math.min(1, k);
    switch (a.type) {
      case 'window': {
        // pencereye dönüp hafifçe öne eğilir
        const want = wrap(faceAngle(n.seat.side, 0) - n.seat.facing);
        fig.rotation.y = lerp(fig.rotation.y, want * 0.7, dt * 3);
        fig.rotation.x = lerp(fig.rotation.x, 0.08, dt * 3);
        if (a.t > a.dur) this.endAct(n);
        break;
      }
      case 'sleep':
        fig.rotation.x = lerp(fig.rotation.x, 0.38, dt * 1.5); // baş öne düşer
        fig.rotation.z = Math.sin(a.t * 0.8) * 0.03;
        if (a.t > a.dur) this.endAct(n);
        break;
      case 'chat': {
        const p = a.partner;
        const want = wrap(faceAngle(0, p.seat.z - n.seat.z) - n.seat.facing);
        fig.rotation.y = lerp(fig.rotation.y, want * 0.5, dt * 3);
        fig.rotation.z = Math.sin(a.t * 5 + (a.follower ? 1.5 : 0)) * 0.03;
        // sırayla konuşurlar
        const turn = Math.floor(a.t / 1.6) % 2 === (a.follower ? 1 : 0);
        if (turn && !(n.moodT > 0)) {
          this.ig.moodBubble(n, '💬', 1.4);
          if (this._near(n, 6)) g.sfx.voice({ pitch: n.voicePitch || 1, syllables: 3 });
          if (!a.follower && (g.run.stopsMissed || 0) >= 2 && Math.random() < 0.08 && this._near(n, 5)) this.ig.popup(`${n.name}: "${['Bu tren hiç durmuyor mu?', 'Yine durağı kaçırdı…', 'Ben inebilecek miyim acaba?'][Math.floor(Math.random() * 3)]}"`, 'hint');
        }
        if (a.t > a.dur || !p.act || p.request) {
          this.endAct(n);
          if (p.act?.type === 'chat') this.endAct(p);
        }
        break;
      }
      case 'wander':
      case 'shop':
        this._walk(n, a, dt);
        break;
      default:
        break;
    }
  }

  _walk(n, a, dt) {
    const h = n.holder;
    const car = n.view.car;
    const g = this.game;
    // oyuncu yakınsa dur ve kenara çekil
    const pl = this._playerLocal(n);
    let blocked = false;
    if (pl && Math.abs(pl.z - h.position.z) < NEAR_PLAYER && Math.abs(pl.x - h.position.x) < 0.8) {
      blocked = a.phase === 'walk' || a.phase === 'back';
      const side = pl.x > 0 ? -0.42 : 0.42;
      if (blocked) h.position.x += (side - h.position.x) * Math.min(1, dt * 4);
    }
    const aisle = a.type === 'shop' && a.phase === 'pause' ? a.tx * 0.55 : 0;
    const step = WALK_SPEED * dt;
    switch (a.phase) {
      case 'stand': // koltuktan koridora
        h.position.x += (0 - h.position.x) * Math.min(1, dt * 3);
        if (Math.abs(h.position.x) < 0.06) {
          a.phase = 'walk';
          a.t = 0;
        }
        break;
      case 'walk': {
        if (blocked) break;
        const d = a.tz - h.position.z;
        h.rotation.y = faceAngle(0, Math.sign(d) || 1);
        h.position.z += Math.sign(d) * Math.min(Math.abs(d), step);
        h.position.x += (0 - h.position.x) * Math.min(1, dt * 2);
        if (Math.abs(d) < 0.03) {
          a.phase = 'pause';
          a.t = 0;
        }
        break;
      }
      case 'pause': {
        // pencereye/rafa ya da satıcıya bakar
        const lookX = a.type === 'shop' ? Math.sign(a.tx) || -1 : n.seat.side;
        h.rotation.y = faceAngle(lookX, 0);
        h.position.x += (aisle - h.position.x) * Math.min(1, dt * 2);
        if (a.type === 'shop' && a.t > 0.5 && !a.talked && this._near(n, 7)) {
          a.talked = true;
          g.sfx.voice({ pitch: n.voicePitch || 1, syllables: 5 });
          this.ig.moodBubble(n, '🛍', 3);
        }
        if (a.t > a.pause) {
          a.phase = 'back';
          a.t = 0;
        }
        break;
      }
      case 'back': {
        if (blocked) break;
        const d = n.seat.z - h.position.z;
        h.rotation.y = faceAngle(0, Math.sign(d) || 1);
        h.position.z += Math.sign(d) * Math.min(Math.abs(d), step);
        h.position.x += (0 - h.position.x) * Math.min(1, dt * 2);
        if (Math.abs(d) < 0.03) {
          a.phase = 'sit';
          a.t = 0;
        }
        break;
      }
      case 'sit':
        h.position.x += (n.seat.x - h.position.x) * Math.min(1, dt * 3);
        h.rotation.y = n.seat.facing;
        if (Math.abs(h.position.x - n.seat.x) < 0.05) {
          this.endAct(n, true);
          return;
        }
        break;
      default:
        break;
    }
    // yürürken gövde salınımı ve çok kısık ayak sesi
    const moving = (a.phase === 'walk' || a.phase === 'back') && !blocked;
    h.position.y = F + (moving ? Math.abs(Math.sin(a.t * 8)) * 0.035 : 0);
    n.figure.rotation.z = moving ? Math.sin(a.t * 8) * 0.05 : 0;
    if (moving && (a.stepT -= dt) <= 0) {
      a.stepT = 0.5;
      if (this._near(n, 6)) g.sfx.footstep({ soft: true, alt: Math.random() < 0.5 });
    }
    // dinamik engel: oyuncu yolcunun içinden geçemez (oyuncunun üstüne konmaz)
    const lu = h.position.z + car.len / 2;
    const nb = { u0: lu - 0.2, u1: lu + 0.2, v0: h.position.x - 0.2, v1: h.position.x + 0.2 };
    const overlapsPlayer = pl && pl.z + car.len / 2 > nb.u0 - 0.32 && pl.z + car.len / 2 < nb.u1 + 0.32 && pl.x > nb.v0 - 0.32 && pl.x < nb.v1 + 0.32;
    if (!overlapsPlayer) Object.assign(a.blocker, nb);
  }

  /** Oyuncu bu yolcunun vagonundaysa, vagonun yerel koordinatında konumu */
  _playerLocal(n) {
    const g = this.game;
    const car = n.view.car;
    const u = g.fps.pos.u;
    if (u < car.uStart - 0.5 || u > car.uEnd + 0.5) return null;
    return { x: g.fps.pos.v, z: u - car.uCenter };
  }

  _near(n, dist) {
    const pl = this._playerLocal(n);
    if (!pl) return false;
    return Math.hypot(pl.x - n.holder.position.x, pl.z - n.holder.position.z) < dist;
  }
}
