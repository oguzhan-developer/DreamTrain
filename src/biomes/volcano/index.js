// 9.9 VOLKANİK CAM DÜNYASI — soğumakta olan bir lav ovasının alacakaranlığı.
// Kara cam ve altıgen bazalt, mor-gri göğün soğuk kenar ışığıyla okunur; ateş yalnız çatlaklarda, nehirlerde, şelalede ve ocakta.
// Sahne Blender modelleriyle kurulur (tools/blender/volkan_yapi.py, volkan_doga.py → public/models/volkan_*.glb):
// rayın üstünde bazalt kemer, lav şelalesi, dövmehane kalıntısı, sütun kayalıkları, obsidyen kuleler, halat lav, fumaroller,
// kömür ağaçlar, gümüş kılıç otu; uzakta tüten yanardağ ve sırtlar. Lav nehirleri zemin deseninde akar (Ground.js, desen 20).
// Model yoksa (ör. testte) tür boş geometriyle kurulur.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';
import { hasModel } from '../../core/AssetManager.js';
import { modelGeo, shadeFar } from '../modelGeo.js';
import { groundHeight, lavaRiver } from '../../world/Ground.js';
import { BIOMES } from '../../config/biomeConfig.js';

const { part, merge, PRIM } = kit;

const GROUND = BIOMES.volcano.ground;
const GY = GROUND.y; // zemin yüksekliği
const FOG = BIOMES.volcano.palette.fogColor;
const PI = Math.PI;
const TAU = PI * 2;
const OBS_A = 0x16121c;
const OBS_B = 0x221a28;
const OBS_C = 0x2e1a24;
const LAVA_HOT = 0xffd060;
const LAVA = 0xff6a1a;
const LAVA_DEEP = 0xff3a0a;
const CRUST = 0x1a0806;

// Blender paletiyle aynı adlar (tools/blender/volkan_ortak.py PAL); oyunda materyal yuvası → köşe rengi
const COL = {
  bazalt: 0x5c5661, bazalt_ust: 0x8a828a, obsidyen: 0x2e2a38, kesme: 0x4c4652, kul: 0x968c8e, kukurt: 0xd8c08c,
  komur: 0x38302f, tunc: 0xa8703c, gumus: 0xa9bdb6, gumus_koyu: 0x5b7a74, cicek: 0x9a3a56, tuy: 0x3b2f36,
  lav: 0xffffff, kor: 0xff3c08,
};
// Işıyanlar: 'lav' üç kanalda da 1'i aşar → akan lav gölgelendiricisi (köşe rengi = sıcaklık); 'kor' yalnız kırmızıda aşar → sabit kor
const GLOW = { lav: 4, kor: 2.6 };
const mg = (name, o = {}) => modelGeo(name, COL, { mul: GLOW, ...o });
const gy = (x, d) => groundHeight(GROUND, x, -d);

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

const smooth = (a, b, x) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Ön yüzü (+Z) raya ve gelen trene çeviren açı. */
const faceTrack = (x, jitter = 0) => (x > 0 ? -1 : 1) * (PI / 2 - 0.45) + jitter;

/** Geniş ayak izinin en alçak zemin noktası: etekler havada kalmaz. */
const lowest = (x, d, r) => Math.min(gy(x, d), gy(x - r, d), gy(x + r, d), gy(x, d - r), gy(x, d + r));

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

// ------------------------------------------------------------------ gölgelendiriciler
const NOISE_GLSL = /* glsl */ `
float vHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vNoise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(vHash(i), vHash(i + vec2(1, 0)), f.x), mix(vHash(i + vec2(0, 1)), vHash(i + vec2(1, 1)), f.x), f.y); }`;

// Akan lav: p.x enine, p.y akış boyunca (metre). Zemindeki nehirle aynı renk rampası (Ground.js lavaRamp).
const LAVA_GLSL = /* glsl */ `
vec3 vRamp(float k) { return vec3(1.9, 0.16, 0.012) * smoothstep(0.12, 0.6, k) + vec3(1.1, 0.72, 0.14) * smoothstep(0.52, 1.0, k); }
vec3 vLava(vec2 p, float heat, float t) {
  vec2 q = vec2(p.x, p.y - t * 2.4);
  q.x += 0.7 * vNoise(q * 0.45);
  float a = vNoise(q * vec2(1.5, 0.34));
  float b = vNoise(q * vec2(3.4, 0.8) + 7.0);
  float crust = smoothstep(0.50, 0.74, a * 0.66 + b * 0.42) * (1.35 - heat);
  return vRamp(heat * (0.72 + 0.34 * b) * (1.0 - crust)) * 1.5;
}`;

/**
 * Biyomun ortak malzemesi: soğuk gök kenar ışığı, en yakın lav nehrinden yüzlere vuran kor ışığı, akan 'lav' yuvası ve
 * (cam > 0 ise) ortam haritası olmadan gök yansıması.
 */
function volcMat(uTime, { rim = 0.42, fill = 0.12, glass = 0, river = true, ...opts } = {}) {
  const mat = kit.vcStandard({ roughness: glass ? 0.16 : 0.82, metalness: 0, ...opts });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uVTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
      .replace('#include <project_vertex>', 'vObj = position;\n#include <project_vertex>');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uVTime;\nvarying vec3 vObj;\n${NOISE_GLSL}\n${LAVA_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  float gOn = step(1.001, vColor.r);
  float gLava = step(1.001, vColor.b);
  diffuseColor.rgb *= 1.0 - gOn;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  reflectedLight.directSpecular *= ${glass ? '0.3' : '1.0'};`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  vec3 wN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  vec3 wRel = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz;
  vec3 wP = cameraPosition + wRel;
  vec3 wV = normalize(wRel);
  vec3 glow = vec3(0.0);
  if (gOn > 0.5) glow = gLava > 0.5 ? vLava(vec2(vObj.x, vObj.z - vObj.y), vColor.r * 0.25, uVTime) : vColor.rgb * (0.82 + 0.18 * sin(uVTime * 1.7 + vObj.y * 2.0 + vObj.x));
  float rimK = pow(1.0 - abs(dot(wN, wV)), 3.0) * (0.35 + 0.65 * clamp(wN.y * 0.5 + 0.5, 0.0, 1.0));
  vec3 lit = diffuseColor.rgb * ${fill.toFixed(3)} + vec3(0.42, 0.44, 0.66) * ${rim.toFixed(3)} * rimK;
${river ? `
  // en yakın lav nehrinin kor ışığı (Ground.js lavaRiver ile aynı eğriler)
  float lx = -33.0 - 7.0 * sin(wP.z * 0.017) - 3.5 * sin(wP.z * 0.041 + 1.0);
  float rx = 80.0 + 14.0 * sin(wP.z * 0.011 + 2.0) + 5.0 * sin(wP.z * 0.027);
  float dl = lx - wP.x; float dr = rx - wP.x;
  float dn = abs(dl) < abs(dr) ? dl : dr;
  float hy = max(wP.y - ${GY.toFixed(2)}, 0.0);
  vec3 toL = normalize(vec3(dn, -hy - 0.4, 0.0));
  float lam = max(dot(wN, toL) * 0.75 + 0.25, 0.0);
  lit += (diffuseColor.rgb + 0.02) * vec3(3.4, 0.85, 0.16) * ${glass ? '0.4 * ' : ''}lam * exp(-max(length(vec2(dn, hy)) - 6.0, 0.0) * 0.085);
  // yerden seken sıcaklık
  lit += diffuseColor.rgb * vec3(0.9, 0.26, 0.10) * (0.5 - 0.5 * wN.y) * exp(-hy * 0.10);` : ''}
${glass ? `
  vec3 wR = reflect(wV, wN);
  float fr = 0.05 + 0.95 * pow(1.0 - abs(dot(wN, wV)), 4.0);
  vec3 sky = mix(vec3(0.24, 0.13, 0.17), vec3(0.11, 0.12, 0.22), smoothstep(-0.02, 0.45, wR.y));
  sky += vec3(1.3, 0.42, 0.15) * pow(max(dot(wR, normalize(vec3(-0.3, 0.14, -1.0))), 0.0), 26.0);
  sky = mix(sky, vec3(0.20, 0.06, 0.03), smoothstep(0.0, -0.35, wR.y));
  lit += sky * (fr * ${(glass * 0.75).toFixed(2)} + 0.13);` : ''}
  totalEmissiveRadiance += mix(lit, glow, gOn);`);
  };
  mat.customProgramCacheKey = () => `volc:${rim},${fill},${glass},${river}`;
  return mat;
}

/** Duman öbeği geometrisi: her duman topu kameraya dönen bir kare; konumu ve evresi köşe özniteliğinde. */
function smokeGeo(n) {
  const pos = [];
  const seed = [];
  const idx = [];
  for (let i = 0; i < n; i++) {
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(x, y, 0);
      seed.push(i / n, (i * 0.618) % 1, (i * 0.381 + 0.2) % 1);
    }
    const b = i * 4;
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aPuff', new THREE.Float32BufferAttribute(seed, 3));
  g.setIndex(idx);
  return g;
}

/**
 * Yükselen duman: topaklar dipten doğar, büyüyerek ve rüzgârla yana yatarak yükselir, tepede dağılır; dibi kor ışığıyla aydınlanır.
 * @param {{h:number, r0:number, r1:number, drift:number, speed:number, alpha:number, lo:number, hi:number, glow:number, far?:boolean}} o metre
 */
function smokeMaterial(uTime, o) {
  const c = (h) => new THREE.Color(h).toArray().map((v) => v.toFixed(4)).join(', ');
  const f = (v) => v.toFixed(4);
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uVTime: uTime, uFade: { value: 1 } },
    vertexShader: `
#include <common>
attribute vec3 aPuff;
uniform float uVTime;
varying vec2 vQ; varying vec4 vS; varying float vD;
void main() {
#ifdef USE_INSTANCING
  mat4 im = modelMatrix * instanceMatrix;
#else
  mat4 im = modelMatrix;
#endif
  vec3 origin = im[3].xyz;
  float sc = length(im[1].xyz);
  float u = fract(aPuff.x + uVTime * ${f(o.speed)} + origin.x * 0.013);
  float s = (${f(o.r0)} + (${f(o.r1)} - ${f(o.r0)}) * pow(u, 0.75)) * (0.8 + 0.4 * aPuff.y);
  float sw = sin(aPuff.z * 40.0) * s * 0.5;
  vec3 p = origin + sc * vec3(${f(o.drift)} * u * u + sw, ${f(o.h)} * u, cos(aPuff.y * 40.0) * s * 0.4);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float a = aPuff.y * 6.28 + uVTime * (aPuff.z - 0.5) * 0.25;
  vQ = position.xy;
  mv.xy += mat2(cos(a), -sin(a), sin(a), cos(a)) * position.xy * s * sc;
  vS = vec4(u, aPuff.y * 17.0, a, smoothstep(0.0, 0.07, u) * pow(1.0 - u, 0.8));
  vD = length(mv.xyz);
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `
#include <common>
uniform float uVTime; uniform float uFade;
varying vec2 vQ; varying vec4 vS; varying float vD;
${NOISE_GLSL}
void main() {
  float r = length(vQ);
  float n = vNoise(vQ * 1.7 + vS.y + uVTime * 0.05) * 0.62 + vNoise(vQ * 4.3 - vS.y) * 0.38;
  float a = smoothstep(1.0, 0.25, r + (n - 0.5) * 0.9) * vS.w * ${f(o.alpha)} * uFade;
  if (a < 0.004) discard;
  // ekranda yukarı yön: topağın üstü açık, altı koyu ve kızıl
  float up = clamp((mat2(cos(vS.z), -sin(vS.z), sin(vS.z), cos(vS.z)) * vQ).y * 0.5 + 0.5 + (n - 0.5) * 0.6, 0.0, 1.0);
  vec3 col = mix(vec3(${c(o.lo)}), vec3(${c(o.hi)}), up);
  col += vec3(1.5, 0.30, 0.05) * ${f(o.glow)} * exp(-vS.x * 7.0) * (1.2 - up);
  ${o.far ? '' : `a *= smoothstep(2.0, 9.0, vD);
  col = mix(col, vec3(${c(FOG)}), 1.0 - exp(-pow(vD * ${f(BIOMES.volcano.palette.fogDensity)}, 2.0)));`}
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
}

const LANDMARKS = ['arch', 'forge', 'falls', 'columns', 'arch', 'forge', 'falls', 'columns', 'spires'];

// ------------------------------------------------------------------ biyom
export default class VolcanoBiome extends BiomeVisual {
  static id = 'volcano';

  /** Chunk başına en çok bir büyük yapı; hepsi aynı kararı okur, art arda aynısı gelmez. */
  landmark(c) {
    if (this._mark?.start === c.start) return this._mark;
    let what = c.rng.pick(LANDMARKS);
    if (what === this._mark?.what) what = LANDMARKS[(LANDMARKS.indexOf(what) + 1) % 4];
    const d = c.start + c.len * c.rng.range(0.3, 0.7);
    const m = { start: c.start, what, d, x: 0, y: 0, rotY: 0, scale: 1, r: 0 };
    if (what === 'arch') {
      m.y = Math.min(gy(-14, d), gy(14, d)) - 0.2;
    } else if (what === 'falls') { // şelalenin dili soldaki nehirde biter
      m.x = lavaRiver(-33, -d).x - 19.5;
      m.rotY = PI / 2;
      m.y = Math.max(gy(m.x + 6, d), gy(m.x + 10, d), GY - 0.4) - 0.1;
      m.r = 21;
    } else {
      const side = what === 'forge' ? 1 : c.side(); // dövmehane iki nehrin arasında, sağda
      const far = { forge: [34, 44], columns: [27, 44], spires: [21, 32] }[what];
      m.x = side > 0 ? c.rng.range(far[0], far[1]) : lavaRiver(-33, -d).x - c.rng.range(20, 30);
      m.scale = c.rng.range(0.95, 1.15);
      m.rotY = what === 'spires' ? c.rng.range(0, TAU) : faceTrack(m.x, c.rng.range(-0.25, 0.25));
      m.y = lowest(m.x, d, 7) - (what === 'forge' ? 0 : 0.2);
      m.r = { forge: 18, columns: 13, spires: 8 }[what];
    }
    this._mark = m;
    return m;
  }

  /** Nesne (yarıçap r) büyük yapıya, lav nehirlerine ve bu chunk'a daha önce konanlara çarpmıyor mu? Boşsa yeri ayırır. */
  isFree(c, x, d, r) {
    const m = this.landmark(c);
    if (m.r && Math.hypot(x - m.x, d - m.d) < m.r + r) return false;
    if (m.what === 'arch' && Math.abs(x) < 23 + r && Math.abs(d - m.d) < 9 + r) return false;
    if (lavaRiver(x, -d).dist < r * 0.8 + 1.2) return false;
    if (this._spots?.start !== c.start) this._spots = Object.assign([], { start: c.start });
    if (this._spots.some((p) => Math.hypot(x - p[0], d - p[1]) < (r + p[2]) * 0.85)) return false;
    this._spots.push([x, d, r]);
    return true;
  }

  buildProps() {
    const vm = (o) => volcMat(this.uTime, o);
    const mark = (name, model, o = {}) =>
      this.addKind({
        name,
        geometry: mg(model),
        material: vm(o),
        perChunk: 1,
        place: (c) => {
          const m = this.landmark(c);
          if (m.what === name) c.add(m.x, m.y, m.d, { rotY: m.rotY, scale: m.scale });
        },
      });

    // 1) Büyük yapılar (chunk başına en çok biri)
    mark('arch', 'volkan_kemer');
    mark('falls', 'volkan_selale');
    mark('forge', 'volkan_kale', { rim: 0.6, fill: 0.2 });
    mark('columns', 'volkan_sutun');

    /** Dağınık tür: yer bulursa zemine oturtur. o.r: birim ölçekte ayak izi yarıçapı, o.sink: gömülme payı */
    const scatter = (name, model, o) =>
      this.addKind({
        name,
        geometry: mg(model, { lod: o.lod ?? 0, colors: o.colors ?? {} }),
        material: vm(o.mat),
        perChunk: o.n[1],
        sway: o.sway || 0,
        place: (c) => {
          const n = c.rng.int(o.n[0], o.n[1]);
          for (let i = 0; i < n; i++) {
            const x = c.sideX(o.x[0], o.x[1]);
            const d = c.d();
            const s = Math.min(c.rng.range(o.s[0], o.s[1]), (Math.abs(x) - 9) / o.r);
            if (s < o.s[0] * 0.6 || !this.isFree(c, x, d, o.r * s)) continue;
            c.add(x, lowest(x, d, o.r * s * 0.5) - (o.sink ?? 0.1) * s, d, { rotY: c.rng.range(0, TAU), scale: s, sy: s * c.rng.range(0.9, 1.15) });
          }
        },
      });

    // 2) Obsidyen: tek başına kuleler (yakın), uzak öbekler, jilet gibi kırıklar
    this.addKind({
      name: 'spires',
      geometry: mg('volkan_obsidyen'),
      material: vm({ glass: 1, rim: 0.3 }),
      perChunk: 2,
      place: (c) => {
        const m = this.landmark(c);
        if (m.what === 'spires') c.add(m.x, m.y - 0.3, m.d, { rotY: m.rotY, scale: m.scale * 1.15 });
        const x = c.sideX(20, 48);
        const d = c.d();
        const s = c.rng.range(0.45, 0.8);
        if (this.isFree(c, x, d, 5 * s)) c.add(x, lowest(x, d, 2) - 0.3, d, { rotY: c.rng.range(0, TAU), scale: s });
      },
    });
    scatter('spiresFar', 'volkan_obsidyen', { lod: 1, n: [1, 3], x: [52, 130], s: [0.8, 1.7], r: 5, sink: 0.4, mat: { glass: 1, rim: 0.3 } });
    scatter('shards', 'volkan_cam', { n: [2, 5], x: [11.5, 34], s: [0.6, 1.3], r: 1.6, sink: 0.08, mat: { glass: 1, rim: 0.3 } });

    // 3) Bazalt: alçak sütun kümeleri, uzak sütun kayalıkları, bloklar, halat lav
    scatter('stubs', 'volkan_sutun_k', { n: [2, 4], x: [13, 40], s: [0.7, 1.5], r: 3.4, sink: 0.15 });
    scatter('cliffsFar', 'volkan_sutun', { lod: 1, n: [1, 3], x: [60, 150], s: [0.9, 2.0], r: 10, sink: 0.6 });
    scatter('rocks', 'volkan_kaya', { colors: { bazalt: 0x433d47 }, n: [2, 6], x: [12.5, 75], s: [0.35, 1.3], r: 3, sink: 0.15 });
    scatter('ropes', 'volkan_halat', { colors: { bazalt: 0x453f49 }, n: [2, 4], x: [13.5, 42], s: [0.7, 1.4], r: 3, sink: 0.12 });

    // 4) Bitkiler: kömür ağaçlar ve külde yetişen gümüş kılıç otu
    scatter('trees', 'volkan_agac', { n: [2, 4], x: [15, 46], s: [0.6, 1.1], r: 2.2, sink: 0.1, mat: { rim: 0.5, fill: 0.2 } });
    scatter('silver', 'volkan_kilicotu', { n: [3, 8], x: [10.6, 28], s: [0.7, 1.35], r: 1.3, sink: 0.03, sway: 0.3, mat: { side: THREE.DoubleSide, rim: 0.2, fill: 0.2 } });

    // 5) Fumaroller ve dumanları (aynı konumlar)
    const vents = [];
    this.addKind({
      name: 'vents',
      geometry: mg('volkan_fumarol', { colors: { bazalt: 0x4a444e } }),
      material: vm(),
      perChunk: 3,
      place: (c) => {
        vents.length = 0;
        const n = c.rng.int(1, 3);
        for (let i = 0; i < n; i++) {
          const x = c.sideX(15, 58);
          const d = c.d();
          const s = c.rng.range(0.7, 1.5);
          if (!this.isFree(c, x, d, 3.4 * s)) continue;
          const y = lowest(x, d, 2.6 * s) - 0.05;
          c.add(x, y, d, { rotY: c.rng.range(0, TAU), scale: s });
          vents.push([x, y + 2.7 * s, d, s]);
        }
      },
    });
    this.addKind({
      name: 'fumes',
      geometry: hasModel('volkan_fumarol') ? smokeGeo(9) : new THREE.BufferGeometry(),
      material: smokeMaterial(this.uTime, { h: 11, r0: 0.45, r1: 2.6, drift: 4, speed: 0.07, alpha: 0.42, lo: 0x4a3a40, hi: 0xa89ca6, glow: 0.8 }),
      perChunk: 3,
      place: (c) => {
        for (const [x, y, d, s] of vents) c.add(x, y, d, { scale: s });
      },
    }).mesh.renderOrder = 3;
  }

  buildFar() {
    const basic = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const light = { base: 0.4, sun: [-0.45, 0.55, -0.1] };
    const farLava = { lav: 0xff7a22, kor: 0xff4208 };

    // Tüten yanardağlar: kızıl krater halesi ve duman sütunu
    this.farHalos = [];
    this.plumes = [];
    const smoke = smokeMaterial(this.uTime, { h: 250, r0: 13, r1: 78, drift: 150, speed: 0.012, alpha: 0.72, lo: 0x2c2028, hi: 0x6c5a68, glow: 0.45, far: true });
    const puffs = smokeGeo(30);
    for (const [x, z, s, mix, rot] of [[-250, -560, 1, 0.2, 0.5], [330, -840, 1.05, 0.42, 2.3]]) {
      const g = new THREE.Group();
      if (hasModel('volkan_yanardag')) g.add(new THREE.Mesh(shadeFar(mg('volkan_yanardag', { colors: farLava, mul: { lav: 2.6, kor: 1.5 } }), FOG, mix, light), basic));
      const h = kit.halo(0xff5a1e, 190, 0.5);
      h.position.set(0, 150, 0);
      const p = new THREE.Mesh(puffs, smoke);
      p.position.y = 134;
      p.frustumCulled = false;
      p.renderOrder = 1;
      g.add(h, p);
      g.position.set(x, GY - 6, z);
      g.rotation.y = rot;
      g.scale.setScalar(s);
      this.addFar(g, { parallax: 0.006, zMin: -1000, zMax: -420 });
      this.farHalos.push(h);
    }

    // Dağ sırtları (rayla kabaca paralel)
    if (hasModel('volkan_sirt')) {
      for (let i = 0; i < 4; i++) {
        const side = i % 2 ? 1 : -1;
        const m = new THREE.Mesh(shadeFar(mg('volkan_sirt'), FOG, 0.4 + (i >> 1) * 0.2, light), basic);
        m.position.set(side * (330 + i * 28), GY - 3, -330 - (i >> 1) * 330 - (i % 2) * 110);
        m.rotation.y = side * (PI / 2 - 0.42);
        m.scale.set(i > 1 ? -1.1 : 1, 0.8 + i * 0.12, 1);
        this.addFar(m, { parallax: 0.012, zMin: -1000, zMax: -240 });
      }
    }
  }

  buildLife() {
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler(0, 0, 0, 'YXZ');
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);

    // Kor kuşları: kanat çırpışı |x| ile büyür (gölgelendiricide), arada süzülür
    const mat = volcMat(this.uTime, { side: THREE.DoubleSide, rim: 0.6, fill: 0.25, river: false });
    const own = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      own(shader, renderer);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uVTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  float bw = abs(position.x);
  float bp = uVTime * 5.2 + float(gl_InstanceID) * 2.1;
  float glide = smoothstep(-0.2, 0.5, sin(uVTime * 0.45 + float(gl_InstanceID) * 1.7));
  transformed.y += (sin(bp - bw * 0.55) * 0.42 * (1.0 - glide * 0.88) + 0.10) * bw * smoothstep(0.1, 0.6, bw);`);
    };
    mat.customProgramCacheKey = () => 'volc:bird';
    const B = (this.birdN = 9);
    this.birds = new THREE.InstancedMesh(mg('volkan_kus'), mat, B);
    this.birds.frustumCulled = false;
    this.life.add(this.birds);
    this.flock = Array.from({ length: B }, (_, i) => ({ x: 0, y: 0, z: 0, R: 8 + (i % 4) * 4, w: (i % 2 ? 1 : -1) * (0.28 + (i % 3) * 0.07), ph: i * 2.3 }));
    this.flock.forEach((b) => this._spawnBird(b, 0, true));

    // Lav nehrinden sıçrayan damlalar ve yükselen korlar
    this._spat = 0;
    this._pop = { x: 0, y: 0, z: 0, count: 9, speed: 4.5, spread: [0.8, 0.7, 0.8], dir: [0, 1.5, 0], color: 0xff7a20, color2: 0xffc060, life: 1.0, size: 0.34, sizeEnd: 0.05, gravity: 9, drag: 0.6 };
    this._ember = { x: 0, y: 0, z: 0, count: 3, speed: 1.4, spread: [0.8, 0.4, 0.8], dir: [0.3, 1.3, 0], color: 0xff6a18, color2: 0xffa040, life: 4.5, size: 0.2, sizeEnd: 0.04, gravity: -0.5, drag: 0.2, jitter: 5 };
  }

  _spawnBird(b, camZ, initial) {
    const r = Math.random;
    b.x = (r() < 0.5 ? -1 : 1) * (18 + r() * 42);
    b.y = 11 + r() * 16;
    b.z = camZ - (initial ? 40 + r() * 240 : 200 + r() * 140);
  }

  updateLife(dt, t, view) {
    const cam = view.camera.position;

    // krater halesi nabız gibi atar
    for (let i = 0; i < this.farHalos.length; i++) {
      const k = 190 * (1 + Math.sin(t * 1.3 + i * 2) * 0.08 + Math.sin(t * 5.1 + i) * 0.03);
      this.farHalos[i].scale.set(k, k, 1);
    }

    for (let i = 0; i < this.birdN; i++) {
      const b = this.flock[i];
      b.z += 3 * dt;
      if (b.z > cam.z + 40) this._spawnBird(b, cam.z, false);
      const a = b.ph + t * b.w;
      const vx = -Math.sin(a) * b.w * b.R;
      const vz = Math.cos(a) * b.w * b.R + 3;
      this._v.set(b.x + Math.cos(a) * b.R, b.y + Math.sin(t * 0.6 + i) * 1.8, b.z + Math.sin(a) * b.R);
      this._e.set(-Math.cos(t * 0.6 + i) * 0.12, Math.atan2(vx, vz), Math.sign(b.w) * 0.3);
      this._m.compose(this._v, this._q.setFromEuler(this._e), this._s.setScalar(0.85 + (i % 3) * 0.18));
      this.birds.setMatrixAt(i, this._m);
    }
    this.birds.instanceMatrix.needsUpdate = true;

    this._spat -= dt;
    if (view.particles && this._spat <= 0) {
      this._spat = 0.28 + Math.random() * 0.3;
      const z = cam.z - 12 - Math.random() * 110;
      const rv = lavaRiver(Math.random() < 0.75 ? -33 : 80, z);
      const p = Math.random() < 0.6 ? this._pop : this._ember;
      p.x = rv.x + (Math.random() - 0.5) * rv.half * 1.3;
      p.y = GY - 0.4;
      p.z = z;
      view.particles.glow.emit(p);
    }
  }

  /**
   * Büyük Patlama: pusun içinden dev bir yanardağ belirir, gürler, parlamayla patlar;
   * kraterden lav fıskiyeleri yükselir, yamaçlardan lav akar, duman sütunu göğe tırmanır.
   */
  createSpectacle(view) {
    const root = new THREE.Group();
    root.name = 'spectacle:volcano';
    const side = Math.random() < 0.5 ? -1 : 1;
    root.position.set(side * 150, GY - 3, view.camera.position.z - 260);
    view.scene.add(root);

    const S = 0.62; // model yüksekliği 150 → 93 m
    const H = 142 * S; // en alçak ağız kenarı
    const RT = 14;
    const RB = 190 * S;
    const surfY = (r) => (r <= RT ? H - 8 : H * Math.max(0, 1 - ((r - RT) / (RB - RT)) ** 0.8) ** 1.55);
    const uTime = { value: 0 };
    const uHeat = { value: 0 }; // lavın yamaçtan inme oranı
    const uOp = { value: 0 };

    // dağ: sis dışı, saydamlıkla belirir; lav kolları kraterden aşağı uzar
    const mountainMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true });
    mountainMat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uVTime: uTime, uHeat, uOp });
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <project_vertex>', 'vObj = position;\n#include <project_vertex>');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform float uVTime; uniform float uHeat; uniform float uOp;\nvarying vec3 vObj;\n${NOISE_GLSL}\n${LAVA_GLSL}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
  if (vColor.r > 1.001) {
    float on = smoothstep(1.0 - uHeat, 1.0 - uHeat + 0.08, vObj.y / 150.0);
    diffuseColor.rgb = mix(vec3(0.05, 0.03, 0.04), vLava(vec2(vObj.x, -vObj.y * 1.6) * 0.16, 0.92, uVTime * 1.4) * 1.4, on);
  }
  diffuseColor.a = uOp;`);
    };
    mountainMat.customProgramCacheKey = () => 'volc:spectacle';
    const mountain = new THREE.Mesh(shadeFar(mg('volkan_yanardag'), FOG, 0.12, { base: 0.4, sun: [side * -0.5, 0.5, 0.35] }), mountainMat);
    mountain.scale.setScalar(S);
    mountain.rotation.y = side * -0.75; // alçak ağız ve ana lav kolu raya baksın
    root.add(mountain);

    const glowSprite = (color, y) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.glowTexture(), color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      s.position.set(0, y, 0);
      root.add(s);
      return s;
    };
    const halo = glowSprite(0xff6a2a, H + 4);
    const flash = glowSprite(0xffb070, H + 10);

    const plumeMat = smokeMaterial(uTime, { h: 190, r0: 12, r1: 62, drift: side * -40, speed: 0.06, alpha: 0.85, lo: 0x2a1e24, hi: 0x6a5660, glow: 1.6, far: true });
    const plume = new THREE.Mesh(smokeGeo(34), plumeMat);
    plume.position.y = H - 10;
    plume.frustumCulled = false;
    plume.renderOrder = 2;
    root.add(plume);

    // lav fıskiyesi: balistik damlalar, uçuş yönünde uzar
    const N = 170;
    const blobMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff7a22).multiplyScalar(2.6), fog: false });
    const blobs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), blobMat, N);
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
      bp[i * 3 + 1] = H - 4;
      bp[i * 3 + 2] = (r() - 0.5) * RT;
      bv[i * 3] = (r() - 0.5) * 30;
      bv[i * 3 + 1] = 34 + r() * 34;
      bv[i * 3 + 2] = (r() - 0.5) * 30;
      bs[i] = 0.5 + r() * r() * 1.9;
      alive[i] = 1;
    };

    const glowFx = { x: 0, y: 0, z: 0, count: 8, speed: 22, spread: [0.45, 0.35, 0.45], dir: [0, 1.4, 0], color: LAVA_HOT, color2: LAVA, life: 2.4, size: 2.6, sizeEnd: 0.4, gravity: 22, drag: 0.3 };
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
        uTime.value = t;
        // yanardağ trenle aynı yöne ama daha yavaş "kayar" → tren ona yavaşça yaklaşır
        root.position.z -= view.speed * 0.62 * dt;
        const fadeOut = 1 - smooth(T - 3, T, t);
        uOp.value = smooth(0, 2, t) * fadeOut;
        const erupting = t >= ERUPT && t < STOP;
        const heat = (0.4 + 0.6 * smooth(0.5, ERUPT, t)) * fadeOut;
        uHeat.value = 0.12 + 0.98 * smooth(ERUPT, ERUPT + 5, t);
        halo.material.opacity = 0.7 * heat;
        halo.scale.setScalar(90 + heat * 50 + Math.sin(t * 5) * 6);

        if (!roared && t >= ERUPT) {
          roared = true;
          view.bus?.emit('sfx', { id: 'roar' });
        }
        // patlama parlaması
        const ft = t - ERUPT;
        if (ft >= 0 && ft < 1.4) {
          flash.material.opacity = 0.6 * (1 - ft / 1.4) ** 1.5;
          flash.scale.setScalar(130 + ft * 240);
        } else flash.material.opacity = 0;
        plumeMat.uniforms.uFade.value = smooth(0.3, 3.5, t) * fadeOut;
        plume.scale.setScalar(0.45 + 0.55 * smooth(ERUPT - 1, 7, t));

        // lav damlaları
        let toLaunch = erupting ? Math.ceil(dt * 80) : 0;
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
          v.set(bv[i * 3], bv[i * 3 + 1], bv[i * 3 + 2]);
          const sp = v.length();
          q.setFromUnitVectors(UP, v.multiplyScalar(1 / (sp || 1)));
          v.set(bp[i * 3], bp[i * 3 + 1], bp[i * 3 + 2]);
          const s = alive[i] ? bs[i] : 0;
          s3.set(s * 0.8, s * (0.8 + sp * 0.03), s * 0.8);
          m.compose(v, q, s3);
          blobs.setMatrixAt(i, m);
        }
        blobs.instanceMatrix.needsUpdate = true;

        // parçacıklar (varsa)
        fxT -= dt;
        if (view.particles && fxT <= 0 && erupting) {
          fxT = 0.06;
          glowFx.x = root.position.x;
          glowFx.y = root.position.y + H;
          glowFx.z = root.position.z;
          view.particles.glow.emit(glowFx);
        }
        return t < T;
      },
      dispose() {
        view.scene.remove(root);
        root.traverse((o) => {
          o.geometry?.dispose();
          o.material?.dispose();
        });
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
