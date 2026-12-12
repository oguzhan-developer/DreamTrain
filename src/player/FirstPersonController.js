// Birinci şahıs kontrolcüsü — oyuncu trenin yerel koordinatında (u, v) yürür; kamera her karede vagonun
// dünya dönüşünden türetilir, böylece tren şerit değiştirirken veya yalpalarken oyuncu kaymaz.
import * as THREE from 'three';
import { PLAYER } from '../config/gameConfig.js';
import { fxMul } from '../business/SkillTree.js';
import { CAR } from '../interior/TrainLayout.js';
import { moveOnPlatform, PLATFORM_H } from '../interior/PlatformWalk.js';
import { hopPose, hopCover } from '../gameplay/JumpPad.js';

const _q = new THREE.Quaternion();
const _qLook = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _p = new THREE.Vector3();

export class FirstPersonController {
  constructor(camera, input) {
    this.camera = camera;
    this.input = input;
    this.reset();
    this.sensitivity = PLAYER.mouseSensitivity;
    this.invertY = false;
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.enabled = false;
    this.locked = false;
    this.onLockChange = null;
    this._onMove = (e) => {
      if (!this.locked || !this.enabled) return;
      this.mouseDX += e.movementX || 0;
      this.mouseDY += e.movementY || 0;
    };
    this._onLock = () => {
      this.locked = document.pointerLockElement === this.lockTarget;
      this.onLockChange?.(this.locked);
    };
    document.addEventListener('mousemove', this._onMove);
    document.addEventListener('pointerlockchange', this._onLock);
  }

  reset(u = 2.6, v = 0.2) {
    this.pos = { u, v };
    this.yaw = 0; // 0 = trenin önüne bakış
    this.pitch = -0.05;
    this.crouch = 0;
    this.stamina = PLAYER.stamina;
    this.fx = () => null; // Game bağlar: geliştirme ağacı etkileri (yürüme, koşma, dayanıklılık)
    this.bobT = 0;
    this.speedNow = 0;
    this.stagger = 0;
    this.push = { u: 0, v: 0 };
    this.zoom = 0; // teleskop
    this.lockedView = null; // teleskop gibi sabit bakış noktası
    this.velocity = { u: 0, v: 0 };
    this.seated = null; // { u, v, eye, standU, standV }
    this.seatBlend = 0;
    this.platform = null; // peron modu: { stop, area, pos: {x, z} } (durak grubunun yerel uzayı)
    this.trans = null; // inme/binme geçişi: { t, dur, from, hop }
    this.hopFov = 0; // peron zıplatıcısı: havadayken görüş açısı artışı
    this.hopCover = 0; // peron zıplatıcısı: trenin üstünden geçerken ekranı örten parıltı (0..1)
  }

  /** Kamera ~dur sn'de (smoothstep) yeni konuma süzülür; girdi o sürece kilitli */
  beginTransition(dur = 0.6, hop = false) {
    this.trans = { t: 0, dur, from: this.camera.position.clone(), hop };
    this.velocity = { u: 0, v: 0 };
    this.push = { u: 0, v: 0 };
  }

  /** Perona in: (x, z) durak yerel uzayında */
  enterPlatform(stop, x, z) {
    this.beginTransition();
    this.platform = { stop, area: stop.area, pos: { x, z } };
  }

  /** Trene bin: tren koordinatında (u, v) */
  leavePlatform(u, v, dur = 0.6) {
    this.beginTransition(dur);
    this.platform = null;
    this.pos.u = u;
    this.pos.v = v;
  }

  /**
   * Peron zıplatıcısı: karşı perondaki (x, z) noktasına yay çizerek sıçrar (durak yerel uzayı). Konum hemen hedefe yazılır;
   * kamera geçiş boyunca hopPose biçimiyle oraya uçar. Girdi geçiş süresince kilitli, duraklatınca animasyon da durur.
   */
  hop(x, z, dur) {
    if (!this.platform) return;
    this.beginTransition(dur, true);
    this.platform.pos.x = x;
    this.platform.pos.z = z;
  }

  /** Koltuğa otur: göz alçalır, yürüme kapanır; hareket tuşuna basınca kalkılır */
  sit(seat) {
    // ışınlanmadan: ~0,5 sn'de koltuğa iner ve koltuğun yönüne döner
    const base = this.platform ? { u: this.platform.pos.z, v: this.platform.pos.x } : this.pos; // peronda: (u, v) = (z, x)
    this.seated = { u: seat.u, v: seat.v, eye: seat.eye ?? 1.72, standU: base.u, standV: base.v, fromYaw: this.yaw, yaw: seat.yaw ?? 0, fromPitch: this.pitch };
    this.unseat = null;
    this.velocity = { u: 0, v: 0 };
  }

  stand() {
    if (!this.seated) return;
    if (this.platform) {
      this.platform.pos.z = this.seated.standU;
      this.platform.pos.x = this.seated.standV;
    } else {
      this.pos.u = this.seated.standU;
      this.pos.v = this.seated.standV;
    }
    this.unseat = this.seated; // kalkarken de yumuşakça ayağa kalkar
    this.seated = null;
  }

  requestLock(el) {
    this.lockTarget = el;
    try {
      const r = el.requestPointerLock?.();
      if (r && r.catch) r.catch(() => {});
    } catch {
      /* desteklenmiyor */
    }
  }

  exitLock() {
    if (document.pointerLockElement) document.exitPointerLock?.();
  }

  /** Koşu dayanıklılığının üst sınırı, sn (geliştirme ağacı: derin nefes) */
  staminaMax() {
    return PLAYER.stamina * fxMul(this.fx(), 'stamina');
  }

  /** Çarpışmada sendeleme */
  hitStagger(strength = 1) {
    this.stagger = Math.max(this.stagger, strength);
    this.push.u += (Math.random() < 0.5 ? -1 : 1) * 1.5 * strength;
    this.push.v += (Math.random() - 0.5) * 2 * strength;
    this.pitch += 0.25 * strength;
  }

  /**
   * @param {number} dt
   * @param {import('../interior/TrainLayout.js').TrainLayout} layout
   * @param {import('../interior/TrainInterior.js').TrainInterior} interior
   * @param {object} o { canMove, shake }
   */
  update(dt, layout, interior, o = {}) {
    // Bakış
    const k = this.sensitivity * (this.zoom > 0.5 ? 0.25 : 1);
    this.yaw -= this.mouseDX * k;
    this.pitch -= this.mouseDY * k * (this.invertY ? -1 : 1);
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch));

    // Hareket
    const inp = this.input;
    let f = 0;
    let s = 0;
    if (o.canMove !== false && !this.lockedView && !this.trans) {
      if (inp.isDown('forward')) f += 1;
      if (inp.isDown('back')) f -= 1;
      if (inp.isDown('right')) s += 1;
      if (inp.isDown('left')) s -= 1;
    }
    // oturuyorken: hareket tuşu kalkar, yoksa yerinde kalır
    if (this.seated && (f || s)) this.stand();
    if (this.seated) {
      f = 0;
      s = 0;
    }
    this.seatT = Math.max(0, Math.min(1, (this.seatT || 0) + (this.seated ? dt / 0.5 : -dt / 0.4)));
    const kk = this.seatT;
    this.seatBlend = kk * kk * (3 - 2 * kk); // yumuşak başla/bitir
    if (this.seated && kk < 1) {
      const sd = this.seated;
      const d = Math.atan2(Math.sin(sd.yaw - sd.fromYaw), Math.cos(sd.yaw - sd.fromYaw)); // en kısa yoldan dön
      this.yaw = sd.fromYaw + d * this.seatBlend;
      this.pitch = sd.fromPitch + (-0.06 - sd.fromPitch) * this.seatBlend;
    }
    if (!this.seated && kk <= 0) this.unseat = null;
    const crouching = inp.isDown('crouch');
    this.crouch += ((crouching ? 1 : 0) - this.crouch) * Math.min(1, dt * 10);
    // tükenince nefeslenene kadar (%30) koşamaz: shift basılıyken koş-yürü titremesi olmasın
    if (this.stamina <= 0.1) this.exhausted = true;
    else if (this.exhausted && this.stamina >= this.staminaMax() * 0.3) this.exhausted = false;
    const wantRun = inp.isDown('run') && f > 0 && !crouching && !this.exhausted;
    if (wantRun) this.stamina = Math.max(0, this.stamina - dt);
    else this.stamina = Math.min(this.staminaMax(), this.stamina + dt * PLAYER.staminaRegen);
    const fx = this.fx();
    let speed = crouching ? PLAYER.crouchSpeed : wantRun ? PLAYER.runSpeed * fxMul(fx, 'run') : PLAYER.walkSpeed * fxMul(fx, 'walk');
    const len = Math.hypot(f, s) || 1;
    // ileri = -z yerel = u azalır
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    // yerel ileri = (-sin, 0, -cos), sağ = (cos, 0, -sin); u = yerel z, v = yerel x
    const du = (-(f / len) * cos - (s / len) * sin) * speed;
    const dv = (-(f / len) * sin + (s / len) * cos) * speed;
    const acc = Math.min(1, dt * 12);
    this.velocity.u += (du - this.velocity.u) * acc;
    this.velocity.v += (dv - this.velocity.v) * acc;
    this.push.u *= Math.max(0, 1 - dt * 5);
    this.push.v *= Math.max(0, 1 - dt * 5);
    if (!this.seated) {
      if (this.platform) moveOnPlatform(this.platform.area, this.platform.pos, { dx: (this.velocity.v + this.push.v) * dt, dz: (this.velocity.u + this.push.u) * dt }, PLAYER.radius);
      else {
        layout.move(this.pos, (this.velocity.u + this.push.u) * dt, (this.velocity.v + this.push.v) * dt, PLAYER.radius);
        layout.rescue(this.pos, PLAYER.radius);
      }
    }
    this.speedNow = Math.hypot(this.velocity.u, this.velocity.v);

    // Kafa sallanması + tren titreşimi
    this.bobT += dt * (this.speedNow > 0.2 ? 6 + this.speedNow * 1.3 : 0);
    const bob = this.headBob === false ? 0 : this.speedNow > 0.2 ? Math.sin(this.bobT) * 0.035 * Math.min(1.5, this.speedNow / 3) : 0;
    this.stagger = Math.max(0, this.stagger - dt * 1.5);
    let eye = PLAYER.eyeHeight + (PLAYER.crouchEye - PLAYER.eyeHeight) * this.crouch - this.stagger * 0.5;
    const seatRef = this.seated || this.unseat;
    if (seatRef && this.seatBlend > 0.001) eye += ((seatRef.eye ?? 1.72) - eye) * this.seatBlend;

    if (this.lockedView) {
      // teleskop: göz noktası teleskoba bağlı (tren hareket etse de birlikte gider), yalnızca bakış döner
      _p.copy(this.lockedView.offset);
      this.lockedView.object.localToWorld(_p);
    } else {
      const base = this.platform ? { u: this.platform.pos.z, v: this.platform.pos.x } : this.pos;
      const pu = seatRef ? base.u + (seatRef.u - base.u) * this.seatBlend : base.u;
      const pv = seatRef ? base.v + (seatRef.v - base.v) * this.seatBlend : base.v;
      if (this.platform) {
        const gp = this.platform.stop.group.position;
        _p.set(gp.x + pv, PLATFORM_H + eye + bob, gp.z + pu);
      } else interior.toWorld(pu, pv, CAR.floorY + eye + bob, _p);
    }
    if (this.trans) {
      const tr = this.trans;
      tr.t += dt;
      const k = Math.min(1, tr.t / tr.dur);
      if (tr.hop) {
        // zıplama: yatayda uçlarda yavaş/ortada hızlı ilerler, dikeyde çömelme → yay → iniş yaylanması
        const h = hopPose(k);
        _p.lerpVectors(tr.from, _p, h.s);
        _p.y += h.dy;
        this.hopFov = h.fov;
        this.hopCover = this.platform ? hopCover(_p.x - this.platform.stop.group.position.x) : 0; // örtü kameranın gerçek konumundan
      } else _p.lerpVectors(tr.from, _p, k * k * (3 - 2 * k));
      if (k >= 1) this.trans = null;
    }
    if (!this.trans?.hop) {
      this.hopFov = 0;
      this.hopCover = 0;
    }
    const shake = o.shake || 0;
    _p.x += (Math.random() - 0.5) * shake * 0.08;
    _p.y += (Math.random() - 0.5) * shake * 0.08;
    this.camera.position.copy(_p);

    if (this.platform) _q.identity();
    else interior.carQuaternion(this.pos.u, _q);
    _e.set(this.pitch, this.yaw, (this.headBob === false ? 0 : Math.sin(this.bobT * 0.5) * 0.006 * Math.min(1, this.speedNow)) + this.stagger * 0.12 * Math.sin(this.stagger * 20));
    _qLook.setFromEuler(_e);
    this.camera.quaternion.copy(_q).multiply(_qLook);

    // FOV: teleskop ve koşu
    const base = this.baseFov || 74;
    const targetFov = (this.zoom > 0.5 ? 24 : wantRun ? base + 6 : base) + this.hopFov;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 8);
      this.camera.updateProjectionMatrix();
    }
  }

  /** Bakış yönü (dünya) */
  forward(out = new THREE.Vector3()) {
    return this.camera.getWorldDirection(out);
  }
}
