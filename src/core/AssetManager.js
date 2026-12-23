// Ortak geometri / materyal önbelleği ve prosedürel model kurma yardımcıları.
// Prop'lar birden fazla ilkel şeklin vertex-color ile tek geometriye birleştirilmesiyle üretilir;
// böylece çok renkli bir model tek çizim çağrısında çizilebilir.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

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
  // Blender'da pişmiş gölge / renk geçişi (dtmodel bake_ao, tint) yuva rengiyle çarpılır
  const shade = g.attributes.shade;
  if (shade) {
    for (let i = 0; i < count; i++) {
      colors[i * 3] *= shade.getX(i);
      colors[i * 3 + 1] *= shade.getY(i);
      colors[i * 3 + 2] *= shade.getZ(i);
    }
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
  if (geo.userData.fromModel) g.userData.fromModel = true; // Blender kaynağı işareti korunur (bkz. trainAudit)
  return g;
}

/** Parçaları tek geometride birleştirir. Parçaların hepsi Blender kaynaklıysa sonuç da öyle işaretlenir. */
export function merge(parts) {
  const valid = parts.filter(Boolean);
  if (!valid.length) return new THREE.BufferGeometry();
  const fromModel = valid.every((p) => p.userData.fromModel);
  const g = mergeGeometries(valid, false);
  for (const p of valid) p.dispose();
  g.computeBoundingSphere();
  if (fromModel) g.userData.fromModel = true;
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

// ─── Blender modelleri (tools/blender → public/models) ───────────────────────────────
// Her model: <ad>.glb (LOD0) + isteğe bağlı <ad>.lod1.glb / <ad>.lod2.glb, meshopt sıkıştırmalı.
// public/models/manifest.json hangi modellerin ve kaç LOD'un olduğunu söyler.
const gltfLoader = new GLTFLoader();
gltfLoader.setMeshoptDecoder(MeshoptDecoder);
const MODEL_URL = (file) => `${import.meta.env.BASE_URL}models/${file}`;

// ad -> [lod0, lod1, lod2]; her seviye [{ geo, mat }] (geometri modelin kendi uzayında)
const bakedSources = new Map();
// Kalite ayarına bağlı LOD mesafe çarpanı (düşük kalitede sade sürüme daha erken geçilir)
let lodScale = 1;

function extractParts(gltf, mats) {
  gltf.scene.updateMatrixWorld(true);
  const list = [];
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
    const shade = geo.attributes.color; // pişmiş gölge (varsa); part() yuva rengiyle çarpar
    for (const key of Object.keys(geo.attributes)) if (key !== 'position' && key !== 'normal') geo.deleteAttribute(key);
    if (shade) geo.setAttribute('shade', shade);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    // Aynı adlı materyal LOD'lar arasında tek örnek: tek çizim durumu, tek renk ayarı
    let mat = mats.get(o.material.name);
    if (!mat) {
      mat = o.material;
      mat.vertexColors = false;
      mat.metalness = Math.min(mat.metalness, 0.75); // ortam haritası yok: oyunun metal görünümüyle eşle
      mat.userData.shared = true;
      mats.set(mat.name, mat);
    }
    list.push({ geo, mat });
  });
  // Gölgesi tümüyle 1 olan parçada gltfpack veriyi atar; birleştirme için nitelik kümeleri eşitlenir
  if (list.some((p) => p.geo.attributes.shade)) {
    for (const { geo } of list) {
      if (geo.attributes.shade) continue;
      geo.setAttribute('shade', new THREE.BufferAttribute(new Uint8Array(geo.attributes.position.count * 4).fill(255), 4, true));
    }
  }
  return list;
}

/**
 * Modelleri oyun kurulmadan önce yükler; ardından bakeModel eşzamanlı kullanılabilir.
 * names verilmezse manifest'teki tüm modeller yüklenir. Yüklenemeyen model atlanır
 * (çağıran kod prosedürel yedeğe düşer).
 * @param {string[]} [names]
 */
export async function preloadModels(names) {
  let manifest = {};
  try {
    const r = await fetch(MODEL_URL('manifest.json'));
    if (r.ok) manifest = await r.json();
  } catch {
    /* manifest yok: yalnız LOD0 denenir */
  }
  const list = names || Object.keys(manifest);
  await Promise.all(
    list.map(async (name) => {
      try {
        const lods = manifest[name]?.lods ?? 0;
        const files = [`${name}.glb`];
        for (let k = 1; k <= lods; k++) files.push(`${name}.lod${k}.glb`);
        const mats = new Map();
        const gltfs = await Promise.all(files.map((f) => gltfLoader.loadAsync(MODEL_URL(f))));
        bakedSources.set(name, gltfs.map((g) => extractParts(g, mats)));
      } catch (e) {
        console.warn(`[model] ${name} yüklenemedi`, e);
      }
    }),
  );
}

/** Model önceden yüklendiyse true. */
export function hasModel(name) {
  return bakedSources.has(name);
}

/**
 * Modelin bir LOD seviyesindeki geometrileri materyal adına göre birleştirir (örn. { body, brass, dark, trim, glow }).
 * Çağıran kendi materyalini kullanır (kaplama sistemi için). Dönen geometriler çağırana aittir.
 * @param {string} name
 * @param {number} [lod=0]
 * @returns {Record<string, THREE.BufferGeometry>|null} model yoksa null
 */
export function modelGeometries(name, lod = 0) {
  const levels = bakedSources.get(name);
  if (!levels) return null;
  const list = levels[Math.min(lod, levels.length - 1)];
  const byMat = new Map();
  for (const { geo, mat } of list) {
    const arr = byMat.get(mat.name) || [];
    arr.push(geo.clone());
    byMat.set(mat.name, arr);
  }
  const out = {};
  for (const [k, geos] of byMat) {
    out[k] = geos.length > 1 ? mergeGeometries(geos, false) : geos[0];
    if (geos.length > 1) for (const g of geos) g.dispose();
    out[k].computeBoundingSphere();
    out[k].userData.fromModel = true;
  }
  return out;
}

/**
 * Modelin materyal yuvalarını vertex-color parçalara çevirir (part() çıktısı gibi; shellSink / kit.mesh ile birleşir).
 * colors: materyal adı → renk (örn. { body: skin.body, trim: skin.trim }); listede olmayan yuvalar modeldeki rengini alır.
 * Kaplama (skin) renkli kabuk gibi tek çizim çağrısında birleşmesi gereken modeller için. Model yoksa null.
 * @param {string} name
 * @param {Record<string, number|string|THREE.Color>} [colors]
 * @param {{p?:number[], r?:number[], s?:number[]|number}} [t] dönüşüm (part ile aynı)
 * @returns {THREE.BufferGeometry[]|null}
 */
export function modelParts(name, colors = {}, t = {}) {
  const levels = bakedSources.get(name);
  if (!levels) return null;
  const out = [];
  const seen = new Map();
  for (const { geo, mat } of levels[0]) {
    if (!seen.has(mat.name)) seen.set(mat.name, mat.color ? mat.color.getHex() : 0xffffff);
    const col = colors[mat.name] ?? seen.get(mat.name);
    const src = geo.clone();
    src.userData.fromModel = true;
    out.push(part(src, col, t));
    src.dispose();
  }
  return out;
}

function bakeLevel(list, matrices) {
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
    g.userData.fromModel = true;
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = mat.name;
    mesh.userData.fromModel = true;
    group.add(mesh);
  }
  return group;
}

/** Varsayılan LOD geçiş mesafeleri (m): LOD1'e, LOD2'ye */
export const LOD_DISTANCES = [14, 30];

/**
 * Bir modelin birçok kopyasını materyal başına TEK mesh'te birleştirir (az çizim çağrısı).
 * Modelin LOD'ları varsa THREE.LOD döner: kameraya uzaklığa göre sade sürüme geçer
 * (mesafe LOD nesnesinin orijinine, yani çağıranın grubunun orijinine göre ölçülür).
 * @param {string} name
 * @param {THREE.Matrix4[]} matrices her kopyanın dönüşümü
 * @param {{ distances?: number[] }} [opts]
 * @returns {THREE.Object3D|null} her seviyede materyal başına bir mesh (mesh.name = materyal adı)
 */
export function bakeModel(name, matrices, { distances = LOD_DISTANCES } = {}) {
  const levels = bakedSources.get(name);
  if (!levels || !matrices.length) return null;
  if (levels.length === 1) return bakeLevel(levels[0], matrices);
  const lod = new THREE.LOD();
  lod.userData.lodBase = [0, ...distances];
  levels.forEach((list, i) => lod.addLevel(bakeLevel(list, matrices), (lod.userData.lodBase[i] ?? 0) * lodScale));
  return lod;
}

/**
 * LOD mesafe çarpanını ayarlar ve verilen ağaçtaki mevcut LOD'lara uygular.
 * Kalite ayarı değişince çağrılır (düşük < 1 < yüksek).
 */
export function setLodScale(scale, root = null) {
  lodScale = scale;
  root?.traverse((o) => {
    if (!o.isLOD || !o.userData.lodBase) return;
    o.levels.forEach((lv, i) => (lv.distance = (o.userData.lodBase[i] ?? 0) * scale));
  });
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
