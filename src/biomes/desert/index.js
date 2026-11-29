// 9.2 ÇÖL MİRAJI — gizemli, sıcak, kadim.
// Sonsuz kum tepeleri, yarı gömülü tapınaklar, antik şehir silüetleri, kum fırtınaları ve sıcak hava dalgaları.
import * as THREE from 'three';
import { BiomeVisual, CORRIDOR } from '../BiomeBase.js';
import { kit } from '../kit.js';

const { part, merge, PRIM } = kit;
const TAU = Math.PI * 2;
const GY = -1.1; // biyomun zemin seviyesi (biomeConfig.desert.ground.y)

// ------------------------------------------------------------------ renk paleti
const SAND = [0xf0c07a, 0xe6b06a, 0xd9a05c, 0xf6d49c];
const STONE = 0xd8b07a;
const STONE_L = 0xe8c894;
const STONE_D = 0xb08250;
const STONE_DD = 0x7a5534;
const TEAL = 0x3f8f8c;
const OCHRE_RED = 0xa8452e;
const LAPIS = 0x2a4fa0;
const GOLD = 0xffc24a;
const DARK = 0x2a1608;

// ------------------------------------------------------------------ ek ilkel şekiller
/** Üçgen prizma: ekseni X boyunca, tepe +Y'de (alınlık, çadır). */
const PRISM = (() => {
  const g = new THREE.CylinderGeometry(0.5, 0.5, 1, 3);
  g.rotateZ(-Math.PI / 2);
  g.rotateX(-Math.PI / 2);
  return g;
})();
/** Kare tabanlı piramit (taban kenarı 1). */
const PYRAMID = (() => {
  const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1);
  g.rotateY(Math.PI / 4);
  return g;
})();
/** Kare kesitli, yukarı doğru incelen gövde (dikilitaş, pilon). */
const TAPER4 = (() => {
  const g = new THREE.CylinderGeometry(0.36, 0.5, 1, 4, 1);
  g.rotateY(Math.PI / 4);
  return g;
})();
const PYLON = (() => {
  const g = new THREE.CylinderGeometry(0.42, 0.5, 1, 4, 1);
  g.rotateY(Math.PI / 4);
  return g;
})();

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

/** Işıksız (MeshBasic) silüetler için normal yönüne göre sahte gölgelendirmeyi vertex rengine işler. */
function bakeShade(geo, { base = 0.78, ky = 0.28, kx = -0.12, kz = 0.04 } = {}) {
  const n = geo.attributes.normal.array;
  const c = geo.attributes.color.array;
  for (let i = 0; i < c.length; i += 3) {
    const s = base + n[i + 1] * ky + n[i] * kx + n[i + 2] * kz;
    c[i] *= s;
    c[i + 1] *= s;
    c[i + 2] *= s;
  }
  return geo;
}

const pick = (arr, r) => arr[Math.floor(r() * arr.length) % arr.length];

/** Raya bakan dönüş (prop'un ön yüzü +Z'de modellenir); hafifçe gelen trene doğru çevrilir. */
const faceTrack = (x, jitter = 0) => (x > 0 ? -Math.PI / 2 + 0.55 : Math.PI / 2 - 0.55) + jitter;

// ------------------------------------------------------------------ prop geometrileri
function duneGeo() {
  return merge([
    part(PRIM.sphereLow, 0xffffff, { p: [0, 0, 0], s: [1, 0.34, 0.62] }),
    part(PRIM.sphereLow, 0xfff4e2, { p: [0.08, 0.06, -0.08], s: [0.82, 0.3, 0.32] }), // rüzgârın keskinleştirdiği sırt
    part(PRIM.sphereLow, 0xe8d2b4, { p: [-0.32, -0.02, 0.18], s: [0.5, 0.2, 0.4] }),
    part(PRIM.ico, 0x9a7a5a, { p: [0.4, 0.02, 0.26], r: [0.3, 0.5, 0.1], s: [0.06, 0.05, 0.07] }),
  ]);
}

function brokenColumnGeo(r) {
  const p = [];
  p.push(part(PRIM.box, STONE_D, { p: [0, 0.25, 0], s: [1.7, 0.5, 1.7] }));
  p.push(part(PRIM.box, STONE, { p: [0, 0.6, 0], s: [1.4, 0.2, 1.4] }));
  p.push(part(PRIM.cylLow, STONE, { p: [0, 2.6, 0], s: [1.1, 3.8, 1.1] }));
  for (const [y, c] of [[1.2, STONE_D], [2.4, TEAL], [2.62, OCHRE_RED], [3.7, STONE_D]]) p.push(part(PRIM.cylLow, c, { p: [0, y, 0], s: [1.15, 0.13, 1.15] }));
  p.push(part(PRIM.ico, STONE_L, { p: [0.1, 4.55, 0], r: [0.4, 0.2, 0.3], s: [1.0, 0.7, 1.0] })); // kırık tepe
  p.push(part(PRIM.cylLow, STONE_D, { p: [1.7, 0.42, 0.7], r: [0, 0.6, Math.PI / 2], s: [1.0, 0.95, 1.0] })); // devrilmiş tambur
  for (let i = 0; i < 4; i++) p.push(part(PRIM.ico, i % 2 ? STONE_D : STONE, { p: [(r() - 0.5) * 3.2, 0.15, (r() - 0.5) * 3.2], r: [r() * 3, r() * 3, 0], s: 0.3 + r() * 0.4 }));
  p.push(part(PRIM.sphereLow, SAND[0], { p: [-0.6, 0.1, 0.5], s: [2.6, 0.9, 2.2] })); // dibe yığılmış kum
  return merge(p);
}

function seatedStatue(p, x, y, z, s = 1, rotY = 0) {
  const c = Math.cos(rotY);
  const sn = Math.sin(rotY);
  const at = (lx, ly, lz) => [x + (lx * c + lz * sn) * s, y + ly * s, z + (-lx * sn + lz * c) * s];
  p.push(part(PRIM.box, STONE_D, { p: at(0, 0.6, 0), r: [0, rotY, 0], s: [2.6 * s, 1.2 * s, 3.2 * s] }));
  p.push(part(PRIM.box, STONE, { p: at(0, 2.6, -0.5), r: [0, rotY, 0], s: [1.8 * s, 2.8 * s, 1.6 * s] }));
  p.push(part(PRIM.box, STONE, { p: at(0, 1.6, 0.7), r: [0, rotY, 0], s: [1.7 * s, 0.8 * s, 1.6 * s] })); // dizler
  p.push(part(PRIM.sphereLow, STONE_L, { p: at(0, 4.5, -0.4), s: 1.2 * s }));
  p.push(part(PRIM.cone, LAPIS, { p: at(0, 4.6, -0.6), r: [0, rotY, 0], s: [1.9 * s, 1.8 * s, 1.5 * s] })); // nemes başlık
  p.push(part(PRIM.box, GOLD, { p: at(0, 4.2, -0.45), r: [0, rotY, 0], s: [1.95 * s, 0.2 * s, 1.5 * s] }));
}

function templeGeo() {
  const p = [];
  // basamaklı platform
  p.push(part(PRIM.box, STONE_D, { p: [0, 0.5, 0], s: [22, 1, 15] }));
  p.push(part(PRIM.box, STONE, { p: [0, 1.5, 0], s: [20.5, 1, 14] }));
  p.push(part(PRIM.box, STONE_D, { p: [0, 2.5, 0], s: [19, 1, 13] }));
  // naos (ana blok)
  p.push(part(PRIM.box, STONE_D, { p: [0, 6.5, -1.5], s: [14, 7, 8] }));
  // içten sızan gizemli ışık (kapı)
  p.push(part(PRIM.box, DARK, { p: [0, 5.6, 2.52], s: [3.4, 5.2, 0.2] }));
  p.push(gpart(PRIM.box, 0xffa040, { p: [0, 5.2, 2.6], s: [2.4, 4.2, 0.1] }, 1.7));
  p.push(gpart(PRIM.box, 0xffd890, { p: [0, 3.3, 3.4], s: [2.2, 0.05, 1.6] }, 1.3)); // eşikte ışık şeridi
  // sütunlu revak
  for (let i = 0; i < 6; i++) {
    const x = -7.5 + i * 3;
    p.push(part(PRIM.box, STONE, { p: [x, 3.25, 4.6], s: [1.5, 0.5, 1.5] }));
    p.push(part(PRIM.cylLow, i % 5 === 0 ? STONE_L : STONE, { p: [x, 6.7, 4.6], s: [1.15, 6.9, 1.15] }));
    p.push(part(PRIM.cylLow, TEAL, { p: [x, 8.6, 4.6], s: [1.2, 0.25, 1.2] }));
    p.push(part(PRIM.cone, STONE_L, { p: [x, 10.0, 4.6], r: [Math.PI, 0, 0], s: [1.8, 0.9, 1.8] })); // nilüfer başlık
  }
  // saçaklık, boyalı kuşak ve hiyeroglifler
  p.push(part(PRIM.box, STONE, { p: [0, 11.1, 0.4], s: [18.4, 1.4, 10.6] }));
  p.push(part(PRIM.box, TEAL, { p: [0, 11.35, 0.4], s: [18.5, 0.32, 10.7] }));
  for (let i = 0; i < 16; i++) p.push(part(PRIM.box, i % 3 ? STONE_DD : OCHRE_RED, { p: [-8.4 + i * 1.12, 10.75, 5.76], s: [0.5, 0.42, 0.08] }));
  p.push(part(PRIM.box, STONE_D, { p: [0, 12.0, 0.4], s: [19, 0.4, 11.2] }));
  p.push(part(PRISM, STONE, { p: [0, 12.95, 0.4], s: [19, 3.6, 11.0] })); // alınlık
  // kanatlı güneş kursu
  p.push(gpart(PRIM.cyl, GOLD, { p: [0, 12.9, 5.4], r: [Math.PI / 2, 0, 0], s: [1.7, 0.25, 1.7] }, 1.9));
  p.push(part(PRIM.box, LAPIS, { p: [-2.3, 12.9, 5.25], r: [0, 0, 0.12], s: [2.6, 0.55, 0.12] }));
  p.push(part(PRIM.box, LAPIS, { p: [2.3, 12.9, 5.25], r: [0, 0, -0.12], s: [2.6, 0.55, 0.12] }));
  // kapıyı bekleyen oturan heykeller
  seatedStatue(p, -10.6, 3, 5.6, 1.1);
  seatedStatue(p, 10.6, 3, 5.6, 1.1);
  // gömen kum
  p.push(part(PRIM.sphereLow, SAND[0], { p: [-9, 1.5, 4], s: [12, 7, 10] }));
  p.push(part(PRIM.sphereLow, SAND[1], { p: [9.5, 2.5, -4], s: [11, 9, 10] }));
  p.push(part(PRIM.sphereLow, SAND[3], { p: [2, 0.6, 8], s: [16, 3, 6] }));
  return merge(p);
}

function obeliskGeo() {
  const p = [];
  p.push(part(PRIM.box, STONE_D, { p: [0, 0.6, 0], s: [3, 1.2, 3] }));
  p.push(part(PRIM.box, STONE, { p: [0, 1.5, 0], s: [2.4, 0.6, 2.4] }));
  p.push(part(TAPER4, STONE_L, { p: [0, 7.8, 0], s: [2.2, 12, 2.2] }));
  p.push(gpart(PYRAMID, GOLD, { p: [0, 14.45, 0], s: [1.15, 1.3, 1.15] }, 1.5)); // güneşte parlayan altın tepe
  // hiyeroglif sütunları (ön ve arka yüz)
  for (let i = 0; i < 9; i++) {
    const y = 3 + i * 1.15;
    const hd = 0.78 - (y - 1.8) * 0.019 + 0.02;
    for (const sz of [1, -1]) {
      p.push(part(PRIM.box, i % 4 === 1 ? OCHRE_RED : STONE_DD, { p: [0, y, sz * hd], r: [sz * 0.019, 0, 0], s: [0.45, 0.5, 0.06] }));
    }
  }
  p.push(part(PRIM.sphereLow, SAND[2], { p: [0.8, 0.2, 0.6], s: [4.2, 1.4, 3.6] }));
  return merge(p);
}

function palm(p, x, y, z, h, lean, dirA, r) {
  const segs = 6;
  let px = x;
  let pz = z;
  for (let i = 0; i < segs; i++) {
    const f = (i + 1) / segs;
    const nx = x + Math.cos(dirA) * lean * f * f;
    const nz = z + Math.sin(dirA) * lean * f * f;
    const rad = 0.5 - f * 0.18;
    p.push(part(PRIM.cylLow, i % 2 ? 0x8a6a44 : 0x7a5a38, { p: [(px + nx) / 2, y + (i + 0.5) * (h / segs), (pz + nz) / 2], r: [Math.sin(dirA) * lean * 0.08 * f, 0, -Math.cos(dirA) * lean * 0.08 * f], s: [rad, h / segs + 0.1, rad] }));
    px = nx;
    pz = nz;
  }
  const ty = y + h;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + r() * 0.4;
    p.push(part(PRIM.box, k % 2 ? 0x4f8a3a : 0x6aa04a, { p: [px + Math.cos(a) * 1.5, ty - 0.45, pz + Math.sin(a) * 1.5], r: [0, -a, -0.42], s: [3.3, 0.09, 0.75] }));
  }
  for (let k = 0; k < 3; k++) p.push(part(PRIM.sphereLow, 0x6a4a2a, { p: [px + Math.cos(k * 2.1) * 0.35, ty - 0.35, pz + Math.sin(k * 2.1) * 0.35], s: 0.42 }));
}

function oasisGeo(r) {
  const p = [];
  p.push(part(PRIM.sphereLow, SAND[3], { p: [0, -0.35, 0], s: [20, 1, 14] }));
  p.push(part(PRIM.cylLow, 0x2f9a98, { p: [0, 0.15, 0], s: [15, 0.2, 10] }));
  p.push(part(PRIM.cylLow, 0x1d6f7a, { p: [0.4, 0.17, 0.2], s: [10, 0.2, 6.4] }));
  palm(p, -6.5, 0, -2.5, 8.5, 1.8, 0.4, r);
  palm(p, -4.2, 0, -4.8, 7.0, 1.4, -0.9, r);
  palm(p, 6.2, 0, -3.2, 9.5, 2.2, 2.6, r);
  palm(p, 5.0, 0, 4.0, 6.5, 1.2, 2.0, r);
  for (let i = 0; i < 6; i++) p.push(part(PRIM.sphereLow, i % 2 ? 0x5a9a44 : 0x7ab04e, { p: [(r() - 0.5) * 16, 0.4, (r() < 0.5 ? -1 : 1) * (4 + r() * 2)], s: [1.6, 1.1, 1.4] }));
  // bedevi çadırı
  p.push(part(PRISM, 0x6a3a2a, { p: [-1.5, 1.2, -7.5], r: [0, 0.2, 0], s: [5.5, 3.2, 4.4] }));
  p.push(part(PRISM, 0xd8b890, { p: [-1.5, 1.24, -7.5], r: [0, 0.2, 0], s: [1.4, 3.3, 4.5] }));
  p.push(part(PRIM.box, DARK, { p: [-1.2, 0.9, -5.6], r: [0, 0.2, 0], s: [1.0, 1.4, 0.1] }));
  return merge(p);
}

function gateGeo() {
  const p = [];
  for (const sx of [-1, 1]) {
    const x = sx * 11.6;
    p.push(part(PYLON, STONE, { p: [x, 7, 0], s: [4.4, 14, 4.4] }));
    p.push(part(PRIM.box, STONE_D, { p: [x, 0.5, 0], s: [4.4, 1, 4.4] }));
    // pilon yüzlerinde hiyeroglif panoları
    for (let i = 0; i < 7; i++) {
      for (const sz of [1, -1]) p.push(part(PRIM.box, i % 3 === 1 ? OCHRE_RED : i % 3 ? STONE_DD : TEAL, { p: [x, 2.5 + i * 1.3, sz * (1.5 - i * 0.045)], s: [1.6, 0.6, 0.08] }));
    }
    // meşaleler
    p.push(part(PRIM.cylLow, STONE_DD, { p: [x - sx * 2.1, 4.2, 1.2], s: [0.35, 1.2, 0.35] }));
    p.push(gpart(PRIM.cone, 0xff8a2a, { p: [x - sx * 2.1, 5.25, 1.2], s: [0.55, 0.9, 0.55] }, 2.4));
    // pilon dibinde kum
    p.push(part(PRIM.sphereLow, SAND[sx > 0 ? 1 : 0], { p: [x + sx * 2.2, 0.2, 0.8], s: [6.5, 3.6, 7] }));
    // yatan sfenks
    const lx = sx * 17;
    p.push(part(PRIM.box, STONE_D, { p: [lx, 0.8, 0.5], s: [3, 1.6, 6] }));
    p.push(part(PRIM.box, STONE, { p: [lx, 2.0, 0.2], s: [2.6, 1.2, 5.2] }));
    p.push(part(PRIM.box, STONE, { p: [lx, 2.9, 2.6], s: [1.8, 2.2, 1.6] }));
    p.push(part(PRIM.cone, LAPIS, { p: [lx, 3.6, 2.4], s: [2.4, 2.0, 2.0] }));
    p.push(part(PRIM.sphereLow, STONE_L, { p: [lx, 3.4, 3.0], s: [1.2, 1.4, 1.1] }));
  }
  // lento (alt yüzü y = 10.9 > 8: tren rahatça geçer)
  p.push(part(PRIM.box, STONE, { p: [0, 12.1, 0], s: [27.5, 2.4, 3.4] }));
  p.push(part(PRIM.box, STONE_D, { p: [0, 13.6, 0], s: [28.5, 0.6, 4.0] }));
  p.push(part(PRIM.box, TEAL, { p: [0, 11.2, 0], s: [27.6, 0.3, 3.5] }));
  for (const sz of [1, -1]) {
    p.push(gpart(PRIM.cyl, GOLD, { p: [0, 12.2, sz * 1.72], r: [Math.PI / 2, 0, 0], s: [1.9, 0.2, 1.9] }, 2.0));
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 3; k++) p.push(part(PRIM.box, k % 2 ? GOLD : LAPIS, { p: [sx * (2.6 + k * 0.2), 12.5 - k * 0.32, sz * 1.73], r: [0, 0, sx * -0.1], s: [3.4 - k * 0.6, 0.28, 0.08] }));
    }
  }
  return merge(p);
}

function colossusGeo() {
  const p = [];
  p.push(part(PRIM.sphere, STONE, { p: [0, 5, 0.4], s: [7.6, 9.6, 7.4] })); // yüz
  p.push(part(PRIM.sphere, STONE_D, { p: [0, 6.2, -1.4], s: [9.6, 9.4, 8.6] })); // nemes arkası
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 6; i++) p.push(part(PRIM.box, i % 2 ? GOLD : LAPIS, { p: [sx * 4.5, 6.4 - i * 1.05, 0.8], r: [0, 0, sx * -0.08], s: [1.6, 1.05, 3.4] }));
  }
  p.push(part(PRIM.cylLow, GOLD, { p: [0, 9.3, -0.3], s: [8.2, 0.7, 8.2] }));
  p.push(part(PRIM.cone, GOLD, { p: [0, 10.4, 3.4], s: [0.7, 1.8, 0.7] })); // ureus
  p.push(part(PRIM.box, STONE_L, { p: [0, 4.9, 4.05], s: [1.1, 2.0, 1.2] })); // burun
  p.push(part(PRIM.box, 0x9a6a3a, { p: [0, 3.25, 3.85], s: [2.1, 0.45, 0.6] })); // dudak
  for (const sx of [-1, 1]) {
    p.push(part(PRIM.box, DARK, { p: [sx * 1.6, 6.3, 3.6], s: [1.9, 0.55, 0.5] }));
    p.push(gpart(PRIM.sphere, 0x6ad8ff, { p: [sx * 1.6, 6.3, 3.85], s: [0.5, 0.4, 0.2] }, 1.4)); // uyuyan gözlerde soluk ışık
  }
  p.push(part(PRIM.cylLow, LAPIS, { p: [0, 1.2, 3.2], r: [0.25, 0, 0], s: [1.2, 2.6, 1.1] })); // sakal
  p.push(part(PRIM.box, STONE_DD, { p: [2.2, 7.5, 3.0], r: [0.1, 0.4, 0.9], s: [0.25, 4.5, 0.4] })); // çatlak
  p.push(part(PRIM.sphereLow, SAND[0], { p: [0, -0.4, 1], s: [20, 5.5, 17] }));
  p.push(part(PRIM.ico, STONE_D, { p: [8.5, 0.6, 4], r: [0.5, 0.8, 0.2], s: [3.2, 2.4, 2.6] })); // kopmuş parça
  return merge(p);
}

// ------------------------------------------------------------------ uzak katman geometrileri
function ridgeGeo(r, cols) {
  const p = [];
  for (let i = 0; i < 9; i++) {
    const w = 70 + r() * 90;
    p.push(part(PRIM.sphereLow, pick(cols, r), { p: [(i - 4) * 70 + (r() - 0.5) * 30, 0, (r() - 0.5) * 40], s: [w, 20 + r() * 34, 40 + r() * 40] }));
  }
  return bakeShade(merge(p), { base: 0.82, ky: 0.22, kx: -0.16 });
}

function cityGeo(r) {
  const p = [];
  const cA = 0xc8925e;
  const cB = 0xb8824e;
  const cC = 0xd8a26c;
  for (let i = 0; i < 26; i++) {
    const x = -170 + i * 13 + (r() - 0.5) * 8;
    const h = 8 + r() * 22;
    const w = 7 + r() * 8;
    p.push(part(PRIM.box, pick([cA, cB, cC], r), { p: [x, h / 2, (r() - 0.5) * 20], s: [w, h, 8 + r() * 6] }));
    if (r() < 0.45) p.push(part(PRIM.sphere, cC, { p: [x, h, 0], s: [w * 0.8, w * 0.7, w * 0.8] })); // kubbe
    if (r() < 0.25) {
      p.push(part(PRIM.cylLow, cB, { p: [x + w * 0.4, h + 9, 0], s: [1.8, 20, 1.8] })); // minare
      p.push(part(PRIM.cone, cC, { p: [x + w * 0.4, h + 21, 0], s: [2.6, 4.5, 2.6] }));
    }
  }
  // merkezde ziggurat ve büyük saray kubbesi
  for (let k = 0; k < 5; k++) p.push(part(PRIM.box, k % 2 ? cA : cB, { p: [40, 4 + k * 8, -10], s: [60 - k * 11, 8, 40 - k * 7] }));
  p.push(part(PRIM.sphere, cC, { p: [-40, 26, -6], s: [34, 30, 34] }));
  p.push(part(PRIM.box, cB, { p: [-40, 12, -6], s: [44, 24, 40] }));
  p.push(part(PRIM.cone, cC, { p: [-40, 46, -6], s: [3, 10, 3] }));
  return bakeShade(merge(p), { base: 0.8, ky: 0.18, kx: -0.18, kz: 0.06 });
}

function pyramidsGeo() {
  return bakeShade(
    merge([
      part(PYRAMID, 0xdca86a, { p: [0, 55, 0], s: [150, 110, 150] }),
      part(PYRAMID, 0xd8a266, { p: [150, 42, -60], s: [120, 84, 120] }),
      part(PYRAMID, 0xd29c62, { p: [250, 22, 30], s: [64, 44, 64] }),
    ]),
    { base: 0.82, ky: 0.15, kx: -0.3, kz: 0.08 },
  );
}

// ------------------------------------------------------------------ canlı geometrileri
function devilGeo() {
  const p = [];
  for (let i = 0; i < 7; i++) {
    const r = 0.5 + i * 0.85;
    const g = new THREE.CylinderGeometry(r * 1.15, r * 0.75, 2.5, 10, 1, true);
    p.push(part(g, i < 2 ? 0xc0884e : i < 4 ? 0xd8a468 : 0xeac08a, { p: [Math.sin(i * 1.3) * i * 0.22, i * 2.2 + 1.2, Math.cos(i * 1.3) * i * 0.16], r: [0, i * 0.7, 0] }));
    g.dispose();
  }
  return merge(p);
}

function camelGeo() {
  const C = 0xc08a52;
  const p = [
    part(PRIM.sphere, C, { p: [0, 2.05, 0], s: [2.6, 1.15, 1.0] }),
    part(PRIM.sphere, 0xb07a44, { p: [-0.15, 2.65, 0], s: [1.2, 0.95, 0.8] }),
    part(PRIM.cylLow, C, { p: [1.45, 2.45, 0], r: [0, 0, -0.65], s: [0.42, 1.3, 0.42] }),
    part(PRIM.sphere, C, { p: [2.0, 3.0, 0], s: [0.85, 0.42, 0.42] }),
    part(PRIM.box, 0x8a3a2a, { p: [-0.6, 2.0, 0.55], s: [0.9, 0.7, 0.25] }),
    part(PRIM.box, 0x2a5a8a, { p: [-0.6, 2.0, -0.55], s: [0.9, 0.7, 0.25] }),
    part(PRIM.cone, 0xe8dcc4, { p: [0.45, 3.35, 0], s: [0.65, 1.0, 0.6] }), // binici
    part(PRIM.sphere, 0x2a3a6a, { p: [0.45, 4.0, 0], s: 0.42 }),
    part(PRIM.cylLow, 0x8a5a30, { p: [-1.35, 1.9, 0], r: [0, 0, 0.4], s: [0.1, 0.8, 0.1] }),
  ];
  return merge(p);
}

function camelLegsGeo() {
  return merge([
    part(PRIM.cylLow, 0xb07a44, { p: [0, -0.9, 0.28], s: [0.22, 1.85, 0.22] }),
    part(PRIM.cylLow, 0xb07a44, { p: [0, -0.9, -0.28], s: [0.22, 1.85, 0.22] }),
  ]);
}

function vultureGeo() {
  const W = 0x3a2a22;
  return merge([
    part(PRIM.sphere, W, { p: [0, 0, 0], s: [0.7, 0.55, 1.6] }),
    part(PRIM.sphere, 0xd8ccb8, { p: [0, 0.1, 0.75], s: 0.5 }),
    part(PRIM.sphere, 0xc8907a, { p: [0, 0.15, 1.05], s: 0.3 }),
    part(PRIM.cone, 0xd8c08a, { p: [0, 0.12, 1.28], r: [Math.PI / 2, 0, 0], s: [0.12, 0.25, 0.12] }),
    part(PRIM.box, W, { p: [-1.5, 0.12, 0], r: [0, 0, 0.1], s: [2.6, 0.08, 0.9] }),
    part(PRIM.box, W, { p: [1.5, 0.12, 0], r: [0, 0, -0.1], s: [2.6, 0.08, 0.9] }),
    ...[-1, 1].flatMap((s) => [0, 1, 2].map((k) => part(PRIM.box, 0x2a1e18, { p: [s * 3.05, 0.2, 0.25 - k * 0.3], r: [0, s * (0.15 - k * 0.15), 0], s: [0.7, 0.06, 0.18] }))),
    part(PRIM.box, W, { p: [0, 0, -1.0], s: [0.8, 0.06, 0.7] }),
  ]);
}

// ------------------------------------------------------------------ fırtına (gösteri) geometrisi
function stormGeo(r, w, h, colLow, colHigh) {
  const p = [];
  const a = new THREE.Color(colLow);
  const b = new THREE.Color(colHigh);
  const c = new THREE.Color();
  for (let i = 0; i < 70; i++) {
    const t = Math.pow(r(), 1.3);
    const y = t * h;
    const s = 38 + r() * 46 - t * 10;
    c.copy(a).lerp(b, Math.min(1, t * 1.1 + r() * 0.15));
    p.push(part(PRIM.sphereLow, c.getHex(), { p: [(r() - 0.5) * w, y + s * 0.25, (r() - 0.5) * 50], s: [s * 1.5, s, s] }));
  }
  return bakeShade(merge(p), { base: 0.78, ky: 0.3, kx: -0.12, kz: 0.1 });
}

// ------------------------------------------------------------------ engel parçaları
/** Hareketli antik sütun (sandColumn) ve onun serap kopyası için ortak gövde. */
function columnObstacleParts(k) {
  const { part: pt, PRIM: P } = k;
  return [
    pt(P.box, 0x5a4030, { p: [0, 0.2, 0], s: [2.6, 0.4, 2.0] }), // taş kızak
    pt(P.box, 0x4a3426, { p: [0, 0.05, 1.05], r: [0.5, 0, 0], s: [2.4, 0.3, 0.3] }),
    pt(P.box, STONE_D, { p: [0, 0.65, 0], s: [2.1, 0.5, 1.8] }),
    pt(P.box, STONE, { p: [0, 1.0, 0], s: [1.8, 0.2, 1.6] }),
    pt(P.cylLow, STONE, { p: [0, 2.35, 0], s: [1.65, 2.6, 1.65] }),
    pt(P.cylLow, TEAL, { p: [0, 1.7, 0], s: [1.72, 0.22, 1.72] }),
    pt(P.cylLow, OCHRE_RED, { p: [0, 3.0, 0], s: [1.72, 0.22, 1.72] }),
    pt(P.cone, STONE_L, { p: [0, 3.95, 0], r: [Math.PI, 0, 0], s: [2.5, 0.8, 2.5] }), // nilüfer başlık
    pt(P.box, STONE_D, { p: [0, 4.45, 0], s: [2.4, 0.3, 2.0] }),
    pt(P.ico, STONE_DD, { p: [0.5, 4.75, 0.2], r: [0.4, 0.3, 0.2], s: [0.8, 0.5, 0.7] }),
  ];
}

/** Sütun üzerindeki parlayan hiyeroglif runları. */
function runeParts(k, z = 0.84) {
  const { part: pt, PRIM: P } = k;
  const out = [];
  for (let i = 0; i < 4; i++) {
    const y = 1.95 + i * 0.27;
    out.push(pt(P.box, 0xffb040, { p: [-0.32 + (i % 2) * 0.64, y + 0.12, z], s: [0.22, 0.14, 0.05] }));
    out.push(pt(P.box, 0xffb040, { p: [0, y + 0.2, z], s: [0.08, 0.22, 0.05] }));
  }
  out.push(pt(P.torus, 0xffd070, { p: [0, 3.35, z + 0.02], s: [0.28, 0.28, 0.2] })); // güneş gözü
  out.push(pt(P.box, 0xffb040, { p: [0, 0.2, 1.01], s: [1.6, 0.08, 0.04] }));
  return out;
}

function lampMaterial(k, color, scalar) {
  const m = k.vcBasic({ toneMapped: true });
  m.color.setScalar(scalar);
  m.userData.tint = new THREE.Color(color);
  return m;
}

// ==================================================================================
export default class DesertBiome extends BiomeVisual {
  static id = 'desert';

  buildProps() {
    const r = Math.random;
    const flatSand = () => kit.vcStandard({ roughness: 1, metalness: 0, flatShading: true });
    const stoneMat = () => emissiveVC(kit.vcStandard({ roughness: 0.92, metalness: 0, flatShading: true }));

    // 1) Kum tepecikleri (rüzgârla şekillenmiş, renk tonları instance rengiyle)
    this.addKind({
      name: 'dunes',
      geometry: duneGeo(),
      material: flatSand(),
      perChunk: 14,
      colors: true,
      place: (c) => {
        const n = Math.round(13 * Math.max(0.5, c.quality));
        for (let i = 0; i < n; i++) {
          const sx = c.rng.range(8, 26);
          const sz = c.rng.range(6, 18);
          const x = c.side() * (CORRIDOR + 1.5 + Math.max(sx, sz) * 0.5 + c.rng.range(0, 110));
          c.add(x, GY - 0.5, c.d(), { rotY: c.rng.range(-0.5, 0.5), sx, sy: c.rng.range(2.2, 7), sz, color: c.rng.pick(SAND) });
        }
      },
    });

    // 2) Kırık antik sütunlar — bazıları devrik, hepsi kuma gömülü
    this.addKind({
      name: 'ruinColumns',
      geometry: brokenColumnGeo(r),
      material: stoneMat(),
      perChunk: 10,
      place: (c) => {
        const n = c.rng.int(4, 10);
        for (let i = 0; i < n; i++) {
          const s = c.rng.range(0.8, 1.8);
          const toppled = c.rng.chance(0.15);
          c.add(c.sideX(CORRIDOR + 1.5 + 2.6 * s, 70), GY - c.rng.range(0.2, 1.6) - (toppled ? 0.4 : 0), c.d(), {
            rotY: c.rng.range(0, TAU),
            rotZ: toppled ? 1.35 : c.rng.range(-0.14, 0.14),
            rotX: c.rng.range(-0.08, 0.08),
            scale: s,
          });
        }
      },
    });

    // 3) Yarı gömülü tapınaklar
    this.addKind({
      name: 'temples',
      geometry: templeGeo(),
      material: stoneMat(),
      perChunk: 2,
      place: (c) => {
        if (!c.rng.chance(0.7)) return;
        const n = c.rng.int(1, 2);
        for (let i = 0; i < n; i++) {
          const x = c.sideX(34, 120);
          c.add(x, GY - c.rng.range(1, 4.5), c.d(), { rotY: faceTrack(x, c.rng.range(-0.3, 0.3)), rotZ: c.rng.range(-0.04, 0.04), scale: c.rng.range(0.8, 1.5) });
        }
      },
    });

    // 4) Altın tepeli dikilitaşlar
    this.addKind({
      name: 'obelisks',
      geometry: obeliskGeo(),
      material: stoneMat(),
      perChunk: 4,
      place: (c) => {
        const n = c.rng.int(0, 4);
        for (let i = 0; i < n; i++) {
          const s = c.rng.range(0.7, 1.6);
          c.add(c.sideX(CORRIDOR + 3.5 * s, 95), GY - c.rng.range(0, 3), c.d(), { rotY: c.rng.range(0, TAU), rotZ: c.rng.range(-0.08, 0.08), scale: s });
        }
      },
    });

    // 5) Vahalar: palmiyeler, gölet, bedevi çadırı (palmiyeler rüzgârda salınır)
    this.addKind({
      name: 'oasis',
      geometry: oasisGeo(r),
      material: kit.vcStandard({ roughness: 0.8, flatShading: true }),
      perChunk: 1,
      sway: 0.5,
      place: (c) => {
        if (c.rng.chance(0.45)) c.add(c.sideX(26, 85), GY + 0.05, c.d(), { rotY: c.rng.range(0, TAU), scale: c.rng.range(0.9, 1.3) });
      },
    });

    // 6) Rayların üzerinden geçen antik şehir kapısı (lento y > 10)
    this.addKind({
      name: 'gates',
      geometry: gateGeo(),
      material: stoneMat(),
      perChunk: 1,
      place: (c) => {
        if (c.rng.chance(0.32)) c.add(0, GY + 0.1, c.start + c.len * c.rng.range(0.2, 0.8), { scale: c.rng.range(1, 1.12) });
      },
    });

    // 7) Kuma gömülü dev firavun başı
    this.addKind({
      name: 'colossi',
      geometry: colossusGeo(),
      material: stoneMat(),
      perChunk: 1,
      place: (c) => {
        if (!c.rng.chance(0.4)) return;
        const x = c.sideX(42, 125);
        c.add(x, GY - c.rng.range(2, 4.5), c.d(), { rotY: faceTrack(x, c.rng.range(-0.4, 0.4)), rotZ: c.rng.range(-0.18, 0.18), scale: c.rng.range(0.9, 1.6) });
      },
    });
  }

  buildFar() {
    const r = Math.random;
    const vc = (opacity = 1) => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
    // Ufuktaki dev kum sırtları
    const ridgeMat = vc(1);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(ridgeGeo(r, [0xe8b475, 0xdca468, 0xf0c286]), ridgeMat);
      m.position.set((i % 2 ? 1 : -1) * (200 + r() * 200), GY - 10, -320 - i * 160);
      m.scale.setScalar(1 + r() * 0.6);
      this.addFar(m, { parallax: 0.035, zMin: -1000, zMax: -280 });
    }
    // Antik şehir silüetleri
    const cityMat = vc(0.82);
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(cityGeo(r), cityMat);
      m.position.set((i ? 1 : -1) * (230 + r() * 120), GY - 2, -640 - i * 180);
      m.rotation.y = (r() - 0.5) * 0.4;
      this.addFar(m, { parallax: 0.015, zMin: -1050, zMax: -520 });
    }
    // Uzak piramitler
    const pyr = new THREE.Mesh(pyramidsGeo(), vc(0.7));
    pyr.position.set(-420, GY - 6, -900);
    this.addFar(pyr, { parallax: 0 });
    const pyr2 = new THREE.Mesh(pyr.geometry, pyr.material);
    pyr2.position.set(380, GY - 6, -980);
    pyr2.scale.set(-0.8, 0.8, 0.8);
    this.addFar(pyr2, { parallax: 0 });
    // Ufukta titreşen sıcak hava dalgaları
    this.heatBands = [];
    const bandGeo = new THREE.PlaneGeometry(2200, 16);
    for (let i = 0; i < 2; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: i ? 0xfff4d8 : 0xffe2b0, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const b = new THREE.Mesh(bandGeo, mat);
      b.position.set(0, 3 + i * 6, -360 - i * 140);
      this.addFar(b, { parallax: 0 });
      this.heatBands.push(b);
    }
  }

  buildLife() {
    // Kum şeytanları (toz hortumları)
    const devilMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
    this.devilMesh = new THREE.InstancedMesh(devilGeo(), devilMat, 4);
    this.devilMesh.frustumCulled = false;
    this.devils = Array.from({ length: 4 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (25 + i * 20), z: -120 - i * 110, vx: (Math.random() - 0.5) * 6, vz: 1 + Math.random() * 3, s: 0.8 + Math.random() * 0.7, puff: i * 0.1 }));

    // Deve kervanı (gövde + bacak çiftleri, profil silüeti)
    const camelMat = kit.vcStandard({ roughness: 0.9, flatShading: true });
    this.camelCount = 7;
    this.camelBody = new THREE.InstancedMesh(camelGeo(), camelMat, this.camelCount);
    this.camelLegs = new THREE.InstancedMesh(camelLegsGeo(), camelMat, this.camelCount * 2);
    this.camelBody.frustumCulled = this.camelLegs.frustumCulled = false;
    this.caravan = { x: -90, z: -380, dir: 1, speed: 1.6 };

    // Daire çizen akbabalar
    this.vultureCount = 6;
    this.vultures = new THREE.InstancedMesh(vultureGeo(), kit.vcStandard({ roughness: 0.9 }), this.vultureCount);
    this.vultures.frustumCulled = false;
    this.vultureFlock = { x: 30, y: 38, z: -260, spin: 1 };

    this.life.add(this.devilMesh, this.camelBody, this.camelLegs, this.vultures);

    // Kare başına ayırma yapmamak için ortak geçiciler
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    this._puff = { x: 0, y: 0, z: 0, count: 2, speed: 3, spread: [1, 0.4, 1], dir: [0.6, 0.5, 0.2], color: 0xe8c08a, color2: 0xd8a468, life: 1.6, size: 2.2, sizeEnd: 5, gravity: -0.3, drag: 1.2, alpha: 0.45 };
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
    const rnd = Math.random;

    // sıcak hava dalgaları
    if (this.heatBands) {
      for (let i = 0; i < this.heatBands.length; i++) {
        const b = this.heatBands[i];
        b.scale.y = 1 + Math.sin(t * 1.7 + i * 2) * 0.35;
        b.position.y = 3 + i * 6 + Math.sin(t * 0.9 + i) * 0.8;
        b.material.opacity = 0.05 + Math.sin(t * 2.3 + i * 1.4) * 0.025;
      }
    }

    // kum şeytanları
    const ps = view.particles;
    for (let i = 0; i < this.devils.length; i++) {
      const d = this.devils[i];
      d.x += d.vx * dt;
      d.z += d.vz * dt;
      if (d.z > camZ + 30 || Math.abs(d.x - camX) < CORRIDOR + 4) {
        d.z = camZ - 220 - rnd() * 260;
        d.x = camX + (rnd() < 0.5 ? -1 : 1) * (22 + rnd() * 90);
        d.vx = (rnd() - 0.5) * 6;
        d.s = 0.7 + rnd() * 0.8;
      }
      const lean = Math.sin(t * 0.7 + i * 1.7) * 0.12;
      this._set(this.devilMesh, i, d.x, GY - 0.5, d.z, lean * 0.6, t * 2.6 + i, lean, d.s * (1 + Math.sin(t * 3 + i) * 0.06));
      d.puff -= dt;
      if (ps && d.puff <= 0 && d.z > camZ - 260) {
        d.puff = 0.22;
        const o = this._puff;
        o.x = d.x + (rnd() - 0.5) * 3 * d.s;
        o.y = GY + 0.5;
        o.z = d.z + (rnd() - 0.5) * 3 * d.s;
        ps.soft.emit(o);
      }
    }
    this.devilMesh.instanceMatrix.needsUpdate = true;

    // deve kervanı
    const cv = this.caravan;
    cv.x += cv.dir * cv.speed * dt;
    if (cv.z > camZ + 40) {
      cv.z = camZ - 300 - rnd() * 180;
      const side = rnd() < 0.5 ? -1 : 1;
      cv.x = camX + side * (60 + rnd() * 50);
      cv.dir = rnd() < 0.5 ? -1 : 1;
    }
    const ry = cv.dir > 0 ? 0 : Math.PI;
    for (let i = 0; i < this.camelCount; i++) {
      const x = cv.x - cv.dir * i * 4.4;
      const z = cv.z + Math.sin(i * 1.9) * 1.2;
      const ph = t * 3.2 + i * 0.9;
      const bob = Math.abs(Math.sin(ph)) * 0.12;
      const sc = i === 0 ? 1.05 : 0.95 + (i % 3) * 0.04;
      this._set(this.camelBody, i, x, GY + bob, z, 0, ry, Math.sin(ph) * 0.03, sc);
      const sw = Math.sin(ph) * 0.38;
      this._set(this.camelLegs, i * 2, x + cv.dir * 0.85 * sc, GY + 1.85 * sc + bob, z, 0, ry, sw, sc);
      this._set(this.camelLegs, i * 2 + 1, x - cv.dir * 0.95 * sc, GY + 1.85 * sc + bob, z, 0, ry, -sw, sc);
    }
    this.camelBody.instanceMatrix.needsUpdate = true;
    this.camelLegs.instanceMatrix.needsUpdate = true;

    // akbabalar
    const vf = this.vultureFlock;
    if (vf.z > camZ + 40) {
      vf.z = camZ - 240 - rnd() * 220;
      vf.x = camX + (rnd() < 0.5 ? -1 : 1) * (15 + rnd() * 60);
      vf.y = 30 + rnd() * 18;
      vf.spin = rnd() < 0.5 ? -1 : 1;
    }
    for (let i = 0; i < this.vultureCount; i++) {
      const R = 14 + (i % 3) * 7;
      const a = t * 0.38 * vf.spin + (i / this.vultureCount) * TAU;
      const x = vf.x + Math.cos(a) * R;
      const z = vf.z + Math.sin(a) * R;
      const heading = Math.atan2(-Math.sin(a) * vf.spin, Math.cos(a) * vf.spin);
      this._set(this.vultures, i, x, vf.y + (i % 2) * 4 + Math.sin(t * 0.8 + i) * 1.2, z, 0, heading, -0.32 * vf.spin, 0.85 + (i % 3) * 0.1);
    }
    this.vultures.instanceMatrix.needsUpdate = true;
  }

  /** Dev kum fırtınası duvarı ufukta yükselir ve trene doğru yuvarlanır. */
  createSpectacle(view) {
    const r = Math.random;
    const group = new THREE.Group();
    const uT = { value: 0 };
    const DUR = 18;
    const cfg = [
      { dz: -70, h: 150, lo: 0x5a361c, hi: 0x9a6a3a, op: 0.97, ph: 0 },
      { dz: -25, h: 120, lo: 0x7a4c28, hi: 0xc08a52, op: 0.92, ph: 2.1 },
      { dz: 15, h: 85, lo: 0xa06a3a, hi: 0xe2aa6a, op: 0.8, ph: 4.2 },
    ];
    const layers = cfg.map((c) => {
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false });
      const uPh = { value: c.ph };
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uT = uT;
        shader.uniforms.uPh = uPh;
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; uniform float uPh;').replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
  float hk = clamp(position.y / 70.0, 0.0, 1.0);
  transformed.x += sin(uT * 0.35 + position.y * 0.03 + uPh) * 12.0 * hk;
  transformed.z += sin(uT * 0.6 + position.x * 0.02 + position.y * 0.015 + uPh) * 10.0;
  transformed.y += sin(uT * 0.5 + position.x * 0.013 + uPh) * 7.0 * hk;`,
        );
      };
      mat.customProgramCacheKey = () => 'desert:storm';
      const m = new THREE.Mesh(stormGeo(r, 900, c.h, c.lo, c.hi), mat);
      m.frustumCulled = false;
      m.renderOrder = 2;
      m.userData.cfg = c;
      group.add(m);
      return m;
    });
    // trene ulaştığında ekranı saran kum perdesi
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(600, 300), new THREE.MeshBasicMaterial({ color: 0xc8904a, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false }));
    veil.renderOrder = 20;
    veil.visible = false;
    view.scene.add(group, veil);

    const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
    const burst = { x: 0, y: 0, z: 0, count: 6, speed: 9, spread: [1, 0.4, 0.6], dir: [0.4, 0.5, 1], color: 0xc8904a, color2: 0x8a5a30, life: 2.6, size: 16, sizeEnd: 36, gravity: -0.5, drag: 0.6, alpha: 0.75 };
    const near = { x: 0, y: 0, z: 0, count: 30, speed: 7, spread: [1.2, 0.6, 1.2], dir: [1, 0.2, 0.6], color: 0xd8a868, color2: 0xf0c890, life: 1.8, size: 1.6, sizeEnd: 4.5, gravity: -0.2, drag: 0.8, alpha: 0.6 };
    let t = 0;
    let burstT = 0;
    let stage = 0;
    view.bus?.emit('sfx', { id: 'rumble' });
    return {
      update(dt) {
        t += dt;
        uT.value = t;
        const cam = view.camera.position;
        // 0-5 sn yükseliş, 5-14 sn yaklaşma, 14-18 sn trene çarpıp dağılma
        const rise = smooth(t / 5);
        const roll = smooth((t - 5) / 9);
        const fade = 1 - smooth((t - 14) / 3);
        const rel = -470 + roll * 370 + smooth((t - 14) / 3) * 70;
        group.position.set(cam.x, GY - 2, cam.z + rel);
        for (const m of layers) {
          const c = m.userData.cfg;
          m.position.z = c.dz;
          m.scale.set(1, 0.03 + rise * 0.97 + Math.sin(t * 0.4 + c.ph) * 0.03, 1);
          m.material.opacity = c.op * Math.min(1, t / 2.2) * fade;
        }
        if (stage === 0 && t > 5) {
          stage = 1;
          view.bus?.emit('sfx', { id: 'roar' });
        }
        if (stage === 1 && t > 13.6) {
          stage = 2;
          view.bus?.emit('sfx', { id: 'whoosh' });
        }
        // kum patlamaları
        const ps = view.particles;
        burstT -= dt;
        if (ps && burstT <= 0 && t > 1 && t < 15) {
          burstT = 0.3;
          burst.x = cam.x + (r() - 0.5) * 260;
          burst.y = GY + 4 + r() * 20;
          burst.z = cam.z + rel + 30;
          ps.soft.emit(burst);
          if (t > 12) {
            const tp = view.trainPos;
            near.x = (tp ? tp.x : cam.x) + (r() - 0.5) * 30;
            near.y = 1 + r() * 4;
            near.z = (tp ? tp.z : cam.z - 10) - 10 - r() * 30;
            ps.soft.emit(near);
          }
        }
        // perde
        const v = Math.max(0, 1 - Math.abs(t - 15.2) / 1.8);
        veil.visible = v > 0.001;
        veil.material.opacity = v * 0.5;
        veil.position.set(cam.x, cam.y, cam.z - 12);
        return t < DUR;
      },
      dispose() {
        view.scene.remove(group, veil);
        for (const m of layers) {
          m.geometry.dispose();
          m.material.dispose();
        }
        veil.geometry.dispose();
        veil.material.dispose();
      },
    };
  }

  // ---------------------------------------------------------------- yolcular
  static passengers = (() => {
    // Yardımcılar: iki nokta arasına uzuv/silindir ve gövde yüzeyine yapışık şerit
    const lp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const limb = (a, b, r, color, geo = PRIM.capsule) => {
      const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const len = d.length();
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
      return part(geo, color, { p: lp(a, b, 0.5), r: [e.x, e.y, e.z], s: [r * 2, geo === PRIM.capsule ? len / 2 : len, r * 2] });
    };
    // gövde (elipsoid) yüzeyinin z değeri
    const torsoZ = (x, y, wide = 1) => {
      let e = 1 - (x / (0.24 * wide)) ** 2;
      if (y > 1.21) e -= ((y - 1.21) / 0.21) ** 2;
      if (y < 0.79) e -= ((0.79 - y) / 0.21) ** 2;
      return 0.17 * Math.sqrt(Math.max(e, 0.02)) + 0.008;
    };
    // göğüs yüzeyine yatan kayış/şerit; a, b = [x, y]
    const strap = (a, b, w, color, wide = 1, n = 4) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        const p0 = lp(a, b, i / n);
        const p1 = lp(a, b, (i + 1) / n);
        const mx = (p0[0] + p1[0]) / 2;
        const my = (p0[1] + p1[1]) / 2;
        const dx = p1[0] - p0[0];
        const dy = p1[1] - p0[1];
        out.push(part(PRIM.box, color, { p: [mx, my, torsoZ(mx, my, wide)], r: [0, 0, Math.atan2(-dx, dy)], s: [w, Math.hypot(dx, dy) * 1.15, 0.016] }));
      }
      return out;
    };
    // sarık/başlık için kafaya oturan yarım küre (alın açık, geriye yatık)
    const DOME = new THREE.SphereGeometry(0.5, 18, 10, 0, TAU, 0, Math.PI * 0.56);

    return [
      {
        id: 'caravanMerchant',
        name: 'Kervan Tüccarı',
        build: (k) => {
          const g = new THREE.Group();
          const W = 1.1;
          const RED = 0x8a2a2a;
          const CREAM = 0xf4ecd8;
          const BRASS = 0xd8b060;
          // sarık: kubbe + eğik eksen boyunca sarım halkaları (eksen a = (0, .91, -.41), merkez c)
          const c = [0, 1.58, -0.01];
          const axis = (h) => [c[0], c[1] + 0.91 * h, c[2] - 0.41 * h];
          const tilt = Math.PI / 2 - 0.42;
          const roll = [-0.27, 1.3, -0.27];
          const rollB = [0.27, 1.24, -0.27];
          g.add(
            k.mesh([
              ...k.personParts({ body: RED, skin: 0xc89060, legs: 0x6a2020, wide: W }),
              // kaftan: önde ve arkada iki etek paneli, yanlar yırtmaçlı
              part(PRIM.box, RED, { p: [0, 0.56, 0.145], r: [-0.12, 0, 0], s: [0.5, 0.5, 0.03] }),
              part(PRIM.box, RED, { p: [0, 0.56, -0.145], r: [0.12, 0, 0], s: [0.5, 0.5, 0.03] }),
              part(PRIM.box, GOLD, { p: [0, 0.325, 0.172], r: [-0.12, 0, 0], s: [0.51, 0.045, 0.032] }),
              part(PRIM.box, GOLD, { p: [0, 0.325, -0.172], r: [0.12, 0, 0], s: [0.51, 0.045, 0.032] }),
              // sırma ön şerit, düğmeler, yaka
              part(PRIM.box, GOLD, { p: [0, 1.03, torsoZ(0, 1.03, W) + 0.004], s: [0.035, 0.46, 0.013] }),
              ...[1.2, 1.1, 1.0, 0.9].map((y) => part(PRIM.sphere, 0xfff0c0, { p: [0, y, 0.184], s: 0.03 })),
              part(PRIM.torus, BRASS, { p: [0, 1.34, 0], r: [Math.PI / 2, 0, 0], s: [0.42, 0.3, 0.55] }),
              // kuşak, tokası ve düğümü
              part(PRIM.torus, 0xb83a2a, { p: [0, 0.84, 0], r: [Math.PI / 2, 0, 0], s: [0.55, 0.375, 0.2] }),
              part(PRIM.box, GOLD, { p: [0, 0.84, 0.24], s: [0.08, 0.07, 0.02] }),
              part(PRIM.sphere, 0xb83a2a, { p: [0.12, 0.84, 0.235], s: 0.07 }),
              part(PRIM.box, 0xb83a2a, { p: [0.1, 0.72, 0.215], r: [-0.06, 0, 0.1], s: [0.06, 0.26, 0.014] }),
              part(PRIM.box, 0xb83a2a, { p: [0.15, 0.73, 0.215], r: [-0.06, 0, -0.14], s: [0.06, 0.24, 0.014] }),
              // omuz kayışları (sırttaki bohçayı taşır)
              ...strap([0.15, 1.32], [0.15, 0.95], 0.045, 0x5a3a20, W, 3),
              ...strap([-0.15, 1.32], [-0.15, 0.95], 0.045, 0x5a3a20, W, 3),
              // sarık: kubbe, alın bandı, sarım halkaları, tepe düğümü, taşı ve arkadan sarkan uç
              part(DOME, CREAM, { p: c, r: [-0.42, 0, 0], s: [0.47, 0.47, 0.47] }),
              part(PRIM.torus, 0x9a2a2a, { p: [0, 1.543, 0.007], r: [tilt, 0, 0], s: [0.463, 0.463, 0.25] }),
              part(PRIM.torus, 0xe8dcc4, { p: axis(0.12), r: [tilt, 0, 0], s: [0.42, 0.42, 0.35] }),
              part(PRIM.torus, CREAM, { p: axis(0.17), r: [tilt, 0, 0], s: [0.34, 0.34, 0.35] }),
              part(PRIM.sphere, CREAM, { p: [0, 1.79, -0.1], s: [0.14, 0.1, 0.14] }),
              part(PRIM.sphere, GOLD, { p: [0, 1.64, 0.22], s: 0.08 }),
              part(PRIM.sphere, 0xd02a3a, { p: [0, 1.645, 0.252], s: 0.05 }),
              part(PRIM.box, CREAM, { p: [-0.08, 1.33, -0.215], r: [0, 0, 0.08], s: [0.1, 0.28, 0.025] }),
              // sakal ve bıyık
              part(PRIM.sphere, 0x2a1a10, { p: [0, 1.405, 0.13], s: [0.2, 0.18, 0.12] }),
              part(PRIM.sphere, 0x2a1a10, { p: [-0.04, 1.522, 0.19], r: [0, 0, 0.3], s: [0.07, 0.03, 0.04] }),
              part(PRIM.sphere, 0x2a1a10, { p: [0.04, 1.522, 0.19], r: [0, 0, -0.3], s: [0.07, 0.03, 0.04] }),
              // sırt bohçası, üstünde rulo halı (iki ucunda desenli kesit, iki ip bağı)
              part(PRIM.box, 0x3a5a9a, { p: [0, 1.0, -0.26], s: [0.46, 0.4, 0.14] }),
              part(PRIM.box, CREAM, { p: [0, 1.0, -0.26], s: [0.465, 0.05, 0.145] }),
              limb(roll, rollB, 0.09, 0xa83a2a, PRIM.cyl),
              limb(lp(roll, rollB, -0.012), lp(roll, rollB, 0.03), 0.06, 0x3a5a9a, PRIM.cyl),
              limb(lp(roll, rollB, 0.97), lp(roll, rollB, 1.012), 0.06, 0x3a5a9a, PRIM.cyl),
              limb(lp(roll, rollB, 0.22), lp(roll, rollB, 0.28), 0.095, CREAM, PRIM.cyl),
              limb(lp(roll, rollB, 0.72), lp(roll, rollB, 0.78), 0.095, CREAM, PRIM.cyl),
              // fener: elden zincirle sarkar
              limb([0.303, 0.74, 0.02], [0.303, 0.62, 0.02], 0.008, 0x3a2a1a, PRIM.cyl),
              part(PRIM.cyl, BRASS, { p: [0.303, 0.615, 0.02], s: [0.09, 0.015, 0.09] }),
              part(PRIM.cyl, BRASS, { p: [0.303, 0.485, 0.02], s: [0.09, 0.015, 0.09] }),
            ]),
          );
          g.add(k.glowMesh([part(PRIM.sphere, 0xffb24a, { p: [0.303, 0.55, 0.02], s: [0.09, 0.12, 0.09] })], 2.2));
          return g;
        },
      },
      {
        id: 'desertWanderer',
        name: 'Çöl Gezgini',
        build: (k) => {
          const g = new THREE.Group();
          const INDIGO = 0x2a3a7a;
          const INDIGO_L = 0x3a4a92;
          const SKIN = 0x9a6a44;
          const OCHRE = 0xc89a4a;
          g.add(
            k.mesh([
              ...k.personParts({ body: INDIGO, skin: SKIN, legs: 0x1e2a5a, head: INDIGO }),
              // tagelmust peçesi: göz aralığı, gözler, burun sırtı
              part(PRIM.sphere, SKIN, { p: [0, 1.585, 0.13], s: [0.3, 0.075, 0.18] }),
              part(PRIM.sphere, 0x14141a, { p: [-0.075, 1.585, 0.2], s: [0.055, 0.04, 0.03] }),
              part(PRIM.sphere, 0x14141a, { p: [0.075, 1.585, 0.2], s: [0.055, 0.04, 0.03] }),
              part(PRIM.sphere, SKIN, { p: [0, 1.56, 0.205], s: [0.045, 0.06, 0.04] }),
              // baş sarımları (kafaya oturur) ve yüz altı bağı
              part(PRIM.torus, INDIGO_L, { p: [0, 1.665, 0], r: [Math.PI / 2, 0, 0], s: [0.37, 0.37, 0.45] }),
              part(PRIM.torus, INDIGO, { p: [0, 1.725, 0], r: [Math.PI / 2, 0, 0], s: [0.24, 0.24, 0.45] }),
              part(PRIM.sphere, INDIGO_L, { p: [0, 1.755, 0], s: [0.2, 0.08, 0.2] }),
              part(PRIM.sphere, INDIGO_L, { p: [0.12, 1.69, -0.12], s: 0.09 }),
              part(PRIM.torus, INDIGO_L, { p: [0, 1.49, 0], r: [Math.PI / 2, 0, 0], s: [0.4, 0.4, 0.35] }),
              part(PRIM.torus, INDIGO, { p: [0, 1.43, 0], r: [Math.PI / 2, 0, 0], s: [0.36, 0.36, 0.35] }),
              // omzdan göğse inen peçe ucu
              part(PRIM.box, INDIGO_L, { p: [-0.13, 1.12, 0.15], r: [-0.12, 0, 0.08], s: [0.13, 0.34, 0.03] }),
              // yaka, sırtta pelerin ve ocra kenarı
              part(PRIM.torus, OCHRE, { p: [0, 1.34, 0], r: [Math.PI / 2, 0, 0], s: [0.34, 0.28, 0.55] }),
              part(PRIM.box, 0x24346e, { p: [0, 0.98, -0.215], r: [0.1, 0, 0], s: [0.52, 0.85, 0.025] }),
              part(PRIM.box, OCHRE, { p: [0, 0.57, -0.262], r: [0.1, 0, 0], s: [0.52, 0.04, 0.03] }),
              // deri kuşak, tokası, çapraz kayış
              part(PRIM.torus, 0x5a3a20, { p: [0, 0.84, 0], r: [Math.PI / 2, 0, 0], s: [0.48, 0.36, 0.2] }),
              part(PRIM.box, GOLD, { p: [0, 0.84, 0.205], s: [0.06, 0.05, 0.02] }),
              part(PRIM.box, OCHRE, { p: [0.1, 0.72, 0.19], r: [-0.05, 0, 0.1], s: [0.055, 0.22, 0.014] }),
              ...strap([0.17, 1.32], [-0.2, 0.9], 0.05, 0x5a3a20),
              // su matarası: kordonla kuşaktan sarkar
              part(PRIM.cyl, 0x3a2a1a, { p: [-0.15, 0.775, 0.19], s: [0.012, 0.09, 0.012] }),
              part(PRIM.sphere, 0x8a6a40, { p: [-0.15, 0.7, 0.2], s: [0.15, 0.2, 0.12] }),
              part(PRIM.cyl, 0x6a4a2a, { p: [-0.15, 0.815, 0.2], s: [0.04, 0.05, 0.04] }),
              part(PRIM.torus, 0xd8c08a, { p: [-0.15, 0.7, 0.2], s: [0.15, 0.2, 0.3] }),
              // asa: sağ elin içinden geçer; bağlar, hilal ve taş
              part(PRIM.cylLow, 0x6a4a2a, { p: [0.31, 0.95, 0.03], s: [0.045, 1.9, 0.045] }),
              part(PRIM.cyl, OCHRE, { p: [0.31, 0.86, 0.03], s: [0.06, 0.035, 0.06] }),
              part(PRIM.cyl, OCHRE, { p: [0.31, 1.62, 0.03], s: [0.06, 0.035, 0.06] }),
              part(PRIM.torus, GOLD, { p: [0.31, 1.97, 0.03], s: [0.17, 0.17, 0.5] }),
              part(PRIM.ico, 0xd8c08a, { p: [0.31, 1.97, 0.03], s: 0.09 }),
            ]),
          );
          return g;
        },
      },
      {
        id: 'djinn',
        name: 'Cin Silüeti',
        build: (k) => {
          const g = new THREE.Group();
          const SKIN = 0x6a4af0;
          // dumandan kuyruk: bele doğru genişler, ucu kıvrılır (eklemeli, yarı saydam)
          const tail = [];
          for (let i = 0; i < 9; i++) {
            const f = i / 8;
            tail.push(part(PRIM.sphere, i % 2 ? 0x6a3aff : 0x4a6aff, { p: [Math.sin(f * 5.5) * 0.2 * (1 - f * 0.5), 0.1 + f * 0.78, Math.cos(f * 5.5) * 0.1 + (1 - f) * 0.05], s: [0.1 + f * 0.42, 0.26, 0.1 + f * 0.34] }));
          }
          g.add(new THREE.Mesh(k.merge(tail), k.ghostMaterial()));
          // parlayan üst gövde: çıplak göğüs, indigo yelek, kavuşturulmuş kollar
          const base = k.personParts({ body: 0x5a3ae0, skin: SKIN, face: false, wide: 1.12 });
          const armL = [[-0.3, 1.3, 0], [-0.34, 1.02, 0.07], [0.08, 1.12, 0.19]];
          const armR = [[0.3, 1.3, 0], [0.34, 1.02, 0.07], [-0.08, 1.04, 0.33]];
          const upper = [base[2], base[5], base[8]];
          for (const [S, E, H] of [armL, armR]) {
            upper.push(limb(S, E, 0.062, SKIN), limb(E, H, 0.055, SKIN), part(PRIM.sphere, SKIN, { p: H, s: 0.1 }));
          }
          upper.push(
            part(PRIM.sphere, SKIN, { p: [0, 1.54, 0.205], s: 0.05 }), // burun
            part(PRIM.sphere, 0x6a4af0, { p: [0, 1.82, -0.02], s: [0.14, 0.14, 0.14] }), // tepe topuzu
            part(PRIM.cone, 0x7a5aff, { p: [0, 1.99, -0.05], r: [-0.2, 0, 0], s: [0.07, 0.25, 0.05] }), // perçem
            part(PRIM.cone, 0x7a5aff, { p: [-0.2, 1.57, -0.01], r: [0, 0, Math.PI / 2 - 0.35], s: [0.07, 0.16, 0.045] }), // sivri kulaklar
            part(PRIM.cone, 0x7a5aff, { p: [0.2, 1.57, -0.01], r: [0, 0, -(Math.PI / 2 - 0.35)], s: [0.07, 0.16, 0.045] }),
            part(PRIM.cone, 0x3a1ea8, { p: [0, 1.385, 0.14], r: [Math.PI, 0, 0], s: [0.07, 0.13, 0.05] }), // keçi sakalı
            part(PRIM.box, 0x3a1ea8, { p: [-0.04, 1.518, 0.2], r: [0, 0, 0.25], s: [0.06, 0.015, 0.02] }), // bıyık
            part(PRIM.box, 0x3a1ea8, { p: [0.04, 1.518, 0.2], r: [0, 0, -0.25], s: [0.06, 0.015, 0.02] }),
            part(PRIM.box, 0x2a1a70, { p: [0, 1.5, 0.19], r: [0, 0, 0.15], s: [0.07, 0.012, 0.015] }), // sırıtış
            part(PRIM.box, 0x2a1a90, { p: [-0.08, 1.635, 0.18], r: [-0.3, 0, -0.25], s: [0.08, 0.016, 0.02] }), // kaşlar
            part(PRIM.box, 0x2a1a90, { p: [0.08, 1.635, 0.18], r: [-0.3, 0, 0.25], s: [0.08, 0.016, 0.02] }),
            ...strap([0.12, 1.3], [0.14, 0.86], 0.1, 0x3a1ea8, 1.12),
            ...strap([-0.12, 1.3], [-0.14, 0.86], 0.1, 0x3a1ea8, 1.12),
          );
          g.add(k.glowMesh(upper, 1.5));
          // altın takılar ve parlayan gözler
          const gold = [
            part(PRIM.torus, 0xffc24a, { p: [0, 0.8, 0], r: [Math.PI / 2, 0, 0], s: [0.6, 0.38, 0.2] }), // kuşak
            part(PRIM.sphere, 0xff4a8a, { p: [0, 0.8, 0.245], s: 0.07 }),
            part(PRIM.torus, 0xffc24a, { p: [0, 1.34, 0], r: [Math.PI / 2, 0, 0], s: [0.46, 0.32, 0.55] }), // yaka
            part(PRIM.torus, 0xffc24a, { p: [0, 1.685, 0], r: [Math.PI / 2 + 0.2, 0, 0], s: [0.34, 0.34, 0.3] }), // alın tacı
            part(PRIM.sphere, 0xff4a8a, { p: [0, 1.7, 0.168], s: 0.045 }),
            part(PRIM.torus, 0xffc24a, { p: [0, 1.775, -0.02], r: [Math.PI / 2, 0, 0], s: [0.12, 0.12, 0.5] }), // topuz bağı
            part(PRIM.torus, 0xffc24a, { p: [-0.215, 1.5, 0], r: [0, Math.PI / 2, 0], s: [0.06, 0.06, 0.4] }), // küpeler
            part(PRIM.torus, 0xffc24a, { p: [0.215, 1.5, 0], r: [0, Math.PI / 2, 0], s: [0.06, 0.06, 0.4] }),
            ...strap([0.065, 1.3], [0.075, 0.86], 0.018, 0xffc24a, 1.12),
            ...strap([-0.065, 1.3], [-0.075, 0.86], 0.018, 0xffc24a, 1.12),
            part(PRIM.sphere, 0xffe25a, { p: [-0.08, 1.58, 0.185], s: [0.08, 0.05, 0.04] }),
            part(PRIM.sphere, 0xffe25a, { p: [0.08, 1.58, 0.185], s: [0.08, 0.05, 0.04] }),
          ];
          // pazı ve bilek bilezikleri
          for (const [S, E, H] of [armL, armR]) {
            gold.push(limb(lp(S, E, 0.35), lp(S, E, 0.5), 0.072, 0xffc24a), limb(lp(E, H, 0.62), lp(E, H, 0.76), 0.066, 0xffc24a));
          }
          g.add(k.glowMesh(gold, 3));
          const h = k.halo(0x7a5aff, 2.2, 0.55);
          h.position.set(0, 1.2, -0.1);
          g.add(h);
          return g;
        },
      },
    ];
  })();

  // ---------------------------------------------------------------- engeller
  static obstacles = {
    // Rayları gömen kum yığını (sabit)
    sandDrift: (k) => {
      const g = new THREE.Group();
      const { part: pt, PRIM: P } = k;
      const parts = [
        pt(P.sphereLow, 0xe8b470, { p: [0, 0.35, 0], s: [2.8, 1.9, 2.4] }),
        pt(P.sphereLow, 0xf2c888, { p: [0.15, 0.75, -0.2], s: [2.2, 1.6, 1.4] }),
        pt(P.sphereLow, 0xfff0d0, { p: [0.25, 1.38, -0.45], r: [0, 0, -0.1], s: [1.9, 0.35, 0.5] }), // keskin sırt
        pt(P.sphereLow, 0xd8a060, { p: [-0.95, 0.2, 0.5], s: [1.4, 0.9, 1.4] }),
        pt(P.sphereLow, 0xe0aa66, { p: [1.0, 0.15, 0.6], s: [1.2, 0.75, 1.2] }),
        // rüzgâr dalgacıkları
        ...[0.35, 0.65, 0.95].map((y, i) => pt(P.box, 0xc8905a, { p: [0.05 * i, y, 1.05 - i * 0.28], r: [-0.7 + i * 0.15, 0, 0], s: [2.2 - i * 0.4, 0.05, 0.08] })),
        // kumun içine dalan raylar ve traversler
        pt(P.box, 0x6a5a4a, { p: [-0.72, 0.12, 1.55], s: [0.14, 0.16, 1.1] }),
        pt(P.box, 0x6a5a4a, { p: [0.72, 0.12, 1.55], s: [0.14, 0.16, 1.1] }),
        pt(P.box, 0x6e4a2c, { p: [0, 0.04, 1.75], s: [2.2, 0.1, 0.3] }),
        // yarı gömülü uyarı direkleri ve bez bayrak
        pt(P.cylLow, 0x5a3a22, { p: [-1.2, 0.9, 0.55], r: [0.15, 0, 0.25], s: [0.09, 1.9, 0.09] }),
        pt(P.cylLow, 0x5a3a22, { p: [1.15, 0.7, 0.8], r: [-0.1, 0, -0.35], s: [0.08, 1.5, 0.08] }),
        // deve kafatası
        pt(P.sphere, 0xf0e8d8, { p: [0.75, 1.05, 0.4], s: [0.42, 0.3, 0.6] }),
        pt(P.box, 0x3a2a1a, { p: [0.68, 1.1, 0.68], s: [0.08, 0.06, 0.05] }),
      ];
      g.add(k.mesh(parts, { flat: true }));
      const flag = k.mesh([pt(P.box, 0xc83a2a, { p: [0.32, 0, 0], s: [0.62, 0.38, 0.03] }), pt(P.box, 0xf0e0c0, { p: [0.32, -0.08, 0], s: [0.62, 0.08, 0.035] })]);
      flag.position.set(-1.4, 1.72, 0.7);
      g.add(flag);
      // sırttan savrulan kum perdesi
      const plumeMat = k.cachedMaterial('desert:plume', () => k.vcBasic({ transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }));
      const plume = new THREE.Mesh(k.merge([pt(P.cone, 0xf6dcae, { p: [0.9, 0, 0], r: [0, 0, -Math.PI / 2], s: [0.7, 1.8, 0.25] }), pt(P.cone, 0xfff0d8, { p: [0.6, 0.2, 0.1], r: [0, 0, -Math.PI / 2 + 0.3], s: [0.4, 1.2, 0.18] })]), plumeMat);
      plume.position.set(0.9, 1.42, -0.45);
      g.add(plume);
      g.userData.animate = (st, t) => {
        flag.rotation.y = Math.sin(t * 9) * 0.35;
        flag.rotation.z = Math.sin(t * 6.3) * 0.08;
        const s = 0.8 + Math.sin(t * 3.1) * 0.25;
        plume.scale.set(s, 1 + Math.sin(t * 4.7) * 0.2, 1);
        plume.rotation.z = Math.sin(t * 2.3) * 0.12;
      };
      return g;
    },

    // Şerit değiştiren antik sütun (taş kızak üstünde kayar)
    sandColumn: (k) => {
      const g = new THREE.Group();
      const body = new THREE.Group();
      body.add(k.mesh(columnObstacleParts(k), { flat: true }));
      const runeMat = lampMaterial(k, 0xffffff, 2);
      const runes = new THREE.Mesh(k.merge([...runeParts(k, 0.84), ...runeParts(k, 0.84).map((gg) => gg.rotateY(Math.PI))]), runeMat);
      body.add(runes);
      g.add(body);
      // tabanda dönen toz eteği
      const dust = new THREE.Group();
      const puffs = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        puffs.push(k.part(k.PRIM.sphereLow, i % 2 ? 0xe8c08a : 0xd8a868, { p: [Math.cos(a) * 1.25, 0.2, Math.sin(a) * 1.0], s: [0.7, 0.4, 0.6] }));
      }
      dust.add(new THREE.Mesh(k.merge(puffs), k.cachedMaterial('desert:plume', () => k.vcBasic({ transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }))));
      g.add(dust);
      let lastX = null;
      let vel = 0;
      g.userData.animate = (st, t, dt) => {
        if (lastX === null) lastX = st.x;
        const v = dt > 0 ? (st.x - lastX) / dt : 0;
        lastX = st.x;
        vel += (v - vel) * Math.min(1, dt * 6);
        const moving = Math.min(1, Math.abs(vel) / 6);
        body.rotation.z = Math.max(-0.12, Math.min(0.12, -vel * 0.02)) + Math.sin(t * 5) * 0.01 * moving;
        body.position.y = Math.abs(Math.sin(t * 14)) * 0.04 * moving;
        dust.rotation.y = t * 1.5;
        dust.scale.setScalar(0.7 + moving * 0.6 + Math.sin(t * 6) * 0.05);
        // kilitlenince runlar sabit ve parlak, öncesinde nabız gibi atar
        const pulse = st.locked ? 2.8 : 1.4 + (Math.sin(t * 4) * 0.5 + 0.5) * 1.2;
        runeMat.color.copy(runeMat.userData.tint).multiplyScalar(pulse);
      };
      return g;
    },

    // Kuma gömülen ray (timed): open=1 → ray çöker, şerit kapalı
    sunkenRail: (k) => {
      const g = new THREE.Group();
      const { part: pt, PRIM: P } = k;
      const rails = k.mesh([
        pt(P.box, 0x8a7a68, { p: [-0.72, 0.12, 0], s: [0.14, 0.16, 3.8] }),
        pt(P.box, 0x8a7a68, { p: [0.72, 0.12, 0], s: [0.14, 0.16, 3.8] }),
        ...[-1.5, -0.75, 0, 0.75, 1.5].map((z) => pt(P.box, 0x6e4a2c, { p: [0, 0.03, z], s: [2.2, 0.1, 0.3] })),
      ]);
      g.add(rails);
      // huni şeklinde çöküntü (iç yüzü görünsün diye çift yüzlü)
      const pitMat = k.cachedMaterial('desert:pit', () => k.vcStandard({ side: THREE.DoubleSide, roughness: 1, flatShading: true }));
      const funA = new THREE.CylinderGeometry(1.8, 0.9, 0.7, 16, 1, true);
      const funB = new THREE.CylinderGeometry(0.9, 0.15, 0.8, 16, 1, true);
      const pit = new THREE.Mesh(k.merge([pt(funA, 0xb07a44, { p: [0, -0.35, 0] }), pt(funB, 0x4a2c14, { p: [0, -1.1, 0] }), pt(P.cylLow, 0x1a0e06, { p: [0, -1.48, 0], s: [0.35, 0.05, 0.35] })]), pitMat);
      funA.dispose();
      funB.dispose();
      pit.position.y = 0.06;
      g.add(pit);
      // çöküntü kenarında kabaran kum halkası
      const rim = k.mesh(Array.from({ length: 10 }, (_, i) => pt(P.sphereLow, i % 2 ? 0xe8b470 : 0xd8a060, { p: [Math.cos((i / 10) * TAU) * 1.9, 0.05, Math.sin((i / 10) * TAU) * 1.9], s: [1.1, 0.55, 0.9] })), { flat: true });
      g.add(rim);
      // çukura dökülen kum taneleri
      const grains = k.mesh(Array.from({ length: 6 }, (_, i) => pt(P.sphereLow, 0xf0c888, { p: [Math.cos(i) * 1.2, 0, Math.sin(i) * 1.2], s: 0.16 })));
      g.add(grains);
      // uyarı direkleri: gözlü taş dikmeler
      const posts = k.mesh([-1.38, 1.38].flatMap((x) => [pt(P.box, STONE_D, { p: [x, 0.7, 1.6], s: [0.3, 1.4, 0.3] }), pt(PYRAMID, STONE, { p: [x, 1.55, 1.6], s: [0.34, 0.3, 0.34] })]), { flat: true });
      g.add(posts);
      const eyeMat = lampMaterial(k, 0xff3a1a, 1);
      const eyes = new THREE.Mesh(k.merge([-1.38, 1.38].map((x) => pt(P.sphere, 0xffffff, { p: [x, 1.15, 1.77], s: [0.22, 0.16, 0.08] }))), eyeMat);
      g.add(eyes);
      const amber = new THREE.Color(0xffa030);
      g.userData.animate = (st, t) => {
        const o = st.open ?? (st.active ? 1 : 0);
        rails.position.y = -0.95 * o;
        rails.rotation.x = 0.22 * o;
        rails.rotation.z = Math.sin(o * 3) * 0.06;
        // geçiş anında raylar titrer
        const shake = o > 0.04 && o < 0.96 ? Math.sin(t * 60) * 0.03 : 0;
        rails.position.x = shake;
        pit.scale.set(Math.max(0.01, o), Math.max(0.01, o), Math.max(0.01, o));
        rim.scale.set(0.6 + o * 0.4, Math.max(0.05, o * 1.1), 0.6 + o * 0.4);
        grains.visible = o > 0.2;
        if (grains.visible) {
          grains.position.y = -((t * 1.2) % 1) * 1.2 * o;
          grains.scale.setScalar(1 - ((t * 1.2) % 1) * 0.6);
          grains.rotation.y = t * 2;
        }
        // kırmızı göz: kilitli ve aktifse sabit; kapanıyorsa yanıp söner; kapalıyken kehribar sönük
        if (st.locked && st.active) {
          eyeMat.color.copy(eyeMat.userData.tint).multiplyScalar(3.2);
        } else if (o > 0.3) {
          eyeMat.color.copy(eyeMat.userData.tint).multiplyScalar(Math.sin(t * 11) > 0 ? 3 : 0.4);
        } else {
          eyeMat.color.copy(amber).multiplyScalar(0.7);
        }
      };
      return g;
    },

    // Serap: gerçek sütun gibi görünür ama titrer, kırpışır, sıcak hava dalgasıyla bükülür ve zemine değmez
    mirage: (k) => {
      const g = new THREE.Group();
      const uni = { uT: { value: 0 }, uAmp: { value: 1 } };
      const mat = k.vcStandard({ transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.6, emissive: 0xffd8a0, emissiveIntensity: 0.25 });
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uT = uni.uT;
        shader.uniforms.uAmp = uni.uAmp;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uT; uniform float uAmp; varying float vMirY;')
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
  vMirY = position.y;
  transformed.x += sin(position.y * 4.0 + uT * 7.0) * 0.09 * uAmp * (0.3 + position.y * 0.25);
  transformed.z += cos(position.y * 3.0 + uT * 5.0) * 0.05 * uAmp;`,
          );
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uT; varying float vMirY;')
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.88, 0.66), 0.3);
  diffuseColor.a *= 0.65 + 0.35 * sin(vMirY * 16.0 - uT * 9.0);`,
          );
      };
      mat.customProgramCacheKey = () => 'desert:mirage';
      const body = new THREE.Mesh(k.merge(columnObstacleParts(k)), mat);
      body.position.y = 0.3; // zemine değmeyen, havada süzülen görüntü
      g.add(body);
      // altında parıldayan "su birikintisi" yansıması — serabın ele veren işareti
      const poolMat = new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const pool = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24), poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.06;
      pool.scale.set(1.2, 0.7, 1);
      g.add(pool);
      // ters dönmüş soluk yansıma
      const refl = new THREE.Mesh(body.geometry, mat);
      refl.scale.set(1, -0.35, 1);
      refl.position.y = 0.1;
      g.add(refl);
      const ph = Math.random() * 10;
      g.userData.animate = (st, t) => {
        uni.uT.value = t + ph;
        const flick = Math.sin(t * 7.3 + ph) * Math.sin(t * 2.9 + ph * 0.5) > 0.82 ? 0.25 : 1;
        mat.opacity = (0.42 + Math.sin(t * 3.1 + ph) * 0.16) * flick;
        uni.uAmp.value = 0.8 + Math.sin(t * 1.3 + ph) * 0.4;
        body.position.y = 0.3 + Math.sin(t * 2.2 + ph) * 0.08;
        body.scale.x = 1 + Math.sin(t * 5.1 + ph) * 0.04;
        poolMat.opacity = 0.25 + Math.sin(t * 4.3 + ph) * 0.12;
        pool.scale.x = 1.2 + Math.sin(t * 2.7) * 0.12;
      };
      return g;
    },
  };
}
