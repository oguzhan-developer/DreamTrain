// YAŞAYAN YOLCULAR — yolcuların boş zaman davranışları: pencereden bakma, uyuklama,
// koridorda gezinme, satıcıya gitme ve karşılıklı sohbet. Görevli/inen/hayalet yolcular katılmaz.
// Yolcu figürleri vagon grubunun yerel uzayında (x = yanal v, z = u - vagon merkezi) hareket eder.
import * as THREE from 'three';
import { CAR } from './TrainLayout.js';
import { turnToward, faceAngle, wrapAngle as wrap } from './turn.js';

const F = CAR.floorY;
const WALK_SPEED = 0.9; // m/sn
const NEAR_PLAYER = 1.15; // oyuncu bu kadar yakınsa gezinen yolcu durur ve kenara çekilir
const THINK = 0.2; // karar aralığı (sn)
const VISIT_CHANCE = 0.15; // gezinmenin yan vagona uzanma olasılığı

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
  wake(n, then = null) {
    if (!n.act) return false;
    if (n.act.type === 'dine') return false; // yemekte: ışınlanmaz, yalnızca konuşulur
    if (n.act.type === 'wakeup') return true; // uyanıyor: tıklamalar yutulur
    if (n.act.type !== 'sleep') {
      this.endAct(n, true);
      return false;
    }
    // uyuyan yolcu: sıçramadan, başı yumuşakça dikleşerek uyanır; `then` animasyon bitince çağrılır
    const fig = n.figure;
    n.act = { type: 'wakeup', t: 0, dur: 0.62, from: fig.rotation.x, fromZ: fig.rotation.z, then };
    n.sleeping = false;
    this.ig.moodBubble(n, '👀', 0.7);
    return true;
  }

  /**
   * Gezinen yolcuya tıklanınca: ışınlanma yok, azarlanmış gibi hızlı adımlarla koltuğuna döner.
   * İşlendiyse true döner (konuşma açılmaz; oturunca normal konuşulur).
   */
  scold(n) {
    const a = n.act;
    if (!a || (a.type !== 'wander' && a.type !== 'shop') || a.phase === 'sit' || a.scolded) return !!a?.scolded;
    const ig = this.ig;
    const now = this.game.runTime || 0;
    n.scoldCount = now - (n.scoldAt ?? -999) < 60 ? (n.scoldCount || 0) + 1 : 1; // art arda azarlanma birikir
    n.scoldAt = now;
    a.scolded = true;
    a.phase = 'back';
    a.t = 0;
    const heavy = n.scoldCount >= 3;
    n.happy = Math.max(0, (n.happy ?? 1) - (heavy ? 0.12 : 0.05 * n.scoldCount)); // çok az düşer, tekrarlayınca biraz artar
    ig.moodBubble(n, heavy ? '💢' : '😳', heavy ? 1.6 : 2.5); // sık azarlananın kızgınlığı kısa sürer
    if (this._near(n, 8)) {
      this.game.sfx.voice({ pitch: (n.voicePitch || 1) * 1.1, syllables: 3 });
      ig.popup(`${n.name}: "${heavy ? 'Oturuyorum, oturuyorum!' : ['Tamam tamam, oturuyorum!', 'Pardon kaptan, hemen oturuyorum!'][Math.floor(Math.random() * 2)]}"`, 'hint');
    }
    return true;
  }

  /** İnecek yolcuları koltuklarına geri al (iniş animasyonu koltuktan başlar) */
  recallAll(list) {
    for (const n of list) this.endAct(n, true);
  }

  /** Davranışı bitir; instant: koltuğa anında dön (yan vagondaysa kendi vagonuna taşınır) */
  endAct(n, instant = false) {
    const a = n.act;
    if (!a) return;
    if (a.type === 'dine') {
      if (!instant) {
        if (n.task?.type === 'meal') return; // sipariş sürerken masadan kalkmaz
        this.sendHome(n);
        return;
      }
      this._dineRestore(n, a);
    }
    if (instant || a.type === 'sleep' || a.type === 'window' || a.type === 'chat') {
      if (a.blocker) this._layout().dyn = this._layout().dyn.filter((b) => b !== a.blocker);
      if (n.holder.parent !== n.view.group) n.view.group.add(n.holder);
      n.holder.position.set(n.seat.x, F, n.seat.z);
      n.holder.rotation.y = n.seat.facing;
      n.figure.rotation.set(0, 0, 0);
      n.figure.userData.setPose?.('sit');
      n.act = null;
      n.sleeping = false;
      if (n.moodIcon === '💤' || n.moodIcon === '💬' || n.moodIcon === '👀') {
        n.moodT = 0;
        if (!n.request) n.bubble.visible = false;
      }
      n.idleIn = 40 + Math.random() * 80;
      return;
    }
    // gezinmedeyken: koltuğa geri yürü (yan vagondaysa kapıdan geri geçer)
    a.phase = 'back';
  }

  _layout() {
    return this.ig.interior.layout;
  }

  /** Yolcuyu masaya götür: koltuğundan kalkar, yemekli vagondaki masa koltuğuna yürür ve oturur. */
  startDine(n, seat) {
    const L = this._layout();
    if (n.act) this.endAct(n, true);
    const blocker = { u0: 0, u1: 0, v0: 0, v1: 0 };
    L.dyn.push(blocker);
    n.figure.userData.setPose?.('stand');
    n.home = { view: n.view, seat: n.seat };
    seat.npc = n; // masa ayrıldı
    const tview = this.ig.interior.viewOf(seat.car);
    n.act = { type: 'dine', phase: 'stand', t: 0, u: n.view.car.uCenter + n.seat.z, v: n.seat.x, tu: seat.car.uCenter + seat.z, tseat: seat, tview, blocker, stepT: 0 };
  }

  /** Masaya oturmuş yolcu kalkıp kendi koltuğuna yürür */
  leaveTable(n) {
    const a = n.act;
    if (!a || a.type !== 'dine' || a.phase !== 'seated') return false;
    this._dineRestore(n, a, false);
    a.u = a.tu;
    a.v = a.tseat.x;
    a.t = 0;
    a.phase = 'leave';
    a.blocker = { u0: 0, u1: 0, v0: 0, v1: 0 };
    this._layout().dyn.push(a.blocker);
    n.figure.userData.setPose?.('stand');
    return true;
  }

  /** Yemek bitti / sipariş düştü: yürüyorsa geri döner, oturuyorsa kalkar */
  sendHome(n) {
    const a = n.act;
    if (!a || a.type !== 'dine') return;
    if (a.phase === 'seated') this.leaveTable(n);
    else if (a.phase !== 'back' && a.phase !== 'leave' && a.phase !== 'sit') {
      this._dineRestore(n, a, false);
      a.phase = 'back';
      a.t = 0;
    }
  }

  /** Masa koltuğunu bırak, yolcunun kendi koltuğunu geri ver */
  _dineRestore(n, a, clearHome = true) {
    if (a.tseat?.npc === n) a.tseat.npc = null;
    if (n.home) {
      n.view = n.home.view;
      n.seat = n.home.seat;
      if (clearHome) n.home = null;
    }
  }

  /** Masada oturuyor mu? */
  isSeatedAtTable(n) {
    return n.act?.type === 'dine' && n.act.phase === 'seated';
  }

  /** Gezinen yolcuların tren-u konumları (kapılar onlara da açılır) */
  walkerUs() {
    const out = [];
    for (const n of this.ig.npcs) if (n.act && n.act.u !== undefined && (n.act.phase === 'walk' || n.act.phase === 'back')) out.push(n.act.u);
    return out;
  }

  /** Şu an kendi vagonu dışında bulunan yolcunun bulunduğu vagon (harita için) */
  visitingCar(n) {
    if (!n.act || n.act.u === undefined) return null;
    const c = this._layout().nearestCar(n.act.u);
    return c !== n.view.car ? c : null;
  }

  update(dt) {
    if (this.bigEventT > 0) this.bigEventT -= dt;
    for (const n of this.ig.npcs) {
      if (n.ghost || n.leaving || n.boarding || !n.holder.visible || n.boardT > 0) continue;
      n.idleIn ??= 10 + Math.random() * 50;
      if (n.act) this._animate(n, dt);
      n.lifeT = (n.lifeT || 0) - dt;
      if (n.lifeT > 0) continue;
      n.lifeT = THINK;
      if (n.act) {
        // görev geldiyse davranışı kes (gezinen koltuğuna döner)
        if (n.request && n.act.type !== 'wakeup' && n.act.phase !== 'back' && n.act.phase !== 'sit') this.endAct(n);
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
        const L = this._layout();
        const car = n.view.car;
        let tu;
        let tx = 0;
        let visit = false;
        if (type === 'shop' && ig.vendor) {
          tu = ig.vendor.view.car.uCenter + ig.vendor.stallPos.z;
          tx = ig.vendor.stallPos.x;
        } else {
          // nadiren (~%15) komşu vagona kadar gider; aynı anda yalnızca bir yolcu
          const idx = L.cars.indexOf(car);
          const neighbors = [L.cars[idx - 1], L.cars[idx + 1]].filter((c) => c && c.type !== 'cab' && c.type !== 'boiler'); // yolcular kabine/kazan dairesine girmez
          const someoneVisiting = ig.npcs.some((m) => m.act?.visit);
          if (neighbors.length && !someoneVisiting && Math.random() < VISIT_CHANCE) {
            const nb = neighbors[Math.floor(Math.random() * neighbors.length)];
            tu = nb.uCenter + (Math.random() - 0.5) * (nb.len - 3);
            visit = true;
          } else {
            tu = THREE.MathUtils.clamp(car.uCenter + n.seat.z + (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 2.5), car.uStart + 0.9, car.uEnd - 0.9);
          }
        }
        const blocker = { u0: 0, u1: 0, v0: 0, v1: 0 };
        L.dyn.push(blocker);
        n.figure.userData.setPose?.('stand');
        n.act = { type, phase: 'stand', t: 0, u: car.uCenter + n.seat.z, v: n.seat.x, tu, tx, visit, pause: type === 'shop' ? 4 : 2 + Math.random() * 3, blocker, stepT: 0 };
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
      case 'wakeup': {
        // ease-out: baş eğimi sıfıra iner, omuzlar hafifçe sıçrar
        const k = Math.min(1, a.t / a.dur);
        const e = 1 - (1 - k) * (1 - k) * (1 - k);
        fig.rotation.x = a.from * (1 - e);
        fig.rotation.z = a.fromZ * (1 - e);
        fig.position.y = Math.sin(k * Math.PI) * 0.045;
        if (k >= 1) {
          fig.position.y = 0;
          const then = a.then;
          this.endAct(n, true);
          then?.();
        }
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
      case 'dine':
        this._walk(n, a, dt);
        break;
      default:
        break;
    }
  }

  _walk(n, a, dt) {
    if (a.phase === 'seated') return; // masada oturuyor: konum sabit
    const h = n.holder;
    const L = this._layout();
    const g = this.game;
    const pu = g.fps.pos.u;
    const pv = g.fps.pos.v;
    const seatU = n.view.car.uCenter + n.seat.z;
    const fwd = Math.cos(n.seat.facing); // koltuğun baktığı yön (tren-u)
    const legU = seatU + fwd * 0.5; // karşılıklı koltuk çiftinin arasındaki diz boşluğu
    // oyuncu yakınsa dur ve kenara çekil (körükte yalnızca bekler)
    const inGap = !L.carAt(a.u);
    let blocked = false;
    // yalnızca oyuncu gidiş yönünde (önünde) ise; arkadan yaklaşan oyuncu yürüyüşü durdurmaz
    const goal = a.phase === 'walk' ? a.tu : legU;
    const ahead = Math.sign(pu - a.u) === Math.sign(goal - a.u);
    if (ahead && Math.abs(pu - a.u) < NEAR_PLAYER && Math.abs(pv - a.v) < 0.55) {
      // oyuncunun karşı tarafına kenara çekilir; çekilince yanından geçip yoluna devam eder
      blocked = a.phase === 'walk' || a.phase === 'back';
      if (blocked && !inGap) a.v += ((pv > 0 ? -0.45 : 0.45) - a.v) * Math.min(1, dt * 5);
    }
    const step = WALK_SPEED * (a.scolded ? 2.1 : 1) * dt;
    // oyuncu yakınken koridor ortasına dönmez (kenarda kalarak geçer)
    const nearPl = Math.abs(pu - a.u) < NEAR_PLAYER + 0.6;
    const toAisle = (k) => { if (!nearPl) a.v += (0 - a.v) * Math.min(1, dt * k); };
    switch (a.phase) {
      case 'stand': // koltuktan önce öne (diz boşluğuna), sonra koridora: koltuğun içinden yana geçmez
        if (!a.outStep) {
          const d = legU - a.u;
          a.u += Math.sign(d) * Math.min(Math.abs(d), 0.9 * dt);
          if (Math.abs(d) < 0.02) a.outStep = true;
          break;
        }
        toAisle(3);
        if (Math.abs(a.v) < 0.06) {
          a.phase = 'walk';
          a.t = 0;
        }
        break;
      case 'walk': {
        if (blocked) break;
        const d = a.tu - a.u;
        a.u += Math.sign(d) * Math.min(Math.abs(d), step);
        a.dir = Math.sign(d) || 1;
        toAisle(2);
        if (Math.abs(d) < 0.03) {
          a.phase = a.type === 'dine' ? 'dsit' : 'pause';
          a.t = 0;
        }
        break;
      }
      case 'dsit': {
        // masanın önünde koridordan koltuğa kayar, koltuğun yönüne döner ve oturur
        a.v += (a.tseat.x - a.v) * Math.min(1, dt * 3);
        if (Math.abs(a.v - a.tseat.x) < 0.05 && Math.abs(wrap(h.rotation.y - a.tseat.facing)) < 0.1) {
          this._dineSit(n, a);
          return;
        }
        break;
      }
      case 'leave': {
        // masadan kalkıp koridora çıkar
        a.v += (0 - a.v) * Math.min(1, dt * 3);
        if (Math.abs(a.v) < 0.08) {
          a.phase = 'back';
          a.t = 0;
        }
        break;
      }
      case 'pause': {
        const aisle = a.type === 'shop' ? a.tx * 0.55 : 0;
        a.v += (aisle - a.v) * Math.min(1, dt * 2);
        a.look = a.type === 'shop' ? Math.sign(a.tx) || -1 : n.seat.side;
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
        const d = legU - a.u; // koltuk hizasına değil, diz boşluğuna döner
        a.u += Math.sign(d) * Math.min(Math.abs(d), step);
        a.dir = Math.sign(d) || 1;
        toAisle(2);
        if (Math.abs(d) < 0.03) {
          a.phase = 'sit';
          a.t = 0;
        }
        break;
      }
      case 'sit':
        // diz boşluğunda koltuğun önüne geç, koltuğun yönüne dön, minderin ön kenarına geri adım at, otur
        a.v += (n.seat.x - a.v) * Math.min(1, dt * 3);
        if (Math.abs(a.v - n.seat.x) < 0.05 && Math.abs(wrap(h.rotation.y - n.seat.facing)) < 0.08) {
          const edge = seatU + fwd * 0.3;
          const d = edge - a.u;
          a.u += Math.sign(d) * Math.min(Math.abs(d), 0.8 * dt);
          if (Math.abs(d) < 0.02) {
            this.endAct(n, true);
            return;
          }
        }
        break;
      default:
        break;
    }
    // figürü bulunduğu vagona taşı (dünya konumu korunur: vagon grubu değişse de tren-u aynı)
    const car = L.nearestCar(a.u);
    const view = this.ig.interior.viewOf(car);
    if (view && h.parent !== view.group) view.group.add(h);
    h.position.x = a.v;
    h.position.z = a.u - car.uCenter;
    // yön değişimleri yumuşak: en kısa yoldan, sınırlı hızla
    if (a.phase === 'walk' || a.phase === 'back') turnToward(h, faceAngle(0, a.dir || 1), dt);
    else if (a.phase === 'pause') turnToward(h, faceAngle(a.look || 1, 0), dt);
    else if (a.phase === 'sit') turnToward(h, n.seat.facing, dt);
    else if (a.phase === 'dsit') turnToward(h, a.tseat.facing, dt);
    else if (a.phase === 'leave') turnToward(h, faceAngle(-1, 0), dt); // koridora (sola) döner
    else if (a.phase === 'stand') turnToward(h, faceAngle(-Math.sign(a.v) || -1, 0), dt); // koltuktan koridora çıkarken koridora döner
    // yürürken gövde salınımı ve çok kısık ayak sesi
    const moving = (a.phase === 'walk' || a.phase === 'back') && !blocked;
    h.position.y = F + (moving ? Math.abs(Math.sin(a.t * (a.scolded ? 14 : 8))) * 0.035 : 0);
    n.figure.rotation.z = moving ? Math.sin(a.t * (a.scolded ? 14 : 8)) * 0.05 : 0;
    // azarlanan omuzlarını çöker: öne hafif eğilir
    n.figure.rotation.x += ((a.scolded && a.phase !== 'sit' ? 0.16 : 0) - n.figure.rotation.x) * Math.min(1, dt * 6);
    if (moving && (a.stepT -= dt) <= 0) {
      a.stepT = 0.5;
      if (this._near(n, 6)) g.sfx.footstep({ soft: true, alt: Math.random() < 0.5 });
    }
    // dinamik engel (tren-u): oyuncu yolcunun içinden geçemez; oyuncunun üstüne konmaz
    const nb = { u0: a.u - 0.2, u1: a.u + 0.2, v0: a.v - 0.2, v1: a.v + 0.2 };
    const overlapsPlayer = pu > nb.u0 - 0.32 && pu < nb.u1 + 0.32 && pv > nb.v0 - 0.32 && pv < nb.v1 + 0.32;
    if (!overlapsPlayer) Object.assign(a.blocker, nb);
  }

  /** Masa koltuğuna oturuldu: yolcu artık o vagonun (masa koltuğunun) yolcusu sayılır */
  _dineSit(n, a) {
    const L = this._layout();
    if (a.blocker) L.dyn = L.dyn.filter((b) => b !== a.blocker);
    a.blocker = null;
    const s = a.tseat;
    n.view = a.tview;
    n.seat = s;
    if (n.holder.parent !== a.tview.group) a.tview.group.add(n.holder);
    n.holder.position.set(s.x, F, s.z);
    n.holder.rotation.y = s.facing;
    n.figure.rotation.set(0, 0, 0);
    n.figure.userData.setPose?.('sit');
    a.u = a.tu;
    a.v = s.x;
    a.phase = 'seated';
    this.ig.onDinerSeated?.(n);
  }

  _near(n, dist) {
    const g = this.game;
    const u = n.act?.u ?? n.view.car.uCenter + n.holder.position.z;
    const v = n.act?.v ?? n.holder.position.x;
    return Math.hypot(g.fps.pos.u - u, g.fps.pos.v - v) < dist;
  }
}
