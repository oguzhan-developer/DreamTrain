// Mikro-biyom görselleri: ana biyomlar arasındaki 8–15 saniyelik ara dünyalar.
// Her mikro-biyom 2–4 prop türü kullanır; bazılarının hafif bir canlı katmanı (life) vardır.
// Rayların üzerinden geçen yapılar (kemer, halka) yalnızca y > 8 bölgesinde koridora girer.
import * as THREE from 'three';
import { BiomeVisual, CORRIDOR } from './BiomeBase.js';
import { kit } from './kit.js';
import { RainbowMicro } from './micro/rainbow.js';
import { ClockworkMicro } from './micro/clockwork.js';

const { part, merge, PRIM } = kit;
const TAU = Math.PI * 2;

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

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

export const MICRO_CLASSES = {
  rainbow: RainbowMicro,
  balloons: BalloonsMicro,
  clockwork: ClockworkMicro,
};
