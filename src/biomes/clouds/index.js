// 9.1 BULUT OVASI — şafakta bulut denizi (oyunun ilk biyomu).
// Sahne Blender modelleriyle kurulur (tools/blender/bulut_gok.py, bulut_ada.py, bulut_yapi.py → public/models/bulut_*.glb):
// buluttan yükselen çayırlı adalar (köy, yel değirmeni, şelale), rayın üstünde mor salkımlı taş kemer, balonlar,
// heykelsi bulut kümeleri; uzakta kümülüs kuleleri ve ada silüetleri. Gölge ve renk geçişi köşe rengine pişmiştir.
// Model yoksa (ör. testte) tür boş geometriyle kurulur.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';
import { hasModel, modelGeometries } from '../../core/AssetManager.js';
import { glowVC, modelGeo, shadeFar } from '../modelGeo.js';
import { BIOMES } from '../../config/biomeConfig.js';
import { groundHeight } from '../../world/Ground.js';

const { part, PRIM } = kit;
const TAU = Math.PI * 2;

// Blender paletiyle aynı adlar (tools/blender/bulut_ortak.py PAL); oyunda materyal yuvası → köşe rengi
const COL = {
  bulut: 0xffffff, kaya: 0xa08c86, kaya_acik: 0xcdb8a6, toprak: 0x8a6248, cimen: 0x8cad58, cimen_acik: 0xb9c873, yosun: 0x6f8f4a,
  siva: 0xfbf3e6, tas: 0xcdbfae, tas_koyu: 0x9d8d82, cati: 0xd9764f, mavi: 0x5b8fc4, ahsap: 0x9a6b45, ahsap_koyu: 0x66452f,
  hasir: 0xc79a5c, halat: 0x8d7350, govde: 0x6e4f43, cicek: 0xf7b3c6, cicek_koyu: 0xe88aa8, yaprak: 0x7da652, salkim: 0xa98be0,
  papatya: 0xfff6dc, sari: 0xffd25e, kumas_a: 0xe8605a, kumas_b: 0xfff1d8, kumas_c: 0xf5b04c, kus: 0xf7f4f2, kus_koyu: 0x5b6078,
  gaga: 0xf0925a, su: 0xdff3fa, isik: 0xffd890,
};
const mg = (name, o = {}) => modelGeo(name, COL, { mul: { isik: 2.2 }, ...o });
const PAL = BIOMES.clouds.palette;
const SUN = new THREE.Vector3(...PAL.sunDir).normalize();
const vec3 = (v) => `vec3(${v.toArray().map((n) => n.toFixed(4)).join(', ')})`;

/** Bulut denizinin (x, d) noktasındaki yüksekliği. */
const gy = (x, d) => groundHeight(BIOMES.clouds.ground, x, -d);

/** Şeftali kenar ışıklı ortak malzeme. */
const dawnMat = (opts = {}, rim = 0.28, fill = 0.14) => glowVC(kit.vcStandard({ roughness: 0.85, metalness: 0, ...opts }), { rim, rimColor: 0xffd9b0, fill });

/** Ön yüzü (+Z) raya ve gelen trene çeviren açı. */
const faceTrack = (x, jitter = 0) => (x > 0 ? -1 : 1) * (Math.PI / 2 - 0.5) + jitter;

/** Mevcut eklentinin üstüne köşe hareketi ekler (kod `transformed`, `position`, `uTime`, `iPos` kullanır). */
function motion(mat, key, glsl) {
  const own = Object.hasOwn(mat, 'onBeforeCompile') ? mat.onBeforeCompile : null;
  const ownKey = own ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (shader, renderer) => {
    own?.call(mat, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${glsl}`);
  };
  mat.customProgramCacheKey = () => `${ownKey}|${key}`;
  return mat;
}

/** addKind dışındaki örneklenmiş canlılar için uTime ve iPos'u tanımlar (BiomeBase.patch'in sağladıkları). */
function lifeUniforms(mat, uTime) {
  const own = mat.onBeforeCompile;
  const ownKey = mat.customProgramCacheKey();
  mat.onBeforeCompile = (shader, renderer) => {
    own.call(mat, shader, renderer);
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 iPos = vec3(float(gl_InstanceID) * 3.7, 0.0, float(gl_InstanceID) * 1.9);
#else
  vec3 iPos = vec3(0.0);
#endif`);
  };
  mat.customProgramCacheKey = () => `${ownKey}|life`;
  return mat;
}

/**
 * Bulut malzemesi: güneş bulutun içine sızar (yumuşak sınır), güneşe karşı kenarlar parlar, etek bulut denizinin rengine erir.
 */
function cloudMaterial() {
  const m = kit.vcStandard({ roughness: 1, metalness: 0, color: 0xf1ecee });
  const warm = new THREE.Color(PAL.dirColor);
  const sea = new THREE.Color(0xe6cbd2);
  const c3 = (c) => `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vWy;')
      .replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_INSTANCING
  vWy = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y;
#else
  vWy = (modelMatrix * vec4(transformed, 1.0)).y;
#endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWy;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  vec3 cL = normalize((viewMatrix * vec4(${vec3(SUN)}, 0.0)).xyz);
  vec3 cV = normalize(vViewPosition);
  float cWrap = clamp(dot(normal, cL) * 0.55 + 0.45, 0.0, 1.0);
  float cEdge = pow(1.0 - abs(dot(normal, cV)), 2.4);
  float cBack = pow(max(dot(-cV, cL), 0.0), 3.0);
  totalEmissiveRadiance += diffuseColor.rgb * (${c3(warm)} * cWrap * 0.14 + vec3(0.17, 0.16, 0.25));
  totalEmissiveRadiance += ${c3(warm)} * cEdge * (0.10 + 0.55 * cBack);`)
      .replace('#include <opaque_fragment>', `outgoingLight = mix(${c3(sea)} * 0.95, outgoingLight, smoothstep(-5.5, 0.5, vWy) * 0.75 + 0.25);
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'clouds:puff';
  return m;
}

/** Şelale: aşağı akan ince teller, uçta buhara karışıp söner (köşe rengi r = saydamlık). */
function fallMaterial() {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFp; varying float vFt;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vFp = position; vFt = uTime;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vFp; varying float vFt;
float fh(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float fn(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fh(i), fh(i + vec2(1, 0)), f.x), mix(fh(i + vec2(0, 1)), fh(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `
  vec2 fq = vec2(vFp.x * 3.4 + vFp.z * 2.0, vFp.y * 0.42 + vFt * 2.6);
  float fs = fn(fq) * 0.6 + fn(fq * vec2(2.7, 1.8) + 5.0) * 0.4;
  diffuseColor.rgb = mix(vec3(0.62, 0.80, 0.93), vec3(1.0, 0.98, 0.96), smoothstep(0.3, 0.7, fs));
  diffuseColor.a = clamp(vColor.r * (0.45 + 0.75 * fs), 0.0, 1.0);`);
  };
  m.customProgramCacheKey = () => 'clouds:fall';
  return m;
}

/** Uzak bulutlar: sahte güneş gölgesi + yüksekliğe bağlı erime (dibi tümüyle sis renginde). */
function meltFar(geo, fog, mix, y0, y1, side = 1) {
  const c = geo.attributes.color;
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  if (!c) return geo;
  const f = new THREE.Color(fog);
  const lit = new THREE.Color(0xfff0dc).multiplyScalar(1.12);
  const dark = new THREE.Color(0xb9a6d2);
  const col = new THREE.Color();
  for (let i = 0; i < c.count; i++) {
    const d = THREE.MathUtils.clamp((n.getX(i) * SUN.x * side + n.getY(i) * 0.5 - n.getZ(i) * -0.35) * 0.55 + 0.4, 0, 1);
    col.copy(dark).lerp(lit, d * (0.35 + 0.65 * c.getY(i))).lerp(f, mix);
    c.setXYZ(i, col.r, col.g, col.b);
  }
  for (let i = 0; i < c.count; i++) {
    const k = THREE.MathUtils.smoothstep(p.getY(i), y0, y1);
    c.setXYZ(i, f.r + (c.getX(i) - f.r) * k, f.g + (c.getY(i) - f.g) * k, f.b + (c.getZ(i) - f.b) * k);
  }
  return geo;
}

// Büyük yapılar: model, yarıçap (yerleşim payı), raydan uzaklık aralığı, taban yüksekliği
const MARKS = {
  gate: { model: 'bulut_kemer' },
  village: { model: 'bulut_koy', r: 17, x: [31, 44], y: 0 },
  falls: { model: 'bulut_selale', r: 15, x: [28, 42], y: 0 },
  mill: { model: 'bulut_degirmen', r: 12, x: [25, 40], y: 0 },
};
const ORDER = ['village', 'gate', 'falls', 'mill'];
/** Değirmen kanat göbeğinin model içindeki yeri (three: x, y, z) — tools/blender/bulut_ada.py HUB */
const HUB = [0, 14.2, 3.9];

export default class CloudsBiome extends BiomeVisual {
  static id = 'clouds';

  /** Chunk başına en çok bir büyük yapı; bütün türler aynı kararı okur, art arda aynısı gelmez. */
  landmark(c) {
    if (this._mark?.start === c.start) return this._mark;
    let what = c.rng.chance(0.88) ? c.rng.pick(ORDER) : null;
    if (what && what === this._mark?.what) what = ORDER[(ORDER.indexOf(what) + 1 + c.rng.int(0, 2)) % ORDER.length];
    const m = MARKS[what];
    const x = m?.x ? c.side() * c.rng.range(m.x[0], m.x[1]) : 0;
    this._mark = { start: c.start, what, x, y: m?.y ?? 0, r: m?.r ?? 0, d: c.start + c.len * c.rng.range(0.3, 0.7), rotY: m?.x ? faceTrack(x, c.rng.range(-0.2, 0.2)) : 0, scale: m?.x ? c.rng.range(0.92, 1.1) : 1 };
    return this._mark;
  }

  buildProps() {
    const mark = (name, model, material, at) =>
      this.addKind({
        name: model,
        geometry: mg(model),
        material,
        perChunk: 1,
        place: (c) => {
          const m = this.landmark(c);
          if (m.what !== name) return;
          const [lx, ly, lz] = at ?? [0, 0, 0];
          const cos = Math.cos(m.rotY);
          const sin = Math.sin(m.rotY);
          c.add(m.x + (lx * cos + lz * sin) * m.scale, m.y + ly * m.scale, m.d - (-lx * sin + lz * cos) * m.scale, { rotY: m.rotY, scale: m.scale });
        },
      });

    // 1) Büyük yapılar
    for (const [name, m] of Object.entries(MARKS)) mark(name, m.model, dawnMat({ side: THREE.DoubleSide }));
    // Dönen değirmen kanatları ve akan şelale (aynı karara bakar)
    mark('mill', 'bulut_kanat', motion(dawnMat({ side: THREE.DoubleSide }), 'spin', `
  float ma = uTime * 0.55 + iPos.z;
  transformed.xy = mat2(cos(ma), sin(ma), -sin(ma), cos(ma)) * transformed.xy;`), HUB);
    mark('falls', 'bulut_su', fallMaterial());

    /** Büyük yapının dışında mı? */
    const clear = (c, x, d, r) => {
      const m = this.landmark(c);
      return !m.what || (m.what === 'gate' ? Math.abs(x) - r > 22 || Math.abs(d - m.d) > r + 6 : Math.hypot(x - m.x, d - m.d) > r + m.r);
    };

    // 2) Bulut kümeleri: yakında ayrıntılı, uzakta sade; büyük adaların dibini de sarar
    for (const [name, model, lod, perChunk, xMin, xMax, sMin, sMax] of [
      ['puffA', 'bulut_kume_a', 0, 3, 15, 48, 0.6, 1.35],
      ['puffB', 'bulut_kume_b', 0, 2, 17, 50, 0.6, 1.3],
      ['puffFarA', 'bulut_kume_a', 1, 4, 50, 170, 1.4, 3.6],
      ['puffFarB', 'bulut_kume_b', 1, 3, 55, 175, 1.3, 3.4],
    ]) {
      this.addKind({
        name,
        geometry: mg(model, { lod }),
        material: cloudMaterial(),
        perChunk,
        place: (c) => {
          const m = this.landmark(c);
          let n = perChunk;
          if (!lod && m.r) { // adanın eteğine yaslanan kümeler (raya bakan yanı açık kalır)
            const a = c.rng.range(0.7, 1.3) * (name === 'puffA' ? 1 : -1);
            const s = c.rng.range(0.8, 1.15);
            c.add(m.x + Math.cos(a) * Math.sign(m.x) * m.r * 0.75, m.y - 5.5, m.d + Math.sin(a) * m.r * 0.95, { rotY: c.rng.range(0, TAU), scale: s });
            n--;
          }
          for (let i = 0; i < n; i++) {
            const x = c.sideX(xMin, xMax);
            const d = c.d();
            const s = Math.min(c.rng.range(sMin, sMax), (Math.abs(x) - 9.5) / 7);
            if (!clear(c, x, d, 5 * s)) continue;
            // çoğu denizden kabarır, birkaçı alçakta süzülür
            const y = c.rng.chance(0.78) ? gy(x, d) - 1.3 * s : c.rng.range(4, 16) + s * 3;
            c.add(x, y, d, { rotY: c.rng.range(0, TAU), sx: s * c.rng.range(0.9, 1.25), sy: s * c.rng.range(0.8, 1.05), sz: s });
          }
        },
      });
    }

    let isles = [];
    /** Bu chunk'taki öteki adacıklardan uzak mı? Uzaksa yeri ayırır. */
    const apart = (c, x, d, r) => {
      if (isles.some((o) => Math.hypot(o.x - x, o.d - d) < o.r + r + 3)) return false;
      isles.push({ x, d, r });
      return true;
    };

    // 3) Küçük adacıklar: çiçekli ağaçlı / taşlı ve fenerli; yakında ve orta planda
    for (const [name, model, lod, perChunk, xMin, xMax, sMin, sMax] of [
      ['isleA', 'bulut_adacik_a', 0, 2, 15, 34, 0.7, 1.1],
      ['isleB', 'bulut_adacik_b', 0, 2, 15, 34, 0.7, 1.15],
      ['isleFarA', 'bulut_adacik_a', 1, 2, 44, 140, 1.2, 2.2],
      ['isleFarB', 'bulut_adacik_b', 1, 2, 44, 140, 1.2, 2.2],
    ]) {
      this.addKind({
        name,
        geometry: mg(model, { lod }),
        material: dawnMat({ side: THREE.DoubleSide }),
        perChunk,
        place: (c) => {
          if (name === 'isleA') isles = []; // yeni chunk
          for (let i = 0; i < perChunk; i++) {
            if (c.rng.chance(0.3)) continue;
            const x = c.sideX(xMin, xMax);
            const d = c.d();
            const s = Math.min(c.rng.range(sMin, sMax), (Math.abs(x) - 9.5) / 5);
            if (clear(c, x, d, 5 * s) && apart(c, x, d, 5 * s)) c.add(x, lod ? c.rng.range(0, 9) + Math.abs(x) * 0.08 : c.rng.range(-0.8, 2.2), d, { rotY: lod ? c.rng.range(0, TAU) : faceTrack(x, c.rng.range(-0.8, 0.8)), scale: s });
          }
        },
      });
    }

    // 4) Sıcak hava balonları: iki kumaş; ağır ağır inip kalkar
    const drift = `
  transformed.y += sin(uTime * 0.35 + iPos.x) * 0.8;
  transformed.x += sin(uTime * 0.22 + iPos.z) * 0.6;`;
    for (const [name, colors] of [
      ['balloonA', {}],
      ['balloonB', { kumas_a: 0x4f86c6, kumas_b: 0xfdf3e2, kumas_c: 0xf08fa6 }],
    ]) {
      this.addKind({
        name,
        geometry: mg('bulut_balon', { colors }),
        material: motion(dawnMat({ side: THREE.DoubleSide, roughness: 0.7 }, 0.25, 0.22), 'drift', drift),
        perChunk: 1,
        place: (c) => {
          if (c.rng.chance(0.4)) return;
          const x = c.sideX(20, 95);
          c.add(x, c.rng.range(5, 12) + Math.abs(x) * 0.2, c.d(), { rotY: c.rng.range(0, TAU), scale: c.rng.range(0.8, 1.15) });
        },
      });
    }
  }

  buildFar() {
    const fog = PAL.fogColor;
    const basic = () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    // Güneşin çevresinde yumuşak şafak halesi
    const halo = kit.halo(0xffd9a0, 420, 0.22);
    halo.position.copy(SUN).multiplyScalar(880);
    this.addFar(halo, { parallax: 0, wrap: false });
    // Dev kümülüs kuleleri: güneşli yanı krem, dibi ufka erir
    if (hasModel('bulut_kumulus')) {
      const mat = basic();
      for (const [x, z, s, h, flip, mix] of [
        [-330, -560, 13, 13, 1, 0.3], [390, -640, 14, 12, -1, 0.34], [-90, -900, 15, 9, -1, 0.52], [190, -880, 12, 8, 1, 0.5],
        [-520, -300, 14, 12, -1, 0.3], [520, -260, 15, 12, 1, 0.3],
      ]) {
        const m = new THREE.Mesh(meltFar(mg('bulut_kumulus'), fog, mix, -1, 6.5, flip), mat);
        m.position.set(x, -14, z);
        m.scale.set(s * flip, h, s);
        m.rotation.y = -Math.atan2(x, -z) * 0.8;
        this.addFar(m, { parallax: 0.012, zMin: z - 60, zMax: z + 240, wrap: false });
      }
    }
    // Uzak ada silüetleri
    const isl = basic();
    for (const [name, x, z, y, s, mix] of [
      ['bulut_koy', -190, -430, 10, 2.1, 0.42], ['bulut_selale', 210, -520, 26, 2.4, 0.5], ['bulut_degirmen', 120, -760, 14, 2.6, 0.62], ['bulut_koy', -300, -820, 40, 2.8, 0.66],
    ]) {
      if (!hasModel(name)) continue;
      const m = new THREE.Mesh(shadeFar(mg(name, { lod: 2 }), fog, mix, { base: 0.62, sun: SUN.toArray() }), isl);
      m.position.set(x, y, z);
      m.scale.setScalar(s);
      m.rotation.y = x > 0 ? -0.6 : 0.6;
      this.addFar(m, { parallax: 0.05, zMin: -860, zMax: -330 });
    }
  }

  buildLife() {
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler(0, 0, 0, 'YXZ');
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    // Turna sürüleri: V düzeninde uçar, kanat çırpışı gölgelendiricide (|x| ile büyür)
    this.birdN = 27;
    this.birds = new THREE.InstancedMesh(
      mg('bulut_kus'),
      lifeUniforms(motion(dawnMat({ side: THREE.DoubleSide }, 0.4, 0.25), 'flap', `
  float bw = max(0.0, abs(position.x) - 0.12);
  float bp = uTime * 5.2 + iPos.x * 1.3 - bw * 0.9;
  transformed.y += sin(bp) * bw * 0.55 - bw * bw * 0.10;
  transformed.x *= 1.0 - 0.10 * abs(sin(bp)) * step(0.12, abs(position.x));`), this.uTime),
      this.birdN,
    );
    this.birds.frustumCulled = false;
    this.life.add(this.birds);
    this.flocks = Array.from({ length: 3 }, (_, i) => ({ pos: new THREE.Vector3((i - 1) * 42, 15 + i * 6, -110 - i * 90), vel: new THREE.Vector3(i % 2 ? -3 : 3, 0, 3 + i), phase: i * 2 }));
  }

  updateLife(dt, t, view) {
    const camZ = view.camera.position.z;
    const per = this.birdN / this.flocks.length;
    let k = 0;
    for (const fl of this.flocks) {
      fl.pos.addScaledVector(fl.vel, dt);
      if (fl.pos.z > camZ + 40) {
        fl.pos.set((Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 60), 12 + Math.random() * 20, camZ - 240 - Math.random() * 140);
        fl.vel.x = (Math.random() - 0.5) * 7;
      }
      const yaw = Math.atan2(fl.vel.x, fl.vel.z);
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      for (let b = 0; b < per; b++) {
        const row = Math.ceil(b / 2);
        const lx = (b % 2 ? 1 : -1) * row * 2.1 + Math.sin(t * 0.5 + b * 1.9) * 0.3;
        const lz = -row * 1.9;
        this._e.set(0, yaw, Math.sin(t * 0.4 + fl.phase) * 0.12);
        this._v.set(fl.pos.x + lx * cos + lz * sin, fl.pos.y + Math.sin(t * 0.8 + b * 1.3 + fl.phase) * 0.35, fl.pos.z - lx * sin + lz * cos);
        this._m.compose(this._v, this._q.setFromEuler(this._e), this._s);
        this.birds.setMatrixAt(k++, this._m);
      }
    }
    this.birds.instanceMatrix.needsUpdate = true;
  }

  /** Dev gökyüzü balinası trenin yanından süzülür. */
  createSpectacle(view) {
    const whale = buildSkyWhale(1);
    const side = Math.random() < 0.5 ? -1 : 1;
    whale.position.set(side * 62, 28, view.camera.position.z - 250);
    view.scene.add(whale);
    let t = 0;
    view.bus?.emit('sfx', { id: 'whaleSong' });
    return {
      update(dt) {
        t += dt;
        // Balina trenle aynı yöne ama daha yavaş yüzer; tren onu yavaşça geçer
        whale.position.z -= view.speed * 0.35 * dt;
        whale.position.y = 28 + Math.sin(t * 0.6) * 4;
        whale.userData.animate(t);
        return t < 20;
      },
      dispose() {
        view.scene.remove(whale);
      },
    };
  }

  static passengers = [
    {
      id: 'balloonKid',
      name: 'Balonlu Çocuk',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const g = new THREE.Group();
        const S = 0.72;
        const u = (a) => a.map((v) => v * S); // ölçeksiz figür koordinatı → çocuk ölçeği
        const pp = k.personParts({ body: 0xff9ec0, legs: 0x5a7ad8, skin: 0xf6d2b0, scale: S, shoes: 0xffd23a });
        const ctr = (geo) => (geo.computeBoundingBox(), geo.boundingBox.getCenter(new THREE.Vector3()));
        const sit = ctr(pp[0]).z > 0.13 * S; // oturuşta bacaklar öne uzanır
        const hand = ctr(pp[6]); // balon sol elde (sağ el bilet tutar)
        const coat = 0xf07aa0;
        const hair = 0x7a4a2a;
        const parts = [
          ...pp,
          // pembe yağmurluk: beyaz yaka, düğme pervazı, düğmeler, cepler
          pt(P.torus, 0xffffff, { p: u([0, 1.34, 0]), r: [Math.PI / 2, 0, 0], s: u([0.34, 0.28, 0.35]) }),
          pt(P.box, coat, { p: u([0, 0.99, 0.171]), s: u([0.05, 0.44, 0.012]) }),
          ...[1.14, 0.99, 0.84].map((y) => pt(P.sphere, 0xffffff, { p: u([0, y, 0.18]), s: u([0.05, 0.05, 0.02]) })),
          ...[-1, 1].flatMap((x) => [
            pt(P.box, coat, { p: u([x * 0.13, 0.86, 0.146]), r: [0, x * 0.43, 0], s: u([0.1, 0.09, 0.015]) }),
            pt(P.box, 0xd85a88, { p: u([x * 0.13, 0.905, 0.152]), r: [0, x * 0.43, 0], s: u([0.11, 0.025, 0.02]) }),
          ]),
          // sırta düşmüş kapüşon
          pt(P.sphere, coat, { p: u([0, 1.29, -0.19]), s: u([0.3, 0.17, 0.14]) }),
          pt(P.sphere, 0xc0507a, { p: u([0, 1.335, -0.2]), s: u([0.2, 0.06, 0.1]) }),
          // saç: başı saran kahküllü kep (yüz açık), yanlarda kurdeleli iki tutam
          pt(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hair, { p: u([0, 1.56, -0.01]), r: [-0.7, 0, 0], s: u([0.45, 0.45, 0.45]) }),
          ...[-1, 1].flatMap((x) => [
            pt(P.sphere, hair, { p: u([x * 0.06, 1.675, 0.168]), r: [-0.5, 0, x * 0.3], s: u([0.11, 0.06, 0.05]) }),
            pt(P.sphere, hair, { p: u([x * 0.23, 1.49, -0.04]), s: u([0.13, 0.17, 0.13]) }),
            pt(P.sphere, 0xff4a8a, { p: u([x * 0.205, 1.575, -0.03]), s: u([0.07, 0.06, 0.07]) }),
            pt(P.cyl, 0xffd23a, { p: u([x * 0.13, 0.2, 0]), s: u([0.23, 0.2, 0.23]) }), // sarı yağmur çizmesi konçu
          ]),
        ];
        // balon ipi: sol elin önünden yukarı (koldan geçmez)
        const bx = hand.x - 0.04;
        const bz = hand.z + 0.12;
        const a = new THREE.Vector3(hand.x, hand.y + 0.02, hand.z + 0.04);
        const b = new THREE.Vector3(bx, 1.41, bz);
        const d = b.clone().sub(a);
        const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
        parts.push(pt(P.cyl, 0xffffff, { p: a.clone().add(b).multiplyScalar(0.5).toArray(), r: [e.x, e.y, e.z], s: [0.008, d.length(), 0.008] }));
        g.add(k.mesh(parts));
        g.add(k.glowMesh([
          pt(P.sphere, 0xff5a8a, { p: [bx, 1.64, bz], s: [0.36, 0.42, 0.36] }),
          pt(P.cone, 0xff5a8a, { p: [bx, 1.42, bz], r: [Math.PI, 0, 0], s: 0.05 }),
          pt(P.sphere, 0xffd0e0, { p: [bx - 0.07, 1.74, bz + 0.12], s: [0.06, 0.09, 0.04] }), // parıltı
        ], 1.3));
        return g;
      },
    },
    {
      id: 'pajama',
      name: 'Pijamalı Yolcu',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const g = new THREE.Group();
        const skin = 0xf2c9a0;
        const pj = 0x8ac8ff;
        const pipe = 0x3a5ac8;
        const pp = k.personParts({ body: pj, legs: pj, skin, face: false, shoes: 0xf4b8d0 });
        const ctr = (geo) => (geo.computeBoundingBox(), geo.boundingBox.getCenter(new THREE.Vector3()));
        const sit = ctr(pp[0]).z > 0.13;
        // kol ekseni boyunca nokta ve yön (t<0 bileğe doğru), duruşa göre
        const arm = (x, t) => (sit ? { p: [x * (0.255 - 0.045 * t), 1.045 + 0.878 * t, 0.135 - 0.479 * t], r: [-0.5, 0, x * 0.05] } : { p: [x * (0.255 - 0.055 * t), 1.06 + 0.998 * t, 0], r: [0, 0, x * 0.055] });
        const parts = [...pp];
        // uykulu yüz: yarı kapalı göz kapakları, esneyen ağız
        for (const x of [-1, 1]) {
          parts.push(
            pt(P.sphere, 0x1e1814, { p: [x * 0.075, 1.578, 0.183], s: [0.05, 0.05, 0.04] }),
            pt(P.sphere, 0xe0b690, { p: [x * 0.075, 1.592, 0.186], s: [0.064, 0.036, 0.045] }),
            pt(P.box, 0x5a3a28, { p: [x * 0.08, 1.64, 0.176], r: [-0.35, 0, x * -0.2], s: [0.07, 0.014, 0.02] }),
            pt(P.sphere, 0xf09a9a, { p: [x * 0.118, 1.515, 0.155], s: [0.06, 0.035, 0.03] }),
          );
        }
        parts.push(
          pt(P.sphere, 0xd8ad8a, { p: [0, 1.538, 0.2], s: [0.05, 0.05, 0.045] }),
          pt(P.sphere, 0x8a3a3a, { p: [0, 1.488, 0.192], s: [0.04, 0.045, 0.02] }),
        );
        // pijama üstü: biyeli yaka, pervaz, düğmeler, cep, ay-yıldız baskı, etek biyesi, kol ağızları
        for (const x of [-1, 1]) {
          const c = arm(x, -0.2);
          parts.push(
            pt(P.box, pipe, { p: [x * 0.065, 1.27, 0.155], r: [-0.4, 0, -x * 0.45], s: [0.08, 0.17, 0.014] }),
            pt(P.cyl, pipe, { p: c.p, r: c.r, s: [0.15, 0.05, 0.15] }),
            pt(P.cyl, pipe, { p: [x * 0.13, 0.2, 0], s: [0.215, 0.04, 0.215] }), // paça biyesi
            pt(P.sphere, 0xffffff, { p: [x * 0.13, 0.12, 0.18], s: 0.08 }), // terlik ponponu
          );
        }
        parts.push(
          pt(P.box, pipe, { p: [0.025, 1.0, 0.17], s: [0.022, 0.4, 0.012] }),
          ...[1.15, 1.02, 0.89].map((y) => pt(P.sphere, 0xffffff, { p: [-0.008, y, 0.176], s: [0.035, 0.035, 0.015] })),
          pt(P.box, 0xa8d8ff, { p: [-0.12, 1.1, 0.15], r: [0, -0.39, 0], s: [0.1, 0.1, 0.012] }),
          pt(P.box, pipe, { p: [-0.12, 1.15, 0.152], r: [0, -0.39, 0], s: [0.1, 0.015, 0.016] }),
          ...[[0.13, 1.12], [0.16, 0.88], [-0.1, 0.86]].map(([x, y]) => pt(P.octa, 0xffe27a, { p: [x, y, 0.17 * Math.sqrt(1 - (x / 0.24) ** 2) + 0.004], s: [0.04, 0.04, 0.02] })),
          pt(new THREE.TorusGeometry(0.5, 0.05, 6, 28), pipe, { p: [0, 0.76, 0], r: [Math.PI / 2, 0, 0], s: [0.49, 0.355, 0.5] }),
        );
        // gece takkesi: başı saran yumuşak kep (alın açık), beyaz kürk kenar, yana sarkan uç ve ponpon
        const capC = new THREE.Vector3(0, 1.56, -0.01);
        const capPt = (th, ph) => new THREE.Vector3().setFromSphericalCoords(0.234, th, ph).applyEuler(new THREE.Euler(-0.7, 0, 0)).add(capC).toArray();
        const seg = (a, b, r0, r1, col) => {
          const A = new THREE.Vector3(...a);
          const B = new THREE.Vector3(...b);
          const d = B.clone().sub(A);
          const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
          return pt(new THREE.CylinderGeometry(r1, r0, d.length(), 12), col, { p: A.add(B).multiplyScalar(0.5).toArray(), r: [e.x, e.y, e.z] });
        };
        const cap = 0x4a5ad8;
        parts.push(
          pt(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), cap, { p: capC.toArray(), r: [-0.7, 0, 0], s: 0.46 }),
          pt(new THREE.TorusGeometry(0.226, 0.028, 6, 28), 0xffffff, { p: [0, 1.527, 0.018], r: [Math.PI / 2 - 0.7, 0, 0] }),
          seg([0, 1.7, -0.12], [0.12, 1.86, -0.22], 0.11, 0.075, cap),
          pt(P.sphere, cap, { p: [0.12, 1.86, -0.22], s: 0.15 }),
          seg([0.12, 1.86, -0.22], [0.3, 1.74, -0.27], 0.075, 0.035, cap),
          pt(P.sphere, 0xffffff, { p: [0.32, 1.71, -0.28], s: 0.11 }),
          ...[[0.75, 1.3], [1.2, -1.1], [1.0, 2.4], [1.45, 0.6]].map(([th, ph]) => pt(P.octa, 0xffe27a, { p: capPt(th, ph), s: 0.045 })),
        );
        // kolunun altında oyuncak ayı (oturuşta kucakta)
        const h = ctr(pp[6]);
        const c = sit ? [h.x + 0.08, 0.81, h.z + 0.03] : [h.x - 0.02, h.y - 0.12, h.z + 0.12];
        const at = (x, y, z) => [c[0] + x, c[1] + y, c[2] + z];
        const fur = 0xc08a5a;
        const light = 0xf0d0a8;
        parts.push(
          pt(P.sphere, fur, { p: at(0, 0, 0), s: [0.13, 0.15, 0.11] }),
          pt(P.sphere, light, { p: at(0, -0.01, 0.045), s: [0.08, 0.09, 0.03] }),
          pt(P.sphere, fur, { p: at(0, 0.12, 0.005), s: 0.11 }),
          pt(P.sphere, light, { p: at(0, 0.105, 0.05), s: [0.045, 0.035, 0.03] }),
          pt(P.sphere, 0x2a1a14, { p: at(0, 0.115, 0.065), s: 0.018 }),
          pt(P.box, 0xd83a4a, { p: at(0, 0.065, 0.05), s: [0.05, 0.02, 0.02] }),
          ...[-1, 1].flatMap((x) => [
            pt(P.sphere, fur, { p: at(x * 0.045, 0.17, 0), s: [0.045, 0.045, 0.03] }),
            pt(P.sphere, 0x2a1a14, { p: at(x * 0.022, 0.135, 0.052), s: 0.014 }),
            pt(P.sphere, fur, { p: at(x * 0.07, 0.02, 0.02), r: [0, 0, x * 0.4], s: [0.045, 0.08, 0.045] }),
            pt(P.sphere, fur, { p: at(x * 0.04, -0.075, 0.04), s: [0.05, 0.05, 0.07] }),
          ]),
        );
        g.add(k.mesh(parts));
        return g;
      },
    },
    {
      id: 'skyWanderer',
      name: 'Gökyüzü Gezgini',
      build: (k) => {
        const g = new THREE.Group();
        g.add(k.mesh([
          ...k.personParts({ body: 0x8a5a36, legs: 0x5a5440, skin: 0xf2c9a0 }), // deri pilot ceketi, haki pantolon
          // ceket ayrıntıları: kürk yaka, fermuar, göğüs cepleri, kemer
          k.part(k.PRIM.torus, 0xf2e6d0, { p: [0, 1.34, 0], r: [Math.PI / 2, 0, 0], s: [0.34, 0.28, 0.55] }),
          k.part(k.PRIM.box, 0x5a3a22, { p: [0, 1.0, 0.172], s: [0.02, 0.62, 0.012] }),
          k.part(k.PRIM.box, 0x6a4428, { p: [-0.1, 1.12, 0.165], s: [0.1, 0.09, 0.02] }),
          k.part(k.PRIM.box, 0x6a4428, { p: [0.1, 1.12, 0.165], s: [0.1, 0.09, 0.02] }),
          k.part(k.PRIM.torus, 0x2a1a10, { p: [0, 0.74, 0], r: [Math.PI / 2, 0, 0], s: [0.48, 0.35, 0.2] }),
          k.part(k.PRIM.box, 0xd9a441, { p: [0, 0.74, 0.18], s: [0.06, 0.045, 0.015] }),
          // deri pilot başlığı ve kulaklıklar (alın açık)
          k.part(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), 0x6a4428, { p: [0, 1.555, -0.01], r: [-0.42, 0, 0], s: [0.45, 0.45, 0.45] }),
          k.part(k.PRIM.box, 0x6a4428, { p: [-0.205, 1.5, -0.01], s: [0.04, 0.17, 0.12] }),
          k.part(k.PRIM.box, 0x6a4428, { p: [0.205, 1.5, -0.01], s: [0.04, 0.17, 0.12] }),
          // alına kaldırılmış pilot gözlüğü
          k.part(k.PRIM.torus, 0x3a2a1a, { p: [0, 1.7, 0.0], r: [Math.PI / 2 + 0.25, 0, 0], s: [0.34, 0.34, 0.3] }),
          k.part(k.PRIM.cyl, 0xb08a4a, { p: [-0.072, 1.7, 0.145], r: [Math.PI / 2 - 0.55, 0, 0], s: [0.1, 0.05, 0.1] }),
          k.part(k.PRIM.cyl, 0xb08a4a, { p: [0.072, 1.7, 0.145], r: [Math.PI / 2 - 0.55, 0, 0], s: [0.1, 0.05, 0.1] }),
          k.part(k.PRIM.cyl, 0x9ad8ff, { p: [-0.072, 1.712, 0.167], r: [Math.PI / 2 - 0.55, 0, 0], s: [0.075, 0.01, 0.075] }),
          k.part(k.PRIM.cyl, 0x9ad8ff, { p: [0.072, 1.712, 0.167], r: [Math.PI / 2 - 0.55, 0, 0], s: [0.075, 0.01, 0.075] }),
          // uçuşan beyaz atkı
          k.part(k.PRIM.box, 0xffffff, { p: [0.08, 1.14, 0.168], r: [-0.12, 0, 0.1], s: [0.08, 0.28, 0.015] }),
          k.part(k.PRIM.box, 0xffffff, { p: [-0.12, 1.24, -0.2], r: [-0.5, 0, 0.3], s: [0.09, 0.3, 0.025] }),
        ]));
        g.add(k.glowMesh([k.part(k.PRIM.cone, 0xfff4c0, { p: [-0.45, 1.2, -0.2], r: [0.3, 0, 1.2], s: [0.25, 0.9, 0.05] }), k.part(k.PRIM.cone, 0xfff4c0, { p: [0.45, 1.2, -0.2], r: [0.3, 0, -1.2], s: [0.25, 0.9, 0.05] })], 1.4));
        return g;
      },
    },
  ];

  static obstacles = {
    // Şerit değiştiren fırtına bulutu
    cloudBlock: (k) => {
      const g = new THREE.Group();
      const parts = [];
      for (let i = 0; i < 9; i++) parts.push(k.part(k.PRIM.sphereLow, i % 2 ? 0x5a5070 : 0x6e6488, { p: [(Math.random() - 0.5) * 2.4, 1.2 + Math.random() * 1.6, (Math.random() - 0.5) * 1.6], s: 1.2 + Math.random() * 0.6 }));
      g.add(k.mesh(parts, { flat: true }));
      const bolt = k.glowMesh([
        k.part(k.PRIM.box, 0xffe14a, { p: [0, 1.6, 1.05], r: [0, 0, 0.5], s: [0.18, 1.1, 0.1] }),
        k.part(k.PRIM.box, 0xffe14a, { p: [0.18, 1.0, 1.05], r: [0, 0, -0.5], s: [0.18, 0.9, 0.1] }),
      ], 3);
      g.add(bolt);
      g.userData.animate = (st, t) => {
        bolt.visible = Math.sin(t * 13) > -0.2;
        g.children[0].rotation.y = Math.sin(t * 0.8) * 0.2;
      };
      return g;
    },
    // Kaybolan bulut platformu: aktifken rayın altında boşluk ve kırmızı uyarı
    fadingCloud: (k) => {
      const g = new THREE.Group();
      const bridge = k.mesh(Array.from({ length: 6 }, (_, i) => k.part(k.PRIM.sphereLow, 0xffffff, { p: [(i % 3 - 1) * 1.1, -0.3, (i < 3 ? -1 : 1) * 1.2], s: [1.4, 0.6, 1.4] })));
      const voidM = new THREE.Mesh(new THREE.CircleGeometry(1.9, 24), new THREE.MeshBasicMaterial({ color: 0x1a0a2a, transparent: true, opacity: 0.9 }));
      voidM.rotation.x = -Math.PI / 2;
      voidM.position.y = 0.05;
      const posts = k.glowMesh([k.part(k.PRIM.sphere, 0xff3a4a, { p: [-1.9, 0.9, 0], s: 0.35 }), k.part(k.PRIM.sphere, 0xff3a4a, { p: [1.9, 0.9, 0], s: 0.35 }), k.part(k.PRIM.cyl, 0xff3a4a, { p: [-1.9, 0.4, 0], s: [0.08, 0.8, 0.08] }), k.part(k.PRIM.cyl, 0xff3a4a, { p: [1.9, 0.4, 0], s: [0.08, 0.8, 0.08] })], 2.5);
      g.add(bridge, voidM, posts);
      g.userData.animate = (st, t) => {
        const o = st.open ?? (st.active ? 1 : 0);
        bridge.scale.setScalar(Math.max(0.01, 1 - o));
        voidM.scale.setScalar(Math.max(0.01, o));
        posts.visible = o > 0.3 && (st.locked || Math.sin(t * 10) > 0);
      };
      return g;
    },
    // Rüzgârın ittiği balon kümesi (rayları yatay keser)
    windBalloons: (k) => {
      const g = new THREE.Group();
      const cols = [0xff5a7a, 0xffc84a, 0x5ac8ff, 0xa87aff, 0x7aff9a];
      const parts = [];
      for (let i = 0; i < 7; i++) {
        const x = (i - 3) * 0.55;
        const y = 1.8 + Math.sin(i) * 0.6;
        parts.push(k.part(k.PRIM.sphere, cols[i % 5], { p: [x, y, (i % 2) * 0.4], s: [0.9, 1.05, 0.9] }));
        parts.push(k.part(k.PRIM.cyl, 0xffffff, { p: [x * 0.5, y * 0.5, 0], r: [0, 0, x * 0.2], s: [0.02, y, 0.02] }));
      }
      parts.push(...k.stripeParts(2.4, 0.5, 0.6, 0xff3a4a, 0xffffff, 6, [0, 0.3, 0]));
      g.add(k.mesh(parts));
      g.userData.animate = (st, t) => {
        g.children[0].position.y = Math.sin(t * 2.2) * 0.25;
        g.children[0].rotation.z = Math.sin(t * 1.7) * 0.08;
      };
      return g;
    },
  };
}

/** Yüzüş: kuyruk (model -Z) dalgalanır, yüzgeçler ağır ağır çırpar. */
const SWIM = `
  float sw0 = clamp((4.0 - position.z) / 11.0, 0.0, 1.3);
  float sf0 = max(0.0, abs(position.x) - 1.5) * smoothstep(-3.0, -0.5, position.z);
  transformed.y += sin(uTime * 1.4 + position.z * 0.26) * 1.0 * sw0 * sw0 + sin(uTime * 1.4 + 1.2 - sf0 * 0.35) * 0.30 * sf0;`;

/**
 * Gökyüzü balinası (karşılaşma, gösteri ve uzak silüet için ortak): baş -Z'de, boyu ≈ 27 × scale metre.
 * userData.animate(t) her karede çağrılır. Işıyan benekler ayrı MeshBasic mesh'tir (EventDirector.silhouette ona göre ayırır).
 */
export function buildSkyWhale(scale = 1) {
  const geos = modelGeometries('deniz_balina');
  if (!geos) return primitiveWhale(scale);
  const g = new THREE.Group();
  const uTime = { value: 0 };
  const col = { balina: 0xa9bcf2, balina_karin: 0xfff0e2 };
  const body = [];
  const glow = [];
  for (const [slot, geo] of Object.entries(geos)) (slot.startsWith('biyo') ? glow : body).push(part(geo, slot.startsWith('biyo') ? 0xffe2a4 : (col[slot] ?? 0x3a4468)));
  const swim = (mat) => lifeUniforms(motion(mat, 'skyswim', SWIM), uTime);
  const model = new THREE.Group();
  model.rotation.y = Math.PI; // modelin başı +Z'de
  model.scale.setScalar(1.8);
  model.add(new THREE.Mesh(kit.merge(body), swim(dawnMat({ side: THREE.DoubleSide, roughness: 0.6 }, 0.55, 0.22))));
  if (glow.length) model.add(new THREE.Mesh(kit.merge(glow), swim(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }))));
  for (const m of model.children) m.frustumCulled = false;
  g.add(model);
  g.scale.setScalar(scale);
  g.userData.animate = (t) => {
    uTime.value = t;
    g.rotation.x = Math.sin(t * 1.4 - 0.5) * 0.04;
    model.rotation.z = Math.sin(t * 0.5) * 0.08;
  };
  return g;
}

/** Model yüklenmemişse kullanılan yalın balina. */
function primitiveWhale(scale) {
  const g = new THREE.Group();
  const body = kit.mesh([
    part(PRIM.sphere, 0x6a7ad8, { p: [0, 0, 0], s: [9, 7, 26] }),
    part(PRIM.sphere, 0xe8eaff, { p: [0, -1.6, 1], s: [7, 4.5, 22] }),
    part(PRIM.sphere, 0x5a68c0, { p: [0, 1.2, -8], s: [7.5, 6, 12] }),
  ]);
  g.add(body);
  const finL = kit.mesh([part(PRIM.sphere, 0x5a68c0, { p: [-6, -1.5, -2], s: [9, 0.8, 3.5] })]);
  const finR = kit.mesh([part(PRIM.sphere, 0x5a68c0, { p: [6, -1.5, -2], s: [9, 0.8, 3.5] })]);
  const tail = new THREE.Group();
  tail.position.set(0, 0, 12);
  tail.add(kit.mesh([part(PRIM.sphere, 0x5a68c0, { p: [0, 0, 4], s: [3, 2.5, 8] }), part(PRIM.sphere, 0x6a7ad8, { p: [0, 0, 8.5], s: [12, 0.7, 4] })]));
  const spots = kit.glowMesh(Array.from({ length: 14 }, (_, i) => part(PRIM.sphere, 0xaef4ff, { p: [(i % 2 ? 1 : -1) * (3.5 + (i % 3)), 1.5 + (i % 4) * 0.6, -8 + i * 1.3], s: 0.5 })), 2.5);
  const eye = kit.glowMesh([part(PRIM.sphere, 0xffffff, { p: [-3.8, 0.5, -10], s: 0.9 }), part(PRIM.sphere, 0xffffff, { p: [3.8, 0.5, -10], s: 0.9 })], 2);
  g.add(finL, finR, tail, spots, eye);
  g.scale.setScalar(scale);
  g.userData.animate = (t) => {
    tail.rotation.x = Math.sin(t * 1.4) * 0.35;
    finL.rotation.z = Math.sin(t * 1.4 + 1) * 0.25;
    finR.rotation.z = -Math.sin(t * 1.4 + 1) * 0.25;
    g.rotation.x = Math.sin(t * 1.4 - 0.5) * 0.04;
  };
  return g;
}
