// 9.5 KOZMİK BOŞLUK — tren bir gaz devinin toz halkaları üzerinde, terk edilmiş bir gözlemevi uygarlığının içinden geçer.
// Sahne Blender modelleriyle kurulur (tools/blender/kozmik_yapi.py, kozmik_doga.py → public/models/kozmik_*.glb):
// rayın geçtiği dönen çemberli yıldız kapısı, yüzen adada rasathane, dev usturlap, sütunlu kalıntı, ışık akan kırık su
// kemeri, sıra sıra yol fenerleri; kuşak hâlinde akan kraterli asteroitler ve kristal damarlı kayalar; uzakta halkalı
// gaz devi, aylar, bulutsu ve gözlemevi kenti. Zemin (desen 18) halka düzleminin toz bantlarıdır.
// Modellerde gölge ve renk geçişi köşe rengine pişmiştir. Model yoksa (ör. testte) tür boş geometriyle kurulur.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';
import { hasModel } from '../../core/AssetManager.js';
import { glowVC, modelGeo, shadeFar } from '../modelGeo.js';
import { BIOMES } from '../../config/biomeConfig.js';

const { part, merge } = kit;
const TAU = Math.PI * 2;

// Blender paletiyle aynı adlar (tools/blender/kozmik_ortak.py PAL); oyunda materyal yuvası → köşe rengi
const COL = {
  tas: 0xd9d0c1, tas_koyu: 0x8d8894, pirinc: 0xd2a04e, pirinc_koyu: 0x7a5630, patina: 0x4d8580,
  kaya: 0xa59c98, cam: 0x22384f, yelken: 0xe9cf9c,
  isik: 0xffcf8a, kristal: 0x7fe3ff, kristal_mor: 0xb49bff,
};
/** Işıyan yuvaların parlaklığı (1'in üstü → glowVC'de ışıma, bloom ile parlar). */
const GLOW = { isik: 2.8, kristal: 2.3, kristal_mor: 2.3 };
const mg = (name, o = {}) => modelGeo(name, COL, { mul: GLOW, ...o });
const FOG = BIOMES.cosmic.palette.fogColor;

/** Gök cisimlerinin ışığı: güneşle aynı yandan ama biraz arkamızdan gelir; dolgun evre görünür. */
const FAR_SUN = new THREE.Vector3(-0.78, 0.36, 0.62).normalize();

/** Uzay malzemesi: yıldız ışığı kenar parlaması ve karanlık yüzde biraz dolgu. */
const spaceMat = (opts = {}, rim = 0.35, fill = 0.1) => glowVC(kit.vcStandard({ roughness: 0.7, metalness: 0, ...opts }), { rim, rimColor: 0x8fb4ff, fill });

/** Ön yüzü (+Z) raya ve gelen trene çeviren açı. */
const faceTrack = (x, jitter = 0) => (x > 0 ? -1 : 1) * (Math.PI / 2 - 0.5) + jitter;

/**
 * Örneği kendi ekseninde döndürür (konum ve normal birlikte; ışık doğru kalır).
 * @param {string} axis GLSL vec3 (yerel eksen; `sPos` = örneğin dünya konumu)
 * @param {string} speed GLSL float (radyan/sn)
 */
function spin(mat, key, axis, speed) {
  const own = mat.onBeforeCompile;
  const ownKey = mat.customProgramCacheKey();
  mat.onBeforeCompile = (shader, renderer) => {
    own.call(mat, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvec3 kzRot(vec3 v, vec3 k, float a) { float c = cos(a); return v * c + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - c); }')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
  vec3 sPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
  vec3 sAxis = normalize(${axis});
  float sAng = uTime * (${speed});
  objectNormal = kzRot(objectNormal, sAxis, sAng);`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed = kzRot(transformed, sAxis, sAng);');
  };
  mat.customProgramCacheKey = () => `${ownKey}|spin:${key}`;
  return mat;
}
/** Asteroitlerin yavaş, birbirinden farklı yuvarlanışı. */
const tumble = (mat) => spin(mat, 'tumble', 'vec3(sin(sPos.x * 1.7), 1.2, cos(sPos.z * 0.9))', '0.05 + 0.11 * fract(sPos.x * 0.37 + sPos.z * 0.13)');

// ----------------------------------------------------------------------------- engellerin kaya parçaları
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

// ----------------------------------------------------------------------------- gök cisimleri
const NOISE = /* glsl */ `
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`;
const RING_IN = 1.42;
const RING_OUT = 2.45;
/** Halkanın yarıçapa göre yoğunluğu: geniş bantlar, ince oluklar, belirgin bir boşluk. */
const RING = /* glsl */ `
float ringD(float r) {
  float t = (r - ${RING_IN.toFixed(2)}) / ${(RING_OUT - RING_IN).toFixed(2)};
  float d = 0.45 + 0.75 * vn(vec2(t * 9.0, 2.0)) - 0.35 * vn(vec2(t * 60.0, 7.0));
  d *= smoothstep(0.0, 0.10, t) * smoothstep(1.0, 0.93, t);
  d *= 1.0 - 0.92 * smoothstep(0.022, 0.012, abs(t - 0.62));
  d *= 1.0 - 0.6 * smoothstep(0.012, 0.004, abs(t - 0.86));
  return clamp(d, 0.0, 1.0) * (t < 0.26 ? 0.55 : 1.0);
}`;
const PLANET_VERT = 'varying vec3 vP; varying vec3 vNv; varying vec3 vVv; void main() { vP = position; vNv = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vVv = mv.xyz; gl_Position = projectionMatrix * mv; }';
const TONE = '\n  #include <tonemapping_fragment>\n  #include <colorspace_fragment>\n';

/** Bantlı, girdaplı gaz devi; halkanın gölgesi yüzeye düşer. uL: gezegenin yerel eksenlerinde güneş yönü. */
const PLANET_FRAG = `
uniform vec3 uL; uniform vec3 uC[5]; uniform vec3 uAtmo; uniform float uRing;
varying vec3 vP; varying vec3 vNv; varying vec3 vVv;
${NOISE}${RING}
void main() {
  vec3 p = normalize(vP);
  float w = vn(p.xz * 2.6 + p.y * 3.0) - 0.5;
  float w2 = vn(vec2(p.x * 7.0 + p.z * 5.0, p.y * 24.0)) - 0.5;
  float w3 = vn(vec2(p.x * 19.0 - p.z * 16.0 + w2 * 3.0, p.y * 60.0)) - 0.5;
  float y = p.y + w * 0.05 + w2 * 0.035 + w3 * 0.012;
  vec2 sp = (vec2(dot(p, normalize(vec3(0.35, 0.0, 0.9))) < 0.0 ? 9.0 : p.x - p.z * 0.39, p.y + 0.28)) * vec2(5.5, 11.0);
  float spot = smoothstep(1.0, 0.55, length(sp) + w3 * 0.5);
  float b = sin(y * 15.0) * 0.5 + 0.5;
  float b2 = sin(y * 37.0 + 1.3) * 0.5 + 0.5;
  vec3 c = mix(uC[0], uC[1], smoothstep(0.15, 0.85, b));
  c = mix(c, uC[2], smoothstep(0.55, 1.0, b2) * 0.55);
  c = mix(c, uC[3], smoothstep(0.55, 0.95, abs(y)));
  c = mix(c, uC[4], spot * 0.8);
  c *= 0.9 + 0.35 * w2 + 0.3 * w3;
  float d = dot(p, uL);
  float day = smoothstep(-0.10, 0.55, d);
  if (uRing > 0.5) {
    float t = -p.y / uL.y;
    float r = length((p + uL * t).xz);
    day *= 1.0 - 0.72 * step(0.0, t) * ringD(r) * step(${RING_IN.toFixed(2)}, r) * step(r, ${RING_OUT.toFixed(2)});
  }
  float rim = pow(1.0 - max(0.0, dot(normalize(vNv), -normalize(vVv))), 3.0);
  vec3 col = c * (0.012 + day * 1.05) + uAtmo * rim * (0.03 + 0.9 * smoothstep(-0.25, 0.5, d));
  gl_FragColor = vec4(col, 1.0);${TONE}}`;
/** Halka: toz bantları, gezegenin gölgesi. */
const RING_FRAG = `
uniform vec3 uL; uniform vec3 uC[5];
varying vec3 vP;
${NOISE}${RING}
void main() {
  float r = length(vP.xz);
  float d = ringD(r);
  float b = dot(vP, uL);
  float miss = sqrt(max(0.0, dot(vP, vP) - b * b));
  float lit = b > 0.0 ? 1.0 : smoothstep(0.97, 1.05, miss);
  vec3 c = mix(uC[1], uC[2], vn(vec2(r * 14.0, 4.0))) * (0.55 + 0.6 * d);
  gl_FragColor = vec4(c * (0.03 + 0.85 * lit), d * 0.92);${TONE}}`;

/** Kraterli, evreli ay (diske çizilir). uL: diskin eksenlerinde güneş yönü. */
const MOON_FRAG = `
uniform vec3 uL; uniform vec3 uTint; uniform float uSeed;
varying vec3 vP;
${NOISE}
vec3 crater(vec2 p, float s) { // xy: eğim, z: taban koyuluğu
  vec2 g = p * s; vec2 n = floor(g); vec2 f = fract(g); vec3 v = vec3(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j)); vec2 q = f - (o + 0.2 + 0.6 * vec2(h2(n + o + uSeed), h2(n + o + 19.0)));
    float r = 0.10 + 0.34 * h2(n + o + 7.0) * h2(n + o + 3.0); float d = length(q) / r;
    v.xy += normalize(q + 1e-4) * (smoothstep(0.35, 0.9, d) * smoothstep(1.05, 0.9, d) - 0.7 * smoothstep(0.95, 1.1, d) * smoothstep(1.5, 1.1, d));
    v.z += smoothstep(0.9, 0.5, d);
  }
  return v;
}
void main() {
  vec2 p = vP.xy;
  float r = length(p);
  float z = sqrt(max(0.0, 1.0 - r * r));
  vec2 s = p / (0.6 + 0.4 * z) + uSeed;
  vec3 k = crater(s, 2.6) + crater(s + 3.1, 6.0) * 0.7;
  float maria = smoothstep(0.45, 0.65, vn(s * 1.7) * 0.7 + vn(s * 4.1) * 0.3);
  vec3 n = normalize(vec3(p, z) - vec3(k.xy * 0.42, 0.0));
  float day = smoothstep(-0.02, 0.5, dot(n, uL)) * smoothstep(-0.12, 0.12, dot(vec3(p, z), uL));
  float b = (0.95 - 0.35 * maria - 0.12 * k.z) * (0.85 + 0.3 * vn(s * 14.0));
  gl_FragColor = vec4(uTint * b * (0.02 + day), smoothstep(1.0, 0.985, r));${TONE}}`;

/**
 * Halkalı gaz devi.
 * @param {number} R yarıçap
 * @param {number[]} bands 5 renk: koyu bant, açık bant, ince bant, kutup, leke
 * @param {THREE.Euler} tilt eksen eğikliği
 */
function planet(R, bands, tilt, { ring = true, atmo = 0xffd2a0 } = {}) {
  const g = new THREE.Group();
  g.rotation.copy(tilt);
  const uL = { value: FAR_SUN.clone().applyQuaternion(new THREE.Quaternion().setFromEuler(tilt).invert()) };
  const uC = { value: bands.map((c) => new THREE.Color(c)) };
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({ uniforms: { uL, uC, uAtmo: { value: new THREE.Color(atmo) }, uRing: { value: ring ? 1 : 0 } }, vertexShader: PLANET_VERT, fragmentShader: PLANET_FRAG, fog: false }));
  g.add(body);
  if (ring) {
    const geo = new THREE.RingGeometry(RING_IN, RING_OUT, 128, 1).rotateX(-Math.PI / 2);
    g.add(new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { uL, uC }, vertexShader: PLANET_VERT, fragmentShader: RING_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })));
  }
  g.scale.setScalar(R);
  return g;
}

/** Bakışa dönük kraterli ay diski. */
function moonDisc(R, pos, tint, seed) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
  m.position.copy(pos);
  m.lookAt(0, 0, 0);
  m.scale.setScalar(R);
  const uL = { value: FAR_SUN.clone().applyQuaternion(m.quaternion.clone().invert()) };
  m.material = new THREE.ShaderMaterial({ uniforms: { uL, uTint: { value: new THREE.Color(tint) }, uSeed: { value: seed } }, vertexShader: PLANET_VERT, fragmentShader: MOON_FRAG, transparent: true, depthWrite: false, fog: false });
  return m;
}

// ----------------------------------------------------------------------------- bulutsu
const BAND_N = new THREE.Vector3(0.42, 0.86, 0.28).normalize(); // gökada kuşağının dikmesi
const fract = (v) => v - Math.floor(v);
function h3(x, y, z) {
  let a = fract(x * 0.1031);
  let b = fract(y * 0.103);
  let c = fract(z * 0.0973);
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  a += d;
  b += d;
  c += d;
  return fract((a + b) * c);
}
function vn3(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const s = (t) => t * t * (3 - 2 * t);
  const fx = s(x - ix);
  const fy = s(y - iy);
  const fz = s(z - iz);
  const l = (a, b, t) => a + (b - a) * t;
  const q = (dz) => l(l(h3(ix, iy, iz + dz), h3(ix + 1, iy, iz + dz), fx), l(h3(ix, iy + 1, iz + dz), h3(ix + 1, iy + 1, iz + dz), fx), fy);
  return l(q(0), q(1), fz);
}
function fbm3(x, y, z, n) {
  let v = 0;
  let a = 0.5;
  for (let i = 0; i < n; i++) {
    v += a * vn3(x, y, z);
    x = x * 2.03 + 11.3;
    y = y * 2.03 + 7.1;
    z = z * 2.03 + 3.7;
    a *= 0.5;
  }
  return v;
}
/** Gökyüzünü saran gökada kuşağı ve bulutsu: bir kez hesaplanan küçük doku (kürenin içine, toplamalı). */
function nebula() {
  const W = 384;
  const H = 144;
  const data = new Uint8Array(W * H * 4);
  const col = new THREE.Color();
  const cool = new THREE.Color(0x2c4c96);
  const violet = new THREE.Color(0x6a4aa8);
  const warm = new THREE.Color(0xd98a62);
  const heart = new THREE.Vector3(0.45, 0.42, -1).normalize(); // kuşağın sıcak yüreği
  const v = new THREE.Vector3();
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let j = 0; j < H; j++) {
    const th = (1 - j / (H - 1)) * Math.PI * 0.56; // tepeden ufkun biraz altına
    for (let i = 0; i < W; i++) {
      const ph = (i / W) * TAU;
      v.set(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)); // SphereGeometry ile aynı
      data[(j * W + i) * 4 + 3] = 255;
      const far = Math.abs(v.dot(BAND_N) - 0.12);
      if (far > 0.78 || v.y < -0.16) continue; // kuşaktan uzak: siyah (hesap yarıya iner)
      const wx = fbm3(v.x * 2.1 + 5, v.y * 2.1, v.z * 2.1, 3) - 0.45;
      const b = v.dot(BAND_N) - 0.12 + wx * 0.45;
      const band = Math.exp(-((b / 0.24) ** 2));
      const n = fbm3(v.x * 4.2 + wx * 2, v.y * 4.2 + 9, v.z * 4.2, 5);
      const lane = sm(0.10, 0.0, Math.abs(b + (n - 0.5) * 0.3)) * sm(0.35, 0.6, fbm3(v.x * 6 + 3, v.y * 6, v.z * 6, 3)); // karanlık toz şeridi
      const near = Math.max(0, v.dot(heart));
      let k = band * sm(0.28, 0.78, n) * (0.42 + 0.62 * near ** 4) * (1 - 0.85 * lane);
      k *= sm(-0.16, 0.12, v.y);
      col.copy(cool).lerp(violet, sm(0.35, 0.62, fbm3(v.x * 2.4, v.y * 2.4 + 4, v.z * 2.4 + 8, 2))).lerp(warm, sm(0.55, 0.98, near) * sm(0.35, 0.7, n) * 0.85);
      const o = (j * W + i) * 4;
      const e = (c) => 255 * Math.min(1, c * k) ** (1 / 2.2);
      data[o] = e(col.r);
      data[o + 1] = e(col.g);
      data[o + 2] = e(col.b);
    }
  }
  const tex = new THREE.DataTexture(data, W, H);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  mat.addEventListener('dispose', () => tex.dispose());
  const m = new THREE.Mesh(new THREE.SphereGeometry(1080, 48, 18, 0, TAU, 0, Math.PI * 0.56), mat);
  m.renderOrder = -20;
  return m;
}

/** Kuyruk: başta (0) dar ve parlak, +Y yönünde genişleyip söner; bend ile kavislenir. */
function tailGeo(len, r0, r1, bend, color) {
  const g = new THREE.CylinderGeometry(r1, r0, len, 24, 16, true).translate(0, len / 2, 0);
  const p = g.attributes.position;
  const c = new Float32Array(p.count * 3);
  const col = new THREE.Color(color);
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, p.getY(i) / len);
    p.setX(i, p.getX(i) + bend * t * t);
    const k = (1 - t) ** 1.8;
    c.set([col.r * k, col.g * k, col.b * k], i * 3);
  }
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g.toNonIndexed();
}
/** Toplamalı ışık konisi: yüzey bakışa dikleştikçe söner, sert kenar görünmez. */
function tailMaterial(gain) {
  return new THREE.ShaderMaterial({
    uniforms: { uGain: { value: gain } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexColors: true, fog: false,
    vertexShader: `
varying vec3 vN; varying vec3 vV; varying vec3 vC;
void main() {
  vec4 p = vec4(position, 1.0); vec3 n = normal;
#ifdef USE_INSTANCING
  p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
#endif
  vec4 mv = modelViewMatrix * p; vN = normalize(normalMatrix * n); vV = mv.xyz; vC = color; gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `
uniform float uGain; varying vec3 vN; varying vec3 vV; varying vec3 vC;
void main() { float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vC * f * f * uGain, 1.0); }`,
  });
}

// ----------------------------------------------------------------------------- yerleşim
const LANDMARKS = ['observatory', 'gate', 'colonnade', 'astrolabe', 'gate', 'aqueduct', 'observatory', 'colonnade', 'astrolabe', 'aqueduct', null];
/** Büyük yapıların uzaklık aralığı, yüksekliği ve kapladığı yarıçap. */
const SITE = {
  observatory: { x: [30, 42], y: [-4, 0.5], r: 17 },
  astrolabe: { x: [25, 36], y: [-5.5, -2], r: 13 },
  colonnade: { x: [25, 36], y: [-2.5, 1], r: 18 },
  aqueduct: { x: [26, 40], y: [-5, -1], r: 19 },
};
/** Asteroit kuşakları: ray boyunca kesintisiz kıvrılan iki akıntı (d = ray uzaklığı → merkez). */
const BELTS = [
  (d) => [-(70 + 15 * Math.sin(d * 0.011)), 16 + 9 * Math.sin(d * 0.0083 + 1), 0.35],
  (d) => [74 + 17 * Math.sin(d * 0.009 + 2), -3 + 8 * Math.sin(d * 0.0107), -0.3],
];

export default class CosmicBiome extends BiomeVisual {
  static id = 'cosmic';

  /** Chunk başına en çok bir büyük yapı; hepsi aynı kararı okur, son ikisi tekrarlanmaz. */
  landmark(c) {
    if (this._mark?.start === c.start) return this._mark;
    let what = c.rng.pick(LANDMARKS);
    const last = [this._mark?.what, this._mark?.prev]; // son iki yapı tekrarlanmaz
    if (what && last.includes(what)) what = Object.keys(SITE).find((k) => !last.includes(k));
    const s = SITE[what];
    const side = -(this._mark?.side || c.side()); // yapılar sağlı sollu gelir
    const x = s ? side * c.rng.range(...s.x) : 0;
    const d = c.start + c.len * c.rng.range(0.35, 0.65);
    const along = what === 'aqueduct'; // su kemeri raya koşut uzanır
    this._mark = {
      start: c.start, what, prev: last[0], x, d, side,
      y: s ? c.rng.range(...s.y) : 0,
      rotY: s ? (along ? -side * Math.PI * 0.5 + c.rng.range(-0.12, 0.12) : faceTrack(x, c.rng.range(-0.2, 0.2))) : 0,
      scale: s ? c.rng.range(0.95, 1.12) : 1,
    };
    this._taken = s ? [[x, this._mark.y + 4, d, s.r]] : [];
    return this._mark;
  }

  /** Nesne için yer ayırır; başka bir nesneyle iç içe girecekse false. */
  room(c, x, y, d, r) {
    this.landmark(c);
    if (Math.abs(x) - r < 9.5) return false;
    for (const [a, b, e, q] of this._taken) if (Math.hypot(x - a, y - b, d - e) < r + q) return false;
    this._taken.push([x, y, d, r]);
    return true;
  }

  buildProps() {
    const mark = (name, what, model, { material = spaceMat(), at = null } = {}) =>
      this.addKind({
        name,
        geometry: mg(model),
        material,
        perChunk: 1,
        place: (c) => {
          const m = this.landmark(c);
          if (m.what !== what) return;
          const [dy, tilt] = at || [0, 0];
          c.add(m.x, m.y + dy * m.scale, m.d, { rotY: m.rotY, rotX: tilt, scale: m.scale });
        },
      });

    // 1) Büyük yapılar (chunk başına en çok biri); çemberleri döner
    mark('gate', 'gate', 'kozmik_kapi');
    mark('gateWheel', 'gate', 'kozmik_kapi_halka', { material: spin(spaceMat(), 'gate', 'vec3(0.0, 0.0, 1.0)', '0.16'), at: [4, 0] });
    mark('observatory', 'observatory', 'kozmik_rasathane');
    mark('colonnade', 'colonnade', 'kozmik_kalinti');
    mark('aqueduct', 'aqueduct', 'kozmik_kopru');
    mark('astrolabe', 'astrolabe', 'kozmik_usturlap');
    mark('orrery', 'astrolabe', 'kozmik_usturlap_ic', { material: spin(spaceMat(), 'orrery', 'vec3(0.0, 1.0, 0.0)', '0.22'), at: [12.4, 0.28] });

    // 2) Yol fenerleri: raya eşit aralıkla, sağlı sollu
    this.addKind({
      name: 'lamps',
      geometry: mg('kozmik_fener', { mul: { ...GLOW, isik: 3.4 } }),
      material: spaceMat({}, 0.4, 0.16),
      perChunk: 4,
      place: (c) => {
        const m = this.landmark(c);
        const STEP = 30;
        for (let k = Math.ceil(c.start / STEP); k * STEP < c.end; k++) {
          const d = k * STEP;
          if (m.what === 'gate' && Math.abs(d - m.d) < 9) continue;
          const side = k % 2 ? 1 : -1;
          c.add(side * 12.4, 1.6 + 0.35 * Math.sin(k * 1.9), d, { rotY: side > 0 ? 0 : Math.PI, scale: 1.15 });
        }
      },
    });

    // 3) Kristal damarlı kayalar: yolun yakınında, kuşaktan ayrılmış; yarığı raya bakar
    for (const [name, lod, per, xMin, xMax, sMin, sMax] of [['veins', 0, 2, 17, 34, 1.6, 3.4], ['veinsFar', 1, 1, 42, 100, 3, 7]]) {
      this.addKind({
        name,
        geometry: mg('kozmik_damar', { lod }),
        material: spaceMat({ roughness: 0.85 }, 0.35, 0.12),
        perChunk: per,
        place: (c) => {
          for (let i = 0; i < per; i++) {
            if (c.rng.chance(0.3)) continue;
            const x = c.sideX(xMin, xMax);
            const s = c.rng.range(sMin, sMax);
            const y = c.rng.range(-7, 11);
            const d = c.d();
            if (this.room(c, x, y, d, s * 1.2)) c.add(x, y, d, { rotY: faceTrack(x, c.rng.range(-0.5, 0.5)), rotX: c.rng.range(-0.3, 0.3), rotZ: c.rng.range(-0.6, 0.6), scale: s });
          }
        },
      });
    }

    // 4) Moloz: kalıntılardan kopup ray boyunca süzülen sütun ve silme parçaları
    for (const [name, lod, per, xMin, xMax] of [['rubble', 0, 1, 15, 26], ['rubbleFar', 1, 2, 30, 70]]) {
      this.addKind({
        name,
        geometry: mg('kozmik_parca', { lod }),
        material: spaceMat(),
        perChunk: per,
        place: (c) => {
          for (let i = 0; i < per; i++) {
            if (c.rng.chance(0.3)) continue;
            const x = c.sideX(xMin, xMax);
            const s = c.rng.range(0.5, 0.95) * (lod ? 1.4 : 1);
            const y = c.rng.range(-6, 9);
            const d = c.d();
            if (this.room(c, x, y, d, s * 4)) c.add(x, y, d, { rotY: c.rng.range(0, TAU), rotX: c.rng.range(-0.7, 0.7), rotZ: c.rng.range(-0.7, 0.7), scale: s });
          }
        },
      });
    }

    // 5) Asteroit kuşakları: iriler çekirdekte, küçükler kenarda; hepsi aynı iki eğriyi izler
    const tints = [0xffffff, 0xe8dcd2, 0xd0d4e6, 0xf2e2d0, 0xc4c4d4];
    for (const [name, model, lod, per, sMin, sMax, spread] of [
      ['rockBigA', 'kozmik_asteroit_a', 0, 1, 6, 11, 0.5],
      ['rockBigB', 'kozmik_asteroit_b', 0, 1, 5, 10, 0.6],
      ['rockBigC', 'kozmik_asteroit_c', 0, 1, 5, 9, 0.6],
      ['rockMidA', 'kozmik_asteroit_a', 1, 4, 2, 4.5, 1.1],
      ['rockMidC', 'kozmik_asteroit_c', 1, 4, 1.8, 4.5, 1.1],
      ['rockSmallB', 'kozmik_asteroit_b', 2, 14, 0.5, 1.7, 1.9],
      ['rockSmallC', 'kozmik_asteroit_c', 2, 14, 0.4, 1.6, 1.9],
    ]) {
      this.addKind({
        name,
        geometry: mg(model, { lod }),
        material: tumble(spaceMat({ roughness: 0.95 }, 0.28, 0.06)),
        perChunk: per,
        colors: true,
        place: (c) => {
          for (let i = 0; i < per; i++) {
            const d = c.d();
            const [bx, by, tilt] = c.rng.pick(BELTS)(d);
            const g = () => (c.rng.next() + c.rng.next() + c.rng.next() - 1.5) * 1.6; // yaklaşık normal dağılım
            const u = g() * 13 * spread;
            const s = sMin + (sMax - sMin) * c.rng.next() ** 2;
            const x = bx + u;
            const y = by + u * tilt * Math.sign(bx) * -1 + g() * 3.2 * spread;
            if (this.room(c, x, y, d, s * 1.15)) c.add(x, y, d, { rotX: c.rng.range(0, TAU), rotY: c.rng.range(0, TAU), rotZ: c.rng.range(0, TAU), scale: s, color: c.rng.pick(tints) });
          }
        },
      });
    }
  }

  buildFar() {
    const basic = () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const light = { base: 0.22, sun: FAR_SUN.toArray() };
    this.addFar(nebula(), { parallax: 0, wrap: false });

    // Kuşak boyunca sıkışan uzak yıldızlar
    const N = 1300;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const v = new THREE.Vector3();
    const cc = new THREE.Color();
    for (let i = 0; i < N; ) {
      v.randomDirection();
      if (v.y < -0.04) continue;
      const b = v.dot(BAND_N) - 0.12;
      if (Math.random() > Math.exp(-((b / 0.2) ** 2)) + 0.12) continue;
      v.multiplyScalar(1060).toArray(pos, i * 3);
      cc.setHSL(Math.random() < 0.6 ? 0.6 : 0.09, 0.55, 0.78).multiplyScalar(0.25 + 1.1 * Math.random() ** 3).toArray(col, i * 3);
      i++;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    stars.renderOrder = -19;
    this.addFar(stars, { parallax: 0, wrap: false });

    // Halkalı gaz devi, buzlu küçük kardeşi ve aylar (sonsuz uzakta: kaymaz)
    const giant = planet(172, [0xa8643c, 0xe6c49a, 0xf6e6cc, 0x7f6a72, 0xc2502e], new THREE.Euler(0.30, 0.25, -0.36));
    giant.position.set(-360, 215, -860);
    const ice = planet(40, [0x2f6d8c, 0x5fa8bc, 0xa8dcdc, 0x3a5f94, 0x2a4a80], new THREE.Euler(0.2, 0, 0.5), { ring: false, atmo: 0x9fe0ff });
    ice.position.set(560, 120, -760);
    this.giant = giant;
    for (const o of [giant, ice]) this.addFar(o, { parallax: 0, wrap: false });
    this.addFar(moonDisc(27, new THREE.Vector3(-20, 330, -900), 0xcfc4b8, 3.7), { parallax: 0, wrap: false });
    this.addFar(moonDisc(15, new THREE.Vector3(-640, 95, -700), 0xb8b4c4, 9.1), { parallax: 0, wrap: false });
    this.addFar(moonDisc(34, new THREE.Vector3(900, 300, 90), 0xc8b8a8, 5.3), { parallax: 0, wrap: false });

    // Gözlemevi kenti: ışıklı pencereleri boşlukta parlar
    if (hasModel('kozmik_kent')) {
      const mat = basic();
      const geo = mg('kozmik_kent', { mul: { ...GLOW, isik: 3.2 } });
      for (let i = 0; i < 2; i++) {
        const g = geo.clone();
        const yaw = i ? -0.55 : 0.5;
        g.rotateY(yaw);
        const m = new THREE.Mesh(shadeFar(g, FOG, 0.12 + i * 0.12, { ...light, base: 0.3 }), mat);
        m.position.set(i ? 270 : -250, i ? 26 : -8, i ? -520 : -700);
        m.scale.setScalar(1.05 + i * 0.1);
        this.addFar(m, { parallax: 0.03, zMin: -860, zMax: -380 });
      }
      geo.dispose();
    }
    // Uzak kuşak: ufku boydan boya kesen eğik asteroit yayı
    if (hasModel('kozmik_asteroit_c')) {
      const n = 96;
      const belt = new THREE.InstancedMesh(shadeFar(mg('kozmik_asteroit_c', { lod: 2 }), FOG, 0.25, light), basic(), n);
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      const s = new THREE.Vector3();
      const m4 = new THREE.Matrix4();
      const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.4;
      for (let i = 0; i < n; i++) {
        const a = -1.35 + (2.7 * (i + Math.random())) / n;
        const R = 640 + g() * 60;
        const k = 1.6 + 9 * Math.random() ** 4;
        q.setFromEuler(e.set((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, Math.random() * TAU)); // ışık köşe rengine gömülü: az döndür
        belt.setMatrixAt(i, m4.compose(v.set(Math.sin(a) * R, 58 + Math.sin(a) * 95 + g() * 16, -Math.cos(a) * R), q, s.set(k, k * 0.8, k)));
      }
      belt.frustumCulled = false;
      this.addFar(belt, { parallax: 0, wrap: false });
    }
  }

  buildLife() {
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler(0, 0, 0, 'YXZ');
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    this._dir = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._zero = new THREE.Matrix4().makeScale(0, 0, 0);

    // Güneş yelkenlileri: trenle aynı yöne ağır ağır süzülür
    this.shipN = 3;
    this.ships = new THREE.InstancedMesh(mg('kozmik_yelkenli'), spaceMat({ side: THREE.DoubleSide }, 0.5, 0.2), this.shipN);
    this.ships.frustumCulled = false;
    this.shipData = Array.from({ length: this.shipN }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (30 + i * 13), y: 27 + i * 5, z: -90 - i * 110, ph: i * 2.3, v: 5 + i * 1.6, s: 1.15 + (i % 2) * 0.5 }));

    // Kayan yıldızlar
    this.meteorN = 5;
    this.meteorMesh = new THREE.InstancedMesh(merge([tailGeo(46, 0.35, 1.5, 0, 0xcfe0ff)]), tailMaterial(2.6), this.meteorN);
    this.meteorMesh.frustumCulled = false;
    this.meteors = Array.from({ length: this.meteorN }, (_, i) => ({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, wait: 1 + i * 1.6, scale: 1 }));
    for (let i = 0; i < this.meteorN; i++) this.meteorMesh.setMatrixAt(i, this._zero);
    this.life.add(this.ships, this.meteorMesh);
  }

  _spawnMeteor(m, cam) {
    m.pos.set(cam.x + (Math.random() - 0.5) * 620, 110 + Math.random() * 150, cam.z - 300 - Math.random() * 260);
    const sx = m.pos.x > cam.x ? -1 : 1;
    m.vel.set(sx * (0.7 + Math.random() * 0.5), -(0.22 + Math.random() * 0.3), (Math.random() - 0.4) * 0.4).normalize().multiplyScalar(150 + Math.random() * 90);
    m.life = 1.1 + Math.random() * 0.9;
    m.scale = 0.8 + Math.random() * 0.9;
  }

  updateLife(dt, t, view) {
    const cam = view.camera.position;
    for (let i = 0; i < this.shipN; i++) {
      const s = this.shipData[i];
      s.z -= s.v * dt;
      if (s.z > cam.z + 45 || s.z < cam.z - 460) {
        s.z = cam.z - 260 - Math.random() * 140;
        s.x = (Math.random() < 0.5 ? -1 : 1) * (26 + Math.random() * 42);
        s.y = 26 + Math.random() * 16; // yapıların üstünden geçer
      }
      const w = t * 0.35 + s.ph;
      this._e.set(Math.cos(w * 1.3) * 0.05, Math.cos(w) * -0.16, Math.cos(w) * 0.14);
      this._m.compose(this._v.set(s.x + Math.sin(w) * 5, s.y + Math.sin(w * 1.3) * 1.2, s.z), this._q.setFromEuler(this._e), this._s.setScalar(s.s));
      this.ships.setMatrixAt(i, this._m);
    }
    this.ships.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.meteorN; i++) {
      const me = this.meteors[i];
      if (me.life <= 0) {
        me.wait -= dt;
        if (me.wait > 0) continue;
        this._spawnMeteor(me, cam);
        me.wait = 2 + Math.random() * 6;
      }
      me.life -= dt;
      if (me.life <= 0) {
        this.meteorMesh.setMatrixAt(i, this._zero);
        continue;
      }
      me.pos.addScaledVector(me.vel, dt);
      this._q.setFromUnitVectors(this._up, this._dir.copy(me.vel).normalize().negate());
      this.meteorMesh.setMatrixAt(i, this._m.compose(me.pos, this._q, this._s.setScalar(me.scale * Math.min(1, me.life * 2.5))));
    }
    this.meteorMesh.instanceMatrix.needsUpdate = true;
  }

  /** Dev kuyruklu yıldız: kristal damarlı çekirdek, eğri toz kuyruğu ve düz iyon kuyruğuyla trenin önünden geçer. */
  createSpectacle(view) {
    const group = new THREE.Group();
    const geo = mg('kozmik_damar', { mul: { kristal: 6, kristal_mor: 6 } });
    const mat = spaceMat({ fog: false, roughness: 0.9 }, 0.9, 0.25);
    const core = new THREE.Mesh(geo, mat);
    core.scale.setScalar(11);
    const dustG = tailGeo(330, 9, 58, 70, 0xffd9a6);
    const ionG = tailGeo(420, 7, 26, 0, 0x7fc8ff);
    const dustM = tailMaterial(0);
    const ionM = tailMaterial(0);
    const tails = new THREE.Group();
    tails.add(new THREE.Mesh(dustG, dustM), new THREE.Mesh(ionG, ionM));
    const comaM = new THREE.SpriteMaterial({ map: kit.glowTexture(), color: 0xbfe4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const coma = new THREE.Sprite(comaM);
    coma.scale.setScalar(82);
    group.add(tails, coma, core);
    view.scene.add(group);
    view.bus?.emit('sfx', { id: 'rumble' });

    const side = Math.random() < 0.5 ? -1 : 1;
    const from = new THREE.Vector3(side * 330, 205, -400);
    const to = new THREE.Vector3(-side * 270, 118, -290);
    const dir = to.clone().sub(from).normalize();
    tails.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().negate());
    const DURATION = 20;
    let t = 0;
    let acc = 0;
    let chimed = false;
    const em = { x: 0, y: 0, z: 0, count: 10, speed: 4, spread: [8, 3, 8], dir: [-side, -0.3, 0.2], color: 0xffe2b0, color2: 0x9fdcff, life: 2.6, size: 0.55, sizeEnd: 0.05, gravity: 0.6, drag: 0.4 };
    const step = (dt) => {
      const cam = view.camera.position;
      const u = t / DURATION;
      group.position.copy(from).lerp(to, u).add(this._v.set(cam.x, 0, cam.z));
      core.rotation.set(t * 0.12, t * 0.2, 0);
      const k = Math.min(1, t / 4) * Math.min(1, Math.max(0, (DURATION - t) / 4));
      const s = k * k * (3 - 2 * k);
      core.scale.setScalar(11 * Math.min(1, s * 3 + 0.001));
      dustM.uniforms.uGain.value = 1.0 * s;
      ionM.uniforms.uGain.value = 1.3 * s * (0.94 + 0.06 * Math.sin(t * 5));
      comaM.opacity = 0.6 * s;
      if (!chimed && t > 6) {
        chimed = true;
        view.bus?.emit('sfx', { id: 'chime' });
      }
      // Kuyruğun tozu trenin çevresine yağar
      if (view.particles && u > 0.25 && u < 0.85) {
        acc += dt;
        while (acc > 0.12) {
          acc -= 0.12;
          em.x = cam.x + (Math.random() - 0.5) * 60;
          em.y = cam.y + 8 + Math.random() * 12;
          em.z = cam.z - 25 - Math.random() * 60;
          view.particles.glow?.emit(em);
        }
      }
    };
    step(0);
    return {
      update(dt) {
        t += dt;
        step(dt);
        return t < DURATION;
      },
      dispose() {
        view.scene.remove(group);
        for (const o of [geo, dustG, ionG, mat, dustM, ionM, comaM]) o.dispose();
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
