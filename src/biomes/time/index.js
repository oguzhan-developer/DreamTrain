// 9.11 ZAMAN VADİSİ — zamanın farklı hızlarda aktığı, altın saatinde bir sonbahar vadisi.
// Sahne Blender modelleriyle kurulur (tools/blender/zaman_agac.py, zaman_yapi.py, zaman_doga.py → public/models/zaman_*.glb):
// kızıl akçaağaçlar ve huşlar; rayın üstünde dişli çarklı taş köprü, saat kulesi, su değirmeni, çark harabesi, gömülü cep
// saati, güneş saati meydanı; ufukta ormanlı tepeler ve dev saat kadranı.
// Zaman: çarklar ve ibreler her yapıda başka hızda (kimi geriye) döner, kimi yaprak burgacı ve kaz sürüsü havada donmuştur,
// trenin kendi yankısı yan hattan geçer. Hepsi tek saatten (uFlow) beslenir: gösteride o saat durunca vadi de durur.
// Model yoksa (ör. testte) tür boş geometriyle kurulur.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';
import { hasModel } from '../../core/AssetManager.js';
import { glowVC, modelGeo, shadeFar } from '../modelGeo.js';
import { BIOMES } from '../../config/biomeConfig.js';
import { groundHeight } from '../../world/Ground.js';

const { part, merge, PRIM } = kit;
const TAU = Math.PI * 2;
const GY = -0.4; // zemin taban yüksekliği (biomeConfig.time.ground.y)
const FOG = BIOMES.time.palette.fogColor;
const SUN = new THREE.Vector3(...BIOMES.time.palette.sunDir).normalize();

// Blender paletiyle aynı adlar (tools/blender/zaman_ortak.py PAL); oyunda materyal yuvası → köşe rengi
const COL = {
  tas: 0xb79c72, tas_koyu: 0x8e775b, tas_acik: 0xd2b98e, arduvaz: 0x56606e, kiremit: 0x8d4a35, siva: 0xdccba8,
  ahsap: 0x7b5638, ahsap_koyu: 0x4b3424, pirinc: 0xc3913f, pirinc_koyu: 0x7d5a2c, bakir: 0x5f9482, kadran: 0xf1e6cb,
  murekkep: 0x2c2420, demir: 0x3d3d42,
  kabuk: 0x5c4636, hus_kabuk: 0xe6dfd0, yaprak_kizil: 0xb5301c, yaprak_turuncu: 0xdf6a1e, yaprak_altin: 0xf2a324, yaprak_koyu: 0x6e2114,
  yosun: 0x6d7738, ot: 0x96803e, ot_koyu: 0x6b6a35, kaya: 0x857d70, toprak: 0x6a4d35, balkabagi: 0xdd7a22,
  isik: 0xffc46b,
};
const mg = (name, o = {}) => modelGeo(name, COL, { mul: { isik: 2.6 }, ...o });
const LEAF_TINT = [0xffffff, 0xfff2d8, 0xffe0c8, 0xf4e6d0, 0xffd8c0];
const AUTUMN = [0xb5301c, 0xdf6a1e, 0xf2a324, 0xc8481c, 0xe88a22];

/** Zemin yüksekliği; d = ray boyunca mesafe (dünya z = -d). */
const gy = (x, d) => groundHeight(BIOMES.time.ground, x, -d);
/** Geniş tabanlı yapı için taban: çevredeki noktaların ortalaması ile en alçağı arasında. */
function seat(x, d, r) {
  const h = [gy(x, d), gy(x + r, d), gy(x - r, d), gy(x, d + r), gy(x, d - r)];
  return (h.reduce((a, b) => a + b, 0) / h.length) * 0.6 + Math.min(...h) * 0.4;
}
/** Ön yüzü (+Z) raya ve gelen trene çeviren açı. */
const faceTrack = (x, jitter = 0) => (x > 0 ? -1 : 1) * (Math.PI / 2 - 0.55) + jitter;

// ------------------------------------------------------------------ malzemeler
/** Taş, ahşap, pirinç: altın saatte kenarlar sıcak parlar, gölgede kalan yüz seçilir. */
const stoneMat = (opts = {}, rim = 0.32, fill = 0.16) => glowVC(kit.vcStandard({ roughness: 0.82, metalness: 0, ...opts }), { rim, rimColor: 0xffc48a, fill });

/** Mevcut eklentiyi koruyarak gölgelendiriciye ek yapar. */
function extend(mat, key, fn) {
  const own = Object.hasOwn(mat, 'onBeforeCompile') ? mat.onBeforeCompile : null;
  const ownKey = own ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (shader, renderer) => {
    own?.call(mat, shader, renderer);
    fn(shader);
  };
  mat.customProgramCacheKey = () => `${ownKey}|${key}`;
  return mat;
}

/** Yaprak ve ot: iki yüzde de kümenin yumuşak normali kullanılır, güneşe karşı bakınca yaprağın içinden ışık süzülür. */
function leafMat(opts = {}, fill = 0.26) {
  const mat = glowVC(kit.vcStandard({ roughness: 0.8, metalness: 0, side: THREE.DoubleSide, ...opts }), { rim: 0.12, rimColor: 0xffc48a, fill });
  return extend(mat, 'leaf', (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float lfSun = pow(clamp(dot(-normalize(vViewPosition), normalize((viewMatrix * vec4(${SUN.toArray().map((v) => v.toFixed(4)).join(', ')}, 0.0)).xyz)), 0.0, 1.0), 3.0);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.74, 0.42) * lfSun * 0.85 * smoothstep(0.12, 0.3, diffuseColor.r);`);
  });
}

const SPIN_PARS = `
attribute vec4 aSpin; attribute vec3 aAxis; uniform float uFlow;
vec3 spinAround(vec3 v) {
  float k = 1.0;
#ifdef USE_INSTANCING
  float q = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
  k = q < 0.22 ? -1.0 : (q < 0.45 ? 0.3 : (q > 0.85 ? 2.2 : 1.0)); // her yapıda zaman başka akar
#endif
  float a = aSpin.w * uFlow * k; float c = cos(a); float s = sin(a);
  return v * c + cross(aAxis, v) * s + aAxis * dot(aAxis, v) * (1.0 - c);
}`;
/** Çark ve ibreleri kendi ekseninde döndürür (aSpin: merkez + hız, aAxis: eksen). bare: BiomeBase.patch uygulanmayan mesh. */
function spinning(mat, uFlow, bare = false) {
  return extend(mat, bare ? 'spinBare' : 'spin', (shader) => {
    shader.uniforms.uFlow = uFlow;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${SPIN_PARS}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  if (aSpin.w != 0.0) objectNormal = spinAround(objectNormal);')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  if (aSpin.w != 0.0) {
    vec3 spC = aSpin.xyz${bare ? '' : ' * rv - vec3(0.0, (1.0 - rv) * 3.0, 0.0)'};
    transformed = spC + spinAround(transformed - spC);
  }`);
  });
}

// ------------------------------------------------------------------ dönen parçalar
/** Geometriye dönme bilgisi yazar. */
function spinAttr(geo, c = [0, 0, 0], rate = 0, axis = [0, 0, 1]) {
  const n = geo.attributes.position?.count;
  if (!n) return null;
  const a = new Float32Array(n * 4);
  const b = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a.set([c[0], c[1], c[2], rate], i * 4);
    b.set(axis, i * 3);
  }
  geo.setAttribute('aSpin', new THREE.BufferAttribute(a, 4));
  geo.setAttribute('aAxis', new THREE.BufferAttribute(b, 3));
  return geo;
}

/**
 * Dönen parça: çerçeve f = { p, yaw, pitch, roll } içinde (x sağ, y yukarı, z yüzden dışarı) at noktasına R ölçekle konur.
 * rate: rad/s (+ saat yönünün tersi), a: başlangıç açısı.
 */
function rotor(model, f, at, R, rate, a = 0) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-(f.pitch || 0), f.yaw || 0, f.roll || 0, 'YXZ'));
  const p = new THREE.Vector3(...at).applyQuaternion(q).add(new THREE.Vector3(...f.p));
  const g = mg(model);
  if (!g.attributes.position) return null;
  const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  g.applyMatrix4(new THREE.Matrix4().compose(p, q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a)), new THREE.Vector3(R, R, R)));
  return spinAttr(g, p.toArray(), rate, axis.toArray());
}

/** Akrep ve yelkovan; h, m: başlangıç saati. rate: yelkovan hızı (- saat yönü). */
const hands = (f, R, rate, h, m) => [
  rotor('zaman_akrep', f, [0, 0, 0.115 * R], R, rate / 12, -((h + m / 60) / 12) * TAU),
  rotor('zaman_yelkovan', f, [0, 0, 0.15 * R], R, rate, -(m / 60) * TAU),
];

/** Birbirine geçen çark çifti: B, A'dan th yönünde; dişler kavuşacak biçimde açılandırılır (A 24, B 12 diş, RB = RA / 2). */
function gearPair(f, a, RA, th, rate, z, lite = false) {
  const RB = RA / 2;
  const half = (Math.PI * RA) / 24; // yarım diş adımı
  const b = [a[0] + Math.cos(th) * (RA + RB), a[1] + Math.sin(th) * (RA + RB)];
  return [
    rotor(lite ? 'zaman_cark_yalin' : 'zaman_cark', f, [a[0], a[1], z], RA, rate),
    rotor('zaman_cark_kucuk', f, [b[0], b[1], z], RB, -rate * 2, th + Math.PI - (-RA * th + half) / RB),
  ];
}

/** Gövde + dönen parçalar tek geometride (tek çizim çağrısı). */
function machine(body, rotors) {
  const parts = [spinAttr(mg(body)), ...rotors()].filter(Boolean);
  return hasModel(body) ? merge(parts) : new THREE.BufferGeometry();
}

// Dönen parçaların yeri tools/blender/zaman_yapi.py ile aynı olmalı (Blender (x, y, z) → oyun (x, z, -y))
const MACHINES = {
  kopru: () => machine('zaman_kopru', () => [0, Math.PI].flatMap((yaw, i) => [
    ...hands({ p: [0, 20.35, i ? -1.96 : 1.96], yaw }, 2.05, -0.5, 10, 9),
    ...[-1, 1].map((s) => rotor('zaman_cark_yalin', { p: [0, 0, 0], yaw }, [s * 13.1, 11.7, 2.92], 2.25, s * (i ? -0.32 : 0.32), 0.1)),
  ])),
  kule: () => {
    const f = { p: [0.1, 8.5, 3.44], pitch: 0.04 };
    return machine('zaman_kule', () => [
      ...[0, Math.PI / 2, -Math.PI / 2].flatMap((yaw) => hands({ p: [Math.sin(yaw) * 3.62, 19.6, Math.cos(yaw) * 3.62], yaw }, 2.25, -0.45, 4, 38)),
      ...gearPair(f, [-0.62, -0.2], 1.35, 0.45, 0.4, 0.3),
    ]);
  },
  degirmen: () => machine('zaman_degirmen', () => [rotor('zaman_degirmen_cark', { p: [3.1, 3.35, 4.75] }, [0, 0, 0], 1, 0.55)]),
  carklar: () => machine('zaman_carklar', () => gearPair({ p: [0, 0, 1.75] }, [-2.2, 3.4], 4.6, 0.4288, 0.16, 0)),
  saat: () => {
    const f = { p: [0, 3.3, 0], pitch: 0.38, roll: 0.24 };
    const R = 4.6;
    return machine('zaman_saat', () => [...hands(f, R, -0.35, 7, 22), ...gearPair(f, [-0.43 * R, -0.43 * R], 0.2 * R, Math.PI / 4, 0.7, 0.1 * R)]);
  },
  meydan: () => machine('zaman_meydan', () => []),
};
/** Büyük yapılar: taban yarıçapı, raydan uzaklık aralığı, ölçek aralığı. */
const MARKS = {
  kopru: { r: 21, x: null, s: [1, 1] },
  kule: { r: 9, x: [27, 46], s: [0.95, 1.15] },
  degirmen: { r: 13, x: [28, 40], s: [0.95, 1.1] },
  carklar: { r: 12, x: [21, 30], s: [1.0, 1.2] },
  saat: { r: 10, x: [21, 28], s: [1.05, 1.3] },
  meydan: { r: 11, x: [21, 28], s: [1.0, 1.15] },
};
const ORDER = ['kopru', 'kule', 'saat', 'degirmen', 'carklar', 'meydan', 'kopru', 'kule', 'degirmen', null];

// ------------------------------------------------------------------ su (değirmen göleti ve oluğu)
/** Gölet yarım elipsi, oluktaki su ve çarka dökülen perde (renk.r = 1: akan su). */
function millWater() {
  if (!hasModel('zaman_degirmen')) return new THREE.BufferGeometry();
  const paint = (g, r) => {
    const n = g.index ? g.toNonIndexed() : g;
    n.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n.attributes.position.count * 3).fill(r), 3));
    return n;
  };
  const s = new THREE.Shape();
  for (let i = 0; i <= 28; i++) {
    const a = Math.PI + (Math.PI * i) / 28;
    s[i ? 'lineTo' : 'moveTo'](3.7 + 7.2 * Math.cos(a), -3.35 + 5.4 * Math.sin(a) * (i % 28 ? 1 : 0));
  }
  const pond = new THREE.ShapeGeometry(s);
  pond.rotateX(-Math.PI / 2);
  pond.translate(0, 0.2, 0);
  const flume = new THREE.PlaneGeometry(9.2, 1.1);
  flume.rotateX(-Math.PI / 2);
  flume.translate(7.6, 7.36, 4.75);
  const fall = new THREE.PlaneGeometry(0.9, 1, 1, 6); // oluğun ağzından çarkın sırtına kavisle iner
  const p = fall.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = 0.5 - p.getY(i);
    p.setXYZ(i, 3.0 - 2.6 * v, 7.36 - 1.5 * v * v, 4.75 + p.getX(i));
  }
  fall.computeVertexNormals();
  return merge([paint(pond, 0), paint(flume, 1), paint(fall, 1)]);
}

function waterMat(uFlow) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0, side: THREE.DoubleSide });
  return extend(mat, 'water', (shader) => {
    shader.uniforms.uFlow = uFlow;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLoc = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFlow; varying vec3 vLoc;')
      .replace('#include <color_fragment>', `
  float wRun = vColor.r;
  float wD = length(vLoc.xz - vec2(1.0, 5.4));
  float wRip = sin(wD * 5.0 - uFlow * 3.0) * exp(-wD * 0.35) + 0.5 * sin(vLoc.x * 2.3 + vLoc.z * 3.1 + uFlow * 0.6);
  float wStr = smoothstep(0.35, 0.95, sin(vLoc.z * 21.0 + sin(vLoc.x * 1.7 + uFlow * 2.0) * 1.4) * 0.5 + 0.5);
  float wF = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.0);
  vec3 wPond = mix(vec3(0.035, 0.075, 0.07), vec3(0.85, 0.52, 0.30), clamp(wF * 0.75 + wRip * 0.05, 0.0, 1.0));
  vec3 wCol = mix(wPond, mix(vec3(0.16, 0.26, 0.27), vec3(0.9, 0.86, 0.78), wStr), wRun);
  diffuseColor.rgb = wCol * 0.35;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += wCol * 0.5;');
  });
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

/** Kendi materyaline sahip (opaklığı canlandırılabilir) ışıma sprite'ı. */
function ownHalo(color, size, opacity = 0) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.glowTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.set(size, size, 1);
  return s;
}

/** Dişli çark parçaları (yüzü +Z yönünde). Yolcu, engel ve mikro biyomlar kullanır. */
function gearParts(R, teeth, thick, color, at = [0, 0, 0], rot = [0, 0, 0]) {
  const parts = [];
  const g = new THREE.Group();
  g.position.set(at[0], at[1], at[2]);
  g.rotation.set(rot[0], rot[1], rot[2]);
  g.updateMatrix();
  const add = (geo, col, t) => {
    const p = part(geo, col, t);
    p.applyMatrix4(g.matrix);
    parts.push(p);
  };
  add(PRIM.cylLow, color, { r: [Math.PI / 2, 0, 0], s: [R * 2, thick, R * 2] });
  add(PRIM.cylLow, 0x5a3a1a, { r: [Math.PI / 2, 0, 0], s: [R * 0.5, thick * 1.4, R * 0.5] });
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU;
    add(PRIM.box, color, { p: [Math.cos(a) * R, Math.sin(a) * R, 0], r: [0, 0, a], s: [R * 0.32, R * 0.22, thick] });
  }
  return parts;
}

/** Saat kadranı parçaları (yüz +Z yönünde). h/m: akrep/yelkovan açısı (saat yönünde, radyan). */
function clockFaceParts(R, at = [0, 0, 0], { face = 0xf6ead0, rim = 0xb8862e, tick = 0x2a1a10, hands = true, h = 5.2, m = 0.35 } = {}) {
  const [x, y, z] = at;
  const disc = new THREE.CylinderGeometry(0.5, 0.5, 1, 28);
  const parts = [
    part(disc, rim, { p: [x, y, z - 0.12], r: [Math.PI / 2, 0, 0], s: [R * 2.25, 0.3, R * 2.25] }),
    part(disc, face, { p: [x, y, z], r: [Math.PI / 2, 0, 0], s: [R * 2, 0.2, R * 2] }),
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const big = i % 3 === 0;
    parts.push(part(PRIM.box, tick, { p: [x + Math.sin(a) * R * 0.8, y + Math.cos(a) * R * 0.8, z + 0.12], r: [0, 0, -a], s: [R * (big ? 0.09 : 0.05), R * (big ? 0.24 : 0.14), 0.06] }));
  }
  if (hands) {
    const hl = R * 0.5;
    const ml = R * 0.75;
    parts.push(part(PRIM.box, tick, { p: [x + Math.sin(h) * hl * 0.5, y + Math.cos(h) * hl * 0.5, z + 0.16], r: [0, 0, -h], s: [R * 0.08, hl, 0.06] }));
    parts.push(part(PRIM.box, tick, { p: [x + Math.sin(m) * ml * 0.5, y + Math.cos(m) * ml * 0.5, z + 0.2], r: [0, 0, -m], s: [R * 0.05, ml, 0.06] }));
    parts.push(part(PRIM.sphereLow, rim, { p: [x, y, z + 0.22], s: R * 0.14 }));
  }
  disc.dispose();
  return parts;
}

/** Döndürülebilir saat ibresi geometrisi: pivot orijinde, ibre +Y boyunca uzanır. */
function handGeometry(w, len, d = 0.2) {
  const g = new THREE.BoxGeometry(w, len, d);
  g.translate(0, len * 0.42, 0);
  return g;
}

/** Trenin yankısı: oyunun kendi lokomotif ve vagon modellerinden, kenarları parlayan hayalet. */
function echoGeometry() {
  if (!hasModel('loko_govde') || !hasModel('dis_vagon')) return new THREE.BufferGeometry();
  const white = (name, z) => modelGeo(name, {}, { lod: 2, t: { p: [0, 0, z] } });
  return merge([white('loko_govde', 0), white('dis_vagon', 13), white('dis_vagon', 26)]);
}
function echoMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uA: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vP; void main() { vN = normalMatrix * normal; vec4 mv = modelViewMatrix * vec4(position, 1.0); vP = mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uA; varying vec3 vN; varying vec3 vP;
void main() {
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vP))), 1.6);
  float fade = exp(-pow(length(vP) * 0.0062, 2.0));
  gl_FragColor = vec4(mix(vec3(1.0, 0.56, 0.20), vec3(1.0, 0.86, 0.58), f), (0.03 + 0.5 * f) * uA * fade);
}`,
  });
}

export default class TimeBiome extends BiomeVisual {
  static id = 'time';

  /** Chunk başına en çok bir büyük yapı; hepsi aynı kararı okur, son ikisi yinelenmez. */
  landmark(c) {
    if (this._mark?.start === c.start) return this._mark;
    const recent = (this._recent ||= []);
    const pool = ORDER.filter((w) => !recent.includes(w));
    const what = c.rng.pick(pool);
    recent.push(what);
    if (recent.length > 2) recent.shift();
    const k = MARKS[what];
    const side = c.side();
    const scale = k ? c.rng.range(k.s[0], k.s[1]) : 1;
    const rotY = k?.x ? faceTrack(side, c.rng.range(-0.2, 0.2)) : 0;
    // hiçbir köşesi ray koridoruna girmeyecek kadar uzağa (ör. cep saatinin açık kapağı)
    const x = k?.x ? side * Math.max(c.rng.range(k.x[0], k.x[1]), 9.6 + this.reach(what, side, rotY) * scale) : 0;
    const d = c.start + c.len * c.rng.range(0.35, 0.65);
    this._mark = {
      start: c.start, what, x, d, r: k?.r ?? 0,
      y: k ? (x ? seat(x, d, k.r * 0.6) : (seat(18, d, 3) + seat(-18, d, 3)) / 2) + (what === 'meydan' ? 0.2 : 0) : 0,
      rotY,
      scale,
    };
    return this._mark;
  }

  /** Yapının merkezinden raya doğru en uzak köşesi (birim ölçekte, dönüşü hesaba katarak). */
  reach(what, side, rotY) {
    const p = this.bodies[what]?.attributes.position;
    if (!p) return 0;
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    let m = 0;
    for (let i = 0; i < p.count; i += 2) m = Math.max(m, -side * (p.getX(i) * cos + p.getZ(i) * sin));
    return m;
  }

  /** (x, d) çevresindeki r yarıçaplı nesne büyük yapıya değmiyor ve onu raydan bakana örtmüyor mu? */
  free(c, x, d, r) {
    const m = this.landmark(c);
    if (!m.what) return true;
    if (m.what === 'kopru') return Math.abs(d - m.d) > r + 7 || Math.abs(x) > 24 + r;
    if (Math.hypot(x - m.x, d - m.d) < r + m.r * m.scale) return false;
    return !(x * m.x > 0 && Math.abs(x) < Math.abs(m.x) && Math.abs(d - m.d) < r * 0.6 + m.r);
  }

  buildProps() {
    this.uFlow = { value: 0 };
    this.flow = 0;
    this.bodies = {};

    // 1) Büyük yapılar (chunk başına en çok biri)
    for (const [name, make] of Object.entries(MACHINES)) {
      this.addKind({
        name,
        geometry: (this.bodies[name] = make()),
        material: spinning(stoneMat({ side: THREE.DoubleSide }), this.uFlow),
        perChunk: 1,
        place: (c) => {
          const m = this.landmark(c);
          if (m.what === name) c.add(m.x, m.y, m.d, { rotY: m.rotY, scale: m.scale });
        },
      });
    }
    this.addKind({
      name: 'millWater',
      geometry: millWater(),
      material: waterMat(this.uFlow),
      perChunk: 1,
      place: (c) => {
        const m = this.landmark(c);
        if (m.what === 'degirmen') c.add(m.x, m.y, m.d, { rotY: m.rotY, scale: m.scale });
      },
    });

    // 2) Ağaçlar: yakında yaprak yaprak, uzakta aynı iskeletin sade sürümü; küçük korular hâlinde
    const trees = [
      // ad, model, adet, x aralığı, taç yarıçapı, ölçek
      ['mapleA', 'zaman_akcaagac_a', 1, 15, 27, 6.2, 0.85, 1.15],
      ['mapleB', 'zaman_akcaagac_b', 1, 15, 28, 5.4, 0.85, 1.2],
      ['birch', 'zaman_hus', 1, 13, 24, 3.6, 0.85, 1.15],
      ['mapleMidA', 'zaman_akcaagac_a_orta', 2, 29, 60, 6.2, 0.9, 1.45],
      ['mapleMidB', 'zaman_akcaagac_b_orta', 2, 27, 60, 5.4, 0.9, 1.4],
      ['birchMid', 'zaman_hus_orta', 3, 22, 58, 3.6, 0.9, 1.4],
      ['mapleFar', 'zaman_akcaagac_uzak', 6, 58, 130, 6.2, 1.0, 1.8],
      ['birchFar', 'zaman_hus_uzak', 4, 56, 125, 3.6, 1.0, 1.7],
    ];
    for (const [name, model, n, x0, x1, r, s0, s1] of trees) {
      this.addKind({
        name,
        geometry: mg(model),
        material: leafMat(),
        perChunk: n,
        sway: 0.1,
        colors: true,
        place: (c) => {
          for (let i = 0; i < n; i++) {
            for (let k = 0; k < 5; k++) {
              const x = c.sideX(x0, x1);
              const d = c.d();
              const s = c.rng.range(s0, s1);
              if (Math.abs(x) - r * s < 8.8 || !this.free(c, x, d, r * s * 0.8)) continue;
              c.add(x, gy(x, d) - 0.05, d, { rotY: c.rng.range(0, TAU), scale: s, sy: s * c.rng.range(0.92, 1.12), color: c.rng.pick(LEAF_TINT) });
              break;
            }
          }
        },
      });
    }

    // 3) Kuru taş duvarlar: raya koşut, kimi fenerli
    this.addKind({
      name: 'walls',
      geometry: mg('zaman_duvar'),
      material: stoneMat({ side: THREE.DoubleSide }),
      perChunk: 3,
      place: (c) => {
        const side = c.side();
        const x = side * c.rng.range(10.6, 14);
        const d0 = c.start + c.rng.range(6, c.len - 26);
        const n = c.rng.int(1, 3);
        for (let i = 0; i < n; i++) {
          const d = d0 + i * 9.2;
          if (this.free(c, x, d, 3)) c.add(x, gy(x, d) - 0.05, d, { rotY: (side > 0 ? -1 : 1) * Math.PI / 2 + c.rng.range(-0.05, 0.05) });
        }
      },
    });

    // 4) Yaprak yığınları, kayalar, kuru otlar
    const scatter = (name, model, n, x0, x1, bias, s0, s1, r, material) =>
      this.addKind({
        name,
        geometry: mg(model),
        material,
        perChunk: n,
        colors: true,
        sway: name === 'grass' ? 0.9 : 0,
        place: (c) => {
          for (let i = 0; i < n; i++) {
            const x = c.side() * (x0 + c.rng.next() ** bias * (x1 - x0));
            const d = c.d();
            if (!this.free(c, x, d, -2)) continue;
            c.add(x, gy(x, d) - 0.04, d, { rotY: c.rng.range(0, TAU), scale: Math.min(c.rng.range(s0, s1), (Math.abs(x) - 8.6) / r), color: c.rng.pick(LEAF_TINT) });
          }
        },
      });
    scatter('heaps', 'zaman_yigin', 6, 10.6, 40, 1.5, 0.8, 1.7, 1.4, leafMat({}, 0.16));
    scatter('bushes', 'zaman_cali', 6, 11.5, 50, 1.3, 0.8, 1.6, 1.8, leafMat({}, 0.18));
    scatter('rocks', 'zaman_kaya', 4, 12, 70, 1.3, 0.6, 1.7, 1.9, leafMat({}, 0.24));
    scatter('grass', 'zaman_ot', 34, 9.6, 46, 1.7, 0.8, 1.6, 0.6, leafMat({}, 0.05));

    // 5) Zamanda donmuş yaprak burgaçları: rüzgâr durmuş, yapraklar havada asılı
    this.addKind({
      name: 'frozenLeaves',
      geometry: mg('zaman_yaprak'),
      material: leafMat({}, 0.4),
      perChunk: 70,
      colors: true,
      place: (c) => {
        for (let k = 0; k < 2; k++) {
          const cx = c.sideX(14, 26);
          const cd = c.d();
          if (!this.free(c, cx, cd, 3)) continue;
          const y0 = gy(cx, cd);
          const a0 = c.rng.range(0, TAU);
          const dir = c.side();
          for (let i = 0; i < 35; i++) { // yerden kalkıp açılan sarmal
            const t = i / 34;
            const a = a0 + dir * t * 8.5;
            const rr = 0.5 + 3.6 * t ** 1.3 + c.rng.range(-0.35, 0.35);
            const x = cx + Math.cos(a) * rr;
            if (Math.abs(x) < 9.4) continue;
            c.add(x, y0 + 0.3 + 7.5 * t ** 0.85 + c.rng.range(-0.3, 0.3), cd + Math.sin(a) * rr, { rotX: c.rng.range(-1.2, 1.2), rotY: c.rng.range(0, TAU), rotZ: c.rng.range(0, TAU), scale: c.rng.range(0.34, 0.62), color: c.rng.pick(AUTUMN) });
          }
        }
      },
    });
  }

  buildFar() {
    const rnd = Math.random;
    const light = { base: 0.5, sun: [0.55, 0.6, 0.35] };
    const basic = () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    this.bigHands = [];
    // Alçak güneşin sis içindeki sıcak halesi
    const glow = kit.halo(0xffb870, 420, 0.22);
    glow.position.copy(SUN).multiplyScalar(940);
    this.addFar(glow, { parallax: 0, wrap: false });
    // Ormanlı tepe sıraları: ikisi ileride ray boyunca kayar, ikisi yanlarda ufku kapatır
    if (hasModel('zaman_tepe')) {
      const mat = basic();
      for (let i = 0; i < 4; i++) {
        const wide = i > 1;
        const m = new THREE.Mesh(shadeFar(mg('zaman_tepe'), FOG, wide ? 0.5 : 0.36, light), mat);
        const side = i % 2 ? 1 : -1;
        if (wide) m.position.set(side * 520, -6, -130);
        else m.position.set(side * (255 + rnd() * 30), -3, -480 - i * 190);
        m.rotation.y = -side * (wide ? 1.3 : 0.5);
        m.scale.set(wide ? 1.75 : 1, wide ? 1.35 : 1, wide ? 1.2 : 1.1);
        this.addFar(m, wide ? { parallax: 0, wrap: false } : { parallax: 0.03, zMin: -900, zMax: -400 });
      }
    }
    // Dev saat kadranı: güneşin karşısında, tepelerin ardından yükselir
    if (hasModel('zaman_dev_kadran')) {
      const g = new THREE.Group();
      const mat = Object.assign(basic(), { side: THREE.DoubleSide });
      g.add(new THREE.Mesh(shadeFar(mg('zaman_dev_kadran'), FOG, 0.5, light), mat));
      for (const [name, z] of [['zaman_akrep', 3.2], ['zaman_yelkovan', 4.6]]) {
        const h = new THREE.Mesh(shadeFar(mg(name, { colors: { murekkep: 0x7d5a2c } }), FOG, 0.42, light), mat);
        h.scale.setScalar(62);
        h.position.z = z;
        g.add(h);
        this.bigHands.push(h);
      }
      g.position.set(-190, 52, -620);
      g.rotation.y = 0.28;
      this.addFar(g, { parallax: 0.008, zMin: -760, zMax: -520 });
    }
  }

  buildLife() {
    // Yaprak savruntuları: her küme kendi zaman hızında (biri tersine akar — yapraklar yükselir)
    this.leafN = 112;
    this.leaves = new THREE.InstancedMesh(mg('zaman_yaprak'), leafMat({}, 0.4), this.leafN);
    this.leaves.frustumCulled = false;
    this.leaves.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.leafN; i++) this.leaves.setColorAt(i, _c.set(AUTUMN[i % AUTUMN.length]));
    this.life.add(this.leaves);
    this.leafAng = new Float32Array(this.leafN);
    this.leafRad = new Float32Array(this.leafN);
    this.leafPh = new Float32Array(this.leafN);
    this.leafSpin = new Float32Array(this.leafN);
    for (let i = 0; i < this.leafN; i++) {
      this.leafAng[i] = Math.random() * TAU;
      this.leafRad[i] = 0.6 + Math.random() * 3.6;
      this.leafPh[i] = Math.random();
      this.leafSpin[i] = (0.4 + Math.random() * 0.9) * (Math.random() < 0.5 ? -1 : 1);
    }
    const RATES = [1, 0.3, 1.7, -0.6];
    this.flurries = Array.from({ length: 4 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (13 + i * 4), z: -60 - i * 70, h: 9 + Math.random() * 5, time: Math.random() * 10, rate: RATES[i] }));
    this.flurryRates = RATES;
    this.timeFlow = 1; // gösteride zaman durur
    this.timeTarget = 1;

    // Yaban kazları: ilk sürü uçar, ikincisi gökte donmuş kalmıştır (kanatlar kıpırdamaz)
    this.gooseN = 9;
    const goose = extend(stoneMat({ side: THREE.DoubleSide }, 0.25, 0.25), 'goose', (shader) => {
      shader.uniforms.uFlow = this.uFlow;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uFlow;').replace('#include <begin_vertex>', `#include <begin_vertex>
  float gId = float(gl_InstanceID);
  float gT = gId < ${this.gooseN}.0 ? uFlow * 6.5 : 0.0;
  float gX = abs(position.x);
  transformed.y += sin(gT + gId * 0.9 - gX * 0.7) * gX * gX * 0.34;`);
    });
    this.geese = new THREE.InstancedMesh(mg('zaman_kaz'), goose, this.gooseN * 2);
    this.geese.frustumCulled = false;
    this.life.add(this.geese);
    this.flocks = [{ x: -40, y: 30, z: -180, yaw: 0.5, v: 7 }, { x: 34, y: 22, z: -150, yaw: -0.7, v: 0 }];

    // Trenin yankısı: önceki geçişin yarı saydam kopyaları
    const echo = echoGeometry();
    this.ghosts = [];
    for (let k = 0; k < 2; k++) {
      const g = new THREE.Mesh(echo, echoMaterial());
      g.renderOrder = 3;
      if (!k) { // öndeki yankının iç yüzleri görünmesin: önce yalnız derinliği yazılır
        const depth = new THREE.Mesh(echo, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }));
        depth.frustumCulled = false;
        depth.renderOrder = 2;
        g.add(depth);
      }
      g.frustumCulled = false;
      g.visible = false;
      this.ghosts.push(g);
      this.life.add(g);
    }
  }

  updateLife(dt, t, view) {
    const camZ = view.camera.position.z;
    const revealZ = this.uRevealZ.value - 20;
    // zaman akışı (gösteri sırasında donar)
    this.timeFlow += (this.timeTarget - this.timeFlow) * Math.min(1, dt * 3);
    const flow = this.timeFlow;
    this.flow += dt * flow;
    this.uFlow.value = this.flow;
    if (this.bigHands.length) {
      this.bigHands[1].rotation.z = -this.flow * 0.12 - 1.1;
      this.bigHands[0].rotation.z = -this.flow * 0.01 + 1.0;
    }

    // yaprak savruntuları
    let k = 0;
    const per = this.leafN / this.flurries.length;
    for (let f = 0; f < this.flurries.length; f++) {
      const fl = this.flurries[f];
      fl.time += dt * fl.rate * flow;
      if (fl.z > camZ + 25) {
        fl.z = camZ - 140 - Math.random() * 200;
        fl.x = (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 14);
        fl.h = 8 + Math.random() * 6;
        fl.rate = this.flurryRates[(Math.random() * this.flurryRates.length) | 0];
      }
      const hidden = fl.z < revealZ;
      for (let j = 0; j < per; j++, k++) {
        const ft = fl.time;
        let ph = (this.leafPh[k] + ft * 0.09) % 1;
        if (ph < 0) ph += 1;
        const a = this.leafAng[k] + ft * this.leafSpin[k];
        const rr = this.leafRad[k] * (0.6 + ph * 0.6);
        _p.set(fl.x + Math.cos(a) * rr, GY + 0.3 + fl.h * (1 - ph), fl.z + Math.sin(a) * rr);
        _e.set(ft * 1.7 + k, ft * 1.1 + k * 0.3, Math.sin(ft * 2 + k) * 0.9);
        _m.compose(_p, _q.setFromEuler(_e), _s.setScalar(hidden ? 0 : 0.42 + (k % 5) * 0.05));
        this.leaves.setMatrixAt(k, _m);
      }
    }
    this.leaves.instanceMatrix.needsUpdate = true;

    // yaban kazları: V düzeni
    k = 0;
    for (const f of this.flocks) {
      f.x += Math.sin(f.yaw) * f.v * dt * flow;
      f.z += Math.cos(f.yaw) * f.v * dt * flow;
      if (f.z > camZ + 40 || Math.abs(f.x) > 150) {
        const side = Math.random() < 0.5 ? -1 : 1;
        f.x = side * (f.v ? 60 + Math.random() * 40 : 24 + Math.random() * 30);
        f.z = camZ - 230 - Math.random() * 120;
        f.y = 20 + Math.random() * 16;
        f.yaw = -side * (0.6 + Math.random() * 0.6);
      }
      const hidden = f.z < revealZ;
      for (let i = 0; i < this.gooseN; i++, k++) {
        const row = (i + 1) >> 1;
        const lat = (i % 2 ? 1 : -1) * row * 2.3;
        const back = -row * 2.0 - (i % 3) * 0.25;
        _p.set(f.x + Math.cos(f.yaw) * lat + Math.sin(f.yaw) * back, f.y + Math.sin(i * 1.7 + (f.v ? this.flow * 0.9 : 0)) * 0.35, f.z - Math.sin(f.yaw) * lat + Math.cos(f.yaw) * back);
        _m.compose(_p, _q.setFromEuler(_e.set(0, f.yaw, 0)), _s.setScalar(hidden ? 0 : 1.35));
        this.geese.setMatrixAt(k, _m);
      }
    }
    this.geese.instanceMatrix.needsUpdate = true;

    // trenin yankısı: 20 sn'lik döngü, her döngüde taraf değiştirir; ardındaki kopyalar gecikir ve söner
    const cycle = 20;
    const u = (t % cycle) / cycle;
    const side = Math.floor(t / cycle) % 2 ? 1 : -1;
    const env = Math.min(smooth01(u / 0.15), smooth01((1 - u) / 0.2));
    for (let e = 0; e < this.ghosts.length; e++) {
      const g = this.ghosts[e];
      const z = camZ - 62 - Math.sin((t - e * 0.5) * 0.42) * 30 + e * 9;
      g.position.set(side * 21, 0.1, z);
      g.material.uniforms.uA.value = env * [0.95, 0.35][e];
      g.visible = env > 0.01 && z > revealZ;
    }
  }

  /** Dev saat kulesi çalar: ibreler hızlanıp 12'de durur, altın zaman dalgaları yayılır, vadideki her şey bir an donar. */
  createSpectacle(view) {
    const biome = this;
    const side = Math.random() < 0.5 ? -1 : 1;
    const SIZE = 2.1; // ≈75 m
    const FACE = 19.6 * SIZE;
    const uSpin = { value: 0 };
    const geo = MACHINES.kule();
    const mat = spinning(stoneMat({ side: THREE.DoubleSide }), uSpin, true);
    const tower = new THREE.Group();
    const body = new THREE.Mesh(geo, mat);
    body.frustumCulled = false;
    body.scale.setScalar(SIZE);
    tower.add(body);
    tower.position.set(side * 46, GY, view.camera.position.z - 210);
    tower.rotation.y = -side * 0.5;
    const faceHalo = ownHalo(0xffd890, 26, 0);
    faceHalo.position.set(0, FACE, 4.6 * SIZE);
    tower.add(faceHalo);
    view.scene.add(tower);

    // altın dalgalar: yerde halka + yarı saydam dikey duvar
    const ringGeo = new THREE.RingGeometry(0.975, 1, 128);
    const wallGeo = new THREE.CylinderGeometry(1, 1, 1, 96, 1, true);
    wallGeo.translate(0, 0.5, 0);
    const ripples = [];
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffd070, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      ring.rotation.x = -Math.PI / 2;
      const wall = new THREE.Mesh(wallGeo, new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      ring.visible = wall.visible = false;
      ring.frustumCulled = wall.frustumCulled = false;
      view.scene.add(ring, wall);
      ripples.push({ ring, wall, age: -1 });
    }
    const CHIMES = [1.5, 4.2, 6.9];
    let chimeIdx = 0;
    let t = 0;
    view.bus?.emit('sfx', { id: 'rumble' });
    biome.timeTarget = 1;
    const SPIN7 = 0.35 * 49; // t = 7'deki dönüş
    const M0 = (38 / 60) * TAU; // yelkovanın başlangıcı (MACHINES.kule)
    const FINAL = Math.ceil((SPIN7 + M0) / TAU) * TAU - M0; // yelkovan 12'de durur
    let flash = 0;
    return {
      update(dt) {
        t += dt;
        // ibreler giderek hızlanır, son çandan sonra tam 12'de durur
        const spin = t < 7 ? t * t * 0.35 : SPIN7 + (FINAL - SPIN7) * smooth01((t - 7) / 1.2);
        uSpin.value = spin / 0.45; // kule ibresi -0,45 rad/s ile kurulu
        flash = Math.max(0, flash - dt * 1.4);
        faceHalo.material.opacity = 0.12 + flash * 0.7;
        if (chimeIdx < CHIMES.length && t >= CHIMES[chimeIdx]) {
          const rp = ripples[chimeIdx];
          rp.age = 0;
          rp.ring.visible = rp.wall.visible = true;
          rp.ring.position.set(tower.position.x, 0.9, tower.position.z);
          rp.wall.position.set(tower.position.x, GY, tower.position.z);
          view.bus?.emit('sfx', { id: 'chime' });
          flash = 1;
          if (chimeIdx === 1) biome.timeTarget = 0.03; // yapraklar havada donar
          if (view.particles) {
            const wp = faceHalo.getWorldPosition(_p);
            view.particles.glow.emit({ x: wp.x, y: wp.y, z: wp.z, count: 60, speed: 14, spread: [1, 1, 1], dir: [0, 0, 0], color: 0xffd070, color2: 0xffffff, life: 1.6, size: 1.6, sizeEnd: 0.1, gravity: 0, drag: 1.2 });
          }
          chimeIdx++;
        }
        for (const rp of ripples) {
          if (rp.age < 0) continue;
          rp.age += dt;
          const rad = 4 + rp.age * 95;
          const fade = Math.max(0, 1 - rp.age / 4.2);
          rp.ring.scale.set(rad, rad, 1);
          rp.wall.scale.set(rad, 7 + rp.age * 2, rad);
          rp.ring.material.opacity = fade * 0.9;
          rp.wall.material.opacity = fade * 0.22;
          if (fade <= 0) {
            rp.age = -1;
            rp.ring.visible = rp.wall.visible = false;
          }
        }
        // dalga trene ulaştığında parıltı
        if (view.particles && t > 2 && t < 10 && Math.random() < dt * 6) {
          const cz = view.camera.position.z;
          view.particles.glow.emit({ x: (Math.random() - 0.5) * 30, y: 2 + Math.random() * 6, z: cz - 20 - Math.random() * 40, count: 6, speed: 1.5, spread: [1, 1, 1], dir: [0, 0.3, 0], color: 0xffe0a0, color2: 0xffb050, life: 1.4, size: 0.7, sizeEnd: 0.05, gravity: -0.4, drag: 0.6 });
        }
        if (t > 11) biome.timeTarget = 1;
        return t < 17;
      },
      dispose() {
        view.scene.remove(tower);
        for (const rp of ripples) {
          view.scene.remove(rp.ring, rp.wall);
          rp.ring.material.dispose();
          rp.wall.material.dispose();
        }
        ringGeo.dispose();
        wallGeo.dispose();
        geo.dispose();
        mat.dispose();
        faceHalo.material.dispose();
        biome.timeTarget = 1;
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
    // cep saati / zincir / düğme gibi küçük altın parçalar için ortak renkler
    const GOLD = 0xd8a840;
    return [
      {
        id: 'clockmaker',
        name: 'Saat Ustası',
        build: (k) => {
          const g = new THREE.Group();
          const B = k.PRIM;
          const vest = 0x6a4a3a;
          g.add(
            k.mesh([
              ...k.personParts({ body: 0xe6dcc6, legs: 0x3a2a22, skin: 0xf0c8a0, shoes: 0x2a1a14 }),
              // gömlek yakası ve koyu kırmızı papyon
              k.part(B.torus, 0xf6efe0, { p: [0, 1.34, 0], r: [Math.PI / 2, 0, 0], s: [0.34, 0.28, 0.55] }),
              k.part(B.sphere, 0x8a2a2a, { p: [0, 1.3, 0.155], s: [0.04, 0.04, 0.035] }),
              k.part(B.octa, 0x8a2a2a, { p: [-0.05, 1.3, 0.15], r: [0, 0.2, 0.25], s: [0.075, 0.05, 0.03] }),
              k.part(B.octa, 0x8a2a2a, { p: [0.05, 1.3, 0.15], r: [0, -0.2, -0.25], s: [0.075, 0.05, 0.03] }),
              // yelek: iki ön panel, altın düğmeler, zincir
              k.part(B.box, vest, { p: [-0.11, 1.06, 0.156], r: [0, -0.48, 0], s: [0.15, 0.5, 0.012] }),
              k.part(B.box, vest, { p: [0.11, 1.06, 0.156], r: [0, 0.48, 0], s: [0.15, 0.5, 0.012] }),
              k.part(B.sphere, GOLD, { p: [0.058, 1.2, 0.17], s: 0.022 }),
              k.part(B.sphere, GOLD, { p: [0.058, 1.1, 0.17], s: 0.022 }),
              k.part(B.sphere, GOLD, { p: [0.058, 1.0, 0.17], s: 0.022 }),
              k.part(B.sphere, GOLD, { p: [0.058, 0.9, 0.17], s: 0.022 }),
              lim(B.cyl, GOLD, [0.06, 1.0, 0.175], [-0.02, 0.95, 0.176], 0.01),
              lim(B.cyl, GOLD, [-0.02, 0.95, 0.176], [-0.12, 0.985, 0.162], 0.01),
              k.part(B.cyl, GOLD, { p: [-0.125, 0.975, 0.16], r: [Math.PI / 2, 0, 0], s: [0.05, 0.014, 0.05] }),
              // kemer ve toka
              k.part(B.torus, 0x2a1a10, { p: [0, 0.74, 0], r: [Math.PI / 2, 0, 0], s: [0.48, 0.35, 0.2] }),
              k.part(B.box, GOLD, { p: [0, 0.74, 0.18], s: [0.06, 0.045, 0.015] }),
              // gri saç, bıyık, ince çerçeveli gözlük
              dome(0xcfcfd6, [0, 1.555, -0.02], [-0.5, 0, 0], [0.45, 0.45, 0.45]),
              k.part(B.capsule, 0xcfcfd6, { p: [-0.045, 1.516, 0.205], r: [0, 0, 1.3], s: [0.05, 0.1, 0.05] }),
              k.part(B.capsule, 0xcfcfd6, { p: [0.045, 1.516, 0.205], r: [0, 0, -1.3], s: [0.05, 0.1, 0.05] }),
              k.part(B.torus, 0x7a5a2a, { p: [-0.075, 1.578, 0.203], s: [0.1, 0.1, 0.25] }),
              k.part(B.torus, 0x7a5a2a, { p: [0.075, 1.578, 0.203], s: [0.1, 0.1, 0.25] }),
              k.part(B.box, 0x7a5a2a, { p: [0, 1.585, 0.206], s: [0.04, 0.012, 0.012] }),
              k.part(B.box, 0x7a5a2a, { p: [-0.188, 1.58, 0.105], s: [0.01, 0.01, 0.17] }),
              k.part(B.box, 0x7a5a2a, { p: [0.188, 1.58, 0.105], s: [0.01, 0.01, 0.17] }),
              // sağ elde tutulan küçük dişli
              ...gearParts(0.11, 8, 0.04, GOLD, [0.3, 0.87, 0.125], [0, 0, 0.2]),
              // sol elde büyüteç
              lim(B.cyl, 0x5a3a22, [-0.275, 0.76, 0.05], [-0.288, 0.935, 0.2], 0.026),
              k.part(B.torus, 0xb08a4a, { p: [-0.29, 1.02, 0.2], s: [0.18, 0.18, 0.2] }),
            ]),
          );
          g.add(k.glowMesh([k.part(B.cylLow, 0xbfefff, { p: [-0.29, 1.02, 0.2], r: [Math.PI / 2, 0, 0], s: [0.16, 0.01, 0.16] })], 1.4));
          return g;
        },
      },
      {
        id: 'timeTraveler',
        name: 'Zaman Gezgini',
        build: (k) => {
          const g = new THREE.Group();
          const B = k.PRIM;
          const coat = 0x2a4a5a;
          const coatDk = 0x1f3a48;
          const brass = 0xc89a3a;
          const leather = 0x3a2a1e;
          g.add(
            k.mesh([
              ...k.personParts({ body: coat, legs: 0x2a2a34, skin: 0xe8c0a0, shoes: leather }),
              // yüksek yaka, kırmızı fular, ceket yakaları
              k.part(B.torus, coatDk, { p: [0, 1.33, 0], r: [Math.PI / 2, 0, 0], s: [0.36, 0.3, 0.6] }),
              k.part(B.box, 0xc84a2a, { p: [0, 1.25, 0.166], r: [0.12, 0, 0], s: [0.07, 0.15, 0.012] }),
              k.part(B.sphere, 0xc84a2a, { p: [0, 1.31, 0.14], s: [0.06, 0.05, 0.045] }),
              lim(B.box, coatDk, [-0.04, 1.3, 0.14], [-0.12, 1.07, 0.15], 0.07, 0.014),
              lim(B.box, coatDk, [0.04, 1.3, 0.14], [0.12, 1.07, 0.15], 0.07, 0.014),
              // çift sıra altın düğme
              k.part(B.sphere, brass, { p: [-0.1, 1.04, 0.158], s: 0.03 }),
              k.part(B.sphere, brass, { p: [0.1, 1.04, 0.158], s: 0.03 }),
              k.part(B.sphere, brass, { p: [-0.1, 0.9, 0.158], s: 0.03 }),
              k.part(B.sphere, brass, { p: [0.1, 0.9, 0.158], s: 0.03 }),
              // deri kemer, kese ve bot konçları
              k.part(B.torus, leather, { p: [0, 0.76, 0], r: [Math.PI / 2, 0, 0], s: [0.49, 0.36, 0.18] }),
              k.part(B.box, leather, { p: [-0.15, 0.7, 0.17], s: [0.1, 0.1, 0.05] }),
              k.part(B.box, brass, { p: [-0.15, 0.7, 0.197], s: [0.03, 0.03, 0.01] }),
              k.part(B.cyl, leather, { p: [-0.13, 0.2, 0], s: [0.22, 0.2, 0.22] }),
              k.part(B.cyl, leather, { p: [0.13, 0.2, 0], s: [0.22, 0.2, 0.22] }),
              // montun arkasında kalan ceket etekleri
              k.part(B.box, coat, { p: [-0.11, 0.6, -0.165], r: [0.06, 0, -0.05], s: [0.2, 0.5, 0.02] }),
              k.part(B.box, coat, { p: [0.11, 0.6, -0.165], r: [0.06, 0, 0.05], s: [0.2, 0.5, 0.02] }),
              // zaman kronometresinin pirinç yuvası (göğüs ortası)
              k.part(B.cylLow, brass, { p: [0, 0.98, 0.185], r: [Math.PI / 2, 0, 0], s: [0.16, 0.035, 0.16] }),
              // sol elde kum saati: kapaklar ve camlar
              k.part(B.cylLow, brass, { p: [-0.29, 0.78, 0.11], s: [0.075, 0.015, 0.075] }),
              k.part(B.cylLow, brass, { p: [-0.29, 0.925, 0.11], s: [0.075, 0.015, 0.075] }),
              k.part(B.cone, 0xbfefff, { p: [-0.29, 0.815, 0.11], s: [0.07, 0.07, 0.07] }),
              k.part(B.cone, 0xbfefff, { p: [-0.29, 0.885, 0.11], r: [Math.PI, 0, 0], s: [0.07, 0.07, 0.07] }),
              // deri silindir şapka: kenar, gövde, bant, gözlük kayışı
              k.part(B.cylLow, leather, { p: [0, 1.665, 0], s: [0.6, 0.03, 0.6] }),
              k.part(B.cylLow, leather, { p: [0, 1.8, 0], s: [0.38, 0.3, 0.38] }),
              k.part(B.torus, 0xc84a2a, { p: [0, 1.7, 0], r: [Math.PI / 2, 0, 0], s: [0.39, 0.39, 0.4] }),
              k.part(B.torus, 0x2a1a10, { p: [0, 1.77, 0], r: [Math.PI / 2, 0, 0], s: [0.39, 0.39, 0.3] }),
              k.part(B.torus, brass, { p: [-0.075, 1.77, 0.182], s: [0.12, 0.12, 0.35] }),
              k.part(B.torus, brass, { p: [0.075, 1.77, 0.182], s: [0.12, 0.12, 0.35] }),
              k.part(B.cylLow, 0x9ad8ff, { p: [-0.075, 1.77, 0.178], r: [Math.PI / 2, 0, 0], s: [0.1, 0.012, 0.1] }),
              k.part(B.cylLow, 0x9ad8ff, { p: [0.075, 1.77, 0.178], r: [Math.PI / 2, 0, 0], s: [0.1, 0.012, 0.1] }),
            ]),
          );
          g.add(
            k.glowMesh(
              [
                k.part(B.cylLow, 0x9ff0ff, { p: [0, 0.98, 0.207], r: [Math.PI / 2, 0, 0], s: [0.12, 0.01, 0.12] }),
                k.part(B.torus, 0xffd070, { p: [0, 0.98, 0.2], s: [0.15, 0.15, 0.3] }),
                k.part(B.sphere, 0xffd070, { p: [-0.29, 0.85, 0.11], s: [0.025, 0.03, 0.025] }),
              ],
              2.2,
            ),
          );
          const h = k.halo(0x9ff0ff, 0.6, 0.6);
          h.position.set(0, 0.98, 0.24);
          g.add(h);
          return g;
        },
      },
      {
        id: 'oldEraTraveler',
        name: 'Eski Dönem Yolcusu',
        build: (k) => {
          const g = new THREE.Group();
          const B = k.PRIM;
          const coat = 0x5a1a22;
          g.add(
            k.mesh([
              ...k.personParts({ body: coat, legs: 0x2a2228, skin: 0xf2caa4, shoes: 0x1a1414 }),
              // beyaz yaka, siyah papyon, ceket yakaları, krem yelek ve düğmeleri
              k.part(B.torus, 0xf4ece0, { p: [0, 1.34, 0], r: [Math.PI / 2, 0, 0], s: [0.34, 0.28, 0.55] }),
              k.part(B.sphere, 0x1a1a1a, { p: [0, 1.3, 0.15], s: [0.04, 0.04, 0.035] }),
              k.part(B.octa, 0x1a1a1a, { p: [-0.05, 1.3, 0.145], r: [0, 0.2, 0.25], s: [0.075, 0.05, 0.03] }),
              k.part(B.octa, 0x1a1a1a, { p: [0.05, 1.3, 0.145], r: [0, -0.2, -0.25], s: [0.075, 0.05, 0.03] }),
              k.part(B.box, 0xe8d8a8, { p: [0, 1.05, 0.171], s: [0.14, 0.42, 0.012] }),
              lim(B.box, 0x3a0f16, [-0.03, 1.32, 0.12], [-0.095, 1.0, 0.155], 0.06, 0.014),
              lim(B.box, 0x3a0f16, [0.03, 1.32, 0.12], [0.095, 1.0, 0.155], 0.06, 0.014),
              k.part(B.sphere, 0xd8b050, { p: [0, 1.15, 0.178], s: 0.022 }),
              k.part(B.sphere, 0xd8b050, { p: [0, 1.05, 0.178], s: 0.022 }),
              k.part(B.sphere, 0xd8b050, { p: [0, 0.95, 0.178], s: 0.022 }),
              // cep saati zinciri
              lim(B.cyl, 0xd8b050, [0, 0.93, 0.18], [0.06, 0.945, 0.178], 0.009),
              lim(B.cyl, 0xd8b050, [0.06, 0.945, 0.178], [0.11, 0.92, 0.165], 0.009),
              k.part(B.cyl, 0xd8b050, { p: [0.115, 0.915, 0.162], r: [Math.PI / 2, 0, 0], s: [0.045, 0.014, 0.045] }),
              // kemer, uzun ceket etekleri (öndeki iki panel, arkadaki iki panel)
              k.part(B.torus, 0x1a1210, { p: [0, 0.74, 0], r: [Math.PI / 2, 0, 0], s: [0.48, 0.35, 0.18] }),
              k.part(B.box, coat, { p: [-0.13, 0.62, 0.14], r: [0, -0.2, 0], s: [0.15, 0.3, 0.02] }),
              k.part(B.box, coat, { p: [0.13, 0.62, 0.14], r: [0, 0.2, 0], s: [0.15, 0.3, 0.02] }),
              k.part(B.box, coat, { p: [-0.1, 0.6, -0.14], r: [0.05, 0, 0], s: [0.17, 0.34, 0.02] }),
              k.part(B.box, coat, { p: [0.1, 0.6, -0.14], r: [0.05, 0, 0], s: [0.17, 0.34, 0.02] }),
              // saç, favori, kıvrık bıyık, tek camlı gözlük ve zinciri
              dome(0x4a4a52, [0, 1.555, -0.02], [-0.5, 0, 0], [0.45, 0.45, 0.45]),
              k.part(B.box, 0x4a4a52, { p: [-0.2, 1.53, 0.06], s: [0.03, 0.1, 0.05] }),
              k.part(B.box, 0x4a4a52, { p: [0.2, 1.53, 0.06], s: [0.03, 0.1, 0.05] }),
              k.part(B.capsule, 0x2a2018, { p: [-0.045, 1.516, 0.205], r: [0, 0, 1.3], s: [0.05, 0.1, 0.05] }),
              k.part(B.capsule, 0x2a2018, { p: [0.045, 1.516, 0.205], r: [0, 0, -1.3], s: [0.05, 0.1, 0.05] }),
              k.part(B.sphere, 0x2a2018, { p: [-0.098, 1.527, 0.188], s: 0.03 }),
              k.part(B.sphere, 0x2a2018, { p: [0.098, 1.527, 0.188], s: 0.03 }),
              k.part(B.torus, 0xd8b050, { p: [0.075, 1.578, 0.203], s: [0.1, 0.1, 0.25] }),
              lim(B.cyl, 0xd8b050, [0.12, 1.56, 0.19], [0.15, 1.36, 0.06], 0.007),
              // siyah ipek silindir şapka: kenar, gövde, kırmızı bant
              k.part(B.cylLow, 0x1a1a1a, { p: [0, 1.665, 0], s: [0.5, 0.03, 0.5] }),
              k.part(B.cylLow, 0x1a1a1a, { p: [0, 1.855, 0], s: [0.38, 0.4, 0.38] }),
              k.part(B.torus, 0x8a2a2a, { p: [0, 1.71, 0], r: [Math.PI / 2, 0, 0], s: [0.39, 0.39, 0.5] }),
              // sağ elde bavul (sap, kemerler, kilit): sapı elin içinde, kolla birlikte sallanır
              ...[
                k.part(B.box, 0x7a4a22, { p: [0.29, 0.5, 0.02], s: [0.14, 0.4, 0.5] }),
                k.part(B.box, 0x4a2a12, { p: [0.29, 0.56, 0.02], s: [0.152, 0.03, 0.505] }),
                k.part(B.box, 0x4a2a12, { p: [0.29, 0.44, 0.02], s: [0.152, 0.03, 0.505] }),
                k.part(B.box, 0xd8b050, { p: [0.29, 0.64, 0.02], s: [0.152, 0.045, 0.06] }),
                k.part(B.torus, 0x3a2010, { p: [0.29, 0.72, 0.02], r: [0, Math.PI / 2, 0], s: [0.17, 0.17, 0.3] }),
              ].map((g) => Object.assign(g, { userData: { ...g.userData, fig: 'hand', side: 1 } })),
              // sol elde baston
              lim(B.cyl, 0x2a1a10, [-0.29, 0.02, 0.11], [-0.29, 0.88, 0.11], 0.03),
              k.part(B.sphere, 0xd8b050, { p: [-0.29, 0.92, 0.11], s: 0.075 }),
              k.part(B.cyl, 0xd8b050, { p: [-0.29, 0.84, 0.11], s: [0.04, 0.025, 0.04] }),
            ]),
          );
          return g;
        },
      },
    ];
  })();

  static obstacles = {
    // Saat kapısı: ibre döndükçe kadran dilim dilim dolar; tam dolunca geçit kapanır
    clockGate: (k) => {
      const g = new THREE.Group();
      const R = 1.2;
      const cy = 1.65;
      const frame = [];
      for (const sx of [-1, 1]) {
        frame.push(k.part(k.PRIM.box, 0x6a4a32, { p: [sx * 1.2, 0.35, 0], s: [0.4, 0.7, 0.9] }));
        frame.push(k.part(k.PRIM.box, 0x8a6a4a, { p: [sx * 1.2, 0.95, 0], s: [0.26, 1.2, 0.5] }));
      }
      frame.push(k.part(new THREE.TorusGeometry(R + 0.08, 0.12, 8, 48), 0xc8963a, { p: [0, cy, 0] }));
      frame.push(k.part(new THREE.TorusGeometry(R + 0.08, 0.06, 6, 48), 0x6a4a22, { p: [0, cy, -0.14] }));
      frame.push(k.part(k.PRIM.box, 0x8a6a4a, { p: [0, cy + R + 0.3, 0], s: [0.9, 0.5, 0.5] }));
      frame.push(k.part(k.PRIM.cone, 0x6a2a22, { p: [0, cy + R + 0.8, 0], s: [0.8, 0.6, 0.5] }));
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        frame.push(k.part(k.PRIM.box, 0x2a1a10, { p: [Math.sin(a) * (R + 0.08), cy + Math.cos(a) * (R + 0.08), 0.14], r: [0, 0, -a], s: [0.07, i % 3 ? 0.18 : 0.3, 0.06] }));
      }
      frame.push(...gearParts(0.32, 9, 0.12, 0xb8863a, [-R - 0.05, cy + R - 0.2, -0.1], [0, 0, 0.3]));
      frame.push(...gearParts(0.22, 7, 0.12, 0xd8a84a, [R + 0.02, cy + R - 0.05, -0.1]));
      const body = k.mesh(frame, { metal: true });
      g.add(body);
      // dolan kadran dilimi (çizim aralığıyla, ayırma yapmadan)
      const SEG = 48;
      const fillGeo = new THREE.CircleGeometry(R - 0.02, SEG, Math.PI / 2, TAU);
      const fillMat = new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false });
      const fill = new THREE.Mesh(fillGeo, fillMat);
      fill.position.set(0, cy, 0.02);
      fill.scale.x = -1; // saat yönünde dolsun
      fill.renderOrder = 2;
      g.add(fill);
      // akrep ibresi (yelkovan) — dilimin kenarını süpürür
      const hand = new THREE.Mesh(handGeometry(0.12, R * 1.15, 0.08), new THREE.MeshBasicMaterial({ color: 0x2a1a10 }));
      hand.position.set(0, cy, 0.12);
      g.add(hand);
      const hub = k.glowMesh([k.part(k.PRIM.sphere, 0xffd070, { s: 0.22 })], 2);
      hub.position.set(0, cy, 0.14);
      g.add(hub);
      // uyarı lambası
      const lamp = k.glowMesh([k.part(k.PRIM.sphere, 0xff3a2a, { p: [0, cy + R + 1.25, 0], s: 0.34 })], 3);
      g.add(lamp);
      const lampHalo = k.halo(0xff4a2a, 1.6, 0.8);
      lampHalo.position.set(0, cy + R + 1.25, 0.1);
      g.add(lampHalo);
      const red = new THREE.Color(0xff4a2a);
      const amber = new THREE.Color(0xffb040);
      g.userData.animate = (st, t) => {
        const o = Math.max(0, Math.min(1, st.open ?? (st.active ? 1 : 0)));
        fillGeo.setDrawRange(0, Math.round(o * SEG) * 3);
        hand.rotation.z = -o * TAU;
        const danger = st.active && st.locked;
        fillMat.color.copy(danger ? red : amber);
        fillMat.opacity = 0.55 + o * 0.35;
        const blink = danger || (st.active && Math.sin(t * 11) > 0);
        lamp.visible = lampHalo.visible = blink;
        hub.scale.setScalar(1 + Math.sin(t * 6) * 0.15);
      };
      return g;
    },
    // Sarkaç: dev bıçaklı sarkaç rayları yatay olarak keser (yönetici yanlamasına taşır)
    pendulum: (k) => {
      const g = new THREE.Group();
      const PIV = 9;
      const housing = k.mesh([
        k.part(k.PRIM.box, 0x5a3a22, { p: [0, PIV + 0.6, 0], s: [2.6, 1.4, 1.4] }),
        ...gearParts(0.9, 12, 0.3, 0xc8963a, [0, PIV + 0.3, 0.75]),
        ...gearParts(0.5, 8, 0.3, 0xa8763a, [-1.2, PIV + 1.0, 0.8], [0, 0, 0.2]),
        k.part(k.PRIM.cylLow, 0xd8a84a, { p: [0, PIV, 0], r: [Math.PI / 2, 0, 0], s: [0.5, 2, 0.5] }),
      ], { metal: true });
      g.add(housing);
      const pivot = new THREE.Group();
      pivot.position.y = PIV;
      g.add(pivot);
      const arm = k.mesh([
        k.part(k.PRIM.cyl, 0xc8963a, { p: [0, -3.1, 0], s: [0.16, 6.2, 0.16] }),
        k.part(k.PRIM.cyl, 0xd8b050, { p: [0, -3.1, 0], s: [0.06, 6.0, 0.4] }),
        k.part(k.PRIM.cyl, 0xb8863a, { p: [0, -6.0, 0], r: [Math.PI / 2, 0, 0], s: [1.3, 0.3, 1.3] }),
        ...clockFaceParts(0.5, [0, -6.0, 0.18], { h: 1.2, m: 4.4 }),
      ], { metal: true });
      pivot.add(arm);
      // hilal bıçak (≈3 m geniş)
      const BR = 1.62;
      const ARC = Math.PI * 0.78;
      const blade = k.mesh([k.part(new THREE.TorusGeometry(BR, 0.26, 4, 28, ARC), 0x9aa4b0, { p: [0, -6.0, 0], r: [0, 0, -Math.PI / 2 - ARC / 2], s: [1, 1, 0.45] })], { metal: true });
      pivot.add(blade);
      const edge = k.glowMesh([k.part(new THREE.TorusGeometry(BR + 0.26, 0.06, 4, 28, ARC), 0xff4a2a, { p: [0, -6.0, 0], r: [0, 0, -Math.PI / 2 - ARC / 2] })], 2.6);
      pivot.add(edge);
      let lastX = null;
      let tilt = 0;
      g.userData.animate = (st, t, dt) => {
        let vx = 0;
        if (lastX !== null && dt > 0) vx = (st.x - lastX) / dt;
        lastX = st.x;
        // harekete göre gecikmeli eğim + sürekli küçük salınım
        const target = Math.max(-0.15, Math.min(0.15, -vx * 0.03)) + Math.sin(t * 2.4) * 0.07;
        tilt += (target - tilt) * Math.min(1, (dt || 0.016) * 5);
        pivot.rotation.z = tilt;
        edge.visible = st.active && (st.locked || Math.sin(t * 9) > -0.3);
      };
      return g;
    },
    // Kum saati: sabit, kum sürekli akar
    hourglass: (k) => {
      const g = new THREE.Group();
      const frame = [
        k.part(k.PRIM.cylLow, 0x6a3a1e, { p: [0, 0.14, 0], s: [2.5, 0.28, 2.5] }),
        k.part(k.PRIM.cylLow, 0xc8963a, { p: [0, 0.32, 0], s: [2.2, 0.1, 2.2] }),
        k.part(k.PRIM.cylLow, 0x6a3a1e, { p: [0, 3.46, 0], s: [2.5, 0.28, 2.5] }),
        k.part(k.PRIM.cylLow, 0xc8963a, { p: [0, 3.28, 0], s: [2.2, 0.1, 2.2] }),
        k.part(k.PRIM.sphereLow, 0xd8a84a, { p: [0, 3.7, 0], s: [0.5, 0.3, 0.5] }),
      ];
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + Math.PI / 6;
        frame.push(k.part(k.PRIM.cyl, 0x8a5a2a, { p: [Math.cos(a) * 1.08, 1.8, Math.sin(a) * 1.08], s: [0.14, 3.1, 0.14] }));
        frame.push(k.part(k.PRIM.sphereLow, 0xd8a84a, { p: [Math.cos(a) * 1.08, 1.8, Math.sin(a) * 1.08], s: 0.24 }));
      }
      g.add(k.mesh(frame));
      // cam haznesi
      const glassMat = new THREE.MeshStandardMaterial({ color: 0xcff0ff, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide });
      const glass = new THREE.Mesh(
        merge([
          part(new THREE.CylinderGeometry(0.95, 0.12, 1.5, 16, 1, true), 0xffffff, { p: [0, 2.55, 0] }),
          part(new THREE.CylinderGeometry(0.12, 0.95, 1.5, 16, 1, true), 0xffffff, { p: [0, 1.05, 0] }),
        ]),
        glassMat,
      );
      glass.renderOrder = 3;
      // kum: üst koni (tepesi boyunda), alt yığın, akan ip
      const sandMat = kit.vcStandard({ roughness: 0.9, emissive: 0xff9a2a, emissiveIntensity: 0.35 });
      const topGeo = new THREE.ConeGeometry(0.78, 1.1, 14);
      topGeo.rotateX(Math.PI);
      topGeo.translate(0, 0.55, 0);
      const top = new THREE.Mesh(merge([part(topGeo, 0xffc860)]), sandMat);
      topGeo.dispose();
      top.position.y = 1.85;
      const botGeo = new THREE.ConeGeometry(0.85, 1.0, 14);
      botGeo.translate(0, 0.5, 0);
      const bot = new THREE.Mesh(merge([part(botGeo, 0xffc860)]), sandMat);
      botGeo.dispose();
      bot.position.y = 0.38;
      const stream = k.glowMesh([k.part(k.PRIM.cyl, 0xffd070, { p: [0, 1.12, 0], s: [0.05, 1.45, 0.05] })], 2);
      g.add(top, bot, stream, glass);
      const halo = k.halo(0xffb050, 2.8, 0.45);
      halo.position.set(0, 1.8, 0.4);
      g.add(halo);
      g.userData.animate = (st, t) => {
        const c = (t * 0.12) % 1;
        top.scale.set(1 - c * 0.7, Math.max(0.02, 1 - c), 1 - c * 0.7);
        bot.scale.set(0.5 + c * 0.5, Math.max(0.05, c), 0.5 + c * 0.5);
        stream.scale.x = stream.scale.z = 0.8 + Math.sin(t * 23) * 0.2;
        halo.scale.setScalar(2.6 + Math.sin(t * 2) * 0.3);
      };
      return g;
    },
  };
}

function smooth01(x) {
  const t = x <= 0 ? 0 : x >= 1 ? 1 : x;
  return t * t * (3 - 2 * t);
}

export { gearParts };
