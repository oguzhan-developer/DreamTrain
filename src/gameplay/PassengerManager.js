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
  // --- Gövde yüzeyi: ön z ≈ 0.17 (y 0.8–1.2), x yönünde elips; ayrıntılar bu yüzeye yatık oturur.
  // Şapka kuralı: geniş şapka parçalarının hepsi y ≥ 1.66'dan başlar (birlikte başa oturtulur); kep/saç yarım küreleri daha aşağıdan başlar.
  {
    id: 'traveler',
    name: 'Rüya Yolcusu',
    build: (k) => {
      const R = Math.PI / 2;
      return k.mesh([
        ...k.personParts({ body: 0x4a7ad8, legs: 0x2a2a3a, skin: 0xf2c9a0 }),
        // mavi seyahat ceketi: yaka, fermuar, cepler, kemer
        part(PRIM.torus, 0x2f55a8, { p: [0, 1.34, 0], r: [R, 0, 0], s: [0.34, 0.28, 0.5] }),
        part(PRIM.box, 0x1f2a4a, { p: [0, 1.0, 0.168], s: [0.02, 0.55, 0.012] }),
        ...[-1, 1].flatMap((x) => [
          part(PRIM.box, 0x3a68c0, { p: [x * 0.07, 1.1, 0.171], s: [0.09, 0.08, 0.02] }), // göğüs cebi
          part(PRIM.box, 0x2f55a8, { p: [x * 0.07, 1.148, 0.171], s: [0.095, 0.022, 0.024] }), // cep kapağı
          part(PRIM.box, 0x5a3a24, { p: [x * 0.16, 1.08, 0.134], s: [0.04, 0.36, 0.014] }), // sırt çantası askısı
        ]),
        part(PRIM.torus, 0x2a1a10, { p: [0, 0.78, 0], r: [R, 0, 0], s: [0.49, 0.355, 0.2] }),
        part(PRIM.box, 0xd9a441, { p: [0, 0.78, 0.18], s: [0.06, 0.045, 0.015] }),
        // sırt çantası: gövde, kapak, uyku matı, yan cep
        part(PRIM.box, 0x8a5a3a, { p: [0, 1.08, -0.26], s: [0.34, 0.46, 0.18] }),
        part(PRIM.box, 0xa8703f, { p: [0, 1.3, -0.26], s: [0.35, 0.08, 0.2] }),
        part(PRIM.cyl, 0x3a8a6a, { p: [0, 1.33, -0.25], r: [0, 0, R], s: [0.09, 0.38, 0.09] }),
        part(PRIM.box, 0x7a4a2a, { p: [0, 0.95, -0.37], s: [0.22, 0.18, 0.06] }),
        // gezgin şapkası: kenar, taç, kubbe, şerit (hepsi y ≥ 1.66)
        part(PRIM.cyl, 0xc8b078, { p: [0, 1.675, 0], s: [0.58, 0.03, 0.58] }),
        part(PRIM.cyl, 0xc8b078, { p: [0, 1.73, 0], s: [0.4, 0.14, 0.4] }),
        part(new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), 0xc8b078, { p: [0, 1.8, 0], s: [0.4, 0.2, 0.4] }),
        part(PRIM.cyl, 0x8a4a2a, { p: [0, 1.68, 0], s: [0.42, 0.035, 0.42] }),
      ]);
    },
  },
  {
    id: 'dreamer',
    name: 'Uykucu',
    build: (k) => {
      const R = Math.PI / 2;
      const skin = 0xf2c9a0;
      return k.mesh([
        ...k.personParts({ body: 0xd88aff, legs: 0xd88aff, skin }),
        // pijama: yaka şeritleri, düğmeler, yıldızlar
        part(PRIM.torus, 0xffffff, { p: [0, 1.34, 0], r: [R, 0, 0], s: [0.33, 0.28, 0.4] }),
        part(PRIM.box, 0xffffff, { p: [0.05, 1.3, 0.152], r: [0, 0, 0.6], s: [0.11, 0.016, 0.012] }),
        part(PRIM.box, 0xffffff, { p: [-0.05, 1.3, 0.152], r: [0, 0, -0.6], s: [0.11, 0.016, 0.012] }),
        ...[1.12, 0.98, 0.84].map((y) => part(PRIM.sphere, 0xffffff, { p: [0, y, 0.174], s: 0.024 })),
        part(PRIM.octa, 0xffe08a, { p: [-0.1, 1.15, 0.162], s: [0.05, 0.05, 0.015] }),
        part(PRIM.octa, 0xffe08a, { p: [0.09, 1.0, 0.162], s: [0.045, 0.045, 0.015] }),
        part(PRIM.octa, 0xffe08a, { p: [-0.08, 0.86, 0.165], s: [0.04, 0.04, 0.015] }),
        // uykulu göz kapakları
        part(PRIM.sphere, skin, { p: [-0.075, 1.598, 0.19], s: [0.072, 0.04, 0.05] }),
        part(PRIM.sphere, skin, { p: [0.075, 1.598, 0.19], s: [0.072, 0.04, 0.05] }),
        // sarılan yastık
        part(PRIM.sphere, 0xfff4fa, { p: [0, 0.98, 0.225], s: [0.4, 0.24, 0.12] }),
        part(PRIM.sphere, 0xb8a0ff, { p: [0, 0.98, 0.232], s: [0.3, 0.15, 0.115] }),
        // uyku şapkası: başa oturan yarım küre + sarkan kuyruk ve ponpon
        part(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), 0x5a3ab8, { p: [0, 1.555, -0.01], r: [-0.55, 0, 0], s: 0.46 }),
        part(PRIM.sphere, 0x5a3ab8, { p: [0, 1.76, -0.11], s: 0.16 }),
        part(PRIM.sphere, 0x5a3ab8, { p: [0, 1.75, -0.2], s: 0.14 }),
        part(PRIM.sphere, 0x5a3ab8, { p: [0, 1.7, -0.27], s: 0.12 }),
        part(PRIM.sphere, 0xfff0a0, { p: [0, 1.62, -0.3], s: 0.13 }),
      ]);
    },
  },
  {
    id: 'reader',
    name: 'Kitap Kurdu',
    build: (k) => {
      const R = Math.PI / 2;
      return k.mesh([
        ...k.personParts({ body: 0x4aa86a, legs: 0x3a3a2a, skin: 0xf2c9a0 }),
        // hırka: şal yaka, kenar şeritleri, gömlek, kravat, cepler
        part(PRIM.torus, 0x2f7a4a, { p: [0, 1.34, 0], r: [R, 0, 0], s: [0.34, 0.28, 0.5] }),
        part(PRIM.box, 0xf0ead8, { p: [0, 1.0, 0.172], s: [0.1, 0.55, 0.01] }),
        part(PRIM.box, 0x3a8a58, { p: [-0.065, 1.0, 0.172], s: [0.03, 0.55, 0.014] }),
        part(PRIM.box, 0x3a8a58, { p: [0.065, 1.0, 0.172], s: [0.03, 0.55, 0.014] }),
        part(PRIM.box, 0x8a2a3a, { p: [0, 1.12, 0.18], s: [0.035, 0.26, 0.012] }),
        part(PRIM.sphere, 0x8a2a3a, { p: [0, 1.255, 0.178], s: [0.05, 0.04, 0.03] }),
        part(PRIM.box, 0x3a8a58, { p: [-0.115, 0.86, 0.15], s: [0.09, 0.09, 0.02] }),
        part(PRIM.box, 0x3a8a58, { p: [0.115, 0.86, 0.15], s: [0.09, 0.09, 0.02] }),
        // yuvarlak çerçeve gözlük
        part(PRIM.torus, 0x6a3a1a, { p: [-0.075, 1.578, 0.207], s: 0.1 }),
        part(PRIM.torus, 0x6a3a1a, { p: [0.075, 1.578, 0.207], s: 0.1 }),
        part(PRIM.box, 0x6a3a1a, { p: [0, 1.59, 0.207], s: [0.05, 0.01, 0.01] }),
        // düzgün kahverengi saç
        part(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), 0x4a3020, { p: [0, 1.555, -0.01], r: [-0.6, 0, 0], s: 0.45 }),
        // elindeki kitap: kapak, sayfa kenarı, sırt, başlık
        part(PRIM.box, 0xc84a3a, { p: [0, 0.98, 0.22], s: [0.29, 0.21, 0.05] }),
        part(PRIM.box, 0xf4ecd8, { p: [0.005, 0.98, 0.22], s: [0.275, 0.225, 0.034] }),
        part(PRIM.box, 0x8a2a22, { p: [-0.15, 0.98, 0.22], s: [0.022, 0.22, 0.054] }),
        part(PRIM.box, 0xd9a441, { p: [0.0, 1.0, 0.2465], s: [0.1, 0.03, 0.004] }),
      ]);
    },
  },
  {
    id: 'wanderer',
    name: 'Gezgin',
    build: (k) => {
      const R = Math.PI / 2;
      return k.mesh([
        ...k.personParts({ body: 0xe8a04a, legs: 0x4a3a2a, skin: 0xe0b088 }),
        // atkı: iki sıra boyun halkası ve sarkan uç
        part(PRIM.torus, 0xd8402a, { p: [0, 1.35, 0], r: [R, 0, 0], s: [0.36, 0.3, 0.6] }),
        part(PRIM.torus, 0xb8301e, { p: [0, 1.29, 0], r: [R, 0, 0], s: [0.4, 0.31, 0.5] }),
        part(PRIM.box, 0xd8402a, { p: [-0.1, 1.12, 0.163], r: [0, 0, 0.06], s: [0.09, 0.3, 0.016] }),
        part(PRIM.box, 0xfff0d0, { p: [-0.1, 0.99, 0.163], r: [0, 0, 0.06], s: [0.09, 0.025, 0.018] }),
        // kemer, kese, matara
        part(PRIM.torus, 0x4a2a14, { p: [0, 0.78, 0], r: [R, 0, 0], s: [0.49, 0.355, 0.2] }),
        part(PRIM.box, 0xd9a441, { p: [0, 0.78, 0.18], s: [0.06, 0.045, 0.015] }),
        part(PRIM.box, 0x6a4a2a, { p: [-0.12, 0.72, 0.161], s: [0.11, 0.1, 0.05] }),
        part(PRIM.box, 0x5a3a1a, { p: [-0.12, 0.775, 0.163], s: [0.115, 0.03, 0.054] }),
        part(PRIM.cyl, 0x6a7a3a, { p: [0.14, 0.7, 0.157], r: [R, 0, 0], s: [0.1, 0.045, 0.1] }),
        part(PRIM.cyl, 0x3a3a22, { p: [0.14, 0.7, 0.185], r: [R, 0, 0], s: [0.04, 0.02, 0.04] }),
        // sırt çantası: çuval, askılar, yatak rulosu
        part(PRIM.sphere, 0x6a4a2a, { p: [0, 1.0, -0.27], s: [0.34, 0.4, 0.22] }),
        part(PRIM.box, 0x4a2a14, { p: [-0.12, 1.1, 0.153], s: [0.04, 0.34, 0.014] }),
        part(PRIM.box, 0x4a2a14, { p: [0.12, 1.1, 0.153], s: [0.04, 0.34, 0.014] }),
        part(PRIM.cyl, 0x8a6a4a, { p: [0, 1.25, -0.25], r: [0, 0, R], s: [0.14, 0.46, 0.14] }),
        part(PRIM.torus, 0x3a2a1a, { p: [0.1, 1.25, -0.25], r: [0, R, 0], s: [0.3, 0.3, 0.1] }),
        // konik hasır şapka (y ≥ 1.66): taç koni + tepe düğümü
        part(PRIM.cone, 0xd8b070, { p: [0, 1.765, 0], s: [0.62, 0.2, 0.62] }),
        part(PRIM.sphere, 0x8a5a2a, { p: [0, 1.875, 0], s: 0.05 }),
      ]);
    },
  },
  {
    id: 'grandma',
    name: 'Örgücü Nine',
    build: (k) => {
      const R = Math.PI / 2;
      return k.mesh([
        ...k.personParts({ body: 0x8a5aa8, legs: 0x6a4a88, skin: 0xf0d0b0 }),
        // etek: belden başlar, bacakların dışına açılır
        part(new THREE.CylinderGeometry(0.245, 0.36, 0.4, 20), 0x7a4a98, { p: [0, 0.5, 0] }),
        part(new THREE.CylinderGeometry(0.357, 0.37, 0.04, 20), 0xe8c8f0, { p: [0, 0.32, 0] }),
        part(PRIM.torus, 0xe8c8f0, { p: [0, 0.72, 0], r: [R, 0, 0], s: [0.47, 0.34, 0.18] }),
        // omuz şalı ve hırka düğmeleri
        part(PRIM.torus, 0xd8a8e8, { p: [0, 1.33, 0], r: [R, 0, 0], s: [0.42, 0.36, 0.7] }),
        ...[1.15, 1.03, 0.91].map((y) => part(PRIM.sphere, 0xe8c8f0, { p: [0, y, 0.173], s: 0.026 })),
        // örgü işi: iki şiş, örülen parça, yün yumağı
        part(PRIM.box, 0xff8ab0, { p: [0, 0.94, 0.19], s: [0.22, 0.14, 0.03] }),
        part(PRIM.box, 0xffc8dc, { p: [0, 0.9, 0.2], s: [0.22, 0.02, 0.032] }),
        part(PRIM.cyl, 0xd8c8a0, { p: [-0.02, 1.0, 0.222], r: [0, 0, 0.9], s: [0.014, 0.34, 0.014] }),
        part(PRIM.cyl, 0xd8c8a0, { p: [0.02, 1.0, 0.226], r: [0, 0, -0.9], s: [0.014, 0.34, 0.014] }),
        part(PRIM.sphere, 0xff6a96, { p: [0.06, 0.76, 0.215], s: 0.12 }),
        // gümüş saç: başa oturan yarım küre, topuz, yan bukleler
        part(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), 0xe8e8ee, { p: [0, 1.555, -0.01], r: [-0.6, 0, 0], s: 0.45 }),
        part(PRIM.sphere, 0xe8e8ee, { p: [0, 1.76, -0.14], s: 0.15 }),
        part(PRIM.sphere, 0xe8e8ee, { p: [-0.2, 1.5, -0.02], s: 0.08 }),
        part(PRIM.sphere, 0xe8e8ee, { p: [0.2, 1.5, -0.02], s: 0.08 }),
        // yarım çerçeve altın gözlük
        part(PRIM.torus, 0xd9a441, { p: [-0.075, 1.578, 0.207], s: 0.1 }),
        part(PRIM.torus, 0xd9a441, { p: [0.075, 1.578, 0.207], s: 0.1 }),
        part(PRIM.box, 0xd9a441, { p: [0, 1.59, 0.207], s: [0.05, 0.01, 0.01] }),
      ]);
    },
  },
  {
    id: 'businessman',
    name: 'Telaşlı Memur',
    build: (k) => {
      const R = Math.PI / 2;
      return k.mesh([
        ...k.personParts({ body: 0x4a4e5a, legs: 0x3a3e48, skin: 0xe8b890 }),
        // takım elbise: yaka, gömlek, kravat, düğmeler, cep mendili
        part(PRIM.torus, 0x383c48, { p: [0, 1.34, 0], r: [R, 0, 0], s: [0.34, 0.28, 0.5] }),
        part(PRIM.box, 0xf4f0e8, { p: [0, 1.06, 0.172], s: [0.1, 0.5, 0.01] }),
        part(PRIM.box, 0x383c48, { p: [0.05, 1.28, 0.156], r: [0, 0, 0.6], s: [0.11, 0.02, 0.014] }),
        part(PRIM.box, 0x383c48, { p: [-0.05, 1.28, 0.156], r: [0, 0, -0.6], s: [0.11, 0.02, 0.014] }),
        part(PRIM.box, 0xc83a3a, { p: [0, 1.1, 0.18], s: [0.04, 0.3, 0.012] }),
        part(PRIM.sphere, 0xc83a3a, { p: [0, 1.255, 0.176], s: [0.055, 0.04, 0.03] }),
        part(PRIM.sphere, 0x2a2a30, { p: [0.0, 0.88, 0.174], s: 0.026 }),
        part(PRIM.sphere, 0x2a2a30, { p: [0.0, 0.78, 0.172], s: 0.026 }),
        part(PRIM.box, 0xf4f0e8, { p: [-0.11, 1.14, 0.163], s: [0.06, 0.03, 0.014] }),
        part(PRIM.box, 0x383c48, { p: [0.12, 0.84, 0.15], s: [0.1, 0.022, 0.02] }),
        // kısa kahverengi saç (şapkanın altından görünür) ve biraz tüy bıyık
        part(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), 0x3a2a1a, { p: [0, 1.555, -0.01], r: [-0.6, 0, 0], s: 0.45 }),
        part(PRIM.sphere, 0x3a2a1a, { p: [-0.03, 1.517, 0.204], r: [0, 0, 0.2], s: [0.06, 0.025, 0.035] }),
        part(PRIM.sphere, 0x3a2a1a, { p: [0.03, 1.517, 0.204], r: [0, 0, -0.2], s: [0.06, 0.025, 0.035] }),
        // evrak çantası: sap kayışı, gövde, kilit
        part(PRIM.cyl, 0x2a1a10, { p: [0.355, 0.68, 0.02], r: [0, 0, 0.6], s: [0.016, 0.17, 0.016] }),
        part(PRIM.box, 0x5a3a24, { p: [0.41, 0.45, 0.02], s: [0.09, 0.32, 0.42] }),
        part(PRIM.box, 0xd9a441, { p: [0.41, 0.58, 0.02], s: [0.1, 0.03, 0.08] }),
        // melon şapka: kenar, taç, kubbe, şerit (y ≥ 1.66)
        part(PRIM.cyl, 0x3a3a46, { p: [0, 1.6725, 0], s: [0.5, 0.025, 0.5] }),
        part(new THREE.CylinderGeometry(0.19, 0.205, 0.06, 18), 0x3a3a46, { p: [0, 1.69, 0] }),
        part(new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), 0x3a3a46, { p: [0, 1.72, 0], s: [0.38, 0.26, 0.38] }),
        part(PRIM.cyl, 0x1a1a22, { p: [0, 1.675, 0], s: [0.415, 0.03, 0.415] }),
      ]);
    },
  },
  {
    id: 'painter',
    name: 'Bereli Ressam',
    build: (k) => {
      const R = Math.PI / 2;
      const P = k.personParts({ body: 0xf4f0e8, legs: 0x2a3a5a, skin: 0xc89070 });
      // eller (oturuşta öne/dize kayar): palet sol elin üstüne, fırça sağ ele göre yerleşir
      const hc = (g) => (g.computeBoundingBox(), g.boundingBox.getCenter(new THREE.Vector3()));
      const [hA, hB] = [hc(P[6]), hc(P[7])];
      const hL = hA.x < hB.x ? hA : hB;
      const hR = hA.x < hB.x ? hB : hA;
      return k.mesh([
        ...P,
        // çizgili tişört: gövdeye sarılan ince halkalar
        ...[0.86, 0.98, 1.1, 1.22].map((y) => part(PRIM.torus, 0x2a3a6a, { p: [0, y, 0], r: [R, 0, 0], s: [0.49, 0.35, 0.18] })),
        // boyun fuları + düğüm
        part(PRIM.torus, 0xc8323a, { p: [0, 1.35, 0], r: [R, 0, 0], s: [0.33, 0.27, 0.4] }),
        part(PRIM.sphere, 0xc8323a, { p: [0.03, 1.29, 0.14], s: [0.06, 0.05, 0.04] }),
        part(PRIM.box, 0xc8323a, { p: [0.05, 1.22, 0.16], r: [0, 0, 0.3], s: [0.04, 0.1, 0.012] }),
        // boya lekeleri
        part(PRIM.sphere, 0x4aa8ff, { p: [-0.08, 0.92, 0.163], s: [0.035, 0.03, 0.012] }),
        part(PRIM.sphere, 0xffd34a, { p: [0.1, 1.05, 0.157], s: [0.03, 0.03, 0.012] }),
        part(PRIM.sphere, 0xff4a4a, { p: [-0.02, 1.16, 0.168], s: [0.028, 0.032, 0.012] }),
        // sivri sakal ve bıyık
        part(PRIM.sphere, 0x3a2418, { p: [0, 1.43, 0.168], s: [0.06, 0.07, 0.04] }),
        part(PRIM.sphere, 0x3a2418, { p: [-0.03, 1.517, 0.204], r: [0, 0, 0.2], s: [0.055, 0.022, 0.03] }),
        part(PRIM.sphere, 0x3a2418, { p: [0.03, 1.517, 0.204], r: [0, 0, -0.2], s: [0.055, 0.022, 0.03] }),
        // yana yatık bere (başa oturur, alın açık) + sap
        part(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), 0xc8323a, { p: [0, 1.63, -0.01], r: [-0.35, 0, -0.2], s: [0.47, 0.3, 0.47] }),
        part(PRIM.cyl, 0x8a1a22, { p: [0.028, 1.775, -0.05], s: [0.03, 0.05, 0.03] }),
        // palet ve fırça
        // palet: sol elin hemen üstünde, ortası avuçta (elden geride kalmaz)
        part(PRIM.cyl, 0xc89a5a, { p: [hL.x - 0.05, hL.y + 0.07, hL.z + 0.04], s: [0.26, 0.016, 0.2] }),
        ...[0xff4a4a, 0x4aa8ff, 0xffd34a, 0x4ad87a].map((c, i) => part(PRIM.sphere, c, { p: [hL.x - 0.11 + (i % 2) * 0.08, hL.y + 0.082, hL.z + Math.floor(i / 2) * 0.08], s: 0.045 })),
        // fırça: sağ elde, ucu öne-yukarı
        part(PRIM.cyl, 0x6a4a2a, { p: [hR.x + 0.02, hR.y + 0.07, hR.z + 0.04], r: [0.6, 0, -0.3], s: [0.014, 0.22, 0.014] }),
        part(PRIM.sphere, 0x2a2a2a, { p: [hR.x + 0.05, hR.y + 0.16, hR.z - 0.01], s: [0.03, 0.05, 0.03] }),
      ]);
    },
  },
  {
    id: 'sailor',
    name: 'Yaşlı Denizci',
    build: (k) => {
      const R = Math.PI / 2;
      return k.mesh([
        ...k.personParts({ body: 0x2a3a6a, legs: 0x2a2a3a, skin: 0xd8a878 }),
        // palto: yaka, V yaka şeritleri, çift sıra altın düğme, halat kemer, çıpa arması
        part(PRIM.torus, 0x1f2d58, { p: [0, 1.34, 0], r: [R, 0, 0], s: [0.34, 0.28, 0.5] }),
        part(PRIM.box, 0x3a4e8a, { p: [0.06, 1.28, 0.156], r: [0, 0, 0.6], s: [0.12, 0.022, 0.014] }),
        part(PRIM.box, 0x3a4e8a, { p: [-0.06, 1.28, 0.156], r: [0, 0, -0.6], s: [0.12, 0.022, 0.014] }),
        ...[-1, 1].flatMap((x) => [1.16, 1.02, 0.88].map((y) => part(PRIM.sphere, 0xd9a441, { p: [x * 0.07, y, 0.168], s: 0.03 }))),
        part(PRIM.torus, 0xd8c090, { p: [0, 0.78, 0], r: [R, 0, 0], s: [0.49, 0.355, 0.2] }),
        part(PRIM.box, 0xd9a441, { p: [-0.1, 1.12, 0.16], s: [0.012, 0.07, 0.01] }),
        part(PRIM.box, 0xd9a441, { p: [-0.1, 1.145, 0.16], s: [0.05, 0.012, 0.01] }),
        part(PRIM.torus, 0xd9a441, { p: [-0.1, 1.165, 0.16], s: 0.03 }),
        // ak sakal: çenede, yanaklarda, bıyık
        part(PRIM.sphere, 0xf0f0f0, { p: [0, 1.425, 0.08], s: [0.3, 0.16, 0.26] }),
        part(PRIM.sphere, 0xf0f0f0, { p: [-0.145, 1.47, 0.06], s: [0.07, 0.12, 0.1] }),
        part(PRIM.sphere, 0xf0f0f0, { p: [0.145, 1.47, 0.06], s: [0.07, 0.12, 0.1] }),
        part(PRIM.sphere, 0xf0f0f0, { p: [-0.035, 1.517, 0.204], r: [0, 0, 0.2], s: [0.07, 0.03, 0.04] }),
        part(PRIM.sphere, 0xf0f0f0, { p: [0.035, 1.517, 0.204], r: [0, 0, -0.2], s: [0.07, 0.03, 0.04] }),
        // kulak üstü beyaz saçlar
        part(PRIM.sphere, 0xf0f0f0, { p: [-0.19, 1.58, -0.03], s: [0.07, 0.1, 0.09] }),
        part(PRIM.sphere, 0xf0f0f0, { p: [0.19, 1.58, -0.03], s: [0.07, 0.1, 0.09] }),
        // pipo
        part(PRIM.cyl, 0x6a3a1a, { p: [0.06, 1.488, 0.235], r: [R, 0, 0], s: [0.016, 0.09, 0.016] }),
        part(PRIM.cyl, 0x6a3a1a, { p: [0.06, 1.51, 0.285], s: [0.05, 0.05, 0.05] }),
        // kaptan kasketi (y ≥ 1.66): taç, üst disk, siyah şerit, siperlik, arma
        part(PRIM.cyl, 0xf4f4f4, { p: [0, 1.71, 0], s: [0.4, 0.1, 0.4] }),
        part(PRIM.cyl, 0xffffff, { p: [0, 1.765, 0], s: [0.43, 0.02, 0.43] }),
        part(PRIM.cyl, 0x1a1a2a, { p: [0, 1.678, 0], s: [0.415, 0.035, 0.415] }),
        part(PRIM.cyl, 0x1a1a2a, { p: [0, 1.665, 0.2], r: [0.2, 0, 0], s: [0.3, 0.015, 0.2] }),
        part(PRIM.sphere, 0xd9a441, { p: [0, 1.715, 0.205], s: [0.06, 0.05, 0.02] }),
      ]);
    },
  },
  {
    id: 'chef',
    name: 'Gezgin Aşçı',
    build: (k) => {
      const R = Math.PI / 2;
      return k.mesh([
        ...k.personParts({ body: 0xf8f8f8, legs: 0x3a3a3a, skin: 0xe8c0a0, wide: 1.15 }),
        // aşçı ceketi: yaka, çift sıra siyah düğme, cep
        part(PRIM.torus, 0xececec, { p: [0, 1.34, 0], r: [R, 0, 0], s: [0.36, 0.3, 0.5] }),
        ...[-1, 1].flatMap((x) => [1.2, 1.08, 0.96].map((y) => part(PRIM.sphere, 0x2a2a2a, { p: [x * 0.07, y, 0.172], s: 0.028 }))),
        part(PRIM.box, 0xe4e4e4, { p: [-0.14, 1.1, 0.156], s: [0.08, 0.08, 0.02] }),
        // kırmızı boyun fuları
        part(PRIM.torus, 0xc8323a, { p: [0, 1.33, 0], r: [R, 0, 0], s: [0.38, 0.3, 0.5] }),
        part(PRIM.sphere, 0xc8323a, { p: [0, 1.29, 0.155], s: [0.07, 0.06, 0.05] }),
        part(PRIM.box, 0xc8323a, { p: [0.03, 1.23, 0.162], r: [0, 0, 0.3], s: [0.04, 0.09, 0.012] }),
        // önlük: askılar, göğüslük, bel bağı, etek
        part(PRIM.box, 0xe8e0d0, { p: [-0.1, 1.28, 0.158], s: [0.02, 0.1, 0.01] }),
        part(PRIM.box, 0xe8e0d0, { p: [0.1, 1.28, 0.158], s: [0.02, 0.1, 0.01] }),
        part(PRIM.box, 0xe8e0d0, { p: [0, 0.98, 0.18], s: [0.32, 0.36, 0.02] }),
        part(PRIM.torus, 0xb8a888, { p: [0, 0.775, 0], r: [R, 0, 0], s: [0.58, 0.37, 0.2] }),
        part(PRIM.box, 0xe8e0d0, { p: [0, 0.585, 0.113], s: [0.42, 0.35, 0.02] }),
        // gür bıyık
        part(PRIM.sphere, 0x3a2a1a, { p: [-0.04, 1.517, 0.204], r: [0, 0, 0.25], s: [0.09, 0.04, 0.04] }),
        part(PRIM.sphere, 0x3a2a1a, { p: [0.04, 1.517, 0.204], r: [0, 0, -0.25], s: [0.09, 0.04, 0.04] }),
        // aşçı şapkası (y ≥ 1.66): bant, kabaran tepe ve kabarcıklar
        part(PRIM.cyl, 0xffffff, { p: [0, 1.72, 0], s: [0.42, 0.12, 0.42] }),
        part(PRIM.sphere, 0xffffff, { p: [0, 1.9, 0], s: [0.54, 0.34, 0.54] }),
        part(PRIM.sphere, 0xf4f4f4, { p: [-0.15, 1.93, 0.1], s: 0.2 }),
        part(PRIM.sphere, 0xf4f4f4, { p: [0.15, 1.93, 0.1], s: 0.2 }),
        part(PRIM.sphere, 0xf4f4f4, { p: [0, 1.93, -0.15], s: 0.2 }),
      ]);
    },
  },
  {
    id: 'scientist',
    name: 'Dalgın Bilgin',
    build: (k) => {
      const R = Math.PI / 2;
      // saçların dışarı fırlayan tutamları
      const tuft = (phi, th, h) => part(PRIM.cone, 0xe8e8ee, { p: [Math.sin(phi) * 0.25, 1.58 + Math.cos(phi) * 0.25, th], r: [0, 0, -phi], s: [0.08, h, 0.08] });
      return k.mesh([
        ...k.personParts({ body: 0xf0f4f4, legs: 0x5a4a3a, skin: 0xf0c8a0 }),
        // laboratuvar önlüğü: yaka, yaka şeritleri, gömlek, papyon, cep ve kalemler
        part(PRIM.torus, 0xd8e0e0, { p: [0, 1.34, 0], r: [R, 0, 0], s: [0.34, 0.28, 0.5] }),
        part(PRIM.box, 0xf0e8b0, { p: [0, 0.98, 0.171], s: [0.1, 0.55, 0.01] }),
        part(PRIM.box, 0xd0d8d8, { p: [-0.065, 0.98, 0.172], s: [0.03, 0.55, 0.014] }),
        part(PRIM.box, 0xd0d8d8, { p: [0.065, 0.98, 0.172], s: [0.03, 0.55, 0.014] }),
        part(PRIM.cone, 0xc8323a, { p: [-0.045, 1.31, 0.157], r: [0, 0, -R], s: [0.07, 0.07, 0.04] }),
        part(PRIM.cone, 0xc8323a, { p: [0.045, 1.31, 0.157], r: [0, 0, R], s: [0.07, 0.07, 0.04] }),
        part(PRIM.sphere, 0xa8222a, { p: [0, 1.31, 0.16], s: 0.03 }),
        part(PRIM.box, 0xdfe6e6, { p: [-0.115, 1.1, 0.162], s: [0.09, 0.1, 0.02] }),
        part(PRIM.box, 0x4a8ad8, { p: [-0.13, 1.17, 0.168], s: [0.012, 0.07, 0.012] }),
        part(PRIM.box, 0xc83a3a, { p: [-0.105, 1.17, 0.168], s: [0.012, 0.075, 0.012] }),
        part(PRIM.box, 0x2a2a2a, { p: [-0.08, 1.165, 0.168], s: [0.012, 0.065, 0.012] }),
        // şaşırmış dağınık beyaz saç: başa oturan yarım küre + tutamlar
        part(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), 0xe8e8ee, { p: [0, 1.555, -0.01], r: [-0.6, 0, 0], s: 0.45 }),
        tuft(1.15, -0.02, 0.15),
        tuft(-1.15, -0.02, 0.15),
        tuft(0.6, -0.08, 0.16),
        tuft(-0.6, -0.08, 0.16),
        tuft(0, -0.1, 0.17),
        part(PRIM.cone, 0xe8e8ee, { p: [0, 1.6, -0.26], r: [-R, 0, 0], s: [0.09, 0.14, 0.09] }),
        // alnındaki koruyucu gözlük
        part(PRIM.cyl, 0x8a8a96, { p: [-0.072, 1.7, 0.145], r: [R - 0.55, 0, 0], s: [0.1, 0.05, 0.1] }),
        part(PRIM.cyl, 0x8a8a96, { p: [0.072, 1.7, 0.145], r: [R - 0.55, 0, 0], s: [0.1, 0.05, 0.1] }),
        part(PRIM.cyl, 0x9ad8ff, { p: [-0.072, 1.712, 0.167], r: [R - 0.55, 0, 0], s: [0.075, 0.01, 0.075] }),
        part(PRIM.cyl, 0x9ad8ff, { p: [0.072, 1.712, 0.167], r: [R - 0.55, 0, 0], s: [0.075, 0.01, 0.075] }),
        // gözde yuvarlak ince gözlük
        part(PRIM.torus, 0x2a2a2a, { p: [-0.075, 1.578, 0.207], s: 0.1 }),
        part(PRIM.torus, 0x2a2a2a, { p: [0.075, 1.578, 0.207], s: 0.1 }),
        part(PRIM.box, 0x2a2a2a, { p: [0, 1.59, 0.207], s: [0.05, 0.01, 0.01] }),
        // elindeki şişe (koni gövde + boyun + mantar)
        part(PRIM.cone, 0x8ff0b4, { p: [0.3, 0.83, 0.14], s: [0.09, 0.12, 0.09] }),
        part(PRIM.cyl, 0x8ff0b4, { p: [0.3, 0.925, 0.14], s: [0.03, 0.08, 0.03] }),
        part(PRIM.cyl, 0x8a5a2a, { p: [0.3, 0.97, 0.14], s: [0.04, 0.025, 0.04] }),
      ]);
    },
  },
  {
    id: 'musician',
    name: 'Gezgin Müzisyen',
    build: (k) => {
      const R = Math.PI / 2;
      return k.mesh([
        ...k.personParts({ body: 0x2a6a5a, legs: 0x3a2a1a, skin: 0x8a5a3a }),
        // ceket: yaka, V yaka şeritleri, gömlek, düğmeler
        part(PRIM.torus, 0x1f4a3e, { p: [0, 1.34, 0], r: [R, 0, 0], s: [0.34, 0.28, 0.5] }),
        part(PRIM.box, 0xf4ecd8, { p: [0, 1.04, 0.172], s: [0.08, 0.5, 0.01] }),
        part(PRIM.box, 0x1f4a3e, { p: [0.05, 1.28, 0.152], r: [0, 0, 0.6], s: [0.11, 0.02, 0.014] }),
        part(PRIM.box, 0x1f4a3e, { p: [-0.05, 1.28, 0.152], r: [0, 0, -0.6], s: [0.11, 0.02, 0.014] }),
        ...[0.98, 0.86].map((y) => part(PRIM.sphere, 0xd9a441, { p: [0.05, y, 0.17], s: 0.026 })),
        // gitar askısı: göğse çapraz uzanan kayış parçaları
        part(PRIM.box, 0xc8a040, { p: [-0.1, 1.2, 0.164], r: [0, 0, 0.52], s: [0.035, 0.2, 0.012] }),
        part(PRIM.box, 0xc8a040, { p: [0.0, 1.04, 0.178], r: [0, 0, 0.52], s: [0.035, 0.2, 0.012] }),
        part(PRIM.box, 0xc8a040, { p: [0.1, 0.88, 0.164], r: [0, 0, 0.52], s: [0.035, 0.2, 0.012] }),
        // sırttaki akustik gitar: iki göğüs, sap
        part(PRIM.sphere, 0xb87a3a, { p: [0, 0.88, -0.27], s: [0.4, 0.34, 0.12] }),
        part(PRIM.sphere, 0xb87a3a, { p: [0, 1.12, -0.27], s: [0.32, 0.28, 0.12] }),
        part(PRIM.box, 0x4a2a1a, { p: [0.07, 1.5, -0.27], r: [0, 0, -0.1], s: [0.045, 0.62, 0.035] }),
        // küçük altın küpe ve çene altı sakalı
        part(PRIM.torus, 0xd9a441, { p: [-0.212, 1.5, 0], r: [0, R, 0], s: 0.05 }),
        part(PRIM.sphere, 0x1a1210, { p: [0, 1.455, 0.185], s: [0.04, 0.04, 0.03] }),
        // fötr şapka (y ≥ 1.66): kenar, taç, üst, altın şerit, tüy
        part(PRIM.cyl, 0x6a4a2a, { p: [0, 1.675, 0], s: [0.54, 0.03, 0.54] }),
        part(new THREE.CylinderGeometry(0.17, 0.205, 0.14, 18), 0x6a4a2a, { p: [0, 1.73, 0] }),
        part(PRIM.sphere, 0x6a4a2a, { p: [0, 1.8, 0], s: [0.35, 0.07, 0.35] }),
        part(PRIM.cyl, 0xc8a040, { p: [0, 1.68, 0], s: [0.415, 0.035, 0.415] }),
        part(PRIM.cone, 0xff5a4a, { p: [0.2, 1.74, 0.02], r: [0, 0, -0.6], s: [0.03, 0.14, 0.03] }),
      ]);
    },
  },
  {
    id: 'teddyKid',
    name: 'Ayıcıklı Çocuk',
    build: (k) => {
      const R = Math.PI / 2;
      const sc = 0.7;
      // çocuk ölçeği: tüm konumlar yetişkin koordinatlarında yazılır, 0.7 ile küçülür
      const q = (g, c, o) => part(g, c, { ...o, p: o.p.map((v) => v * sc), s: Array.isArray(o.s) ? o.s.map((v) => v * sc) : o.s * sc });
      return k.mesh([
        ...k.personParts({ body: 0xffd36b, legs: 0x4a7ad8, skin: 0xf2c9a0, scale: sc }),
        // kapüşonlu sweatshirt: kapüşon yakası, bağcıklar, kanguru cebi, yıldız
        q(PRIM.torus, 0xe8b84a, { p: [0, 1.35, 0], r: [R, 0, 0], s: [0.36, 0.3, 0.7] }),
        q(PRIM.cyl, 0xffffff, { p: [-0.05, 1.2, 0.15], s: [0.014, 0.2, 0.014] }),
        q(PRIM.cyl, 0xffffff, { p: [0.05, 1.2, 0.15], s: [0.014, 0.2, 0.014] }),
        q(PRIM.sphere, 0xffffff, { p: [-0.05, 1.09, 0.15], s: 0.03 }),
        q(PRIM.sphere, 0xffffff, { p: [0.05, 1.09, 0.15], s: 0.03 }),
        q(PRIM.box, 0xe8b84a, { p: [0, 0.82, 0.172], s: [0.3, 0.14, 0.02] }),
        q(PRIM.octa, 0xff8a3a, { p: [0, 1.04, 0.175], s: [0.1, 0.1, 0.02] }),
        // yün bere + ponpon (başa oturur)
        q(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), 0xd8454a, { p: [0, 1.555, -0.01], r: [-0.45, 0, 0], s: 0.46 }),
        q(PRIM.sphere, 0xffffff, { p: [0, 1.785, -0.115], s: 0.11 }),
        // oyuncak ayı: gövde, baş, kulaklar, burun, kollar, ayaklar, fiyonk
        q(PRIM.sphere, 0xa8784a, { p: [0.18, 0.7, 0.17], s: [0.2, 0.22, 0.16] }),
        q(PRIM.sphere, 0xa8784a, { p: [0.18, 0.87, 0.18], s: 0.15 }),
        q(PRIM.sphere, 0xa8784a, { p: [0.12, 0.945, 0.18], s: 0.06 }),
        q(PRIM.sphere, 0xa8784a, { p: [0.24, 0.945, 0.18], s: 0.06 }),
        q(PRIM.sphere, 0xe8c89a, { p: [0.18, 0.855, 0.245], s: [0.07, 0.055, 0.04] }),
        q(PRIM.sphere, 0x2a1a10, { p: [0.18, 0.865, 0.268], s: 0.022 }),
        q(PRIM.sphere, 0x2a1a10, { p: [0.15, 0.89, 0.248], s: 0.018 }),
        q(PRIM.sphere, 0x2a1a10, { p: [0.21, 0.89, 0.248], s: 0.018 }),
        q(PRIM.sphere, 0xa8784a, { p: [0.08, 0.72, 0.19], s: 0.075 }),
        q(PRIM.sphere, 0xa8784a, { p: [0.28, 0.72, 0.19], s: 0.075 }),
        q(PRIM.sphere, 0xa8784a, { p: [0.13, 0.6, 0.2], s: 0.085 }),
        q(PRIM.sphere, 0xa8784a, { p: [0.23, 0.6, 0.2], s: 0.085 }),
        q(PRIM.sphere, 0xc8323a, { p: [0.18, 0.79, 0.235], s: [0.07, 0.035, 0.03] }),
      ]);
    },
  },
  {
    id: 'traveler2',
    name: 'Fotoğrafçı Turist',
    build: (k) => {
      const R = Math.PI / 2;
      // çiçekli gömlek: sarı merkez + renkli taç
      const flower = (x, y, c) => [part(PRIM.sphere, c, { p: [x, y, 0.163], s: [0.06, 0.06, 0.014] }), part(PRIM.sphere, 0xffe65a, { p: [x, y, 0.17], s: 0.022 })];
      return k.mesh([
        ...k.personParts({ body: 0xff8a5a, legs: 0xe8d8b0, skin: 0xf4d0b0 }),
        part(PRIM.torus, 0xe8703a, { p: [0, 1.34, 0], r: [R, 0, 0], s: [0.34, 0.28, 0.5] }),
        part(PRIM.box, 0xe8703a, { p: [0.05, 1.28, 0.152], r: [0, 0, 0.6], s: [0.11, 0.02, 0.014] }),
        part(PRIM.box, 0xe8703a, { p: [-0.05, 1.28, 0.152], r: [0, 0, -0.6], s: [0.11, 0.02, 0.014] }),
        ...flower(-0.12, 0.92, 0xff5a8a),
        ...flower(0.1, 0.84, 0xffffff),
        ...flower(-0.06, 0.8, 0x4ad8a8),
        ...flower(0.13, 1.15, 0xff5a8a),
        ...flower(-0.12, 1.2, 0xffffff),
        // boynundaki fotoğraf makinesi: askı, gövde, üst plaka, objektif, deklanşör
        part(PRIM.torus, 0x1a1a1a, { p: [0, 1.33, 0], r: [R, 0, 0], s: [0.31, 0.27, 0.1] }),
        part(PRIM.box, 0x1a1a1a, { p: [0.07, 1.225, 0.17], r: [0, 0, 0.2], s: [0.018, 0.19, 0.01] }),
        part(PRIM.box, 0x1a1a1a, { p: [-0.07, 1.225, 0.17], r: [0, 0, -0.2], s: [0.018, 0.19, 0.01] }),
        part(PRIM.box, 0x2a2a30, { p: [0, 1.04, 0.215], s: [0.2, 0.13, 0.09] }),
        part(PRIM.box, 0xc8c8d0, { p: [0, 1.11, 0.215], s: [0.2, 0.02, 0.092] }),
        part(PRIM.cyl, 0xc83a3a, { p: [0.07, 1.125, 0.215], s: [0.025, 0.015, 0.025] }),
        part(PRIM.cyl, 0x1a1a1a, { p: [0, 1.04, 0.285], r: [R, 0, 0], s: [0.085, 0.07, 0.085] }),
        part(PRIM.cyl, 0x4a6ac8, { p: [0, 1.04, 0.322], r: [R, 0, 0], s: [0.055, 0.01, 0.055] }),
        // yakaya takılı güneş gözlüğü
        part(PRIM.sphere, 0x1a1a1a, { p: [-0.065, 1.19, 0.162], s: [0.075, 0.045, 0.02] }),
        part(PRIM.sphere, 0x1a1a1a, { p: [0.065, 1.19, 0.162], s: [0.075, 0.045, 0.02] }),
        part(PRIM.box, 0x1a1a1a, { p: [0, 1.195, 0.164], s: [0.03, 0.01, 0.012] }),
        // hasır şapka (y ≥ 1.66): geniş kenar, taç, kubbe, şerit, çiçek
        part(PRIM.cyl, 0xf0e0a0, { p: [0, 1.675, 0], s: [0.62, 0.03, 0.62] }),
        part(PRIM.cyl, 0xf0e0a0, { p: [0, 1.72, 0], s: [0.42, 0.12, 0.42] }),
        part(new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), 0xf0e0a0, { p: [0, 1.78, 0], s: [0.42, 0.18, 0.42] }),
        part(PRIM.cyl, 0x2a8a8a, { p: [0, 1.68, 0], s: [0.44, 0.04, 0.44] }),
        part(PRIM.sphere, 0xff5a8a, { p: [0.18, 1.69, 0.12], s: 0.06 }),
        part(PRIM.sphere, 0xffe65a, { p: [0.18, 1.69, 0.15], s: 0.025 }),
      ]);
    },
  },
  {
    id: 'grandpa',
    name: 'Bastonlu Dede',
    build: (k) => {
      const R = Math.PI / 2;
      return k.mesh([
        ...k.personParts({ body: 0x6a5a4a, legs: 0x4a4038, skin: 0xe8c0a0 }),
        // tüvit ceket: yaka, yelek, gömlek, papyon, cep mendili, cep saati
        part(PRIM.torus, 0x4a3e32, { p: [0, 1.34, 0], r: [R, 0, 0], s: [0.34, 0.28, 0.5] }),
        part(PRIM.box, 0x7a3a3a, { p: [0, 1.0, 0.172], s: [0.12, 0.48, 0.01] }),
        part(PRIM.box, 0xf4f0e8, { p: [0, 1.25, 0.173], s: [0.06, 0.1, 0.01] }),
        part(PRIM.box, 0x4a3e32, { p: [0.055, 1.27, 0.152], r: [0, 0, 0.6], s: [0.12, 0.022, 0.014] }),
        part(PRIM.box, 0x4a3e32, { p: [-0.055, 1.27, 0.152], r: [0, 0, -0.6], s: [0.12, 0.022, 0.014] }),
        part(PRIM.cone, 0x8a2a2a, { p: [-0.045, 1.31, 0.152], r: [0, 0, -R], s: [0.07, 0.07, 0.04] }),
        part(PRIM.cone, 0x8a2a2a, { p: [0.045, 1.31, 0.152], r: [0, 0, R], s: [0.07, 0.07, 0.04] }),
        part(PRIM.sphere, 0x6a1a1a, { p: [0, 1.31, 0.156], s: 0.03 }),
        ...[1.1, 0.98, 0.86].map((y) => part(PRIM.sphere, 0xd9a441, { p: [0, y, 0.178], s: 0.024 })),
        part(PRIM.box, 0xf4f0e8, { p: [-0.12, 1.14, 0.162], s: [0.06, 0.028, 0.014] }),
        part(PRIM.sphere, 0xd9a441, { p: [0.09, 0.9, 0.166], s: [0.045, 0.045, 0.014] }),
        part(PRIM.box, 0xd9a441, { p: [0.05, 0.96, 0.172], r: [0, 0, -0.5], s: [0.008, 0.1, 0.006] }),
        // beyaz saç yanlarda ve ensede, gür kaşlar, morsa bıyığı
        part(PRIM.sphere, 0xe8e8e8, { p: [-0.195, 1.56, -0.03], s: [0.07, 0.12, 0.09] }),
        part(PRIM.sphere, 0xe8e8e8, { p: [0.195, 1.56, -0.03], s: [0.07, 0.12, 0.09] }),
        part(PRIM.sphere, 0xe8e8e8, { p: [0, 1.5, -0.16], s: [0.26, 0.12, 0.1] }),
        part(PRIM.sphere, 0xe8e8e8, { p: [-0.078, 1.658, 0.168], s: [0.08, 0.03, 0.04] }),
        part(PRIM.sphere, 0xe8e8e8, { p: [0.078, 1.658, 0.168], s: [0.08, 0.03, 0.04] }),
        part(PRIM.sphere, 0xe8e8e8, { p: [-0.045, 1.512, 0.204], r: [0, 0, 0.15], s: [0.09, 0.04, 0.045] }),
        part(PRIM.sphere, 0xe8e8e8, { p: [0.045, 1.512, 0.204], r: [0, 0, -0.15], s: [0.09, 0.04, 0.045] }),
        // yassı kasket: başa oturan yarım küre + siperlik + düğme
        part(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), 0x5a4a3a, { p: [0, 1.625, -0.01], r: [-0.3, 0, 0], s: [0.46, 0.3, 0.46] }),
        part(PRIM.box, 0x4a3a2a, { p: [0, 1.685, 0.265], r: [0.25, 0, 0], s: [0.28, 0.016, 0.17] }),
        part(PRIM.sphere, 0x4a3a2a, { p: [0, 1.775, -0.05], s: 0.04 }),
        // baston: gövde, uç, kıvrık sap
        part(PRIM.cyl, 0x4a2a1a, { p: [0.3, 0.44, 0.02], s: [0.032, 0.88, 0.032] }),
        part(PRIM.cyl, 0xd9a441, { p: [0.3, 0.02, 0.02], s: [0.04, 0.04, 0.04] }),
        part(new THREE.TorusGeometry(0.05, 0.016, 8, 12, Math.PI), 0x4a2a1a, { p: [0.35, 0.88, 0.02] }),
      ]);
    },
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

/** Var olan tüm yolcu görünümleri (genel, nadir, gizemli, hayalet ve biyomlar) — hikâye verisi testi kullanır */
export function allLooks(biomeIds = []) {
  const out = [...GENERIC_LOOKS, ...RARE_LOOKS, MYSTERY_LOOK, GHOST_LOOK];
  for (const b of biomeIds) out.push(...biomePassengers(b));
  return out.map((l) => ({ id: l.id, name: l.name }));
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
function figureKit(pose, staticFace = false) {
  const ctx = { pose, head: null, hat: null, legTop: null, s: 1, faceOk: false };
  const personParts = (o = {}) => {
    // yüz ifadeleri için kit'in sabit yüzü yerine hareketli yüz (attachFace) kullanılır
    const wantFace = o.face ?? o.head == null;
    if (wantFace && !staticFace) ctx.faceOk = true;
    const arr = kit.personParts({ ...o, pose, ...(wantFace && !staticFace ? { face: false } : {}) });
    // 0-1 bacak, 3-4 kol, 6-7 el: yürüyüşte ayrı sallanan uzuvlar (side: sol −1 / sağ +1)
    arr.forEach((g, i) => {
      g.userData.fig = i < 2 ? 'leg' : i === 5 ? 'head' : i === 3 || i === 4 ? 'arm' : i === 6 || i === 7 ? 'hand' : 'body';
      if (i < 8) g.userData.side = i === 0 || i === 3 || i === 6 ? -1 : 1;
    });
    const s = (ctx.s = o.scale ?? 1);
    const w = o.wide ?? 1;
    // sağ el (bilet burada tutulur) — kit.personParts ile aynı konumlar
    ctx.hand ??= pose === 'sit' ? [0.27 * w * s, 0.8 * s, 0.27 * s] : [0.27 * w * s, 0.76 * s, 0.02 * s];
    return arr;
  };
  const prep = (parts) => processParts(parts, ctx);
  // ayakta duruşta bacak ve kollar ana meshten ayrılır, aynı malzemeyle eklem noktasında dönen alt meshler olur
  const mesh = (p, o) => {
    const parts = prep(p);
    if (pose !== 'stand' || staticFace) return kit.mesh(parts, o);
    const limbs = parts.filter((g) => g.userData.fig === 'leg' || g.userData.fig === 'arm' || g.userData.fig === 'hand');
    if (limbs.length < 2) return kit.mesh(parts, o);
    // elde tutulan eşyalar (baston, bavul, fener, asa): eli kesen yan parça o elin koluyla birlikte sallanır, yoksa kol
    // yürürken uzaklaşır ve eşya havada kalır. Eşyaya bitişik süsler (baston topuzu, bavul kayışı) de ona katılır.
    if (ctx.hand) {
      const [hx, hy, hz] = ctx.hand;
      const pt = new THREE.Vector3();
      const held = [];
      for (const g of parts) {
        if (g.userData.fig) continue;
        const b = _bb(g);
        if (Math.abs((b.min.x + b.max.x) / 2) < 0.18 * (ctx.s || 1)) continue; // gövde ortasındaki giysi/kemer değil
        const eb = b.clone().expandByScalar(0.08);
        for (const side of [-1, 1]) {
          if (!eb.containsPoint(pt.set(side * hx, hy, hz))) continue;
          Object.assign(g.userData, { fig: 'hand', side });
          held.push(g);
          break;
        }
      }
      // eşyaya değen parçalar zincirleme katılır (asanın tepesindeki fener, sapın altındaki bavul gövdesi);
      // gövde ortasındaki giysiler katılmaz
      for (let k = 0; k < held.length; k++) {
        const hb = _bb(held[k]).clone().expandByScalar(0.05);
        for (const g of parts) {
          if (g.userData.fig) continue;
          const b = _bb(g);
          b.getCenter(pt);
          if (!hb.containsPoint(pt) && !(hb.intersectsBox(b) && Math.abs(pt.x) >= 0.18 * (ctx.s || 1))) continue;
          Object.assign(g.userData, { fig: 'hand', side: held[k].userData.side });
          held.push(g);
        }
      }
      limbs.push(...held);
      ctx.heldBoxes = held.map((g) => ({ box: _bb(g).clone().expandByScalar(0.06), side: g.userData.side }));
    }
    // uzvun üstündeki süsler (çizme konçu, paça/kol biyesi, eldeki ip): merkezi uzvun kutusundaysa uzuvla birlikte sallanır
    const boxes = limbs.map((g) => _bb(g).clone().expandByScalar(0.02));
    const c = new THREE.Vector3();
    for (const g of parts) {
      if (g.userData.fig) continue;
      _bb(g).getCenter(c);
      const i = boxes.findIndex((b) => b.containsPoint(c));
      if (i < 0) continue;
      g.userData.fig = limbs[i].userData.fig;
      g.userData.side = limbs[i].userData.side;
      limbs.push(g);
    }
    const m = kit.mesh(parts.filter((g) => !limbs.includes(g)), o);
    attachLimbs(m, limbs, ctx);
    return m;
  };
  // ışıklı parçalar (fener camı, alev): elde tutulan eşyanın içindeyse o kolun eklemine bağlanır, kolla birlikte sallanır
  const glowMesh = (p, intensity) => {
    const parts = prep(p);
    const arms = pose === 'stand' && ctx.heldBoxes?.length ? (ctx.limbs || []).filter((l) => l.kind === 'arm') : [];
    if (!arms.length) return kit.glowMesh(parts, intensity);
    const c = new THREE.Vector3();
    const rest = [];
    const bySide = new Map();
    for (const g of parts) {
      _bb(g).getCenter(c);
      const hb = ctx.heldBoxes.find((h) => h.box.containsPoint(c));
      const arm = hb && arms.find((l) => l.side === hb.side);
      if (!arm) rest.push(g);
      else bySide.set(arm, [...(bySide.get(arm) || []), g]);
    }
    for (const [arm, gs] of bySide) {
      const gm = kit.glowMesh(gs, intensity);
      gm.position.copy(arm.obj.position).multiplyScalar(-1);
      arm.obj.add(gm);
    }
    return rest.length ? kit.glowMesh(rest, intensity) : new THREE.Group();
  };
  return { ctx, k: { ...kit, personParts, mesh, glowMesh, merge: (p) => kit.merge(prep(p)) } };
}

/** Bacak (kalçadan) ve kol+el (omuzdan) pivotlu alt meshler; ctx.limbs = [{ obj, kind, side }] */
function attachLimbs(m, limbs, ctx) {
  const s = ctx.s;
  ctx.limbs ??= [];
  const groups = new Map();
  for (const g of limbs) {
    const kind = g.userData.fig === 'leg' ? 'leg' : 'arm';
    const key = kind + g.userData.side;
    if (!groups.has(key)) groups.set(key, { kind, side: g.userData.side, geos: [] });
    groups.get(key).geos.push(g);
  }
  for (const { kind, side, geos } of groups.values()) {
    const geo = kit.merge(geos);
    geo.computeBoundingBox();
    const b = geo.boundingBox;
    // kol omuzdan döner: figür yükseltilmişse (havada süzülen peri) sabit omuz yüksekliği kolun altında kalır, kolun tepesi alınır
    const armTop = kind === 'arm' ? Math.max(...geos.filter((g) => g.userData.fig === 'arm').map((g) => _bb(g).max.y)) : 0;
    const py = kind === 'leg' ? b.max.y - 0.06 * s : armTop - 1.27 * s > 0.15 * s ? armTop - 0.06 * s : 1.27 * s;
    const pz = (b.min.z + b.max.z) / 2;
    geo.translate(0, -py, -pz);
    _refresh(geo);
    const lm = new THREE.Mesh(geo, m.material);
    lm.position.set(0, py, pz);
    m.add(lm);
    ctx.limbs.push({ obj: lm, kind, side });
  }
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
    for (const g of parts) {
      if (g.userData.fig) continue;
      const b = _bb(g);
      if (b.max.x - b.min.x >= h.r * 2.4 && b.min.y <= h.cy - h.r * 0.2 && b.max.y >= h.cy + h.r * 0.6 && Math.abs((b.min.x + b.max.x) / 2 - h.cx) < 0.12) {
        ctx.helmetFront = Math.max(ctx.helmetFront ?? -Infinity, b.max.z); // kask/miğfer: maske önüne çıkmalı
      }
    }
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

/** Cerrahi/dalış tipi maske: yüzün alt yarısını örten açık mavi kabuk, filtre ve baş çevresinde bantlar. r: baş yarıçapı */
function maskParts(r) {
  return [
    part(PRIM.sphere, 0xdff3ff, { p: [0, -0.32 * r, 0.72 * r], s: [1.7 * r, 1.0 * r, 0.9 * r] }),
    part(PRIM.sphere, 0x2f9bb5, { p: [0, -0.1 * r, 0.7 * r], s: [1.74 * r, 0.16 * r, 0.94 * r] }),
    part(PRIM.cyl, 0x2a6a8a, { p: [0, -0.42 * r, 1.14 * r], r: [Math.PI / 2, 0, 0], s: [0.4 * r, 0.22 * r, 0.4 * r] }),
    part(new THREE.TorusGeometry(1, 0.07, 6, 24).rotateX(Math.PI / 2), 0x2a6a8a, { p: [0, -0.15 * r, -0.05 * r], s: 1.04 * r }),
  ];
}

/** Elde/uçarken kullanılan maske (baş yarıçapı r) */
export function buildMaskProp(r = 0.2) {
  return kit.mesh(maskParts(r));
}

/** Figürün başına bağlı maske düğümü (başta gizli). Kask varsa biraz büyür ve öne çıkar; baş yoksa (hayvanlar) kutu sınırından tahmin edilir. */
function makeMaskNode(ctx, obj) {
  let h = ctx.head;
  if (!h) {
    const b = solidBox(obj);
    const r = Math.max(0.08, (b.max.y - b.min.y) * 0.12);
    h = { cx: (b.min.x + b.max.x) / 2, cz: b.max.z - r, cy: b.max.y - r * 1.4, r };
  }
  const m = buildMaskProp(h.r);
  const extra = ctx.helmetFront != null ? Math.min(0.12, Math.max(0, ctx.helmetFront - (h.cz + h.r))) : 0;
  m.position.set(h.cx, h.cy, h.cz + extra);
  if (extra > 0) m.scale.setScalar(1.15);
  m.visible = false;
  obj.add(m);
  return m;
}

// ---------------------------------------------------------------------- yüz ifadeleri
// Yüz: iki göz, iki kaş ve tek ağız (5 mesh). Her ifade bir hedef değer kümesidir; ~0.2 sn'de yumuşakça geçilir.
// Birimler baş yarıçapı 0.21 için yazılır; yüz grubu ölçeklenir. brow: [yükseklik, eğim] (eğim + = kızgın, − = üzgün/endişeli).
export const FACE_NAMES = ['neutral', 'happy', 'sad', 'angry', 'surprised', 'scared', 'sleepy'];
const FACE_EXPR = {
  neutral: { eye: 1, by: 0.09, bt: -0.1, m: 'line', my: -0.062, msx: 1, msy: 1, mrz: 0 },
  happy: { eye: 0.8, by: 0.1, bt: -0.15, m: 'arc', my: -0.053, msx: 1.3, msy: 1.3, mrz: Math.PI },
  sad: { eye: 0.9, by: 0.085, bt: -0.5, m: 'arc', my: -0.078, msx: 0.9, msy: 0.9, mrz: 0 },
  angry: { eye: 0.8, by: 0.074, bt: 0.55, m: 'line', my: -0.066, msx: 0.9, msy: 1.2, mrz: 0 },
  surprised: { eye: 1.4, by: 0.118, bt: 0, m: 'round', my: -0.062, msx: 1, msy: 1.2, mrz: 0 },
  scared: { eye: 1.3, by: 0.108, bt: -0.4, m: 'round', my: -0.064, msx: 1.3, msy: 0.9, mrz: 0 },
  sleepy: { eye: 0.25, by: 0.08, bt: -0.2, m: 'round', my: -0.06, msx: 0.6, msy: 0.6, mrz: 0 },
};
let FACE_RES = null;
function faceRes() {
  FACE_RES ??= {
    eyeGeo: new THREE.SphereGeometry(0.5, 8, 6),
    browGeo: new THREE.BoxGeometry(1, 1, 1),
    mouth: {
      arc: new THREE.TorusGeometry(0.03, 0.007, 5, 10, Math.PI),
      line: new THREE.BoxGeometry(0.05, 0.011, 0.012),
      round: new THREE.SphereGeometry(0.03, 8, 6),
    },
    eyeMat: new THREE.MeshLambertMaterial({ color: 0x1e1814 }),
    browMat: new THREE.MeshLambertMaterial({ color: 0x3a2a20 }),
    mouthMat: new THREE.MeshLambertMaterial({ color: 0x7a2a2a }),
  };
  return FACE_RES;
}

/** Başa oturan yüz: { group, set(name, snap), update(dt) } — ctx.head: { cx, cy, cz, r } */
function makeFace(ctx) {
  const R = faceRes();
  const h = ctx.head;
  const group = new THREE.Group();
  group.position.set(h.cx, h.cy, h.cz);
  group.scale.setScalar(h.r / 0.21);
  const eyes = [-1, 1].map((x) => {
    const m = new THREE.Mesh(R.eyeGeo, R.eyeMat);
    m.position.set(x * 0.075, 0.028, 0.183);
    group.add(m);
    return m;
  });
  const brows = [-1, 1].map((x) => {
    const m = new THREE.Mesh(R.browGeo, R.browMat);
    m.scale.set(0.07, 0.014, 0.02);
    group.add(m);
    return m;
  });
  const mouth = new THREE.Mesh(R.mouth.line, R.mouthMat);
  mouth.position.z = 0.188;
  group.add(mouth);
  const cur = { ...FACE_EXPR.neutral };
  let tgt = FACE_EXPR.neutral;
  let blinkIn = 2 + Math.random() * 3;
  let blinkT = 0;
  let mkind = 'line';
  const NUM = ['eye', 'by', 'bt', 'my', 'msx', 'msy', 'mrz'];
  const apply = () => {
    const bl = blinkT > 0 ? Math.sin((1 - blinkT / 0.14) * Math.PI) : 0; // 0→1→0
    const ey = Math.max(0.06, cur.eye * (1 - 0.92 * bl));
    eyes.forEach((m) => m.scale.set(0.05, 0.06 * ey, 0.04));
    brows.forEach((m, i) => {
      const x = i ? 1 : -1;
      m.position.set(x * 0.078, cur.by, 0.176);
      m.rotation.set(-0.35, 0, x * cur.bt);
    });
    mouth.position.y = cur.my;
    mouth.scale.set(cur.msx, cur.msy, 1);
    mouth.rotation.z = cur.mrz;
  };
  const set = (name, snap = false) => {
    tgt = FACE_EXPR[name] || FACE_EXPR.neutral;
    if (tgt.m !== mkind) {
      mkind = tgt.m;
      mouth.geometry = R.mouth[mkind];
    }
    if (snap) {
      for (const k of NUM) cur[k] = tgt[k];
      apply();
    }
  };
  set('neutral', true);
  return {
    group,
    set,
    update(dt) {
      const k = Math.min(1, dt / 0.2);
      for (const key of NUM) cur[key] += (tgt[key] - cur[key]) * k;
      blinkIn -= dt;
      if (blinkIn <= 0) {
        blinkT = 0.14;
        blinkIn = 3 + Math.random() * 3;
      }
      if (blinkT > 0) blinkT = Math.max(0, blinkT - dt);
      apply();
    },
  };
}

function buildPose(look, pose) {
  const { ctx, k } = figureKit(pose, look.id === 'ghost'); // hayaletin yüzü gövdeyle birlikte saydam kalır
  let obj;
  try {
    obj = look.build(k);
  } catch (err) {
    console.error('[Passenger] figür oluşturulamadı:', look.id, err);
    return null;
  }
  let face = null;
  if (ctx.faceOk && ctx.head) {
    face = makeFace(ctx);
    obj.add(face.group);
  }
  return { obj, ctx, face };
}

/**
 * Yürüyüş: konum değişiminden hız bulunur; bacaklar ve kollar karşılıklı sallanır, gövde hafifçe sekip yalpalar.
 * Uzvu olmayan figürler (hayvan, ruh) yalnızca seker. Durunca uzuvlar yumuşakça dik konuma döner.
 */
function makeWalker(root, standObj, limbs, bob = true) {
  const last = new THREE.Vector3();
  const cur = new THREE.Vector3();
  let has = false;
  let phase = 0;
  let amt = 0;
  const baseY = standObj.position.y;
  return (dt) => {
    root.getWorldPosition(cur);
    let speed = 0;
    if (has && dt > 0) speed = Math.hypot(cur.x - last.x, cur.z - last.z) / dt;
    last.copy(cur);
    has = true;
    if (speed > 4) speed = 0; // ışınlanma / vagon değişimi
    const moving = root.userData.pose !== 'sit' && speed > 0.15;
    amt += ((moving ? 1 : 0) - amt) * Math.min(1, dt * 8);
    if (moving) phase += dt * (5 + speed * 2.2);
    const sw = Math.sin(phase);
    for (const l of limbs) l.obj.rotation.x = sw * (l.kind === 'leg' ? 0.55 : -0.4) * amt * l.side;
    if (!bob) return; // dış kod konumu yönetiyorsa yalnızca uzuvlar sallanır
    standObj.position.y = baseY + Math.abs(Math.cos(phase)) * 0.045 * amt;
    standObj.rotation.z = sw * 0.035 * amt;
  };
}

/** Yolcu figürü (ayakta duruş). Dönüş: { look, obj } — obj'nin ayak tabanı y≈0 */
export function buildPassengerFigure(variant, biome, lookId = null) {
  let look = lookById(lookId, biome) || passengerLook(variant, biome);
  let r = buildPose(look, 'stand');
  if (!r) {
    look = GENERIC_LOOKS[0];
    r = buildPose(look, 'stand');
  }
  r.obj.userData.updateWalk = makeWalker(r.obj, r.obj, r.ctx.limbs || [], false);
  r.obj.userData.limbs = r.ctx.limbs || []; // kol/bacak pivotları: peron idle hareketleri (saate bakma, oturma) için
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
  const maskNodes = [sit, stand].map((r) => makeMaskNode(r.ctx, r.obj)); // ölçek verilmeden önce: kutu hesapları yerel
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
  root.userData.setMask = (on) => {
    for (const m of maskNodes) m.visible = on;
  };
  root.userData.maskNode = () => maskNodes[root.userData.pose === 'sit' ? 0 : 1]; // şu anki duruşun maskesi
  // yüz ifadesi: setFace(ad, süre?) süre bitince dinlenme ifadesine (rest) döner; updateFace(dt) yakındaki yolcular için çağrılır
  const faces = [sit.face, stand.face].filter(Boolean);
  const fs = { name: 'neutral', rest: 'neutral', left: 0 };
  const showFace = (n) => faces.forEach((f) => f.set(n));
  root.userData.hasFace = faces.length > 0;
  root.userData.faceName = () => fs.name;
  root.userData.setFace = (name, secs = 0) => {
    if (!FACE_EXPR[name]) name = 'neutral';
    fs.name = name;
    fs.left = secs > 0 ? secs : 0;
    showFace(name);
  };
  root.userData.setRest = (name) => {
    if (!FACE_EXPR[name] || fs.rest === name) return;
    fs.rest = name;
    if (fs.left <= 0 && fs.name !== name) {
      fs.name = name;
      showFace(name);
    }
  };
  root.userData.updateFace = (dt) => {
    if (fs.left > 0) {
      fs.left -= dt;
      if (fs.left <= 0) {
        fs.name = fs.rest;
        showFace(fs.rest);
      }
    }
    for (const f of faces) f.update(dt);
  };
  root.userData.updateWalk = makeWalker(root, stand.obj, stand.ctx.limbs || []);
  root.userData.limbs = stand.ctx.limbs || []; // ayakta duruşun uzuvları (kol/bacak pivotları): dışarıdan oynatılabilir (büfe satıcısı)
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
