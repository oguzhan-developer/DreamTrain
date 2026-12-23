// 9.3 NEON ŞEHİR — yağmurlu gecede rayın iki yanında uzanan ıslak bir ana cadde.
// Sahne Blender modelleriyle kurulur (tools/blender/neon_bina.py, neon_sokak.py, neon_uzak.py → public/models/neon_*.glb):
// omuz omuza farklı yaşta binalar, arkada kuleler, rayın üstünde yaya köprüsü ya da metrolu çelik viyadük, sokak lambaları,
// telli direkler, ağaçlar, trafik, şemsiyeli yayalar; uzakta sise karışan ışıklı ufuk. Tabelalarda yazı yoktur.
// Pencerelerin içi (oda, perde, raf, açık/kapalı ışık) gölgelendiricide her bina örneği için ayrı hesaplanır (cityMaterial).
// Sokak lambaları sabit ızgaradadır (LAMP): duvarlar ve ıslak zemin (Ground.js desen 16) aynı ızgaradan ışık alır.
// Model yoksa (ör. testte) tür boş geometriyle kurulur.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';
import { hasModel, modelGeometries } from '../../core/AssetManager.js';
import { modelGeo, shadeFar } from '../modelGeo.js';
import { BIOMES } from '../../config/biomeConfig.js';

const { part, merge, PRIM } = kit;
const GY = BIOMES.neon.ground.y;
const FOG = BIOMES.neon.palette.fogColor;

// Blender paletiyle aynı adlar (tools/blender/neon_ortak.py PAL)
const COL = {
  beton: 0x8f9194, beton_koyu: 0x5f646b, siva: 0xb9aa90, karo: 0x7d9499, tugla: 0x7d5547, tas: 0xaaa091,
  metal: 0x727b84, metal_koyu: 0x363c44, cerceve: 0x262b32, ahsap: 0x74503a, kiremit: 0x3c4853,
  tente_kirmizi: 0xa83c32, tente_yesil: 0x2f6f5b, tente_sari: 0xc99b42, kumas: 0xcdc6ba, kumas_mavi: 0x54708f,
  yaprak: 0x3f6f43, govde: 0x4a3b30, lastik: 0x17181b, boya: 0xd8dade, cam: 0x1b2632, krom: 0xb6bec6,
  palto: 0xc4c8cf, pantolon: 0x2c313b, ten: 0xc99b7c,
  isik: 0xffc27a, isik_soguk: 0xdcebff, far: 0xfff1d6, stop: 0xff2a22, uyari: 0xff3528,
  neon_mercan: 0xff5647, neon_turkuaz: 0x35dccb, neon_kehribar: 0xffae42, neon_mor: 0x9a78ff, neon_beyaz: 0xffeede,
};
/** Işıyan yuvaların parlaklığı. */
const GLOW = { isik: 2.6, isik_soguk: 1.7, far: 4.5, stop: 2.4, uyari: 4, neon_mercan: 1.9, neon_turkuaz: 1.5, neon_kehribar: 1.8, neon_mor: 1.8, neon_beyaz: 1.4 };
/** Yuva türü (uv.x): 0 yüzey, 1 sabit ışık, 2 ev, 3 ofis, 4 dükkân, 5 ekran, 6 yanıp sönen ikaz. Pencerelerde renk = (kimlik, u, v). */
const PANE = { p_ev: 2, p_ofis: 3, p_dukkan: 4, p_ekran: 5 };

/** Lamba ızgarası (m): başın |x|'i ve yüksekliği, ray boyunca aralık; Ground.js desen 16 aynı sayıları kullanır. */
const LAMP = { x: 15.5, y: GY + 7.9, step: 30, off: 15 };
const FRONT = 21.5; // cadde sırasının ön yüzü
const KERB = 17.7;
/** Ön yüzü (+Z) raya çeviren açı. */
const face = (x) => (x > 0 ? -Math.PI / 2 : Math.PI / 2);
/** Zemin ağının (7,14 m aralıklı köşeler) yoldaki yüksekliği: ray kenarına doğru hafifçe iner. */
const roadY = (x) => {
  const a = Math.abs(x);
  return GY + (a < 7.14 ? -0.6 : a < 14.29 ? -0.6 + ((a - 7.14) / 7.15) * 0.437 : -0.163 + (Math.min(a - 14.29, 7.14) / 7.14) * 0.163);
};

/**
 * Modeli tek geometriye çevirir; yuva türünü uv.x'e, "örnek rengi uygulansın mı" bilgisini uv.y'ye yazar.
 * @param {string} name @param {string[]|null} tint örnek renginin boyadığı yuvalar (null = bütün yüzeyler)
 */
function cityGeo(name, tint = null) {
  const geos = modelGeometries(name);
  if (!geos) return new THREE.BufferGeometry();
  const parts = [];
  for (const [slot, g] of Object.entries(geos)) {
    const pane = PANE[slot];
    const p = part(g, pane ? 0xffffff : COL[slot] ?? 0xffffff);
    g.dispose();
    const k = GLOW[slot];
    const type = pane ?? (slot === 'uyari' ? 6 : k ? 1 : 0);
    const c = p.attributes.color.array;
    if (k) for (let i = 0; i < c.length; i++) c[i] *= k;
    const uv = p.attributes.uv;
    const tinted = type === 0 && (!tint || tint.includes(slot)) ? 1 : 0;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, type, tinted);
    parts.push(p);
  }
  return merge(parts);
}

const CITY_FRAG = /* glsl */ `
varying float vSlot; varying float vSeed; varying vec3 vWP; varying vec3 vLN; varying vec3 vLV; uniform float uCityT;
float ch(float a, float b) { vec3 p = fract(vec3(a, b, a) * vec3(0.1031, 0.1130, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }

/** Dev ekran: yazısız, ağır akan renk alanı ve süzülen halkalar. */
vec3 screenArt(vec2 q, float id) {
  float t = uCityT * 0.22 + id * 9.0;
  vec2 p = (q - 0.5) * vec2(1.4, 1.9);
  float w = sin(p.x * 3.1 + t) + sin(p.y * 4.2 - t * 1.3 + p.x * 2.0) + sin((p.x + p.y) * 2.6 + t * 0.7);
  vec3 a = mix(vec3(0.02, 0.10, 0.22), vec3(0.05, 0.45, 0.50), smoothstep(-1.6, 1.2, w));
  a = mix(a, vec3(0.95, 0.34, 0.20), smoothstep(0.7, 2.4, w) * 0.85);
  for (int i = 0; i < 3; i++) {
    float f = float(i);
    vec2 c = vec2(sin(t * (0.6 + f * 0.17) + f * 2.1) * 0.5, cos(t * (0.5 + f * 0.13) + f * 1.3) * 0.65);
    float d = length(p - c);
    a += vec3(1.0, 0.75, 0.5) * exp(-pow((d - 0.16 - 0.05 * f) * 26.0, 2.0)) * 0.5;
  }
  return a;
}

/** Pencerenin arkası: ışın odanın duvarına, tavanına ya da eşyasına çarpar (oda derinliği gerçekmiş gibi kayar). */
vec3 windowLight(int kind, float id, vec2 q) {
  float n = floor(id * 255.0 + 0.5);
  float a = ch(n, vSeed), b = ch(n + 7.0, vSeed + 3.0), c = ch(n + 13.0, vSeed + 11.0);
  float px = max(fwidth(q.x), fwidth(q.y));
  float far = smoothstep(0.06, 0.35, px);
  if (kind == 5) {
    vec3 s = screenArt(q, id);
    vec2 g = abs(fract(q * vec2(180.0, 150.0)) - 0.5);
    float dots = mix(smoothstep(0.5, 0.3, max(g.x, g.y)) * 1.5, 1.0, smoothstep(0.12, 0.45, px * 170.0));
    return s * dots * 1.25;
  }
  vec3 N = normalize(vLN);
  vec3 D = normalize(vLV);
  float dn = max(-dot(D, N), 0.10);
  vec2 s = vec2(dot(D, cross(vec3(0.0, 1.0, 0.0), N)), D.y) / dn;
  float depth = kind == 4 ? 1.1 : 0.8;
  vec2 tt = (step(0.0, s) - q) / (abs(s) + 1e-4) * sign(s + 1e-5) ;
  tt = max(tt, 0.0);
  float tm = min(depth, min(tt.x, tt.y));
  vec2 h = q + s * tm;
  float dz = tm / depth;                       // 0 cam, 1 arka duvar
  bool back = tm >= depth - 1e-3;
  bool side = !back && tt.x < tt.y;
  bool ceil = !back && !side && s.y > 0.0;
  float fr = kind == 4 ? 0.0 : 1.0 - smoothstep(0.018, 0.018 + px, min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y)));
  fr = max(fr, kind == 2 ? 1.0 - smoothstep(0.012, 0.012 + px, abs(q.x - 0.5)) : 0.0);
  vec3 dark = vec3(0.010, 0.014, 0.022);
  float gl = pow(1.0 - clamp(dn, 0.0, 1.0), 3.0);
  vec3 off = mix(dark, vec3(0.055, 0.062, 0.085), gl) + vec3(0.03, 0.022, 0.014) * c * c;

  if (kind == 4) {                             // dükkân: raflar, tezgâh, tavan spotları
    vec3 lc = b < 0.45 ? vec3(1.0, 0.66, 0.36) : b < 0.7 ? vec3(1.0, 0.80, 0.58) : b < 0.86 ? vec3(0.80, 0.93, 1.0) : vec3(1.0, 0.56, 0.42);
    float u = side ? dz : h.x;
    float keep = 1.0 - far;
    vec3 r = lc * (back ? 0.62 : side ? 0.42 : ceil ? 0.70 : 0.22);
    if (ceil) {
      vec2 sp = fract(vec2(h.x * 4.0, dz * 3.0)) - 0.5;
      r = lc * (0.30 + 2.4 * exp(-dot(sp, sp) * 30.0));
    } else if (back || side) {
      r *= 0.55 + 0.6 * h.y;
      if (c < 0.42) {                          // kafe: ahşap duvar, sarkıt lambalar, masa silueti
        r *= vec3(0.72, 0.55, 0.42);
        vec2 lp = vec2((fract(u * 4.0) - 0.5) * 0.5, h.y - 0.68);
        r += lc * (exp(-dot(lp, lp) * 900.0) * 2.6 + exp(-dot(lp, lp) * 30.0) * 0.45) * keep;
        r *= mix(1.0, 0.22, step(h.y, 0.20 + 0.20 * step(0.55, ch(floor(u * 7.0), n))) * keep);
      } else if (c < 0.82) {                   // market: sıkışık raflar
        vec2 g = vec2(u * 17.0, h.y * 6.5);
        vec2 cell = floor(g);
        vec2 cf = fract(g);
        float it = ch(cell.x + n * 3.0, cell.y + vSeed);
        float grp = ch(floor(cell.x / 3.0) + n, cell.y + 40.0); // aynı ürün üçer üçer durur
        vec3 good = mix(vec3(0.62, 0.56, 0.46), max(0.38 + 0.42 * cos(6.283 * (grp * 0.62 - 0.08 + vec3(0.0, 0.18, 0.36))), 0.05), 0.75);
        float on = step(0.12, cf.x) * step(cf.x, 0.90) * step(0.14, cf.y) * step(cf.y, 0.50 + 0.40 * it) * step(h.y, 0.76) * step(0.12, it);
        float shelf = step(cf.y, 0.12) * step(h.y, 0.80);
        vec3 rr = r * mix(0.42, 1.0, step(0.76, h.y));
        rr = mix(rr, good * lc * (0.45 + 0.4 * h.y), on);
        rr = mix(rr, lc * 0.62, shelf);
        r = mix(r * 0.75, rr, keep);
      } else {                                 // butik: ışıklı nişler, askı silueti
        float nic = smoothstep(0.42, 0.36, abs(fract(u * 3.0) - 0.5)) * smoothstep(0.86, 0.80, h.y) * step(0.12, h.y);
        r *= 0.55 + 0.75 * nic;
        float bar = step(abs(fract(u * 15.0) - 0.5), 0.36) * nic * step(h.y, 0.62) * step(0.26 + 0.1 * ch(floor(u * 15.0), n), h.y);
        r = mix(r, (0.30 + 0.35 * cos(6.283 * (ch(floor(u * 15.0), n + 2.0) * 0.4 + vec3(0.55, 0.62, 0.70)))) * lc * 0.6, bar * keep);
      }
    }
    return mix(r, lc * 0.46, far * 0.7) * (0.75 + 0.5 * a) * 1.25;
  }

  float lit = step(a, kind == 2 ? 0.40 : 0.46);
  vec3 lc = kind == 2
    ? (b < 0.80 ? mix(vec3(1.0, 0.52, 0.22), vec3(1.0, 0.76, 0.48), c) : vec3(0.66, 0.82, 1.0))
    : (b < 0.70 ? mix(vec3(0.74, 0.88, 1.0), vec3(0.95, 0.97, 0.92), c) : vec3(1.0, 0.74, 0.45));
  float room = back ? 0.80 : side ? 0.52 : ceil ? 0.90 : 0.28;
  float lx = side ? (s.x > 0.0 ? 1.0 : 0.0) : h.x;
  float ld = length(vec2((lx - 0.5) * 1.2, (h.y - 1.0) * 1.1)) + abs(dz - 0.5) * 0.5;
  room *= 0.45 + 1.1 * exp(-ld * ld * 2.6);
  if (kind == 3 && ceil) room = 0.35 + 1.3 * smoothstep(0.32, 0.22, abs(fract(dz * 3.0) - 0.5)) * step(0.12, h.x) * step(h.x, 0.88);
  if (back || side) {                          // eşya silueti
    float u = side ? dz : h.x;
    float hh = 0.16 + 0.42 * ch(floor(u * 4.0) + n, vSeed + 5.0) * step(0.3, ch(floor(u * 4.0) + n, vSeed + 9.0));
    room *= mix(1.0, 0.30, step(h.y, hh) * (1.0 - far));
  }
  vec3 col = lc * room;
  if (kind == 2) {                             // perde: kumaş ışığı süzer
    float open = c < 0.35 ? 0.0 : c < 0.8 ? 0.35 + c * 0.6 : 1.2;
    float cur = smoothstep(open - 0.03, open + 0.03, abs(q.x - 0.5) * 2.0);
    float fold = 0.78 + 0.22 * sin(q.x * 58.0 + n) * (1.0 - smoothstep(0.02, 0.06, px));
    col = mix(col, mix(lc, vec3(1.0, 0.82, 0.62), 0.35) * 0.46 * fold * (0.7 + 0.45 * q.y), cur);
  } else {                                     // stor
    float drop = 1.0 - 0.75 * c * step(0.45, b);
    col = mix(col, lc * 0.42, step(drop, q.y));
  }
  col = mix(col, lc * 0.42, far * 0.75);
  col *= 0.35 + 0.95 * b * b + 0.25 * a;
  if (kind == 2 && b > 0.955) col = vec3(0.35, 0.55, 1.0) * (0.35 + 0.25 * sin(uCityT * 7.0 + n) * sin(uCityT * 3.3)); // televizyon
  return mix(off, col, lit) * (1.0 - 0.85 * fr);
}

/** Sokak lambaları ve dükkân ışığının yüzeye düşen payı (diffuse çarpanı). */
vec3 streetLight(vec3 p, vec3 n) {
  float sx = p.x < 0.0 ? -1.0 : 1.0;
  float lz = -(floor(-p.z / ${LAMP.step.toFixed(1)}) * ${LAMP.step.toFixed(1)} + ${LAMP.off.toFixed(1)});
  vec3 d = vec3(sx * ${LAMP.x.toFixed(1)}, ${LAMP.y.toFixed(2)}, lz) - p;
  float r2 = dot(d, d);
  float a = max(dot(n, d) / sqrt(r2), 0.0) * 34.0 / (10.0 + r2);
  vec3 e = vec3(sx * 18.9, ${(GY + 3.3).toFixed(2)}, lz) - p;
  float q2 = dot(e, e);
  a += max(dot(n, e) / sqrt(q2) * 0.8 + 0.2, 0.0) * 5.0 / (1.5 + q2);
  float h = max(p.y - ${GY.toFixed(2)}, 0.0);
  float spill = exp(-h * 0.20) * (0.5 + 0.5 * max(-n.y, 0.0) + 0.3 * max(-n.x * sx, 0.0));
  return vec3(1.0, 0.73, 0.46) * a + vec3(0.62, 0.40, 0.26) * spill * 0.75 + vec3(0.10, 0.12, 0.18) * exp(-h * 0.03);
}
`;

/** Şehrin ortak malzemesi: pencere, ışık, yağmurda parlayan yüzey, lamba ışığı. */
function cityMaterial(uTime, opts = {}, motionGLSL = '', key = '') {
  const mat = kit.vcStandard({ roughness: 0.62, metalness: 0, ...opts });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCityT = uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vSlot; varying float vSeed; varying vec3 vWP; varying vec3 vLN; varying vec3 vLV;')
      .replace('#include <color_vertex>', `#include <color_vertex>
#ifdef USE_INSTANCING_COLOR
  if (uv.y < 0.5) vColor.rgb = color.rgb;
#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${motionGLSL}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
  vSlot = uv.x;
  vec4 cityP = vec4(transformed, 1.0);
  mat3 cityR = mat3(1.0);
#ifdef USE_INSTANCING
  cityP = instanceMatrix * cityP;
  cityR = mat3(instanceMatrix);
#endif
  vSeed = floor(mod(abs(iPos.z) * 3.17 + abs(iPos.x) * 1.31, 997.0));
  vWP = (modelMatrix * cityP).xyz;
  vLN = normal;
  vLV = (vWP - cameraPosition) * cityR;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${CITY_FRAG}`)
      .replace('#include <color_fragment>', `
  int slot = int(vSlot + 0.5);
  vec3 cityGlow = vec3(0.0);
  if (slot == 0) diffuseColor.rgb *= vColor.rgb;
  else {
    diffuseColor.rgb = vec3(0.012);
    if (slot == 1) cityGlow = vColor.rgb;
    else if (slot == 6) cityGlow = vColor.rgb * smoothstep(0.1, 0.5, sin(uCityT * 2.2 + vSeed));
    else cityGlow = windowLight(slot, vColor.r, vColor.gb);
  }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  vec3 cityN = inverseTransformDirection(normal, viewMatrix);
  totalEmissiveRadiance += cityGlow + diffuseColor.rgb * streetLight(vWP, cityN);
  if (slot == 0) { // ıslak yüzey: ufkun soluk ışığı eğik bakışta parlar
    float wet = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 4.0) * (0.35 + 0.65 * max(cityN.y, 0.0));
    totalEmissiveRadiance += vec3(0.16, 0.17, 0.24) * wet;
  }`);
  };
  mat.customProgramCacheKey = () => `neon:city${key}`;
  return mat;
}

/** addKind dışındaki örnekli canlılara iPos ve uTime sağlar (BiomeBase.patch'in karşılığı). */
function lifeMaterial(mat, uTime) {
  const own = mat.onBeforeCompile;
  const ownKey = mat.customProgramCacheKey();
  mat.onBeforeCompile = (shader, renderer) => {
    own.call(mat, shader, renderer);
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vec3 iPos = vec3(float(gl_InstanceID) * 3.7, 0.0, float(gl_InstanceID) * 1.9);');
  };
  mat.customProgramCacheKey = () => `${ownKey}|life`;
  return mat;
}

/** Yürüyüş: bacaklar kalçadan sallanır, gövde adımla hafifçe yükselir. */
const WALK = `
  float wp = uTime * 5.2 + iPos.x;
  float leg = smoothstep(0.86, 0.1, position.y) * step(abs(position.x), 0.2);
  transformed.z += sin(wp) * sign(position.x) * leg * 0.30;
  transformed.y += abs(cos(wp)) * 0.035;
  transformed.x += sin(wp) * 0.02 * smoothstep(0.8, 1.6, position.y);`;
/** Metro: viyadükte bir uçtan öbürüne gider, uçların dışında gizlenir. */
const RIDE = `
  float ms = fract(iPos.z * 0.137);
  float mx = mod(uTime * 15.0 + ms * 460.0, 460.0) - 230.0;
  transformed.x += (ms < 0.5 ? -1.0 : 1.0) * mx;
  if (abs(mx) > 108.0) transformed *= 0.0;`;

/** Cadde sırası: model adı, cephe genişliği, seçilme ağırlığı, örnek renkleri. */
const LOTS = {
  apartman: { w: 15.2, k: 3, tints: [0xffffff, 0xe6d8d0, 0xcfd8dc, 0xe0c8b0] },
  tugla: { w: 13.2, k: 3, tints: [0xffffff, 0xe0d0c8, 0xc8b8b0, 0xf0e0d0] },
  carsi: { w: 11.2, k: 3, tints: [0xffffff, 0xd8e4e0, 0xe8dcd0] },
  ofis: { w: 19.2, k: 1.6, tints: [0xffffff, 0xd0dce8, 0xe8e0d8] },
  magaza: { w: 21.6, k: 1.2, tints: [0xffffff, 0xe0e0e8] },
  lokanta: { w: 11.4, k: 2, tints: [0xffffff, 0xe8d8c8] },
};
const NAMES = Object.keys(LOTS);
const DETAILED = ['apartman', 'tugla', 'carsi']; // neon_<ad>_uzak modeli olanlar
const NEAR = [-40, 190]; // ayrıntılı modelin çizildiği aralık (kameraya göre, m)
const CROSS_D = 52; // üst geçidin chunk içindeki yeri (lambalar 15/45/75, direkler 0/30/60 ile çakışmaz)

// ------------------------------------------------------------------ dron gösterisi biçimleri
/** Kırıklı çizgilere eşit aralıkla nokta dizer. lines: [renk, [x, y, z]...] */
function alongLines(lines, n) {
  const segs = [];
  let total = 0;
  for (const [c, ...p] of lines) {
    for (let i = 1; i < p.length; i++) {
      const L = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]);
      segs.push([p[i - 1], p[i], c, L]);
      total += L;
    }
  }
  const out = [];
  let k = 0;
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const at = ((i + 0.5) / n) * total;
    while (at > acc + segs[k][3]) acc += segs[k++][3];
    const [a, b, c, L] = segs[k];
    const u = (at - acc) / L;
    out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, c]);
  }
  return out;
}

function droneShapes(N) {
  const WARM = 0xffb45a;
  const WHITE = 0xfff2e0;
  const TEAL = 0x58e6d8;
  const RED = 0xff6a50;
  const pack = (list, wing = () => 0) => ({ p: Float32Array.from(list.flatMap((q) => q.slice(0, 3))), c: list.map((q) => q[3]), wing: list.map(wing) });
  const circle = (x, y, r, z, c, n = 20) => [c, ...Array.from({ length: n + 1 }, (_, i) => [x + r * Math.cos((i / n) * 6.2832), y + r * Math.sin((i / n) * 6.2832), z])];
  // kalkış: çatılarda ızgara
  const pad = Array.from({ length: N }, (_, i) => [((i % 38) - 18.5) * 3.4, -46 + (i % 5) * 1.5, (Math.floor(i / 38) - 10) * 3, WHITE]);
  // buharlı lokomotif ve iki vagon: iki yan yüz + tavan bağları
  const train = [];
  for (const z of [-3.2, 3.2]) {
    train.push(
      [WHITE, [-41, 3, z], [-41, 11, z], [-37, 13, z], [-22, 13, z], [-22, 3, z], [-41, 3, z]], // kazan
      [WHITE, [-22, 3, z], [-22, 19, z], [-10, 19, z], [-10, 3, z], [-22, 3, z]], // kabin
      [WARM, [-19.5, 11, z], [-19.5, 16.5, z], [-12.5, 16.5, z], [-12.5, 11, z], [-19.5, 11, z]],
      [RED, [-46, 0, z], [-41, 3, z]],
      ...[-36, -27.5, -16].map((x) => circle(x, 0.5, 3.4, z, RED)),
      [TEAL, [-36, 0.5, z], [-16, 0.5, z]],
    );
    for (const x0 of [-6, 21]) {
      train.push([TEAL, [x0, 3, z], [x0, 16, z], [x0 + 23, 16, z], [x0 + 23, 3, z], [x0, 3, z]], circle(x0 + 5, 0.8, 2.3, z, RED, 14), circle(x0 + 18, 0.8, 2.3, z, RED, 14));
      for (let i = 0; i < 4; i++) train.push([WARM, [x0 + 2.4 + i * 5, 8, z], [x0 + 2.4 + i * 5, 13, z], [x0 + 5.6 + i * 5, 13, z], [x0 + 5.6 + i * 5, 8, z], [x0 + 2.4 + i * 5, 8, z]]);
    }
  }
  train.push([WHITE, [-36, 13, 0], [-37.5, 20, 0], [-32.5, 20, 0], [-34, 13, 0]], circle(-31, 26, 3, 0, WHITE), circle(-23, 32, 4.4, 0, WHITE), circle(-11, 38, 6, 0, WHITE));
  for (const x of [-22, -10, -6, 17, 21, 44]) train.push([WHITE, [x, x < -8 ? 19 : 16, -3.2], [x, x < -8 ? 19 : 16, 3.2]]);
  // turna: gövde, uzun boyun, açık kanat telekleri (kanat açıklığı x boyunca)
  const bird = [
    [WHITE, [0, 4, -16], [0, 5.5, -8], [0, 6, 0], [0, 5, 8], [0, 7, 15], [0, 11, 21], [0, 12.5, 25]],
    [WHITE, [0, 3, -14], [0, 2, -4], [0, 2.5, 6], [0, 5.5, 14]],
    [RED, [0, 12.5, 25], [0, 13.6, 26], [0, 12.2, 27.5], [0, 11.6, 31]],
    [TEAL, [-1, 3, -16], [-1.6, 1, -31]], [TEAL, [1, 3, -16], [1.6, 1, -31]],
  ];
  for (const s of [-1, 1]) {
    bird.push([WHITE, [0, 6, 7], [s * 14, 12, 11], [s * 28, 14, 6], [s * 42, 12, -4]], [WHITE, [0, 5, -7], [s * 12, 8, -6], [s * 26, 10, -9], [s * 42, 12, -4]]);
    for (let i = 1; i < 12; i++) {
      const u = i / 12;
      bird.push([i > 7 ? TEAL : WARM, [s * 42 * u, 6 + 8 * Math.sin(u * 2.4), 8 - 12 * u * u], [s * (42 * u + 1.5), 5 + 7 * u, -7 - 6 * Math.sin(u * 3.1)]]);
    }
  }
  const birdPts = alongLines(bird, N);
  // yandan-önden görünüş: gövde yana döner, boyun ve kanatlar okunur
  const turned = birdPts.map(([x, y, z, c]) => [x * 0.5 - z * 0.95, y * 1.15 + Math.abs(x) * 0.42, z * 0.5 + x * 0.8, c]);
  const stars = Array.from({ length: N }, (_, i) => {
    const a = i * 2.39996;
    const r = 12 + 62 * Math.sqrt(i / N);
    return [Math.cos(a) * r * 1.3, 6 + Math.sin(a) * r * 0.55, Math.sin(i * 7.1) * 24, i % 3 ? WARM : WHITE];
  });
  return [pack(pad), pack(alongLines(train, N)), pack(turned, (q, i) => Math.abs(birdPts[i][0])), pack(stars)];
}

// ------------------------------------------------------------------ yolcu ve engel yardımcıları
const CYAN = 0x3ff0ff;
const MAGENTA = 0xff3fbf;
const PINK = 0xff6ad8;
const AMBER = 0xffb040;
const LIME = 0x8aff6a;
const RING = (() => {
  const g = new THREE.TorusGeometry(0.5, 0.06, 4, 16);
  g.rotateX(Math.PI / 2); // yatay halka
  return g;
})();

/** HDR vertex renkli parça: renk k ile çarpılır, emissiveVC materyalinde kendiliğinden ışır. */
function gpart(geo, color, t, k = 2.2) {
  const g = part(geo, color, t);
  const a = g.attributes.color.array;
  for (let i = 0; i < a.length; i++) a[i] *= k;
  return g;
}

/** Vertex rengi 1'i aşan parçaları emissive yapar: gövde ve ışık tek çizim çağrısında. */
function emissiveVC(mat) {
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey();
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  float evcOn = step(1.001, max(max(vColor.r, vColor.g), vColor.b));
  vec3 evcGlow = vColor.rgb * evcOn;
  diffuseColor.rgb *= 1.0 - evcOn;`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += evcGlow;');
  };
  mat.customProgramCacheKey = () => `${prevKey}|evc`;
  return mat;
}

/** Engel lambası: düz renkli, yoğunluğu her karede ayarlanır. */
function lamp(hex) {
  const m = new THREE.MeshBasicMaterial({ color: hex });
  m.userData.base = new THREE.Color(hex);
  return m;
}
const setLamp = (m, s) => m.color.copy(m.userData.base).multiplyScalar(s);

export default class NeonBiome extends BiomeVisual {
  static id = 'neon';

  /** Chunk'ın sokak planı: üst geçit, iki yandaki parseller. Bütün türler aynı planı okur. */
  plan(c) {
    if (this._plan?.start === c.start) return this._plan;
    const r = c.rng;
    const prev = this._plan?.cross;
    const cross = prev ? null : r.pick(['gecit', 'viyaduk', this._lastCross === 'gecit' ? 'viyaduk' : 'gecit']);
    if (cross) this._lastCross = cross;
    const cd = c.start + CROSS_D;
    const lots = [];
    for (const side of [-1, 1]) {
      let last = this._lastLot?.[side];
      const runs = cross === 'viyaduk' ? [[c.start, cd - 6], [cd + 6, c.end]] : [[c.start, c.end]];
      for (const [a, b] of runs) {
        const row = [];
        let used = 0;
        for (;;) {
          const fit = NAMES.filter((n) => n !== last && LOTS[n].w <= b - a - used - 0.4 && !(n === 'magaza' && row.includes(n)));
          if (!fit.length) break;
          let w = r.next() * fit.reduce((s, n) => s + LOTS[n].k, 0);
          const pick = fit.find((n) => (w -= LOTS[n].k) <= 0) ?? fit[0];
          row.push(pick);
          last = pick;
          used += LOTS[pick].w;
        }
        // artan boşluk ara sokaklara dağılır (biri ötekilerden geniş)
        const slack = b - a - used;
        const wide = r.int(0, row.length);
        const gap = (i) => slack * ((i === wide ? 0.55 : 0) + 0.45 / (row.length + 1));
        let d = a + gap(0);
        row.forEach((name, i) => {
          const w = LOTS[name].w;
          const mid = d + w / 2;
          const stairs = cross === 'gecit' && d < cd + 22 && d + w > cd - 6;
          lots.push({ name, side, d: mid, x: side * (FRONT + (stairs ? 1.7 : r.range(0, 0.5))), color: r.pick(LOTS[name].tints), sy: name === 'lokanta' || name === 'magaza' ? 1 : r.pick([0.9, 1, 1, 1.1]) });
          d += w + gap(i + 1);
        });
      }
      this._lastLot = { ...this._lastLot, [side]: last };
    }
    this._plan = { start: c.start, cross, cd, lots };
    this.crossings[Math.round(c.start / c.len) & 15] = { d: cd, cross };
    return this._plan;
  }

  /** Kaldırımda d noktası üst geçidin ayağına/merdivenine denk geliyor mu? */
  blocked(c, d, pad = 1) {
    const p = this.plan(c);
    if (!p.cross) return false;
    return p.cross === 'gecit' ? d > p.cd - 5 - pad && d < p.cd + 20 + pad : Math.abs(d - p.cd) < 5 + pad;
  }

  populate(slot, start, end, rng) {
    this.slotRange = this.slotRange || [];
    this.slotRange[slot] = [start, end];
    super.populate(slot, start, end, rng);
  }

  /** Uzak sürümü olan türlerde her chunk yakınsa ayrıntılı, uzaksa sade modelle çizilir. */
  pack(kind) {
    if (kind.near === undefined) return super.pack(kind);
    const cam = this.camD ?? 0;
    const all = kind.counts;
    kind.counts = all.map((n, s) => {
      const r = this.slotRange[s];
      return n && (r[1] > cam + NEAR[0] && r[0] < cam + NEAR[1]) === kind.near ? n : 0;
    });
    super.pack(kind);
    kind.counts = all;
  }

  buildProps() {
    this.crossings = [];
    const t = this.uTime;
    const kind = (name, model, perChunk, place, o = {}) => this.addKind({ name, geometry: cityGeo(model, o.tint), material: cityMaterial(t, o.mat, o.motion, o.key), perChunk, place, colors: o.colors });

    // 1) Cadde sırası: her model kendi türü, hepsi ortak plandan yerleşir
    //    ayrıntılı üç binanın uzak sürümü vardır: chunk uzaktayken sade model çizilir (bkz. pack)
    this.lodKinds = [];
    for (const name of NAMES) {
      const put = (c) => {
        for (const l of this.plan(c).lots) if (l.name === name) c.add(l.x, GY, l.d, { rotY: face(l.side), sy: l.sy, color: l.color });
      };
      const full = kind(name, `neon_${name}`, 8, put, { colors: true });
      if (!DETAILED.includes(name)) continue;
      const simple = kind(`${name}Far`, `neon_${name}_uzak`, 8, put, { colors: true });
      full.near = true;
      simple.near = false;
      this.lodKinds.push(full, simple);
    }

    // 2) Arka sıra: iş hanları ve kuleler (viyadük koridoru boş kalır)
    const back = (name, model, n, xMin, xMax, half, tints) => kind(name, model, n, (c) => {
      const p = this.plan(c);
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : -1;
        const x = side * c.rng.range(xMin, xMax);
        let d = c.start + ((i >> 1) + c.rng.range(0.3, 0.7)) * (c.len / Math.ceil(n / 2));
        if (p.cross === 'viyaduk' && Math.abs(d - p.cd) < half + 6) d = p.cd + (d < p.cd ? -1 : 1) * (half + 6);
        c.add(x, GY, d, { rotY: face(x), sy: c.rng.range(0.85, 1.25), color: c.rng.pick(tints) });
      }
    }, { colors: true });
    back('blocks', 'neon_blok', 4, 42, 52, 13, [0xffffff, 0xd8d0c8, 0xc8d0d8]);
    back('glassTowers', 'neon_kule_cam', 2, 72, 120, 13, [0xffffff, 0xc8d8e8, 0xe8dcd0]);
    back('homeTowers', 'neon_kule_konut', 2, 66, 135, 12, [0xffffff, 0xe0d4cc, 0xccd4dc]);

    // 3) Rayın üstünden geçenler (chunk başına en çok biri, art arda gelmez)
    const cross = (name, model, y = 0, o = {}) => kind(name, model, 1, (c) => {
      const p = this.plan(c);
      if (p.cross === (o.on ?? name)) c.add(0, GY + y, p.cd, {});
    }, o);
    cross('gecit', 'neon_gecit');
    cross('viyaduk', 'neon_viyaduk');
    cross('metro', 'neon_metro', 13.4, { on: 'viyaduk', motion: RIDE, key: ':metro' });

    // 4) Kaldırım: lamba ızgarası, telli direkler (sol), ağaçlar (sağ), bordür, ray çiti, köşe setleri
    kind('lamps', 'neon_lamba', 6, (c) => {
      for (let d = LAMP.off; d < c.len; d += LAMP.step) for (const s of [-1, 1]) c.add(s * (LAMP.x + 2.6), GY, c.start + d, { rotY: face(s) });
    });
    kind('poles', 'neon_direk', 3, (c) => {
      for (let d = 0; d < c.len; d += 30) c.add(-18.15, GY, c.start + d, { rotY: face(-1) });
    });
    kind('trees', 'neon_agac', 6, (c) => {
      for (let i = 0; i < 6; i++) {
        const d = c.start + 7.5 + i * 15;
        if (c.rng.chance(0.72) && !this.blocked(c, d, 2)) c.add(18.9, GY + 0.08, d, { rotY: c.rng.range(0, 6.28), scale: c.rng.range(0.8, 1.05) });
      }
    });
    kind('corner', 'neon_kose', 2, (c) => {
      for (const s of [-1, 1]) {
        const d = c.start + c.rng.range(5, 85);
        if (c.rng.chance(0.75) && !this.blocked(c, d, 4)) c.add(s * 20.55, GY + 0.12, d, { rotY: face(s) });
      }
    });
    const strip = (name, model, x, y) => kind(name, model, 12, (c) => {
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) c.add(s * x, y, c.start + 7.5 + i * 15, { rotY: face(s) });
    });
    strip('kerbs', 'neon_bordur', KERB, GY);
    strip('fences', 'neon_cit', 9, roadY(9));
  }

  buildFar() {
    if (!hasModel('neon_ufuk_a')) {
      this.addFar(new THREE.Group(), { parallax: 0 });
      return;
    }
    // Üç yanı saran ufuk: yakın halka daha koyu, uzak halka sise karışır
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const glow = { isik: 1.9, isik_soguk: 1.6, uyari: 3, neon_mercan: 1.8, neon_turkuaz: 1.4, neon_mor: 1.7 };
    const dark = { beton_koyu: 0x2a3040, metal: 0x303848, tas: 0x363844 };
    const make = (m, mix) => shadeFar(modelGeo(m, COL, { mul: glow, colors: dark }), FOG, mix, { base: 0.5 });
    const near = [make('neon_ufuk_a', 0.34), make('neon_ufuk_b', 0.34)];
    const deep = make('neon_ufuk_b', 0.62);
    for (const [geo, x, z, ry, s, par] of [
      [near[0], -30, -640, 0, 1, 0],
      [deep, 330, -760, -0.35, 1.25, 0],
      [deep, -350, -740, 0.4, 1.3, 0],
      [near[1], 330, -330, -1.05, 1, 0.02],
      [near[1], -330, -300, 1.05, 1, 0.02],
      [near[0], 350, 40, -1.6, 1, 0],
      [near[0], -350, 60, 1.6, 1, 0],
    ]) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, GY - 1, z);
      m.rotation.y = ry;
      m.scale.set(s, s, s);
      this.addFar(m, { parallax: par, zMin: -420, zMax: -200 });
    }
  }

  buildLife() {
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    const inst = (model, tint, n, motion, key, colors) => {
      const m = new THREE.InstancedMesh(cityGeo(model, tint), lifeMaterial(cityMaterial(this.uTime, { roughness: 0.4 }, motion, key), this.uTime), n);
      m.frustumCulled = false;
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      const c = new THREE.Color();
      for (let i = 0; i < n; i++) m.setColorAt(i, c.set(colors[i % colors.length]));
      this.life.add(m);
      return m;
    };
    // Trafik: sağdan akar; x > 0 trenle aynı yöne (stop lambaları), x < 0 karşıdan (farlar). hız 0 = park
    this.traffic = [];
    const LANES = [[11.3, 13], [14.2, 9.5], [-11.3, 14], [-14.2, 10.5]];
    for (let i = 0; i < 28; i++) {
      const [x, v] = LANES[i % 4];
      this.traffic.push({ x, v, z: -430 + ((i >> 2) + 0.2 + Math.random() * 0.6) * 67 });
    }
    for (let i = 0; i < 10; i++) this.traffic.push({ x: i % 2 ? 16.45 : -16.45, v: 0, z: -430 + (i + Math.random() * 0.8) * 47 });
    this.traffic.forEach((c, i) => { c.van = i % 5 === 3; });
    const vans = this.traffic.filter((c) => c.van).length;
    this.cars = inst('neon_araba', ['boya'], this.traffic.length - vans, '', ':car', [0xe8e8ec, 0x23272e, 0x8a9098, 0x7a1f1c, 0x1f3550, 0xd8a02c, 0x3a3f46, 0xc8ccd0]);
    this.vans = inst('neon_minibus', ['boya', 'kumas'], vans, '', ':car', [0xf0efe8, 0xcfd8dc, 0xe8dcc0]);
    this.span = 470;

    // Şemsiyeli yayalar
    this.walkers = Array.from({ length: 34 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (18.7 + Math.random() * 1.7), v: (i % 3 ? 1 : -1) * (1.1 + Math.random() * 0.5), z: -300 + i * 9.6 + Math.random() * 6, s: 0.94 + Math.random() * 0.12 }));
    this.people = inst('neon_yaya', ['boya', 'palto'], this.walkers.length, WALK, ':walk', [0x2a2f38, 0xb03a34, 0x2f4a66, 0xd8d4cc, 0x3c5a4c, 0xc8983c, 0x4a4650, 0x7a8894]);
  }

  _put(mesh, i, x, y, z, ry, s = 1) {
    this._e.set(0, ry, 0);
    this._m.compose(this._v.set(x, y, z), this._q.setFromEuler(this._e), this._s.setScalar(s));
    mesh.setMatrixAt(i, this._m);
  }

  updateLife(dt, t, view) {
    const camZ = view.camera.position.z;
    if (Math.abs(-camZ - (this.camD ?? 1e9)) > 15) {
      this.camD = -camZ;
      for (const k of this.lodKinds) this.pack(k);
    }
    const wrap = (z, back, span) => (((z - camZ - back) % span) - span) % span + camZ + back;
    // yalnız bu biyomun (açılmış) chunk'larında görünür: kapının öte yanındaki başka zemine taşmaz
    let lo = Infinity;
    let hi = -Infinity;
    this.slotUsed.forEach((u, i) => {
      if (!u) return;
      lo = Math.min(lo, this.slotRange[i][0]);
      hi = Math.max(hi, this.slotRange[i][1]);
    });
    const shown = (z) => (-z > lo + 3 && -z < hi - 3 && z > this.uRevealZ.value ? 1 : 0);
    let a = 0;
    let b = 0;
    for (const c of this.traffic) {
      c.z = wrap(c.z + (c.x > 0 ? -1 : 1) * c.v * dt, 40, this.span);
      if (c.van) this._put(this.vans, b++, c.x, roadY(c.x), c.z, c.x > 0 ? Math.PI : 0, shown(c.z));
      else this._put(this.cars, a++, c.x, roadY(c.x), c.z, c.x > 0 ? Math.PI : 0, shown(c.z));
    }
    this.cars.instanceMatrix.needsUpdate = true;
    this.vans.instanceMatrix.needsUpdate = true;
    this.walkers.forEach((w, i) => {
      w.z = wrap(w.z + w.v * dt, 25, 330);
      // üst geçidin merdiveni ve ayakları önünde kaldırım kenarına kayar
      let k = 0;
      for (const x of this.crossings) {
        if (!x?.cross) continue;
        const d = -w.z - x.d;
        const [lo, hi] = x.cross === 'gecit' ? [-5, 20] : [-4, 4];
        k = Math.max(k, Math.min(1, Math.max(0, 1 - Math.max(lo - d, d - hi) / 4)));
      }
      const x = Math.sign(w.x) * (Math.abs(w.x) * (1 - k) + 18.45 * k);
      this._put(this.people, i, x, GY + 0.12, w.z, w.v > 0 ? 0 : Math.PI, w.s * shown(w.z));
    });
    this.people.instanceMatrix.needsUpdate = true;
  }

  /** Gökyüzünde ışıklı dron gösterisi: çatılardan yükselen noktalar önce trene, sonra kanat çırpan turnaya dönüşür. */
  createSpectacle(view) {
    const N = 760;
    const pts = droneShapes(N);
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({ map: kit.glowTexture(), size: 2.6, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    mat.color.setScalar(1.7);
    const show = new THREE.Points(geo, mat);
    show.frustumCulled = false;
    view.scene.add(show);
    view.bus?.emit('sfx', { id: 'whoosh' });
    const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
    const A = new THREE.Color();
    const B = new THREE.Color();
    // sahne sırası: çatılar → tren → turna → dağılan yıldızlar
    const STAGES = [{ at: 0, take: 4.2 }, { at: 8.2, take: 2.6 }, { at: 15, take: 3 }];
    const DUR = 18.5;
    let t = 0;
    let stage = -1;
    return {
      update(dt) {
        t += dt;
        const cam = view.camera.position;
        show.position.set(cam.x, 58, cam.z - 215 + t * 2.5);
        while (stage + 1 < STAGES.length && t >= STAGES[stage + 1].at) {
          stage++;
          if (stage) view.bus?.emit('sfx', { id: stage === 1 ? 'chime' : 'sparkle' });
        }
        const { at, take } = STAGES[stage];
        const from = pts[stage];
        const to = pts[stage + 1];
        const flap = Math.sin(t * 2.1);
        for (let i = 0; i < N; i++) {
          const k = ease((t - at - (i % 97) * 0.012) / take);
          const j = i * 3;
          for (let q = 0; q < 3; q++) pos[j + q] = from.p[j + q] + (to.p[j + q] - from.p[j + q]) * k;
          const arc = Math.sin(k * Math.PI);
          pos[j] += Math.sin(i * 1.7) * 7 * arc;
          pos[j + 2] += Math.cos(i * 2.3) * 9 * arc;
          const wing = from.wing[i] * (1 - k) + to.wing[i] * k; // yalnız turnada sıfırdan farklı
          pos[j + 1] += flap * wing * wing * 0.022 + Math.sin(t * 1.3 + i) * 0.12;
          A.setHex(from.c[i]).lerp(B.setHex(to.c[i]), k);
          const tw = 0.8 + 0.2 * Math.sin(t * 6 + i * 2.4);
          col[j] = A.r * tw;
          col[j + 1] = A.g * tw;
          col[j + 2] = A.b * tw;
        }
        geo.attributes.position.needsUpdate = true;
        geo.attributes.color.needsUpdate = true;
        mat.opacity = ease(t / 1.5) * (1 - ease((t - 15.8) / 2.6));
        return t < DUR;
      },
      dispose() {
        view.scene.remove(show);
        geo.dispose();
        mat.dispose();
      },
    };
  }

  // ---------------------------------------------------------------- yolcular
  static passengers = [
    {
      id: 'robot',
      name: 'Robot',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const PI = Math.PI;
        const STEEL = 0xb8c0d0;
        const STEEL_D = 0x9aa2b4;
        const DARK = 0x3a3e4a;
        const pp = k.personParts({ body: 0x8a94a8, skin: DARK, legs: 0x4a5060, head: 0x5a6070, shoes: 0x2a2e38 });
        const ctr = (g) => (g.computeBoundingBox(), g.boundingBox.getCenter(new THREE.Vector3()));
        const sit = ctr(pp[0]).z > 0.13;
        // kol ekseni boyunca nokta ve yön (t<0 bileğe doğru), duruşa göre
        const arm = (x, t) => (sit ? { p: [x * (0.255 - 0.045 * t), 1.045 + 0.878 * t, 0.135 - 0.479 * t], r: [-0.5, 0, x * 0.05] } : { p: [x * (0.255 - 0.055 * t), 1.06 + 0.998 * t, 0], r: [0, 0, x * 0.055] });
        const parts = [
          ...pp,
          // kutu kafa, tepe plakası, kulak cıvataları, boyun bileziği
          pt(P.box, STEEL, { p: [0, 1.62, 0], s: [0.44, 0.38, 0.4] }),
          pt(P.box, STEEL_D, { p: [0, 1.82, 0], s: [0.46, 0.04, 0.42] }),
          pt(P.cylLow, DARK, { p: [0, 1.38, 0], s: [0.16, 0.12, 0.16] }),
          pt(P.cylLow, 0x5a6070, { p: [0, 1.325, 0], s: [0.3, 0.05, 0.3] }),
          // ağız ızgarası
          pt(P.box, DARK, { p: [0, 1.52, 0.202], s: [0.2, 0.05, 0.01] }),
          ...[-0.07, -0.023, 0.023, 0.07].map((x) => pt(P.box, STEEL_D, { p: [x, 1.52, 0.209], s: [0.012, 0.05, 0.008] })),
          // anten
          pt(P.cylLow, DARK, { p: [0.12, 1.93, 0], s: [0.03, 0.22, 0.03] }),
          // göğüs plakası: çerçeve ve havalandırma
          pt(P.box, STEEL, { p: [0, 1.08, 0.12], s: [0.4, 0.4, 0.2] }),
          pt(P.cylLow, DARK, { p: [0, 1.14, 0.222], r: [PI / 2, 0, 0], s: [0.16, 0.02, 0.16] }),
          pt(P.box, DARK, { p: [0, 0.93, 0.222], s: [0.26, 0.05, 0.01] }),
          // kemer ve tokası
          pt(new THREE.TorusGeometry(0.5, 0.05, 6, 28), DARK, { p: [0, 0.74, 0], r: [PI / 2, 0, 0], s: [0.47, 0.34, 0.5] }),
          pt(P.box, STEEL_D, { p: [0, 0.74, 0.18], s: [0.08, 0.06, 0.02] }),
          // enerji ünitesi (sırtta, gövdeden dar) ve egzoz boruları
          pt(P.box, 0x6a7080, { p: [0, 1.1, -0.24], s: [0.34, 0.4, 0.14] }),
          pt(P.cylLow, DARK, { p: [-0.1, 1.38, -0.24], s: [0.07, 0.14, 0.07] }),
          pt(P.cylLow, DARK, { p: [0.1, 1.38, -0.24], s: [0.07, 0.14, 0.07] }),
        ];
        for (const x of [-1, 1]) {
          const sh = arm(x, 0.3);
          const el = arm(x, 0);
          const wr = arm(x, -0.25);
          parts.push(
            pt(P.cylLow, 0x5a6070, { p: [x * 0.26, 1.62, 0], r: [0, 0, PI / 2], s: [0.12, 0.08, 0.12] }), // kulak cıvatası
            pt(P.box, STEEL_D, { p: [x * 0.3, 1.37, 0], r: [0, 0, -x * 0.25], s: [0.22, 0.06, 0.26] }), // omuz zırhı
            pt(P.sphere, DARK, { p: sh.p, s: 0.17 }), // omuz eklemi
            pt(P.cylLow, STEEL_D, { p: el.p, r: el.r, s: [0.17, 0.05, 0.17] }), // dirsek bileziği
            pt(P.cylLow, DARK, { p: wr.p, r: wr.r, s: [0.16, 0.07, 0.16] }), // bilek kelepçesi
            pt(P.sphere, STEEL_D, { p: ctr(pp[x < 0 ? 6 : 7]).toArray(), s: [0.14, 0.15, 0.14] }), // pençe el
            pt(P.cylLow, STEEL_D, { p: [x * 0.13, 0.44, 0], s: [0.23, 0.05, 0.23] }), // diz bileziği
            pt(P.cylLow, DARK, { p: [x * 0.13, 0.2, 0], s: [0.22, 0.07, 0.22] }), // bilek
          );
        }
        const g = new THREE.Group();
        g.add(k.mesh(parts, { metal: true }));
        g.add(
          k.glowMesh(
            [
              pt(P.box, CYAN, { p: [0, 1.65, 0.208], s: [0.34, 0.08, 0.02] }), // vizör
              pt(P.sphere, 0xff3a4a, { p: [0.12, 2.05, 0], s: 0.07 }), // anten ucu
              pt(P.cylLow, CYAN, { p: [0, 1.14, 0.226], r: [PI / 2, 0, 0], s: [0.09, 0.02, 0.09] }), // enerji çekirdeği
              pt(P.box, LIME, { p: [-0.09, 1.0, 0.226], s: [0.05, 0.05, 0.02] }),
              pt(P.box, AMBER, { p: [0.09, 1.0, 0.226], s: [0.05, 0.05, 0.02] }),
              pt(P.box, CYAN, { p: [0, 1.1, -0.315], s: [0.2, 0.03, 0.02] }), // sırt pil şeridi
            ],
            2.6,
          ),
        );
        return g;
      },
    },
    {
      id: 'holoWorker',
      name: 'Hologram İşçi',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const PI = Math.PI;
        const ORANGE = 0xff9a2a;
        const pp = k.personParts({ body: 0x2fb8ff, skin: 0x6ad8ff, legs: 0x2a7ad8, shoes: 0x1a4a98 });
        const ctr = (g) => (g.computeBoundingBox(), g.boundingBox.getCenter(new THREE.Vector3()));
        const hand = ctr(pp[7]); // hologram ekran sağ elin önünde belirir
        const parts = [
          ...pp,
          // baret: kenar halkası üstünde yarım küre, tepe nervürü
          pt(P.cylLow, 0xffd040, { p: [0, 1.66, 0.03], s: [0.54, 0.03, 0.58] }),
          pt(new THREE.SphereGeometry(0.5, 18, 10, 0, PI * 2, 0, PI * 0.5), 0xffd040, { p: [0, 1.655, 0], s: 0.47 }),
          pt(new THREE.TorusGeometry(0.235, 0.02, 6, 16, PI), 0xe8b020, { p: [0, 1.655, 0], r: [0, PI / 2, 0], s: [1.04, 1.04, 1.4] }),
          // alet kemeri, yelek üzerindeki yansıtıcı şeritler
          pt(new THREE.TorusGeometry(0.5, 0.05, 6, 28), 0x5a3a1a, { p: [0, 0.74, 0], r: [PI / 2, 0, 0], s: [0.47, 0.34, 0.5] }),
          pt(RING, 0xe8f4ff, { p: [0, 1.13, 0], s: [0.47, 0.5, 0.35] }),
          pt(RING, 0xe8f4ff, { p: [0, 0.92, 0], s: [0.47, 0.5, 0.35] }),
          // kimlik kartı
          pt(P.box, 0xe8f4ff, { p: [-0.12, 1.2, 0.155], r: [0, -0.3, 0], s: [0.07, 0.05, 0.012] }),
        ];
        // yansıtıcı turuncu yelek: iki ön, iki arka panel; alet kılıfları
        for (const x of [-1, 1]) {
          parts.push(
            pt(P.box, ORANGE, { p: [x * 0.11, 1.03, 0.155], r: [0, x * 0.35, 0], s: [0.16, 0.5, 0.02] }),
            pt(P.box, ORANGE, { p: [x * 0.11, 1.03, -0.155], r: [0, x * (PI - 0.35), 0], s: [0.16, 0.5, 0.02] }),
            pt(P.box, 0x8a5a2a, { p: [x * 0.12, 0.69, 0.17], s: [0.09, 0.1, 0.07] }), // alet kılıfı
          );
        }
        const g = new THREE.Group();
        g.add(new THREE.Mesh(k.merge(parts), k.ghostMaterial()));
        g.add(
          k.glowMesh(
            [
              // elin önünde süzülen hologram ekran ve baret lambası
              pt(P.box, CYAN, { p: [hand.x, hand.y + 0.12, hand.z + 0.16], r: [-0.5, 0, 0], s: [0.28, 0.2, 0.015] }),
              pt(P.cylLow, CYAN, { p: [0, 1.82, 0.19], r: [PI / 4, 0, 0], s: [0.1, 0.05, 0.1] }),
              // tarama halkası ve projektör tabanı, uçuşan veri parçacıkları
              pt(RING, PINK, { p: [0, 1.2, 0], s: [1.25, 1, 1.25] }),
              pt(P.cylLow, CYAN, { p: [0, 0.02, 0], s: [0.9, 0.03, 0.9] }),
              pt(P.box, PINK, { p: [-0.34, 1.5, 0.12], r: [0.4, 0.5, 0.2], s: 0.05 }),
              pt(P.box, CYAN, { p: [0.36, 1.62, 0.04], r: [0.2, 0.4, 0.6], s: 0.04 }),
            ],
            2.2,
          ),
        );
        return g;
      },
    },
    {
      id: 'robotCat',
      name: 'Robot Kedi',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const PI = Math.PI;
        const M = 0x6a7080;
        const D = 0x3a3e4a;
        const L = 0x9aa2b4;
        const parts = [
          pt(P.sphere, M, { p: [0, 0.55, -0.05], s: [0.62, 0.85, 0.6] }), // oturan gövde
          pt(P.sphere, L, { p: [0, 0.52, 0.18], s: [0.36, 0.55, 0.3] }), // göğüs plakası
          pt(P.sphere, M, { p: [0, 1.12, 0.05], s: [0.56, 0.48, 0.5] }), // kafa
          pt(P.sphere, L, { p: [0, 1.04, 0.25], s: [0.22, 0.14, 0.1] }), // burun-ağız bölgesi
          pt(P.sphere, 0xff6ad8, { p: [0, 1.075, 0.298], s: [0.06, 0.04, 0.04] }), // burun
        ];
        for (const x of [-1, 1]) {
          parts.push(
            pt(P.capsule, D, { p: [x * 0.14, 0.2, 0.26], s: [0.14, 0.2, 0.14] }), // ön patiler
            pt(P.sphere, D, { p: [x * 0.14, 0.045, 0.3], s: [0.15, 0.08, 0.2] }), // pati tabanı
            pt(P.sphere, M, { p: [x * 0.25, 0.14, 0.02], s: [0.28, 0.24, 0.42] }), // arka bacaklar
            pt(P.cone, M, { p: [x * 0.17, 1.4, 0.02], r: [0, 0, x * -0.2], s: [0.18, 0.26, 0.12] }), // kulaklar
            pt(P.cone, 0xff6ad8, { p: [x * 0.17, 1.39, 0.06], r: [0, 0, x * -0.2], s: [0.1, 0.16, 0.04] }),
          );
        }
        // sırt boyunca omur plakaları
        for (const a of [0.3, 0.65, 1.0]) parts.push(pt(P.cone, D, { p: [0, 0.55 + 0.425 * Math.cos(a) + 0.02, -0.05 - 0.3 * Math.sin(a) - 0.02], r: [-a, 0, 0], s: [0.06, 0.1, 0.06] }));
        // segmentli kuyruk: gövdeden yukarı kıvrılır
        for (let i = 0; i < 10; i++) {
          const u = i / 9;
          parts.push(pt(P.sphere, i % 2 ? M : D, { p: [0.1 + 0.37 * Math.sin(1.35 * u), 0.26 + 0.76 * u, -0.26 - 0.15 * Math.sin(2.4 * u)], s: 0.15 - 0.03 * u }));
        }
        const g = new THREE.Group();
        g.add(k.mesh(parts, { metal: true }));
        g.add(
          k.glowMesh(
            [
              pt(P.sphere, LIME, { p: [-0.11, 1.15, 0.27], s: [0.1, 0.12, 0.04] }), // gözler
              pt(P.sphere, LIME, { p: [0.11, 1.15, 0.27], s: [0.1, 0.12, 0.04] }),
              pt(P.box, CYAN, { p: [0, 1.3, 0.215], r: [-0.86, 0, 0], s: [0.16, 0.016, 0.02] }), // alın ışık şeridi
              pt(RING, MAGENTA, { p: [0, 0.92, 0], s: [0.4, 1, 0.36] }), // neon tasma
              pt(P.sphere, CYAN, { p: [0, 0.86, 0.17], s: 0.06 }), // tasma künyesi
              pt(P.box, CYAN, { p: [-0.19, 1.04, 0.25], r: [0, -0.45, 0.1], s: [0.2, 0.012, 0.01] }), // bıyıklar
              pt(P.box, CYAN, { p: [0.19, 1.04, 0.25], r: [0, 0.45, -0.1], s: [0.2, 0.012, 0.01] }),
              pt(P.sphere, CYAN, { p: [0.1 + 0.37 * Math.sin(1.35), 1.02, -0.26 - 0.15 * Math.sin(2.4)], s: 0.1 }), // kuyruk ucu
            ],
            2.6,
          ),
        );
        g.scale.setScalar(1.1);
        return g;
      },
    },
  ];

  // ---------------------------------------------------------------- engeller
  static obstacles = {
    // Kırmızı/yeşil sinyal kapısı: kapalıyken bariyer kolu iner ve lazer ızgarası yanar
    signalGate: (k) => {
      const g = new THREE.Group();
      const { part: pt, PRIM: P } = k;
      const mat = k.cachedMaterial('neon:evc', () => emissiveVC(k.vcStandard({ roughness: 0.35, metalness: 0.6 })));
      g.add(
        k.mesh(
          [
            pt(P.box, 0x22263a, { p: [-1.3, 2.0, 0], s: [0.3, 4.0, 0.4] }),
            pt(P.box, 0x22263a, { p: [1.3, 2.0, 0], s: [0.3, 4.0, 0.4] }),
            pt(P.box, 0x22263a, { p: [0, 4.05, 0], s: [2.9, 0.4, 0.5] }),
            gpart(P.box, CYAN, { p: [-1.3, 2.0, 0.21], s: [0.06, 3.8, 0.02] }, 2.6),
            gpart(P.box, CYAN, { p: [1.3, 2.0, 0.21], s: [0.06, 3.8, 0.02] }, 2.6),
            pt(P.box, 0x14141e, { p: [0, 3.35, 0.15], s: [0.9, 1.5, 0.45] }), // sinyal kafası
            pt(P.cylLow, 0x14141e, { p: [0, 3.7, 0.42], r: [Math.PI / 2, 0, 0], s: [0.55, 0.12, 0.3] }), // güneşlikler
            pt(P.cylLow, 0x14141e, { p: [0, 3.05, 0.42], r: [Math.PI / 2, 0, 0], s: [0.55, 0.12, 0.3] }),
            ...k.stripeParts(0.6, 0.3, 0.42, 0xffd23a, 0x1a1a1a, 4, [-1.3, 0.15, 0]),
            ...k.stripeParts(0.6, 0.3, 0.42, 0xffd23a, 0x1a1a1a, 4, [1.3, 0.15, 0]),
          ],
          { material: mat },
        ),
      );
      const red = lamp(0xff2a3a);
      const green = lamp(0x3aff7a);
      const redL = new THREE.Mesh(PRIM.sphere, red);
      redL.scale.set(0.42, 0.42, 0.2);
      redL.position.set(0, 3.7, 0.4);
      const greenL = new THREE.Mesh(PRIM.sphere, green);
      greenL.scale.set(0.42, 0.42, 0.2);
      greenL.position.set(0, 3.05, 0.4);
      g.add(redL, greenL);
      // bariyer kolu: sol direğe menteşeli
      const arm = new THREE.Group();
      arm.position.set(-1.15, 1.1, 0.3);
      arm.add(k.mesh(k.stripeParts(2.5, 0.22, 0.12, 0xff2a3a, 0xffffff, 7, [1.25, 0, 0])));
      g.add(arm);
      // lazer ızgarası
      const laserMat = lamp(0xff2a4a);
      const lasers = new THREE.Mesh(k.merge([0.55, 1.6, 2.5].map((y) => k.part(P.box, 0xffffff, { p: [0, y, 0], s: [2.5, 0.07, 0.07] }))), laserMat);
      g.add(lasers);
      g.userData.animate = (st, t) => {
        const o = st.open ?? (st.active ? 1 : 0);
        arm.rotation.z = (1 - o) * (Math.PI / 2 - 0.08);
        lasers.visible = o > 0.4;
        lasers.scale.x = Math.max(0.01, (o - 0.4) / 0.6);
        setLamp(laserMat, 2.5 + Math.sin(t * 40) * 0.8);
        if (st.locked && st.active) {
          setLamp(red, 3.4); // kilitli ve kapalı: sabit kırmızı
          setLamp(green, 0.12);
        } else if (o > 0.5) {
          setLamp(red, Math.sin(t * 12) > 0 ? 3.2 : 0.3);
          setLamp(green, 0.12);
        } else {
          setLamp(red, 0.15);
          setLamp(green, 2.8);
        }
      };
      return g;
    },

    // Çatırdayan elektrik bariyeri: iki bobin direği arasında ark ve enerji alanı
    electricBarrier: (k) => {
      const g = new THREE.Group();
      const { part: pt, PRIM: P } = k;
      g.add(
        k.mesh(
          [
            ...[-1.25, 1.25].flatMap((x) => [
              pt(P.cylLow, 0x2a2e3a, { p: [x, 1.6, 0], s: [0.36, 3.2, 0.36] }),
              pt(P.box, 0x1a1c28, { p: [x, 0.15, 0], s: [0.7, 0.3, 0.9] }),
              ...[0.8, 1.4, 2.0, 2.6].map((y) => pt(P.torus, 0xb87333, { p: [x, y, 0], r: [Math.PI / 2, 0, 0], s: [0.55, 0.55, 0.9] })),
            ]),
            ...k.stripeParts(2.9, 0.12, 0.5, 0xffd23a, 0x1a1a1a, 9, [0, 0.06, 0.4]),
          ],
          { metal: true },
        ),
      );
      const elecMat = lamp(0x9fe8ff);
      const electrodes = new THREE.Mesh(k.merge([-1.25, 1.25].map((x) => k.part(P.sphere, 0xffffff, { p: [x, 3.35, 0], s: 0.42 }))), elecMat);
      g.add(electrodes);
      // önceden üretilmiş ark varyantları (kare başına ayırma yok)
      const arcMat = new THREE.MeshBasicMaterial({ color: 0xd8f4ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      arcMat.color.multiplyScalar(3);
      const arcs = [];
      for (let v = 0; v < 4; v++) {
        let s = 1234 + v * 7919;
        const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
        const parts = [];
        for (const y0 of [0.8, 1.8, 2.8]) {
          let px = -1.05;
          let py = y0;
          for (let i = 1; i <= 8; i++) {
            const x = -1.05 + (2.1 * i) / 8;
            const y = i === 8 ? y0 : y0 + (rnd() - 0.5) * 0.75;
            const dx = x - px;
            const dy = y - py;
            parts.push(k.part(P.box, 0xffffff, { p: [(x + px) / 2, (y + py) / 2, (rnd() - 0.5) * 0.2], r: [0, 0, Math.atan2(dy, dx)], s: [Math.hypot(dx, dy) + 0.03, 0.05, 0.05] }));
            px = x;
            py = y;
          }
        }
        const m = new THREE.Mesh(k.merge(parts), arcMat);
        m.visible = false;
        arcs.push(m);
        g.add(m);
      }
      const fieldMat = new THREE.MeshBasicMaterial({ color: 0x3fc8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const field = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.9), fieldMat);
      field.position.y = 1.85;
      g.add(field);
      const warnMat = lamp(0xff3a2a);
      const warn = new THREE.Mesh(k.merge([-1.25, 1.25].map((x) => k.part(P.box, 0xffffff, { p: [x, 0.5, 0.2], s: [0.3, 0.14, 0.06] }))), warnMat);
      g.add(warn);
      g.userData.animate = (st, t) => {
        const o = st.open ?? (st.active ? 1 : 0);
        const steady = st.locked && st.active;
        const frame = Math.floor(t * 24) & 3;
        const on = o > 0.5;
        for (let i = 0; i < 4; i++) arcs[i].visible = on ? i === frame : i === frame && Math.sin(t * 13) > 0.96;
        for (let i = 0; i < 4; i++) arcs[i].scale.y = on ? 1 : 0.35;
        fieldMat.opacity = on ? (steady ? 0.32 : 0.18 + Math.abs(Math.sin(t * 31)) * 0.14) * o : 0.02;
        setLamp(elecMat, 0.4 + o * 3 + (on && !steady ? Math.sin(t * 50) * 0.6 : 0));
        setLamp(warnMat, steady ? 3 : on ? (Math.sin(t * 10) > 0 ? 2.8 : 0.3) : 0.25);
      };
      return g;
    },

    // Rayları yatay kesen maglev treni (genişlik 2, X boyunca uzun)
    crossTrain: (k) => {
      const g = new THREE.Group();
      const { part: pt, PRIM: P } = k;
      const mat = k.cachedMaterial('neon:evc', () => emissiveVC(k.vcStandard({ roughness: 0.35, metalness: 0.6 })));
      const body = new THREE.Group();
      body.add(
        k.mesh(
          [
            pt(P.box, 0xe8ecf4, { p: [0, 2.1, 0], s: [6.0, 2.4, 2.6] }),
            pt(P.sphere, 0xe8ecf4, { p: [-3.0, 2.1, 0], s: [2.6, 2.4, 2.6] }), // yuvarlak burunlar
            pt(P.sphere, 0xe8ecf4, { p: [3.0, 2.1, 0], s: [2.6, 2.4, 2.6] }),
            pt(P.box, 0x2a2e44, { p: [0, 3.35, 0], s: [5.6, 0.2, 2.2] }), // tavan sırtı
            pt(P.box, 0x1a1c28, { p: [0, 2.5, 1.31], s: [6.2, 0.75, 0.05] }), // pencere bandı
            pt(P.box, 0x1a1c28, { p: [0, 2.5, -1.31], s: [6.2, 0.75, 0.05] }),
            gpart(P.box, 0x8ff8ff, { p: [0, 2.5, 1.34], s: [5.8, 0.5, 0.03] }, 2.2),
            gpart(P.box, 0x8ff8ff, { p: [0, 2.5, -1.34], s: [5.8, 0.5, 0.03] }, 2.2),
            gpart(P.box, MAGENTA, { p: [0, 1.55, 1.32], s: [7.6, 0.14, 0.04] }, 2.8),
            gpart(P.box, MAGENTA, { p: [0, 1.55, -1.32], s: [7.6, 0.14, 0.04] }, 2.8),
            gpart(P.sphere, 0xffffff, { p: [-4.22, 1.9, 0.6], s: [0.2, 0.3, 0.4] }, 3.2), // farlar
            gpart(P.sphere, 0xffffff, { p: [-4.22, 1.9, -0.6], s: [0.2, 0.3, 0.4] }, 3.2),
            gpart(P.sphere, 0xffffff, { p: [4.22, 1.9, 0.6], s: [0.2, 0.3, 0.4] }, 3.2),
            gpart(P.sphere, 0xffffff, { p: [4.22, 1.9, -0.6], s: [0.2, 0.3, 0.4] }, 3.2),
            pt(P.box, 0x2a2e3a, { p: [-2.4, 0.65, 0], s: [1.6, 0.5, 2.0] }), // manyetik pabuçlar
            pt(P.box, 0x2a2e3a, { p: [2.4, 0.65, 0], s: [1.6, 0.5, 2.0] }),
          ],
          { material: mat },
        ),
      );
      const under = lamp(CYAN);
      const underGlow = new THREE.Mesh(k.merge([k.part(P.box, 0xffffff, { p: [0, 0.38, 0], s: [7.4, 0.06, 1.8] })]), under);
      body.add(underGlow);
      const roofA = lamp(0xff2a3a);
      const roofB = lamp(0xff2a3a);
      const ra = new THREE.Mesh(PRIM.sphere, roofA);
      ra.scale.setScalar(0.3);
      ra.position.set(-2, 3.55, 0);
      const rb = new THREE.Mesh(PRIM.sphere, roofB);
      rb.scale.setScalar(0.3);
      rb.position.set(2, 3.55, 0);
      body.add(ra, rb);
      // hareket izleri (hareketin tersine uzanır)
      const trailMat = new THREE.MeshBasicMaterial({ color: 0x6ff8ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
      const trail = new THREE.Mesh(k.merge([1.6, 2.5, 3.0].map((y, i) => k.part(P.box, 0xffffff, { p: [-4.5 - i * 0.6 - 2.5, y, 0], s: [5 + i * 1.2, 0.06, 2.7] }))), trailMat);
      body.add(trail);
      g.add(body);
      let lastX = null;
      let vel = 0;
      g.userData.animate = (st, t, dt) => {
        if (lastX === null) lastX = st.x;
        const v = dt > 0 ? (st.x - lastX) / dt : 0;
        lastX = st.x;
        vel += (v - vel) * Math.min(1, dt * 8);
        body.position.y = Math.sin(t * 3) * 0.06;
        trail.visible = Math.abs(vel) > 1;
        trail.scale.x = vel >= 0 ? 1 : -1;
        trailMat.opacity = Math.min(0.55, Math.abs(vel) * 0.04);
        setLamp(under, 2.2 + Math.sin(t * 9) * 0.6);
        const alt = Math.sin(t * 8) > 0;
        setLamp(roofA, alt ? 3.2 : 0.2);
        setLamp(roofB, alt ? 0.2 : 3.2);
      };
      return g;
    },

    // Şerit değiştiren uçan araç
    hoverCar: (k) => {
      const g = new THREE.Group();
      const { part: pt, PRIM: P } = k;
      const mat = k.cachedMaterial('neon:evc', () => emissiveVC(k.vcStandard({ roughness: 0.35, metalness: 0.6 })));
      const car = new THREE.Group();
      car.add(
        k.mesh(
          [
            pt(P.sphere, 0xff3fa8, { p: [0, 1.75, 0], s: [2.3, 0.9, 3.2] }), // gövde
            pt(P.box, 0x2a1a3a, { p: [0, 1.6, 0], s: [2.4, 0.35, 2.6] }), // yan etek
            pt(P.sphere, 0x1a2a5a, { p: [0, 2.15, -0.15], s: [1.5, 0.8, 1.7] }), // kokpit camı
            gpart(P.box, 0xbff6ff, { p: [0, 2.17, 0.62], r: [0.6, 0, 0], s: [1.3, 0.04, 0.5] }, 1.8),
            gpart(P.box, 0xffffff, { p: [-0.7, 1.72, 1.58], s: [0.5, 0.16, 0.06] }, 3.2), // farlar (trene bakar)
            gpart(P.box, 0xffffff, { p: [0.7, 1.72, 1.58], s: [0.5, 0.16, 0.06] }, 3.2),
            gpart(P.box, MAGENTA, { p: [0, 1.45, 1.4], s: [2.0, 0.06, 0.06] }, 2.8),
            pt(P.box, 0x2a1a3a, { p: [-1.3, 1.9, -1.0], r: [0, 0, 0.5], s: [0.08, 0.7, 0.9] }), // kanatçıklar
            pt(P.box, 0x2a1a3a, { p: [1.3, 1.9, -1.0], r: [0, 0, -0.5], s: [0.08, 0.7, 0.9] }),
            ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => pt(P.cylLow, 0x2a2e3a, { p: [sx * 0.95, 1.22, sz * 1.0], s: [0.55, 0.3, 0.55] }))),
          ],
          { material: mat },
        ),
      );
      const jetMat = lamp(CYAN);
      const jets = new THREE.Mesh(k.merge([-1, 1].flatMap((sx) => [-1, 1].map((sz) => k.part(P.cylLow, 0xffffff, { p: [sx * 0.95, 1.06, sz * 1.0], s: [0.44, 0.04, 0.44] })))), jetMat);
      car.add(jets);
      const blinkMat = lamp(AMBER);
      const blinkers = new THREE.Mesh(k.merge([-1.15, 1.15].map((x) => k.part(P.sphere, 0xffffff, { p: [x, 1.7, 1.3], s: 0.2 }))), blinkMat);
      car.add(blinkers);
      g.add(car);
      // yere uzanan itki ışını: şeridi kapladığını gösterir
      const beamMat = new THREE.MeshBasicMaterial({ color: 0x3ff0ff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const beamGeo = new THREE.CylinderGeometry(1.2, 1.5, 1.05, 16, 1, true);
      beamGeo.translate(0, 0.52, 0);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      g.add(beam);
      let lastX = null;
      let vel = 0;
      g.userData.animate = (st, t, dt) => {
        if (lastX === null) lastX = st.x;
        const v = dt > 0 ? (st.x - lastX) / dt : 0;
        lastX = st.x;
        vel += (v - vel) * Math.min(1, dt * 6);
        car.position.y = Math.sin(t * 2.6) * 0.15;
        car.rotation.z = Math.max(-0.35, Math.min(0.35, -vel * 0.05));
        car.rotation.x = Math.sin(t * 1.9) * 0.03;
        beam.scale.y = 1 + car.position.y;
        beamMat.opacity = 0.16 + Math.sin(t * 14) * 0.05;
        setLamp(jetMat, 2.4 + Math.sin(t * 22) * 0.6);
        setLamp(blinkMat, st.locked ? 3 : Math.sin(t * 9) > 0 ? 3 : 0.3);
      };
      return g;
    },
  };
}
