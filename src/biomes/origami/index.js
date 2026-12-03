// 9.12 ORİGAMİ KRALLIĞI — her şeyin kâğıttan katlandığı diyar.
// Katlanmış dağlar (düz gölgeli yüzeyler), kâğıt ağaçlar ve evler, renkli kâğıt nehirler, akordeon köprüler,
// yüzen geometrik şekiller, turna sürüleri, yükselen kâğıt fenerler ve dev origami ejderha.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';

const { part, merge, PRIM } = kit;
const TAU = Math.PI * 2;
const GY = -0.6; // zemin taban yüksekliği

const PASTEL = [0x8ee0a0, 0xa8d890, 0xffa8c8, 0x7ad0c8, 0xff9a8a, 0xffe08a, 0xb8a8f0];
const PAPER = [0xffffff, 0xffe0e8, 0xe0f0ff, 0xe8ffe0, 0xfff2d8];
const RIVER = [0x5ab0f0, 0x7ac8ff, 0x4a9ae0, 0x8ad8f0, 0x6ac0e8];
const RIVER_SEG = 22.5; // nehir zikzak adımı (m)

const PYR4 = new THREE.ConeGeometry(0.5, 1, 4);
const PYR5 = new THREE.ConeGeometry(0.5, 1, 5);
const PRISM3 = new THREE.CylinderGeometry(0.5, 0.5, 1, 3);
const PYR3 = new THREE.ConeGeometry(0.5, 1, 3);

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

/** Nehrin d mesafesindeki x konumu (chunk sınırlarında sürekli, deterministik zikzak). */
function riverX(side, d) {
  const base = side < 0 ? -17 : 22;
  const k = Math.floor(d / RIVER_SEG);
  const f = d / RIVER_SEG - k;
  const z0 = (Math.abs(k) % 2 ? 1 : -1) * 2.6;
  return base + z0 + (-2 * z0) * f;
}

/** Işıksız (uzak katman) materyal için yüz başına sabit gölge pişirir — katlanmış kâğıt görünümü. */
function bakeFacets(geo, light = [0.5, 0.8, 0.35], amb = 0.62) {
  const pos = geo.attributes.position;
  const col = geo.attributes.color;
  const L = new THREE.Vector3(...light).normalize();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i + 2 < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    c.sub(a);
    b.sub(a);
    b.cross(c).normalize();
    const sh = amb + (1 - amb) * Math.max(0, b.dot(L));
    for (let k = 0; k < 3; k++) col.setXYZ(i + k, col.getX(i + k) * sh, col.getY(i + k) * sh, col.getZ(i + k) * sh);
  }
  col.needsUpdate = true;
  return geo;
}

/**
 * Turna kanadı: iki üçgen panelden oluşan kırımlı kanat (kök orijinde, +X yönüne uzanır).
 * Diğer kanat rotation.y = π ile aynalanır; çırpma için iki kanada da AYNI rotation.z verilir
 * (Euler XYZ: önce Z dönüşü uygulanır, sonra Y — uç yüksekliği iki tarafta simetrik kalır).
 */
function craneWingGeometry(span = 2.1, inner = 0xffffff, outer = 0xffffff) {
  const k = span / 2.1;
  const P0 = [0, 0, 0.6 * k];
  const P1 = [0, 0, -0.5 * k];
  const P2 = [1.0 * k, 0.18 * k, 0.05 * k];
  const P3 = [2.1 * k, 0.05 * k, -0.4 * k];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...P0, ...P1, ...P2, ...P2, ...P1, ...P3], 3));
  const ci = new THREE.Color(inner);
  const co = new THREE.Color(outer);
  const cols = [];
  for (let i = 0; i < 6; i++) {
    const c = i < 3 ? ci : co;
    cols.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
}

/** Turna gövdesi parçaları (baş +Z yönünde). */
function craneBodyParts(color = 0xffffff, s = 1, neck = color) {
  return [
    part(PRIM.octa, color, { s: [0.6 * s, 0.5 * s, 1.6 * s] }),
    part(PYR4, neck, { p: [0, 0.42 * s, 0.82 * s], r: [0.75, 0, 0], s: [0.16 * s, 1.1 * s, 0.16 * s] }),
    part(PRIM.tetra, neck, { p: [0, 0.85 * s, 1.22 * s], s: 0.24 * s }),
    part(PYR4, neck, { p: [0, 0.84 * s, 1.45 * s], r: [Math.PI / 2, 0, 0], s: [0.08 * s, 0.4 * s, 0.08 * s] }),
    part(PYR4, color, { p: [0, 0.38 * s, -0.88 * s], r: [-0.7, 0, 0], s: [0.2 * s, 1.0 * s, 0.2 * s] }),
  ];
}

/** Kâğıt fener parçaları. */
function lanternParts(body = 0xffffff, cap = 0x8a3a2a) {
  return [
    part(new THREE.CylinderGeometry(0.42, 0.42, 1, 6), body, { p: [0, 0, 0], s: [1, 1.1, 1] }),
    part(new THREE.CylinderGeometry(0.5, 0.5, 1, 6), body, { p: [0, 0, 0], s: [1, 0.5, 1] }),
    part(PRIM.cylLow, cap, { p: [0, 0.6, 0], s: [0.5, 0.12, 0.5] }),
    part(PRIM.cylLow, cap, { p: [0, -0.6, 0], s: [0.5, 0.12, 0.5] }),
  ];
}

/** Dev origami ejderha (gösteri). Gövde segmentleri InstancedMesh, baş/kanat/kuyruk ayrı. */
function buildDragon() {
  const mat = kit.vcStandard({ roughness: 0.85, flatShading: true, side: THREE.DoubleSide });
  const seg = merge([
    part(PRIM.octa, 0xd8402a, { s: [3.2, 2.6, 4.4] }),
    part(PRIM.octa, 0xffc04a, { p: [0, -0.5, 0], s: [2.2, 1.6, 3.8] }),
    part(PYR3, 0xffc04a, { p: [0, 1.6, -0.4], r: [-0.4, 0, 0], s: [0.3, 1.8, 1.5] }),
    part(PRIM.tetra, 0xb8301a, { p: [1.5, 0, 0], s: [0.9, 0.9, 1.6] }),
    part(PRIM.tetra, 0xb8301a, { p: [-1.5, 0, 0], s: [0.9, 0.9, 1.6] }),
  ]);
  const NSEG = 18;
  const body = new THREE.InstancedMesh(seg, mat, NSEG);
  body.frustumCulled = false;
  body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const head = new THREE.Group();
  head.matrixAutoUpdate = false;
  head.add(
    new THREE.Mesh(
      merge([
        part(PRIM.octa, 0xd8402a, { p: [0, 0.3, 0.6], s: [3.6, 2.6, 5.2] }),
        part(PYR4, 0xffc04a, { p: [0, -0.7, 2.0], r: [Math.PI / 2 + 0.25, 0, 0], s: [2.2, 3.4, 1.0] }),
        part(PYR4, 0xfff0dc, { p: [0, 0.2, 3.4], r: [Math.PI / 2, Math.PI / 4, 0], s: [1.6, 1.8, 1.4] }),
        part(PYR4, 0xffc04a, { p: [1.0, 2.0, -1.0], r: [-0.9, 0, -0.3], s: [0.5, 2.6, 0.5] }),
        part(PYR4, 0xffc04a, { p: [-1.0, 2.0, -1.0], r: [-0.9, 0, 0.3], s: [0.5, 2.6, 0.5] }),
        part(PRIM.box, 0xfff0dc, { p: [2.2, -0.2, 2.6], r: [0, -0.6, -0.2], s: [0.12, 0.12, 4.2] }),
        part(PRIM.box, 0xfff0dc, { p: [-2.2, -0.2, 2.6], r: [0, 0.6, 0.2], s: [0.12, 0.12, 4.2] }),
        part(PYR3, 0xffc04a, { p: [0, 1.4, -1.6], r: [-0.6, 0, 0], s: [0.3, 2.0, 1.6] }),
      ]),
      mat,
    ),
  );
  const eyeMat = kit.vcBasic({ toneMapped: true });
  eyeMat.color.setScalar(3);
  head.add(new THREE.Mesh(merge([part(PRIM.sphereLow, 0xfff4a0, { p: [1.25, 0.9, 1.8], s: 0.6 }), part(PRIM.sphereLow, 0xfff4a0, { p: [-1.25, 0.9, 1.8], s: 0.6 })]), eyeMat));

  const wingGeo = craneWingGeometry(13, 0xfff0dc, 0xffc04a);
  const wings = new THREE.Group();
  wings.matrixAutoUpdate = false;
  const wingL = new THREE.Mesh(wingGeo, mat);
  const wingR = new THREE.Mesh(wingGeo, mat);
  wingL.position.x = 1.2;
  wingR.position.x = -1.2;
  wingR.rotation.y = Math.PI;
  wings.add(wingL, wingR);

  const tail = new THREE.Group();
  tail.matrixAutoUpdate = false;
  tail.add(
    new THREE.Mesh(
      merge([
        part(PYR4, 0xffc04a, { p: [0, 0.8, -2.4], r: [-1.1, 0, 0], s: [0.4, 4, 2.4] }),
        part(PYR4, 0xd8402a, { p: [1.3, 0, -2.0], r: [-Math.PI / 2, 0, -0.6], s: [0.3, 3.4, 1.6] }),
        part(PYR4, 0xd8402a, { p: [-1.3, 0, -2.0], r: [-Math.PI / 2, 0, 0.6], s: [0.3, 3.4, 1.6] }),
      ]),
      mat,
    ),
  );
  const g = new THREE.Group();
  g.add(body, head, wings, tail);
  g.userData = { body, head, wings, wingL, wingR, tail, NSEG, mat, eyeMat };
  return g;
}

export default class OrigamiBiome extends BiomeVisual {
  static id = 'origami';

  buildProps() {
    const r = Math.random;
    // 1) Katlanmış dağlar (dört yüzlü piramitler, düz gölgeli)
    const mtn = [
      part(PYR4, 0xf4c8b8, { p: [0, 13, 0], r: [0, Math.PI / 4, 0], s: [30, 26, 26] }),
      part(PYR4, 0xffffff, { p: [0, 22.6, 0], r: [0, Math.PI / 4, 0], s: [7.9, 6.9, 6.85] }),
      part(PYR4, 0xc8e0f0, { p: [-13, 8, 3], r: [0, 0.3, 0], s: [18, 16, 18] }),
      part(PYR4, 0xf0e0b0, { p: [12, 6, -2], r: [0, 1.1, 0], s: [16, 12, 15] }),
      part(PYR4, 0xffd8e0, { p: [4, 4, 9], r: [0, 0.6, 0], s: [10, 8, 10] }),
    ];
    this.addKind({
      name: 'foldedMountains',
      geometry: merge(mtn),
      material: kit.vcStandard({ roughness: 0.92, flatShading: true }),
      perChunk: 3,
      colors: true,
      place: (c) => {
        const n = c.rng.int(1, 3);
        for (let i = 0; i < n; i++) c.add(c.sideX(62, 160), GY - 1.5, c.d(), { rotY: c.rng.range(0, TAU), scale: c.rng.range(0.6, 1.2), color: c.rng.pick(PAPER) });
      },
    });

    // 2) Kâğıt ağaçlar (üst üste katlanmış piramitler)
    const tree = [
      part(PRIM.box, 0x8a6a50, { p: [0, 1.1, 0], s: [0.45, 2.2, 0.45] }),
      part(PYR5, 0xffffff, { p: [0, 2.9, 0], s: [3.2, 2.6, 3.2] }),
      part(PYR5, 0xe8e8e8, { p: [0, 4.3, 0], r: [0, 0.6, 0], s: [2.6, 2.4, 2.6] }),
      part(PYR5, 0xf6f6f6, { p: [0, 5.6, 0], r: [0, 1.2, 0], s: [1.8, 2.2, 1.8] }),
    ];
    this.addKind({
      name: 'paperTrees',
      geometry: merge(tree),
      material: kit.vcStandard({ roughness: 0.9, flatShading: true }),
      perChunk: 16,
      sway: 0.25,
      colors: true,
      place: (c) => {
        const n = c.rng.int(10, 16);
        for (let i = 0; i < n; i++) c.add(c.sideX(12, 80), GY, c.d(), { rotY: c.rng.range(0, TAU), scale: c.rng.range(0.9, 1.8), color: c.rng.pick(PASTEL) });
      },
    });

    // 3) Renkli kâğıt nehirler: ortası kırımlı şeritler, zikzak boyunca birbirine bağlı
    const strip = [
      part(PRIM.box, 0xffffff, { p: [-0.88, 0, 0], r: [0, 0, 0.12], s: [1.8, 0.06, 1] }),
      part(PRIM.box, 0xdcdcdc, { p: [0.88, 0, 0], r: [0, 0, -0.12], s: [1.8, 0.06, 1] }),
    ];
    for (let i = 0; i < 3; i++) strip.push(part(PYR3, 0xffffff, { p: [(i - 1) * 0.6, 0.06, -0.3 + i * 0.3], r: [Math.PI / 2, 0, 0], s: [0.25, 0.12, 0.04] }));
    this.addKind({
      name: 'paperRivers',
      geometry: merge(strip),
      material: kit.vcStandard({ roughness: 0.7, flatShading: true, emissive: 0x1a3a5a, emissiveIntensity: 0.25 }),
      perChunk: 10,
      colors: true,
      place: (c) => {
        for (const side of [-1, 1]) {
          for (let k = Math.ceil(c.start / RIVER_SEG); k * RIVER_SEG < c.end; k++) {
            const d0 = k * RIVER_SEG;
            const d1 = d0 + RIVER_SEG;
            const x0 = riverX(side, d0 + 0.001);
            const x1 = riverX(side, d1 - 0.001);
            const dx = x1 - x0;
            c.add((x0 + x1) / 2, 0.25, (d0 + d1) / 2, { rotY: Math.atan2(dx, -RIVER_SEG), sx: 1.6, sy: 1, sz: Math.hypot(dx, RIVER_SEG) + 0.6, color: RIVER[(k + (side > 0 ? 2 : 0)) % RIVER.length] });
          }
        }
      },
    });

    // 4) Akordeon (katlanır) köprüler — nehirlerin üzerinden geçer
    const bridge = [];
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 1.25;
      const y = 0.9 + Math.sin(((i + 0.5) / 7) * Math.PI) * 1.4;
      bridge.push(part(PRIM.box, i % 2 ? 0xfff0dc : 0xe85a4a, { p: [x, y, 0], r: [0, 0, (i % 2 ? 1 : -1) * 0.32], s: [1.35, 0.1, 2.4] }));
      for (const z of [-1.15, 1.15]) bridge.push(part(PRIM.box, 0xe85a4a, { p: [x, y + 0.55, z], r: [0, 0, (i % 2 ? 1 : -1) * 0.32], s: [1.3, 0.9, 0.06] }));
    }
    for (const sx of [-1, 1]) bridge.push(part(PYR4, 0xfff0dc, { p: [sx * 4.6, 0.6, 0], r: [0, Math.PI / 4, 0], s: [1.4, 1.6, 2.8] }));
    this.addKind({
      name: 'foldingBridges',
      geometry: merge(bridge),
      material: kit.vcStandard({ roughness: 0.85, flatShading: true }),
      perChunk: 2,
      place: (c) => {
        for (const side of [-1, 1]) {
          if (!c.rng.chance(0.6)) continue;
          const d = c.start + c.len * c.rng.range(0.15, 0.85);
          c.add(riverX(side, d), 0.1, d, { rotY: c.rng.range(-0.15, 0.15) });
        }
      },
    });

    // 5) Yüzen geometrik şekiller
    this.addKind({
      name: 'geoShapes',
      geometry: merge([part(PRIM.ico, 0xffffff), part(PRIM.octa, 0xf0f0f0, { p: [0.75, 0.55, 0], s: 0.35 })]),
      material: kit.vcStandard({ roughness: 0.9, flatShading: true }),
      perChunk: 14,
      colors: true,
      place: (c) => {
        const n = c.rng.int(8, 14);
        for (let i = 0; i < n; i++) {
          const s = c.rng.range(1, 3.4);
          c.add(c.sideX(11 + s, 70), c.rng.range(3, 18), c.d(), { rotX: c.rng.range(0, TAU), rotY: c.rng.range(0, TAU), rotZ: c.rng.range(0, TAU), sx: s * c.rng.range(0.8, 1.2), sy: s * c.rng.range(0.8, 1.6), sz: s, color: c.rng.pick(PASTEL) });
        }
      },
    });

    // 6) Kâğıt evler
    const house = [
      part(PRIM.box, 0xfaf4ea, { p: [0, 1.2, 0], s: [3, 2.4, 3] }),
      part(PRISM3, 0xe85a4a, { p: [0, 2.95, 0], r: [-Math.PI / 2, 0, 0], s: [3.9, 3.4, 2.2] }),
      part(PRIM.box, 0x8a5a3a, { p: [0, 0.75, 1.51], s: [0.8, 1.5, 0.04] }),
      part(PRIM.box, 0x9ad0f0, { p: [-0.95, 1.5, 1.51], s: [0.6, 0.6, 0.04] }),
      part(PRIM.box, 0x9ad0f0, { p: [0.95, 1.5, 1.51], s: [0.6, 0.6, 0.04] }),
      part(PRIM.box, 0x9ad0f0, { p: [1.51, 1.5, 0], s: [0.04, 0.6, 0.8] }),
      part(PRIM.box, 0xfff0dc, { p: [0.9, 3.4, -0.5], s: [0.4, 1.0, 0.4] }),
    ];
    this.addKind({
      name: 'paperHouses',
      geometry: merge(house),
      material: kit.vcStandard({ roughness: 0.9, flatShading: true }),
      perChunk: 6,
      colors: true,
      place: (c) => {
        const n = c.rng.int(2, 6);
        for (let i = 0; i < n; i++) c.add(c.sideX(13, 55), GY + 0.2, c.d(), { rotY: c.rng.range(0, TAU), scale: c.rng.range(0.9, 1.4), color: c.rng.pick(PAPER) });
      },
    });

    // 7) Rayların üzerinden geçen katlanmış kâğıt kemer (iç yüzey koridorda y > 8.8)
    const arch = [];
    const N = 15;
    const R = 13;
    for (let i = 0; i < N; i++) {
      const a = (Math.PI * (i + 0.5)) / N;
      const rr = R + (i % 2 ? 0.25 : -0.1);
      arch.push(part(PRIM.box, i % 2 ? 0xfff0dc : 0xe85a4a, { p: [Math.cos(a) * rr, -1 + Math.sin(a) * rr, 0], r: [0, 0, a + Math.PI / 2], s: [2.85, 0.25, i % 2 ? 3.4 : 3.0] }));
    }
    for (const x of [-4.5, 0, 4.5]) {
      const yTop = -1 + Math.sqrt(R * R - x * x) - 0.3;
      arch.push(part(PRIM.cyl, 0x5a3a2a, { p: [x, yTop - 0.6, 0], s: [0.03, 1.2, 0.03] }));
      arch.push(...lanternParts(0xffd0a0).map((g) => g.translate(x, yTop - 1.8, 0)));
    }
    this.addKind({
      name: 'foldArches',
      geometry: merge(arch),
      material: kit.vcStandard({ roughness: 0.85, flatShading: true, emissive: 0x2a0a04, emissiveIntensity: 0.3 }),
      perChunk: 1,
      place: (c) => {
        if (c.rng.chance(0.5)) c.add(0, 0, c.start + c.len * c.rng.range(0.25, 0.75));
      },
    });
  }

  buildFar() {
    const rnd = Math.random;
    // Katlanmış dağ sıraları (yüz başına pişirilmiş gölge)
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const cols = [0xf0c8c0, 0xd8e4f4, 0xf4e4c8, 0xe0d4f0, 0xd0ecd8];
    for (let i = 0; i < 4; i++) {
      const parts = [];
      for (let k = 0; k < 8; k++) {
        const h = 40 + rnd() * 70;
        parts.push(part(PYR4, cols[(k + i) % cols.length], { p: [(k - 4) * 42 + rnd() * 20, h * 0.5 - 8, rnd() * 40], r: [0, rnd() * Math.PI, 0], s: [h * 1.3, h, h * 1.1] }));
      }
      const m = new THREE.Mesh(bakeFacets(merge(parts)), mat);
      m.position.set((i % 2 ? 1 : -1) * (220 + rnd() * 90), -4, -330 - i * 170);
      this.addFar(m, { parallax: 0.03, zMin: -1000, zMax: -260 });
    }
    // Kâğıt bulutlar: altıgen katmanlar
    const cloud = bakeFacets(merge([0, 1, 2].map((k) => part(new THREE.CylinderGeometry(0.5, 0.5, 1, 6), 0xffffff, { p: [(k - 1) * 9, k === 1 ? 3 : 0, 0], s: [k === 1 ? 20 : 14, 2.2, k === 1 ? 12 : 9] }))));
    const cmat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(cloud, cmat);
      m.position.set((i % 2 ? 1 : -1) * (120 + rnd() * 200), 60 + rnd() * 50, -450 - i * 120);
      m.scale.setScalar(1 + rnd());
      this.addFar(m, { parallax: 0.07, zMin: -950, zMax: -280 });
    }
  }

  buildLife() {
    // Turna sürüleri — gövde + iki kanat InstancedMesh
    const bodyGeo = merge(craneBodyParts(0xffffff, 1));
    const wingGeo = craneWingGeometry(2.1);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true, side: THREE.DoubleSide });
    this.craneN = 24;
    this.craneBody = new THREE.InstancedMesh(bodyGeo, mat, this.craneN);
    this.craneL = new THREE.InstancedMesh(wingGeo, mat, this.craneN);
    this.craneR = new THREE.InstancedMesh(wingGeo, mat, this.craneN);
    for (const im of [this.craneBody, this.craneL, this.craneR]) {
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < this.craneN; i++) im.setColorAt(i, _c.set(PASTEL[(i * 3) % PASTEL.length]).lerp(new THREE.Color(0xffffff), 0.25));
      this.life.add(im);
    }
    this.flocks = Array.from({ length: 3 }, (_, i) => ({ pos: new THREE.Vector3((i - 1) * 40, 16 + i * 5, -180 - i * 100), vel: new THREE.Vector3(i % 2 ? -3 : 3, 0, 3 + i), phase: i * 2 }));

    // Yükselen kâğıt fenerler
    const lgeo = merge(lanternParts(0xffffff, 0x7a3020));
    const lmat = kit.vcBasic({ toneMapped: true });
    lmat.color.setScalar(1.5);
    this.lanternN = 40;
    this.lanterns = new THREE.InstancedMesh(lgeo, lmat, this.lanternN);
    this.lanterns.frustumCulled = false;
    this.lanterns.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const warm = [0xffd0a0, 0xffb080, 0xff9a9a, 0xfff0b0, 0xffc0d8];
    for (let i = 0; i < this.lanternN; i++) this.lanterns.setColorAt(i, _c.set(warm[i % warm.length]));
    this.life.add(this.lanterns);
    this.lan = new Float32Array(this.lanternN * 5); // x, y, z, hız, faz
    for (let i = 0; i < this.lanternN; i++) {
      this.lan[i * 5] = (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 50);
      this.lan[i * 5 + 1] = Math.random() * 30;
      this.lan[i * 5 + 2] = -Math.random() * 320;
      this.lan[i * 5 + 3] = 0.6 + Math.random() * 0.9;
      this.lan[i * 5 + 4] = Math.random() * TAU;
    }
  }

  updateLife(dt, t, view) {
    const camZ = view.camera.position.z;
    const revealZ = this.uRevealZ.value - 20;
    // turnalar
    let k = 0;
    _s.set(1, 1, 1);
    for (let f = 0; f < this.flocks.length; f++) {
      const fl = this.flocks[f];
      fl.pos.addScaledVector(fl.vel, dt);
      if (fl.pos.z > camZ + 40) {
        fl.pos.set((Math.random() - 0.5) * 140, 12 + Math.random() * 22, camZ - 240 - Math.random() * 160);
        fl.vel.x = (Math.random() - 0.5) * 8;
      }
      const heading = Math.atan2(fl.vel.x, fl.vel.z);
      for (let b = 0; b < 8; b++) {
        const row = Math.ceil(b / 2);
        const side = b % 2 ? 1 : -1;
        const flap = Math.sin(t * 5 + b * 0.8 + fl.phase) * 0.6;
        _p.set(fl.pos.x + side * row * 3, fl.pos.y + Math.sin(t * 1.6 + b) * 0.4, fl.pos.z - row * 3.2);
        if (_p.z < revealZ) _s.setScalar(0);
        else _s.setScalar(1);
        _e.set(0, heading, Math.sin(t * 1.6 + b) * 0.06);
        _q.setFromEuler(_e);
        _m.compose(_p, _q, _s);
        this.craneBody.setMatrixAt(k, _m);
        _e.set(0, heading, flap);
        _q.setFromEuler(_e);
        _m.compose(_p, _q, _s);
        this.craneL.setMatrixAt(k, _m);
        _e.set(0, heading + Math.PI, flap);
        _q.setFromEuler(_e);
        _m.compose(_p, _q, _s);
        this.craneR.setMatrixAt(k, _m);
        k++;
      }
    }
    this.craneBody.instanceMatrix.needsUpdate = true;
    this.craneL.instanceMatrix.needsUpdate = true;
    this.craneR.instanceMatrix.needsUpdate = true;

    // fenerler: yavaşça yükselir, hafifçe salınır
    const L = this.lan;
    for (let i = 0; i < this.lanternN; i++) {
      const o = i * 5;
      L[o + 1] += L[o + 3] * dt;
      L[o] += Math.sin(t * 0.5 + L[o + 4]) * 0.3 * dt;
      if (L[o + 1] > 36 || L[o + 2] > camZ + 20) {
        L[o] = (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 50);
        L[o + 1] = Math.random() * 4;
        L[o + 2] = camZ - 40 - Math.random() * 300;
      }
      _p.set(L[o], L[o + 1], L[o + 2]);
      _e.set(Math.sin(t + L[o + 4]) * 0.08, t * 0.3 + L[o + 4], 0);
      _q.setFromEuler(_e);
      const sc = L[o + 2] < revealZ ? 0 : Math.min(1, L[o + 1] * 0.5 + 0.2);
      _s.setScalar(sc);
      _m.compose(_p, _q, _s);
      this.lanterns.setMatrixAt(i, _m);
    }
    this.lanterns.instanceMatrix.needsUpdate = true;
  }

  /** Dev origami ejderha önden süzülerek gelir, rayların üzerinden kıvrılıp geçer. */
  createSpectacle(view) {
    const dragon = buildDragon();
    const ud = dragon.userData;
    view.scene.add(dragon);
    const side = Math.random() < 0.5 ? -1 : 1;
    const z0 = view.camera.position.z - 250;
    const pathAt = (tau, out) => {
      out.set(
        side * (42 - 13 * tau) + Math.sin(tau * 1.5) * 7,
        24 + Math.sin(tau * 1.1) * 5 + Math.sin(tau * 2.6) * 2 + Math.max(0, tau - 7) * 4,
        z0 + 8 * tau + Math.cos(tau * 0.9) * 10,
      );
      return out;
    };
    const place = (tau, sc, target) => {
      pathAt(tau, _p);
      pathAt(tau - 0.06, _p2);
      _m.lookAt(_p, _p2, UP);
      _m.scale(_s.set(sc, sc, sc));
      _m.setPosition(_p);
      if (target) {
        target.matrix.copy(_m);
        target.matrixWorldNeedsUpdate = true;
      }
      return _m;
    };
    let t = 0;
    let emitT = 0;
    let whooshed = false;
    view.bus?.emit('sfx', { id: 'roar' });
    return {
      update(dt) {
        t += dt;
        for (let i = 0; i < ud.NSEG; i++) {
          const sc = 1 - (i / ud.NSEG) * 0.62;
          ud.body.setMatrixAt(i, place(t - i * 0.26, sc, null));
        }
        ud.body.instanceMatrix.needsUpdate = true;
        place(t + 0.22, 1.05, ud.head);
        place(t - 0.75, 1, ud.wings);
        place(t - ud.NSEG * 0.26, 0.5, ud.tail);
        const flap = Math.sin(t * 2.6) * 0.55;
        ud.wingL.rotation.z = flap;
        ud.wingR.rotation.z = flap;
        emitT -= dt;
        if (view.particles && emitT <= 0) {
          emitT = 0.12;
          pathAt(t - ud.NSEG * 0.26, _p);
          view.particles.soft.emit({ x: _p.x, y: _p.y, z: _p.z, count: 6, speed: 2, spread: [1, 1, 1], dir: [0, -0.4, 0], color: 0xff8a7a, color2: 0xfff0dc, life: 2.2, size: 0.9, sizeEnd: 0.4, gravity: 1.2, drag: 0.8 });
          pathAt(t + 0.3, _p);
          view.particles.glow.emit({ x: _p.x, y: _p.y, z: _p.z, count: 4, speed: 3, spread: [1, 1, 1], dir: [0, 0, 0], color: 0xffd070, color2: 0xffffff, life: 0.8, size: 0.8, sizeEnd: 0.05, gravity: 0, drag: 1 });
        }
        if (!whooshed && t > 6.2) {
          whooshed = true;
          view.bus?.emit('sfx', { id: 'whoosh' });
        }
        return t < 11.5;
      },
      dispose() {
        view.scene.remove(dragon);
        const seen = new Set();
        dragon.traverse((o) => {
          if (o.geometry && !seen.has(o.geometry)) {
            seen.add(o.geometry);
            o.geometry.dispose();
          }
        });
        ud.mat.dispose();
        ud.eyeMat.dispose();
      },
    };
  }

  static passengers = (() => {
    // iki nokta arasına gerilen parça (uzunluk y ekseninde, w/d kesit ölçüsü)
    const lim = (geo, c, a, b, w, d = w) => {
      const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const len = v.length() || 1e-4;
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.multiplyScalar(1 / len)));
      return part(geo, c, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r: [e.x, e.y, e.z], s: [w, len, d] });
    };
    // başa oturan kubbe (saç / şapka)
    const dome = (c, p, r, s) => part(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), c, { p, r, s });
    // yüzü dir yönüne bakan ince halka (R yarıçap, tube kalınlık çarpanı)
    const ring = (c, at, dir, R, tube = 1) => {
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(dir[0], dir[1], dir[2]).normalize()));
      return part(PRIM.torus, c, { p: at, r: [e.x, e.y, e.z], s: [2 * R, 2 * R, 2 * R * tube] });
    };
    return [
      {
        id: 'paperArtist',
        name: 'Kâğıt Sanatçısı',
        build: (k) => {
          const g = new THREE.Group();
          const B = k.PRIM;
          const apron = 0x3a6ab8;
          const apronDk = 0x2a4a88;
          g.add(
            k.mesh([
              ...k.personParts({ body: 0xf0e8d8, legs: 0x3a4a6a, skin: 0xf2caa4 }),
              // yaka ve mavi papyon
              k.part(B.torus, 0xe2d6bc, { p: [0, 1.34, 0], r: [Math.PI / 2, 0, 0], s: [0.34, 0.28, 0.55] }),
              k.part(B.sphere, 0x3a7ad8, { p: [0, 1.31, 0.155], s: [0.045, 0.045, 0.04] }),
              k.part(B.octa, 0x3a7ad8, { p: [-0.055, 1.31, 0.15], r: [0, 0.2, 0.25], s: [0.08, 0.055, 0.03] }),
              k.part(B.octa, 0x3a7ad8, { p: [0.055, 1.31, 0.15], r: [0, -0.2, -0.25], s: [0.08, 0.055, 0.03] }),
              // boya önlüğü: göğüs-etek paneli, yan kanatlar, askılar, bel bağı
              k.part(B.box, apron, { p: [0, 0.975, 0.172], s: [0.2, 0.56, 0.012] }),
              k.part(B.box, apron, { p: [-0.135, 0.86, 0.146], r: [0, -0.65, 0], s: [0.13, 0.32, 0.012] }),
              k.part(B.box, apron, { p: [0.135, 0.86, 0.146], r: [0, 0.65, 0], s: [0.13, 0.32, 0.012] }),
              lim(B.box, apronDk, [-0.1, 1.25, 0.158], [-0.09, 1.34, 0.12], 0.035, 0.012),
              lim(B.box, apronDk, [0.1, 1.25, 0.158], [0.09, 1.34, 0.12], 0.035, 0.012),
              k.part(B.torus, apronDk, { p: [0, 0.74, 0], r: [Math.PI / 2, 0, 0], s: [0.48, 0.35, 0.16] }),
              // önlük cebi ve cepten çıkan renkli kâğıtlar
              k.part(B.box, apronDk, { p: [0, 0.93, 0.18], s: [0.13, 0.09, 0.014] }),
              k.part(B.box, 0xe85a4a, { p: [-0.035, 0.99, 0.177], r: [0, 0, 0.2], s: [0.05, 0.09, 0.01] }),
              k.part(B.box, 0xffd040, { p: [0.0, 0.995, 0.178], r: [0, 0, -0.05], s: [0.05, 0.1, 0.01] }),
              k.part(B.box, 0x5ab0f0, { p: [0.035, 0.99, 0.177], r: [0, 0, -0.2], s: [0.05, 0.09, 0.01] }),
              // sol elde boya fırçası
              lim(B.cyl, 0x8a5a2a, [-0.275, 0.74, 0.03], [-0.31, 1.0, 0.17], 0.024),
              lim(B.cyl, 0xc8c8d0, [-0.305, 0.97, 0.155], [-0.312, 1.02, 0.18], 0.032),
              k.part(B.sphere, 0xe83a4a, { p: [-0.316, 1.045, 0.19], s: [0.04, 0.06, 0.04] }),
              // saç: yan perçem, topuz; kulağın arkasında kalem
              k.part(B.sphere, 0x5a3a24, { p: [-0.2, 1.54, -0.04], s: [0.1, 0.15, 0.14] }),
              k.part(B.sphere, 0x5a3a24, { p: [0, 1.52, -0.2], s: [0.13, 0.13, 0.13] }),
              k.part(B.cyl, 0xffd23a, { p: [0.215, 1.575, 0.0], r: [Math.PI / 2, 0, 0], s: [0.02, 0.15, 0.02] }),
              k.part(B.cone, 0x3a2a1a, { p: [0.215, 1.575, 0.09], r: [Math.PI / 2, 0, 0], s: [0.02, 0.035, 0.02] }),
              k.part(B.sphere, 0xff9aaa, { p: [0.215, 1.575, -0.08], s: 0.024 }),
              // kenarı yana yatmış kırmızı bere
              dome(0xc82a3a, [0.025, 1.625, -0.03], [-0.38, 0, -0.16], [0.52, 0.3, 0.52]),
              k.part(B.cyl, 0xc82a3a, { p: [0.05, 1.77, -0.087], r: [-0.38, 0, -0.16], s: [0.035, 0.05, 0.035] }),
            ]),
          );
          // elinde küçük bir turna
          const crane = k.mesh([...craneBodyParts(0xff7a9a, 0.12)], { flat: true });
          crane.position.set(0.25, 0.86, 0.2);
          const wg = craneWingGeometry(0.17, 0xffb0c4, 0xff7a9a);
          const wl = new THREE.Mesh(wg, kit.flatMat());
          const wr = new THREE.Mesh(wg, kit.flatMat());
          wr.rotation.y = Math.PI;
          wl.rotation.z = 0.35;
          wr.rotation.z = 0.35;
          crane.add(wl, wr);
          g.add(crane);
          return g;
        },
      },
      {
        id: 'origamiFox',
        name: 'Origami Tilki',
        build: (k) => {
          const O = 0xf07a2a;
          const O2 = 0xd8641a;
          const W = 0xfff4e8;
          const D = 0x3a2418;
          const R = 0xd8403a;
          const hi = Math.PI;
          return k.mesh(
            [
              // bacaklar (ters piramit) ve koyu patiler
              k.part(PYR4, O2, { p: [-0.14, 0.36, 0], r: [hi, hi / 4, 0], s: [0.22, 0.72, 0.22] }),
              k.part(PYR4, O2, { p: [0.14, 0.36, 0], r: [hi, hi / 4, 0], s: [0.22, 0.72, 0.22] }),
              k.part(k.PRIM.box, D, { p: [-0.14, 0.035, 0.05], s: [0.15, 0.07, 0.24] }),
              k.part(k.PRIM.box, D, { p: [0.14, 0.035, 0.05], s: [0.15, 0.07, 0.24] }),
              // gövde ve beyaz göğüs kırımı
              k.part(k.PRIM.octa, O, { p: [0, 0.98, 0], s: [0.62, 0.9, 0.48] }),
              k.part(k.PRIM.octa, W, { p: [0, 1.0, 0.215], s: [0.3, 0.5, 0.1] }),
              // kollar (omuzdan öne-aşağı) ve beyaz pati uçları
              lim(PYR4, O, [-0.17, 1.1, 0.03], [-0.38, 0.8, 0.14], 0.13, 0.13),
              lim(PYR4, O, [0.17, 1.1, 0.03], [0.38, 0.8, 0.14], 0.13, 0.13),
              k.part(k.PRIM.tetra, W, { p: [-0.385, 0.79, 0.15], s: 0.1 }),
              k.part(k.PRIM.tetra, W, { p: [0.385, 0.79, 0.15], s: 0.1 }),
              // baş: yüzeye oturan gözler, kırımlı kulaklar, yanak tüyleri
              k.part(k.PRIM.sphereLow, O, { p: [0, 1.52, 0.02], s: [0.46, 0.4, 0.42] }),
              k.part(PYR4, W, { p: [0, 1.47, 0.3], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.24, 0.36, 0.2] }),
              k.part(k.PRIM.sphereLow, D, { p: [0, 1.46, 0.47], s: 0.07 }),
              k.part(k.PRIM.sphereLow, D, { p: [-0.09, 1.55, 0.2], s: 0.06 }),
              k.part(k.PRIM.sphereLow, D, { p: [0.09, 1.55, 0.2], s: 0.06 }),
              k.part(k.PRIM.tetra, W, { p: [-0.2, 1.46, 0.08], r: [0, 0, 1.2], s: [0.14, 0.18, 0.14] }),
              k.part(k.PRIM.tetra, W, { p: [0.2, 1.46, 0.08], r: [0, 0, -1.2], s: [0.14, 0.18, 0.14] }),
              k.part(PYR4, O, { p: [-0.15, 1.82, -0.02], r: [0, hi / 4, 0.18], s: [0.16, 0.36, 0.12] }),
              k.part(PYR4, O, { p: [0.15, 1.82, -0.02], r: [0, hi / 4, -0.18], s: [0.16, 0.36, 0.12] }),
              k.part(PYR4, 0xffd0b0, { p: [-0.152, 1.8, 0.035], r: [0, hi / 4, 0.18], s: [0.09, 0.24, 0.05] }),
              k.part(PYR4, 0xffd0b0, { p: [0.152, 1.8, 0.035], r: [0, hi / 4, -0.18], s: [0.09, 0.24, 0.05] }),
              // kırmızı kâğıt atkı ve ucu
              k.part(k.PRIM.torus, R, { p: [0, 1.36, 0.02], r: [Math.PI / 2, 0, 0], s: [0.3, 0.27, 0.55] }),
              lim(k.PRIM.box, R, [0.03, 1.335, 0.1], [0.06, 1.12, 0.13], 0.08, 0.015),
              // kıvrılan kuyruk: üç parça ve beyaz uç
              lim(k.PRIM.sphereLow, O, [0.02, 0.78, -0.1], [0.12, 0.9, -0.42], 0.3, 0.3),
              lim(k.PRIM.sphereLow, O2, [0.12, 0.9, -0.42], [0.3, 1.2, -0.6], 0.32, 0.32),
              lim(k.PRIM.sphereLow, W, [0.3, 1.2, -0.6], [0.42, 1.55, -0.58], 0.26, 0.26),
              lim(PYR4, W, [0.42, 1.55, -0.58], [0.46, 1.82, -0.55], 0.2, 0.2),
            ],
            { flat: true },
          );
        },
      },
      {
        id: 'paperRobot',
        name: 'Kâğıt Robot',
        build: (k) => {
          const g = new THREE.Group();
          const B = k.PRIM;
          const paper = 0xf4ead8;
          const blue = 0x7ab0e0;
          const dark = 0x2a3a5a;
          // yürürken sallanması için uzuv etiketi (taraf: parçanın x yönü)
          const tag = (fig) => (p) => (p.computeBoundingBox(), Object.assign(p.userData, { fig, side: p.boundingBox.min.x + p.boundingBox.max.x < 0 ? -1 : 1 }), p);
          const L = tag('leg');
          const A = tag('arm');
          g.add(
            k.mesh(
              [
                // bacaklar, ayaklar ve kalça
                L(k.part(B.box, blue, { p: [-0.15, 0.3, 0], s: [0.18, 0.5, 0.2] })),
                L(k.part(B.box, blue, { p: [0.15, 0.3, 0], s: [0.18, 0.5, 0.2] })),
                L(k.part(B.box, 0x5a8ac0, { p: [-0.15, 0.05, 0.04], s: [0.22, 0.1, 0.3] })),
                L(k.part(B.box, 0x5a8ac0, { p: [0.15, 0.05, 0.04], s: [0.22, 0.1, 0.3] })),
                k.part(B.box, 0xe8dcc4, { p: [0, 0.62, 0], s: [0.5, 0.14, 0.34] }),
                // gövde, göğüs paneli ve kırmızı kâğıt kalp
                k.part(B.box, paper, { p: [0, 1.0, 0], s: [0.58, 0.64, 0.38] }),
                k.part(B.box, dark, { p: [0, 1.1, 0.196], s: [0.38, 0.3, 0.012] }),
                k.part(B.box, 0xe85a4a, { p: [0, 1.02, 0.2], r: [0, 0, Math.PI / 4], s: [0.1, 0.1, 0.02] }),
                // omuzlarda katlanmış kırmızı kapaklar
                k.part(PYR4, 0xe85a4a, { p: [-0.33, 1.36, 0], r: [0, Math.PI / 4, 0], s: [0.22, 0.14, 0.22] }),
                k.part(PYR4, 0xe85a4a, { p: [0.33, 1.36, 0], r: [0, Math.PI / 4, 0], s: [0.22, 0.14, 0.22] }),
                // kollar: üst kol, dirsek, ön kol ve kıskaç
                A(lim(B.box, blue, [-0.38, 1.24, 0], [-0.4, 0.98, 0.02], 0.13, 0.13)),
                A(lim(B.box, blue, [0.38, 1.24, 0], [0.4, 0.98, 0.02], 0.13, 0.13)),
                A(k.part(B.octa, dark, { p: [-0.4, 0.97, 0.02], s: 0.15 })),
                A(k.part(B.octa, dark, { p: [0.4, 0.97, 0.02], s: 0.15 })),
                A(lim(B.box, blue, [-0.4, 0.97, 0.02], [-0.4, 0.72, 0.08], 0.12, 0.12)),
                A(lim(B.box, blue, [0.4, 0.97, 0.02], [0.4, 0.72, 0.08], 0.12, 0.12)),
                A(k.part(B.box, dark, { p: [-0.43, 0.64, 0.09], s: [0.04, 0.14, 0.07] })),
                A(k.part(B.box, dark, { p: [-0.37, 0.64, 0.09], s: [0.04, 0.14, 0.07] })),
                A(k.part(B.box, dark, { p: [0.43, 0.64, 0.09], s: [0.04, 0.14, 0.07] })),
                A(k.part(B.box, dark, { p: [0.37, 0.64, 0.09], s: [0.04, 0.14, 0.07] })),
                // boyun, baş, vizör, ızgara ağız, kulaklar
                k.part(B.cyl, dark, { p: [0, 1.335, 0], s: [0.14, 0.09, 0.14] }),
                k.part(B.box, paper, { p: [0, 1.56, 0], s: [0.5, 0.4, 0.4] }),
                k.part(B.box, dark, { p: [0, 1.57, 0.206], s: [0.4, 0.18, 0.012] }),
                k.part(B.box, dark, { p: [-0.05, 1.43, 0.206], s: [0.025, 0.06, 0.012] }),
                k.part(B.box, dark, { p: [0, 1.43, 0.206], s: [0.025, 0.06, 0.012] }),
                k.part(B.box, dark, { p: [0.05, 1.43, 0.206], s: [0.025, 0.06, 0.012] }),
                k.part(B.cyl, 0xe85a4a, { p: [-0.27, 1.56, 0], r: [0, 0, Math.PI / 2], s: [0.12, 0.04, 0.12] }),
                k.part(B.cyl, 0xe85a4a, { p: [0.27, 1.56, 0], r: [0, 0, Math.PI / 2], s: [0.12, 0.04, 0.12] }),
                // katlanmış çatı ve anten
                k.part(PYR4, 0xe8dcc4, { p: [0, 1.82, 0], r: [0, Math.PI / 4, 0], s: [0.4, 0.12, 0.4] }),
                k.part(B.cyl, 0x5a5a6a, { p: [0, 1.92, 0], s: [0.02, 0.16, 0.02] }),
                // sırtta kurma anahtarı
                k.part(B.cyl, 0xb8b8c0, { p: [0, 1.05, -0.225], r: [Math.PI / 2, 0, 0], s: [0.03, 0.07, 0.03] }),
                k.part(B.box, 0xe8c040, { p: [0, 1.05, -0.275], s: [0.2, 0.07, 0.02] }),
                k.part(B.box, 0xe8c040, { p: [0, 1.05, -0.275], s: [0.07, 0.2, 0.02] }),
              ],
              { flat: true },
            ),
          );
          g.add(
            k.glowMesh(
              [
                k.part(B.sphere, 0x7affff, { p: [-0.09, 1.57, 0.205], s: [0.08, 0.08, 0.03] }),
                k.part(B.sphere, 0x7affff, { p: [0.09, 1.57, 0.205], s: [0.08, 0.08, 0.03] }),
                k.part(B.sphere, 0x7affff, { p: [-0.1, 1.17, 0.2], s: [0.06, 0.06, 0.03] }),
                k.part(B.sphere, 0xffd070, { p: [0, 1.17, 0.2], s: [0.06, 0.06, 0.03] }),
                k.part(B.sphere, 0xff6a5a, { p: [0.1, 1.17, 0.2], s: [0.06, 0.06, 0.03] }),
                k.part(B.sphere, 0xffd070, { p: [0, 2.03, 0], s: 0.08 }),
              ],
              2.4,
            ),
          );
          return g;
        },
      },
    ];
  })();

  static obstacles = {
    // Sürgülü kâğıt kapı (shoji): paneller akordeon gibi açılıp ortada kapanır
    paperDoor: (k) => {
      const g = new THREE.Group();
      const frame = [
        k.part(k.PRIM.box, 0x5a3a2a, { p: [-1.3, 1.85, 0], s: [0.2, 3.7, 0.32] }),
        k.part(k.PRIM.box, 0x5a3a2a, { p: [1.3, 1.85, 0], s: [0.2, 3.7, 0.32] }),
        k.part(k.PRIM.box, 0x5a3a2a, { p: [0, 3.7, 0], s: [2.9, 0.26, 0.4] }),
        k.part(PRISM3, 0xe85a4a, { p: [0, 4.0, 0], r: [-Math.PI / 2, 0, Math.PI / 2], s: [0.9, 3.1, 0.7] }),
        k.part(k.PRIM.box, 0x3a2a1a, { p: [0, 0.05, 0], s: [2.8, 0.1, 0.36] }),
      ];
      g.add(k.mesh(frame, { flat: true }));
      const panel = (sign) => {
        const parts = [k.part(k.PRIM.box, 0xfff6e4, { p: [0.6, 1.8, 0], s: [1.2, 3.3, 0.04] })];
        for (const x of [0.03, 0.4, 0.8, 1.17]) parts.push(k.part(k.PRIM.box, 0x6a4a32, { p: [x, 1.8, 0.03], s: [0.05, 3.3, 0.05] }));
        for (let i = 0; i < 6; i++) parts.push(k.part(k.PRIM.box, 0x6a4a32, { p: [0.6, 0.2 + i * 0.64, 0.03], s: [1.2, 0.05, 0.05] }));
        parts.push(k.part(k.PRIM.cylLow, 0xe83a3a, { p: [0.9, 2.2, 0.06], r: [Math.PI / 2, 0, 0], s: [0.34, 0.02, 0.34] }));
        const m = k.mesh(parts, { flat: true });
        const pivot = new THREE.Group();
        pivot.position.x = sign * -1.2;
        pivot.add(m);
        pivot.scale.x = sign;
        g.add(pivot);
        return pivot;
      };
      const left = panel(1);
      const right = panel(-1);
      const lampOn = k.glowMesh([k.part(k.PRIM.sphereLow, 0xff3a2a, { p: [0, 3.2, 0.3], s: [0.4, 0.5, 0.4] })], 2.8);
      const lampOff = k.glowMesh([k.part(k.PRIM.sphereLow, 0xfff0c8, { p: [0, 3.2, 0.3], s: [0.4, 0.5, 0.4] })], 1.1);
      g.add(lampOn, lampOff);
      g.userData.animate = (st, t) => {
        const o = Math.max(0, Math.min(1, st.open ?? (st.active ? 1 : 0)));
        const w = 0.08 + 0.92 * o;
        left.scale.x = w;
        right.scale.x = -w;
        const warn = st.active && (st.locked || Math.sin(t * 10) > 0);
        lampOn.visible = warn;
        lampOff.visible = !warn;
      };
      return g;
    },
    // Katlanan duvar: rayın üzerinde yatan kâğıt duvar iki menteşeyle açılarak dikilir
    foldWall: (k) => {
      const g = new THREE.Group();
      const panelParts = (h, stripes) => {
        const parts = [
          k.part(k.PRIM.box, 0xfff6ea, { p: [-0.67, h / 2, 0], r: [0, 0.12, 0], s: [1.36, h, 0.06] }),
          k.part(k.PRIM.box, 0xeee4d6, { p: [0.67, h / 2, 0], r: [0, -0.12, 0], s: [1.36, h, 0.06] }),
        ];
        for (let i = 0; i < stripes; i++) {
          const y = 0.3 + i * (h / stripes);
          parts.push(k.part(k.PRIM.box, 0xe83a3a, { p: [-0.67, y, 0.1], r: [0, 0.12, 0.6], s: [0.22, 0.9, 0.02] }));
          parts.push(k.part(k.PRIM.box, 0xe83a3a, { p: [0.67, y, 0.1], r: [0, -0.12, -0.6], s: [0.22, 0.9, 0.02] }));
        }
        return parts;
      };
      const base = new THREE.Group();
      g.add(base);
      base.add(k.mesh(panelParts(1.6, 2), { flat: true }));
      const upper = new THREE.Group();
      upper.position.y = 1.6;
      base.add(upper);
      upper.add(k.mesh([...panelParts(1.5, 2), k.part(PYR4, 0xe83a3a, { p: [0, 1.6, 0], r: [0, Math.PI / 4, 0], s: [0.5, 0.3, 0.1] })], { flat: true }));
      g.add(k.mesh([k.part(k.PRIM.cyl, 0xc8963a, { p: [0, 0.08, 0], r: [0, 0, Math.PI / 2], s: [0.16, 2.8, 0.16] }), k.part(k.PRIM.box, 0x5a3a2a, { p: [-1.38, 0.4, 0], s: [0.12, 0.8, 0.12] }), k.part(k.PRIM.box, 0x5a3a2a, { p: [1.38, 0.4, 0], s: [0.12, 0.8, 0.12] })], { metal: true }));
      const warnOn = k.glowMesh([k.part(k.PRIM.sphereLow, 0xff3a2a, { p: [-1.38, 0.95, 0], s: 0.3 }), k.part(k.PRIM.sphereLow, 0xff3a2a, { p: [1.38, 0.95, 0], s: 0.3 })], 3);
      const warnOff = k.glowMesh([k.part(k.PRIM.sphereLow, 0xfff0c8, { p: [-1.38, 0.95, 0], s: 0.26 }), k.part(k.PRIM.sphereLow, 0xfff0c8, { p: [1.38, 0.95, 0], s: 0.26 })], 1.1);
      g.add(warnOn, warnOff);
      g.userData.animate = (st, t) => {
        const o = Math.max(0, Math.min(1, st.open ?? (st.active ? 1 : 0)));
        // kapalıyken (o=0) yere yatık ve üst panel alt panelin üstüne katlı
        base.rotation.x = -(1 - o) * (Math.PI / 2 - 0.04);
        upper.rotation.x = (1 - o) * Math.PI * 0.96;
        const warn = st.active && (st.locked || Math.sin(t * 10) > 0);
        warnOn.visible = warn;
        warnOff.visible = !warn;
      };
      return g;
    },
    // Dev kâğıt turna: şerit değiştirir, kanat çırpar (korkutulabilir)
    paperCrane: (k) => {
      const g = new THREE.Group();
      const bird = new THREE.Group();
      bird.position.y = 1.5;
      g.add(bird);
      bird.add(k.mesh(craneBodyParts(0xff6a7a, 1.45, 0xff8a9a), { flat: true }));
      const wingMat = kit.flatMat();
      const wg = craneWingGeometry(1.35, 0xffd0d8, 0xff8a9a);
      const wl = new THREE.Mesh(wg, wingMat);
      const wr = new THREE.Mesh(wg, wingMat);
      wl.position.set(0.12, 0.15, 0);
      wr.position.set(-0.12, 0.15, 0);
      wr.rotation.y = Math.PI;
      bird.add(wl, wr);
      const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.3, 20), new THREE.MeshBasicMaterial({ color: 0x3a2a3a, transparent: true, opacity: 0.25, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.06;
      g.add(shadow);
      g.userData.animate = (st, t) => {
        const sp = st.locked ? 9 : 5;
        const flap = Math.sin(t * sp) * 0.55;
        wl.rotation.z = flap;
        wr.rotation.z = flap;
        bird.position.y = 1.5 + Math.sin(t * sp * 0.5) * 0.18;
        bird.rotation.z = Math.sin(t * 1.3) * 0.08;
        shadow.scale.setScalar(1 - Math.sin(t * sp * 0.5) * 0.08);
      };
      return g;
    },
  };
}
