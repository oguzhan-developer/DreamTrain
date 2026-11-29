// 9.8 UÇAN KÜTÜPHANE — zamanın durduğu, mum ışığıyla aydınlanan sonsuz raflar.
// Görsel dil: gökyüzüne uzanan kitap rafları, donmuş dev saatler, eski taş kuleler,
// havada süzülen mumlu platformlar ve uzakta gökyüzüne açılan ışıklı kapılar.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';

const { part, merge, PRIM } = kit;

const GY = -0.5; // zemin yüksekliği (biomeConfig → library.ground.y)
const PI = Math.PI;
const TAU = PI * 2;

const SPINES = [0x8a2424, 0x24447a, 0x24684a, 0x7a5424, 0x5a2a6e, 0xb8862e, 0x9a4626, 0x34345a, 0xa8364a, 0x3e7272, 0x6a6a2a, 0x2e2a2a];
const BOOK_COVERS = [0xd8504a, 0x4a7ad8, 0x4ab87a, 0xe0a040, 0x9a5ad8, 0xd86a9a, 0x5ac0c0, 0xe8d8a0, 0xc87a4a];
const WOOD = 0x5a3418;
const WOOD_D = 0x3a200e;
const WOOD_L = 0x7a4a24;
const GOLD = 0xd8b04a;
const PAPER = 0xf4e8c8;
const STONE = 0x6e645a;
const STONE_D = 0x524840;
const FLAME = 0xffc060;

// ------------------------------------------------------------------ yardımcılar
const _qa = new THREE.Quaternion();
const _ea = new THREE.Euler();
const _va = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** a → b noktaları arasında uzanan parça (eğik çubuk, kemer taşı, kitap sırtı...). */
function seg(geo, color, a, b, w = 0.2, dz = w) {
  _va.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = _va.length() || 1e-4;
  _va.multiplyScalar(1 / len);
  _qa.setFromUnitVectors(UP, _va);
  _ea.setFromQuaternion(_qa, 'XYZ');
  return part(geo, color, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r: [_ea.x, _ea.y, _ea.z], s: [w, len, dz] });
}

/** Y ekseni etrafında döndürülmüş ofset (bileşik parçaları birlikte çevirmek için). */
function rotOff(x, z, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x * c + z * s, -x * s + z * c];
}

/** Dev kitap parçaları: kapak, sayfa bloğu, sırt ve altın şerit. */
function bookParts(k, { w, h, d, color, at = [0, 0, 0], rotY = 0 }) {
  const out = [];
  const add = (geo, col, ox, oy, oz, s) => {
    const [rx, rz] = rotOff(ox, oz, rotY);
    out.push(k.part(geo, col, { p: [at[0] + rx, at[1] + oy, at[2] + rz], r: [0, rotY, 0], s }));
  };
  const board = h * 0.14;
  add(k.PRIM.box, color, 0, board / 2, 0, [w, board, d]);
  add(k.PRIM.box, color, 0, h - board / 2, 0, [w, board, d]);
  add(k.PRIM.box, PAPER, 0.04, h / 2, 0, [w - 0.16, h - board * 2 + 0.02, d - 0.1]);
  add(k.PRIM.box, color, -w / 2 + 0.05, h / 2, 0, [0.12, h, d + 0.02]);
  add(k.PRIM.box, GOLD, -w / 2 + 0.02, h / 2, 0, [0.08, h * 0.18, d + 0.05]);
  return out;
}

/** Sahibi olunan materyal/geometrileri serbest bırak (gösteri temizliği). */
function disposeOwned(root) {
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
}

/** Uçan kitap kanatları: kapaklar (instanceColor ile boyanır) ve sayfa blokları. */
function bookWingGeometries() {
  return {
    coverR: merge([part(PRIM.box, 0xffffff, { p: [0.36, 0, 0], s: [0.72, 0.06, 1.0] })]),
    coverL: merge([part(PRIM.box, 0xffffff, { p: [-0.36, 0, 0], s: [0.72, 0.06, 1.0] }), part(PRIM.cyl, 0xcccccc, { p: [0, 0.02, 0], r: [PI / 2, 0, 0], s: [0.12, 1.0, 0.12] })]),
    pagesR: merge([part(PRIM.box, PAPER, { p: [0.33, 0.07, 0], s: [0.64, 0.1, 0.92] })]),
    pagesL: merge([part(PRIM.box, PAPER, { p: [-0.33, 0.07, 0], s: [0.64, 0.1, 0.92] })]),
  };
}

// ------------------------------------------------------------------ prop geometrileri
function shelfGeometry(rnd) {
  const W = 5;
  const H = 14;
  const D = 1.4;
  const ROWS = 6;
  const p = [];
  for (const sx of [-1, 1]) {
    p.push(part(PRIM.box, WOOD, { p: [sx * (W / 2 + 0.18), H / 2, 0], s: [0.36, H, D] }));
    p.push(part(PRIM.cylLow, WOOD_L, { p: [sx * (W / 2 + 0.2), H / 2, D / 2 + 0.06], s: [0.32, H - 0.6, 0.32] }));
  }
  p.push(part(PRIM.box, WOOD_D, { p: [0, H / 2, -D / 2 + 0.06], s: [W, H, 0.12] }));
  p.push(part(PRIM.box, WOOD_L, { p: [0, H + 0.3, 0.05], s: [W + 1.1, 0.6, D + 0.4] }));
  p.push(part(PRIM.box, WOOD_D, { p: [0, H + 0.75, 0.05], s: [W + 0.5, 0.3, D + 0.2] }));
  p.push(part(PRIM.box, WOOD_L, { p: [0, 0.35, 0.05], s: [W + 0.9, 0.7, D + 0.3] }));
  const rowH = (H - 0.7) / ROWS;
  for (let r = 0; r < ROWS; r++) {
    const y0 = 0.7 + r * rowH;
    p.push(part(PRIM.box, WOOD_L, { p: [0, y0, 0.02], s: [W, 0.16, D] }));
    let x = -W / 2 + 0.05;
    while (x < W / 2 - 0.3) {
      const bw = 0.24 + rnd() * 0.22;
      if (x + bw > W / 2 - 0.05) break;
      if (rnd() < 0.06) {
        x += bw * 1.6; // rafta küçük boşluk
        continue;
      }
      const bh = rowH * (0.62 + rnd() * 0.3);
      const col = SPINES[Math.floor(rnd() * SPINES.length)];
      const lean = rnd() < 0.07 ? (rnd() - 0.5) * 0.45 : 0;
      const bd = D * (0.7 + rnd() * 0.15);
      p.push(part(PRIM.box, col, { p: [x + bw / 2, y0 + 0.08 + bh / 2, D / 2 - bd / 2 - 0.02], r: [0, 0, lean], s: [bw, bh, bd] }));
      if (!lean && rnd() < 0.35) p.push(part(PRIM.box, GOLD, { p: [x + bw / 2, y0 + 0.08 + bh * (0.72 + rnd() * 0.12), D / 2 - 0.02], s: [bw * 1.02, 0.07, 0.05] }));
      x += bw + 0.01;
    }
  }
  // tepe: yatay kitap yığınları
  for (const sx of [-1.4, 1.2]) {
    let y = H + 0.9;
    for (let i = 0; i < 3; i++) {
      const h = 0.3 + rnd() * 0.15;
      p.push(part(PRIM.box, SPINES[Math.floor(rnd() * SPINES.length)], { p: [sx + (rnd() - 0.5) * 0.2, y + h / 2, 0], r: [0, (rnd() - 0.5) * 0.4, 0], s: [1.3 - i * 0.15, h, 0.95] }));
      y += h;
    }
  }
  return merge(p);
}

const TOWER_R = 3;
const TOWER_H = 24;
function towerGeometry() {
  const cyl10 = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  const cone10 = new THREE.ConeGeometry(0.5, 1, 10);
  const p = [];
  const bands = 8;
  for (let i = 0; i < bands; i++) {
    const h = TOWER_H / bands;
    const r = TOWER_R * (1 - i * 0.012);
    p.push(part(cyl10, i % 2 ? STONE : STONE_D, { p: [0, h * (i + 0.5), 0], s: [r * 2, h + 0.02, r * 2] }));
  }
  p.push(part(cyl10, STONE_D, { p: [0, 0.6, 0], s: [TOWER_R * 2.5, 1.2, TOWER_R * 2.5] }));
  // balkon halkası
  p.push(part(cyl10, STONE, { p: [0, TOWER_H * 0.62, 0], s: [TOWER_R * 2.5, 0.5, TOWER_R * 2.5] }));
  // mazgallar
  p.push(part(cyl10, STONE, { p: [0, TOWER_H + 0.3, 0], s: [TOWER_R * 2.3, 0.6, TOWER_R * 2.3] }));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    p.push(part(PRIM.box, STONE_D, { p: [Math.sin(a) * TOWER_R * 1.05, TOWER_H + 1.0, Math.cos(a) * TOWER_R * 1.05], r: [0, a, 0], s: [1.0, 1.0, 0.6] }));
  }
  // külah çatı ve altın tepe
  p.push(part(cone10, 0x3a3456, { p: [0, TOWER_H + 4.5, 0], s: [TOWER_R * 2.1, 7.5, TOWER_R * 2.1] }));
  p.push(part(PRIM.sphere, GOLD, { p: [0, TOWER_H + 8.5, 0], s: 0.7 }));
  p.push(part(PRIM.cyl, GOLD, { p: [0, TOWER_H + 9.5, 0], s: [0.08, 2, 0.08] }));
  // pencere çerçeveleri (koyu) — ışıkları ayrı parıltı türünde
  for (const [y, a] of towerWindowSpots()) {
    const r = TOWER_R * 0.99;
    p.push(part(PRIM.box, 0x2a1e18, { p: [Math.sin(a) * r, y, Math.cos(a) * r], r: [0, a, 0], s: [1.0, 1.9, 0.2] }));
  }
  // kule saati (donmuş)
  const cy = TOWER_H * 0.8;
  const cz = TOWER_R * 0.96;
  p.push(part(PRIM.cyl, PAPER, { p: [0, cy, cz], r: [PI / 2, 0, 0], s: [3.4, 0.2, 3.4] }));
  p.push(part(PRIM.torus, GOLD, { p: [0, cy, cz + 0.1], s: [3.5, 3.5, 2] }));
  p.push(part(PRIM.box, 0x2a1a10, { p: [Math.sin(2.1) * 0.45, cy + Math.cos(2.1) * 0.45, cz + 0.16], r: [0, 0, -2.1], s: [0.18, 0.9, 0.06] }));
  p.push(part(PRIM.box, 0x2a1a10, { p: [Math.sin(5.9) * 0.7, cy + Math.cos(5.9) * 0.7, cz + 0.18], r: [0, 0, -5.9], s: [0.12, 1.4, 0.06] }));
  cyl10.dispose();
  cone10.dispose();
  return merge(p);
}

function towerWindowSpots() {
  const out = [];
  for (let l = 0; l < 3; l++) for (let i = 0; i < 4; i++) out.push([5 + l * 6, (i / 4) * TAU + l * 0.5 + 0.4]);
  return out;
}

function towerGlowGeometry() {
  const p = [];
  for (const [y, a] of towerWindowSpots()) {
    const r = TOWER_R * 0.99 + 0.08;
    p.push(part(PRIM.box, 0xffc070, { p: [Math.sin(a) * r, y - 0.1, Math.cos(a) * r], r: [0, a, 0], s: [0.7, 1.4, 0.12] }));
    p.push(part(PRIM.box, 0xffe0a0, { p: [Math.sin(a) * r, y + 0.7, Math.cos(a) * r], r: [0, a, PI / 4], s: [0.5, 0.5, 0.12] }));
  }
  return merge(p);
}

/** Donmuş dev ayaklı saat — bütün saatler aynı anda durmuştur. */
function clockGeometry() {
  const p = [];
  const fy = 11.6;
  p.push(part(PRIM.box, WOOD_D, { p: [0, 0.4, 0], s: [4.4, 0.8, 2.6] }));
  p.push(part(PRIM.box, WOOD, { p: [0, 5, 0], s: [3.2, 8.4, 1.8] }));
  p.push(part(PRIM.box, 0x2a1a24, { p: [0, 5, 0.91], s: [2.2, 6, 0.05] }));
  p.push(part(PRIM.cyl, GOLD, { p: [0, 5.6, 0.96], s: [0.08, 4.2, 0.08] }));
  p.push(part(PRIM.cyl, GOLD, { p: [0, 3.4, 0.98], r: [PI / 2, 0, 0], s: [1.1, 0.1, 1.1] }));
  for (const sx of [-1, 1]) p.push(part(PRIM.cylLow, WOOD_L, { p: [sx * 1.75, 5, 0.85], s: [0.3, 8.2, 0.3] }));
  p.push(part(PRIM.box, WOOD_L, { p: [0, fy, 0], s: [5.2, 5.2, 2.2] }));
  p.push(part(PRIM.coneLow, WOOD_D, { p: [0, fy + 3.4, 0], r: [0, PI / 6, 0], s: [6.2, 1.8, 2.8] }));
  p.push(part(PRIM.sphere, GOLD, { p: [0, fy + 4.6, 0], s: 0.6 }));
  p.push(part(PRIM.cyl, PAPER, { p: [0, fy, 1.12], r: [PI / 2, 0, 0], s: [4.4, 0.06, 4.4] }));
  p.push(part(PRIM.torus, GOLD, { p: [0, fy, 1.16], s: [4.5, 4.5, 2] }));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const big = i % 3 === 0;
    p.push(part(PRIM.box, big ? GOLD : 0x2a1a10, { p: [Math.sin(a) * 1.8, fy + Math.cos(a) * 1.8, 1.18], r: [0, 0, -a], s: [big ? 0.18 : 0.1, big ? 0.45 : 0.3, 0.05] }));
  }
  const ah = 2.25;
  const am = 5.75;
  p.push(part(PRIM.box, 0x1e140c, { p: [Math.sin(ah) * 0.55, fy + Math.cos(ah) * 0.55, 1.22], r: [0, 0, -ah], s: [0.2, 1.1, 0.05] }));
  p.push(part(PRIM.box, 0x1e140c, { p: [Math.sin(am) * 0.8, fy + Math.cos(am) * 0.8, 1.24], r: [0, 0, -am], s: [0.12, 1.6, 0.05] }));
  p.push(part(PRIM.sphere, GOLD, { p: [0, fy, 1.26], s: 0.3 }));
  return merge(p);
}

/** Havada süzülen mumlu taş platform; mum alevleri ayrı parıltı türünde. */
function platformData(rnd) {
  const p = [];
  const flames = [];
  p.push(part(PRIM.cylLow, STONE, { p: [0, 0, 0], s: [5, 0.5, 5] }));
  p.push(part(PRIM.coneLow, STONE_D, { p: [0, -1.55, 0], r: [PI, 0, 0], s: [5, 2.6, 5] }));
  p.push(part(PRIM.cylLow, 0x8a2a3a, { p: [0, 0.27, 0], s: [3.8, 0.04, 3.8] }));
  // kürsü ve açık kitap
  p.push(part(PRIM.cyl, WOOD, { p: [0, 0.9, 0], s: [0.25, 1.3, 0.25] }));
  p.push(part(PRIM.box, WOOD_D, { p: [0, 1.58, 0], r: [-0.4, 0, 0], s: [1.2, 0.08, 0.8] }));
  p.push(part(PRIM.box, PAPER, { p: [-0.28, 1.66, 0], r: [-0.4, 0, 0.1], s: [0.55, 0.06, 0.7] }));
  p.push(part(PRIM.box, PAPER, { p: [0.28, 1.66, 0], r: [-0.4, 0, -0.1], s: [0.55, 0.06, 0.7] }));
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd() * 0.4;
    const r = 1.6 + rnd() * 0.4;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = 0.6 + rnd() * 0.9;
    p.push(part(PRIM.cyl, GOLD, { p: [x, 0.3, z], s: [0.6, 0.08, 0.6] }));
    p.push(part(PRIM.cyl, 0xf6ecd8, { p: [x, 0.3 + h / 2, z], s: [0.3, h, 0.3] }));
    p.push(part(PRIM.sphere, 0xfff6e6, { p: [x + 0.1, 0.3 + h * 0.8, z], s: [0.14, 0.3, 0.14] }));
    p.push(part(PRIM.cyl, 0x1a1a1a, { p: [x, 0.3 + h + 0.07, z], s: [0.03, 0.14, 0.03] }));
    flames.push([x, 0.3 + h + 0.12, z]);
  }
  const f = [];
  for (const [x, y, z] of flames) {
    f.push(part(PRIM.sphere, FLAME, { p: [x, y + 0.2, z], s: [0.24, 0.42, 0.24] }));
    f.push(part(PRIM.cone, 0xff8a30, { p: [x, y + 0.5, z], s: [0.14, 0.3, 0.14] }));
  }
  return { body: merge(p), flames: merge(f) };
}

/** Rayların üzerinden geçen kitaplı taş kemer (tamamı y > 9). */
function archGeometry(rnd) {
  const p = [];
  const X = 10.6;
  const CY = 11.5;
  const RY = X * 0.62;
  for (const sx of [-1, 1]) {
    p.push(part(PRIM.box, STONE_D, { p: [sx * X, 0.6, 0], s: [2.6, 1.2, 2.6] }));
    p.push(part(PRIM.box, STONE, { p: [sx * X, 6, 0], s: [1.9, 10, 1.9] }));
    p.push(part(PRIM.box, STONE_D, { p: [sx * X, 11.2, 0], s: [2.4, 0.6, 2.4] }));
    // sütun dış yüzünde küçük kitap nişleri
    for (let r = 0; r < 3; r++) {
      const y = 3 + r * 2.4;
      p.push(part(PRIM.box, WOOD_D, { p: [sx * (X + 0.9), y + 0.6, 0], s: [0.2, 1.5, 1.5] }));
      for (let b = 0; b < 5; b++) p.push(part(PRIM.box, SPINES[(r * 5 + b) % SPINES.length], { p: [sx * (X + 1.05), y + 0.55, -0.6 + b * 0.3], s: [0.2, 1.0 + rnd() * 0.3, 0.26] }));
    }
  }
  const N = 14;
  const pt = (a, r = 0) => [Math.cos(a) * (X + r), CY + Math.sin(a) * (RY + r), 0];
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * PI;
    const a1 = ((i + 1) / N) * PI;
    p.push(seg(PRIM.box, i % 2 ? STONE : STONE_D, pt(a0), pt(a1), 1.7, 2.2));
    // kemer sırtında dikilmiş kitaplar
    for (let b = 0; b < 3; b++) {
      const a = a0 + ((b + 0.5) / 3) * (a1 - a0);
      const h = 0.9 + rnd() * 0.7;
      p.push(seg(PRIM.box, SPINES[Math.floor(rnd() * SPINES.length)], pt(a, 0.85), pt(a, 0.85 + h), 0.42, 1.5));
    }
  }
  // tepe taşı: küçük donmuş saat
  p.push(part(PRIM.cyl, PAPER, { p: [0, CY + RY + 0.2, 1.15], r: [PI / 2, 0, 0], s: [2.2, 0.1, 2.2] }));
  p.push(part(PRIM.torus, GOLD, { p: [0, CY + RY + 0.2, 1.2], s: [2.3, 2.3, 1.5] }));
  p.push(part(PRIM.box, 0x1e140c, { p: [0.25, CY + RY + 0.45, 1.25], r: [0, 0, -0.8], s: [0.1, 0.7, 0.04] }));
  // asılı fenerler (y > 8.5)
  for (const a of [PI * 0.32, PI * 0.68]) {
    const top = pt(a, -0.85);
    const ly = Math.max(9.2, top[1] - 2.2);
    p.push(part(PRIM.cyl, 0x2a2a2a, { p: [top[0], (top[1] + ly) / 2 + 0.4, 0], s: [0.05, top[1] - ly, 0.05] }));
    p.push(part(PRIM.box, GOLD, { p: [top[0], ly, 0], s: [0.6, 0.12, 0.6] }));
    p.push(part(PRIM.box, 0xffd890, { p: [top[0], ly + 0.4, 0], s: [0.45, 0.65, 0.45] }));
    p.push(part(PRIM.coneLow, GOLD, { p: [top[0], ly + 0.95, 0], s: [0.7, 0.45, 0.7] }));
  }
  return merge(p);
}

// ------------------------------------------------------------------ biyom
export default class LibraryBiome extends BiomeVisual {
  static id = 'library';

  buildProps() {
    const r = Math.random;
    const face = (x) => (x > 0 ? -PI / 2 : PI / 2); // ön yüz (+Z) raya baksın

    // 1) Sonsuz raflar: rayların iki yanında duvar gibi dizilen ve uzakta süzülen dev kitaplıklar
    this.addKind({
      name: 'shelves',
      geometry: shelfGeometry(r),
      material: kit.vcStandard({ roughness: 0.82, metalness: 0.02 }),
      perChunk: 22,
      place: (c) => {
        for (const s of [-1, 1]) {
          let d = c.start + c.rng.range(0, 10);
          while (d < c.end) {
            const run = c.rng.int(2, 4);
            const x = s * c.rng.range(11.5, 17);
            const sc = c.rng.range(0.9, 1.3);
            const sy = sc * c.rng.range(0.95, 1.35);
            for (let i = 0; i < run && d < c.end; i++) {
              c.add(x, GY, d, { rotY: face(x), scale: sc, sy });
              d += 5.9 * sc;
            }
            d += c.rng.range(10, 24);
          }
        }
        // uzakta havada asılı raflar
        for (let i = 0; i < 4; i++) {
          const x = c.sideX(28, 80);
          c.add(x, c.rng.range(2, 28), c.d(), { rotY: face(x) + c.rng.range(-0.7, 0.7), rotZ: c.rng.range(-0.18, 0.18), scale: c.rng.range(1.1, 2.2) });
        }
      },
    });

    // 2) Eski taş kuleler + 3) pencere ışıkları (aynı konumları paylaşır)
    const towerSpots = [];
    this.addKind({
      name: 'towers',
      geometry: towerGeometry(),
      material: kit.vcStandard({ roughness: 0.92, flatShading: true }),
      perChunk: 2,
      place: (c) => {
        towerSpots.length = 0;
        const n = c.rng.int(0, 2);
        for (let i = 0; i < n; i++) {
          const x = c.sideX(30, 95);
          const t = { rotY: (x > 0 ? -PI / 2 : PI / 2) + c.rng.range(-0.5, 0.5), scale: c.rng.range(0.8, 1.4) };
          const y = GY - 1;
          const d = c.d();
          if (c.add(x, y, d, t)) towerSpots.push([x, y, d, t]);
        }
      },
    });
    this.addKind({
      name: 'towerLights',
      geometry: towerGlowGeometry(),
      material: (() => {
        const m = kit.vcBasic();
        m.color.setScalar(2.4);
        return m;
      })(),
      perChunk: 2,
      place: (c) => {
        for (const [x, y, d, t] of towerSpots) c.add(x, y, d, t);
      },
    });

    // 4) Donmuş dev saatler
    this.addKind({
      name: 'clocks',
      geometry: clockGeometry(),
      material: kit.vcStandard({ roughness: 0.6, metalness: 0.15 }),
      perChunk: 2,
      place: (c) => {
        if (!c.rng.chance(0.8)) return;
        const n = c.rng.int(1, 2);
        for (let i = 0; i < n; i++) {
          const x = c.sideX(19, 60);
          c.add(x, GY, c.d(), { rotY: face(x) + c.rng.range(-0.4, 0.4), scale: c.rng.range(0.9, 1.6) });
        }
      },
    });

    // 5) Mumlu yüzen platformlar + 6) mum alevleri
    const plat = platformData(r);
    const platSpots = [];
    this.addKind({
      name: 'candlePlatforms',
      geometry: plat.body,
      material: kit.vcStandard({ roughness: 0.85, flatShading: true }),
      perChunk: 4,
      place: (c) => {
        platSpots.length = 0;
        const n = c.rng.int(2, 4);
        for (let i = 0; i < n; i++) {
          const x = c.sideX(12, 45);
          const y = c.rng.range(2.5, 14);
          const d = c.d();
          const t = { rotY: c.rng.range(0, TAU), scale: c.rng.range(0.9, 1.5) };
          if (c.add(x, y, d, t)) platSpots.push([x, y, d, t]);
        }
      },
    });
    this.addKind({
      name: 'candleFlames',
      geometry: plat.flames,
      material: (() => {
        const m = kit.vcBasic();
        m.color.setScalar(3.2);
        return m;
      })(),
      perChunk: 4,
      sway: 1.4,
      place: (c) => {
        for (const [x, y, d, t] of platSpots) c.add(x, y, d, t);
      },
    });

    // 7) Rayların üzerinden geçen kitaplı kemerler
    this.addKind({
      name: 'bookArches',
      geometry: archGeometry(r),
      material: kit.vcStandard({ roughness: 0.88, flatShading: true }),
      perChunk: 1,
      place: (c) => {
        if (c.rng.chance(0.55)) c.add(0, GY, c.d());
      },
    });
  }

  buildFar() {
    const rnd = Math.random;
    // 1) Gökyüzündeki kapılar — aralık kapılardan sıcak ışık sızar
    const frame = merge([
      part(PRIM.box, 0x2e1a20, { p: [-7, 13, 0], s: [1.8, 26, 1.8] }),
      part(PRIM.box, 0x2e1a20, { p: [7, 13, 0], s: [1.8, 26, 1.8] }),
      part(PRIM.box, 0x3a2228, { p: [0, 26.6, 0], s: [17, 1.8, 2.2] }),
      part(PRIM.coneLow, 0x2e1a20, { p: [0, 29.5, 0], r: [0, PI / 6, 0], s: [18, 4.2, 2.4] }),
      part(PRIM.box, 0x3a2830, { p: [0, -1, 2], s: [22, 2, 9] }),
      part(PRIM.coneLow, 0x2a1a22, { p: [0, -7, 2], r: [PI, 0, 0], s: [20, 10, 9] }),
      part(PRIM.box, 0x22141a, { p: [-6.2 + Math.cos(1.1) * 3.1, 12.6, Math.sin(1.1) * 3.1], r: [0, -1.1, 0], s: [6.2, 24.6, 0.6] }),
    ]);
    const light = merge([part(PRIM.box, 0xffd59a, { p: [0, 12.6, -0.3], s: [12.4, 24.6, 0.3] }), part(PRIM.box, 0xfff0d0, { p: [1.5, 12.6, -0.2], s: [5, 22, 0.3] })]);
    const frameMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    lightMat.color.setScalar(2.2);
    for (let i = 0; i < 7; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(frame, frameMat), new THREE.Mesh(light, lightMat));
      const h = kit.halo(0xffc884, 70, 0.35);
      h.position.set(0, 13, -2);
      g.add(h);
      const side = i % 2 ? 1 : -1;
      g.position.set(side * (140 + rnd() * 220), 25 + rnd() * 110, -320 - i * 85);
      g.rotation.y = -side * (0.25 + rnd() * 0.35);
      g.scale.setScalar(0.9 + rnd() * 0.8);
      this.addFar(g, { parallax: 0.04, zMin: -950, zMax: -280 });
    }

    // 2) Ufukta dev raf silüetleri (rayla paralel duvarlar)
    const wall = [];
    let x = -110;
    while (x < 110) {
      const w = 18 + rnd() * 16;
      const h = 70 + rnd() * 110;
      wall.push(part(PRIM.box, 0x2a1820, { p: [x + w / 2, h / 2 - 10, 0], s: [w, h, 12] }));
      for (let y = 6; y < h - 12; y += 14) {
        wall.push(part(PRIM.box, 0x40262a, { p: [x + w / 2, y - 10, 6.2], s: [w - 2, 1.2, 0.6] }));
        wall.push(part(PRIM.box, rnd() < 0.5 ? 0x4a2a30 : 0x2e3048, { p: [x + w / 2, y - 3.8, 6.1], s: [w - 3, 11, 0.4] }));
      }
      x += w + 1;
    }
    const wallGeo = merge(wall);
    const wallMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? 1 : -1;
      const m = new THREE.Mesh(wallGeo, wallMat);
      m.position.set(side * (230 + rnd() * 50), 0, -350 - Math.floor(i / 2) * 400);
      m.rotation.y = side * (PI / 2);
      this.addFar(m, { parallax: 0.03, zMin: -1000, zMax: -200 });
    }

    // 3) Işıklı kadranlı saat kuleleri
    const ct = merge([
      part(PRIM.box, 0x26161c, { p: [0, 40, 0], s: [16, 80, 16] }),
      part(PRIM.coneLow, 0x1e1018, { p: [0, 92, 0], r: [0, PI / 6, 0], s: [22, 24, 22] }),
      part(PRIM.box, 0x26161c, { p: [0, 81, 0], s: [19, 4, 19] }),
    ]);
    const face = merge([
      part(PRIM.cyl, 0xffe2a8, { p: [0, 66, 8.3], r: [PI / 2, 0, 0], s: [12, 0.4, 12] }),
      part(PRIM.box, 0x3a2010, { p: [1.6, 67.5, 8.6], r: [0, 0, -0.9], s: [0.8, 4.4, 0.2] }),
      part(PRIM.box, 0x3a2010, { p: [-0.6, 68.6, 8.7], r: [0, 0, 0.3], s: [0.6, 5.6, 0.2] }),
    ]);
    const ctMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const faceMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    faceMat.color.setScalar(1.8);
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(ct, ctMat), new THREE.Mesh(face, faceMat));
      g.position.set((i ? 1 : -1) * (300 + rnd() * 80), -12, -500 - i * 260);
      g.rotation.y = (i ? -1 : 1) * 0.5;
      this.addFar(g, { parallax: 0.025, zMin: -1000, zMax: -300 });
    }
  }

  buildLife() {
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    const col = new THREE.Color();

    // --- Uçan kitaplar (kapak/sayfa × sol/sağ = 4 InstancedMesh)
    const N = (this.bookN = 36);
    const g = bookWingGeometries();
    const coverMat = kit.vcStandard({ roughness: 0.55, metalness: 0.05 });
    const pageMat = kit.vcStandard({ roughness: 0.95, emissive: 0x3a2a10, emissiveIntensity: 0.35 });
    this.books = [
      new THREE.InstancedMesh(g.coverL, coverMat, N),
      new THREE.InstancedMesh(g.coverR, coverMat, N),
      new THREE.InstancedMesh(g.pagesL, pageMat, N),
      new THREE.InstancedMesh(g.pagesR, pageMat, N),
    ];
    for (const m of this.books) {
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.life.add(m);
    }
    for (let i = 0; i < N; i++) {
      col.set(BOOK_COVERS[i % BOOK_COVERS.length]);
      this.books[0].setColorAt(i, col);
      this.books[1].setColorAt(i, col);
    }
    this.bookP = new Float32Array(N * 3);
    this.bookV = new Float32Array(N * 3);
    this.bookPh = new Float32Array(N);
    this.bookSc = new Float32Array(N);
    for (let i = 0; i < N; i++) this._spawnBook(i, 0, true);

    // --- Süzülen mumlar
    const C = (this.candleN = 16);
    const candleGeo = merge([
      part(PRIM.cyl, GOLD, { p: [0, 0, 0], s: [0.55, 0.06, 0.55] }),
      part(PRIM.torus, GOLD, { p: [0.3, 0.05, 0], r: [PI / 2, 0, 0], s: [0.2, 0.2, 0.3] }),
      part(PRIM.cyl, 0xf6ecd8, { p: [0, 0.45, 0], s: [0.24, 0.9, 0.24] }),
      part(PRIM.sphere, 0xfff6e6, { p: [0.08, 0.78, 0], s: [0.1, 0.24, 0.1] }),
    ]);
    const flameGeo = merge([part(PRIM.sphere, FLAME, { p: [0, 0.18, 0], s: [0.2, 0.36, 0.2] }), part(PRIM.cone, 0xff8a30, { p: [0, 0.42, 0], s: [0.12, 0.26, 0.12] })]);
    const flameMat = kit.vcBasic();
    flameMat.color.setScalar(3.4);
    this.candles = new THREE.InstancedMesh(candleGeo, kit.vcStandard({ roughness: 0.7, emissive: 0x2a1a08, emissiveIntensity: 0.5 }), C);
    this.flames = new THREE.InstancedMesh(flameGeo, flameMat, C);
    for (const m of [this.candles, this.flames]) {
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.life.add(m);
    }
    this.candleP = new Float32Array(C * 3);
    this.candlePh = new Float32Array(C);
    this.candleSc = new Float32Array(C);
    for (let i = 0; i < C; i++) this._spawnCandle(i, 0, true);

    // --- Takla atan sayfalar
    const P = (this.pageN = 26);
    this.pages = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 0.68), new THREE.MeshStandardMaterial({ color: PAPER, roughness: 1, side: THREE.DoubleSide, emissive: 0x3a2a14, emissiveIntensity: 0.4 }), P);
    this.pages.frustumCulled = false;
    this.pages.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.life.add(this.pages);
    this.pageP = new Float32Array(P * 3);
    this.pagePh = new Float32Array(P);
    for (let i = 0; i < P; i++) this._spawnPage(i, 0, true);
  }

  _spawnBook(i, camZ, initial) {
    const r = Math.random;
    const p = this.bookP;
    const v = this.bookV;
    p[i * 3] = (r() < 0.5 ? -1 : 1) * (10 + r() * 50);
    p[i * 3 + 1] = 9 + r() * 22;
    p[i * 3 + 2] = camZ - (initial ? r() * 320 : 170 + r() * 200);
    v[i * 3] = (r() - 0.5) * 7;
    v[i * 3 + 1] = (r() - 0.5) * 0.6;
    v[i * 3 + 2] = (r() - 0.5) * 12;
    this.bookPh[i] = r() * TAU;
    this.bookSc[i] = 1 + r() * 0.9;
  }

  _spawnCandle(i, camZ, initial) {
    const r = Math.random;
    const p = this.candleP;
    p[i * 3] = (r() < 0.5 ? -1 : 1) * (9.5 + r() * 34);
    p[i * 3 + 1] = 2 + r() * 13;
    p[i * 3 + 2] = camZ - (initial ? r() * 260 : 140 + r() * 140);
    this.candlePh[i] = r() * TAU;
    this.candleSc[i] = 1.1 + r() * 1.2;
  }

  _spawnPage(i, camZ, initial) {
    const r = Math.random;
    const p = this.pageP;
    p[i * 3] = (r() < 0.5 ? -1 : 1) * (3 + r() * 40);
    p[i * 3 + 1] = 2 + r() * 16;
    p[i * 3 + 2] = camZ - (initial ? r() * 200 : 90 + r() * 120);
    this.pagePh[i] = r() * TAU;
  }

  updateLife(dt, t, view) {
    const camZ = view.camera.position.z;
    const m = this._m;
    const q = this._q;
    const e = this._e;
    const v = this._v;
    const s = this._s;

    // Kitaplar: kuş gibi kanat çırpan açık kitaplar
    const bp = this.bookP;
    const bv = this.bookV;
    for (let i = 0; i < this.bookN; i++) {
      const ph = this.bookPh[i];
      bv[i * 3] += Math.sin(t * 0.35 + ph) * dt * 0.9;
      bp[i * 3] += bv[i * 3] * dt;
      bp[i * 3 + 1] += bv[i * 3 + 1] * dt;
      bp[i * 3 + 2] += bv[i * 3 + 2] * dt;
      if (bp[i * 3 + 2] > camZ + 30 || Math.abs(bp[i * 3]) > 150) this._spawnBook(i, camZ, false);
      const flap = 0.35 + Math.sin(t * 7.5 + ph * 3) * 0.6;
      const yaw = Math.atan2(bv[i * 3], bv[i * 3 + 2]);
      const pitch = Math.sin(t * 1.9 + ph) * 0.15;
      v.set(bp[i * 3], bp[i * 3 + 1] + Math.sin(t * 1.7 + ph) * 0.6, bp[i * 3 + 2]);
      s.setScalar(this.bookSc[i]);
      e.set(pitch, yaw, -flap);
      q.setFromEuler(e);
      m.compose(v, q, s);
      this.books[0].setMatrixAt(i, m);
      this.books[2].setMatrixAt(i, m);
      e.set(pitch, yaw, flap);
      q.setFromEuler(e);
      m.compose(v, q, s);
      this.books[1].setMatrixAt(i, m);
      this.books[3].setMatrixAt(i, m);
    }
    for (const bm of this.books) bm.instanceMatrix.needsUpdate = true;

    // Mumlar: yavaşça süzülür, alev titrer
    const cp = this.candleP;
    for (let i = 0; i < this.candleN; i++) {
      const ph = this.candlePh[i];
      cp[i * 3 + 2] += Math.sin(ph) * 0.6 * dt;
      if (cp[i * 3 + 2] > camZ + 20) this._spawnCandle(i, camZ, false);
      const sc = this.candleSc[i];
      v.set(cp[i * 3] + Math.sin(t * 0.4 + ph) * 0.8, cp[i * 3 + 1] + Math.sin(t * 0.9 + ph) * 0.5, cp[i * 3 + 2]);
      e.set(Math.sin(t * 0.7 + ph) * 0.08, ph, Math.cos(t * 0.6 + ph) * 0.08);
      q.setFromEuler(e);
      s.setScalar(sc);
      m.compose(v, q, s);
      this.candles.setMatrixAt(i, m);
      // alev mumun tepesinde (0.95 * ölçek)
      v.y += 0.95 * sc;
      const fl = 1 + Math.sin(t * 17 + ph * 5) * 0.12 + Math.sin(t * 29 + ph) * 0.06;
      s.set(sc, sc * fl, sc);
      m.compose(v, q, s);
      this.flames.setMatrixAt(i, m);
    }
    this.candles.instanceMatrix.needsUpdate = true;
    this.flames.instanceMatrix.needsUpdate = true;

    // Sayfalar: rüzgârda takla atarak süzülür
    const pp = this.pageP;
    s.set(1.6, 1.6, 1.6);
    for (let i = 0; i < this.pageN; i++) {
      const ph = this.pagePh[i];
      pp[i * 3] += Math.sin(t * 0.5 + ph) * 1.2 * dt;
      pp[i * 3 + 1] += Math.sin(t * 0.8 + ph * 2) * 0.5 * dt;
      pp[i * 3 + 2] += 0.8 * dt;
      if (pp[i * 3 + 2] > camZ + 15) this._spawnPage(i, camZ, false);
      v.set(pp[i * 3], pp[i * 3 + 1], pp[i * 3 + 2]);
      e.set(t * 1.3 + ph, t * 0.7 + ph * 2, Math.sin(t * 2 + ph) * 0.6);
      q.setFromEuler(e);
      m.compose(v, q, s);
      this.pages.setMatrixAt(i, m);
    }
    this.pages.instanceMatrix.needsUpdate = true;
  }

  /**
   * Kitap Fırtınası: yüzlerce kitap ışıklı bir girdaptan havalanır, gökyüzünde sarmal bir şerit çizerek
   * rayların üzerinden karşıya geçer; arkada dev bir hayalet saat belirir ve durmuş zaman yeniden akar.
   */
  createSpectacle(view) {
    const root = new THREE.Group();
    root.name = 'spectacle:library';
    view.scene.add(root);
    const side = Math.random() < 0.5 ? -1 : 1;
    const r = Math.random;

    // --- kitap sürüsü
    const N = 170;
    const g = bookWingGeometries();
    const coverMat = kit.vcStandard({ roughness: 0.55, emissive: 0x2a1808, emissiveIntensity: 0.6 });
    const pageMat = kit.vcStandard({ roughness: 0.9, emissive: 0x7a5a24, emissiveIntensity: 0.7 });
    const wings = [new THREE.InstancedMesh(g.coverL, coverMat, N), new THREE.InstancedMesh(g.coverR, coverMat, N), new THREE.InstancedMesh(g.pagesL, pageMat, N), new THREE.InstancedMesh(g.pagesR, pageMat, N)];
    const col = new THREE.Color();
    for (const w of wings) {
      w.frustumCulled = false;
      w.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      root.add(w);
    }
    const delay = new Float32Array(N);
    const rad = new Float32Array(N);
    const th = new Float32Array(N);
    const sc = new Float32Array(N);
    const jx = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const s = i / N;
      delay[i] = 0.5 + s * 4.2 + r() * 0.3;
      rad[i] = 0.45 + r() * 0.55;
      th[i] = r() * TAU;
      sc[i] = 1.2 + r() * 1.3;
      jx[i] = (r() - 0.5) * 5;
      col.set(BOOK_COVERS[i % BOOK_COVERS.length]);
      wings[0].setColorAt(i, col);
      wings[1].setColorAt(i, col);
    }

    // --- kaynak girdap (ışıklı halka)
    const portalMat = new THREE.SpriteMaterial({ map: kit.glowTexture(), color: 0xffd08a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const portal = new THREE.Sprite(portalMat);
    const P0x = side * 55;
    const P0y = 30;
    const P0z = -120;
    portal.position.set(P0x, P0y, P0z);
    portal.scale.set(26, 26, 1);
    root.add(portal);

    // --- dev hayalet saat
    const clock = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
    ringMat.color.setScalar(2.2);
    const ticks = [part(PRIM.torus, 0xffc870, { s: [60, 60, 12] })];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const big = i % 3 === 0;
      ticks.push(part(PRIM.box, 0xffe0a0, { p: [Math.sin(a) * 25, Math.cos(a) * 25, 0], r: [0, 0, -a], s: [big ? 1.6 : 0.8, big ? 5 : 3, 0.4] }));
    }
    const ring = new THREE.Mesh(merge(ticks), ringMat);
    const faceMat = new THREE.MeshBasicMaterial({ color: 0xffd8a0, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const face = new THREE.Mesh(new THREE.CircleGeometry(29, 48), faceMat);
    const handMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    handMat.color.setScalar(2.4);
    const hourHand = new THREE.Mesh(merge([part(PRIM.box, 0xffe6b0, { p: [0, 7.5, 0], s: [1.8, 15, 0.4] }), part(PRIM.coneLow, 0xffe6b0, { p: [0, 16, 0], s: [3.4, 3, 0.4] })]), handMat);
    const minuteHand = new THREE.Mesh(merge([part(PRIM.box, 0xffe6b0, { p: [0, 11.5, 0], s: [1.1, 23, 0.4] }), part(PRIM.sphere, 0xffe6b0, { s: 2.6 })]), handMat);
    hourHand.position.z = minuteHand.position.z = 0.5;
    clock.add(face, ring, hourHand, minuteHand);
    clock.position.set(-side * 40, 75, -330);
    clock.scale.setScalar(0.001);
    root.add(clock);

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const s3 = new THREE.Vector3();
    const fx = { x: 0, y: 0, z: 0, count: 6, speed: 3, spread: [1, 1, 1], dir: [0, 0.3, 0], color: 0xffd08a, color2: 0xffffff, life: 1.2, size: 0.7, sizeEnd: 0.05, gravity: -0.5, drag: 1.2 };
    let t = 0;
    let fxT = 0;
    let chimed = false;
    const T = 16;
    const DUR = 9.5;
    const sm = (a, b, x) => {
      const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return k * k * (3 - 2 * k);
    };
    view.bus?.emit('sfx', { id: 'whoosh' });

    return {
      update(dt) {
        t += dt;
        root.position.set(0, 0, view.camera.position.z);
        portalMat.opacity = 0.75 * sm(0, 1, t) * (1 - sm(5, 7, t));
        portal.material.rotation = t * 0.8;

        let headX = P0x;
        let headY = P0y;
        let headZ = P0z;
        let headU = -1;
        for (let i = 0; i < N; i++) {
          const u = (t - delay[i]) / DUR;
          if (u <= 0 || u >= 1) {
            s3.setScalar(0);
            m.makeScale(0, 0, 0);
            for (const w of wings) w.setMatrixAt(i, m);
            continue;
          }
          // merkez eğrisi: girdaptan karşı tarafa, yükselerek ve yaklaşarak
          const cx = P0x * (1 - 2 * u);
          const cy = P0y + 16 * Math.sin(PI * u);
          const cz = P0z + 70 * u;
          const ang = th[i] + u * 14 + t * 0.9;
          const rr = (1.5 + 10 * Math.sin(PI * Math.min(1, u * 1.15))) * rad[i];
          v.set(cx + jx[i] * Math.sin(PI * u), cy + Math.cos(ang) * rr, cz + Math.sin(ang) * rr);
          if (u > headU) {
            headU = u;
            headX = v.x;
            headY = v.y;
            headZ = v.z;
          }
          const k = sc[i] * sm(0, 0.06, u) * (1 - sm(0.9, 1, u));
          s3.setScalar(k);
          const yaw = Math.atan2(-P0x * 2, 70) + Math.sin(ang) * 0.35;
          const flap = 0.3 + Math.sin(t * 13 + i * 1.7) * 0.65;
          e.set(Math.cos(ang) * 0.3, yaw, -flap);
          q.setFromEuler(e);
          m.compose(v, q, s3);
          wings[0].setMatrixAt(i, m);
          wings[2].setMatrixAt(i, m);
          e.set(Math.cos(ang) * 0.3, yaw, flap);
          q.setFromEuler(e);
          m.compose(v, q, s3);
          wings[1].setMatrixAt(i, m);
          wings[3].setMatrixAt(i, m);
        }
        for (const w of wings) w.instanceMatrix.needsUpdate = true;

        // sürü başında ışıltılar
        fxT -= dt;
        if (view.particles && headU > 0 && fxT <= 0) {
          fxT = 0.08;
          fx.x = headX;
          fx.y = headY;
          fx.z = headZ + root.position.z;
          view.particles.glow.emit(fx);
        }

        // dev saat: belirir, akrep ve yelkovan hızla döner, sonra kaybolur
        const ck = sm(2.5, 4.5, t) * (1 - sm(T - 2.5, T, t));
        if (!chimed && t > 3) {
          chimed = true;
          view.bus?.emit('sfx', { id: 'chime' });
        }
        clock.scale.setScalar(Math.max(0.001, ck));
        ringMat.opacity = ck;
        handMat.opacity = ck;
        faceMat.opacity = 0.12 * ck;
        minuteHand.rotation.z = -t * 2.6;
        hourHand.rotation.z = -0.8 - t * 0.22;
        clock.rotation.y = side * 0.25;
        return t < T;
      },
      dispose() {
        view.scene.remove(root);
        disposeOwned(root);
      },
    };
  }

  static passengers = [
    {
      id: 'wanderingLibrarian',
      name: 'Gezgin Kütüphaneci',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const CREAM = 0xf2e8d0;
        const HAIR = 0xd8d4cc;
        const CARDI = 0x4a2e6a;
        const FRAME = 0x2a2a2a;
        const pp = k.personParts({ body: 0x5a3a7a, legs: 0x3a2a4a, skin: 0xf0c8a0, shoes: 0x2a1a1a });
        const ctr = (g) => (g.computeBoundingBox(), g.boundingBox.getCenter(new THREE.Vector3()));
        const hand = ctr(pp[7]); // sağ el: fener asası burada tutulur (elin önünde, kola değmeden)
        const sx = hand.x;
        const sz = hand.z + 0.085;
        const parts = [
          ...pp,
          // gömlek yakası, papyon, gömlek önlüğü ve hırka yakaları
          pt(P.torus, CREAM, { p: [0, 1.34, 0], r: [PI / 2, 0, 0], s: [0.34, 0.28, 0.55] }),
          pt(P.sphere, 0xa83a3a, { p: [0, 1.285, 0.162], s: [0.04, 0.04, 0.03] }),
          pt(P.box, 0xa83a3a, { p: [-0.05, 1.285, 0.158], r: [0, 0, 0.3], s: [0.06, 0.04, 0.015] }),
          pt(P.box, 0xa83a3a, { p: [0.05, 1.285, 0.158], r: [0, 0, -0.3], s: [0.06, 0.04, 0.015] }),
          pt(P.box, CREAM, { p: [0, 1.1, 0.172], s: [0.13, 0.3, 0.012] }),
          pt(P.box, CARDI, { p: [-0.085, 1.1, 0.167], r: [0, 0, 0.12], s: [0.075, 0.34, 0.014] }),
          pt(P.box, CARDI, { p: [0.085, 1.1, 0.167], r: [0, 0, -0.12], s: [0.075, 0.34, 0.014] }),
          pt(P.box, 0x3a2455, { p: [0, 0.82, 0.172], s: [0.016, 0.28, 0.012] }),
          // altın düğmeler, rozet
          pt(P.sphere, GOLD, { p: [0, 0.9, 0.173], s: 0.03 }),
          pt(P.sphere, GOLD, { p: [0, 0.82, 0.173], s: 0.03 }),
          pt(P.sphere, GOLD, { p: [0, 0.74, 0.173], s: 0.03 }),
          pt(P.box, GOLD, { p: [0.13, 1.18, 0.15], r: [0, 0.3, 0], s: [0.05, 0.03, 0.012] }),
          // kır saç (başa oturan kubbe) ve topuz
          pt(new THREE.SphereGeometry(0.5, 18, 10, 0, PI * 2, 0, PI * 0.56), HAIR, { p: [0, 1.56, -0.015], r: [-0.42, 0, 0], s: 0.46 }),
          pt(P.sphere, HAIR, { p: [0, 1.66, -0.22], s: 0.15 }),
          // yuvarlak gözlük: çerçeveler, köprü ve sapları
          pt(P.box, FRAME, { p: [0, 1.58, 0.21], s: [0.05, 0.012, 0.012] }),
          // asa: fener direği, çerçevesi ve camı
          pt(P.cyl, WOOD, { p: [sx, 1.27, sz], s: [0.035, 1.14, 0.035] }),
          pt(P.box, GOLD, { p: [sx, 1.84, sz], s: [0.15, 0.025, 0.15] }),
          pt(P.box, GOLD, { p: [sx, 2.04, sz], s: [0.17, 0.025, 0.17] }),
          pt(P.cone, GOLD, { p: [sx, 2.1, sz], s: [0.17, 0.09, 0.17] }),
        ];
        for (const x of [-1, 1]) {
          parts.push(
            pt(P.torus, FRAME, { p: [x * 0.078, 1.578, 0.2], r: [0, x * 0.38, 0], s: [0.12, 0.12, 0.35] }),
            pt(P.box, FRAME, { p: [x * 0.18, 1.58, 0.09], r: [0, -x * 0.31, 0], s: [0.012, 0.012, 0.195] }),
            ...[-1, 1].map((z) => pt(P.box, GOLD, { p: [sx + x * 0.065, 1.94, sz + z * 0.065], s: [0.02, 0.2, 0.02] })),
          );
        }
        // hırka cepleri; soldan kırmızı küçük bir kitap görünüyor
        parts.push(pt(P.box, 0xa83a3a, { p: [-0.13, 0.88, 0.152], s: [0.07, 0.1, 0.025] }), pt(P.box, GOLD, { p: [-0.13, 0.9, 0.166], s: [0.07, 0.015, 0.004] }));
        parts.push(pt(P.box, CARDI, { p: [-0.13, 0.8, 0.145], s: [0.11, 0.09, 0.018] }), pt(P.box, CARDI, { p: [0.13, 0.8, 0.145], s: [0.11, 0.09, 0.018] }));
        const g = new THREE.Group();
        g.add(k.mesh(parts));
        g.add(k.glowMesh([k.part(P.sphere, FLAME, { p: [sx, 1.94, sz], s: [0.1, 0.14, 0.1] })], 3));
        return g;
      },
    },
    {
      id: 'ghostWriter',
      name: 'Hayalet Yazar',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const COAT = 0x7aa8e8;
        const PALE = 0xe8f4ff;
        const pp = k.personParts({ body: 0x9ad0ff, legs: 0x7ab0e8, skin: 0xd8f0ff, shoes: 0x6a98d8 });
        const ctr = (g) => (g.computeBoundingBox(), g.boundingBox.getCenter(new THREE.Vector3()));
        const hr = ctr(pp[7]); // sağ el: tomar
        const hl = ctr(pp[6]); // sol el: tüy kalem
        const parts = [
          ...pp,
          // yaka, atkı ve atkı ucu, yelek önlüğü, düğmeler, ceket yakaları
          pt(P.torus, 0xb8e0ff, { p: [0, 1.335, 0], r: [PI / 2, 0, 0], s: [0.4, 0.3, 0.7] }),
          pt(P.box, 0xb8e0ff, { p: [0.1, 1.13, 0.168], r: [-0.1, 0, 0.1], s: [0.1, 0.38, 0.025] }),
          pt(P.box, PALE, { p: [0, 1.05, 0.172], s: [0.14, 0.34, 0.012] }),
          pt(P.box, COAT, { p: [-0.09, 1.1, 0.167], r: [0, 0, 0.12], s: [0.08, 0.36, 0.014] }),
          pt(P.box, COAT, { p: [0.09, 1.1, 0.167], r: [0, 0, -0.12], s: [0.08, 0.36, 0.014] }),
          // eski usul silindir şapka: kenar, gövde, bant
          pt(P.cyl, 0x8ab8f0, { p: [0, 1.66, 0], s: [0.5, 0.03, 0.5] }),
          pt(P.cyl, 0x8ab8f0, { p: [0, 1.81, 0], s: [0.34, 0.3, 0.34] }),
          pt(P.cyl, 0x6a98d8, { p: [0, 1.7, 0], s: [0.35, 0.06, 0.35] }),
          // tomar: elde dik tutulan parşömen ve bağı
          pt(P.cyl, PALE, { p: [hr.x, hr.y + 0.05, hr.z + 0.085], s: [0.07, 0.3, 0.07] }),
          pt(P.torus, 0x9ad0ff, { p: [hr.x, hr.y + 0.05, hr.z + 0.085], r: [PI / 2, 0, 0], s: [0.075, 0.075, 0.5] }),
        ];
        for (const x of [-1, 1]) {
          parts.push(
            pt(P.sphere, COAT, { p: [x * 0.1, 0.6, -0.2], r: [0.12, 0, 0], s: [0.15, 0.4, 0.04] }), // ceket kuyruğu: belden arkaya sarkan ince panel
            pt(P.sphere, GOLD, { p: [x * 0.07, 1.0, 0.176], s: 0.026 }), // yelek düğmeleri
            pt(P.sphere, 0xb8e0ff, { p: [x * 0.2, 0.07, x > 0 ? 0.12 : 0.2], s: [0.2, 0.1, 0.2] }), // ayaklarda sis
          );
        }
        const g = new THREE.Group();
        g.add(k.mesh(parts, { material: k.ghostMaterial() }));
        // ışıldayan tüy kalem (sol elde, öne uzanır) ve şapka bandında tüy
        g.add(
          k.glowMesh(
            [
              pt(P.sphere, 0xe0d8ff, { p: [hl.x, hl.y + 0.06, hl.z + 0.12], r: [1.1, 0, 0], s: [0.07, 0.32, 0.016] }),
              pt(P.cone, 0x9a8aff, { p: [hl.x, hl.y + 0.157, hl.z + 0.287], r: [1.1, 0, 0], s: [0.02, 0.06, 0.02] }),
              pt(P.sphere, 0xe0d8ff, { p: [0.15, 1.78, 0.1], r: [0.2, 0, -0.5], s: [0.04, 0.22, 0.012] }),
              pt(P.sphere, 0x9a8aff, { p: [hl.x, hl.y + 0.03, hl.z + 0.3], s: 0.025 }),
            ],
            2.4,
          ),
        );
        return g;
      },
    },
    {
      id: 'bookCollector',
      name: 'Kitap Toplayıcı',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const KNIT = 0xc8502a;
        const YEL = 0xe8c040;
        const pp = k.personParts({ body: 0x3a7a5a, legs: 0x5a4a3a, skin: 0xe8b890, shoes: 0x4a3418 });
        const stripe = new THREE.TorusGeometry(0.5, 0.05, 6, 28);
        const parts = [
          ...pp,
          // bere: başa oturan kubbe, kıvrık kenar, ponpon
          pt(new THREE.SphereGeometry(0.5, 18, 10, 0, PI * 2, 0, PI * 0.56), KNIT, { p: [0, 1.56, -0.01], r: [-0.62, 0, 0], s: 0.46 }),
          pt(P.torus, 0xa8401e, { p: [0, 1.526, 0.014], r: [PI / 2 - 0.62, 0, 0], s: [0.44, 0.44, 0.46] }),
          pt(P.sphere, 0xf4e8d0, { p: [0, 1.776, -0.163], s: 0.1 }),
          // atkı ve sarkan ucu
          pt(P.torus, YEL, { p: [0, 1.335, 0], r: [PI / 2, 0, 0], s: [0.4, 0.3, 0.7] }),
          pt(P.box, YEL, { p: [0.09, 1.14, 0.168], r: [-0.1, 0, 0.1], s: [0.08, 0.3, 0.02] }),
          // kazak şeritleri, etek bandı ve cep
          pt(stripe, YEL, { p: [0, 1.17, 0], r: [PI / 2, 0, 0], s: [0.47, 0.34, 0.5] }),
          pt(stripe, YEL, { p: [0, 1.05, 0], r: [PI / 2, 0, 0], s: [0.47, 0.34, 0.5] }),
          pt(stripe, 0x2a5a3e, { p: [0, 0.76, 0], r: [PI / 2, 0, 0], s: [0.47, 0.34, 0.5] }),
          pt(P.box, 0x2f6a4c, { p: [0.12, 0.86, 0.15], r: [0, 0.3, 0], s: [0.11, 0.1, 0.02] }),
          // sırt çantası (gövdeden geniş değil): gövde, kapak, arka cep, yan harita tüpü
          pt(P.box, 0x7a4a24, { p: [0, 1.0, -0.25], s: [0.4, 0.5, 0.24] }),
          pt(P.box, 0x5a3418, { p: [0, 1.27, -0.25], s: [0.42, 0.1, 0.26] }),
          pt(P.box, 0x5a3418, { p: [0, 0.86, -0.385], s: [0.3, 0.2, 0.05] }),
          pt(P.box, GOLD, { p: [0, 1.17, -0.385], s: [0.05, 0.12, 0.02] }),
          pt(P.cyl, PAPER, { p: [0.23, 0.98, -0.25], s: [0.07, 0.5, 0.07] }),
          // çantadan taşan kitaplar
          pt(P.box, 0x24447a, { p: [-0.14, 1.42, -0.32], r: [0, 0, 0.15], s: [0.09, 0.36, 0.16] }),
          pt(P.box, 0xb8862e, { p: [-0.03, 1.44, -0.32], r: [0, 0, -0.05], s: [0.08, 0.4, 0.15] }),
          pt(P.box, 0x8a2424, { p: [0.07, 1.41, -0.32], r: [0, 0, -0.2], s: [0.09, 0.34, 0.16] }),
          pt(P.box, 0x24684a, { p: [0.16, 1.38, -0.3], r: [0, 0, -0.35], s: [0.08, 0.3, 0.15] }),
          // göğüs cebinden kitap
          pt(P.box, 0x24447a, { p: [-0.12, 0.89, 0.154], s: [0.07, 0.1, 0.025] }),
          pt(P.box, 0x2f6a4c, { p: [-0.12, 0.84, 0.15], r: [0, -0.3, 0], s: [0.11, 0.1, 0.02] }),
        ];
        for (const x of [-1, 1]) parts.push(pt(P.box, 0x5a3418, { p: [x * 0.115, 1.05, 0.158], s: [0.05, 0.55, 0.014] })); // çanta askıları
        return k.mesh(parts);
      },
    },
  ];

  static obstacles = {
    // Kayan raf: şerit değiştirirken sallanır, kitaplar takırdar, tepedeki fener yanıp söner
    shelfShift: (k) => {
      const g = new THREE.Group();
      const body = new THREE.Group();
      g.add(body);
      const frame = [
        k.part(k.PRIM.box, WOOD, { p: [-1.25, 2.0, 0], s: [0.24, 3.5, 1.3] }),
        k.part(k.PRIM.box, WOOD, { p: [1.25, 2.0, 0], s: [0.24, 3.5, 1.3] }),
        k.part(k.PRIM.box, WOOD_D, { p: [0, 2.0, -0.58], s: [2.3, 3.5, 0.12] }),
        k.part(k.PRIM.box, WOOD_L, { p: [0, 3.82, 0.04], s: [2.8, 0.3, 1.5] }),
        k.part(k.PRIM.box, WOOD_L, { p: [0, 0.38, 0.04], s: [2.75, 0.3, 1.45] }),
        // tekerlekli kızak
        k.part(k.PRIM.box, 0x2a2a2a, { p: [0, 0.12, 0], s: [2.6, 0.1, 1.2] }),
      ];
      for (const x of [-1.05, 1.05]) for (const z of [-0.45, 0.45]) frame.push(k.part(k.PRIM.cyl, 0x4a4a4a, { p: [x, 0.16, z], r: [0, 0, PI / 2], s: [0.28, 0.14, 0.28] }));
      for (let r = 0; r < 4; r++) frame.push(k.part(k.PRIM.box, WOOD_L, { p: [0, 0.55 + r * 0.82, 0.02], s: [2.3, 0.1, 1.2] }));
      // yanlarda hareket okları (kakma)
      for (const sx of [-1, 1]) frame.push(k.part(k.PRIM.coneLow, GOLD, { p: [sx * 1.38, 2.0, 0.3], r: [0, 0, -sx * PI / 2], s: [0.35, 0.3, 0.12] }));
      body.add(k.mesh(frame));
      const bp = [];
      let seed = 3;
      const rr = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let r = 0; r < 4; r++) {
        let x = -1.1;
        while (x < 1.0) {
          const bw = 0.16 + rr() * 0.14;
          const bh = 0.5 + rr() * 0.22;
          bp.push(k.part(k.PRIM.box, SPINES[Math.floor(rr() * SPINES.length)], { p: [x + bw / 2, 0.6 + r * 0.82 + bh / 2, 0.12], s: [bw, bh, 0.9] }));
          x += bw + 0.015;
        }
      }
      const books = k.mesh(bp);
      body.add(books);
      const lamp = new THREE.Group();
      lamp.position.set(0, 4.0, 0.2);
      lamp.add(k.mesh([k.part(k.PRIM.box, GOLD, { p: [0, 0.05, 0], s: [0.4, 0.08, 0.4] }), k.part(k.PRIM.coneLow, GOLD, { p: [0, 0.58, 0], s: [0.5, 0.3, 0.5] })], { metal: true }));
      const lampGlow = k.glowMesh([k.part(k.PRIM.sphere, 0xffa040, { p: [0, 0.3, 0], s: [0.3, 0.42, 0.3] })], 3);
      lamp.add(lampGlow);
      body.add(lamp);
      let prevX = null;
      let vel = 0;
      g.userData.animate = (st, t, dt) => {
        if (prevX === null) prevX = st.x;
        let raw = dt > 1e-4 ? (st.x - prevX) / dt : 0;
        prevX = st.x;
        if (Math.abs(raw) > 40) raw = 0; // havuzdan yeniden kullanımda sıçrama
        vel += (raw - vel) * Math.min(1, dt * 8);
        const moving = Math.abs(vel) > 0.25;
        body.rotation.z = Math.max(-0.12, Math.min(0.12, -vel * 0.035)) + Math.sin(t * 2.1) * 0.01;
        books.position.y = moving ? Math.abs(Math.sin(t * 24)) * 0.05 : 0;
        books.position.x = moving ? Math.sin(t * 31) * 0.02 : 0;
        lampGlow.visible = st.locked || !moving || Math.sin(t * 12) > 0;
        lamp.rotation.z = -body.rotation.z * 2;
      };
      return g;
    },

    // Mürekkep dalgası: kapalıyken yerde parlak bir mürekkep gölü; aktifken kıvrılan dev bir dalga yükselir
    inkWave: (k) => {
      const g = new THREE.Group();
      const inkMat = k.cachedMaterial('library:ink', () => k.vcStandard({ roughness: 0.1, metalness: 0.4 }));
      const puddle = k.mesh(
        [
          k.part(k.PRIM.cyl, 0x120c22, { p: [0, 0.03, 0], s: [2.7, 0.06, 2.2] }),
          k.part(k.PRIM.sphere, 0x1a1430, { p: [-0.7, 0.06, 0.4], s: [0.5, 0.12, 0.5] }),
          k.part(k.PRIM.sphere, 0x1a1430, { p: [0.6, 0.06, -0.3], s: [0.6, 0.14, 0.5] }),
        ],
        { material: inkMat },
      );
      const wave = new THREE.Group();
      wave.position.z = -0.3;
      const body = k.mesh(
        [
          k.part(k.PRIM.sphere, 0x15102a, { p: [0, 0.7, -0.15], s: [2.8, 1.7, 1.9] }),
          k.part(k.PRIM.sphere, 0x1c1638, { p: [0, 1.7, 0], s: [2.6, 1.8, 1.4] }),
          k.part(k.PRIM.sphere, 0x241a48, { p: [0, 2.65, 0.3], s: [2.4, 1.2, 1.15] }),
          k.part(k.PRIM.sphere, 0x2c2056, { p: [0, 3.1, 0.75], r: [0.6, 0, 0], s: [2.3, 0.55, 1.15] }),
          ...[-0.85, -0.3, 0.25, 0.8].map((x, i) => k.part(k.PRIM.sphere, 0x15102a, { p: [x, 2.72 - (i % 2) * 0.15, 1.12], s: [0.2, 0.5, 0.2] })),
        ],
        { material: inkMat },
      );
      const crest = k.glowMesh(
        Array.from({ length: 8 }, (_, i) => k.part(k.PRIM.sphere, i % 2 ? 0x9a7aff : 0xc8a8ff, { p: [-1.05 + i * 0.3, 3.32 + Math.sin(i * 1.7) * 0.06, 0.95], s: [0.3, 0.13, 0.24] })),
        2.3,
      );
      // dalganın içinde dönen ışıklı harfler
      const glyphs = new THREE.Group();
      glyphs.position.set(0, 1.8, 0.3);
      const gp = [];
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU;
        const rr = 0.6 + (i % 3) * 0.25;
        gp.push(k.part(k.PRIM.box, 0xd8c8ff, { p: [Math.cos(a) * rr, (i % 4) * 0.35 - 0.5, Math.sin(a) * rr * 0.6], r: [0, 0, a], s: [0.06, 0.22, 0.04] }));
        gp.push(k.part(k.PRIM.box, 0xd8c8ff, { p: [Math.cos(a) * rr + 0.06, (i % 4) * 0.35 - 0.42, Math.sin(a) * rr * 0.6], s: [0.14, 0.05, 0.04] }));
      }
      glyphs.add(k.glowMesh(gp, 2.6));
      wave.add(body, crest, glyphs);
      // uyarı direkleri (tüy kalem biçiminde)
      const warn = k.glowMesh(
        [-1.3, 1.3].flatMap((x) => [
          k.part(k.PRIM.cyl, 0xff3a6a, { p: [x, 0.6, 1.0], s: [0.07, 1.2, 0.07] }),
          k.part(k.PRIM.sphere, 0xff3a6a, { p: [x, 1.35, 1.0], s: [0.16, 0.5, 0.06] }),
        ]),
        2.6,
      );
      g.add(puddle, wave, warn);
      g.userData.animate = (st, t) => {
        const o = st.open ?? (st.active ? 1 : 0);
        const e = o * o * (3 - 2 * o);
        wave.scale.set(0.75 + 0.25 * e, Math.max(0.03, e), 0.55 + 0.45 * e);
        wave.position.z = -0.3 + 0.25 * e + Math.sin(t * 2.2) * 0.06 * e;
        wave.visible = e > 0.01;
        body.rotation.x = Math.sin(t * 2.6) * 0.05 * e;
        crest.position.y = Math.sin(t * 3.4) * 0.08;
        glyphs.rotation.y = t * 1.1;
        glyphs.visible = e > 0.3;
        // kapalıyken mürekkep kaynar (önceden uyarı)
        const boil = 1 - e;
        puddle.scale.set(1 + Math.sin(t * 5) * 0.05 * boil, 1 + Math.abs(Math.sin(t * 7)) * 2.5 * boil, 1 + Math.cos(t * 4.3) * 0.05 * boil);
        warn.visible = st.locked ? st.active : o > 0.08 && Math.sin(t * 11) > 0;
      };
      return g;
    },

    // Dev kitap yığını — tepesinde açık bir kitap ve titreyen mum
    bookStack: (k) => {
      const g = new THREE.Group();
      const parts = [];
      const stack = [
        { w: 2.6, h: 0.55, d: 1.7, c: 0x8a2424, r: 0.06 },
        { w: 2.45, h: 0.48, d: 1.6, c: 0x24447a, r: -0.1 },
        { w: 2.5, h: 0.6, d: 1.65, c: 0x24684a, r: 0.04 },
        { w: 2.2, h: 0.42, d: 1.5, c: 0xb8862e, r: -0.12 },
        { w: 2.0, h: 0.5, d: 1.4, c: 0x5a2a6e, r: 0.11 },
      ];
      let y = 0;
      for (const b of stack) {
        parts.push(...bookParts(k, { w: b.w, h: b.h, d: b.d, color: b.c, at: [0, y, 0], rotY: b.r }));
        y += b.h;
      }
      // açık kitap (sayfalar havada kıvrık)
      parts.push(k.part(k.PRIM.box, 0x7a5424, { p: [0, y + 0.04, 0], r: [0, 0.2, 0], s: [1.7, 0.08, 1.2] }));
      parts.push(k.part(k.PRIM.box, PAPER, { p: [-0.4, y + 0.14, 0.05], r: [0, 0.2, 0.12], s: [0.78, 0.1, 1.05] }));
      parts.push(k.part(k.PRIM.box, PAPER, { p: [0.4, y + 0.14, -0.05], r: [0, 0.2, -0.12], s: [0.78, 0.1, 1.05] }));
      parts.push(k.part(k.PRIM.box, 0xfaf2dc, { p: [0.1, y + 0.45, 0], r: [0, 0.2, -0.9], s: [0.7, 0.02, 0.9] }));
      // mum
      parts.push(k.part(k.PRIM.cyl, GOLD, { p: [-0.75, y + 0.2, -0.3], s: [0.4, 0.06, 0.4] }));
      parts.push(k.part(k.PRIM.cyl, 0xf6ecd8, { p: [-0.75, y + 0.55, -0.3], s: [0.2, 0.7, 0.2] }));
      parts.push(k.part(k.PRIM.sphere, 0xfff6e6, { p: [-0.7, y + 0.75, -0.3], s: [0.1, 0.22, 0.1] }));
      g.add(k.mesh(parts));
      const flame = k.glowMesh([k.part(k.PRIM.sphere, FLAME, { p: [0, 0.14, 0], s: [0.16, 0.3, 0.16] }), k.part(k.PRIM.cone, 0xff8a30, { p: [0, 0.34, 0], s: [0.09, 0.2, 0.09] })], 3.2);
      flame.position.set(-0.75, y + 0.92, -0.3);
      g.add(flame);
      g.userData.animate = (st, t) => {
        flame.scale.set(1, 1 + Math.sin(t * 13) * 0.12 + Math.sin(t * 23) * 0.06, 1);
        flame.rotation.z = Math.sin(t * 3.1) * 0.08;
      };
      return g;
    },
  };
}
