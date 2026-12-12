// Ortak geometri / materyal önbelleği ve prosedürel model kurma yardımcıları.
// Prop'lar birden fazla ilkel şeklin vertex-color ile tek geometriye birleştirilmesiyle üretilir;
// böylece çok renkli bir model tek çizim çağrısında çizilebilir.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _c = new THREE.Color();

/**
 * Bir ilkel geometriyi dönüştürüp renk niteliği ekler.
 * @param {THREE.BufferGeometry} geo
 * @param {number|string|THREE.Color} color
 * @param {{p?:number[], r?:number[], s?:number[]|number}} t
 */
export function part(geo, color, t = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const p = t.p || [0, 0, 0];
  const r = t.r || [0, 0, 0];
  const s = t.s === undefined ? [1, 1, 1] : typeof t.s === 'number' ? [t.s, t.s, t.s] : t.s;
  _p.set(p[0], p[1], p[2]);
  _e.set(r[0], r[1], r[2]);
  _q.setFromEuler(_e);
  _s.set(s[0], s[1], s[2]);
  _m.compose(_p, _q, _s);
  g.applyMatrix4(_m);
  _c.set(color);
  const count = g.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = _c.r;
    colors[i * 3 + 1] = _c.g;
    colors[i * 3 + 2] = _c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  // Birleştirme için nitelik setini eşitle
  for (const key of Object.keys(g.attributes)) {
    if (!['position', 'normal', 'uv', 'color'].includes(key)) g.deleteAttribute(key);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

/** Parçaları tek geometride birleştirir. */
export function merge(parts) {
  const valid = parts.filter(Boolean);
  if (!valid.length) return new THREE.BufferGeometry();
  const g = mergeGeometries(valid, false);
  for (const p of valid) p.dispose();
  g.computeBoundingSphere();
  return g;
}

/** Geometriyi düz (flat) gölgelendirmeye uygun hale getirir — low-poly görünüm. */
export function flatten(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeVertexNormals();
  return g;
}

// Sık kullanılan ilkel geometriler (paylaşımlı, değiştirilmemeli)
export const PRIM = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(0.5, 14, 10),
  sphereLow: new THREE.IcosahedronGeometry(0.5, 1),
  ico: new THREE.IcosahedronGeometry(0.5, 0),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 14),
  cylLow: new THREE.CylinderGeometry(0.5, 0.5, 1, 7),
  cone: new THREE.ConeGeometry(0.5, 1, 12),
  coneLow: new THREE.ConeGeometry(0.5, 1, 6),
  torus: new THREE.TorusGeometry(0.5, 0.12, 8, 24),
  plane: new THREE.PlaneGeometry(1, 1),
  octa: new THREE.OctahedronGeometry(0.5, 0),
  tetra: new THREE.TetrahedronGeometry(0.5, 0),
  dodeca: new THREE.DodecahedronGeometry(0.5, 0),
  capsule: new THREE.CapsuleGeometry(0.5, 1, 4, 10),
};

const materialCache = new Map();

/** Anahtar ile önbelleklenmiş materyal. */
export function cachedMaterial(key, factory) {
  if (!materialCache.has(key)) materialCache.set(key, factory());
  return materialCache.get(key);
}

export function vcStandard(opts = {}) {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05, ...opts });
}

export function vcBasic(opts = {}) {
  return new THREE.MeshBasicMaterial({ vertexColors: true, ...opts });
}

/** Canvas tabanlı yazı dokusu (tabelalar, istasyon panoları). */
export function textTexture(text, { w = 512, h = 128, font = 'bold 64px Nunito, sans-serif', color = '#fff', bg = null, stroke = null } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (stroke) {
    ctx.lineWidth = 8;
    ctx.strokeStyle = stroke;
    ctx.strokeText(text, w / 2, h / 2);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, w / 2, h / 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Yumuşak radyal parıltı dokusu. */
let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = s;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  glowTex = new THREE.CanvasTexture(canvas);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

// Blender'da üretilen modeller (tools/blender → public/models/<ad>.glb)
const gltfLoader = new GLTFLoader();
const modelCache = new Map();

/**
 * public/models/<ad>.glb dosyasını bir kez yükler, her çağrıda yeni bir kopya döndürür.
 * Geometri ve materyaller kopyalar arasında paylaşılır (disposeTree onları silmez).
 *   const fener = await loadModel('fener'); scene.add(fener);
 * @param {string} name
 * @returns {Promise<THREE.Object3D>}
 */
export function loadModel(name) {
  if (!modelCache.has(name)) {
    const url = `${import.meta.env.BASE_URL}models/${name}.glb`;
    modelCache.set(
      name,
      gltfLoader.loadAsync(url).then((gltf) => {
        gltf.scene.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            o.geometry.userData.shared = true;
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of mats) m.userData.shared = true;
          }
        });
        return gltf.scene;
      }),
    );
  }
  return modelCache.get(name).then((root) => root.clone(true));
}

// Önceden yüklenmiş modeller: ad -> [{ geo, mat }] (geometri modelin kendi uzayında, düğüm dönüşümleri uygulanmış)
const bakedSources = new Map();

/**
 * Modelleri oyun kurulmadan önce yükler; ardından bakeModel eşzamanlı kullanılabilir.
 * Yüklenemeyen model atlanır (çağıran kod prosedürel yedeğe düşer).
 * @param {string[]} names
 */
export async function preloadModels(names) {
  await Promise.all(
    names.map((name) =>
      gltfLoader
        .loadAsync(`${import.meta.env.BASE_URL}models/${name}.glb`)
        .then((gltf) => {
          gltf.scene.updateMatrixWorld(true);
          const list = [];
          gltf.scene.traverse((o) => {
            if (!o.isMesh) return;
            const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
            for (const key of Object.keys(geo.attributes)) if (key !== 'position' && key !== 'normal') geo.deleteAttribute(key);
            const mat = o.material;
            mat.metalness = Math.min(mat.metalness, 0.75); // ortam haritası yok: oyunun metal görünümüyle eşle
            mat.userData.shared = true;
            list.push({ geo, mat });
          });
          bakedSources.set(name, list);
        })
        .catch((e) => console.warn(`[model] ${name} yüklenemedi`, e)),
    ),
  );
}

/** Model önceden yüklendiyse true. */
export function hasModel(name) {
  return bakedSources.has(name);
}

/**
 * Bir modelin birçok kopyasını materyal başına TEK mesh'te birleştirir (az çizim çağrısı).
 * @param {string} name
 * @param {THREE.Matrix4[]} matrices her kopyanın dönüşümü
 * @returns {THREE.Group|null} çocuklar: materyal başına bir mesh (mesh.name = materyal adı)
 */
export function bakeModel(name, matrices) {
  const list = bakedSources.get(name);
  if (!list || !matrices.length) return null;
  const byMat = new Map();
  for (const { geo, mat } of list) {
    const arr = byMat.get(mat) || [];
    for (const m of matrices) arr.push(geo.clone().applyMatrix4(m));
    byMat.set(mat, arr);
  }
  const group = new THREE.Group();
  for (const [mat, geos] of byMat) {
    const g = geos.length > 1 ? mergeGeometries(geos, false) : geos[0];
    if (geos.length > 1) for (const x of geos) x.dispose();
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = mat.name;
    group.add(mesh);
  }
  return group;
}

/** Bir Object3D ağacını ve kaynaklarını serbest bırakır (paylaşımlı olmayan). */
export function disposeTree(obj) {
  obj.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) if (!m.userData.shared) m.dispose();
    }
  });
}
