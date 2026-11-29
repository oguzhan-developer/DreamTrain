// 9.7 KRİSTAL BUZUL — soğuk ve büyüleyici buz krallığı.
// Dev buzdağları, kristal mağara kemerleri, parlayan kristaller, buz köprüleri ve donmuş şehir silüetleri.
import * as THREE from 'three';
import { BiomeVisual, recycleAhead } from '../BiomeBase.js';
import { kit } from '../kit.js';

const { part, merge, PRIM } = kit;
const TAU = Math.PI * 2;
const GROUND_Y = -0.5;

// ----------------------------------------------------------------------------- yardımcılar

/** Parça renklerini çarpar (1'in üstü → HDR, bloom ile parlar). */
function boost(geo, k) {
  const a = geo.attributes.color.array;
  for (let i = 0; i < a.length; i++) a[i] *= k;
  return geo;
}

/** Yeni (paylaşımsız) geometriden parça üretir ve kaynağı serbest bırakır. */
function fresh(geo, color, t) {
  const g = part(geo, color, t);
  geo.dispose();
  return g;
}

/** Konuma bağlı deterministik gürültüyle yumrulu buz kütlesi (çap 1). */
function lumpy(detail = 1, amp = 0.2, seed = 0) {
  const g = new THREE.IcosahedronGeometry(0.5, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 2;
    const y = p.getY(i) * 2;
    const z = p.getZ(i) * 2;
    const n = Math.sin(x * 2.3 + seed) * Math.cos(y * 2.9 - seed * 0.7) + Math.sin(z * 2.1 + x * 1.7 + seed * 1.9) * 0.6;
    const k = 1 + amp * n;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

function ice(color, t, amp = 0.2, seed = 0, detail = 1) {
  return fresh(lumpy(detail, amp, seed), color, t);
}

// Altıgen kristal gövdesi ve sivri ucu
const HEX = new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
const HEX_TIP = new THREE.ConeGeometry(0.5, 1, 6);
const _Y = new THREE.Vector3(0, 1, 0);

/** a→b arasına yönlendirilmiş parça. */
function seg(a, b, r, color, geo = HEX) {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = dir.length();
  dir.normalize();
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(_Y, dir));
  return part(geo, color, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r: [e.x, e.y, e.z], s: [r * 2, len, r * 2] });
}

/** Tabandan uca altıgen kristal: gövde + sivri uç. */
function crystal(a, b, r, colBody, colTip = colBody, tipFrac = 0.28) {
  const m = [a[0] + (b[0] - a[0]) * (1 - tipFrac), a[1] + (b[1] - a[1]) * (1 - tipFrac), a[2] + (b[2] - a[2]) * (1 - tipFrac)];
  return [seg(a, m, r, colBody, HEX), seg(m, b, r, colTip, HEX_TIP)];
}

function glowBasic(k, opts = {}) {
  const m = kit.vcBasic(opts);
  m.color.setScalar(k);
  return m;
}

function iceMaterial(emissive = 0x2a6a9a, ei = 0.3, extra = {}) {
  return kit.vcStandard({ roughness: 0.18, metalness: 0.08, flatShading: true, emissive, emissiveIntensity: ei, ...extra });
}

// Kuzey ışığı kurdelesi (uzak katman) — dalgalanma tamamen GPU'da
const AURORA_VERT = /* glsl */ `
uniform float uTime; varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  p.y += sin(p.x * 0.006 + uTime * 0.25) * 30.0 + sin(p.x * 0.017 - uTime * 0.4) * 12.0;
  p.z += sin(p.x * 0.004 + uTime * 0.15) * 80.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const AURORA_FRAG = /* glsl */ `
uniform float uTime; varying vec2 vUv;
void main() {
  float curtain = 0.55 + 0.45 * sin(vUv.x * 90.0 + uTime * 0.8 + sin(vUv.x * 13.0 + uTime * 0.3) * 3.0);
  float vert = smoothstep(0.0, 0.12, vUv.y) * pow(1.0 - vUv.y, 1.6);
  float ends = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
  vec3 col = mix(vec3(0.3, 1.0, 0.65), vec3(0.62, 0.42, 1.0), smoothstep(0.25, 0.9, vUv.y));
  gl_FragColor = vec4(col * 1.4, curtain * vert * ends * 0.45);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ----------------------------------------------------------------------------- biyom

export default class IceBiome extends BiomeVisual {
  static id = 'ice';

  buildProps() {
    const r = Math.random;

    // 1) Dev buzdağları
    const berg = [
      ice(0xffffff, { p: [0, 1.6, 0], s: [8, 5, 6.5] }, 0.22, 1.1),
      ice(0xdaf0fc, { p: [2.8, 0.6, 1.2], s: [5.5, 4.2, 5] }, 0.25, 2.3),
      ice(0xb8e0f6, { p: [-2.8, 0.3, -0.8], s: [5, 3.6, 4.6] }, 0.25, 3.1, 0),
      fresh(new THREE.OctahedronGeometry(0.5, 0), 0xf4fbff, { p: [0.8, 5.2, 0.2], r: [0, 0.4, 0.15], s: [3.4, 7.5, 3] }),
      fresh(new THREE.OctahedronGeometry(0.5, 0), 0xe0f4ff, { p: [-1.6, 3.6, 0.8], r: [0, 0.9, -0.25], s: [2.2, 4.5, 2] }),
      ice(0x6ab4e0, { p: [0, -0.7, 0], s: [11, 2.2, 8.5] }, 0.2, 4.4),
    ];
    this.addKind({
      name: 'icebergs',
      geometry: merge(berg),
      material: iceMaterial(0x2a6a9a, 0.28),
      perChunk: 6,
      colors: true,
      place: (c) => {
        const tints = [0xffffff, 0xe8f6ff, 0xd8ecff, 0xf0fff8];
        const n = c.rng.int(3, 6);
        for (let i = 0; i < n; i++) {
          const x = c.sideX(18, 140);
          c.add(x, GROUND_Y - 0.3, c.d(), { rotY: c.rng.range(0, 6.28), scale: Math.min(c.rng.range(0.8, 3.2), (Math.abs(x) - 8.5) / 7), color: c.rng.pick(tints) });
        }
      },
    });

    // 2) Kristal mağara kemerleri (y > 8'in üstünde birleşir)
    const arch = [];
    const ACOL = [0xbfefff, 0x8fd8ff, 0xe8fbff, 0xa8c8ff];
    const AR = 13;
    const N = 15;
    for (let i = 0; i < N; i++) {
      const a0 = 0.04 + (i / N) * (Math.PI - 0.08);
      const a1 = 0.04 + ((i + 1) / N) * (Math.PI - 0.08);
      const th = 0.75 + 0.45 * Math.abs(Math.cos((a0 + a1) / 2));
      arch.push(seg([Math.cos(a0) * AR, 1 + Math.sin(a0) * AR, 0], [Math.cos(a1) * AR, 1 + Math.sin(a1) * AR, 0], th, ACOL[i % 4], HEX));
      // Dışa bakan kristaller
      const am = (a0 + a1) / 2;
      const ox = Math.cos(am);
      const oy = Math.sin(am);
      arch.push(...crystal([ox * AR, 1 + oy * AR, (r() - 0.5) * 1.2], [ox * (AR + 2 + r() * 2.5), 1 + oy * (AR + 2 + r() * 2.5), (r() - 0.5) * 2], 0.45 + r() * 0.3, ACOL[(i + 1) % 4], 0xffffff));
      // İçe sarkan kristaller yalnızca tepede (uç yarıçapı ≥ 10.5 → y > 8)
      if (am > 0.95 && am < Math.PI - 0.95) {
        const L = 1.2 + r() * 1.3;
        arch.push(...crystal([ox * AR, 1 + oy * AR, (r() - 0.5)], [ox * (AR - L), 1 + oy * (AR - L), (r() - 0.5) * 0.8], 0.3 + r() * 0.15, 0xd8f6ff, 0xffffff, 0.4));
      }
    }
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU;
        const bx = sx * (AR + 0.4) + Math.cos(a) * 1.2;
        const bz = Math.sin(a) * 1.4;
        arch.push(...crystal([bx, GROUND_Y - 0.3, bz], [bx + Math.cos(a) * 1.2 + sx * 0.8, 2.5 + r() * 3.5, bz + Math.sin(a) * 1.2], 0.5 + r() * 0.3, ACOL[i % 4], 0xffffff));
      }
    }
    this.addKind({
      name: 'crystalArch',
      geometry: merge(arch),
      material: iceMaterial(0x3a9acc, 0.5),
      perChunk: 2,
      place: (c) => {
        if (!c.rng.chance(0.55)) return;
        const d0 = c.start + c.rng.range(10, c.len - 25);
        c.add(0, GROUND_Y, d0, { rotY: c.rng.range(-0.1, 0.1) });
        if (c.rng.chance(0.5)) c.add(0, GROUND_Y, d0 + c.rng.range(8, 13), { rotY: c.rng.range(-0.1, 0.1), sx: c.rng.range(0.98, 1.06), sy: c.rng.range(0.95, 1.1), sz: 1 });
      },
    });

    // 3) Parlayan kristal kümeleri (HDR → bloom)
    const gc = [boost(part(PRIM.sphereLow, 0xe8f4ff, { p: [0, -0.1, 0], s: [2.2, 0.5, 2.0] }), 0.8)];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + r() * 0.4;
      const rr = i === 0 ? 0 : 0.35 + r() * 0.35;
      const h = i === 0 ? 2.6 : 0.9 + r() * 1.5;
      const tilt = i === 0 ? 0 : 0.25 + r() * 0.35;
      const bx = Math.cos(a) * rr;
      const bz = Math.sin(a) * rr;
      const parts = crystal([bx, 0, bz], [bx + Math.cos(a) * h * tilt, h, bz + Math.sin(a) * h * tilt], i === 0 ? 0.32 : 0.16 + r() * 0.1, 0xbfefff, 0xffffff, 0.3);
      boost(parts[0], 1.6 + r() * 0.6);
      boost(parts[1], 2.8);
      gc.push(...parts);
    }
    this.addKind({
      name: 'glowCrystals',
      geometry: merge(gc),
      material: glowBasic(1),
      perChunk: 14,
      colors: true,
      place: (c) => {
        const tints = [0x9ff4ff, 0xc8a8ff, 0x7ad8ff, 0xffffff, 0x9affd8];
        for (let i = 0; i < 14; i++) {
          const x = c.sideX(9.6, 50);
          c.add(x, GROUND_Y, c.d(), { rotY: c.rng.range(0, 6.28), scale: Math.max(0.4, Math.min(c.rng.range(0.6, 2.4), (Math.abs(x) - 8.5) / 2.2)), color: c.rng.pick(tints) });
        }
      },
    });

    // 4) Buz kuleleri / donmuş iğneler
    const spire = [
      ...crystal([0, GROUND_Y - 0.5, 0], [0, 22, 0], 1.5, 0xd8f0ff, 0xffffff, 0.45),
      ...crystal([0.9, GROUND_Y, 0.3], [2.2, 11, 0.8], 0.7, 0xb8e0f6, 0xffffff, 0.4),
      ...crystal([-0.8, GROUND_Y, -0.4], [-2.0, 8, -1.0], 0.6, 0xa8d4f0, 0xffffff, 0.4),
      ...crystal([0.2, GROUND_Y, -0.9], [0.4, 6, -2.0], 0.5, 0xc8e8fa, 0xffffff, 0.4),
      fresh(new THREE.TorusGeometry(1.45, 0.22, 4, 12), 0xffffff, { p: [0, 7, 0], r: [Math.PI / 2, 0, 0] }),
      fresh(new THREE.TorusGeometry(1.2, 0.18, 4, 12), 0xffffff, { p: [0, 12, 0], r: [Math.PI / 2, 0, 0] }),
      ice(0xf4fbff, { p: [0, GROUND_Y, 0], s: [4.5, 1.4, 4.5] }, 0.25, 6.1, 0),
    ];
    this.addKind({
      name: 'iceSpires',
      geometry: merge(spire),
      material: iceMaterial(0x2a7ab0, 0.35),
      perChunk: 10,
      place: (c) => {
        for (let i = 0; i < 10; i++) {
          const x = c.sideX(14, 110);
          c.add(x, GROUND_Y, c.d(), { rotY: c.rng.range(0, 6.28), rotZ: c.rng.range(-0.08, 0.08), scale: Math.min(c.rng.range(0.6, 1.7), (Math.abs(x) - 8.5) / 3.2) });
        }
      },
    });

    // 5) Kar yığınları ve buz parçaları
    const drift = [
      ice(0xffffff, { p: [0, 0, 0], s: [3.2, 0.9, 2.4] }, 0.15, 1.7),
      ice(0xf4f8ff, { p: [1.4, 0, 0.8], s: [2.0, 0.65, 1.6] }, 0.15, 2.9, 0),
      ice(0xeef6ff, { p: [-1.3, 0, -0.6], s: [1.8, 0.55, 1.5] }, 0.15, 5.3, 0),
      fresh(new THREE.DodecahedronGeometry(0.5, 0), 0x5a6a80, { p: [0.9, 0.25, -0.7], s: [0.6, 0.45, 0.5] }),
      fresh(new THREE.DodecahedronGeometry(0.5, 0), 0x4a5a70, { p: [-0.5, 0.2, 0.9], s: 0.35 }),
      ...crystal([0.3, 0.1, 0.2], [0.5, 1.1, 0.4], 0.12, 0xbfefff, 0xffffff),
      ...crystal([-0.8, 0.1, 0.1], [-1.0, 0.8, -0.1], 0.1, 0xbfefff, 0xffffff),
    ];
    this.addKind({
      name: 'snowDrifts',
      geometry: merge(drift),
      material: kit.vcStandard({ roughness: 0.95, flatShading: true, emissive: 0x8ab8d8, emissiveIntensity: 0.18 }),
      perChunk: 14,
      place: (c) => {
        for (let i = 0; i < 14; i++) {
          const x = c.sideX(9.6, 80);
          c.add(x, GROUND_Y - 0.15, c.d(), { rotY: c.rng.range(0, 6.28), scale: Math.max(0.4, Math.min(c.rng.range(0.8, 3), (Math.abs(x) - 8.5) / 2.8)) });
        }
      },
    });

    // 6) Buz köprüleri (rayın yanında, buz sarkıtlı kemerler)
    const bridge = [];
    const BR = 11;
    for (let i = 0; i < 12; i++) {
      const a0 = 0.4 + (i / 12) * (Math.PI - 0.8);
      const a1 = 0.4 + ((i + 1) / 12) * (Math.PI - 0.8);
      const pa = [Math.cos(a0) * BR, 4 + Math.sin(a0) * BR, 0];
      const pb = [Math.cos(a1) * BR, 4 + Math.sin(a1) * BR, 0];
      bridge.push(seg(pa, pb, 0.9, i % 2 ? 0xd8f0ff : 0xc0e4fa, PRIM.box));
      bridge.push(seg([pa[0], pa[1] + 0.9, 0], [pb[0], pb[1] + 0.9, 0], 0.5, 0xffffff, PRIM.box)); // kar örtüsü
      const mx = (pa[0] + pb[0]) / 2;
      const my = (pa[1] + pb[1]) / 2;
      bridge.push(fresh(new THREE.ConeGeometry(0.3, 1, 5), 0xe8f8ff, { p: [mx, my - 1.4 - (i % 3) * 0.4, 0.4], r: [Math.PI, 0, 0], s: [1, 1.8 + (i % 3) * 0.8, 1] }));
      bridge.push(fresh(new THREE.ConeGeometry(0.22, 1, 5), 0xd0f0ff, { p: [mx + 0.4, my - 1.1, -0.4], r: [Math.PI, 0, 0], s: [1, 1.2 + (i % 2), 1] }));
    }
    for (const sx of [-1, 1]) {
      const bx = sx * Math.cos(0.4) * BR;
      bridge.push(ice(0xc8e8fa, { p: [bx, 4, 0], s: [3.2, 10, 3.2] }, 0.18, sx * 2.2));
      bridge.push(ice(0xffffff, { p: [bx, GROUND_Y, 0], s: [5, 2, 5] }, 0.2, sx * 3.1, 0));
      bridge.push(...crystal([bx, 8, 0], [bx + sx * 1.5, 12, 0.5], 0.5, 0xbfefff, 0xffffff));
    }
    this.addKind({
      name: 'iceBridges',
      geometry: merge(bridge),
      material: iceMaterial(0x2a7ab0, 0.3),
      perChunk: 2,
      place: (c) => {
        const n = c.rng.int(0, 2);
        for (let i = 0; i < n; i++) c.add(c.sideX(34, 110), GROUND_Y, c.d(), { rotY: c.rng.range(0, Math.PI), scale: c.rng.range(0.8, 1.5) });
      },
    });
  }

  buildFar() {
    const rnd = Math.random;
    const basic = () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });

    // Donmuş şehir silüetleri (parlayan pencereli kuleler ve kubbeler)
    for (let i = 0; i < 3; i++) {
      const parts = [];
      for (let k = 0; k < 14; k++) {
        const x = (k - 7) * 16 + rnd() * 8;
        const z = rnd() * 30;
        const h = 30 + rnd() * 80 * (1 - Math.abs(k - 7) / 9);
        const w = 7 + rnd() * 7;
        const col = [0x9ac8e0, 0xb8e0f0, 0x8abcd8, 0xa8d4ea][k % 4];
        if (k % 3 === 0) parts.push(part(PRIM.cylLow, col, { p: [x, h / 2, z], s: [w, h, w] }));
        else parts.push(part(PRIM.box, col, { p: [x, h / 2, z], s: [w, h, w * 0.8] }));
        if (k % 2) parts.push(part(PRIM.coneLow, 0xd8f4ff, { p: [x, h + w * 0.9, z], s: [w * 0.9, w * 1.8, w * 0.9] }));
        else parts.push(part(PRIM.sphereLow, 0xc8ecff, { p: [x, h, z], s: [w * 1.05, w * 0.8, w * 1.05] }));
        for (let j = 0; j < 4; j++) {
          parts.push(boost(part(PRIM.box, j % 2 ? 0xaef4ff : 0xd8c8ff, { p: [x + (j - 1.5) * w * 0.2, h * (0.3 + j * 0.15), z + w * 0.45], s: [w * 0.12, h * 0.06, 0.4] }), 2.6));
        }
      }
      const m = new THREE.Mesh(merge(parts), basic());
      m.position.set((i % 2 ? 1 : -1) * (300 + rnd() * 120), GROUND_Y - 2, -640 - i * 140);
      this.addFar(m, { parallax: 0.02, zMin: -950, zMax: -520 });
    }

    // Uzak buzul dağları
    for (let i = 0; i < 2; i++) {
      const parts = [];
      for (let k = 0; k < 8; k++) {
        const x = (k - 4) * 70 + rnd() * 30;
        const h = 90 + rnd() * 110;
        const w = 70 + rnd() * 50;
        parts.push(part(PRIM.coneLow, 0x8ab8d8, { p: [x, h / 2 - 5, rnd() * 40], r: [0, rnd(), 0], s: [w, h, w] }));
        parts.push(part(PRIM.coneLow, 0xf0faff, { p: [x, h * 0.78 - 5, rnd() * 40], r: [0, rnd(), 0], s: [w * 0.45, h * 0.45, w * 0.45] }));
      }
      const m = new THREE.Mesh(merge(parts), basic());
      m.position.set(i ? 120 : -160, GROUND_Y - 4, -900 - i * 60);
      this.addFar(m, { parallax: 0.008, zMin: -1050, zMax: -760 });
    }

    // Kuzey ışığı kurdelesi
    const aurora = new THREE.Mesh(
      new THREE.PlaneGeometry(1800, 160, 160, 1),
      new THREE.ShaderMaterial({ uniforms: { uTime: this.uTime }, vertexShader: AURORA_VERT, fragmentShader: AURORA_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }),
    );
    aurora.position.set(0, 200, -780);
    aurora.rotation.x = 0.25;
    aurora.frustumCulled = false;
    this.addFar(aurora, { parallax: 0, wrap: false });
  }

  buildLife() {
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);

    // Sürüklenen kar bulutları
    const cloudGeo = merge(Array.from({ length: 8 }, (_, i) => part(PRIM.sphereLow, i % 3 ? 0xffffff : 0xdcecff, { p: [(i - 3.5) * 3 + Math.random() * 2, (Math.random() - 0.3) * 2, (Math.random() - 0.5) * 5], s: [6 + Math.random() * 4, 3.5 + Math.random() * 2, 5 + Math.random() * 3] })));
    const cloudMat = kit.vcStandard({ roughness: 1, emissive: 0xe8f4ff, emissiveIntensity: 0.35, transparent: true, opacity: 0.85, depthWrite: false });
    this.clouds = [];
    for (let i = 0; i < 5; i++) {
      const c = new THREE.Mesh(cloudGeo, cloudMat);
      c.position.set((i % 2 ? 1 : -1) * (30 + Math.random() * 80), 34 + Math.random() * 20, -80 - i * 70);
      c.scale.setScalar(1 + Math.random() * 1.2);
      c.userData.wind = 1.5 + Math.random() * 2;
      this.clouds.push(c);
      this.life.add(c);
    }
    // Kare başına nesne üretmemek için geri dönüşüm seçenekleri bir kez kurulur
    this._cloudOpts = { behind: 40, ahead: 300, spread: 100, minX: 25, rng: Math.random, y: () => 34 + Math.random() * 22 };

    // Buz kuşları — sol/sağ kanat, hafif parlayan
    const wing = new THREE.BufferGeometry();
    wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1.4, 0.1, 0.25, 0.25, 0, 0.7, 0, 0, 0, 0.9, 0.05, -0.2, 1.4, 0.1, 0.25], 3));
    wing.computeVertexNormals();
    const wingMat = new THREE.MeshBasicMaterial({ color: 0xd8f8ff, side: THREE.DoubleSide });
    wingMat.color.multiplyScalar(1.5);
    this.birdCount = 14;
    this.wingL = new THREE.InstancedMesh(wing, wingMat, this.birdCount);
    this.wingR = new THREE.InstancedMesh(wing, wingMat, this.birdCount);
    this.wingL.frustumCulled = this.wingR.frustumCulled = false;
    this.flocks = Array.from({ length: 2 }, (_, i) => ({ pos: new THREE.Vector3(i ? 40 : -40, 26 + i * 8, -180 - i * 120), vel: new THREE.Vector3(i ? -4 : 4, 0, 3 + i), phase: i * 2 }));

    // Kristal pırıltıları — kameraya dönük dört köşeli yıldızlar
    const glintGeo = merge([
      boost(part(PRIM.box, 0xffffff, { s: [1.6, 0.05, 0.01] }), 4),
      boost(part(PRIM.box, 0xffffff, { s: [0.05, 1.6, 0.01] }), 4),
      boost(part(PRIM.box, 0xd8f8ff, { r: [0, 0, Math.PI / 4], s: [0.6, 0.04, 0.01] }), 3),
      boost(part(PRIM.box, 0xd8f8ff, { r: [0, 0, -Math.PI / 4], s: [0.6, 0.04, 0.01] }), 3),
    ]);
    this.glintCount = 32;
    this.glints = new THREE.InstancedMesh(glintGeo, kit.vcBasic({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), this.glintCount);
    this.glints.frustumCulled = false;
    this.glintData = Array.from({ length: this.glintCount }, (_, i) => ({ pos: new THREE.Vector3((i % 2 ? 1 : -1) * (10 + Math.random() * 30), Math.random() * 5, -Math.random() * 160), w: 0.8 + Math.random() * 1.6, ph: Math.random() * 6.28, s: 0.6 + Math.random() * 0.9 }));
    this.life.add(this.wingL, this.wingR, this.glints);
  }

  updateLife(dt, t, view) {
    const cam = view.camera.position;
    const m = this._m;
    // Kar bulutları
    for (const c of this.clouds) {
      c.position.x += c.userData.wind * dt;
      recycleAhead(c, cam.z, this._cloudOpts);
    }

    // Buz kuşları
    let k = 0;
    for (const fl of this.flocks) {
      fl.pos.addScaledVector(fl.vel, dt);
      if (fl.pos.z > cam.z + 40) {
        fl.pos.set(cam.x + (Math.random() - 0.5) * 160, 20 + Math.random() * 24, cam.z - 260 - Math.random() * 160);
        fl.vel.x = (Math.random() - 0.5) * 8;
      }
      const yaw = Math.atan2(fl.vel.x, fl.vel.z);
      for (let b = 0; b < 7; b++) {
        const row = Math.ceil(b / 2);
        const side = b % 2 ? 1 : -1;
        const flap = Math.sin(t * 6 + b * 0.7 + fl.phase) * 0.6;
        this._v.set(fl.pos.x + side * row * 2.4, fl.pos.y + Math.sin(t * 1.6 + b) * 0.4, fl.pos.z + row * 2.6);
        this._e.set(0, yaw, flap);
        this._q.setFromEuler(this._e);
        this._s.setScalar(1.2);
        m.compose(this._v, this._q, this._s);
        this.wingL.setMatrixAt(k, m);
        this._e.set(0, yaw + Math.PI, -flap);
        this._q.setFromEuler(this._e);
        m.compose(this._v, this._q, this._s);
        this.wingR.setMatrixAt(k, m);
        k++;
      }
    }
    this.wingL.instanceMatrix.needsUpdate = true;
    this.wingR.instanceMatrix.needsUpdate = true;

    // Pırıltılar: kısa, keskin parlamalar
    this._q.copy(view.camera.quaternion);
    for (let i = 0; i < this.glintCount; i++) {
      const g = this.glintData[i];
      if (g.pos.z > cam.z + 5) {
        g.pos.set(cam.x + (Math.random() < 0.5 ? -1 : 1) * (9.5 + Math.random() * 32), GROUND_Y + 0.3 + Math.random() * 5, cam.z - 30 - Math.random() * 150);
      }
      const p = Math.max(0, Math.sin(t * g.w + g.ph));
      const p4 = p * p * p * p;
      const sc = p4 * p4 * p4 * g.s;
      this._s.setScalar(sc < 0.01 ? 0 : sc);
      m.compose(g.pos, this._q, this._s);
      this.glints.setMatrixAt(i, m);
    }
    this.glints.instanceMatrix.needsUpdate = true;
  }

  /** Uzakta dev bir buzdağı çatlar ve parçalara ayrılarak çöker. */
  createSpectacle(view) {
    const group = new THREE.Group();
    const mat = kit.vcStandard({ roughness: 0.2, metalness: 0.05, flatShading: true, emissive: 0x3a7aaa, emissiveIntensity: 0.35, fog: false });
    // [x, y, z, genişlik, yükseklik]
    const defs = [
      [-30, 11, 0, 22, 24], [-8, 13, 4, 24, 28], [16, 11, -2, 22, 24], [36, 8, 2, 16, 18],
      [-20, 35, 0, 18, 24], [4, 39, 2, 22, 28], [26, 31, -2, 16, 20],
      [-6, 60, 0, 14, 26], [12, 56, 2, 12, 20],
    ];
    const pieces = defs.map(([x, y, z, w, h], i) => {
      const top = i >= 7;
      const parts = [
        ice(top ? 0xffffff : 0xe8f6ff, { s: [w, h, w * 0.9] }, 0.2, i * 1.7),
        ice(i < 4 ? 0x7ac0e8 : 0xcfeafa, { p: [w * 0.2, -h * 0.25, w * 0.1], s: [w * 0.7, h * 0.6, w * 0.7] }, 0.25, i * 2.3, 0),
      ];
      if (y > 30) parts.push(fresh(new THREE.OctahedronGeometry(0.5, 0), 0xffffff, { p: [0, h * 0.4, 0], r: [0, i, 0.1 * (i % 3)], s: [w * 0.5, h * (top ? 1.1 : 0.6), w * 0.45] }));
      const mesh = new THREE.Mesh(merge(parts), mat);
      mesh.position.set(x, y, z);
      group.add(mesh);
      const len = Math.hypot(x, y - 30, z) || 1;
      return {
        mesh,
        base: new THREE.Vector3(x, y, z),
        vel: new THREE.Vector3(),
        dir: new THREE.Vector3(x / len, (y - 30) / len, z / len + 0.3),
        ang: new THREE.Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.3, -Math.sign(x || 1) * (0.1 + Math.random() * 0.3)),
        size: h,
        splashed: false,
        top: y > 30,
      };
    });
    // Parlayan çatlaklar (parçaların sınırlarında zikzak çizgiler)
    const crackParts = [];
    const zig = (x0, y0, x1, y1, n) => {
      let px = x0;
      let py = y0;
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        const nx = x0 + (x1 - x0) * t + (i < n ? (Math.random() - 0.5) * 5 : 0);
        const ny = y0 + (y1 - y0) * t + (i < n ? (Math.random() - 0.5) * 5 : 0);
        crackParts.push(seg([px, py, 14], [nx, ny, 14], 0.35, i % 2 ? 0x9ff4ff : 0xffffff, PRIM.box));
        px = nx;
        py = ny;
      }
    };
    zig(-19, 0, -14, 70, 9);
    zig(4, 0, 2, 76, 10);
    zig(26, 0, 20, 52, 7);
    zig(-40, 24, 46, 22, 12);
    zig(-30, 48, 30, 46, 9);
    const crackMat = kit.vcBasic({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    crackMat.color.setScalar(3);
    const cracks = new THREE.Mesh(merge(crackParts), crackMat);
    group.add(cracks);
    view.scene.add(group);

    const side = Math.random() < 0.5 ? -1 : 1;
    const BREAK = 3.6;
    const DURATION = 17;
    const G = 7;
    let t = 0;
    let broken = false;
    let dustAcc = 0;
    const wp = new THREE.Vector3();
    const glowEm = { x: 0, y: 0, z: 0, count: 30, speed: 9, spread: [1, 1, 1], dir: [0, 0.4, 0.3], color: 0x9ff4ff, color2: 0xffffff, life: 1.6, size: 1.6, sizeEnd: 0.1, gravity: 6, drag: 0.6 };
    const softEm = { x: 0, y: 0, z: 0, count: 14, speed: 4, spread: [1, 0.5, 1], dir: [0, 0.5, 0], color: 0xf4fbff, color2: 0xd8ecff, life: 2.4, size: 9, sizeEnd: 22, gravity: -0.3, drag: 0.8, alpha: 0.55 };
    view.bus?.emit('sfx', { id: 'rumble' });

    const emitAt = (em, x, y, z, count) => {
      const p = view.particles;
      if (!p) return;
      em.x = x;
      em.y = y;
      em.z = z;
      em.count = count;
      (em === softEm ? p.soft : p.glow).emit(em);
    };

    return {
      update(dt) {
        t += dt;
        const cam = view.camera.position;
        // Buzdağı kameranın önünde, yavaşça yaklaşan bir mesafede kalır
        const tremble = !broken ? Math.sin(t * 43) * 0.5 * Math.min(1, t / BREAK) : 0;
        group.position.set(cam.x + side * 105 + tremble, GROUND_Y, cam.z - (360 - t * 10));
        group.rotation.y = -side * 0.35;
        if (!broken) {
          // Çatlaklar büyür ve titreşir
          const k = Math.min(1, t / BREAK);
          crackMat.opacity = k * (0.6 + 0.4 * Math.sin(t * 22) * Math.sin(t * 7));
          dustAcc += dt;
          if (dustAcc > 0.25) {
            dustAcc = 0;
            group.localToWorld(wp.set((Math.random() - 0.5) * 60, 2, 12));
            emitAt(softEm, wp.x, wp.y, wp.z, 6);
          }
          if (t >= BREAK) {
            broken = true;
            view.bus?.emit('sfx', { id: 'roar' });
            for (const pc of pieces) {
              pc.vel.copy(pc.dir).multiplyScalar(4 + Math.random() * 5);
              if (pc.top) pc.vel.y += 3 + Math.random() * 3;
              else pc.vel.y = -0.5;
              pc.mesh.getWorldPosition(wp);
              emitAt(glowEm, wp.x, wp.y, wp.z, 30);
              emitAt(softEm, wp.x, wp.y, wp.z, 10);
            }
          }
        } else {
          crackMat.opacity = Math.max(0, crackMat.opacity - dt * 0.8);
          for (const pc of pieces) {
            if (!pc.mesh.visible) continue;
            pc.vel.y -= G * dt * (pc.top ? 1 : 0.35);
            pc.mesh.position.addScaledVector(pc.vel, dt);
            pc.mesh.rotation.x += pc.ang.x * dt;
            pc.mesh.rotation.y += pc.ang.y * dt;
            pc.mesh.rotation.z += pc.ang.z * dt;
            // Su/buz yüzeyine çarpınca kar sıçraması
            if (!pc.splashed && pc.mesh.position.y < pc.size * 0.3) {
              pc.splashed = true;
              pc.vel.multiplyScalar(0.3);
              pc.mesh.getWorldPosition(wp);
              emitAt(softEm, wp.x, GROUND_Y + 2, wp.z, 18);
              emitAt(glowEm, wp.x, GROUND_Y + 3, wp.z, 20);
            }
            if (pc.mesh.position.y < -pc.size * 1.2) pc.mesh.visible = false;
          }
        }
        return t < DURATION;
      },
      dispose() {
        view.scene.remove(group);
        group.traverse((o) => o.geometry?.dispose());
        mat.dispose();
        crackMat.dispose();
      },
    };
  }

  // --------------------------------------------------------------------------- yolcular
  static passengers = [
    {
      id: 'iceExplorer',
      name: 'Buz Kâşifi',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const PI = Math.PI;
        const W = 1.18;
        const ORANGE = 0xe8743a;
        const DARK_O = 0xc8602a;
        const FUR = 0xf4ece0;
        const pp = k.personParts({ body: ORANGE, legs: 0x3a3a4a, skin: 0xf2c9a0, wide: W, shoes: 0x2a2a34 });
        const ctr = (g) => (g.computeBoundingBox(), g.boundingBox.getCenter(new THREE.Vector3()));
        const parts = [
          ...pp,
          // kapüşon (geriye atılmış, yüz açık) ve kürk kenarı
          pt(new THREE.SphereGeometry(0.5, 18, 10, 0, PI * 2, 0, PI * 0.56), 0xd8642a, { p: [0, 1.56, -0.02], r: [-0.7, 0, 0], s: 0.47 }),
          pt(P.torus, FUR, { p: [0, 1.527, 0.008], r: [PI / 2 - 0.7, 0, 0], s: [0.46, 0.46, 0.5] }),
          // parka yakası, fermuar, göğüs cepleri, bel bağı
          pt(P.torus, DARK_O, { p: [0, 1.335, 0], r: [PI / 2, 0, 0], s: [0.44, 0.3, 0.6] }),
          pt(P.box, 0x5a2a12, { p: [0, 1.0, 0.172], s: [0.02, 0.62, 0.012] }),
          pt(new THREE.TorusGeometry(0.5, 0.05, 6, 28), 0x5a2a12, { p: [0, 0.86, 0], r: [PI / 2, 0, 0], s: [0.47 * W, 0.34, 0.5] }),
          // sırt çantası, kapak, uyku tulumu ve bağları
          pt(P.box, 0x5a4a3a, { p: [0, 1.0, -0.25], s: [0.4, 0.5, 0.24] }),
          pt(P.box, 0x4a3a2a, { p: [0, 1.27, -0.25], s: [0.42, 0.1, 0.26] }),
          pt(P.cyl, 0xc83a2a, { p: [0, 1.38, -0.26], r: [0, 0, PI / 2], s: [0.15, 0.42, 0.15] }),
          pt(P.torus, 0x3a2a1a, { p: [-0.12, 1.38, -0.26], r: [0, PI / 2, 0], s: [0.16, 0.16, 0.3] }),
          pt(P.torus, 0x3a2a1a, { p: [0.12, 1.38, -0.26], r: [0, PI / 2, 0], s: [0.16, 0.16, 0.3] }),
          // çantanın arkasına bağlı buz baltası
          pt(P.cyl, 0x6a6a7a, { p: [0.17, 1.18, -0.395], s: [0.035, 0.78, 0.035] }),
          pt(P.box, 0x8a8a9a, { p: [0.17, 1.57, -0.395], s: [0.26, 0.04, 0.035] }),
          pt(P.cone, 0x8a8a9a, { p: [0.32, 1.57, -0.395], r: [0, 0, -PI / 2], s: [0.05, 0.1, 0.05] }),
        ];
        for (const x of [-1, 1]) {
          parts.push(
            pt(P.box, DARK_O, { p: [x * 0.12, 1.1, 0.157], r: [0, x * 0.27, 0], s: [0.11, 0.1, 0.02] }), // göğüs cebi
            pt(P.box, 0x3a2a1a, { p: [x * 0.115, 1.05, 0.158], s: [0.05, 0.55, 0.014] }), // çanta askısı
            pt(P.cyl, 0xdce4f0, { p: [x * 0.13, 0.26, 0], s: [0.22, 0.18, 0.22] }), // kar tozluğu
            pt(P.sphere, 0x2a2a34, { p: ctr(pp[x < 0 ? 6 : 7]).toArray(), s: [0.15, 0.16, 0.15] }), // eldiven
          );
        }
        const g = new THREE.Group();
        g.add(k.mesh(parts));
        g.add(k.glowMesh([
          pt(P.torus, 0x6ae8ff, { p: [-0.078, 1.578, 0.2], r: [0, -0.38, 0], s: [0.12, 0.12, 0.35] }),
          pt(P.torus, 0x6ae8ff, { p: [0.078, 1.578, 0.2], r: [0, 0.38, 0], s: [0.12, 0.12, 0.35] }),
          pt(P.box, 0x6ae8ff, { p: [0, 1.58, 0.21], s: [0.06, 0.012, 0.012] }),
        ], 2));
        return g;
      },
    },
    {
      id: 'snowman',
      name: 'Kardan Adam',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const PI = Math.PI;
        const COAL = 0x1a1a22;
        const RED = 0xd8304a;
        const TWIG = 0x6a4a2a;
        // kafa küresi (r 0.24, y 1.42) ve orta küre (r 0.33, y 0.98) yüzeyinde ön z değerleri
        const onHead = (x, y) => Math.sqrt(Math.max(0, 0.24 * 0.24 - x * x - (y - 1.42) ** 2));
        const onMid = (y) => Math.sqrt(Math.max(0, 0.33 * 0.33 - (y - 0.98) ** 2));
        const parts = [
          pt(P.sphere, 0xffffff, { p: [0, 0.42, 0], s: [0.92, 0.84, 0.92] }),
          pt(P.sphere, 0xffffff, { p: [0, 0.98, 0], s: 0.66 }),
          pt(P.sphere, 0xffffff, { p: [0, 1.42, 0], s: 0.48 }),
          // havuç burun, kömür gözler, yanaklar
          pt(P.cone, 0xff8a2a, { p: [0, 1.405, 0.36], r: [PI / 2 + 0.1, 0, 0], s: [0.075, 0.28, 0.075] }),
          // atkı (boyuna oturur) ve göğse sarkan iki ucu
          pt(P.torus, RED, { p: [0, 1.2, 0], r: [PI / 2, 0, 0], s: [0.47, 0.47, 0.55] }),
          pt(P.box, RED, { p: [0.14, 1.13, 0.271], r: [-0.45, 0, 0.08], s: [0.1, 0.2, 0.03] }),
          pt(P.box, RED, { p: [0.14, 0.96, 0.31], r: [0.1, 0, 0.08], s: [0.1, 0.2, 0.03] }),
          pt(P.box, 0xffffff, { p: [0.14, 0.93, 0.317], r: [0.1, 0, 0.08], s: [0.102, 0.025, 0.032] }),
          // silindir şapka: kenar, gövde, kurdele
          pt(P.cyl, COAL, { p: [0, 1.585, -0.01], s: [0.46, 0.03, 0.46] }),
          pt(P.cyl, COAL, { p: [0, 1.74, -0.01], s: [0.3, 0.28, 0.3] }),
          pt(P.cyl, RED, { p: [0, 1.62, -0.01], s: [0.31, 0.055, 0.31] }),
        ];
        // gülümseme (kömür taneleri), gözler, yanaklar, düğmeler
        for (const x of [-0.1, -0.05, 0, 0.05, 0.1]) {
          const y = 1.335 + x * x * 4.5;
          parts.push(pt(P.sphere, COAL, { p: [x, y, onHead(x, y) + 0.004], s: 0.034 }));
        }
        for (const x of [-1, 1]) {
          parts.push(
            pt(P.sphere, COAL, { p: [x * 0.085, 1.47, onHead(0.085, 1.47)], s: 0.055 }),
            pt(P.sphere, 0xff9aa8, { p: [x * 0.14, 1.4, onHead(0.14, 1.4) - 0.005], s: [0.06, 0.04, 0.02] }),
          );
          // dal kol: gövdeden çıkar, ucunda üç parmak dal
          const a = 0.95;
          const dx = Math.sin(a);
          const dy = Math.cos(a);
          parts.push(
            pt(P.cyl, TWIG, { p: [x * (0.27 + dx * 0.275), 1.04 + dy * 0.275, 0], r: [0, 0, -x * a], s: [0.035, 0.55, 0.035] }),
            pt(P.cyl, TWIG, { p: [x * (0.27 + dx * 0.33 + 0.014), 1.04 + dy * 0.33 + 0.068, 0], r: [0, 0, -x * 0.2], s: [0.025, 0.14, 0.025] }),
          );
          const ex = 0.27 + dx * 0.55;
          const ey = 1.04 + dy * 0.55;
          for (const f of [0.45, 0.95, 1.45]) parts.push(pt(P.cyl, TWIG, { p: [x * (ex + Math.sin(f) * 0.065), ey + Math.cos(f) * 0.065, 0], r: [0, 0, -x * f], s: [0.022, 0.13, 0.022] }));
        }
        for (const y of [1.08, 0.94, 0.8]) parts.push(pt(P.sphere, COAL, { p: [0, y, onMid(y) + 0.005], s: 0.065 }));
        const g = new THREE.Group();
        g.add(k.mesh(parts));
        g.add(k.glowMesh([k.part(P.octa, 0x9ff4ff, { p: [0.095, 1.62, 0.13], s: 0.075 })], 2.8)); // şapka bandında buz kristali
        return g;
      },
    },
    {
      id: 'arcticFox',
      name: 'Kutup Tilkisi',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const PI = Math.PI;
        const fur = 0xf6f8ff;
        const shade = 0xd8e0f0;
        const DARK = 0x1a1a22;
        const parts = [
          pt(P.capsule, fur, { p: [0, 0.62, 0], r: [PI / 2, 0, 0], s: [0.42, 0.5, 0.4] }), // gövde
          pt(P.sphere, fur, { p: [0, 0.78, 0.36], s: [0.42, 0.46, 0.4] }), // göğüs
          pt(P.sphere, fur, { p: [0, 1.02, 0.52], s: [0.36, 0.32, 0.34] }), // baş
          // sivri burun, siyah burun ucu
          pt(P.cone, fur, { p: [0, 0.979, 0.769], r: [PI / 2 + 0.12, 0, 0], s: [0.16, 0.26, 0.14] }),
          pt(P.sphere, DARK, { p: [0, 0.964, 0.895], s: [0.06, 0.05, 0.05] }),
          // atkı boynu saran halka (boyun ekseninde) ve sarkan ucu
          pt(P.torus, 0x3a7ad8, { p: [0, 0.9, 0.44], r: [-0.98, 0, 0], s: [0.4, 0.4, 0.7] }),
          pt(P.box, 0x3a7ad8, { p: [0.1, 0.74, 0.545], r: [0.15, 0, 0.1], s: [0.1, 0.26, 0.03] }),
          // kabarık kuyruk (kıvrılarak yükselir)
          pt(P.sphere, fur, { p: [0, 0.64, -0.52], s: 0.24 }),
          pt(P.sphere, fur, { p: [0, 0.68, -0.72], s: 0.32 }),
          pt(P.sphere, fur, { p: [0, 0.82, -0.88], s: 0.38 }),
          pt(P.sphere, fur, { p: [0, 1.02, -0.95], s: 0.38 }),
          pt(P.sphere, fur, { p: [0, 1.22, -0.92], s: 0.32 }),
          pt(P.sphere, fur, { p: [0, 1.38, -0.84], s: 0.22 }),
        ];
        for (const x of [-1, 1]) {
          parts.push(
            // kulaklar ve iç kulak
            pt(P.cone, fur, { p: [x * 0.1, 1.235, 0.47], r: [0, 0, -x * 0.2], s: [0.12, 0.22, 0.07] }),
            pt(P.cone, 0xe8b8c8, { p: [x * 0.1, 1.225, 0.5], r: [0, 0, -x * 0.2], s: [0.07, 0.15, 0.03] }),
            pt(P.sphere, fur, { p: [x * 0.13, 0.98, 0.5], s: [0.12, 0.14, 0.14] }), // yanak tüyü
            // ön bacak ve pati
            pt(P.capsule, fur, { p: [x * 0.14, 0.27, 0.32], s: [0.12, 0.27, 0.12] }),
            pt(P.sphere, shade, { p: [x * 0.14, 0.045, 0.34], s: [0.12, 0.08, 0.17] }),
            // arka bacak: but, alt bacak, pati
            pt(P.sphere, fur, { p: [x * 0.17, 0.5, -0.28], s: [0.2, 0.3, 0.36] }),
            pt(P.capsule, fur, { p: [x * 0.15, 0.25, -0.32], s: [0.1, 0.25, 0.1] }),
            pt(P.sphere, shade, { p: [x * 0.15, 0.045, -0.3], s: [0.12, 0.08, 0.2] }),
          );
        }
        const g = new THREE.Group();
        g.add(k.mesh(parts));
        g.add(k.glowMesh([
          pt(P.sphere, 0x6affff, { p: [-0.075, 1.06, 0.665], s: [0.06, 0.07, 0.035] }),
          pt(P.sphere, 0x6affff, { p: [0.075, 1.06, 0.665], s: [0.06, 0.07, 0.035] }),
          pt(P.sphere, 0xbff8ff, { p: [0, 1.45, -0.8], s: 0.09 }), // kuyruk ucunda kırağı ışığı
        ], 2.6));
        return g;
      },
    },
  ];

  // --------------------------------------------------------------------------- engeller
  static obstacles = {
    // Düşen buz kütlesi: yönetici y'yi canlandırır ve zemin işaretini çizer
    iceFall: (k) => {
      const g = new THREE.Group();
      const spin = new THREE.Group();
      spin.position.y = 1.3;
      g.add(spin);
      const parts = [
        ice(0xe8f6ff, { s: [2.0, 2.1, 1.8] }, 0.22, 3.3),
        ice(0xffffff, { p: [0, 0.75, 0], s: [1.4, 0.55, 1.3] }, 0.2, 1.1, 0), // kar örtüsü
      ];
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU;
        const e = (i % 3 - 1) * 0.5;
        const L = 0.95 + (i % 2) * 0.22;
        parts.push(seg([0, 0, 0], [Math.cos(a) * Math.cos(e) * L, Math.sin(e) * L - 0.1, Math.sin(a) * Math.cos(e) * L], 0.22, i % 2 ? 0xbfe8ff : 0xd8f4ff, PRIM.octa));
      }
      parts.push(seg([0, -0.4, 0], [0.1, -1.25, 0.1], 0.3, 0xa8dcf8, PRIM.octa));
      spin.add(k.mesh(parts, { flat: true }));
      spin.add(k.glowMesh([
        k.part(k.PRIM.box, 0x7ae8ff, { p: [0.3, 0.1, 0.9], r: [0, 0, 0.6], s: [0.07, 0.8, 0.07] }),
        k.part(k.PRIM.box, 0x7ae8ff, { p: [-0.4, -0.2, 0.85], r: [0, 0, -0.4], s: [0.07, 0.7, 0.07] }),
        k.part(k.PRIM.box, 0x7ae8ff, { p: [0.85, 0, -0.3], r: [0.5, 0, 0], s: [0.07, 0.7, 0.07] }),
        k.part(k.PRIM.sphere, 0xbff8ff, { p: [0, 0, 0], s: 0.9 }),
      ], 2.6));
      // Düşerken arkasında kalan kırağı izi
      const trailMat = k.cachedMaterial('ice:frostTrail', () => {
        const m = k.vcBasic({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
        m.color.setScalar(1.4);
        return m;
      });
      const trail = new THREE.Group();
      trail.position.y = 1.3;
      trail.add(new THREE.Mesh(k.merge([
        k.part(k.PRIM.cone, 0x4a8ab8, { p: [0, 2.6, 0], s: [2.2, 5.2, 2.2] }),
        k.part(k.PRIM.cone, 0x9ad8ff, { p: [0, 1.8, 0], s: [1.2, 3.6, 1.2] }),
      ]), trailMat));
      g.add(trail);
      const h = k.halo(0x9ff4ff, 4, 0.55);
      h.position.y = 1.3;
      g.add(h);
      g.userData.animate = (st, t, dt) => {
        const fall = Math.min(1, Math.max(0, st.y) / 12);
        spin.rotation.y += dt * (0.3 + fall * 2.2);
        spin.rotation.z = Math.sin(t * 1.3) * 0.12 * fall;
        trail.visible = fall > 0.02;
        trail.scale.set(1, 0.2 + fall * 1.3, 1);
        h.scale.setScalar(3.6 + Math.sin(t * 6) * 0.3 + fall);
      };
      return g;
    },

    // Çatlayan buz (zamanlı): açıkken (o=1) levhalar ayrılıp batar, şeritte delik açılır
    crackedIce: (k) => {
      const g = new THREE.Group();
      const holeMat = k.cachedMaterial('ice:hole', () => new THREE.MeshBasicMaterial({ color: 0x041a30 }));
      const hole = new THREE.Mesh(new THREE.CircleGeometry(1.3, 24), holeMat);
      hole.rotation.x = -Math.PI / 2;
      hole.position.y = -0.12;
      const waterGlow = k.glowMesh([k.part(k.PRIM.torus, 0x2a9ad8, { r: [Math.PI / 2, 0, 0], s: [2.45, 2.45, 0.6] })], 1.6);
      waterGlow.position.y = -0.1;
      g.add(hole, waterGlow);
      // Dört levha parçası, her biri kendi pivotunda
      const slabs = [];
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const pv = new THREE.Group();
        pv.position.set(sx * 0.64, -0.12, sz * 0.67);
        const parts = [
          k.part(k.PRIM.box, 0xcfeefc, { s: [1.24, 0.34, 1.3] }),
          k.part(k.PRIM.box, 0xf4fbff, { p: [0, 0.175, 0], s: [1.16, 0.02, 1.22] }),
          k.part(k.PRIM.box, 0x8ac0e0, { p: [sx * -0.15, 0.19, sz * 0.1], r: [0, 0.6 * sx * sz, 0], s: [0.03, 0.01, 0.9] }), // kılcal çatlak
          k.part(k.PRIM.tetra, 0xe8f8ff, { p: [sx * 0.45, 0.22, sz * 0.5], r: [0.3, sx, 0], s: 0.25 }),
          k.part(k.PRIM.sphereLow, 0xffffff, { p: [sx * 0.3, 0.18, sz * 0.4], s: [0.5, 0.08, 0.4] }),
        ];
        pv.add(k.mesh(parts, { flat: true }));
        g.add(pv);
        slabs.push({ pv, sx, sz });
      }
      // Parlayan çatlak ağı
      const crackParts = [];
      let px = 0;
      for (let i = 0; i < 5; i++) {
        const nx = (i % 2 ? 0.08 : -0.08);
        crackParts.push(k.part(k.PRIM.box, 0x9ff4ff, { p: [(px + nx) / 2, 0.075, -1.4 + i * 0.7], r: [0, nx * 2, 0], s: [0.06, 0.03, 0.75] }));
        px = nx;
      }
      for (let i = 0; i < 4; i++) crackParts.push(k.part(k.PRIM.box, 0x9ff4ff, { p: [-1.05 + i * 0.7, 0.075, (i % 2 ? 0.06 : -0.06)], r: [0, Math.PI / 2 + (i % 2 ? 0.15 : -0.15), 0], s: [0.06, 0.03, 0.72] }));
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + Math.PI / 4;
        crackParts.push(k.part(k.PRIM.box, 0xd8fbff, { p: [Math.cos(a) * 0.5, 0.075, Math.sin(a) * 0.5], r: [0, -a + Math.PI / 2, 0], s: [0.05, 0.03, 0.8] }));
      }
      const cracks = k.glowMesh(crackParts, 3.2);
      g.add(cracks);
      // Uyarı kristalleri
      const posts = k.glowMesh([
        ...crystal([-1.5, 0, 0.3], [-1.52, 1.2, 0.3], 0.13, 0xff5a3a, 0xffc04a),
        ...crystal([1.5, 0, 0.3], [1.52, 1.2, 0.3], 0.13, 0xff5a3a, 0xffc04a),
      ], 2.8);
      g.add(posts);
      g.userData.animate = (st, t) => {
        const o = st.open ?? (st.active ? 1 : 0);
        for (const s of slabs) {
          s.pv.position.set(s.sx * (0.64 + o * 0.22), -0.12 - o * 0.42, s.sz * (0.67 + o * 0.3));
          s.pv.rotation.z = s.sx * o * 0.4;
          s.pv.rotation.x = -s.sz * o * 0.4;
        }
        const hs = Math.max(0.01, o);
        hole.scale.set(hs, hs, 1);
        waterGlow.scale.set(hs, 1, hs);
        waterGlow.visible = o > 0.05;
        // Aktifken çatlaklar parlar: kilitliyken sabit, değilse nabız gibi
        cracks.visible = st.active || o > 0.05;
        const pulse = st.locked ? 1 : 0.75 + 0.25 * Math.sin(t * 14);
        cracks.scale.set(1 + o * 0.3, 1, (1 + o * 0.3) * pulse);
        posts.visible = st.active && (st.locked || (o > 0.3 && Math.sin(t * 10) > 0));
      };
      return g;
    },

    // Buz sivrileri (sabit): yerden fırlamış keskin kristal kümesi
    iceSpikes: (k) => {
      const g = new THREE.Group();
      const parts = [ice(0xf4fbff, { p: [0, 0.05, 0], s: [2.4, 0.5, 1.9] }, 0.2, 2.7)];
      const tips = [];
      const defs = [[-0.95, 0.2, 1.6, 0.24, -0.2], [-0.5, -0.3, 2.6, 0.3, -0.1], [0, 0.25, 3.3, 0.36, 0], [0.5, -0.25, 2.4, 0.28, 0.1], [0.95, 0.15, 1.7, 0.24, 0.2], [-0.2, -0.6, 1.4, 0.22, -0.05], [0.35, 0.65, 1.2, 0.2, 0.1]];
      for (const [x, z, h, rr, lean] of defs) {
        const tip = [x + lean * h * 0.3, h, z + 0.12 * h * 0.3];
        parts.push(...crystal([x, 0, z], tip, rr, h > 2.5 ? 0xbfe8ff : 0xd8f4ff, 0xffffff, 0.4));
        tips.push(k.part(k.PRIM.octa, 0xbff8ff, { p: tip, s: [0.12, 0.3, 0.12] }));
      }
      g.add(k.mesh(parts, { flat: true }));
      const tipMesh = k.glowMesh(tips, 3);
      g.add(tipMesh);
      const h = k.halo(0x9ff4ff, 3.5, 0.35);
      h.position.y = 1.6;
      g.add(h);
      g.userData.animate = (st, t) => {
        h.scale.setScalar(3.2 + Math.sin(t * 2.4) * 0.5);
        tipMesh.visible = Math.sin(t * 3.1) > -0.6;
      };
      return g;
    },
  };
}
