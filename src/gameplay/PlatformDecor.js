// Peron süslemesi: yakından bakılınca da güzel olsun diye ayrıntı parçaları (zemin plakaları, kenar taşı, kanopi süsleri,
// mobilya, bina/büfe ayrıntıları, sinyal). Her şey paylaşılan (durak başına tek) geometriye birleştirilir;
// durak başına yalnızca birkaç ek mesh (instanced çiçekler/noktalar, tabela dokuları, cam, sinyal) çizilir.
// Mobilya yerleştirilirken çarpışma kutuları (obs), oturulabilir bankların listesi ve sefer tabloları AYNI döngüden üretilir:
// görsel ile çarpışma asla ayrışmaz.
import * as THREE from 'three';
import { getBiomeData } from '../config/biomeConfig.js';

const PI = Math.PI;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let _g = null;
function geos() {
  if (_g) return _g;
  const lathe = (pts, seg = 10) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  _g = {
    arc: new THREE.TorusGeometry(0.5, 0.07, 4, 8, PI), // S kıvrımı yarım dairesi
    ring: new THREE.TorusGeometry(0.5, 0.12, 4, 8),
    hex: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
    dome: new THREE.ConeGeometry(0.5, 0.6, 5, 1, true), // kabartmalı nokta
    vase: lathe([[0, 0], [0.32, 0], [0.34, 0.08], [0.24, 0.22], [0.28, 0.5], [0.46, 0.88], [0.5, 1.0], [0.42, 1.0], [0, 0.92]]),
    bowl: new THREE.SphereGeometry(0.5, 8, 4, 0, PI * 2, PI / 2, PI / 2), // sepet (alt yarım küre)
    halfUp: new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1, false, 0, PI), // yukarı yarım disk (ekseni y; z π/2 ile x'e yatırılır)
    halfDown: new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1, false, PI, PI), // aşağı sarkan yarım disk (tente saçağı)
    flower: new THREE.IcosahedronGeometry(0.5, 0),
  };
  return _g;
}

const wedge = (i, n, r = 0.5) => new THREE.CylinderGeometry(r, r, 1, 3, 1, false, (i * PI) / n, PI / n);

/** Biyom paletinden 3 çiçek rengi */
export function flowerPalette(id) {
  const out = [];
  try {
    const p = getBiomeData(id).palette;
    for (const c of [p.sunColor, p.skyTop, p.skyHorizon]) {
      const col = new THREE.Color(c);
      const hsl = {};
      col.getHSL(hsl);
      col.setHSL(hsl.h, Math.max(0.6, hsl.s), Math.min(0.74, Math.max(0.6, hsl.l)));
      out.push(col);
    }
  } catch {
    /* biyom bilinmiyor */
  }
  return out.length ? out : [new THREE.Color(0xff8aa8), new THREE.Color(0xffd36b), new THREE.Color(0xc8a0ff)];
}

/** Biyomun karanlığı 0 (gündüz) … 1 (gece/alacakaranlık): fenerlerin parlaklığı buna bağlıdır */
export function biomeNight(id) {
  try {
    const p = getBiomeData(id).palette;
    const c = new THREE.Color(p.skyHorizon);
    const lum = 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;
    return Math.min(1, Math.max(0, 1 - lum / 0.62));
  } catch {
    return 0.3;
  }
}

/**
 * @param {object} k { part, PRIM, H, px, W, L, bays, C, obs }
 * @returns {{furn:any[], glow:any[], glass:any[], red:any[], green:any[], benches:any[], boards:any[], flowers:any[], domes:any[], decals:any[]}}
 */
export function buildDecor(k) {
  const { part, PRIM, H, px, W, L, bays, C, obs } = k;
  const g = geos();
  const rnd = rng(20260601);
  const furn = [];
  const glow = [];
  const glass = [];
  const red = [];
  const redHalo = [];
  const greenHalo = [];
  const green = [];
  const benches = [];
  const boards = [];
  const fountains = []; // taş su pınarları: kazan suyu doldurma noktası (E)
  const flowers = []; // { x, y, z, sc, ci }
  const domes = []; // [x, y, z]
  const decals = []; // { kind, geo }
  const F = (geo, col, t) => furn.push(part(geo, col, t));
  const Gl = (geo, col, t) => glow.push(part(geo, col, t));
  const ink = 0x2e3440;
  const ink2 = 0x46506a;
  const gold = 0xd9a441;
  const tones = [0xd8cfc0, 0xcfc5b4, 0xe0d8ca, 0xc4baa8];
  const edgeTones = [0xeee6d8, 0xe6ddcc, 0xf2ecdf];

  for (const s of [-1, 1]) {
    const X = (x) => s * x;
    const OB = (cx, cz, hx, hz) => obs.push({ x0: Math.min(X(cx - hx), X(cx + hx)), x1: Math.max(X(cx - hx), X(cx + hx)), z0: cz - hz, z1: cz + hz });

    // ---------------------------------------------------------------- 3.1 zemin: taş plaka deseni (0,8 × 0,6; sıralar yarım kaydırılmış; 1-2 mm yükseklik farkı; 4 ton)
    {
      const x0 = px + 0.72;
      const x1 = px + W - 0.22;
      const rows = 5;
      const rd = (x1 - x0) / rows;
      for (let r = 0; r < rows; r++) {
        for (let z = -L / 2 - (r % 2) * 0.4; z < L / 2; z += 0.8) {
          const a = Math.max(z, -L / 2);
          const b = Math.min(z + 0.8, L / 2);
          if (b - a < 0.12) continue;
          const y = H + 0.006 + Math.floor(rnd() * 3) * 0.001;
          F(PRIM.plane, tones[Math.floor(rnd() * 4)], { p: [X(x0 + (r + 0.5) * rd), y, (a + b) / 2], r: [-PI / 2, 0, 0], s: [rd - 0.024, b - a - 0.024, 1] });
        }
      }
    }
    // ---------------------------------------------------------------- kenar taşı: iri, yuvarlatılmış blok + kabartmalı sarı noktalar
    {
      const n = Math.round(L / 1.2);
      const bl = L / n;
      for (let i = 0; i < n; i++) {
        const z = -L / 2 + (i + 0.5) * bl;
        const tn = edgeTones[(i * 7 + (s > 0 ? 1 : 0)) % 3];
        F(PRIM.box, tn, { p: [X(px + 0.22), H - 0.03, z], s: [0.5, 0.075, bl - 0.02] });
        F(PRIM.box, tn, { p: [X(px + 0.0), H - 0.012, z], r: [0, 0, s * (PI / 4)], s: [0.06, 0.06, bl - 0.02] }); // raya bakan kenar yuvarlatılmış
      }
      for (let z = -L / 2 + 0.3; z < L / 2 - 0.2; z += 0.36) {
        domes.push([X(px + 0.57), H + 0.012, z]);
        domes.push([X(px + 0.67), H + 0.012, z + 0.18]);
      }
    }
    // ---------------------------------------------------------------- "Dikkat — Peron Kenarı" yazısı (zemine yatık düzlem)
    for (let z = -L / 2 + 7; z < L / 2; z += 14) {
      const geo = new THREE.PlaneGeometry(2.4, 0.34);
      remapUv(geo, 0.5, 1);
      geo.rotateX(-PI / 2);
      geo.rotateY(s < 0 ? -PI / 2 : PI / 2);
      geo.translate(X(px + 1.0), H + 0.013, z);
      decals.push({ kind: 'danger', geo });
    }
    // ---------------------------------------------------------------- peron yüzü (raya bakan tuğla): taş kuşak, kaide, kemerli havalandırma delikleri
    F(PRIM.box, C.coping, { p: [X(px + 0.035), H - 0.16, 0], s: [0.07, 0.09, L] });
    F(PRIM.box, C.stone, { p: [X(px + 0.035), 0.07, 0], s: [0.07, 0.14, L] });
    for (let z = -L / 2 + 3; z < L / 2; z += 6) {
      F(g.halfUp, C.coping, { p: [X(px + 0.04), 0.5, z], r: [0, 0, PI / 2], s: [0.66, 0.04, 0.66] }); // kemer çerçevesi
      F(PRIM.box, C.coping, { p: [X(px + 0.04), 0.3, z], s: [0.04, 0.4, 0.66] });
      F(g.halfUp, 0x1c1418, { p: [X(px + 0.055), 0.52, z], r: [0, 0, PI / 2], s: [0.5, 0.04, 0.5] }); // koyu boşluk
      F(PRIM.box, 0x1c1418, { p: [X(px + 0.055), 0.32, z], s: [0.04, 0.4, 0.5] });
      for (let i = 0; i < 3; i++) F(PRIM.box, ink2, { p: [X(px + 0.07), 0.22 + i * 0.12, z], s: [0.02, 0.025, 0.5] }); // panjur çıtaları
    }
    // ---------------------------------------------------------------- 3.2 kanopi: sütun başlığı (çiçek), kaide kalıbı, S kıvrımlı konsol dantelası
    const colX = px + W - 0.7;
    const roofCx = px + W / 2 - 0.2;
    const roofW = W + 0.9;
    bays.forEach((z, bi) => {
      F(PRIM.cylLow, ink2, { p: [X(colX), 1.32, z], s: [0.3, 0.06, 0.3] }); // kaide yuvarlak kalıbı
      F(PRIM.cylLow, gold, { p: [X(colX), 1.4, z], s: [0.26, 0.04, 0.26] });
      for (const a of [0, 1]) {
        for (const e of [-1, 1]) F(PRIM.ico, 0xe8b44a, { p: [X(colX) + (a ? 0 : e * 0.15), 4.45, z + (a ? e * 0.15 : 0)], r: [0, a ? PI / 2 : 0, 0], s: [0.22, 0.08, 0.11] }); // dört yaprak
      }
      F(g.ring, gold, { p: [X(colX), 4.5, z], r: [PI / 2, 0, 0], s: [0.36, 0.36, 0.6] }); // halka
      F(PRIM.sphereLow, gold, { p: [X(colX), 4.72, z], s: 0.1 });
      // konsol dantelası: ters yönlü iki yarım daire (S)
      F(g.arc, ink, { p: [X(colX - 0.5), 4.3, z], s: [0.5, 0.5, 0.9] });
      F(g.arc, ink, { p: [X(colX - 1.0), 4.3, z], r: [0, 0, PI], s: [0.5, 0.5, 0.9] });
      // her iki sütunda bir asma çiçek sepeti: zincir + sepet + sarkık yapraklar + çiçekler
      if (bi % 2 === 0) {
        const bx = X(colX - 0.9);
        F(PRIM.cylLow, ink, { p: [bx, 4.28, z], s: [0.012, 0.8, 0.012] });
        F(g.bowl, 0x6a4a34, { p: [bx, 3.74, z], s: [0.5, 0.36, 0.5] });
        F(g.ring, gold, { p: [bx, 3.9, z], r: [PI / 2, 0, 0], s: [0.5, 0.5, 0.3] });
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * PI * 2;
          F(PRIM.coneLow, C.green, { p: [bx + Math.cos(a) * 0.22, 3.55, z + Math.sin(a) * 0.22], r: [PI, 0, 0], s: [0.07, 0.38 + (i % 3) * 0.06, 0.07] }); // sarkık yaprak
        }
        for (let i = 0; i < 4; i++) flowers.push({ x: bx + Math.cos(i * 1.57) * 0.1, y: 3.98, z: z + Math.sin(i * 1.57) * 0.1, sc: 0.13, ci: i % 3 });
      }
    });
    // alt tavan: ahşap lambri şeritleri (çatı eğimini izler)
    for (let o = -roofW / 2 + 0.4; o < roofW / 2 - 0.3; o += 0.44) {
      F(PRIM.box, Math.round((o + roofW) / 0.44) % 2 ? C.woodD : C.wood, { p: [X(roofCx + o * Math.cos(0.12)), 4.828 + o * Math.sin(0.12), 0], r: [0, 0, s * 0.12], s: [0.22, 0.02, L - 0.3] });
    }
    // yağmur oluğu + uçlarda iniş borusu
    F(PRIM.cylLow, ink2, { p: [X(px - 0.58), 4.6, 0], r: [PI / 2, 0, 0], s: [0.13, L - 0.2, 0.13] });
    for (const e of [-1, 1]) {
      F(PRIM.cylLow, ink2, { p: [X(px - 0.58), 2.4, e * (L / 2 - 0.25)], s: [0.08, 4.5, 0.08] });
      F(PRIM.box, ink, { p: [X(px - 0.58), 1.2, e * (L / 2 - 0.25)], s: [0.12, 0.05, 0.12] });
    }
    // zincirli sarkıt fenerler (sıcak ışık: emissive)
    for (const z of bays) {
      const lz = z + 4;
      const lx = X(px + 2.35);
      F(PRIM.cylLow, ink, { p: [lx, 4.4, lz], s: [0.012, 0.9, 0.012] });
      F(g.ring, gold, { p: [lx, 3.95, lz], r: [PI / 2, 0, 0], s: [0.2, 0.2, 0.4] });
      F(g.hex, ink, { p: [lx, 3.78, lz], s: [0.22, 0.04, 0.22] });
      F(PRIM.coneLow, ink, { p: [lx, 3.98, lz], r: [0, PI / 6, 0], s: [0.3, 0.14, 0.3] });
      F(PRIM.box, ink, { p: [lx, 3.62, lz], s: [0.16, 0.04, 0.16] });
      Gl(PRIM.sphereLow, 0xffd890, { p: [lx, 3.8, lz], s: 0.2 });
      // direk fenerinin ampulü
      Gl(PRIM.sphere, 0xffd890, { p: [X(px + 0.9), 3.56, lz], s: 0.3 });
    }
    // camlı bölüm: peron uçlarında çerçeveli yarı saydam paneller
    for (const e of [-1, 1]) {
      const z = e * (L / 2 - 0.35);
      const xa = px + 0.9;
      const xb = px + W - 0.2;
      for (let i = 0; i <= 4; i++) F(PRIM.box, ink, { p: [X(xa + ((xb - xa) * i) / 4), H + 1.8, z], s: [0.05, 3.6, 0.05] });
      for (const y of [H + 0.12, H + 1.1, H + 3.55]) F(PRIM.box, ink, { p: [X((xa + xb) / 2), y, z], s: [xb - xa, 0.05, 0.05] });
      for (let i = 0; i < 4; i++) glass.push(part(PRIM.box, 0xbfd8e8, { p: [X(xa + ((xb - xa) * (i + 0.5)) / 4), H + 1.9, z], s: [(xb - xa) / 4 - 0.06, 3.3, 0.012] }));
    }

    // ---------------------------------------------------------------- 3.3 mobilya: her 8 m'lik bölmede dönüşümlü; çarpışma kutuları aynı döngüden
    const ORDER = [0, 1, 5, 2, 3, 4];
    bays.forEach((z, bi) => {
      const bz = z + 4;
      if (s > 0 && Math.abs(bz - 18) < 4.5) return; // büfenin önü: servis camı ve fiyat tabelası mobilyayla kapanmasın
      const kind = ORDER[(bi + (s > 0 ? 3 : 0)) % 6];
      if (kind === 0 || kind === 3) {
        // dökme demir kıvrımlı ayaklı ahşap bank (5 çıta, arkalık, kolçak): oturulabilir
        const cx = px + W - 1.2;
        OB(cx, bz, 0.28, 0.95);
        benches.push({ x: X(cx), z: bz, side: s });
        for (const e of [-0.85, 0.85]) {
          F(PRIM.box, ink, { p: [X(cx - 0.2), H + 0.22, bz + e], s: [0.05, 0.44, 0.05] });
          F(PRIM.box, ink, { p: [X(cx + 0.2), H + 0.5, bz + e], s: [0.05, 1.0, 0.05] });
          F(g.arc, ink, { p: [X(cx), H + 0.28, bz + e], r: [0, 0, PI], s: [0.4, 0.3, 0.7] }); // alt kıvrım
          F(g.ring, ink, { p: [X(cx - 0.2), H + 0.07, bz + e], r: [0, PI / 2, 0], s: [0.12, 0.12, 0.4] }); // ayak volütü
          F(PRIM.box, ink, { p: [X(cx - 0.02), H + 0.64, bz + e], s: [0.46, 0.04, 0.05] }); // kolçak
          F(PRIM.sphereLow, gold, { p: [X(cx - 0.26), H + 0.64, bz + e], s: 0.07 });
        }
        for (let i = 0; i < 5; i++) F(PRIM.box, i % 2 ? C.wood : 0x96623f, { p: [X(cx - 0.2 + i * 0.1), H + 0.45, bz], s: [0.085, 0.035, 1.85] });
        for (const y of [0.7, 0.84, 0.98]) F(PRIM.box, C.wood, { p: [X(cx + 0.2), H + y, bz], r: [0, 0, s * -0.12], s: [0.03, 0.1, 1.85] });
      } else if (kind === 1) {
        // taş vazolar (taşan çiçek + sarmaşık) ve kapaklı demir çöp kovası
        for (const dz of [-1.5, -0.3]) {
          const cx = px + W - 0.65;
          const vz = bz + dz;
          OB(cx, vz, 0.32, 0.32);
          F(g.vase, 0xcfc4b0, { p: [X(cx), H, vz], s: [0.62, 0.62, 0.62] });
          F(PRIM.cyl, 0x3a2a1e, { p: [X(cx), H + 0.57, vz], s: [0.5, 0.03, 0.5] });
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * PI * 2;
            F(PRIM.coneLow, C.green, { p: [X(cx) + Math.cos(a) * 0.17, H + 0.72, vz + Math.sin(a) * 0.17], r: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], s: [0.1, 0.4, 0.1] }); // taşan yaprak
          }
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * PI * 2 + 0.4;
            F(PRIM.coneLow, 0x3f8a4a, { p: [X(cx) + Math.cos(a) * 0.3, H + 0.4, vz + Math.sin(a) * 0.3], r: [PI, 0, 0], s: [0.05, 0.34 + (i % 2) * 0.12, 0.05] }); // sarmaşık
            flowers.push({ x: X(cx) + Math.cos(a * 1.7) * 0.14, y: H + 0.78 + (i % 3) * 0.05, z: vz + Math.sin(a * 1.7) * 0.14, sc: 0.16, ci: (i + bi) % 3 });
          }
        }
        trashBin(F, PRIM, X, OB, px + W - 0.5, bz + 1.5, H, ink, ink2, gold);
      } else if (kind === 2) {
        // bagaj arabası: tahta platform, demir tekerlekler, valizler ve kuş kafesi; yanında sefer tablosu
        const ax = px + W - 1.3;
        OB(ax, bz, 0.47, 0.82);
        F(PRIM.box, C.wood, { p: [X(ax), H + 0.4, bz], s: [0.9, 0.06, 1.6] });
        for (const dz of [-0.6, 0.6]) for (const dx of [-0.5, 0.5]) {
          F(PRIM.cylLow, ink, { p: [X(ax + dx), H + 0.18, bz + dz], r: [0, 0, PI / 2], s: [0.34, 0.05, 0.34] });
          F(PRIM.cylLow, gold, { p: [X(ax + dx * 1.06), H + 0.18, bz + dz], r: [0, 0, PI / 2], s: [0.1, 0.05, 0.1] });
        }
        F(PRIM.box, ink, { p: [X(ax), H + 0.28, bz], s: [0.06, 0.06, 1.3] });
        F(PRIM.box, ink, { p: [X(ax), H + 0.72, bz - 0.85], s: [0.9, 0.6, 0.05] }); // ön gerdirme
        F(PRIM.box, 0x7a4a2a, { p: [X(ax - 0.1), H + 0.62, bz - 0.2], s: [0.55, 0.32, 0.7] });
        F(PRIM.box, 0x2a4a7a, { p: [X(ax + 0.05), H + 0.9, bz - 0.25], s: [0.45, 0.24, 0.5] });
        F(PRIM.box, 0x5a3a20, { p: [X(ax - 0.1), H + 0.62, bz - 0.2 + 0.2], s: [0.57, 0.04, 0.05] }); // kemer
        F(PRIM.box, ink, { p: [X(ax + 0.05), H + 1.04, bz - 0.25], s: [0.16, 0.03, 0.04] }); // sap
        F(PRIM.cylLow, 0xe8a0b8, { p: [X(ax), H + 0.58, bz + 0.45], s: [0.4, 0.28, 0.4] });
        // kuş kafesi
        const cx = X(ax + 0.1);
        const cz = bz + 0.4;
        F(PRIM.cylLow, gold, { p: [cx, H + 0.75, cz], s: [0.3, 0.025, 0.3] });
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * PI * 2;
          F(PRIM.cylLow, gold, { p: [cx + Math.cos(a) * 0.14, H + 0.95, cz + Math.sin(a) * 0.14], s: [0.012, 0.4, 0.012] });
        }
        F(PRIM.coneLow, gold, { p: [cx, H + 1.23, cz], s: [0.34, 0.16, 0.34] });
        F(PRIM.sphereLow, 0xffd23a, { p: [cx, H + 0.86, cz], s: [0.1, 0.09, 0.12] });
        // sefer tablosu: kalkış panosu
        const tx = px + W - 0.35;
        const tz = bz + 2.2;
        OB(tx, tz, 0.12, 0.62);
        for (const dz of [-0.55, 0.55]) F(PRIM.box, ink, { p: [X(tx), H + 0.9, tz + dz], s: [0.06, 1.8, 0.06] });
        F(PRIM.box, C.woodD, { p: [X(tx), H + 1.42, tz], s: [0.08, 0.86, 1.2] });
        F(PRIM.box, gold, { p: [X(tx - 0.03), H + 1.9, tz], s: [0.04, 0.08, 1.24] });
        F(PRIM.sphereLow, gold, { p: [X(tx), H + 1.96, tz - 0.5], s: 0.07 });
        F(PRIM.sphereLow, gold, { p: [X(tx), H + 1.96, tz + 0.5], s: 0.07 });
        boards.push({ x: X(tx - 0.052), y: H + 1.42, z: tz, side: s });
      } else if (kind === 4) {
        // kırmızı kubbeli posta kutusu ve taş su pınarı (pirinç musluk)
        const mx = px + W - 0.5;
        OB(mx, bz - 1.5, 0.25, 0.25);
        F(PRIM.box, ink, { p: [X(mx), H + 0.05, bz - 1.5], s: [0.4, 0.1, 0.4] });
        F(PRIM.cylLow, 0xc42a2a, { p: [X(mx), H + 0.55, bz - 1.5], s: [0.38, 0.9, 0.38] });
        F(PRIM.sphereLow, 0xc42a2a, { p: [X(mx), H + 1.02, bz - 1.5], s: [0.38, 0.26, 0.38] });
        F(PRIM.box, 0x1a1214, { p: [X(mx - 0.19), H + 0.8, bz - 1.5], s: [0.02, 0.04, 0.2] }); // posta yuvası
        F(PRIM.cylLow, gold, { p: [X(mx), H + 0.35, bz - 1.5], s: [0.4, 0.03, 0.4] });
        const fx = px + W - 0.55;
        OB(fx, bz + 1.2, 0.35, 0.35);
        F(PRIM.box, 0xcfc4b0, { p: [X(fx + 0.12), H + 0.8, bz + 1.2], s: [0.16, 1.6, 0.6] });
        F(PRIM.box, 0xc4baa8, { p: [X(fx + 0.12), H + 1.64, bz + 1.2], s: [0.24, 0.08, 0.7] });
        F(PRIM.cylLow, 0xcfc4b0, { p: [X(fx - 0.1), H + 0.5, bz + 1.2], s: [0.6, 0.1, 0.6] }); // havuz
        F(PRIM.cyl, 0x6aa8d0, { p: [X(fx - 0.1), H + 0.56, bz + 1.2], s: [0.5, 0.02, 0.5] });
        F(PRIM.cylLow, gold, { p: [X(fx - 0.02), H + 1.1, bz + 1.2], r: [0, 0, PI / 2], s: [0.05, 0.22, 0.05] }); // pirinç musluk
        F(PRIM.sphereLow, gold, { p: [X(fx - 0.14), H + 1.1, bz + 1.2], s: 0.07 });
        fountains.push({ x: X(fx), y: H + 0.9, z: bz + 1.2, side: s });
      } else {
        // eski moda kadranlı yolcu tartısı ve çöp kovası
        const sx = px + W - 1.0;
        const sz = bz - 1.1;
        OB(sx, sz, 0.26, 0.26);
        F(PRIM.cylLow, ink2, { p: [X(sx), H + 0.04, sz], s: [0.5, 0.08, 0.5] });
        F(PRIM.cylLow, ink, { p: [X(sx), H + 0.12, sz], s: [0.42, 0.04, 0.42] }); // basamak levhası
        F(PRIM.cylLow, ink, { p: [X(sx), H + 0.7, sz], s: [0.13, 1.1, 0.13] });
        F(g.ring, gold, { p: [X(sx - 0.06), H + 1.3, sz], r: [0, PI / 2, 0], s: [0.46, 0.46, 0.5] });
        F(PRIM.cyl, 0xfaf4e4, { p: [X(sx - 0.07), H + 1.3, sz], r: [0, 0, PI / 2], s: [0.4, 0.03, 0.4] }); // kadran
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * PI * 2;
          F(PRIM.box, 0x1a1a1a, { p: [X(sx - 0.09), H + 1.3 + Math.cos(a) * 0.16, sz + Math.sin(a) * 0.16], r: [-a, 0, 0], s: [0.005, 0.03, 0.012] });
        }
        F(PRIM.box, 0xc42a2a, { p: [X(sx - 0.095), H + 1.36, sz + 0.02], r: [0.4, 0, 0], s: [0.004, 0.14, 0.012] });
        F(PRIM.sphereLow, ink, { p: [X(sx), H + 1.62, sz], s: [0.2, 0.12, 0.2] });
        trashBin(F, PRIM, X, OB, px + W - 0.5, bz + 1.4, H, ink, ink2, gold);
      }
    });

    // ---------------------------------------------------------------- 3.5 sinyal direği (peron uçları): kırmızı / yeşil lamba
    for (const e of [-1, 1]) {
      const sx = X(px + W - 0.55);
      const sz = e * (L / 2 - 0.55);
      F(PRIM.cylLow, ink, { p: [sx, H + 1.7, sz], s: [0.09, 3.4, 0.09] });
      F(PRIM.box, ink, { p: [sx, H + 3.2, sz], s: [0.3, 0.72, 0.28] });
      F(PRIM.box, ink2, { p: [sx, H + 3.62, sz], s: [0.34, 0.05, 0.32] });
      for (const [y, arr] of [[3.4, red], [3.02, green]]) {
        F(PRIM.cylLow, ink2, { p: [sx, H + y, sz + e * 0.15], r: [PI / 2, 0, 0], s: [0.26, 0.05, 0.26] }); // lens yuvası
        arr.push(part(PRIM.sphere, arr === red ? 0xff3a2a : 0x3aff6a, { p: [sx, H + y, sz + e * 0.17], s: [0.26, 0.26, 0.16] }));
        (arr === red ? redHalo : greenHalo).push(part(PRIM.sphere, arr === red ? 0xff4a30 : 0x40ff70, { p: [sx, H + y, sz + e * 0.2], s: 0.75 })); // uzaktan seçilen ışık halesi
      }
    }
  }

  // ------------------------------------------------------------------ 3.4 istasyon binası (sol, x<0): perde + içten ışık, yarım ay vitray, duvar saati, kırlangıç yuvaları, gişe
  {
    const face = -(px + W);
    const sw = (c) => c; // okunabilirlik
    for (const z of [-7.5, -3.8, 3.8, 7.5]) {
      Gl(PRIM.box, 0xffd070, { p: [face + 0.073, H + 1.75, z], s: [0.006, 1.5, 1.1] }); // içten ışık
      for (const e of [-1, 1]) {
        F(PRIM.box, sw(0xe8dcc0), { p: [face + 0.1, H + 1.7, z + e * 0.4], r: [0, 0, e * 0.03], s: [0.03, 1.4, 0.3] }); // perde
        F(PRIM.box, 0xe8dcc0, { p: [face + 0.1, H + 1.7, z + e * 0.2], r: [0, 0, -e * 0.03], s: [0.03, 1.4, 0.14] });
      }
      F(PRIM.box, 0xb04a5a, { p: [face + 0.1, H + 2.42, z], s: [0.045, 0.14, 1.15] }); // perde başlığı
      F(PRIM.cylLow, gold, { p: [face + 0.11, H + 2.5, z], r: [PI / 2, 0, 0], s: [0.02, 1.2, 0.02] });
    }
    // yarım ay vitray: renkli dilimler
    const vit = [0xe86a5a, 0xf0a84a, 0xf2d65a, 0x7ac47a, 0x5ab4d8, 0x7a7ad8, 0xb86ad0];
    vit.forEach((c, i) => Gl(wedge(i, 7), c, { p: [face + 0.103, H + 2.3, 0], r: [0, 0, PI / 2], s: [1.58, 0.012, 1.58] }));
    // gişe penceresi: demir parmaklıklı, içi sarı ışıklı, "Gişe" tabelalı
    F(PRIM.box, 0xf0e2c4, { p: [face + 0.06, H + 1.55, -5.65], s: [0.12, 0.95, 1.12] });
    Gl(PRIM.box, 0xd8a050, { p: [face + 0.125, H + 1.62, -5.65], s: [0.01, 0.84, 0.9] }); // içeriden sıcak ışık (memurun arkası)
    // gişe kabini (0,8 m derin): memur içeride, tezgâhın arkasında durur; yanlarda pervaz, üstte saçak, önde seyrek parmaklık
    F(PRIM.box, C.woodD, { p: [face + 0.4, H + 0.52, -5.65], s: [0.8, 1.04, 1.32] }); // tezgâh gövdesi
    F(PRIM.box, 0xf0e2c4, { p: [face + 0.42, H + 1.06, -5.65], s: [0.86, 0.06, 1.4] }); // tezgâh tablası (denizlik)
    for (const e of [-1, 1]) F(PRIM.box, 0xf0e2c4, { p: [face + 0.4, H + 1.62, -5.65 + e * 0.64], s: [0.82, 1.1, 0.08] }); // pervaz
    F(PRIM.box, C.woodD, { p: [face + 0.44, H + 2.2, -5.65], s: [0.9, 0.07, 1.42] }); // saçak
    for (let i = 0; i < 4; i++) F(PRIM.cylLow, ink, { p: [face + 0.81, H + 1.88, -5.65 - 0.45 + i * 0.3], s: [0.018, 0.56, 0.018] }); // üst parmaklık (yüz görünür kalır)
    obs.push({ x0: face, x1: face + 0.88, z0: -5.65 - 0.72, z1: -5.65 + 0.72 }); // kabin peronda yer kaplar
    {
      const geo = new THREE.PlaneGeometry(0.9, 0.24);
      remapUv(geo, 0, 0.5);
      geo.rotateY(PI / 2);
      geo.translate(face + 0.125, H + 2.28, -5.65);
      decals.push({ kind: 'gise', geo });
    }
    F(PRIM.box, C.woodD, { p: [face + 0.1, H + 2.28, -5.65], s: [0.05, 0.3, 1.0] });
    // duvar saati
    F(PRIM.cyl, 0xfaf4e4, { p: [face + 0.11, H + 1.75, 5.65], r: [0, 0, PI / 2], s: [0.76, 0.04, 0.76] });
    F(g.ring, gold, { p: [face + 0.12, H + 1.75, 5.65], r: [0, PI / 2, 0], s: [0.84, 0.84, 0.7] });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * PI * 2;
      F(PRIM.box, 0x1a1a1a, { p: [face + 0.135, H + 1.75 + Math.cos(a) * 0.3, 5.65 + Math.sin(a) * 0.3], r: [-a, 0, 0], s: [0.01, i % 3 ? 0.04 : 0.08, 0.015] });
    }
    F(PRIM.box, 0x1a1a1a, { p: [face + 0.14, H + 1.82, 5.65 + 0.04], r: [-0.7, 0, 0], s: [0.012, 0.2, 0.02] });
    F(PRIM.box, 0x1a1a1a, { p: [face + 0.145, H + 1.8, 5.65 - 0.02], r: [0.3, 0, 0], s: [0.012, 0.27, 0.014] });
    // kırlangıç yuvaları (saçak altında)
    for (let i = 0; i < 7; i++) {
      const z = -8.6 + i * 2.85 + (i % 2) * 0.4;
      F(PRIM.sphereLow, 0x6a4a34, { p: [face + 0.0, H + 3.08, z], s: [0.3, 0.22, 0.26] });
      F(PRIM.sphereLow, 0x1a1210, { p: [face + 0.1, H + 3.08, z], s: [0.05, 0.08, 0.1] });
    }
  }

  // ------------------------------------------------------------------ büfe (sağ, x>0): dalgalı tente saçağı, gazete yığınları, şeker kavanozları, semaver
  {
    const face = px + W;
    for (let i = 0; i < 12; i++) {
      const zc = 14.25 + i * 0.68;
      F(g.halfDown, i % 2 ? 0xc83a4a : 0xf0e2c4, { p: [face - 1.09, H + 2.5, zc], r: [0, 0, PI / 2], s: [0.72, 0.04, 0.72] });
    }
    const top = H + 0.99;
    const cx = face - 0.2;
    for (const [z, n] of [[19.6, 5], [20.05, 3]]) { // gazete yığınları: servis camının sağındaki küçük rafta (solda fiyat tabelası var)
      for (let i = 0; i < n; i++) F(PRIM.box, i % 2 ? 0xf4ecd8 : 0xe8e0cc, { p: [cx, top + 0.015 + i * 0.03, z + (i % 2) * 0.01], s: [0.28, 0.026, 0.38] });
      F(PRIM.box, 0xc83a4a, { p: [cx, top + 0.03 + n * 0.015, z], s: [0.29, 0.012, 0.05] }); // ip
    }
    for (let i = 0; i < 3; i++) {
      const z = 21.3 + i * 0.38;
      F(PRIM.cylLow, 0xcfe4ee, { p: [cx, top + 0.11, z], s: [0.17, 0.22, 0.17] });
      F(PRIM.cylLow, gold, { p: [cx, top + 0.235, z], s: [0.18, 0.03, 0.18] });
      for (let j = 0; j < 4; j++) F(PRIM.ico, [0xff6a8a, 0xffd23a, 0x6ad28a, 0xff9a3a][(i + j) % 4], { p: [cx + (j % 2) * 0.05 - 0.025, top + 0.06 + (j >> 1) * 0.07, z + (j % 2 ? 0.03 : -0.03)], s: 0.07 });
    }
    // semaver
    const sz = 20.75;
    F(PRIM.cylLow, 0xb8703a, { p: [cx, top + 0.05, sz], s: [0.34, 0.1, 0.34] });
    F(PRIM.sphereLow, 0xc8803e, { p: [cx, top + 0.3, sz], s: [0.36, 0.42, 0.36] });
    F(PRIM.cylLow, 0xb8703a, { p: [cx, top + 0.56, sz], s: [0.14, 0.1, 0.14] });
    F(PRIM.cylLow, 0xa86a30, { p: [cx, top + 0.73, sz], s: [0.1, 0.24, 0.1] });
    F(PRIM.sphereLow, 0xc8803e, { p: [cx, top + 0.88, sz], s: [0.2, 0.14, 0.2] });
    F(PRIM.cylLow, gold, { p: [cx - 0.19, top + 0.28, sz], r: [0, 0, PI / 2], s: [0.04, 0.12, 0.04] }); // musluk
    for (const e of [-1, 1]) F(g.arc, 0x4a2a1a, { p: [cx, top + 0.34, sz + e * 0.2], r: [0, PI / 2, PI / 2], s: [0.16, 0.2, 0.5] }); // kulplar
    // kapalı, kilitli görünen kapı yanında küçük tabela direği
    F(PRIM.box, 0x2a1a10, { p: [face + 2.6, H + 1.0, 13.5], s: [0.5, 2.0, 0.08] });
  }

  return { furn, glow, glass, red, green, redHalo, greenHalo, benches, boards, fountains, flowers, domes, decals };
}

function trashBin(F, PRIM, X, OB, cx, cz, H, ink, ink2, gold) {
  OB(cx, cz, 0.2, 0.2);
  F(PRIM.cylLow, ink, { p: [X(cx), H + 0.37, cz], s: [0.36, 0.74, 0.36] });
  for (const y of [0.15, 0.6]) F(PRIM.cylLow, gold, { p: [X(cx), H + y, cz], s: [0.38, 0.03, 0.38] });
  F(PRIM.sphereLow, ink2, { p: [X(cx), H + 0.76, cz], s: [0.38, 0.16, 0.38] }); // kapak
  F(PRIM.sphereLow, gold, { p: [X(cx), H + 0.86, cz], s: 0.06 });
}

/** PlaneGeometry uv'sini atlas şeridine ([v0, v1]) daralt */
function remapUv(geo, v0, v1) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, v0 + uv.getY(i) * (v1 - v0));
}

// -------------------------------------------------------------------- tabela atlas dokusu (yer yazısı + gişe)
let _atlas = null;
export function decalAtlas() {
  if (_atlas) return _atlas;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const x = c.getContext('2d');
  // üst yarı: yere boyalı "DİKKAT — PERON KENARI"
  x.fillStyle = 'rgba(0,0,0,0)';
  x.clearRect(0, 0, 1024, 512);
  x.fillStyle = 'rgba(244,196,48,0.9)';
  x.fillRect(0, 0, 1024, 18);
  x.fillRect(0, 238, 1024, 18);
  x.font = 'bold 118px Cinzel, serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = 'rgba(244,196,48,0.92)';
  x.fillText('DİKKAT — PERON KENARI', 512, 134, 980);
  // alt yarı: "GİŞE" tabelası
  x.fillStyle = '#3a1220';
  x.fillRect(0, 256, 1024, 256);
  x.strokeStyle = '#d9a441';
  x.lineWidth = 10;
  x.strokeRect(12, 268, 1000, 232);
  x.fillStyle = '#f4e6c4';
  x.font = 'bold 150px Cinzel, serif';
  x.fillText('GİŞE', 512, 392);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _atlas = tex;
  return tex;
}

// -------------------------------------------------------------------- sefer tablosu (kalkış panosu) dokusu
export function makeBoardTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 360;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData.ctx = c.getContext('2d');
  return tex;
}

/** Harf hücreli (kayan harf görünümlü) sefer tablosu çizimi */
export function drawBoard(tex, { rail, next, time, state }) {
  const x = tex.userData.ctx;
  x.fillStyle = '#14201c';
  x.fillRect(0, 0, 512, 360);
  x.fillStyle = '#d9a441';
  x.fillRect(0, 0, 512, 6);
  x.fillRect(0, 354, 512, 6);
  x.font = 'bold 34px Cinzel, serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = '#f4e6c4';
  x.fillText(`RIHTIM ${rail}`, 256, 38);
  const row = (label, text, y, color) => {
    x.font = 'bold 22px sans-serif';
    x.textAlign = 'left';
    x.fillStyle = '#9ab8a8';
    x.fillText(label, 24, y - 28);
    const n = 14;
    const cw = 34;
    const t = text.toLocaleUpperCase('tr').padEnd(n, ' ').slice(0, n);
    for (let i = 0; i < n; i++) {
      const cx = 24 + i * (cw + 2);
      x.fillStyle = '#0a1210';
      x.fillRect(cx, y - 18, cw, 40);
      x.fillStyle = color;
      x.font = 'bold 30px monospace';
      x.textAlign = 'center';
      x.fillText(t[i] === ' ' ? '' : t[i], cx + cw / 2, y + 3);
      x.fillStyle = 'rgba(0,0,0,0.55)';
      x.fillRect(cx, y + 1, cw, 2);
    }
  };
  row('SIRADAKİ DURAK', next, 130, '#f4e6c4');
  row('KALKIŞA', time, 240, state === 'late' ? '#ff7a6a' : '#ffd36b');
  x.font = '20px sans-serif';
  x.textAlign = 'center';
  x.fillStyle = '#7a9a8a';
  x.fillText('İyi yolculuklar dileriz', 256, 322);
  tex.needsUpdate = true;
}
