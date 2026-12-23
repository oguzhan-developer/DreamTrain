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

// =================================================================== SONSUZ AYNALAR KORİDORU
class MirrorsMicro extends BiomeVisual {
  static id = 'mirrors';

  buildProps() {
    const SP = 9; // panel aralığı
    const X = 10.6;
    const W = 4.6;
    const H = 11;
    // 1) Parlak ayna panelleri (sağ taraf için kurulur; sol taraf rotY = π)
    this.addKind({
      name: 'mirrorPanels',
      geometry: merge([part(PRIM.box, 0xdfe6f4, { p: [0, H / 2, 0], s: [0.3, H, W] }), part(PRIM.box, 0x6a7494, { p: [0.25, H / 2, 0], s: [0.2, H + 0.4, W + 0.4] })]),
      material: kit.vcStandard({ metalness: 0.95, roughness: 0.06, emissive: 0x161c30, emissiveIntensity: 1 }),
      perChunk: 20,
      place: (c) => {
        for (let i = 0; i * SP < c.len; i++) {
          const d = c.start + SP / 2 + i * SP;
          c.add(X, -0.5, d);
          c.add(-X, -0.5, d, { rotY: Math.PI });
        }
      },
    });
    // 2) Işıyan çerçeveler + içe doğru küçülen "sonsuzluk" yansımaları
    const frame = [];
    const ring = (f, x, col) => {
      const w = W * f;
      const h = H * f;
      const cy = H / 2;
      const t = 0.22 * Math.max(0.4, f);
      frame.push(part(PRIM.box, col, { p: [x, cy + h / 2, 0], s: [0.06, t, w + t] }));
      frame.push(part(PRIM.box, col, { p: [x, cy - h / 2, 0], s: [0.06, t, w + t] }));
      frame.push(part(PRIM.box, col, { p: [x, cy, w / 2], s: [0.06, h, t] }));
      frame.push(part(PRIM.box, col, { p: [x, cy, -w / 2], s: [0.06, h, t] }));
    };
    ring(1, -0.2, 0xcfdcff);
    for (let k = 1; k <= 6; k++) ring(Math.pow(0.8, k), -0.17, _c.set(0xa8b8ff).multiplyScalar(Math.pow(0.72, k)).getHex());
    frame.push(part(PRIM.sphereLow, 0xffffff, { p: [-0.25, H + 0.5, 0], s: 0.5 }));
    this.addKind({
      name: 'mirrorFrames',
      geometry: merge(frame),
      material: glowMat(1.7),
      perChunk: 20,
      place: (c) => {
        for (let i = 0; i * SP < c.len; i++) {
          const d = c.start + SP / 2 + i * SP;
          c.add(X, -0.5, d);
          c.add(-X, -0.5, d, { rotY: Math.PI });
        }
      },
    });
    // 3) Tavan kirişleri (ayna koridorunu kapatan parlak metal, y > 11)
    this.addKind({
      name: 'ceilingBeams',
      geometry: merge([part(PRIM.box, 0xc8d0e8, { p: [0, 11.3, 0], s: [22, 0.5, 1.2] }), part(PRIM.box, 0x8a94b8, { p: [0, 11.8, 0], s: [22.4, 0.5, 0.6] })]),
      material: kit.vcStandard({ metalness: 0.9, roughness: 0.15, emissive: 0x1a2038, emissiveIntensity: 1 }),
      perChunk: 6,
      place: (c) => {
        for (let i = 0; i * SP * 2 < c.len; i++) c.add(0, -0.5, c.start + SP / 2 + i * SP * 2);
      },
    });
    // 4) Havada süzülen ayna kırıkları
    this.addKind({
      name: 'mirrorShards',
      geometry: merge([part(PRIM.octa, 0xffffff, { s: [0.1, 1.6, 1.1] })]),
      material: kit.vcStandard({ metalness: 1, roughness: 0.04, emissive: 0x5a6a9a, emissiveIntensity: 0.6, flatShading: true }),
      perChunk: 12,
      place: (c) => {
        const n = c.rng.int(6, 12);
        for (let i = 0; i < n; i++) {
          const y = c.rng.range(1, 14);
          const over = y > 9.5;
          const x = over ? c.rng.range(-9, 9) : c.side() * c.rng.range(9.6, 10.1); // paneller ile koridor arası
          c.add(x, y, c.d(), { rotX: c.rng.range(0, TAU), rotY: c.rng.range(0, TAU), scale: over ? c.rng.range(0.5, 1.2) : c.rng.range(0.4, 0.8) });
        }
      },
    });
  }
}

// =================================================================== IŞIK ŞELALESİ
class LightfallMicro extends BiomeVisual {
  static id = 'lightfall';

  buildProps() {
    // Aşağı akan ışık şeritleri dokusu (canvas gerektirmez)
    const N = 64;
    const data = new Uint8Array(N * 4);
    for (let i = 0; i < N; i++) {
      const v = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin((i / N) * TAU * 3), 3);
      data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = Math.round(v * 255);
      data[i * 4 + 3] = 255;
    }
    this.stripeTex = new THREE.DataTexture(data, 1, N);
    this.stripeTex.wrapS = this.stripeTex.wrapT = THREE.RepeatWrapping;
    this.stripeTex.magFilter = THREE.LinearFilter;
    this.stripeTex.minFilter = THREE.LinearFilter;
    this.stripeTex.repeat.set(1, 5);
    this.stripeTex.needsUpdate = true;
    this.spots = [];

    // 1) Işık sütunları (eklemeli, şeffaf, akan doku)
    const col = merge([
      part(new THREE.CylinderGeometry(1, 1, 1, 20, 1, true), 0x8a7a50, { p: [0, 35, 0], s: [2.4, 70, 2.4] }),
      part(new THREE.CylinderGeometry(1, 1, 1, 14, 1, true), 0xffffff, { p: [0, 35, 0], s: [0.9, 70, 0.9] }),
      part(new THREE.CylinderGeometry(1, 2.4, 1, 20, 1, true), 0xa89060, { p: [0, 1.2, 0], s: [2.4, 2.4, 2.4] }),
    ]);
    const colMat = new THREE.MeshBasicMaterial({ map: this.stripeTex, vertexColors: true, color: 0xfff2c0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.addKind({
      name: 'lightColumns',
      geometry: col,
      material: colMat,
      perChunk: 6,
      place: (c) => {
        this.spots.length = 0;
        const n = c.rng.int(4, 6);
        for (let i = 0; i < n; i++) {
          const s = c.rng.range(0.8, 1.6);
          const x = c.sideX(9 + 5.2 * s, 60); // havuz halkaları (r ≈ 5.1·s) koridora taşmasın
          const d = c.start + ((i + c.rng.range(0.2, 0.8)) / n) * c.len;
          if (c.add(x, -0.8, d, { sx: s, sz: s, sy: c.rng.range(0.9, 1.2) })) this.spots.push(x, d, s);
        }
      },
    });
    // 2) Işıklı havuzlar (sütunların dibinde)
    const pool = [part(new THREE.CylinderGeometry(0.5, 0.5, 1, 28), 0xfff4c8, { s: [6.4, 0.06, 6.4] }), part(new THREE.CylinderGeometry(0.5, 0.5, 1, 28), 0xffffff, { p: [0, 0.02, 0], s: [3.4, 0.06, 3.4] })];
    for (let k = 0; k < 3; k++) pool.push(part(new THREE.TorusGeometry(3.4 + k * 0.8, 0.07, 4, 40), 0xbfe8ff, { p: [0, 0.05, 0], r: [Math.PI / 2, 0, 0] }));
    this.addKind({
      name: 'lightPools',
      geometry: merge(pool),
      material: glowMat(1.4),
      perChunk: 6,
      place: (c) => {
        for (let i = 0; i < this.spots.length; i += 3) c.add(this.spots[i], -0.55, this.spots[i + 1], { sx: this.spots[i + 2], sy: 1, sz: this.spots[i + 2] });
      },
    });
    // 3) Süzülen ışık küreleri
    this.addKind({
      name: 'glowOrbs',
      geometry: merge([part(PRIM.sphereLow, 0xffffff, { s: 0.5 })]),
      material: glowMat(2.4),
      perChunk: 24,
      colors: true,
      sway: 0.4,
      place: (c) => {
        const n = c.rng.int(14, 24);
        for (let i = 0; i < n; i++) {
          const y = c.rng.range(0.5, 14);
          const x = y > 9 ? c.rng.range(-12, 12) : c.sideX(9.5, 40);
          c.add(x, y, c.d(), { scale: c.rng.range(0.5, 1.6), color: c.rng.pick([0xfff2b0, 0xbfe8ff, 0xffffff, 0xffd8a0]) });
        }
      },
    });
    // 4) Koyu mavi kayalıklar (ışığı çerçeveler)
    const cliff = [];
    for (let i = 0; i < 6; i++) cliff.push(part(PRIM.ico, i % 2 ? 0x2a4a6a : 0x1a3450, { p: [(Math.random() - 0.5) * 6, 1 + i * 1.8, (Math.random() - 0.5) * 6], s: [7 - i * 0.7, 5, 6 - i * 0.6] }));
    this.addKind({
      name: 'cliffs',
      geometry: merge(cliff),
      material: kit.vcStandard({ roughness: 0.9, flatShading: true }),
      perChunk: 5,
      place: (c) => {
        const n = c.rng.int(2, 5);
        for (let i = 0; i < n; i++) {
          const s = c.rng.range(1, 2.4);
          c.add(c.sideX(9 + 7 * s, 100), -1.5, c.d(), { rotY: c.rng.range(0, TAU), scale: s });
        }
      },
    });
  }

  updateLife(dt) {
    // ışık aşağı akar
    this.stripeTex.offset.y = (this.stripeTex.offset.y + dt * 0.9) % 1;
  }

  dispose() {
    super.dispose();
    this.stripeTex?.dispose();
  }
}

// =================================================================== KRİSTAL MAĞARA
class CrystalCaveMicro extends BiomeVisual {
  static id = 'crystalcave';

  buildProps() {
    const r = Math.random;
    // 1) Kristal kümeleri (altıgen prizma + uç)
    const cl = [];
    for (let i = 0; i < 7; i++) {
      const tilt = i === 0 ? 0 : 0.35 + r() * 0.45;
      const a = (i / 7) * TAU;
      const h = i === 0 ? 4.2 : 1.6 + r() * 2.2;
      const w = i === 0 ? 1.1 : 0.5 + r() * 0.4;
      const g = new THREE.Group();
      g.position.set(i === 0 ? 0 : Math.cos(a) * 0.7, 0, i === 0 ? 0 : Math.sin(a) * 0.7);
      g.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt);
      g.updateMatrix();
      const col = [0xffffff, 0xf0e0ff, 0xe0e8ff][i % 3];
      for (const p of [part(new THREE.CylinderGeometry(0.5, 0.5, 1, 6), col, { p: [0, h / 2, 0], s: [w, h, w] }), part(new THREE.ConeGeometry(0.5, 1, 6), col, { p: [0, h + w * 0.5, 0], s: [w, w, w] })]) {
        p.applyMatrix4(g.matrix);
        cl.push(p);
      }
    }
    this.addKind({
      name: 'crystalClusters',
      geometry: merge(cl),
      material: kit.vcStandard({ roughness: 0.12, metalness: 0.15, flatShading: true, emissive: 0x4a1880, emissiveIntensity: 0.9 }),
      perChunk: 18,
      colors: true,
      place: (c) => {
        const n = c.rng.int(10, 18);
        for (let i = 0; i < n; i++) {
          const s = c.rng.range(0.8, 2.6);
          c.add(c.sideX(9 + 3.5 * s, 32), -0.7, c.d(), { rotY: c.rng.range(0, TAU), scale: s, color: c.rng.pick([0xc890ff, 0x9ab0ff, 0xff9ae8, 0xb070ff, 0x80d8ff]) });
        }
      },
    });
    // 2) Mağara kemerleri: koyu kaya halkası ve içe sarkan kristal sarkıtlar (iç yüzey y > 9)
    const arch = [];
    const R = 15;
    for (let i = 0; i <= 16; i++) {
      const a = (Math.PI * i) / 16;
      const s = 3.6 + r() * 1.6;
      arch.push(part(PRIM.ico, i % 2 ? 0x2a1a3a : 0x1e1230, { p: [Math.cos(a) * (R + 0.6), Math.sin(a) * (R + 0.6), (r() - 0.5) * 1.2], r: [r() * 3, r() * 3, r() * 3], s: [s, s * 0.9, s * 1.1] }));
    }
    for (let i = 0; i < 9; i++) {
      const x = -7 + i * 1.75;
      const yTop = Math.sqrt(12.8 * 12.8 - x * x);
      const L = 1 + r() * 1.4;
      arch.push(part(new THREE.ConeGeometry(0.5, 1, 6), i % 2 ? 0xe0b0ff : 0xb0c8ff, { p: [x, yTop - L / 2 + 0.2, (r() - 0.5) * 1.2], r: [Math.PI, 0, 0], s: [0.5, L, 0.5] }));
    }
    this.addKind({
      name: 'caveArches',
      geometry: merge(arch),
      material: kit.vcStandard({ roughness: 0.75, flatShading: true, emissive: 0x1a0830, emissiveIntensity: 0.6 }),
      perChunk: 4,
      place: (c) => {
        for (let i = 0; i < 4; i++) c.add(0, 0, c.start + 11 + i * 22.5, { rotY: c.rng.range(-0.05, 0.05) });
      },
    });
    // 3) Işıyan kristal kıymıkları
    this.addKind({
      name: 'glowShards',
      geometry: merge([part(PRIM.octa, 0xffffff, { s: [0.35, 1.4, 0.35] })]),
      material: glowMat(2.3),
      perChunk: 28,
      colors: true,
      place: (c) => {
        const n = c.rng.int(16, 28);
        for (let i = 0; i < n; i++) {
          const over = c.rng.chance(0.25);
          const x = over ? c.rng.range(-8, 8) : c.sideX(9.6, 24);
          const y = over ? c.rng.range(9.5, 11.5) : c.rng.range(-0.3, 9);
          c.add(x, y, c.d(), { rotX: c.rng.range(-0.6, 0.6), rotZ: c.rng.range(-0.6, 0.6) + (over ? Math.PI : 0), scale: c.rng.range(0.5, 1.4), color: c.rng.pick([0xff7af0, 0x7ae8ff, 0xb07aff, 0xffffff]) });
        }
      },
    });
    // 4) Mağara duvarları (büyük kaya kütleleri)
    const wall = [];
    for (let i = 0; i < 5; i++) wall.push(part(PRIM.ico, i % 2 ? 0x2a1a40 : 0x1a1028, { p: [(r() - 0.5) * 1.4, i * 0.6, (r() - 0.5) * 1.6], r: [r(), r(), r()], s: [1.4 + r() * 0.6, 1.2 + r() * 0.8, 1.6 + r() * 0.6] }));
    this.addKind({
      name: 'caveWalls',
      geometry: merge(wall),
      material: kit.vcStandard({ roughness: 0.85, flatShading: true, emissive: 0x12061e, emissiveIntensity: 0.6 }),
      perChunk: 8,
      place: (c) => {
        const n = c.rng.int(5, 8);
        for (let i = 0; i < n; i++) {
          const s = c.rng.range(5, 10);
          c.add(c.sideX(9 + 1.9 * s, 40 + s), -1, c.d(), { rotY: c.rng.range(0, TAU), scale: s });
        }
      },
    });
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
  mirrors: MirrorsMicro,
  lightfall: LightfallMicro,
  crystalcave: CrystalCaveMicro,
  clockwork: ClockworkMicro,
};
