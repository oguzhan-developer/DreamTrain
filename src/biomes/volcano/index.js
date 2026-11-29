// 9.9 VOLKANİK CAM DÜNYASI — karanlık, sıcak ve tehlikeli.
// Görsel dil: parlak yüzlü obsidyen kayalar, altıgen bazalt sütunlar, rayların yanında akan lav nehirleri,
// toprağı yaran magma çatlakları, kızıl gökyüzünde püsküren uzak volkanlar.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';

const { part, merge, PRIM } = kit;

const GY = -0.8; // zemin yüksekliği (biomeConfig → volcano.ground.y)
const PI = Math.PI;
const TAU = PI * 2;
const OBS_A = 0x16121c;
const OBS_B = 0x221a28;
const OBS_C = 0x2e1a24;
const LAVA_HOT = 0xffd060;
const LAVA = 0xff6a1a;
const LAVA_DEEP = 0xff3a0a;
const CRUST = 0x1a0806;

// ------------------------------------------------------------------ yardımcılar
const _qa = new THREE.Quaternion();
const _ea = new THREE.Euler();
const _va = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** a → b noktaları arasında uzanan parça. */
function seg(geo, color, a, b, w = 0.2, dz = w) {
  _va.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = _va.length() || 1e-4;
  _va.multiplyScalar(1 / len);
  _qa.setFromUnitVectors(UP, _va);
  _ea.setFromQuaternion(_qa, 'XYZ');
  return part(geo, color, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r: [_ea.x, _ea.y, _ea.z], s: [w, len, dz] });
}

function glowMat(intensity, opts = {}) {
  const m = kit.vcBasic(opts);
  m.color.setScalar(intensity);
  return m;
}

function disposeOwned(root) {
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
}

const smooth = (a, b, x) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

// Lav akışı: BiomeBase.patch zincirine parça gölgelendirici ekler — parlaklık nehir boyunca dalgalanarak akar.
const LAVA_GLSL = `
  float fa = sin(vFlowP.z * 0.45 - uTime * 1.6 + sin(vFlowP.x * 1.1 + uTime * 0.7) * 1.4);
  float fb = sin(vFlowP.z * 1.7 + vFlowP.x * 2.3 - uTime * 2.6);
  diffuseColor.rgb *= 0.82 + 0.38 * fa + 0.18 * fb;`;

function addFlow(material, key, glsl) {
  const base = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    base(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFlowP;')
      .replace('#include <project_vertex>', 'vFlowP = position + iPos;\n#include <project_vertex>');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vFlowP;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n${glsl}`);
  };
  material.customProgramCacheKey = () => `biomeProp:${key}`;
}

/** Uyarı kazıkları (şerit kenarlarında, ±1.3). */
function warnStakes(k, color = 0xff3a1a, z = 1.0) {
  return k.glowMesh(
    [-1.3, 1.3].flatMap((x) => [
      k.part(k.PRIM.cyl, color, { p: [x, 0.55, z], s: [0.08, 1.1, 0.08] }),
      k.part(k.PRIM.octa, color, { p: [x, 1.25, z], s: [0.3, 0.42, 0.3] }),
    ]),
    2.8,
  );
}

const obsidianMat = (k) => k.cachedMaterial('volcano:obsidian', () => k.vcStandard({ roughness: 0.1, metalness: 0.6, flatShading: true }));

// ------------------------------------------------------------------ prop geometrileri
function obsidianGeometry(rnd) {
  const p = [];
  p.push(part(PRIM.dodeca, OBS_A, { p: [0, 0.9, 0], r: [rnd(), rnd() * 3, rnd()], s: [3.2, 2.6, 2.8] }));
  p.push(part(PRIM.ico, OBS_B, { p: [1.6, 0.5, 0.6], r: [rnd(), rnd(), rnd()], s: [1.8, 1.4, 1.6] }));
  p.push(part(PRIM.ico, 0x100c14, { p: [-1.4, 0.4, -0.5], r: [rnd(), rnd(), rnd()], s: [1.5, 1.1, 1.4] }));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + rnd() * 0.5;
    const h = 2.2 + rnd() * 1.8;
    p.push(part(PRIM.octa, i % 2 ? OBS_C : 0x3a1420, { p: [Math.cos(a) * 0.8, 1.2 + h * 0.3, Math.sin(a) * 0.7], r: [Math.sin(a) * 0.45, rnd(), -Math.cos(a) * 0.45], s: [0.55, h, 0.55] }));
  }
  return merge(p);
}

function basaltGeometry(rnd) {
  const hex = new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
  const cells = [[0, 0, 1]];
  for (let k = 0; k < 6; k++) {
    const a = PI / 6 + (k * PI) / 3;
    cells.push([Math.sin(a) * 0.87, Math.cos(a) * 0.87, 0.7]);
    cells.push([Math.sin(a) * 1.73, Math.cos(a) * 1.73, 0.4]);
    cells.push([Math.sin((k * PI) / 3) * 1.5, Math.cos((k * PI) / 3) * 1.5, 0.45]);
  }
  const cols = [0x2a2428, 0x342c30, 0x221c20, 0x3a3034];
  const p = [];
  for (const [x, z, f] of cells) {
    if (f < 1 && rnd() < 0.22) continue;
    const h = (2 + rnd() * 3) * (0.5 + f) + rnd();
    p.push(part(hex, cols[Math.floor(rnd() * cols.length)], { p: [x, h / 2, z], s: [0.97, h, 0.97] }));
    p.push(part(hex, 0x4a3e40, { p: [x, h + 0.04, z], r: [rnd() * 0.12, 0, rnd() * 0.12], s: [0.92, 0.1, 0.92] }));
  }
  hex.dispose();
  return merge(p);
}

function lavaRiverGeometry(rnd) {
  const p = [];
  const SEG = 14;
  const L = 3;
  for (let i = 0; i < SEG; i++) {
    const z0 = (i - SEG / 2) * L - 0.3;
    const z1 = z0 + L + 0.6;
    const x0 = Math.sin(i * 0.45) * 1.6;
    const x1 = Math.sin((i + 1) * 0.45) * 1.6;
    p.push(seg(PRIM.box, CRUST, [x0, -0.06, z0], [x1, -0.06, z1], 4.4, 0.08));
    p.push(seg(PRIM.box, LAVA_DEEP, [x0, 0, z0], [x1, 0, z1], 3.2, 0.1));
    p.push(seg(PRIM.box, LAVA_HOT, [x0, 0.04, z0], [x1, 0.04, z1], 1.6, 0.1));
    if (rnd() < 0.55) p.push(part(PRIM.ico, 0x2a0c08, { p: [x0 + (rnd() - 0.5) * 1.8, 0.08, z0 + L / 2], r: [0, rnd() * 3, 0], s: [0.8, 0.16, 1.0] }));
    if (rnd() < 0.5) p.push(part(PRIM.dodeca, 0x120808, { p: [x0 + (rnd() < 0.5 ? -1 : 1) * 2.3, 0.2, z0 + rnd() * L], s: [0.9, 0.6, 0.9] }));
  }
  return merge(p);
}

function magmaCrackGeometry(rnd) {
  const p = [];
  let x = 0;
  let z = -6;
  for (let i = 0; i < 8; i++) {
    const nx = (rnd() - 0.5) * 1.4;
    const nz = z + 1.2 + rnd() * 0.6;
    p.push(seg(PRIM.box, CRUST, [x, 0.02, z], [nx, 0.02, nz], 0.9, 0.14));
    p.push(seg(PRIM.box, LAVA, [x, 0.07, z], [nx, 0.07, nz], 0.32, 0.1));
    p.push(seg(PRIM.box, LAVA_HOT, [x, 0.09, z], [nx, 0.09, nz], 0.12, 0.1));
    if (rnd() < 0.45) {
      const bx = nx + (rnd() < 0.5 ? -1 : 1) * (0.8 + rnd() * 0.8);
      const bz = nz + 0.6 + rnd() * 0.6;
      p.push(seg(PRIM.box, CRUST, [nx, 0.02, nz], [bx, 0.02, bz], 0.5, 0.12));
      p.push(seg(PRIM.box, LAVA, [nx, 0.07, nz], [bx, 0.07, bz], 0.14, 0.1));
    }
    x = nx;
    z = nz;
  }
  return merge(p);
}

// Orta mesafe volkan konisi: yarıçap(y) = 20 - 16.4 * y / 22
const VR = (y) => 20 - (16.4 * y) / 22;
function coneGeometry(rnd) {
  const cone = new THREE.CylinderGeometry(0.18, 1, 1, 10, 3);
  const p = [part(cone, 0x1c1214, { p: [0, 11, 0], s: [20, 22, 20] })];
  p.push(part(PRIM.torus, 0x2a1a1a, { p: [0, 22, 0], r: [PI / 2, 0, 0], s: [7.4, 7.4, 4] }));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + rnd();
    const r = 17 + rnd() * 5;
    p.push(part(PRIM.dodeca, i % 2 ? OBS_A : 0x2a1c20, { p: [Math.cos(a) * r, 1, Math.sin(a) * r], s: [3 + rnd() * 3, 2 + rnd() * 3, 3 + rnd() * 3] }));
  }
  cone.dispose();
  return merge(p);
}

function coneGlowGeometry() {
  const p = [part(PRIM.cyl, LAVA, { p: [0, 21.9, 0], s: [6.6, 0.3, 6.6] }), part(PRIM.cyl, LAVA_HOT, { p: [0, 22.0, 0], s: [3.6, 0.3, 3.6] })];
  const angles = [0.3, 1.4, 2.6, 3.9, 5.1];
  angles.forEach((a, i) => {
    const y1 = 6 + (i % 3) * 2.5;
    const r0 = VR(21.6) + 0.25;
    const r1 = VR(y1) + 0.25;
    p.push(seg(PRIM.box, i % 2 ? LAVA : LAVA_DEEP, [Math.sin(a) * r0, 21.6, Math.cos(a) * r0], [Math.sin(a) * r1, y1, Math.cos(a) * r1], 1.4, 1.4));
    p.push(seg(PRIM.box, LAVA_HOT, [Math.sin(a) * (r0 + 0.3), 21.4, Math.cos(a) * (r0 + 0.3)], [Math.sin(a) * (r1 + 0.3), y1 + 3, Math.cos(a) * (r1 + 0.3)], 0.6, 0.6));
  });
  return merge(p);
}

function glassGeometry(rnd) {
  const p = [];
  const cols = [0x6a1a2a, 0x2a0812, 0x8a2a1a, 0x4a0e1e];
  for (let i = 0; i < 7; i++) {
    const a = rnd() * TAU;
    const r = i === 0 ? 0 : 0.4 + rnd() * 0.7;
    const h = i === 0 ? 3.4 : 1.2 + rnd() * 2;
    const tilt = i === 0 ? 0 : 0.25 + rnd() * 0.35;
    p.push(part(PRIM.octa, cols[i % cols.length], { p: [Math.cos(a) * r, h * 0.42, Math.sin(a) * r], r: [Math.sin(a) * tilt, rnd() * 3, -Math.cos(a) * tilt], s: [0.6 + rnd() * 0.3, h, 0.6 + rnd() * 0.3] }));
  }
  return merge(p);
}

// ------------------------------------------------------------------ biyom
export default class VolcanoBiome extends BiomeVisual {
  static id = 'volcano';

  buildProps() {
    const r = Math.random;

    // 1) Obsidyen kayalar — koyu, parlak, çok yüzlü
    this.addKind({
      name: 'obsidianRocks',
      geometry: obsidianGeometry(r),
      material: kit.vcStandard({ roughness: 0.1, metalness: 0.6, flatShading: true }),
      perChunk: 16,
      place: (c) => {
        for (let i = 0; i < 14; i++) {
          const x = c.sideX(10.5, 85);
          const near = Math.abs(x) < 17;
          c.add(x, GY - 0.25, c.d(), { rotY: c.rng.range(0, TAU), scale: near ? c.rng.range(0.45, 1.0) : c.rng.range(0.8, 2.4) });
        }
      },
    });

    // 2) Altıgen bazalt sütun kümeleri
    this.addKind({
      name: 'basaltColumns',
      geometry: basaltGeometry(r),
      material: kit.vcStandard({ roughness: 0.85, metalness: 0.05, flatShading: true }),
      perChunk: 8,
      place: (c) => {
        const n = c.rng.int(3, 7);
        for (let i = 0; i < n; i++) {
          const x = c.sideX(12.5, 75);
          c.add(x, GY - 0.3, c.d(), { rotY: c.rng.range(0, TAU), scale: Math.abs(x) < 20 ? c.rng.range(0.7, 1.2) : c.rng.range(1, 2.2) });
        }
      },
    });

    // 3) Rayın iki yanında akan lav nehirleri (akış gölgelendiricili)
    const rivers = this.addKind({
      name: 'lavaRivers',
      geometry: lavaRiverGeometry(r),
      material: glowMat(2.3),
      perChunk: 3,
      place: (c) => {
        const n = c.rng.int(1, 3);
        for (let i = 0; i < n; i++) {
          const s = c.rng.chance(0.5) ? -1 : 1;
          c.add(s * c.rng.range(12.8, 22), GY + 0.25, c.start + ((i + 0.5) / n) * c.len, { rotY: c.rng.chance(0.5) ? 0 : PI, scale: c.rng.range(0.9, 1.15) });
        }
      },
    });
    addFlow(rivers.mesh.material, 'lava', LAVA_GLSL);

    // 4) Toprağı yaran magma çatlakları
    const cracks = this.addKind({
      name: 'magmaCracks',
      geometry: magmaCrackGeometry(r),
      material: glowMat(2.0),
      perChunk: 6,
      place: (c) => {
        const n = c.rng.int(3, 6);
        for (let i = 0; i < n; i++) c.add(c.sideX(15, 50), GY + 0.2, c.d(), { rotY: c.rng.range(-0.3, 0.3) + (c.rng.chance(0.5) ? PI : 0), scale: c.rng.range(0.8, 1.5) });
      },
    });
    addFlow(cracks.mesh.material, 'lava', LAVA_GLSL);

    // 5) Orta mesafe volkan konileri + 6) krater ve lav damarları (aynı konumlar)
    const coneSpots = [];
    this.addKind({
      name: 'volcanoCones',
      geometry: coneGeometry(r),
      material: kit.vcStandard({ roughness: 0.9, flatShading: true }),
      perChunk: 1,
      place: (c) => {
        coneSpots.length = 0;
        if (!c.rng.chance(0.7)) return;
        const t = { rotY: c.rng.range(0, TAU), scale: c.rng.range(0.7, 1.35) };
        const x = c.sideX(75, 160);
        const d = c.d();
        if (c.add(x, GY - 1.5, d, t)) coneSpots.push([x, GY - 1.5, d, t]);
      },
    });
    this.addKind({
      name: 'craterGlow',
      geometry: coneGlowGeometry(),
      material: glowMat(2.6),
      perChunk: 1,
      place: (c) => {
        for (const [x, y, d, t] of coneSpots) c.add(x, y, d, t);
      },
    });

    // 7) Volkanik cam kristalleri — yarı saydam, içten kızıl parlayan
    this.addKind({
      name: 'glassShards',
      geometry: glassGeometry(r),
      material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.85, emissive: 0x4a0a04, emissiveIntensity: 0.9, flatShading: true }),
      perChunk: 6,
      place: (c) => {
        const n = c.rng.int(2, 6);
        for (let i = 0; i < n; i++) c.add(c.sideX(11.5, 55), GY - 0.1, c.d(), { rotY: c.rng.range(0, TAU), scale: c.rng.range(0.8, 2.1) });
      },
    });
  }

  buildFar() {
    const rnd = Math.random;
    this.farHalos = [];
    this.farPlumes = [];

    // 1) Sıradağ silüetleri (rayla paralel)
    const ridge = [];
    for (let i = 0; i < 16; i++) {
      const h = 40 + rnd() * 90;
      ridge.push(part(PRIM.coneLow, i % 2 ? 0x1e0c0e : 0x2a1214, { p: [(i - 8) * 26 + rnd() * 10, h / 2 - 10, rnd() * 20], r: [0, rnd(), 0], s: [50 + rnd() * 30, h, 40] }));
    }
    const ridgeGeo = merge(ridge);
    const ridgeMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? 1 : -1;
      const m = new THREE.Mesh(ridgeGeo, ridgeMat);
      m.position.set(side * (330 + rnd() * 60), GY - 6, -380 - Math.floor(i / 2) * 400);
      m.rotation.y = side * (PI / 2);
      this.addFar(m, { parallax: 0.02, zMin: -1000, zMax: -200 });
    }

    // 2) Püsküren uzak volkanlar: kızgın krater, lav damarları, duman sütunu, krater parıltısı
    const cone = new THREE.CylinderGeometry(0.14, 1, 1, 12, 2);
    const body = merge([part(cone, 0x1a0a0c, { p: [0, 70, 0], s: [90, 140, 90] }), part(PRIM.torus, 0x2a1010, { p: [0, 140, 0], r: [PI / 2, 0, 0], s: [26, 26, 10] })]);
    cone.dispose();
    const lavaParts = [part(PRIM.cyl, LAVA_HOT, { p: [0, 139.5, 0], s: [22, 2, 22] })];
    const R = (y) => 90 - (77.4 * y) / 140;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      const y1 = 30 + (i % 3) * 20;
      lavaParts.push(seg(PRIM.box, i % 2 ? LAVA : LAVA_DEEP, [Math.sin(a) * (R(138) + 1), 138, Math.cos(a) * (R(138) + 1)], [Math.sin(a) * (R(y1) + 1), y1, Math.cos(a) * (R(y1) + 1)], 4, 4));
    }
    const lavaGeo = merge(lavaParts);
    const plumeGeo = merge(Array.from({ length: 9 }, (_, i) => part(PRIM.sphereLow, i % 2 ? 0x2a1616 : 0x3a2220, { p: [(rnd() - 0.5) * 20 + i * 4, 160 + i * 22, (rnd() - 0.5) * 20], s: 30 + i * 9 })));
    const bodyMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const lavaMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    lavaMat.color.setScalar(2.6);
    const plumeMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.6, depthWrite: false });
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const plume = new THREE.Mesh(plumeGeo, plumeMat);
      g.add(new THREE.Mesh(body, bodyMat), new THREE.Mesh(lavaGeo, lavaMat), plume);
      const h = kit.halo(0xff5a1a, 200, 0.55);
      h.position.set(0, 150, 0);
      g.add(h);
      const side = i % 2 ? -1 : 1;
      g.position.set(side * (260 + rnd() * 160), GY - 8, -450 - i * 170);
      g.scale.setScalar(0.8 + rnd() * 0.5);
      this.addFar(g, { parallax: 0.02, zMin: -1000, zMax: -300 });
      this.farHalos.push(h);
      this.farPlumes.push(plume);
    }
  }

  buildLife() {
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    const inst = (geo, mat, n) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.life.add(m);
      return m;
    };

    // --- Kor kümeleri: dönerek yükselen kıvılcım bulutları
    this.emberClusters = 6;
    this.emberPer = 12;
    const E = this.emberClusters * this.emberPer;
    this.embers = inst(merge([part(PRIM.octa, 0xffa040, { s: [0.22, 0.34, 0.22] })]), glowMat(3.6), E);
    this.ecP = new Float32Array(this.emberClusters * 3);
    this.ecV = new Float32Array(this.emberClusters);
    this.eR = new Float32Array(E);
    this.ePh = new Float32Array(E);
    this.eSp = new Float32Array(E);
    this.eOy = new Float32Array(E);
    for (let i = 0; i < E; i++) {
      this.eR[i] = 0.4 + Math.random() * 2.6;
      this.ePh[i] = Math.random() * TAU;
      this.eSp[i] = (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 1.4);
      this.eOy[i] = (Math.random() - 0.5) * 3;
    }
    for (let c = 0; c < this.emberClusters; c++) this._spawnEmbers(c, 0, true);

    // --- Ateş kuşları: parlayan kanatlar (gövde + sol/sağ kanat)
    const B = (this.birdN = 10);
    const bodyGeo = merge([
      part(PRIM.sphere, LAVA_HOT, { s: [0.5, 0.45, 1.2] }),
      part(PRIM.sphere, 0xfff0b0, { p: [0, 0.12, 0.65], s: 0.38 }),
      part(PRIM.cone, 0xffa030, { p: [0, 0.1, 0.92], r: [PI / 2, 0, 0], s: [0.12, 0.28, 0.12] }),
      part(PRIM.cone, LAVA, { p: [0, 0, -1.2], r: [-PI / 2, 0, 0], s: [0.5, 1.6, 0.14] }),
      part(PRIM.cone, LAVA_DEEP, { p: [0.25, 0, -1.4], r: [-PI / 2, 0, -0.3], s: [0.3, 1.8, 0.1] }),
      part(PRIM.cone, LAVA_DEEP, { p: [-0.25, 0, -1.4], r: [-PI / 2, 0, 0.3], s: [0.3, 1.8, 0.1] }),
    ]);
    const wingR = merge([part(PRIM.sphere, 0xffb040, { p: [1.1, 0, 0], s: [2.2, 0.08, 0.9] }), part(PRIM.sphere, LAVA, { p: [2.1, 0, -0.25], s: [1.1, 0.06, 0.5] })]);
    const wingL = merge([part(PRIM.sphere, 0xffb040, { p: [-1.1, 0, 0], s: [2.2, 0.08, 0.9] }), part(PRIM.sphere, LAVA, { p: [-2.1, 0, -0.25], s: [1.1, 0.06, 0.5] })]);
    const birdMat = glowMat(2.6, { side: THREE.DoubleSide });
    this.birdBody = inst(bodyGeo, birdMat, B);
    this.birdWL = inst(wingL, birdMat, B);
    this.birdWR = inst(wingR, birdMat, B);
    this.bC = new Float32Array(B * 3);
    this.bR = new Float32Array(B);
    this.bW = new Float32Array(B);
    this.bPh = new Float32Array(B);
    for (let i = 0; i < B; i++) this._spawnBird(i, 0, true);

    // --- Lav kabarcıkları: şişer, patlar, kıvılcım saçar
    const L = (this.bubbleN = 18);
    this.bubbles = inst(merge([part(PRIM.sphereLow, LAVA, { s: 1 }), part(PRIM.sphereLow, LAVA_HOT, { p: [0.12, 0.2, 0.1], s: 0.45 })]), glowMat(2.8), L);
    this.blP = new Float32Array(L * 2);
    this.blAge = new Float32Array(L);
    this.blLife = new Float32Array(L);
    this.blSize = new Float32Array(L);
    for (let i = 0; i < L; i++) this._spawnBubble(i, 0, true);
    this._pop = { x: 0, y: 0, z: 0, count: 10, speed: 4, spread: [1, 1.2, 1], dir: [0, 1.3, 0], color: LAVA, color2: LAVA_HOT, life: 0.8, size: 0.35, sizeEnd: 0.05, gravity: 9, drag: 1 };
  }

  _spawnEmbers(c, camZ, initial) {
    const r = Math.random;
    this.ecP[c * 3] = (r() < 0.5 ? -1 : 1) * (6 + r() * 36);
    this.ecP[c * 3 + 1] = initial ? GY + r() * 20 : GY + 0.5;
    this.ecP[c * 3 + 2] = camZ - 25 - r() * (initial ? 200 : 150);
    this.ecV[c] = 0.9 + r() * 1.4;
  }

  _spawnBird(i, camZ, initial) {
    const r = Math.random;
    this.bC[i * 3] = (r() < 0.5 ? -1 : 1) * (18 + r() * 45);
    this.bC[i * 3 + 1] = 12 + r() * 20;
    this.bC[i * 3 + 2] = camZ - (initial ? 40 + r() * 260 : 200 + r() * 160);
    this.bR[i] = 6 + r() * 10;
    this.bW[i] = (r() < 0.5 ? -1 : 1) * (0.35 + r() * 0.35);
    this.bPh[i] = r() * TAU;
  }

  _spawnBubble(i, camZ, initial) {
    const r = Math.random;
    this.blP[i * 2] = (r() < 0.5 ? -1 : 1) * (9.5 + r() * 9);
    this.blP[i * 2 + 1] = camZ - 15 - r() * 110;
    this.blLife[i] = 1.2 + r() * 1.6;
    this.blAge[i] = initial ? r() * this.blLife[i] : -r() * 1.5;
    this.blSize[i] = 0.5 + r() * 1.1;
  }

  updateLife(dt, t, view) {
    const camZ = view.camera.position.z;
    const m = this._m;
    const q = this._q;
    const e = this._e;
    const v = this._v;
    const s = this._s;

    // uzak volkanlar: krater parıltısı nabız gibi atar, duman döner
    for (let i = 0; i < this.farHalos.length; i++) {
      const k = 200 * (1 + Math.sin(t * 2.3 + i * 2) * 0.12 + Math.sin(t * 7.1 + i) * 0.05);
      this.farHalos[i].scale.set(k, k, 1);
      this.farPlumes[i].rotation.y = t * 0.05 + i;
    }

    // korlar
    const ec = this.ecP;
    let k = 0;
    q.identity();
    for (let c = 0; c < this.emberClusters; c++) {
      ec[c * 3 + 1] += this.ecV[c] * dt;
      ec[c * 3] += Math.sin(t * 0.4 + c) * 0.8 * dt;
      if (ec[c * 3 + 1] > GY + 28 || ec[c * 3 + 2] > camZ + 25) this._spawnEmbers(c, camZ, false);
      const life = 1 - (ec[c * 3 + 1] - GY) / 28;
      for (let j = 0; j < this.emberPer; j++, k++) {
        const a = this.ePh[k] + t * this.eSp[k];
        const rr = this.eR[k] * (1 + (1 - life) * 0.8);
        v.set(ec[c * 3] + Math.cos(a) * rr, ec[c * 3 + 1] + this.eOy[k] + Math.sin(t * 2 + this.ePh[k]) * 0.4, ec[c * 3 + 2] + Math.sin(a) * rr);
        s.setScalar(Math.max(0, life) * (0.7 + 0.5 * Math.sin(t * 9 + this.ePh[k] * 3)) * 1.3);
        m.compose(v, q, s);
        this.embers.setMatrixAt(k, m);
      }
    }
    this.embers.instanceMatrix.needsUpdate = true;

    // ateş kuşları: geniş daireler çizerek süzülür
    const bc = this.bC;
    for (let i = 0; i < this.birdN; i++) {
      bc[i * 3 + 2] += 3 * dt;
      if (bc[i * 3 + 2] > camZ + 40) this._spawnBird(i, camZ, false);
      const w = this.bW[i];
      const phi = this.bPh[i] + t * w;
      const R = this.bR[i];
      v.set(bc[i * 3] + Math.cos(phi) * R, bc[i * 3 + 1] + Math.sin(t * 0.8 + i) * 2, bc[i * 3 + 2] + Math.sin(phi) * R);
      // hız yönü: d/dt (cos φ, sin φ) · w
      const yaw = Math.atan2(-Math.sin(phi) * w, Math.cos(phi) * w + 3 / R);
      const flap = 0.15 + Math.sin(t * 6 + i * 1.3) * 0.55;
      s.setScalar(1.3);
      e.set(0, yaw, 0);
      q.setFromEuler(e);
      m.compose(v, q, s);
      this.birdBody.setMatrixAt(i, m);
      e.set(0, yaw, -flap);
      q.setFromEuler(e);
      m.compose(v, q, s);
      this.birdWL.setMatrixAt(i, m);
      e.set(0, yaw, flap);
      q.setFromEuler(e);
      m.compose(v, q, s);
      this.birdWR.setMatrixAt(i, m);
    }
    this.birdBody.instanceMatrix.needsUpdate = true;
    this.birdWL.instanceMatrix.needsUpdate = true;
    this.birdWR.instanceMatrix.needsUpdate = true;

    // lav kabarcıkları
    q.identity();
    for (let i = 0; i < this.bubbleN; i++) {
      this.blAge[i] += dt;
      if (this.blP[i * 2 + 1] > camZ + 10) {
        this._spawnBubble(i, camZ, false);
      } else if (this.blAge[i] >= this.blLife[i]) {
        if (view.particles) {
          const p = this._pop;
          p.x = this.blP[i * 2];
          p.y = GY + this.blSize[i] * 0.4;
          p.z = this.blP[i * 2 + 1];
          view.particles.glow.emit(p);
        }
        this._spawnBubble(i, camZ, false);
      }
      const u = this.blAge[i] / this.blLife[i];
      const sz = u <= 0 ? 0 : this.blSize[i] * Math.sqrt(u) * (1 + Math.sin(t * 14 + i) * 0.05);
      v.set(this.blP[i * 2], GY + sz * 0.15, this.blP[i * 2 + 1]);
      s.set(sz, sz * 0.8, sz);
      m.compose(v, q, s);
      this.bubbles.setMatrixAt(i, m);
    }
    this.bubbles.instanceMatrix.needsUpdate = true;
  }

  /**
   * Büyük Patlama: küllü pusun içinden dev bir volkan belirir, gürler, beyaz bir parlamayla patlar;
   * kraterden parlak lav fıskiyeleri yükselir, yamaçlardan lav akar, duman sütunu göğe tırmanır.
   */
  createSpectacle(view) {
    const root = new THREE.Group();
    root.name = 'spectacle:volcano';
    const side = Math.random() < 0.5 ? -1 : 1;
    root.position.set(side * 135, GY - 2, view.camera.position.z - 240);
    view.scene.add(root);

    const H = 90;
    const RB = 55;
    const RT = 7.7;
    const surfY = (r) => (r <= RT ? H : Math.max(0, (H * (RB - r)) / (RB - RT)));
    const RY = (y) => RB - ((RB - RT) * y) / H;

    // dağ (sis dışı, saydamlıkla belirir)
    const cone = new THREE.CylinderGeometry(RT / RB, 1, 1, 14, 4);
    const mountainMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0 });
    const mountain = new THREE.Mesh(
      merge([
        part(cone, 0x1c0c0e, { p: [0, H / 2, 0], s: [RB, H, RB] }),
        part(PRIM.torus, 0x2e1412, { p: [0, H, 0], r: [PI / 2, 0, 0], s: [RT * 2, RT * 2, 6] }),
        ...Array.from({ length: 7 }, (_, i) => part(PRIM.coneLow, 0x241012, { p: [Math.cos(i * 0.9) * 38, 14, Math.sin(i * 0.9) * 38], s: [30, 28 + (i % 3) * 8, 30] })),
      ]),
      mountainMat,
    );
    cone.dispose();
    root.add(mountain);

    // krater ışıması
    const craterMat = glowMat(1, { fog: false });
    const crater = new THREE.Mesh(merge([part(PRIM.cyl, LAVA, { p: [0, H - 0.5, 0], s: [RT * 1.9, 1, RT * 1.9] }), part(PRIM.cyl, LAVA_HOT, { p: [0, H, 0], s: [RT * 1.1, 1, RT * 1.1] })]), craterMat);
    root.add(crater);
    const haloMat = new THREE.SpriteMaterial({ map: kit.glowTexture(), color: 0xff6a2a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(0, H + 4, 0);
    halo.scale.set(90, 90, 1);
    root.add(halo);
    const flashMat = new THREE.SpriteMaterial({ map: kit.glowTexture(), color: 0xffe0b0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const flash = new THREE.Sprite(flashMat);
    flash.position.set(0, H + 10, 0);
    root.add(flash);

    // yamaçlardan akan lav: krater ağzından büyüyen damarlar
    const streams = new THREE.Group();
    streams.position.set(0, H, 0);
    const sp = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + 0.2;
      const y1 = 15 + (i % 3) * 12;
      sp.push(seg(PRIM.box, i % 2 ? LAVA : LAVA_DEEP, [Math.sin(a) * (RT + 1), -1.5, Math.cos(a) * (RT + 1)], [Math.sin(a) * (RY(y1) + 1.2), y1 - H, Math.cos(a) * (RY(y1) + 1.2)], 3.4, 3.4));
      sp.push(seg(PRIM.box, LAVA_HOT, [Math.sin(a) * (RT + 1.8), -1, Math.cos(a) * (RT + 1.8)], [Math.sin(a) * (RY(y1 + 12) + 1.8), y1 + 12 - H, Math.cos(a) * (RY(y1 + 12) + 1.8)], 1.4, 1.4));
    }
    const streamMat = glowMat(3, { fog: false });
    streams.add(new THREE.Mesh(merge(sp), streamMat));
    streams.scale.setScalar(0.001);
    root.add(streams);

    // duman sütunu (parçacık yoksa da görünür)
    const plumeMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0, depthWrite: false });
    const plume = new THREE.Mesh(merge(Array.from({ length: 10 }, (_, i) => part(PRIM.sphereLow, i % 2 ? 0x2a1818 : 0x3e2624, { p: [(Math.random() - 0.5) * 10 + i * 2.5, 12 + i * 13, (Math.random() - 0.5) * 10], s: 16 + i * 6 }))), plumeMat);
    plume.position.set(0, H, 0);
    plume.scale.setScalar(0.01);
    root.add(plume);

    // lav fıskiyesi: balistik parlayan damlalar
    const N = 140;
    const blobs = new THREE.InstancedMesh(merge([part(PRIM.ico, LAVA_HOT, { s: 1 }), part(PRIM.ico, LAVA, { p: [0, -0.3, 0], s: 0.8 })]), glowMat(3.2, { fog: false }), N);
    blobs.frustumCulled = false;
    blobs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(blobs);
    const bp = new Float32Array(N * 3);
    const bv = new Float32Array(N * 3);
    const bs = new Float32Array(N);
    const alive = new Uint8Array(N);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const s3 = new THREE.Vector3();
    const launch = (i) => {
      const r = Math.random;
      bp[i * 3] = (r() - 0.5) * RT;
      bp[i * 3 + 1] = H + 1;
      bp[i * 3 + 2] = (r() - 0.5) * RT;
      bv[i * 3] = (r() - 0.5) * 30;
      bv[i * 3 + 1] = 34 + r() * 34;
      bv[i * 3 + 2] = (r() - 0.5) * 30;
      bs[i] = 1.4 + r() * 2.4;
      alive[i] = 1;
    };

    const glowFx = { x: 0, y: 0, z: 0, count: 8, speed: 22, spread: [0.45, 0.35, 0.45], dir: [0, 1.4, 0], color: LAVA_HOT, color2: LAVA, life: 2.4, size: 3.2, sizeEnd: 0.4, gravity: 22, drag: 0.3 };
    const smokeFx = { x: 0, y: 0, z: 0, count: 3, speed: 6, spread: [0.6, 0.3, 0.6], dir: [0, 1.6, 0], color: 0x3a2a28, color2: 0x5a3a30, life: 5, size: 14, sizeEnd: 40, gravity: -1.5, drag: 0.4, alpha: 0.55 };
    let t = 0;
    let fxT = 0;
    let roared = false;
    const T = 15;
    const ERUPT = 2.6;
    const STOP = 11;
    view.bus?.emit('sfx', { id: 'rumble' });

    return {
      update(dt) {
        t += dt;
        // volkan trenle aynı yöne ama daha yavaş "kayar" → tren ona yavaşça yaklaşır
        root.position.z -= view.speed * 0.62 * dt;
        const fadeIn = smooth(0, 2, t);
        const fadeOut = 1 - smooth(T - 3, T, t);
        mountainMat.opacity = fadeIn * fadeOut;
        const erupting = t >= ERUPT && t < STOP;
        const heat = (0.4 + 0.6 * smooth(0.5, ERUPT, t)) * fadeOut;
        craterMat.color.setScalar(1 + heat * (2.4 + Math.sin(t * 9) * 0.4));
        haloMat.opacity = 0.7 * heat;
        halo.scale.setScalar(80 + heat * 50 + Math.sin(t * 5) * 6);

        if (!roared && t >= ERUPT) {
          roared = true;
          view.bus?.emit('sfx', { id: 'roar' });
        }
        // patlama parlaması
        const ft = t - ERUPT;
        if (ft >= 0 && ft < 1.4) {
          flashMat.opacity = 1 - ft / 1.4;
          flash.scale.setScalar(160 + ft * 420);
        } else flashMat.opacity = 0;

        streams.scale.setScalar(Math.max(0.001, smooth(ERUPT + 0.3, ERUPT + 5, t)));
        streamMat.color.setScalar(3 * fadeOut + 0.001);
        plumeMat.opacity = 0.65 * smooth(0.3, 3, t) * fadeOut;
        plume.scale.setScalar(Math.max(0.01, smooth(0, 7, t) * (1 + t * 0.03)));
        plume.rotation.y = t * 0.08;

        // lav damlaları
        let toLaunch = erupting ? Math.ceil(dt * 70) : 0;
        q.identity();
        for (let i = 0; i < N; i++) {
          if (!alive[i]) {
            if (toLaunch > 0) {
              launch(i);
              toLaunch--;
            } else {
              m.makeScale(0, 0, 0);
              blobs.setMatrixAt(i, m);
              continue;
            }
          }
          bv[i * 3 + 1] -= 30 * dt;
          bp[i * 3] += bv[i * 3] * dt;
          bp[i * 3 + 1] += bv[i * 3 + 1] * dt;
          bp[i * 3 + 2] += bv[i * 3 + 2] * dt;
          const rr = Math.hypot(bp[i * 3], bp[i * 3 + 2]);
          if (bv[i * 3 + 1] < 0 && bp[i * 3 + 1] < surfY(rr) + 0.5) alive[i] = 0;
          v.set(bp[i * 3], bp[i * 3 + 1], bp[i * 3 + 2]);
          s3.setScalar(alive[i] ? bs[i] : 0);
          m.compose(v, q, s3);
          blobs.setMatrixAt(i, m);
        }
        blobs.instanceMatrix.needsUpdate = true;

        // parçacıklar (varsa)
        fxT -= dt;
        if (view.particles && fxT <= 0) {
          fxT = 0.06;
          const wx = root.position.x;
          const wy = root.position.y + H + 2;
          const wz = root.position.z;
          if (erupting) {
            glowFx.x = wx;
            glowFx.y = wy;
            glowFx.z = wz;
            view.particles.glow.emit(glowFx);
          }
          if (t < STOP + 1 && Math.random() < 0.4) {
            smokeFx.x = wx;
            smokeFx.y = wy + 6;
            smokeFx.z = wz;
            view.particles.soft.emit(smokeFx);
          }
        }
        return t < T;
      },
      dispose() {
        view.scene.remove(root);
        disposeOwned(root);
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
        id: 'miner',
        name: 'Maden İşçisi',
        build: (k) => {
          const g = new THREE.Group();
          const B = k.PRIM;
          const HI = 0xd8ff40; // reflektörlü şerit rengi
          const leather = 0x3a2a1a;
          g.add(
            k.mesh([
              ...k.personParts({ body: 0x3a5a8a, legs: 0x2a3a5a, skin: 0xe0b090, shoes: 0x3a2a1e }),
              // yaka, kırmızı boyun bandanası
              k.part(B.torus, 0xc83a2a, { p: [0, 1.335, 0], r: [Math.PI / 2, 0, 0], s: [0.36, 0.3, 0.6] }),
              k.part(B.box, 0xc83a2a, { p: [0, 1.27, 0.162], r: [0.1, 0, Math.PI / 4], s: [0.09, 0.09, 0.012] }),
              // reflektörlü askılar (omuzdan beline) ve göğüs şeridi
              lim(B.box, HI, [-0.1, 0.82, 0.158], [-0.1, 1.2, 0.158], 0.05, 0.012),
              lim(B.box, HI, [-0.1, 1.2, 0.158], [-0.1, 1.34, 0.115], 0.05, 0.012),
              lim(B.box, HI, [0.1, 0.82, 0.158], [0.1, 1.2, 0.158], 0.05, 0.012),
              lim(B.box, HI, [0.1, 1.2, 0.158], [0.1, 1.34, 0.115], 0.05, 0.012),
              k.part(B.box, HI, { p: [0, 0.9, 0.172], s: [0.15, 0.04, 0.012] }),
              k.part(B.box, HI, { p: [-0.17, 0.9, 0.142], r: [0, -0.7, 0], s: [0.1, 0.04, 0.012] }),
              k.part(B.box, HI, { p: [0.17, 0.9, 0.142], r: [0, 0.7, 0], s: [0.1, 0.04, 0.012] }),
              // göğüs cebi
              k.part(B.box, 0x2a3a5a, { p: [0, 1.08, 0.173], s: [0.12, 0.09, 0.02] }),
              // kemer, toka, alet kesesi, çekiç
              k.part(B.torus, leather, { p: [0, 0.74, 0], r: [Math.PI / 2, 0, 0], s: [0.48, 0.35, 0.2] }),
              k.part(B.box, 0xd9a441, { p: [0, 0.74, 0.18], s: [0.06, 0.045, 0.015] }),
              k.part(B.box, 0x5a4028, { p: [-0.2, 0.69, 0.125], s: [0.12, 0.13, 0.07] }),
              k.part(B.box, 0x3a2a1a, { p: [-0.2, 0.745, 0.125], s: [0.125, 0.025, 0.075] }),
              lim(B.cyl, 0x7a5a3a, [0.2, 0.6, 0.115], [0.2, 0.76, 0.115], 0.025),
              k.part(B.box, 0x8a8a90, { p: [0.2, 0.77, 0.115], s: [0.1, 0.05, 0.05] }),
              // bot konçları
              k.part(B.cyl, 0x3a2a1e, { p: [-0.13, 0.17, 0], s: [0.21, 0.2, 0.21] }),
              k.part(B.cyl, 0x3a2a1e, { p: [0.13, 0.17, 0], s: [0.21, 0.2, 0.21] }),
              // is lekeli yanak, bıyık
              k.part(B.sphere, 0x4a4038, { p: [-0.11, 1.52, 0.172], r: [0, -0.56, 0], s: [0.075, 0.04, 0.03] }),
              k.part(B.capsule, 0x4a3020, { p: [-0.045, 1.516, 0.205], r: [0, 0, 1.3], s: [0.05, 0.1, 0.05] }),
              k.part(B.capsule, 0x4a3020, { p: [0.045, 1.516, 0.205], r: [0, 0, -1.3], s: [0.05, 0.1, 0.05] }),
              // baret: kubbe, siperlik, tepe nervürü, lamba yuvası
              dome(0xffc020, [0, 1.61, -0.03], [-0.55, 0, 0], [0.5, 0.46, 0.5]),
              k.part(B.cyl, 0xffc020, { p: [0, 1.664, 0.255], s: [0.32, 0.022, 0.2] }),
              lim(B.cyl, 0xe8a810, [0, 1.835, -0.12], [0, 1.84, 0.09], 0.05),
              lim(B.cyl, 0x3a3a3a, [0, 1.775, 0.145], [0, 1.815, 0.187], 0.12),
              // pikap: sap ve iki yöne sivrilen metal uç
              lim(B.cyl, 0x7a5a3a, [0.3, 0.58, 0.05], [0.36, 1.5, 0.2], 0.04),
              lim(B.cone, 0x8a8a90, [0.36, 1.51, 0.2], [0.36, 1.52, 0.55], 0.07),
              lim(B.cone, 0x8a8a90, [0.36, 1.51, 0.2], [0.36, 1.52, -0.14], 0.07),
              k.part(B.cyl, 0x4a3020, { p: [0.36, 1.51, 0.2], r: [Math.PI / 2, 0, 0], s: [0.07, 0.1, 0.07] }),
            ]),
          );
          g.add(k.glowMesh([lim(B.cyl, 0xfff4c8, [0, 1.815, 0.187], [0, 1.832, 0.2], 0.09)], 4));
          const h = k.halo(0xfff0c0, 0.7, 0.8);
          h.position.set(0, 1.84, 0.21);
          g.add(h);
          return g;
        },
      },
      {
        id: 'fireGuardian',
        name: 'Ateş Koruyucusu',
        build: (k) => {
          const g = new THREE.Group();
          const B = k.PRIM;
          const steel = 0x5a4e54;
          const steelLt = 0x8a7a78;
          const trim = 0xc8963a;
          const dark = 0x2a1a1a;
          // kumaş: tunik, pelerin, kemer
          g.add(
            k.mesh([
              ...k.personParts({ body: 0x7a1a10, legs: 0x2a1a1a, skin: 0xc88a60, face: false, shoes: 0x2a1a1a }),
              k.part(B.box, 0x5a1a14, { p: [0, 0.9, -0.205], r: [0.12, 0, 0], s: [0.46, 0.85, 0.02] }),
              k.part(B.box, trim, { p: [0, 0.478, -0.256], r: [0.12, 0, 0], s: [0.46, 0.03, 0.022] }),
              k.part(B.torus, 0x2a1a14, { p: [0, 0.74, 0], r: [Math.PI / 2, 0, 0], s: [0.5, 0.38, 0.16] }),
            ]),
          );
          g.add(
            k.mesh(
              [
                // göğüs zırhı, boyunluk, omuzluklar
                k.part(B.capsule, steel, { p: [0, 1.0, 0], s: [0.52, 0.44, 0.37] }),
                k.part(B.torus, steelLt, { p: [0, 1.36, 0], r: [Math.PI / 2, 0, 0], s: [0.36, 0.3, 0.6] }),
                dome(steelLt, [-0.335, 1.25, 0], [0, 0, 0.2], [0.27, 0.22, 0.26]),
                dome(steelLt, [0.335, 1.25, 0], [0, 0, -0.2], [0.27, 0.22, 0.26]),
                k.part(B.torus, trim, { p: [-0.335, 1.3, 0], r: [Math.PI / 2, 0, 0], s: [0.17, 0.15, 0.3] }),
                k.part(B.torus, trim, { p: [0.335, 1.3, 0], r: [Math.PI / 2, 0, 0], s: [0.17, 0.15, 0.3] }),
                // bel altı pullu plakalar (ön ve arka)
                k.part(B.box, steel, { p: [0, 0.64, 0.172], s: [0.17, 0.22, 0.02] }),
                k.part(B.box, steel, { p: [-0.145, 0.64, 0.148], r: [0, -0.6, 0], s: [0.13, 0.22, 0.02] }),
                k.part(B.box, steel, { p: [0.145, 0.64, 0.148], r: [0, 0.6, 0], s: [0.13, 0.22, 0.02] }),
                k.part(B.box, steel, { p: [-0.09, 0.64, -0.172], s: [0.16, 0.22, 0.02] }),
                k.part(B.box, steel, { p: [0.09, 0.64, -0.172], s: [0.16, 0.22, 0.02] }),
                // dizlik ve kaval kemiği koruyucuları
                k.part(B.sphere, steelLt, { p: [-0.13, 0.52, 0.09], s: [0.13, 0.13, 0.1] }),
                k.part(B.sphere, steelLt, { p: [0.13, 0.52, 0.09], s: [0.13, 0.13, 0.1] }),
                k.part(B.cyl, steel, { p: [-0.13, 0.27, 0], s: [0.215, 0.26, 0.215] }),
                k.part(B.cyl, steel, { p: [0.13, 0.27, 0], s: [0.215, 0.26, 0.215] }),
                // miğfer: küre, vizör şeritleri, burun siperi, tepe tutucusu
                k.part(B.sphere, steel, { p: [0, 1.58, -0.005], s: 0.49 }),
                k.part(B.box, dark, { p: [0, 1.585, 0.243], s: [0.1, 0.05, 0.02] }),
                k.part(B.box, dark, { p: [-0.115, 1.585, 0.21], r: [0, -0.5, 0], s: [0.09, 0.05, 0.02] }),
                k.part(B.box, dark, { p: [0.115, 1.585, 0.21], r: [0, 0.5, 0], s: [0.09, 0.05, 0.02] }),
                k.part(B.box, steelLt, { p: [0, 1.53, 0.243], s: [0.03, 0.14, 0.02] }),
                k.part(B.box, steelLt, { p: [0, 1.832, -0.02], s: [0.04, 0.06, 0.26] }),
                // kalkan: yuvarlak gövde, kenar halkası, tutma kolu
                k.part(B.cyl, 0x4a3a3a, { p: [-0.3, 0.92, 0.2], r: [Math.PI / 2, 0, 0], s: [0.4, 0.05, 0.4] }),
                k.part(B.torus, trim, { p: [-0.3, 0.92, 0.226], s: [0.4, 0.4, 0.3] }),
                k.part(B.sphere, steelLt, { p: [-0.3, 0.92, 0.232], s: [0.1, 0.1, 0.05] }),
                lim(B.cyl, steel, [-0.275, 0.8, 0.03], [-0.3, 0.9, 0.175], 0.06),
                // mızrak sapı ve bağlı bant
                lim(B.cyl, 0x3a2a28, [0.3, 0.05, 0.1], [0.3, 1.95, 0.1], 0.05),
                k.part(B.torus, trim, { p: [0.3, 1.9, 0.1], r: [Math.PI / 2, 0, 0], s: [0.09, 0.09, 0.5] }),
              ],
              { metal: true },
            ),
          );
          g.add(
            k.glowMesh(
              [
                // miğfer sorgucu (alev) ve gözler
                k.part(B.cone, LAVA, { p: [0, 1.95, -0.04], r: [-0.3, 0, 0], s: [0.12, 0.4, 0.3] }),
                k.part(B.cone, LAVA_HOT, { p: [0, 1.92, 0.04], r: [-0.2, 0, 0], s: [0.07, 0.3, 0.18] }),
                k.part(B.box, LAVA_HOT, { p: [-0.06, 1.585, 0.246], s: [0.05, 0.02, 0.01] }),
                k.part(B.box, LAVA_HOT, { p: [0.06, 1.585, 0.246], s: [0.05, 0.02, 0.01] }),
                // göğüs amblemi, kalkan amblemi, kemer tokası, mızrak ucu
                k.part(B.octa, LAVA_HOT, { p: [0, 1.12, 0.19], s: [0.14, 0.2, 0.04] }),
                k.part(B.octa, LAVA_HOT, { p: [-0.3, 0.92, 0.245], s: [0.1, 0.14, 0.04] }),
                k.part(B.box, LAVA, { p: [0, 0.74, 0.19], s: [0.07, 0.05, 0.015] }),
                k.part(B.cone, LAVA, { p: [0.3, 2.07, 0.1], s: [0.12, 0.34, 0.12] }),
                k.part(B.cone, LAVA_HOT, { p: [0.3, 2.03, 0.1], s: [0.07, 0.22, 0.07] }),
              ],
              2.8,
            ),
          );
          return g;
        },
      },
      {
        id: 'phoenix',
        name: 'Anka Kuşu',
        build: (k) => {
          const g = new THREE.Group();
          const B = k.PRIM;
          const gold = 0xffc040;
          // omuzdan aşağı sarkan kanat tüyleri: (kök, uç, renk)
          const wing = (sx) => [
            lim(B.sphere, LAVA_HOT, [sx * 0.24, 1.27, -0.13], [sx * 0.38, 0.95, -0.17], 0.11, 0.035),
            lim(B.sphere, 0xffb040, [sx * 0.24, 1.26, -0.13], [sx * 0.42, 0.84, -0.2], 0.11, 0.035),
            lim(B.sphere, LAVA, [sx * 0.24, 1.25, -0.13], [sx * 0.45, 0.72, -0.22], 0.11, 0.035),
            lim(B.sphere, LAVA_DEEP, [sx * 0.24, 1.24, -0.13], [sx * 0.47, 0.6, -0.24], 0.1, 0.035),
          ];
          g.add(
            k.mesh([
              ...k.personParts({ body: 0xff6a1a, legs: 0xc84a10, head: 0xff8a2a, wide: 0.9, shoes: gold }),
              // gaga: iki parça, gözler: iris ve gözbebeği
              k.part(B.cone, 0xffd040, { p: [0, 1.53, 0.27], r: [Math.PI / 2, 0, 0], s: [0.1, 0.22, 0.09] }),
              k.part(B.cone, 0xe8a820, { p: [0, 1.495, 0.25], r: [Math.PI / 2, 0, 0], s: [0.07, 0.17, 0.05] }),
              k.part(B.sphere, 0xffe8a0, { p: [-0.085, 1.6, 0.172], s: [0.075, 0.075, 0.04] }),
              k.part(B.sphere, 0xffe8a0, { p: [0.085, 1.6, 0.172], s: [0.075, 0.075, 0.04] }),
              k.part(B.sphere, 0x1a0a08, { p: [-0.085, 1.6, 0.188], s: [0.045, 0.045, 0.03] }),
              k.part(B.sphere, 0x1a0a08, { p: [0.085, 1.6, 0.188], s: [0.045, 0.045, 0.03] }),
              // tüylü yaka ve göğüs tüyü sıraları
              k.part(B.torus, 0xffd040, { p: [0, 1.34, 0], r: [Math.PI / 2, 0, 0], s: [0.34, 0.28, 0.6] }),
              k.part(B.sphere, 0xffb040, { p: [-0.1, 1.24, 0.148], s: [0.1, 0.07, 0.025] }),
              k.part(B.sphere, 0xffb040, { p: [0, 1.24, 0.165], s: [0.1, 0.07, 0.025] }),
              k.part(B.sphere, 0xffb040, { p: [0.1, 1.24, 0.148], s: [0.1, 0.07, 0.025] }),
              k.part(B.sphere, 0xffd070, { p: [-0.05, 1.14, 0.162], s: [0.1, 0.07, 0.025] }),
              k.part(B.sphere, 0xffd070, { p: [0.05, 1.14, 0.162], s: [0.1, 0.07, 0.025] }),
              k.part(B.sphere, 0xffe090, { p: [0, 1.04, 0.168], s: [0.1, 0.07, 0.025] }),
              // pençeler: ayakkabıdan öne uzanan üç parmak
              lim(B.cone, gold, [-0.17, 0.05, 0.16], [-0.19, 0.04, 0.32], 0.035),
              lim(B.cone, gold, [-0.13, 0.05, 0.17], [-0.13, 0.04, 0.34], 0.035),
              lim(B.cone, gold, [-0.09, 0.05, 0.16], [-0.07, 0.04, 0.32], 0.035),
              lim(B.cone, gold, [0.09, 0.05, 0.16], [0.07, 0.04, 0.32], 0.035),
              lim(B.cone, gold, [0.13, 0.05, 0.17], [0.13, 0.04, 0.34], 0.035),
              lim(B.cone, gold, [0.17, 0.05, 0.16], [0.19, 0.04, 0.32], 0.035),
            ]),
          );
          g.add(
            k.glowMesh(
              [
                ...wing(-1),
                ...wing(1),
                // tepelik tüyler (yelpaze)
                lim(B.cone, LAVA_HOT, [0, 1.72, 0], [0, 1.95, -0.1], 0.08),
                lim(B.cone, LAVA, [-0.05, 1.71, 0], [-0.15, 1.9, -0.14], 0.07),
                lim(B.cone, LAVA, [0.05, 1.71, 0], [0.15, 1.9, -0.14], 0.07),
                lim(B.cone, LAVA_DEEP, [-0.09, 1.69, 0], [-0.26, 1.8, -0.17], 0.06),
                lim(B.cone, LAVA_DEEP, [0.09, 1.69, 0], [0.26, 1.8, -0.17], 0.06),
                // uzun kuyruk tüyleri (belin arkasından aşağı)
                lim(B.sphere, LAVA, [0, 0.8, -0.16], [0, 0.12, -0.52], 0.14, 0.04),
                lim(B.sphere, LAVA_HOT, [-0.04, 0.8, -0.16], [-0.14, 0.2, -0.46], 0.11, 0.04),
                lim(B.sphere, LAVA_HOT, [0.04, 0.8, -0.16], [0.14, 0.2, -0.46], 0.11, 0.04),
                lim(B.sphere, LAVA_DEEP, [-0.06, 0.8, -0.16], [-0.24, 0.35, -0.4], 0.09, 0.04),
                lim(B.sphere, LAVA_DEEP, [0.06, 0.8, -0.16], [0.24, 0.35, -0.4], 0.09, 0.04),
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
    // Lav fışkırması: kapalıyken kaynayan lav gölü, aktifken 4 m'lik akan lav sütunu
    lavaGeyser: (k) => {
      const g = new THREE.Group();
      const ring = [k.part(k.PRIM.cyl, 0x100a0c, { p: [0, 0.05, 0], s: [2.7, 0.1, 2.3] })];
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        ring.push(k.part(k.PRIM.dodeca, i % 2 ? OBS_A : OBS_B, { p: [Math.cos(a) * 1.05, 0.25, Math.sin(a) * 0.85], r: [i, i * 2, 0], s: [0.6, 0.5 + (i % 3) * 0.15, 0.55] }));
      }
      const base = k.mesh(ring, { material: obsidianMat(k) });
      const pool = k.glowMesh([k.part(k.PRIM.cyl, LAVA, { p: [0, 0.14, 0], s: [1.4, 0.06, 1.15] }), k.part(k.PRIM.cyl, LAVA_HOT, { p: [0, 0.17, 0], s: [0.7, 0.05, 0.6] })], 2.6);
      const column = new THREE.Group();
      column.position.y = 0.15;
      const cp = [
        k.part(k.PRIM.cyl, 0xffe080, { p: [0, 1.8, 0], s: [0.55, 3.6, 0.55] }),
        k.part(k.PRIM.cone, LAVA, { p: [0, 1.7, 0], r: [PI, 0, 0], s: [1.3, 3.4, 1.3] }),
        k.part(k.PRIM.sphere, 0xffb030, { p: [0, 3.55, 0], s: [1.7, 0.8, 1.7] }),
      ];
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU;
        cp.push(k.part(k.PRIM.cone, i % 2 ? LAVA_HOT : 0xffa030, { p: [Math.cos(a) * 0.65, 3.7, Math.sin(a) * 0.65], r: [Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8], s: [0.28, 0.9, 0.28] }));
      }
      column.add(k.glowMesh(cp, 2.6));
      // sütun içinde yükselen lav topakları
      const blobA = k.glowMesh([0, 1, 2, 3].map((i) => k.part(k.PRIM.sphere, LAVA_HOT, { p: [Math.sin(i * 2.1) * 0.35, i * 0.85, Math.cos(i * 2.1) * 0.35], s: 0.42 })), 3.2);
      const blobB = k.glowMesh([0, 1, 2, 3].map((i) => k.part(k.PRIM.sphere, 0xffa030, { p: [Math.sin(i * 2.1 + 1) * 0.4, i * 0.85 + 0.42, Math.cos(i * 2.1 + 1) * 0.4], s: 0.36 })), 3.2);
      column.add(blobA, blobB);
      const warn = warnStakes(k);
      g.add(base, pool, column, warn);
      g.userData.animate = (st, t) => {
        const o = st.open ?? (st.active ? 1 : 0);
        const e = o * o * (3 - 2 * o);
        column.visible = e > 0.02;
        const w = 0.6 + 0.4 * e + Math.sin(t * 23) * 0.04 * e;
        column.scale.set(w, Math.max(0.02, e) * (1 + Math.sin(t * 17) * 0.04), w);
        blobA.position.y = ((t * 1.3) % 1) * 0.85;
        blobB.position.y = ((t * 1.3 + 0.5) % 1) * 0.85;
        // kapalıyken lav gölü kabarır, taşlar titrer (önceden uyarı)
        const calm = 1 - e;
        pool.scale.set(1 + Math.abs(Math.sin(t * 6)) * 0.12 * calm, 1 + Math.abs(Math.sin(t * 9)) * 3 * calm, 1 + Math.abs(Math.sin(t * 6)) * 0.12 * calm);
        base.position.x = o > 0.05 && o < 0.95 ? Math.sin(t * 47) * 0.03 : 0;
        warn.visible = st.locked ? st.active : o > 0.08 && Math.sin(t * 11) > 0;
      };
      return g;
    },

    // Düşen volkanik kaya: içinden kızgın çatlaklar parlar, düşerken ateş kuyruğu bırakır
    lavaRock: (k) => {
      const g = new THREE.Group();
      const rock = new THREE.Group();
      rock.position.y = 1.1;
      rock.add(
        k.mesh(
          [
            k.part(k.PRIM.dodeca, 0x1e1418, { s: [2.2, 2.0, 2.2] }),
            k.part(k.PRIM.ico, 0x2a1c1e, { p: [0.45, 0.5, 0.3], r: [0.3, 0.7, 0], s: [1.0, 0.8, 1.0] }),
            k.part(k.PRIM.ico, 0x181014, { p: [-0.5, -0.3, -0.35], r: [0.6, 0.2, 0.4], s: [0.9, 0.8, 0.9] }),
          ],
          { flat: true },
        ),
      );
      // iç çekirdek dış kabuğun yüzlerinden taşar → kızgın yarıklar gibi görünür
      const core = k.glowMesh([k.part(k.PRIM.ico, LAVA, { r: [0.4, 0.9, 0.2], s: [2.0, 1.86, 2.0] }), k.part(k.PRIM.ico, LAVA_HOT, { r: [1.1, 0.2, 0.7], s: [1.92, 1.8, 1.92] })], 2.8);
      rock.add(core);
      const trail = k.glowMesh([k.part(k.PRIM.cone, 0xff8a2a, { p: [0, 2.6, 0], s: [1.7, 2.8, 1.7] }), k.part(k.PRIM.cone, LAVA_HOT, { p: [0, 2.3, 0], s: [0.9, 2.0, 0.9] })], 2.2);
      g.add(rock, trail);
      g.userData.animate = (st, t, dt) => {
        const falling = st.y > 0.3;
        if (falling) {
          rock.rotation.x += dt * 2.6;
          rock.rotation.z += dt * 1.7;
        }
        trail.visible = falling;
        trail.scale.set(1 + Math.sin(t * 21) * 0.08, Math.min(2.6, 0.6 + st.y * 0.12), 1 + Math.cos(t * 19) * 0.08);
        core.scale.setScalar(1 + Math.sin(t * (falling ? 14 : 5)) * 0.025);
      };
      return g;
    },

    // Magma çatlağı: şerit boyunca bir yarık; aktifken taş plakalar ayrılıp kalkar, alev dili yükselir
    magmaCrack: (k) => {
      const g = new THREE.Group();
      const slab = (dir) => {
        const grp = new THREE.Group();
        grp.position.z = dir * 1.0;
        const zc = -dir * 0.48;
        grp.add(
          k.mesh(
            [
              k.part(k.PRIM.box, 0x221a1e, { p: [0, 0.15, zc], s: [2.8, 0.3, 0.96] }),
              k.part(k.PRIM.dodeca, 0x2a2024, { p: [-0.9, 0.32, zc - dir * 0.1], s: [0.7, 0.36, 0.6] }),
              k.part(k.PRIM.dodeca, OBS_A, { p: [0.7, 0.3, zc + dir * 0.15], s: [0.8, 0.3, 0.5] }),
              k.part(k.PRIM.box, CRUST, { p: [0, 0.31, -dir * 0.05], s: [2.8, 0.04, 0.12] }),
            ],
            { flat: true },
          ),
        );
        return grp;
      };
      const front = slab(1);
      const back = slab(-1);
      const channel = k.glowMesh([k.part(k.PRIM.box, LAVA, { p: [0, 0.04, 0], s: [2.6, 0.1, 1.7] }), k.part(k.PRIM.box, LAVA_HOT, { p: [0, 0.08, 0], s: [2.4, 0.08, 0.7] })], 2.6);
      const seam = k.glowMesh([k.part(k.PRIM.box, LAVA_HOT, { p: [0, 0.32, 0], s: [2.6, 0.05, 0.08] })], 3);
      const flameParts = (cols, scale) =>
        [-1.05, -0.55, -0.05, 0.45, 0.95].map((x, i) => {
          const h = (1.3 + ((i * 7) % 5) * 0.22) * scale;
          return k.part(k.PRIM.cone, cols[i % 2], { p: [x + (scale < 1 ? 0.15 : 0), h / 2, 0], s: [0.55 * scale, h, 0.45 * scale] });
        });
      const flamesA = k.glowMesh(flameParts([LAVA, LAVA_DEEP], 1), 2.4);
      const flamesB = k.glowMesh(flameParts([LAVA_HOT, 0xffa030], 0.7), 3);
      const warn = warnStakes(k, 0xff3a1a, 1.25);
      g.add(front, back, channel, seam, flamesA, flamesB, warn);
      g.userData.animate = (st, t) => {
        const o = st.open ?? (st.active ? 1 : 0);
        const e = o * o * (3 - 2 * o);
        front.position.z = 1.0 + 0.35 * e;
        back.position.z = -1.0 - 0.35 * e;
        front.rotation.x = 0.38 * e;
        back.rotation.x = -0.38 * e;
        channel.visible = e > 0.02;
        flamesA.visible = flamesB.visible = e > 0.04;
        flamesA.scale.set(1, Math.max(0.01, e * (0.85 + 0.15 * Math.sin(t * 19))), 1);
        flamesB.scale.set(1, Math.max(0.01, e * (0.8 + 0.2 * Math.sin(t * 27 + 1))), 1);
        // kapalıyken dikiş yeri nabız gibi parlar
        seam.scale.set(1, 1, 1 + Math.abs(Math.sin(t * 5)) * 1.5 * (1 - e));
        warn.visible = st.locked ? st.active : o > 0.08 && Math.sin(t * 11) > 0;
      };
      return g;
    },

    // Obsidyen sivri: camsı kara kayadan dev dikenler, içinden kızıl damarlar
    obsidianSpire: (k) => {
      const g = new THREE.Group();
      g.add(
        k.mesh(
          [
            k.part(k.PRIM.coneLow, OBS_A, { p: [0, 1.95, 0], s: [1.6, 3.9, 1.4] }),
            k.part(k.PRIM.coneLow, OBS_B, { p: [-0.62, 1.1, 0.1], r: [0.1, 0.4, 0.38], s: [0.85, 2.4, 0.8] }),
            k.part(k.PRIM.coneLow, OBS_C, { p: [0.6, 0.95, -0.1], r: [-0.15, 1, -0.4], s: [0.75, 2.0, 0.7] }),
            k.part(k.PRIM.coneLow, OBS_A, { p: [0.2, 0.6, 0.55], r: [0.4, 0.3, -0.1], s: [0.5, 1.3, 0.5] }),
            k.part(k.PRIM.dodeca, 0x1a1218, { p: [-0.3, 0.2, 0.5], s: [0.7, 0.4, 0.6] }),
            k.part(k.PRIM.dodeca, 0x1a1218, { p: [0.75, 0.2, 0.45], s: [0.6, 0.35, 0.5] }),
            k.part(k.PRIM.dodeca, 0x241a22, { p: [-0.9, 0.2, -0.4], s: [0.7, 0.4, 0.6] }),
          ],
          { material: obsidianMat(k) },
        ),
      );
      const veins = [];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + 0.3;
        veins.push(seg(k.PRIM.box, i % 2 ? LAVA_DEEP : LAVA, [Math.sin(a) * 0.72, 0.25, Math.cos(a) * 0.63], [Math.sin(a) * 0.14, 3.3, Math.cos(a) * 0.12], 0.07, 0.07));
      }
      const veinMesh = k.glowMesh(veins, 2.4);
      const h = k.halo(0xff4a1a, 2.6, 0.45);
      h.position.set(0, 0.5, 0.6);
      g.add(veinMesh, h);
      g.userData.animate = (st, t) => {
        const p = 2.6 * (1 + Math.sin(t * 2.4) * 0.15);
        h.scale.set(p, p, 1);
      };
      return g;
    },
  };
}
