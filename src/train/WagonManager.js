// Vagonlar: yol geçmişini izleyerek trenin arkasından fiziksel olarak takip eder (dönüşlerde doğal gecikme).
// Hasar alındığında son vagon kopar, raylarda savrulup geride kaybolur.
import * as THREE from 'three';
import { part, merge, PRIM, hasModel, modelGeometries } from '../core/AssetManager.js';
import { GAME } from '../config/gameConfig.js';

const W = 0xffffff;
const G = 0xc0c0c0;
const WAGON_LEN = 8.2;
const SILHOUETTES = 6;

function buildWagonGeometry() {
  const body = [];
  const dark = [];
  const trim = [];
  const glow = [];
  body.push(part(PRIM.box, W, { p: [0, 2.25, 0], s: [2.5, 2.1, WAGON_LEN] }));
  body.push(part(new THREE.CylinderGeometry(1.55, 1.55, WAGON_LEN, 24, 1, false, -0.85, 1.7).rotateX(Math.PI / 2), G, { p: [0, 2.0, 0] }));
  dark.push(part(PRIM.box, W, { p: [0, 1.1, 0], s: [2.2, 0.35, WAGON_LEN + 0.2] }));
  dark.push(part(PRIM.box, G, { p: [0, 3.62, 0], s: [1.2, 0.18, WAGON_LEN - 1] }));
  for (const sx of [-1, 1]) {
    trim.push(part(PRIM.box, W, { p: [sx * 1.27, 1.45, 0], s: [0.04, 0.1, WAGON_LEN] }));
    trim.push(part(PRIM.box, W, { p: [sx * 1.27, 3.25, 0], s: [0.04, 0.08, WAGON_LEN] }));
    for (let i = 0; i < 5; i++) {
      const z = -3.1 + i * 1.55;
      glow.push(part(PRIM.box, W, { p: [sx * 1.255, 2.45, z], s: [0.04, 0.9, 1.05] }));
      trim.push(part(PRIM.box, W, { p: [sx * 1.262, 2.45, z], s: [0.02, 1.02, 1.17] }));
    }
  }
  // Kapılar uçlarda, bağlantı
  dark.push(part(PRIM.box, G, { p: [0, 2.1, -WAGON_LEN / 2 - 0.1], s: [1.1, 1.9, 0.12] }));
  dark.push(part(PRIM.box, G, { p: [0, 2.1, WAGON_LEN / 2 + 0.1], s: [1.1, 1.9, 0.12] }));
  dark.push(part(PRIM.box, W, { p: [0, 1.0, WAGON_LEN / 2 + 0.5], s: [0.3, 0.25, 1.2] }));
  // Bojiler
  for (const z of [-2.8, 2.8]) dark.push(part(PRIM.box, W, { p: [0, 0.7, z], s: [2.0, 0.45, 2.2] }));
  return { body: merge(body), dark: merge(dark), trim: merge(trim), glow: merge(glow) };
}

function silhouetteGeometry() {
  const parts = [];
  for (let i = 0; i < SILHOUETTES; i++) {
    const sx = i % 2 ? 1 : -1;
    const z = -3.1 + Math.floor(i / 2) * 2.4 + (i % 2) * 0.6;
    parts.push(part(PRIM.sphere, W, { p: [sx * 1.29, 2.62, z], s: [0.05, 0.42, 0.38] }));
    parts.push(part(PRIM.box, W, { p: [sx * 1.29, 2.15, z], s: [0.05, 0.5, 0.62] }));
  }
  return merge(parts);
}

export class WagonManager {
  constructor(scene, locoMats) {
    this.group = new THREE.Group();
    this.group.name = 'wagons';
    scene.add(this.group);
    // Blender modeli (dis_vagon) yüklüyse ondan; yoksa prosedürel yedek. Materyal yuvaları aynı: body/dark/trim/glow.
    const modelGeo = hasModel('dis_vagon') && !locoMats.body.vertexColors ? modelGeometries('dis_vagon') : null;
    const geo = modelGeo && modelGeo.body && modelGeo.dark && modelGeo.trim && modelGeo.glow ? modelGeo : buildWagonGeometry();
    const fromModel = geo === modelGeo;
    this.windowMat = new THREE.MeshBasicMaterial({ vertexColors: !fromModel, color: 0xffe6a8 });
    this.silMat = new THREE.MeshBasicMaterial({ color: 0x14101c });
    const silGeo = silhouetteGeometry();
    this.vertsPerSil = silGeo.attributes.position.count / SILHOUETTES;
    this.wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.18, 16).rotateZ(Math.PI / 2);
    this.wheels = new THREE.InstancedMesh(this.wheelGeo, new THREE.MeshStandardMaterial({ color: 0x2a2630, metalness: 0.8, roughness: 0.4 }), GAME.maxWagons * 8 + 8);
    this.wheels.frustumCulled = false;
    this.group.add(this.wheels);
    this.wagons = [];
    for (let i = 0; i < GAME.maxWagons + 1; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(geo.body, locoMats.body), new THREE.Mesh(geo.dark, locoMats.dark), new THREE.Mesh(geo.trim, locoMats.trim), new THREE.Mesh(geo.glow, this.windowMat));
      const sil = new THREE.Mesh(silGeo.clone(), this.silMat);
      g.add(sil);
      g.children[0].castShadow = true;
      g.visible = false;
      this.group.add(g);
      this.wagons.push({ group: g, sil, fill: 0, detached: false, detachT: 0, vel: new THREE.Vector3(), spin: new THREE.Vector3(), worldD: 0 });
    }
    this.count = 0;
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    this.detaching = null;
  }

  reset() {
    this.count = 0;
    for (const w of this.wagons) {
      w.group.visible = false;
      w.detached = false;
      w.fill = 0;
    }
    this.detaching = null;
  }

  setWindowColor(c) {
    this.windowMat.color.set(c).multiplyScalar(1.5);
  }

  /** Yeni vagon ekle (bağlanma animasyonu için ölçekle başlar). */
  add() {
    if (this.count >= GAME.maxWagons) return false;
    const w = this.wagons.find((x) => !x.group.visible && !x.detached);
    if (!w) return false;
    // sıraya koy
    this.wagons.splice(this.wagons.indexOf(w), 1);
    this.wagons.splice(this.count, 0, w);
    w.group.visible = true;
    w.group.scale.setScalar(0.01);
    w.fill = 0;
    w.born = 0;
    this.count++;
    return true;
  }

  /** Son vagonu kopar. */
  detachLast(trainD) {
    if (this.count <= 0) return false;
    const w = this.wagons[this.count - 1];
    this.count--;
    w.detached = true;
    w.detachT = 0;
    w.vel.set((Math.random() - 0.5) * 6, 4 + Math.random() * 2, 0);
    w.spin.set((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3);
    w.worldD = trainD;
    this.detaching = w;
    return true;
  }

  /** Doluluk: koltuktaki siluet sayısı. */
  setFill(passengersSinceWagon) {
    for (let i = 0; i < this.count; i++) {
      const w = this.wagons[i];
      const n = i < this.count - 1 ? SILHOUETTES : Math.min(SILHOUETTES, 2 + passengersSinceWagon);
      w.sil.geometry.setDrawRange(0, Math.round(n * this.vertsPerSil));
    }
  }

  /**
   * @param {number} trainD  tren önü mesafesi
   * @param {(d:number)=>number} xAt geçmişten yanal konum
   * @param {number} wheelAngle
   * @param {number} y  yükseklik ofseti
   */
  update(dt, trainD, xAt, wheelAngle, y = 0) {
    const m = this._m;
    let wi = 0;
    for (let i = 0; i < this.count; i++) {
      const w = this.wagons[i];
      const front = trainD - 10.6 - i * GAME.wagonSpacing;
      const rear = front - WAGON_LEN;
      const xf = xAt(front);
      const xr = xAt(rear);
      const mid = (front + rear) / 2;
      const g = w.group;
      g.position.set((xf + xr) / 2, y + Math.sin((trainD - i * 3) * 0.9) * 0.02, -mid);
      g.rotation.x = 0;
      g.rotation.y = -Math.atan2(xf - xr, WAGON_LEN);
      g.rotation.z = (xf - xr) * 0.02;
      w.born = (w.born || 0) + dt;
      const sc = Math.min(1, w.born / 0.35);
      g.scale.setScalar(sc < 1 ? 0.6 + 0.4 * (1 - Math.pow(1 - sc, 3)) : 1);
      // tekerlekler
      for (const bz of [-2.8, 2.8]) {
        for (const wz of [-0.7, 0.7]) {
          for (const sx of [-1, 1]) {
            if (wi >= this.wheels.count) break;
            this._v.set(sx * 1.05, 0.5, bz + wz).applyEuler(g.rotation).add(g.position);
            this._e.set(-wheelAngle * 1.6, g.rotation.y, 0, 'YXZ');
            this._q.setFromEuler(this._e);
            m.compose(this._v, this._q, this._s);
            this.wheels.setMatrixAt(wi++, m);
          }
        }
      }
    }
    // kopmuş vagon
    const det = this.detaching;
    if (det) {
      det.detachT += dt;
      det.vel.y -= 14 * dt;
      const g = det.group;
      g.position.addScaledVector(det.vel, dt);
      if (g.position.y < -0.2 && det.detachT < 1.2) {
        g.position.y = -0.2;
        det.vel.y = Math.abs(det.vel.y) * 0.35;
        det.vel.x *= 0.7;
      }
      g.rotation.x += det.spin.x * dt;
      g.rotation.y += det.spin.y * dt;
      g.rotation.z += det.spin.z * dt;
      if (det.detachT > 1.6) g.scale.multiplyScalar(Math.max(0, 1 - dt * 3));
      if (det.detachT > 2.6) {
        g.visible = false;
        det.detached = false;
        this.detaching = null;
      }
    }
    for (let i = wi; i < this.wheels.count; i++) this.wheels.setMatrixAt(i, ZERO);
    this.wheels.instanceMatrix.needsUpdate = true;
  }
}

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
