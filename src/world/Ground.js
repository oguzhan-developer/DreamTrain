// Biyom zemini — tek mesh, tek shader. İki parametre seti (A: mevcut biyom, B: sonraki biyom) dünya z sınırında
// yumuşakça karışır; böylece yeni biyomun zemini tam olarak Rüya Kapısı'nda başlar. Desen, dalga ve yükseklik
// dünya koordinatından hesaplanır, mesh kamerayla birlikte ızgaraya oturtularak taşınır (kayma yok).
import * as THREE from 'three';

const SIZE_X = 1000;
const SIZE_Z = 1100;
const SEG_X = 140;
const SEG_Z = 170;

const common = /* glsl */ `
uniform float uTime;
uniform float uBoundary;
uniform float uPatA; uniform vec3 uA1; uniform vec3 uA2; uniform vec3 uA3; uniform float uScaleA; uniform float uHeightA; uniform float uSpeedA; uniform vec3 uEmA; uniform float uEmStrA; uniform float uYA;
uniform float uPatB; uniform vec3 uB1; uniform vec3 uB2; uniform vec3 uB3; uniform float uScaleB; uniform float uHeightB; uniform float uSpeedB; uniform vec3 uEmB; uniform float uEmStrB; uniform float uYB;

// sinüssüz hash: GPU ve JS (groundHeight) aynı sonucu verir
float hash2(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = p * 2.07 + 13.1; a *= 0.5; } return v; }

float heightFn(float pat, vec2 w, float scale, float speed) {
  vec2 p = w * scale;
  int k = int(pat + 0.5);
  float t = uTime * speed;
  if (k == 0) return fbm(p * 0.8 + vec2(t * 0.05, 0.0)) * 1.6 - 0.5;            // bulut denizi
  if (k == 1) { float n = fbm(p * 0.6); return n + 0.35 * sin(p.x * 3.0 + n * 4.0); } // kum tepesi
  if (k == 3) return sin(p.x * 2.0 + t) * 0.25 + sin(p.y * 1.7 - t * 1.3) * 0.25 + fbm(p * 2.0 + t * 0.2) * 0.5; // su
  if (k == 5 || k == 9 || k == 10) return fbm(p * 0.7) - 0.3;
  if (k == 6 || k == 14) return fbm(p * 0.5) * 1.2 - 0.4;
  if (k == 15) { // gece denizi: ray yakınında cam gibi, açıkta uzun ölü dalga
    float far = mix(0.15, 1.0, smoothstep(20.0, 90.0, abs(w.x)));
    return (sin(w.x * 0.07 + w.y * 0.11 + t * 0.9) * 0.6 + sin(w.x * 0.16 - w.y * 0.06 + t * 1.3) * 0.4) * far;
  }
  if (k == 8) return fbm(p * 0.6) - 0.3;
  if (k == 11) { vec2 q = abs(fract(p * 0.25) - 0.5); return (q.x + q.y) * 2.0 - 0.5; } // katlanmış kâğıt
  return 0.0;
}
`;

const vert = /* glsl */ `
${common}
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vB;
#include <fog_pars_vertex>

float corridor(float x) { return smoothstep(7.0, 18.0, abs(x)); }

float fullHeight(vec2 w, float b) {
  float c = corridor(w.x);
  float hA = heightFn(uPatA, w, uScaleA, uSpeedA) * uHeightA;
  float hB = heightFn(uPatB, w, uScaleB, uSpeedB) * uHeightB;
  float h = mix(hA, hB, b) * mix(0.12, 1.0, c);
  float y = mix(uYA, uYB, b);
  return y + h - (1.0 - c) * 0.6;
}

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float b = smoothstep(uBoundary + 4.0, uBoundary - 4.0, wp.z);
  vB = b;
  float h = fullHeight(wp.xz, b);
  float e = 1.2;
  float hx = fullHeight(wp.xz + vec2(e, 0.0), b);
  float hz = fullHeight(wp.xz + vec2(0.0, e), b);
  vNormalW = normalize(vec3(h - hx, e, h - hz));
  wp.y = h;
  vWorld = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const frag = /* glsl */ `
${common}
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uSunInt; uniform vec3 uHemiSky; uniform vec3 uHemiGround; uniform float uHemiInt;
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vB;
#include <fog_pars_fragment>

vec2 voronoi(vec2 x) {
  vec2 n = floor(x); vec2 f = fract(x);
  float md = 8.0; float md2 = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j));
    vec2 o = vec2(hash2(n + g), hash2(n + g + 17.0));
    vec2 r = g + o - f;
    float d = dot(r, r);
    if (d < md) { md2 = md; md = d; } else if (d < md2) { md2 = d; }
  }
  return vec2(sqrt(md), sqrt(md2) - sqrt(md));
}

// Desen: rgb = albedo, emissive ayrı döner
vec3 pattern(float pat, vec2 w, vec3 c1, vec3 c2, vec3 c3, float scale, float speed, vec3 em, float emStr, out vec3 emissive, out float spec) {
  vec2 p = w * scale;
  int k = int(pat + 0.5);
  float t = uTime * speed;
  emissive = vec3(0.0);
  spec = 0.0;
  vec3 col = c1;
  if (k == 0) { // bulut denizi
    float n = fbm(p * 1.3 + vec2(t * 0.06, t * 0.02));
    col = mix(c2, c1, smoothstep(0.3, 0.75, n));
    col = mix(col, c3, smoothstep(0.55, 0.9, fbm(p * 0.4 - t * 0.03)) * 0.35);
    emissive = em * emStr * smoothstep(0.5, 0.9, n);
  } else if (k == 1) { // kum
    float n = fbm(p * 0.8);
    float rip = sin(p.x * 22.0 + n * 10.0 + p.y * 3.0) * 0.5 + 0.5;
    col = mix(c2, c1, n + 0.25);
    col = mix(col, c3, smoothstep(0.65, 1.0, rip) * 0.25);
    spec = 0.05;
  } else if (k == 2) { // ıslak şehir zemini
    vec2 g = abs(fract(w * 0.05) - 0.5);
    float lines = smoothstep(0.47, 0.5, max(g.x, g.y));
    float tiles = hash2(floor(w * 0.05));
    col = mix(c1, c2, tiles * 0.6);
    float streak = pow(vnoise(vec2(w.x * 0.15, w.y * 0.01 + t)), 6.0);
    emissive = em * emStr * lines + c3 * streak * 1.6 + em * pow(vnoise(w * 0.3), 12.0) * 2.0;
    spec = 0.6;
  } else if (k == 3) { // su
    float n = fbm(p * 1.5 + vec2(t * 0.15, -t * 0.1));
    col = mix(c1, c2, n);
    float sp = pow(vnoise(w * 0.8 + vec2(t * 0.6, t * 0.4)), 14.0);
    emissive = c3 * sp * 2.5 + em * emStr * smoothstep(0.55, 0.85, n) * 0.6;
    spec = 0.7;
  } else if (k == 4) { // boşluk / nebula
    float n = fbm(p * 2.0 + t * 0.05);
    col = mix(c1, c2, smoothstep(0.35, 0.95, n) * 0.6);
    float stars = step(0.996, hash2(floor(w * 0.9)));
    vec2 gg = abs(fract(w * 0.02) - 0.5);
    float grid = smoothstep(0.48, 0.5, max(gg.x, gg.y));
    emissive = c3 * stars * 2.0 + em * emStr * (grid * 0.5 + smoothstep(0.6, 0.95, n) * 0.4);
  } else if (k == 5) { // orman tabanı: ibre/yaprak döküntüsü (c1) ile yosun (c2) yamaları, açık yosun lekeleri (c3)
    float big = fbm(w * 0.06 + 3.0);
    float mid = fbm(w * 0.28);
    float m = smoothstep(0.38, 0.62, big * 0.55 + mid * 0.6 - 0.05);
    col = mix(c1, c2, m);
    col = mix(col, c3, smoothstep(0.62, 0.85, mid) * m * 0.5);
    col *= 0.85 + 0.3 * vnoise(w * 3.1);
    emissive = em * emStr * smoothstep(0.7, 0.9, big);
  } else if (k == 6) { // buz
    vec2 v = voronoi(p * 1.4);
    float crack = smoothstep(0.06, 0.0, v.y);
    col = mix(c2, c1, smoothstep(0.0, 0.6, v.x));
    emissive = c3 * crack * emStr * 4.0 + em * emStr * 0.2;
    spec = 0.8;
  } else if (k == 7) { // kütüphane ahşabı
    vec2 q = w * vec2(0.5, 0.08);
    float plank = floor(q.x);
    float off = hash2(vec2(plank, floor(q.y + hash2(vec2(plank)) * 4.0)));
    float grain = vnoise(vec2(w.x * 4.0, w.y * 0.25)) * 0.3;
    col = mix(c1, c2, off * 0.7 + grain);
    float seam = smoothstep(0.03, 0.0, abs(fract(q.x) - 0.5) - 0.47);
    col *= 1.0 - seam * 0.5;
    vec2 ins = abs(fract(w * 0.02) - 0.5);
    col = mix(col, c3, smoothstep(0.49, 0.5, max(ins.x, ins.y)) * 0.6);
    spec = 0.25;
  } else if (k == 8) { // lav
    vec2 v = voronoi(p * 1.1);
    float crack = smoothstep(0.12, 0.0, v.y);
    float pulse = 0.65 + 0.35 * sin(uTime * 1.8 + v.x * 6.0);
    col = mix(c1, c2, vnoise(p * 3.0));
    emissive = c3 * crack * emStr * pulse + em * emStr * 0.05;
    spec = 0.5;
  } else if (k == 9) { // çimen
    float n = fbm(p * 1.4);
    col = mix(c1, c2, n);
    float fl = step(0.975, hash2(floor(w * 2.2)));
    vec3 fc = mix(c3, vec3(1.0, 0.95, 0.4), step(0.5, hash2(floor(w * 2.2) + 3.0)));
    col = mix(col, fc, fl);
  } else if (k == 10) { // sonbahar yaprakları
    float n = fbm(p * 1.6);
    float l = hash2(floor(w * 1.3));
    col = mix(c1, c2, n);
    col = mix(col, c3, step(0.7, l) * 0.6);
  } else if (k == 11) { // kâğıt
    vec2 q = p * 0.25;
    vec2 cell = floor(q);
    vec2 f = fract(q);
    float tri = step(f.x, f.y);
    float shade = hash2(cell + tri * 7.0);
    col = mix(c1, c2, shade * 0.8);
    float river = smoothstep(0.04, 0.0, abs(sin(w.x * 0.02 + w.y * 0.004) * 0.5 - 0.0) - 0.02);
    col = mix(col, c3, river * step(40.0, abs(w.x)));
  } else if (k == 14) { // buzul: rüzgârın taradığı kar (c1, gölgesi c2), aralarda çıplak mavi buz (c3) ve ince çatlaklar
    float big = fbm(w * 0.035 + 7.0);
    float px = fwidth(w.x) + fwidth(w.y);
    vec2 sw = vec2(w.x * 0.22 + big * 3.0, w.y * 1.1 + w.x * 0.25);
    float rip = mix(0.5, vnoise(sw) * 0.65 + vnoise(sw * 2.7) * 0.35, 1.0 - smoothstep(0.4, 1.6, px));
    col = mix(c2, c1, clamp(0.25 + rip * 0.75 + (big - 0.5) * 0.7, 0.0, 1.0));
    float ice = smoothstep(0.55, 0.64, big + (rip - 0.5) * 0.12);
    vec2 v = voronoi(w * 0.11 + fbm(w * 0.09) * 1.6);
    float crack = smoothstep(0.035 + px * 0.05, 0.0, v.y);
    vec3 iceCol = c3 * (0.75 + 0.5 * fbm(w * 0.16));
    iceCol = mix(iceCol, c1, crack * 0.55);
    col = mix(col, iceCol, ice * 0.85);
    emissive = em * emStr;
    spec = 0.12 + ice * 0.8;
  } else if (k == 16) { // ıslak cadde: renk streetColor'da hesaplanır (yansıma bakış açısına bağlı)
    emissive = vec3(0.0);
  } else if (k == 15) { // gece denizi: renk seaColor'da hesaplanır (yansıma bakış açısına bağlı)
    emissive = vec3(0.0);
  } else if (k == 12) { // gökkuşağı
    float h = fract(w.y * 0.01 + t * 0.1 + w.x * 0.002);
    vec3 rb = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
    col = rb * 0.4;
    emissive = rb * emStr * 0.6;
  } else if (k == 13) { // ayna
    vec2 q = floor(w * 0.08);
    float ch = mod(q.x + q.y, 2.0);
    col = mix(c1, c2, ch * 0.5);
    vec2 g = abs(fract(w * 0.08) - 0.5);
    emissive = c3 * smoothstep(0.47, 0.5, max(g.x, g.y)) * emStr * 2.0;
    spec = 1.0;
  }
  return col;
}

// ----------------------------------------------------------- gece denizi (desen 15)
/** Dalga eğimi: yönlü dalgacıklar + gürültüyle bükülmüş çırpıntı; uzakta ince dalgalar söner (kırpışma olmaz). */
vec2 seaSlope(vec2 w, float t, float px) {
  vec2 g = vec2(0.0);
  vec2 q = w + 2.2 * vec2(vnoise(w * 0.09 + t * 0.05), vnoise(w * 0.09 + 31.0 - t * 0.04));
  float a = 0.066; float f = 0.42; float ang = 0.7;
  for (int i = 0; i < 8; i++) {
    vec2 d = vec2(cos(ang), sin(ang));
    float fade = 1.0 - smoothstep(0.5, 2.2, px * f);
    if (fade <= 0.0) break; // sonraki dalgalar daha ince: onlar da sönük
    g += d * cos(dot(q, d) * f + t * sqrt(f) * 2.1 + float(i) * 1.7) * a * fade;
    f *= 1.71; a *= 0.86; ang += 2.4;
  }
  return g;
}

vec3 seaColor(vec2 w, vec3 c1, vec3 c2, vec3 c3, vec3 em, float emStr, vec3 V, vec3 L) {
  float t = uTime;
  float px = length(fwidth(w));
  vec2 g = seaSlope(w, t, px);
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  float ndv = max(dot(n, V), 0.0);
  float fres = 0.03 + 0.97 * pow(1.0 - ndv, 5.0);
  vec3 R = reflect(-V, n); R.y = abs(R.y);
  vec3 sky = mix(c3, c1 * 1.6, pow(clamp(R.y, 0.0, 1.0), 0.45));
  // suyun gövdesi: dalga sırtında ay ışığı süzülür
  float crest = clamp(0.5 + (g.x + g.y) * 3.0, 0.0, 1.0);
  vec3 body = mix(c1, c2, 0.25 + 0.45 * crest * ndv + 0.25 * vnoise(w * 0.05));
  vec3 col = mix(body, sky, fres);
  // ay yolu: keskin pırıltılar + geniş yumuşak parlaklık
  float rl = max(dot(R, L), 0.0);
  float gl = pow(rl, 620.0) * 3.2 + pow(rl, 70.0) * 0.18 + pow(rl, 12.0) * 0.08;
  col += uSunCol * gl * (0.75 + 0.5 * vnoise(w * 1.7 + t * 0.6));
  // biyolüminesans: akıntıyla bükülen ince ışık iplikleri ve kıvılcımlar, yama yama
  float patchy = smoothstep(0.50, 0.72, fbm(w * 0.022 + vec2(t * 0.01, 3.0)));
  float thread = 0.0;
  if (patchy > 0.01 && px < 3.0) { // iplikler yalnız ışıklı yamalarda ve yakında hesaplanır
    vec2 q = w * 0.16 + 1.8 * vec2(vnoise(w * 0.06 + t * 0.03) * 0.6 + vnoise(w * 0.13 + 4.0) * 0.3, vnoise(w * 0.06 + 9.0 - t * 0.025) * 0.6 + vnoise(w * 0.13 + 17.0) * 0.3);
    thread = pow(1.0 - abs(2.0 * fbm(q) - 1.0), 14.0) * (1.0 - smoothstep(0.6, 3.0, px));
  }
  vec2 cell = floor(w * 1.6);
  vec2 cf = fract(w * 1.6) - 0.5 - 0.35 * (vec2(hash2(cell), hash2(cell + 5.0)) - 0.5);
  float tw = 0.5 + 0.5 * sin(t * (1.0 + 2.0 * hash2(cell + 2.0)) + 6.28 * hash2(cell + 3.0));
  float spark = step(0.90, hash2(cell + 7.0)) * smoothstep(0.13, 0.0, length(cf)) * tw * tw * (1.0 - smoothstep(0.1, 0.5, px));
  col += em * emStr * (patchy * (0.10 + thread * 0.9) + spark * (0.5 + 2.2 * patchy));
  return col;
}

// ----------------------------------------------------------- ıslak cadde (desen 16)
/** Cephelerin yansıyan ışığı: bakış ışını |x| = 21,5 düzleminde z'ye (hz) ve yüksekliğe (hy) çarpar. rough: 0 ayna, 1 pürüzlü. */
vec3 streetFacade(float hz, float hy, float s, float rough, vec3 warm, vec3 sky) {
  float lot = floor(hz / 14.0);
  float top = 20.0 + 26.0 * hash2(vec2(lot, s + 4.0));
  float sv = vnoise(vec2(hz * 0.21, s * 7.0 + 9.0));
  vec3 shop = mix(warm, vec3(1.0, 0.86, 0.7), sv) * (0.25 + 1.0 * vnoise(vec2(hz * 0.27 + 40.0, s * 3.0)));
  float lo = smoothstep(4.6 + 5.0 * rough, 3.0 - 2.0 * rough, hy) * mix(0.9, 0.45, rough);
  // pencereler: aynada tek tek, pürüzlü asfaltta dikey ışık sütunu
  vec2 g = vec2(hz / 3.1, hy / 3.3);
  float h = hash2(floor(g) + s * 37.0);
  vec2 f = abs(fract(g) - 0.5);
  float win = step(0.62, h) * smoothstep(0.42, 0.26, f.x) * smoothstep(0.42, 0.24, f.y);
  float col = pow(vnoise(vec2(hz * 0.42, s * 5.0)), 3.0) * 0.55;
  vec3 wc = mix(warm * 0.9, vec3(0.62, 0.78, 1.0), step(0.86, h));
  vec3 c = shop * lo + mix(wc * win * 0.8, warm * 0.8 * col, rough) * step(4.4, hy + rough * 3.0);
  // dikey neon tabelalar: seyrek renkli şeritler
  float sc = floor(hz / 9.0);
  float sh = hash2(vec2(sc, s + 21.0));
  float dz = (fract(hz / 9.0) - 0.2 - 0.6 * hash2(vec2(sc, s + 2.0))) * 9.0;
  vec3 nc = sh > 0.86 ? vec3(0.62, 0.45, 1.0) : sh > 0.72 ? vec3(0.15, 0.85, 0.75) : vec3(1.0, 0.26, 0.17);
  c += nc * step(0.52, sh) * exp(-dz * dz * mix(2.6, 0.7, rough)) * smoothstep(3.0, 6.0, hy + rough * 3.0) * smoothstep(17.0, 9.0, hy) * mix(1.3, 0.75, rough);
  return mix(sky * 0.8, c, smoothstep(top + 1.0, top - 1.0, hy));
}

vec3 streetColor(vec2 w, vec3 c1, vec3 sky, vec3 c3, vec3 warm, vec3 hemi, vec3 V) {
  float ax = abs(w.x);
  float sx = w.x < 0.0 ? -1.0 : 1.0;
  float px = length(fwidth(w));
  float fine = 1.0 - smoothstep(0.15, 0.7, px);
  float n1 = vnoise(w * 0.35);
  float grit = mix(0.5, vnoise(w * 9.0), fine);
  float walk = smoothstep(17.5, 17.6, ax);
  float bed = 1.0 - smoothstep(8.6, 9.0, ax);
  // yüzey: asfalt (yamalı), kaldırım karoları, ray balastı
  vec3 alb = c1 * (0.72 + 0.35 * grit + 0.25 * (n1 - 0.5));
  vec2 pv = abs(fract(w * vec2(1.0, 0.5) + vec2(0.0, 0.5 * step(1.0, mod(floor(w.x), 2.0)))) - 0.5);
  float joint = smoothstep(0.47, 0.49, max(pv.x, pv.y + 0.235)) * fine;
  alb = mix(alb, c3 * (0.75 + 0.3 * hash2(floor(w))) * (1.0 - 0.45 * joint), walk);
  float stone = mix(0.5, vnoise(w * 15.0) * 0.6 + grit * 0.4, fine);
  alb = mix(alb, c3 * vec3(0.92, 0.98, 0.96) * (0.40 + 0.95 * stone) * (0.85 + 0.3 * n1), bed);
  // yol çizgileri (hafif aşınmış)
  float ln = smoothstep(0.09, 0.06, abs(ax - 12.75)) * step(fract(w.y / 9.0), 0.36);
  ln = max(ln, smoothstep(0.08, 0.05, abs(ax - 9.75)));
  ln = max(ln, smoothstep(0.07, 0.04, abs(ax - 15.45)) * 0.7);
  float zc = mod(-w.y, 90.0);
  ln = max(ln, step(24.0, zc) * step(zc, 27.4) * step(10.1, ax) * step(ax, 17.1) * step(fract(ax * 0.95), 0.52));
  ln *= (1.0 - walk) * (1.0 - bed) * smoothstep(0.12, 0.42, n1 * 0.6 + grit * 0.4 + 0.12) * (1.0 - smoothstep(0.6, 2.5, px));
  alb = mix(alb, vec3(0.52, 0.52, 0.49), ln * 0.75);
  // su: çukurlarda ayna gibi, geri kalanında ince film
  float pud = smoothstep(0.50, 0.64, vnoise(w * vec2(0.17, 0.10) + 5.0) * 0.62 + n1 * 0.38) * (1.0 - 0.75 * walk) * (1.0 - bed);
  alb *= mix(1.0, 0.45, pud);
  float rough = mix(1.0, 0.10, pud);
  // yağmur halkaları
  vec2 rip = vec2(0.0);
  if (px < 0.12) {
    vec2 cw = w * 1.5; vec2 id = floor(cw); vec2 cf = fract(cw) - 0.5;
    float ph = fract(uTime * 0.9 + hash2(id));
    cf -= (vec2(hash2(id + 3.0 + floor(uTime * 0.9 + hash2(id))), hash2(id + 8.0)) - 0.5) * 0.5;
    float d = length(cf);
    rip = cf / (d + 1e-3) * sin((d - ph * 0.45) * 60.0) * exp(-pow((d - ph * 0.45) * 14.0, 2.0)) * (1.0 - ph) * 0.10 * (1.0 - smoothstep(0.05, 0.12, px));
  }
  vec3 n = normalize(vec3(rip.x + (grit - 0.5) * 0.10 * rough, 1.0, rip.y + (n1 - 0.5) * 0.05 * rough));
  float ndv = max(dot(n, V), 0.0);
  float fres = mix(0.10, 0.05, pud) + 0.92 * pow(1.0 - ndv, mix(3.6, 4.4, pud));
  fres *= mix(0.62, 1.0, pud) * (1.0 - 0.55 * bed) * (1.0 - 0.35 * walk);
  vec3 R = reflect(-V, n); R.y = abs(R.y) + 1e-3;
  float s = R.x < 0.0 ? -1.0 : 1.0;
  float tx = (21.5 * s - w.x) / (abs(R.x) < 1e-3 ? 1e-3 * s : R.x);
  vec3 ref = sky;
  if (tx > 0.0) ref = mix(sky, streetFacade(w.y + R.z * tx, R.y * tx, s, rough, warm, sky), exp(-tx * 0.007));
  // lamba başlarının yansıması (ızgara: |x| 15,5, yükseklik 8,5, 30 m'de bir)
  for (int i = 0; i < 2; i++) {
    float ls = i == 0 ? -1.0 : 1.0;
    float tl = (15.5 * ls - w.x) / (abs(R.x) < 1e-3 ? 1e-3 : R.x);
    if (tl <= 0.0) continue;
    float dz = mod(-(w.y + R.z * tl), 30.0) - 15.0;
    float dy = R.y * tl - 8.5;
    float k = 1.0 / (1.0 + tl * 0.02);
    ref += warm * exp(-(dz * dz * mix(9.0, 0.9, rough) + dy * dy * mix(7.0, 0.10, rough))) * mix(5.0, 1.1, rough) * k;
  }
  // lamba havuzları ve dükkân önü ışığı
  float lz = mod(-w.y, 30.0) - 15.0;
  float r2 = (ax - 15.5) * (ax - 15.5) + lz * lz;
  float pool = 1.0 / ((1.0 + r2 / 40.0) * (1.0 + r2 / 40.0));
  float q2 = (ax - 18.9) * (ax - 18.9) + lz * lz;
  pool += 0.9 / ((1.0 + q2 / 5.0) * (1.0 + q2 / 5.0));
  float spill = exp(-max(21.5 - ax, 0.0) * 0.30) * step(ax, 24.0) * (0.35 + 0.65 * vnoise(vec2(w.y * 0.2, sx * 3.0)));
  spill = max(spill * 0.8, 0.10 * step(24.0, ax));
  return alb * (hemi * (0.45 + 0.65 * bed) + warm * (pool * 1.45 + spill + 0.22 * bed)) + ref * fres;
}

void main() {
  vec3 emA; float spA; vec3 emB; float spB;
  vec3 colA = vec3(0.0); vec3 colB = vec3(0.0);
  if (vB < 0.999) colA = pattern(uPatA, vWorld.xz, uA1, uA2, uA3, uScaleA, uSpeedA, uEmA, uEmStrA, emA, spA); else { emA = vec3(0.0); spA = 0.0; }
  if (vB > 0.001) colB = pattern(uPatB, vWorld.xz, uB1, uB2, uB3, uScaleB, uSpeedB, uEmB, uEmStrB, emB, spB); else { emB = vec3(0.0); spB = 0.0; }
  vec3 albedo = mix(colA, colB, vB);
  vec3 emissive = mix(emA, emB, vB);
  float spec = mix(spA, spB, vB);

  vec3 n = normalize(vNormalW);
  vec3 L = normalize(uSunDir);
  float diff = max(dot(n, L), 0.0);
  vec3 hemi = mix(uHemiGround, uHemiSky, n.y * 0.5 + 0.5) * uHemiInt;
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 H = normalize(L + V);
  float sp = pow(max(dot(n, H), 0.0), 60.0) * spec;
  vec3 col = albedo * (hemi * 0.55 + uSunCol * uSunInt * diff * 0.32) + uSunCol * sp * 0.8 + emissive;
  if (uPatA > 14.5 && uPatA < 15.5 && vB < 0.999) col = mix(seaColor(vWorld.xz, uA1, uA2, uA3, uEmA, uEmStrA, V, L), col, vB);
  if (uPatB > 14.5 && uPatB < 15.5 && vB > 0.001) col = mix(col, seaColor(vWorld.xz, uB1, uB2, uB3, uEmB, uEmStrB, V, L), vB);
  if (uPatA > 15.5 && uPatA < 16.5 && vB < 0.999) col = mix(streetColor(vWorld.xz, uA1, uA2, uA3, uEmA * uEmStrA, hemi, V), col, vB);
  if (uPatB > 15.5 && uPatB < 16.5 && vB > 0.001) col = mix(col, streetColor(vWorld.xz, uB1, uB2, uB3, uEmB * uEmStrB, hemi, V), vB);
  // sınırda ince parlayan çizgi (kapı izi)
  float seam = exp(-pow((vWorld.z - uBoundary) * 0.4, 2.0));
  col += mix(uEmA, uEmB, 0.5) * seam * 0.6 * step(-1e8, uBoundary);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

// ----------------------------------------------------------- CPU yükseklik (shader ile aynı formül)
const fract = (v) => v - Math.floor(v);
function hash2(x, y) {
  let a = fract(x * 0.1031);
  let b = fract(y * 0.1031);
  let c = fract(x * 0.1031);
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  a += d;
  b += d;
  c += d;
  return fract((a + b) * c);
}
function vnoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let fx = x - ix;
  let fy = y - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const e = hash2(ix + 1, iy + 1);
  return (a + (b - a) * fx) * (1 - fy) + (c + (e - c) * fx) * fy;
}
function fbm(x, y) {
  let v = 0;
  let a = 0.5;
  for (let i = 0; i < 4; i++) {
    v += a * vnoise(x, y);
    x = x * 2.07 + 13.1;
    y = y * 2.07 + 13.1;
    a *= 0.5;
  }
  return v;
}

/**
 * Biyom zemininin dünya (x, z) noktasındaki yüksekliği; shader'daki fullHeight ile aynı (zamanla değişen
 * desenlerde t = 0 alınır, Rüya Kapısı'ndaki iki biyom karışımı hesaba katılmaz).
 * @param {{pattern:number, scale:number, height:number, y:number}} g biomeConfig ground
 */
export function groundHeight(g, x, z) {
  const px = x * g.scale;
  const py = z * g.scale;
  const k = Math.round(g.pattern);
  let h = 0;
  if (k === 0) h = fbm(px * 0.8, py * 0.8) * 1.6 - 0.5;
  else if (k === 1) {
    const n = fbm(px * 0.6, py * 0.6);
    h = n + 0.35 * Math.sin(px * 3 + n * 4);
  } else if (k === 5 || k === 9 || k === 10) h = fbm(px * 0.7, py * 0.7) - 0.3;
  else if (k === 6 || k === 14) h = fbm(px * 0.5, py * 0.5) * 1.2 - 0.4;
  else if (k === 8) h = fbm(px * 0.6, py * 0.6) - 0.3;
  else if (k === 11) {
    const qx = Math.abs(fract(px * 0.25) - 0.5);
    const qy = Math.abs(fract(py * 0.25) - 0.5);
    h = (qx + qy) * 2 - 0.5;
  }
  const t = Math.min(1, Math.max(0, (Math.abs(x) - 7) / 11));
  const c = t * t * (3 - 2 * t);
  return g.y + h * g.height * (0.12 + 0.88 * c) - (1 - c) * 0.6;
}

function setFromGround(u, prefix, g) {
  u[`uPat${prefix}`].value = g.pattern;
  u[`u${prefix}1`].value.set(g.colorA);
  u[`u${prefix}2`].value.set(g.colorB);
  u[`u${prefix}3`].value.set(g.colorC);
  u[`uScale${prefix}`].value = g.scale;
  u[`uHeight${prefix}`].value = g.height;
  u[`uSpeed${prefix}`].value = g.speed;
  u[`uEm${prefix}`].value.set(g.emissive);
  u[`uEmStr${prefix}`].value = g.emissiveStrength;
  u[`uY${prefix}`].value = g.y;
}

export class Ground {
  constructor() {
    const u = {
      uTime: { value: 0 },
      uBoundary: { value: -1e9 },
      uSunDir: { value: new THREE.Vector3(0.3, 0.5, -1) },
      uSunCol: { value: new THREE.Color(1, 1, 1) },
      uSunInt: { value: 1.5 },
      uHemiSky: { value: new THREE.Color(1, 1, 1) },
      uHemiGround: { value: new THREE.Color(0.5, 0.5, 0.5) },
      uHemiInt: { value: 1 },
    };
    for (const p of ['A', 'B']) {
      u[`uPat${p}`] = { value: 0 };
      u[`u${p}1`] = { value: new THREE.Color() };
      u[`u${p}2`] = { value: new THREE.Color() };
      u[`u${p}3`] = { value: new THREE.Color() };
      u[`uScale${p}`] = { value: 0.05 };
      u[`uHeight${p}`] = { value: 0 };
      u[`uSpeed${p}`] = { value: 0 };
      u[`uEm${p}`] = { value: new THREE.Color() };
      u[`uEmStr${p}`] = { value: 0 };
      u[`uY${p}`] = { value: -1 };
    }
    this.uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, u]);
    // merge kopyalar — renk referanslarını yeniden bağla
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: vert, fragmentShader: frag, fog: true });
    const geo = new THREE.PlaneGeometry(SIZE_X, SIZE_Z, SEG_X, SEG_Z);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    this.cellX = SIZE_X / SEG_X;
    this.cellZ = SIZE_Z / SEG_Z;
    this.currentA = null;
    this.currentB = null;
  }

  /** Mevcut biyom zemini (A) — sınır yok. */
  setGround(g) {
    setFromGround(this.uniforms, 'A', g);
    setFromGround(this.uniforms, 'B', g);
    this.uniforms.uBoundary.value = -1e9;
  }

  /** Sonraki biyom zeminini kapının z konumundan itibaren hazırla. */
  setNext(g, boundaryZ) {
    setFromGround(this.uniforms, 'B', g);
    this.uniforms.uBoundary.value = boundaryZ;
  }

  /** Geçiş tamamlandığında B'yi A'ya taşı. */
  commitNext(g) {
    this.setGround(g);
  }

  applyLight(p) {
    const u = this.uniforms;
    u.uSunDir.value.copy(p.sunDir);
    u.uSunCol.value.copy(p.dirColor);
    u.uSunInt.value = p.dirIntensity;
    u.uHemiSky.value.copy(p.hemiSky);
    u.uHemiGround.value.copy(p.hemiGround);
    u.uHemiInt.value = p.hemiIntensity;
  }

  update(dt, camera) {
    this.uniforms.uTime.value += dt;
    const x = Math.round(camera.position.x / this.cellX) * this.cellX;
    const z = Math.round((camera.position.z - SIZE_Z * 0.38) / this.cellZ) * this.cellZ;
    this.mesh.position.set(x, 0, z);
  }
}
