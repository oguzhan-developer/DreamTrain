// Biyom zemini — tek mesh, tek shader. İki parametre seti (A: mevcut biyom, B: sonraki biyom) dünya z sınırında
// yumuşakça karışır; böylece yeni biyomun zemini tam olarak Rüya Kapısı'nda başlar. Desen, dalga ve yükseklik
// dünya koordinatından hesaplanır, mesh kamerayla birlikte ızgaraya oturtularak taşınır (kayma yok).
// Her desen çifti için yalnız kendi kodunu içeren ayrı program derlenir: bütün desenler tek programda olunca
// ilk açılışta derleme bir dakikayı aşıyordu. Sonraki biyomun programı kapı uzaktayken arka planda hazırlanır.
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

// bulut kabarığı: yuvarlak tepeler, aralarında keskin yarıklar (desen 17); groundHeight'taki puff ile aynı
float puff(vec2 q, float t) {
  return 0.62 * abs(2.0 * vnoise(q) - 1.0) + 0.38 * abs(2.0 * vnoise(q * 2.3 + 7.7) - 1.0);
}

// soğuyan lav ovası (desen 20): solda raya yakın, sağda uzak iki lav nehri. Dönen: x = kıyıya uzaklık (nehir içinde < 0),
// y = nehir merkezine göre enine konum, z = yarı genişlik. JS eşi: lavaRivers()
vec3 lavaRiver(vec2 w) {
  float lx = -33.0 - 7.0 * sin(w.y * 0.017) - 3.5 * sin(w.y * 0.041 + 1.0);
  float rx = 80.0 + 14.0 * sin(w.y * 0.011 + 2.0) + 5.0 * sin(w.y * 0.027);
  float lw = 4.4 + 1.2 * sin(w.y * 0.029);
  vec3 a = vec3(abs(w.x - lx) - lw, w.x - lx, lw);
  vec3 b = vec3(abs(w.x - rx) - 6.5, w.x - rx, 6.5);
  return a.x < b.x ? a : b;
}

// kâğıt diyar (desen 23): yılankavi iki nehir; dönen: en yakın nehir kıyısına uzaklık (içeride eksi). JS: paperRiver
float paperRiver(vec2 w) {
  float xl = -33.0 + 7.0 * sin(w.y * 0.021) + 3.5 * sin(w.y * 0.047 + 1.3);
  float xr = 62.0 + 12.0 * sin(w.y * 0.013 + 2.0) + 5.0 * sin(w.y * 0.037);
  float sl = 0.147 * cos(w.y * 0.021) + 0.1645 * cos(w.y * 0.047 + 1.3);
  float sr = 0.156 * cos(w.y * 0.013 + 2.0) + 0.185 * cos(w.y * 0.037);
  return min(abs(w.x - xl) / sqrt(1.0 + sl * sl) - 5.5, abs(w.x - xr) / sqrt(1.0 + sr * sr) - 7.0);
}
`;

const heightSrc = /* glsl */ `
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
  if (k == 17) return puff(w * scale, 0.0) - 0.35; // şafak bulut denizi: kabarık tepeler (ayrıntı pattern'de)
  if (k == 8) return fbm(p * 0.6) - 0.3;
  if (k == 20) return mix(-0.3, fbm(p * 0.7) - 0.3, smoothstep(0.0, 14.0, lavaRiver(w).x)); // lav ovası: nehir yatağı düz
  if (k == 21) return fbm(p * 0.9) - 0.35; // dev bahçe: yumuşak toprak tümsekleri
  if (k == 22) return fbm(p * 0.7) - 0.3; // sonbahar vadisi
  if (k == 11) { vec2 q = abs(fract(p * 0.25) - 0.5); return (q.x + q.y) * 2.0 - 0.5; } // katlanmış kâğıt
  if (k == 23) return (vnoise(w * 0.022) * 0.7 + vnoise(w * 0.05 + 9.0) * 0.3) * smoothstep(4.0, 24.0, paperRiver(w)) * (0.35 + 0.65 * smoothstep(18.0, 46.0, abs(w.x))); // kâğıt diyar: ray ve nehir yakını yatık
  if (k == 29) return (fbm(p) - 0.42) * mix(0.16, 1.0, smoothstep(25.0, 130.0, abs(w.x))); // şenlik çayırı: ray boyunca vadi
  return 0.0;
}
`;

// Desen: rgb = albedo, emissive ayrı döner
const patternBody = /* glsl */ `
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
  } else if (k == 17) {
    col = cloudSea(w, c1, c2, c3, scale, t, em, emStr, emissive);
  } else if (k == 21) { // dev bahçe: iri kesekli nemli toprak (c1), yastık yastık yosun (c2) ve güneşli yosun uçları (c3)
    float px = fwidth(w.x) + fwidth(w.y);
    float big = fbm(w * 0.045 + 5.0);
    float mid = fbm(w * 0.21 + 2.0);
    float near = 1.0 - smoothstep(0.12, 0.7, px);
    vec2 q = w * 1.35 + 0.5 * vec2(vnoise(w * 0.9), vnoise(w * 0.9 + 9.0));
    vec2 cl = near > 0.0 ? voronoi(q) : vec2(0.4);               // kesek ve yosun yastığı aynı hücrelerden
    float dome = mix(0.55, 1.0 - smoothstep(0.05, 0.85, cl.x), near);
    float grain = mix(0.5, vnoise(w * 6.5), 1.0 - smoothstep(0.03, 0.16, px));
    vec3 soil = c1 * (0.58 + 0.20 * dome + 0.42 * mid + 0.34 * (grain - 0.5) + 0.22 * (vnoise(w * 2.3) - 0.5));
    float tuftN = mix(0.5, vnoise(w * 3.1 + 4.0) * 0.6 + grain * 0.4, near);
    vec3 moss = c2 * (0.62 + 0.42 * mid + 0.34 * (tuftN - 0.5) + 0.12 * dome);
    moss = mix(moss, c3, smoothstep(0.40, 0.75, big + (tuftN - 0.5) * 0.25) * (0.30 + 0.35 * tuftN));
    float m = smoothstep(0.42, 0.50, big * 0.75 + mid * 0.3 + (tuftN - 0.5) * 0.10 + 0.09 * smoothstep(9.0, 30.0, abs(w.x)));
    col = mix(soil, moss, m);
    spec = 0.06 * (1.0 - m);
  } else if (k == 22) { // sonbahar vadisi: kuru çayır (c1), aralarda toprak (c2), öbek öbek dökülmüş yapraklar (c3 ve tonları)
    float px = length(fwidth(w));
    float big = fbm(w * 0.045 + 5.0);
    float mid = fbm(w * 0.31);
    float fine = 1.0 - smoothstep(0.15, 0.7, px);
    col = mix(c2, c1, smoothstep(0.34, 0.56, big * 0.6 + mid * 0.45));
    col *= 0.86 + 0.3 * mix(0.5, vnoise(w * vec2(6.0, 2.3) + mid * 3.0), fine) * (0.6 + 0.8 * mid);
    float dens = mix(0.10, 0.92, smoothstep(0.40, 0.64, fbm(w * 0.06 + 21.0) * 0.72 + mid * 0.33));
    vec3 lk = c3 * vec3(0.80, 0.34, 0.30);
    vec3 la = c3 * vec3(1.08, 1.45, 1.35);
    col = mix(col, mix(lk, c3, 0.45 + 0.5 * mid) * 0.82, dens * mix(0.55, 0.28, fine)); // uzakta yaprakların ortalama rengi
    if (fine > 0.0) {
      vec2 q = w * 1.9;
      for (int i = 0; i < 2; i++) {
        vec2 c = floor(q);
        float h = hash2(c + 3.7);
        float an = h * 40.0;
        vec2 r = fract(q) - 0.5 - 0.3 * (vec2(hash2(c + 11.0), hash2(c + 23.0)) - 0.5);
        r = mat2(cos(an), -sin(an), sin(an), cos(an)) * r;
        float leaf = abs(r.y) / 0.19 + r.x * r.x / 0.12;
        float on = step(hash2(c + 41.0), dens) * (1.0 - smoothstep(0.82, 1.05, leaf)) * fine;
        vec3 lc = h < 0.4 ? lk : (h < 0.75 ? c3 : la);
        lc *= 0.72 + 0.36 * smoothstep(-0.05, 0.05, r.y); // orta damarın iki yanı
        col = mix(col, lc, on);
        q = w * 2.9 + 7.3;
      }
    }
  } else if (k == 16) { // ıslak cadde: renk streetColor'da hesaplanır (yansıma bakış açısına bağlı)
    emissive = vec3(0.0);
  } else if (k == 15) { // gece denizi: renk seaColor'da hesaplanır (yansıma bakış açısına bağlı)
    emissive = vec3(0.0);
  } else if (k == 18) { // gezegen halkası: renk ringDust'ta hesaplanır (bakış açısına bağlı)
    emissive = vec3(0.0);
  } else if (k == 19) { // kütüphane salonu: balıksırtı parke (c1, c2), ray boyunca mermer şerit ve pirinç kakma (c3)
    float px = max(fwidth(w.x), 1e-4);
    float pz = max(fwidth(w.y), 1e-4);
    float ax = abs(w.x);
    vec2 q = vec2(w.x / 1.4, w.y);
    float cx = floor(q.x);
    float fx = fract(q.x) - 0.5;
    float v = (q.y + (mod(cx, 2.0) * 2.0 - 1.0) * fx * 1.4) / 0.24; // her sütunda ters eğim
    float pl = floor(v);
    float near = 1.0 - smoothstep(0.08, 0.3, max(px, pz));
    float tone = mix(0.5, hash2(vec2(cx + 40.0, pl)), near);
    float grain = mix(0.5, vnoise(vec2(v * 6.0, (w.x + w.y) * 1.3)), 1.0 - smoothstep(0.02, 0.12, max(px, pz)));
    col = mix(c1, c2, tone * 0.75 + grain * 0.25);
    float gap = max(smoothstep(0.44, 0.5, abs(fract(v) - 0.5)), smoothstep(0.485, 0.5, abs(fx)));
    col *= 1.0 - 0.5 * gap * near;
    // ray koridoru: iki tonlu mermer karolar
    vec2 tq = w / 1.5;
    vec2 tf = abs(fract(tq) - 0.5);
    float tn = 1.0 - smoothstep(0.3, 1.2, max(px, pz));
    float chk = mix(0.5, mod(floor(tq.x) + floor(tq.y), 2.0), tn);
    float vein = smoothstep(0.06, 0.0, abs(vnoise(w * 0.9 + vnoise(w * 0.35) * 3.0) - 0.5));
    vec3 mar = mix(vec3(0.030, 0.036, 0.046), vec3(0.32, 0.27, 0.20), chk) * (0.8 + 0.4 * vein * tn);
    mar *= 1.0 - 0.4 * smoothstep(0.485, 0.5, max(tf.x, tf.y)) * tn;
    float edge = smoothstep(-px, px, ax - 8.25);
    col = mix(mar, col, edge);
    float brass = 1.0 - smoothstep(0.05, 0.05 + px, abs(abs(ax - 8.35) - 0.12));
    brass = max(brass, 1.0 - smoothstep(0.035, 0.035 + px, abs(ax - 12.0)));
    col = mix(col, c3, brass);
    emissive = c3 * brass * 0.06;
    spec = 0.35 + brass * 0.4 + (1.0 - edge) * 0.35;
  } else if (k == 20) { // soğuyan lav ovası: levha levha bazalt (c1, c2), kül örtüsü (c3), yama yama kor çatlaklar, lav nehirleri
    float px = fwidth(w.x) + fwidth(w.y);
    vec3 rv = lavaRiver(w);
    float big = fbm(w * 0.021 + 5.0);
    float mid = fbm(w * 0.17);
    rv.x += (vnoise(w * 0.42) - 0.5) * 1.5 + (vnoise(w * 1.3) - 0.5) * 0.5; // girintili kıyı
    if (rv.x < 0.6) { // akan lav: ortası akkor, üstünde sürüklenen kabuk levhaları, kıyıya doğru donar
      vec2 q = vec2(rv.y, w.y + t * 1.7);
      q += 1.3 * vec2(vnoise(q * 0.31 + t * 0.10), vnoise(q * 0.31 + 19.0));
      vec2 v = voronoi(q * vec2(0.34, 0.21));
      float edge = smoothstep(0.0, -2.6, rv.x);
      float cool = vnoise(q * vec2(0.16, 0.07) + 3.0);
      float crust = smoothstep(0.02, 0.22, v.y) * smoothstep(0.16 + 0.22 * edge, 0.40 + 0.22 * edge, cool + 0.3 * (1.0 - edge));
      float heat = (0.44 + 0.34 * edge) * (0.74 + 0.42 * vnoise(q * vec2(1.3, 0.6))) * (1.0 - (0.86 - 0.12 * vnoise(q * 2.3)) * crust);
      heat *= smoothstep(0.6, -0.5, rv.x);
      col = c1 * 0.6;
      emissive = lavaRamp(heat) * emStr;
      spec = 0.3;
    } else {
      vec2 v = voronoi(w * 0.15 + mid * 0.9);
      vec2 v2 = voronoi(w * 0.52 + mid * 1.6); // levhaların içindeki ince soğuma çatlakları
      float ash = smoothstep(0.42, 0.66, big * 0.6 + mid * 0.45);
      float seam = smoothstep(0.055 + px * 0.05, 0.0, v.y);
      float lip = smoothstep(0.05, 0.09, v.y) * smoothstep(0.26, 0.10, v.y) * (1.0 - smoothstep(0.2, 0.8, px)); // levha kenarı ışık alır
      float fine = smoothstep(0.05 + px * 0.10, 0.0, v2.y) * (1.0 - smoothstep(0.10, 0.45, px));
      // halat lav: levhaların üstünde kıvrım kıvrım donmuş dalgalar
      float grit = mix(vnoise(w * 2.6) * 0.6 + vnoise(w * 7.0) * 0.4, 0.5, smoothstep(0.08, 0.45, px));
      float rope = sin(w.y * 2.2 + w.x * 0.7 + mid * 26.0) * (1.0 - smoothstep(0.25, 0.9, px));
      col = mix(c1, c2, clamp(0.34 + (mid - 0.5) * 0.7 + rope * 0.22 + lip * 0.5 + (v2.x - 0.4) * 0.35 + (grit - 0.5) * 0.7, 0.0, 1.0));
      col = mix(col, c3, ash * (0.40 + 0.5 * grit));
      col *= (1.0 - seam * 0.78 * (1.0 - ash * 0.5)) * (1.0 - fine * 0.42 * (1.0 - ash * 0.7));
      float hot = smoothstep(0.55, 0.70, fbm(w * 0.027 + 11.0)) + smoothstep(9.0, 0.0, rv.x) * 0.8;
      hot *= smoothstep(7.0, 12.0, abs(w.x)) * (1.0 - ash * 0.7);
      float pulse = 0.75 + 0.25 * sin(uTime * 0.9 + big * 40.0);
      float core = smoothstep(0.05 + px * 0.04, 0.0, v.y);
      emissive = lavaRamp(core * 0.72 * pulse) * min(hot, 1.0) * emStr;
      emissive += em * col * (seam * hot * 1.2 + 1.5 * exp(-rv.x * 0.21)); // çatlağın ve nehrin yakınına vuran kor ışığı
      spec = 0.35 * (1.0 - ash);
    }
  } else if (k == 32) { // saat plakası: perlaj (üst üste binen dairesel perdah), pirinç dilim çizgileri, kadran yansıması
    float px = fwidth(w.x) + fwidth(w.y);
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 H = normalize(normalize(uSunDir) + V);
    vec2 g = w / 1.3; float row = floor(g.y / 0.62);
    vec2 d = vec2(fract(g.x + 0.5 * mod(row + 1.0, 2.0)) - 0.5, g.y - (row + 1.0) * 0.62); // üst sıra alttakini örter
    if (length(d) > 0.6) d = vec2(fract(g.x + 0.5 * mod(row, 2.0)) - 0.5, g.y - row * 0.62);
    float r = length(d) + 1e-4;
    float th = dot(vec2(-d.y, d.x) / r, H.xz); // perdah teğeti: ışık papyonu
    float fade = 1.0 - smoothstep(0.5, 1.8, px);
    float sheen = mix(0.35, 0.18 + 0.5 * pow(max(1.0 - th * th, 0.0), 10.0), fade);
    col = mix(c1, c2, 0.25 + 0.75 * sheen) * (1.0 - 0.16 * fade * smoothstep(0.52, 0.62, r));
    vec2 q = vec2(abs(w.x) - 12.2, abs(fract(w.y / 45.0) - 0.5) * 45.0 - 22.3);
    float ln = 0.7 * smoothstep(0.07 + px, 0.03, min(abs(q.x), abs(q.y)));
    col = mix(col, em, ln * step(8.6, abs(w.x)));
    vec3 R = reflect(-V, vec3(0.0, 1.0, 0.0));
    float az = R.x / max(-R.z, 0.05); float el = R.y / max(-R.z, 0.05) - 0.3;
    float dial = step(R.z, 0.0) * exp(-(az * az * 14.0 + el * el * 5.0));
    emissive = c3 * dial * emStr * (0.45 + 0.9 * sheen) + em * ln * 0.03;
  } else if (k == 29) { // şenlik çayırı: biçilmiş şeritler (c1/c2), çiy, çukurlarda biriken sabah sisi (c3)
    float px = fwidth(w.x) + fwidth(w.y);
    float big = fbm(p * 1.6 + 5.0);
    float mow = sin(w.y * 0.42 + sin(w.x * 0.05) * 2.0 + big * 3.0);
    col = mix(c2, c1, clamp(0.5 + 0.28 * smoothstep(-0.5, 0.5, mow) * (1.0 - smoothstep(0.8, 4.0, px)) + (big - 0.5) * 1.5, 0.0, 1.0));
    col *= mix(1.0, 0.86 + 0.28 * vnoise(w * 2.6), 1.0 - smoothstep(0.15, 0.9, px));
    vec2 cell = floor(w * 3.1);
    float fl = step(0.93, hash2(cell)) * smoothstep(0.30, 0.16, length(fract(w * 3.1) - 0.5)) * smoothstep(0.45, 0.6, vnoise(w * 0.09)) * (1.0 - smoothstep(0.25, 0.9, px));
    float pick = hash2(cell + 3.0);
    col = mix(col, pick < 0.4 ? vec3(1.0, 0.9, 0.72) : pick < 0.7 ? vec3(0.95, 0.3, 0.36) : vec3(1.0, 0.72, 0.16), fl);
    float low = smoothstep(0.56, 0.34, fbm(p)) * smoothstep(14.0, 60.0, abs(w.x));
    float mist = low * (0.45 + 0.55 * fbm(w * 0.02 + vec2(t * 0.05, t * 0.02)));
    col = mix(col, c3, mist * 0.8);
    emissive = em * emStr * mist;
    spec = 0.10 * (1.0 - mist);
  } else if (k == 12) { // gökkuşağı
    float h = fract(w.y * 0.01 + t * 0.1 + w.x * 0.002);
    vec3 rb = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
    col = rb * 0.4;
    emissive = rb * emStr * 0.6;
  } else if (k == 23) { // kâğıt diyar: üst üste kesilmiş washi yaprakları (c1 yeşil → c2 krem), kat izleri; nehirler (c3) baskılı kâğıt
    float px = fwidth(w.x) + fwidth(w.y);
    float rv = paperRiver(w) + (vnoise(w * 0.9) - 0.5) * 0.35;
    float grain = vnoise(w * vec2(9.0, 2.3)) * 0.5 + vnoise(w * vec2(2.1, 11.0)) * 0.5;
    grain = mix(grain, 0.5, smoothstep(0.1, 0.6, px));
    if (rv > 0.0) {
      // yaprak basamakları: nehir kıyısında kıyıya koşut, açıkta tepeleri izler
      float f = (vnoise(w * 0.021 + 5.0) * 0.72 + vnoise(w * 0.055) * 0.28) * 5.0 + (vnoise(w * 1.1) - 0.5) * 0.05;
      f = mix(min(rv * 0.34, 2.99), f, smoothstep(4.0, 14.0, rv));
      float lv = floor(f);
      float fr = f - lv;
      float slope = max(fwidth(f) / max(px, 1e-4), 0.004); // basamak/m: kenar ve gölge her yerde aynı genişlikte
      float r1 = hash2(vec2(lv, 3.0));
      col = mix(c1, c2, clamp(lv * 0.17 + r1 * 0.3 - 0.06, 0.0, 1.0));
      // kat izleri: her yaprak kendi yönünde üçgen ızgara
      float an = r1 * 3.1;
      mat2 rm = mat2(cos(an), -sin(an), sin(an), cos(an));
      vec2 q = rm * w / (9.0 + 5.0 * r1);
      vec2 qf = fract(q);
      float side = step(qf.x, qf.y);
      vec2 qa = min(qf, 1.0 - qf);
      float cr = min(min(qa.x, qa.y), abs(qf.x - qf.y) * 0.707) * (9.0 + 5.0 * r1);
      float vis = 1.0 - smoothstep(0.25, 1.4, px);
      col *= 0.93 + 0.13 * side + 0.06 * (hash2(floor(q)) - 0.5);
      col = mix(col, col * 0.7 + 0.28, (1.0 - smoothstep(0.02, 0.03 + px, cr)) * 0.5 * vis);
      col *= 1.0 - 0.10 * exp(-cr * 1.6) * vis;
      // bazı yapraklar benek baskılı
      float dot2 = 1.0 - smoothstep(0.13, 0.13 + px * 0.7, length(fract(q * 9.0) - 0.5));
      col = mix(col, col * 0.55 + vec3(0.42, 0.34, 0.16), dot2 * 0.35 * step(0.55, r1) * (1.0 - smoothstep(0.2, 0.8, px)));
      // kesik kenar: açık ince şerit, altındaki yaprağa düşen gölge
      float far = 1.0 - smoothstep(0.5, 2.5, px);
      float edge = 1.0 - smoothstep(0.16, 0.18 + px, fr / slope);
      col *= 1.0 - 0.36 * exp(-(1.0 - fr) / slope * 1.5) * far;
      col = mix(col, vec3(0.98, 0.93, 0.82), edge * 0.8 * far);
    } else {
      float dp = -rv;
      float lv = step(0.7, dp) + step(1.7, dp) + step(3.1, dp);
      col = mix(vec3(0.80, 0.90, 0.90), c3, lv * 0.333);
      float e = min(min(abs(dp - 0.7), abs(dp - 1.7)), min(abs(dp - 3.1), dp));
      col *= 1.0 - 0.28 * exp(-max(e, 0.0) * 6.0);
      // akan dalga baskısı: üst üste binen yaylar
      vec2 q = vec2(w.x, w.y - t) * vec2(0.62, 1.05);
      float ring = 1.0;
      float dm = 9.0;
      for (int i = 0; i < 3; i++) {
        float row = floor(q.y) + float(i);
        vec2 c = vec2(floor(q.x + 0.5 * mod(row, 2.0)) + 0.5 - 0.5 * mod(row, 2.0), row);
        float d = length((q - c) * vec2(1.0, 0.72));
        if (d < 0.72 && dm > 8.0) { dm = d; ring = abs(fract(d * 5.6) - 0.5); }
      }
      float wl = smoothstep(0.30 - px, 0.40 + px, ring) * step(dm, 8.0) * (1.0 - smoothstep(0.12, 0.5, px));
      col = mix(col, vec3(0.93, 0.96, 0.92), wl * 0.42 * step(1.7, dp));
      spec = 0.25;
    }
    col *= 0.90 + 0.20 * grain;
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
`;

/** İşlevin yalnız n numaralı desenini bırakan kopyası: diğer dallar derleyicide elenir. */
function only(src, from, to, n) {
  return src.replace(from, to).replace(/k == (\d+)/g, (_, d) => (Number(d) === n ? 'true' : 'false'));
}

/** a ve b desenlerini çizen programın kaynağı; b yoksa tek desen (sınır ve karışım yok). */
function shaderSource(a, b) {
  const pair = b !== undefined;
  const head = `#define PAT_A ${a}\n#define PAT_B ${pair ? b : -1}\n${pair ? '#define PAIR\n' : ''}`;
  const both = (src, name) => only(src, `${name}(`, `${name}A(`, a) + (pair ? only(src, `${name}(`, `${name}B(`, b) : '');
  return {
    vertexShader: head + vert.replace('//HEIGHT', () => both(heightSrc, 'heightFn')),
    fragmentShader: head + frag.replace('//PATTERN', () => both(patternBody, 'pattern')),
  };
}

const vert = /* glsl */ `
${common}
//HEIGHT
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vB;
#include <fog_pars_vertex>

float corridor(float x) { return smoothstep(7.0, 18.0, abs(x)); }

float fullHeight(vec2 w, float b) {
  float c = corridor(w.x);
  float h = heightFnA(uPatA, w, uScaleA, uSpeedA) * uHeightA;
  float y = uYA;
#ifdef PAIR
  h = mix(h, heightFnB(uPatB, w, uScaleB, uSpeedB) * uHeightB, b);
  y = mix(uYA, uYB, b);
#endif
  h *= mix(0.12, 1.0, c);
  return y + h - (1.0 - c) * 0.6;
}

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
#ifdef PAIR
  float b = smoothstep(uBoundary + 4.0, uBoundary - 4.0, wp.z);
#else
  float b = 0.0;
#endif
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

// ----------------------------------------------------------- şafak bulut denizi (desen 17)
/** Hücre başına bir kubbe: yuvarlak tepeler, aralarında yumuşak yarık (0..1). */
float domes(vec2 x) {
  vec2 n = floor(x); vec2 f = fract(x);
  float s = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j));
    vec2 r = g + 0.15 + 0.7 * vec2(hash2(n + g), hash2(n + g + 17.0)) - f;
    s += exp(-9.0 * dot(r, r)); // yumuşak en büyük (log-sum): dikişsiz kubbe birleşimi
  }
  return clamp(1.0 + log(s + 1e-4) * 0.32, 0.0, 1.0);
}

/** Büyük kabarık + iki kat kubbe; ince kat uzakta söner. */
float puffDetail(vec2 w, float scale, float t, float px) {
  vec2 q = w * scale;
  vec2 b = q + 0.10 * vec2(vnoise(q * 3.7 + 3.1), vnoise(q * 3.7 + 9.4)) + t * 0.0012;
  float h = puff(q, t) * 0.8 + 0.34 * domes(b * 3.4) * (1.0 - smoothstep(6.0, 16.0, px));
  float fade = 1.0 - smoothstep(1.8, 4.8, px);
  if (fade > 0.0) h += 0.20 * fade * domes(b * 8.9 + 4.0);
  return h;
}

/** c1: güneş alan tepe, c2: gölgeli yamaç, c3: derin yarık; em: güneşin süzüldüğü ince kenar. */
vec3 cloudSea(vec2 w, vec3 c1, vec3 c2, vec3 c3, float scale, float t, vec3 em, float emStr, out vec3 emissive) {
  float px = fwidth(w.x) + fwidth(w.y);
  float e = 0.035 / scale;
  vec2 L = normalize(uSunDir.xz);
  float h = puffDetail(w, scale, t, px);
  float hs = puffDetail(w + L * e, scale, t, px);
  float lit = smoothstep(-0.13, 0.12, h - hs);
  float deep = smoothstep(0.62, 0.15, h);
  vec3 col = mix(c2, c1, lit);
  col = mix(col, c3, deep * 0.6);
  emissive = em * emStr * lit * smoothstep(0.35, 0.9, h);
  return col;
}

/** Lav rengi: 0 soğuk kabuk → 1 akkor. */
vec3 lavaRamp(float k) {
  return vec3(1.9, 0.16, 0.012) * smoothstep(0.12, 0.6, k) + vec3(1.1, 0.72, 0.14) * smoothstep(0.52, 1.0, k);
}

//PATTERN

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

// ----------------------------------------------------------- gezegen halkası (desen 18)
/** Ray boyunca uzanan toz ve buz bantları (c2 gölgede, c3 güneşte), aralarında derin boşluk (c1) ve altta yıldızlar. */
vec3 ringDust(vec2 w, vec3 c1, vec3 c2, vec3 c3, vec3 em, float emStr, vec3 V, vec3 L) {
  float px = fwidth(w.x);
  float x = w.x + 26.0 * (vnoise(w * vec2(0.012, 0.0035)) - 0.5);
  // geniş bant → oluk → ince çizgi; uzakta incelikler ortalamaya söner
  float b1 = vnoise(vec2(x * 0.026, 3.0));
  float b2 = mix(vnoise(vec2(x * 0.11, w.y * 0.0018 + 9.0)), 0.5, smoothstep(3.0, 9.0, px));
  float b3 = mix(vnoise(vec2(x * 0.62, w.y * 0.004)), 0.5, smoothstep(0.5, 1.7, px));
  float clump = vnoise(w * vec2(0.05, 0.016) + 5.0) * 0.7 + vnoise(w * vec2(0.17, 0.06)) * 0.3;
  float grit = mix(vnoise(w * vec2(1.9, 0.9)), 0.5, smoothstep(0.15, 0.7, length(fwidth(w)))); // toz tanesi dokusu
  float dens = smoothstep(0.30, 0.72, b1 * 0.62 + b2 * 0.38) * (0.55 + 0.9 * b3) * (0.35 + 1.3 * clump) * (0.75 + 0.5 * grit);
  // güneşe bakarken toz ışığı öne saçar
  float fwd = pow(max(dot(-V, L), 0.0), 5.0);
  vec3 dust = mix(c2, c3, clamp((vnoise(vec2(x * 0.019, 41.0)) - 0.32) * 1.7 + (b2 - 0.5) * 0.7, 0.0, 1.0)); // bant bant sıcak toz, soğuk buz
  vec3 col = mix(c1, dust * 0.42, clamp(dens, 0.0, 1.0)) + em * emStr * dens * fwd * 0.8;
  // iri taneler: buz ve taş parçaları tek tek parlar
  vec2 cell = floor(w * 1.1);
  vec2 cf = fract(w * 1.1) - 0.5 - 0.6 * (vec2(hash2(cell), hash2(cell + 5.0)) - 0.5);
  float pz = length(fwidth(w)) * 1.1;
  float big = hash2(cell + 7.0);
  float r = 0.04 + 0.2 * big * big * big * big;
  float gr = step(0.62, hash2(cell + 11.0)) * smoothstep(r + pz, r * 0.4, length(cf)) * (1.0 - smoothstep(0.15, 0.7, pz));
  col += mix(c3, vec3(0.75, 0.86, 1.0), hash2(cell + 2.0)) * gr * clamp(dens * 1.6, 0.0, 1.0) * (0.12 + 0.5 * big * big);
  // boşlukların altından görünen yıldızlar (çok derinde: kayma az)
  vec2 q = w - V.xz / max(V.y, 0.12) * 260.0;
  vec2 sc = floor(q * 0.16);
  vec2 sf = fract(q * 0.16) - 0.5 - 0.6 * (vec2(hash2(sc), hash2(sc + 3.0)) - 0.5);
  float ps = length(fwidth(q)) * 0.16;
  col += vec3(0.8, 0.88, 1.0) * step(0.86, hash2(sc + 9.0)) * smoothstep(0.05 + ps, 0.0, length(sf)) * (1.0 - smoothstep(0.1, 0.4, ps)) * (1.0 - clamp(dens * 1.5, 0.0, 1.0));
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

// ----------------------------------------------------------- ıslak arduvaz (desen 24)
/** Yağmur sonrası taş döşek: derzlerde yosun, su birikintileri. wet = altına çizilmiş aynalı sahnenin görünme payı. */
vec3 wetStone(vec2 w, vec3 c1, vec3 c2, vec3 c3, vec3 V, out float wet) {
  float px = length(fwidth(w));
  float big = fbm(w * 0.045 + 5.0);
  float fine = mix(vnoise(w * 1.9), 0.5, smoothstep(0.2, 0.9, px));
  float pud = smoothstep(0.44, 0.56, big + (fine - 0.5) * 0.10);
  vec2 v = voronoi(w * vec2(0.24, 0.17) + 0.5 * vnoise(w * 0.12));
  float seam = smoothstep(0.045 + px * 0.05, 0.015, v.y) * (1.0 - smoothstep(0.5, 2.5, px));
  vec3 col = mix(c2, c1, clamp(0.25 + 0.5 * vnoise(w * 0.33 + 9.0) + 0.4 * (fine - 0.5), 0.0, 1.0));
  col = mix(col, c3 * (0.25 + 0.4 * fine), seam * 0.8 * (1.0 - pud));
  col = mix(col, c3, smoothstep(0.42, 0.26, big + (fine - 0.5) * 0.16) * 0.6);
  col *= 1.0 - 0.5 * pud;
  float fres = 0.06 + 0.94 * pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0);
  float rip = 0.94 + 0.06 * sin(w.y * 2.3 + w.x * 0.9 + uTime * 0.7 + fine * 5.0);
  wet = fres * mix(0.22 * (1.0 - seam), 0.92, pud) * rip;
  return col;
}

void main() {
  vec3 emissive = vec3(0.0); float spec = 0.0; vec3 albedo = vec3(0.0);
#ifdef PAIR
  vec3 emB = vec3(0.0); float spB = 0.0; vec3 colB = vec3(0.0);
  if (vB < 0.999) albedo = patternA(uPatA, vWorld.xz, uA1, uA2, uA3, uScaleA, uSpeedA, uEmA, uEmStrA, emissive, spec);
  if (vB > 0.001) colB = patternB(uPatB, vWorld.xz, uB1, uB2, uB3, uScaleB, uSpeedB, uEmB, uEmStrB, emB, spB);
  albedo = mix(albedo, colB, vB);
  emissive = mix(emissive, emB, vB);
  spec = mix(spec, spB, vB);
#else
  albedo = patternA(uPatA, vWorld.xz, uA1, uA2, uA3, uScaleA, uSpeedA, uEmA, uEmStrA, emissive, spec);
#endif

  vec3 n = normalize(vNormalW);
  vec3 L = normalize(uSunDir);
  float diff = max(dot(n, L), 0.0);
  vec3 hemi = mix(uHemiGround, uHemiSky, n.y * 0.5 + 0.5) * uHemiInt;
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 H = normalize(L + V);
  float sp = pow(max(dot(n, H), 0.0), 60.0) * spec;
  vec3 col = albedo * (hemi * 0.55 + uSunCol * uSunInt * diff * 0.32) + uSunCol * sp * 0.8 + emissive;
#if PAT_A == 15
  if (vB < 0.999) col = mix(seaColor(vWorld.xz, uA1, uA2, uA3, uEmA, uEmStrA, V, L), col, vB);
#endif
#if PAT_B == 15
  if (vB > 0.001) col = mix(col, seaColor(vWorld.xz, uB1, uB2, uB3, uEmB, uEmStrB, V, L), vB);
#endif
#if PAT_A == 18
  if (vB < 0.999) col = mix(ringDust(vWorld.xz, uA1, uA2, uA3, uEmA, uEmStrA, V, L), col, vB);
#endif
#if PAT_B == 18
  if (vB > 0.001) col = mix(col, ringDust(vWorld.xz, uB1, uB2, uB3, uEmB, uEmStrB, V, L), vB);
#endif
#if PAT_A == 16
  if (vB < 0.999) col = mix(streetColor(vWorld.xz, uA1, uA2, uA3, uEmA * uEmStrA, hemi, V), col, vB);
#endif
#if PAT_B == 16
  if (vB > 0.001) col = mix(col, streetColor(vWorld.xz, uB1, uB2, uB3, uEmB * uEmStrB, hemi, V), vB);
#endif
  float alpha = 1.0; // yalnız desen 24'te 1'den küçük: önceden çizilen aynalı sahne görünür
#if PAT_A == 24 || PAT_B == 24
  vec3 lit = hemi * 0.55 + uSunCol * uSunInt * diff * 0.32;
  float wA = 0.0; float wB = 0.0;
#if PAT_A == 24
  if (vB < 0.999) col = mix(wetStone(vWorld.xz, uA1, uA2, uA3, V, wA) * lit, col, vB);
#endif
#if PAT_B == 24
  if (vB > 0.001) col = mix(col, wetStone(vWorld.xz, uB1, uB2, uB3, V, wB) * lit, vB);
#endif
  alpha = 1.0 - mix(wA, wB, vB);
#endif
#ifdef PAIR
  // sınırda ince parlayan çizgi (kapı izi)
  float seam = exp(-pow((vWorld.z - uBoundary) * 0.4, 2.0));
  col += mix(uEmA, uEmB, 0.5) * seam * 0.6 * step(-1e8, uBoundary);
#endif
  gl_FragColor = vec4(col, alpha);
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

/** Desen 20 lav nehirleri (shader'daki lavaRiver ile aynı): en yakın nehrin merkezi, yarı genişliği ve kıyıya uzaklık. */
export function lavaRiver(x, z) {
  const lx = -33 - 7 * Math.sin(z * 0.017) - 3.5 * Math.sin(z * 0.041 + 1);
  const rx = 80 + 14 * Math.sin(z * 0.011 + 2) + 5 * Math.sin(z * 0.027);
  const lw = 4.4 + 1.2 * Math.sin(z * 0.029);
  const a = { x: lx, half: lw, dist: Math.abs(x - lx) - lw };
  const b = { x: rx, half: 6.5, dist: Math.abs(x - rx) - 6.5 };
  return a.dist < b.dist ? a : b;
}

/** Kâğıt diyar (desen 23) nehirlerinin eksen x'i; side < 0 sol, > 0 sağ. Yarı genişlik 5,5 / 7 m. z dünya koordinatıdır. */
export function paperRiverX(side, z) {
  return side < 0 ? -33 + 7 * Math.sin(z * 0.021) + 3.5 * Math.sin(z * 0.047 + 1.3) : 62 + 12 * Math.sin(z * 0.013 + 2) + 5 * Math.sin(z * 0.037);
}
/** En yakın kâğıt nehir kıyısına uzaklık (nehrin içinde eksi); shader'daki paperRiver ile aynı. */
export function paperRiver(x, z) {
  const sl = 0.147 * Math.cos(z * 0.021) + 0.1645 * Math.cos(z * 0.047 + 1.3);
  const sr = 0.156 * Math.cos(z * 0.013 + 2) + 0.185 * Math.cos(z * 0.037);
  return Math.min(Math.abs(x - paperRiverX(-1, z)) / Math.hypot(1, sl) - 5.5, Math.abs(x - paperRiverX(1, z)) / Math.hypot(1, sr) - 7);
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
  else if (k === 17) h = 0.62 * Math.abs(2 * vnoise(px, py) - 1) + 0.38 * Math.abs(2 * vnoise(px * 2.3 + 7.7, py * 2.3 + 7.7) - 1) - 0.35;
  else if (k === 8) h = fbm(px * 0.6, py * 0.6) - 0.3;
  else if (k === 22) h = fbm(px * 0.7, py * 0.7) - 0.3;
  else if (k === 21) h = fbm(px * 0.9, py * 0.9) - 0.35;
  else if (k === 20) {
    const s = Math.min(1, Math.max(0, lavaRiver(x, z).dist / 14));
    h = -0.3 + (fbm(px * 0.7, py * 0.7)) * s * s * (3 - 2 * s);
  } else if (k === 11) {
    const qx = Math.abs(fract(px * 0.25) - 0.5);
    const qy = Math.abs(fract(py * 0.25) - 0.5);
    h = (qx + qy) * 2 - 0.5;
  } else if (k === 23) {
    const s = Math.min(1, Math.max(0, (paperRiver(x, z) - 4) / 20));
    h = (vnoise(x * 0.022, z * 0.022) * 0.7 + vnoise(x * 0.05 + 9, z * 0.05 + 9) * 0.3) * s * s * (3 - 2 * s);
    const r = Math.min(1, Math.max(0, (Math.abs(x) - 18) / 28));
    h *= 0.35 + 0.65 * r * r * (3 - 2 * r);
  } else if (k === 29) {
    const s = Math.min(1, Math.max(0, (Math.abs(x) - 25) / 105));
    h = (fbm(px, py) - 0.42) * (0.16 + 0.84 * s * s * (3 - 2 * s));
  }
  const t = Math.min(1, Math.max(0, (Math.abs(x) - 7) / 11));
  const c = t * t * (3 - 2 * t);
  return g.y + h * g.height * (0.12 + 0.88 * c) - (1 - c) * 0.6;
}

/**
 * Zemin mesh'inin (x, z) noktasında çizilen yüksekliği: groundHeight ızgara köşelerinde alınır, üçgen içinde doğrusal
 * karışır. Küçük nesneler (çimen, çiçek) bununla tam yüzeye oturur.
 */
export function groundMeshHeight(g, x, z) {
  const cx = SIZE_X / SEG_X;
  const cz = SIZE_Z / SEG_Z;
  const ix = Math.floor(x / cx);
  const iz = Math.floor(z / cz);
  const u = x / cx - ix;
  const v = z / cz - iz;
  const h = (i, k) => groundHeight(g, (ix + i) * cx, (iz + k) * cz);
  const b = h(0, 1);
  const d = h(1, 0);
  if (u + v <= 1) {
    const a = h(0, 0);
    return a + (d - a) * u + (b - a) * v;
  }
  const c = h(1, 1);
  return c + (b - c) * (1 - u) + (d - c) * (1 - v);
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
    this.variants = new Map(); // 'a' ya da 'a>b' → o desenlerin materyali; hepsi aynı uniform'ları paylaşır
    this.view = null; // son çizimin koşulları: arka planda derlenen program aynı ayarlarla hazırlanır
    const geo = new THREE.PlaneGeometry(SIZE_X, SIZE_Z, SEG_X, SEG_Z);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, this._variant(0));
    this.mesh.onBeforeRender = (renderer, scene, camera) => {
      this.view = { renderer, scene, camera, target: renderer.getRenderTarget() };
    };
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    this.cellX = SIZE_X / SEG_X;
    this.cellZ = SIZE_Z / SEG_Z;
    this.currentA = null;
    this.currentB = null;
  }

  /** Desen (çifti) için materyal; ilk istekte üretilir. */
  _variant(a, b) {
    const key = b === undefined ? `${a}` : `${a}>${b}`;
    let m = this.variants.get(key);
    if (!m) {
      m = new THREE.ShaderMaterial({ uniforms: this.uniforms, ...shaderSource(a, b), fog: true });
      // Islak taş (24) arkasındaki aynalı sahneyle karışır; diğer desenlerde karışım kapalı
      if (a === 24 || b === 24) m.blending = THREE.CustomBlending;
      this.variants.set(key, m);
    }
    return m;
  }

  /** Nesnenin (gizli parçaları dahil) programlarını oyunu durdurmadan derler; bitince (ya da henüz çizim yapılmadıysa hemen) done çağrılır. */
  precompile(object, done = () => {}) {
    const v = this.view;
    if (!v) return done();
    const { renderer } = v;
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(v.target);
    const ready = renderer.compileAsync(object, v.camera, v.scene);
    renderer.setRenderTarget(prev);
    ready.then(done, done);
  }

  /** Mevcut biyom zemini (A) — sınır yok. */
  setGround(g) {
    setFromGround(this.uniforms, 'A', g);
    setFromGround(this.uniforms, 'B', g);
    this.uniforms.uBoundary.value = -1e9;
    this.next = null;
    this.mesh.material = this._variant(g.pattern);
  }

  /** Sonraki biyom zeminini kapının z konumundan itibaren hazırla. */
  setNext(g, boundaryZ) {
    setFromGround(this.uniforms, 'B', g);
    this.uniforms.uBoundary.value = boundaryZ;
    const pair = this._variant(this.uniforms.uPatA.value, g.pattern);
    this.next = pair;
    const probe = (m) => new THREE.Mesh(this.mesh.geometry, m);
    this.precompile(probe(pair), () => {
      if (this.next === pair) this.mesh.material = pair;
    });
    this.precompile(probe(this._variant(g.pattern))); // geçiş bitince kullanılacak tek desenli program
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
