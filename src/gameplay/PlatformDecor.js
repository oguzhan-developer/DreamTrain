// Peron süslemesi: yakından bakılınca da güzel olsun diye ayrıntı parçaları (zemin plakaları, kenar taşı, kanopi süsleri,
// mobilya, bina/büfe ayrıntıları, sinyal). Her şey paylaşılan (durak başına tek) geometriye birleştirilir;
// durak başına yalnızca birkaç ek mesh (instanced çiçekler/noktalar, tabela dokuları, cam, sinyal) çizilir.
// Mobilya yerleştirilirken çarpışma kutuları (obs), oturulabilir bankların listesi ve sefer tabloları AYNI döngüden üretilir:
// görsel ile çarpışma asla ayrışmaz.
import * as THREE from 'three';
import { getBiomeData } from '../config/biomeConfig.js';
import { modelParts } from '../core/AssetManager.js';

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
 * Mobilya ve süsler Blender modellerinden (dekor_*.glb, tools/blender/peron_dekor.py) gelir; model yüklenmediyse o parça atlanır.
 * Modeller sağ peron (x>0) çerçevesindedir: raya bakan yüz -x. Sol peronda Y ekseninde π döndürülür (negatif ölçek sarımı ters çevirirdi).
 * @param {object} k { H, px, W, L, bays, C, obs, onModel? }
 * @returns {{furn:any[], glow:any[], glass:any[], red:any[], green:any[], redHalo:any[], greenHalo:any[], benches:any[], boards:any[], fountains:any[], flowers:any[], domes:any[], decals:any[]}}
 */
export function buildDecor(k) {
  const { H, px, W, L, bays, C, obs, onModel } = k;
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
  /** Modeli (renk yuvaları + dönüşüm) verilen diziye ekler */
  const M = (arr, name, colors, t) => {
    onModel?.(name);
    const ps = modelParts(`dekor_${name}`, colors, t);
    if (ps) arr.push(...ps);
  };
  const ink = 0x2e3440;
  const ink2 = 0x46506a;
  const gold = 0xd9a441;
  const tones = [0xd8cfc0, 0xcfc5b4, 0xe0d8ca, 0xc4baa8];
  const edgeTones = [0xeee6d8, 0xe6ddcc, 0xf2ecdf];
  const metal = { demir: ink, demir2: ink2, altin: gold };

  for (const s of [-1, 1]) {
    const X = (x) => s * x;
    const R = s < 0 ? PI : 0; // sol peronda modeli Y'de döndür
    const OB = (cx, cz, hx, hz) => obs.push({ x0: Math.min(X(cx - hx), X(cx + hx)), x1: Math.max(X(cx - hx), X(cx + hx)), z0: cz - hz, z1: cz + hz });
    const bin = (cx, cz) => {
      OB(cx, cz, 0.2, 0.2);
      M(furn, 'cop', metal, { p: [X(cx), H, cz], r: [0, R, 0] });
    };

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
          const y = H + 0.001 + Math.floor(rnd() * 3) * 0.001;
          M(furn, 'plaka', { tas: tones[Math.floor(rnd() * 4)] }, { p: [X(x0 + (r + 0.5) * rd), y, (a + b) / 2], s: [(rd - 0.024) / 0.628, 1, (b - a - 0.024) / 0.776] });
        }
      }
    }
    // ---------------------------------------------------------------- kenar taşı: iri, yuvarlak burunlu blok + kabartmalı sarı noktalar
    {
      const n = Math.round(L / 1.2);
      const bl = L / n;
      for (let i = 0; i < n; i++) {
        const z = -L / 2 + (i + 0.5) * bl;
        const tn = edgeTones[(i * 7 + (s > 0 ? 1 : 0)) % 3];
        M(furn, 'kenartasi', { tas: tn }, { p: [X(px - 0.02), H, z], r: [0, R, 0], s: [1, 1, (bl - 0.02) / 0.98] });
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
    M(furn, 'kusak', { tas: C.coping }, { p: [X(px), H - 0.205, 0], r: [0, R, 0], s: [1, 1, L] });
    M(furn, 'kaide', { tas: C.stone }, { p: [X(px), 0, 0], r: [0, R, 0], s: [1, 1, L] });
    for (let z = -L / 2 + 3; z < L / 2; z += 6) M(furn, 'havalandirma', { tas: C.coping }, { p: [X(px), 0, z], r: [0, R, 0] });
    // ---------------------------------------------------------------- 3.2 kanopi: sütun süsü (başlık, kaide kalıbı, S kıvrımlı konsol), asma çiçek sepetleri
    const colX = px + W - 0.7;
    const roofCx = px + W / 2 - 0.2;
    const roofW = W + 0.9;
    bays.forEach((z, bi) => {
      M(furn, 'kolon_sus', { demir: ink, demir2: ink2, altin: gold }, { p: [X(colX), 0, z], r: [0, R, 0] });
      // her iki sütunda bir asma çiçek sepeti
      if (bi % 2 === 0) {
        const bx = X(colX - 0.9);
        M(furn, 'sepet', { yaprak: C.green, altin: gold, demir: ink }, { p: [bx, 0, z] });
        for (let i = 0; i < 4; i++) flowers.push({ x: bx + Math.cos(i * 1.57) * 0.1, y: 3.98, z: z + Math.sin(i * 1.57) * 0.1, sc: 0.13, ci: i % 3 });
      }
    });
    // alt tavan: ahşap lambri çıtaları (çatı eğimini izler)
    for (let o = -roofW / 2 + 0.4; o < roofW / 2 - 0.3; o += 0.44) {
      M(furn, 'lambri', { ahsap: Math.round((o + roofW) / 0.44) % 2 ? C.woodD : C.wood }, { p: [X(roofCx + o * Math.cos(0.12)), 4.828 + o * Math.sin(0.12), 0], r: [0, 0, s * 0.12], s: [1, 1, L - 0.3] });
    }
    // yağmur oluğu + uçlarda iniş borusu
    M(furn, 'oluk', { demir2: ink2 }, { p: [X(px - 0.58), 4.6, 0], s: [1, 1, L - 0.2] });
    for (const e of [-1, 1]) M(furn, 'inis', { demir: ink, demir2: ink2 }, { p: [X(px - 0.58), 0, e * (L / 2 - 0.25)] });
    // zincirli sarkıt fenerler (sıcak ışık: emissive) ve direk fenerinin ampulü
    for (const z of bays) {
      const lz = z + 4;
      const lx = X(px + 2.35);
      M(furn, 'asma_fener', { demir: ink, altin: gold }, { p: [lx, 0, lz] });
      M(glow, 'ampul', { isik: 0xffd890 }, { p: [lx, 3.8, lz], s: 0.2 });
      M(glow, 'ampul', { isik: 0xffd890 }, { p: [X(px + 0.9), 3.56, lz], s: 0.3 });
    }
    // camlı bölüm: peron uçlarında çerçeveli yarı saydam paneller
    for (const e of [-1, 1]) {
      const xa = px + 0.9;
      const xb = px + W - 0.2;
      const t = { p: [X((xa + xb) / 2), H, e * (L / 2 - 0.35)], s: [(xb - xa) / 3.1, 1, 1] };
      M(furn, 'cam_bolme', { demir: ink, altin: gold }, t);
      M(glass, 'cam', { cam: 0xbfd8e8 }, t);
    }

    // ---------------------------------------------------------------- 3.3 mobilya: her 8 m'lik bölmede dönüşümlü; çarpışma kutuları aynı döngüden
    const ORDER = [0, 1, 5, 2, 3, 4];
    bays.forEach((z, bi) => {
      const bz = z + 4;
      if (s > 0 && Math.abs(bz - 18) < 4.5) return; // büfenin önü: servis camı ve fiyat tabelası mobilyayla kapanmasın
      const kind = ORDER[(bi + (s > 0 ? 3 : 4)) % 6]; // iki peronda da bir pınar kazan dairesinin hizasına düşer (su borusu erişimi)
      if (kind === 0 || kind === 3) {
        // dökme demir kıvrımlı ayaklı ahşap bank (5 çıta, arkalık, kolçak): oturulabilir
        const cx = px + W - 1.2;
        OB(cx, bz, 0.28, 0.95);
        benches.push({ x: X(cx), z: bz, side: s });
        M(furn, 'bank', { ...metal, ahsap: C.wood, ahsap2: 0x96623f }, { p: [X(cx), H, bz], r: [0, R, 0] });
      } else if (kind === 1) {
        // taş vazolar (taşan çiçek + sarmaşık) ve kapaklı demir çöp kovası
        [-1.5, -0.3].forEach((dz, vi) => {
          const cx = px + W - 0.65;
          const vz = bz + dz;
          OB(cx, vz, 0.32, 0.32);
          M(furn, 'vazo', { tas: 0xcfc4b0, toprak: 0x3a2a1e, yaprak: C.green, sarmasik: 0x3f8a4a }, { p: [X(cx), H, vz], r: [0, R + vi * 1.9 + bi, 0] });
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * PI * 2 + 0.4;
            flowers.push({ x: X(cx) + Math.cos(a * 1.7) * 0.14, y: H + 0.78 + (i % 3) * 0.05, z: vz + Math.sin(a * 1.7) * 0.14, sc: 0.16, ci: (i + bi) % 3 });
          }
        });
        bin(px + W - 0.5, bz + 1.5);
      } else if (kind === 2) {
        // bagaj arabası: tahta platform, telli tekerlekler, valizler ve kuş kafesi; yanında sefer tablosu
        const ax = px + W - 1.3;
        OB(ax, bz, 0.47, 0.82);
        M(furn, 'bagaj', { ...metal, ahsap: C.wood }, { p: [X(ax), H, bz], r: [0, R, 0] });
        // sefer tablosu: kalkış panosu
        const tx = px + W - 0.35;
        const tz = bz + 2.2;
        OB(tx, tz, 0.12, 0.62);
        M(furn, 'sefer', { ...metal, ahsap_koyu: C.woodD }, { p: [X(tx), H, tz], r: [0, R, 0] });
        boards.push({ x: X(tx - 0.052), y: H + 1.42, z: tz, side: s });
      } else if (kind === 4) {
        // kırmızı kubbeli posta kutusu ve taş su pınarı (pirinç musluk)
        const mx = px + W - 0.5;
        OB(mx, bz - 1.5, 0.25, 0.25);
        M(furn, 'posta', { ...metal, kirmizi: 0xc42a2a }, { p: [X(mx), H, bz - 1.5], r: [0, R, 0] });
        const fx = px + W - 0.55;
        OB(fx, bz + 1.2, 0.35, 0.35);
        M(furn, 'pinar', { tas: 0xcfc4b0, tas2: 0xc4baa8, altin: gold }, { p: [X(fx - 0.1), H, bz + 1.2], r: [0, R, 0] });
        fountains.push({ x: X(fx), y: H + 0.9, z: bz + 1.2, side: s });
      } else {
        // eski moda kadranlı yolcu tartısı ve çöp kovası
        const sx = px + W - 1.0;
        const sz = bz - 1.1;
        OB(sx, sz, 0.26, 0.26);
        M(furn, 'tarti', { ...metal }, { p: [X(sx), H, sz], r: [0, R, 0] });
        bin(px + W - 0.5, bz + 1.4);
      }
    });

    // ---------------------------------------------------------------- 3.5 sinyal direği (peron uçları): kırmızı / yeşil lamba
    for (const e of [-1, 1]) {
      const sx = X(px + W - 0.55);
      const sz = e * (L / 2 - 0.55);
      const r = [0, e > 0 ? 0 : PI, 0];
      M(furn, 'sinyal', { demir: ink, demir2: ink2 }, { p: [sx, H, sz], r });
      for (const [y, arr, halo, c, hc] of [[3.4, red, redHalo, 0xff3a2a, 0xff4a30], [3.02, green, greenHalo, 0x3aff6a, 0x40ff70]]) {
        M(arr, 'sinyal_lens', { isik: c }, { p: [sx, H + y, sz + e * 0.17], r });
        M(halo, 'hale', { isik: hc }, { p: [sx, H + y, sz + e * 0.2], s: 0.75 }); // uzaktan seçilen ışık halesi
      }
    }
  }

  // ------------------------------------------------------------------ 3.4 istasyon binası (sol, x<0): perde + içten ışık, yarım ay vitray, duvar saati, kırlangıç yuvaları, gişe
  {
    const face = -(px + W);
    for (const z of [-7.5, -3.8, 3.8, 7.5]) {
      M(glow, 'pencere_isik', {}, { p: [face + 0.073, H + 1.75, z] }); // içten ışık
      M(furn, 'perde', { altin: gold }, { p: [face + 0.1, H + 1.7, z] });
    }
    M(glow, 'vitray', {}, { p: [face + 0.103, H + 2.3, 0] }); // yarım ay vitray: renkli dilimler
    // gişe penceresi: duvarda açık bir oyuk (StopSystem gövdesi); içi sıcak ışıklı, çerçeveli, üstte birkaç parmaklık
    M(glow, 'gise_isik', {}, { p: [face - 0.59, H + 1.6, -5.65] });
    M(furn, 'gise', { krem: 0xf0e2c4, ahsap_koyu: C.woodD, demir: ink, altin: gold }, { p: [face, H, -5.65] });
    {
      const geo = new THREE.PlaneGeometry(0.9, 0.24);
      remapUv(geo, 0, 0.5);
      geo.rotateY(PI / 2);
      geo.translate(face + 0.125, H + 2.28, -5.65);
      decals.push({ kind: 'gise', geo });
    }
    M(furn, 'saat', { altin: gold }, { p: [face + 0.11, H + 1.75, 5.65] });
    // kırlangıç yuvaları (saçak altında)
    for (let i = 0; i < 7; i++) M(furn, 'yuva', {}, { p: [face, H + 3.08, -8.6 + i * 2.85 + (i % 2) * 0.4] });
  }

  // ------------------------------------------------------------------ büfe (sağ, x>0): dalgalı tente saçağı, gazete yığınları, şeker kavanozları, semaver
  {
    const face = px + W;
    for (let i = 0; i < 12; i++) M(furn, 'tente', { tente: i % 2 ? 0xc83a4a : 0xf0e2c4, altin: gold }, { p: [face - 1.09, H + 2.5, 14.25 + i * 0.68] });
    const top = H + 0.99;
    const cx = face - 0.2;
    for (const [z, n] of [[19.6, 5], [20.05, 3]]) M(furn, 'gazete', {}, { p: [cx, top, z], s: [1, n / 5, 1] }); // servis camının sağındaki küçük raf
    for (let i = 0; i < 3; i++) M(furn, 'kavanoz', { altin: gold }, { p: [cx, top, 21.3 + i * 0.38] });
    M(furn, 'semaver', { altin: gold }, { p: [cx, top, 20.75] });
    // kapalı, kilitli görünen kapı yanında küçük tabela direği
    M(furn, 'tabela', { altin: gold }, { p: [face + 2.6, H, 13.5] });
  }

  return { furn, glow, glass, red, green, redHalo, greenHalo, benches, boards, fountains, flowers, domes, decals };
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
