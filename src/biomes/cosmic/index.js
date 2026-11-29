// 9.5 KOZMİK BOŞLUK — gerçekliğin sınırları ötesinde, sonsuz uzayda yolculuk.
// Zemin y = -22'de uzak bir boşluktur; prop'lar rayın çevresinde süzülür.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';

const { part, merge, PRIM } = kit;
const TAU = Math.PI * 2;

// ----------------------------------------------------------------------------- yardımcılar

/** Parça renklerini çarpar (1'in üstü → HDR, bloom ile parlar). */
function boost(geo, k) {
  const a = geo.attributes.color.array;
  for (let i = 0; i < a.length; i++) a[i] *= k;
  return geo;
}

/** Yeni (paylaşımsız) bir geometriden parça üretir ve kaynağı serbest bırakır. */
function fresh(geo, color, t) {
  const g = part(geo, color, t);
  geo.dispose();
  return g;
}

/** Konuma bağlı deterministik gürültüyle yumrulu kaya geometrisi. */
function lumpy(detail = 1, amp = 0.25, seed = 0) {
  const g = new THREE.IcosahedronGeometry(0.5, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 2;
    const y = p.getY(i) * 2;
    const z = p.getZ(i) * 2;
    const n = Math.sin(x * 2.7 + seed) * Math.cos(y * 3.1 - seed * 0.7) + Math.sin(z * 2.3 + x * 1.3 + seed * 1.9) * 0.6;
    const k = 1 + amp * n;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

function rock(color, t, amp = 0.25, seed = 0, detail = 1) {
  return fresh(lumpy(detail, amp, seed), color, t);
}

const _ca = new THREE.Color();
const _cb = new THREE.Color();

/**
 * Bantlı gezegen küresi. Işık köşe renklerine gömülür (uzak katman MeshBasic ile çizilir).
 * @param {number} radius
 * @param {number[]} bands  en az 2 renk (güneyden kuzeye)
 */
function planetGeo(radius, bands, { seg = 48, light = [-0.55, 0.35, 0.75], ambient = 0.12, swirl = 0.08, rim = 0.35, rimColor = 0x9fd8ff } = {}) {
  const g = new THREE.SphereGeometry(radius, seg, Math.round(seg * 0.66));
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const L = new THREE.Vector3(light[0], light[1], light[2]).normalize();
  const cs = bands.map((b) => new THREE.Color(b));
  const rc = new THREE.Color(rimColor);
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / radius;
    const y = pos.getY(i) / radius;
    const z = pos.getZ(i) / radius;
    let v = (y * 0.5 + 0.5) * (cs.length - 1) + Math.sin(x * 7 + z * 5) * swirl * cs.length + Math.sin(y * 23 + x * 3) * 0.12;
    v = Math.max(0, Math.min(cs.length - 1.001, v));
    const i0 = Math.floor(v);
    _ca.copy(cs[i0]).lerp(cs[i0 + 1], v - i0);
    const d = nor.getX(i) * L.x + nor.getY(i) * L.y + nor.getZ(i) * L.z;
    const shade = ambient + (1 - ambient) * Math.max(0, d);
    // Kameraya bakan yüzün kenarında ince atmosfer ışıması
    const rk = rim * Math.pow(1 - Math.abs(nor.getZ(i)), 3) * (0.3 + Math.max(0, d));
    cols[i * 3] = _ca.r * shade + rc.r * rk;
    cols[i * 3 + 1] = _ca.g * shade + rc.g * rk;
    cols[i * 3 + 2] = _ca.b * shade + rc.b * rk;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}

/** Yarıçapa göre bantlı gezegen halkası (Cassini boşluğu dahil). */
function ringGeo(inner, outer, bands, segs = 128) {
  const g = new THREE.RingGeometry(inner, outer, segs, 6);
  const pos = g.attributes.position;
  const cs = bands.map((b) => new THREE.Color(b));
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i));
    const t = (r - inner) / (outer - inner);
    const v = Math.max(0, Math.min(cs.length - 1.001, t * (cs.length - 1)));
    const i0 = Math.floor(v);
    _ca.copy(cs[i0]).lerp(cs[i0 + 1], v - i0);
    let k = 0.7 + 0.3 * Math.sin(t * 46);
    if (t > 0.58 && t < 0.64) k *= 0.15; // Cassini boşluğu
    k *= Math.min(1, t * 6) * Math.min(1, (1 - t) * 5);
    cols[i * 3] = _ca.r * k;
    cols[i * 3 + 1] = _ca.g * k;
    cols[i * 3 + 2] = _ca.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}

/** Sarmal eğri boyunca tüp. Eksen z, merkez orijin. */
function helixTube(radius, length, turns, tube, phase = 0, seg = 180) {
  const pts = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const a = phase + t * turns * TAU;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, length / 2 - t * length));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, tube, 5, false);
}

/** Spiral galaksi nokta bulutu. */
function galaxyPoints(n, radius, colIn, colOut, arms = 3) {
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const ci = new THREE.Color(colIn);
  const co = new THREE.Color(colOut);
  for (let i = 0; i < n; i++) {
    const r = Math.pow(Math.random(), 1.6) * radius;
    const arm = (i % arms) / arms;
    const a = arm * TAU + r * 0.045 + (Math.random() - 0.5) * (0.5 + (1 - r / radius) * 1.2);
    pos[i * 3] = Math.cos(a) * r + (Math.random() - 0.5) * radius * 0.05;
    pos[i * 3 + 1] = Math.sin(a) * r + (Math.random() - 0.5) * radius * 0.05;
    pos[i * 3 + 2] = (Math.random() - 0.5) * radius * 0.06 * (1 - r / radius);
    _ca.copy(ci).lerp(co, Math.min(1, r / radius * 1.3));
    const b = 0.5 + Math.random() * 0.7;
    col[i * 3] = _ca.r * b;
    col[i * 3 + 1] = _ca.g * b;
    col[i * 3 + 2] = _ca.b * b;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function glowBasic(k, opts = {}) {
  const m = kit.vcBasic(opts);
  m.color.setScalar(k);
  return m;
}

// ----------------------------------------------------------------------------- biyom

export default class CosmicBiome extends BiomeVisual {
  static id = 'cosmic';

  buildProps() {
    const r = Math.random;

    // 1) Düşük yerçekiminde süzülen kayalar
    const rocks = [
      rock(0xffffff, { s: [2, 1.7, 1.8] }, 0.3, 1.3),
      rock(0xd8d0e8, { p: [1.3, 0.5, 0.4], s: 0.7 }, 0.35, 4.1, 0),
      rock(0xc8c0dc, { p: [-1.0, -0.6, -0.5], s: 0.55 }, 0.35, 2.2, 0),
      boost(fresh(new THREE.OctahedronGeometry(0.5, 0), 0xc8a8ff, { p: [0.2, 0.85, 0.3], r: [0.3, 0, 0.4], s: [0.3, 0.8, 0.3] }), 1.2),
    ];
    this.addKind({
      name: 'floatRocks',
      geometry: merge(rocks),
      material: kit.vcStandard({ roughness: 0.9, flatShading: true, emissive: 0x1a0f3a, emissiveIntensity: 0.4 }),
      perChunk: 18,
      colors: true,
      place: (c) => {
        const tints = [0x8a7aa8, 0x6a6080, 0xa89ab8, 0x5a5470, 0x7a6a9a];
        for (let i = 0; i < 18; i++) {
          const x = c.sideX(10, 110);
          const s = Math.min(c.rng.range(0.5, 4.5), (Math.abs(x) - 8.5) * 0.5);
          c.add(x, c.rng.range(-14, 22), c.d(), { rotX: c.rng.range(0, 6.28), rotY: c.rng.range(0, 6.28), rotZ: c.rng.range(0, 6.28), scale: s, color: c.rng.pick(tints) });
        }
      },
    });

    // 2) Süzülen kristal kümeleri
    const shards = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      const tilt = 0.3 + r() * 0.6;
      shards.push(part(PRIM.octa, i % 3 ? 0xb89aff : 0x8fe4ff, { p: [Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], r: [Math.sin(a) * tilt, 0, -Math.cos(a) * tilt], s: [0.5, 2.2 + r() * 1.8, 0.5] }));
    }
    shards.push(part(PRIM.octa, 0xe6d8ff, { s: [0.9, 3.6, 0.9] }));
    shards.push(rock(0x4a4060, { p: [0, -0.4, 0], s: [1.6, 0.9, 1.6] }, 0.3, 3.3));
    this.addKind({
      name: 'crystalShards',
      geometry: merge(shards),
      material: kit.vcStandard({ roughness: 0.2, metalness: 0.3, flatShading: true, emissive: 0x4a2aaa, emissiveIntensity: 0.7 }),
      perChunk: 8,
      place: (c) => {
        const n = c.rng.int(4, 8);
        for (let i = 0; i < n; i++) {
          const x = c.sideX(11, 70);
          c.add(x, c.rng.range(-6, 14), c.d(), { rotX: c.rng.range(-0.6, 0.6), rotY: c.rng.range(0, 6.28), rotZ: c.rng.range(-0.6, 0.6), scale: Math.min(c.rng.range(0.8, 2.2), (Math.abs(x) - 8.5) * 0.4) });
        }
      },
    });

    // 3) Trenin içinden geçtiği yıldız halkaları (yarıçap > 9)
    const ring = [
      boost(fresh(new THREE.TorusGeometry(11, 0.24, 6, 80), 0xb49bff), 2.4),
      boost(fresh(new THREE.TorusGeometry(12.1, 0.08, 4, 80), 0x8fe4ff), 3),
    ];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      ring.push(boost(part(PRIM.octa, i % 2 ? 0xffffff : 0xffe2a8, { p: [Math.cos(a) * 11, Math.sin(a) * 11, 0], r: [0, 0, a], s: [0.5, 1.3, 0.5] }), 3.2));
      ring.push(boost(part(PRIM.box, 0x8fe4ff, { p: [Math.cos(a + 0.26) * 11.55, Math.sin(a + 0.26) * 11.55, 0], r: [0, 0, a + 0.26], s: [1.1, 0.08, 0.08] }), 2.5));
    }
    this.addKind({
      name: 'starRings',
      geometry: merge(ring),
      material: glowBasic(1.0),
      perChunk: 3,
      place: (c) => {
        if (!c.rng.chance(0.6)) return;
        // Ardışık halkalar bir geçit/tünel hissi verir
        const d0 = c.start + c.rng.range(5, c.len - 30);
        const n = c.rng.int(1, 3);
        const spin = c.rng.range(0, 6.28);
        for (let i = 0; i < n; i++) c.add(0, 3, d0 + i * 11, { rotZ: spin + i * 0.35 });
      },
    });

    // 4) Spiral raylar: koridoru saran ışıklı çift sarmal
    const helix = [];
    const H_LEN = 44;
    const H_TURNS = 1.25;
    for (const [phase, col] of [[0, 0x8fe4ff], [Math.PI, 0xc89bff]]) {
      helix.push(boost(fresh(helixTube(10.3, H_LEN, H_TURNS, 0.12, phase), col), 2.6));
      helix.push(boost(fresh(helixTube(11.0, H_LEN, H_TURNS, 0.12, phase), col), 2.6));
      // Sarmal travers'ler
      const ties = 26;
      for (let i = 0; i <= ties; i++) {
        const t = i / ties;
        const a = phase + t * H_TURNS * TAU;
        helix.push(boost(part(PRIM.box, 0xffffff, { p: [Math.cos(a) * 10.65, Math.sin(a) * 10.65, H_LEN / 2 - t * H_LEN], r: [0, 0, a], s: [1.0, 0.1, 0.32] }), 1.6));
      }
    }
    this.addKind({
      name: 'helixRails',
      geometry: merge(helix),
      material: glowBasic(1.0),
      perChunk: 1,
      place: (c) => {
        if (c.rng.chance(0.55)) c.add(0, 3, c.start + c.rng.range(25, c.len - 25), { rotZ: c.rng.range(0, 6.28) });
      },
    });

    // 5) Işık portalları (yan tarafta, trene dönük)
    const portal = [
      boost(fresh(new THREE.TorusGeometry(4, 0.32, 8, 48), 0x8fe4ff), 1.8),
      boost(fresh(new THREE.TorusGeometry(3.45, 0.1, 6, 48), 0xd89bff), 2.2),
    ];
    {
      // Merkezden kenara beyazdan mora solan disk (eklemeli → kenar saydam)
      const disc = new THREE.CircleGeometry(3.35, 40);
      const p = disc.attributes.position;
      const cols = new Float32Array(p.count * 3);
      const cIn = new THREE.Color(0xffffff);
      const cMid = new THREE.Color(0x9a6aff);
      for (let i = 0; i < p.count; i++) {
        const t = Math.hypot(p.getX(i), p.getY(i)) / 3.35;
        _ca.copy(cIn).lerp(cMid, Math.min(1, t * 1.6));
        const k = 0.55 * (1 - t * 0.7);
        cols[i * 3] = _ca.r * k;
        cols[i * 3 + 1] = _ca.g * k;
        cols[i * 3 + 2] = _ca.b * k;
      }
      disc.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      portal.push(disc.toNonIndexed());
      disc.dispose();
    }
    // Spiral kollar (içe akan ışık noktaları)
    for (let arm = 0; arm < 4; arm++) {
      for (let j = 0; j < 9; j++) {
        const t = j / 9;
        const a = arm * (TAU / 4) + t * 3.2;
        const rr = 3.2 * (1 - t * 0.85);
        portal.push(boost(part(PRIM.ico, arm % 2 ? 0x8fe4ff : 0xe0c8ff, { p: [Math.cos(a) * rr, Math.sin(a) * rr, 0.05], s: 0.28 * (1 - t * 0.5) }), 1.6));
      }
    }
    this.addKind({
      name: 'lightPortals',
      geometry: merge(portal),
      material: glowBasic(1.5, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
      perChunk: 2,
      place: (c) => {
        const n = c.rng.int(0, 2);
        for (let i = 0; i < n; i++) {
          const x = c.sideX(18, 70);
          c.add(x, c.rng.range(2, 18), c.d(), { rotY: -Math.sign(x) * c.rng.range(0.3, 0.7), rotZ: c.rng.range(0, 6.28), scale: c.rng.range(1.4, 2.6) });
        }
      },
    });

    // 6) Yıldız kümeleri (parlayan minik yıldızlar)
    const stars = [];
    const starCols = [0xffffff, 0xcfe4ff, 0xe8d0ff, 0xffe6b0, 0x9fe8ff];
    for (let i = 0; i < 18; i++) {
      const rr = Math.pow(r(), 0.7) * 5;
      const a = r() * TAU;
      const b = (r() - 0.5) * Math.PI;
      const s = 0.12 + r() * 0.4;
      stars.push(boost(part(PRIM.octa, starCols[i % 5], { p: [Math.cos(a) * Math.cos(b) * rr, Math.sin(b) * rr, Math.sin(a) * Math.cos(b) * rr], r: [r() * 3, r() * 3, 0], s: [s, s * 2.2, s] }), 3.5));
    }
    this.addKind({
      name: 'starClusters',
      geometry: merge(stars),
      material: glowBasic(1.0),
      perChunk: 8,
      place: (c) => {
        for (let i = 0; i < 8; i++) c.add(c.sideX(16, 130), c.rng.range(-15, 45), c.d(), { rotY: c.rng.range(0, 6.28), scale: c.rng.range(1, 3) });
      },
    });

    // 7) Halkalı küçük aylar
    const moonBody = planetGeo(1, [0x7a6a98, 0xd8ccf0, 0xa890c8, 0xf0e8ff], { seg: 24, ambient: 1, rim: 0 });
    const moon = [
      moonBody.toNonIndexed(), // bantlı renkler korunur
      fresh(new THREE.TorusGeometry(1.75, 0.32, 3, 48), 0xe8d8ff, { r: [Math.PI / 2 - 0.35, 0, 0.2], s: [1, 1, 0.12] }),
      fresh(new THREE.TorusGeometry(2.25, 0.12, 3, 48), 0xb8c8ff, { r: [Math.PI / 2 - 0.35, 0, 0.2], s: [1, 1, 0.12] }),
    ];
    moonBody.dispose();
    this.addKind({
      name: 'planetoids',
      geometry: merge(moon),
      material: kit.vcStandard({ roughness: 0.8, emissive: 0x2a1a5a, emissiveIntensity: 0.35, side: THREE.DoubleSide }),
      perChunk: 3,
      colors: true,
      place: (c) => {
        const n = c.rng.int(1, 3);
        const tints = [0xffffff, 0xffd8c0, 0xc0e8ff, 0xffc8f0];
        for (let i = 0; i < n; i++) c.add(c.sideX(40, 150), c.rng.range(5, 60), c.d(), { rotY: c.rng.range(0, 6.28), rotZ: c.rng.range(-0.4, 0.4), scale: c.rng.range(3, 9), color: c.rng.pick(tints) });
      },
    });
  }

  buildFar() {
    const rnd = Math.random;
    const basic = () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const ringMat = () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });

    // Dev halkalı gezegenler
    const planets = [
      { r: 110, bands: [0x5a3a8a, 0xc89ad8, 0xffd8b0, 0xe8a87a, 0x9a6ac8], ring: [0xffe8c8, 0xc8a8e8, 0x8a7ab8], x: -380, y: 140, z: -820 },
      { r: 60, bands: [0x1a4a7a, 0x4ab8d8, 0xb8f0ff, 0x3a8ac8], ring: null, x: 330, y: 60, z: -700 },
      { r: 80, bands: [0x8a3a5a, 0xff9a7a, 0xffd0a0, 0xc85a7a], ring: [0xfff0d8, 0xff9ab8, 0x6a5a9a], x: 460, y: 220, z: -950 },
    ];
    for (const pl of planets) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(planetGeo(pl.r, pl.bands), basic()));
      if (pl.ring) {
        const rm = new THREE.Mesh(ringGeo(pl.r * 1.35, pl.r * 2.3, pl.ring), ringMat());
        rm.rotation.set(-1.25, 0.2, 0.35);
        g.add(rm);
      }
      g.position.set(pl.x, pl.y, pl.z);
      g.rotation.z = (rnd() - 0.5) * 0.5;
      this.addFar(g, { parallax: 0.012, zMin: -1050, zMax: -560 });
    }

    // Spiral galaksi diskleri
    this.galaxies = [];
    const galMat = new THREE.PointsMaterial({ size: 9, map: kit.glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, sizeAttenuation: true });
    galMat.color.setScalar(1.6);
    for (let i = 0; i < 2; i++) {
      const gp = new THREE.Points(galaxyPoints(1800, 160, i ? 0xfff0d0 : 0xffe0f0, i ? 0x6ab8ff : 0xa06aff, i ? 2 : 3), galMat);
      gp.position.set(i ? 520 : -560, i ? 320 : 380, -1000 + i * 60);
      gp.rotation.set(-1.0 + i * 0.4, i ? -0.5 : 0.5, rnd() * 3);
      gp.frustumCulled = false;
      this.galaxies.push(gp);
      this.addFar(gp, { parallax: 0, wrap: false });
    }

    // Bulutsu (nebula) parıltıları
    const neb = [0x8a4aff, 0x3ab8ff, 0xff4ac8, 0x6a5aff, 0x4affd8];
    for (let i = 0; i < 5; i++) {
      const sm = new THREE.SpriteMaterial({ map: kit.glowTexture(), color: neb[i], transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const s = new THREE.Sprite(sm);
      const sc = 380 + rnd() * 320;
      s.scale.set(sc * 1.5, sc, 1);
      s.position.set((i - 2) * 300 + (rnd() - 0.5) * 120, 80 + rnd() * 260, -1050 - rnd() * 100);
      this.addFar(s, { parallax: 0, wrap: false });
    }
  }

  buildLife() {
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    this._dir = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._zero = new THREE.Matrix4().makeScale(0, 0, 0);

    // Kayan yıldızlar / meteorlar: baş + kuyruk, eklemeli
    const TAIL = 22;
    const head = boost(part(PRIM.ico, 0xffffff, { s: 1.1 }), 3);
    const tail = part(new THREE.ConeGeometry(0.55, TAIL, 8, 6, true), 0xffffff, { p: [0, TAIL / 2, 0] });
    {
      const p = tail.attributes.position;
      const c = tail.attributes.color.array;
      const hot = new THREE.Color(0xc8b0ff);
      const cool = new THREE.Color(0x4a8aff);
      for (let i = 0; i < p.count; i++) {
        const t = p.getY(i) / TAIL;
        _ca.copy(hot).lerp(cool, t);
        const k = 2.2 * Math.pow(1 - t, 1.6);
        c[i * 3] = _ca.r * k;
        c[i * 3 + 1] = _ca.g * k;
        c[i * 3 + 2] = _ca.b * k;
      }
    }
    this.meteorCount = 8;
    this.meteorMesh = new THREE.InstancedMesh(merge([head, tail]), glowBasic(1, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), this.meteorCount);
    this.meteorMesh.frustumCulled = false;
    this.meteors = Array.from({ length: this.meteorCount }, (_, i) => ({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, wait: i * 0.7, scale: 1 }));
    for (let i = 0; i < this.meteorCount; i++) this.meteorMesh.setMatrixAt(i, this._zero);

    // Yavaşça dönen asteroit alanları
    this.fieldPer = 16;
    this.fields = Array.from({ length: 3 }, (_, i) => ({ center: new THREE.Vector3((i % 2 ? 1 : -1) * (40 + i * 20), 6 + i * 5, -120 - i * 140), spin: 0.04 + i * 0.02 }));
    const astGeo = merge([rock(0xffffff, { s: [1.3, 1, 1.1] }, 0.32, 2.7), rock(0xe0d8f0, { p: [0.7, 0.3, 0.2], s: 0.45 }, 0.4, 5.1, 0)]);
    const astMat = kit.vcStandard({ roughness: 0.95, flatShading: true, emissive: 0x150a30, emissiveIntensity: 0.5 });
    this.astMesh = new THREE.InstancedMesh(astGeo, astMat, this.fieldPer * 3);
    this.astMesh.frustumCulled = false;
    const tints = [0x8a7aa8, 0x6a6080, 0xb8a8d0, 0x5a5470];
    const col = new THREE.Color();
    this.rocks = [];
    for (let i = 0; i < this.fieldPer * 3; i++) {
      this.rocks.push({ r: 4 + Math.random() * 22, a: Math.random() * TAU, h: (Math.random() - 0.5) * 10, w: (0.05 + Math.random() * 0.12) * (Math.random() < 0.5 ? -1 : 1), s: 0.4 + Math.pow(Math.random(), 2) * 3.2, rx: Math.random() * 6, ry: Math.random() * 6, sx: (Math.random() - 0.5) * 0.8, sy: (Math.random() - 0.5) * 0.8, ph: Math.random() * 6 });
      this.astMesh.setColorAt(i, col.set(tints[i % 4]));
    }
    this.life.add(this.meteorMesh, this.astMesh);
  }

  _spawnMeteor(m, cam) {
    m.pos.set(cam.x + (Math.random() - 0.5) * 500, 60 + Math.random() * 110, cam.z - 160 - Math.random() * 320);
    const sx = m.pos.x > cam.x ? -1 : 1;
    m.vel.set(sx * (0.6 + Math.random() * 0.5), -(0.3 + Math.random() * 0.35), (Math.random() - 0.4) * 0.5).normalize().multiplyScalar(90 + Math.random() * 80);
    m.life = 1.4 + Math.random() * 1.2;
    m.scale = 0.6 + Math.random() * 0.9;
  }

  updateLife(dt, t, view) {
    const cam = view.camera.position;
    const m = this._m;
    // Meteorlar
    for (let i = 0; i < this.meteorCount; i++) {
      const me = this.meteors[i];
      if (me.life <= 0) {
        me.wait -= dt;
        if (me.wait <= 0) this._spawnMeteor(me, cam);
        else {
          this.meteorMesh.setMatrixAt(i, this._zero);
          continue;
        }
      }
      me.life -= dt;
      if (me.life <= 0) {
        me.wait = 0.4 + Math.random() * 3;
        this.meteorMesh.setMatrixAt(i, this._zero);
        continue;
      }
      me.pos.addScaledVector(me.vel, dt);
      this._dir.copy(me.vel).normalize().negate();
      this._q.setFromUnitVectors(this._up, this._dir);
      const fade = Math.min(1, me.life * 2.5);
      this._s.setScalar(me.scale * fade);
      m.compose(me.pos, this._q, this._s);
      this.meteorMesh.setMatrixAt(i, m);
    }
    this.meteorMesh.instanceMatrix.needsUpdate = true;

    // Asteroit alanları — merkezler kameranın önüne geri dönüştürülür
    let k = 0;
    for (let f = 0; f < this.fields.length; f++) {
      const fl = this.fields[f];
      if (fl.center.z > cam.z + 60) {
        fl.center.set(cam.x + (Math.random() < 0.5 ? -1 : 1) * (42 + Math.random() * 70), -6 + Math.random() * 28, cam.z - 280 - Math.random() * 200);
      }
      for (let i = 0; i < this.fieldPer; i++, k++) {
        const ro = this.rocks[k];
        ro.a += ro.w * fl.spin * 10 * dt;
        this._v.set(fl.center.x + Math.cos(ro.a) * ro.r, fl.center.y + ro.h + Math.sin(t * 0.4 + ro.ph) * 0.8, fl.center.z + Math.sin(ro.a) * ro.r * 0.7);
        this._e.set(ro.rx + t * ro.sx, ro.ry + t * ro.sy, 0);
        this._q.setFromEuler(this._e);
        this._s.setScalar(ro.s);
        m.compose(this._v, this._q, this._s);
        this.astMesh.setMatrixAt(k, m);
      }
    }
    this.astMesh.instanceMatrix.needsUpdate = true;

    // Galaksiler çok yavaş döner
    for (const g of this.galaxies) g.rotation.z += dt * 0.01;
  }

  /** Dev bir gezegen ufkun altından yükselir. */
  createSpectacle(view) {
    const group = new THREE.Group();
    const R = 170;
    const planetMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const planet = new THREE.Mesh(planetGeo(R, [0x2a1a6a, 0x6a4ac8, 0xff9ad8, 0xffd8a8, 0xc8f0ff, 0x6a8aff, 0x3a2a8a], { seg: 64, light: [-0.3, 0.6, 0.75], ambient: 0.16, rim: 0.6, rimColor: 0xbfe8ff }), planetMat);
    const atmoMat = new THREE.MeshBasicMaterial({ color: 0x7fc8ff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false, fog: false });
    const atmo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.07, 48, 32), atmoMat);
    const ringMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
    const rings = new THREE.Mesh(ringGeo(R * 1.3, R * 2.2, [0xfff0d8, 0xd8b8ff, 0x8fd8ff, 0x6a5ab8], 160), ringMat);
    rings.rotation.set(-1.32, 0.18, 0.3);
    const haloMat = new THREE.SpriteMaterial({ map: kit.glowTexture(), color: 0x9fc8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const glow = new THREE.Sprite(haloMat);
    glow.scale.set(R * 4.2, R * 4.2, 1);
    // Küçük uydu
    const moon = new THREE.Mesh(planetGeo(16, [0xb8b0c8, 0xf0eaff], { seg: 24, light: [-0.3, 0.6, 0.75] }), planetMat);
    moon.position.set(R * 1.6, R * 0.5, 40);
    group.add(glow, atmo, planet, rings, moon);
    view.scene.add(group);

    const side = Math.random() < 0.5 ? -1 : 1;
    const DIST = 660;
    const Y0 = -R * 2.6;
    const Y1 = -10;
    const DURATION = 22;
    let t = 0;
    let emitAcc = 0;
    let chimed = false;
    const em = { x: 0, y: 0, z: 0, count: 26, speed: 5, spread: [6, 2, 6], dir: [0, 0.4, 0], color: 0xc8b0ff, color2: 0x8fe4ff, life: 2.8, size: 0.7, sizeEnd: 0.05, gravity: -0.8, drag: 0.4 };
    view.bus?.emit('sfx', { id: 'rumble' });

    const place = () => {
      const cam = view.camera.position;
      const rise = Math.min(1, t / 10);
      const e = rise * rise * (3 - 2 * rise);
      let y = Y0 + (Y1 - Y0) * e;
      if (t > DURATION - 5) y -= Math.pow(t - (DURATION - 5), 2) * 14; // sonunda yavaşça batar
      group.position.set(cam.x + side * 170, y, cam.z - DIST);
    };
    place();

    return {
      update(dt) {
        t += dt;
        place();
        planet.rotation.y += dt * 0.03;
        moon.position.x = Math.cos(t * 0.12) * R * 1.7;
        moon.position.z = Math.sin(t * 0.12) * R * 0.6 + 40;
        const inK = Math.min(1, t / 6);
        const outK = Math.min(1, Math.max(0, (DURATION - t) / 4));
        haloMat.opacity = 0.55 * inK * outK * (0.9 + 0.1 * Math.sin(t * 1.3));
        atmoMat.opacity = 0.3 * inK * outK;
        if (!chimed && t > 7) {
          chimed = true;
          view.bus?.emit('sfx', { id: 'chime' });
        }
        // Gezegen yükselirken trenin çevresinde yıldız tozu süzülür
        const p = view.particles;
        if (p && t < 12) {
          emitAcc += dt;
          while (emitAcc > 0.12) {
            emitAcc -= 0.12;
            const cam = view.camera.position;
            em.x = cam.x + side * (12 + Math.random() * 25);
            em.y = cam.y + 2 + Math.random() * 10;
            em.z = cam.z - 40 - Math.random() * 60;
            p.glow.emit(em);
          }
        }
        return t < DURATION;
      },
      dispose() {
        view.scene.remove(group);
        group.traverse((o) => {
          if (!o.isSprite) o.geometry?.dispose(); // sprite geometrisi three içinde paylaşımlı
        });
        planetMat.dispose();
        atmoMat.dispose();
        ringMat.dispose();
        haloMat.dispose();
      },
    };
  }

  // --------------------------------------------------------------------------- yolcular
  static passengers = [
    {
      id: 'spaceExplorer',
      name: 'Uzay Kâşifi',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const g = new THREE.Group();
        const W = 1.12;
        const grey = 0xb8b8c8;
        const dark = 0x8a8aa0;
        const pp = k.personParts({ body: 0xf2f2f8, legs: 0xe6e6ee, skin: 0xf2c9a0, wide: W, shoes: dark });
        const ctr = (geo) => (geo.computeBoundingBox(), geo.boundingBox.getCenter(new THREE.Vector3()));
        const sit = ctr(pp[0]).z > 0.13;
        // kol ekseni boyunca nokta ve yön (t<0 bileğe doğru), duruşa göre
        const arm = (x, t) => (sit ? { p: [x * (0.255 * W - 0.045 * t), 1.045 + 0.878 * t, 0.135 - 0.479 * t], r: [-0.5, 0, x * 0.05] } : { p: [x * (0.255 * W - 0.055 * t), 1.06 + 0.998 * t, 0], r: [0, 0, x * 0.055] });
        const parts = [...pp];
        for (const x of [-1, 1]) {
          const cuff = arm(x, -0.2);
          const band = arm(x, 0.12);
          parts.push(
            pt(P.sphere, grey, { p: ctr(pp[x < 0 ? 6 : 7]).toArray(), s: [0.14, 0.15, 0.14] }), // eldiven
            pt(P.cyl, 0xff8a3a, { p: cuff.p, r: cuff.r, s: [0.16, 0.06, 0.16] }), // bilek contası
            pt(P.cyl, 0x3a6ad8, { p: band.p, r: band.r, s: [0.15, 0.04, 0.15] }), // kol şeridi
            pt(P.box, grey, { p: [x * 0.2, 0.74, 0.125], r: [0, x * 0.6, 0], s: [0.08, 0.09, 0.05] }), // kemer cebi
            pt(P.sphere, grey, { p: [x * 0.13, 0.44, 0.085], s: [0.15, 0.1, 0.06] }), // dizlik
            pt(P.cyl, grey, { p: [x * 0.13, 0.17, 0], s: [0.23, 0.07, 0.23] }), // bot konçu
            pt(P.cyl, dark, { p: [x * 0.285, 1.58, 0], r: [0, 0, Math.PI / 2], s: [0.07, 0.04, 0.07] }), // kask lambası
          );
        }
        parts.push(
          // boyun contası ve kaskın oturduğu metal halka
          pt(P.cyl, 0xd8d8e4, { p: [0, 1.33, 0], s: [0.38, 0.08, 0.38] }),
          pt(new THREE.TorusGeometry(0.2, 0.035, 8, 28), grey, { p: [0, 1.36, 0], r: [Math.PI / 2, 0, 0] }),
          // kemer, toka, göğüs kontrol paneli, görev arması
          pt(new THREE.TorusGeometry(0.5, 0.07, 6, 28), grey, { p: [0, 0.74, 0], r: [Math.PI / 2, 0, 0], s: [0.54, 0.37, 0.5] }),
          pt(P.box, dark, { p: [0, 0.74, 0.21], s: [0.08, 0.06, 0.02] }),
          pt(P.box, 0xd0d0dc, { p: [0, 1.08, 0.17], s: [0.22, 0.14, 0.04] }),
          pt(P.cyl, 0x3a5ad8, { p: [-0.15, 1.22, 0.145], r: [Math.PI / 2, 0, 0.4], s: [0.1, 0.015, 0.1] }),
          pt(P.octa, 0xffe27a, { p: [-0.152, 1.22, 0.154], s: 0.035 }),
          // anten
          pt(P.cyl, grey, { p: [0.16, 1.9, -0.12], s: [0.018, 0.26, 0.018] }),
          // yaşam destek sırt çantası ve oksijen tüpleri
          pt(P.box, 0xd8d8e4, { p: [0, 1.06, -0.28], s: [0.44, 0.52, 0.18] }),
          pt(P.cyl, 0xd8d8e4, { p: [0, 1.32, -0.28], r: [0, 0, Math.PI / 2], s: [0.18, 0.44, 0.18] }),
          pt(P.cyl, dark, { p: [-0.12, 1.02, -0.4], s: [0.12, 0.44, 0.12] }),
          pt(P.cyl, dark, { p: [0.12, 1.02, -0.4], s: [0.12, 0.44, 0.12] }),
        );
        g.add(k.mesh(parts));
        // yukarı kaldırılmış altın vizör (yüz açık)
        g.add(k.mesh([pt(new THREE.SphereGeometry(0.295, 20, 6, 0, Math.PI, Math.PI * 0.1, Math.PI * 0.32), 0xffc860, { p: [0, 1.56, 0], r: [-0.15, 0, 0] })], { metal: true }));
        // panel ışıkları, kask lambaları ve anten ucu
        g.add(k.glowMesh([
          pt(P.box, 0x6ae8ff, { p: [-0.05, 1.1, 0.192], s: [0.03, 0.03, 0.01] }),
          pt(P.box, 0x9aff8a, { p: [0, 1.1, 0.192], s: [0.03, 0.03, 0.01] }),
          pt(P.box, 0xff6a8a, { p: [0.05, 1.1, 0.192], s: [0.03, 0.03, 0.01] }),
          pt(P.box, 0x6ae8ff, { p: [0, 1.05, 0.192], s: [0.14, 0.03, 0.01] }),
          pt(P.cyl, 0xe8f6ff, { p: [-0.31, 1.58, 0], r: [0, 0, Math.PI / 2], s: [0.05, 0.012, 0.05] }),
          pt(P.cyl, 0xe8f6ff, { p: [0.31, 1.58, 0], r: [0, 0, Math.PI / 2], s: [0.05, 0.012, 0.05] }),
          pt(P.sphere, 0xff6a8a, { p: [0.16, 2.05, -0.12], s: 0.06 }),
        ], 2.6));
        // cam kask: boyun halkasına oturur, başı hiç kesmez
        const glass = k.cachedMaterial('cosmic:helmetGlass', () => new THREE.MeshStandardMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.2, depthWrite: false }));
        const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.753), glass);
        helmet.position.set(0, 1.56, 0);
        g.add(helmet);
        return g;
      },
    },
    {
      id: 'moonRabbit',
      name: 'Ay Tavşanı',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const g = new THREE.Group();
        const S = 0.86;
        const W = 1.15;
        const u = (a) => a.map((v) => v * S); // ölçeksiz figür koordinatı → tavşan ölçeği
        const fur = 0xfaf8ff;
        const jacket = 0x6a5ab8;
        const trim = 0xf4e8c8;
        const obi = 0xffc84a;
        const pp = k.personParts({ body: jacket, legs: 0xf4f0ff, skin: 0xffffff, scale: S, wide: W, face: false, shoes: 0xffffff });
        const ctr = (geo) => (geo.computeBoundingBox(), geo.boundingBox.getCenter(new THREE.Vector3()));
        const sit = ctr(pp[0]).z > 0.13 * S;
        const arm = (x, t) => (sit ? { p: u([x * (0.255 * W - 0.045 * t), 1.045 + 0.878 * t, 0.135 - 0.479 * t]), r: [-0.5, 0, x * 0.05] } : { p: u([x * (0.255 * W - 0.055 * t), 1.06 + 0.998 * t, 0]), r: [0, 0, x * 0.055] });
        const parts = [...pp];
        // tavşan yüzü: ağız pofuduklari, pembe burun, dişler, allık, bıyıklar, alında tüy
        for (const x of [-1, 1]) {
          parts.push(
            pt(P.sphere, fur, { p: u([x * 0.04, 1.48, 0.18]), s: u([0.1, 0.08, 0.07]) }),
            pt(P.box, 0xffffff, { p: u([x * 0.012, 1.44, 0.19]), s: u([0.022, 0.035, 0.01]) }),
            pt(P.sphere, 0xffb0c8, { p: u([x * 0.12, 1.52, 0.165]), s: u([0.055, 0.03, 0.02]) }),
            pt(P.box, 0xc8c0d8, { p: u([x * 0.15, 1.495, 0.15]), r: [0, x * 0.35, x * 0.12], s: u([0.12, 0.006, 0.006]) }),
            pt(P.box, 0xc8c0d8, { p: u([x * 0.15, 1.475, 0.15]), r: [0, x * 0.35, -x * 0.1], s: u([0.12, 0.006, 0.006]) }),
          );
        }
        parts.push(
          pt(P.sphere, 0xff8ab0, { p: u([0, 1.515, 0.205]), s: u([0.055, 0.04, 0.035]) }),
          pt(P.sphere, fur, { p: u([0, 1.74, 0.1]), s: u([0.12, 0.07, 0.09]) }),
        );
        // uzun kulaklar (biri hafif yana düşük), pembe iç yüzlü; tabanları başın tepesine gömülü
        for (const [c, r] of [[[-0.08, 1.95, -0.02], [-0.08, 0, 0.12]], [[0.1, 1.93, -0.02], [-0.15, 0, -0.35]]]) {
          const inner = new THREE.Vector3(0, 0, 0.026).applyEuler(new THREE.Euler(...r)).add(new THREE.Vector3(...c));
          parts.push(
            pt(P.capsule, fur, { p: u(c), r, s: u([0.1, 0.2, 0.06]) }),
            pt(P.capsule, 0xffb8d0, { p: u(inner.toArray()), r, s: u([0.055, 0.15, 0.025]) }),
          );
        }
        // kimono ceket: çapraz krem yaka, geniş kol ağızları, altın obi kuşak, arkada fiyonk ve pamuk kuyruk
        for (const x of [-1, 1]) {
          const cuff = arm(x, -0.17);
          parts.push(
            pt(P.box, trim, { p: u([x * 0.045, 1.15, 0.168]), r: [-0.2, 0, -x * 0.32], s: u([0.05, 0.32, 0.014]) }),
            pt(new THREE.CylinderGeometry(0.42, 0.5, 1, 12), trim, { p: cuff.p, r: cuff.r, s: u([0.19, 0.09, 0.19]) }),
            pt(P.sphere, obi, { p: u([x * 0.07, 0.77, -0.22]), s: u([0.12, 0.08, 0.05]) }),
          );
        }
        parts.push(
          pt(P.torus, obi, { p: u([0, 0.76, 0]), r: [Math.PI / 2, 0, 0], s: u([0.58, 0.38, 0.5]) }),
          pt(P.box, 0xd83a5a, { p: u([0, 0.76, 0.235]), s: u([0.06, 0.07, 0.03]) }),
          pt(P.sphere, 0xd83a5a, { p: u([0, 0.77, -0.235]), s: u([0.05, 0.05, 0.04]) }),
          pt(P.sphere, fur, { p: u([0, 0.62, -0.19]), s: u([0.17, 0.17, 0.17]) }),
        );
        // mochi tokmağı sol elde: sap elin içinden öne-yukarı uzanır, baş kolun önünde kalır
        const h = ctr(pp[6]);
        const dir = new THREE.Vector3(0, Math.cos(0.45), Math.sin(0.45));
        const ax = new THREE.Vector3(0, -Math.sin(0.45), Math.cos(0.45));
        const top = h.clone().addScaledVector(dir, 0.45);
        parts.push(
          pt(P.cyl, 0xa87a4a, { p: h.clone().addScaledVector(dir, 0.175).toArray(), r: [0.45, 0, 0], s: [0.035, 0.55, 0.035] }),
          pt(P.cyl, 0xd8b48a, { p: top.toArray(), r: [0.45 + Math.PI / 2, 0, 0], s: [0.14, 0.24, 0.14] }),
          pt(P.cyl, 0x7a5434, { p: top.clone().addScaledVector(ax, 0.095).toArray(), r: [0.45 + Math.PI / 2, 0, 0], s: [0.15, 0.025, 0.15] }),
          pt(P.cyl, 0x7a5434, { p: top.clone().addScaledVector(ax, -0.095).toArray(), r: [0.45 + Math.PI / 2, 0, 0], s: [0.15, 0.025, 0.15] }),
        );
        g.add(k.mesh(parts));
        g.add(k.glowMesh([
          // kırmızı parlayan gözler ve göğüste hilal arma
          ...[-1, 1].flatMap((x) => [
            pt(P.sphere, 0xff3a6a, { p: u([x * 0.075, 1.58, 0.18]), s: u([0.05, 0.064, 0.04]) }),
            pt(P.sphereLow, 0xffffff, { p: u([x * 0.068, 1.598, 0.2]), s: u([0.018, 0.018, 0.018]) }),
          ]),
          pt(new THREE.TorusGeometry(0.07, 0.02, 4, 12, Math.PI * 1.3), 0xfff0a0, { p: u([-0.13, 1.0, 0.158]), r: [0, -0.45, 0.6], s: S }),
        ], 2.4));
        return g;
      },
    },
    {
      id: 'starCollector',
      name: 'Yıldız Toplayıcısı',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const g = new THREE.Group();
        const coat = 0x24245a;
        const gold = 0xe8c86a;
        const pp = k.personParts({ body: 0x2a2a6a, legs: 0x3a3050, skin: 0xd8b090, shoes: 0x4a3424 });
        const ctr = (geo) => (geo.computeBoundingBox(), geo.boundingBox.getCenter(new THREE.Vector3()));
        const sit = ctr(pp[0]).z > 0.13;
        const seg = (a, b, r0, r1, col) => {
          const A = new THREE.Vector3(...a);
          const B = new THREE.Vector3(...b);
          const d = B.clone().sub(A);
          const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
          return pt(new THREE.CylinderGeometry(r1, r0, d.length(), 10), col, { p: A.add(B).multiplyScalar(0.5).toArray(), r: [e.x, e.y, e.z] });
        };
        const hoodGeo = () => new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.62);
        // çapraz çanta askısı: sağ omuzdan sol kalçaya göğüste uzanan kayış
        const strap = new THREE.TorusGeometry(1, 0.08, 6, 32).scale(0.29, 0.185, 0.25).rotateX(Math.PI / 2).rotateZ(0.8);
        const parts = [
          ...pp,
          // belden açılan uzun palto eteği (önü açık, bacakların dışında kalır) ve altın kenar şeritleri
          pt(new THREE.CylinderGeometry(0.26, 0.36, 0.55, 18, 1, true, 0.35, Math.PI * 2 - 0.7), coat, { p: [0, 0.5, 0], s: [1, 1, 0.75] }),
          ...[-1, 1].map((x) => seg([x * 0.089, 0.775, 0.183], [x * 0.123, 0.225, 0.254], 0.012, 0.012, gold)),
          // geniş yakalar, çift sıra düğme, kemer
          ...[-1, 1].flatMap((x) => [
            pt(P.box, 0x3a3a8a, { p: [x * 0.07, 1.25, 0.153], r: [-0.4, 0, -x * 0.5], s: [0.1, 0.2, 0.014] }),
            ...[1.05, 0.9].map((y) => pt(P.sphereLow, gold, { p: [x * 0.06, y, 0.17], s: 0.035 })),
          ]),
          pt(new THREE.TorusGeometry(0.5, 0.07, 6, 28), 0x5a3a24, { p: [0, 0.8, 0], r: [Math.PI / 2, 0, 0], s: [0.49, 0.355, 0.5] }),
          pt(P.box, gold, { p: [0, 0.8, 0.2], s: [0.06, 0.05, 0.015] }),
          pt(strap, 0x6a4a2a, { p: [0, 1.05, 0] }),
          pt(P.box, 0x6a4a2a, { p: [-0.15, 0.86, 0.175], r: [0, -0.5, 0], s: [0.16, 0.13, 0.06] }),
          pt(P.box, 0x8a6038, { p: [-0.148, 0.9, 0.2], r: [0.2, -0.5, 0], s: [0.165, 0.06, 0.02] }),
          // kukuleta: başı geniş saran kabuk (yüz açık), koyu astar, altın kenar, arkaya sarkan sivri uç
          pt(hoodGeo(), coat, { p: [0, 1.56, -0.02], r: [-0.85, 0, 0], s: 0.5 }),
          pt(hoodGeo(), 0x14143a, { p: [0, 1.56, -0.02], r: [-0.85, 0, 0], s: [-0.49, 0.49, 0.49] }),
          pt(new THREE.TorusGeometry(0.233, 0.02, 6, 28), gold, { p: [0, 1.499, 0.049], r: [Math.PI / 2 - 0.85, 0, 0] }),
          seg([0, 1.71, -0.2], [0, 1.52, -0.4], 0.09, 0.01, coat),
        ];
        // sol elde yıldız ağı: sap elin içinden geçer, halka başın üstünde ve yanında kalır
        const hl = ctr(pp[6]);
        const nx = hl.x;
        const nz = sit ? hl.z : hl.z + 0.09;
        parts.push(
          pt(P.cyl, 0x8a6a4a, { p: [nx, sit ? 1.25 : 1.065, nz], s: [0.035, sit ? 1.26 : 1.63, 0.035] }),
          pt(P.torus, 0xc8a8ff, { p: [nx, 2.0, nz], s: 0.28 }),
        );
        // sağ elde yıldız feneri (oturuşta kucakta)
        const hr = ctr(pp[7]);
        const lc = sit ? [hr.x, 0.83, hr.z + 0.04] : [hr.x + 0.05, hr.y - 0.2, hr.z + 0.04];
        const L = (y) => [lc[0], lc[1] + y, lc[2]];
        parts.push(
          pt(P.torus, 0x4a4a6a, { p: L(0.15), s: 0.09 }),
          pt(P.cone, 0x4a4a6a, { p: L(0.1), s: [0.15, 0.08, 0.15] }),
          pt(P.cyl, 0x4a4a6a, { p: L(0.06), s: [0.16, 0.02, 0.16] }),
          pt(P.cyl, 0x4a4a6a, { p: L(-0.08), s: [0.15, 0.03, 0.15] }),
          ...[0, 1, 2, 3].map((i) => pt(P.box, 0x4a4a6a, { p: [lc[0] + Math.cos(i * 1.57 + 0.78) * 0.06, lc[1] - 0.01, lc[2] + Math.sin(i * 1.57 + 0.78) * 0.06], s: [0.012, 0.13, 0.012] })),
        );
        g.add(k.mesh(parts));
        // ağ torbası (yarı saydam) ve içindeki yıldızlar
        g.add(new THREE.Mesh(k.merge([pt(P.cone, 0xa898ff, { p: [nx, 2.0, nz - 0.12], r: [-Math.PI / 2, 0, 0], s: [0.27, 0.24, 0.27] })]), k.ghostMaterial()));
        const glow = [
          ...[[-0.04, 0.02, -0.08], [0.04, -0.03, -0.1], [0, 0.04, -0.15]].map(([x, y, z], i) => pt(P.octa, i % 2 ? 0xfff0a0 : 0xa8e8ff, { p: [nx + x, 2.0 + y, nz + z], r: [i, i * 2, 0], s: [0.07, 0.11, 0.07] })),
          pt(P.sphere, 0xffe6a0, { p: lc, s: [0.1, 0.12, 0.1] }),
          pt(P.octa, 0xfff6c0, { p: [0, 1.33, 0.15], s: 0.05 }), // yaka broşu
          pt(P.octa, 0xfff0a0, { p: [-0.13, 0.94, 0.17], s: 0.06 }), // çantadan taşan yıldız
        ];
        // palto eteğine serpiştirilmiş yıldızlar
        for (const [th, y] of [[1.0, 0.6], [-1.1, 0.42], [2.2, 0.55], [-2.3, 0.35], [Math.PI, 0.6], [0.7, 0.32]]) {
          const r = 0.26 + ((0.775 - y) / 0.55) * 0.1 + 0.004;
          glow.push(pt(P.octa, 0xfff0a0, { p: [r * Math.sin(th), y, 0.75 * r * Math.cos(th)], s: 0.04 }));
        }
        g.add(k.glowMesh(glow, 3));
        const h = k.halo(0xffe6a0, 1.1, 0.7);
        h.position.set(...lc);
        g.add(h);
        return g;
      },
    },
  ];

  // --------------------------------------------------------------------------- engeller
  static obstacles = {
    // Yanan meteor (düşen): yönetici y'yi canlandırır, zemin işaretini çizer
    meteor: (k) => {
      const g = new THREE.Group();
      const spin = new THREE.Group();
      spin.position.y = 1.35;
      g.add(spin);
      spin.add(k.mesh([
        rock(0x3a2a34, { s: [2.2, 2.1, 2.1] }, 0.25, 0.7),
        rock(0x4a3440, { p: [0.6, 0.6, 0.4], s: 0.85 }, 0.3, 2.1, 0),
        rock(0x2a1e28, { p: [-0.55, -0.5, 0.5], s: 0.75 }, 0.3, 3.4, 0),
      ], { flat: true }));
      // Kızgın çatlaklar
      const cracks = [];
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        const b = (i % 3 - 1) * 0.6;
        cracks.push(k.part(k.PRIM.box, i % 2 ? 0xffb84a : 0xff6a2a, { p: [Math.cos(a) * Math.cos(b) * 1.04, Math.sin(b) * 1.0, Math.sin(a) * Math.cos(b) * 1.02], r: [a, b * 2, a * 0.5], s: [0.09, 0.75, 0.09] }));
      }
      spin.add(k.glowMesh(cracks, 3));
      // Ateş kuyruğu (yukarıya doğru): yeni/önbellekli eklemeli materyal
      const fireMat = k.cachedMaterial('cosmic:fire', () => {
        const m = k.vcBasic({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
        m.color.setScalar(2.2);
        return m;
      });
      const trail = new THREE.Group();
      trail.position.y = 1.35;
      const flame = new THREE.Mesh(k.merge([
        k.part(k.PRIM.cone, 0xff5a1a, { p: [0, 2.6, 0], s: [2.2, 5.2, 2.2] }),
        k.part(k.PRIM.cone, 0xffb04a, { p: [0, 2.0, 0], s: [1.6, 4.2, 1.6] }),
        k.part(k.PRIM.cone, 0xfff0a0, { p: [0, 1.4, 0], s: [0.9, 3, 0.9] }),
      ]), fireMat);
      trail.add(flame);
      g.add(trail);
      const h = k.halo(0xff7a2a, 5.5, 0.75);
      h.position.y = 1.35;
      g.add(h);
      g.userData.animate = (st, t, dt) => {
        spin.rotation.x += dt * 1.7;
        spin.rotation.z += dt * 0.9;
        const fall = Math.min(1, Math.max(0, st.y) / 12);
        const flick = Math.sin(t * 31) * 0.06 + Math.sin(t * 17) * 0.05;
        // Düşerken uzun kuyruk, yere inince için için yanan kısa alev
        trail.scale.set(1 + flick, 0.25 + fall * 1.4 + flick, 1 + flick);
        flame.rotation.y = t * 4;
        h.scale.setScalar(5 + fall * 2 + Math.sin(t * 12) * 0.4);
      };
      return g;
    },

    // Sabit asteroit: kraterli kaya, gömülü kristaller ve yörüngede taşlar
    asteroid: (k) => {
      const g = new THREE.Group();
      const body = new THREE.Group();
      body.position.y = 1.35;
      g.add(body);
      const parts = [
        rock(0x6a5e78, { s: [2.3, 2.4, 2.0] }, 0.2, 5.5, 2),
        rock(0x5a4e68, { p: [0.65, -0.7, 0.3], s: 0.85 }, 0.25, 1.1),
        rock(0x7a6e88, { p: [-0.6, 0.8, -0.2], s: 0.75 }, 0.25, 2.9),
      ];
      // Kraterler
      for (const [x, y, z, s] of [[0.5, 0.4, 1.0, 0.5], [-0.6, -0.3, 0.95, 0.4], [0.1, -0.8, 0.8, 0.35], [-0.2, 0.9, 0.7, 0.3]]) {
        parts.push(k.part(k.PRIM.cylLow, 0x3e344a, { p: [x, y, z], r: [Math.PI / 2 - y * 0.6, x * 0.6, 0], s: [s, 0.08, s] }));
        parts.push(k.part(k.PRIM.torus, 0x7a6e88, { p: [x, y, z + 0.03], r: [-y * 0.6, x * 0.6, 0], s: [s * 0.95, s * 0.95, 0.8] }));
      }
      body.add(k.mesh(parts, { flat: true }));
      body.add(k.glowMesh([
        k.part(k.PRIM.octa, 0xb48aff, { p: [0.7, 0.75, 0.6], r: [0.4, 0, -0.6], s: [0.3, 0.9, 0.3] }),
        k.part(k.PRIM.octa, 0x8fe4ff, { p: [0.95, 0.5, 0.35], r: [0.2, 0, -1.0], s: [0.22, 0.6, 0.22] }),
        k.part(k.PRIM.octa, 0xb48aff, { p: [-0.9, -0.3, 0.6], r: [-0.3, 0, 0.9], s: [0.25, 0.7, 0.25] }),
      ], 2.6));
      // Yörüngedeki çakıllar
      const orbit = new THREE.Group();
      orbit.position.y = 1.35;
      orbit.rotation.x = 0.4;
      orbit.add(k.mesh(Array.from({ length: 6 }, (_, i) => rock(0x8a7e98, { p: [Math.cos((i / 6) * TAU) * 1.3, 0, Math.sin((i / 6) * TAU) * 1.3], s: 0.16 + (i % 3) * 0.07 }, 0.3, i, 0)), { flat: true }));
      g.add(orbit);
      g.userData.animate = (st, t, dt) => {
        body.rotation.y += dt * 0.25;
        body.position.y = 1.35 + Math.sin(t * 1.1) * 0.06;
        orbit.rotation.y += dt * 0.9;
      };
      return g;
    },

    // Boşluk yarığı (zamanlı): şeritte açılıp kapanan boyutsal yırtık
    voidRift: (k) => {
      const g = new THREE.Group();
      // Tırtıklı mercek şekli
      const tearShape = (rx, ry, jag) => {
        const s = new THREE.Shape();
        const N = 22;
        for (let i = 0; i < N; i++) {
          const a = (i / N) * TAU;
          const j = i % 2 ? 1 : 1 - jag;
          const x = Math.sin(a) * rx * j * (0.55 + 0.45 * Math.abs(Math.cos(a * 0.5)));
          const y = Math.cos(a) * ry * j;
          if (i === 0) s.moveTo(x, y);
          else s.lineTo(x, y);
        }
        s.closePath();
        return new THREE.ShapeGeometry(s);
      };
      const tear = new THREE.Group();
      tear.position.y = 1.9;
      g.add(tear);
      const coreMat = k.cachedMaterial('cosmic:riftCore', () => new THREE.MeshBasicMaterial({ color: 0x05010c, side: THREE.DoubleSide }));
      const core = new THREE.Mesh(tearShape(1.0, 1.55, 0.18), coreMat);
      core.position.z = 0.02;
      const edgeG = tearShape(1.15, 1.7, 0.3);
      const edge = new THREE.Mesh(k.merge([k.part(edgeG, 0xc86aff)]), k.glowMaterial(3));
      edgeG.dispose();
      const edge2G = tearShape(1.3, 1.82, 0.42);
      const edge2 = new THREE.Mesh(k.merge([k.part(edge2G, 0x5ae0ff)]), k.cachedMaterial('cosmic:riftOuter', () => {
        const m = k.vcBasic({ transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
        m.color.setScalar(2);
        return m;
      }));
      edge2G.dispose();
      edge.position.z = 0.0;
      edge2.position.z = -0.03;
      // İçeride dönen yıldız girdabı
      const swirl = k.glowMesh(Array.from({ length: 14 }, (_, i) => {
        const a = i * 1.9;
        const rr = 0.15 + (i / 14) * 0.85;
        return k.part(k.PRIM.octa, i % 2 ? 0xffffff : 0xd8a8ff, { p: [Math.cos(a) * rr * 0.8, Math.sin(a) * rr * 1.2, 0.05], s: 0.08 + (i % 3) * 0.04 });
      }), 3.2);
      tear.add(edge2, edge, core, swirl);
      // İçine çekilen kaya kıymıkları
      const shards = new THREE.Group();
      shards.position.y = 1.9;
      const shardMesh = k.mesh(Array.from({ length: 6 }, (_, i) => k.part(k.PRIM.tetra, 0x6a5a88, { p: [Math.cos((i / 6) * TAU) * 1.3, Math.sin((i / 6) * TAU) * 1.5, 0.4], r: [i, i * 2, 0], s: 0.28 + (i % 2) * 0.12 })), { flat: true });
      shards.add(shardMesh);
      g.add(shards);
      // Zemindeki çatlak: kapalıyken bile ipucu
      const floor = k.glowMesh([
        k.part(k.PRIM.box, 0xb06aff, { p: [0, 0.04, 0], s: [0.12, 0.04, 2.2] }),
        k.part(k.PRIM.box, 0xb06aff, { p: [0.25, 0.04, 0.6], r: [0, 0.7, 0], s: [0.07, 0.04, 0.8] }),
        k.part(k.PRIM.box, 0xb06aff, { p: [-0.25, 0.04, -0.5], r: [0, -0.8, 0], s: [0.07, 0.04, 0.7] }),
      ], 2.2);
      g.add(floor);
      // Uyarı direkleri
      const posts = k.glowMesh([
        k.part(k.PRIM.octa, 0xff3a8a, { p: [-1.5, 1.2, 0.2], s: [0.28, 0.6, 0.28] }),
        k.part(k.PRIM.octa, 0xff3a8a, { p: [1.5, 1.2, 0.2], s: [0.28, 0.6, 0.28] }),
        k.part(k.PRIM.cyl, 0xff3a8a, { p: [-1.5, 0.45, 0.2], s: [0.07, 0.9, 0.07] }),
        k.part(k.PRIM.cyl, 0xff3a8a, { p: [1.5, 0.45, 0.2], s: [0.07, 0.9, 0.07] }),
      ], 2.8);
      g.add(posts);
      g.userData.animate = (st, t) => {
        const o = st.open ?? (st.active ? 1 : 0);
        // Kapalıyken ince ışık çizgisi, açıkken tam yırtık; kenarlar çıtırdar
        const crackle = o > 0.5 ? Math.sin(t * 37) * 0.04 + Math.sin(t * 23) * 0.03 : 0;
        tear.scale.set(0.05 + 0.95 * o + crackle, 0.35 + 0.65 * o, 1);
        edge2.scale.set(1 + crackle * 2, 1 - crackle, 1);
        swirl.rotation.z = t * (1 + o * 3);
        swirl.visible = o > 0.15;
        // Kıymıklar açıkken içeri doğru spiral çizer
        shards.rotation.z = t * 1.6;
        const pull = o > 0.05 ? 1 - ((t * 0.6) % 1) * o : 1;
        shards.scale.set(pull, pull, 1);
        shards.visible = o > 0.05;
        floor.scale.x = 1 + o * 0.8;
        posts.visible = st.active && (st.locked || (o > 0.3 && Math.sin(t * 10) > 0));
      };
      return g;
    },
  };
}
