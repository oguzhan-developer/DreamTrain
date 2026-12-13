// Vagon iç mekân modelleri. Her vagon kendi yerel koordinatında kurulur:
// x = yanal (v), z = vagonun ortasına göre (ön = -len/2, arka = +len/2), y = ray seviyesi (zemin CAR.floorY'de).
// Kabuk parçaları vertex-color ile birleştirilir; camlar, lambalar ve etkileşimli nesneler ayrı mesh'lerdir.
import * as THREE from 'three';
import { kit } from '../biomes/kit.js';
import { CAR } from './TrainLayout.js';
import { TRAIN_SKINS } from '../train/TrainSkins.js';
import { INGREDIENTS } from './KitchenSystem.js';
import { bakeModel, hasModel } from '../core/AssetManager.js';

const { part, merge, PRIM } = kit;

// Blender modelleri (public/models) oyun kurulmadan önce yüklenir; yüklenemeyen model için prosedürel yedek kullanılır.
const _mx = new THREE.Matrix4();
/** Konum + Y ekseni dönüşü matrisi */
function placeAt(x, y, z, rotY = 0) {
  return _mx.makeRotationY(rotY).setPosition(x, y, z).clone();
}
const F = CAR.floorY;
const H = CAR.height;
// Vagon başına genişlik: buildCar her vagon için ayarlar
let HW = CAR.halfWidth;
let OH = CAR.outerHalf;
// buildCar sırasında kabuk parçalarının toplandığı dizi (shell/endWall buraya yazar)
let shellSink = null;

const WOOD = 0x6a4428;
const WOOD_D = 0x4a2e1a;
const PANEL = 0x7a2e2a;
const BRASS = 0xd9a441;
const CREAM = 0xf0e2c4;
const DARK = 0x2a2630;
const SEAT = 0x8a2a3a;

let glassMat = null;
function glass() {
  if (!glassMat) glassMat = new THREE.MeshStandardMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0.3, depthWrite: false, side: THREE.DoubleSide });
  return glassMat;
}
let brokenMat = null;
function brokenGlass() {
  if (!brokenMat) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      g.beginPath();
      g.moveTo(64, 64);
      const a = (i / 14) * Math.PI * 2;
      g.lineTo(64 + Math.cos(a) * 70, 64 + Math.sin(a) * 70);
      g.stroke();
    }
    for (let r = 14; r < 64; r += 16) {
      g.beginPath();
      g.arc(64, 64, r, 0, Math.PI * 2);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    brokenMat = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
  }
  return brokenMat;
}

/** Etkileşim kaydı oluşturur */
function interactable(obj, opts) {
  obj.userData.interact = opts;
  return obj;
}

/** Duvar: z0..z1 aralığında, pencereler (merkez z listesi) boşluk bırakır */
function sideWall(parts, side, z0, z1, windows, winW, skin) {
  const x = side * (HW + CAR.wall / 2);
  const sill = F + CAR.winSill;
  const top = F + CAR.winTop;
  void skin;
  // alt panel ve üst panel tam boy
  parts.push(part(PRIM.box, PANEL, { p: [x, (F + sill) / 2, (z0 + z1) / 2], s: [CAR.wall, sill - F, z1 - z0] }));
  parts.push(part(PRIM.box, CREAM, { p: [x, (top + F + H) / 2, (z0 + z1) / 2], s: [CAR.wall, F + H - top, z1 - z0] }));
  parts.push(part(PRIM.box, BRASS, { p: [x - side * 0.07, sill, (z0 + z1) / 2], s: [0.04, 0.05, z1 - z0] }));
  // pencere aralarındaki direkler
  const edges = [z0];
  for (const wz of windows) edges.push(wz - winW / 2, wz + winW / 2);
  edges.push(z1);
  for (let i = 0; i < edges.length; i += 2) {
    const a = edges[i];
    const b = edges[i + 1];
    if (b - a > 0.01) parts.push(part(PRIM.box, CREAM, { p: [x, (sill + top) / 2, (a + b) / 2], s: [CAR.wall, top - sill, b - a] }));
  }
}

/** Dış kaplamayı pencere boşluklarıyla birlikte ayrı kur (dışarıdan bakan ve diğer vagonlardan görünen yüzey) */
function outerSkin(parts, side, z0, z1, windows, winW, skin) {
  const xo = side * OH;
  const sill = F + CAR.winSill;
  const top = F + CAR.winTop;
  parts.push(part(PRIM.box, skin.body, { p: [xo, (F - 0.2 + sill) / 2, (z0 + z1) / 2], s: [0.05, sill - F + 0.2, z1 - z0] }));
  parts.push(part(PRIM.box, skin.body, { p: [xo, (top + F + H) / 2, (z0 + z1) / 2], s: [0.05, F + H - top, z1 - z0] }));
  const framed = hasModel('pencere_cercevesi'); // Blender pencere çerçevesi varsa denizlik şeridi pencere aralıklarında kesilir
  if (!framed) parts.push(part(PRIM.box, skin.trim, { p: [xo + side * 0.03, sill, (z0 + z1) / 2], s: [0.03, 0.08, z1 - z0] }));
  const edges = [z0];
  for (const wz of windows) edges.push(wz - winW / 2, wz + winW / 2);
  edges.push(z1);
  for (let i = 0; i < edges.length; i += 2) {
    const a = edges[i];
    const b = edges[i + 1];
    if (b - a > 0.01) {
      parts.push(part(PRIM.box, skin.body, { p: [xo, (sill + top) / 2, (a + b) / 2], s: [0.05, top - sill, b - a] }));
      if (framed) parts.push(part(PRIM.box, skin.trim, { p: [xo + side * 0.03, sill, (a + b) / 2], s: [0.03, 0.08, b - a] }));
    }
  }
}

/** Uç duvar (kapılı veya kapısız), z konumunda */
function endWall(parts, z, door, skin, windowed = false) {
  if (shellSink) parts = shellSink;
  const t = CAR.wall;
  if (door) {
    const dh = CAR.doorHalf;
    const sideW = HW + 0.15 - dh;
    for (const s of [-1, 1]) parts.push(part(PRIM.box, PANEL, { p: [s * (dh + sideW / 2), F + H / 2, z], s: [sideW, H, t] }));
    parts.push(part(PRIM.box, CREAM, { p: [0, F + 2.15 + (H - 2.15) / 2, z], s: [dh * 2, H - 2.15, t] }));
    parts.push(part(PRIM.box, BRASS, { p: [0, F + 2.15, z], s: [dh * 2 + 0.1, 0.06, t + 0.04] }));
    for (const s of [-1, 1]) parts.push(part(PRIM.box, BRASS, { p: [s * dh, F + 1.08, z], s: [0.06, 2.16, t + 0.04] }));
  } else if (windowed) {
    parts.push(part(PRIM.box, PANEL, { p: [0, F + 0.5, z], s: [HW * 2 + 0.3, 1.0, t] }));
    parts.push(part(PRIM.box, DARK, { p: [0, (F + 2.5 + F + H) / 2, z], s: [HW * 2 + 0.3, H - 2.5, t] }));
    for (const s of [-1, 0, 1]) parts.push(part(PRIM.box, DARK, { p: [s * (HW + 0.05), F + 1.75, z], s: [0.12, 1.5, t] }));
  } else {
    parts.push(part(PRIM.box, PANEL, { p: [0, F + H / 2, z], s: [HW * 2 + 0.3, H, t] }));
  }
  void skin;
}

/** Kavisli çatı: yay merkezi F+H−1.25, yarıçap OH'ye göre; kesit yay + kiriş, uçları kapalı (uç duvarların 1 cm dışında) */
function roofR() {
  return (1.7 * OH) / 1.45;
}
function roofGeometry(len) {
  const r = roofR();
  const a = 0.95;
  const shape = new THREE.Shape();
  shape.moveTo(-r * Math.sin(a), r * Math.cos(a));
  for (let i = 1; i <= 24; i++) {
    const t = -a + (2 * a * i) / 24;
    shape.lineTo(r * Math.sin(t), r * Math.cos(t));
  }
  shape.closePath();
  const depth = len + 0.14;
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/** Ortak kabuk: zemin, tavan, çatı, alt şasi, yan duvarlar */
function shell(parts, len, skin, { windows, winW = CAR.winW, glassRoof = false }) {
  if (shellSink) parts = shellSink;
  const z0 = -len / 2;
  const z1 = len / 2;
  parts.push(part(PRIM.box, WOOD, { p: [0, F - 0.08, 0], s: [OH * 2, 0.16, len] }));
  for (let z = z0 + 0.15; z < z1; z += 0.3) parts.push(part(PRIM.box, WOOD_D, { p: [0, F + 0.002, z], s: [HW * 2, 0.004, 0.02] }));
  parts.push(part(PRIM.box, 0x3a1e2a, { p: [0, F + 0.005, 0], s: [0.9, 0.01, len - 0.4] })); // halı
  if (hasModel('boji')) {
    // Blender bojisi varken şasi dar tutulur (tekerlekler ve dış çerçeve görünsün): orta şasi + kenar eteklikleri
    parts.push(part(PRIM.box, DARK, { p: [0, F - 0.27, 0], s: [1.2, 0.38, len - 0.4] }));
    for (const s of [-1, 1]) parts.push(part(PRIM.box, DARK, { p: [s * (OH - 0.03), F - 0.21, 0], s: [0.06, 0.1, len - 0.2] }));
  } else {
    parts.push(part(PRIM.box, DARK, { p: [0, F - 0.4, 0], s: [OH * 2 - 0.3, 0.5, len - 0.4] }));
    for (const bz of [z0 + 1.4, z1 - 1.4]) {
      parts.push(part(PRIM.box, DARK, { p: [0, 0.55, bz], s: [2, 0.4, 2] }));
      for (const s of [-1, 1]) for (const dz of [-0.6, 0.6]) parts.push(part(PRIM.cyl, 0x1a1a20, { p: [s * 0.95, 0.45, bz + dz], r: [0, 0, Math.PI / 2], s: [0.9, 0.15, 0.9] }));
    }
  }
  if (!glassRoof) {
    parts.push(part(PRIM.box, CREAM, { p: [0, F + H, 0], s: [HW * 2 + 0.2, 0.08, len] }));
    parts.push(part(roofGeometry(len), skin.body, { p: [0, F + H - 1.25, 0] }));
  } else {
    for (const s of [-1, 1]) parts.push(part(PRIM.box, BRASS, { p: [s * HW, F + H, 0], s: [0.1, 0.1, len] }));
    for (let z = z0 + 1; z < z1; z += 1.6) parts.push(part(PRIM.box, BRASS, { p: [0, F + H + 0.35, z], r: [0, 0, 0], s: [HW * 2, 0.08, 0.08] }));
  }
  for (const side of [-1, 1]) {
    sideWall(parts, side, z0, z1, windows, winW, skin);
    outerSkin(parts, side, z0, z1, windows, winW, skin);
  }
}

function windowsFor(len, spacing = 2.1, margin = 1.2) {
  const n = Math.max(1, Math.floor((len - margin * 2) / spacing) + 1);
  const span = (n - 1) * spacing;
  return Array.from({ length: n }, (_, i) => -span / 2 + i * spacing);
}

function glassPanes(group, len, windows, winW, car) {
  const panes = [];
  for (const side of [-1, 1]) {
    for (const wz of windows) {
      const g = new THREE.Mesh(new THREE.PlaneGeometry(winW, CAR.winTop - CAR.winSill), glass());
      g.rotation.y = Math.PI / 2;
      g.position.set(side * (HW + 0.02), F + (CAR.winSill + CAR.winTop) / 2, wz);
      g.userData.shell = true; // uzaktayken de çizilir (bkz. buildCar)
      group.add(g);
      const pane = { mesh: g, side, z: wz, open: 0, broken: false, car, id: `${car.id}:${side}:${wz.toFixed(1)}` };
      interactable(g, { kind: 'window', pane });
      panes.push(pane);
    }
  }
  return panes;
}

function lamps(group, len, start = 1.6) {
  const list = [];
  const geo = kit.merge([part(PRIM.sphere, 0xffffff, { s: [0.32, 0.18, 0.32] })]);
  const capGeo = kit.merge([part(PRIM.cyl, BRASS, { s: [0.2, 0.06, 0.2] })]);
  const useModel = hasModel('tavan_lambasi');
  for (let z = -len / 2 + start; z < len / 2 - 0.5; z += 2.8) {
    const lit = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd890).multiplyScalar(2.2) });
    if (useModel) {
      // Blender lambası: cam kısmı (lamba_cam) her LOD seviyesinde bu lambanın materyalini alır, açıp kapatılabilir.
      // Model lambanın kendi konumunda durur: LOD mesafesi lambaya göre ölçülür.
      const model = bakeModel('tavan_lambasi', [new THREE.Matrix4()], { distances: [8, 20] });
      model.position.set(0, F + H, z);
      const glassParts = [];
      model.traverse((o) => o.isMesh && o.name === 'lamba_cam' && glassParts.push(o));
      const bulb = glassParts[0];
      if (bulb) {
        for (const o of glassParts) o.material = lit;
        group.add(model);
        const lamp = { mesh: bulb, on: true };
        interactable(bulb, { kind: 'lamp', lamp });
        list.push(lamp);
        continue;
      }
    }
    const m = new THREE.Mesh(geo, lit);
    m.position.set(0, F + H - 0.2, z);
    const cap = new THREE.Mesh(capGeo, kit.metal());
    cap.position.set(0, F + H - 0.06, z);
    group.add(m, cap);
    const lamp = { mesh: m, on: true };
    interactable(m, { kind: 'lamp', lamp });
    list.push(lamp);
  }
  return list;
}

/** Sinyal panosu (makas bilgisi) — ortak canvas dokusu */
export function createSignalTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return { canvas: c, ctx: c.getContext('2d'), texture: t };
}

function signalBoard(group, tex, z, faceDir = 1) {
  const frame = kit.mesh([part(PRIM.box, BRASS, { s: [1.24, 0.66, 0.05] })], { metal: true });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.575), new THREE.MeshBasicMaterial({ map: tex.texture, toneMapped: false }));
  screen.position.z = 0.03;
  const g = new THREE.Group();
  g.add(frame, screen);
  g.position.set(0, F + 2.6, z);
  if (faceDir < 0) g.rotation.y = Math.PI;
  group.add(g);
  return g;
}

/**
 * Yolcu bavulları: farklı tasarımlar. Taban orijinde (y=0), yaklaşık 0.5 × 0.32 × 0.32 m.
 * @param {string} kind 'leather' | 'trunk' | 'carpet' | 'hatbox' | 'case'
 * @param {number} color ana renk
 */
export const LUGGAGE_KINDS = ['leather', 'case', 'trolley', 'fabric', 'aluminium'];
export const LUGGAGE_COLORS = {
  leather: [0x7a4a2a, 0x5a3420, 0x8a5a30],
  case: [0x3a8a8a, 0xc85a3a, 0x4a4a6a, 0xd8c8a0],
  trolley: [0x2a4a7a, 0x8a2a3a, 0x2a6a5a, 0x3a3a44],
  fabric: [0x4a5a3a, 0x5a4a6a, 0x6a4a3a, 0x3a4a6a],
  aluminium: [0xc8ccd4],
};

/**
 * Valiz modelleri (yan yatmamış, tutacağı üstte duran valiz; taban y=0, boy x ekseni boyunca).
 * leather: kayışlı klasik deri · case: etiketli eski sert valiz · trolley: tekerlekli kabin valizi
 * fabric: önü cepli kumaş valiz · aluminium: oluklu metal valiz
 */
export function buildLuggageModel(kind = 'leather', color = 0x7a4a2a) {
  const c = new THREE.Color(color);
  const dark = c.clone().multiplyScalar(0.6).getHex();
  const light = c.clone().lerp(new THREE.Color(0xffffff), 0.25).getHex();
  const BR = BRASS;
  const parts = [];
  const metal = [];
  const W = 0.5; // boy
  const H = 0.34; // yükseklik
  const D = 0.2; // kalınlık
  // yuvarlatılmış kenarlı gövde: kutu + dört kenarda silindir
  const roundBody = (col, w = W, h = H, d = D, r = 0.035, y0 = 0) => {
    parts.push(part(PRIM.box, col, { p: [0, y0 + h / 2, 0], s: [w - 2 * r, h, d] }));
    parts.push(part(PRIM.box, col, { p: [0, y0 + h / 2, 0], s: [w, h - 2 * r, d] }));
    for (const x of [-1, 1]) for (const y of [-1, 1]) parts.push(part(PRIM.cyl, col, { p: [x * (w / 2 - r), y0 + h / 2 + y * (h / 2 - r), 0], r: [Math.PI / 2, 0, 0], s: [2 * r, d, 2 * r] }));
  };
  // üst tutacak: iki bağlantı ve kavisli sap
  const topHandle = (col, y, mountCol = BR, list = metal) => {
    for (const x of [-0.06, 0.06]) list.push(part(PRIM.box, mountCol, { p: [x, y + 0.008, 0], s: [0.03, 0.018, 0.045] }));
    parts.push(part(new THREE.TorusGeometry(0.06, 0.013, 8, 16, Math.PI), col, { p: [0, y + 0.012, 0], s: [1, 0.75, 1] }));
  };
  switch (kind) {
    case 'case': {
      // eski sert valiz: kabartma kuşak, metal köşe, seyahat etiketleri
      roundBody(color);
      parts.push(part(PRIM.box, dark, { p: [0, H / 2, 0], s: [W + 0.004, 0.018, D + 0.004] })); // kapak çizgisi
      for (const y of [0.08, 0.26]) parts.push(part(PRIM.box, light, { p: [0, y, D / 2 + 0.002], s: [W - 0.08, 0.01, 0.004] }));
      const stickers = [0xffd36b, 0x7ac8ff, 0xff8aa8, 0x8ff0b4, 0xf4ecd8];
      stickers.forEach((sc, i) => parts.push(part(i === 4 ? PRIM.cyl : PRIM.box, sc, { p: [-0.17 + i * 0.085, 0.13 + (i % 2 ? 0.08 : 0), D / 2 + 0.004], r: i === 4 ? [Math.PI / 2, 0, 0] : [0, 0, (i - 2) * 0.22], s: i === 4 ? [0.07, 0.004, 0.07] : [0.075, 0.055, 0.004] })));
      for (const x of [-1, 1]) for (const y of [0.02, H - 0.02]) metal.push(part(PRIM.box, 0xc8ccd4, { p: [x * (W / 2 - 0.02), y, 0], s: [0.05, 0.045, D + 0.012] }));
      for (const x of [-0.13, 0.13]) metal.push(part(PRIM.box, 0xc8ccd4, { p: [x, H - 0.03, D / 2 + 0.006], s: [0.05, 0.04, 0.012] })); // kilitler
      topHandle(0x2a2a2a, H, 0xc8ccd4);
      break;
    }
    case 'trolley': {
      // tekerlekli kabin valizi: dikey oluklar, gizli çekme kolu, dört tekerlek, yan tutacak
      const h = H - 0.04;
      roundBody(color, W, h, D, 0.05, 0.04);
      for (let i = -3; i <= 3; i++) parts.push(part(PRIM.box, dark, { p: [i * 0.06, 0.04 + h / 2, D / 2 + 0.003], s: [0.012, h - 0.06, 0.006] }));
      for (let i = -3; i <= 3; i++) parts.push(part(PRIM.box, dark, { p: [i * 0.06, 0.04 + h / 2, -D / 2 - 0.003], s: [0.012, h - 0.06, 0.006] }));
      parts.push(part(PRIM.box, 0x1a1a1e, { p: [0, 0.04 + h / 2, 0], s: [W + 0.006, 0.014, D + 0.006] })); // fermuar şeridi
      // tekerlekler ve ayak
      for (const x of [-1, 1]) for (const z of [-1, 1]) {
        parts.push(part(PRIM.box, 0x2a2a2e, { p: [x * (W / 2 - 0.05), 0.038, z * (D / 2 - 0.035)], s: [0.05, 0.02, 0.05] }));
        parts.push(part(PRIM.cyl, 0x1a1a1a, { p: [x * (W / 2 - 0.05), 0.02, z * (D / 2 - 0.035)], r: [Math.PI / 2, 0, 0], s: [0.04, 0.022, 0.04] }));
      }
      // çekme kolu (içeri itilmiş): üstte iki boru ucu ve sap
      for (const x of [-0.08, 0.08]) metal.push(part(PRIM.cyl, 0x9aa0aa, { p: [x, 0.04 + h + 0.012, -D / 2 + 0.04], s: [0.022, 0.025, 0.022] }));
      parts.push(part(PRIM.box, 0x1a1a1e, { p: [0, 0.04 + h + 0.03, -D / 2 + 0.04], s: [0.2, 0.025, 0.035] }));
      parts.push(part(PRIM.box, 0x1a1a1e, { p: [W / 2 + 0.008, 0.04 + h / 2, 0], s: [0.014, 0.025, 0.09] })); // yan tutacak
      topHandle(0x1a1a1e, 0.04 + h, 0x1a1a1e, parts);
      metal.push(part(PRIM.box, 0xc8ccd4, { p: [0.15, 0.04 + h - 0.04, D / 2 + 0.008], s: [0.05, 0.03, 0.01] })); // şifreli kilit
      break;
    }
    case 'fabric': {
      // kumaş valiz: hafif şişkin gövde, fermuarlı ön cep, kenar biyesi, isim etiketi
      roundBody(color, W, H, D, 0.05);
      parts.push(part(PRIM.sphere, color, { p: [0, H / 2, D / 2 - 0.02], s: [W - 0.06, H - 0.06, 0.07] })); // şişkin ön
      parts.push(part(PRIM.box, dark, { p: [0, H / 2 - 0.02, D / 2 + 0.018], s: [W - 0.14, H - 0.13, 0.012] })); // ön cep
      parts.push(part(PRIM.box, 0x1a1a1a, { p: [0, H - 0.075, D / 2 + 0.026], s: [W - 0.16, 0.008, 0.004] })); // cep fermuarı
      for (const x of [-0.05, 0.05]) metal.push(part(PRIM.box, 0xc8ccd4, { p: [x, H - 0.09, D / 2 + 0.03], s: [0.014, 0.03, 0.006] }));
      // kenar biyesi
      for (const z of [-1, 1]) {
        parts.push(part(PRIM.box, 0x1a1a1a, { p: [0, H, z * (D / 2)], s: [W - 0.08, 0.012, 0.012] }));
        parts.push(part(PRIM.box, 0x1a1a1a, { p: [0, 0, z * (D / 2)], s: [W - 0.08, 0.012, 0.012] }));
      }
      parts.push(part(PRIM.box, 0x1a1a1a, { p: [0, H + 0.025, 0], s: [0.16, 0.02, 0.05] })); // kumaş sap
      for (const x of [-0.08, 0.08]) parts.push(part(PRIM.box, 0x1a1a1a, { p: [x, H + 0.01, 0], s: [0.025, 0.03, 0.05] }));
      // isim etiketi: sapa bağlı deri kart
      parts.push(part(PRIM.cyl, 0xd8c8a0, { p: [0.1, H + 0.0, 0.045], r: [0.6, 0, 0], s: [0.004, 0.05, 0.004] }));
      parts.push(part(PRIM.box, 0x8a5a30, { p: [0.1, H - 0.04, 0.065], r: [0.15, 0, 0.1], s: [0.06, 0.08, 0.006] }));
      parts.push(part(PRIM.box, 0xf4ecd8, { p: [0.1, H - 0.04, 0.069], r: [0.15, 0, 0.1], s: [0.045, 0.05, 0.002] }));
      // ayaklar
      for (const x of [-0.18, 0.18]) parts.push(part(PRIM.cyl, 0x1a1a1a, { p: [x, -0.005, 0], s: [0.035, 0.012, 0.035] }));
      break;
    }
    case 'aluminium': {
      // oluklu metal valiz: yatay kabartmalar, siyah köşe korumaları, iki kilit
      const al = [];
      const r = 0.035;
      al.push(part(PRIM.box, color, { p: [0, H / 2, 0], s: [W - 2 * r, H, D] }));
      al.push(part(PRIM.box, color, { p: [0, H / 2, 0], s: [W, H - 2 * r, D] }));
      for (const x of [-1, 1]) for (const y of [-1, 1]) al.push(part(PRIM.cyl, color, { p: [x * (W / 2 - r), H / 2 + y * (H / 2 - r), 0], r: [Math.PI / 2, 0, 0], s: [2 * r, D, 2 * r] }));
      for (const z of [-1, 1]) for (let i = 0; i < 6; i++) al.push(part(PRIM.cyl, 0xe0e4ea, { p: [0, 0.05 + i * 0.048, z * (D / 2 + 0.002)], r: [0, 0, Math.PI / 2], s: [0.016, W - 0.1, 0.008] }));
      al.push(part(PRIM.box, 0x9aa0aa, { p: [0, H / 2, 0], s: [W + 0.006, 0.02, D + 0.006] })); // kapak çizgisi
      metal.push(...al);
      for (const x of [-1, 1]) for (const y of [0.025, H - 0.025]) parts.push(part(PRIM.box, 0x1a1a1e, { p: [x * (W / 2 - 0.022), y, 0], s: [0.05, 0.05, D + 0.014] }));
      for (const x of [-0.14, 0.14]) {
        parts.push(part(PRIM.box, 0x1a1a1e, { p: [x, H / 2 + 0.01, D / 2 + 0.008], s: [0.05, 0.06, 0.012] }));
        metal.push(part(PRIM.box, 0xd9a441, { p: [x, H / 2 + 0.01, D / 2 + 0.015], s: [0.02, 0.025, 0.004] }));
      }
      topHandle(0x1a1a1e, H, 0x1a1a1e, parts);
      break;
    }
    default: {
      // klasik deri valiz: kenar biyesi, iki kayış ve toka, pirinç köşeler, kilitler, dikiş
      roundBody(color);
      parts.push(part(PRIM.box, dark, { p: [0, H - 0.06, 0], s: [W + 0.004, 0.012, D + 0.004] })); // kapak dikişi
      for (const z of [-1, 1]) for (const y of [0.004, H - 0.004]) parts.push(part(PRIM.box, dark, { p: [0, y, z * (D / 2)], s: [W - 0.06, 0.01, 0.01] })); // biye
      for (const x of [-0.13, 0.13]) {
        parts.push(part(PRIM.box, 0x3a2414, { p: [x, H / 2, 0], s: [0.045, H + 0.006, D + 0.008] })); // kayış
        metal.push(part(PRIM.box, BR, { p: [x, H - 0.1, D / 2 + 0.008], s: [0.055, 0.04, 0.008] })); // toka
        parts.push(part(PRIM.box, 0x2a1a0e, { p: [x, H - 0.1, D / 2 + 0.012], s: [0.015, 0.028, 0.004] }));
      }
      for (const x of [-1, 1]) for (const y of [0.015, H - 0.015]) for (const z of [-1, 1]) metal.push(part(PRIM.box, BR, { p: [x * (W / 2 - 0.015), y, z * (D / 2 - 0.012)], s: [0.04, 0.04, 0.035] }));
      for (const x of [-0.05, 0.05]) metal.push(part(PRIM.box, BR, { p: [x, H - 0.045, D / 2 + 0.006], s: [0.035, 0.03, 0.008] })); // kilitler
      topHandle(0x3a2414, H);
      break;
    }
  }
  const g = new THREE.Group();
  g.add(kit.mesh(parts));
  if (metal.length) g.add(kit.mesh(metal, { metal: true }));
  return g;
}

/**
 * Yolcuların kaybettiği eşyalar: her biri ayrıntılı küçük bir model. Taban y=0 (yerde durur).
 * id: glasses | umbrella | teddy | hat | watch | notebook
 */
export function buildLostItemModel(id) {
  const parts = [];
  const metal = [];
  const g = new THREE.Group();
  switch (id) {
    case 'glasses': {
      // açık deri kılıfın yanında yuvarlak camlı tel çerçeve gözlük
      const CASE = 0x5a2a2a;
      parts.push(part(new THREE.CylinderGeometry(0.045, 0.045, 0.17, 16, 1, false, 0, Math.PI), CASE, { p: [-0.11, 0.0, 0], r: [0, 0, Math.PI / 2], s: [1, 1, 1] }));
      parts.push(part(PRIM.box, 0x8a3a3a, { p: [-0.11, 0.003, 0], s: [0.165, 0.004, 0.085] })); // iç astar
      parts.push(part(new THREE.CylinderGeometry(0.045, 0.045, 0.17, 16, 1, false, 0, Math.PI), CASE, { p: [-0.11, 0.0, -0.05], r: [-1.25, 0, Math.PI / 2], s: [1, 1, 1] })); // açık kapak
      metal.push(part(PRIM.box, BRASS, { p: [-0.11, 0.02, 0.046], s: [0.02, 0.012, 0.006] })); // klips
      // gözlük: iki çerçeve, köprü, katlanmış saplar
      for (const x of [0.03, 0.115]) {
        metal.push(part(new THREE.TorusGeometry(0.034, 0.0035, 6, 22), 0xc8a050, { p: [x, 0.036, 0.02], r: [-0.25, 0, 0] }));
      }
      metal.push(part(new THREE.TorusGeometry(0.014, 0.003, 5, 10, Math.PI), 0xc8a050, { p: [0.0725, 0.05, 0.02], r: [-0.25, 0, 0] })); // köprü
      for (const x of [0.0, 0.147]) metal.push(part(PRIM.box, 0xc8a050, { p: [x + (x ? -0.035 : 0.035), 0.012, -0.02], r: [0, x ? 0.35 : -0.35, 0], s: [0.09, 0.004, 0.004] }));
      for (const x of [0.055, 0.09]) parts.push(part(PRIM.sphere, 0x3a2a2a, { p: [x, 0.006, 0.012], s: [0.012, 0.008, 0.016] })); // burun pedleri
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.032, 20), glass());
      for (const x of [0.03, 0.115]) {
        const l = lens.clone();
        l.position.set(x, 0.036, 0.02);
        l.rotation.x = -0.25;
        g.add(l);
      }
      break;
    }
    case 'umbrella': {
      // katlanmış şemsiye yerde yatıyor: kumaş kıvrımları, cırt kayışı, ahşap baston sap, metal uç
      const C = 0x2a3a6a;
      const len = 0.62;
      const body = new THREE.Group();
      parts.length = 0;
      const pp = [];
      const mm = [];
      pp.push(part(new THREE.ConeGeometry(0.045, len * 0.78, 8), C, { p: [0, len * 0.39, 0], r: [Math.PI, 0, 0] })); // kumaş (ters koni)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        pp.push(part(PRIM.box, 0x1e2a50, { p: [Math.cos(a) * 0.024, len * 0.4, Math.sin(a) * 0.024], r: [0, -a, 0.06], s: [0.004, len * 0.7, 0.012] })); // kıvrım
      }
      for (const y of [0.12, 0.2]) pp.push(part(PRIM.cyl, 0xc89a3a, { p: [0, len * 0.78 - y, 0], s: [0.07 - y * 0.12, 0.012, 0.07 - y * 0.12] })); // ekose şeritler
      pp.push(part(PRIM.cyl, 0x1e2a50, { p: [0, len * 0.55, 0], s: [0.06, 0.03, 0.06] })); // kayış
      mm.push(part(PRIM.cyl, 0xd0d4da, { p: [0, len * 0.55, 0.03], r: [Math.PI / 2, 0, 0], s: [0.016, 0.006, 0.016] })); // çıtçıt
      mm.push(part(PRIM.cyl, 0xd0d4da, { p: [0, -0.04, 0], s: [0.008, 0.09, 0.008] })); // metal uç
      mm.push(part(PRIM.sphere, 0xd0d4da, { p: [0, -0.085, 0], s: 0.014 }));
      mm.push(part(PRIM.cyl, 0xd0d4da, { p: [0, len * 0.8, 0], s: [0.01, 0.08, 0.01] })); // gövde çubuğu
      mm.push(part(PRIM.cyl, BRASS, { p: [0, len * 0.84, 0], s: [0.024, 0.02, 0.024] })); // pirinç bilezik
      pp.push(part(PRIM.cyl, 0x6a3a1a, { p: [0, len * 0.9, 0], s: [0.022, 0.1, 0.022] })); // ahşap sap
      pp.push(part(new THREE.TorusGeometry(0.04, 0.011, 8, 18, Math.PI), 0x6a3a1a, { p: [0.04, len * 0.95, 0], r: [0, 0, 0] })); // J kıvrımı
      body.add(kit.mesh(pp));
      body.add(kit.mesh(mm, { metal: true }));
      body.rotation.z = Math.PI / 2;
      body.position.set(len * 0.42, 0.05, 0);
      g.add(body);
      return g;
    }
    case 'teddy': {
      // oturan oyuncak ayı: dikişli karın, patiler, kurdele papyon
      const F = 0xa8743a;
      const L = 0xe0b888;
      parts.push(part(PRIM.sphere, F, { p: [0, 0.1, 0], s: [0.15, 0.17, 0.13] })); // gövde
      parts.push(part(PRIM.sphere, L, { p: [0, 0.095, 0.05], s: [0.09, 0.11, 0.04] })); // karın
      parts.push(part(PRIM.sphere, F, { p: [0, 0.24, 0.005], s: [0.13, 0.12, 0.12] })); // baş
      parts.push(part(PRIM.sphere, L, { p: [0, 0.225, 0.055], s: [0.06, 0.045, 0.045] })); // ağız
      parts.push(part(PRIM.sphere, 0x2a1a14, { p: [0, 0.24, 0.078], s: [0.022, 0.016, 0.014] })); // burun
      for (const x of [-0.028, 0.028]) parts.push(part(PRIM.sphere, 0x141010, { p: [x, 0.262, 0.058], s: 0.014 })); // gözler
      for (const x of [-0.05, 0.05]) {
        parts.push(part(PRIM.sphere, F, { p: [x, 0.3, -0.005], s: [0.045, 0.045, 0.025] })); // kulak
        parts.push(part(PRIM.sphere, L, { p: [x, 0.3, 0.006], s: [0.028, 0.028, 0.01] }));
      }
      for (const s of [-1, 1]) {
        parts.push(part(PRIM.sphere, F, { p: [s * 0.075, 0.13, 0.03], r: [0.5, 0, s * 0.5], s: [0.045, 0.1, 0.045] })); // kol
        parts.push(part(PRIM.sphere, F, { p: [s * 0.05, 0.03, 0.06], r: [Math.PI / 2 - 0.3, 0, 0], s: [0.055, 0.1, 0.055] })); // bacak
        parts.push(part(PRIM.cyl, L, { p: [s * 0.05, 0.035, 0.105], r: [Math.PI / 2 - 0.3, 0, 0], s: [0.04, 0.008, 0.045] })); // pati tabanı
      }
      parts.push(part(PRIM.box, 0x8a5020, { p: [0, 0.095, 0.071], s: [0.004, 0.07, 0.003] })); // dikiş
      // papyon
      parts.push(part(PRIM.cone, 0xc83a4a, { p: [-0.025, 0.185, 0.055], r: [0, 0, Math.PI / 2], s: [0.03, 0.04, 0.018] }));
      parts.push(part(PRIM.cone, 0xc83a4a, { p: [0.025, 0.185, 0.055], r: [0, 0, -Math.PI / 2], s: [0.03, 0.04, 0.018] }));
      parts.push(part(PRIM.sphere, 0xa82a3a, { p: [0, 0.185, 0.06], s: 0.016 }));
      break;
    }
    case 'hat': {
      // fötr şapka: kenarı hafif kıvrık, tepesi çökük, kurdele bant ve küçük tüy
      const C = 0x3a3440;
      parts.push(part(new THREE.CylinderGeometry(0.17, 0.165, 0.012, 28), C, { p: [0, 0.008, 0] })); // kenar
      parts.push(part(new THREE.TorusGeometry(0.165, 0.008, 6, 28), C, { p: [0, 0.016, 0], r: [Math.PI / 2, 0, 0] })); // kıvrık kenar
      parts.push(part(new THREE.CylinderGeometry(0.085, 0.1, 0.11, 22), C, { p: [0, 0.07, 0] })); // tepe
      parts.push(part(PRIM.sphere, C, { p: [0, 0.125, 0], s: [0.17, 0.04, 0.2] })); // tepe kubbesi
      parts.push(part(PRIM.box, 0x2a2430, { p: [0, 0.135, 0], s: [0.02, 0.02, 0.12] })); // çökük çizgi
      parts.push(part(new THREE.CylinderGeometry(0.1, 0.101, 0.03, 22, 1, true), 0x8a2a3a, { p: [0, 0.035, 0] })); // bant
      parts.push(part(PRIM.box, 0x8a2a3a, { p: [0.095, 0.035, 0.03], r: [0, 0.3, 0], s: [0.01, 0.035, 0.03] })); // bant fiyongu
      parts.push(part(PRIM.sphere, 0xe8c070, { p: [0.098, 0.08, 0.02], r: [0, 0, -0.5], s: [0.012, 0.11, 0.025] })); // tüy
      parts.push(part(PRIM.box, 0xb08850, { p: [0.098, 0.08, 0.02], r: [0, 0, -0.5], s: [0.002, 0.11, 0.002] }));
      break;
    }
    case 'watch': {
      // altın cep saati: kapaklı kasa, mine kadran, rakam çizgileri, akrep-yelkovan ve zincir
      const GOLD = 0xe0b040;
      metal.push(part(new THREE.CylinderGeometry(0.05, 0.05, 0.018, 28), GOLD, { p: [0, 0.009, 0] }));
      metal.push(part(new THREE.TorusGeometry(0.05, 0.005, 6, 28), GOLD, { p: [0, 0.018, 0], r: [Math.PI / 2, 0, 0] })); // çerçeve
      parts.push(part(new THREE.CylinderGeometry(0.044, 0.044, 0.002, 28), 0xfaf4e4, { p: [0, 0.019, 0] })); // kadran
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        parts.push(part(PRIM.box, 0x1a1a1a, { p: [Math.sin(a) * 0.036, 0.0205, Math.cos(a) * 0.036], r: [0, a, 0], s: [0.002, 0.001, i % 3 ? 0.006 : 0.011] }));
      }
      parts.push(part(PRIM.box, 0x1a1a1a, { p: [0.008, 0.022, -0.008], r: [0, Math.PI / 4, 0], s: [0.003, 0.001, 0.024] })); // akrep
      parts.push(part(PRIM.box, 0x1a1a1a, { p: [-0.012, 0.0225, 0.004], r: [0, -1.25, 0], s: [0.002, 0.001, 0.034] })); // yelkovan
      parts.push(part(PRIM.cyl, 0xc83a3a, { p: [0, 0.023, 0], s: [0.006, 0.002, 0.006] }));
      metal.push(part(PRIM.cyl, GOLD, { p: [0, 0.009, -0.058], r: [Math.PI / 2, 0, 0], s: [0.012, 0.014, 0.012] })); // kurma kolu
      metal.push(part(new THREE.TorusGeometry(0.016, 0.003, 6, 16), GOLD, { p: [0, 0.006, -0.078], r: [Math.PI / 2, 0, 0] })); // halka
      // açık kapak
      metal.push(part(new THREE.CylinderGeometry(0.05, 0.05, 0.006, 28), GOLD, { p: [0, 0.03, 0.06], r: [-1.1, 0, 0] }));
      // zincir: kıvrılan halkalar
      for (let i = 0; i < 12; i++) {
        const t = i / 11;
        metal.push(part(new THREE.TorusGeometry(0.007, 0.0018, 4, 10), GOLD, { p: [Math.sin(t * 4) * 0.05 + t * 0.06, 0.003, -0.09 - t * 0.11], r: [Math.PI / 2, 0, (i % 2) * Math.PI / 2] }));
      }
      metal.push(part(PRIM.box, GOLD, { p: [0.08, 0.004, -0.205], s: [0.03, 0.006, 0.008] })); // T kilit
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.046, 20, 8, 0, Math.PI * 2, 0, 0.45), glass());
      dome.position.y = 0.0;
      g.add(dome);
      break;
    }
    default: {
      // deri kaplı defter: sayfa bloğu, lastik bant, kurdele ayraç ve yanında kurşun kalem
      const C = 0x6a3a2a;
      parts.push(part(PRIM.box, C, { p: [0, 0.004, 0], s: [0.15, 0.006, 0.21] })); // alt kapak
      parts.push(part(PRIM.box, 0xf4ecd4, { p: [0.003, 0.016, 0], s: [0.142, 0.018, 0.2] })); // sayfalar
      for (const y of [0.01, 0.015, 0.02]) parts.push(part(PRIM.box, 0xd8ccb0, { p: [0.0745, y, 0], s: [0.001, 0.001, 0.198] })); // sayfa çizgileri
      parts.push(part(PRIM.box, C, { p: [0, 0.028, 0], s: [0.15, 0.006, 0.21] })); // üst kapak
      parts.push(part(PRIM.cyl, C, { p: [-0.075, 0.016, 0], r: [Math.PI / 2, 0, 0], s: [0.016, 0.21, 0.03] })); // sırt
      parts.push(part(PRIM.box, 0x1a1a1a, { p: [0.05, 0.016, 0], s: [0.008, 0.032, 0.212] })); // lastik bant
      parts.push(part(PRIM.box, 0xc83a4a, { p: [0.02, 0.012, 0.115], r: [0.2, 0, 0], s: [0.008, 0.002, 0.05] })); // ayraç
      parts.push(part(PRIM.box, 0xd9a441, { p: [-0.02, 0.0315, -0.06], s: [0.05, 0.001, 0.03] })); // monogram etiketi
      // kalem
      parts.push(part(PRIM.cyl, 0xf0c040, { p: [0.12, 0.006, 0.0], r: [Math.PI / 2, 0, 0.1], s: [0.012, 0.16, 0.012] }));
      parts.push(part(PRIM.cone, 0xe8c8a0, { p: [0.112, 0.006, -0.09], r: [-Math.PI / 2, 0, 0], s: [0.012, 0.022, 0.012] }));
      parts.push(part(PRIM.cone, 0x2a2a2a, { p: [0.111, 0.006, -0.099], r: [-Math.PI / 2, 0, 0], s: [0.004, 0.006, 0.004] }));
      metal.push(part(PRIM.cyl, 0xc8ccd4, { p: [0.128, 0.006, 0.083], r: [Math.PI / 2, 0, 0.1], s: [0.013, 0.012, 0.013] }));
      parts.push(part(PRIM.cyl, 0xe88a9a, { p: [0.129, 0.006, 0.094], r: [Math.PI / 2, 0, 0.1], s: [0.012, 0.012, 0.012] })); // silgi
      break;
    }
  }
  if (parts.length) g.add(kit.mesh(parts));
  if (metal.length) g.add(kit.mesh(metal, { metal: true }));
  if (id === 'glasses' || id === 'watch') g.scale.setScalar(1.3); // küçük eşyalar yerde seçilebilsin
  return g;
}

let lostHitGeo = null;
/** Küçük eşyalara bakmayı kolaylaştıran görünmez kutu */
export function lostItemHitbox() {
  lostHitGeo ??= new THREE.BoxGeometry(0.42, 0.34, 0.42);
  const m = new THREE.Mesh(lostHitGeo, new THREE.MeshBasicMaterial({ visible: false }));
  m.position.y = 0.15;
  return m;
}

/** Levye: kırmızı boyalı çelik çubuk, bir ucu kıvrık çatallı (sıkışan kapılar için) */
export function buildCrowbarModel() {
  const g = new THREE.Group();
  g.add(kit.mesh([
    part(PRIM.cyl, 0xb82a2a, { p: [0, 0, 0], s: [0.03, 0.8, 0.03] }),
    part(new THREE.TorusGeometry(0.07, 0.015, 6, 12, Math.PI * 0.7), 0x3a3a40, { p: [0.07, 0.4, 0], r: [0, 0, 0] }), // kıvrık uç
    part(PRIM.box, 0x3a3a40, { p: [0.0, -0.42, 0], r: [0, 0, 0.3], s: [0.03, 0.08, 0.04] }), // yassı uç
    part(PRIM.box, 0x3a3a40, { p: [0.12, 0.42, 0], s: [0.05, 0.02, 0.035] }), // çatal
  ], { metal: true }));
  return g;
}

/**
 * Su bidonu: kırmızı gövde, çelik bilezik ve kulplu tel kulp, ağzı açık. Orijin tabanın ortasında, yükseklik 0,3 m.
 * userData.setFill(0..1): içindeki su yüzeyi (0 = boş, su görünmez).
 */
export function buildBucketModel() {
  const H = 0.3;
  const RT = 0.14;
  const RB = 0.115;
  const STEEL = 0xa4a8b2;
  const g = new THREE.Group();
  const body = kit.mesh([
    part(new THREE.CylinderGeometry(RT, RB, H, 18, 1, true), 0xb8372c, { p: [0, H / 2, 0] }), // ağzı açık gövde
    part(new THREE.CylinderGeometry(RB, RB, 0.012, 18), 0x8a8f99, { p: [0, 0.006, 0] }), // taban
    part(new THREE.TorusGeometry(RT, 0.01, 6, 20), STEEL, { p: [0, H, 0], r: [Math.PI / 2, 0, 0] }), // ağız halkası
    part(new THREE.TorusGeometry(RB + (RT - RB) * 0.5 + 0.002, 0.007, 6, 20), STEEL, { p: [0, H * 0.5, 0], r: [Math.PI / 2, 0, 0] }), // orta bilezik
    part(new THREE.TorusGeometry(RT, 0.007, 6, 18, Math.PI), STEEL, { p: [0, H, 0] }), // tel kulp
    ...[-1, 1].map((sx) => part(PRIM.sphere, STEEL, { p: [sx * RT, H, 0], s: 0.026 })), // kulp kulakları
    part(PRIM.box, 0x4aa8e0, { p: [0, H * 0.5, RB + (RT - RB) * 0.5 + 0.003], s: [0.08, 0.07, 0.006] }), // su etiketi
  ], { metal: true });
  body.material = body.material.clone();
  body.material.side = THREE.DoubleSide; // içi görünsün
  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(RT - 0.012, RT - 0.012, 0.004, 18),
    new THREE.MeshStandardMaterial({ color: 0x4aa8e0, roughness: 0.15, metalness: 0.1, emissive: 0x1a4a70, transparent: true, opacity: 0.92 }),
  );
  g.add(body, water);
  g.userData.setFill = (f) => {
    const k = Math.max(0, Math.min(1, f));
    water.visible = k > 0.01;
    water.position.y = 0.03 + (H - 0.05) * k;
    const r = RB + (RT - RB) * (water.position.y / H) - 0.012;
    water.scale.set(r / (RT - 0.012), 1, r / (RT - 0.012));
  };
  g.userData.setFill(0);
  return g;
}

/** Adisyon (bilet) koçanı: krem kağıt deste, kırmızı başlık, tel spiral ve kalem */
export function buildTicketPadModel() {
  const g = new THREE.Group();
  g.add(kit.mesh([
    part(PRIM.box, 0xf4ecd8, { p: [0, 0.075, 0], s: [0.15, 0.2, 0.025] }), // kağıt destesi
    part(PRIM.box, 0xc8322e, { p: [0, 0.165, 0.002], s: [0.152, 0.03, 0.028] }), // kırmızı başlık
    ...[0.03, 0.06, 0.09, 0.12].map((y) => part(PRIM.box, 0x9a8a70, { p: [0.0, y, 0.0135], s: [0.11, 0.004, 0.001] })), // satırlar
    part(PRIM.cyl, 0x2a4a8a, { p: [0.09, 0.08, 0.012], r: [0, 0, 0.2], s: [0.012, 0.17, 0.012] }), // kalem
    part(PRIM.cone, 0x3a2a1a, { p: [0.105, -0.01, 0.012], r: [Math.PI, 0, 0.2], s: [0.012, 0.02, 0.012] }),
  ]));
  g.add(kit.mesh([...[-0.05, -0.025, 0, 0.025, 0.05].map((x) => part(new THREE.TorusGeometry(0.008, 0.0015, 4, 10), 0xc8ccd4, { p: [x, 0.18, 0], r: [0, Math.PI / 2, 0] }))], { metal: true }));
  return g;
}

/**
 * Elde tutulan kömür küreği (sap +z'de, ağız -z yönünde, kepçe yüzü yukarı).
 * coal=true: kepçede kömür yığını ve için için yanan birkaç kor.
 */
export function buildShovelModel({ coal = false } = {}) {
  const WOODC = 0x9a6a3a;
  const STEEL = 0xa4a8b2;
  const RIM = 0xd0d4dc;
  const g = new THREE.Group();
  const wood = kit.mesh([
    // D tutamak
    part(new THREE.TorusGeometry(0.045, 0.012, 8, 16, Math.PI), WOODC, { p: [0, 0, 0.13], r: [Math.PI / 2, 0, 0] }),
    part(PRIM.cyl, WOODC, { p: [0, 0, 0.13], r: [0, 0, Math.PI / 2], s: [0.024, 0.09, 0.024] }),
    // sap
    part(PRIM.cyl, WOODC, { p: [0, 0, -0.2], r: [Math.PI / 2, 0, 0], s: [0.032, 0.62, 0.032] }),
  ]);
  const metal = kit.mesh([
    // sap bileziği ve boyun
    part(PRIM.cyl, RIM, { p: [0, 0, 0.1], r: [Math.PI / 2, 0, 0], s: [0.04, 0.03, 0.04] }),
    part(PRIM.cyl, STEEL, { p: [0, -0.004, -0.53], r: [Math.PI / 2, 0, 0], s: [0.042, 0.1, 0.042] }),
    part(PRIM.box, STEEL, { p: [0, -0.012, -0.6], s: [0.07, 0.018, 0.08] }),
    // kepçe: taban + yan kenarlar + arka kenar (hafif kavisli görünsün diye kademeli)
    part(PRIM.box, STEEL, { p: [0, -0.03, -0.76], s: [0.24, 0.012, 0.3] }),
    part(PRIM.box, STEEL, { p: [0, -0.034, -0.92], r: [0.18, 0, 0], s: [0.24, 0.01, 0.05] }), // ağız (hafif aşağı)
    ...[-1, 1].map((sx) => part(PRIM.box, STEEL, { p: [sx * 0.122, -0.006, -0.76], r: [0, 0, sx * -0.35], s: [0.012, 0.055, 0.3] })),
    part(PRIM.box, STEEL, { p: [0, -0.002, -0.615], r: [-0.3, 0, 0], s: [0.24, 0.06, 0.012] }),
    // parlak kenar şeridi ve perçinler
    ...[-1, 1].map((sx) => part(PRIM.box, RIM, { p: [sx * 0.132, 0.02, -0.76], s: [0.008, 0.008, 0.3] })),
    ...[-0.03, 0.03].map((x) => part(PRIM.sphere, RIM, { p: [x, -0.02, -0.6], s: 0.014 })),
  ], { metal: true });
  g.add(wood, metal);
  if (coal) {
    const rnd = (a, b) => a + Math.random() * (b - a);
    const lumps = [];
    for (let i = 0; i < 20; i++) {
      const x = rnd(-0.085, 0.085);
      const z = rnd(-0.86, -0.66);
      const mound = 0.035 * (1 - Math.abs(x) / 0.12) * (1 - Math.abs(z + 0.76) / 0.14); // ortası tümsek
      lumps.push(part(PRIM.dodeca, i % 3 ? 0x1c1c22 : 0x34343c, { p: [x, -0.006 + rnd(0, 0.022) + mound, z], r: [rnd(0, 3), rnd(0, 3), 0], s: rnd(0.045, 0.07) }));
    }
    g.add(kit.mesh(lumps, { flat: true }));
    // birkaç kor (hafif parlayan)
    const embers = [];
    for (let i = 0; i < 4; i++) embers.push(part(PRIM.dodeca, i % 2 ? 0xff7a2a : 0xffb040, { p: [rnd(-0.06, 0.06), 0.022 + rnd(0, 0.01), rnd(-0.82, -0.7)], s: rnd(0.018, 0.026) }));
    g.add(kit.glowMesh(embers, 2.4));
  }
  return g;
}

/**
 * Gerçekçi el tipi yangın söndürücü (taban orijinde, yukarı +y, hortum ağzı -z yönünde).
 * Dönen grubun userData.tip'i: püskürtme ağzının tam ucu (Object3D).
 */
export function buildExtinguisherModel() {
  const RED = 0xc8161e;
  const BLACK = 0x18181c;
  const STEEL = 0xb8bcc4;
  const g = new THREE.Group();
  // gövde (boyalı)
  const body = kit.mesh([
    part(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 28), RED, { p: [0, 0.235, 0] }),
    part(new THREE.SphereGeometry(0.075, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), RED, { p: [0, 0.445, 0], s: [1, 0.75, 1] }),
    part(new THREE.CylinderGeometry(0.0765, 0.0765, 0.13, 28, 1, true), 0xf2eee4, { p: [0, 0.25, 0] }), // etiket
    part(PRIM.box, RED, { p: [0, 0.27, -0.077], s: [0.07, 0.015, 0.002] }), // etiket şeridi
    part(PRIM.box, RED, { p: [0, 0.23, -0.077], s: [0.05, 0.035, 0.002] }), // etiket alev simgesi
  ]);
  // metal ve kauçuk parçalar
  const hose = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.535, -0.04),
    new THREE.Vector3(0, 0.52, -0.1),
    new THREE.Vector3(0, 0.47, -0.16),
    new THREE.Vector3(0, 0.45, -0.22),
  ]);
  const metal = kit.mesh([
    part(new THREE.CylinderGeometry(0.078, 0.078, 0.025, 28), BLACK, { p: [0, 0.0125, 0] }), // taban halkası
    part(new THREE.CylinderGeometry(0.022, 0.026, 0.04, 16), STEEL, { p: [0, 0.5, 0] }), // boyun
    part(PRIM.box, BLACK, { p: [0, 0.535, 0.005], s: [0.05, 0.04, 0.09] }), // vana gövdesi
    part(PRIM.box, STEEL, { p: [0, 0.565, 0.035], r: [0.12, 0, 0], s: [0.028, 0.012, 0.15] }), // taşıma sapı
    part(PRIM.box, BLACK, { p: [0, 0.595, 0.03], r: [-0.28, 0, 0], s: [0.03, 0.012, 0.14] }), // tetik kolu
    part(new THREE.TorusGeometry(0.014, 0.003, 6, 16), 0xe8c050, { p: [0.032, 0.548, 0.02], r: [0, Math.PI / 2, 0] }), // emniyet pimi halkası
    part(new THREE.CylinderGeometry(0.019, 0.019, 0.012, 18), STEEL, { p: [0.03, 0.53, -0.012], r: [0, 0, Math.PI / 2] }), // manometre
    part(new THREE.CylinderGeometry(0.015, 0.015, 0.002, 18), 0xf8f6f0, { p: [0.0365, 0.53, -0.012], r: [0, 0, Math.PI / 2] }),
    part(new THREE.CylinderGeometry(0.003, 0.003, 0.018, 6), 0x38a838, { p: [0.038, 0.535, -0.012], r: [0.6, 0, 0] }),
    part(new THREE.TubeGeometry(hose, 16, 0.011, 8), BLACK), // hortum
    part(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 12), STEEL, { p: [0, 0.45, -0.235], r: [Math.PI / 2, 0, 0] }), // hortum rakoru
    part(new THREE.CylinderGeometry(0.026, 0.012, 0.075, 16, 1, true), BLACK, { p: [0, 0.45, -0.285], r: [-Math.PI / 2, 0, 0] }), // püskürtme hunisi
  ], { metal: true });
  g.add(body, metal);
  const tip = new THREE.Object3D();
  tip.position.set(0, 0.45, -0.325);
  g.add(tip);
  g.userData.tip = tip;
  return g;
}

let fireSignTex = null;
/** Duvara monte söndürücü standı: arka plaka, kelepçe, taban kabı ve tabela. Söndürücü yalnızca buradan alınır/buraya asılır. */
function extinguisher(group, x, z, car) {
  const stand = new THREE.Group();
  const bracket = kit.mesh([
    part(PRIM.box, 0x2a2630, { p: [0, 0.34, -0.1], s: [0.17, 0.62, 0.02] }), // arka plaka (duvar tarafı yerel -z)
    part(new THREE.TorusGeometry(0.081, 0.009, 6, 20), 0x2a2630, { p: [0, 0.36, 0], r: [Math.PI / 2, 0, 0] }), // kelepçe
    part(PRIM.box, 0x2a2630, { p: [0, 0.36, -0.085], s: [0.03, 0.03, 0.03] }),
    part(new THREE.CylinderGeometry(0.085, 0.07, 0.05, 20, 1, true), 0x2a2630, { p: [0, 0.03, 0] }), // taban kabı
    part(PRIM.box, 0x2a2630, { p: [0, 0.005, -0.05], s: [0.1, 0.01, 0.1] }),
    part(PRIM.box, 0xd82a2a, { p: [0, 0.78, -0.088], s: [0.15, 0.12, 0.004] }), // kırmızı tabela
  ], { metal: true });
  const item = buildExtinguisherModel();
  // tabelada yangın işareti
  fireSignTex ??= kit.textTexture('🔥', { w: 128, h: 104, font: '72px "Segoe UI Emoji", "Apple Color Emoji", sans-serif', color: '#fff', bg: '#d82a2a' });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.12), new THREE.MeshBasicMaterial({ map: fireSignTex }));
  sign.position.set(0, 0.78, -0.0855);
  stand.add(bracket, item, sign);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.85, 0.3), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.4;
  stand.add(hit);
  stand.scale.setScalar(1.15);
  stand.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
  stand.position.set(x, F + 0.55, z);
  stand.userData.item = item;
  stand.userData.empty = false;
  group.add(stand);
  interactable(stand, { kind: 'extinguisher', car });
  return stand;
}

function pullCord(group, z, car) {
  const L = H - 2.05; // tavan yüksekliği ne olursa olsun tutamak ~2 m'de (uzanılabilir)
  const cord = kit.mesh([part(PRIM.cyl, 0xd8c090, { p: [0, -L / 2, 0], s: [0.03, L, 0.03] }), part(PRIM.sphere, 0xd82a2a, { p: [0, -L - 0.05, 0], s: 0.12 })]);
  cord.position.set(0.9, F + H - 0.05, z);
  group.add(cord);
  interactable(cord, { kind: 'cord', car });
  return cord;
}

// ------------------------------------------------------------------ vagon türleri

function buildCab(car, skin, tex) {
  const group = new THREE.Group();
  const parts = [];
  const len = car.len;
  const windows = [0.4];
  shell(parts, len, skin, { windows, winW: 1.8 });
  endWall(parts, -len / 2, false, skin, true); // ön cam
  endWall(parts, len / 2, true, skin);
  // burun (dış): cab-forward lokomotif ön çıkıntısı
  // Blender modeli: orijin kabin ön duvarı dış yüzü, zemin seviyesi (dış model: shell bayrağı, uzaktayken de çizilir); yoksa prosedürel yedek
  const noseModel = bakeModel('lokomotif_burnu', [new THREE.Matrix4()]);
  if (noseModel) {
    noseModel.position.set(0, F, 0); // model kabin merkezine göre kurulu (ön duvar Blender Y=3 = −len/2)
    noseModel.userData.shell = true;
    group.add(noseModel);
  } else {
    parts.push(part(new THREE.CylinderGeometry(1.2, 1.45, 1.6, 20).rotateX(Math.PI / 2), skin.body, { p: [0, F - 0.1, -len / 2 - 0.7] }));
    parts.push(part(PRIM.box, skin.trim, { p: [0, F - 0.65, -len / 2 - 1.3], r: [0.6, 0, 0], s: [2.6, 0.3, 0.6] }));
  }
  // Blender modelleri (yoksa prosedürel yedek). Modellerin orijini: kabin ön duvarının zemin ortası / koltuk tabanı.
  const z0 = -len / 2;
  const addModel = (name, x, y, z) => {
    const m = bakeModel(name, [new THREE.Matrix4()]);
    if (!m) return false;
    m.position.set(x, y, z);
    group.add(m);
    return true;
  };
  // kontrol konsolu
  if (!addModel('kabin_konsolu', 0, F, z0)) {
    parts.push(part(PRIM.box, WOOD_D, { p: [0, F + 0.48, -len / 2 + 0.55], s: [HW * 2, 0.96, 0.9] }));
    parts.push(part(PRIM.box, DARK, { p: [0, F + 1.02, -len / 2 + 0.6], r: [-0.18, 0, 0], s: [HW * 2 - 0.1, 0.06, 0.8] }));
    parts.push(part(PRIM.box, BRASS, { p: [0, F + 1.05, -len / 2 + 0.98], s: [HW * 2, 0.04, 0.05] }));
  }
  // makinist koltuğu
  if (!addModel('makinist_koltugu', -0.75, F, z0 + 2.3)) {
    parts.push(part(PRIM.box, SEAT, { p: [-0.75, F + 0.72, -len / 2 + 2.3], s: [0.6, 0.12, 0.55] })); // yüksek makinist koltuğu
    parts.push(part(PRIM.box, SEAT, { p: [-0.75, F + 1.08, -len / 2 + 2.55], s: [0.6, 0.62, 0.1] }));
    parts.push(part(PRIM.box, DARK, { p: [-0.75, F + 0.3, -len / 2 + 2.05], s: [0.4, 0.04, 0.1] })); // ayak dayama
    parts.push(part(PRIM.cyl, DARK, { p: [-0.75, F + 0.33, -len / 2 + 2.3], s: [0.08, 0.66, 0.08] }));
  }
  addModel('kabin_ici', 0, F, z0); // ön cam çerçevesi, tavan kirişleri, borular, vanalar, saat, fener (yoksa cabDecor çizer)
  group.add(kit.mesh(parts));
  // koltuk: oturulabilir (görünmez tıklama kutusu)
  const seatHit = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.9, 0.7), new THREE.MeshBasicMaterial({ visible: false }));
  seatHit.position.set(-0.75, F + 0.75, -len / 2 + 2.35);
  group.add(seatHit);
  interactable(seatHit, { kind: 'cabSeat', u: 2.32, v: -0.75 });
  car.blockers.push({ u0: 0, u1: 1.05, v0: -2, v1: 2 }); // konsol
  car.blockers.push({ u0: 2.0, u1: 2.65, v0: -1.1, v1: -0.4 }); // koltuk

  // Ön cam
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, 1.5), glass());
  ws.position.set(0, F + 1.75, -len / 2 - 0.02);
  group.add(ws);

  // Makas kolları: Sol / Düz / Sağ
  const levers = {};
  const labels = { L: '←', S: '↑', R: '→' };
  const colors = { L: 0x5fe8ff, S: 0xffd36b, R: 0xff9ad8 };
  [['L', -0.55], ['S', 0], ['R', 0.55]].forEach(([dir, x]) => {
    const g = new THREE.Group();
    const base = kit.mesh([part(PRIM.box, DARK, { s: [0.3, 0.08, 0.3] })], { metal: true });
    const stick = kit.mesh([part(PRIM.cyl, BRASS, { p: [0, 0.3, 0], s: [0.05, 0.6, 0.05] })], { metal: true });
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(colors[dir]).multiplyScalar(1.4) }));
    knob.position.y = 0.62;
    const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.12), new THREE.MeshBasicMaterial({ map: kit.textTexture(labels[dir], { w: 256, h: 80, font: 'bold 72px Nunito, "Segoe UI Symbol", sans-serif', color: '#fff8ee', bg: '#2a1c14' }) }));
    lbl.position.set(0, -0.036, 0.24); // panelin üstünde, kolun önünde yatık ok
    lbl.rotation.x = -Math.PI / 2;
    g.add(base, stick, knob, lbl);
    g.position.set(x, F + 1.104, -len / 2 + 0.748); // eğik panelin üstüne oturur
    g.rotation.x = -0.18;
    g.scale.setScalar(0.7); // daha zarif makas kolları
    g.userData.stick = stick;
    g.userData.knob = knob;
    group.add(g);
    interactable(g, { kind: 'lever', dir: dir === 'S' ? null : dir });
    levers[dir] = g;
  });
  // GAZ KOLU (regülatör): konsolun üstünde, fren ile makas kollarının arasında; 4 kademe 0 / ¼ / ½ / tam.
  // Kolun yayında bakılan yere tık: en yakın kademeye. Kol arka (0) ile ön (tam) arasında yatar.
  const thr = new THREE.Group();
  const THR_A = [0.55, 0.18, -0.19, -0.56]; // kademe başına kol eğimi (rad); 0 = oyuncuya yatık
  const THR_L = 0.56; // kol boyu
  thr.add(kit.mesh([part(PRIM.box, DARK, { p: [0, 0.015, 0], s: [0.2, 0.03, 0.62] }), part(PRIM.box, BRASS, { p: [0, 0.035, 0], s: [0.03, 0.012, 0.5] })], { metal: true }));
  const tPivot = new THREE.Group();
  tPivot.add(kit.mesh([part(PRIM.cyl, BRASS, { p: [0, THR_L / 2, 0], s: [0.05, THR_L, 0.05] })], { metal: true }));
  const tKnob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3d7aff).multiplyScalar(1.4) }));
  tKnob.position.y = THR_L + 0.02;
  tPivot.add(tKnob);
  thr.add(tPivot);
  // Kademe düğmeleri: kolun önünde soldan sağa (0 → tam), kendi ayrı tıklama kutularıyla (her biri ayrı seçilir; kol tıklanmaz)
  const tDots = THR_A.map((a, i) => {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.12), new THREE.MeshBasicMaterial({ color: 0x5a4a30 }));
    d.position.set(-0.06 + i * 0.14, 0.075, 0.14);
    thr.add(d);
    interactable(d, { kind: 'throttle', level: i });
    return d;
  });
  thr.add(kit.mesh([part(PRIM.box, DARK, { p: [0.15, 0.04, 0.14], s: [0.58, 0.04, 0.16] })], { metal: true }));
  thr.position.set(0.82, F + 1.04, -len / 2 + 0.72); // makas kollarının önünde, eğik panelin üstünde
  thr.rotation.x = -0.18; // konsolun (yumuşak) eğik üst paneliyle aynı eğim
  thr.userData.pivot = tPivot;
  thr.userData.dots = tDots;
  thr.userData.angles = THR_A;
  tPivot.rotation.x = THR_A[2]; // varsayılan ½
  group.add(thr);
  // DURAK ŞALTERİ: kabin solunda, makinist koltuğunun hemen arkasında; turkuaz (peron) temalı, frenden ayrışır
  const stopLever = new THREE.Group();
  const SLz = -len / 2 + 3.05; // koltuğun yanında-arkasında: oturunca önü kapatmaz
  const TEAL = 0x18b8c8;
  const pedestal = bakeModel('durak_salteri_govde', [new THREE.Matrix4()]) || kit.mesh([
    part(PRIM.box, DARK, { p: [0, 0.45, 0], s: [0.3, 0.9, 0.3] }),
    ...[0, 1, 2, 3].map((i) => part(PRIM.box, i % 2 ? 0x1a1a1e : 0xf2c94c, { p: [0, 0.07 + i * 0.1, 0.152], r: [0, 0, 0.6], s: [0.3, 0.05, 0.005] })),
    part(PRIM.box, BRASS, { p: [0, 0.92, 0], s: [0.34, 0.04, 0.34] }),
    // pirinç çerçeveli turkuaz pano (ön yüz)
    part(PRIM.box, BRASS, { p: [0, 0.6, 0.152], s: [0.27, 0.34, 0.012] }),
    part(PRIM.box, 0x0e4a58, { p: [0, 0.6, 0.159], s: [0.24, 0.31, 0.01] }),
    // dişli yuva: kolun iki konumu için iki çentik
    part(PRIM.box, 0x1a1a1e, { p: [0, 0.945, 0.0], s: [0.05, 0.008, 0.26] }),
    part(PRIM.box, BRASS, { p: [0, 0.948, 0.12], s: [0.09, 0.012, 0.03] }),
    part(PRIM.box, BRASS, { p: [0, 0.948, -0.12], s: [0.09, 0.012, 0.03] }),
  ], { metal: true });
  // peron simgesi: çatı, iki direk, peron döşemesi (ışıklı)
  const slIcon = kit.glowMesh([
    part(PRIM.box, TEAL, { p: [0, 0.7, 0.168], s: [0.19, 0.025, 0.006] }),
    part(PRIM.box, TEAL, { p: [-0.07, 0.64, 0.168], s: [0.014, 0.1, 0.006] }),
    part(PRIM.box, TEAL, { p: [0.07, 0.64, 0.168], s: [0.014, 0.1, 0.006] }),
    part(PRIM.box, TEAL, { p: [0, 0.585, 0.168], s: [0.2, 0.02, 0.006] }),
  ], 2.2);
  // konum lambaları: yeşil = hazır/duruyor, kırmızı = hareket
  const lampGeo = new THREE.SphereGeometry(0.022, 10, 8);
  const slGreen = new THREE.Mesh(lampGeo, new THREE.MeshBasicMaterial({ color: 0x1f6b3a }));
  const slRed = new THREE.Mesh(lampGeo, new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
  slGreen.position.set(-0.05, 0.47, 0.17);
  slRed.position.set(0.05, 0.47, 0.17);
  const slArm = new THREE.Group();
  slArm.add(kit.mesh([
    part(PRIM.cyl, 0x9a9aa8, { p: [0, 0.25, 0], s: [0.05, 0.5, 0.05] }),
    part(PRIM.cyl, BRASS, { p: [0, 0.06, 0], s: [0.08, 0.05, 0.08] }),
    part(PRIM.sphere, TEAL, { p: [0, 0.54, 0], s: [0.12, 0.12, 0.12] }),
    part(PRIM.sphere, 0xbff4fa, { p: [-0.03, 0.57, 0.03], s: [0.04, 0.04, 0.04] }),
  ], { metal: true }));
  slArm.position.y = 0.94;
  stopLever.add(pedestal, slIcon, slGreen, slRed, slArm);
  stopLever.position.set(-1.0, F, SLz);
  stopLever.rotation.y = Math.PI / 2; // oyuncuya (koridora) dönük
  stopLever.userData.arm = slArm;
  stopLever.userData.lamps = { green: slGreen, red: slRed };
  group.add(stopLever);
  interactable(stopLever, { kind: 'stopSwitch' });
  car.blockers.push({ u0: SLz + len / 2 - 0.2, u1: SLz + len / 2 + 0.2, v0: -1.4, v1: -0.82 });
  // Düdük ipi (kabin)
  const cord = pullCord(group, -len / 2 + 1.6, car);
  cord.position.x = 1.05;
  // Pano ve göstergeler
  const board = signalBoard(group, tex, -len / 2 + 1.0, 1);
  board.position.set(-0.6, F + 2.72, -len / 2 + 0.38); // ön camın üstünde, duvardan içeride (yarı genişlik ≈0.53)
  board.rotation.set(-0.2, 0.18, 0);
  board.scale.setScalar(0.85);
  const gauge = createGauge();
  // basınç göstergesi: konsolun üstünde kısa bir direğe oturtulmuş, oyuncuya dönük
  gauge.group.position.set(-0.95, F + 1.5, -len / 2 + 0.92);
  gauge.group.rotation.x = -0.12;
  group.add(gauge.group);
  group.add(kit.mesh([
    part(PRIM.cyl, BRASS, { p: [-0.95, F + 1.18, -len / 2 + 0.9], s: [0.04, 0.34, 0.04] }),
    part(PRIM.cyl, DARK, { p: [-0.95, F + 1.02, -len / 2 + 0.9], s: [0.12, 0.04, 0.12] }),
  ], { metal: true }));
  extinguisher(group, HW - 0.12, len / 2 - 0.6, car);
  // MASKE KOLİSİ: sağ duvara yaslı ahşap koli, içinde istiflenmiş açık mavi maskeler (Okyanus maske görevi)
  const mCrate = new THREE.Group();
  mCrate.add(kit.mesh([
    part(PRIM.box, WOOD_D, { p: [0, 0.17, 0], s: [0.5, 0.34, 0.62] }),
    part(PRIM.box, BRASS, { p: [0, 0.345, 0.31], s: [0.5, 0.03, 0.03] }),
    part(PRIM.box, BRASS, { p: [0, 0.345, -0.31], s: [0.5, 0.03, 0.03] }),
    part(PRIM.box, 0x2f9bb5, { p: [-0.251, 0.18, 0], s: [0.006, 0.12, 0.34] }), // duvara bakan yüzde şerit (koridora dönük yüz: aşağıda)
    part(PRIM.box, 0x2f9bb5, { p: [0.251, 0.18, 0], s: [0.006, 0.12, 0.34] }),
  ], { metal: true }));
  const maskStack = kit.mesh([
    ...[0, 1, 2, 3].map((i) => part(PRIM.box, 0xdff3ff, { p: [0, 0.36 + i * 0.03, 0], r: [0, i * 0.35, 0], s: [0.4, 0.025, 0.5] })),
    ...[0, 1, 2, 3].map((i) => part(PRIM.box, 0x2a6a8a, { p: [0, 0.372 + i * 0.03, 0], r: [0, i * 0.35, 0], s: [0.44, 0.006, 0.08] })), // bantlar
  ]);
  const mCrateHit = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.74), new THREE.MeshBasicMaterial({ visible: false }));
  mCrateHit.position.y = 0.3;
  mCrate.add(maskStack, mCrateHit);
  mCrate.position.set(HW - 0.34, F, len / 2 - 1.4); // yangın söndürücünün yanında
  mCrate.userData.item = maskStack;
  mCrate.userData.empty = false;
  group.add(mCrate);
  interactable(mCrate, { kind: 'maskCrate' });
  car.blockers.push({ u0: len - 1.75, u1: len - 1.05, v0: HW - 0.66, v1: 1.4 }); // maske kolisi
  // İlk yardım çantası: sol duvarda, arka kapıya yakın
  // ADİSYON STANDI: makas kollarının hemen arkasında, sağ duvarda ahşap tutucu; içinde bilet koçanı
  const padStand = new THREE.Group();
  padStand.add(kit.mesh([
    part(PRIM.box, WOOD_D, { p: [0, 0.02, 0], s: [0.26, 0.04, 0.2] }), // taban
    part(PRIM.box, WOOD, { p: [0, 0.11, -0.08], r: [-0.25, 0, 0], s: [0.24, 0.2, 0.025] }), // arka eğik sırt
    part(PRIM.box, WOOD, { p: [0, 0.06, 0.085], s: [0.24, 0.06, 0.02] }), // ön dudak
    part(PRIM.box, BRASS, { p: [0, 0.095, 0.097], s: [0.12, 0.02, 0.005] }), // pirinç etiket
    part(PRIM.box, WOOD_D, { p: [0, -0.04, -0.06], r: [0.7, 0, 0], s: [0.04, 0.14, 0.02] }), // duvar desteği
  ]));
  const pad = buildTicketPadModel();
  pad.position.set(0, 0.12, -0.02);
  pad.rotation.x = -0.25;
  const padHit = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.26), new THREE.MeshBasicMaterial({ visible: false }));
  padHit.position.y = 0.12;
  padStand.add(pad, padHit);
  padStand.position.set(HW - 0.14, F + 1.2, -len / 2 + 2.0); // sağ duvarda raf: kollara birkaç adım
  padStand.rotation.y = -Math.PI / 2; // koridora dönük
  padStand.userData.item = pad;
  padStand.userData.empty = false;
  group.add(padStand);
  interactable(padStand, { kind: 'ticketPad' });
  // İLK YARDIM STANDI: sol duvarda yeşil çerçeveli askı; çanta yalnızca buradan alınır/buraya asılır
  const medStand = new THREE.Group();
  const medBracket = kit.mesh([
    part(PRIM.box, 0x1f7a4a, { p: [-0.015, 0, 0], s: [0.02, 0.5, 0.58] }), // yeşil arka pano
    part(PRIM.box, 0xf4f0e8, { p: [0.0, 0.31, 0], s: [0.01, 0.1, 0.1] }), // beyaz + tabela
    part(PRIM.box, 0x1f7a4a, { p: [0.006, 0.31, 0], s: [0.004, 0.025, 0.07] }),
    part(PRIM.box, 0x1f7a4a, { p: [0.006, 0.31, 0], s: [0.004, 0.07, 0.025] }),
    part(PRIM.box, 0x9a9aa8, { p: [0.05, -0.19, 0], s: [0.1, 0.02, 0.48] }), // alt raf
    ...[-0.12, 0.12].map((dz) => part(PRIM.box, 0x9a9aa8, { p: [0.04, 0.2, dz], s: [0.08, 0.02, 0.02] })), // kancalar
  ], { metal: true });
  const medkit = kit.mesh([
    part(PRIM.box, 0xf4f0e8, { s: [0.12, 0.3, 0.42] }),
    part(PRIM.box, 0xd82a2a, { p: [0.065, 0, 0], s: [0.01, 0.07, 0.22] }),
    part(PRIM.box, 0xd82a2a, { p: [0.065, 0, 0], s: [0.01, 0.2, 0.07] }),
    part(PRIM.box, 0x6a6a72, { p: [0, 0.17, 0], s: [0.04, 0.04, 0.16] }),
  ]);
  medkit.position.set(0.07, -0.03, 0);
  const medHit = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.55, 0.6), new THREE.MeshBasicMaterial({ visible: false }));
  medHit.position.x = 0.08;
  medStand.add(medBracket, medkit, medHit);
  medStand.position.set(-HW + 0.01, F + 1.45, len / 2 - 0.9);
  medStand.userData.item = medkit;
  medStand.userData.empty = false;
  group.add(medStand);
  interactable(medStand, { kind: 'medkit' });
  cabDecor(group, len);
  const panes = glassPanes(group, len, windows, 1.8, car);
  const lampList = lamps(group, len, 4.4); // öndeki tavan lambası yok: konsol üstünde fener var
  return { group, levers, throttle: thr, stopLever, panes, lamps: lampList, gauges: [gauge], seats: [] };
}

/** Kabin süsleri: ahşap-pirinç kaplama, perçin, pervaz, borular, vana, saat, harita, ceviz kirişler, sıcak ışık (oyun mantığına dokunmaz) */
function cabDecor(group, len) {
  const z0 = -len / 2;
  const P = [];
  const CREAM_W = 0xf4e6c4;
  const MAHOG = 0x7a3f22;
  const RED_C = 0x8a2a3a;
  const hasConsole = hasModel('kabin_konsolu');
  const hasDressing = hasModel('kabin_ici');
  if (!hasConsole) {
  // konsol ön yüzü: pirinç çerçeveli ahşap dolgu panelleri + alt süpürgelik + perçinler
  P.push(part(PRIM.box, BRASS, { p: [0, F + 0.06, z0 + 1.008], s: [HW * 2, 0.07, 0.03] }));
  P.push(part(PRIM.box, BRASS, { p: [0, F + 0.93, z0 + 1.008], s: [HW * 2, 0.04, 0.03] }));
  for (let i = 0; i < 5; i++) {
    const cx = -HW + 0.28 + i * ((HW * 2 - 0.56) / 4);
    P.push(part(PRIM.box, MAHOG, { p: [cx, F + 0.5, z0 + 1.012], s: [0.4, 0.7, 0.02] }));
    P.push(part(PRIM.box, WOOD, { p: [cx, F + 0.5, z0 + 1.024], s: [0.32, 0.6, 0.01] }));
    for (const [dx, dy] of [[-0.17, 0.3], [0.17, 0.3], [-0.17, -0.3], [0.17, -0.3]]) {
      P.push(part(PRIM.sphere, BRASS, { p: [cx + dx, F + 0.5 + dy, z0 + 1.03], s: 0.025 }));
    }
  }
  // konsol yan pervazları (pirinç köşe şeritleri)
  for (const sx of [-1, 1]) {
    P.push(part(PRIM.box, BRASS, { p: [sx * (HW - 0.015), F + 0.5, z0 + 1.0], s: [0.03, 1.02, 0.04] }));
  }
  // üst eğik panelin arka kenarına perçin sırası
  for (let i = 0; i < 14; i++) P.push(part(PRIM.sphere, BRASS, { p: [-HW + 0.12 + i * ((HW * 2 - 0.24) / 13), F + 0.985, z0 + 0.22], s: 0.022 }));
  }
  if (!hasDressing) {
  // ön cam çerçevesi: yan sütunlar + üst kiriş (görüşü kapatmayacak kadar ince) ve pirinç pervaz
  P.push(part(PRIM.box, WOOD_D, { p: [0, F + 2.55, z0 + 0.05], s: [HW * 2, 0.1, 0.08] }));
  P.push(part(PRIM.box, BRASS, { p: [0, F + 2.495, z0 + 0.06], s: [HW * 2, 0.02, 0.05] }));
  for (const sx of [-1, 1]) {
    P.push(part(PRIM.box, WOOD_D, { p: [sx * (HW - 0.04), F + 1.78, z0 + 0.05], s: [0.08, 1.5, 0.08] }));
    P.push(part(PRIM.box, BRASS, { p: [sx * (HW - 0.095), F + 1.78, z0 + 0.06], s: [0.02, 1.5, 0.05] }));
  }
  // ön duvarda cam üstü kaplama şeridi
  P.push(part(PRIM.box, MAHOG, { p: [0, F + 2.95, z0 + 0.04], s: [HW * 2, 0.5, 0.05] }));
  // saat: pirinç çerçeveli, krem yüzlü, akrep-yelkovan (cam üstü kaplamada, sağda)
  const cx = 0.75, cy = F + 2.95, cz = z0 + 0.075;
  P.push(part(PRIM.cyl, BRASS, { p: [cx, cy, cz], r: [Math.PI / 2, 0, 0], s: [0.34, 0.03, 0.34] }));
  P.push(part(PRIM.cyl, CREAM_W, { p: [cx, cy, cz + 0.012], r: [Math.PI / 2, 0, 0], s: [0.29, 0.03, 0.29] }));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    P.push(part(PRIM.box, DARK, { p: [cx + Math.sin(a) * 0.12, cy + Math.cos(a) * 0.12, cz + 0.032], r: [0, 0, -a], s: [0.012, i % 3 ? 0.02 : 0.035, 0.006] }));
  }
  P.push(part(PRIM.box, DARK, { p: [cx + 0.02, cy + 0.03, cz + 0.034], r: [0, 0, -0.9], s: [0.012, 0.1, 0.006] }));
  P.push(part(PRIM.box, DARK, { p: [cx - 0.01, cy + 0.04, cz + 0.036], r: [0, 0, 0.5], s: [0.01, 0.14, 0.006] }));
  P.push(part(PRIM.sphere, BRASS, { p: [cx, cy, cz + 0.04], s: 0.02 }));
  // pirinç borular: iki yan duvar boyunca tavan altında + ön köşede dikey boru
  for (const sx of [-1, 1]) {
    const x = sx * (HW - 0.09);
    P.push(part(PRIM.cyl, BRASS, { p: [x, F + 3.0, z0 + 1.8], r: [Math.PI / 2, 0, 0], s: [0.07, 3.2, 0.07] }));
    for (const z of [0.4, 1.4, 2.4, 3.2]) P.push(part(PRIM.cyl, DARK, { p: [x, F + 3.0, z0 + z], r: [Math.PI / 2, 0, 0], s: [0.1, 0.06, 0.1] }));
    P.push(part(PRIM.box, DARK, { p: [x + sx * 0.04, F + 3.0, z0 + 0.4], s: [0.04, 0.16, 0.06] }));
    // iki uçta dirsekle tavana çıkar, tavanda flanşla bağlanır
    for (const ez of [0.2, 3.4]) {
      P.push(part(PRIM.sphere, BRASS, { p: [x, F + 3.0, z0 + ez], s: 0.05 }));
      P.push(part(PRIM.cyl, BRASS, { p: [x, F + (3.0 + H) / 2, z0 + ez], s: [0.07, H - 3.0, 0.07] }));
      P.push(part(PRIM.cyl, DARK, { p: [x, F + H - 0.015, z0 + ez], s: [0.13, 0.03, 0.13] }));
    }
  }
  const vx = HW - 0.1, vz = z0 + 0.2;
  P.push(part(PRIM.cyl, BRASS, { p: [vx, F + 1.9, vz], s: [0.07, 2.2, 0.07] }));
  P.push(part(PRIM.cyl, DARK, { p: [vx, F + 1.06, vz], s: [0.12, 0.06, 0.12] }));
  P.push(part(PRIM.cyl, DARK, { p: [vx, F + 2.98, vz], s: [0.12, 0.06, 0.12] }));
  // vana tekerleri (kırmızı) + gövde
  for (const vy of [1.5, 2.15]) {
    P.push(part(PRIM.cyl, BRASS, { p: [vx - 0.1, F + vy, vz + 0.04], r: [0, 0, Math.PI / 2], s: [0.05, 0.12, 0.05] }));
    P.push(part(PRIM.cyl, 0xc83a2a, { p: [vx - 0.17, F + vy, vz + 0.04], r: [0, 0, Math.PI / 2], s: [0.16, 0.025, 0.16] }));
    P.push(part(PRIM.box, 0xc83a2a, { p: [vx - 0.17, F + vy, vz + 0.04], s: [0.02, 0.16, 0.02] }));
    P.push(part(PRIM.box, 0xc83a2a, { p: [vx - 0.17, F + vy, vz + 0.04], s: [0.02, 0.02, 0.16] }));
  }
  // tavan: ceviz kirişler + pirinç pervaz ve tavan rozeti
  for (const z of [0.5, 1.6, 2.7, 3.8]) {
    P.push(part(PRIM.box, MAHOG, { p: [0, F + H - 0.05, z0 + z], s: [HW * 2, 0.1, 0.14] }));
    P.push(part(PRIM.box, BRASS, { p: [0, F + H - 0.105, z0 + z], s: [HW * 2, 0.012, 0.16] }));
  }
  }
  // makinist koltuğu: pirinç perçinli yastık kenarı ve kırmızı armatür şeridi
  if (!hasModel('makinist_koltugu')) {
  P.push(part(PRIM.box, BRASS, { p: [-0.75, F + 0.78, z0 + 2.3 + 0.285], s: [0.6, 0.025, 0.02] }));
  P.push(part(PRIM.box, BRASS, { p: [-0.75, F + 1.4, z0 + 2.6], s: [0.6, 0.025, 0.02] }));
  }
  // zemin: kırmızı halı şeridi, krem kenarlıklı (z-fighting'e karşı hafif yüksek)
  P.push(part(PRIM.box, CREAM_W, { p: [-0.1, F + 0.008, z0 + 2.3], s: [1.5, 0.012, 3.1] }));
  P.push(part(PRIM.box, RED_C, { p: [-0.1, F + 0.014, z0 + 2.3], s: [1.38, 0.012, 2.98] }));
  P.push(part(PRIM.box, BRASS, { p: [-0.1, F + 0.02, z0 + 2.3], s: [0.9, 0.012, 2.5] }));
  P.push(part(PRIM.box, RED_C, { p: [-0.1, F + 0.026, z0 + 2.3], s: [0.84, 0.012, 2.44] }));
  group.add(kit.mesh(P, { metal: true }));
  // sıcak parlayan parçalar: konsol köşe ışık mücevherleri + tavandan sarkan fener
  const G = [];
  if (!hasConsole) for (const sx of [-1, 1]) G.push(part(PRIM.sphere, 0xffb347, { p: [sx * (HW - 0.12), F + 1.15, z0 + 0.98], s: 0.035 }));
  if (!hasDressing) G.push(part(PRIM.cyl, 0xffd9a0, { p: [0.15, F + 2.88, z0 + 0.9], s: [0.12, 0.16, 0.12] }));
  if (G.length) group.add(kit.glowMesh(G, 1.8));
  if (!hasDressing) group.add(kit.mesh([
    part(PRIM.cyl, BRASS, { p: [0.15, F + 3.09, z0 + 0.9], s: [0.02, 0.2, 0.02] }),
    part(PRIM.cyl, BRASS, { p: [0.15, F + 2.79, z0 + 0.9], s: [0.15, 0.03, 0.15] }),
    part(PRIM.cyl, BRASS, { p: [0.15, F + 2.97, z0 + 0.9], s: [0.14, 0.02, 0.14] }),
  ], { metal: true }));
  // tek sıcak ışık: konsol ve cam üstünü hafif amber aydınlatır
  const warm = new THREE.PointLight(0xffb866, 0.9, 4.5, 1.8);
  warm.position.set(0.15, F + 2.7, z0 + 0.9);
  group.add(warm);
}

/** Basınç göstergesi (ibre) */
function createGauge() {
  const g = new THREE.Group();
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.16, 28), new THREE.MeshBasicMaterial({ color: 0xf8f0dc }));
  const rim = kit.mesh([part(new THREE.TorusGeometry(0.16, 0.025, 8, 28), BRASS, {})], { metal: true });
  const red = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.14, 20, 1, -Math.PI * 0.25, Math.PI * 0.5), new THREE.MeshBasicMaterial({ color: 0xd82a2a }));
  red.position.z = 0.002;
  red.rotation.z = Math.PI * 0.5;
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.13, 0.01), new THREE.MeshBasicMaterial({ color: 0x1a1a1a }));
  needle.geometry.translate(0, 0.055, 0.005);
  g.add(face, rim, red, needle);
  return {
    group: g,
    set(v) {
      needle.rotation.z = Math.PI * 0.75 - v * Math.PI * 1.5;
    },
  };
}

function buildBoiler(car, skin, tex) {
  const group = new THREE.Group();
  const parts = [];
  const len = car.len;
  const windows = [1.6];
  shell(parts, len, skin, { windows });
  endWall(parts, -len / 2, true, skin);
  endWall(parts, len / 2, true, skin);
  // Yerleşim: kazan ve kömür deposu sol duvara yaslı, tahtalar sağ duvarda.
  // Ortada kapıdan kapıya en az ~0.75 m'lik kesintisiz bir koridor kalır.
  const BX = -0.86; // kazan ekseni
  const BR = 0.39; // kazan yarıçapı
  const bz0 = -len / 2 + 0.15; // kazan ön ucu vagon sonu duvarına dayalı (boşluk yok)
  const bz1 = len / 2 - 2.75;
  // Blender modelleri (orijin: vagonun zemin merkezi / nesnenin taban merkezi); yüklenemezse prosedürel yedek
  const addModel = (name, x, z) => {
    const m = bakeModel(name, [new THREE.Matrix4()]);
    if (!m) return false;
    m.position.set(x, F, z);
    group.add(m);
    return true;
  };
  { // çatı üstü baca/dom/valf (dış model; shell bayrağı: uzaktayken de çizilir). Orijin: baca borusunun tavandan çıktığı nokta
    const roofModel = bakeModel('kazan_catisi', [new THREE.Matrix4()]);
    if (roofModel) {
      roofModel.position.set(BX, F, bz0 + 0.6);
      roofModel.userData.shell = true;
      group.add(roofModel);
    }
  }
  addModel('kazan_dairesi_ici', 0, 0); // tavan kirişleri, buhar borusu, zemin plakası, raf
  if (!addModel('kazan', 0, 0)) {
  parts.push(part(new THREE.CylinderGeometry(BR, BR, bz1 - bz0, 22).rotateX(Math.PI / 2), 0xb5702e, { p: [BX, F + 0.95, (bz0 + bz1) / 2] }));
  for (let z = bz0 + 0.4; z < bz1; z += 0.9) parts.push(part(new THREE.TorusGeometry(BR + 0.01, 0.03, 6, 22), BRASS, { p: [BX, F + 0.95, z] }));
  parts.push(part(PRIM.box, DARK, { p: [BX, F + 0.22, (bz0 + bz1) / 2], s: [BR * 2, 0.44, bz1 - bz0] }));
  // baca borusu: kazandan tavana kadar uzanır, tavanda pirinç flanşla dışarı çıkar (buhar dışarı atılıyor gibi)
  parts.push(part(PRIM.cyl, DARK, { p: [BX, F + (1.3 + H) / 2, bz0 + 0.6], s: [0.22, H - 1.3, 0.22] }));
  parts.push(part(PRIM.cyl, BRASS, { p: [BX, F + H - 0.04, bz0 + 0.6], s: [0.34, 0.08, 0.34] }));
  // ateş kutusu (kazanın arka ucu)
  parts.push(part(PRIM.box, DARK, { p: [BX, F + 0.75, bz1 + 0.15], s: [BR * 2, 1.1, 0.3] }));
  }
  // kömür deposu: sol arka köşe, ateş kutusunun hemen arkasında
  const cz = len / 2 - 0.75;
  if (!addModel('komurluk', -0.9, cz)) parts.push(part(PRIM.box, WOOD_D, { p: [-0.9, F + 0.4, cz], s: [0.8, 0.8, 0.9] }));
  // kömür yığını: ayrı mesh (stok azaldıkça küçülür, bitince kaybolur; bkz. TrainInterior.setFuel)
  const lumps = [];
  for (let i = 0; i < 12; i++) lumps.push(part(PRIM.dodeca, 0x1a1a1e, { p: [-0.25 + (i % 4) * 0.16, 0.04 + (i % 3) * 0.05, -0.3 + Math.floor(i / 4) * 0.28], s: 0.17 }));
  const coalPile = kit.mesh(lumps);
  coalPile.position.set(-0.9, F + 0.8, cz);
  // tahta yığını: sağ duvara dayalı
  if (!addModel('tahta_yigini', 1.12, -len / 2 + 2.6)) for (let i = 0; i < 5; i++) parts.push(part(PRIM.box, 0xb08050, { p: [1.12, F + 0.08 + i * 0.07, -len / 2 + 2.6], r: [0, (i % 2) * 0.06, 0], s: [0.24, 0.06, 1.4] }));
  group.add(kit.mesh(parts));
  group.add(coalPile);
  car.blockers.push({ u0: 0, u1: bz1 + len / 2 + 0.32, v0: -1.4, v1: BX + BR + 0.04 }); // kazan + ateş kutusu
  car.blockers.push({ u0: cz + len / 2 - 0.45, u1: cz + len / 2 + 0.45, v0: -1.4, v1: -0.5 }); // kömür
  car.blockers.push({ u0: 1.85, u1: 3.35, v0: 0.98, v1: 1.4 }); // tahtalar (levyenin altında)

  const door = new THREE.Group();
  // kapak menteşeden (sol kenar) açılır: pivot grubunun içinde kapak yarı genişlik kadar kaydırılmış
  const doorMesh = kit.mesh([
    part(PRIM.box, 0x3a3a44, { p: [0.25, 0, 0], s: [0.5, 0.42, 0.06] }),
    part(PRIM.box, BRASS, { p: [0.41, 0, 0.05], s: [0.05, 0.25, 0.05] }), // tutamak
    ...[-0.14, 0.14].map((y) => part(PRIM.box, 0x1a1a1e, { p: [0.0, y, 0.0], s: [0.05, 0.08, 0.08] })), // menteşeler
  ], { metal: true });
  const doorPivot = new THREE.Group();
  doorPivot.position.x = -0.25;
  doorPivot.add(doorMesh);
  const glowFire = kit.glowMesh([part(PRIM.box, 0xff7a2a, { s: [0.42, 0.32, 0.02] })], 3);
  glowFire.position.z = -0.03;
  door.add(glowFire, doorPivot);
  door.position.set(BX, F + 0.75, bz1 + 0.32);
  group.add(door);
  interactable(door, { kind: 'firebox' });
  const coal = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.9), new THREE.MeshBasicMaterial({ visible: false }));
  coal.position.set(-0.9, F + 0.95, cz);
  group.add(coal);
  interactable(coal, { kind: 'coal' });
  const planks = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 1.5), new THREE.MeshBasicMaterial({ visible: false }));
  planks.position.set(1.1, F + 0.3, -len / 2 + 2.6);
  group.add(planks);
  interactable(planks, { kind: 'planks' });
  // LEVYE STANDI: sağ duvarda, tahtaların arkasında iki kancalı askı; sıkışan kapıları açmak için
  const barStand = new THREE.Group();
  barStand.add(kit.mesh([
    part(PRIM.box, WOOD_D, { p: [0, 0, 0], s: [0.03, 0.42, 0.95] }), // duvar tahtası
    ...[-0.3, 0.3].map((dz) => part(PRIM.box, BRASS, { p: [-0.05, -0.02, dz], s: [0.08, 0.03, 0.03] })), // kancalar
    part(PRIM.box, 0xd82a2a, { p: [-0.017, 0.16, 0], s: [0.005, 0.06, 0.3] }), // kırmızı etiket şeridi
  ], { metal: true }));
  const bar = buildCrowbarModel();
  bar.rotation.set(Math.PI / 2, 0, 0); // yatay, kancalara oturur
  bar.position.set(-0.07, 0.0, 0.05);
  const barHit = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.5, 1.0), new THREE.MeshBasicMaterial({ visible: false }));
  barStand.add(bar, barHit);
  barStand.position.set(HW - 0.03, F + 1.25, -len / 2 + 2.6);
  barStand.userData.item = bar;
  barStand.userData.empty = false;
  group.add(barStand);
  interactable(barStand, { kind: 'crowbarStand' });
  // KÜREK STANDI: kömürün karşısında, sağ arka köşede. Kürek standa yaslanır:
  // sapı duvardaki U kelepçeye oturur, kepçesi yerdeki kenarlı tepsinin içinde durur.
  // (stand yereli: -z duvara doğru, duvar yüzeyi z = -0.22; kürek x = 0 düzleminde)
  const stand = new THREE.Group();
  const SY = 0.81; // kürek modelinin yüksekliği: kepçe ucu tepsiye değer
  const lean = -Math.PI / 2 + 0.55;
  const onShaft = (zm) => [SY + Math.sin(-lean) * zm, -Math.cos(lean) * zm]; // model z -> (y, yerel z)
  const [ky, kz] = onShaft(0.05); // sapın kelepçeye oturduğu nokta
  stand.add(kit.mesh([
    // duvar plakası ve kelepçe kolları
    part(PRIM.box, DARK, { p: [0, ky + 0.02, -0.21], s: [0.24, 0.34, 0.02] }),
    ...[-1, 1].map((sx) => part(PRIM.box, BRASS, { p: [sx * 0.055, ky - 0.02, (kz - 0.21) / 2], s: [0.022, 0.022, Math.abs(kz + 0.21)] })),
    part(PRIM.box, BRASS, { p: [0, ky - 0.02, kz + 0.035], s: [0.132, 0.022, 0.022] }), // U kelepçenin önü
    ...[-1, 1].map((sx) => part(PRIM.box, BRASS, { p: [sx * 0.055, ky + 0.03, kz + 0.035], s: [0.022, 0.09, 0.022] })),
    // yer tepsisi (kepçe yatağı)
    part(PRIM.box, DARK, { p: [0, 0.015, 0.4], s: [0.36, 0.03, 0.4] }),
    part(PRIM.box, DARK, { p: [0, 0.05, 0.6], s: [0.36, 0.08, 0.025] }),
    ...[-1, 1].map((sx) => part(PRIM.box, DARK, { p: [sx * 0.18, 0.045, 0.4], s: [0.025, 0.06, 0.4] })),
    part(PRIM.box, BRASS, { p: [0, 0.092, 0.6], s: [0.36, 0.012, 0.03] }),
  ], { metal: true }));
  // standdaki kürek: eldekiyle aynı model; kömürlü ve boş hâlleri
  const shovelOnStand = new THREE.Group();
  const standEmpty = buildShovelModel({ coal: false });
  const standFull = buildShovelModel({ coal: true });
  for (const m of [standEmpty, standFull]) {
    m.rotation.set(lean, Math.PI, 0, 'YXZ'); // sap duvara, kepçe yüzü yukarı-koridora (kömür görünür)
    m.position.set(0, SY, 0);
    shovelOnStand.add(m);
  }
  standFull.visible = false;
  shovelOnStand.userData.empty = standEmpty;
  shovelOnStand.userData.full = standFull;
  stand.add(shovelOnStand);
  stand.position.set(HW - 0.235, F, len / 2 - 0.55); // duvar plakası duvar yüzeyinden 2,5 cm önde (z-fighting olmaz) // kapıdan uzakta: geçerken ayağa takılmaz
  stand.rotation.y = -Math.PI / 2;
  stand.userData.shovel = shovelOnStand;
  // görünmez tıklama kutusu: kürek ve stand kolay hedeflensin
  const standHit = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, 0.85), new THREE.MeshBasicMaterial({ visible: false }));
  standHit.position.set(0, 0.5, 0.2);
  stand.add(standHit);
  group.add(stand);
  interactable(stand, { kind: 'shovelStand' });
  car.blockers.push({ u0: len - 0.8, u1: len - 0.3, v0: HW - 0.76, v1: 1.4 }); // yalnızca kürek ve tepsinin kapladığı yer
  // BİDON STANDI: sağ duvarda, maske kolisi ile su deposu arasında; ahşap raf, bidon rafın üstünde durur
  const bz = 0.4; // vagon yereli z (pencerenin solunda)
  const bucketStand = new THREE.Group();
  bucketStand.add(kit.mesh([
    part(PRIM.box, WOOD_D, { p: [0, 1.02, -0.21], s: [0.46, 0.46, 0.02] }), // duvar plakası
    part(PRIM.box, 0x6a4528, { p: [0, 0.82, -0.03], s: [0.44, 0.035, 0.36] }), // raf
    part(PRIM.box, DARK, { p: [0, 0.855, 0.15], s: [0.44, 0.03, 0.02] }), // ön kenar
    ...[-1, 1].map((sx) => part(PRIM.box, DARK, { p: [sx * 0.2, 0.41, 0.13], s: [0.035, 0.82, 0.035] })), // ön ayaklar
    part(PRIM.box, BRASS, { p: [0, 1.12, -0.198], s: [0.14, 0.09, 0.004] }), // etiket
    part(PRIM.box, 0x4aa8e0, { p: [0, 1.12, -0.194], s: [0.09, 0.06, 0.004] }),
  ], { metal: true }));
  const bucketOnStand = buildBucketModel();
  bucketOnStand.position.set(0, 0.8375, -0.03);
  bucketStand.add(bucketOnStand);
  const bucketHit = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.45), new THREE.MeshBasicMaterial({ visible: false }));
  bucketHit.position.set(0, 0.85, 0);
  bucketStand.add(bucketHit);
  bucketStand.position.set(HW - 0.22, F, bz);
  bucketStand.rotation.y = -Math.PI / 2;
  bucketStand.userData.bucket = bucketOnStand;
  group.add(bucketStand);
  interactable(bucketStand, { kind: 'bucketStand' });
  car.blockers.push({ u0: len / 2 + bz - 0.25, u1: len / 2 + bz + 0.25, v0: HW - 0.45, v1: 1.4 });
  // SU DEPOSU: bidon standının hemen yanında; üstte kapaklı huni, yanda su seviye camı (bkz. TrainInterior.setFuel)
  const tz = -len / 2 + 0.5; // ön duvara yakın, arada az boşluk
  const tank = new THREE.Group();
  tank.add(bakeModel('su_deposu', [new THREE.Matrix4()]) || kit.mesh([
    part(PRIM.cyl, 0x3f6f8f, { p: [0, 0.36, 0], s: [0.54, 0.72, 0.54] }), // gövde
    ...[0.14, 0.58].map((y) => part(new THREE.TorusGeometry(0.275, 0.012, 6, 22), BRASS, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] })), // bantlar
    part(PRIM.cyl, 0x8a8f99, { p: [0, 0.74, 0], s: [0.56, 0.04, 0.56] }), // üst plaka
    part(PRIM.cyl, 0x8a8f99, { p: [0, 0.79, 0], s: [0.09, 0.07, 0.09] }), // huni boynu
    part(PRIM.cone, 0xd9a441, { p: [0, 0.89, 0], r: [Math.PI, 0, 0], s: [0.3, 0.16, 0.3] }), // huni (ağzı yukarı)
    part(PRIM.box, 0x8a8f99, { p: [0, 0.8, -0.2], r: [-1.15, 0, 0], s: [0.2, 0.02, 0.16] }), // yana açık menteşeli kapak
    part(PRIM.box, 0x1a1a1e, { p: [-0.275, 0.38, 0], s: [0.03, 0.56, 0.1] }), // cam yuvası
  ], { metal: true }));
  const tankLevel = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.5, 0.06).translate(0, 0.25, 0),
    new THREE.MeshStandardMaterial({ color: 0x4aa8e0, roughness: 0.2, emissive: 0x1a4a70 }),
  );
  tankLevel.position.set(-0.29, 0.13, 0);
  tank.add(tankLevel);
  const tankHit = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.05, 0.62), new THREE.MeshBasicMaterial({ visible: false }));
  tankHit.position.y = 0.5;
  tank.add(tankHit);
  tank.position.set(HW - 0.3, F, tz);
  group.add(tank);
  interactable(tank, { kind: 'waterTank' });
  car.blockers.push({ u0: len / 2 + tz - 0.3, u1: len / 2 + tz + 0.3, v0: HW - 0.62, v1: 1.4 });
  const gauge = createGauge();
  gauge.group.position.set(BX + BR + 0.02, F + 1.45, bz1 - 0.4);
  gauge.group.rotation.y = Math.PI / 2;
  gauge.group.scale.setScalar(1.6);
  group.add(gauge.group);
  // su seviye göstergesi: basınç göstergesinin yanında, mavi kadran (dolu = ibre sağda)
  const waterGauge = createGauge();
  waterGauge.group.children[0].material.color.setHex(0xcfe6f2);
  waterGauge.group.children[2].visible = false;
  waterGauge.group.position.set(BX + BR + 0.02, F + 1.45, bz1 - 1.05);
  waterGauge.group.rotation.y = Math.PI / 2;
  waterGauge.group.scale.setScalar(1.6);
  group.add(waterGauge.group);
  signalBoard(group, tex, -len / 2 + 0.08, 1);
  pullCord(group, 0.6, car);
  return { group, panes: glassPanes(group, len, windows, CAR.winW, car), lamps: lamps(group, len), gauges: [gauge], firebox: glowFire, fireDoor: doorPivot, fireMouth: door, waterGauge, waterTank: { level: tankLevel }, coalPile, seats: [] };
}

function buildPassenger(car, skin, tex) {
  const group = new THREE.Group();
  const parts = [];
  const len = car.len;
  const windows = windowsFor(len, 2.1, 1.2);
  shell(parts, len, skin, { windows });
  endWall(parts, -len / 2, true, skin);
  endWall(parts, len / 2, true, skin);
  const seats = [];
  // her pencerenin önünde karşılıklı koltuk çiftleri — duvara yaslı, ortada geniş koridor
  const SXc = HW - 0.42; // koltuk merkezi
  const SW = 0.72; // koltuk genişliği
  const inner = SXc - SW / 2; // koltuğun koridora bakan kenarı
  // Blender modelleri varsa kopyalar materyal başına tek mesh'te toplanır
  const seatM = hasModel('koltuk') ? [] : null;
  const tableM = hasModel('pencere_masasi') ? [] : null;
  const rackM = hasModel('bagaj_rafi') ? [] : null;
  for (const wz of windows) {
    for (const side of [-1, 1]) {
      for (const dz of [-0.5, 0.5]) {
        const zc = wz + dz;
        const back = dz < 0 ? -1 : 1;
        if (seatM) {
          seatM.push(placeAt(side * SXc, F, zc, back > 0 ? 0 : Math.PI)); // modelin arkalığı +z'de
        } else {
          parts.push(part(PRIM.box, SEAT, { p: [side * SXc, F + 0.45, zc], s: [SW, 0.14, 0.5] }));
          parts.push(part(PRIM.box, SEAT, { p: [side * SXc, F + 0.85, zc + back * 0.25], s: [SW, 0.7, 0.1] }));
          parts.push(part(PRIM.box, WOOD_D, { p: [side * SXc, F + 0.2, zc], s: [SW - 0.1, 0.4, 0.4] }));
        }
        seats.push({ x: side * SXc, z: zc, facing: back > 0 ? Math.PI : 0, side, npc: null, car }); // arkalığa sırtını verir (figür +z'ye bakar)
        // oyuncu boş koltuğa oturabilsin: minderin üstünde görünmez tıklama kutusu
        const seatHit = new THREE.Mesh(new THREE.BoxGeometry(SW - 0.1, 0.4, 0.45), new THREE.MeshBasicMaterial({ visible: false }));
        seatHit.position.set(side * SXc, F + 0.7, zc);
        group.add(seatHit);
        interactable(seatHit, { kind: 'passengerSeat', seat: seats[seats.length - 1] });
      }
      // pencere masası ve bagaj rafı (modellerde duvar +x tarafında; sol duvar için 180° döner)
      const rot = side > 0 ? 0 : Math.PI;
      if (tableM) tableM.push(placeAt(side * (HW - 0.16), F + 0.77, wz, rot));
      else parts.push(part(PRIM.box, WOOD, { p: [side * (HW - 0.18), F + 0.75, wz], s: [0.32, 0.04, 0.4] }));
      if (rackM) rackM.push(placeAt(side * (HW - 0.225), F + 2.565, wz, rot));
      else parts.push(part(PRIM.box, BRASS, { p: [side * (HW - 0.25), F + 2.55, wz], s: [0.45, 0.03, 1.7] }));
    }
    car.blockers.push({ u0: wz + len / 2 - 0.8, u1: wz + len / 2 + 0.8, v0: inner - 0.02, v1: HW + 0.1 });
    car.blockers.push({ u0: wz + len / 2 - 0.8, u1: wz + len / 2 + 0.8, v0: -HW - 0.1, v1: -inner + 0.02 });
  }
  group.add(kit.mesh(parts));
  for (const [name, mats] of [['koltuk', seatM], ['pencere_masasi', tableM], ['bagaj_rafi', rackM]]) {
    const baked = mats && bakeModel(name, mats);
    if (baked) group.add(baked);
  }
  signalBoard(group, tex, -len / 2 + 0.08, 1);
  extinguisher(group, HW - 0.12, -len / 2 + 0.45, car);
  pullCord(group, 0, car);
  const racks = windows.flatMap((wz) => [-1, 1].map((side) => ({ x: side * (HW - 0.3), y: F + 2.67, z: wz, used: false, car })));
  return { group, panes: glassPanes(group, len, windows, CAR.winW, car), lamps: lamps(group, len), seats, racks };
}

/**
 * Tava: koyu demir gövde, ahşap sap (+x yönünde). blobs: ocaktaki tavada pişen malzemeleri gösteren 3 yuvarlak parça
 * (userData.blobs), renkleri/görünürlüğü InteriorGame ayarlar.
 */
export function buildPanModel({ blobs = false } = {}) {
  const g = new THREE.Group();
  g.add(
    kit.mesh(
      [
        part(PRIM.cyl, 0x2c2c32, { p: [0, 0.025, 0], s: [0.32, 0.05, 0.32] }),
        part(PRIM.cyl, 0x4a4a54, { p: [0, 0.05, 0], s: [0.325, 0.008, 0.325] }), // kenar
        part(PRIM.cyl, 0x121216, { p: [0, 0.048, 0], s: [0.28, 0.006, 0.28] }), // iç yüzey
        part(PRIM.box, 0x3a3a42, { p: [0.2, 0.04, 0], s: [0.1, 0.014, 0.035] }),
        part(PRIM.box, 0x7a4a24, { p: [0.31, 0.04, 0], s: [0.15, 0.03, 0.045] }),
      ],
      { metal: true },
    ),
  );
  if (blobs) {
    g.userData.blobs = [];
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }));
      const a = (i / 3) * Math.PI * 2 + 0.5;
      b.scale.set(0.11, 0.05, 0.11);
      b.position.set(Math.cos(a) * 0.07, 0.065, Math.sin(a) * 0.07);
      b.visible = false;
      g.add(b);
      g.userData.blobs.push(b);
    }
  }
  return g;
}

/** Malzeme dolabındaki / eldeki malzeme modeli (kap şekli + renk; tabanı y=0'da) */
export function buildIngredientModel(ing) {
  const c = ing.color;
  const dark = new THREE.Color(c).multiplyScalar(0.55).getHex();
  const parts = [];
  switch (ing.shape) {
    case 'jar':
      parts.push(part(PRIM.cyl, c, { p: [0, 0.075, 0], s: [0.12, 0.15, 0.12] }));
      parts.push(part(PRIM.cyl, 0xf4ecd8, { p: [0, 0.075, 0], s: [0.124, 0.05, 0.124] })); // etiket
      parts.push(part(PRIM.cyl, BRASS, { p: [0, 0.165, 0], s: [0.13, 0.03, 0.13] })); // kapak
      break;
    case 'bottle':
      parts.push(part(PRIM.cyl, c, { p: [0, 0.1, 0], s: [0.09, 0.2, 0.09] }));
      parts.push(part(PRIM.cyl, c, { p: [0, 0.235, 0], s: [0.04, 0.07, 0.04] }));
      parts.push(part(PRIM.cyl, 0xf4ecd8, { p: [0, 0.09, 0], s: [0.094, 0.06, 0.094] })); // etiket
      parts.push(part(PRIM.cyl, 0x8a5a30, { p: [0, 0.285, 0], s: [0.05, 0.035, 0.05] })); // mantar tıpa
      break;
    case 'sack':
      parts.push(part(PRIM.sphere, c, { p: [0, 0.09, 0], s: [0.17, 0.18, 0.14] }));
      parts.push(part(PRIM.cyl, c, { p: [0, 0.2, 0], s: [0.07, 0.07, 0.07] }));
      parts.push(part(PRIM.cyl, dark, { p: [0, 0.17, 0], s: [0.085, 0.015, 0.085] })); // bağ
      break;
    case 'box':
      parts.push(part(PRIM.box, c, { p: [0, 0.06, 0], s: [0.16, 0.12, 0.11] }));
      parts.push(part(PRIM.box, dark, { p: [0, 0.125, 0], s: [0.165, 0.02, 0.115] })); // kapak
      parts.push(part(PRIM.box, 0xf4ecd8, { p: [0, 0.06, 0.056], s: [0.09, 0.06, 0.004] })); // etiket
      break;
    default: // basket
      parts.push(part(PRIM.cyl, 0x9a6a38, { p: [0, 0.04, 0], s: [0.17, 0.08, 0.17] }));
      parts.push(part(PRIM.sphere, c, { p: [0, 0.1, 0], s: [0.14, 0.09, 0.14] }));
      parts.push(part(PRIM.sphere, c, { p: [0.04, 0.14, 0.02], s: 0.06 }));
      parts.push(part(PRIM.sphere, dark, { p: [-0.04, 0.13, -0.03], s: 0.05 }));
  }
  return kit.mesh(parts);
}

/**
 * Yemekli vagon: sağ duvarda 3 masa (her biri 2 koltuk), solda ön uçta mutfak (ocak + altında tava dolabı, tarif notu, malzeme dolabı),
 * ön duvarda sipariş panosu. Ortada ≥ 1,6 m'lik kesintisiz koridor kalır.
 * Masa koltukları view.diningSeats'tedir: sıradan yolcular buraya yerleşmez, yalnızca yemek siparişi verenler oturur.
 */
export const DINING_TABLE_Z = [-2.4, 0, 2.4];
function buildDining(car, skin, tex) {
  const group = new THREE.Group();
  const parts = [];
  const len = car.len;
  const windows = DINING_TABLE_Z;
  shell(parts, len, skin, { windows });
  endWall(parts, -len / 2, true, skin);
  endWall(parts, len / 2, true, skin);
  const SXc = HW - 0.42;
  const SW = 0.72;
  const inner = SXc - SW / 2;
  const tables = [];
  const diningSeats = [];
  // Blender modelleri (orijin: zemin); yüklenemezse prosedürel yedek
  const addDM = (name, x, z) => {
    const m = bakeModel(name, [new THREE.Matrix4()]);
    if (!m) return false;
    m.position.set(x, F, z);
    group.add(m);
    return true;
  };
  const tableM = hasModel('yemek_takimi') ? [] : null; // masa + iki karşılıklı koltuk (modelde koltuk sırtları dışa)
  DINING_TABLE_Z.forEach((tz, i) => {
    const pair = [];
    for (const dz of [-0.6, 0.6]) {
      const zc = tz + dz;
      const back = dz < 0 ? -1 : 1;
      if (!tableM) {
        parts.push(part(PRIM.box, SEAT, { p: [SXc, F + 0.45, zc], s: [SW, 0.14, 0.5] }));
        parts.push(part(PRIM.box, SEAT, { p: [SXc, F + 0.85, zc + back * 0.25], s: [SW, 0.7, 0.1] }));
        parts.push(part(PRIM.box, WOOD_D, { p: [SXc, F + 0.2, zc], s: [SW - 0.1, 0.4, 0.4] }));
      }
      const seat = { x: SXc, z: zc, facing: back > 0 ? Math.PI : 0, side: 1, npc: null, car, table: i, dining: true };
      pair.push(seat);
      diningSeats.push(seat);
      // oyuncu masa koltuğuna da oturabilsin (yolcu koltuklarıyla aynı tıklama kutusu)
      const seatHit = new THREE.Mesh(new THREE.BoxGeometry(SW - 0.1, 0.4, 0.45), new THREE.MeshBasicMaterial({ visible: false }));
      seatHit.position.set(SXc, F + 0.7, zc);
      group.add(seatHit);
      interactable(seatHit, { kind: 'passengerSeat', seat });
    }
    // masa: ayaklı, örtülü
    if (tableM) {
      tableM.push(placeAt(SXc, F, tz));
    } else {
      parts.push(part(PRIM.box, CREAM, { p: [SXc, F + 0.735, tz], s: [SW, 0.02, 0.62] }));
      parts.push(part(PRIM.box, WOOD, { p: [SXc, F + 0.7, tz], s: [SW, 0.05, 0.7] }));
      parts.push(part(PRIM.cyl, DARK, { p: [SXc, F + 0.35, tz], s: [0.08, 0.7, 0.08] }));
      parts.push(part(PRIM.cyl, BRASS, { p: [SXc, F + 0.775, tz - 0.12], s: [0.04, 0.05, 0.04] })); // tuzluk
    }
    car.blockers.push({ u0: tz + len / 2 - 0.95, u1: tz + len / 2 + 0.95, v0: inner - 0.02, v1: HW + 0.1 });
    tables.push({ index: i, z: tz, x: SXc, seats: pair, car });
  });

  const bakedTables = tableM && bakeModel('yemek_takimi', tableM);
  if (bakedTables) group.add(bakedTables);
  addDM('yemekli_ici', 0, 0); // duvar apliği, perdeler, tavan kirişleri

  // MUTFAK (sol duvar, ön uç): altında kanatlı dolap olan ocak tezgâhı, duvarda tarif notu, yanında malzeme dolabı
  // Gövdeler Blender modelleridir (ön yüzler kanatlar için açık; kanatlar, tava, ocak gözü, not aşağıda kodda); yüklenemezse prosedürel yedek.
  const KX = -HW + 0.35;
  const stoveZ = -len / 2 + 0.95;
  const STEEL = 0xb8bcc4;
  const noteZ = stoveZ + 0.69;
  const cupZ = stoveZ + 1.5;
  const SHELF_Y = [0.07, 0.52, 0.97, 1.42];
  const buffetZ = len / 2 - 1.8;
  if (!addDM('ocak_tezgahi', KX, stoveZ)) {
    // ocak tezgâhı: önü açık gövde (içi tava dolabı)
    parts.push(part(PRIM.box, WOOD_D, { p: [KX, F + 0.03, stoveZ], s: [0.7, 0.06, 1.3] })); // taban
    parts.push(part(PRIM.box, WOOD_D, { p: [KX - 0.33, F + 0.45, stoveZ], s: [0.04, 0.9, 1.3] })); // arka
    for (const sz of [-1, 1]) parts.push(part(PRIM.box, WOOD, { p: [KX, F + 0.45, stoveZ + sz * 0.63], s: [0.7, 0.9, 0.04] })); // yanlar
    parts.push(part(PRIM.box, WOOD_D, { p: [KX, F + 0.88, stoveZ], s: [0.7, 0.04, 1.3] })); // iç tavan
    parts.push(part(PRIM.box, STEEL, { p: [KX, F + 0.92, stoveZ], s: [0.74, 0.04, 1.34] })); // tezgâh üstü
    // ocakla malzeme dolabı arası: tarif notunun asılı olduğu duvar önünde kısa tezgâh
    parts.push(part(PRIM.box, WOOD_D, { p: [KX, F + 0.45, stoveZ + 0.825], s: [0.7, 0.9, 0.36] }));
    parts.push(part(PRIM.box, STEEL, { p: [KX, F + 0.92, stoveZ + 0.825], s: [0.74, 0.04, 0.38] }));
    parts.push(part(PRIM.cyl, DARK, { p: [KX - 0.1, F + 2.2, stoveZ], s: [0.2, 2.0, 0.2] })); // baca
  }

  // MALZEME DOLABI: boy dolabı, 4 raf, iki kanatlı ahşap kapak
  if (!addDM('kiler_dolabi', KX, cupZ)) {
    parts.push(part(PRIM.box, WOOD_D, { p: [KX - 0.33, F + 0.95, cupZ], s: [0.04, 1.9, 1.0] })); // arka
    for (const sz of [-1, 1]) parts.push(part(PRIM.box, WOOD, { p: [KX, F + 0.95, cupZ + sz * 0.48], s: [0.7, 1.9, 0.04] })); // yanlar
    parts.push(part(PRIM.box, WOOD, { p: [KX, F + 1.88, cupZ], s: [0.74, 0.05, 1.04] })); // tepe
    for (const y of SHELF_Y) parts.push(part(PRIM.box, WOOD_D, { p: [KX + 0.02, F + y - 0.02, cupZ], s: [0.66, 0.04, 0.92] })); // raflar
  }
  car.blockers.push({ u0: 0.3, u1: cupZ + 0.5 + len / 2 + 0.05, v0: -HW - 0.1, v1: KX + 0.4 });
  // BÜFE TEZGÂHI (sol duvar, arka uç): çay (semaver) ve sandviç tabağı; stok Nuri'den alınır
  const teaZ = buffetZ - 0.32;
  const sandZ = buffetZ + 0.32;
  if (!addDM('bufe_tezgahi', KX, buffetZ)) {
    parts.push(part(PRIM.box, WOOD_D, { p: [KX, F + 0.45, buffetZ], s: [0.7, 0.9, 1.3] }));
    parts.push(part(PRIM.box, WOOD, { p: [KX + 0.352, F + 0.45, buffetZ], s: [0.01, 0.78, 1.2] })); // ön panel
    parts.push(part(PRIM.box, STEEL, { p: [KX, F + 0.92, buffetZ], s: [0.74, 0.04, 1.34] })); // tezgâh üstü
    // semaver: bakır gövde, kapak, musluk
    parts.push(part(PRIM.cyl, 0xb87333, { p: [KX - 0.04, F + 1.1, teaZ], s: [0.24, 0.32, 0.24] }));
    parts.push(part(PRIM.cyl, BRASS, { p: [KX - 0.04, F + 1.29, teaZ], s: [0.16, 0.05, 0.16] }));
    parts.push(part(PRIM.sphere, BRASS, { p: [KX - 0.04, F + 1.34, teaZ], s: 0.05 }));
    parts.push(part(PRIM.box, BRASS, { p: [KX + 0.1, F + 1.02, teaZ], s: [0.08, 0.03, 0.03] }));
    // sandviç tabağı: tabak, iki dilim ekmek arasında marul
    parts.push(part(PRIM.cyl, 0xf4ecd8, { p: [KX, F + 0.955, sandZ], s: [0.4, 0.015, 0.4] }));
    parts.push(part(PRIM.box, 0xe0b070, { p: [KX, F + 0.99, sandZ - 0.07], s: [0.2, 0.04, 0.13] }));
    parts.push(part(PRIM.box, 0x58b848, { p: [KX, F + 1.015, sandZ - 0.07], s: [0.2, 0.015, 0.13] }));
    parts.push(part(PRIM.box, 0xe0b070, { p: [KX, F + 1.04, sandZ - 0.07], s: [0.2, 0.04, 0.13] }));
    parts.push(part(PRIM.box, 0xe0b070, { p: [KX, F + 0.99, sandZ + 0.09], s: [0.2, 0.04, 0.13] }));
    parts.push(part(PRIM.box, 0xe0b070, { p: [KX, F + 1.03, sandZ + 0.09], s: [0.2, 0.04, 0.13] }));
  }
  car.blockers.push({ u0: buffetZ - 0.67 + len / 2, u1: buffetZ + 0.67 + len / 2, v0: -HW - 0.1, v1: KX + 0.4 });
  group.add(kit.mesh(parts));
  for (const [bz, kind] of [[teaZ, 'buffetTea'], [sandZ, 'buffetSandwich']]) {
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.58), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(KX, F + 1.15, bz);
    group.add(hit);
    interactable(hit, { kind, car });
  }

  const hitMat = () => new THREE.MeshBasicMaterial({ visible: false });
  /** Menteşe etrafında dönen tek kanat: dir=+1 kanat menteşeden +z'ye, -1 ise -z'ye uzanır. Açılırken rotation.y = dir·θ */
  const leaf = (w, h, color, inset, dir, pos) => {
    const g = new THREE.Group();
    g.position.set(...pos);
    g.add(
      kit.mesh([
        part(PRIM.box, color, { p: [0, 0, (dir * w) / 2], s: [0.03, h, w] }),
        part(PRIM.box, inset, { p: [0.012, 0, (dir * w) / 2], s: [0.02, h - 0.14, w - 0.14] }),
        part(PRIM.sphere, BRASS, { p: [0.04, 0, dir * (w - 0.07)], s: 0.04 }),
      ]),
    );
    group.add(g);
    return g;
  };
  /** Kapağın arkasındaki boşluk: yalnızca içeriden (BackSide) vurulur, böylece önündeki eşyalar önce seçilir */
  const innerHit = (size, pos) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ visible: false, side: THREE.BackSide }));
    m.position.set(...pos);
    m.visible = false;
    group.add(m);
    return m;
  };

  // ocak altı dolabı: iki kanat, içinde tek tava
  const cabLeaves = [leaf(0.62, 0.78, WOOD, WOOD_D, 1, [KX + 0.355, F + 0.47, stoveZ - 0.63]), leaf(0.62, 0.78, WOOD, WOOD_D, -1, [KX + 0.355, F + 0.47, stoveZ + 0.63])];
  cabLeaves[0].userData.dir = 1;
  cabLeaves[1].userData.dir = -1;
  const cabInner = innerHit([0.66, 0.8, 1.22], [KX + 0.02, F + 0.47, stoveZ]);
  const cabPan = buildPanModel();
  cabPan.position.set(KX - 0.1, F + 0.06, stoveZ);
  cabPan.visible = false;
  group.add(cabPan);
  for (const l of cabLeaves) interactable(l, { kind: 'stoveCabinet', car });
  interactable(cabInner, { kind: 'stoveCabinet', car });
  interactable(cabPan, { kind: 'pan', car });

  // ocak: parıldayan ızgara (ısıyla parlar), üstündeki tava, pişme çubuğu
  const hob = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 22), new THREE.MeshBasicMaterial({ color: 0x2a1410 }));
  hob.position.set(KX, F + 0.95, stoveZ);
  group.add(hob);
  const pan = buildPanModel({ blobs: true });
  pan.position.set(KX - 0.04, F + 0.955, stoveZ);
  pan.visible = false;
  group.add(pan);
  const barCanvas = document.createElement('canvas');
  barCanvas.width = 128;
  barCanvas.height = 24;
  const barTex = new THREE.CanvasTexture(barCanvas);
  barTex.colorSpace = THREE.SRGBColorSpace;
  const bar = new THREE.Sprite(new THREE.SpriteMaterial({ map: barTex, transparent: true, depthWrite: false }));
  bar.scale.set(0.6, 0.11, 1);
  bar.position.set(KX + 0.1, F + 1.45, stoveZ);
  bar.visible = false;
  group.add(bar);
  const stoveHit = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.5, 1.0), hitMat());
  stoveHit.position.set(KX, F + 1.15, stoveZ);
  group.add(stoveHit);
  interactable(stoveHit, { kind: 'stove', car });

  // raptiyeli tarif notu (canvas dokusu; içeriği InteriorGame çizer)
  const noteCanvas = document.createElement('canvas');
  noteCanvas.width = 280;
  noteCanvas.height = 360;
  const noteTex = new THREE.CanvasTexture(noteCanvas);
  noteTex.colorSpace = THREE.SRGBColorSpace;
  const note = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.36), new THREE.MeshBasicMaterial({ map: noteTex }));
  note.position.set(-HW + 0.015, F + 1.55, noteZ);
  note.rotation.y = Math.PI / 2;
  group.add(note);
  const tack = kit.mesh([part(PRIM.sphere, BRASS, { p: [0, 0, 0], s: [0.04, 0.04, 0.025] })]);
  tack.position.set(-HW + 0.03, F + 1.55 + 0.15, noteZ);
  group.add(tack);
  const noteHit = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.3), hitMat());
  noteHit.position.set(-HW + 0.04, F + 1.55, noteZ);
  group.add(noteHit);
  interactable(noteHit, { kind: 'recipeNote', car });

  // malzeme dolabı kapakları, içi ve malzemeleri (INGREDIENTS tablosundan)
  const pantryLeaves = [leaf(0.5, 1.84, WOOD, WOOD_D, 1, [KX + 0.36, F + 0.95, cupZ - 0.5]), leaf(0.5, 1.84, WOOD, WOOD_D, -1, [KX + 0.36, F + 0.95, cupZ + 0.5])];
  pantryLeaves[0].userData.dir = 1;
  pantryLeaves[1].userData.dir = -1;
  for (const l of pantryLeaves) interactable(l, { kind: 'pantryDoor', car });
  const pantryInner = innerHit([0.66, 1.84, 0.92], [KX + 0.02, F + 0.95, cupZ]);
  interactable(pantryInner, { kind: 'pantryShelf', car });
  const items = [];
  for (let sh = 1; sh <= 4; sh++) {
    const list = INGREDIENTS.filter((i) => i.shelf === sh);
    const n = list.length;
    const m = n > 4 ? Math.ceil(n / 2) + (n % 2 === 0 ? 1 : 0) : n; // ön sıradaki sayı
    const span = 0.84;
    const stepF = span / m;
    const front = list.slice(0, m);
    const back = list.slice(m);
    const place = (ing, z, x) => {
      const g = new THREE.Group();
      g.add(buildIngredientModel(ing));
      const hit = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.26, 0.17), hitMat());
      hit.position.y = 0.13;
      g.add(hit);
      g.position.set(x, F + SHELF_Y[sh - 1], z);
      g.rotation.y = ((items.length * 0.7) % 1) * 0.5 - 0.25; // hafif düzensiz dizilim
      g.visible = false;
      group.add(g);
      interactable(g, { kind: 'ingredient', id: ing.id, car });
      items.push({ id: ing.id, obj: g });
    };
    front.forEach((ing, k) => place(ing, cupZ - span / 2 + stepF * (k + 0.5), KX + 0.1));
    // arka sıra: ön sıradaki eşyaların aralarına (görüş ve tıklama için)
    const mids = front.slice(1).map((_, k) => cupZ - span / 2 + stepF * (k + 1));
    back.forEach((ing, j) => place(ing, mids[back.length > 1 ? Math.round((j * (mids.length - 1)) / (back.length - 1)) : Math.floor(mids.length / 2)], KX - 0.15));
  }

  const orderBoard = createSignalTexture();
  signalBoard(group, orderBoard, -len / 2 + 0.08, 1); // sipariş panosu (ön duvar)
  signalBoard(group, tex, len / 2 - 0.08, -1); // makas panosu (arka duvar)
  extinguisher(group, -HW + 0.12, len / 2 - 0.6, car);
  pullCord(group, 1.2, car);
  const kitchen = {
    stove: stoveHit,
    hob,
    pan,
    bar,
    barCanvas,
    barTex,
    x: KX,
    z: stoveZ,
    car,
    note: { canvas: noteCanvas, tex: noteTex, hit: noteHit },
    cab: { open: false, leaves: cabLeaves, inner: cabInner, pan: cabPan },
    pantry: { open: false, leaves: pantryLeaves, inner: pantryInner, items, taken: new Map() },
  };
  return { group, panes: glassPanes(group, len, windows, CAR.winW, car), lamps: lamps(group, len), seats: [], diningSeats, tables, kitchen, orderBoard };
}

function buildObservation(car, skin, tex) {
  const group = new THREE.Group();
  const parts = [];
  const len = car.len;
  const windows = windowsFor(len, 1.7, 1.0);
  shell(parts, len, skin, { windows, winW: 1.58, glassRoof: true });
  endWall(parts, -len / 2, true, skin);
  endWall(parts, len / 2, true, skin);
  // Blender modelleri varsa kanepe, sehpa, masa ve harita sehpası onlardır; yoksa prosedürel yedek çizilir
  const sofaM = hasModel('gozlem_kanepe') ? [] : null;
  const SX = -0.78;
  const SZ = windows.find((w) => w > 1.3 && w < 2.6) ?? 1.7;
  const tripodM = hasModel('gozlem_teleskop_sehpasi') ? [placeAt(SX, F, SZ, 0)] : null;
  const tableM = hasModel('gozlem_masa') ? [placeAt(0.75, F, 1.4, 0)] : null;
  const mapM = hasModel('gozlem_harita_sehpasi') ? [placeAt(0.9, F, -3.7, 0)] : null;
  // yan kanepeler (2 x 2.1 m, sırtı duvarda)
  for (const side of [-1, 1]) {
    if (sofaM) {
      for (const zc of [-1.85, 0.25]) sofaM.push(placeAt(side * 1.0, F, zc, side > 0 ? 0 : Math.PI));
    } else {
      parts.push(part(PRIM.box, 0x2a4a7a, { p: [side * 1.0, F + 0.4, -0.8], s: [0.55, 0.2, 4.2] }));
      parts.push(part(PRIM.box, 0x2a4a7a, { p: [side * 1.22, F + 0.75, -0.8], s: [0.12, 0.6, 4.2] }));
    }
  }
  // teleskop sehpası: sol pencerenin önünde (kanepenin arkasında, cama dönük)
  if (!tripodM) {
    parts.push(part(PRIM.cyl, DARK, { p: [SX, F + 0.55, SZ], s: [0.06, 1.1, 0.06] }));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      parts.push(part(PRIM.cyl, DARK, { p: [SX + Math.cos(a) * 0.2, F + 0.3, SZ + Math.sin(a) * 0.2], r: [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4], s: [0.04, 0.7, 0.04] }));
    }
  }
  // fotoğraf masası
  if (!tableM) {
    parts.push(part(PRIM.cyl, WOOD, { p: [0.75, F + 0.7, 1.4], s: [0.5, 0.05, 0.5] }));
    parts.push(part(PRIM.cyl, WOOD_D, { p: [0.75, F + 0.35, 1.4], s: [0.08, 0.7, 0.08] }));
  }
  group.add(kit.mesh(parts));
  for (const [name, mats] of [['gozlem_kanepe', sofaM], ['gozlem_teleskop_sehpasi', tripodM], ['gozlem_masa', tableM], ['gozlem_harita_sehpasi', mapM]]) {
    const baked = mats && bakeModel(name, mats);
    if (baked) group.add(baked);
  }
  if (mapM) car.blockers.push({ u0: 0.3, u1: 1.3, v0: 0.56, v1: 1.3 });
  car.blockers.push({ u0: len / 2 - 0.8 - 2.1 + len / 2 - len / 2, u1: len / 2 - 0.8 + 2.1, v0: 0.72, v1: 1.4 });
  car.blockers.push({ u0: len / 2 - 0.8 - 2.1, u1: len / 2 - 0.8 + 2.1, v0: -1.4, v1: -0.72 });
  car.blockers.push({ u0: SZ + len / 2 - 0.3, u1: SZ + len / 2 + 0.3, v0: -1.4, v1: SX + 0.28 }); // teleskop
  car.blockers.push({ u0: len / 2 + 1.1, u1: len / 2 + 1.7, v0: 0.45, v1: 1.05 });
  // cam tavan
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, len), glass());
  roof.rotation.x = Math.PI / 2;
  roof.position.y = F + H + 0.4;
  group.add(roof);
  // teleskop (etkileşimli tüp): model varsa gövdesi Blender modeli; tıklama için görünmez kutu
  const scopeBaked = bakeModel('gozlem_teleskop', [new THREE.Matrix4()]);
  let scope;
  if (scopeBaked) {
    scope = new THREE.Group();
    const scopeHit = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 1.05), new THREE.MeshBasicMaterial({ visible: false }));
    scope.add(scopeBaked, scopeHit);
  } else {
    scope = kit.mesh([part(PRIM.cyl, BRASS, { p: [0, 0, 0], r: [Math.PI / 2, 0, 0], s: [0.09, 0.9, 0.09] }), part(PRIM.cyl, DARK, { p: [0, 0, -0.45], r: [Math.PI / 2, 0, 0], s: [0.13, 0.12, 0.13] })], { metal: true });
  }
  // objektif (-z ucu) pencereye (-x) dönük, hafif aşağı eğik
  scope.position.set(SX, F + 1.2, SZ);
  scope.rotation.set(-0.15, Math.PI / 2, 0, 'YXZ');
  group.add(scope);
  interactable(scope, { kind: 'telescope', scope });
  // fotoğraf makinesi
  // fotoğraf makinesi masada durur; masa (görünmez kutu) her zaman hedeflenebilir: alınır ve geri konur
  const camSpot = new THREE.Group();
  const cam = makeCameraModel();
  cam.position.y = 0.07;
  const camHit = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 0.6), new THREE.MeshBasicMaterial({ visible: false }));
  camHit.position.y = 0.05;
  camSpot.add(cam, camHit);
  camSpot.position.set(0.75, F + 0.75, 1.4);
  camSpot.userData.item = cam;
  group.add(camSpot);
  interactable(camSpot, { kind: 'cameraPickup', home: cam });
  signalBoard(group, tex, -len / 2 + 0.08, 1);
  extinguisher(group, -HW + 0.12, len / 2 - 0.5, car);
  return { group, panes: glassPanes(group, len, windows, 1.58, car), lamps: lamps(group, len), seats: [], scope, cameraModel: cam };
}

export function makeCameraModel() {
  return kit.mesh([part(PRIM.box, 0x2a2a30, { s: [0.24, 0.15, 0.1] }), part(PRIM.cyl, 0x1a1a1e, { p: [0, 0, -0.08], r: [Math.PI / 2, 0, 0], s: [0.1, 0.1, 0.1] }), part(PRIM.box, BRASS, { p: [-0.07, 0.09, 0], s: [0.05, 0.03, 0.05] })], { metal: true });
}

function buildCollection(car, skin, tex, ctx) {
  const group = new THREE.Group();
  const parts = [];
  const len = car.len;
  const windows = windowsFor(len, 2.4, 1.6);
  shell(parts, len, skin, { windows });
  endWall(parts, -len / 2, true, skin);
  // Son vagonsa arkası seyir camı; arkasına vagon eklendiyse kapılı uç duvar
  const rearDoor = !!car.rearDoor;
  endWall(parts, len / 2, rearDoor, skin, !rearDoor);
  const tx = rearDoor ? 0.62 : 0; // kapı varsa gramofon masası yana çekilir, koridor açık kalır
  const tw = rearDoor ? 0.55 : 0.9;
  // Blender modelleri varsa vitrinler, aplikler, çerçeveler, etiketler ve gramofon masası onlardır; yoksa prosedürel yedek
  const vitrinN = Math.max(1, Math.round((len - 1.2) / 3.4));
  const vitrinM = hasModel('koleksiyon_vitrin') ? [] : null;
  const labelM = hasModel('koleksiyon_etiket') ? [] : null;
  const sconceM = hasModel('koleksiyon_aplik') ? [] : null;
  const frameM = hasModel('koleksiyon_cerceve') ? [] : null;
  const gramTableM = hasModel('koleksiyon_gramofon_masasi') ? [placeAt(tx, F, len / 2 - 1.4, 0).multiply(new THREE.Matrix4().makeScale(tw / 0.9, 1, 1))] : null;
  for (const side of [-1, 1]) {
    const rot = side > 0 ? 0 : Math.PI; // modellerde duvar +x tarafındadır
    if (vitrinM) {
      for (let k = 0; k < vitrinN; k++) vitrinM.push(placeAt(side * 1.12, F, (k - (vitrinN - 1) / 2) * 3.4, rot));
    } else {
      for (const y of [0.55, 1.15]) parts.push(part(PRIM.box, WOOD, { p: [side * 1.12, F + y, 0], s: [0.32, 0.05, len - 1.2] }));
    }
    // aplikler pencere aralarındaki duvar sütunlarında; çerçeveler pencerelerin üstünde
    if (sconceM) for (const z of [windows[0] - 1.2, ...windows.map((w) => w + 1.2)]) sconceM.push(placeAt(side * HW, F + 1.9, z, rot));
    if (frameM) for (const w of windows) frameM.push(placeAt(side * HW, F + 2.78, w, rot));
  }
  // gramofon masası
  if (!gramTableM) parts.push(part(PRIM.box, WOOD_D, { p: [tx, F + 0.4, len / 2 - 1.4], s: [tw, 0.8, 0.7] }));
  group.add(kit.mesh(parts));
  car.blockers.push({ u0: 0.6, u1: len - 0.6, v0: 0.95, v1: 1.4 });
  car.blockers.push({ u0: 0.6, u1: len - 0.6, v0: -1.4, v1: -0.95 });
  car.blockers.push({ u0: len - 1.75, u1: len - 1.05, v0: tx - tw / 2, v1: tx + tw / 2 });
  // arka cam (yalnızca son vagonken)
  if (!rearDoor) {
    const rear = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, 1.5), glass());
    rear.position.set(0, F + 1.75, len / 2 + 0.02);
    group.add(rear);
  }
  // gramofon (etkileşimli): model varsa gövdesi Blender modeli (boru ağzı odaya, -z'ye bakar); tıklama için görünmez kutu
  const gramBaked = bakeModel('koleksiyon_gramofon', [placeAt(0, 0, 0, Math.PI)]);
  let gram;
  if (gramBaked) {
    gram = new THREE.Group();
    const gramHit = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.6), new THREE.MeshBasicMaterial({ visible: false }));
    gramHit.position.y = 0.3;
    gram.add(gramBaked, gramHit);
  } else {
    gram = kit.mesh([
      part(PRIM.box, WOOD, { p: [0, 0.08, 0], s: [0.4, 0.16, 0.4] }),
      part(PRIM.cyl, 0x1a1a1a, { p: [0, 0.17, 0], s: [0.34, 0.02, 0.34] }),
      part(PRIM.cyl, BRASS, { p: [0.12, 0.35, 0.1], s: [0.03, 0.4, 0.03] }),
      part(PRIM.cone, BRASS, { p: [0.12, 0.68, 0.0], r: [-1.1, 0, 0], s: [0.38, 0.45, 0.38] }),
    ], { metal: true });
  }
  gram.position.set(tx, F + 0.8, len / 2 - 1.4);
  group.add(gram);
  interactable(gram, { kind: 'gramophone' });
  // tren maketleri (kilidi açılmış kaplamalar) — sol raf
  const unlocked = ctx.unlockedTrains || ['brass'];
  const skins = Object.values(TRAIN_SKINS);
  skins.forEach((s, i) => {
    const owned = unlocked.includes(s.id);
    const m = kit.mesh([part(PRIM.box, owned ? s.body : 0x444444, { p: [0, 0.07, 0], s: [0.1, 0.1, 0.36] }), part(PRIM.cyl, owned ? s.trim : 0x555555, { p: [0, 0.17, -0.1], s: [0.03, 0.1, 0.03] }), part(PRIM.box, owned ? s.glow : 0x333333, { p: [0, 0.06, -0.19], s: [0.06, 0.04, 0.02] })], { metal: owned });
    m.position.set(-1.12, F + 0.6, -len / 2 + 1.2 + i * 0.95);
    group.add(m);
  });
  // başarım kupaları — sağ raf
  const n = Math.min(16, ctx.achievements || 0);
  for (let i = 0; i < 16; i++) {
    const got = i < n;
    const m = got
      ? kit.glowMesh([part(PRIM.cyl, 0xffd36b, { p: [0, 0.12, 0], s: [0.1, 0.06, 0.1] }), part(PRIM.cone, 0xffd36b, { p: [0, 0.2, 0], r: [Math.PI, 0, 0], s: [0.14, 0.14, 0.14] })], 1.3)
      : kit.mesh([part(PRIM.cyl, 0x555560, { p: [0, 0.06, 0], s: [0.08, 0.12, 0.08] })]);
    m.position.set(1.12, F + (i < 8 ? 0.6 : 1.2), -len / 2 + 1.0 + (i % 8) * 0.75);
    group.add(m);
  }
  // etiket plakaları: maketlerin ve kupaların önünde raf üzerinde
  if (labelM) {
    skins.forEach((_, i) => labelM.push(placeAt(-1.02, F + 0.6, -len / 2 + 1.2 + i * 0.95, Math.PI)));
    for (let i = 0; i < 16; i++) labelM.push(placeAt(1.02, F + (i < 8 ? 0.6 : 1.2), -len / 2 + 1.0 + (i % 8) * 0.75, 0));
  }
  for (const [name, mats] of [['koleksiyon_vitrin', vitrinM], ['koleksiyon_etiket', labelM], ['koleksiyon_aplik', sconceM], ['koleksiyon_cerceve', frameM], ['koleksiyon_gramofon_masasi', gramTableM]]) {
    const baked = mats && bakeModel(name, mats);
    if (baked) group.add(baked);
  }
  // vitrin camı (ince, yarı saydam): raf önünde, alt dolap üstünden korkuluğa kadar
  if (vitrinM) {
    for (const side of [-1, 1]) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(vitrinN * 3.4 - 0.1, 0.88), glass());
      pane.rotation.y = Math.PI / 2;
      pane.position.set(side * 0.968, F + 1.04, 0);
      group.add(pane);
    }
  }
  signalBoard(group, tex, -len / 2 + 0.08, 1);
  extinguisher(group, -HW + 0.12, -len / 2 + 0.5, car);
  pullCord(group, -1, car);
  return { group, panes: glassPanes(group, len, windows, CAR.winW, car), lamps: lamps(group, len), seats: [] };
}

/** Körük: vagonun arka ucundan sonrakinin önüne — yanlarda dışa açılan camlı peron kapıları bulunur */
export function buildBellows(len) {
  const g = CAR.gap;
  const z = len / 2 + g / 2;
  const group = new THREE.Group();
  const dh = CAR.doorHalf;
  const sideX = dh + 0.04; // vagon geçiş yan hizası

  // Sabit çerçeve: tavan, zemin ve köşe dikmeleri (kapı kanatlarıyla çakışmayan konumlarda)
  const frameParts = [
    part(PRIM.box, 0x2a2228, { p: [0, F + 2.22, z], s: [dh * 2 + 0.16, 0.08, g + 0.1] }),
    part(PRIM.box, 0x4a3a30, { p: [0, F - 0.06, z], s: [dh * 2 + 0.16, 0.08, g + 0.1] }),
  ];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      frameParts.push(part(PRIM.box, 0x3a241c, { p: [sx * sideX, F + 1.1, z + sz * (g / 2 - 0.06)], s: [0.07, 2.2, 0.07] }));
    }
    frameParts.push(part(PRIM.box, BRASS, { p: [sx * sideX, F + 2.18, z], s: [0.08, 0.04, g - 0.04] }));
    frameParts.push(part(PRIM.box, BRASS, { p: [sx * sideX, F + 0.02, z], s: [0.08, 0.04, g - 0.04] }));
  }
  const bellowsModel = bakeModel('koruk_govde', [new THREE.Matrix4()], { distances: [12, 26] });
  if (bellowsModel) {
    // Blender körük gövdesi (akordeon kubbe, önlük, kıvrımlı dikmeler); model boşluğun ortasında durur.
    bellowsModel.position.set(0, 0, z);
    group.add(bellowsModel);
  } else {
    group.add(kit.mesh(frameParts));
  }

  // Sağ ve sol yanlara dışa açılan çift kanatlı camlı kapılar (duvarlara çarpmaz, titreme yapmaz)
  const leafW = g / 2 - 0.11; // tek kanat genişliği (~0.54 m)
  const y0 = F + 0.05;
  const y1 = F + 2.15;
  const gy0 = F + 0.85;
  const gy1 = F + 1.98;
  const sideDoors = [];

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      // Menteşe pivotu: direğin hemen iç kenarı (kapalıyken merkeze doğru uzanır)
      const hingeZ = z + sz * leafW;
      const pivot = new THREE.Group();
      pivot.position.set(sx * sideX, 0, hingeZ);

      // Kanat menteşeden merkeze (-sz) yönünde uzanır
      const dir = -sz;
      const cz = dir * (leafW / 2);
      const leaf = kit.mesh([
        part(PRIM.box, 0x5a2420, { p: [0, (y0 + gy0) / 2, cz], s: [0.045, gy0 - y0, leafW] }),
        part(PRIM.box, 0x5a2420, { p: [0, (gy1 + y1) / 2, cz], s: [0.045, y1 - gy1, leafW] }),
        part(PRIM.box, 0x5a2420, { p: [0, (gy0 + gy1) / 2, dir * 0.04], s: [0.045, gy1 - gy0, 0.08] }),
        part(PRIM.box, 0x5a2420, { p: [0, (gy0 + gy1) / 2, dir * (leafW - 0.04)], s: [0.045, gy1 - gy0, 0.08] }),
        part(PRIM.box, BRASS, { p: [0, y0 + 0.04, cz], s: [0.06, 0.06, leafW] }),
        part(PRIM.box, BRASS, { p: [0, gy0, cz], s: [0.06, 0.03, leafW] }),
        part(PRIM.box, BRASS, { p: [0, F + 0.65, dir * (leafW - 0.06)], s: [0.09, 0.24, 0.03] }),
      ]);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(leafW - 0.16, gy1 - gy0), glass());
      pane.rotation.y = Math.PI / 2;
      pane.position.set(0, (gy0 + gy1) / 2, cz);
      leaf.add(pane);
      pivot.add(leaf);
      group.add(pivot);
      sideDoors.push({ pivot, sx, sz });
    }
  }

  group.userData.open = 0;
  group.userData.setSideDoors = (o) => {
    group.userData.open = o;
    for (const d of sideDoors) d.pivot.rotation.y = d.sx * d.sz * (-o * 1.45);
  };
  return group;
}

export { buildBoiler };

/** Vagonlar arası çift kanatlı kayar kapı (vagonun arka kapı boşluğunda).
 *  set(open01) kanatları iki yana, duvarın içine kaydırır. */
export function buildSlidingDoor(len) {
  const dh = CAR.doorHalf;
  const g = new THREE.Group();
  const leaves = [];
  for (const s of [-1, 1]) {
    // çerçeve: alt panel, üst kuşak, iki dikme; ortası cam (arka vagon görünür)
    const cx = s * dh / 2;
    const gy0 = F + 0.85;
    const gy1 = F + 2.0;
    const leaf = kit.mesh([
      part(PRIM.box, 0x5a2420, { p: [cx, (F + gy0) / 2, 0], s: [dh, gy0 - F, 0.05] }),
      part(PRIM.box, 0x5a2420, { p: [cx, (gy1 + F + 2.15) / 2, 0], s: [dh, F + 2.15 - gy1, 0.05] }),
      part(PRIM.box, 0x5a2420, { p: [s * 0.04, (gy0 + gy1) / 2, 0], s: [0.08, gy1 - gy0, 0.05] }),
      part(PRIM.box, 0x5a2420, { p: [s * (dh - 0.04), (gy0 + gy1) / 2, 0], s: [0.08, gy1 - gy0, 0.05] }),
      part(PRIM.box, BRASS, { p: [cx, F + 0.06, 0], s: [dh, 0.1, 0.07] }),
      part(PRIM.box, BRASS, { p: [cx, gy0, 0], s: [dh, 0.03, 0.07] }),
      part(PRIM.box, BRASS, { p: [s * 0.06, F + 0.65, 0], s: [0.03, 0.3, 0.1] }),
    ]);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(dh - 0.16, gy1 - gy0), glass());
    pane.position.set(cx, (gy0 + gy1) / 2, 0);
    leaf.add(pane);
    g.add(leaf);
    leaves.push({ mesh: leaf, s });
  }
  g.position.z = len / 2 + CAR.wall / 2 + 0.04;
  return {
    group: g,
    open: 0,
    locked: false,
    set(o) {
      this.open = o;
      for (const l of leaves) l.mesh.position.x = l.s * o * (dh + 0.02);
    },
  };
}

/**
 * Dış Blender modelleri: boji, tampon/koşum/basamak, pencere çerçeveleri, çatı donanımı.
 * Hepsi userData.shell = true ile view.group'ta kalır (uzak vagonlarda da çizilir; contents'e taşınmaz).
 * Model yüklenemediyse ilgili parça atlanır (boji için shell() prosedürel yedeği çizer).
 */
const ROOF_GEAR_SKIP = new Set(['cab', 'boiler', 'observation']);
function addExteriorModels(view, car) {
  const len = car.len;
  const z0 = -len / 2;
  const z1 = len / 2;
  const put = (obj) => {
    if (!obj) return;
    obj.userData.shell = true;
    view.group.add(obj);
  };
  const d = { distances: [10, 22] };
  put(bakeModel('boji', [placeAt(0, 0, z0 + 1.4), placeAt(0, 0, z1 - 1.4)], d));
  put(bakeModel('tampon_kosum', [placeAt(0, 0, z1, 0), placeAt(0, 0, z0, Math.PI)], d));
  if (hasModel('pencere_cercevesi') && view.panes?.length) {
    const q = new THREE.Quaternion();
    const mats = view.panes.map((pane) => {
      const w = pane.mesh.geometry?.parameters?.width || CAR.winW;
      q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, pane.side > 0 ? 0 : Math.PI);
      return new THREE.Matrix4().compose(
        // Kaplama dış yüzü OH+0.025: çerçeve 3 mm dışarıda (taban yüzü kaplamayla aynı düzlemde titreşmesin)
        new THREE.Vector3(pane.side * (OH + 0.028), F + (CAR.winSill + CAR.winTop) / 2, pane.z),
        q,
        // 6 mm içe: pirinç dudak, kaplamanın pencere kenarı yüzünü örter
        new THREE.Vector3(1, (1.5 - 0.012) / 1.5, (w - 0.012) / 1.6),
      );
    });
    // Tek seviye (LOD yok): 560 üçgenlik çerçevede LOD geçişi kenarlarda atlama yapıyordu
    put(bakeModel('pencere_cercevesi', mats, { distances: [1e6, 1e6] }));
  }
  if (!ROOF_GEAR_SKIP.has(car.type)) {
    const n = len >= 9 ? 3 : 2;
    const zs = n === 3 ? [-len * 0.3, 0, len * 0.3] : [-len * 0.28, len * 0.28];
    const roofTop = F + H - 1.25 + roofR(); // kavisli çatının sırt çizgisi
    put(bakeModel('cati_donanimi', zs.map((z) => placeAt(0, roofTop - 0.02, z)), d));
  }
}

export function buildCar(car, skin, tex, ctx = {}) {
  HW = car.hw || CAR.halfWidth;
  OH = HW + (CAR.outerHalf - CAR.halfWidth);
  shellSink = [];
  try {
    const view = buildCarInner(car, skin, tex, ctx);
    view.group.name = `car:${car.type}`; // trainAudit etiketi
    addExteriorModels(view, car);
    // Kabuk (zemin, duvar, tavan, çatı, camlar) grupta kalır; geri kalan her şey view.contents'e taşınır.
    // İçerideyken uzak vagonlarda yalnızca contents gizlenir: tren dışarıdan hep tam görünür.
    const contents = new THREE.Group();
    for (const child of [...view.group.children]) if (!child.userData.shell) contents.add(child);
    view.group.add(contents);
    if (shellSink.length) {
      const shellMesh = kit.mesh(shellSink);
      shellMesh.userData.shell = true;
      view.group.add(shellMesh);
    }
    view.contents = contents;
    return view;
  } finally {
    shellSink = null;
    HW = CAR.halfWidth;
    OH = CAR.outerHalf;
  }
}

function buildCarInner(car, skin, tex, ctx) {
  switch (car.type) {
    case 'cab':
      return buildCab(car, skin, tex);
    case 'boiler':
      return buildBoiler(car, skin, tex);
    case 'passenger':
      return buildPassenger(car, skin, tex);
    case 'dining':
      return buildDining(car, skin, tex);
    case 'observation':
      return buildObservation(car, skin, tex);
    case 'collection':
      return buildCollection(car, skin, tex, ctx);
    case 'vip':
      return buildVip(car, skin, tex);
    case 'post':
      return buildPost(car, skin, tex);
    case 'freight':
      return buildFreight(car, skin, tex);
    default:
      return buildPassenger(car, skin, tex);
  }
}

// ------------------------------------------------------------------ geç oyun vagonları (tasarım §12)
const VIP_SEAT = 0x5a1020; // bordo kadife
const GOLD = 0xe8c060;

/**
 * VIP vagonu: yolcu vagonunun kabuğu, ama 8 koltuk — her pencerenin önünde bordo kadife koltuk (aralarında altın şerit), bordo halı, altın taç arması.
 * Koltuklar `vip: true` taşır (bileti ×3).
 */
function buildVip(car, skin, tex) {
  const group = new THREE.Group();
  const parts = [];
  const len = car.len;
  const windows = windowsFor(len, 2.1, 1.2);
  shell(parts, len, skin, { windows });
  endWall(parts, -len / 2, true, skin);
  endWall(parts, len / 2, true, skin);
  const seats = [];
  const SXc = HW - 0.42;
  const inner = SXc - 0.4;
  // Blender modelleri (vip_*): yüklenemezse eski prosedürel parçalar çizilir
  const carpetM = hasModel('vip_hali') ? [placeAt(0, F, 0)] : null;
  const seatM = hasModel('vip_koltuk') ? [] : null;
  const tableM = hasModel('pencere_masasi') ? [] : null;
  const rackM = hasModel('bagaj_rafi') ? [] : null;
  if (!carpetM) {
    parts.push(part(PRIM.box, 0x7a1426, { p: [0, F + 0.012, 0], s: [1.0, 0.012, len - 0.6] })); // bordo halı
    for (const s of [-1, 1]) parts.push(part(PRIM.box, GOLD, { p: [s * 0.5, F + 0.02, 0], s: [0.04, 0.012, len - 0.6] })); // altın kenar
  }
  for (const wz of windows) {
    for (const side of [-1, 1]) {
      // koltuk: yan duvara sırtını verir, koridora bakar
      if (seatM) {
        seatM.push(placeAt(side * SXc, F, wz, side > 0 ? Math.PI / 2 : -Math.PI / 2)); // modelin arkalığı -Y (üç +z); duvara döner
      } else {
        parts.push(part(PRIM.box, VIP_SEAT, { p: [side * SXc, F + 0.45, wz], s: [0.62, 0.16, 0.74] }));
        parts.push(part(PRIM.box, VIP_SEAT, { p: [side * (SXc + 0.3), F + 0.88, wz], s: [0.1, 0.78, 0.74] }));
        for (const dz of [-0.4, 0.4]) parts.push(part(PRIM.box, GOLD, { p: [side * SXc, F + 0.62, wz + dz], s: [0.62, 0.05, 0.05] })); // kolçak süsü
        parts.push(part(PRIM.box, WOOD_D, { p: [side * SXc, F + 0.2, wz], s: [0.52, 0.4, 0.6] }));
        parts.push(part(PRIM.box, GOLD, { p: [side * (SXc + 0.3), F + 1.3, wz], s: [0.12, 0.04, 0.5] })); // sırt başlığı
      }
      const seat = { x: side * SXc, z: wz, facing: side > 0 ? -Math.PI / 2 : Math.PI / 2, side, npc: null, car, vip: true };
      seats.push(seat);
      const seatHit = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 0.7), new THREE.MeshBasicMaterial({ visible: false }));
      seatHit.position.set(side * SXc, F + 0.7, wz);
      group.add(seatHit);
      interactable(seatHit, { kind: 'passengerSeat', seat });
      const wrot = side > 0 ? 0 : Math.PI; // pencere masası/bagaj rafı modellerinde duvar +x
      if (tableM) tableM.push(placeAt(side * (HW - 0.16), F + 0.77, wz, wrot));
      else parts.push(part(PRIM.box, WOOD, { p: [side * (HW - 0.18), F + 0.75, wz + 0.0], s: [0.1, 0.04, 0.1] }));
      if (rackM) rackM.push(placeAt(side * (HW - 0.225), F + 2.565, wz, wrot));
      else parts.push(part(PRIM.box, GOLD, { p: [side * (HW - 0.25), F + 2.55, wz], s: [0.45, 0.03, 1.7] })); // altın bagaj rafı
      car.blockers.push({ u0: wz + len / 2 - 0.5, u1: wz + len / 2 + 0.5, v0: side > 0 ? inner - 0.02 : -HW - 0.1, v1: side > 0 ? HW + 0.1 : -inner + 0.02 });
    }
  }
  // arma: ön duvarda altın taç (kaide + üç sivri uç)
  const cz = -len / 2 + 0.12;
  const armaM = hasModel('vip_arma') ? [placeAt(0, F + 2.75, -len / 2 + 0.09)] : null; // panonun yüzü +z'ye bakar
  if (!armaM) {
    parts.push(part(PRIM.box, GOLD, { p: [0, F + 2.62, cz], s: [0.5, 0.1, 0.03] }));
    for (const dx of [-0.2, 0, 0.2]) {
      parts.push(part(PRIM.box, GOLD, { p: [dx, F + 2.78, cz], s: [0.08, 0.24, 0.03] }));
      parts.push(part(PRIM.sphere, 0xd82a4a, { p: [dx, F + 2.92, cz], s: 0.05 }));
    }
  }
  group.add(kit.mesh(parts));
  for (const [name, mats] of [['vip_hali', carpetM], ['vip_koltuk', seatM], ['pencere_masasi', tableM], ['bagaj_rafi', rackM], ['vip_arma', armaM]]) {
    const baked = mats && bakeModel(name, mats);
    if (baked) group.add(baked);
  }
  signalBoard(group, tex, -len / 2 + 0.08, 1);
  extinguisher(group, HW - 0.12, -len / 2 + 0.45, car);
  pullCord(group, 0, car);
  const racks = windows.flatMap((wz) => [-1, 1].map((side) => ({ x: side * (HW - 0.3), y: F + 2.67, z: wz, used: false, car })));
  return { group, panes: glassPanes(group, len, windows, CAR.winW, car), lamps: lamps(group, len), seats, racks };
}

/** Posta vagonu: iki yanda gözlü mektup rafları, uçlarda posta çuvalı yığınları, ortada tartı tezgâhı; koridor açık kalır. */
function buildPost(car, skin, tex) {
  const group = new THREE.Group();
  const parts = [];
  const len = car.len;
  const windows = windowsFor(len, 2.1, 1.2);
  shell(parts, len, skin, { windows });
  endWall(parts, -len / 2, true, skin);
  endWall(parts, len / 2, true, skin);
  const SACK = 0xc9b48a;
  // Blender modelleri (posta_*): yüklenemezse eski prosedürel parçalar çizilir
  const dolapM = hasModel('posta_dolap') ? [] : null;
  const tezgahM = hasModel('posta_tezgah') ? [] : null;
  const cuvalM = hasModel('posta_cuval') ? [] : null;
  const panoM = hasModel('posta_pano') ? [placeAt(0, F + 2.7, -len / 2 + 0.1)] : null; // panonun yüzü +z'ye bakar
  // sol: mektup gözleri (3 sıra pigeonhole), pencerelerin altında kalan alçak dolap
  const LX = -HW + 0.3;
  if (dolapM) {
    dolapM.push(placeAt(LX, F, 0)); // modelin önü +x, uzunluğu 5 m (len - 3)
  } else {
    parts.push(part(PRIM.box, WOOD_D, { p: [LX, F + 0.45, 0], s: [0.5, 0.9, len - 3.0] }));
    parts.push(part(PRIM.box, WOOD, { p: [LX + 0.01, F + 0.92, 0], s: [0.54, 0.04, len - 2.96] }));
    for (let z = -len / 2 + 1.8; z < len / 2 - 1.7; z += 0.45) {
      for (const y of [0.3, 0.6]) parts.push(part(PRIM.box, 0xf0e2c4, { p: [LX + 0.255, F + y, z], s: [0.01, 0.2, 0.34] })); // mektup gözü
      parts.push(part(PRIM.box, 0xd82a2a, { p: [LX + 0.255, F + 0.12, z], s: [0.01, 0.05, 0.2] })); // kırmızı mühür
    }
  }
  car.blockers.push({ u0: 1.5, u1: len - 1.5, v0: -HW - 0.1, v1: LX + 0.3 });
  // sağ: tartı tezgâhı + pirinç terazi, yanında zarf yığını
  const RX = HW - 0.35;
  const dz = 0.2;
  if (tezgahM) {
    tezgahM.push(placeAt(RX, F, dz)); // modelin duvarı +x; terazi z-0.3, zarflar z+0.4 (eski yerleşimle aynı)
  } else {
    parts.push(part(PRIM.box, WOOD_D, { p: [RX, F + 0.4, dz], s: [0.6, 0.8, 1.5] }));
    parts.push(part(PRIM.box, WOOD, { p: [RX, F + 0.82, dz], s: [0.66, 0.05, 1.56] }));
    parts.push(part(PRIM.box, BRASS, { p: [RX, F + 0.9, dz - 0.3], s: [0.3, 0.05, 0.3] })); // terazi kefesi
    parts.push(part(PRIM.cyl, BRASS, { p: [RX, F + 1.05, dz - 0.3], s: [0.03, 0.3, 0.03] }));
    for (let i = 0; i < 4; i++) parts.push(part(PRIM.box, 0xf4ecd8, { p: [RX, F + 0.87 + i * 0.012, dz + 0.4], r: [0, i * 0.3, 0], s: [0.28, 0.01, 0.2] })); // zarflar
  }
  car.blockers.push({ u0: len / 2 + dz - 0.8, u1: len / 2 + dz + 0.8, v0: RX - 0.35, v1: HW + 0.1 });
  // uçlarda çuvallar
  for (const [sz, sx] of [[-len / 2 + 0.7, HW - 0.4], [len / 2 - 0.7, HW - 0.4], [len / 2 - 0.7, -HW + 0.4]]) {
    for (let i = 0; i < 3; i++) {
      const ox = (i % 2) * 0.35 - 0.17;
      const oy = Math.floor(i / 2) * 0.42;
      if (cuvalM) {
        cuvalM.push(placeAt(sx + (i === 1 ? 0.03 : 0), F + oy * 0.92, sz + ox, i * 1.9 + sz)); // yığın: iki tabanda, biri üstte
      } else {
        parts.push(part(PRIM.sphere, SACK, { p: [sx + ox * Math.sign(-sx || 1) * 0, F + 0.25 + oy, sz + ox], s: [0.34, 0.26, 0.34] }));
        parts.push(part(PRIM.cyl, 0x6a4428, { p: [sx, F + 0.48 + oy, sz + ox], s: [0.1, 0.05, 0.1] })); // bağ
      }
    }
    car.blockers.push({ u0: sz + len / 2 - 0.5, u1: sz + len / 2 + 0.5, v0: sx - 0.5, v1: sx + 0.5 });
  }
  if (!panoM) {
    parts.push(part(PRIM.box, 0xd82a2a, { p: [0, F + 2.7, -len / 2 + 0.12], s: [0.9, 0.3, 0.03] })); // kırmızı posta panosu
    parts.push(part(PRIM.box, 0xf4ecd8, { p: [0, F + 2.7, -len / 2 + 0.14], s: [0.5, 0.18, 0.02] }));
  }
  group.add(kit.mesh(parts));
  for (const [name, mats] of [['posta_dolap', dolapM], ['posta_tezgah', tezgahM], ['posta_cuval', cuvalM], ['posta_pano', panoM]]) {
    const baked = mats && bakeModel(name, mats);
    if (baked) group.add(baked);
  }
  signalBoard(group, tex, -len / 2 + 0.08, 1);
  extinguisher(group, -HW + 0.12, len / 2 - 0.45, car);
  return { group, panes: glassPanes(group, len, windows, CAR.winW, car), lamps: lamps(group, len), seats: [], racks: [] };
}

/** Yük vagonu: pencere yok (yalnızca üstte havalandırma şeridi), iki yanda sandık yığınları ve fıçılar, ortada geniş geçit; kapı hattı açık. */
function buildFreight(car, skin, tex) {
  const group = new THREE.Group();
  const parts = [];
  const len = car.len;
  shell(parts, len, skin, { windows: [] });
  endWall(parts, -len / 2, true, skin);
  endWall(parts, len / 2, true, skin);
  const CRATE = 0x9a6a3a;
  // Blender modelleri (yuk_*): yüklenemezse eski prosedürel parçalar çizilir
  const crateM = hasModel('yuk_sandik') ? [] : null;
  const paletM = hasModel('yuk_palet') ? [] : null;
  const barrelM = hasModel('yuk_varil') ? [] : null;
  const coilM = hasModel('yuk_halat') ? [] : null;
  const shelfM = hasModel('yuk_raf') ? [] : null;
  const bands = [-len / 2 + 1.4, -len / 2 + 2.9, len / 2 - 2.9, len / 2 - 1.4];
  bands.forEach((z, i) => {
    const side = i % 2 ? 1 : -1;
    const x = side * (HW - 0.5);
    if (crateM) {
      const py = paletM ? 0.14 : 0; // sandık paletin üstünde durur
      if (paletM) paletM.push(placeAt(x, F, z));
      crateM.push(placeAt(x, F + py, z));
      if (i < 2) crateM.push(placeAt(x, F + py + 0.7, z, 0.2).multiply(new THREE.Matrix4().makeScale(0.82, 0.71, 0.78))); // üstte küçük sandık
    } else {
      parts.push(part(PRIM.box, CRATE, { p: [x, F + 0.35, z], s: [0.85, 0.7, 0.9] }));
      parts.push(part(PRIM.box, WOOD_D, { p: [x, F + 0.35, z], s: [0.87, 0.06, 0.92] }));
      if (i < 2) parts.push(part(PRIM.box, 0xb88a52, { p: [x, F + 0.95, z], r: [0, 0.2, 0], s: [0.7, 0.5, 0.7] })); // üstte küçük sandık
    }
    car.blockers.push({ u0: z + len / 2 - 0.5, u1: z + len / 2 + 0.5, v0: side > 0 ? x - 0.45 : -HW - 0.1, v1: side > 0 ? HW + 0.1 : x + 0.45 });
  });
  // fıçılar: orta bölümde sağ duvar boyunca
  for (const z of [-0.5, 0.5]) {
    if (barrelM) {
      barrelM.push(placeAt(HW - 0.45, F, z, Math.PI)); // musluk koridora (-x) bakar
    } else {
      parts.push(part(PRIM.cyl, 0x6a4428, { p: [HW - 0.45, F + 0.45, z], s: [0.6, 0.9, 0.6] }));
      for (const y of [0.2, 0.7]) parts.push(part(PRIM.cyl, DARK, { p: [HW - 0.45, F + y, z], s: [0.64, 0.05, 0.64] })); // demir kuşak
    }
  }
  car.blockers.push({ u0: len / 2 - 1.0, u1: len / 2 + 1.0, v0: HW - 0.8, v1: HW + 0.1 });
  // halat bobini (+x duvar, ön uçta) ve duvar boyunca demir raflar: yalnızca model varsa (eski yedekte boş kalır)
  if (coilM) {
    const cz = -len / 2 + 0.55;
    coilM.push(placeAt(HW - 0.5, F, cz));
    car.blockers.push({ u0: cz + len / 2 - 0.5, u1: cz + len / 2 + 0.5, v0: HW - 0.95, v1: HW + 0.1 });
  }
  if (shelfM) {
    for (const [side, rz] of [[-1, -0.6], [1, 1.5]]) {
      shelfM.push(placeAt(side * (HW - 0.2), F, rz, side > 0 ? 0 : Math.PI)); // modelin duvarı +x
      car.blockers.push({ u0: rz + len / 2 - 0.6, u1: rz + len / 2 + 0.6, v0: side > 0 ? HW - 0.45 : -HW - 0.1, v1: side > 0 ? HW + 0.1 : -HW + 0.45 });
    }
  }
  parts.push(part(PRIM.box, BRASS, { p: [0, F + 2.7, -len / 2 + 0.12], s: [0.9, 0.3, 0.03] })); // pirinç "yük" panosu
  parts.push(part(PRIM.box, DARK, { p: [0, F + 2.7, -len / 2 + 0.14], s: [0.6, 0.12, 0.02] }));
  parts.push(part(PRIM.box, 0x20202a, { p: [0, F + 2.65, 0], s: [HW * 2 - 0.1, 0.02, 0.1] })); // tavan havalandırma şeridi
  group.add(kit.mesh(parts));
  for (const [name, mats] of [['yuk_sandik', crateM], ['yuk_palet', paletM], ['yuk_varil', barrelM], ['yuk_halat', coilM], ['yuk_raf', shelfM]]) {
    const baked = mats && bakeModel(name, mats);
    if (baked) group.add(baked);
  }
  signalBoard(group, tex, -len / 2 + 0.08, 1);
  extinguisher(group, -HW + 0.12, len / 2 - 0.45, car);
  return { group, panes: [], lamps: lamps(group, len), seats: [], racks: [] };
}

/**
 * Yükseltme ipuçları (yalnızca görsel; koltuk/NPC/etkileşim nesnelerine dokunmaz, ayrı bir grup olarak eklenir):
 * konfor: 1 koltuk minderlerine turkuaz kılıf, 2 + pirinç sırt başlığı, 3 + koridor halısı.
 * mutfak: 1 masa örtüsü, 2 + pirinç şamdan, 3 + altın yürüyücü ve tabak.
 */
export function applyCarUpgrades(view, up) {
  const old = view.group.getObjectByName('upgradeDecor');
  if (old) {
    view.group.remove(old);
    old.traverse((o) => {
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    });
  }
  const car = view.car;
  if (!car || !up) return;
  const parts = [];
  const hw = car.hw || CAR.halfWidth;
  if (car.type === 'passenger' && up.comfort > 0) {
    for (const s of view.seats || []) {
      const back = s.facing === Math.PI ? 1 : -1;
      parts.push(part(PRIM.box, 0x2a8c92, { p: [s.x, F + 0.535, s.z], s: [0.74, 0.03, 0.52] })); // kılıflı minder
      if (up.comfort >= 2) parts.push(part(PRIM.box, BRASS, { p: [s.x, F + 1.22, s.z + back * 0.25], s: [0.76, 0.035, 0.13] })); // pirinç başlık
    }
    if (up.comfort >= 3) {
      parts.push(part(PRIM.box, 0x7a1426, { p: [0, F + 0.014, 0], s: [0.7, 0.01, car.len - 1.0] })); // koridor halısı
      for (const s of [-1, 1]) parts.push(part(PRIM.box, BRASS, { p: [s * 0.36, F + 0.02, 0], s: [0.03, 0.01, car.len - 1.0] }));
    }
    // pencere başına (bagaj rafları pencerelerin üstündedir): 4. seviye masa lambası, 5. seviye kadife perde
    for (const r of up.comfort >= 4 ? view.racks || [] : []) {
      const side = Math.sign(r.x);
      const lx = side * (hw - 0.2);
      parts.push(part(PRIM.cyl, BRASS, { p: [lx, F + 0.785, r.z + 0.1], s: [0.09, 0.03, 0.09] })); // lamba ayağı
      parts.push(part(PRIM.cyl, BRASS, { p: [lx, F + 0.9, r.z + 0.1], s: [0.025, 0.22, 0.025] }));
      parts.push(part(PRIM.sphere, 0xffe6a0, { p: [lx, F + 0.99, r.z + 0.1], s: 0.06 })); // ampul
      parts.push(part(PRIM.cone, 0x2f6b4a, { p: [lx, F + 1.04, r.z + 0.1], s: [0.2, 0.12, 0.2] })); // yeşil abajur
      if (up.comfort >= 5) {
        const cx = side * (hw - 0.07);
        for (const dz of [-1, 1]) {
          const cz = r.z + dz * (CAR.winW / 2 + 0.04);
          parts.push(part(PRIM.box, 0x1e6b70, { p: [cx, F + 1.6, cz], s: [0.05, 1.6, 0.2] })); // turkuaz kadife perde (bordo duvardan ayrılsın)
          parts.push(part(PRIM.box, BRASS, { p: [cx, F + 1.3, cz], s: [0.07, 0.04, 0.22] })); // pirinç perde bağı
        }
        parts.push(part(PRIM.box, 0x1e6b70, { p: [cx, F + CAR.winTop + 0.02, r.z], s: [0.05, 0.2, CAR.winW + 0.5] })); // saçak
        parts.push(part(PRIM.box, BRASS, { p: [side * (hw - 0.1), F + CAR.winTop - 0.08, r.z], s: [0.02, 0.025, CAR.winW + 0.5] })); // saçağın pirinç şeridi
      }
    }
  } else if (car.type === 'dining' && up.kitchen > 0) {
    const x = hw - 0.42;
    for (const tz of DINING_TABLE_Z) {
      const fine = up.kitchen >= 4; // krem örtü, lacivert şerit, altın tabaklar
      parts.push(part(PRIM.box, fine ? 0xf6e8c8 : 0xf4f4ff, { p: [x, F + 0.742, tz], s: [0.84, 0.012, 0.76] })); // masa örtüsü
      parts.push(part(PRIM.box, fine ? 0x2a4a8a : 0xc03a3a, { p: [x, F + 0.742, tz], s: [0.84, 0.014, 0.12] })); // şerit
      if (up.kitchen >= 2) {
        parts.push(part(PRIM.cyl, BRASS, { p: [x, F + 0.82, tz + 0.2], s: [0.05, 0.14, 0.05] })); // şamdan
        parts.push(part(PRIM.sphere, 0xffd070, { p: [x, F + 0.92, tz + 0.2], s: [0.035, 0.06, 0.035] }));
      }
      if (up.kitchen >= 3) {
        parts.push(part(PRIM.cyl, 0x5a8fc8, { p: [x + 0.25, F + 0.815, tz - 0.05], s: [0.08, 0.14, 0.08] })); // cam vazo
        parts.push(part(PRIM.sphere, 0x4f9a5a, { p: [x + 0.25, F + 0.9, tz - 0.05], s: 0.08 })); // yapraklar
        parts.push(part(PRIM.sphere, 0xf2a7c3, { p: [x + 0.23, F + 0.94, tz - 0.03], s: 0.06 })); // çiçek
        parts.push(part(PRIM.sphere, 0xffd36b, { p: [x + 0.27, F + 0.93, tz - 0.08], s: 0.05 }));
      }
      if (fine) {
        parts.push(part(PRIM.cyl, GOLD, { p: [x, F + 0.76, tz - 0.12], s: [0.26, 0.015, 0.26] })); // altın tabak
        parts.push(part(PRIM.cyl, GOLD, { p: [x, F + 0.76, tz + 0.02], s: [0.2, 0.015, 0.2] }));
      }
      if (up.kitchen >= 5) {
        parts.push(part(PRIM.cyl, BRASS, { p: [x, F + 2.78, tz], s: [0.02, 0.75, 0.02] })); // tavandan sarkan lamba
        parts.push(part(PRIM.sphere, 0xffe6a0, { p: [x, F + 2.3, tz], s: 0.09 }));
        parts.push(part(PRIM.cone, BRASS, { p: [x, F + 2.36, tz], s: [0.32, 0.16, 0.32] }));
      }
    }
  }
  if (!parts.length) return;
  const m = kit.mesh(parts);
  m.name = 'upgradeDecor';
  view.group.add(m);
}

export { brokenGlass, glass };
