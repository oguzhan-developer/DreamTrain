// 9.3 NEON ŞEHİR — yağmurlu geleceğin parıldayan metropolü.
// Işıklı pencereli dev gökdelenler, hologram reklamlar, raylar üstünden geçen köprüler, ıslak zemin yansımaları,
// gökyüzü şeritlerinde akan uçan araç trafiği.
import * as THREE from 'three';
import { BiomeVisual, CORRIDOR } from '../BiomeBase.js';
import { kit } from '../kit.js';

const { part, merge, PRIM } = kit;
const TAU = Math.PI * 2;
const GY = -0.6; // biyomun zemin seviyesi (biomeConfig.neon.ground.y)

// ------------------------------------------------------------------ renk paleti
const CYAN = 0x3ff0ff;
const MAGENTA = 0xff3fbf;
const PINK = 0xff6ad8;
const AMBER = 0xffb040;
const VIOLET = 0x9a6aff;
const LIME = 0x8aff6a;
const NEON_TINTS = [CYAN, MAGENTA, AMBER, VIOLET, LIME, 0xff4a5a];
const BODY_D = 0x141828;
const BODY_M = 0x1c2034;
const BODY_L = 0x262b44;

// ------------------------------------------------------------------ ek ilkel şekiller
const CYL10 = new THREE.CylinderGeometry(0.5, 0.5, 1, 10, 1);
const RING = (() => {
  const g = new THREE.TorusGeometry(0.5, 0.06, 4, 16);
  g.rotateX(Math.PI / 2); // yatay halka
  return g;
})();
const FLAT = (() => {
  const g = new THREE.PlaneGeometry(1, 1);
  g.rotateX(-Math.PI / 2); // yere yatık düzlem
  return g;
})();
const QUAD = new THREE.PlaneGeometry(1, 1);
const TRI = new THREE.CircleGeometry(0.5, 3);

// ------------------------------------------------------------------ yardımcılar
/** HDR vertex renkli parça: renk k ile çarpılır, emissiveVC materyalinde kendiliğinden ışır. */
function gpart(geo, color, t, k = 2.2) {
  const g = part(geo, color, t);
  const a = g.attributes.color.array;
  for (let i = 0; i < a.length; i++) a[i] *= k;
  return g;
}

/** Vertex rengi 1'i aşan parçaları emissive yapar: gövde ve ışık tek çizim çağrısında. */
function emissiveVC(mat) {
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey();
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  float evcOn = step(1.001, max(max(vColor.r, vColor.g), vColor.b));
  vec3 evcGlow = vColor.rgb * evcOn;
  diffuseColor.rgb *= 1.0 - evcOn;`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += evcGlow;');
  };
  mat.customProgramCacheKey = () => `${prevKey}|evc`;
  return mat;
}

/** Hologram titreşimi: tarama çizgileri + ara sıra kırpışma (yamalı prop materyaline eklenir). */
function hologramFlicker(mat) {
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey();
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vScan; varying float vFlick;').replace(
      '#include <project_vertex>',
      `vScan = position.y;
  float hfl = sin(uTime * 13.0 + iPos.z * 0.7) * sin(uTime * 3.1 + iPos.x);
  vFlick = (hfl > 0.9 ? 0.2 : 1.0) * (0.85 + 0.15 * sin(uTime * 2.0 + iPos.z));
#include <project_vertex>`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vScan; varying float vFlick;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.a *= vFlick * (0.7 + 0.3 * sin(vScan * 9.0));');
  };
  mat.customProgramCacheKey = () => `${prevKey}|holo`;
  return mat;
}

const pick = (arr, r) => arr[Math.floor(r() * arr.length) % arr.length];

/** Engel lambası: düz renkli, yoğunluğu her karede ayarlanır. */
function lamp(hex) {
  const m = new THREE.MeshBasicMaterial({ color: hex });
  m.userData.base = new THREE.Color(hex);
  return m;
}
const setLamp = (m, s) => m.color.copy(m.userData.base).multiplyScalar(s);

// ------------------------------------------------------------------ prop geometrileri
function towerAGeo(r) {
  const p = [];
  const tiers = [
    [12, 34, 0],
    [9.4, 18, 34],
    [6, 9, 52],
  ];
  const winCols = [0x6ff8ff, 0xffd28a, 0xff7ad8, 0xbfd8ff, 0x6ff8ff];
  tiers.forEach(([w, h, y0], ti) => {
    p.push(part(PRIM.box, [BODY_D, BODY_M, BODY_L][ti], { p: [0, y0 + h / 2, 0], s: [w, h, w] }));
    p.push(gpart(PRIM.box, ti % 2 ? MAGENTA : CYAN, { p: [0, y0 + h - 0.2, 0], s: [w + 0.3, 0.25, w + 0.3] }, 2.6));
    for (let y = y0 + 1.6; y < y0 + h - 1; y += 2.2) {
      for (let f = 0; f < 4; f++) {
        if (r() < 0.35) continue;
        const lw = w * (0.3 + r() * 0.55);
        const off = (r() - 0.5) * (w - lw) * 0.9;
        const a = (f * Math.PI) / 2;
        const n = w / 2 + 0.04;
        p.push(gpart(PRIM.box, pick(winCols, r), { p: [Math.sin(a) * n + Math.cos(a) * off, y, Math.cos(a) * n - Math.sin(a) * off], r: [0, a, 0], s: [lw, 0.55, 0.08] }, 1.6 + r() * 0.6));
      }
    }
  });
  // dışa taşan dikey tabelalar
  p.push(part(PRIM.box, 0x0a0a14, { p: [6.4, 20, 3], s: [0.6, 17, 2.0] }));
  p.push(gpart(PRIM.box, MAGENTA, { p: [6.75, 20, 3], s: [0.1, 16, 1.6] }, 2.8));
  p.push(part(PRIM.box, 0x0a0a14, { p: [-6.4, 14, -2], s: [0.6, 12, 2.0] }));
  p.push(gpart(PRIM.box, CYAN, { p: [-6.75, 14, -2], s: [0.1, 11, 1.6] }, 2.8));
  // anten
  p.push(part(PRIM.cylLow, 0x2a2e3a, { p: [1.2, 65, 0.8], s: [0.35, 8, 0.35] }));
  p.push(part(PRIM.box, 0x2a2e3a, { p: [-1.5, 62.5, -1], s: [1.8, 2.5, 1.8] }));
  return merge(p);
}

function towerBGeo(r) {
  const p = [];
  p.push(part(CYL10, BODY_M, { p: [0, 20, 0], s: [12.5, 40, 12.5] })); // kaide
  p.push(part(CYL10, BODY_D, { p: [0, 56, 0], s: [10, 32, 10] }));
  for (let y = 5; y < 40; y += 5) p.push(gpart(RING, y % 10 ? CYAN : MAGENTA, { p: [0, y, 0], s: [12.8, 6, 12.8] }, 2.4));
  for (let y = 43; y < 72; y += 4.5) p.push(gpart(RING, (y | 0) % 2 ? VIOLET : CYAN, { p: [0, y, 0], s: [10.3, 6, 10.3] }, 2.6));
  // dikey pencere şeritleri
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    p.push(gpart(PRIM.box, r() < 0.5 ? 0xbff6ff : 0xffd8a0, { p: [Math.sin(a) * 6.3, 20, Math.cos(a) * 6.3], r: [0, a, 0], s: [0.7, 32, 0.1] }, 1.5));
  }
  // hologram disk platform
  p.push(part(CYL10, BODY_L, { p: [0, 40.5, 0], s: [18, 0.6, 18] }));
  p.push(gpart(CYL10, PINK, { p: [0, 40.2, 0], s: [18.4, 0.15, 18.4] }, 2.6));
  // taç ve kule ucu
  p.push(part(PRIM.cone, BODY_L, { p: [0, 78, 0], s: [10, 12, 10] }));
  p.push(gpart(RING, CYAN, { p: [0, 73, 0], s: [9.6, 6, 9.6] }, 3));
  p.push(part(PRIM.cylLow, 0x2a2e3a, { p: [0, 90, 0], s: [0.4, 14, 0.4] }));
  return merge(p);
}

function neonSignGeo(r) {
  const p = [];
  // direk ve sokak lambası (kol -X yönüne, raya doğru)
  p.push(part(PRIM.cylLow, 0x22252e, { p: [0, 4.6, 0], s: [0.35, 9.2, 0.35] }));
  p.push(part(PRIM.box, 0x22252e, { p: [-0.9, 9.1, 0], s: [1.8, 0.18, 0.25] }));
  p.push(gpart(PRIM.box, 0xe8ffff, { p: [-1.6, 8.95, 0], s: [0.6, 0.12, 0.4] }, 3));
  // dikey tabela panosu (gelen trene bakar)
  p.push(part(PRIM.box, 0x0a0a14, { p: [0.95, 5.6, 0], s: [1.7, 6.2, 0.3] }));
  for (const [x, y, w, h] of [
    [0.95, 8.7, 1.8, 0.1],
    [0.95, 2.5, 1.8, 0.1],
    [0.05, 5.6, 0.1, 6.3],
    [1.85, 5.6, 0.1, 6.3],
  ]) p.push(gpart(PRIM.box, 0xfff0ff, { p: [x, y, 0.16], s: [w, h, 0.08] }, 2.8));
  // katakana benzeri neon harf çizgileri
  for (let i = 0; i < 5; i++) {
    const y = 3.2 + i * 1.12;
    p.push(gpart(PRIM.box, 0xffffff, { p: [0.95, y + 0.3, 0.17], s: [0.9, 0.09, 0.06] }, 2.2));
    if (r() < 0.7) p.push(gpart(PRIM.box, 0xffffff, { p: [0.95 + (r() - 0.5) * 0.6, y, 0.17], r: [0, 0, (r() - 0.5) * 1.2], s: [0.09, 0.6, 0.06] }, 2.2));
  }
  // küçük yatay tabela + klima kutuları
  p.push(part(PRIM.box, 0x0a0a14, { p: [0.3, 1.6, 0.6], s: [1.6, 0.8, 0.2] }));
  p.push(gpart(PRIM.box, 0xffffff, { p: [0.3, 1.6, 0.71], s: [1.3, 0.12, 0.04] }, 2.4));
  return merge(p);
}

function holoGeo() {
  const p = [];
  p.push(part(QUAD, 0x203a6a, { s: [14, 8, 1] }));
  for (const [x, y, w, h] of [
    [0, 3.95, 14.2, 0.2],
    [0, -3.95, 14.2, 0.2],
    [-7.05, 0, 0.2, 8],
    [7.05, 0, 0.2, 8],
  ]) p.push(part(QUAD, 0xffffff, { p: [x, y, 0.01], s: [w, h, 1] }));
  p.push(part(PRIM.torus, 0xffffff, { p: [-3.6, 0.2, 0.02], s: [4.6, 4.6, 0.1] }));
  p.push(part(TRI, 0xdfffff, { p: [-3.4, 0.2, 0.02], s: [2.2, 2.2, 1] }));
  for (const [y, w] of [
    [1.8, 5.2],
    [0.5, 4.0],
    [-0.8, 4.6],
    [-2.3, 2.6],
  ]) p.push(part(QUAD, 0xc8e8ff, { p: [1.0 + w / 2, y, 0.02], s: [w, y === 1.8 ? 0.9 : 0.4, 1] }));
  // projeksiyon ışınları (alt kenardan)
  p.push(part(TRI, 0x406080, { p: [0, -5.2, -0.01], r: [0, 0, Math.PI], s: [5, 3, 1] }));
  return merge(p);
}

function puddleGeo() {
  return merge([
    part(FLAT, 0xffffff, { p: [0, 0, 0], s: [0.7, 1, 9] }),
    part(FLAT, 0x8a8a8a, { p: [0.9, 0.005, 1.5], s: [0.35, 1, 6] }),
    part(FLAT, 0x5a5a5a, { p: [-0.8, 0.01, -1.0], s: [0.5, 1, 11] }),
  ]);
}

function bridgeGeo() {
  const p = [];
  p.push(part(PRIM.box, BODY_M, { p: [0, 17, 0], s: [130, 1.4, 7] }));
  p.push(part(PRIM.box, 0x1a2a4a, { p: [0, 18.4, 3.2], s: [130, 1.4, 0.15] }));
  p.push(part(PRIM.box, 0x1a2a4a, { p: [0, 18.4, -3.2], s: [130, 1.4, 0.15] }));
  p.push(gpart(PRIM.box, MAGENTA, { p: [0, 19.15, 3.3], s: [130, 0.14, 0.14] }, 2.8));
  p.push(gpart(PRIM.box, MAGENTA, { p: [0, 19.15, -3.3], s: [130, 0.14, 0.14] }, 2.8));
  p.push(gpart(PRIM.box, CYAN, { p: [0, 16.25, 0], s: [130, 0.1, 0.8] }, 2.8));
  for (let x = -60; x <= 60; x += 8) p.push(gpart(PRIM.box, 0xe8ffff, { p: [x, 16.2, 2.6], s: [1.2, 0.1, 0.5] }, 2.2));
  for (const x of [-42, -13, 13, 42]) {
    p.push(part(PRIM.box, BODY_D, { p: [x, 8.15, 0], s: [2.2, 16.3, 2.2] }));
    for (const y of [3, 7, 11]) p.push(gpart(PRIM.box, Math.abs(x) < 20 ? CYAN : VIOLET, { p: [x, y, 0], s: [2.35, 0.2, 2.35] }, 2.4));
    p.push(part(PRIM.box, BODY_M, { p: [x - Math.sign(x) * 1.6, 14.6, 0], r: [0, 0, Math.sign(x) * 0.7], s: [0.6, 5, 1.6] }));
  }
  // köprüden sarkan tabela (alt kenarı y ≈ 13.3)
  p.push(part(PRIM.box, 0x0a0a14, { p: [0, 14.6, 3.0], s: [12, 2.6, 0.4] }));
  for (const [x, y, w, h] of [
    [0, 15.85, 12.1, 0.12],
    [0, 13.35, 12.1, 0.12],
    [-6.0, 14.6, 0.12, 2.6],
    [6.0, 14.6, 0.12, 2.6],
  ]) p.push(gpart(PRIM.box, CYAN, { p: [x, y, 3.22], s: [w, h, 0.06] }, 2.8));
  for (let i = 0; i < 7; i++) p.push(gpart(PRIM.box, i % 2 ? MAGENTA : 0xffd28a, { p: [-4.5 + i * 1.5, 14.6, 3.23], r: [0, 0, i % 3 ? 0 : Math.PI / 2], s: [1.0, 0.18, 0.05] }, 2.6));
  return merge(p);
}

// ------------------------------------------------------------------ uzak katman geometrileri
function skylineGeo(r, { span = 1000, n = 60, hMin = 30, hMax = 140, body = 0x1a0c2e, winK = 1.8, mega = false } = {}) {
  const p = [];
  const wins = [0x6ff8ff, 0xff7ad8, 0xffd28a, 0xbfa8ff];
  for (let i = 0; i < n; i++) {
    const x = -span / 2 + (i / n) * span + (r() - 0.5) * 10;
    const h = hMin + Math.pow(r(), 1.6) * (hMax - hMin);
    const w = 10 + r() * 16;
    p.push(part(PRIM.box, r() < 0.5 ? body : 0x22103a, { p: [x, h / 2, (r() - 0.5) * 30], s: [w, h, 10] }));
    const k = 2 + Math.floor(r() * 4);
    for (let j = 0; j < k; j++) {
      const wy = h * (0.15 + r() * 0.8);
      p.push(part(PRIM.box, pick(wins, r), { p: [x + (r() - 0.5) * w * 0.6, wy, 5.2], s: [w * (0.2 + r() * 0.4), 0.9 + r() * 2, 0.2] }));
    }
    if (r() < 0.3) p.push(part(PRIM.box, 0xff2a3a, { p: [x, h + 1.5, 0], s: [1.2, 1.2, 1.2] }));
  }
  if (mega) {
    // ufuktaki dev arkoloji kulesi
    p.push(part(PRIM.box, body, { p: [60, 150, -40], s: [60, 300, 40] }));
    p.push(part(PRIM.box, 0x22103a, { p: [60, 330, -40], s: [36, 60, 30] }));
    p.push(part(PRIM.cylLow, body, { p: [60, 400, -40], s: [3, 80, 3] }));
    for (let y = 20; y < 300; y += 14) p.push(part(PRIM.box, y % 28 ? 0x6ff8ff : 0xff7ad8, { p: [60, y, -19.8], s: [52, 1.2, 0.2] }));
    p.push(part(PRIM.box, 0xff4fd8, { p: [60, 362, -24.8], s: [36, 2, 0.2] }));
  }
  const g = merge(p);
  // pencere renklerini HDR'a taşı (MeshBasic + tonemap → bloom)
  const c = g.attributes.color.array;
  for (let i = 0; i < c.length; i += 3) {
    const mx = Math.max(c[i], c[i + 1], c[i + 2]);
    if (mx > 0.3) {
      c[i] *= winK;
      c[i + 1] *= winK;
      c[i + 2] *= winK;
    }
  }
  return g;
}

// ------------------------------------------------------------------ canlı geometrileri
function carGeo() {
  return merge([
    part(PRIM.box, 0x2a2e44, { p: [0, 0, 0], s: [1.7, 0.5, 3.6] }),
    part(PRIM.sphere, 0x3a4060, { p: [0, 0.35, -0.2], s: [1.35, 0.6, 1.9] }),
    part(PRIM.box, 0x1a1c28, { p: [0, -0.05, -1.5], s: [2.6, 0.12, 0.6] }), // arka kanatçık
    gpart(PRIM.box, 0xffffff, { p: [-0.55, 0.02, 1.81], s: [0.4, 0.16, 0.05] }, 3.2),
    gpart(PRIM.box, 0xffffff, { p: [0.55, 0.02, 1.81], s: [0.4, 0.16, 0.05] }, 3.2),
    gpart(PRIM.box, 0xff2a4a, { p: [0, 0.05, -1.81], s: [1.4, 0.12, 0.05] }, 3.2),
    gpart(PRIM.box, 0xff2a4a, { p: [-0.6, 0.05, -4.3], s: [0.1, 0.06, 5] }, 1.4), // ışık izi
    gpart(PRIM.box, 0xff2a4a, { p: [0.6, 0.05, -4.3], s: [0.1, 0.06, 5] }, 1.4),
    gpart(PRIM.box, CYAN, { p: [0, -0.3, 0], s: [1.2, 0.05, 2.8] }, 2.4),
  ]);
}

// ==================================================================================
export default class NeonBiome extends BiomeVisual {
  static id = 'neon';

  buildProps() {
    const r = Math.random;
    const cityMat = () => emissiveVC(kit.vcStandard({ roughness: 0.32, metalness: 0.55 }));
    // kule tepelerindeki uyarı ışıkları için halka tampon (x, y, z)
    this.beaconBuf = new Float32Array(64 * 3).fill(1e9);
    this.beaconHead = 0;
    const addBeacon = (x, y, z) => {
      const i = this.beaconHead * 3;
      this.beaconBuf[i] = x;
      this.beaconBuf[i + 1] = y;
      this.beaconBuf[i + 2] = z;
      this.beaconHead = (this.beaconHead + 1) % 64;
    };
    const tints = [0xffffff, 0xbfefff, 0xffc8f0, 0xfff0c8, 0xd8ccff];

    // 1) Basamaklı gökdelenler
    this.addKind({
      name: 'towersA',
      geometry: towerAGeo(r),
      material: cityMat(),
      perChunk: 8,
      colors: true,
      place: (c) => {
        const n = c.rng.int(5, 8);
        for (let i = 0; i < n; i++) {
          const sxz = c.rng.range(0.8, 1.6);
          const sy = c.rng.range(0.6, 1.9);
          const x = c.side() * (CORRIDOR + 9 * sxz + c.rng.range(2, 120));
          const d = c.d();
          if (c.add(x, GY, d, { rotY: c.rng.int(0, 3) * (Math.PI / 2) + c.rng.range(-0.1, 0.1), sx: sxz, sy, sz: sxz, color: c.rng.pick(tints) })) addBeacon(x, GY + 69 * sy + 0.8, -d);
        }
      },
    });

    // 2) Işık halkalı silindir kuleler
    this.addKind({
      name: 'towersB',
      geometry: towerBGeo(r),
      material: cityMat(),
      perChunk: 4,
      colors: true,
      place: (c) => {
        const n = c.rng.int(1, 4);
        for (let i = 0; i < n; i++) {
          const sxz = c.rng.range(0.8, 1.4);
          const sy = c.rng.range(0.7, 1.6);
          const x = c.side() * (CORRIDOR + 10 * sxz + c.rng.range(10, 130));
          const d = c.d();
          if (c.add(x, GY, d, { rotY: c.rng.range(0, TAU), sx: sxz, sy, sz: sxz, color: c.rng.pick(tints) })) addBeacon(x, GY + 97 * sy, -d);
        }
      },
    });

    // 3) Ray kenarı neon tabelalar ve sokak lambaları
    this.addKind({
      name: 'neonSigns',
      geometry: neonSignGeo(r),
      material: cityMat(),
      perChunk: 9,
      colors: true,
      place: (c) => {
        const n = c.rng.int(4, 9);
        for (let i = 0; i < n; i++) {
          const x = c.side() * c.rng.range(11, 24);
          c.add(x, GY, c.d(), { rotY: (x > 0 ? 0 : Math.PI) + c.rng.range(-0.15, 0.15), scale: c.rng.range(0.9, 1.25), color: c.rng.pick(NEON_TINTS) });
        }
      },
    });

    // 4) Hologram reklam panoları (eklemeli, titreşimli)
    const holoMat = kit.vcBasic({ transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    holoMat.color.setScalar(1.5);
    const holo = this.addKind({
      name: 'holoAds',
      geometry: holoGeo(),
      material: holoMat,
      perChunk: 5,
      colors: true,
      sway: 0,
      place: (c) => {
        const n = c.rng.int(2, 5);
        for (let i = 0; i < n; i++) {
          const s = c.rng.range(0.8, 1.6);
          const x = c.side() * (CORRIDOR + 8 * s + c.rng.range(2, 50));
          c.add(x, c.rng.range(11, 32), c.d(), { rotY: (x > 0 ? -0.75 : 0.75) + c.rng.range(-0.2, 0.2), scale: s, color: c.rng.pick([CYAN, MAGENTA, AMBER, VIOLET, 0x6affc8]) });
        }
      },
    });
    hologramFlicker(holo.mesh.material);

    // 5) Islak zeminde neon yansımaları
    const pudMat = kit.vcBasic({ transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false });
    pudMat.color.setScalar(1.2);
    this.addKind({
      name: 'puddles',
      geometry: puddleGeo(),
      material: pudMat,
      perChunk: 12,
      colors: true,
      place: (c) => {
        const n = Math.round(12 * Math.max(0.5, c.quality));
        for (let i = 0; i < n; i++) c.add(c.side() * c.rng.range(CORRIDOR + 1, 28), GY + 0.05, c.d(), { rotY: c.rng.range(-0.15, 0.15), sx: c.rng.range(0.8, 2.2), sy: 1, sz: c.rng.range(0.6, 1.6), color: c.rng.pick(NEON_TINTS) });
      },
    });

    // 6) Rayların üzerinden geçen yüksek köprüler
    this.addKind({
      name: 'skyBridges',
      geometry: bridgeGeo(),
      material: cityMat(),
      perChunk: 1,
      place: (c) => {
        if (c.rng.chance(0.5)) c.add(0, GY, c.start + c.len * c.rng.range(0.15, 0.85), { sy: c.rng.range(1, 1.5) });
      },
    });
  }

  buildFar() {
    const r = Math.random;
    const vc = (opacity = 1) => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
    // ufuktaki dev şehir silüeti (iki katman)
    const back = new THREE.Mesh(skylineGeo(r, { span: 1600, n: 70, hMin: 60, hMax: 240, body: 0x1e0c34, winK: 1.6, mega: true }), vc(1));
    back.position.set(0, GY - 2, -950);
    this.addFar(back, { parallax: 0 });
    const midMat = vc(1);
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(skylineGeo(r, { span: 500, n: 30, hMin: 40, hMax: 170, body: 0x160a28, winK: 2 }), midMat);
      m.position.set((i ? 1 : -1) * (300 + r() * 80), GY - 2, -520 - i * 160);
      this.addFar(m, { parallax: 0.03, zMin: -1000, zMax: -400 });
    }
    // gökyüzünü tarayan projektörler
    this.searchlights = [];
    const beamGeo = new THREE.ConeGeometry(16, 300, 16, 1, true);
    beamGeo.rotateX(Math.PI);
    beamGeo.translate(0, 150, 0);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(beamGeo, beamMat);
      b.position.set((i % 2 ? 1 : -1) * (130 + i * 60), GY, -480 - i * 90);
      this.addFar(b, { parallax: 0 });
      this.searchlights.push(b);
    }
    // arkoloji tacındaki parıltı
    const crown = kit.halo(0xff4fd8, 160, 0.5);
    crown.material = crown.material.clone();
    crown.material.fog = false;
    crown.position.set(60, GY + 360, -990);
    this.addFar(crown, { parallax: 0 });
    this.crown = crown;
  }

  buildLife() {
    // Uçan araç trafiği: gökyüzü şeritlerinde akan InstancedMesh
    this.lanes = [
      { axis: 0, x: -24, y: 15, z: 0, dir: 1, speed: 32 },
      { axis: 0, x: 27, y: 19, z: 0, dir: -1, speed: 26 },
      { axis: 0, x: -52, y: 28, z: 0, dir: -1, speed: 30 },
      { axis: 0, x: 58, y: 34, z: 0, dir: 1, speed: 36 },
      { axis: 0, x: -95, y: 44, z: 0, dir: 1, speed: 40 },
      { axis: 1, x: 0, y: 30, z: -220, dir: 1, speed: 38 },
      { axis: 1, x: 0, y: 48, z: -420, dir: -1, speed: 44 },
    ];
    this.carCount = 63;
    const carMat = emissiveVC(kit.vcStandard({ roughness: 0.3, metalness: 0.6 }));
    this.cars = new THREE.InstancedMesh(carGeo(), carMat, this.carCount);
    this.cars.frustumCulled = false;
    this.cars.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.carCount * 3), 3);
    const tint = new THREE.Color();
    const tints = [0xffffff, 0xffd0f0, 0xd0f0ff, 0xfff0c0, 0xe0d0ff];
    this.carLane = new Uint8Array(this.carCount);
    this.carPos = new Float32Array(this.carCount); // şerit ekseni boyunca konum
    for (let i = 0; i < this.carCount; i++) {
      this.carLane[i] = i % this.lanes.length;
      const ln = this.lanes[this.carLane[i]];
      this.carPos[i] = ln.axis === 0 ? 40 - Math.random() * 740 : (Math.random() - 0.5) * 700;
      tint.set(tints[i % tints.length]);
      this.cars.setColorAt(i, tint);
    }
    this.carsInit = false;

    // Kule tepelerinde yanıp sönen kırmızı ikaz ışıkları
    const bMat = new THREE.MeshBasicMaterial({ color: 0xff2a3a });
    bMat.color.multiplyScalar(3.5);
    this.beacons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.9, 8, 6), bMat, 64);
    this.beacons.frustumCulled = false;

    this.life.add(this.cars, this.beacons);
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    this._zero = new THREE.Matrix4().makeScale(0, 0, 0);
  }

  _set(mesh, i, x, y, z, rx, ry, rz, s) {
    this._v.set(x, y, z);
    this._e.set(rx, ry, rz);
    this._q.setFromEuler(this._e);
    this._s.set(s, s, s);
    this._m.compose(this._v, this._q, this._s);
    mesh.setMatrixAt(i, this._m);
  }

  updateLife(dt, t, view) {
    const camZ = view.camera.position.z;
    const camX = view.camera.position.x;

    if (this.searchlights) {
      for (let i = 0; i < this.searchlights.length; i++) {
        const b = this.searchlights[i];
        b.rotation.z = Math.sin(t * 0.25 + i * 2.1) * 0.5;
        b.rotation.x = Math.cos(t * 0.19 + i * 1.3) * 0.22 - 0.1;
      }
      this.crown.material.opacity = 0.4 + Math.sin(t * 1.3) * 0.12;
    }

    // şerit başlangıçlarını kameraya göre yerleştir (ilk karede)
    if (!this.carsInit) {
      this.carsInit = true;
      for (let i = 0; i < this.carCount; i++) if (this.lanes[this.carLane[i]].axis === 0) this.carPos[i] += camZ;
      for (const ln of this.lanes) if (ln.axis === 1) ln.z += camZ;
    }
    for (const ln of this.lanes) {
      if (ln.axis === 1 && ln.z > camZ + 30) {
        ln.z = camZ - 260 - Math.random() * 280;
        ln.y = 26 + Math.random() * 26;
      }
    }
    for (let i = 0; i < this.carCount; i++) {
      const ln = this.lanes[this.carLane[i]];
      let p = this.carPos[i] + ln.dir * ln.speed * dt;
      const bob = Math.sin(t * 1.7 + i * 1.3) * 0.4;
      if (ln.axis === 0) {
        if (p > camZ + 40) p -= 740;
        else if (p < camZ - 700) p += 740;
        this.carPos[i] = p;
        this._set(this.cars, i, ln.x + Math.sin(i * 2.3) * 2.5, ln.y + bob + (i % 3) * 1.6, p, 0, ln.dir > 0 ? 0 : Math.PI, Math.sin(t + i) * 0.05, 1.4);
      } else {
        if (p > camX + 350) p -= 700;
        else if (p < camX - 350) p += 700;
        this.carPos[i] = p;
        this._set(this.cars, i, p, ln.y + bob + (i % 3) * 1.6, ln.z + (i % 2) * 6, 0, ln.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 1.4);
      }
    }
    this.cars.instanceMatrix.needsUpdate = true;

    // ikaz ışıkları: kule tepelerinde, açılma dalgasının ötesindekiler gizli
    const buf = this.beaconBuf;
    const reveal = this.uRevealZ.value;
    for (let i = 0; i < 64; i++) {
      const z = buf[i * 3 + 2];
      const on = Math.sin(t * 2.4 + i * 1.7) > 0.2;
      if (!on || z > 1e8 || z < reveal - 15 || z > camZ + 20) {
        this.beacons.setMatrixAt(i, this._zero);
      } else {
        this._set(this.beacons, i, buf[i * 3], buf[i * 3 + 1], z, 0, 0, 0, 1 + (z < camZ - 300 ? 1.5 : 0));
      }
    }
    this.beacons.instanceMatrix.needsUpdate = true;
  }

  /** Gökyüzünde dev bir hologram reklam panosu açılır. */
  createSpectacle(view) {
    const g = new THREE.Group();
    const W = 120;
    const H = 64;
    const N = 8;
    const disposables = [];
    const track = (o) => (disposables.push(o), o);

    // çerçeve
    const frameMat = track(kit.vcBasic({ transparent: true, fog: false }));
    const fp = [
      gpart(PRIM.box, MAGENTA, { p: [0, H / 2, 0], s: [W + 4, 1.3, 1.3] }, 3),
      gpart(PRIM.box, MAGENTA, { p: [0, -H / 2, 0], s: [W + 4, 1.3, 1.3] }, 3),
      gpart(PRIM.box, CYAN, { p: [-W / 2 - 1.5, 0, 0], s: [1.3, H, 1.3] }, 3),
      gpart(PRIM.box, CYAN, { p: [W / 2 + 1.5, 0, 0], s: [1.3, H, 1.3] }, 3),
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => gpart(PRIM.sphere, 0xffffff, { p: [sx * (W / 2 + 1.5), sy * (H / 2), 0], s: 3.2 }, 3))),
      part(PRIM.box, 0x14162a, { p: [0, -H / 2 - 7, -3], s: [6, 14, 3] }), // taşıyıcı direk
    ];
    const frame = new THREE.Mesh(merge(fp), frameMat);
    track(frame.geometry);
    g.add(frame);

    // açılan şeritler: üstte macenta → altta camgöbeği degrade
    const stripGeo = track(new THREE.PlaneGeometry(W / N - 0.5, H - 1.6, 1, 8));
    const pos = stripGeo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const top = new THREE.Color(0xff3fd8);
    const bot = new THREE.Color(0x2fd8ff);
    const cc = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      cc.copy(bot).lerp(top, pos.getY(i) / H + 0.5);
      cols[i * 3] = cc.r;
      cols[i * 3 + 1] = cc.g;
      cols[i * 3 + 2] = cc.b;
    }
    stripGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const stripMat = track(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    const strips = [];
    const order = [];
    for (let i = 0; i < N; i++) {
      const m = new THREE.Mesh(stripGeo, stripMat);
      m.position.x = -W / 2 + (i + 0.5) * (W / N);
      m.rotation.y = Math.PI / 2;
      m.scale.y = 0.001;
      g.add(m);
      strips.push(m);
      order.push(Math.floor(Math.abs(i - (N - 1) / 2)));
    }

    // içerik: yazı, tel kafes gezegen ve halka, tarama çizgisi
    const tex = track(kit.textTexture('RÜYA TRENİ', { w: 1024, h: 256, font: 'bold 150px Nunito, sans-serif', color: '#e8fdff', stroke: '#ff3fd8' }));
    const textMat = track(new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    const text = new THREE.Mesh(track(new THREE.PlaneGeometry(84, 21)), textMat);
    text.position.set(12, -14, 0.8);
    const planetMat = track(new THREE.MeshBasicMaterial({ color: 0x6ff8ff, wireframe: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    const planet = new THREE.Mesh(track(new THREE.IcosahedronGeometry(11, 1)), planetMat);
    planet.position.set(-36, 10, 4);
    const ringMat = track(new THREE.MeshBasicMaterial({ color: 0xff4fd8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(17, 0.45, 6, 48)), ringMat);
    ring.position.copy(planet.position);
    ring.rotation.set(1.2, 0, 0.3);
    const scanMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    const scan = new THREE.Mesh(track(new THREE.PlaneGeometry(W - 2, 1.0)), scanMat);
    scan.position.z = 0.6;
    g.add(text, planet, ring, scan);
    // arka parıltılar
    const glowA = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: kit.glowTexture(), color: 0xff3fd8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
    glowA.scale.set(220, 140, 1);
    glowA.position.z = -6;
    const glowB = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: kit.glowTexture(), color: 0x3ff0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
    glowB.scale.set(140, 90, 1);
    glowB.position.set(-30, 10, -4);
    g.add(glowA, glowB);
    view.scene.add(g);

    const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
    const spark = { x: 0, y: 0, z: 0, count: 16, speed: 9, spread: [0.6, 1, 0.6], dir: [0, 0, 0.3], color: 0xff6ad8, color2: 0x6ff8ff, life: 1.2, size: 2.4, sizeEnd: 0.2, gravity: 9, drag: 0.6 };
    const fired = new Uint8Array(N);
    const DUR = 17;
    let t = 0;
    let stage = 0;
    view.bus?.emit('sfx', { id: 'whoosh' });
    return {
      update(dt) {
        t += dt;
        const cam = view.camera.position;
        const rel = -340 + t * 11;
        g.position.set(cam.x, 50, cam.z + rel);
        const out = 1 - smooth((t - 14.6) / 2.2);
        // çerçeve: çizgiden açılır, sonda kapanır
        frame.scale.set(0.3 + smooth(t / 0.8) * 0.7, Math.max(0.02, smooth((t - 0.3) / 1.3) * (0.15 + 0.85 * out)), 1);
        frameMat.opacity = Math.min(1, t * 2) * (0.25 + 0.75 * out);
        if (stage === 0 && t > 1.6) {
          stage = 1;
          view.bus?.emit('sfx', { id: 'chime' });
        }
        // şeritler merkezden dışa doğru sırayla açılır
        const flick = Math.sin(t * 17) * Math.sin(t * 5.3) > 0.85 ? 0.45 : 1;
        for (let i = 0; i < N; i++) {
          const s0 = 1.6 + order[i] * 0.55;
          const e = smooth((t - s0) / 0.7) * out;
          strips[i].rotation.y = (Math.PI / 2) * (1 - e);
          strips[i].scale.y = Math.max(0.001, e);
          if (!fired[i] && t > s0) {
            fired[i] = 1;
            const ps = view.particles;
            if (ps) {
              spark.x = g.position.x + strips[i].position.x;
              spark.z = g.position.z + 1;
              spark.y = g.position.y + H / 2;
              ps.glow.emit(spark);
              spark.y = g.position.y - H / 2;
              ps.glow.emit(spark);
            }
          }
        }
        stripMat.opacity = 0.34 * flick;
        // içerik
        if (stage === 1 && t > 4.4) {
          stage = 2;
          view.bus?.emit('sfx', { id: 'sparkle' });
        }
        const c = smooth((t - 4.4) / 1.4) * out;
        const glitch = Math.sin(t * 23) * Math.sin(t * 3.7) > 0.8;
        textMat.opacity = c * (glitch ? 0.35 : 1) * (t < 5.2 ? (Math.sin(t * 40) > 0 ? 1 : 0.2) : 1);
        text.position.x = 12 + (glitch ? Math.sin(t * 90) * 1.5 : 0);
        planetMat.opacity = c * 0.7 * flick;
        ringMat.opacity = c * 0.85;
        planet.rotation.y = t * 0.5;
        planet.rotation.x = t * 0.2;
        ring.rotation.z = 0.3 + t * 0.35;
        scan.position.y = H / 2 - ((t * 0.45) % 1) * H;
        scanMat.opacity = c * 0.6;
        glowA.material.opacity = smooth((t - 1.5) / 3) * 0.32 * out;
        glowB.material.opacity = c * 0.35;
        return t < DUR;
      },
      dispose() {
        view.scene.remove(g);
        for (const o of disposables) o.dispose();
      },
    };
  }

  // ---------------------------------------------------------------- yolcular
  static passengers = [
    {
      id: 'robot',
      name: 'Robot',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const PI = Math.PI;
        const STEEL = 0xb8c0d0;
        const STEEL_D = 0x9aa2b4;
        const DARK = 0x3a3e4a;
        const pp = k.personParts({ body: 0x8a94a8, skin: DARK, legs: 0x4a5060, head: 0x5a6070, shoes: 0x2a2e38 });
        const ctr = (g) => (g.computeBoundingBox(), g.boundingBox.getCenter(new THREE.Vector3()));
        const sit = ctr(pp[0]).z > 0.13;
        // kol ekseni boyunca nokta ve yön (t<0 bileğe doğru), duruşa göre
        const arm = (x, t) => (sit ? { p: [x * (0.255 - 0.045 * t), 1.045 + 0.878 * t, 0.135 - 0.479 * t], r: [-0.5, 0, x * 0.05] } : { p: [x * (0.255 - 0.055 * t), 1.06 + 0.998 * t, 0], r: [0, 0, x * 0.055] });
        const parts = [
          ...pp,
          // kutu kafa, tepe plakası, kulak cıvataları, boyun bileziği
          pt(P.box, STEEL, { p: [0, 1.62, 0], s: [0.44, 0.38, 0.4] }),
          pt(P.box, STEEL_D, { p: [0, 1.82, 0], s: [0.46, 0.04, 0.42] }),
          pt(P.cylLow, DARK, { p: [0, 1.38, 0], s: [0.16, 0.12, 0.16] }),
          pt(P.cylLow, 0x5a6070, { p: [0, 1.325, 0], s: [0.3, 0.05, 0.3] }),
          // ağız ızgarası
          pt(P.box, DARK, { p: [0, 1.52, 0.202], s: [0.2, 0.05, 0.01] }),
          ...[-0.07, -0.023, 0.023, 0.07].map((x) => pt(P.box, STEEL_D, { p: [x, 1.52, 0.209], s: [0.012, 0.05, 0.008] })),
          // anten
          pt(P.cylLow, DARK, { p: [0.12, 1.93, 0], s: [0.03, 0.22, 0.03] }),
          // göğüs plakası: çerçeve ve havalandırma
          pt(P.box, STEEL, { p: [0, 1.08, 0.12], s: [0.4, 0.4, 0.2] }),
          pt(P.cylLow, DARK, { p: [0, 1.14, 0.222], r: [PI / 2, 0, 0], s: [0.16, 0.02, 0.16] }),
          pt(P.box, DARK, { p: [0, 0.93, 0.222], s: [0.26, 0.05, 0.01] }),
          // kemer ve tokası
          pt(new THREE.TorusGeometry(0.5, 0.05, 6, 28), DARK, { p: [0, 0.74, 0], r: [PI / 2, 0, 0], s: [0.47, 0.34, 0.5] }),
          pt(P.box, STEEL_D, { p: [0, 0.74, 0.18], s: [0.08, 0.06, 0.02] }),
          // enerji ünitesi (sırtta, gövdeden dar) ve egzoz boruları
          pt(P.box, 0x6a7080, { p: [0, 1.1, -0.24], s: [0.34, 0.4, 0.14] }),
          pt(P.cylLow, DARK, { p: [-0.1, 1.38, -0.24], s: [0.07, 0.14, 0.07] }),
          pt(P.cylLow, DARK, { p: [0.1, 1.38, -0.24], s: [0.07, 0.14, 0.07] }),
        ];
        for (const x of [-1, 1]) {
          const sh = arm(x, 0.3);
          const el = arm(x, 0);
          const wr = arm(x, -0.25);
          parts.push(
            pt(P.cylLow, 0x5a6070, { p: [x * 0.26, 1.62, 0], r: [0, 0, PI / 2], s: [0.12, 0.08, 0.12] }), // kulak cıvatası
            pt(P.box, STEEL_D, { p: [x * 0.3, 1.37, 0], r: [0, 0, -x * 0.25], s: [0.22, 0.06, 0.26] }), // omuz zırhı
            pt(P.sphere, DARK, { p: sh.p, s: 0.17 }), // omuz eklemi
            pt(P.cylLow, STEEL_D, { p: el.p, r: el.r, s: [0.17, 0.05, 0.17] }), // dirsek bileziği
            pt(P.cylLow, DARK, { p: wr.p, r: wr.r, s: [0.16, 0.07, 0.16] }), // bilek kelepçesi
            pt(P.sphere, STEEL_D, { p: ctr(pp[x < 0 ? 6 : 7]).toArray(), s: [0.14, 0.15, 0.14] }), // pençe el
            pt(P.cylLow, STEEL_D, { p: [x * 0.13, 0.44, 0], s: [0.23, 0.05, 0.23] }), // diz bileziği
            pt(P.cylLow, DARK, { p: [x * 0.13, 0.2, 0], s: [0.22, 0.07, 0.22] }), // bilek
          );
        }
        const g = new THREE.Group();
        g.add(k.mesh(parts, { metal: true }));
        g.add(
          k.glowMesh(
            [
              pt(P.box, CYAN, { p: [0, 1.65, 0.208], s: [0.34, 0.08, 0.02] }), // vizör
              pt(P.sphere, 0xff3a4a, { p: [0.12, 2.05, 0], s: 0.07 }), // anten ucu
              pt(P.cylLow, CYAN, { p: [0, 1.14, 0.226], r: [PI / 2, 0, 0], s: [0.09, 0.02, 0.09] }), // enerji çekirdeği
              pt(P.box, LIME, { p: [-0.09, 1.0, 0.226], s: [0.05, 0.05, 0.02] }),
              pt(P.box, AMBER, { p: [0.09, 1.0, 0.226], s: [0.05, 0.05, 0.02] }),
              pt(P.box, CYAN, { p: [0, 1.1, -0.315], s: [0.2, 0.03, 0.02] }), // sırt pil şeridi
            ],
            2.6,
          ),
        );
        return g;
      },
    },
    {
      id: 'holoWorker',
      name: 'Hologram İşçi',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const PI = Math.PI;
        const ORANGE = 0xff9a2a;
        const pp = k.personParts({ body: 0x2fb8ff, skin: 0x6ad8ff, legs: 0x2a7ad8, shoes: 0x1a4a98 });
        const ctr = (g) => (g.computeBoundingBox(), g.boundingBox.getCenter(new THREE.Vector3()));
        const hand = ctr(pp[7]); // hologram ekran sağ elin önünde belirir
        const parts = [
          ...pp,
          // baret: kenar halkası üstünde yarım küre, tepe nervürü
          pt(P.cylLow, 0xffd040, { p: [0, 1.66, 0.03], s: [0.54, 0.03, 0.58] }),
          pt(new THREE.SphereGeometry(0.5, 18, 10, 0, PI * 2, 0, PI * 0.5), 0xffd040, { p: [0, 1.655, 0], s: 0.47 }),
          pt(new THREE.TorusGeometry(0.235, 0.02, 6, 16, PI), 0xe8b020, { p: [0, 1.655, 0], r: [0, PI / 2, 0], s: [1.04, 1.04, 1.4] }),
          // alet kemeri, yelek üzerindeki yansıtıcı şeritler
          pt(new THREE.TorusGeometry(0.5, 0.05, 6, 28), 0x5a3a1a, { p: [0, 0.74, 0], r: [PI / 2, 0, 0], s: [0.47, 0.34, 0.5] }),
          pt(RING, 0xe8f4ff, { p: [0, 1.13, 0], s: [0.47, 0.5, 0.35] }),
          pt(RING, 0xe8f4ff, { p: [0, 0.92, 0], s: [0.47, 0.5, 0.35] }),
          // kimlik kartı
          pt(P.box, 0xe8f4ff, { p: [-0.12, 1.2, 0.155], r: [0, -0.3, 0], s: [0.07, 0.05, 0.012] }),
        ];
        // yansıtıcı turuncu yelek: iki ön, iki arka panel; alet kılıfları
        for (const x of [-1, 1]) {
          parts.push(
            pt(P.box, ORANGE, { p: [x * 0.11, 1.03, 0.155], r: [0, x * 0.35, 0], s: [0.16, 0.5, 0.02] }),
            pt(P.box, ORANGE, { p: [x * 0.11, 1.03, -0.155], r: [0, x * (PI - 0.35), 0], s: [0.16, 0.5, 0.02] }),
            pt(P.box, 0x8a5a2a, { p: [x * 0.12, 0.69, 0.17], s: [0.09, 0.1, 0.07] }), // alet kılıfı
          );
        }
        const g = new THREE.Group();
        g.add(new THREE.Mesh(k.merge(parts), k.ghostMaterial()));
        g.add(
          k.glowMesh(
            [
              // elin önünde süzülen hologram ekran ve baret lambası
              pt(P.box, CYAN, { p: [hand.x, hand.y + 0.12, hand.z + 0.16], r: [-0.5, 0, 0], s: [0.28, 0.2, 0.015] }),
              pt(P.cylLow, CYAN, { p: [0, 1.82, 0.19], r: [PI / 4, 0, 0], s: [0.1, 0.05, 0.1] }),
              // tarama halkası ve projektör tabanı, uçuşan veri parçacıkları
              pt(RING, PINK, { p: [0, 1.2, 0], s: [1.25, 1, 1.25] }),
              pt(P.cylLow, CYAN, { p: [0, 0.02, 0], s: [0.9, 0.03, 0.9] }),
              pt(P.box, PINK, { p: [-0.34, 1.5, 0.12], r: [0.4, 0.5, 0.2], s: 0.05 }),
              pt(P.box, CYAN, { p: [0.36, 1.62, 0.04], r: [0.2, 0.4, 0.6], s: 0.04 }),
            ],
            2.2,
          ),
        );
        return g;
      },
    },
    {
      id: 'robotCat',
      name: 'Robot Kedi',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const PI = Math.PI;
        const M = 0x6a7080;
        const D = 0x3a3e4a;
        const L = 0x9aa2b4;
        const parts = [
          pt(P.sphere, M, { p: [0, 0.55, -0.05], s: [0.62, 0.85, 0.6] }), // oturan gövde
          pt(P.sphere, L, { p: [0, 0.52, 0.18], s: [0.36, 0.55, 0.3] }), // göğüs plakası
          pt(P.sphere, M, { p: [0, 1.12, 0.05], s: [0.56, 0.48, 0.5] }), // kafa
          pt(P.sphere, L, { p: [0, 1.04, 0.25], s: [0.22, 0.14, 0.1] }), // burun-ağız bölgesi
          pt(P.sphere, 0xff6ad8, { p: [0, 1.075, 0.298], s: [0.06, 0.04, 0.04] }), // burun
        ];
        for (const x of [-1, 1]) {
          parts.push(
            pt(P.capsule, D, { p: [x * 0.14, 0.2, 0.26], s: [0.14, 0.2, 0.14] }), // ön patiler
            pt(P.sphere, D, { p: [x * 0.14, 0.045, 0.3], s: [0.15, 0.08, 0.2] }), // pati tabanı
            pt(P.sphere, M, { p: [x * 0.25, 0.14, 0.02], s: [0.28, 0.24, 0.42] }), // arka bacaklar
            pt(P.cone, M, { p: [x * 0.17, 1.4, 0.02], r: [0, 0, x * -0.2], s: [0.18, 0.26, 0.12] }), // kulaklar
            pt(P.cone, 0xff6ad8, { p: [x * 0.17, 1.39, 0.06], r: [0, 0, x * -0.2], s: [0.1, 0.16, 0.04] }),
          );
        }
        // sırt boyunca omur plakaları
        for (const a of [0.3, 0.65, 1.0]) parts.push(pt(P.cone, D, { p: [0, 0.55 + 0.425 * Math.cos(a) + 0.02, -0.05 - 0.3 * Math.sin(a) - 0.02], r: [-a, 0, 0], s: [0.06, 0.1, 0.06] }));
        // segmentli kuyruk: gövdeden yukarı kıvrılır
        for (let i = 0; i < 10; i++) {
          const u = i / 9;
          parts.push(pt(P.sphere, i % 2 ? M : D, { p: [0.1 + 0.37 * Math.sin(1.35 * u), 0.26 + 0.76 * u, -0.26 - 0.15 * Math.sin(2.4 * u)], s: 0.15 - 0.03 * u }));
        }
        const g = new THREE.Group();
        g.add(k.mesh(parts, { metal: true }));
        g.add(
          k.glowMesh(
            [
              pt(P.sphere, LIME, { p: [-0.11, 1.15, 0.27], s: [0.1, 0.12, 0.04] }), // gözler
              pt(P.sphere, LIME, { p: [0.11, 1.15, 0.27], s: [0.1, 0.12, 0.04] }),
              pt(P.box, CYAN, { p: [0, 1.3, 0.215], r: [-0.86, 0, 0], s: [0.16, 0.016, 0.02] }), // alın ışık şeridi
              pt(RING, MAGENTA, { p: [0, 0.92, 0], s: [0.4, 1, 0.36] }), // neon tasma
              pt(P.sphere, CYAN, { p: [0, 0.86, 0.17], s: 0.06 }), // tasma künyesi
              pt(P.box, CYAN, { p: [-0.19, 1.04, 0.25], r: [0, -0.45, 0.1], s: [0.2, 0.012, 0.01] }), // bıyıklar
              pt(P.box, CYAN, { p: [0.19, 1.04, 0.25], r: [0, 0.45, -0.1], s: [0.2, 0.012, 0.01] }),
              pt(P.sphere, CYAN, { p: [0.1 + 0.37 * Math.sin(1.35), 1.02, -0.26 - 0.15 * Math.sin(2.4)], s: 0.1 }), // kuyruk ucu
            ],
            2.6,
          ),
        );
        g.scale.setScalar(1.1);
        return g;
      },
    },
  ];

  // ---------------------------------------------------------------- engeller
  static obstacles = {
    // Kırmızı/yeşil sinyal kapısı: kapalıyken bariyer kolu iner ve lazer ızgarası yanar
    signalGate: (k) => {
      const g = new THREE.Group();
      const { part: pt, PRIM: P } = k;
      const mat = k.cachedMaterial('neon:evc', () => emissiveVC(k.vcStandard({ roughness: 0.35, metalness: 0.6 })));
      g.add(
        k.mesh(
          [
            pt(P.box, 0x22263a, { p: [-1.3, 2.0, 0], s: [0.3, 4.0, 0.4] }),
            pt(P.box, 0x22263a, { p: [1.3, 2.0, 0], s: [0.3, 4.0, 0.4] }),
            pt(P.box, 0x22263a, { p: [0, 4.05, 0], s: [2.9, 0.4, 0.5] }),
            gpart(P.box, CYAN, { p: [-1.3, 2.0, 0.21], s: [0.06, 3.8, 0.02] }, 2.6),
            gpart(P.box, CYAN, { p: [1.3, 2.0, 0.21], s: [0.06, 3.8, 0.02] }, 2.6),
            pt(P.box, 0x14141e, { p: [0, 3.35, 0.15], s: [0.9, 1.5, 0.45] }), // sinyal kafası
            pt(P.cylLow, 0x14141e, { p: [0, 3.7, 0.42], r: [Math.PI / 2, 0, 0], s: [0.55, 0.12, 0.3] }), // güneşlikler
            pt(P.cylLow, 0x14141e, { p: [0, 3.05, 0.42], r: [Math.PI / 2, 0, 0], s: [0.55, 0.12, 0.3] }),
            ...k.stripeParts(0.6, 0.3, 0.42, 0xffd23a, 0x1a1a1a, 4, [-1.3, 0.15, 0]),
            ...k.stripeParts(0.6, 0.3, 0.42, 0xffd23a, 0x1a1a1a, 4, [1.3, 0.15, 0]),
          ],
          { material: mat },
        ),
      );
      const red = lamp(0xff2a3a);
      const green = lamp(0x3aff7a);
      const redL = new THREE.Mesh(PRIM.sphere, red);
      redL.scale.set(0.42, 0.42, 0.2);
      redL.position.set(0, 3.7, 0.4);
      const greenL = new THREE.Mesh(PRIM.sphere, green);
      greenL.scale.set(0.42, 0.42, 0.2);
      greenL.position.set(0, 3.05, 0.4);
      g.add(redL, greenL);
      // bariyer kolu: sol direğe menteşeli
      const arm = new THREE.Group();
      arm.position.set(-1.15, 1.1, 0.3);
      arm.add(k.mesh(k.stripeParts(2.5, 0.22, 0.12, 0xff2a3a, 0xffffff, 7, [1.25, 0, 0])));
      g.add(arm);
      // lazer ızgarası
      const laserMat = lamp(0xff2a4a);
      const lasers = new THREE.Mesh(k.merge([0.55, 1.6, 2.5].map((y) => k.part(P.box, 0xffffff, { p: [0, y, 0], s: [2.5, 0.07, 0.07] }))), laserMat);
      g.add(lasers);
      g.userData.animate = (st, t) => {
        const o = st.open ?? (st.active ? 1 : 0);
        arm.rotation.z = (1 - o) * (Math.PI / 2 - 0.08);
        lasers.visible = o > 0.4;
        lasers.scale.x = Math.max(0.01, (o - 0.4) / 0.6);
        setLamp(laserMat, 2.5 + Math.sin(t * 40) * 0.8);
        if (st.locked && st.active) {
          setLamp(red, 3.4); // kilitli ve kapalı: sabit kırmızı
          setLamp(green, 0.12);
        } else if (o > 0.5) {
          setLamp(red, Math.sin(t * 12) > 0 ? 3.2 : 0.3);
          setLamp(green, 0.12);
        } else {
          setLamp(red, 0.15);
          setLamp(green, 2.8);
        }
      };
      return g;
    },

    // Çatırdayan elektrik bariyeri: iki bobin direği arasında ark ve enerji alanı
    electricBarrier: (k) => {
      const g = new THREE.Group();
      const { part: pt, PRIM: P } = k;
      g.add(
        k.mesh(
          [
            ...[-1.25, 1.25].flatMap((x) => [
              pt(P.cylLow, 0x2a2e3a, { p: [x, 1.6, 0], s: [0.36, 3.2, 0.36] }),
              pt(P.box, 0x1a1c28, { p: [x, 0.15, 0], s: [0.7, 0.3, 0.9] }),
              ...[0.8, 1.4, 2.0, 2.6].map((y) => pt(P.torus, 0xb87333, { p: [x, y, 0], r: [Math.PI / 2, 0, 0], s: [0.55, 0.55, 0.9] })),
            ]),
            ...k.stripeParts(2.9, 0.12, 0.5, 0xffd23a, 0x1a1a1a, 9, [0, 0.06, 0.4]),
          ],
          { metal: true },
        ),
      );
      const elecMat = lamp(0x9fe8ff);
      const electrodes = new THREE.Mesh(k.merge([-1.25, 1.25].map((x) => k.part(P.sphere, 0xffffff, { p: [x, 3.35, 0], s: 0.42 }))), elecMat);
      g.add(electrodes);
      // önceden üretilmiş ark varyantları (kare başına ayırma yok)
      const arcMat = new THREE.MeshBasicMaterial({ color: 0xd8f4ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      arcMat.color.multiplyScalar(3);
      const arcs = [];
      for (let v = 0; v < 4; v++) {
        let s = 1234 + v * 7919;
        const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
        const parts = [];
        for (const y0 of [0.8, 1.8, 2.8]) {
          let px = -1.05;
          let py = y0;
          for (let i = 1; i <= 8; i++) {
            const x = -1.05 + (2.1 * i) / 8;
            const y = i === 8 ? y0 : y0 + (rnd() - 0.5) * 0.75;
            const dx = x - px;
            const dy = y - py;
            parts.push(k.part(P.box, 0xffffff, { p: [(x + px) / 2, (y + py) / 2, (rnd() - 0.5) * 0.2], r: [0, 0, Math.atan2(dy, dx)], s: [Math.hypot(dx, dy) + 0.03, 0.05, 0.05] }));
            px = x;
            py = y;
          }
        }
        const m = new THREE.Mesh(k.merge(parts), arcMat);
        m.visible = false;
        arcs.push(m);
        g.add(m);
      }
      const fieldMat = new THREE.MeshBasicMaterial({ color: 0x3fc8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const field = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.9), fieldMat);
      field.position.y = 1.85;
      g.add(field);
      const warnMat = lamp(0xff3a2a);
      const warn = new THREE.Mesh(k.merge([-1.25, 1.25].map((x) => k.part(P.box, 0xffffff, { p: [x, 0.5, 0.2], s: [0.3, 0.14, 0.06] }))), warnMat);
      g.add(warn);
      g.userData.animate = (st, t) => {
        const o = st.open ?? (st.active ? 1 : 0);
        const steady = st.locked && st.active;
        const frame = Math.floor(t * 24) & 3;
        const on = o > 0.5;
        for (let i = 0; i < 4; i++) arcs[i].visible = on ? i === frame : i === frame && Math.sin(t * 13) > 0.96;
        for (let i = 0; i < 4; i++) arcs[i].scale.y = on ? 1 : 0.35;
        fieldMat.opacity = on ? (steady ? 0.32 : 0.18 + Math.abs(Math.sin(t * 31)) * 0.14) * o : 0.02;
        setLamp(elecMat, 0.4 + o * 3 + (on && !steady ? Math.sin(t * 50) * 0.6 : 0));
        setLamp(warnMat, steady ? 3 : on ? (Math.sin(t * 10) > 0 ? 2.8 : 0.3) : 0.25);
      };
      return g;
    },

    // Rayları yatay kesen maglev treni (genişlik 2, X boyunca uzun)
    crossTrain: (k) => {
      const g = new THREE.Group();
      const { part: pt, PRIM: P } = k;
      const mat = k.cachedMaterial('neon:evc', () => emissiveVC(k.vcStandard({ roughness: 0.35, metalness: 0.6 })));
      const body = new THREE.Group();
      body.add(
        k.mesh(
          [
            pt(P.box, 0xe8ecf4, { p: [0, 2.1, 0], s: [6.0, 2.4, 2.6] }),
            pt(P.sphere, 0xe8ecf4, { p: [-3.0, 2.1, 0], s: [2.6, 2.4, 2.6] }), // yuvarlak burunlar
            pt(P.sphere, 0xe8ecf4, { p: [3.0, 2.1, 0], s: [2.6, 2.4, 2.6] }),
            pt(P.box, 0x2a2e44, { p: [0, 3.35, 0], s: [5.6, 0.2, 2.2] }), // tavan sırtı
            pt(P.box, 0x1a1c28, { p: [0, 2.5, 1.31], s: [6.2, 0.75, 0.05] }), // pencere bandı
            pt(P.box, 0x1a1c28, { p: [0, 2.5, -1.31], s: [6.2, 0.75, 0.05] }),
            gpart(P.box, 0x8ff8ff, { p: [0, 2.5, 1.34], s: [5.8, 0.5, 0.03] }, 2.2),
            gpart(P.box, 0x8ff8ff, { p: [0, 2.5, -1.34], s: [5.8, 0.5, 0.03] }, 2.2),
            gpart(P.box, MAGENTA, { p: [0, 1.55, 1.32], s: [7.6, 0.14, 0.04] }, 2.8),
            gpart(P.box, MAGENTA, { p: [0, 1.55, -1.32], s: [7.6, 0.14, 0.04] }, 2.8),
            gpart(P.sphere, 0xffffff, { p: [-4.22, 1.9, 0.6], s: [0.2, 0.3, 0.4] }, 3.2), // farlar
            gpart(P.sphere, 0xffffff, { p: [-4.22, 1.9, -0.6], s: [0.2, 0.3, 0.4] }, 3.2),
            gpart(P.sphere, 0xffffff, { p: [4.22, 1.9, 0.6], s: [0.2, 0.3, 0.4] }, 3.2),
            gpart(P.sphere, 0xffffff, { p: [4.22, 1.9, -0.6], s: [0.2, 0.3, 0.4] }, 3.2),
            pt(P.box, 0x2a2e3a, { p: [-2.4, 0.65, 0], s: [1.6, 0.5, 2.0] }), // manyetik pabuçlar
            pt(P.box, 0x2a2e3a, { p: [2.4, 0.65, 0], s: [1.6, 0.5, 2.0] }),
          ],
          { material: mat },
        ),
      );
      const under = lamp(CYAN);
      const underGlow = new THREE.Mesh(k.merge([k.part(P.box, 0xffffff, { p: [0, 0.38, 0], s: [7.4, 0.06, 1.8] })]), under);
      body.add(underGlow);
      const roofA = lamp(0xff2a3a);
      const roofB = lamp(0xff2a3a);
      const ra = new THREE.Mesh(PRIM.sphere, roofA);
      ra.scale.setScalar(0.3);
      ra.position.set(-2, 3.55, 0);
      const rb = new THREE.Mesh(PRIM.sphere, roofB);
      rb.scale.setScalar(0.3);
      rb.position.set(2, 3.55, 0);
      body.add(ra, rb);
      // hareket izleri (hareketin tersine uzanır)
      const trailMat = new THREE.MeshBasicMaterial({ color: 0x6ff8ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
      const trail = new THREE.Mesh(k.merge([1.6, 2.5, 3.0].map((y, i) => k.part(P.box, 0xffffff, { p: [-4.5 - i * 0.6 - 2.5, y, 0], s: [5 + i * 1.2, 0.06, 2.7] }))), trailMat);
      body.add(trail);
      g.add(body);
      let lastX = null;
      let vel = 0;
      g.userData.animate = (st, t, dt) => {
        if (lastX === null) lastX = st.x;
        const v = dt > 0 ? (st.x - lastX) / dt : 0;
        lastX = st.x;
        vel += (v - vel) * Math.min(1, dt * 8);
        body.position.y = Math.sin(t * 3) * 0.06;
        trail.visible = Math.abs(vel) > 1;
        trail.scale.x = vel >= 0 ? 1 : -1;
        trailMat.opacity = Math.min(0.55, Math.abs(vel) * 0.04);
        setLamp(under, 2.2 + Math.sin(t * 9) * 0.6);
        const alt = Math.sin(t * 8) > 0;
        setLamp(roofA, alt ? 3.2 : 0.2);
        setLamp(roofB, alt ? 0.2 : 3.2);
      };
      return g;
    },

    // Şerit değiştiren uçan araç
    hoverCar: (k) => {
      const g = new THREE.Group();
      const { part: pt, PRIM: P } = k;
      const mat = k.cachedMaterial('neon:evc', () => emissiveVC(k.vcStandard({ roughness: 0.35, metalness: 0.6 })));
      const car = new THREE.Group();
      car.add(
        k.mesh(
          [
            pt(P.sphere, 0xff3fa8, { p: [0, 1.75, 0], s: [2.3, 0.9, 3.2] }), // gövde
            pt(P.box, 0x2a1a3a, { p: [0, 1.6, 0], s: [2.4, 0.35, 2.6] }), // yan etek
            pt(P.sphere, 0x1a2a5a, { p: [0, 2.15, -0.15], s: [1.5, 0.8, 1.7] }), // kokpit camı
            gpart(P.box, 0xbff6ff, { p: [0, 2.17, 0.62], r: [0.6, 0, 0], s: [1.3, 0.04, 0.5] }, 1.8),
            gpart(P.box, 0xffffff, { p: [-0.7, 1.72, 1.58], s: [0.5, 0.16, 0.06] }, 3.2), // farlar (trene bakar)
            gpart(P.box, 0xffffff, { p: [0.7, 1.72, 1.58], s: [0.5, 0.16, 0.06] }, 3.2),
            gpart(P.box, MAGENTA, { p: [0, 1.45, 1.4], s: [2.0, 0.06, 0.06] }, 2.8),
            pt(P.box, 0x2a1a3a, { p: [-1.3, 1.9, -1.0], r: [0, 0, 0.5], s: [0.08, 0.7, 0.9] }), // kanatçıklar
            pt(P.box, 0x2a1a3a, { p: [1.3, 1.9, -1.0], r: [0, 0, -0.5], s: [0.08, 0.7, 0.9] }),
            ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => pt(P.cylLow, 0x2a2e3a, { p: [sx * 0.95, 1.22, sz * 1.0], s: [0.55, 0.3, 0.55] }))),
          ],
          { material: mat },
        ),
      );
      const jetMat = lamp(CYAN);
      const jets = new THREE.Mesh(k.merge([-1, 1].flatMap((sx) => [-1, 1].map((sz) => k.part(P.cylLow, 0xffffff, { p: [sx * 0.95, 1.06, sz * 1.0], s: [0.44, 0.04, 0.44] })))), jetMat);
      car.add(jets);
      const blinkMat = lamp(AMBER);
      const blinkers = new THREE.Mesh(k.merge([-1.15, 1.15].map((x) => k.part(P.sphere, 0xffffff, { p: [x, 1.7, 1.3], s: 0.2 }))), blinkMat);
      car.add(blinkers);
      g.add(car);
      // yere uzanan itki ışını: şeridi kapladığını gösterir
      const beamMat = new THREE.MeshBasicMaterial({ color: 0x3ff0ff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const beamGeo = new THREE.CylinderGeometry(1.2, 1.5, 1.05, 16, 1, true);
      beamGeo.translate(0, 0.52, 0);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      g.add(beam);
      let lastX = null;
      let vel = 0;
      g.userData.animate = (st, t, dt) => {
        if (lastX === null) lastX = st.x;
        const v = dt > 0 ? (st.x - lastX) / dt : 0;
        lastX = st.x;
        vel += (v - vel) * Math.min(1, dt * 6);
        car.position.y = Math.sin(t * 2.6) * 0.15;
        car.rotation.z = Math.max(-0.35, Math.min(0.35, -vel * 0.05));
        car.rotation.x = Math.sin(t * 1.9) * 0.03;
        beam.scale.y = 1 + car.position.y;
        beamMat.opacity = 0.16 + Math.sin(t * 14) * 0.05;
        setLamp(jetMat, 2.4 + Math.sin(t * 22) * 0.6);
        setLamp(blinkMat, st.locked ? 3 : Math.sin(t * 9) > 0 ? 3 : 0.3);
      };
      return g;
    },
  };
}
