// Peron büfesi: sağ perondaki gazete büfesinin geometrisi, içindeki satıcı Nuri, "AÇIK" tabelası ve fiyat tabelası.
// Geometri paylaşımlıdır (StopSystem._sharedGeo içinde tek gövdeye birleşir); durak başına yalnızca satıcı figürü,
// fiyat tabelası düzlemi (kendi canvas dokusu) ve "AÇIK" düzlemi eklenir.
import * as THREE from 'three';
import { kit } from '../biomes/kit.js';
import { buildNpcFigure, FIG_SCALE } from './PassengerManager.js';
import { VENDOR_ITEMS, vendorPrice } from '../interior/vendorItems.js';

const { part, PRIM } = kit;
const HANDLE = new THREE.TorusGeometry(0.5, 0.12, 4, 8); // fener kulpu (düşük çözünürlük)

/** Büfenin yerleşimi (durak yerel uzayı; x kenardan dışa, z peron boyunca) */
export const KIOSK = {
  z: 18, // büfe merkezi (z)
  half: 4.5, // yarı uzunluk
  openZ0: 17.2, // servis camı açıklığı
  openZ1: 18.8,
  sill: 1.0, // açıklığın alt kenarı (peron üstünden)
  top: 2.2, // açıklığın üst kenarı
  reach: 1.6, // satıcıyla etkileşim mesafesi (m)
  vendorLook: 'businessman', // Nuri'nin sabit görünümü (yüz ifadeli, ~6 bin üçgen: en hafif insansı görünümlerden)
  boardZ: 15.8, // fiyat tabelası merkezi (açıklığın sol yanı: perona dönük bakışta düşük z)
  boardW: 1.12,
  boardH: 1.4,
  boardY: 1.55,
};

// ---------------------------------------------------------------------------------------------- saf mantık
/** Fiyat tabelası satırları: ürün başına { icon, name, price, bought } */
export function priceBoardLines(items, bought = {}) {
  return items.map((it) => ({ icon: it.icon, name: it.name, price: vendorPrice(it, bought[it.id] || 0), bought: bought[it.id] || 0 }));
}

/** Durağın alış sayaçları (her durak yeni, sıfırlanmış sayaç alır) */
export function newBought() {
  return {};
}

/** Alışı sayaca işle; yeni sayıyı döndürür */
export function recordBuy(bought, id) {
  bought[id] = (bought[id] || 0) + 1;
  return bought[id];
}

// ---------------------------------------------------------------------------------------------- geometri
/**
 * Büfenin paylaşılan parçaları. body: opak gövde; glass: yarı saydam camlar (içerisi görünsün); glow: içeri ışığı.
 * @param {{px:number, W:number, H:number, C:object}} o
 */
export function kioskParts({ px, W, H, C }) {
  const body = [];
  const glass = [];
  const glow = [];
  const face = px + W;
  const kx = face + 1.3;
  const zc = KIOSK.z;
  const b = (col, p, s, r) => body.push(part(PRIM.box, col, r ? { p, s, r } : { p, s }));
  const gl = (col, p, s) => glass.push(part(PRIM.box, col, { p, s }));
  const cyl = (col, p, s, r) => body.push(part(PRIM.cylLow, col, r ? { p, s, r } : { p, s }));
  const fx = face + 0.05; // ön duvar ekseni
  const B = (v) => H + v;

  // ---- temel, çatı, arka ve yan duvarlar (içi boş kabuk)
  b(C.brick, [kx, (H - 0.12) / 2, zc], [2.8, H - 0.12, 9.4]);
  b(C.stone, [kx, H - 0.06, zc], [2.8, 0.12, 9.4]);
  b(C.cream, [kx, B(2.8), zc], [2.8, 0.2, 9.2]);
  b(C.wood, [face + 2.55, B(1.35), zc], [0.1, 2.7, 9]);
  for (const z of [zc - KIOSK.half + 0.05, zc + KIOSK.half - 0.05]) b(C.wood, [kx, B(1.35), z], [2.6, 2.7, 0.1]);
  // ---- ön duvar: alt şerit, alın, uç sütunlar (arası camlı)
  b(C.wood, [fx, B(0.5), zc], [0.1, 1.0, 9]);
  b(C.wood, [fx, B(2.45), zc], [0.1, 0.5, 9]);
  for (const z of [13.7, 22.3]) b(C.woodD, [fx, B(1.6), z], [0.14, 1.2, 0.3]);
  // sol ve sağ cam bölmeler (alın ile alt şerit arası), ara çıtalar
  for (const [z0, z1] of [[13.85, 17.1], [18.9, 22.15]]) {
    const len = z1 - z0;
    const mid = (z0 + z1) / 2;
    gl(0xbfd8e8, [fx, B(1.6), mid], [0.02, 1.2, len]);
    b(C.cream, [fx + 0.015, B(1.6), mid], [0.03, 0.04, len]); // yatay orta çıta
    const n = Math.round(len / 1.1);
    for (let i = 1; i < n; i++) b(C.cream, [fx + 0.015, B(1.6), z0 + (len * i) / n], [0.03, 1.2, 0.04]);
  }
  // ---- servis camı: AÇIK pencere (cam yok), kenar rayları, yukarı kaldırılmış kayar kanat
  const oc = (KIOSK.openZ0 + KIOSK.openZ1) / 2;
  const ow = KIOSK.openZ1 - KIOSK.openZ0;
  for (const z of [KIOSK.openZ0 - 0.03, KIOSK.openZ1 + 0.03]) b(C.cream, [face - 0.02, B(1.62), z], [0.08, 1.64, 0.1]);
  gl(0xbfd8e8, [face - 0.03, B(2.36), oc], [0.02, 0.34, ow - 0.02]); // kaldırılmış cam kanat
  b(C.woodD, [face - 0.03, B(2.55), oc], [0.05, 0.05, ow + 0.04]);
  b(C.woodD, [face - 0.03, B(2.18), oc], [0.05, 0.05, ow + 0.04]);
  // ---- dışa taşan ahşap servis tezgâhı, pirinç kenar, konsollar
  b(C.wood, [face - 0.17, B(1.03), oc], [0.55, 0.07, ow + 0.3]);
  b(C.gold, [face - 0.455, B(1.03), oc], [0.03, 0.08, ow + 0.34]);
  for (const z of [oc - ow / 2 - 0.15, oc + ow / 2 + 0.15]) b(C.gold, [face - 0.17, B(1.03), z], [0.57, 0.08, 0.03]);
  for (const z of [oc - 0.6, oc + 0.6]) b(C.woodD, [face - 0.22, B(0.93), z], [0.4, 0.1, 0.08]);
  // ---- küçük raf (açıklığın sağı): gazete yığınları, şeker kavanozları, semaver (PlatformDecor büfe bölümü üstüne dizer)
  b(C.woodD, [face - 0.2, B(0.95), 20.8], [0.4, 0.08, 3.0]);
  // ---- fiyat tabelası çerçevesi (açıklığın sol yanında): ahşap çerçeve, kara tahta arkalığı, iki vida
  {
    const z = KIOSK.boardZ;
    const w = KIOSK.boardW;
    const h = KIOSK.boardH;
    const y = B(KIOSK.boardY);
    const x = face - 0.06;
    b(0x1d2622, [face - 0.07, y, z], [0.05, h, w]);
    b(C.woodD, [x, y + h / 2 + 0.04, z], [0.07, 0.08, w + 0.16]);
    b(C.woodD, [x, y - h / 2 - 0.04, z], [0.07, 0.08, w + 0.16]);
    for (const dz of [-w / 2 - 0.04, w / 2 + 0.04]) b(C.woodD, [x, y, z + dz], [0.07, h + 0.16, 0.08]);
    for (const dz of [-0.4, 0.4]) body.push(part(PRIM.sphereLow, 0xb0a890, { p: [face - 0.1, y + h / 2 - 0.1, z + dz], s: 0.045 }));
    b(C.woodD, [face - 0.12, y - h / 2 - 0.02, z], [0.1, 0.03, w - 0.1]); // tebeşir oluğu
  }
  // ---- AÇIK tabelasının çerçevesi
  b(C.woodD, [face - 0.07, B(1.75), 19.8], [0.05, 0.32, 0.68]);

  // ---- iç mekân: halı, raflar, ürünleri çağrıştıran küçük nesneler, yan masa ve çaydanlık
  b(0x8a3a3a, [face + 0.9, H + 0.006, zc], [1.4, 0.01, 2.8]);
  const sx = face + 2.3; // raf ekseni (arka duvara yaslı)
  const tops = [H + 0.8, H + 1.4, H + 2.0];
  for (const y of tops) b(C.woodD, [sx, y, zc], [0.4, 0.05, 7.8]);
  for (const z of [14.1, 16.1, 20.0, 21.9]) b(C.woodD, [sx, B(1.4), z], [0.4, 2.4, 0.06]);
  const s1 = tops[0] + 0.025;
  const s2 = tops[1] + 0.025;
  const s3 = tops[2] + 0.025;
  // alt raf: kömür çuvalları, tahtalar, ilk yardım kutusu, söndürücü, maske kolisi
  for (const [z, hh] of [[14.7, 0.42], [15.4, 0.34]]) {
    b(0x2b2b30, [sx, s1 + hh / 2, z], [0.34, hh, 0.5]);
    b(0x5a4a3a, [sx, s1 + hh + 0.03, z], [0.2, 0.06, 0.3]);
  }
  for (let i = 0; i < 3; i++) b(C.wood, [sx, s1 + 0.33, 16.3 + i * 0.26], [0.05, 0.66, 0.22], [0, 0, 0.1 - i * 0.1]);
  b(0xf4f0e8, [sx, s1 + 0.1, 18.4], [0.3, 0.2, 0.36]);
  b(0xd82a2a, [sx - 0.152, s1 + 0.1, 18.4], [0.01, 0.14, 0.04]);
  b(0xd82a2a, [sx - 0.152, s1 + 0.1, 18.4], [0.01, 0.04, 0.14]);
  cyl(0xc83030, [sx, s1 + 0.22, 19.4], [0.17, 0.44, 0.17]);
  b(0x222222, [sx - 0.05, s1 + 0.46, 19.4], [0.1, 0.05, 0.05]);
  b(0x7fb6c8, [sx, s1 + 0.15, 20.7], [0.4, 0.3, 0.5]);
  b(0xffffff, [sx - 0.201, s1 + 0.15, 20.7], [0.01, 0.1, 0.34]);
  // orta raf: çay bardakları (tepsi üstünde), katlı battaniyeler, bilet rulosu
  b(0xb8b8c0, [sx, s2 + 0.01, 15.45], [0.3, 0.02, 1.0]);
  for (let i = 0; i < 4; i++) cyl(0xf4ecd8, [sx, s2 + 0.06, 15.0 + i * 0.3], [0.09, 0.08, 0.09]);
  for (const z of [17.2, 17.9]) {
    b(0xc8503a, [sx, s2 + 0.045, z], [0.34, 0.09, 0.5]);
    b(0x3a6ac8, [sx, s2 + 0.135, z], [0.34, 0.09, 0.5]);
    b(0xe8c060, [sx, s2 + 0.225, z], [0.34, 0.09, 0.5]);
  }
  for (let i = 0; i < 3; i++) cyl(0xf4ecd8, [sx, s2 + 0.08, 20.0 + i * 0.3], [0.15, 0.3, 0.15], [Math.PI / 2, 0, 0]);
  // üst raf: fenerler (içeri ışığına katkı)
  for (const z of [16.0, 20.0]) {
    b(0x2a2a2a, [sx, s3 + 0.02, z], [0.16, 0.04, 0.16]);
    glow.push(part(PRIM.cylLow, 0xffd36b, { p: [sx, s3 + 0.14, z], s: [0.11, 0.2, 0.11] }));
    b(0x2a2a2a, [sx, s3 + 0.26, z], [0.16, 0.04, 0.16]);
    body.push(part(HANDLE, 0x2a2a2a, { p: [sx, s3 + 0.33, z], r: [0, Math.PI / 2, 0], s: [0.16, 0.16, 0.2] }));
  }
  // yan masa + çaydanlık (sol köşe)
  b(C.woodD, [face + 1.2, B(0.35), 14.5], [0.6, 0.7, 0.8]);
  cyl(0xb8733a, [face + 1.2, B(0.86), 14.5], [0.3, 0.32, 0.3]);
  b(0xb8733a, [face + 1.2, B(1.05), 14.5], [0.1, 0.05, 0.1]);
  b(0xb8733a, [face + 1.02, B(0.9), 14.5], [0.14, 0.04, 0.05], [0, 0, 0.5]);
  // tavan lambaları (emissive)
  for (const z of [15.8, 20.2]) {
    b(C.woodD, [face + 1.3, B(2.69), z], [0.3, 0.03, 0.3]);
    glow.push(part(PRIM.sphereLow, 0xfff2c0, { p: [face + 1.3, B(2.56), z], s: 0.22 }));
  }
  return { body, glass, glow };
}

// ---------------------------------------------------------------------------------------------- tabela dokuları
const FONT = '"Nunito", "Segoe UI", Arial, sans-serif';

/** Fiyat tabelası: kara tahta, tebeşir yazısı (512 × 640). Yalnızca fiyat değişince yeniden çizilir. */
export function drawPriceBoard(ctx, lines, title = "Nuri'nin Büfesi") {
  const W = 512;
  const H = 640;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#1d2a25';
  ctx.fillRect(0, 0, W, H);
  // tebeşir silinti lekeleri
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.012 + rnd() * 0.02})`;
    ctx.beginPath();
    ctx.ellipse(rnd() * W, rnd() * H, 30 + rnd() * 90, 8 + rnd() * 20, rnd() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const chalk = (text, x, y, size, color, align = 'left', maxW = undefined, weight = 'bold') => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; // tebeşir tozu: hafif kaymış ikinci geçiş
    ctx.fillText(text, x + 1.5, y + 1, maxW);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y, maxW);
  };
  chalk(title, W / 2, 44, 44, '#f6ecd2', 'center', W - 40);
  ctx.strokeStyle = 'rgba(246,236,210,0.7)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 7]);
  ctx.beginPath();
  ctx.moveTo(28, 82);
  ctx.lineTo(W - 28, 82);
  ctx.stroke();
  const top = 102;
  const rowH = (H - top - 22) / Math.max(1, lines.length);
  lines.forEach((l, i) => {
    const y = top + rowH * (i + 0.5);
    chalk(l.icon, 26, y, 34, '#fff', 'left', 44, 'normal');
    chalk(l.name, 76, y - 1, 29, '#f6ecd2', 'left', 258);
    const price = `${String(l.price).replace('.', ',')} ◆`;
    chalk(price, W - 26, y - 1, 34, l.bought ? '#ffd36b' : '#bfe6ff', 'right');
    // noktalı yol
    ctx.font = `bold 29px ${FONT}`;
    const nameW = Math.min(258, ctx.measureText(l.name).width);
    ctx.font = `bold 34px ${FONT}`;
    const priceW = ctx.measureText(price).width;
    const x0 = 76 + nameW + 10;
    const x1 = W - 26 - priceW - 10;
    if (x1 > x0 + 10) {
      ctx.fillStyle = 'rgba(246,236,210,0.55)';
      for (let x = x0; x < x1; x += 9) ctx.fillRect(x, y + 9, 2.5, 2.5);
    }
  });
  ctx.setLineDash([]);
}

let _openTex = null;
let _openMat = null;
let _openGeo = null;
let _hitMat = null;
let _hitGeo = null;

/** "AÇIK" tabelası: yeşil, tüm duraklarca paylaşılan doku/malzeme */
function openSign() {
  if (!_openTex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 108;
    const x = c.getContext('2d');
    x.fillStyle = '#0e3a22';
    x.fillRect(0, 0, 256, 108);
    x.strokeStyle = '#7dffa0';
    x.lineWidth = 6;
    x.strokeRect(7, 7, 242, 94);
    x.font = `bold 66px ${FONT}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = '#b8ffcc';
    x.fillText('AÇIK', 128, 58);
    _openTex = new THREE.CanvasTexture(c);
    _openTex.colorSpace = THREE.SRGBColorSpace;
    _openMat = new THREE.MeshBasicMaterial({ map: _openTex });
    _openMat.color.setScalar(1.25);
    _openGeo = new THREE.PlaneGeometry(0.62, 0.26);
    _openGeo.userData.shared = true;
  }
  return { mat: _openMat, geo: _openGeo };
}

// ---------------------------------------------------------------------------------------------- durak başına büfe
/**
 * Durağa büfe satıcısını, fiyat tabelasını ve "AÇIK" düzlemini ekler.
 * @param {{group:THREE.Group, decor:THREE.Group, px:number, W:number, H:number}} o
 * @returns kiosk: { vendor, board, bought, redraw(), react(name, secs), tick(dt), entry }
 */
export function createKiosk({ group, decor, px, W, H }) {
  const face = px + W;
  const z = KIOSK.z;
  const bought = newBought();
  // ---- satıcı: Nuri (sabit görünüm), servis camının arkasında, perona dönük
  const { obj } = buildNpcFigure('vip', null, KIOSK.vendorLook);
  obj.userData.setPose('stand');
  obj.scale.setScalar(FIG_SCALE);
  const holder = new THREE.Group();
  holder.add(obj);
  holder.position.set(face + 0.65, H, z);
  const baseYaw = -Math.PI / 2; // raya (-x) dönük
  holder.rotation.y = baseYaw;
  decor.add(holder);
  // ---- fiyat tabelası
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  mat.color.setScalar(0.92);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(KIOSK.boardW, KIOSK.boardH), mat);
  mesh.position.set(face - 0.1, H + KIOSK.boardY, KIOSK.boardZ);
  mesh.rotation.y = -Math.PI / 2;
  mesh.userData.own = true; // yok edilirken malzeme + doku atılır
  decor.add(mesh);
  const redraw = () => {
    drawPriceBoard(canvas.getContext('2d'), priceBoardLines(VENDOR_ITEMS, bought));
    tex.needsUpdate = true;
  };
  redraw();
  // ---- AÇIK tabelası
  const os = openSign();
  const open = new THREE.Mesh(os.geo, os.mat);
  open.position.set(face - 0.1, H + 1.75, 19.8);
  open.rotation.y = -Math.PI / 2;
  decor.add(open);
  // ---- etkileşim kutusu (servis camı açıklığı): yalnızca ışın vurur; stop.group'un doğrudan çocuğu olmalı
  _hitMat ??= new THREE.MeshBasicMaterial({ visible: false });
  _hitGeo ??= new THREE.BoxGeometry(1, 1, 1);
  _hitGeo.userData.shared = true;
  const hit = new THREE.Mesh(_hitGeo, _hitMat);
  hit.position.set(face + 0.1, H + 1.55, z);
  hit.scale.set(1.0, 1.3, 2.0);
  group.add(hit);
  const vendor = { name: 'Satıcı Nuri', vendor: true, voicePitch: 0.85, holder, figure: obj, buys: bought, window: { x: face, z }, kiosk: null };
  hit.userData.interact = { kind: 'vendor', v: vendor };
  // ad balonu (PlatformMode._tags) için kayıt biçimi: { fig, vendor }
  const entry = { fig: holder, vendor: true, name: vendor.name };
  let t = Math.random() * 20;
  let faceLeft = 0;
  const arm = (obj.userData.limbs || []).find((l) => l.kind === 'arm' && l.side === 1);
  const kiosk = {
    vendor,
    entry,
    board: { mesh, tex, canvas },
    bought,
    redraw,
    /** Yüz ifadesi: süre bitince normale döner */
    react(name, secs) {
      obj.userData.setFace?.(name, secs);
      faceLeft = secs;
    },
    /** Boşta hareket: ara sıra başını çevirir, çay bardağını kaldırır gibi kol hareketi, yüz animasyonu */
    tick(dt) {
      t += dt;
      holder.rotation.y = baseYaw + Math.sin(t * 0.55) * 0.16 + Math.max(0, Math.sin(t * 0.21)) * 0.3;
      if (arm) {
        const c = t % 11; // ~1,8 sn'lik "yudumlama" hareketi her 11 sn'de bir
        const k = c < 1.8 ? Math.sin((c / 1.8) * Math.PI) : 0;
        arm.obj.rotation.x = -1.45 * Math.min(1, k * 1.6);
      }
      obj.userData.updateFace?.(dt);
      if (faceLeft > 0) faceLeft -= dt;
    },
  };
  vendor.kiosk = kiosk;
  return kiosk;
}
