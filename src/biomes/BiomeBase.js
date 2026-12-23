// Biyom görsel tabanı.
// Her biyom bu sınıfı genişletir ve aşağıdaki kancaları uygular:
//   buildProps()           — orta mesafe prop türleri (addKind ile, InstancedMesh)
//   buildFar(group)        — uzak silüetler (addFar ile parallax)
//   buildLife()            — animasyonlu canlılar/araçlar (this.life grubuna)
//   updateLife(dt, t, view)
//   createSpectacle(view)  — biyoma özel büyük atmosferik gösteri → { update(dt) => bool, dispose() }
//   static passengers      — [{ id, name, build(kit) => Object3D }]  (3 adet)
//   static obstacles       — { kindId: (kit) => Object3D }  (ObstacleCatalog'daki biyom türleri)
//
// Prop'lar chunk slotlarına göre instance aralıklarına yazılır. Malzemeler uRevealZ ile yamalanır:
// yeni biyom kapının ötesinde gizlenir ve geçişte dalga şeklinde "açılır".
import * as THREE from 'three';
import { CHUNK_SLOTS } from '../config/gameConfig.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

export const CORRIDOR = 8.5; // ray koridoru yarı genişliği — prop'lar bunun dışına yerleşir

export class BiomeVisual {
  constructor(id, scene) {
    this.id = id;
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = `biome:${id}`;
    this.far = new THREE.Group();
    this.far.name = `far:${id}`;
    this.life = new THREE.Group();
    this.life.name = `life:${id}`;
    this.kinds = [];
    this.farItems = [];
    this.uTime = { value: 0 };
    this.uRevealZ = { value: -1e9 };
    this.built = false;
    this.visible = false;
    this.slotUsed = new Array(CHUNK_SLOTS).fill(false);
    this.revealAnim = null;
    this.quality = 1;
  }

  build() {
    if (this.built) return;
    this.built = true;
    this.buildProps();
    this.buildFar(this.far);
    this.buildLife();
    this.root.visible = false;
    this.far.visible = false;
    this.life.visible = false;
    this.scene.add(this.root, this.far, this.life);
  }

  // ----------------------------------------------------------- alt sınıf kancaları
  buildProps() {}
  buildFar() {}
  buildLife() {}
  updateLife() {}
  createSpectacle() {
    return null;
  }

  // ----------------------------------------------------------- materyal yaması
  /** Prop materyaline açılma (reveal) ve rüzgâr salınımı ekler. */
  patch(material, { sway = 0 } = {}) {
    const uTime = this.uTime;
    const uReveal = this.uRevealZ;
    const uSway = { value: sway };
    // Materyalin kendi eklentisi (ışıma, ay kenar ışığı …) varsa korunur, önce o çalışır
    const own = Object.hasOwn(material, 'onBeforeCompile') ? material.onBeforeCompile : null;
    const ownKey = own ? `|${material.customProgramCacheKey()}` : '';
    material.onBeforeCompile = (shader, renderer) => {
      own?.call(material, shader, renderer);
      shader.uniforms.uTime = uTime;
      shader.uniforms.uRevealZ = uReveal;
      shader.uniforms.uSway = uSway;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uRevealZ; uniform float uSway;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 iPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
#else
  vec3 iPos = vec3(0.0);
#endif
  float rv = smoothstep(uRevealZ - 30.0, uRevealZ, iPos.z);
  transformed *= rv;
  transformed.y -= (1.0 - rv) * 3.0;
  float sw = uSway * max(0.0, position.y);
  transformed.x += sin(uTime * 1.3 + iPos.z * 0.08 + iPos.x * 0.05) * sw * 0.05;
  transformed.z += cos(uTime * 1.1 + iPos.x * 0.07) * sw * 0.03;`,
        );
    };
    material.customProgramCacheKey = () => `biomeProp${ownKey}`;
    return material;
  }

  // ----------------------------------------------------------- prop türleri
  /**
   * @param {object} o
   * @param {THREE.BufferGeometry} o.geometry
   * @param {THREE.Material} o.material
   * @param {number} o.perChunk  chunk başına en fazla örnek
   * @param {(ctx)=>void} o.place  yerleştirme fonksiyonu; ctx.add(x, y, d, {rotY, scale, sx, sy, sz, color}) çağırır
   * @param {number} [o.sway]
   * @param {boolean} [o.castShadow]
   * @param {boolean} [o.colors] instanceColor kullan
   */
  addKind(o) {
    const per = o.perChunk;
    const mat = this.patch(o.material, { sway: o.sway || 0 });
    const mesh = new THREE.InstancedMesh(o.geometry, mat, per * CHUNK_SLOTS);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (o.colors) {
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(per * CHUNK_SLOTS * 3).fill(1), 3);
    }
    mesh.castShadow = !!o.castShadow;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    mesh.name = o.name || 'kind';
    this.root.add(mesh);
    mesh.count = 0;
    // Slot verisi ayrı tutulur; GPU'ya yalnız yerleştirilmiş örnekler sıkıştırılarak gider (bkz. pack)
    const kind = {
      ...o,
      mesh,
      per,
      counts: new Array(CHUNK_SLOTS).fill(0),
      mats: new Float32Array(per * CHUNK_SLOTS * 16),
      cols: o.colors ? new Float32Array(per * CHUNK_SLOTS * 3).fill(1) : null,
    };
    this.kinds.push(kind);
    return kind;
  }

  /** Dolu slotların örneklerini art arda dizer; mesh.count = gerçekten çizilecek örnek sayısı. */
  pack(kind) {
    const { mesh, per, counts, mats, cols } = kind;
    let n = 0;
    for (let slot = 0; slot < CHUNK_SLOTS; slot++) {
      const base = slot * per;
      const c = counts[slot];
      if (!c) continue;
      mesh.instanceMatrix.array.set(mats.subarray(base * 16, (base + c) * 16), n * 16);
      if (cols) mesh.instanceColor.array.set(cols.subarray(base * 3, (base + c) * 3), n * 3);
      n += c;
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (cols) mesh.instanceColor.needsUpdate = true;
  }

  /** Chunk slotunu doldur. */
  populate(slot, start, end, rng) {
    this.build();
    this.slotUsed[slot] = true;
    for (const kind of this.kinds) {
      const base = slot * kind.per;
      let n = 0;
      const color = new THREE.Color();
      const ctx = {
        rng,
        start,
        end,
        len: end - start,
        quality: this.quality,
        add: (x, y, d, t = {}) => {
          if (n >= kind.per) return false;
          _p.set(x, y, -d);
          _e.set(t.rotX || 0, t.rotY || 0, t.rotZ || 0);
          _q.setFromEuler(_e);
          const sc = t.scale ?? 1;
          _s.set(t.sx ?? sc, t.sy ?? sc, t.sz ?? sc);
          _m.compose(_p, _q, _s);
          _m.toArray(kind.mats, (base + n) * 16);
          if (kind.cols) color.set(t.color ?? 0xffffff).toArray(kind.cols, (base + n) * 3);
          n++;
          return true;
        },
        side: () => (rng.next() < 0.5 ? -1 : 1),
        /** Koridor dışında rastgele x (min..max mesafe) */
        sideX: (min = CORRIDOR + 2, max = 90) => (rng.next() < 0.5 ? -1 : 1) * (min + rng.next() * (max - min)),
        d: () => start + rng.next() * (end - start),
      };
      kind.place(ctx);
      kind.counts[slot] = n;
      this.pack(kind);
    }
  }

  clear(slot) {
    if (!this.built || !this.slotUsed[slot]) return;
    this.slotUsed[slot] = false;
    for (const kind of this.kinds) {
      kind.counts[slot] = 0;
      this.pack(kind);
    }
  }

  get inUse() {
    return this.slotUsed.some(Boolean);
  }

  // ----------------------------------------------------------- uzak katman
  /**
   * Uzak silüet ekle. Kameraya göre yerel z'de kayar, aralık dışına çıkınca sarılır.
   * @param {THREE.Object3D} obj
   * @param {object} o { parallax: 0..1 (0 = sonsuz uzak), zMin, zMax }
   */
  addFar(obj, { parallax = 0.05, zMin = -900, zMax = -250, wrap = true } = {}) {
    this.far.add(obj);
    const item = { obj, parallax, zMin, zMax, wrap };
    this.farItems.push(item);
    return item;
  }

  /** Sis etkilenmeyen, mesafeyle sis rengine karışan silüet materyali. */
  farMaterial(color, { opacity = 1, emissive = false } = {}) {
    return new THREE.MeshBasicMaterial({ color, fog: false, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, toneMapped: !emissive });
  }

  // ----------------------------------------------------------- görünürlük ve güncelleme
  setVisible(v) {
    if (!this.built) return;
    this.visible = v;
    this.root.visible = v;
    this.far.visible = v;
    this.life.visible = v;
  }

  setFarVisible(v) {
    this.far.visible = v && this.visible;
  }

  /** Kapının ötesindeki prop'ları gizle. */
  hideBeyond(z) {
    this.revealAnim = null;
    this.uRevealZ.value = z;
  }

  /** Dalga şeklinde açılma animasyonu başlat. */
  startReveal(fromZ, speed = 420) {
    this.uRevealZ.value = fromZ;
    this.revealAnim = { speed };
  }

  revealAll() {
    this.revealAnim = null;
    this.uRevealZ.value = -1e9;
  }

  update(dt, t, view) {
    if (!this.built || !this.visible) return;
    this.uTime.value = t;
    if (this.revealAnim) {
      this.uRevealZ.value -= this.revealAnim.speed * dt;
      if (this.uRevealZ.value < view.camera.position.z - 900) this.revealAll();
    }
    // uzak katman: kamerayla birlikte hareket, parallax kayması
    this.far.position.set(view.camera.position.x * 0.9, 0, view.camera.position.z);
    const move = view.speed * dt;
    for (const it of this.farItems) {
      if (it.parallax > 0) {
        it.obj.position.z += move * it.parallax;
        if (it.wrap && it.obj.position.z > it.zMax) it.obj.position.z -= it.zMax - it.zMin;
      }
    }
    this.updateLife(dt, t, view);
  }

  dispose() {
    this.scene.remove(this.root, this.far, this.life);
    const seen = new Set();
    for (const g of [this.root, this.far, this.life]) {
      g.traverse((o) => {
        if (o.geometry && !seen.has(o.geometry)) {
          seen.add(o.geometry);
          o.geometry.dispose();
        }
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) if (!seen.has(m)) {
            seen.add(m);
            m.dispose();
          }
        }
      });
    }
  }
}

/** Kamera önünde dolaşan ve geride kalınca öne taşınan nesneler için yardımcı. */
export function recycleAhead(obj, camZ, { behind = 30, ahead = 260, spread = 120, minX = 14, rng = Math.random, y = null } = {}) {
  if (obj.position.z > camZ + behind) {
    obj.position.z = camZ - ahead - rng() * 120;
    obj.position.x = (rng() < 0.5 ? -1 : 1) * (minX + rng() * spread);
    if (y !== null) obj.position.y = typeof y === 'function' ? y() : y;
    return true;
  }
  return false;
}
