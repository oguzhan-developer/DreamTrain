// 9.11 ZAMAN VADİSİ — zamanın farklı hızlarda aktığı fantastik sonbahar vadisi.
// Turuncu-kızıl ağaçlar, havada donmuş yapraklar, eski taş köprüler, sisli göller,
// zamanda donmuş anlar (havada asılı kalmış araba, donmuş sıçrama), dev saat kuleleri ve hayalet tren yankısı.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';

const { part, merge, PRIM } = kit;
const TAU = Math.PI * 2;
const GY = -0.5; // zemin taban yüksekliği (biomeConfig: y -0.4)
const CORRIDOR_SAFE = 10; // donmuş yaprak sarmalları için güvenli yan mesafe

const AUTUMN = [0xd8401a, 0xe8642a, 0xf08a2a, 0xc82a1a, 0xffa83a, 0xb8321a];
const TINTS = [0xffffff, 0xffe2d2, 0xffcdb6, 0xfff0c4, 0xffd8d0];
const FOG = new THREE.Color(0xd89a7a);

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

/** Kendi materyaline sahip (opaklığı canlandırılabilir) ışıma sprite'ı. */
function ownHalo(color, size, opacity = 0) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.glowTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.set(size, size, 1);
  return s;
}

/** Uzak katman rengi: sis rengine karıştırılmış ton (sis etkilenmeyen materyal için). */
function hazy(hex, k = 0.45) {
  return _c.set(hex).lerp(FOG, k).getHex();
}

/** Beş loblu akçaağaç yaprağı (merkez orijinde, düzlem XY). */
function mapleLeafGeometry(size = 1) {
  const s = new THREE.Shape();
  const radii = [0.5, 0.3, 0.17, 0.3];
  const n = 20;
  for (let i = 0; i < n; i++) {
    const a = Math.PI / 2 + (i / n) * TAU;
    const r = radii[i % 4] * size;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return new THREE.ShapeGeometry(s, 1);
}

/** Dişli çark parçaları (eksen Z, yüzü +Z'ye bakar). */
function gearParts(R, teeth, thick, color, at = [0, 0, 0], rot = [0, 0, 0]) {
  const parts = [];
  const g = new THREE.Group();
  g.position.set(at[0], at[1], at[2]);
  g.rotation.set(rot[0], rot[1], rot[2]);
  g.updateMatrix();
  const add = (geo, col, t) => {
    const p = part(geo, col, t);
    p.applyMatrix4(g.matrix);
    parts.push(p);
  };
  add(PRIM.cylLow, color, { r: [Math.PI / 2, 0, 0], s: [R * 2, thick, R * 2] });
  add(PRIM.cylLow, 0x5a3a1a, { r: [Math.PI / 2, 0, 0], s: [R * 0.5, thick * 1.4, R * 0.5] });
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU;
    add(PRIM.box, color, { p: [Math.cos(a) * R, Math.sin(a) * R, 0], r: [0, 0, a], s: [R * 0.32, R * 0.22, thick] });
  }
  return parts;
}

/** Saat kadranı parçaları (yüz +Z yönünde). h/m: akrep/yelkovan açısı (saat yönünde, radyan). */
function clockFaceParts(R, at = [0, 0, 0], { face = 0xf6ead0, rim = 0xb8862e, tick = 0x2a1a10, hands = true, h = 5.2, m = 0.35 } = {}) {
  const [x, y, z] = at;
  const disc = new THREE.CylinderGeometry(0.5, 0.5, 1, 28);
  const parts = [
    part(disc, rim, { p: [x, y, z - 0.12], r: [Math.PI / 2, 0, 0], s: [R * 2.25, 0.3, R * 2.25] }),
    part(disc, face, { p: [x, y, z], r: [Math.PI / 2, 0, 0], s: [R * 2, 0.2, R * 2] }),
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const big = i % 3 === 0;
    parts.push(part(PRIM.box, tick, { p: [x + Math.sin(a) * R * 0.8, y + Math.cos(a) * R * 0.8, z + 0.12], r: [0, 0, -a], s: [R * (big ? 0.09 : 0.05), R * (big ? 0.24 : 0.14), 0.06] }));
  }
  if (hands) {
    const hl = R * 0.5;
    const ml = R * 0.75;
    parts.push(part(PRIM.box, tick, { p: [x + Math.sin(h) * hl * 0.5, y + Math.cos(h) * hl * 0.5, z + 0.16], r: [0, 0, -h], s: [R * 0.08, hl, 0.06] }));
    parts.push(part(PRIM.box, tick, { p: [x + Math.sin(m) * ml * 0.5, y + Math.cos(m) * ml * 0.5, z + 0.2], r: [0, 0, -m], s: [R * 0.05, ml, 0.06] }));
    parts.push(part(PRIM.sphereLow, rim, { p: [x, y, z + 0.22], s: R * 0.14 }));
  }
  disc.dispose();
  return parts;
}

/** Döndürülebilir saat ibresi geometrisi: pivot orijinde, ibre +Y boyunca uzanır. */
function handGeometry(w, len, d = 0.2) {
  const g = new THREE.BoxGeometry(w, len, d);
  g.translate(0, len * 0.42, 0);
  return g;
}

/** Donmuş su sıçraması (taç şeklinde damlalar). */
function splashParts(at, size = 1, color = 0xd8f4ff) {
  const [x, y, z] = at;
  const parts = [part(PRIM.cylLow, color, { p: [x, y + 0.6 * size, z], s: [0.35 * size, 1.2 * size, 0.35 * size] })];
  parts.push(part(PRIM.sphereLow, color, { p: [x, y + 1.35 * size, z], s: 0.42 * size }));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    const r = 0.9 * size;
    parts.push(part(PRIM.sphereLow, color, { p: [x + Math.cos(a) * r, y + 0.45 * size, z + Math.sin(a) * r], r: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], s: [0.18 * size, 0.7 * size, 0.18 * size] }));
    if (i % 2 === 0) parts.push(part(PRIM.sphereLow, color, { p: [x + Math.cos(a) * r * 1.5, y + (1.1 + (i % 3) * 0.3) * size, z + Math.sin(a) * r * 1.5], s: 0.16 * size }));
  }
  parts.push(part(PRIM.cylLow, color, { p: [x, y + 0.04, z], s: [2.4 * size, 0.06, 2.4 * size] }));
  return parts;
}

/** Hayalet tren yankısı: lokomotif + iki vagon (ön yüz -Z). */
function ghostTrainGeometry() {
  const p = [];
  const c1 = 0xffe2b0;
  const c2 = 0xffc070;
  const c3 = 0xa8e8ff;
  // lokomotif
  p.push(part(PRIM.cyl, c1, { p: [0, 2.0, -2.6], r: [Math.PI / 2, 0, 0], s: [2.3, 5.0, 2.3] }));
  p.push(part(PRIM.box, c2, { p: [0, 2.4, 1.2], s: [2.8, 3.2, 2.6] }));
  p.push(part(PRIM.box, c1, { p: [0, 4.15, 1.2], s: [3.1, 0.3, 3.0] }));
  p.push(part(PRIM.cyl, c2, { p: [0, 3.9, -4.0], s: [0.6, 1.6, 0.6] }));
  p.push(part(PRIM.cone, c3, { p: [0, 0.9, -5.4], r: [-Math.PI / 2, 0, 0], s: [2.6, 1.2, 1.6] }));
  p.push(part(PRIM.sphere, c3, { p: [0, 2.2, -5.15], s: [0.8, 0.8, 0.3] }));
  p.push(part(PRIM.box, c1, { p: [0, 0.6, -1.4], s: [2.6, 0.5, 8.4] }));
  for (const z of [-4, -2.2, -0.4, 1.4]) for (const x of [-1.25, 1.25]) p.push(part(PRIM.cylLow, c3, { p: [x, 0.7, z], r: [0, 0, Math.PI / 2], s: [1.2, 0.25, 1.2] }));
  // vagonlar
  for (let w = 0; w < 2; w++) {
    const z0 = 7.6 + w * 9.4;
    p.push(part(PRIM.box, w ? c1 : c2, { p: [0, 2.3, z0], s: [2.9, 3.0, 8.6] }));
    p.push(part(PRIM.box, c1, { p: [0, 3.95, z0], s: [3.1, 0.3, 8.8] }));
    for (let i = 0; i < 4; i++) p.push(part(PRIM.box, c3, { p: [1.46, 2.7, z0 - 3 + i * 2], s: [0.05, 0.9, 1.3] }), part(PRIM.box, c3, { p: [-1.46, 2.7, z0 - 3 + i * 2], s: [0.05, 0.9, 1.3] }));
    for (const z of [-3, 3]) for (const x of [-1.25, 1.25]) p.push(part(PRIM.cylLow, c3, { p: [x, 0.6, z0 + z], r: [0, 0, Math.PI / 2], s: [1.0, 0.25, 1.0] }));
  }
  return merge(p);
}

/** Dev saat kulesi (uzak katman ve gösteri ortak). İbreleri ayrı mesh olarak döndürür. */
function buildClockTower({ scale = 1, haze = 0, basic = true, glow = 1.25 } = {}) {
  const g = new THREE.Group();
  const col = (h) => (haze ? hazy(h, haze) : h);
  const parts = [
    part(PRIM.box, col(0x8a6a58), { p: [0, 2, 0], s: [22, 4, 22] }),
    part(PRIM.box, col(0x9a7a62), { p: [0, 40, 0], s: [16, 76, 16] }),
    part(PRIM.box, col(0x7a5a48), { p: [0, 78.5, 0], s: [18, 3, 18] }),
    part(PRIM.box, col(0xa8846a), { p: [0, 88, 0], s: [17, 16, 17] }),
    part(PRIM.box, col(0x6a4a3a), { p: [0, 97, 0], s: [19, 2.4, 19] }),
    part(new THREE.ConeGeometry(0.5, 1, 4), col(0x5a2a2a), { p: [0, 116, 0], r: [0, Math.PI / 4, 0], s: [24, 36, 24] }),
    part(PRIM.cylLow, col(0xd8a84a), { p: [0, 136, 0], s: [0.6, 8, 0.6] }),
    part(PRIM.sphereLow, col(0xffd070), { p: [0, 140.5, 0], s: 1.6 }),
  ];
  // pencere şeritleri ve köşe payandaları
  for (let i = 0; i < 6; i++) parts.push(part(PRIM.box, col(0x4a2e22), { p: [0, 12 + i * 10, 8.05], s: [2.2, 4.5, 0.3] }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(part(PRIM.box, col(0x7a5a48), { p: [sx * 8.4, 40, sz * 8.4], s: [2.2, 78, 2.2] }));
  const faceParts = clockFaceParts(6.8, [0, 88, 8.7], { hands: false, face: col(0xfff0c8), rim: col(0xc89a3a), tick: col(0x3a2414) });
  const body = new THREE.Mesh(merge(parts), basic ? new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }) : kit.vcStandard({ roughness: 0.85 }));
  const faceMat = kit.vcBasic({ fog: !basic });
  faceMat.color.setScalar(glow);
  const face = new THREE.Mesh(merge(faceParts), faceMat);
  const handMat = new THREE.MeshBasicMaterial({ color: col(0x2a1a10), fog: !basic });
  const hour = new THREE.Mesh(handGeometry(0.9, 4.4, 0.3), handMat);
  const minute = new THREE.Mesh(handGeometry(0.55, 6.2, 0.3), handMat);
  hour.position.set(0, 88, 9.0);
  minute.position.set(0, 88, 9.2);
  g.add(body, face, hour, minute);
  g.scale.setScalar(scale);
  g.userData.hour = hour;
  g.userData.minute = minute;
  return g;
}

export default class TimeBiome extends BiomeVisual {
  static id = 'time';

  buildProps() {
    const r = Math.random;
    // 1) Kızıl akçaağaçlar (rüzgârda salınır)
    const maple = [part(PRIM.cylLow, 0x5a3422, { p: [0, 2.2, 0], s: [0.6, 4.6, 0.6] })];
    maple.push(part(PRIM.box, 0x5a3422, { p: [0.7, 3.8, 0], r: [0, 0, -0.7], s: [0.25, 2.0, 0.25] }));
    maple.push(part(PRIM.box, 0x5a3422, { p: [-0.6, 4.1, 0.3], r: [0.3, 0, 0.8], s: [0.22, 1.8, 0.22] }));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + r();
      const rr = i === 0 ? 0 : 1.4 + r() * 0.9;
      const sz = 2.2 + r() * 1.4;
      maple.push(part(PRIM.sphereLow, AUTUMN[i % AUTUMN.length], { p: [Math.cos(a) * rr, 5.8 + r() * 1.8 - rr * 0.25, Math.sin(a) * rr], s: [sz, sz * 0.85, sz] }));
    }
    this.addKind({
      name: 'mapleTrees',
      geometry: merge(maple),
      material: kit.vcStandard({ roughness: 0.85, flatShading: true }),
      perChunk: 16,
      sway: 0.5,
      colors: true,
      place: (c) => {
        // küçük korular halinde
        const groves = c.rng.int(3, 5);
        for (let gI = 0; gI < groves; gI++) {
          const gx = c.sideX(11, 75);
          const gd = c.d();
          const n = c.rng.int(2, 4);
          for (let i = 0; i < n; i++) {
            const x = gx + c.rng.range(-5, 5);
            const sc = c.rng.range(0.8, 1.6);
            if (Math.abs(x) < 9 + 4 * sc) continue; // taç yarıçapı koridora taşmasın
            c.add(x, GY, gd + c.rng.range(-8, 8), { rotY: c.rng.range(0, TAU), scale: sc, color: c.rng.pick(TINTS) });
          }
        }
      },
    });

    // 2) Altın kavaklar (uzun, ince)
    const poplar = [part(PRIM.cylLow, 0x6a4a32, { p: [0, 3, 0], s: [0.4, 6, 0.4] })];
    for (let i = 0; i < 4; i++) poplar.push(part(PRIM.sphereLow, [0xffc040, 0xf0a020, 0xffd860, 0xe89018][i], { p: [(r() - 0.5) * 0.4, 4.4 + i * 1.9, (r() - 0.5) * 0.4], s: [2.6 - i * 0.4, 3.4, 2.6 - i * 0.4] }));
    this.addKind({
      name: 'poplars',
      geometry: merge(poplar),
      material: kit.vcStandard({ roughness: 0.8, flatShading: true }),
      perChunk: 10,
      sway: 0.7,
      colors: true,
      place: (c) => {
        const n = c.rng.int(5, 10);
        for (let i = 0; i < n; i++) c.add(c.sideX(12, 95), GY, c.d(), { rotY: c.rng.range(0, TAU), scale: c.rng.range(0.9, 1.7), color: c.rng.pick(TINTS) });
      },
    });

    // 3) Havada donmuş yapraklar — zaman halkasıyla çevrili, donmuş rüzgâr sarmalı
    const leafGeo = mapleLeafGeometry(1);
    const frozen = [part(leafGeo, 0xffffff), part(PRIM.box, 0x8a4a1a, { p: [0, -0.55, 0], s: [0.04, 0.3, 0.02] }), part(PRIM.torus, 0xffe6a0, { s: [1.8, 1.8, 0.4] })];
    leafGeo.dispose();
    this.addKind({
      name: 'frozenLeaves',
      geometry: merge(frozen),
      material: kit.vcStandard({ roughness: 0.55, side: THREE.DoubleSide, emissive: 0x5a2a06, emissiveIntensity: 0.7 }),
      perChunk: 30,
      colors: true,
      place: (c) => {
        const swirls = c.rng.int(2, 3);
        for (let s = 0; s < swirls; s++) {
          const cx = c.sideX(13, 34);
          const cd = c.d();
          const cy = c.rng.range(1.5, 4);
          const a0 = c.rng.range(0, TAU);
          for (let i = 0; i < 10; i++) {
            const a = a0 + i * 0.62;
            const rr = 1 + i * 0.28;
            const x = cx + Math.cos(a) * rr;
            if (Math.abs(x) < CORRIDOR_SAFE) continue;
            c.add(x, cy + i * 0.42, cd + Math.sin(a) * rr, { rotX: c.rng.range(-1.2, 1.2), rotY: c.rng.range(0, TAU), rotZ: c.rng.range(0, TAU), scale: c.rng.range(0.5, 0.95), color: c.rng.pick(AUTUMN) });
          }
        }
      },
    });

    // 4) Eski taş köprü + zamanda donmuş an: köprüden düşen araba ve donmuş sıçrama
    const bridge = [];
    const stone = [0x9a8a78, 0x8a7a6a, 0xa89888];
    bridge.push(part(PRIM.box, 0x9a8a78, { p: [0, 4.6, 0], s: [17, 0.7, 3.4] }));
    bridge.push(part(PRIM.box, 0x7a6a5a, { p: [0, 5.25, 1.55], s: [17, 0.6, 0.35] }));
    bridge.push(part(PRIM.box, 0x7a6a5a, { p: [0, 5.25, -1.55], s: [17, 0.6, 0.35] }));
    for (let i = 0; i <= 10; i++) {
      const a = (Math.PI * i) / 10;
      bridge.push(part(PRIM.box, stone[i % 3], { p: [Math.cos(a) * 3.6, 0.2 + Math.sin(a) * 3.6, 0], r: [0, 0, a + Math.PI / 2], s: [1.2, 0.9, 3.2] }));
    }
    for (const sx of [-1, 1]) {
      bridge.push(part(PRIM.box, 0x8a7a6a, { p: [sx * 5.9, 2.2, 0], s: [3.4, 4.4, 3.1] }));
      bridge.push(part(PRIM.box, 0x7a6a5a, { p: [sx * 8.0, 2.2, 0], s: [1.6, 5.4, 3.6] }));
      bridge.push(part(PRIM.sphereLow, 0x6a7a32, { p: [sx * 5.5, 3.6, 1.6], s: [2.4, 1.0, 0.6] }));
    }
    bridge.push(part(PRIM.box, 0x4a7a98, { p: [0, 0.08, 0], s: [6.5, 0.14, 28] }));
    // düşen araba
    const cartAt = [1.4, 2.6, 3.4];
    const cart = new THREE.Group();
    cart.position.set(cartAt[0], cartAt[1], cartAt[2]);
    cart.rotation.set(0.6, 0.3, -0.45);
    cart.updateMatrix();
    const cartParts = [
      part(PRIM.box, 0x7a4a2a, { p: [0, 0, 0], s: [2.2, 0.9, 1.4] }),
      part(PRIM.box, 0x5a321a, { p: [0, -0.5, 0], s: [2.4, 0.15, 1.5] }),
      part(PRIM.cylLow, 0x3a2414, { p: [-0.7, -0.6, 0.8], r: [Math.PI / 2, 0, 0], s: [0.9, 0.12, 0.9] }),
      part(PRIM.cylLow, 0x3a2414, { p: [0.7, -0.6, 0.8], r: [Math.PI / 2, 0, 0], s: [0.9, 0.12, 0.9] }),
      part(PRIM.cylLow, 0x3a2414, { p: [-0.7, -0.6, -0.8], r: [Math.PI / 2, 0, 0], s: [0.9, 0.12, 0.9] }),
      part(PRIM.box, 0x5a321a, { p: [1.8, -0.3, 0], r: [0, 0, 0.3], s: [1.6, 0.1, 0.1] }),
    ];
    for (const g of cartParts) {
      g.applyMatrix4(cart.matrix);
      bridge.push(g);
    }
    // donmuş elmalar/balkabakları havada
    for (let i = 0; i < 7; i++) bridge.push(part(PRIM.sphereLow, i % 3 ? 0xd82a1a : 0xf08a1a, { p: [cartAt[0] + (r() - 0.5) * 2.4, cartAt[1] + 0.6 + r() * 1.6, cartAt[2] + 0.6 + r() * 1.2], s: i % 3 ? 0.32 : 0.55 }));
    // kopmuş korkuluk taşları
    for (let i = 0; i < 4; i++) bridge.push(part(PRIM.box, 0x8a7a6a, { p: [0.4 + i * 0.6, 4.2 - i * 0.5, 2.2 + i * 0.3], r: [r(), r(), r()], s: 0.45 }));
    bridge.push(...splashParts([cartAt[0] - 0.2, 0.12, cartAt[2] - 0.4], 0.9));
    this.addKind({
      name: 'stoneBridges',
      geometry: merge(bridge),
      material: kit.vcStandard({ roughness: 0.82 }),
      perChunk: 2,
      place: (c) => {
        if (c.rng.chance(0.7)) c.add(c.sideX(23, 70), GY, c.d(), { rotY: c.rng.range(-0.4, 0.4) + (c.rng.chance(0.5) ? Math.PI : 0), scale: c.rng.range(0.9, 1.25) });
      },
    });

    // 5) Sisli göller: donmuş sıçrama, havada asılı kalmış koi balığı
    const lake = [];
    const lakeDisc = new THREE.CylinderGeometry(0.5, 0.5, 1, 28);
    lake.push(part(lakeDisc, 0x5a7a98, { p: [0, 0.05, 0], s: [20, 0.2, 14] }));
    lake.push(part(lakeDisc, 0x7a9cb8, { p: [0, 0.12, 0], s: [14, 0.2, 9] }));
    lakeDisc.dispose();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      lake.push(part(PRIM.sphereLow, i % 2 ? 0x8a7a6a : 0x9a8a7a, { p: [Math.cos(a) * 10.2, 0.15, Math.sin(a) * 7.2], s: [1.4 + r(), 0.8, 1.2 + r()] }));
    }
    for (let i = 0; i < 6; i++) {
      const a = r() * TAU;
      const x = Math.cos(a) * 9;
      const z = Math.sin(a) * 6.2;
      lake.push(part(PRIM.cylLow, 0x8a7a3a, { p: [x, 1.0, z], s: [0.08, 2.0, 0.08] }), part(PRIM.capsule, 0x5a3a1a, { p: [x, 2.1, z], s: [0.18, 0.3, 0.18] }));
    }
    lake.push(...splashParts([1.5, 0.15, 0.5], 1.4, 0xe0f6ff));
    // havada donmuş koi
    const koi = new THREE.Group();
    koi.position.set(-1.8, 2.6, -0.6);
    koi.rotation.set(0, 0.4, 0.7);
    koi.updateMatrix();
    for (const g of [
      part(PRIM.sphere, 0xff7a2a, { s: [1.5, 0.55, 0.5] }),
      part(PRIM.sphere, 0xffffff, { p: [0.3, 0.1, 0], s: [0.6, 0.35, 0.52] }),
      part(new THREE.ConeGeometry(0.5, 1, 4), 0xff5a1a, { p: [-0.95, 0, 0], r: [0, 0, Math.PI / 2], s: [0.7, 0.6, 0.15] }),
    ]) {
      g.applyMatrix4(koi.matrix);
      lake.push(g);
    }
    for (let i = 0; i < 6; i++) lake.push(part(PRIM.sphereLow, 0xe0f6ff, { p: [-1.2 + i * 0.35, 1.4 + Math.sin(i * 0.6) * 0.9, -0.3], s: 0.14 }));
    this.lakeSpots = [];
    this.addKind({
      name: 'mistyLakes',
      geometry: merge(lake),
      material: kit.vcStandard({ roughness: 0.18, metalness: 0.25 }),
      perChunk: 2,
      place: (c) => {
        this.lakeSpots.length = 0;
        const n = c.rng.int(0, 2);
        for (let i = 0; i < n; i++) {
          const x = c.sideX(22, 70);
          const d = c.d();
          const rot = c.rng.range(0, TAU);
          if (c.add(x, GY, d, { rotY: rot })) this.lakeSpots.push(x, d, rot);
        }
      },
    });
    // 6) Göl sisi (eklemeli, şeffaf) — göllerle aynı konumda
    const mist = merge([
      part(PRIM.sphereLow, 0xffffff, { p: [0, 0.8, 0], s: [24, 1.8, 17] }),
      part(PRIM.sphereLow, 0xffe8d8, { p: [2, 1.8, 1], s: [16, 2.4, 11] }),
      part(PRIM.sphereLow, 0xffd8c8, { p: [-3, 2.6, -1], s: [10, 2.2, 8] }),
    ]);
    this.addKind({
      name: 'lakeMist',
      geometry: mist,
      material: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }),
      perChunk: 2,
      sway: 0.6,
      place: (c) => {
        for (let i = 0; i < this.lakeSpots.length; i += 3) c.add(this.lakeSpots[i], GY, this.lakeSpots[i + 1], { rotY: this.lakeSpots[i + 2] });
      },
    });

    // 7) Rayların üzerinden geçen saat kemeri (üst yapı y > 8)
    const arch = [];
    for (const sx of [-1, 1]) {
      arch.push(part(PRIM.box, 0x8a7a6a, { p: [sx * 11.5, 0.6, 0], s: [3.2, 1.2, 3.4] }));
      arch.push(part(PRIM.box, 0x9a8a78, { p: [sx * 11.5, 8, 0], s: [2.2, 15, 2.6] }));
      arch.push(part(PRIM.box, 0x7a6a5a, { p: [sx * 11.5, 15.6, 0], s: [3.0, 1.0, 3.2] }));
      arch.push(part(PRIM.sphereLow, 0xd8401a, { p: [sx * 11.5, 17.0, 0], s: 1.6 }));
    }
    for (let i = 0; i <= 12; i++) {
      const a = (Math.PI * i) / 12;
      const x = Math.cos(a) * 11.5;
      const y = 5 + Math.sin(a) * 8.5;
      arch.push(part(PRIM.box, i % 2 ? 0xa8987a : 0x8a7a6a, { p: [x, y, 0], r: [0, 0, Math.atan2(Math.cos(a) * 8.5, -Math.sin(a) * 11.5)], s: [3.1, 1.0, 2.4] }));
    }
    arch.push(part(PRIM.box, 0x7a6a5a, { p: [0, 14.8, 0], s: [8.4, 1.0, 2.8] }));
    arch.push(part(PRIM.box, 0x9a7a62, { p: [0, 18.8, 0], s: [7, 7, 2.2] }));
    arch.push(part(new THREE.ConeGeometry(0.5, 1, 4), 0x6a2a22, { p: [0, 24.2, 0], r: [0, Math.PI / 4, 0], s: [9.6, 4, 3.2] }));
    arch.push(...clockFaceParts(2.7, [0, 18.8, 1.25], { h: 10 * (TAU / 12), m: 2 * (TAU / 12) }));
    this.addKind({
      name: 'clockArches',
      geometry: merge(arch),
      material: kit.vcStandard({ roughness: 0.8 }),
      perChunk: 1,
      place: (c) => {
        if (c.rng.chance(0.55)) c.add(0, GY, c.start + c.len * c.rng.range(0.2, 0.8));
      },
    });
  }

  buildFar() {
    const rnd = Math.random;
    // Sonbahar tepeleri
    const hillMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const hillCols = [0xa8482a, 0xc8642a, 0x8a3a2a, 0xd88a3a, 0x7a4a3a];
    for (let i = 0; i < 4; i++) {
      const parts = [];
      for (let k = 0; k < 9; k++) {
        const s = 40 + rnd() * 50;
        parts.push(part(PRIM.sphereLow, hazy(hillCols[(k + i) % 5], 0.35 + (i % 2) * 0.2), { p: [(k - 4) * 34 + rnd() * 14, -s * 0.25, rnd() * 30], s: [s * 1.6, s * 0.8, s] }));
      }
      const m = new THREE.Mesh(merge(parts), hillMat);
      m.position.set((i % 2 ? 1 : -1) * (210 + rnd() * 80), -6, -320 - i * 160);
      this.addFar(m, { parallax: 0.03, zMin: -1000, zMax: -260 });
    }
    // Dev saat kuleleri — ibreleri farklı hızlarda döner (biri geriye!)
    this.towers = [];
    for (let i = 0; i < 2; i++) {
      const t = buildClockTower({ scale: 0.9 + rnd() * 0.3, haze: 0.3 });
      t.position.set((i ? 1 : -1) * (150 + rnd() * 60), -4, -430 - i * 260);
      t.rotation.y = (i ? -1 : 1) * 0.35;
      t.userData.rate = i ? -0.22 : 0.9;
      this.towers.push(t);
      this.addFar(t, { parallax: 0.05, zMin: -1000, zMax: -300 });
    }
  }

  buildLife() {
    // Yaprak savruntuları: her küme kendi zaman hızında (biri tersine akar — yapraklar yükselir)
    const leafGeo = mapleLeafGeometry(0.55);
    const leafMat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7, emissive: 0x3a1404, emissiveIntensity: 0.6 });
    this.leafN = 96;
    this.leaves = new THREE.InstancedMesh(leafGeo, leafMat, this.leafN);
    this.leaves.frustumCulled = false;
    this.leaves.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.leafN; i++) this.leaves.setColorAt(i, _c.set(AUTUMN[i % AUTUMN.length]));
    this.life.add(this.leaves);
    this.leafAng = new Float32Array(this.leafN);
    this.leafRad = new Float32Array(this.leafN);
    this.leafPh = new Float32Array(this.leafN);
    this.leafSpin = new Float32Array(this.leafN);
    for (let i = 0; i < this.leafN; i++) {
      this.leafAng[i] = Math.random() * TAU;
      this.leafRad[i] = 0.6 + Math.random() * 3.6;
      this.leafPh[i] = Math.random();
      this.leafSpin[i] = (0.4 + Math.random() * 0.9) * (Math.random() < 0.5 ? -1 : 1);
    }
    const RATES = [1, 0.3, 1.7, -0.6];
    this.flurries = Array.from({ length: 4 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (11 + i * 4), z: -60 - i * 70, h: 9 + Math.random() * 5, time: Math.random() * 10, rate: RATES[i] }));
    this.flurryRates = RATES;
    this.timeFlow = 1; // gösteride yapraklar donar
    this.timeTarget = 1;

    // Hayalet tren yankısı: önceki hareketlerin yarı saydam yankıları
    const ghostGeo = ghostTrainGeometry();
    this.ghosts = [];
    for (let k = 0; k < 4; k++) {
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
      const g = new THREE.Mesh(ghostGeo, mat);
      g.frustumCulled = false;
      g.visible = false;
      this.ghosts.push(g);
      this.life.add(g);
    }
    this.ghostHalo = ownHalo(0xffd890, 9, 0);
    this.ghostHalo.visible = false;
    this.life.add(this.ghostHalo);
  }

  updateLife(dt, t, view) {
    const camZ = view.camera.position.z;
    const revealZ = this.uRevealZ.value - 20;
    // zaman akışı (gösteri sırasında donar)
    this.timeFlow += (this.timeTarget - this.timeFlow) * Math.min(1, dt * 3);
    const flow = this.timeFlow;

    // uzak saat kuleleri
    if (this.towers) {
      for (const tw of this.towers) {
        const tm = t * tw.userData.rate * flow;
        tw.userData.minute.rotation.z = -tm;
        tw.userData.hour.rotation.z = -tm / 12 - 1.3;
      }
    }

    // yaprak savruntuları
    let k = 0;
    const per = this.leafN / this.flurries.length;
    for (let f = 0; f < this.flurries.length; f++) {
      const fl = this.flurries[f];
      fl.time += dt * fl.rate * flow;
      if (fl.z > camZ + 25) {
        fl.z = camZ - 140 - Math.random() * 200;
        fl.x = (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 16);
        fl.h = 8 + Math.random() * 6;
        fl.rate = this.flurryRates[(Math.random() * this.flurryRates.length) | 0];
      }
      const hidden = fl.z < revealZ;
      for (let j = 0; j < per; j++, k++) {
        const ft = fl.time;
        let ph = (this.leafPh[k] + ft * 0.09) % 1;
        if (ph < 0) ph += 1;
        const a = this.leafAng[k] + ft * this.leafSpin[k];
        const rr = this.leafRad[k] * (0.6 + ph * 0.6);
        _p.set(fl.x + Math.cos(a) * rr, GY + 0.3 + fl.h * (1 - ph), fl.z + Math.sin(a) * rr);
        _e.set(ft * 1.7 + k, ft * 1.1 + k * 0.3, Math.sin(ft * 2 + k) * 0.9);
        _q.setFromEuler(_e);
        _s.setScalar(hidden ? 0 : 1);
        _m.compose(_p, _q, _s);
        this.leaves.setMatrixAt(k, _m);
      }
    }
    this.leaves.instanceMatrix.needsUpdate = true;

    // hayalet tren yankısı: 16 sn'lik döngü, her döngüde taraf değiştirir
    const cycle = 16;
    const u = (t % cycle) / cycle;
    const side = Math.floor(t / cycle) % 2 ? 1 : -1;
    const env = Math.min(smooth01(u / 0.15), smooth01((1 - u) / 0.2));
    for (let e = 0; e < this.ghosts.length; e++) {
      const g = this.ghosts[e];
      const tt = t - e * 0.55;
      const z = camZ - 46 - Math.sin(tt * 0.42) * 30 + e * 7;
      g.position.set(side * 13.5, GY + 0.4 + Math.sin(tt * 1.3) * 0.15, z);
      g.material.opacity = env * (e === 0 ? 0.42 : 0.26 * Math.pow(0.6, e - 1));
      g.visible = env > 0.01 && z > revealZ;
    }
    this.ghostHalo.position.set(side * 13.5, 2.6, this.ghosts[0].position.z - 5);
    this.ghostHalo.visible = this.ghosts[0].visible;
    this.ghostHalo.material.opacity = env * 0.45;
  }

  /** Dev saat kulesi çalar; altın zaman dalgaları yayılır ve yapraklar donar. */
  createSpectacle(view) {
    const biome = this;
    const side = Math.random() < 0.5 ? -1 : 1;
    const tower = buildClockTower({ scale: 0.55, basic: false, glow: 1.6 });
    const camZ0 = view.camera.position.z;
    const tz = camZ0 - 330;
    tower.position.set(side * 52, GY - 1, tz);
    tower.rotation.y = -side * 0.45;
    // çan kulesinde sallanan altın çan
    // kadranın altında, dışarı uzanan kolda sallanan altın çan
    const bracket = kit.mesh([part(PRIM.box, 0x5a3a22, { p: [0, 78, 11], s: [2, 2, 8] }), part(PRIM.box, 0x5a3a22, { p: [0, 75.5, 14], s: [1.2, 4, 1.2] })], { metal: true });
    const bell = kit.mesh([part(PRIM.sphere, 0xe8b040, { p: [0, -2.2, 0], s: [5, 5.4, 5] }), part(PRIM.cone, 0xe8b040, { p: [0, -4.6, 0], s: [7, 2.6, 7] }), part(PRIM.sphereLow, 0x8a5a1a, { p: [0, -6.2, 0], s: 1.4 })], { metal: true });
    bell.position.set(0, 73.5, 14);
    tower.add(bracket, bell);
    const faceHalo = ownHalo(0xffd890, 34, 0);
    faceHalo.position.set(0, 88, 10);
    tower.add(faceHalo);
    view.scene.add(tower);

    // altın dalgalar: yerde halka + yarı saydam dikey duvar
    const ringGeo = new THREE.RingGeometry(0.975, 1, 128);
    const wallGeo = new THREE.CylinderGeometry(1, 1, 1, 96, 1, true);
    wallGeo.translate(0, 0.5, 0);
    const ripples = [];
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffd070, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      ring.rotation.x = -Math.PI / 2;
      const wall = new THREE.Mesh(wallGeo, new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      ring.visible = wall.visible = false;
      ring.frustumCulled = wall.frustumCulled = false;
      view.scene.add(ring, wall);
      ripples.push({ ring, wall, age: -1 });
    }
    const CHIMES = [1.5, 4.2, 6.9];
    let chimeIdx = 0;
    let t = 0;
    view.bus?.emit('sfx', { id: 'rumble' });
    biome.timeTarget = 1;
    const hands = tower.userData;
    const SPIN7 = 0.35 * 49; // t = 7'deki dönüş
    const FINAL = Math.ceil(SPIN7 / TAU) * TAU; // yelkovan 12'de durur
    let flash = 0;
    return {
      update(dt) {
        t += dt;
        // ibreler giderek hızlanır, son çandan sonra tam 12'de durur
        const spin = t < 7 ? t * t * 0.35 : SPIN7 + (FINAL - SPIN7) * smooth01((t - 7) / 1.2);
        hands.minute.rotation.z = -spin;
        hands.hour.rotation.z = -spin / 12;
        bell.rotation.z = Math.sin(t * 3.2) * 0.35 * Math.max(0, 1 - Math.max(0, t - 8) * 0.2);
        flash = Math.max(0, flash - dt * 1.4);
        faceHalo.material.opacity = 0.25 + flash * 0.75;
        if (chimeIdx < CHIMES.length && t >= CHIMES[chimeIdx]) {
          const rp = ripples[chimeIdx];
          rp.age = 0;
          rp.ring.visible = rp.wall.visible = true;
          rp.ring.position.set(tower.position.x, 0.9, tower.position.z);
          rp.wall.position.set(tower.position.x, GY, tower.position.z);
          view.bus?.emit('sfx', { id: 'chime' });
          flash = 1;
          if (chimeIdx === 1) biome.timeTarget = 0.03; // yapraklar havada donar
          if (view.particles) {
            const wp = faceHalo.getWorldPosition(_p);
            view.particles.glow.emit({ x: wp.x, y: wp.y, z: wp.z, count: 60, speed: 14, spread: [1, 1, 1], dir: [0, 0, 0], color: 0xffd070, color2: 0xffffff, life: 1.6, size: 1.6, sizeEnd: 0.1, gravity: 0, drag: 1.2 });
          }
          chimeIdx++;
        }
        for (const rp of ripples) {
          if (rp.age < 0) continue;
          rp.age += dt;
          const rad = 4 + rp.age * 95;
          const fade = Math.max(0, 1 - rp.age / 4.2);
          rp.ring.scale.set(rad, rad, 1);
          rp.wall.scale.set(rad, 7 + rp.age * 2, rad);
          rp.ring.material.opacity = fade * 0.9;
          rp.wall.material.opacity = fade * 0.22;
          if (fade <= 0) {
            rp.age = -1;
            rp.ring.visible = rp.wall.visible = false;
          }
        }
        // dalga trene ulaştığında parıltı
        if (view.particles && t > 2 && t < 10 && Math.random() < dt * 6) {
          const cz = view.camera.position.z;
          view.particles.glow.emit({ x: (Math.random() - 0.5) * 30, y: 2 + Math.random() * 6, z: cz - 20 - Math.random() * 40, count: 6, speed: 1.5, spread: [1, 1, 1], dir: [0, 0.3, 0], color: 0xffe0a0, color2: 0xffb050, life: 1.4, size: 0.7, sizeEnd: 0.05, gravity: -0.4, drag: 0.6 });
        }
        if (t > 11) biome.timeTarget = 1;
        return t < 17;
      },
      dispose() {
        view.scene.remove(tower);
        for (const rp of ripples) {
          view.scene.remove(rp.ring, rp.wall);
          rp.ring.material.dispose();
          rp.wall.material.dispose();
        }
        ringGeo.dispose();
        wallGeo.dispose();
        tower.traverse((o) => {
          if (o.isMesh) {
            o.geometry.dispose();
            if (o !== bell && o !== bracket) o.material.dispose(); // kit metal materyali paylaşımlı
          }
        });
        faceHalo.material.dispose();
        biome.timeTarget = 1;
      },
    };
  }

  static passengers = (() => {
    // iki nokta arasına gerilen parça (uzunluk y ekseninde, w/d kesit ölçüsü)
    const lim = (geo, c, a, b, w, d = w) => {
      const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const len = v.length() || 1e-4;
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.multiplyScalar(1 / len)));
      return part(geo, c, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r: [e.x, e.y, e.z], s: [w, len, d] });
    };
    // başa oturan kubbe (saç / şapka)
    const dome = (c, p, r, s) => part(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), c, { p, r, s });
    // yüzü dir yönüne bakan ince halka (R yarıçap, tube kalınlık çarpanı)
    const ring = (c, at, dir, R, tube = 1) => {
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(dir[0], dir[1], dir[2]).normalize()));
      return part(PRIM.torus, c, { p: at, r: [e.x, e.y, e.z], s: [2 * R, 2 * R, 2 * R * tube] });
    };
    // cep saati / zincir / düğme gibi küçük altın parçalar için ortak renkler
    const GOLD = 0xd8a840;
    return [
      {
        id: 'clockmaker',
        name: 'Saat Ustası',
        build: (k) => {
          const g = new THREE.Group();
          const B = k.PRIM;
          const vest = 0x6a4a3a;
          g.add(
            k.mesh([
              ...k.personParts({ body: 0xe6dcc6, legs: 0x3a2a22, skin: 0xf0c8a0, shoes: 0x2a1a14 }),
              // gömlek yakası ve koyu kırmızı papyon
              k.part(B.torus, 0xf6efe0, { p: [0, 1.34, 0], r: [Math.PI / 2, 0, 0], s: [0.34, 0.28, 0.55] }),
              k.part(B.sphere, 0x8a2a2a, { p: [0, 1.3, 0.155], s: [0.04, 0.04, 0.035] }),
              k.part(B.octa, 0x8a2a2a, { p: [-0.05, 1.3, 0.15], r: [0, 0.2, 0.25], s: [0.075, 0.05, 0.03] }),
              k.part(B.octa, 0x8a2a2a, { p: [0.05, 1.3, 0.15], r: [0, -0.2, -0.25], s: [0.075, 0.05, 0.03] }),
              // yelek: iki ön panel, altın düğmeler, zincir
              k.part(B.box, vest, { p: [-0.11, 1.06, 0.156], r: [0, -0.48, 0], s: [0.15, 0.5, 0.012] }),
              k.part(B.box, vest, { p: [0.11, 1.06, 0.156], r: [0, 0.48, 0], s: [0.15, 0.5, 0.012] }),
              k.part(B.sphere, GOLD, { p: [0.058, 1.2, 0.17], s: 0.022 }),
              k.part(B.sphere, GOLD, { p: [0.058, 1.1, 0.17], s: 0.022 }),
              k.part(B.sphere, GOLD, { p: [0.058, 1.0, 0.17], s: 0.022 }),
              k.part(B.sphere, GOLD, { p: [0.058, 0.9, 0.17], s: 0.022 }),
              lim(B.cyl, GOLD, [0.06, 1.0, 0.175], [-0.02, 0.95, 0.176], 0.01),
              lim(B.cyl, GOLD, [-0.02, 0.95, 0.176], [-0.12, 0.985, 0.162], 0.01),
              k.part(B.cyl, GOLD, { p: [-0.125, 0.975, 0.16], r: [Math.PI / 2, 0, 0], s: [0.05, 0.014, 0.05] }),
              // kemer ve toka
              k.part(B.torus, 0x2a1a10, { p: [0, 0.74, 0], r: [Math.PI / 2, 0, 0], s: [0.48, 0.35, 0.2] }),
              k.part(B.box, GOLD, { p: [0, 0.74, 0.18], s: [0.06, 0.045, 0.015] }),
              // gri saç, bıyık, ince çerçeveli gözlük
              dome(0xcfcfd6, [0, 1.555, -0.02], [-0.5, 0, 0], [0.45, 0.45, 0.45]),
              k.part(B.capsule, 0xcfcfd6, { p: [-0.045, 1.516, 0.205], r: [0, 0, 1.3], s: [0.05, 0.1, 0.05] }),
              k.part(B.capsule, 0xcfcfd6, { p: [0.045, 1.516, 0.205], r: [0, 0, -1.3], s: [0.05, 0.1, 0.05] }),
              k.part(B.torus, 0x7a5a2a, { p: [-0.075, 1.578, 0.203], s: [0.1, 0.1, 0.25] }),
              k.part(B.torus, 0x7a5a2a, { p: [0.075, 1.578, 0.203], s: [0.1, 0.1, 0.25] }),
              k.part(B.box, 0x7a5a2a, { p: [0, 1.585, 0.206], s: [0.04, 0.012, 0.012] }),
              k.part(B.box, 0x7a5a2a, { p: [-0.188, 1.58, 0.105], s: [0.01, 0.01, 0.17] }),
              k.part(B.box, 0x7a5a2a, { p: [0.188, 1.58, 0.105], s: [0.01, 0.01, 0.17] }),
              // sağ elde tutulan küçük dişli
              ...gearParts(0.11, 8, 0.04, GOLD, [0.3, 0.87, 0.125], [0, 0, 0.2]),
              // sol elde büyüteç
              lim(B.cyl, 0x5a3a22, [-0.275, 0.76, 0.05], [-0.288, 0.935, 0.2], 0.026),
              k.part(B.torus, 0xb08a4a, { p: [-0.29, 1.02, 0.2], s: [0.18, 0.18, 0.2] }),
            ]),
          );
          g.add(k.glowMesh([k.part(B.cylLow, 0xbfefff, { p: [-0.29, 1.02, 0.2], r: [Math.PI / 2, 0, 0], s: [0.16, 0.01, 0.16] })], 1.4));
          return g;
        },
      },
      {
        id: 'timeTraveler',
        name: 'Zaman Gezgini',
        build: (k) => {
          const g = new THREE.Group();
          const B = k.PRIM;
          const coat = 0x2a4a5a;
          const coatDk = 0x1f3a48;
          const brass = 0xc89a3a;
          const leather = 0x3a2a1e;
          g.add(
            k.mesh([
              ...k.personParts({ body: coat, legs: 0x2a2a34, skin: 0xe8c0a0, shoes: leather }),
              // yüksek yaka, kırmızı fular, ceket yakaları
              k.part(B.torus, coatDk, { p: [0, 1.33, 0], r: [Math.PI / 2, 0, 0], s: [0.36, 0.3, 0.6] }),
              k.part(B.box, 0xc84a2a, { p: [0, 1.25, 0.166], r: [0.12, 0, 0], s: [0.07, 0.15, 0.012] }),
              k.part(B.sphere, 0xc84a2a, { p: [0, 1.31, 0.14], s: [0.06, 0.05, 0.045] }),
              lim(B.box, coatDk, [-0.04, 1.3, 0.14], [-0.12, 1.07, 0.15], 0.07, 0.014),
              lim(B.box, coatDk, [0.04, 1.3, 0.14], [0.12, 1.07, 0.15], 0.07, 0.014),
              // çift sıra altın düğme
              k.part(B.sphere, brass, { p: [-0.1, 1.04, 0.158], s: 0.03 }),
              k.part(B.sphere, brass, { p: [0.1, 1.04, 0.158], s: 0.03 }),
              k.part(B.sphere, brass, { p: [-0.1, 0.9, 0.158], s: 0.03 }),
              k.part(B.sphere, brass, { p: [0.1, 0.9, 0.158], s: 0.03 }),
              // deri kemer, kese ve bot konçları
              k.part(B.torus, leather, { p: [0, 0.76, 0], r: [Math.PI / 2, 0, 0], s: [0.49, 0.36, 0.18] }),
              k.part(B.box, leather, { p: [-0.15, 0.7, 0.17], s: [0.1, 0.1, 0.05] }),
              k.part(B.box, brass, { p: [-0.15, 0.7, 0.197], s: [0.03, 0.03, 0.01] }),
              k.part(B.cyl, leather, { p: [-0.13, 0.2, 0], s: [0.22, 0.2, 0.22] }),
              k.part(B.cyl, leather, { p: [0.13, 0.2, 0], s: [0.22, 0.2, 0.22] }),
              // montun arkasında kalan ceket etekleri
              k.part(B.box, coat, { p: [-0.11, 0.6, -0.165], r: [0.06, 0, -0.05], s: [0.2, 0.5, 0.02] }),
              k.part(B.box, coat, { p: [0.11, 0.6, -0.165], r: [0.06, 0, 0.05], s: [0.2, 0.5, 0.02] }),
              // zaman kronometresinin pirinç yuvası (göğüs ortası)
              k.part(B.cylLow, brass, { p: [0, 0.98, 0.185], r: [Math.PI / 2, 0, 0], s: [0.16, 0.035, 0.16] }),
              // sol elde kum saati: kapaklar ve camlar
              k.part(B.cylLow, brass, { p: [-0.29, 0.78, 0.11], s: [0.075, 0.015, 0.075] }),
              k.part(B.cylLow, brass, { p: [-0.29, 0.925, 0.11], s: [0.075, 0.015, 0.075] }),
              k.part(B.cone, 0xbfefff, { p: [-0.29, 0.815, 0.11], s: [0.07, 0.07, 0.07] }),
              k.part(B.cone, 0xbfefff, { p: [-0.29, 0.885, 0.11], r: [Math.PI, 0, 0], s: [0.07, 0.07, 0.07] }),
              // deri silindir şapka: kenar, gövde, bant, gözlük kayışı
              k.part(B.cylLow, leather, { p: [0, 1.665, 0], s: [0.6, 0.03, 0.6] }),
              k.part(B.cylLow, leather, { p: [0, 1.8, 0], s: [0.38, 0.3, 0.38] }),
              k.part(B.torus, 0xc84a2a, { p: [0, 1.7, 0], r: [Math.PI / 2, 0, 0], s: [0.39, 0.39, 0.4] }),
              k.part(B.torus, 0x2a1a10, { p: [0, 1.77, 0], r: [Math.PI / 2, 0, 0], s: [0.39, 0.39, 0.3] }),
              k.part(B.torus, brass, { p: [-0.075, 1.77, 0.182], s: [0.12, 0.12, 0.35] }),
              k.part(B.torus, brass, { p: [0.075, 1.77, 0.182], s: [0.12, 0.12, 0.35] }),
              k.part(B.cylLow, 0x9ad8ff, { p: [-0.075, 1.77, 0.178], r: [Math.PI / 2, 0, 0], s: [0.1, 0.012, 0.1] }),
              k.part(B.cylLow, 0x9ad8ff, { p: [0.075, 1.77, 0.178], r: [Math.PI / 2, 0, 0], s: [0.1, 0.012, 0.1] }),
            ]),
          );
          g.add(
            k.glowMesh(
              [
                k.part(B.cylLow, 0x9ff0ff, { p: [0, 0.98, 0.207], r: [Math.PI / 2, 0, 0], s: [0.12, 0.01, 0.12] }),
                k.part(B.torus, 0xffd070, { p: [0, 0.98, 0.2], s: [0.15, 0.15, 0.3] }),
                k.part(B.sphere, 0xffd070, { p: [-0.29, 0.85, 0.11], s: [0.025, 0.03, 0.025] }),
              ],
              2.2,
            ),
          );
          const h = k.halo(0x9ff0ff, 0.6, 0.6);
          h.position.set(0, 0.98, 0.24);
          g.add(h);
          return g;
        },
      },
      {
        id: 'oldEraTraveler',
        name: 'Eski Dönem Yolcusu',
        build: (k) => {
          const g = new THREE.Group();
          const B = k.PRIM;
          const coat = 0x5a1a22;
          g.add(
            k.mesh([
              ...k.personParts({ body: coat, legs: 0x2a2228, skin: 0xf2caa4, shoes: 0x1a1414 }),
              // beyaz yaka, siyah papyon, ceket yakaları, krem yelek ve düğmeleri
              k.part(B.torus, 0xf4ece0, { p: [0, 1.34, 0], r: [Math.PI / 2, 0, 0], s: [0.34, 0.28, 0.55] }),
              k.part(B.sphere, 0x1a1a1a, { p: [0, 1.3, 0.15], s: [0.04, 0.04, 0.035] }),
              k.part(B.octa, 0x1a1a1a, { p: [-0.05, 1.3, 0.145], r: [0, 0.2, 0.25], s: [0.075, 0.05, 0.03] }),
              k.part(B.octa, 0x1a1a1a, { p: [0.05, 1.3, 0.145], r: [0, -0.2, -0.25], s: [0.075, 0.05, 0.03] }),
              k.part(B.box, 0xe8d8a8, { p: [0, 1.05, 0.171], s: [0.14, 0.42, 0.012] }),
              lim(B.box, 0x3a0f16, [-0.03, 1.32, 0.12], [-0.095, 1.0, 0.155], 0.06, 0.014),
              lim(B.box, 0x3a0f16, [0.03, 1.32, 0.12], [0.095, 1.0, 0.155], 0.06, 0.014),
              k.part(B.sphere, 0xd8b050, { p: [0, 1.15, 0.178], s: 0.022 }),
              k.part(B.sphere, 0xd8b050, { p: [0, 1.05, 0.178], s: 0.022 }),
              k.part(B.sphere, 0xd8b050, { p: [0, 0.95, 0.178], s: 0.022 }),
              // cep saati zinciri
              lim(B.cyl, 0xd8b050, [0, 0.93, 0.18], [0.06, 0.945, 0.178], 0.009),
              lim(B.cyl, 0xd8b050, [0.06, 0.945, 0.178], [0.11, 0.92, 0.165], 0.009),
              k.part(B.cyl, 0xd8b050, { p: [0.115, 0.915, 0.162], r: [Math.PI / 2, 0, 0], s: [0.045, 0.014, 0.045] }),
              // kemer, uzun ceket etekleri (öndeki iki panel, arkadaki iki panel)
              k.part(B.torus, 0x1a1210, { p: [0, 0.74, 0], r: [Math.PI / 2, 0, 0], s: [0.48, 0.35, 0.18] }),
              k.part(B.box, coat, { p: [-0.13, 0.62, 0.14], r: [0, -0.2, 0], s: [0.15, 0.3, 0.02] }),
              k.part(B.box, coat, { p: [0.13, 0.62, 0.14], r: [0, 0.2, 0], s: [0.15, 0.3, 0.02] }),
              k.part(B.box, coat, { p: [-0.1, 0.6, -0.14], r: [0.05, 0, 0], s: [0.17, 0.34, 0.02] }),
              k.part(B.box, coat, { p: [0.1, 0.6, -0.14], r: [0.05, 0, 0], s: [0.17, 0.34, 0.02] }),
              // saç, favori, kıvrık bıyık, tek camlı gözlük ve zinciri
              dome(0x4a4a52, [0, 1.555, -0.02], [-0.5, 0, 0], [0.45, 0.45, 0.45]),
              k.part(B.box, 0x4a4a52, { p: [-0.2, 1.53, 0.06], s: [0.03, 0.1, 0.05] }),
              k.part(B.box, 0x4a4a52, { p: [0.2, 1.53, 0.06], s: [0.03, 0.1, 0.05] }),
              k.part(B.capsule, 0x2a2018, { p: [-0.045, 1.516, 0.205], r: [0, 0, 1.3], s: [0.05, 0.1, 0.05] }),
              k.part(B.capsule, 0x2a2018, { p: [0.045, 1.516, 0.205], r: [0, 0, -1.3], s: [0.05, 0.1, 0.05] }),
              k.part(B.sphere, 0x2a2018, { p: [-0.098, 1.527, 0.188], s: 0.03 }),
              k.part(B.sphere, 0x2a2018, { p: [0.098, 1.527, 0.188], s: 0.03 }),
              k.part(B.torus, 0xd8b050, { p: [0.075, 1.578, 0.203], s: [0.1, 0.1, 0.25] }),
              lim(B.cyl, 0xd8b050, [0.12, 1.56, 0.19], [0.15, 1.36, 0.06], 0.007),
              // siyah ipek silindir şapka: kenar, gövde, kırmızı bant
              k.part(B.cylLow, 0x1a1a1a, { p: [0, 1.665, 0], s: [0.5, 0.03, 0.5] }),
              k.part(B.cylLow, 0x1a1a1a, { p: [0, 1.855, 0], s: [0.38, 0.4, 0.38] }),
              k.part(B.torus, 0x8a2a2a, { p: [0, 1.71, 0], r: [Math.PI / 2, 0, 0], s: [0.39, 0.39, 0.5] }),
              // sağ elde bavul (sap, kemerler, kilit): sapı elin içinde, kolla birlikte sallanır
              ...[
                k.part(B.box, 0x7a4a22, { p: [0.29, 0.5, 0.02], s: [0.14, 0.4, 0.5] }),
                k.part(B.box, 0x4a2a12, { p: [0.29, 0.56, 0.02], s: [0.152, 0.03, 0.505] }),
                k.part(B.box, 0x4a2a12, { p: [0.29, 0.44, 0.02], s: [0.152, 0.03, 0.505] }),
                k.part(B.box, 0xd8b050, { p: [0.29, 0.64, 0.02], s: [0.152, 0.045, 0.06] }),
                k.part(B.torus, 0x3a2010, { p: [0.29, 0.72, 0.02], r: [0, Math.PI / 2, 0], s: [0.17, 0.17, 0.3] }),
              ].map((g) => Object.assign(g, { userData: { ...g.userData, fig: 'hand', side: 1 } })),
              // sol elde baston
              lim(B.cyl, 0x2a1a10, [-0.29, 0.02, 0.11], [-0.29, 0.88, 0.11], 0.03),
              k.part(B.sphere, 0xd8b050, { p: [-0.29, 0.92, 0.11], s: 0.075 }),
              k.part(B.cyl, 0xd8b050, { p: [-0.29, 0.84, 0.11], s: [0.04, 0.025, 0.04] }),
            ]),
          );
          return g;
        },
      },
    ];
  })();

  static obstacles = {
    // Saat kapısı: ibre döndükçe kadran dilim dilim dolar; tam dolunca geçit kapanır
    clockGate: (k) => {
      const g = new THREE.Group();
      const R = 1.2;
      const cy = 1.65;
      const frame = [];
      for (const sx of [-1, 1]) {
        frame.push(k.part(k.PRIM.box, 0x6a4a32, { p: [sx * 1.2, 0.35, 0], s: [0.4, 0.7, 0.9] }));
        frame.push(k.part(k.PRIM.box, 0x8a6a4a, { p: [sx * 1.2, 0.95, 0], s: [0.26, 1.2, 0.5] }));
      }
      frame.push(k.part(new THREE.TorusGeometry(R + 0.08, 0.12, 8, 48), 0xc8963a, { p: [0, cy, 0] }));
      frame.push(k.part(new THREE.TorusGeometry(R + 0.08, 0.06, 6, 48), 0x6a4a22, { p: [0, cy, -0.14] }));
      frame.push(k.part(k.PRIM.box, 0x8a6a4a, { p: [0, cy + R + 0.3, 0], s: [0.9, 0.5, 0.5] }));
      frame.push(k.part(k.PRIM.cone, 0x6a2a22, { p: [0, cy + R + 0.8, 0], s: [0.8, 0.6, 0.5] }));
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        frame.push(k.part(k.PRIM.box, 0x2a1a10, { p: [Math.sin(a) * (R + 0.08), cy + Math.cos(a) * (R + 0.08), 0.14], r: [0, 0, -a], s: [0.07, i % 3 ? 0.18 : 0.3, 0.06] }));
      }
      frame.push(...gearParts(0.32, 9, 0.12, 0xb8863a, [-R - 0.05, cy + R - 0.2, -0.1], [0, 0, 0.3]));
      frame.push(...gearParts(0.22, 7, 0.12, 0xd8a84a, [R + 0.02, cy + R - 0.05, -0.1]));
      const body = k.mesh(frame, { metal: true });
      g.add(body);
      // dolan kadran dilimi (çizim aralığıyla, ayırma yapmadan)
      const SEG = 48;
      const fillGeo = new THREE.CircleGeometry(R - 0.02, SEG, Math.PI / 2, TAU);
      const fillMat = new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false });
      const fill = new THREE.Mesh(fillGeo, fillMat);
      fill.position.set(0, cy, 0.02);
      fill.scale.x = -1; // saat yönünde dolsun
      fill.renderOrder = 2;
      g.add(fill);
      // akrep ibresi (yelkovan) — dilimin kenarını süpürür
      const hand = new THREE.Mesh(handGeometry(0.12, R * 1.15, 0.08), new THREE.MeshBasicMaterial({ color: 0x2a1a10 }));
      hand.position.set(0, cy, 0.12);
      g.add(hand);
      const hub = k.glowMesh([k.part(k.PRIM.sphere, 0xffd070, { s: 0.22 })], 2);
      hub.position.set(0, cy, 0.14);
      g.add(hub);
      // uyarı lambası
      const lamp = k.glowMesh([k.part(k.PRIM.sphere, 0xff3a2a, { p: [0, cy + R + 1.25, 0], s: 0.34 })], 3);
      g.add(lamp);
      const lampHalo = k.halo(0xff4a2a, 1.6, 0.8);
      lampHalo.position.set(0, cy + R + 1.25, 0.1);
      g.add(lampHalo);
      const red = new THREE.Color(0xff4a2a);
      const amber = new THREE.Color(0xffb040);
      g.userData.animate = (st, t) => {
        const o = Math.max(0, Math.min(1, st.open ?? (st.active ? 1 : 0)));
        fillGeo.setDrawRange(0, Math.round(o * SEG) * 3);
        hand.rotation.z = -o * TAU;
        const danger = st.active && st.locked;
        fillMat.color.copy(danger ? red : amber);
        fillMat.opacity = 0.55 + o * 0.35;
        const blink = danger || (st.active && Math.sin(t * 11) > 0);
        lamp.visible = lampHalo.visible = blink;
        hub.scale.setScalar(1 + Math.sin(t * 6) * 0.15);
      };
      return g;
    },
    // Sarkaç: dev bıçaklı sarkaç rayları yatay olarak keser (yönetici yanlamasına taşır)
    pendulum: (k) => {
      const g = new THREE.Group();
      const PIV = 9;
      const housing = k.mesh([
        k.part(k.PRIM.box, 0x5a3a22, { p: [0, PIV + 0.6, 0], s: [2.6, 1.4, 1.4] }),
        ...gearParts(0.9, 12, 0.3, 0xc8963a, [0, PIV + 0.3, 0.75]),
        ...gearParts(0.5, 8, 0.3, 0xa8763a, [-1.2, PIV + 1.0, 0.8], [0, 0, 0.2]),
        k.part(k.PRIM.cylLow, 0xd8a84a, { p: [0, PIV, 0], r: [Math.PI / 2, 0, 0], s: [0.5, 2, 0.5] }),
      ], { metal: true });
      g.add(housing);
      const pivot = new THREE.Group();
      pivot.position.y = PIV;
      g.add(pivot);
      const arm = k.mesh([
        k.part(k.PRIM.cyl, 0xc8963a, { p: [0, -3.1, 0], s: [0.16, 6.2, 0.16] }),
        k.part(k.PRIM.cyl, 0xd8b050, { p: [0, -3.1, 0], s: [0.06, 6.0, 0.4] }),
        k.part(k.PRIM.cyl, 0xb8863a, { p: [0, -6.0, 0], r: [Math.PI / 2, 0, 0], s: [1.3, 0.3, 1.3] }),
        ...clockFaceParts(0.5, [0, -6.0, 0.18], { h: 1.2, m: 4.4 }),
      ], { metal: true });
      pivot.add(arm);
      // hilal bıçak (≈3 m geniş)
      const BR = 1.62;
      const ARC = Math.PI * 0.78;
      const blade = k.mesh([k.part(new THREE.TorusGeometry(BR, 0.26, 4, 28, ARC), 0x9aa4b0, { p: [0, -6.0, 0], r: [0, 0, -Math.PI / 2 - ARC / 2], s: [1, 1, 0.45] })], { metal: true });
      pivot.add(blade);
      const edge = k.glowMesh([k.part(new THREE.TorusGeometry(BR + 0.26, 0.06, 4, 28, ARC), 0xff4a2a, { p: [0, -6.0, 0], r: [0, 0, -Math.PI / 2 - ARC / 2] })], 2.6);
      pivot.add(edge);
      let lastX = null;
      let tilt = 0;
      g.userData.animate = (st, t, dt) => {
        let vx = 0;
        if (lastX !== null && dt > 0) vx = (st.x - lastX) / dt;
        lastX = st.x;
        // harekete göre gecikmeli eğim + sürekli küçük salınım
        const target = Math.max(-0.15, Math.min(0.15, -vx * 0.03)) + Math.sin(t * 2.4) * 0.07;
        tilt += (target - tilt) * Math.min(1, (dt || 0.016) * 5);
        pivot.rotation.z = tilt;
        edge.visible = st.active && (st.locked || Math.sin(t * 9) > -0.3);
      };
      return g;
    },
    // Kum saati: sabit, kum sürekli akar
    hourglass: (k) => {
      const g = new THREE.Group();
      const frame = [
        k.part(k.PRIM.cylLow, 0x6a3a1e, { p: [0, 0.14, 0], s: [2.5, 0.28, 2.5] }),
        k.part(k.PRIM.cylLow, 0xc8963a, { p: [0, 0.32, 0], s: [2.2, 0.1, 2.2] }),
        k.part(k.PRIM.cylLow, 0x6a3a1e, { p: [0, 3.46, 0], s: [2.5, 0.28, 2.5] }),
        k.part(k.PRIM.cylLow, 0xc8963a, { p: [0, 3.28, 0], s: [2.2, 0.1, 2.2] }),
        k.part(k.PRIM.sphereLow, 0xd8a84a, { p: [0, 3.7, 0], s: [0.5, 0.3, 0.5] }),
      ];
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + Math.PI / 6;
        frame.push(k.part(k.PRIM.cyl, 0x8a5a2a, { p: [Math.cos(a) * 1.08, 1.8, Math.sin(a) * 1.08], s: [0.14, 3.1, 0.14] }));
        frame.push(k.part(k.PRIM.sphereLow, 0xd8a84a, { p: [Math.cos(a) * 1.08, 1.8, Math.sin(a) * 1.08], s: 0.24 }));
      }
      g.add(k.mesh(frame));
      // cam haznesi
      const glassMat = new THREE.MeshStandardMaterial({ color: 0xcff0ff, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide });
      const glass = new THREE.Mesh(
        merge([
          part(new THREE.CylinderGeometry(0.95, 0.12, 1.5, 16, 1, true), 0xffffff, { p: [0, 2.55, 0] }),
          part(new THREE.CylinderGeometry(0.12, 0.95, 1.5, 16, 1, true), 0xffffff, { p: [0, 1.05, 0] }),
        ]),
        glassMat,
      );
      glass.renderOrder = 3;
      // kum: üst koni (tepesi boyunda), alt yığın, akan ip
      const sandMat = kit.vcStandard({ roughness: 0.9, emissive: 0xff9a2a, emissiveIntensity: 0.35 });
      const topGeo = new THREE.ConeGeometry(0.78, 1.1, 14);
      topGeo.rotateX(Math.PI);
      topGeo.translate(0, 0.55, 0);
      const top = new THREE.Mesh(merge([part(topGeo, 0xffc860)]), sandMat);
      topGeo.dispose();
      top.position.y = 1.85;
      const botGeo = new THREE.ConeGeometry(0.85, 1.0, 14);
      botGeo.translate(0, 0.5, 0);
      const bot = new THREE.Mesh(merge([part(botGeo, 0xffc860)]), sandMat);
      botGeo.dispose();
      bot.position.y = 0.38;
      const stream = k.glowMesh([k.part(k.PRIM.cyl, 0xffd070, { p: [0, 1.12, 0], s: [0.05, 1.45, 0.05] })], 2);
      g.add(top, bot, stream, glass);
      const halo = k.halo(0xffb050, 2.8, 0.45);
      halo.position.set(0, 1.8, 0.4);
      g.add(halo);
      g.userData.animate = (st, t) => {
        const c = (t * 0.12) % 1;
        top.scale.set(1 - c * 0.7, Math.max(0.02, 1 - c), 1 - c * 0.7);
        bot.scale.set(0.5 + c * 0.5, Math.max(0.05, c), 0.5 + c * 0.5);
        stream.scale.x = stream.scale.z = 0.8 + Math.sin(t * 23) * 0.2;
        halo.scale.setScalar(2.6 + Math.sin(t * 2) * 0.3);
      };
      return g;
    },
  };
}

function smooth01(x) {
  const t = x <= 0 ? 0 : x >= 1 ? 1 : x;
  return t * t * (3 - 2 * t);
}

export { buildClockTower, gearParts, clockFaceParts };
