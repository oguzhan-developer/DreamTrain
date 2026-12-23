// Kâğıt malzemesi: kat izleri, washi lifleri, ışık geçirgenliği ve içten ışıyan yuvalar.
// Kat izi geometriye eklenmez: her üçgenin kenara uzaklığı niteliğe yazılır, çizgiyi gölgelendirici çeker
// (dağ katı aşınıp açılır, vadi katı koyulaşır). Desen dokusu bir kez üretilir ve bütün kâğıtlar paylaşır.
import * as THREE from 'three';
import { kit } from '../kit.js';
import { modelGeometries } from '../../core/AssetManager.js';
import { boost } from '../modelGeo.js';

const FAR = 1e3; // bu kenarda kat yok

/**
 * Her üçgen köşesine kat uzaklığı yazar: bileşen k = k'nin karşısındaki kenara uzaklık (m).
 * + dağ katı ya da kesik kenar, − vadi katı, FAR: düz devam eden kenar (kat yok).
 */
function foldAttribute(geo) {
  const pos = geo.attributes.position;
  const n = pos.count;
  const out = new Float32Array(n * 3);
  if (!n) return out;
  const ids = new Map();
  const id = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const key = `${Math.round(pos.getX(i) * 500)},${Math.round(pos.getY(i) * 500)},${Math.round(pos.getZ(i) * 500)}`;
    let v = ids.get(key);
    if (v === undefined) ids.set(key, (v = ids.size));
    id[i] = v;
  }
  const V = (i, t) => t.fromBufferAttribute(pos, i);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const N = new Float32Array(n); // üçgen başına normal (3 köşe = 3 sayı)
  const edges = new Map();
  const span = ids.size + 1;
  for (let t = 0; t < n; t += 3) {
    V(t, a);
    b.copy(V(t + 1, b)).sub(a);
    c.copy(V(t + 2, c)).sub(a);
    b.cross(c);
    const area2 = b.length() || 1e-9;
    b.multiplyScalar(1 / area2).toArray(N, t);
    for (let k = 0; k < 3; k++) {
      const i = t + ((k + 1) % 3);
      const j = t + ((k + 2) % 3);
      const key = Math.min(id[i], id[j]) * span + Math.max(id[i], id[j]);
      const e = edges.get(key);
      if (e) e.push(t + k);
      else edges.set(key, [t + k]);
      out[(t + k) * 3 + k] = area2 / (V(i, a).distanceTo(V(j, c)) || 1e-9);
      V(t, a);
    }
  }
  const setAll = (v, f) => {
    const t = v - (v % 3);
    const k = v % 3;
    const h = out[v * 3 + k];
    for (let q = 0; q < 3; q++) out[(t + q) * 3 + k] = f === 0 ? FAR : q === k ? h * f : 0;
  };
  for (const list of edges.values()) {
    let kind = 1;
    if (list.length >= 2) {
      const [u, w] = list;
      const tu = u - (u % 3);
      const tw = w - (w % 3);
      const dot = N[tu] * N[tw] + N[tu + 1] * N[tw + 1] + N[tu + 2] * N[tw + 2];
      if (dot > 0.996) kind = 0;
      else {
        V(w, a).sub(V(tu + ((u + 1) % 3), b));
        kind = a.x * N[tu] + a.y * N[tu + 1] + a.z * N[tu + 2] > 1e-5 ? -1 : 1;
      }
    }
    for (const v of list) setAll(v, kind);
  }
  return out;
}

/**
 * Blender modelini kâğıt geometrisine çevirir.
 * @param {string} name
 * @param {Record<string, number>} pal yuva → renk
 * @param {{glow?:object, tint?:object, print?:object, colors?:object, scale?:number, folds?:boolean}} o
 *   glow: yuva → parlaklık; tint: yuva → örnek renginden etkilenme (0..1); print: yuva → baskı deseni gücü
 */
export function paperGeo(name, pal, { glow = {}, tint = {}, print = {}, colors = {}, folds = true } = {}) {
  const geos = modelGeometries(name);
  if (!geos) return new THREE.BufferGeometry();
  const parts = [];
  for (const [slot, g] of Object.entries(geos)) {
    const p = kit.part(g, colors[slot] ?? pal[slot] ?? 0xffffff);
    g.dispose();
    if (glow[slot]) boost(p, glow[slot]);
    const uv = p.attributes.uv.array;
    for (let i = 0; i < uv.length; i += 2) {
      uv[i] = tint[slot] ?? 0;
      uv[i + 1] = print[slot] ?? 0;
    }
    parts.push(p);
  }
  const geo = kit.merge(parts);
  if (folds) geo.setAttribute('aFold', new THREE.BufferAttribute(foldAttribute(geo), 3));
  return geo;
}

let washi = null;
/** Washi dokusu: R = lif ve bulutlanma, G = altın varak zerresi, B = asanoha (kenevir yaprağı) baskı çizgisi. */
function washiTexture() {
  if (washi) return washi;
  const S = 256;
  const f = new Float32Array(S * S).fill(0.5);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const wrap = (v) => ((v % S) + S) % S;
  // bulutlanma: birkaç dalga boyunda sarılan kosinüsler
  const waves = Array.from({ length: 14 }, () => [Math.ceil(rnd() * 7) * (rnd() < 0.5 ? -1 : 1), Math.ceil(rnd() * 7), rnd() * 6.28, 0.02 + rnd() * 0.02]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0;
    for (const [kx, ky, p, a] of waves) v += Math.cos(((kx * x + ky * y) / S) * 6.2832 + p) * a;
    f[y * S + x] += v + (rnd() - 0.5) * 0.08;
  }
  // uzun, kıvrık lifler
  for (let i = 0; i < 260; i++) {
    let x = rnd() * S;
    let y = rnd() * S;
    let a = rnd() * 6.28;
    const bend = (rnd() - 0.5) * 0.06;
    const k = (rnd() < 0.62 ? 1 : -1) * (0.12 + rnd() * 0.26);
    const len = 14 + rnd() * 46;
    for (let s = 0; s < len; s++) {
      f[(wrap(y) | 0) * S + (wrap(x) | 0)] += k * Math.sin((Math.PI * s) / len);
      x += Math.cos(a);
      y += Math.sin(a);
      a += bend;
    }
  }
  const px = new Uint8Array(S * S * 4);
  const seg = (qx, qy, ax, ay, bx, by) => {
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((qx - ax) * dx + (qy - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(qx - ax - dx * t, qy - ay - dy * t);
  };
  // asanoha: eşkenar üçgenler; her üçgenin köşesinden ağırlık merkezine çizgi (döşenir: 4 × 2 sıra, hafif basık)
  const W = S / 4;
  const H = S / 4;
  const asanoha = (x, y) => {
    let d = 99;
    const row = Math.floor(y / H);
    const oy = y - row * H;
    for (let c = -1; c <= 1; c++) for (const up of [true, false]) {
      const base = (Math.floor(x / W) + c + (row % 2 ? 0.5 : 0) + (up ? 0 : 0.5)) * W;
      const P = up ? [[base, H], [base + W, H], [base + W / 2, 0]] : [[base, 0], [base + W, 0], [base + W / 2, H]];
      const g = [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3];
      for (let e = 0; e < 3; e++) d = Math.min(d, seg(x, oy, ...P[e], ...g), seg(x, oy, ...P[e], ...P[(e + 1) % 3]));
    }
    return d;
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const o = (y * S + x) * 4;
    px[o] = Math.max(0, Math.min(255, f[y * S + x] * 255));
    px[o + 2] = 255 * Math.max(0, Math.min(1, 1.9 - asanoha(x + 0.5, y + 0.5)));
    px[o + 3] = 255;
  }
  for (let i = 0; i < 90; i++) { // varak zerreleri
    const cx = rnd() * S;
    const cy = rnd() * S;
    const r = 0.8 + rnd() * 1.5;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.abs(x) + Math.abs(y) * 1.3 < r * 1.2) px[((wrap(cy + y) | 0) * S + (wrap(cx + x) | 0)) * 4 + 1] = 255;
  }
  washi = new THREE.DataTexture(px, S, S);
  washi.wrapS = washi.wrapT = THREE.RepeatWrapping;
  washi.magFilter = THREE.LinearFilter;
  washi.minFilter = THREE.LinearMipmapLinearFilter;
  washi.generateMipmaps = true;
  washi.anisotropy = 4;
  washi.needsUpdate = true;
  return washi;
}

/**
 * Kâğıt malzemesi (InstancedMesh ve Mesh). addKind'dan önce çağrılır; BiomeBase.patch bu eklentiyi korur.
 * @param {{line?:number, soft?:number, grain?:number, through?:number, motion?:string, key?:string}} o
 *   line: kat izi genişliği (m), soft: vadi katı gölgesinin yayılımı (m), grain: doku sıklığı (1/m),
 *   through: arkadan gelen güneşi geçirme, motion: `transformed` üzerinde köşe hareketi (key ile adlandırılır)
 */
export function paperMaterial({ line = 0.03, soft = 0.25, grain = 0.45, through = 0.5, motion = '', key = '' } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
  const tex = { value: washiTexture() };
  const n = (v) => v.toFixed(4);
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uWashi = tex;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aFold; varying vec3 vFold; varying vec2 vPap; varying vec3 vOP; varying vec3 vON;')
      .replace('#include <color_vertex>', `
  vColor = vec3(1.0);
  vColor *= color;
  #ifdef USE_INSTANCING_COLOR
    vColor.xyz *= mix(vec3(1.0), instanceColor.xyz, uv.x);
  #endif
  float pScale = 1.0;
  #ifdef USE_INSTANCING
    pScale = length(instanceMatrix[1].xyz);
  #endif
  vFold = aFold * pScale; vPap = uv; vOP = position * pScale; vON = normal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${motion}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uWashi; varying vec3 vFold; varying vec2 vPap; varying vec3 vOP; varying vec3 vON;')
      .replace('#include <color_fragment>', `
  float pGlow = step(1.001, max(max(vColor.r, vColor.g), vColor.b));
  vec3 pCol = vColor.rgb;
  vec3 pd = abs(vFold);
  vec3 pw = max(fwidth(vFold), vec3(1e-4));
  vec3 ln = (1.0 - smoothstep(vec3(${n(line)}) * 0.5, vec3(${n(line)}) * 0.5 + pw * 1.3, pd)) * clamp(vec3(${n(line)}) * 1.6 / pw, 0.0, 1.0);
  vec3 mt = step(0.0, vFold);
  float ridge = max(max(ln.x * mt.x, ln.y * mt.y), ln.z * mt.z);
  vec3 vl = (1.0 - mt) * step(pd, vec3(500.0));
  float valley = max(max(ln.x * vl.x, ln.y * vl.y), ln.z * vl.z);
  vec3 sh = exp(-pd / ${n(soft)}) * vl;
  float valleySoft = max(max(sh.x, sh.y), sh.z);
  vec3 an = abs(vON);
  vec2 pq = an.y > max(an.x, an.z) ? vOP.xz : an.x > an.z ? vOP.zy : vOP.xy;
  vec3 tx = texture2D(uWashi, pq * ${n(grain)}).rgb;
  float lum = dot(pCol, vec3(0.3, 0.6, 0.1));
  pCol *= 0.80 + 0.40 * tx.r;
  pCol = mix(pCol, mix(pCol * 1.5 + 0.10, vec3(0.86, 0.62, 0.26), step(lum, 0.16) * 0.7), tx.b * vPap.y * 0.6);
  pCol = mix(pCol, vec3(0.90, 0.66, 0.26), tx.g * 0.5 * vPap.y);
  pCol = mix(pCol, pCol * 0.6 + vec3(0.42, 0.39, 0.34), ridge * 0.55);
  pCol *= 1.0 - 0.34 * valley - 0.20 * valleySoft;
  diffuseColor.rgb *= pCol * (1.0 - pGlow);`)
      .replace('#include <emissivemap_fragment>', `
  totalEmissiveRadiance += vColor.rgb * pGlow * (0.75 + 0.5 * tx.r) * (1.0 - 0.35 * max(valley, ridge));
  #if NUM_DIR_LIGHTS > 0
    totalEmissiveRadiance += diffuseColor.rgb * directionalLights[0].color * max(0.0, -dot(normal, directionalLights[0].direction)) * ${n(through)} * 0.3183 * (0.7 + 0.6 * tx.r);
  #endif`);
  };
  m.customProgramCacheKey = () => `paper:${[line, soft, grain, through].join()}:${key}`;
  return m;
}

/** addKind dışındaki kâğıt canlılar için uTime'ı tanımlar; örnek numarası iId ile okunur. */
export function lifeTime(mat, uTime) {
  const own = mat.onBeforeCompile;
  const ownKey = mat.customProgramCacheKey();
  mat.onBeforeCompile = (shader, renderer) => {
    own.call(mat, shader, renderer);
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
uniform float uTime;
#ifdef USE_INSTANCING
  #define iId float(gl_InstanceID)
#else
  #define iId 0.0
#endif`);
  };
  mat.customProgramCacheKey = () => `${ownKey}|life`;
  return mat;
}
