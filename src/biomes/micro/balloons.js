// RENKLİ BALONLAR DÜNYASI — sabahın ilk ışığında, çiyli çayırlarda balon şenliği.
// Sahne Blender modelleriyle kurulur (tools/blender/senlik_balon.py, senlik_yer.py → public/models/senlik_*.glb):
// beş ayrı sıcak hava balonu (3 ayrıntı düzeyi), rayın üstünde balonların taşıdığı kumaş kemer, bayrak ipleri,
// şişirilen ve sönük balonlar, kır çiçekleri; göğe yükselen küçük balonlar.
// Güneş karşıdadır: kumaş ışığı geçirir; brülörler sırayla yanınca zarf içten ışır. Model yoksa boş geometriyle kurulur.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';
import { hasModel } from '../../core/AssetManager.js';
import { glowVC, modelGeo, shadeFar } from '../modelGeo.js';
import { groundHeight } from '../../world/Ground.js';
import { MICRO_BIOMES } from '../../config/biomeConfig.js';

const TAU = Math.PI * 2;

// Blender paletiyle aynı adlar (tools/blender/senlik_ortak.py PAL); oyunda materyal yuvası → köşe rengi
const COL = {
  kirmizi: 0xe8364a, turuncu: 0xff8a2b, sari: 0xffcb33, yesil: 0x5fc45a, camgobegi: 0x22b8b4,
  mavi: 0x2f86e0, mor: 0x8a55d6, pembe: 0xff6fae, krem: 0xfff0d2, gece: 0x2b3a86, gece2: 0x3f55b0,
  mercan: 0xff6a4d, lila: 0xc49af0,
  altin: 0xf0b63c, bant: 0x8a4a3c, hasir: 0xe0ac66, hasir_koyu: 0xa06a38, deri: 0x6b3a22,
  celik: 0xaab4bd, halat: 0xcfae78, cuval: 0xb98f5c, ahsap: 0xa8743f, tup: 0xd8453a,
  ot: 0x7fae4c, ot_koyu: 0x4d8040, govde: 0x6a4a36, tepe: 0x6f9a5a, tepe_koyu: 0x4b7350,
  alev: 0xffb347,
};
const mg = (name, o = {}) => modelGeo(name, COL, { mul: { alev: 3.2 }, ...o });
const CFG = MICRO_BIOMES.balloons;
const FOG = CFG.palette.fogColor;
const SUN = new THREE.Vector3(...CFG.palette.sunDir).normalize();
/** Zeminin o noktadaki yüksekliği; d = ray boyunca mesafe (dünya z = -d). */
const gy = (x, d) => groundHeight(CFG.ground, x, -d);

const PARTY = [0xff4a6a, 0xffc83a, 0x4ab8ff, 0x7be36a, 0xb07aff, 0xff8a3a, 0xff7ad8, 0x3addc0];
/** Balon türleri; r: zarf yarıçapı, h: boy (metre). mid: ortadaki kopyaların başka renk takımı. */
const KINDS = [
  { id: 'a', r: 7.6, h: 25 },
  { id: 'b', r: 6.5, h: 28, mid: { gece: 0x9c2f5c, gece2: 0xc8456e, mor: 0xff8a2b, pembe: 0xffcb33 } },
  { id: 'c', r: 8.4, h: 22, mid: { mercan: 0x8a55d6, camgobegi: 0xff6fae, mavi: 0xe8364a } },
  { id: 'd', r: 8.0, h: 22, mid: { pembe: 0x2f86e0, lila: 0x8fd0f6, mor: 0xff6a4d } },
  { id: 'e', r: 7.2, h: 22 },
];

/** Materyale köşe / parça kodu ekler (mevcut eklentiyi korur). uTime ve iPos'u BiomeBase.patch ya da lifeUniforms verir. */
function extend(mat, key, { vert = '', vertHead = '', frag = '', fragHead = '', uniforms = {} }) {
  const own = Object.hasOwn(mat, 'onBeforeCompile') ? mat.onBeforeCompile : null;
  const ownKey = own ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (shader, renderer) => {
    own?.call(mat, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${vertHead}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${fragHead}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${frag}`);
  };
  mat.customProgramCacheKey = () => `${ownKey}|${key}`;
  return mat;
}

/**
 * Kumaş malzemesi: arkadan gelen güneşi geçirir; burner = true ise brülör yanıp söndükçe zarf ağızdan yukarı doğru
 * içten ışır, alev de aynı ritimle büyür.
 */
function fabric({ burner = false, thru = 0.55, roughness = 0.62, bob = 0, fill = 0.1, extra = '' } = {}) {
  const m = glowVC(kit.vcStandard({ roughness, metalness: 0, side: THREE.DoubleSide }), { rim: 0.22, rimColor: 0xffd9b0, fill });
  const drift = bob ? `
  float bp = iPos.x * 0.37 + iPos.z * 0.21;
  float hang = clamp((position.y - 2.0) / 20.0, -0.2, 1.0);
  transformed.y += sin(uTime * 0.45 + bp) * ${bob.toFixed(2)};
  transformed.x += sin(uTime * 0.31 + bp * 1.7) * ${bob.toFixed(2)} * (0.6 + 0.5 * hang);
  transformed.z += cos(uTime * 0.27 + bp) * ${(bob * 0.6).toFixed(2)};` : '';
  return extend(m, `senlik:${burner},${thru},${bob},${extra.length}`, {
    vertHead: 'varying float vSenH; varying float vSenB;',
    vert: `
  vSenH = position.y;
  vSenB = 0.0;
  ${burner ? `
  float bt = uTime * 0.5 + iPos.x * 0.13 + iPos.z * 0.071;
  float bf = fract(bt);
  vSenB = smoothstep(0.0, 0.06, bf) * (1.0 - smoothstep(0.38, 0.62, bf)) * (0.92 + 0.08 * sin(uTime * 31.0));` : ''}
  ${drift}
  ${extra}`,
    fragHead: 'varying float vSenH; varying float vSenB; uniform vec3 uSenSun; uniform vec3 uSenCol;',
    frag: `
  float senBack = max(0.0, -dot(normal, normalize((viewMatrix * vec4(uSenSun, 0.0)).xyz)));
  float senCloth = ${burner ? 'smoothstep(4.0, 5.2, vSenH)' : '1.0'};
  totalEmissiveRadiance += diffuseColor.rgb * uSenCol * senBack * senCloth * ${thru.toFixed(2)};
  ${burner ? `
  float senIn = senCloth * exp(-max(0.0, vSenH - 5.4) * 0.11);
  totalEmissiveRadiance += (diffuseColor.rgb * vec3(1.0, 0.80, 0.52) * 1.5 + vec3(0.10, 0.045, 0.01)) * senIn * (0.22 + 0.95 * vSenB);
  totalEmissiveRadiance *= mix(1.0, 0.45 + 0.9 * vSenB, gvOn);` : ''}`,
    uniforms: { uSenSun: { value: SUN }, uSenCol: { value: new THREE.Color(CFG.palette.dirColor) } },
  });
}

export class BalloonsMicro extends BiomeVisual {
  static id = 'balloons';

  /**
   * Chunk yerleşimi tek yerde kararlaştırılır; türler yalnız kendi payını okur. Böylece balonlar birbirine girmez,
   * kemer ve bayrak ipi sırayla gelir, yan yana aynı balon durmaz.
   */
  layout(c) {
    if (this._lay?.start === c.start) return this._lay;
    const n = Math.round(c.start / c.len);
    const even = ((n % 2) + 2) % 2 === 0;
    const L = { start: c.start, arch: null, flag: null, inflate: null, camp: null, balloons: [], busy: [] };
    const mid = c.start + c.len * 0.5;
    if (even) L.arch = mid;
    else L.flag = mid + c.rng.range(-8, 8);
    // yerdeki sahne: sırayla şişirilen balon ya da kamp
    const side = even ? 1 : -1;
    const spot = (x, d, r) => {
      L.busy.push([x, d, r]);
      return { x, d, y: gy(x, d) };
    };
    if (even) L.inflate = spot(-side * c.rng.range(23, 27), c.start + c.len * 0.14, 11);
    else L.camp = spot(side * c.rng.range(17, 20), c.start + c.len * 0.86, 9);
    // havadaki balonlar
    const hits = (x, y, d, r) => L.balloons.some((b) => Math.hypot(x - b.x, d - b.d) < (r + b.r) * 1.08 && Math.abs(y - b.y) < 26);
    let last = this._lastKind ?? 0;
    const put = (lod, x, y, d, s) => {
      last = (last + c.rng.int(1, KINDS.length - 1)) % KINDS.length;
      const K = KINDS[last];
      if (hits(x, y, d, K.r * s)) return;
      L.balloons.push({ k: last, lod, x, y, d, s, r: K.r * s, rotY: c.rng.range(0, TAU) });
    };
    // yakın: biri ayrıntılı, sepeti göz hizasında; biri karşı yanda yüksekte
    put(0, side * c.rng.range(20, 25), c.rng.range(2.6, 5.5), c.start + c.len * 0.3, 1);
    put(1, -side * c.rng.range(24, 33), c.rng.range(9, 17), c.start + c.len * 0.66, 1);
    // 1: orta — bazıları çayırda bağlı durur
    for (let i = 0; i < 5; i++) {
      const x = c.side() * c.rng.range(42, 125);
      const d = c.d();
      put(1, x, c.rng.chance(0.25) ? gy(x, d) + 0.2 : Math.max(gy(x, d), 0) + c.rng.range(6, 42), d, c.rng.range(0.9, 1.2));
    }
    // 2: uzak
    for (let i = 0; i < 6; i++) put(2, c.side() * c.rng.range(130, 330), c.rng.range(24, 95), c.d(), c.rng.range(1.0, 1.5));
    this._lastKind = last;
    this._lay = L;
    return L;
  }

  buildProps() {
    const single = (name, model, material, get) =>
      this.addKind({
        name,
        geometry: mg(model),
        material,
        perChunk: 1,
        place: (c) => {
          const p = get(this.layout(c));
          if (p) c.add(p.x ?? 0, p.y ?? 0, p.d, { rotY: p.rotY ?? 0 });
        },
      });

    // 1) Rayın üstü: balonların taşıdığı kumaş kemer ile bayrak ipleri sırayla
    const breeze = `
  transformed.z += sin(uTime * 1.6 + position.x * 0.55 + iPos.z) * 0.10 * smoothstep(0.5, 6.0, position.y);
  transformed.y += sin(uTime * 0.8 + position.x * 0.12) * 0.10 * smoothstep(8.0, 15.0, position.y);`;
    single('arch', 'senlik_kemer', fabric({ thru: 0.75, fill: 0.16, extra: breeze }), (L) => L.arch !== null && { y: gy(14, L.arch) + 0.15, d: L.arch });
    single('bunting', 'senlik_bayrak', fabric({ thru: 0.75, fill: 0.16, extra: `
  float fl = smoothstep(1.0, 4.0, position.y) * step(0.35, abs(abs(position.x) - 11.5));
  transformed.z += sin(uTime * 3.1 + position.x * 1.7 + position.y * 2.0) * 0.12 * fl;` }), (L) => L.flag !== null && { y: gy(11.5, L.flag), d: L.flag });

    // 2) Sıcak hava balonları: yakın / orta / uzak ayrıntı
    for (const [lod, perChunk] of [[0, 1], [1, 3], [2, 4]]) {
      KINDS.forEach((K, i) => {
        this.addKind({
          name: `balon_${K.id}${lod}`,
          geometry: mg(`senlik_balon_${K.id}`, { lod, colors: lod === 1 && K.mid ? K.mid : {} }),
          material: fabric({ burner: K.id !== 'e', bob: lod === 2 ? 0 : 0.55, fill: K.id === 'e' ? 0.16 : 0.1, roughness: K.id === 'e' ? 0.32 : 0.62 }),
          perChunk,
          place: (c) => {
            for (const b of this.layout(c).balloons) if (b.k === i && b.lod === lod) c.add(b.x, b.y, b.d, { rotY: b.rotY, scale: b.s });
          },
        });
      });
    }

    // 3) Yerdeki şenlik: şişirilen balon ve kamp
    single('inflating', 'senlik_sisen', fabric({ thru: 0.5, fill: 0.12, extra: `
  float br = smoothstep(0.5, 5.0, position.y) * smoothstep(0.0, 5.0, position.x);
  transformed.y += sin(uTime * 1.1 + position.x * 0.5) * 0.14 * br;
  transformed.z += sin(uTime * 1.7 + position.x * 0.8 + position.y) * 0.07 * br;` }), (L) => L.inflate && ({ ...L.inflate, rotY: L.inflate.x > 0 ? 0.35 : Math.PI - 0.35 }));
    single('camp', 'senlik_kamp', fabric({ thru: 0.15, fill: 0.08 }), (L) => L.camp && ({ ...L.camp, rotY: L.camp.x > 0 ? 0.5 : Math.PI - 0.5 }));

    // 4) Kır çiçekleri ve ağaçlar
    const free = (L, x, d, r) => L.busy.every(([bx, bd, br]) => Math.hypot(x - bx, d - bd) > br + r);
    this.addKind({
      name: 'flowers',
      geometry: mg('senlik_cicek'),
      material: fabric({ thru: 0.5, fill: 0.12, extra: `
  transformed.x += sin(uTime * 1.8 + iPos.x + iPos.z * 0.6) * 0.10 * max(0.0, position.y);` }),
      perChunk: 9,
      place: (c) => {
        const L = this.layout(c);
        for (let q = 0; q < 3; q++) {
          const x0 = c.side() * c.rng.range(10.5, 19);
          const d0 = c.d();
          for (let i = 0; i < 3; i++) {
            const x = Math.sign(x0) * Math.max(9.8, Math.abs(x0) + c.rng.range(-3, 3));
            const d = d0 + c.rng.range(-4, 4);
            if (free(L, x, d, 0)) c.add(x, gy(x, d), d, { rotY: c.rng.range(0, TAU), scale: c.rng.range(0.8, 1.35) });
          }
        }
      },
    });
    this.addKind({
      name: 'trees',
      geometry: mg('senlik_agac'),
      material: glowVC(kit.vcStandard({ roughness: 0.9 }), { rim: 0.35, rimColor: 0xffd0a0, fill: 0.08 }),
      perChunk: 7,
      place: (c) => {
        const L = this.layout(c);
        for (let q = 0; q < 2; q++) {
          const x0 = c.side() * c.rng.range(46, 135);
          const d0 = c.d();
          const n = c.rng.int(2, 3);
          for (let i = 0; i < n; i++) {
            const x = x0 + c.rng.range(-9, 9);
            const d = d0 + c.rng.range(-9, 9);
            const s = c.rng.range(0.8, 1.45);
            const low = L.balloons.some((b) => Math.hypot(x - b.x, d - b.d) < b.r + 4 && b.y < gy(x, d) + 13);
            if (!low) c.add(x, gy(x, d) - 0.2, d, { rotY: c.rng.range(0, TAU), scale: s, sy: s * c.rng.range(0.9, 1.25) });
          }
        }
      },
    });
  }

  buildFar() {
    if (!hasModel('senlik_tepeler')) return;
    // Sisin içinden yükselen tepe sıraları (uzaktaki daha soluk)
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const rows = [[-250, -470, 0.5, 0.45], [265, -540, -0.5, 0.5], [-60, -760, 0.1, 0.68], [-400, -800, 0.3, 0.7]];
    const all = rows.map(([x, z, ry, mix]) => {
      const g = shadeFar(mg('senlik_tepeler'), FOG, mix, { base: 0.5, sun: [-0.6, 0.6, -0.2] });
      return g.scale(1.15, mix > 0.6 ? 1.7 : 1.15, 1).rotateY(ry).translate(x, -6, z);
    });
    this.addFar(new THREE.Mesh(kit.merge(all), mat), { parallax: 0, wrap: false });
  }

  buildLife() {
    // Gökyüzüne yükselen küçük balonlar
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this.riseN = 52;
    this.risers = new THREE.InstancedMesh(mg('senlik_minik'), glowVC(kit.vcStandard({ roughness: 0.22, metalness: 0, side: THREE.DoubleSide }), { rim: 0.35, rimColor: 0xffe0c0, fill: 0.22 }), this.riseN);
    this.risers.frustumCulled = false;
    this.risers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const col = new THREE.Color();
    for (let i = 0; i < this.riseN; i++) this.risers.setColorAt(i, col.set(PARTY[i % PARTY.length]));
    this.life.add(this.risers);
    this.rise = new Float32Array(this.riseN * 5);
    for (let i = 0; i < this.riseN; i++) this.respawnRiser(i, 0, true);
  }

  respawnRiser(i, camZ, initial = false) {
    const o = i * 5;
    const over = Math.random() < 0.3;
    const x = over ? (Math.random() - 0.5) * 20 : (Math.random() < 0.5 ? -1 : 1) * (10.5 + Math.random() * 34);
    this.rise[o] = x;
    this.rise[o + 1] = initial ? 4 + Math.random() * 30 : over ? 13 + Math.random() * 4 : 1 + Math.random() * 4;
    if (over) this.rise[o + 1] = Math.max(13, this.rise[o + 1]);
    this.rise[o + 2] = camZ - 25 - Math.random() * 220;
    this.rise[o + 3] = 0.9 + Math.random() * 1.5;
    this.rise[o + 4] = Math.random() * TAU;
  }

  updateLife(dt, t, view) {
    const camZ = view.camera.position.z;
    const revealZ = this.uRevealZ.value - 20;
    const R = this.rise;
    for (let i = 0; i < this.riseN; i++) {
      const o = i * 5;
      R[o + 1] += R[o + 3] * dt;
      if (R[o + 1] > 44 || R[o + 2] > camZ + 20 || R[o + 2] < camZ - 600) this.respawnRiser(i, camZ);
      this._p.set(R[o] + Math.sin(t * 0.8 + R[o + 4]) * 0.6, R[o + 1], R[o + 2]);
      this._e.set(Math.cos(t * 1.1 + R[o + 4]) * 0.08, R[o + 4], Math.sin(t * 1.3 + R[o + 4]) * 0.12);
      this._q.setFromEuler(this._e);
      this._s.setScalar(R[o + 2] < revealZ ? 0 : 1 + (i % 5) * 0.12);
      this.risers.setMatrixAt(i, this._m.compose(this._p, this._q, this._s));
    }
    this.risers.instanceMatrix.needsUpdate = true;
  }
}
