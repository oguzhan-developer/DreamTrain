// Yolcu yöneticisi: peron diskleri üzerinde bekleyen yolcular, doğru şeritten geçildiğinde otomatik biner.
// Türler: normal, biyoma özel, altın VIP, nadir fantastik, gizemli, hayalet (düdükle görünür), etkinlik.
import * as THREE from 'three';
import { laneX, GAME } from '../config/gameConfig.js';
import { kit } from '../biomes/kit.js';
import { biomePassengers } from '../biomes/index.js';

const { part, PRIM } = kit;

export const PASSENGER_INFO = {
  normal: { name: 'Rüya Yolcusu', color: 0xffffff },
  biome: { name: 'Yerel Yolcu', color: 0x9fe8ff },
  vip: { name: 'Altın VIP', color: 0xffd36b },
  rare: { name: 'Nadir Yolcu', color: 0xff8ad8 },
  mystery: { name: 'Gizemli Yolcu', color: 0xb49bff },
  ghost: { name: 'Hayalet Yolcu', color: 0x9affd8 },
};

const GENERIC_LOOKS = [
  { id: 'traveler', name: 'Rüya Yolcusu', build: (k) => k.mesh([...k.personParts({ body: 0x4a7ad8, legs: 0x2a2a3a }), part(PRIM.box, 0x8a5a3a, { p: [0.45, 0.55, 0], s: [0.25, 0.45, 0.6] }), part(PRIM.cyl, 0x2a2a3a, { p: [0, 1.88, 0], s: [0.5, 0.08, 0.5] }), part(PRIM.cyl, 0x2a2a3a, { p: [0, 2.0, 0], s: [0.32, 0.25, 0.32] })]) },
  { id: 'dreamer', name: 'Uykucu', build: (k) => k.mesh([...k.personParts({ body: 0xd88aff, legs: 0xd88aff }), part(PRIM.cone, 0x9a5ad8, { p: [0, 1.95, 0], r: [0, 0, -0.3], s: [0.4, 0.55, 0.4] }), part(PRIM.box, 0xffffff, { p: [0, 1.2, 0.3], s: [0.6, 0.4, 0.15] })]) },
  { id: 'reader', name: 'Kitap Kurdu', build: (k) => k.mesh([...k.personParts({ body: 0x4aa86a, legs: 0x3a3a2a }), part(PRIM.box, 0xc84a3a, { p: [0, 1.0, 0.33], r: [-0.9, 0, 0], s: [0.42, 0.3, 0.06] }), part(PRIM.box, 0xf4ecd8, { p: [0, 1.0, 0.31], r: [-0.9, 0, 0], s: [0.4, 0.28, 0.06] }), part(new THREE.TorusGeometry(0.048, 0.009, 6, 16), 0x2a1a14, { p: [-0.075, 1.58, 0.205] }), part(new THREE.TorusGeometry(0.048, 0.009, 6, 16), 0x2a1a14, { p: [0.075, 1.58, 0.205] }), part(PRIM.box, 0x2a1a14, { p: [0, 1.585, 0.21], s: [0.05, 0.012, 0.012] })]) },
  { id: 'wanderer', name: 'Gezgin', build: (k) => k.mesh([...k.personParts({ body: 0xe8a04a, legs: 0x4a3a2a }), part(PRIM.box, 0x6a4a2a, { p: [0, 1.15, -0.32], s: [0.6, 0.7, 0.3] }), part(PRIM.cone, 0xd8b070, { p: [0, 1.9, 0], s: [0.9, 0.3, 0.9] })]) },
  // --- yeni yolcular (figürün önü +z; baş y≈1.55)
  {
    id: 'grandma',
    name: 'Örgücü Nine',
    build: (k) =>
      k.mesh([
        ...k.personParts({ body: 0x8a5aa8, legs: 0x6a4a88, skin: 0xf0d0b0 }),
        part(PRIM.cone, 0x8a5aa8, { p: [0, 0.62, 0], s: [0.62, 0.7, 0.5] }), // etek
        part(PRIM.sphere, 0xe8e8ee, { p: [0, 1.66, -0.05], s: [0.44, 0.3, 0.44] }), // gümüş saç
        part(PRIM.sphere, 0xe8e8ee, { p: [0, 1.82, -0.1], s: 0.16 }), // topuz
        part(new THREE.TorusGeometry(0.05, 0.008, 6, 14), 0x3a2a2a, { p: [-0.08, 1.57, 0.2] }), // gözlük
        part(new THREE.TorusGeometry(0.05, 0.008, 6, 14), 0x3a2a2a, { p: [0.08, 1.57, 0.2] }),
        part(PRIM.sphere, 0xff8ab0, { p: [0.18, 0.95, 0.22], s: 0.14 }), // yün yumağı
        part(PRIM.cyl, 0xd8c8a0, { p: [0.12, 1.0, 0.25], r: [0, 0, 0.9], s: [0.015, 0.3, 0.015] }), // şiş
      ]),
  },
  {
    id: 'businessman',
    name: 'Telaşlı Memur',
    build: (k) =>
      k.mesh([
        ...k.personParts({ body: 0x4a4e5a, legs: 0x3a3e48, skin: 0xe8b890 }),
        part(PRIM.box, 0xf4f0e8, { p: [0, 1.2, 0.16], s: [0.14, 0.24, 0.02] }), // gömlek
        part(PRIM.box, 0xc83a3a, { p: [0, 1.15, 0.175], s: [0.05, 0.22, 0.01] }), // kravat
        part(PRIM.cyl, 0x2a2a30, { p: [0, 1.76, 0], s: [0.46, 0.04, 0.46] }), // melon şapka kenarı
        part(PRIM.sphere, 0x2a2a30, { p: [0, 1.8, 0], s: [0.34, 0.24, 0.34] }),
        part(PRIM.box, 0x5a3a24, { p: [0.42, 0.6, 0.05], s: [0.12, 0.3, 0.38] }), // evrak çantası
        part(PRIM.box, 0xd9a441, { p: [0.42, 0.77, 0.05], s: [0.04, 0.03, 0.12] }),
      ]),
  },
  {
    id: 'painter',
    name: 'Bereli Ressam',
    build: (k) =>
      k.mesh([
        ...k.personParts({ body: 0xf4f0e8, legs: 0x2a3a5a, skin: 0xc89070 }),
        ...[0.85, 1.0, 1.15].map((y) => part(PRIM.cyl, 0x2a3a6a, { p: [0, y, 0], s: [0.49, 0.05, 0.35] })), // çizgili tişört
        part(PRIM.sphere, 0xc8323a, { p: [0.04, 1.75, 0], r: [0, 0, -0.25], s: [0.46, 0.14, 0.44] }), // bere
        part(PRIM.cyl, 0xc89a5a, { p: [-0.36, 1.0, 0.22], r: [Math.PI / 2, 0, 0], s: [0.34, 0.02, 0.26] }), // palet
        ...[0xff4a4a, 0x4aa8ff, 0xffd34a, 0x4ad87a].map((c, i) => part(PRIM.sphere, c, { p: [-0.42 + (i % 2) * 0.1, 1.012, 0.16 + Math.floor(i / 2) * 0.1], s: 0.05 })),
      ]),
  },
  {
    id: 'sailor',
    name: 'Yaşlı Denizci',
    build: (k) =>
      k.mesh([
        ...k.personParts({ body: 0x2a3a6a, legs: 0x2a2a3a, skin: 0xd8a878 }),
        part(PRIM.sphere, 0xf0f0f0, { p: [0, 1.44, 0.12], s: [0.34, 0.26, 0.24] }), // ak sakal
        part(PRIM.cyl, 0xf4f4f4, { p: [0, 1.78, 0], s: [0.4, 0.1, 0.4] }), // kaptan şapkası
        part(PRIM.cyl, 0x1a1a2a, { p: [0, 1.73, 0.12], r: [0.35, 0, 0], s: [0.3, 0.02, 0.18] }), // siperlik
        part(PRIM.box, 0xd9a441, { p: [0, 1.79, 0.2], s: [0.08, 0.05, 0.01] }), // arma
        part(PRIM.cyl, 0x6a3a1a, { p: [0.12, 1.45, 0.28], r: [Math.PI / 2, 0, 0], s: [0.04, 0.14, 0.04] }), // pipo
        part(PRIM.cyl, 0x6a3a1a, { p: [0.12, 1.5, 0.35], s: [0.06, 0.07, 0.06] }),
      ]),
  },
  {
    id: 'chef',
    name: 'Gezgin Aşçı',
    build: (k) =>
      k.mesh([
        ...k.personParts({ body: 0xf8f8f8, legs: 0x3a3a3a, skin: 0xe8c0a0, wide: 1.15 }),
        part(PRIM.cyl, 0xffffff, { p: [0, 1.88, 0], s: [0.36, 0.3, 0.36] }), // aşçı şapkası
        part(PRIM.sphere, 0xffffff, { p: [0, 2.06, 0], s: [0.46, 0.22, 0.46] }),
        part(PRIM.box, 0xc8323a, { p: [0, 1.3, 0.17], s: [0.3, 0.05, 0.02] }), // fular
        part(PRIM.box, 0xe8e0d0, { p: [0, 0.85, 0.17], s: [0.42, 0.45, 0.02] }), // önlük
        part(PRIM.box, 0x3a2a1a, { p: [0, 1.5, 0.21], s: [0.16, 0.03, 0.02] }), // bıyık
      ]),
  },
  {
    id: 'scientist',
    name: 'Dalgın Bilgin',
    build: (k) =>
      k.mesh([
        ...k.personParts({ body: 0xf0f4f4, legs: 0x5a4a3a, skin: 0xf0c8a0 }),
        ...Array.from({ length: 6 }, (_, i) => part(PRIM.sphere, 0xe8e8e8, { p: [Math.cos(i) * 0.2, 1.72 + (i % 2) * 0.05, Math.sin(i) * 0.15 - 0.03], s: 0.16 })), // dağınık saç
        part(PRIM.box, 0x2a2a2a, { p: [0, 1.6, 0.2], s: [0.3, 0.07, 0.03] }), // gözlük
        ...[-0.08, 0.08].map((x) => part(PRIM.cyl, 0x7ac8ff, { p: [x, 1.6, 0.215], r: [Math.PI / 2, 0, 0], s: [0.07, 0.01, 0.07] })),
        part(PRIM.cyl, 0x8ff0b4, { p: [0.36, 0.95, 0.18], s: [0.08, 0.2, 0.08] }), // tüp
        part(PRIM.box, 0x4a8ad8, { p: [-0.1, 1.15, 0.17], s: [0.05, 0.12, 0.01] }), // kalem cebi
      ]),
  },
  {
    id: 'musician',
    name: 'Gezgin Müzisyen',
    build: (k) =>
      k.mesh([
        ...k.personParts({ body: 0x2a6a5a, legs: 0x3a2a1a, skin: 0x8a5a3a }),
        part(PRIM.cyl, 0x6a4a2a, { p: [0, 1.78, 0], s: [0.5, 0.04, 0.5] }), // fötr kenarı
        part(PRIM.cyl, 0x6a4a2a, { p: [0, 1.86, 0], s: [0.32, 0.16, 0.32] }),
        part(PRIM.box, 0xd9a441, { p: [0, 1.83, 0], s: [0.33, 0.03, 0.33] }), // şerit
        part(PRIM.sphere, 0x4a2a1a, { p: [0, 0.95, -0.28], s: [0.42, 0.55, 0.16] }), // sırtta gitar kılıfı
        part(PRIM.box, 0x4a2a1a, { p: [0, 1.5, -0.28], s: [0.1, 0.55, 0.1] }),
        part(PRIM.box, 0xc8a040, { p: [0.2, 1.05, 0.12], r: [0, 0, 0.8], s: [0.03, 0.5, 0.02] }), // kayış
      ]),
  },
  {
    id: 'teddyKid',
    name: 'Ayıcıklı Çocuk',
    build: (k) =>
      k.mesh([
        ...k.personParts({ body: 0xffd36b, legs: 0x4a7ad8, skin: 0xf2c9a0, scale: 0.7 }),
        part(PRIM.sphere, 0x8a5a3a, { p: [0, 1.17, 0.02], s: [0.32, 0.18, 0.32] }), // saç
        part(PRIM.sphere, 0xa8784a, { p: [0.12, 0.72, 0.2], s: [0.2, 0.24, 0.16] }), // oyuncak ayı gövde
        part(PRIM.sphere, 0xa8784a, { p: [0.12, 0.9, 0.22], s: 0.15 }), // baş
        ...[-0.05, 0.05].map((dx) => part(PRIM.sphere, 0xa8784a, { p: [0.12 + dx, 0.98, 0.22], s: 0.06 })), // kulaklar
      ]),
  },
  {
    id: 'traveler2',
    name: 'Fotoğrafçı Turist',
    build: (k) =>
      k.mesh([
        ...k.personParts({ body: 0xff8a5a, legs: 0xe8d8b0, skin: 0xf4d0b0 }),
        ...[0xffd34a, 0x4ad8a8, 0xff5a8a].map((c, i) => part(PRIM.sphere, c, { p: [-0.1 + i * 0.1, 1.05 - (i % 2) * 0.15, 0.17], s: 0.07 })), // çiçekli gömlek
        part(PRIM.cyl, 0xf0e0a0, { p: [0, 1.76, 0], s: [0.58, 0.03, 0.58] }), // hasır şapka
        part(PRIM.cyl, 0xf0e0a0, { p: [0, 1.83, 0], s: [0.3, 0.13, 0.3] }),
        part(PRIM.box, 0x2a2a30, { p: [0, 1.1, 0.22], s: [0.18, 0.12, 0.08] }), // boyundaki fotoğraf makinesi
        part(PRIM.cyl, 0x1a1a1a, { p: [0, 1.1, 0.28], r: [Math.PI / 2, 0, 0], s: [0.07, 0.06, 0.07] }),
        part(PRIM.box, 0x1a1a1a, { p: [0, 1.4, 0.2], s: [0.3, 0.06, 0.03] }), // güneş gözlüğü
      ]),
  },
  {
    id: 'grandpa',
    name: 'Bastonlu Dede',
    build: (k) =>
      k.mesh([
        ...k.personParts({ body: 0x6a5a4a, legs: 0x4a4038, skin: 0xe8c0a0 }),
        part(PRIM.cyl, 0x5a4a3a, { p: [0, 1.76, 0.03], r: [0.15, 0, 0], s: [0.44, 0.08, 0.46] }), // kasket
        part(PRIM.box, 0xe8e8e8, { p: [0, 1.48, 0.21], s: [0.2, 0.04, 0.03] }), // beyaz bıyık
        part(PRIM.cyl, 0x4a2a1a, { p: [0.36, 0.5, 0.15], s: [0.035, 1.0, 0.035] }), // baston
        part(PRIM.sphere, 0xd9a441, { p: [0.36, 1.0, 0.15], s: 0.07 }),
        part(PRIM.box, 0x8a2a2a, { p: [0, 1.3, 0.16], s: [0.25, 0.08, 0.04] }), // papyon / fular
      ]),
  },
];

const RARE_LOOKS = [
  {
    id: 'starCat',
    name: 'Yıldız Kedisi',
    build: (k) => {
      const g = new THREE.Group();
      g.add(k.mesh([part(PRIM.sphere, 0x2a1a4a, { p: [0, 0.7, 0], s: [1.0, 0.8, 1.3] }), part(PRIM.sphere, 0x2a1a4a, { p: [0, 1.4, 0.4], s: 0.75 }), part(PRIM.cone, 0x2a1a4a, { p: [-0.22, 1.85, 0.4], s: [0.2, 0.35, 0.2] }), part(PRIM.cone, 0x2a1a4a, { p: [0.22, 1.85, 0.4], s: [0.2, 0.35, 0.2] }), part(PRIM.capsule, 0x2a1a4a, { p: [0, 1.1, -0.7], r: [0.8, 0, 0], s: [0.12, 0.6, 0.12] })]));
      g.add(k.glowMesh([part(PRIM.sphere, 0xfff2a0, { p: [-0.16, 1.48, 0.72], s: 0.12 }), part(PRIM.sphere, 0xfff2a0, { p: [0.16, 1.48, 0.72], s: 0.12 }), ...Array.from({ length: 6 }, (_, i) => part(PRIM.octa, 0xffe8a0, { p: [Math.cos(i) * 0.5, 0.6 + (i % 3) * 0.3, Math.sin(i) * 0.6], s: 0.1 }))], 3));
      return g;
    },
  },
  {
    id: 'dreamFox',
    name: 'Rüya Tilkisi',
    build: (k) => {
      const g = new THREE.Group();
      g.add(k.mesh([part(PRIM.sphere, 0xff8a4a, { p: [0, 0.75, 0], s: [0.9, 0.8, 1.4] }), part(PRIM.sphere, 0xff8a4a, { p: [0, 1.35, 0.55], s: 0.7 }), part(PRIM.cone, 0xffffff, { p: [0, 1.25, 0.95], r: [Math.PI / 2, 0, 0], s: [0.3, 0.45, 0.3] }), part(PRIM.cone, 0xff8a4a, { p: [-0.22, 1.8, 0.5], s: [0.2, 0.4, 0.15] }), part(PRIM.cone, 0xff8a4a, { p: [0.22, 1.8, 0.5], s: [0.2, 0.4, 0.15] })]));
      g.add(k.glowMesh([part(PRIM.sphere, 0xb8f0ff, { p: [0, 1.0, -1.0], s: [0.5, 0.5, 1.1] })], 2.2));
      return g;
    },
  },
  {
    id: 'moonOwl',
    name: 'Ay Baykuşu',
    build: (k) => {
      const g = new THREE.Group();
      g.add(k.mesh([part(PRIM.sphere, 0xc8c0e8, { p: [0, 1.0, 0], s: [1.1, 1.4, 1.0] }), part(PRIM.cone, 0xa8a0d8, { p: [-0.3, 1.8, 0], s: [0.18, 0.35, 0.18] }), part(PRIM.cone, 0xa8a0d8, { p: [0.3, 1.8, 0], s: [0.18, 0.35, 0.18] }), part(PRIM.cone, 0xffc04a, { p: [0, 1.15, 0.5], r: [Math.PI / 2, 0, 0], s: [0.12, 0.2, 0.12] })]));
      g.add(k.glowMesh([part(PRIM.sphere, 0xffe8a0, { p: [-0.22, 1.35, 0.45], s: 0.26 }), part(PRIM.sphere, 0xffe8a0, { p: [0.22, 1.35, 0.45], s: 0.26 })], 3));
      return g;
    },
  },
];

const MYSTERY_LOOK = {
  id: 'mystery',
  name: 'Gizemli Yolcu',
  build: (k) => {
    const g = new THREE.Group();
    g.add(k.mesh([part(PRIM.cone, 0x2a1a3a, { p: [0, 1.05, 0], s: [1.1, 2.1, 1.0] }), part(PRIM.sphere, 0x2a1a3a, { p: [0, 1.85, 0], s: 0.6 })]));
    const q = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: kit.textTexture('?', { w: 128, h: 128, font: 'bold 110px Nunito, sans-serif', color: '#e8d8ff' }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    q.position.set(0, 2.9, 0);
    g.add(q, k.glowMesh([part(PRIM.sphere, 0xb49bff, { p: [-0.15, 1.85, 0.42], s: 0.1 }), part(PRIM.sphere, 0xb49bff, { p: [0.15, 1.85, 0.42], s: 0.1 })], 4));
    g.userData.billboard = q;
    return g;
  },
};

const GHOST_LOOK = {
  id: 'ghost',
  name: 'Hayalet Yolcu',
  build: (k) => {
    const m = new THREE.Mesh(kit.merge([...k.personParts({ body: 0x9affd8, legs: 0x7affc8, skin: 0xcffff0 }), part(PRIM.cone, 0x9affd8, { p: [0, 0.5, 0], s: [0.9, 1.0, 0.7] })]), k.ghostMaterial());
    return m;
  },
};

/** Yolcu türüne ve biyoma göre görünüm seçimi (tren içi NPC'ler de kullanır). */
export function passengerLook(variant, biome) {
  const biomeLooks = biomePassengers(biome);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  switch (variant) {
    case 'biome':
    case 'vip':
      return biomeLooks.length ? pick(biomeLooks) : GENERIC_LOOKS[0];
    case 'rare':
      return pick(RARE_LOOKS);
    case 'mystery':
      return MYSTERY_LOOK;
    case 'ghost':
      return GHOST_LOOK;
    default:
      return Math.random() < 0.35 && biomeLooks.length ? pick(biomeLooks) : pick(GENERIC_LOOKS);
  }
}

/** Yolcu figürü üret (hata olursa genel görünüm). */
/** Kayıttan geri yükleme: görünüm kimliğiyle aynı figürü bul (bulunamazsa null) */
export function lookById(id, biome) {
  if (!id) return null;
  const pools = [GENERIC_LOOKS, RARE_LOOKS, [MYSTERY_LOOK, GHOST_LOOK], biomePassengers(biome)];
  for (const p of pools) for (const l of p) if (l.id === id) return l;
  return null;
}

export const FIG_SCALE = 0.92; // tren içi yolcu ölçeği
const SEAT_TOP = 0.52; // koltuk minderinin zeminden yüksekliği
const SEAT_BACK = -0.2; // arkalığın iç yüzü (figür yerel z, ölçeklenmeden)

const _bb = (g) => {
  if (!g.boundingBox) g.computeBoundingBox();
  return g.boundingBox;
};
const _refresh = (g) => {
  g.computeBoundingBox();
  g.computeBoundingSphere();
};

/**
 * Model kitini saran vekil: kişi parçalarını etiketler, şapkayı başa oturtur ve oturuşta
 * koltuğa giren parçaları (yere sarkan etek/asa, sırttaki çanta, yandaki eşyalar) düzenler.
 */
function figureKit(pose) {
  const ctx = { pose, head: null, hat: null, legTop: null, s: 1 };
  const personParts = (o = {}) => {
    const arr = kit.personParts({ ...o, pose });
    arr.forEach((g, i) => (g.userData.fig = i < 2 ? 'leg' : i === 5 ? 'head' : 'body'));
    const s = (ctx.s = o.scale ?? 1);
    const w = o.wide ?? 1;
    // sağ el (bilet burada tutulur) — kit.personParts ile aynı konumlar
    ctx.hand ??= pose === 'sit' ? [(0.31 * w - 0.02) * s, 0.79 * s, 0.25 * s] : [(0.33 * w - 0.06) * s, 0.76 * s, 0.02 * s];
    return arr;
  };
  const prep = (parts) => processParts(parts, ctx);
  return { ctx, k: { ...kit, personParts, mesh: (p, o) => kit.mesh(prep(p), o), glowMesh: (p, i) => kit.glowMesh(prep(p), i), merge: (p) => kit.merge(prep(p)) } };
}

function processParts(parts, ctx) {
  const head = parts.find((g) => g.userData.fig === 'head');
  if (head) {
    const b = _bb(head);
    const r = (b.max.y - b.min.y) / 2;
    ctx.head = { cx: (b.min.x + b.max.x) / 2, cz: (b.min.z + b.max.z) / 2, cy: (b.min.y + b.max.y) / 2, r, top: b.max.y };
  }
  for (const g of parts) if (g.userData.fig === 'leg') ctx.legTop = Math.max(ctx.legTop ?? -Infinity, _bb(g).max.y);
  // ---- şapka: başın üstünde havada duran geniş parçalar başa oturtulur, tepesi başı örter
  const h = ctx.head;
  if (h) {
    const near = (b) => b.min.y >= h.top - 0.1 && b.min.y < h.top + 0.7 && Math.abs((b.min.x + b.max.x) / 2 - h.cx) < 0.42 && Math.abs((b.min.z + b.max.z) / 2 - h.cz) < 0.42;
    if (ctx.hat === null) {
      const cands = parts.filter((g) => !g.userData.fig && near(_bb(g)));
      const wide = cands.some((g) => {
        const b = _bb(g);
        return b.max.x - b.min.x >= 0.28 && b.max.z - b.min.z >= 0.28;
      });
      if (wide) {
        const minY = Math.min(...cands.map((g) => _bb(g).min.y));
        const maxY = Math.max(...cands.map((g) => _bb(g).max.y));
        ctx.hat = Math.max(0, Math.min(minY - (h.cy + h.r * 0.45), maxY - (h.top + 0.03)));
      } else ctx.hat = 0;
    }
    if (ctx.hat > 0.004) {
      for (const g of parts) {
        if (g.userData.fig || !near(_bb(g))) continue;
        g.translate(0, -ctx.hat, 0);
        _refresh(g);
        // tepe/kenar başın o yükseklikteki genişliğinden dar kalmasın (baş şapkadan taşmasın)
        const b = g.boundingBox;
        const dy = b.min.y - h.cy;
        const need = Math.sqrt(Math.max(0, h.r * h.r - dy * dy)) + 0.012;
        const half = Math.min(b.max.x - b.min.x, b.max.z - b.min.z) / 2;
        if (half > 0.05 && half < need && need / half < 1.6) {
          const f = need / half;
          g.translate(-h.cx, 0, -h.cz);
          g.scale(f, 1, f);
          g.translate(h.cx, 0, h.cz);
          _refresh(g);
        }
      }
    }
  }
  if (ctx.pose !== 'sit' || ctx.legTop == null) return parts;
  // ---- oturuş: kalça altına sarkan, sırta taşan ve yana çıkan parçalar
  const hip = ctx.legTop - 0.1 * ctx.s;
  const out = [];
  for (const g of parts) {
    if (g.userData.fig) {
      out.push(g);
      continue;
    }
    let b = _bb(g);
    const cx = (b.min.x + b.max.x) / 2;
    if (b.max.y < hip + 0.03) continue; // tamamen kalça altında (ayakkabı, yer sisi, fener)
    if (Math.abs(cx) > 0.4) continue; // yanda tutulan asa, valiz, fener (oturunca bırakılmış sayılır)
    if (b.max.z < -0.15 && b.min.y < 1.3) continue; // sırttaki çanta: oturunca yanına konmuş sayılır
    if (b.min.y < hip - 0.05) {
      // uzun etek/cüppe/pelerin: alt ucu kucağa kadar kısalır
      const top = b.max.y;
      const k = (top - (hip - 0.05)) / (top - b.min.y);
      g.translate(0, -top, 0);
      g.scale(1, k, 1);
      g.translate(0, top, 0);
      _refresh(g);
      b = g.boundingBox;
    }
    if (b.min.z < SEAT_BACK - 0.01 && b.min.y < 1.3) {
      // arkalığa giren kısım öne sıkıştırılır
      const zmax = b.max.z;
      const k = (zmax - (SEAT_BACK - 0.01)) / (zmax - b.min.z);
      g.translate(0, 0, -zmax);
      g.scale(1, 1, k);
      g.translate(0, 0, zmax);
      _refresh(g);
    }
    out.push(g);
  }
  return out;
}

let ticketGeo = null;
/** Yolcunun elindeki tren bileti: krem kart, kırmızı şerit, yazı çizgileri, delik çentikleri */
function ticketModel() {
  ticketGeo ??= kit.merge([
    part(PRIM.box, 0xf4ecd4, { s: [0.1, 0.14, 0.004] }),
    part(PRIM.box, 0xc8323a, { p: [0, 0.05, 0.003], s: [0.1, 0.03, 0.002] }),
    part(PRIM.box, 0xc8323a, { p: [0, 0.05, -0.003], s: [0.1, 0.03, 0.002] }),
    ...[0.0, -0.022, -0.044].map((y) => part(PRIM.box, 0x6a5a4a, { p: [-0.008, y, 0.003], s: [0.06 - (y === -0.022 ? 0.02 : 0), 0.007, 0.002] })),
    part(PRIM.box, 0xd9a441, { p: [0.032, -0.042, 0.003], s: [0.02, 0.02, 0.002] }),
  ]);
  const m = new THREE.Mesh(ticketGeo, kit.std());
  return m;
}

/** Yalnızca katı meshlerin sınırları (hale/ışıltı ve saydam pano hariç) */
function solidBox(obj) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const tmp = new THREE.Box3();
  obj.traverse((o) => {
    if (!o.isMesh || o.isSprite) return;
    if (o.material?.blending === THREE.AdditiveBlending || o.material?.depthWrite === false) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    tmp.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    box.union(tmp);
  });
  return box;
}

function buildPose(look, pose) {
  const { ctx, k } = figureKit(pose);
  let obj;
  try {
    obj = look.build(k);
  } catch (err) {
    console.error('[Passenger] figür oluşturulamadı:', look.id, err);
    return null;
  }
  return { obj, ctx };
}

/** Yolcu figürü (ayakta duruş). Dönüş: { look, obj } — obj'nin ayak tabanı y≈0 */
export function buildPassengerFigure(variant, biome, lookId = null) {
  let look = lookById(lookId, biome) || passengerLook(variant, biome);
  let r = buildPose(look, 'stand');
  if (!r) {
    look = GENERIC_LOOKS[0];
    r = buildPose(look, 'stand');
  }
  return { look, obj: r.obj };
}

/**
 * Tren içi yolcu: oturuş ve ayakta duruş figürleri tek grupta. grup.userData.setPose('sit'|'stand').
 * Oturuşta kalça minderin üstünde, bacaklar bükük; insan olmayanlar koltuğa sığacak kadar küçültülür.
 */
export function buildNpcFigure(variant, biome, lookId = null) {
  let look = lookById(lookId, biome) || passengerLook(variant, biome);
  let sit = buildPose(look, 'sit');
  let stand = sit && buildPose(look, 'stand');
  if (!sit || !stand) {
    look = GENERIC_LOOKS[0];
    sit = buildPose(look, 'sit');
    stand = buildPose(look, 'stand');
  }
  const root = new THREE.Group();
  stand.obj.scale.setScalar(FIG_SCALE);
  sit.obj.scale.setScalar(FIG_SCALE);
  if (sit.ctx.legTop != null) {
    // uyluğun alt yüzü minderin üstünde
    sit.obj.position.y = SEAT_TOP - (sit.ctx.legTop - 0.21 * sit.ctx.s) * FIG_SCALE;
  } else {
    // bacaksız/dört ayaklı figürler: koltuğa sığdır, arkalığa yasla
    let b = solidBox(sit.obj);
    const f = Math.min(1, 0.8 / Math.max(0.01, b.max.x - b.min.x), 0.72 / Math.max(0.01, b.max.z - b.min.z));
    sit.obj.scale.multiplyScalar(f);
    b = solidBox(sit.obj);
    sit.obj.position.x -= (b.min.x + b.max.x) / 2;
    sit.obj.position.z += SEAT_BACK * FIG_SCALE + 0.02 - b.min.z;
    sit.obj.position.y += SEAT_TOP - b.min.y;
  }
  root.add(sit.obj, stand.obj);
  stand.obj.visible = false;
  // elde tutulan bilet (her duruşta elin üstünde)
  const tickets = [sit, stand].map((r) => {
    const t = ticketModel();
    const h = r.ctx.hand;
    if (h) t.position.set(h[0] + 0.01, h[1] + 0.085, h[2] + 0.03);
    else t.position.set(0.18, 0.95, 0.35);
    t.rotation.z = -0.15;
    t.visible = false;
    r.obj.add(t);
    return t;
  });
  root.userData.setTicket = (on) => {
    for (const t of tickets) t.visible = on && t.parent.visible;
  };
  root.userData.ticket = () => tickets.find((t) => t.parent.visible);
  root.userData.pose = 'sit';
  root.userData.setPose = (p) => {
    root.userData.pose = p;
    sit.obj.visible = p === 'sit';
    stand.obj.visible = p !== 'sit';
  };
  return { look, obj: root };
}

function padGeometry() {
  return new THREE.RingGeometry(0.75, 1.05, 28).rotateX(-Math.PI / 2);
}

export class PassengerManager {
  constructor(scene, bus, particles) {
    this.scene = scene;
    this.bus = bus;
    this.particles = particles;
    this.group = new THREE.Group();
    this.group.name = 'passengers';
    scene.add(this.group);
    this.pools = new Map();
    this.list = [];
    this.padGeo = padGeometry();
    this.padMats = {};
    for (const [k, v] of Object.entries(PASSENGER_INFO)) this.padMats[k] = new THREE.MeshBasicMaterial({ color: new THREE.Color(v.color).multiplyScalar(1.6), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
    this.crownGeo = kit.merge([part(new THREE.CylinderGeometry(0.28, 0.32, 0.22, 8, 1, true), 0xffd36b, {}), ...Array.from({ length: 5 }, (_, i) => part(PRIM.cone, 0xffe48a, { p: [Math.cos((i / 5) * 6.28) * 0.28, 0.2, Math.sin((i / 5) * 6.28) * 0.28], s: [0.1, 0.22, 0.1] }))]);
    this.time = 0;
    this.collected = 0;
  }

  reset() {
    for (const p of this.list) this._release(p);
    this.list.length = 0;
  }

  _look(variant, biome) {
    const biomeLooks = biomePassengers(biome);
    switch (variant) {
      case 'biome':
      case 'vip':
        return biomeLooks.length ? biomeLooks[Math.floor(Math.random() * biomeLooks.length)] : GENERIC_LOOKS[0];
      case 'rare':
        return RARE_LOOKS[Math.floor(Math.random() * RARE_LOOKS.length)];
      case 'mystery':
        return MYSTERY_LOOK;
      case 'ghost':
        return GHOST_LOOK;
      default:
        return Math.random() < 0.35 && biomeLooks.length ? biomeLooks[Math.floor(Math.random() * biomeLooks.length)] : GENERIC_LOOKS[Math.floor(Math.random() * GENERIC_LOOKS.length)];
    }
  }

  _acquire(look, variant) {
    const key = look.id;
    const pool = this.pools.get(key);
    let holder;
    if (pool && pool.length) holder = pool.pop();
    else {
      holder = new THREE.Group();
      const figure = (buildPose(look, 'stand') || buildPose(GENERIC_LOOKS[0], 'stand')).obj;
      holder.add(figure);
      holder.userData.figure = figure;
      holder.userData.key = key;
      const pad = new THREE.Mesh(this.padGeo, this.padMats.normal);
      pad.position.y = 0.32;
      holder.add(pad);
      holder.userData.pad = pad;
      const crown = new THREE.Mesh(this.crownGeo, kit.glowMaterial(1.8));
      crown.position.y = 2.15;
      holder.add(crown);
      holder.userData.crown = crown;
    }
    holder.userData.pad.material = this.padMats[variant] || this.padMats.normal;
    holder.userData.crown.visible = variant === 'vip';
    holder.visible = true;
    holder.scale.setScalar(1);
    holder.userData.figure.position.set(0, 0, 0);
    holder.userData.figure.rotation.set(0, 0, 0);
    return holder;
  }

  _release(p) {
    this.group.remove(p.obj);
    p.obj.visible = false;
    const key = p.obj.userData.key;
    if (!this.pools.has(key)) this.pools.set(key, []);
    this.pools.get(key).push(p.obj);
  }

  add(spec) {
    const look = this._look(spec.variant, spec.biome);
    const obj = this._acquire(look, spec.variant);
    const x = laneX(spec.lane) + (Math.random() - 0.5) * 0.3;
    obj.position.set(x, 0, -spec.d);
    obj.rotation.y = Math.PI * (0.9 + Math.random() * 0.2) - Math.PI;
    this.group.add(obj);
    const p = { ...spec, look, obj, x, state: spec.hidden ? 'hidden' : 'waiting', t: Math.random() * 6, revealT: 0, phase: Math.random() * 6 };
    if (p.state === 'hidden') obj.visible = false;
    this.list.push(p);
    return p;
  }

  /** Düdük: hayaletleri görünür yapar, yakındaki özel yolcuları çağırır. */
  whistle(trainD, range) {
    let revealed = 0;
    let called = 0;
    for (const p of this.list) {
      const rem = p.d - trainD;
      if (rem < -2 || rem > range) continue;
      if (p.state === 'hidden') {
        p.state = 'waiting';
        p.obj.visible = true;
        p.revealT = 0.001;
        revealed++;
        this.particles.glow.emit({ x: p.x, y: 1.4, z: -p.d, count: 20, speed: 3, color: 0x9affd8, color2: 0xffffff, life: 0.9, size: 0.45 });
      }
      if (p.state === 'waiting' && ['vip', 'rare', 'mystery', 'ghost'].includes(p.variant) && rem < range * 0.45) {
        p.called = true;
        called++;
      }
    }
    return { revealed, called };
  }

  clearAfter(d) {
    this.list = this.list.filter((p) => {
      if (p.d >= d) {
        this._release(p);
        return false;
      }
      return true;
    });
  }

  /**
   * @param {object} o { trainD, path, magnet, trainPos }
   * @param {Array} collected çıktı: toplanan yolcular
   */
  update(dt, o, collected) {
    this.time += dt;
    const t = this.time;
    const trainX = o.path.xAt(o.trainD);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      const rem = p.d - o.trainD;
      if (rem < -GAME.cleanupBehind) {
        this._release(p);
        this.list.splice(i, 1);
        continue;
      }
      const fig = p.obj.userData.figure;
      if (p.state === 'waiting' || p.state === 'hidden') {
        p.t += dt;
        // bekleme animasyonu: zıplama ve el sallama
        fig.position.y = Math.abs(Math.sin(p.t * 3 + p.phase)) * (p.variant === 'vip' || p.variant === 'rare' ? 0.35 : 0.18);
        fig.rotation.z = Math.sin(p.t * 6 + p.phase) * 0.08;
        if (p.revealT > 0) {
          p.revealT += dt;
          p.obj.scale.setScalar(Math.min(1, p.revealT * 3));
        }
        if (p.obj.userData.crown.visible) p.obj.userData.crown.rotation.y = t * 2;
        if (p.state === 'hidden') {
          // hafif titreşim: yalnızca dikkatli bakan görür
          continue;
        }
        const inLane = Math.abs(trainX - p.x) < 2.3 && rem <= 1.5 && rem > -3;
        const called = p.called && rem < 28 && rem > -3;
        if (inLane || called) {
          p.state = 'boarding';
          p.bt = 0;
          p.from = p.obj.position.clone();
          collected.push(p);
        } else if (rem < -3) {
          p.state = 'missed';
        }
      } else if (p.state === 'boarding') {
        p.bt += dt;
        const k = Math.min(1, p.bt / 0.42);
        const tx = o.trainPos.x;
        const tz = o.trainPos.z + 9 + Math.min(3, o.wagonCount) * 3;
        p.obj.position.set(p.from.x + (tx - p.from.x) * k, p.from.y + Math.sin(k * Math.PI) * 3 + k * 1.5, p.from.z + (tz - p.from.z) * k);
        p.obj.scale.setScalar(Math.max(0.01, 1 - k * 0.85));
        fig.rotation.y += dt * 12;
        if (k >= 1) {
          this._release(p);
          this.list.splice(i, 1);
        }
      } else if (p.state === 'missed') {
        fig.rotation.z = Math.sin(t * 8) * 0.2;
      }
    }
  }

  get count() {
    return this.list.length;
  }
}
