// Mikro-biyom görselleri: ana biyomlar arasındaki 8–15 saniyelik ara dünyalar.
// Her mikro-biyom 2–4 prop türü kullanır; bazılarının hafif bir canlı katmanı (life) vardır.
// Rayların üzerinden geçen yapılar (kemer, halka) yalnızca y > 8 bölgesinde koridora girer.
import * as THREE from 'three';
import { BiomeVisual, CORRIDOR } from './BiomeBase.js';
import { kit } from './kit.js';
import { gearParts } from './time/index.js';

const { part, merge, PRIM } = kit;
const TAU = Math.PI * 2;

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

const RAINBOW = [0xff3a3a, 0xff8a2a, 0xffe03a, 0x4aff6a, 0x3ac8ff, 0x4a6aff, 0xb04aff];

// ----------------------------------------------------------------- ortak yardımcılar
/** Işıyan (bloom alan) vertex-color materyali — her tür için yeni örnek (patch materyali değiştirir). */
function glowMat(k = 1.6, opts = {}) {
  const m = kit.vcBasic({ toneMapped: true, ...opts });
  m.color.setScalar(k);
  return m;
}

/** Eklemeli yarı saydam materyal. */
function additiveMat(opacity = 0.5, opts = {}) {
  return new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, ...opts });
}

/** Kendi materyali olan ışıma sprite'ı (paylaşımlı önbellek materyaline dokunmamak için). */
function ownHalo(color, size, opacity = 0.6) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.glowTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.scale.set(size, size, 1);
  return s;
}

/** Koridor dışında mı ya da tamamen üstünde mi? (yarıçap r'lik nesne için) */
function clearOfTrack(x, y, r = 0) {
  return Math.abs(x) - r > CORRIDOR || y - r > 8;
}

/** Beş köşeli yıldız (kalınlıklı). */
function starGeometry(outer = 1, inner = 0.42, depth = 0.3) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? inner : outer;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** Kanat (kuş/turna) üçgeni — kök orijinde, +X'e uzanır. */
function wingGeometry(span = 1.2) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.25 * span, 0, 0, 0.3 * span, span, 0.08 * span, 0], 3));
  g.computeVertexNormals();
  return g;
}

/** Yaşam nesnesini kameranın önünde döngüsel tutar: geride kalınca span kadar ileri taşır. */
function wrapAhead(z, camZ, behind, span) {
  if (z > camZ + behind) z -= Math.ceil((z - camZ - behind) / span) * span;
  if (z < camZ + behind - span * 1.5) z += Math.floor((camZ + behind - z) / span) * span;
  return z;
}

// =================================================================== GÖKKUŞAĞI TÜNELİ
class RainbowMicro extends BiomeVisual {
  static id = 'rainbow';

  buildProps() {
    // 1) Ardışık ışıyan gökkuşağı kemerleri (iç yarıçap 12.3, merkez y -0.6 → koridorda y > 8.2)
    const bands = [];
    for (let i = 0; i < 7; i++) bands.push(part(new THREE.TorusGeometry(12.6 + (6 - i) * 0.62, 0.3, 5, 36, Math.PI), RAINBOW[i]));
    this.addKind({
      name: 'rainbowArches',
      geometry: merge(bands),
      material: glowMat(1.55),
      perChunk: 6,
      place: (c) => {
        for (let i = 0; i < 6; i++) c.add(0, -0.6, c.start + 7.5 + i * 15, { rotZ: (i % 2 ? 1 : -1) * 0.02 });
      },
    });
    // 2) Pırıltılar: dört köşeli yıldızcıklar kemer halkası boyunca
    const sparkle = merge([part(PRIM.octa, 0xffffff, { s: [0.22, 1.3, 0.22] }), part(PRIM.octa, 0xffffff, { s: [1.3, 0.22, 0.22] }), part(PRIM.sphereLow, 0xffffff, { s: 0.3 })]);
    this.addKind({
      name: 'sparkles',
      geometry: sparkle,
      material: glowMat(2.2),
      perChunk: 40,
      colors: true,
      place: (c) => {
        for (let i = 0; i < 40; i++) {
          const a = c.rng.range(0.05, Math.PI - 0.05);
          const r = c.rng.range(11.5, 19);
          const x = Math.cos(a) * r;
          const y = Math.sin(a) * r - 0.6;
          if (!clearOfTrack(x, y, 0.7)) continue;
          c.add(x, y, c.d(), { rotZ: c.rng.range(0, 1), scale: c.rng.range(0.4, 1.1), color: c.rng.pick(RAINBOW) });
        }
      },
    });
    // 3) Prizma kristaller (yanlarda, ışığı renklere ayırır)
    const prism = merge([
      part(new THREE.CylinderGeometry(0.5, 0.5, 1, 3), 0xffffff, { p: [0, 1.6, 0], s: [1.6, 3.2, 1.6] }),
      part(new THREE.ConeGeometry(0.5, 1, 3), 0xffffff, { p: [0, 3.7, 0], s: [1.6, 1.0, 1.6] }),
      part(new THREE.CylinderGeometry(0.5, 0.5, 1, 3), 0xe8e0ff, { p: [0.9, 0.9, 0.4], r: [0.2, 0.4, -0.35], s: [0.9, 1.8, 0.9] }),
    ]);
    this.addKind({
      name: 'prisms',
      geometry: prism,
      material: kit.vcStandard({ roughness: 0.1, metalness: 0.2, flatShading: true, emissive: 0x4a2a6a, emissiveIntensity: 0.8 }),
      perChunk: 8,
      colors: true,
      place: (c) => {
        const n = c.rng.int(4, 8);
        for (let i = 0; i < n; i++) c.add(c.sideX(13, 45), -0.8, c.d(), { rotY: c.rng.range(0, TAU), scale: c.rng.range(0.8, 2), color: c.rng.pick(RAINBOW) });
      },
    });
  }

  buildFar() {
    // Ufukta dev gökkuşağı yayı
    const arc = merge(RAINBOW.map((col, i) => part(new THREE.TorusGeometry(330 + (6 - i) * 14, 6.5, 4, 64, Math.PI), col)));
    const m = new THREE.Mesh(arc, additiveMat(0.35, { fog: false }));
    m.position.set(0, -60, -880);
    this.addFar(m, { parallax: 0 });
  }
}

// =================================================================== RENKLİ BALONLAR DÜNYASI
const BALLOON_COLS = [0xff4a6a, 0xffc83a, 0x4ab8ff, 0x7aff7a, 0xb07aff, 0xff8a3a, 0xff7ad8, 0x3affd8];

function balloonParts(color = 0xffffff, at = [0, 0, 0], len = 2.3) {
  const [x, y, z] = at;
  return [
    part(PRIM.sphere, color, { p: [x, y + len + 0.7, z], s: [1.0, 1.2, 1.0] }),
    part(PRIM.coneLow, color, { p: [x, y + len + 0.05, z], s: [0.18, 0.18, 0.18] }),
    part(PRIM.cylLow, 0xe8e8f0, { p: [x, y + len / 2, z], s: [0.02, len, 0.02] }),
  ];
}

class BalloonsMicro extends BiomeVisual {
  static id = 'balloons';

  buildProps() {
    // 1) Yüzlerce tek balon (instanced, salınımlı)
    this.balloonGeo = merge(balloonParts(0xffffff));
    this.addKind({
      name: 'balloons',
      geometry: this.balloonGeo,
      material: kit.vcStandard({ roughness: 0.3, metalness: 0.05, emissive: 0x2a1a2a, emissiveIntensity: 0.4 }),
      perChunk: 60,
      sway: 0.6,
      colors: true,
      place: (c) => {
        for (let i = 0; i < 60; i++) {
          const s = c.rng.range(0.8, 1.8);
          const over = c.rng.chance(0.3);
          const x = over ? c.rng.range(-12, 12) : c.sideX(9.2 + 0.6 * s, 60);
          const y = over ? c.rng.range(9.5, 26) : c.rng.range(-0.5, 20);
          c.add(x, y, c.d(), { rotY: c.rng.range(0, TAU), rotZ: c.rng.range(-0.15, 0.15), scale: s, color: c.rng.pick(BALLOON_COLS) });
        }
      },
    });
    // 2) Hediye kutusuna bağlı balon demetleri
    const bunch = [part(PRIM.box, 0xff5a7a, { p: [0, 0.6, 0], s: [1.2, 1.2, 1.2] }), part(PRIM.box, 0xffe060, { p: [0, 0.6, 0], s: [1.24, 1.24, 0.22] }), part(PRIM.box, 0xffe060, { p: [0, 0.6, 0], s: [0.22, 1.24, 1.24] })];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      const rr = i === 0 ? 0 : 0.9 + (i % 2) * 0.5;
      const len = 4 + (i % 3) * 0.9;
      const bx = Math.cos(a) * rr;
      const bz = Math.sin(a) * rr;
      bunch.push(part(PRIM.sphere, BALLOON_COLS[i % BALLOON_COLS.length], { p: [bx, 1.2 + len + 0.7, bz], s: [1.0, 1.2, 1.0] }));
      const dx = bx;
      const dz = bz;
      const L = Math.hypot(dx, len, dz);
      bunch.push(part(PRIM.cylLow, 0xe8e8f0, { p: [bx / 2, 1.2 + len / 2, bz / 2], r: [Math.atan2(dz, len), 0, -Math.atan2(dx, len)], s: [0.02, L, 0.02] }));
    }
    this.addKind({
      name: 'balloonBunches',
      geometry: merge(bunch),
      material: kit.vcStandard({ roughness: 0.35 }),
      perChunk: 6,
      sway: 0.3,
      place: (c) => {
        const n = c.rng.int(2, 6);
        for (let i = 0; i < n; i++) c.add(c.sideX(12, 45), -0.6, c.d(), { rotY: c.rng.range(0, TAU), scale: c.rng.range(0.9, 1.4) });
      },
    });
    // 3) Kurdeleli hediye kutuları
    this.addKind({
      name: 'giftBoxes',
      geometry: merge([
        part(PRIM.box, 0xffffff, { p: [0, 0.5, 0], s: [1, 1, 1] }),
        part(PRIM.box, 0xfff4c0, { p: [0, 0.5, 0], s: [1.03, 1.03, 0.18] }),
        part(PRIM.box, 0xfff4c0, { p: [0, 0.5, 0], s: [0.18, 1.03, 1.03] }),
        part(PRIM.torus, 0xfff4c0, { p: [-0.18, 1.1, 0], r: [0, Math.PI / 2, 0.5], s: 0.5 }),
        part(PRIM.torus, 0xfff4c0, { p: [0.18, 1.1, 0], r: [0, Math.PI / 2, -0.5], s: 0.5 }),
      ]),
      material: kit.vcStandard({ roughness: 0.5 }),
      perChunk: 8,
      colors: true,
      place: (c) => {
        const n = c.rng.int(3, 8);
        for (let i = 0; i < n; i++) {
          const s = c.rng.range(0.8, 2.2);
          c.add(c.sideX(9.5 + s, 40), -0.6, c.d(), { rotY: c.rng.range(0, TAU), scale: s, color: c.rng.pick(BALLOON_COLS) });
        }
      },
    });
  }

  buildLife() {
    // Gökyüzüne yükselen serbest balonlar
    this.riseN = 48;
    this.risers = new THREE.InstancedMesh(this.balloonGeo, kit.vcStandard({ roughness: 0.3, emissive: 0x2a1a2a, emissiveIntensity: 0.4 }), this.riseN);
    this.risers.frustumCulled = false;
    this.risers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.riseN; i++) this.risers.setColorAt(i, _c.set(BALLOON_COLS[i % BALLOON_COLS.length]));
    this.life.add(this.risers);
    this.rise = new Float32Array(this.riseN * 5);
    for (let i = 0; i < this.riseN; i++) this.respawnRiser(i, 0, true);
  }

  respawnRiser(i, camZ, initial = false) {
    const o = i * 5;
    const over = Math.random() < 0.4;
    this.rise[o] = over ? (Math.random() - 0.5) * 20 : (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 40);
    this.rise[o + 1] = initial ? Math.random() * 30 : over ? 9 + Math.random() * 4 : -2 + Math.random() * 4;
    this.rise[o + 2] = camZ - 30 - Math.random() * 280;
    this.rise[o + 3] = 1.2 + Math.random() * 1.8;
    this.rise[o + 4] = Math.random() * TAU;
  }

  updateLife(dt, t, view) {
    const camZ = view.camera.position.z;
    const revealZ = this.uRevealZ.value - 20;
    const R = this.rise;
    for (let i = 0; i < this.riseN; i++) {
      const o = i * 5;
      R[o + 1] += R[o + 3] * dt;
      if (R[o + 1] > 40 || R[o + 2] > camZ + 20 || R[o + 2] < camZ - 600) this.respawnRiser(i, camZ);
      _p.set(R[o] + Math.sin(t * 0.8 + R[o + 4]) * 0.6, R[o + 1], R[o + 2]);
      _e.set(0, R[o + 4], Math.sin(t * 1.3 + R[o + 4]) * 0.12);
      _q.setFromEuler(_e);
      _s.setScalar(R[o + 2] < revealZ ? 0 : 1.1);
      _m.compose(_p, _q, _s);
      this.risers.setMatrixAt(i, _m);
    }
    this.risers.instanceMatrix.needsUpdate = true;
  }
}

// =================================================================== DEV SAATİN İÇİ (gizli)
const BRASS = 0xc8963a;

class ClockworkMicro extends BiomeVisual {
  static id = 'clockwork';

  buildProps() {
    // 1) Pirinç tavan kirişleri ve yan kolonlar (perçinli)
    const beam = [
      part(PRIM.box, BRASS, { p: [0, 13.2, 0], s: [28, 1.0, 1.4] }),
      part(PRIM.box, 0x8a6a2a, { p: [0, 12.5, 0], s: [27, 0.4, 0.8] }),
      part(PRIM.box, BRASS, { p: [13.5, 6.6, 0], s: [1.2, 14, 1.4] }),
      part(PRIM.box, BRASS, { p: [-13.5, 6.6, 0], s: [1.2, 14, 1.4] }),
    ];
    for (let i = 0; i < 13; i++) beam.push(part(PRIM.sphereLow, 0xe8c070, { p: [-12 + i * 2, 13.2, 0.72], s: 0.28 }));
    for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) beam.push(part(PRIM.sphereLow, 0xe8c070, { p: [sx * 13.5, 1 + i * 2.2, 0.72], s: 0.26 }));
    this.addKind({
      name: 'brassBeams',
      geometry: merge(beam),
      material: kit.vcStandard({ metalness: 0.8, roughness: 0.35 }),
      perChunk: 6,
      place: (c) => {
        for (let i = 0; i < 6; i++) c.add(0, -0.5, c.start + 7.5 + i * 15);
      },
    });
    // 2) Duvardaki sabit dişliler (yüzleri koridora bakar)
    this.addKind({
      name: 'wallGears',
      geometry: merge([...gearParts(1, 14, 0.4, 0xb8863a), ...gearParts(0.45, 9, 0.5, 0xd8a84a, [0.9, 0.9, 0.3])]),
      material: kit.vcStandard({ metalness: 0.75, roughness: 0.4 }),
      perChunk: 10,
      place: (c) => {
        const n = c.rng.int(6, 10);
        for (let i = 0; i < n; i++) {
          const side = c.side();
          const s = c.rng.range(1.5, 4.5);
          c.add(side * c.rng.range(14.5, 18), c.rng.range(1, 12), c.d(), { rotY: -side * Math.PI / 2, rotZ: c.rng.range(0, TAU), scale: s });
        }
      },
    });
    // 3) Yaylar ve pistonlar
    const spring = [part(PRIM.cyl, 0x8a8a94, { p: [0, 3, 0], s: [0.25, 6, 0.25] }), part(PRIM.cylLow, BRASS, { p: [0, 0.2, 0], s: [1.6, 0.4, 1.6] }), part(PRIM.cylLow, BRASS, { p: [0, 6.0, 0], s: [1.6, 0.4, 1.6] })];
    for (let i = 0; i < 10; i++) spring.push(part(PRIM.torus, 0xd8b060, { p: [0, 0.7 + i * 0.52, 0], r: [Math.PI / 2 + 0.12, 0, 0], s: [1.3, 1.3, 1.3] }));
    this.addKind({
      name: 'springs',
      geometry: merge(spring),
      material: kit.vcStandard({ metalness: 0.85, roughness: 0.3 }),
      perChunk: 6,
      place: (c) => {
        const n = c.rng.int(3, 6);
        for (let i = 0; i < n; i++) c.add(c.sideX(10.5, 22), -0.5, c.d(), { rotY: c.rng.range(0, TAU), scale: c.rng.range(0.8, 1.4) });
      },
    });
  }

  buildLife() {
    // Dönen dişliler (instanced değil, < 20 mesh). Rayları çevreleyen iç dişli halkalar + yan dişliler.
    const metal = kit.vcStandard({ metalness: 0.8, roughness: 0.32 });
    const ring = [part(new THREE.TorusGeometry(13.6, 0.75, 6, 56), BRASS)];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU;
      ring.push(part(PRIM.box, 0xb8863a, { p: [Math.cos(a) * 12.6, Math.sin(a) * 12.6, 0], r: [0, 0, a], s: [1.0, 0.9, 1.2] }));
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      ring.push(part(PRIM.box, 0x8a6a2a, { p: [Math.cos(a) * 14.6, Math.sin(a) * 14.6, 0], r: [0, 0, a], s: [2.4, 1.4, 1.0] }));
    }
    const ringGeo = merge(ring);
    const sideGeo = merge(gearParts(1, 16, 0.5, 0xd8a84a));
    this.gears = [];
    this.ringSpan = 5 * 40;
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(ringGeo, metal);
      m.position.set(0, 2.2, -i * 40);
      m.userData = { speed: (i % 2 ? -1 : 1) * 0.18, span: this.ringSpan };
      this.gears.push(m);
      this.life.add(m);
    }
    this.sideSpan = 8 * 25;
    for (let i = 0; i < 8; i++) {
      const side = i % 2 ? 1 : -1;
      const R = 3 + (i % 3) * 1.2;
      const pivot = new THREE.Group();
      pivot.position.set(side * (11.2 + R * 0.1), 2 + (i % 4) * 2.5, -12 - i * 25);
      pivot.rotation.y = -side * (Math.PI / 2);
      const g = new THREE.Mesh(sideGeo, metal);
      g.scale.setScalar(R);
      pivot.add(g);
      pivot.userData = { speed: ((i % 2 ? 1 : -1) * 0.9) / R, span: this.sideSpan, spin: g };
      this.gears.push(pivot);
      this.life.add(pivot);
    }
    this.placed = false;
  }

  updateLife(dt, t, view) {
    const camZ = view.camera.position.z;
    const revealZ = this.uRevealZ.value - 15;
    for (const g of this.gears) {
      const u = g.userData;
      g.position.z = wrapAhead(g.position.z, camZ, 30, u.span);
      if (u.spin) u.spin.rotation.z += u.speed * dt;
      else g.rotation.z += u.speed * dt;
      g.visible = g.position.z > revealZ;
    }
  }
}

export const MICRO_CLASSES = {
  rainbow: RainbowMicro,
  balloons: BalloonsMicro,
  clockwork: ClockworkMicro,
};
