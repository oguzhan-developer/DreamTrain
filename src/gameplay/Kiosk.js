// Peron büfesi: sağ perondaki gazete büfesinin geometrisi, içindeki satıcı Nuri, "AÇIK" tabelası ve fiyat tabelası.
// Geometri paylaşımlıdır (StopSystem._sharedGeo içinde tek gövdeye birleşir); durak başına yalnızca satıcı figürü,
// fiyat tabelası düzlemi (kendi canvas dokusu) ve "AÇIK" düzlemi eklenir.
import * as THREE from 'three';
import { modelParts } from '../core/AssetManager.js';
import { buildNpcFigure, FIG_SCALE } from './PassengerManager.js';
import { VENDOR_ITEMS, vendorPrice } from '../interior/vendorItems.js';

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
 * Büfenin paylaşılan parçaları (Blender modelleri: kiosk_govde, kiosk_cam, kiosk_isik; orijin = servis camı ekseni:
 * x peron ön yüzü, y peron üstü, z büfe merkezi). body: opak gövde; glass: yarı saydam camlar (içerisi görünsün);
 * glow: içeri ışığı (fener camları, tavan ampulleri). Model yoksa parçalar boş kalır. Gövdenin temeli peron yüksekliğine
 * (PLATFORM_H = 0,9) göre modellenmiştir.
 * @param {{px:number, W:number, H:number, C:object}} o
 */
export function kioskParts({ px, W, H, C }) {
  const t = { p: [px + W, H, KIOSK.z] };
  const pal = { brick: C.brick, stone: C.stone, cream: C.cream, wood: C.wood, woodD: C.woodD, gold: C.gold };
  return {
    body: modelParts('kiosk_govde', pal, t) || [],
    glass: modelParts('kiosk_cam', {}, t) || [],
    glow: modelParts('kiosk_isik', {}, t) || [],
  };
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
