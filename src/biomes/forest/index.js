// 9.6 ZÜMRÜT ORMAN — yaşlı, nemli bir yağmur ormanı.
// Sahne Blender modelleriyle kurulur (tools/blender/orman_parcalar.py → public/models/orman_*.glb):
// kızıl kabuklu dev sekoyalar, koyu ladinler, rayın üstünde dalları birleşen yaşlı ağaç kemeri, kılıç eğreltileri,
// devrik yosunlu kütükler, yosunlu kayalar, biyolüminesan mantarlar; uzakta şelaleli uçurumlar ve ağaç silüetleri.
// Model yüklenemezse (ör. testte) o tür boş geometriyle kurulur ve hiçbir şey çizmez.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';
import { hasModel, modelGeometries } from '../../core/AssetManager.js';

const { part, merge, PRIM } = kit;
const TAU = Math.PI * 2;
const GROUND_Y = -0.4;

// Blender paletiyle aynı adlar (orman_parcalar.py PAL); oyunda materyal yuvası → köşe rengi
const COL = {
  kabuk: 0x6a4130,
  kabuk_koyu: 0x3f2a20,
  yosun: 0x41592b,
  yosun_koyu: 0x5d6e3e,
  yaprak: 0x2f5a2c,
  yaprak_acik: 0x46793a,
  ladin: 0x24432c,
  ladin_acik: 0x2f5636,
  egrelti: 0x3c7a30,
  egrelti_acik: 0x6aa645,
  kaya: 0x6b7065,
  odun: 0xa8805a,
  raf_mantar: 0xc9a77a,
  mantar_sap: 0xe9e3cf,
  mantar_sapka: 0x8ff0d2,
  mantar_alt: 0xd8fff0,
  ucurum: 0x5f6b60,
};

// ----------------------------------------------------------------------------- yardımcılar

/** Köşe renklerini çarpar (1'in üstü → HDR, bloom ile parlar). */
function boost(geo, k) {
  const a = geo.attributes.color.array;
  for (let i = 0; i < a.length; i++) a[i] *= k;
  return geo;
}

/**
 * Blender modelini materyal yuvası başına renklenmiş tek geometriye çevirir (InstancedMesh için).
 * @param {string} name model adı
 * @param {{lod?:number, colors?:object, mul?:object, t?:object}} o colors: yuva → renk, mul: yuva → parlaklık çarpanı
 * @returns {THREE.BufferGeometry} model yoksa boş geometri
 */
function modelGeo(name, { lod = 0, colors = {}, mul = {}, t = {} } = {}) {
  const geos = modelGeometries(name, lod);
  if (!geos) return new THREE.BufferGeometry();
  const parts = [];
  for (const [slot, g] of Object.entries(geos)) {
    const p = part(g, colors[slot] ?? COL[slot] ?? 0xffffff, t);
    g.dispose();
    if (mul[slot]) boost(p, mul[slot]);
    parts.push(p);
  }
  return merge(parts);
}

/** Uzak katman için: sahte güneş gölgelemesi + sis rengine karışma (MeshBasic, sis kapalı). */
function shadeFar(geo, fog, mix) {
  const c = geo.attributes.color;
  const n = geo.attributes.normal;
  if (!c) return geo;
  const L = new THREE.Vector3(0.35, 0.75, 0.55).normalize();
  const f = new THREE.Color(fog);
  for (let i = 0; i < c.count; i++) {
    const d = Math.max(0, n.getX(i) * L.x + n.getY(i) * L.y + n.getZ(i) * L.z);
    const k = 0.6 + 0.4 * d;
    c.setXYZ(i, c.getX(i) * k * (1 - mix) + f.r * mix, c.getY(i) * k * (1 - mix) + f.g * mix, c.getZ(i) * k * (1 - mix) + f.b * mix);
  }
  c.needsUpdate = true;
  return geo;
}

// Uçlara doğru incelen silindir (üst = b ucu ince) — yolcu/engel modellerinde kullanılır
const TAPER = new THREE.CylinderGeometry(0.32, 0.5, 1, 7);
const HALF_DOME = new THREE.SphereGeometry(0.5, 10, 5, 0, TAU, 0, Math.PI / 2);
const _Y = new THREE.Vector3(0, 1, 0);

/** a→b arasına yönlendirilmiş silindir parçası. */
function seg(a, b, r, color, geo = PRIM.cylLow) {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = dir.length();
  dir.normalize();
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(_Y, dir));
  return part(geo, color, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r: [e.x, e.y, e.z], s: [r * 2, len * 1.04, r * 2] });
}

/** Noktalar boyunca incelen zincir (kök, sarmaşık, sap, boynuz). */
function chain(pts, r0, r1, color, joints = true) {
  const out = [];
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) {
    const r = r0 + (r1 - r0) * (i / Math.max(1, n - 1));
    out.push(seg(pts[i], pts[i + 1], r, color, TAPER));
    if (joints && i > 0) out.push(part(PRIM.sphereLow, color, { p: pts[i], s: r * 1.9 }));
  }
  return out;
}

/** Yaprak: tabandan dışarı eğik (tilt: dikeyden açı, yaw: yön). */
function leaf(len, width, tilt, yaw, base, color, thin = 0.06) {
  const dx = -Math.sin(tilt) * Math.cos(yaw);
  const dy = Math.cos(tilt);
  const dz = Math.sin(tilt) * Math.sin(yaw);
  return part(PRIM.ico, color, { p: [base[0] + dx * len * 0.5, base[1] + dy * len * 0.5, base[2] + dz * len * 0.5], r: [0, yaw, tilt], s: [thin, len, width] });
}

// Akan su gölgelendiricisi (uzak şelaleler)
const WATER_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const WATER_FRAG = /* glsl */ `
uniform float uTime; varying vec2 vUv;
void main() {
  float s1 = fract(vUv.y * 5.0 + uTime * 0.8 + sin(vUv.x * 40.0) * 0.15);
  float s2 = fract(vUv.y * 11.0 + uTime * 1.3 + sin(vUv.x * 23.0 + 1.3) * 0.2);
  float a = 0.5 + 0.3 * smoothstep(0.7, 1.0, s1) + 0.2 * smoothstep(0.8, 1.0, s2);
  float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x) * smoothstep(0.0, 0.08, vUv.y);
  vec3 col = mix(vec3(0.62, 0.92, 0.88), vec3(1.15, 1.2, 1.15), smoothstep(0.65, 1.0, s1));
  gl_FragColor = vec4(col, a * edge);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ----------------------------------------------------------------------------- biyom

export default class ForestBiome extends BiomeVisual {
  static id = 'forest';

  buildProps() {
    const lit = (opts = {}) => kit.vcStandard({ roughness: 0.92, metalness: 0, ...opts });
    const barkTints = [0xffffff, 0xf2ece4, 0xe6e8dc, 0xfff6ec];

    // 1) Dev sekoyalar — rayın yakınında tam ayrıntı, geride sade sürümler (LOD1, LOD2)
    const trees = [
      ['sekoyaYakin', 0, 3, 15, 28],
      ['sekoyaOrta', 1, 5, 28, 56],
      ['sekoyaUzak', 2, 8, 56, 120],
    ];
    for (const [name, lod, n, x0, x1] of trees) {
      this.addKind({
        name,
        geometry: modelGeo('orman_agac', { lod }),
        material: lit(),
        perChunk: n,
        sway: 0.04,
        colors: true,
        place: (c) => {
          for (let i = 0; i < n; i++) c.add(c.sideX(x0, x1), GROUND_Y - 0.1 * lod, c.d(), { rotY: c.rng.range(0, TAU), scale: c.rng.range(0.85, 1.3), color: c.rng.pick(barkTints) });
        },
      });
    }

    // 2) Ladinler — orta kat
    this.addKind({
      name: 'ladin',
      geometry: modelGeo('orman_ladin'),
      material: lit({ side: THREE.DoubleSide }),
      perChunk: 6,
      sway: 0.12,
      colors: true,
      place: (c) => {
        const tints = [0xffffff, 0xe8f2ea, 0xf4fff0];
        for (let i = 0; i < 6; i++) c.add(c.sideX(13, 75), GROUND_Y - 0.1, c.d(), { rotY: c.rng.range(0, TAU), scale: c.rng.range(0.7, 1.2), color: c.rng.pick(tints) });
      },
    });

    // 3) Rayın üstünde dalları birleşen iki yaşlı ağaç (koridorda y ≥ 9)
    this.addKind({
      name: 'agacKemer',
      geometry: modelGeo('orman_kemer'),
      material: lit({ side: THREE.DoubleSide }),
      perChunk: 1,
      sway: 0.02,
      place: (c) => {
        if (c.rng.chance(0.5)) c.add(0, GROUND_Y - 0.1, c.start + c.rng.range(10, c.len - 10), { rotY: (c.rng.chance(0.5) ? 0 : Math.PI) + c.rng.range(-0.1, 0.1) });
      },
    });

    // 4) Kılıç eğreltileri — rayın kıyısından ormanın içine
    this.addKind({
      name: 'egrelti',
      geometry: modelGeo('orman_egrelti'),
      material: lit({ roughness: 0.8, side: THREE.DoubleSide }),
      perChunk: 28,
      sway: 0.7,
      colors: true,
      place: (c) => {
        const tints = [0xffffff, 0xe4f4d8, 0xd6e8c8, 0xf0ffe4];
        for (let i = 0; i < 28; i++) {
          // rayın kıyısında yoğun, içeride seyrek
          const x = (c.rng.next() < 0.5 ? -1 : 1) * (9.4 + Math.pow(c.rng.next(), 1.6) * 34);
          c.add(x, GROUND_Y - 0.12, c.d(), { rotY: c.rng.range(0, TAU), scale: c.rng.range(1.0, 1.9), color: c.rng.pick(tints) });
        }
      },
    });

    // 5) Devrik yosunlu kütükler (≈8 m; ucu koridora girmesin diye |x| ≥ 14)
    this.addKind({
      name: 'kutuk',
      geometry: modelGeo('orman_kutuk'),
      material: lit(),
      perChunk: 3,
      place: (c) => {
        const n = c.rng.int(1, 3);
        for (let i = 0; i < n; i++) c.add(c.sideX(14, 55), GROUND_Y - 0.2, c.d(), { rotY: c.rng.range(0, TAU), scale: c.rng.range(0.85, 1.15) });
      },
    });

    // 6) Yosunlu kaya öbekleri
    this.addKind({
      name: 'kaya',
      geometry: modelGeo('orman_kaya'),
      material: lit({ roughness: 0.95 }),
      perChunk: 3,
      colors: true,
      place: (c) => {
        const tints = [0xffffff, 0xeef0e6, 0xe2e6dc];
        const n = c.rng.int(1, 3);
        for (let i = 0; i < n; i++) c.add(c.sideX(12.5, 60), GROUND_Y - 0.3, c.d(), { rotY: c.rng.range(0, TAU), scale: c.rng.range(0.6, 1.3), color: c.rng.pick(tints) });
      },
    });

    // 7) Biyolüminesan mantar öbekleri — ışıksız malzeme, şapkalar HDR (bloom ile parlar)
    this.addKind({
      name: 'mantar',
      geometry: modelGeo('orman_mantar', { mul: { mantar_sap: 0.55, mantar_sapka: 1.7, mantar_alt: 2.3 } }),
      material: kit.vcBasic(),
      perChunk: 8,
      colors: true,
      place: (c) => {
        const tints = [0xffffff, 0xffffff, 0xc8f0ff, 0xe4ffc8];
        for (let i = 0; i < 8; i++) {
          const x = c.sideX(9.6, 32);
          c.add(x, GROUND_Y - 0.08, c.d(), { rotY: c.rng.range(0, TAU), scale: Math.max(0.6, Math.min(c.rng.range(0.8, 1.9), (Math.abs(x) - 8.5) / 1.2)), color: c.rng.pick(tints) });
        }
      },
    });
  }

  buildFar() {
    const FOG = 0x5e9a6e;
    const basic = () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const waterMat = new THREE.ShaderMaterial({ uniforms: { uTime: this.uTime }, vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, transparent: true, depthWrite: false, fog: false });
    const rnd = Math.random;

    // Şelaleli yosunlu uçurumlar (yarığı modelin x = 0'ında; yüzü +z'ye, rayın geldiği yöne bakar)
    const cliffGeo = shadeFar(modelGeo('orman_ucurum'), FOG, 0.38);
    const cliffMat = basic();
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(cliffGeo, cliffMat));
      const fall = new THREE.Mesh(new THREE.PlaneGeometry(16, 112), waterMat);
      fall.position.set(0, 44, -9);
      g.add(fall);
      const mist = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.glowTexture(), color: 0xd8fff0, transparent: true, opacity: 0.5, depthWrite: false, fog: false }));
      mist.scale.set(70, 30, 1);
      mist.position.set(0, -4, 0);
      g.add(mist);
      g.position.set((i ? 1 : -1) * (250 + rnd() * 60), -4, -620 - i * 180);
      g.rotation.y = (i ? -1 : 1) * 0.45;
      g.scale.setScalar(0.9 + rnd() * 0.2);
      this.addFar(g, { parallax: 0.03, zMin: -950, zMax: -480 });
    }

    // Uzak orman silüetleri: sekoya ve ladin modellerinin sade sürümleri, sisle kaynaşan katmanlar
    const treeFar = hasModel('orman_agac') && hasModel('orman_ladin');
    for (let i = 0; i < 4; i++) {
      const parts = [];
      if (treeFar) {
        for (let k = 0; k < 9; k++) {
          const x = (k - 4) * 24 + (rnd() - 0.5) * 14;
          const s = 2.0 + rnd() * 1.0;
          parts.push(modelGeo('orman_agac', { lod: 2, t: { p: [x, -2, rnd() * 24], r: [0, rnd() * TAU, 0], s } }));
          if (k % 2 === 0) parts.push(modelGeo('orman_ladin', { t: { p: [x + 11, -2, 10 + rnd() * 14], r: [0, rnd() * TAU, 0], s: 2.6 + rnd() } }));
        }
      }
      const geo = shadeFar(merge(parts), FOG, 0.62 + i * 0.06);
      const m = new THREE.Mesh(geo, basic());
      m.position.set((i % 2 ? 1 : -1) * (150 + rnd() * 140), 0, -380 - i * 150);
      this.addFar(m, { parallax: 0.07, zMin: -1000, zMax: -300 });
    }
  }

  buildLife() {
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);

    // Ateş böceği kümeleri — kameraya dönük parıltı kartları
    const flyMat = new THREE.MeshBasicMaterial({ map: kit.glowTexture(), color: 0xd8ff6a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    flyMat.color.multiplyScalar(2.6);
    this.flyPer = 16;
    this.flyClusters = Array.from({ length: 6 }, (_, i) => ({ c: new THREE.Vector3((i % 2 ? 1 : -1) * (12 + i * 4), 2 + (i % 3), -40 - i * 45), drift: new THREE.Vector3((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6) }));
    this.flyCount = this.flyPer * this.flyClusters.length;
    this.flies = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.55, 0.55), flyMat, this.flyCount);
    this.flies.frustumCulled = false;
    this.flyData = Array.from({ length: this.flyCount }, () => ({ ox: (Math.random() - 0.5) * 9, oy: Math.random() * 4, oz: (Math.random() - 0.5) * 9, ph: Math.random() * 6.28, w: 0.6 + Math.random() * 1.2, blink: 1.5 + Math.random() * 2.5 }));

    // Kelebekler — sol/sağ kanat InstancedMesh
    const wingGeo = (s) => {
      const g = new THREE.BufferGeometry();
      // üst ve alt kanat lobları (iki üçgen çifti)
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.05, s * 0.55, 0.02, 0.38, s * 0.62, 0, -0.08, 0, 0, 0.05, s * 0.62, 0, -0.08, 0, 0, -0.1, 0, 0, -0.1, s * 0.62, 0, -0.08, s * 0.35, -0.02, -0.42], 3));
      g.computeVertexNormals();
      return g;
    };
    const wingMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    wingMat.color.setScalar(1.35);
    this.bflyCount = 14;
    this.wingL = new THREE.InstancedMesh(wingGeo(1), wingMat, this.bflyCount);
    this.wingR = new THREE.InstancedMesh(wingGeo(-1), wingMat, this.bflyCount);
    this.wingL.frustumCulled = this.wingR.frustumCulled = false;
    const cols = [0xff7ad0, 0x7ae8ff, 0xfff07a, 0xb08aff, 0xff9a5a];
    const col = new THREE.Color();
    this.bflies = Array.from({ length: this.bflyCount }, (_, i) => {
      col.set(cols[i % cols.length]);
      this.wingL.setColorAt(i, col);
      this.wingR.setColorAt(i, col);
      return { pos: new THREE.Vector3((i % 2 ? 1 : -1) * (10 + Math.random() * 25), 1 + Math.random() * 5, -20 - Math.random() * 200), ph: Math.random() * 6.28, sp: 1.5 + Math.random() * 2, yaw: Math.random() * 6.28 };
    });
    this.life.add(this.flies, this.wingL, this.wingR);
  }

  updateLife(dt, t, view) {
    const cam = view.camera.position;
    const m = this._m;
    // Ateş böcekleri
    this._q.copy(view.camera.quaternion);
    let k = 0;
    for (const cl of this.flyClusters) {
      cl.c.addScaledVector(cl.drift, dt);
      if (cl.c.z > cam.z + 20) {
        cl.c.set(cam.x + (Math.random() < 0.5 ? -1 : 1) * (11 + Math.random() * 28), GROUND_Y + 1 + Math.random() * 3, cam.z - 160 - Math.random() * 120);
      }
      for (let i = 0; i < this.flyPer; i++, k++) {
        const f = this.flyData[k];
        this._v.set(cl.c.x + f.ox + Math.sin(t * f.w + f.ph) * 1.2, cl.c.y + f.oy + Math.sin(t * f.w * 1.3 + f.ph * 2) * 0.6, cl.c.z + f.oz + Math.cos(t * f.w * 0.8 + f.ph) * 1.2);
        // Yavaş yanıp sönme
        const b = Math.sin(t * f.blink + f.ph);
        this._s.setScalar(b > -0.3 ? 0.55 + 0.45 * b : 0.05);
        m.compose(this._v, this._q, this._s);
        this.flies.setMatrixAt(k, m);
      }
    }
    this.flies.instanceMatrix.needsUpdate = true;

    // Kelebekler
    this._s.setScalar(1);
    for (let i = 0; i < this.bflyCount; i++) {
      const b = this.bflies[i];
      b.yaw += Math.sin(t * 0.7 + b.ph) * dt * 0.9;
      b.pos.x += Math.sin(b.yaw) * b.sp * dt;
      b.pos.z += Math.cos(b.yaw) * b.sp * dt;
      if (b.pos.z > cam.z + 15 || Math.abs(b.pos.x - cam.x) < 9) {
        if (b.pos.z > cam.z + 15) b.pos.z = cam.z - 120 - Math.random() * 120;
        b.pos.x = cam.x + (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 25);
      }
      const y = b.pos.y + Math.sin(t * 3 + b.ph) * 0.35;
      const flap = Math.sin(t * 15 + b.ph) * 1.0;
      this._v.set(b.pos.x, y, b.pos.z);
      this._e.set(0, b.yaw, flap);
      this._q.setFromEuler(this._e);
      m.compose(this._v, this._q, this._s);
      this.wingL.setMatrixAt(i, m);
      this._e.set(0, b.yaw, -flap);
      this._q.setFromEuler(this._e);
      m.compose(this._v, this._q, this._s);
      this.wingR.setMatrixAt(i, m);
    }
    this.wingL.instanceMatrix.needsUpdate = true;
    this.wingR.instanceMatrix.needsUpdate = true;
  }

  /** Binlerce ateş böceği aynı anda yerden havalanır. */
  createSpectacle(view) {
    const N = 2200;
    const pos = new Float32Array(N * 3).fill(-1000);
    const col = new Float32Array(N * 3);
    const base = new Float32Array(N * 3);
    const bx = new Float32Array(N);
    const by = new Float32Array(N);
    const bz = new Float32Array(N);
    const vy = new Float32Array(N);
    const ph = new Float32Array(N);
    const born = new Float32Array(N).fill(-1);
    const palette = [new THREE.Color(0xd8ff6a), new THREE.Color(0x8affc4), new THREE.Color(0xfff2a0), new THREE.Color(0xb8ff8a)];
    for (let i = 0; i < N; i++) {
      const c = palette[i % 4];
      base[i * 3] = c.r;
      base[i * 3 + 1] = c.g;
      base[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
    const colAttr = new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('color', colAttr);
    const mat = new THREE.PointsMaterial({ size: 0.7, map: kit.glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    mat.color.setScalar(2.4);
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    view.scene.add(points);

    const DURATION = 15;
    const SPAWN_TIME = 5;
    let t = 0;
    let spawned = 0;
    let emitAcc = 0;
    let chimed = false;
    const em = { x: 0, y: 0, z: 0, count: 18, speed: 2.5, spread: [2.5, 0.6, 2.5], dir: [0, 1, 0], color: 0xd8ff6a, color2: 0x8affc4, life: 3.2, size: 0.55, sizeEnd: 0.1, gravity: -0.7, drag: 0.3 };
    view.bus?.emit('sfx', { id: 'sparkle' });

    return {
      update(dt) {
        t += dt;
        const cam = view.camera.position;
        // Dalga dalga doğum: rayın iki yanında yerden
        const target = Math.min(N, Math.floor((t / SPAWN_TIME) * N));
        while (spawned < target) {
          const i = spawned++;
          const side = Math.random() < 0.5 ? -1 : 1;
          bx[i] = cam.x + side * (8.5 + Math.pow(Math.random(), 1.5) * 60);
          bz[i] = cam.z - 25 - Math.random() * 230;
          by[i] = GROUND_Y + Math.random() * 0.6;
          vy[i] = 1.2 + Math.random() * 3.2;
          ph[i] = Math.random() * 6.28;
          born[i] = t;
        }
        const fade = Math.min(1, Math.max(0, (DURATION - t) / 3));
        for (let i = 0; i < spawned; i++) {
          const age = t - born[i];
          const sw = 0.6 + age * 0.35;
          pos[i * 3] = bx[i] + Math.sin(age * 1.3 + ph[i]) * sw;
          pos[i * 3 + 1] = by[i] + vy[i] * age + 0.12 * age * age;
          pos[i * 3 + 2] = bz[i] + Math.cos(age * 1.1 + ph[i]) * sw;
          const fl = (0.5 + 0.5 * Math.sin(t * 7 + ph[i] * 3)) * Math.min(1, age * 2) * fade;
          col[i * 3] = base[i * 3] * fl;
          col[i * 3 + 1] = base[i * 3 + 1] * fl;
          col[i * 3 + 2] = base[i * 3 + 2] * fl;
        }
        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
        // Parçacık patlamaları: yerden yükselen kıvılcım sütunları
        const p = view.particles;
        if (p && t < SPAWN_TIME + 3) {
          emitAcc += dt;
          while (emitAcc > 0.07) {
            emitAcc -= 0.07;
            const side = Math.random() < 0.5 ? -1 : 1;
            em.x = cam.x + side * (9 + Math.random() * 30);
            em.y = GROUND_Y + 0.3;
            em.z = cam.z - 20 - Math.random() * 90;
            p.glow.emit(em);
          }
        }
        if (!chimed && t > 2.5) {
          chimed = true;
          view.bus?.emit('sfx', { id: 'chime' });
        }
        return t < DURATION;
      },
      dispose() {
        view.scene.remove(points);
        geo.dispose();
        mat.dispose();
      },
    };
  }

  // --------------------------------------------------------------------------- yolcular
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
    const torsoZ = (x, y) => {
      let e = 1 - (x / 0.24) ** 2;
      if (y > 1.21) e -= ((y - 1.21) / 0.21) ** 2;
      if (y < 0.79) e -= ((0.79 - y) / 0.21) ** 2;
      return 0.17 * Math.sqrt(Math.max(e, 0.02)) + 0.008;
    };
    const strap = (a, b, w, color, n = 4) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        const p0 = lp(a, b, i / n);
        const p1 = lp(a, b, (i + 1) / n);
        const mx = (p0[0] + p1[0]) / 2;
        const my = (p0[1] + p1[1]) / 2;
        const dx = p1[0] - p0[0];
        const dy = p1[1] - p0[1];
        out.push(part(PRIM.box, color, { p: [mx, my, torsoZ(mx, my)], r: [0, 0, Math.atan2(-dx, dy)], s: [w, Math.hypot(dx, dy) * 1.15, 0.016] }));
      }
      return out;
    };
    // kafaya oturan, geriye yatık yarım küre (saç/başlık)
    const DOME = new THREE.SphereGeometry(0.5, 18, 10, 0, TAU, 0, Math.PI * 0.56);

    return [
      {
        id: 'forestSpirit',
        name: 'Orman Ruhu',
        build: (k) => {
          const g = new THREE.Group();
          // bacaklar atılır: gövde, kollar, kafa, eller, boyun kalır
          const parts = [...k.personParts({ body: 0x7affc8, skin: 0xb8ffe0, legs: 0x5ae8b0, face: false }).slice(2)];
          // bacak yerine süzülen, uca doğru incelen dumanlı kuyruk
          [[0.45, [0.26, 0.28, 0.22], 0], [0.3, [0.2, 0.26, 0.17], -0.03], [0.17, [0.14, 0.22, 0.12], -0.07], [0.06, [0.08, 0.16, 0.07], -0.12]].forEach(([y, s, z], i) => {
            parts.push(part(PRIM.sphere, i % 2 ? 0x5ae8b0 : 0x6affc0, { p: [0, y, z], s }));
          });
          // yaprak etek: belden dışa doğru sarkan sekiz yaprak
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU;
            parts.push(part(PRIM.sphereLow, i % 2 ? 0x5aff9a : 0x9aff7a, { p: [Math.cos(a) * 0.21, 0.66, Math.sin(a) * 0.21], r: [-Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45], s: [0.12, 0.3, 0.035] }));
          }
          // sarmaşık kemer, yaprak yaka ve çapraz sarmaşık
          parts.push(part(PRIM.torus, 0x9aff7a, { p: [0, 0.8, 0], r: [Math.PI / 2, 0, 0], s: [0.5, 0.36, 0.2] }));
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * TAU + 0.3;
            parts.push(part(PRIM.sphereLow, i % 2 ? 0x5aff9a : 0x9aff7a, { p: [Math.cos(a) * 0.15, 1.37, Math.sin(a) * 0.15], r: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9], s: [0.09, 0.2, 0.03] }));
          }
          parts.push(...strap([0.17, 1.3], [-0.15, 0.86], 0.03, 0x3fd88a));
          for (const [x, y, rz] of [[0.1, 1.2, 0.5], [-0.0, 1.07, -0.5], [-0.08, 0.94, 0.5]]) {
            parts.push(part(PRIM.sphereLow, 0x9aff7a, { p: [x, y, torsoZ(x, y) + 0.01], r: [0, 0, rz], s: [0.1, 0.05, 0.02] }));
          }
          // saç: kafaya oturan kubbe ve arkaya sarkan iki sarmaşık lülesi
          parts.push(part(DOME, 0x5aff9a, { p: [0, 1.555, -0.01], r: [-0.42, 0, 0], s: [0.45, 0.45, 0.45] }));
          for (const sx of [-1, 1]) parts.push(limb([sx * 0.12, 1.5, -0.13], [sx * 0.15, 1.2, -0.2], 0.03, 0x3fd88a));
          // yapraklı taç: tabanı kafaya değen, dışa yatık yapraklar
          for (let i = 0; i < 7; i++) {
            const a = (i / 7) * TAU;
            parts.push(part(PRIM.sphereLow, i % 2 ? 0x9aff7a : 0x5aff9a, { p: [Math.cos(a) * 0.12, 1.86, -0.04 + Math.sin(a) * 0.12], r: [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6], s: [0.11, i % 2 ? 0.3 : 0.38, 0.05] }));
          }
          g.add(new THREE.Mesh(k.merge(parts), k.ghostMaterial()));
          g.add(k.glowMesh([
            part(PRIM.sphere, 0xffffff, { p: [-0.08, 1.58, 0.19], s: [0.07, 0.1, 0.04] }),
            part(PRIM.sphere, 0xffffff, { p: [0.08, 1.58, 0.19], s: [0.07, 0.1, 0.04] }),
            part(PRIM.sphere, 0xd8ff6a, { p: [0, 1.5, 0.19], s: [0.06, 0.025, 0.02] }), // gülüş
            part(PRIM.sphere, 0xd8ff6a, { p: [0, 1.1, 0.18], s: 0.09 }), // kalp ışığı
            part(PRIM.sphere, 0xd8ff6a, { p: [0.36, 1.62, 0.1], s: 0.045 }), // ateşböcekleri
            part(PRIM.sphere, 0xd8ff6a, { p: [-0.36, 1.3, 0.14], s: 0.04 }),
            part(PRIM.sphere, 0xd8ff6a, { p: [0.34, 0.95, 0.2], s: 0.04 }),
            part(PRIM.sphere, 0xd8ff6a, { p: [-0.3, 1.78, 0.05], s: 0.035 }),
          ], 3));
          const h = k.halo(0x7affc8, 2.6, 0.45);
          h.position.y = 1.2;
          g.add(h);
          return g;
        },
      },
      {
        id: 'fairy',
        name: 'Peri',
        build: (k) => {
          const g = new THREE.Group();
          const s = 0.62;
          const lift = 0.55; // havada süzülür
          const body = k.personParts({ body: 0xff9ad8, skin: 0xffd8c0, legs: 0xffd8c0, scale: s, shoes: 0xff7ac8 }).map((p) => {
            p.translate(0, lift, 0);
            return p;
          });
          const parts = [...body];
          // çiçek etek: kuşağın altında dışa açılan taç yapraklar ve altında yeşil çanak yaprakları
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU;
            parts.push(part(PRIM.sphereLow, i % 2 ? 0xff7ac8 : 0xffa8e0, { p: [Math.cos(a) * 0.22, lift + 0.38, Math.sin(a) * 0.22], r: [-Math.sin(a) * 0.55, 0, Math.cos(a) * 0.55], s: [0.13, 0.26, 0.035] }));
            const b = a + Math.PI / 8;
            parts.push(part(PRIM.sphereLow, 0x7ae860, { p: [Math.cos(b) * 0.24, lift + 0.32, Math.sin(b) * 0.24], r: [-Math.sin(b) * 0.8, 0, Math.cos(b) * 0.8], s: [0.08, 0.18, 0.03] }));
          }
          parts.push(
            part(PRIM.torus, 0x9aff7a, { p: [0, lift + 0.52, 0], r: [Math.PI / 2, 0, 0], s: [0.3, 0.217, 0.125] }), // kuşak
            part(PRIM.sphere, 0xff5aa8, { p: [0, lift + 0.52, 0.142], s: 0.04 }),
            part(PRIM.torus, 0x9aff7a, { p: [0, lift + 0.85, 0], r: [Math.PI / 2, 0, 0], s: [0.21, 0.174, 0.34] }), // yaprak yaka
            part(PRIM.sphere, 0xffe08a, { p: [0, lift + 0.72, 0.112], s: 0.035 }), // broş
            // saç: kafaya oturan kubbe, at kuyruğu, bağı, kulak üstü çiçek
            part(DOME, 0xffd86a, { p: [0, lift + 0.965, -0.006], r: [-0.42, 0, 0], s: [0.285, 0.285, 0.285] }),
            limb([0, lift + 0.99, -0.13], [0, lift + 0.78, -0.19], 0.035, 0xffd86a),
            part(PRIM.sphere, 0xffe9a0, { p: [0, lift + 0.76, -0.2], s: 0.05 }),
            part(PRIM.sphere, 0xff5aa8, { p: [0, lift + 0.985, -0.14], s: 0.05 }),
            part(PRIM.sphere, 0xffe08a, { p: [0.075, lift + 1.075, -0.05], s: 0.045 }),
            // sivri kulaklar
            part(PRIM.cone, 0xffd8c0, { p: [-0.135, lift + 0.95, 0], r: [0, 0, Math.PI / 2 - 0.4], s: [0.035, 0.09, 0.025] }),
            part(PRIM.cone, 0xffd8c0, { p: [0.135, lift + 0.95, 0], r: [0, 0, -(Math.PI / 2 - 0.4)], s: [0.035, 0.09, 0.025] }),
            // asa: sağ elin içinden geçer
            limb([0.167 - 0.03, lift + 0.471 - 0.09, 0.012 - 0.03], [0.167 + 0.093, lift + 0.471 + 0.279, 0.012 + 0.093], 0.011, 0xffffff, PRIM.cyl),
          );
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * TAU;
            parts.push(part(PRIM.sphere, 0xff5aa8, { p: [0.075 + Math.cos(a) * 0.05, lift + 1.075, -0.05 + Math.sin(a) * 0.05], r: [0, -a, 0], s: [0.065, 0.03, 0.045] }));
          }
          g.add(k.mesh(parts));
          // saydam kanatlar
          const wings = [];
          for (const sx of [-1, 1]) {
            wings.push(part(PRIM.sphere, 0xbfe8ff, { p: [sx * 0.28, lift + 0.86, -0.16], r: [0.2, sx * 0.4, sx * -0.5], s: [0.5, 0.62, 0.04] }));
            wings.push(part(PRIM.sphere, 0xffc8f0, { p: [sx * 0.22, lift + 0.56, -0.14], r: [0.2, sx * 0.4, sx * 0.6], s: [0.32, 0.4, 0.04] }));
          }
          g.add(new THREE.Mesh(k.merge(wings), k.ghostMaterial()));
          g.add(k.glowMesh([
            part(PRIM.octa, 0xfff6a0, { p: [0.167 + 0.093, lift + 0.471 + 0.279, 0.012 + 0.093], s: 0.11 }), // asa ucu
            part(PRIM.sphere, 0xfff6a0, { p: [0.34, lift + 0.8, 0.12], s: 0.03 }),
            part(PRIM.sphere, 0xfff6a0, { p: [0.2, lift + 0.9, 0.2], s: 0.025 }),
            part(PRIM.sphere, 0xfff6a0, { p: [-0.32, lift + 0.7, 0.2], s: 0.03 }),
            part(PRIM.sphere, 0xffffff, { p: [-0.42, lift + 0.95, -0.1], s: 0.025 }),
          ], 3.2));
          const h = k.halo(0xffc8f0, 1.4, 0.5);
          h.position.set(0, lift + 0.7, -0.1);
          g.add(h);
          return g;
        },
      },
      {
        id: 'lightDeer',
        name: 'Işık Boynuzlu Geyik',
        build: (k) => {
          const root = new THREE.Group();
          const g = new THREE.Group();
          g.scale.setScalar(0.85); // boynuz ucu ≈ 2.2 m
          root.add(g);
          const fur = 0xb07a4a;
          const cream = 0xf0e0c8;
          const neckA = [0, 1.12, 0.46];
          const neckB = [0, 1.6, 0.72];
          const parts = [
            part(PRIM.capsule, fur, { p: [0, 1.0, 0], r: [Math.PI / 2, 0, 0], s: [0.5, 0.62, 0.5] }), // gövde
            part(PRIM.sphere, cream, { p: [0, 0.88, 0.03], s: [0.36, 0.22, 0.8] }), // açık karın
            part(PRIM.sphere, cream, { p: [0, 1.02, -0.57], s: [0.24, 0.26, 0.14] }), // kıç beneği
            part(PRIM.sphere, 0xffffff, { p: [0, 1.1, -0.66], r: [-0.5, 0, 0], s: [0.12, 0.2, 0.1] }), // kuyruk
            part(PRIM.sphere, cream, { p: [0, 1.08, 0.57], s: [0.22, 0.2, 0.2] }), // göğüs tüyü
            limb(neckA, neckB, 0.115, fur), // boyun
            part(PRIM.sphere, fur, { p: [0, 1.7, 0.78], s: [0.26, 0.25, 0.36] }), // baş
            part(PRIM.sphere, cream, { p: [0, 1.65, 0.93], s: [0.16, 0.15, 0.2] }), // buruncuk bölgesi
            part(PRIM.sphere, 0x2a1a14, { p: [0, 1.665, 1.025], s: [0.065, 0.055, 0.06] }), // burun
            part(PRIM.torus, 0xffd86a, { p: lp(neckA, neckB, 0.58), r: [-1.077, 0, 0], s: [0.27, 0.27, 0.4] }), // boyun tasması
          ];
          for (const sx of [-1, 1]) {
            parts.push(part(PRIM.sphere, fur, { p: [sx * 0.12, 1.79, 0.66], r: [0, 0, -sx * 0.9], s: [0.08, 0.2, 0.045] })); // kulaklar
            parts.push(part(PRIM.sphere, 0xe8b8a0, { p: [sx * 0.125, 1.785, 0.675], r: [0, 0, -sx * 0.9], s: [0.04, 0.13, 0.02] }));
          }
          // bacaklar: ön ve arka (diz/bilek kırılmalı), tırnaklar
          for (const x of [-0.14, 0.14]) {
            for (const [top, mid, low] of [
              [[x, 1.0, 0.4], [x, 0.55, 0.42], [x, 0.1, 0.42]],
              [[x, 1.0, -0.38], [x, 0.58, -0.5], [x, 0.1, -0.4]],
            ]) {
              parts.push(limb(top, mid, 0.07, fur), limb(mid, low, 0.045, 0x8a5a38));
              parts.push(part(PRIM.cyl, 0x3a2a1a, { p: [low[0], 0.05, low[2]], s: [0.075, 0.1, 0.075] }));
            }
          }
          g.add(k.mesh(parts));
          // Parlayan dallı boynuzlar, sırt benekleri ve boyun taşı
          const glow = [];
          for (const sx of [-1, 1]) {
            const b0 = [sx * 0.07, 1.8, 0.7];
            const b1 = [sx * 0.18, 2.1, 0.62];
            const b2 = [sx * 0.36, 2.38, 0.54];
            const b3 = [sx * 0.44, 2.64, 0.46];
            glow.push(...chain([b0, b1, b2, b3], 0.035, 0.022, 0x8affe8, false));
            glow.push(...chain([b1, [sx * 0.14, 2.38, 0.82]], 0.025, 0.02, 0x8affe8, false));
            glow.push(...chain([b2, [sx * 0.58, 2.5, 0.64]], 0.022, 0.018, 0x8affe8, false));
            glow.push(...chain([b2, [sx * 0.3, 2.64, 0.42]], 0.02, 0.016, 0x8affe8, false));
            glow.push(part(PRIM.sphere, 0x6affff, { p: [sx * 0.115, 1.72, 0.84], s: 0.05 })); // gözler
          }
          for (let i = 0; i < 7; i++) {
            const x = (i % 2 ? 1 : -1) * (0.08 + (i % 3) * 0.06);
            glow.push(part(PRIM.sphere, 0xfff6c0, { p: [x, 1.0 + Math.sqrt(0.0625 - x * x) + 0.005, -0.3 + i * 0.1], s: 0.06 })); // beneklerin yüzeye oturması
          }
          glow.push(part(PRIM.sphere, 0x6affff, { p: [0, 1.34, 0.717], s: 0.07 }));
          g.add(k.glowMesh(glow, 2.8));
          const h = k.halo(0x8affe8, 1.6, 0.55);
          h.position.set(0, 2.35, 0.55);
          g.add(h);
          return root;
        },
      },
    ];
  })();

  // --------------------------------------------------------------------------- engeller
  static obstacles = {
    // Yükselen kökler (zamanlı): açıkken (o=1) yerden fırlayıp şeridi kapatır
    rootWall: (k) => {
      const g = new THREE.Group();
      const mound = k.mesh([
        k.part(k.PRIM.cylLow, 0x3a2a1a, { p: [0, 0.08, 0], s: [2.7, 0.3, 2.0] }),
        k.part(k.PRIM.sphereLow, 0x4a6a2a, { p: [-0.9, 0.18, 0.5], s: [0.8, 0.3, 0.6] }),
        k.part(k.PRIM.sphereLow, 0x3f5a28, { p: [0.8, 0.16, -0.4], s: [0.9, 0.3, 0.7] }),
        k.part(k.PRIM.dodeca, 0x6a6a62, { p: [1.2, 0.2, 0.6], s: 0.3 }),
        k.part(k.PRIM.dodeca, 0x5a5a52, { p: [-1.25, 0.18, -0.5], s: 0.24 }),
      ], { flat: true });
      g.add(mound);
      const roots = new THREE.Group();
      g.add(roots);
      const pivots = [];
      const rootDefs = [[-0.98, 2.7, 0.3], [-0.5, 3.6, -0.25], [0, 3.0, 0.2], [0.5, 3.8, -0.3], [0.98, 2.5, -0.32]];
      for (let half = 0; half < 2; half++) {
        const pv = new THREE.Group();
        const body = [];
        const tips = [];
        rootDefs.forEach(([x0, h, bend], i) => {
          if ((i < 3) !== (half === 0)) return;
          const z0 = (i % 2) * 0.25 - 0.1;
          const pts = [[x0, -0.3, z0], [x0 + bend * 0.3, h * 0.35, z0 + 0.2], [x0 + bend * 0.7, h * 0.7, z0 + 0.05], [x0 + bend * 0.2, h, z0 + 0.35]];
          body.push(...chain(pts, 0.38, 0.13, i % 2 ? 0x5a3e2a : 0x6a4a30));
          // Dikenler
          for (let s = 0; s < 4; s++) {
            const yy = h * (0.25 + s * 0.17);
            const sx = s % 2 ? 1 : -1;
            body.push(k.part(k.PRIM.coneLow, 0x4a3020, { p: [x0 + bend * 0.5 + sx * 0.22, yy, z0 + 0.15], r: [0, 0, -sx * 1.2], s: [0.1, 0.3, 0.1] }));
          }
          tips.push(k.part(k.PRIM.coneLow, 0xff7a2a, { p: pts[3], r: [0.2, 0, -bend * 0.4], s: [0.16, 0.45, 0.16] }));
          tips.push(k.part(k.PRIM.sphere, 0xffc84a, { p: [pts[2][0], pts[2][1], pts[2][2] + 0.3], s: 0.1 }));
        });
        pv.add(k.mesh(body, { flat: true }));
        pv.add(k.glowMesh(tips, 2.8));
        roots.add(pv);
        pivots.push(pv);
      }
      // Uyarı sporları
      const warn = k.glowMesh(Array.from({ length: 7 }, (_, i) => k.part(k.PRIM.sphere, i % 2 ? 0xff5a2a : 0xffb03a, { p: [-1.2 + i * 0.4, 0.45 + (i % 3) * 0.2, 0.9], s: 0.14 })), 3);
      g.add(warn);
      g.userData.animate = (st, t) => {
        const o = st.open ?? (st.active ? 1 : 0);
        roots.scale.y = 0.06 + 0.94 * o;
        roots.position.y = -0.15 * (1 - o);
        // Kökler kıvranır; geçiş sırasında toprak titrer
        pivots[0].rotation.z = Math.sin(t * 2.2) * 0.07 * o;
        pivots[1].rotation.z = Math.sin(t * 2.6 + 1.2) * 0.07 * o;
        pivots[0].rotation.x = Math.sin(t * 1.7) * 0.05 * o;
        const tr = o > 0.04 && o < 0.96 ? Math.sin(t * 50) * 0.03 : 0;
        mound.position.set(tr, Math.abs(tr), 0);
        mound.scale.y = 1 + 0.6 * o;
        warn.visible = st.active && (st.locked || (o > 0.3 && Math.sin(t * 10) > 0));
        warn.position.y = st.locked ? 0 : Math.sin(t * 3) * 0.1;
      };
      return g;
    },

    // Sarmaşık perdesi (şerit değiştirir): dala asılı dikenli sarmaşıklar
    vineSwing: (k) => {
      const g = new THREE.Group();
      const curtain = new THREE.Group();
      curtain.position.y = 4.3;
      g.add(curtain);
      curtain.add(k.mesh([
        ...chain([[-1.4, 0, 0], [-0.5, 0.12, 0.05], [0.5, 0.05, -0.05], [1.4, 0.15, 0]], 0.28, 0.22, 0x5a4232),
        ...Array.from({ length: 9 }, (_, i) => leaf(0.8, 0.36, 0.9 + (i % 3) * 0.3, i * 0.7, [-1.2 + i * 0.3, 0.15, 0], i % 2 ? 0x3f8a3a : 0x5aa84a)),
        k.part(k.PRIM.sphereLow, 0x3f7a3a, { p: [-1.3, 0.25, 0], s: [0.8, 0.7, 0.9] }),
        k.part(k.PRIM.sphereLow, 0x4a8a42, { p: [1.3, 0.3, 0], s: [0.85, 0.75, 0.9] }),
      ], { flat: true }));
      const groups = [new THREE.Group(), new THREE.Group()];
      const glowSets = [[], []];
      const meshSets = [[], []];
      for (let i = 0; i < 8; i++) {
        const x = -1.15 + i * (2.3 / 7);
        const L = 3.7 - (i % 3) * 0.35;
        const w = Math.sin(i * 2.1) * 0.12;
        const pts = [[x, 0, 0.1], [x + w, -L * 0.33, 0.15], [x - w, -L * 0.66, 0.05], [x + w * 0.5, -L, 0.12]];
        const set = i % 2;
        meshSets[set].push(...chain(pts, 0.08, 0.05, i % 2 ? 0x4a7a32 : 0x5a8a3a, false));
        for (let j = 1; j < 6; j++) {
          const y = -L * (j / 6);
          meshSets[set].push(leaf(0.42, 0.2, 1.1, j % 2 ? 0.3 : Math.PI - 0.3, [x, y, 0.12], j % 2 ? 0x5ab84a : 0x3f8a3a));
          meshSets[set].push(k.part(k.PRIM.coneLow, 0x2a3a1a, { p: [x + (j % 2 ? -0.1 : 0.1), y - 0.15, 0.2], r: [0.9, 0, j % 2 ? 1.1 : -1.1], s: [0.06, 0.22, 0.06] })); // diken
        }
        glowSets[set].push(k.part(k.PRIM.sphere, 0xff4a6a, { p: [x + w * 0.5, -L - 0.08, 0.12], s: 0.16 }));
        if (i % 3 === 0) glowSets[set].push(k.part(k.PRIM.sphere, 0xfff07a, { p: [x, -L * 0.5, 0.2], s: 0.12 }));
      }
      for (let s = 0; s < 2; s++) {
        groups[s].add(k.mesh(meshSets[s], { flat: true }));
        groups[s].add(k.glowMesh(glowSets[s], 2.6));
        curtain.add(groups[s]);
      }
      g.userData.animate = (st, t) => {
        // Perde sallanır; dikenli uçlar trene doğru savrulur
        curtain.rotation.x = Math.sin(t * 1.5) * 0.1 + 0.04;
        groups[0].rotation.z = Math.sin(t * 2.1) * 0.05;
        groups[1].rotation.z = Math.sin(t * 1.8 + 1) * 0.06;
        groups[0].rotation.x = Math.sin(t * 2.4 + 0.5) * 0.08;
        groups[1].rotation.x = Math.sin(t * 2.0 + 2) * 0.08;
      };
      return g;
    },

    // Açılıp kapanan dev çiçek (zamanlı): açıkken (o=1) şeride yükselip çenelerini şaklatır
    snapFlower: (k) => {
      const g = new THREE.Group();
      // Taban yaprakları
      g.add(k.mesh(Array.from({ length: 6 }, (_, i) => leaf(1.3, 0.55, 1.25, (i / 6) * TAU + 0.3, [0, 0.05, 0], i % 2 ? 0x2f7a3a : 0x3f9a4a, 0.1)), { flat: true }));
      const plant = new THREE.Group();
      g.add(plant);
      plant.add(k.mesh([
        ...chain([[0, 0, 0], [0.12, 0.9, -0.1], [-0.05, 1.7, 0.05], [0, 2.2, 0.3]], 0.2, 0.13, 0x3f8a32),
        k.part(k.PRIM.coneLow, 0x2a5a22, { p: [0.18, 0.7, 0], r: [0, 0, -1.3], s: [0.1, 0.3, 0.1] }),
        k.part(k.PRIM.coneLow, 0x2a5a22, { p: [-0.18, 1.3, 0], r: [0, 0, 1.3], s: [0.1, 0.3, 0.1] }),
      ], { flat: true }));
      const head = new THREE.Group();
      head.position.set(0, 2.35, 0.35);
      plant.add(head);
      // Başın arkasında taç yaprakları (trene bakan halka)
      head.add(k.mesh(Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * TAU;
        return k.part(k.PRIM.sphereLow, i % 2 ? 0xff8a3a : 0xffb04a, { p: [-Math.sin(a) * 0.75, Math.cos(a) * 0.75, -0.45], r: [0, 0, a], s: [0.5, 0.95, 0.12] });
      }), { flat: true }));
      // Çeneler: menteşe başın arkasında
      const jaw = (upper) => {
        const pv = new THREE.Group();
        pv.position.z = -0.3;
        const parts = [
          k.part(HALF_DOME, 0xc8306a, { p: [0, 0, 0.6], r: [upper ? 0 : Math.PI, 0, 0], s: [1.35, 0.75, 1.35] }),
          k.part(k.PRIM.cylLow, 0x6a0a2a, { p: [0, upper ? 0.01 : -0.01, 0.6], s: [1.3, 0.02, 1.3] }), // damak
        ];
        for (let i = 0; i < 9; i++) {
          const a = -Math.PI * 0.05 + (i / 8) * Math.PI * 1.1;
          parts.push(k.part(k.PRIM.cone, 0xfff6e0, { p: [Math.cos(a) * 0.58, upper ? -0.12 : 0.12, 0.6 + Math.sin(a) * 0.58], r: [upper ? Math.PI : 0, 0, 0], s: [0.12, 0.28, 0.12] }));
        }
        for (let i = 0; i < 4; i++) parts.push(k.part(k.PRIM.sphere, 0xffd0e8, { p: [Math.cos(i * 1.6) * 0.35, (upper ? 1 : -1) * 0.3, 0.6 + Math.sin(i * 1.6) * 0.35], s: 0.12 }));
        pv.add(k.mesh(parts));
        head.add(pv);
        return pv;
      };
      const upperJaw = jaw(true);
      const lowerJaw = jaw(false);
      const throat = k.glowMesh([k.part(k.PRIM.sphere, 0xff2a5a, { p: [0, 0, 0.15], s: [0.7, 0.4, 0.5] })], 2.4);
      head.add(throat);
      const warn = k.glowMesh(Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * TAU;
        return k.part(k.PRIM.octa, 0xff3a5a, { p: [Math.cos(a) * 1.2, 0.25, Math.sin(a) * 0.9], s: [0.16, 0.3, 0.16] });
      }), 3);
      g.add(warn);
      g.userData.animate = (st, t) => {
        const o = st.open ?? (st.active ? 1 : 0);
        // Kapalıyken boynunu büküp yere sinen bir tomurcuk
        plant.scale.setScalar(0.38 + 0.62 * o);
        plant.rotation.z = (1 - o) * 0.55;
        plant.rotation.x = (1 - o) * 0.3;
        // Şaklama: yavaş açılır, aniden kapanır
        const ph = (t * 1.5) % 1;
        const bite = ph < 0.72 ? ph / 0.72 : 1 - (ph - 0.72) / 0.28;
        const ang = o * (0.08 + 0.62 * bite * bite);
        upperJaw.rotation.x = -ang;
        lowerJaw.rotation.x = ang * 0.6;
        throat.visible = ang > 0.1;
        head.rotation.y = Math.sin(t * 1.3) * 0.25 * o;
        head.rotation.x = Math.sin(t * 2.1) * 0.08 * o;
        warn.visible = st.active && (st.locked || (o > 0.3 && Math.sin(t * 10) > 0));
      };
      return g;
    },

    // Devrik kütük (sabit): yosunlu, mantarlı, kırık dallı
    fallenLog: (k) => {
      const g = new THREE.Group();
      const parts = [
        k.part(k.PRIM.cylLow, 0x5a4232, { p: [0, 0.72, 0], r: [0, 0, Math.PI / 2], s: [1.45, 2.4, 1.45] }),
        k.part(k.PRIM.cylLow, 0xc8a070, { p: [1.21, 0.72, 0], r: [0, 0, Math.PI / 2], s: [1.25, 0.04, 1.25] }), // yıllık halkalar
        k.part(k.PRIM.cylLow, 0x8a6040, { p: [1.22, 0.72, 0], r: [0, 0, Math.PI / 2], s: [0.7, 0.04, 0.7] }),
        k.part(k.PRIM.coneLow, 0x5a4232, { p: [-1.3, 0.75, 0.1], r: [0, 0, Math.PI / 2], s: [1.2, 0.24, 1.2] }), // kırık uç
        k.part(k.PRIM.sphereLow, 0x4f8a3a, { p: [-0.3, 1.38, 0], s: [1.9, 0.35, 1.0] }), // yosun
        k.part(k.PRIM.sphereLow, 0x5a9a42, { p: [0.7, 1.32, 0.2], s: [0.9, 0.3, 0.8] }),
        ...chain([[0.4, 1.2, -0.2], [0.7, 2.0, -0.4], [0.9, 2.5, -0.3]], 0.12, 0.06, 0x5a4232, false), // kırık dal
        ...chain([[-0.6, 1.1, 0.3], [-0.9, 1.6, 0.9], [-1.0, 1.8, 1.1]], 0.1, 0.05, 0x5a4232, false),
        leaf(0.5, 0.25, 0.8, 0.4, [0.9, 2.5, -0.3], 0x6ab84a),
        leaf(0.45, 0.22, 0.9, 2.4, [0.9, 2.5, -0.3], 0x4f9a42),
        k.part(k.PRIM.sphereLow, 0x3a5a2a, { p: [-0.8, 0.15, 0.7], s: [0.8, 0.3, 0.5] }),
        k.part(k.PRIM.sphereLow, 0x3a5a2a, { p: [0.9, 0.12, -0.7], s: [0.7, 0.25, 0.5] }),
      ];
      g.add(k.mesh(parts, { flat: true }));
      const shrooms = k.glowMesh([
        k.part(HALF_DOME, 0x7affd0, { p: [-0.5, 1.32, 0.55], s: [0.4, 0.25, 0.4] }),
        k.part(HALF_DOME, 0x7affd0, { p: [-0.2, 1.4, 0.6], s: [0.3, 0.2, 0.3] }),
        k.part(HALF_DOME, 0xff8ae8, { p: [0.4, 0.95, 0.72], r: [1.2, 0, 0], s: [0.35, 0.2, 0.35] }),
        k.part(k.PRIM.cylLow, 0xd8f0d8, { p: [-0.5, 1.25, 0.55], s: [0.08, 0.15, 0.08] }),
      ], 2.2);
      g.add(shrooms);
      g.userData.animate = (st, t) => {
        const p = 1 + Math.sin(t * 2.2) * 0.06;
        shrooms.scale.set(p, 1, p);
      };
      return g;
    },
  };
}
