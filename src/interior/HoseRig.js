// Su borusu: oyun içi denetleyici ve görünüm. Durum makinesi WaterHose.js'te (saf); burada etkileşim, boru çizimi, su akışı,
// ücret, ses ve kalkış güvenliği var. InteriorGame bu sınıfa yönlendirir (ig.hoseRig), durum ig.hose'ta tutulur (HUD/hata ayıklama).
//
// Boru görünümü dünya uzayında, her kare yerinde güncellenen bir tüp: takılı uçtan (musluk ya da vagonun su alma ağzı)
// peron zeminine iner, zeminde öbür uca uzanır ve oraya (öbür ağız ya da oyuncunun eli) çıkar. Takılı uçlarda pirinç rakor modeli.
import * as THREE from 'three';
import { modelProp } from './CarBuilder.js';
import { PLATFORM_H } from './PlatformWalk.js';
import { STOP } from '../gameplay/StopSystem.js';
import { WATER } from '../business/OperatingCosts.js';
import { fxMul, fxAdd } from '../business/SkillTree.js';
import { HOSE, newHose, takeHose, pickEnd, departHose, attachValve, attachInlet, detachValve, detachInlet, returnHose, heldTypeOf, flowing, fillStep, hoseCost, leash, WATER_UNIT_PRICE } from './WaterHose.js';

const SEG = 72; // boru boyunca örnek
const RAD = 8; // kesit köşesi
const R = 0.033; // boru yarıçapı (kangal modeliyle aynı)
const CPL = 1.6; // boru_ucu rakoru bu ölçekle: sapı kalın boruya oturur
const TAIL = 0.135 * CPL; // rakor ağzından boru çıkışına
const SURFACE = PLATFORM_H + 0.016; // peron taşlarının en yüksek yüzeyi (döşeme kabartmaları ≈ 0,913)
const GROUND = SURFACE + R;
const HANG_Y = R + 0.006; // vagonda sarkan boru vagon ile peron arasındaki boşlukta yere (y = 0) değer

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _down = new THREE.Vector3(0, -1, 0);

/** Yerinde güncellenen tüp: points (Vector3 dizisi, dünya) boyunca SEG örnek, RAD köşe */
class Tube {
  constructor(material) {
    const n = (SEG + 1) * (RAD + 1);
    this.pos = new Float32Array(n * 3);
    this.nor = new Float32Array(n * 3);
    const idx = [];
    for (let i = 0; i < SEG; i++)
      for (let j = 0; j < RAD; j++) {
        const a = i * (RAD + 1) + j;
        const b = a + RAD + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(idx);
    this.geo = geo;
    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.visible = false;
    this.curve = new THREE.CatmullRomCurve3([], false, 'centripetal');
    this.samples = Array.from({ length: SEG + 1 }, () => new THREE.Vector3());
    this.tan = Array.from({ length: SEG + 1 }, () => new THREE.Vector3());
    this.n = new THREE.Vector3();
    this.bn = new THREE.Vector3();
  }

  /** edge: peronun iç kenarı (|x|); peron üstündeki örnekler zeminin altına sarkmaz (eğri ara noktalarda aşağı taşabilir) */
  update(points, edge = Infinity) {
    this.curve.points = points;
    const S = this.samples;
    for (let i = 0; i <= SEG; i++) {
      const p = this.curve.getPoint(i / SEG, S[i]);
      if (Math.abs(p.x) >= edge && p.y < GROUND) p.y = GROUND;
    }
    for (let i = 0; i <= SEG; i++) {
      const p0 = S[Math.max(0, i - 1)];
      const p1 = S[Math.min(SEG, i + 1)];
      this.tan[i].subVectors(p1, p0).normalize();
    }
    // paralel taşıma: kesit dönmeden boru boyunca ilerler
    const n = this.n;
    const t0 = this.tan[0];
    n.set(0, 1, 0);
    if (Math.abs(t0.y) > 0.9) n.set(1, 0, 0);
    n.sub(_a.copy(t0).multiplyScalar(n.dot(t0))).normalize();
    const pos = this.pos;
    const nor = this.nor;
    let k = 0;
    for (let i = 0; i <= SEG; i++) {
      const t = this.tan[i];
      if (i > 0) {
        n.sub(_a.copy(t).multiplyScalar(n.dot(t)));
        if (n.lengthSq() < 1e-8) n.set(t.y, -t.x, 0);
        n.normalize();
      }
      this.bn.crossVectors(t, n);
      const p = S[i];
      for (let j = 0; j <= RAD; j++) {
        const a = (j / RAD) * Math.PI * 2;
        const cx = Math.cos(a);
        const cy = Math.sin(a);
        const nx = n.x * cx + this.bn.x * cy;
        const ny = n.y * cx + this.bn.y * cy;
        const nz = n.z * cx + this.bn.z * cy;
        pos[k] = p.x + nx * R;
        pos[k + 1] = p.y + ny * R;
        pos[k + 2] = p.z + nz * R;
        nor[k] = nx;
        nor[k + 1] = ny;
        nor[k + 2] = nz;
        k += 3;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.normal.needsUpdate = true;
  }
}

export class HoseRig {
  constructor(ig) {
    this.ig = ig;
    this.game = ig.game;
    const mat = new THREE.MeshStandardMaterial({ color: 0x2f5444, roughness: 0.62, metalness: 0.05 });
    this.tube = new Tube(mat);
    this.game.scene.add(this.tube.mesh);
    // takılı uçlardaki rakorlar (musluk / vagon ağzı)
    this.valveCoupling = modelProp('boru_ucu');
    this.inletCoupling = modelProp('boru_ucu');
    for (const o of [this.valveCoupling, this.inletCoupling]) {
      o.scale.setScalar(CPL);
      o.visible = false;
      this.game.scene.add(o);
    }
    // sarkan uç (vagon ucu takılı, öbür uç kimsenin elinde değil): peronda alınabilsin diye çarpışma kutusu
    this.looseHit = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, 0.4), new THREE.MeshBasicMaterial({ visible: false }));
    this.looseHit.userData.interact = { kind: 'hoseLoose' };
    this.looseHit.visible = false;
    this.game.scene.add(this.looseHit);
    this.swingT = 0;
    this.pts = Array.from({ length: 12 }, () => new THREE.Vector3());
    this.handTail = new THREE.Vector3();
    this.acc = 0; // henüz faturalanmamış su
    this.sprayT = 0;
    this.wiggle = Math.random() * 10;
  }

  get state() {
    return this.ig.hose;
  }

  set state(h) {
    this.ig.hose = h;
  }

  get length() {
    return HOSE.length + fxAdd(this.game.biz?.fx, 'hoseLen');
  }

  get flow() {
    return HOSE.flow * fxMul(this.game.biz?.fx, 'hoseFlow');
  }

  heldType() {
    return heldTypeOf(this.state);
  }

  /** Kazan dairesinin görünümü (stand ve su alma ağızları) */
  boilerView() {
    const I = this.ig.interior;
    return I.viewOf(I.layout.carOfType('boiler'));
  }

  inletOf(side) {
    return this.boilerView()?.hoseInlets?.find((x) => x.side === side) || null;
  }

  /** Peronda raycast'e eklenecek vagon ağızları (yalnızca oyuncunun bulunduğu taraf) */
  platformTargets() {
    const pl = this.game.fps.platform;
    if (!pl) return [];
    const s = Math.sign(pl.pos.x) || 1;
    const i = this.inletOf(s);
    const out = i ? [i.group] : [];
    if (this.state?.loose && this.state.inlet === s) out.push(this.looseHit);
    return out;
  }

  // ---------------------------------------------------------------- etkileşimler
  _apply(next, sound) {
    if (!next) {
      this.game.sfx.invalid();
      return false;
    }
    this.state = next;
    this.sync();
    sound?.();
    return true;
  }

  /** Standdan kangalı al (eller boşken) */
  take() {
    if (this.ig.held) return false;
    return this._apply(takeHose(this.state), () => this.game.sfx.hose({ hang: false }));
  }

  /** Kangalı standa as (iki ucu da serbestken) */
  putBack() {
    return this._apply(returnHose(this.state), () => this.game.sfx.hose({ hang: true }));
  }

  /** Pınar: eldeki boru ucunu musluğa tak */
  attachFountain(f) {
    if (!f || (this.state.inlet && this.state.inlet !== f.side)) return this._apply(null);
    const ok = this._apply(attachValve(this.state, f), () => this.game.sfx.coupling({ on: true }));
    if (ok) f.hose = true;
    return ok;
  }

  /** Musluktaki ucu çıkar (eller boşken ya da öbür uç eldeyken) */
  detachFountain(f) {
    if (!f || this.state.valve !== f || (this.ig.held && this.ig.held.type !== 'hoseEnd')) return false; // öbür uç eldeyken de çıkar: kangal ele geçer
    const ok = this._apply(detachValve(this.state), () => this.game.sfx.coupling({ on: false }));
    if (ok) f.hose = false;
    return ok;
  }

  /** Vagonun su alma ağzına tak */
  attachInlet(side) {
    if (this.state.valve && this.state.valve.side !== side) return this._apply(null);
    return this._apply(attachInlet(this.state, side), () => this.game.sfx.coupling({ on: true }));
  }

  detachInlet(side) {
    if (this.state.inlet !== side || (this.ig.held && this.ig.held.type !== 'hoseEnd')) return false;
    return this._apply(detachInlet(this.state), () => this.game.sfx.coupling({ on: false }));
  }

  /** Vagonda sarkan ucu eline al (eller boşken) */
  pickLoose() {
    if (this.ig.held) return this._apply(null);
    return this._apply(pickEnd(this.state), () => this.game.sfx.hose({ hang: false }));
  }

  /**
   * Tren kalkıyor: musluktaki uç çıkar (vana olduğu gibi kalır). Vagon ucu takılıysa boru vagonda kalır, öbür ucu sarkar ve
   * sonraki durağa kadar sallanır; vagon ucu takılı değilse kangal standa döner.
   */
  _depart() {
    const h = this.state;
    if (!h.inlet) return this.retract();
    const next = departHose(h);
    if (!next) return;
    if (h.valve) {
      h.valve.hose = false;
      this.game.sfx.coupling({ on: false });
    }
    this._bill(true);
    this.state = next;
    this.sync();
  }

  /** Pınarın vanası: açar / kapatır */
  toggleValve(f) {
    if (!f) return false;
    f.open = !f.open;
    this.game.sfx.valve({ open: f.open });
    return true;
  }

  /** Boru elde bir ucu takılıyken oyuncu trene binemez (boru gerilir) */
  blocksBoard() {
    if (this.heldType() !== 'hoseEnd') return false;
    this.game.sfx.invalid();
    this._tug = 0.35;
    return true;
  }

  /** Kangalı standa geri al (kalkış, kurtarma, kayıttan devam). silent: ses yok */
  retract({ silent = false } = {}) {
    const h = this.state;
    if (h?.valve) h.valve.hose = false;
    this._bill(true);
    const was = h?.at === 'out';
    this.state = newHose();
    this.sync();
    if (was && !silent) this.game.sfx.hose({ hang: true });
  }

  /** Durumu ele ve standa yansıt: eldeki eşya, standdaki kangal, toz kapakları */
  sync() {
    const ig = this.ig;
    const t = this.heldType();
    const ht = ig.held?.type;
    if (t !== ht && (t || ht === 'hose' || ht === 'hoseEnd')) ig.setHeld(t);
    const v = this.boilerView();
    if (v?.hoseStand) v.hoseStand.userData.coil.visible = this.state.at === 'stand';
    for (const i of v?.hoseInlets || []) i.cap.visible = this.state.inlet !== i.side;
    this.tube.mesh.visible = false; // update() kurar
  }

  // ---------------------------------------------------------------- kare güncellemesi
  _bill(force = false) {
    if (this.acc <= 0) return;
    if (!force && this.acc * WATER_UNIT_PRICE < 0.5) return;
    const g = this.game;
    const cost = hoseCost(this.acc, g.biz.balance);
    this.acc = 0;
    if (cost > 0) {
      g.biz.spend(cost, 'water');
      g.persistBusiness?.();
    }
  }

  /** Musluk ağzının dünya konumu (rakor ağzı) */
  _spoutWorld(f, out) {
    const st = this.game.fps.platform?.stop || this.game.stops?.stops?.find((s) => s.fountains?.includes(f));
    const gp = st?.group.position;
    return out.set((gp?.x || 0) + f.spout.x, (gp?.y || 0) + f.spout.y, (gp?.z || 0) + f.spout.z);
  }

  _inletWorld(i, out) {
    i.group.updateWorldMatrix(true, false);
    return i.group.localToWorld(out.copy(i.mouth));
  }

  update(dt) {
    const g = this.game;
    const h = this.state;
    if (!h) return;
    // kalkış: musluktaki uç çıkar; vagona takılı boru vagonda kalır ve sallanır (bkz. _depart)
    if (h.at === 'out' && (h.valve || (h.inlet && !h.loose)) && (g.speed > 0.4 || !this.ig.stopStation)) this._depart();
    const fps = g.fps;
    const pl = fps.platform;
    const valveOpen = !!h.valve && h.valve.open && h.valve.spin > 0.9;
    const fl = flowing(h, valveOpen);
    // su: iki uç takılı ve vana açık → depo yavaşça dolar
    let fillVol = 0;
    if (fl) {
      const r = fillStep(this.ig.water, dt, this.flow);
      this.ig.water = r.water;
      this.acc += r.added;
      if (r.added > 0) {
        const inl = this.inletOf(h.inlet);
        const d = inl ? this._inletWorld(inl, _a).distanceTo(g.camera.getWorldPosition(_b)) : 5;
        fillVol = 1 / (1 + d * 0.18);
      }
      this._bill(false);
    } else this._bill(true);
    // yerdeki su sesi: açık musluk (boru takılı değil) ve elde açık uç
    let pourVol = 0;
    const st = pl?.stop;
    if (st?.fountains) {
      const cam = g.camera.getWorldPosition(_b);
      for (const f of st.fountains) {
        if (!f.open || f.hose || f.spin < 0.4) continue;
        const d = this._spoutWorld(f, _a).distanceTo(cam);
        pourVol = Math.max(pourVol, 1 / (1 + d * 0.35));
      }
    }
    const handFree = this.heldType() === 'hoseEnd' && h.valve && !h.inlet && valveOpen;
    if (handFree) pourVol = Math.max(pourVol, 0.9);
    if (fillVol > 0 || pourVol > 0) g.sfx.water({ fill: fillVol, level: this.ig.water / WATER.max, pour: pourVol });
    // elde tutulan uçla oyuncu borunun boyundan öteye gidemez
    if (pl && this.heldType() === 'hoseEnd') {
      const anchor = h.valve ? { x: h.valve.spout.x, z: h.valve.spout.z } : this._inletLocal(h.inlet, pl.stop);
      if (anchor) {
        const r = leash(pl.pos, anchor, this.length);
        pl.pos.x = r.x;
        pl.pos.z = r.z;
      }
    }
    if (this._tug > 0) this._tug -= dt;
    this._draw(dt, handFree);
  }

  _inletLocal(side, stop) {
    const i = this.inletOf(side);
    if (!i || !stop) return null;
    const w = this._inletWorld(i, _c);
    return { x: w.x - stop.group.position.x, z: w.z - stop.group.position.z };
  }

  /** Boru tüpünü ve takılı rakorları çiz */
  _draw(dt, handFree) {
    const g = this.game;
    const h = this.state;
    const vc = this.valveCoupling;
    const ic = this.inletCoupling;
    vc.visible = !!h.valve;
    ic.visible = !!h.inlet;
    const ht = this.heldType();
    this.looseHit.visible = !!(h.loose && h.inlet);
    if (h.loose && h.inlet) return this._drawLoose(dt);
    const ends = [];
    if (h.valve) {
      const m = this._spoutWorld(h.valve, _a);
      vc.position.copy(m);
      vc.rotation.set(-Math.PI / 2, 0, 0); // ağız yukarı (musluğa), boru aşağı
      const s = h.valve.side;
      ends.push({ p: m.clone().setY(m.y - TAIL), kind: 'valve', s });
    }
    if (h.inlet) {
      const i = this.inletOf(h.inlet);
      if (i) {
        const m = this._inletWorld(i, _a);
        ic.position.copy(m);
        ic.rotation.set(0, -h.inlet * (Math.PI / 2), 0); // ağız duvara, boru dışarı
        ends.push({ p: m.clone().setX(m.x + h.inlet * TAIL), kind: 'inlet', s: h.inlet });
      }
    }
    if (ht === 'hoseEnd' && g.fps.platform) {
      const tail = this.ig.itemModels.hoseEnd?.userData.tail;
      if (tail) {
        tail.updateWorldMatrix(true, false);
        tail.getWorldPosition(this.handTail);
        ends.push({ p: this.handTail.clone(), kind: 'hand', s: Math.sign(g.fps.platform.pos.x) || 1 });
      }
      if (handFree) this._spray(dt);
    }
    if (ends.length < 2) {
      this.tube.mesh.visible = false;
      return;
    }
    const pts = this._route(ends[0], ends[1]);
    this.tube.update(pts, STOP.platformX - 0.02);
    this.tube.mesh.visible = true;
  }

  /**
   * Vagonda sarkan boru: ağızdan dışarı çıkar, vagon ile peron arasında yere iner ve yerde arkaya doğru uzanır; ucunda yatık rakor.
   * Tren giderken yerde sürünüp geriye uzar ve hızla artan genlikte yana savrulur; dururken hafifçe salınır.
   */
  _drawLoose(dt) {
    const h = this.state;
    const i = this.inletOf(h.inlet);
    const car = i?.group.parent;
    if (!car) {
      this.tube.mesh.visible = this.valveCoupling.visible = this.inletCoupling.visible = false;
      return;
    }
    const sp = Math.abs(this.game.speed || 0);
    this.swingT += dt * (1.6 + Math.min(4, sp * 0.12));
    const t = this.swingT;
    const amp = 0.04 + Math.min(0.22, sp * 0.008);
    const trail = Math.min(0.8, sp * 0.025); // vagon yereli +z: trenin arkası
    const s = h.inlet;
    const ic = this.inletCoupling;
    const m = this._inletWorld(i, _a);
    ic.visible = true;
    ic.position.copy(m);
    ic.rotation.set(0, -s * (Math.PI / 2), 0);
    // vagon yerelinde yol
    car.updateWorldMatrix(true, false);
    const M = car.worldToLocal(_b.copy(m));
    const sz = Math.sin(t) * amp + Math.sin(t * 2.7) * amp * 0.3;
    const sx = Math.sin(t * 1.3 + 1) * amp * 0.5;
    // yanında peron varsa boru peronun üstüne sarkar (boşluğa düşüp kaybolmasın, alınabilsin), yoksa yere iner
    const deck = this._deckAt(car.localToWorld(new THREE.Vector3(s * (STOP.platformX + 0.3), M.y + 1, M.z)), dt);
    const gy = deck ? M.y - (m.y - GROUND) : HANG_Y;
    const ox = deck ? STOP.platformX + 0.35 : Math.abs(M.x) + 0.3;
    // yere değdiği nokta, sonra yerde arkaya uzanan parça ve uçtaki rakor (yatık); tren giderken yerde sürünür ve yana savrulur
    const cz = M.z + 0.12 + trail * 0.6 + sz * 0.5;
    const C = new THREE.Vector3(s * (ox + sx * 0.5), gy, cz);
    const lx = s * (ox + sx * 2.2 + (deck ? 0.25 : 0));
    const E = new THREE.Vector3(lx, gy + 0.012, cz + 0.6 + trail * 0.9 + sz); // rakor ağzı
    const d = _c.set(E.x - C.x, 0, E.z - C.z).normalize(); // yerdeki parçanın yönü (borudan ağza)
    const P = this.pts;
    P.length = 0;
    P.push(new THREE.Vector3(M.x + s * TAIL, M.y, M.z));
    P.push(new THREE.Vector3(M.x + s * (TAIL + 0.12), M.y - 0.07, M.z));
    P.push(new THREE.Vector3(s * ((deck ? Math.abs(M.x) + 0.45 : ox + 0.06) + sx * 0.3), deck ? gy + 0.22 : (M.y + C.y) * 0.5, M.z + (cz - M.z) * 0.45));
    P.push(new THREE.Vector3(C.x, C.y + 0.12, C.z - 0.06));
    P.push(C.clone());
    P.push(new THREE.Vector3((C.x + E.x) * 0.5 + s * sx * 0.6, gy, (C.z + E.z) * 0.5));
    P.push(new THREE.Vector3(E.x - d.x * TAIL, gy, E.z - d.z * TAIL));
    for (const p of P) car.localToWorld(p);
    // uçtaki rakor: yerde yatık, ağzı borunun ters yönünde
    const vc = this.valveCoupling;
    vc.visible = true;
    car.localToWorld(vc.position.copy(E));
    const tip = P[P.length - 1];
    const dir = _c.subVectors(tip, vc.position).normalize(); // rakordan boruya
    vc.quaternion.setFromUnitVectors(_a.set(0, 0, -1), dir); // model: ağız +z, boru -z
    this.looseHit.position.copy(vc.position).y += 0.2;
    this.tube.update(P, STOP.platformX - 0.02);
    this.tube.mesh.visible = true;
  }

  /** probe (dünya; peron kenarının 0,3 m içi, ağzın 1 m üstü) altında peron var mı: yakın durak gruplarına aşağı ışın (0,2 sn'de bir) */
  _deckAt(probe, dt) {
    this._deckT = (this._deckT || 0) - dt;
    if (this._deckT > 0) return this._deck;
    this._deckT = 0.2;
    const rc = (this._rc ??= new THREE.Raycaster());
    rc.camera = this.game.camera; // örnekli/sprite nesneler ışın için kamera ister
    rc.set(probe, _down);
    rc.far = 2;
    const near = (this.game.stops?.stops || []).filter((st) => st.group && Math.abs(st.group.position.z - probe.z) < STOP.length + 60);
    let hit = false;
    for (const st of near) {
      const h = rc.intersectObject(st.group, true).find((x) => x.object.isMesh && !x.object.isSprite && x.object.visible && x.point.y > PLATFORM_H - 0.1);
      if (h) {
        hit = true;
        break;
      }
    }
    this._deck = hit;
    return hit;
  }

  /** İki uç arasında borunun izlediği yol: uçtan aşağı/dışarı, peron zemini boyunca, öbür uca */
  _route(A, B) {
    const out = [];
    const edge = STOP.platformX + 0.12;
    const lead = (e, rev) => {
      const p = e.p;
      const s = e.s;
      const list = [];
      list.push(p.clone());
      if (e.kind === 'valve') {
        list.push(new THREE.Vector3(p.x - s * 0.04, p.y - 0.1, p.z)); // musluktan aşağı
        list.push(new THREE.Vector3(p.x - s * 0.38, PLATFORM_H + 0.6, p.z + 0.05)); // havuzun kenarından aşar
        list.push(new THREE.Vector3(p.x - s * 0.6, GROUND, p.z + 0.12));
      } else if (e.kind === 'inlet') {
        list.push(new THREE.Vector3(p.x + s * 0.12, p.y - 0.06, p.z)); // ağızdan dışarı
        list.push(new THREE.Vector3(s * (edge - 0.05), PLATFORM_H + 0.12, p.z + 0.15)); // peron kenarına sarkar
        list.push(new THREE.Vector3(s * (edge + 0.35), GROUND, p.z + 0.3));
      } else {
        // el: boru elden aşağı, oyuncunun ayağının biraz önüne iner
        const cam = this.game.camera.getWorldPosition(_c);
        list.push(new THREE.Vector3(p.x, p.y - 0.25, p.z));
        list.push(new THREE.Vector3(p.x * 0.7 + cam.x * 0.3, PLATFORM_H + 0.4, p.z * 0.7 + cam.z * 0.3));
        list.push(new THREE.Vector3(cam.x, GROUND, cam.z));
      }
      return rev ? list.reverse() : list;
    };
    const a = lead(A, false);
    const b = lead(B, true);
    const ga = a[a.length - 1];
    const gb = b[0];
    out.push(...a);
    // zeminde gevşek kıvrımlar: iki ara nokta, hafif yanal dalga
    const dx = gb.x - ga.x;
    const dz = gb.z - ga.z;
    const L = Math.hypot(dx, dz) || 1;
    const nx = -dz / L;
    const nz = dx / L;
    for (const t of [1 / 3, 2 / 3]) {
      const w = Math.sin(this.wiggle + t * 5) * Math.min(0.35, L * 0.06);
      const x = ga.x + dx * t + nx * w;
      const z = ga.z + dz * t + nz * w;
      // peron içinde kal (raylara düşmesin)
      const s = Math.sign(x) || 1;
      out.push(new THREE.Vector3(s * Math.max(Math.abs(x), edge + 0.2), GROUND, z));
    }
    out.push(...b);
    return out;
  }

  /** Vana açık, öbür uç elde: borunun ucundan su fışkırır */
  _spray(dt) {
    this.sprayT -= dt;
    if (this.sprayT > 0) return;
    this.sprayT = 0.05;
    const tip = this.ig.itemModels.hoseEnd?.userData.mouth;
    const P = this.game.particles?.glow;
    if (!tip || !P) return;
    tip.getWorldPosition(_a);
    this.game.camera.getWorldDirection(_b);
    P.emit({ x: _a.x, y: _a.y, z: _a.z, count: 6, speed: 3.2, dir: [_b.x * 1.2, _b.y + 0.2, _b.z * 1.2], spread: [0.15, 0.1, 0.15], color: 0x9fd2ee, color2: 0xffffff, life: 0.6, size: 0.06, sizeEnd: 0.02, gravity: 9, drag: 0.3 });
  }

  dispose() {
    this.game.scene.remove(this.tube.mesh, this.valveCoupling, this.inletCoupling, this.looseHit);
    this.tube.geo.dispose();
  }
}

