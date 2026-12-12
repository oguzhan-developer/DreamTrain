// Peron modu: oyuncu durakta körük kapısından perona iner, peronda gezer, banka oturur, trene geri biner.
// Mantık InteriorGame'den ayrı tutuldu; InteriorGame yalnızca update / hover / interact kancalarını çağırır.
// Peronda oyuncu koordinatı durak grubunun yerel uzayındadır (FirstPersonController.platform.pos = {x, z});
// fps.pos (u, v) ise körük kapısında bırakılır, böylece tren içi sistemler (kapılar, harita) tutarlı kalır.
import * as THREE from 'three';
import { CAR } from './TrainLayout.js';
import { DoorLocks } from './WalkerQueue.js';
import { doorPockets, nearestDoor, WALK } from './PlatformWalk.js';
import { STOP } from '../gameplay/StopSystem.js';
import { KIOSK } from '../gameplay/Kiosk.js';
import { BOOTH } from '../business/BoothRate.js';
import { JUMP, padSpots, canJump, landingSpot } from '../gameplay/JumpPad.js';
import { keyLabel } from '../input/KeyboardInput.js';

const HINT_ZONE = 0.85; // körük kapısı merkezine bu kadar yakınken iniş ipucu
const WARN_AT = 20; // kalkışa bu kadar sn kala uyarı
const FIG_HALF = 0.2; // perondaki figürün çarpışma yarı genişliği
const mmss = (x) => `${Math.floor(Math.abs(x) / 60)}:${String(Math.floor(Math.abs(x) % 60)).padStart(2, '0')}`;

const LOOK_MIN = 0.6; // kapı etkileşimi için bakışın kapı yönüyle uyumu (≈ ±53°)

export class PlatformMode {
  constructor(game, ig) {
    this.game = game;
    this.ig = ig;
    this.token = {}; // geçiş sırasında körük kapısı kilidinin sahibi
    this.reset();
  }

  reset() {
    this.hint = null; // { act: 'enter'|'board'|null, text, dim, u, side, stop }
    this.act = null; // postCamera'nın seçtiği, E'ye bağlı eylem
    this.doors = []; // peronda: [{ u, z }] (z: durak yerel uzayında)
    this.lockKey = null;
    this.left = null;
    this.hop = null; // zıplama sürüyor: { stop, to: side, x, z }
    this.jumpCool = 0;
    this._setCover(0);
    this._bird = 4;
    this._chime = 25;
    this.game.stops?.locks?.releaseOwner(this.token);
  }

  get active() {
    return !!this.game.fps.platform;
  }

  /** 'train' | 'platform' | 'transition' */
  get mode() {
    const f = this.game.fps;
    return f.trans ? 'transition' : f.platform ? 'platform' : 'train';
  }

  stopped() {
    return this.game.stops.stops.find((s) => s.state === 'stopped' && s.area) || null;
  }

  trainDoors() {
    return this.game.interior.layout.cars.slice(1).map((c) => c.uStart - CAR.gap / 2);
  }

  /** Perondaki etkileşim hedefleri (bank, sefer tablosu, bekleyen yolcular, satıcı) */
  targets() {
    const s = this.game.fps.platform?.stop;
    if (!s) return [];
    return s.group.children.filter((o) => o.userData.interact);
  }

  // ---------------------------------------------------------------- kare güncellemesi
  update(dt) {
    const g = this.game;
    const fps = g.fps;
    if (this._doorHold > 0) this._doorHold -= dt;
    if (this.jumpCool > 0) this.jumpCool -= dt;
    if (this.hop && !fps.trans) this._landed(); // zıplama bitti: iniş efekti
    // geçiş bitince kapı kilidi bırakılır
    if (this.lockKey != null && !fps.trans) {
      g.stops.locks.release(this.lockKey, this.token);
      this.lockKey = null;
    }
    const pl = fps.platform;
    if (!pl) {
      this.hop = null;
      this.left = null;
      this.hint = fps.trans ? null : this._trainHint();
      return;
    }
    const stop = pl.stop;
    // ortam sesi: uzak kuş, ara sıra istasyon anonsu
    if ((this._bird -= dt) <= 0) {
      this._bird = 6 + Math.random() * 12;
      g.sfx.birdTweet?.();
    }
    if ((this._chime -= dt) <= 0) {
      this._chime = 40 + Math.random() * 30;
      g.sfx.stationChime?.();
    }
    // güvenlik kancası: tren durakta değilken oyuncu peronda kalamaz; en yakın körük kapısının içine ışınlanır
    if (!fps.trans && (stop.state !== 'stopped' || !g.stops.stops.includes(stop))) {
      this._rescue(stop, pl);
      return;
    }
    const doors = this.trainDoors().map((u) => ({ u, z: -g.trainD + u - stop.group.position.z }));
    this.doors = doors;
    const area = doorPockets(stop.area, doors.map((d) => ({ z: d.z })));
    area.dyn = this._dyn(stop);
    pl.area = area;
    stop.player = { x: pl.pos.x, z: pl.pos.z };
    if (!fps.seated && stop.locals?.playerSeat) stop.locals.releasePlayer(); // kalkınca koltuk boşalır
    const jump = fps.trans || fps.seated ? null : this._jumpPlan();
    stop.padHot = jump ? jump.from.side : 0; // üstünde durulan ve karşıya bakılan zıplatıcı parlar
    this.hint = fps.trans || fps.seated ? null : jump ? { act: 'jump', text: `${keyLabel(g.input.bindings.jump?.[0] || 'Space')} — Karşı perona zıpla`, dim: false } : this._platformHint(area, pl);
    this._tags(stop, pl);
    // kalkış uyarısı
    const left = g.stops.departLeft(stop);
    this.left = stop.first ? null : left;
    if (left !== null && !stop.first && left < WARN_AT && !stop._warned) {
      stop._warned = true;
      g.sfx.whistle?.();
      this.ig.popup('Kalkışa 20 sn — trene dön!', 'warn');
    }
  }

  /** Bekleyen yolcuların (ve satıcının) başında ad/ikon balonu: yalnızca yakındayken (≤ 9 m) görünür */
  _tags(stop, pl) {
    for (const w of stop.waiting) this._tag(w, pl);
    if (stop.kiosk) this._tag(stop.kiosk.entry, pl); // büfedeki satıcı Nuri
  }

  _tag(w, pl) {
    if (!w.tag && w.fig.visible) {
      const label = w.vendor ? '🛒 Satıcı Nuri' : w.clerk ? '🎫 Gişe Memuru' : `${w.variant === 'vip' ? '★' : w.variant === 'biome' ? '✦' : '•'} ${w.name || 'Yolcu'}`;
      const c = document.createElement('canvas');
      c.width = 320;
      c.height = 64;
      const x = c.getContext('2d');
      x.fillStyle = 'rgba(30,20,44,0.78)';
      x.beginPath();
      x.roundRect(4, 4, 312, 56, 18);
      x.fill();
      x.font = 'bold 30px sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = '#fff3d6';
      x.fillText(label, 160, 34, 296);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      w.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      w.tag.scale.set(1.25, 0.25, 1);
      w.tag.position.y = 2.05;
      w.fig.add(w.tag);
    }
    if (w.tag) w.tag.visible = w.fig.visible && Math.hypot(w.fig.position.x - pl.pos.x, w.fig.position.z - pl.pos.z) < 9;
  }

  /** Oyuncunun büfe satıcısının servis camına uzaklığı (durak yerel koordinatında); bu durakta değilse 99 */
  vendorDist(v) {
    const pl = this.game.fps.platform;
    if (pl && pl.stop.booth?.clerk === v) return Math.hypot(pl.pos.x - v.window.x, pl.pos.z - v.window.z); // gişe memuru
    if (!pl || pl.stop.kiosk?.vendor !== v) return 99;
    return Math.hypot(pl.pos.x - v.window.x, pl.pos.z - v.window.z);
  }

  /** Satıcıyla konuşulabilir mi: peronda, ayakta ve servis camının önünde (≤ 1,6 m) */
  vendorReach(v) {
    return !this.game.fps.seated && this.vendorDist(v) <= (v.clerk ? BOOTH.reach : KIOSK.reach);
  }

  _dyn(stop) {
    const out = [];
    for (const w of stop.waiting) if (w.fig.visible) out.push(box(w.fig.position));
    for (const w of stop.walkers) if (w.fig.visible) out.push(box(w.fig.position));
    if (stop.locals) for (const f of stop.locals.standing()) if (f.visible) out.push(box(f.position)); // peron sakinleri (oturanlar bankın kutusunda)
    return out;
  }

  _trainHint() {
    const g = this.game;
    const fps = g.fps;
    const ig = this.ig;
    if (fps.seated || ig.telescope || ig.dialog || g.deadTimer >= 0) return null;
    let door = null;
    for (const u of this.trainDoors()) if (Math.abs(fps.pos.u - u) < HINT_ZONE) door = u;
    if (door == null) return null;
    const stop = this.stopped();
    if (!stop) return null;
    if (g.stops.locks.busyFor(DoorLocks.key(door), this.token)) return null;
    // yalnız yan kapıya bakarken: bakış yana dönük olmalı (koridor boyunca ya da başka yere bakarken tıklama perona indirmez)
    const look = -Math.sin(fps.yaw);
    if (Math.abs(look) < LOOK_MIN) return null;
    const side = look > 0 ? 1 : -1;
    return { act: 'enter', text: 'E — Perona in', dim: false, u: door, side, stop };
  }

  _platformHint(area, pl) {
    const d = nearestDoor(area, pl.pos, WALK.doorReach);
    if (!d) return null;
    const door = this.doors.find((x) => x.z === d.z);
    if (!door) return null;
    if (this.game.stops.locks.busyFor(DoorLocks.key(door.u), this.token)) return null;
    // yalnız trene (kapıya) bakarken
    if (-Math.sin(this.game.fps.yaw) * -Math.sign(pl.pos.x || d.side) < LOOK_MIN) return null;
    return { act: 'board', text: 'E — Trene bin', dim: false, u: door.u, side: d.side };
  }

  // ---------------------------------------------------------------- zıplatıcı
  /** Zıplama şimdi yapılabilir mi? { from, to } ya da null (koşulların hepsi burada; Boşluk tuşu bunu yeniden hesaplar) */
  _jumpPlan() {
    const g = this.game;
    const fps = g.fps;
    const pl = fps.platform;
    if (!pl) return null;
    const busy = !!fps.trans || !!fps.seated || !!this.ig.dialog || !!this.ig.telescope || g.deadTimer >= 0 || this.jumpCool > 0 || pl.stop.state !== 'stopped' || !g.stops.stops.includes(pl.stop);
    return canJump({ pads: padSpots(STOP.platformX), pos: pl.pos, yaw: fps.yaw, busy });
  }

  /** Boşluk: zıplatıcının üstünde karşı perona bakarken trenin üstünden karşı perona sıçrar. true: zıpladı */
  jump() {
    const plan = this._jumpPlan();
    if (!plan) return false;
    const g = this.game;
    const fps = g.fps;
    const pl = fps.platform;
    const stop = pl.stop;
    const at = landingSpot(pl.area, plan.to, pl.area?.dyn || []);
    const from = { x: pl.pos.x, z: pl.pos.z };
    fps.hop(at.x, at.z, JUMP.dur);
    stop.player = { x: at.x, z: at.z };
    stop.padHot = 0;
    this.hop = { stop, side: plan.to.side, x: at.x, z: at.z };
    this.hint = null;
    stop.pads?.flare(plan.from.side);
    g.sfx.spring?.();
    g.sfx.whoosh?.();
    this._burst(stop, from, 0x9fe0ff);
    return true;
  }

  _landed() {
    const h = this.hop;
    this.hop = null;
    this.jumpCool = JUMP.cool;
    const g = this.game;
    if (!g.fps.platform || g.fps.platform.stop !== h.stop) return;
    h.stop.pads?.flare(h.side);
    g.sfx.sparkle?.();
    g.sfx.footstep?.({ run: true });
    this._burst(h.stop, h, 0xffd36b);
  }

  /** Zıplatıcıdan yukarı parlak parçacıklar (durak yerel x, z) */
  _burst(stop, p, color) {
    const gp = stop.group.position;
    this.game.particles?.glow?.emit({ x: gp.x + p.x, y: gp.y + 1.0, z: gp.z + p.z, count: 22, speed: 2.2, dir: [0, 2.2, 0], spread: [0.45, 0.1, 0.45], color, color2: 0xffffff, life: 0.8, size: 0.1, gravity: -0.6 });
  }

  /** Kamera bu karede yerleşince: trenin üstünden geçerken ekranı örten rüya parıltısı (kameranın gerçek konumundan) */
  postCamera() {
    this._setCover(this.game.fps.hopCover || 0);
  }

  _setCover(v) {
    if (!this.coverEl) {
      if (!v || typeof document === 'undefined') return;
      const el = document.createElement('div');
      // menülerin (z 30) altında, HUD'un (z 10) üstünde: duraklatınca menü örtünün üstünde kalır
      el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:20;opacity:0;display:none;background:radial-gradient(circle at 50% 50%,#ffffff 0%,#f6f9ff 38%,#d8e9ff 72%,#b4cfff 100%);';
      document.body.appendChild(el);
      this.coverEl = el;
    }
    const el = this.coverEl;
    if (v <= 0.001) {
      if (el.style.display !== 'none') el.style.display = 'none';
      return;
    }
    el.style.display = 'block';
    el.style.opacity = String(Math.min(1, v));
  }

  /** Yan kapı yalnızca oyuncu E ile inip binerken açılır, geçişten kısa süre sonra kendiliğinden kapanır */
  openDoorZs(out) {
    if (this._doorHold > 0 && this._doorU != null) out.push(-this.game.trainD + this._doorU);
  }

  // ---------------------------------------------------------------- geçişler
  enter(h) {
    const g = this.game;
    const fps = g.fps;
    const stop = h.stop;
    this.ig.closeDialog();
    this._lock(h.u);
    const z = -g.trainD + h.u - stop.group.position.z;
    const x = h.side * (STOP.platformX + 0.9);
    fps.pos.u = h.u;
    fps.pos.v = 0;
    fps.enterPlatform(stop, x, z);
    stop.kiosk?.redraw(); // yazı tipleri yüklendikten sonra fiyat tabelası yeniden çizilir
    stop.player = { x, z };
    g.sfx.door?.({ open: true });
    this._doorU = h.u;
    this._doorHold = DOOR_HOLD;
    this.hint = null;
  }

  board(h, { fade = false } = {}) {
    const g = this.game;
    const fps = g.fps;
    const pl = fps.platform;
    if (!pl) return;
    if (fps.seated) fps.stand();
    pl.stop?.locals?.releasePlayer();
    this._lock(h.u);
    if (pl.stop) {
      pl.stop.player = null;
      pl.stop.padHot = 0;
    }
    this.hop = null;
    fps.leavePlatform(h.u, 0, fade ? 0.05 : 0.6);
    g.sfx.door?.({ open: true });
    this._doorU = h.u;
    this._doorHold = DOOR_HOLD;
    this.hint = null;
    if (fade) this._fade();
  }

  _lock(u) {
    this.lockKey = DoorLocks.key(u);
    this.game.stops.locks.tryAcquire(this.lockKey, this.token);
  }

  /** Beklenmedik: tren durakta değil ama oyuncu peronda — kısa kararmayla en yakın kapıya ışınla */
  _rescue(stop, pl) {
    const g = this.game;
    const wz = stop.group.position.z + pl.pos.z; // oyuncunun dünya z'si
    let best = null;
    for (const u of this.trainDoors()) {
      const d = Math.abs(-g.trainD + u - wz);
      if (!best || d < best.d) best = { u, d };
    }
    best ??= { u: g.interior.layout.cars[0].uCenter };
    this.board({ u: best.u }, { fade: true });
    this.ig.popup('Tren hareket etti — kapıya ışınlandın', 'warn');
  }

  _fade() {
    if (!this.fadeEl) {
      const el = document.createElement('div');
      el.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:60;';
      document.body.appendChild(el);
      this.fadeEl = el;
    }
    const el = this.fadeEl;
    el.style.transition = 'none';
    el.style.opacity = '1';
    void el.offsetWidth;
    setTimeout(() => {
      el.style.transition = 'opacity .5s ease';
      el.style.opacity = '0';
    }, 140);
  }

  // ---------------------------------------------------------------- etkileşim
  /** E / sol tık. true: tüketildi. hv: bakılan etkileşim hedefi (ya da null) */
  interact(hv) {
    const g = this.game;
    const fps = g.fps;
    if (fps.trans) return true; // geçişte girdi kilitli
    if (fps.platform) {
      const k = hv?.info.kind;
      if (fps.seated && !hv) {
        fps.stand();
        return true;
      }
      if (k === 'platformBench') {
        if (!fps.seated) {
          // koltuk bazlı: oyuncunun durduğu yere en yakın BOŞ koltuk; dolu koltuğa oturulmaz
          const lc = fps.platform.stop.locals;
          const b = hv.info.seat;
          const seat = lc ? lc.seatFor(b, fps.platform.pos) : { x: b.x, z: b.z, side: b.side };
          if (!seat) return true; // bank dolu
          lc?.sitPlayer(seat);
          fps.sit({ u: seat.z, v: seat.x, eye: 1.45, yaw: (seat.side * Math.PI) / 2 });
        }
        g.sfx.ui({ kind: 'click' });
        return true;
      }
      if (k === 'platformBoard') {
        return true;
      }
      if (k === 'platformWater') {
        this.ig.useFountain(); // çeşme: eldeki boş bidonu doldurur (bidon yoksa bir şey olmaz)
        return true;
      }
      if (k === 'platformNpc') return true; // ilk sürümde diyalog yok; yalnızca ad etiketi
      if (k === 'booth') {
        if (this.vendorReach(hv.info.c)) this.ig._talkToClerk(hv.info.c); // gişe: koçan teslimi
        return true;
      }
      if (k === 'vendor') {
        if (this.vendorReach(hv.info.v)) this.ig._talkToVendor(hv.info.v); // büfe menüsü (fiyatsız; fiyatlar tabelada)
        return true;
      }
      if (!hv && this.act?.act === 'board') {
        this.board(this.act);
        return true;
      }
      return false;
    }
    if (!hv && this.act?.act === 'enter') {
      this.enter(this.act);
      return true;
    }
    return false;
  }

  /** Bu banktaki tüm koltuklar dolu mu (oturan sakinler, yürüyüp ayırtanlar, oyuncu) */
  benchFull(bench) {
    return !!this.game.fps.platform?.stop.locals?.benchFull(bench);
  }

  /** HUD rozeti: peron modunda sol üstte */
  badge() {
    if (!this.game.fps.platform) return null;
    const l = this.left;
    if (l === null) return null; // kalkış saati yoksa rozet gösterilmez
    if (l < 0) return { text: `🚉 Peron — gecikme ${mmss(l)}`, urgent: true };
    return { text: l < WARN_AT ? `🚉 Kalkışa ${Math.ceil(l)} sn — trene dön!` : `🚉 Peron — kalkışa ${mmss(l)}`, urgent: l < WARN_AT };
  }
}

const DOOR_HOLD = 1.2; // geçiş (0,6 sn) + kapanmadan önce kısa bekleme

function box(p) {
  return { x0: p.x - FIG_HALF, x1: p.x + FIG_HALF, z0: p.z - FIG_HALF, z1: p.z + FIG_HALF };
}
