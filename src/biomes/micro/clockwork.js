// DEV SAATİN İÇİ (gizli ara dünya) — tren devasa bir cep saatinin mekanizmasından geçer.
// Modeller: tools/blender/saatici_cark.py (dönen parçalar), saatici_yapi.py (plakalar, köprüler, kadran) → public/models/saatici_*.glb.
// Her takım tek geometride birleşir; dişliler gölgelendiricide, gerçek diş oranlarıyla döner (aSpin). Model yoksa boş geometriyle kurulur.
// İki yanda çark takımlı ana plakalar; ray üstünde sırayla dişli halka ve balans (kaçış çarkı, maşa, nefes alan spiral);
// karşıda içeriden görülen, arkadan ışıklı kadran.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';
import { hasModel, modelGeometries } from '../../core/AssetManager.js';
import { shadeFar, modelGeo } from '../modelGeo.js';
import { MICRO_BIOMES } from '../../config/biomeConfig.js';

const TAU = Math.PI * 2;
const MODULE = 0.3; // diş modülü: bölüm yarıçapı = MODULE * N / 2 (saatici_ortak.py MODUL)
const BEAT = 1.2; // saatin vuruşu (sn): balansın yarım salınımı
const WALL_X = 32;
const FLOOR = -0.5;
const PAL = MICRO_BIOMES.clockwork.palette;
const DIAL = new THREE.Vector3(...PAL.sunDir).normalize();

// Palet yuvası → [renk, perdah]. Perdah: 0 cila, 1 dairesel, 2 Cenevre çizgisi, 3 perlaj, 4 mat, 5 yakut
const SLOT = {
  nikel: [0x777a84, 3], kopru: [0x9da0a9, 2], pirinc: [0xd99a38, 1], cila: [0xf2cf8a, 0], celik: [0xc3cad4, 1],
  mavi: [0x1f48c8, 0], altin: [0xffc257, 0], yakut: [0xc0082c, 5], koyu: [0x34343f, 4],
};
const COL = Object.fromEntries(Object.entries(SLOT).map(([k, [c]]) => [k, c]));

// Dönüş türleri (aSpin.w)
const TURN = 0; // sabit hız: z = rad/sn
const BALANCE = 1; // balans salınımı
const SPRING = 2; // balans yayı: iç ucu balansla döner, dış ucu sabit
const STEP = 3; // her vuruşta bir adım: z = adım açısı
const LEVER = 4; // maşa: iki yana atar, z = genlik

// ----------------------------------------------------------------- dişli yerleşimi
const dist = (a, b) => (MODULE * (a + b)) / 2;
/** (x, y)'den phi yönünde, N1 ile N2 dişlinin eksen arası kadar uzaktaki nokta. */
const at = (g, phi, N) => [g.x + Math.cos(phi) * dist(g.N, N), g.y + Math.sin(phi) * dist(g.N, N)];

/** g dişlisine phi yönünde takılan N dişli: dişi g'nin boşluğuna oturur, hızı ters ve orana göredir. */
function mesh(g, phi, N, w, extra = {}) {
  const [x, y] = at(g, phi, N);
  return { N, x, y, w, rot: phi + Math.PI + Math.PI / N - (g.N / N) * (g.rot - phi), speed: (-g.speed * g.N) / N, mode: g.mode ?? TURN, ...extra };
}
/** Aynı mile bağlı dişli. */
const coax = (g, N, w, rot = g.rot) => ({ ...g, N, w, rot });
const wheel = (g) => ({ model: g.N === 12 ? 'saatici_pinyon' : `saatici_cark${g.N}`, ...g });
const deg = (d) => (d * Math.PI) / 180;

const L0 = 0.45; // plakaya yakın çark katı
const L1 = 1.65; // üst kat

function trainA() {
  const a = { N: 60, x: -9.5, y: 12, w: L0, rot: 0, speed: 0.09 };
  const p2 = mesh(a, deg(20), 12, L0);
  const b = coax(p2, 36, L1);
  const p3 = mesh(b, deg(-35), 12, L1);
  const c = coax(p3, 24, L0);
  const d = mesh(c, deg(10), 36, L0);
  return [a, p2, b, p3, c, d].map(wheel);
}
function trainB() {
  const a = { N: 60, x: 8, y: 6.5, w: L0, rot: 0.03, speed: -0.075 };
  const p2 = mesh(a, deg(115), 12, L0);
  const b = coax(p2, 36, L1);
  const c = mesh(b, deg(172), 36, L1);
  const p4 = mesh(c, deg(-120), 12, L1);
  const d = coax(p4, 24, L0);
  const e = mesh(d, deg(-110), 36, L0);
  return [a, p2, b, c, p4, d, e].map(wheel);
}
const RING_Y = 4.2;
function trainRing() {
  const r = { N: 120, x: 0, y: RING_Y, w: 0, rot: 0, speed: 0.07 };
  const phi = Math.atan2(15.19 - RING_Y, 20.66);
  return [{ model: 'saatici_halka', ...r }, wheel(mesh(r, phi, 36, -0.35)), wheel(mesh(r, Math.PI - phi, 36, -0.35))];
}
const KY = 24; // balans mili (saatici_yapi.py KY)
function trainHeart() {
  const esc = { x: 12.78, y: KY - 4.65, speed: TAU / 30, mode: STEP };
  const pin = { ...esc, N: 12, w: -2.75, rot: 0 };
  const lever = { x: 7.52, y: KY - 2.74 };
  return [
    { model: 'saatici_balans', x: 0, y: KY, w: 1.35, rot: 0.4, speed: 1, mode: BALANCE },
    { model: 'saatici_spiral', x: 0, y: KY, w: 2.72, rot: 0, speed: 1, mode: SPRING },
    { model: 'saatici_kacis', ...esc, w: 0.3, rot: 0.08 },
    { model: 'saatici_catal', ...lever, w: 0.32, rot: Math.atan2(KY - lever.y, -lever.x), speed: 0.12, mode: LEVER },
    wheel(pin),
    wheel(mesh(pin, Math.atan2(13.2 - esc.y, 21.6 - esc.x), 60, -2.75)),
    { model: 'saatici_kovan', x: -22.4, y: 14.6, w: 0.1, rot: 0, speed: 0.05, mode: TURN },
  ];
}
/** Yerdeki yatay takım: 36 ve 24 dişli, millerinin ucunda yakut yatak. */
function trainFloor() {
  const a = { N: 36, x: -3.6, y: 0, w: 0.3, rot: 0, speed: 0.22 };
  const b = mesh(a, 0, 24, 0.3);
  return [wheel(a), wheel(b), ...[a, b].map((g) => ({ model: 'saatici_yer_yatagi', x: g.x, y: g.y, w: 1.3, s: 0.5 }))];
}

/**
 * Parça listesini tek geometride birleştirir; aSpin = (mil x, mil y, hız, tür), uv = (perdah, yay parametresi).
 * Köşe dizini korunur (kit.part açar): köşe gölgelendirici her köşede bir kez çalışır.
 */
function assemble(list, lod) {
  const parts = [];
  for (const o of list) {
    const geos = modelGeometries(o.model, lod);
    if (!geos) continue;
    const { x = 0, y = 0, w = 0, rot = 0, s = 1, speed = 0, mode = TURN } = o;
    for (const [slot, g] of Object.entries(geos)) {
      const [hex, fin] = SLOT[slot] ?? [0xffffff, 0];
      const c = new THREE.Color(hex);
      const p = g.attributes.position;
      const shade = g.attributes.shade;
      const n = p.count;
      const color = new Float32Array(n * 3);
      const spin = new Float32Array(n * 4);
      const uv = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        color[i * 3] = c.r * (shade ? shade.getX(i) : 1);
        color[i * 3 + 1] = c.g * (shade ? shade.getY(i) : 1);
        color[i * 3 + 2] = c.b * (shade ? shade.getZ(i) : 1);
        spin.set([x, y, speed, mode], i * 4);
        uv[i * 2] = fin;
        // yay parametresi: 0 iç uç, 1 dış uç
        if (mode === SPRING) uv[i * 2 + 1] = Math.min(1, Math.max(0, (Math.hypot(p.getX(i), p.getY(i)) - 1.05) / 5.55));
      }
      if (shade) g.deleteAttribute('shade');
      g.setAttribute('color', new THREE.BufferAttribute(color, 3));
      g.setAttribute('aSpin', new THREE.BufferAttribute(spin, 4));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      parts.push(g.scale(s, s, s).rotateZ(rot).translate(x, y, w));
    }
  }
  return kit.merge(parts);
}

// ----------------------------------------------------------------- saat metali
/** Dönen, perdahlı metal: ortam haritası yerine ucuz bir "saatçi stüdyosu" yansır (karşıda kadran, tepede serin ışık). */
function watchMetal() {
  const m = kit.vcStandard({ roughness: 0.34, metalness: 0.55 });
  const v3 = (v) => `vec3(${v.x.toFixed(4)}, ${v.y.toFixed(4)}, ${v.z.toFixed(4)})`;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aSpin;
varying vec3 vLoc; varying vec3 vLn; varying vec4 vC; varying vec3 vAx; varying vec3 vAy;
float spinAngle() {
  if (aSpin.w < 0.5) return mod(aSpin.z * uTime, 6.2831853);
  float ph = uTime / ${BEAT.toFixed(2)};
  if (aSpin.w < 2.5) return 2.3 * sin(ph * 3.14159265) * aSpin.z * (1.0 - uv.y);
  float n = floor(ph); float q = smoothstep(0.0, 0.16, ph - n);
  if (aSpin.w < 3.5) return -(mod(n, 300.0) + q) * aSpin.z;
  return aSpin.z * (1.0 - 2.0 * q) * (mod(n, 2.0) < 0.5 ? 1.0 : -1.0);
}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
  float sa = spinAngle(); mat2 sr = mat2(cos(sa), sin(sa), -sin(sa), cos(sa));
  vLoc = position; vLn = objectNormal; vC = vec4(aSpin.xy, uv.x, 0.0);
  objectNormal.xy = sr * objectNormal.xy;
#ifdef USE_INSTANCING
  mat3 cwM = mat3(viewMatrix) * mat3(modelMatrix) * mat3(instanceMatrix);
#else
  mat3 cwM = mat3(modelViewMatrix);
#endif
  vAx = cwM * vec3(sr[0], 0.0); vAy = cwM * vec3(sr[1], 0.0);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  transformed.xy = aSpin.xy + sr * (transformed.xy - aSpin.xy);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vLoc; varying vec3 vLn; varying vec4 vC; varying vec3 vAx; varying vec3 vAy;
vec3 studio(vec3 d) {
  float q = dot(d, ${v3(DIAL)});
  vec3 c = mix(vec3(0.05, 0.035, 0.03), vec3(0.20, 0.18, 0.18), smoothstep(-0.25, 0.12, d.y));
  c += vec3(0.30, 0.40, 0.58) * smoothstep(0.35, 0.95, d.y);                                    // tepede serin aralık
  c += vec3(1.0, 0.80, 0.50) * (smoothstep(0.86, 0.93, q) * 2.0 + pow(max(q, 0.0), 4.0) * 0.55); // kadran
  float b = dot(d, normalize(vec3(0.25, 0.55, 1.0)));
  c += vec3(1.0, 0.90, 0.74) * (smoothstep(0.72, 0.92, b) * 0.75 + max(b, 0.0) * 0.25);          // arkadan yumuşak dolgu
  float st = smoothstep(0.25, 0.8, sin(d.z * 11.0 + 0.6)) * smoothstep(0.35, 0.8, abs(d.x));
  c += vec3(1.0, 0.86, 0.64) * st * (0.42 + 0.3 * smoothstep(-0.2, 0.5, d.y));                    // karşı duvarın ışıklı aralıkları
  return c;
}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  {
    vec3 V = normalize(vViewPosition);
    vec3 N = normalize(normal);
    float fin = vC.z;
    float face = smoothstep(0.90, 0.97, abs(vLn.z));
    vec3 X = normalize(vAx); vec3 Y = normalize(vAy);
    float px = fwidth(vLoc.x) + fwidth(vLoc.y);
    float shade = 1.0;
    if (face > 0.0 && fin > 0.5 && fin < 3.5) {
      vec2 r = vLoc.xy - vC.xy;
      float k = 0.55;
      if (fin > 2.5) { // perlaj: petek dizili küçük dairesel perdahlar
        vec2 g = vLoc.xy / 1.1; float j = floor(g.y / 0.62);
        vec2 r1 = vec2(fract(g.x + 0.5 * mod(j + 1.0, 2.0)) - 0.5, g.y - (j + 1.0) * 0.62); // üst sıra alttakini örter
        vec2 r0 = vec2(fract(g.x + 0.5 * mod(j, 2.0)) - 0.5, g.y - j * 0.62);
        r = length(r1) < 0.6 ? r1 : r0;
        float a = 1.0 - smoothstep(0.3, 1.0, px);
        k = 0.24 * a;
        shade = 1.0 - 0.16 * a * smoothstep(0.54, 0.62, length(r));
      } else if (fin > 1.5) { // Cenevre çizgileri: yan yana sığ oluklar
        float u = dot(vLoc.xy, vec2(0.80, 0.60)) / 1.5;
        float f = fract(u) - 0.5;
        float a = 1.0 - smoothstep(0.35, 1.1, px);
        N = normalize(N + (X * 0.80 + Y * 0.60) * f * 0.34 * a);
        shade = 1.0 - 0.14 * a * smoothstep(0.44, 0.5, abs(f));
        k = 0.0;
      } else {
        shade = 0.94 + 0.06 * sin(length(r) * 34.0) * (1.0 - smoothstep(0.03, 0.12, px));
      }
      vec3 T = normalize(X * -r.y + Y * r.x + X * 1e-4);
      vec3 bent = cross(cross(T, V), T); // perdah yönünde uzayan yansıma
      N = normalize(mix(N, normalize(bent), k));
    }
    vec3 R = inverseTransformDirection(reflect(-V, N), viewMatrix);
    float fr = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0);
    vec3 E = studio(R);
    if (fin > 4.5) { // yakut: içten ışıyan taş + camsı parlama
      totalEmissiveRadiance += diffuseColor.rgb * (0.35 + 1.1 * pow(clamp(dot(N, V), 0.0, 1.0), 2.0)) + E * (0.10 + 0.6 * fr);
    } else if (fin > 3.5) {
      totalEmissiveRadiance += diffuseColor.rgb * E * 0.9;
    } else {
      diffuseColor.rgb *= shade;
      totalEmissiveRadiance += mix(diffuseColor.rgb, vec3(1.0), fr * 0.3) * E * 0.82 * shade;
    }
  }`);
  };
  m.customProgramCacheKey = () => 'clockwork:metal';
  return m;
}

// ----------------------------------------------------------------- kadran camı
const DIAL_FRAG = /* glsl */ `
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float sun = exp(-dot(p - vec2(0.16, -0.12), p - vec2(0.16, -0.12)) * 2.4);  // camın ardındaki ışık
  float a = atan(p.y, p.x);
  float grain = 0.5 + 0.5 * sin(a * 180.0) * 0.12 * smoothstep(0.0, 0.3, r);
  vec3 c = mix(vec3(0.62, 0.40, 0.22), vec3(1.0, 0.86, 0.62), sun) * (0.62 + 0.75 * sun);
  c *= (0.94 + 0.12 * grain) * (1.0 - 0.45 * smoothstep(0.72, 1.0, r));
  c *= 1.0 - 0.10 * smoothstep(0.012, 0.0, abs(r - 0.63) - 0.004);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const UV_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

const NEAR = 90; // bu uzaklığa kadar ayrıntılı model
const FAR = 400; // ötesi sis içinde görünmez

const _frustum = new THREE.Frustum();
const _pm = new THREE.Matrix4();
const _im = new THREE.Matrix4();
const _sphere = new THREE.Sphere();

export default class ClockworkMicro extends BiomeVisual {
  static id = 'clockwork';

  buildProps() {
    // Kamera her çizimde görünen örnekleri seçer (yakın/uzak model). THREE çizimden önce isLOD nesnelerin update'ini çağırır.
    const picker = new THREE.Object3D();
    picker.isLOD = true;
    picker.autoUpdate = true;
    picker.update = (camera) => this.pick(camera);
    this.root.add(picker);

    const add = (name, list, perChunk, place) => {
      const kind = this.addKind({ name, geometry: assemble(list, 0), material: watchMetal(), perChunk, place });
      kind.near = kind.mesh;
      kind.far = new THREE.InstancedMesh(assemble(list, 1), kind.mesh.material, kind.mesh.instanceMatrix.count);
      kind.far.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      kind.far.frustumCulled = false;
      kind.far.count = 0;
      this.root.add(kind.far);
      if (!kind.near.geometry.boundingSphere) kind.near.geometry.computeBoundingSphere();
      return kind;
    };
    const fixed = (model) => ({ model });
    const odd = (c) => Math.round(c.start / 90) % 2 !== 0;

    // 1) Ana plakalar: iki yanda, 45 m'lik parçalar; karşılıklı duvarlar farklı takımı gösterir
    const wall = (first) => (c) => {
      for (const [side, d] of [[-1, first], [1, 67.5 - (first - 22.5)]]) c.add(side * WALL_X, FLOOR, c.start + d, { rotY: (-side * Math.PI) / 2 });
    };
    add('plateA', [fixed('saatici_duvar_a'), ...trainA()], 2, wall(22.5));
    add('plateB', [fixed('saatici_duvar_b'), ...trainB()], 2, wall(67.5));

    // 2) Ray üstü: sırayla dişli halka ve balans köprüsü
    add('ring', [fixed('saatici_tasiyici'), ...trainRing()], 1, (c) => !odd(c) && c.add(0, FLOOR, c.start + 45));
    add('balance', [fixed('saatici_kalp'), ...trainHeart()], 1, (c) => odd(c) && c.add(0, FLOOR, c.start + 45));

    // 3) Yerdeki yatay çarklar: plaka ile ray arasında
    add('floorGears', trainFloor(), 2, (c) => {
      const s = odd(c) ? 1 : -1;
      c.add(s * 19.4, FLOOR, c.start + 21, { rotX: -Math.PI / 2, rotZ: Math.PI / 2 });
      c.add(-s * 19.4, FLOOR, c.start + 70, { rotX: -Math.PI / 2, rotZ: -Math.PI / 2 });
    });

    // 4) Ray boyunca yakut yataklar (yol ışığı)
    add('jewels', [fixed('saatici_yer_yatagi')], 12, (c) => {
      for (let i = 0; i < 12; i++) c.add(i % 2 ? 10.4 : -10.4, FLOOR - 0.42, c.start + 7.5 + (i >> 1) * 15, { rotX: -Math.PI / 2, rotZ: i * 1.1, scale: 0.62 });
    });
  }

  /** Yerleşen örnekler pick() ile dağıtılır; taban sınıfın sıkıştırması gerekmez. */
  pack() {}

  pick(camera) {
    _frustum.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const camZ = camera.matrixWorld.elements[14];
    for (const kind of this.kinds) {
      const near = kind.near.instanceMatrix;
      const far = kind.far.instanceMatrix;
      const seen = [];
      for (let slot = 0; slot < kind.counts.length; slot++) {
        for (let i = 0; i < kind.counts[slot]; i++) {
          const o = (slot * kind.per + i) * 16;
          const dz = Math.abs(kind.mats[o + 14] - camZ);
          if (dz > FAR) continue;
          _sphere.copy(kind.near.geometry.boundingSphere).applyMatrix4(_im.fromArray(kind.mats, o));
          _sphere.radius += 3; // açılma animasyonunda parça biraz aşağıdadır
          if (_frustum.intersectsSphere(_sphere)) seen.push({ o, dz });
        }
      }
      seen.sort((a, b) => a.dz - b.dz); // önden arkaya: arkada kalan piksel boyanmaz
      let a = 0;
      let b = 0;
      for (const { o, dz } of seen) {
        const m = kind.mats.subarray(o, o + 16);
        if (dz < NEAR) near.array.set(m, a++ * 16);
        else far.array.set(m, b++ * 16);
      }
      kind.near.count = a;
      kind.far.count = b;
      near.needsUpdate = true;
      far.needsUpdate = true;
    }
  }

  buildFar() {
    this.hands = null;
    if (!hasModel('saatici_kadran')) return;
    const basic = () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const S = 2.0;
    const dial = new THREE.Group();
    dial.position.copy(DIAL).multiplyScalar(880);
    dial.scale.setScalar(S);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(98, 96), new THREE.ShaderMaterial({ vertexShader: UV_VERT, fragmentShader: DIAL_FRAG, fog: false }));
    glass.position.z = -2;
    const dark = { koyu: 0x20120c, pirinc: 0x8a5a22, mavi: 0x0a1024, altin: 0xa87a30 };
    const frame = new THREE.Mesh(shadeFar(modelGeo('saatici_kadran', dark), PAL.fogColor, 0.12, { base: 0.35, sun: [0, 0.8, 0.5] }), basic());
    const hand = (name) => new THREE.Mesh(modelGeo(name, dark), frame.material);
    this.hands = { hour: hand('saatici_akrep'), minute: hand('saatici_yelkovan') };
    dial.add(glass, frame, this.hands.hour, this.hands.minute);
    const halo = kit.halo(0xffd9a0, 760, 0.3);
    halo.position.copy(DIAL).multiplyScalar(900);
    this.addFar(halo, { parallax: 0, wrap: false });
    this.addFar(dial, { parallax: 0, wrap: false });

    // Karanlıkta, plakaların ardında dönen dev çarklar
    this.shadows = [];
    const geo = [60, 36].map((N) => shadeFar(modelGeo(`saatici_cark${N}`, COL, { lod: 1 }), PAL.fogColor, 0.86, { base: 0.2, sun: [0, 0.8, 0.3] }));
    const mat = basic();
    [[-205, 70, -330, 9, 0], [250, 84, -420, 12, 0], [-300, 150, -520, 14, 1], [190, 62, -250, 9, 1]].forEach(([x, y, z, s, g], i) => {
      const m = new THREE.Mesh(geo[g], mat);
      m.position.set(x, y, z);
      m.scale.setScalar(s);
      m.userData.speed = (i % 2 ? 1 : -1) * 0.05;
      this.shadows.push(m);
      this.addFar(m, { parallax: 0.06, zMin: -560, zMax: -200 });
    });
  }

  updateLife(dt, t) {
    if (!this.hands) return;
    // Kadran içeriden görülür: kollar ters yöne, her vuruşta bir adım
    const n = Math.floor(t / BEAT);
    const beat = n + Math.min(1, (t / BEAT - n) * 6);
    this.hands.minute.rotation.z = 1.05 + beat * (TAU / 240);
    this.hands.hour.rotation.z = -0.75 + (beat * (TAU / 240)) / 12;
    for (const m of this.shadows) m.rotation.z += m.userData.speed * dt;
  }
}
