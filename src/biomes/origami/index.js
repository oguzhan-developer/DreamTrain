// 9.12 ORİGAMİ KRALLIĞI — her şeyin kâğıttan katlandığı diyar.
// Altın saatte, elle katlanmış washi kâğıdından bir dünya. Sahne Blender modelleriyle kurulur
// (tools/blender/origami_yapi.py, origami_doga.py, origami_canli.py → public/models/origami_*.glb): rayın üstünde yelpaze
// kemer ve turna kapısı, saray, kule, köy, yel değirmeni, akordeon köprüler; pli çamlar, kirazlar, bambular; baskılı kâğıt
// nehirlerde nilüfer, koi ve kâğıt gemiler; ufukta akordeon dağlar ve güneş yelpazesi.
// Kat izi, lif ve ışık geçirgenliği ./paper.js'tedir. Model yoksa (ör. testte) tür boş geometriyle kurulur.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';
import { shadeFar } from '../modelGeo.js';
import { groundMeshHeight, paperRiver, paperRiverX } from '../../world/Ground.js';
import { BIOMES } from '../../config/biomeConfig.js';
import { lifeTime, paperGeo, paperMaterial } from './paper.js';

const { part, PRIM } = kit;
const TAU = Math.PI * 2;
const GROUND = BIOMES.origami.ground;
const WATER = GROUND.y + 0.03; // nehir kâğıdının üstü

// Blender paletiyle aynı adlar (tools/blender/origami_ortak.py PAL)
const COL = {
  washi: 0xf0e2c6, kar: 0xfaf5ea, kenar: 0xfff3da, kirmizi: 0xd5402c, kirmizi_koyu: 0x9c2a26, turuncu: 0xea8a3c, altin: 0xe2a83a,
  lacivert: 0x29457a, mavi: 0x3f86bd, gok: 0x9fcbdc, cam: 0x4f9372, cam_koyu: 0x2b6655, filiz: 0xa5c063,
  pembe: 0xf2a6b6, pembe_koyu: 0xd6607e, mor: 0x7b68aa, kahve: 0x875c44, murekkep: 0x322c38, isik: 0xffcf8a,
};
const GLOW = { isik: 1.45 }; // içten ışıyan kâğıt (1'in üstü → ışıma)
const PRINT = { lacivert: 0.9, kirmizi: 0.45, cam: 0.35 }; // baskı desenli kâğıtlar
const pg = (name, o = {}) => paperGeo(`origami_${name}`, COL, { glow: GLOW, ...o });

// Örnek renkleri (yalnız tint verilen yuvaları çarpar)
const PINE = [0xffffff, 0xf2ffc0, 0xb8e8ff, 0xd8ffd8, 0xfff0b0];
const PETAL = [0xff8a70, 0xffc04a, 0xf0a0c0, 0x8fb0ff, 0xffffff, 0xc49cf0];
const WHEEL = [0xe0452e, 0x2f78c0, 0xf0a030, 0xe06a90, 0x3f9a78, 0x7a62b8];

// Yolcu ve engellerin (aşağıda) kullandığı ilkel biçimler
const PYR4 = new THREE.ConeGeometry(0.5, 1, 4);
const PRISM3 = new THREE.CylinderGeometry(0.5, 0.5, 1, 3);

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _p = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _s = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** (x, yol mesafesi) noktasında zemin yüksekliği. */
const gy = (x, d) => groundMeshHeight(GROUND, x, -d);
/** r yarıçaplı tabanın altındaki en alçak zemin (yapılar gömülür, havada kalmaz). */
const gyMin = (x, d, r) => Math.min(gy(x, d), gy(x - r, d), gy(x + r, d), gy(x, d - r), gy(x, d + r));
/** Ön yüzü (+Z) raya ve gelen trene çeviren açı. */
const faceTrack = (x, jitter = 0) => (x > 0 ? -1 : 1) * (Math.PI / 2 - 0.6) + jitter;

/**
 * Turna kanadı: iki üçgen panelden oluşan kırımlı kanat (kök orijinde, +X yönüne uzanır).
 * Diğer kanat rotation.y = π ile aynalanır; çırpma için iki kanada da AYNI rotation.z verilir
 * (Euler XYZ: önce Z dönüşü uygulanır, sonra Y — uç yüksekliği iki tarafta simetrik kalır).
 */
function craneWingGeometry(span = 2.1, inner = 0xffffff, outer = 0xffffff) {
  const k = span / 2.1;
  const P0 = [0, 0, 0.6 * k];
  const P1 = [0, 0, -0.5 * k];
  const P2 = [1.0 * k, 0.18 * k, 0.05 * k];
  const P3 = [2.1 * k, 0.05 * k, -0.4 * k];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...P0, ...P1, ...P2, ...P2, ...P1, ...P3], 3));
  const ci = new THREE.Color(inner);
  const co = new THREE.Color(outer);
  const cols = [];
  for (let i = 0; i < 6; i++) {
    const c = i < 3 ? ci : co;
    cols.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
}

/** Turna gövdesi parçaları (baş +Z yönünde). */
function craneBodyParts(color = 0xffffff, s = 1, neck = color) {
  return [
    part(PRIM.octa, color, { s: [0.6 * s, 0.5 * s, 1.6 * s] }),
    part(PYR4, neck, { p: [0, 0.42 * s, 0.82 * s], r: [0.75, 0, 0], s: [0.16 * s, 1.1 * s, 0.16 * s] }),
    part(PRIM.tetra, neck, { p: [0, 0.85 * s, 1.22 * s], s: 0.24 * s }),
    part(PYR4, neck, { p: [0, 0.84 * s, 1.45 * s], r: [Math.PI / 2, 0, 0], s: [0.08 * s, 0.4 * s, 0.08 * s] }),
    part(PYR4, color, { p: [0, 0.38 * s, -0.88 * s], r: [-0.7, 0, 0], s: [0.2 * s, 1.0 * s, 0.2 * s] }),
  ];
}

// Köşe hareketleri (paper.js `motion`): uTime ve iPos'u BiomeBase.patch, iId'yi lifeTime sağlar
const SWING = `
  float sg = uTime * 1.15 + iPos.x * 0.6 + iPos.z * 0.21;
  transformed.x += sin(sg) * position.y * 0.035;
  transformed.z += cos(sg * 0.83) * position.y * 0.025;`;
const SPIN_HEAD = `
  if (position.z > 0.05 && position.y > 1.02) {
    float wa = uTime * (1.6 + fract(iPos.x * 0.37) * 1.8) + iPos.z;
    vec2 wc = vec2(0.0, 1.7);
    transformed.xy = wc + mat2(cos(wa), sin(wa), -sin(wa), cos(wa)) * (transformed.xy - wc);
  }`;
const SPIN_ALL = `
  float wa = uTime * 0.55 + iPos.z;
  transformed.xy = mat2(cos(wa), sin(wa), -sin(wa), cos(wa)) * transformed.xy;`;
const BOB = `
  transformed.y += sin(uTime * 0.9 + iPos.x * 0.7 + iPos.z * 0.3) * 0.04;`;
const FLAP = `
  float fw = max(0.0, abs(position.x) - 0.2);
  float fa = sin(uTime * 4.6 + iId * 1.7);
  transformed.y += fa * fw * 0.62 + sin(uTime * 4.6 + iId * 1.7 - 1.1) * max(0.0, fw - 1.1) * 0.35;
  transformed.x -= sign(position.x) * fa * fa * fw * 0.14;
  transformed.y -= fa * 0.10;`;
const FISH = `
  transformed.x += sin(uTime * 11.0 + iId * 2.0 + position.z * 2.6) * 0.16 * smoothstep(0.4, -1.1, position.z);`;
const RUN = `
  float rp = uTime * 8.5 + iId * 2.1;
  float leg = smoothstep(0.72, 0.1, position.y) * step(abs(position.z), 1.0);
  transformed.z += sin(rp + (position.z > 0.0 ? 0.0 : 2.6)) * 0.42 * leg;
  transformed.y += abs(sin(rp)) * 0.16 + sin(rp + position.z * 1.1) * 0.05 + leg * 0.10 * max(0.0, cos(rp + (position.z > 0.0 ? 0.0 : 2.6)));
  transformed.x += sin(rp * 0.5 + position.z) * 0.12 * smoothstep(-0.9, -2.2, position.z);`;
const DRAGON_WING = `
  float dw = max(0.0, abs(position.x) - 1.2);
  transformed.y += sin(uTime * 2.8 - dw * 0.07) * dw * 0.48;
  transformed.x -= sign(position.x) * pow(sin(uTime * 2.8), 2.0) * dw * 0.12;`;

/** Büyük yapılar: yerleşim yarıçapı ve raydan uzaklık aralıkları (sol nehrin ötesi / sağ kıyı). */
const MARKS = {
  kemer: { r: 21 },
  turnalar: { r: 26 },
  saray: { r: 17, left: [-78, -68], right: [31, 38] },
  kule: { r: 9, left: [-70, -58], right: [23, 36] },
  koy: { r: 13, left: [-74, -62], right: [27, 38] },
  degirmen: { r: 6, left: [-66, -55], right: [20, 38] },
};
const ORDER = ['kemer', 'saray', 'degirmen', 'turnalar', 'koy', 'kule'];

export default class OrigamiBiome extends BiomeVisual {
  static id = 'origami';

  /** Chunk başına en çok bir büyük yapı; bütün türler aynı kararı okur, art arda aynısı gelmez. */
  landmark(c) {
    if (this._mark?.start === c.start) return this._mark;
    let what = c.rng.pick(ORDER);
    if (what === this._mark?.what) what = ORDER[(ORDER.indexOf(what) + 1) % ORDER.length];
    const { r, left, right } = MARKS[what];
    const mark = { start: c.start, what, r, x: 0, d: c.start + c.len * c.rng.range(0.35, 0.65), rotY: 0, scale: 1 };
    if (left) {
      const side = c.side();
      for (let i = 0; i < 12; i++) { // nehre taşmayan bir yer ara
        const [a, b] = (i < 8 ? side : -side) < 0 ? left : right;
        mark.x = c.rng.range(a, b);
        mark.d = c.start + c.len * c.rng.range(0.2, 0.8);
        if (paperRiver(mark.x, -mark.d) > r + 1) break;
        if (i === 11) mark.what = null;
      }
      mark.rotY = faceTrack(mark.x, c.rng.range(-0.2, 0.2));
    }
    this._mark = mark;
    return mark;
  }

  /** r yarıçaplı bir nesne burada nehre ve büyük yapıya değmeden durabilir mi? */
  free(c, x, d, r) {
    if (paperRiver(x, -d) < r + 0.6) return false;
    const m = this.landmark(c);
    if (!m.what) return true;
    if (m.what === 'kemer' || m.what === 'turnalar') return Math.abs(d - m.d) > 5 + r || Math.abs(x) > m.r + r + 3;
    return Math.hypot(x - m.x, d - m.d) > r + m.r;
  }

  buildProps() {
    const big = { line: 0.05, soft: 0.45, grain: 0.42, through: 0.35 };
    // 1) Büyük yapılar
    for (const name of ORDER) {
      this.addKind({
        name,
        geometry: pg(name, { print: PRINT }),
        material: paperMaterial(big),
        perChunk: 1,
        place: (c) => {
          const m = this.landmark(c);
          if (m.what === name) c.add(m.x, MARKS[name].left ? gyMin(m.x, m.d, m.r * 0.6) + 0.1 : GROUND.y, m.d, { rotY: m.rotY });
        },
      });
    }
    // Değirmenin dönen çarkı
    this.addKind({
      name: 'cark',
      geometry: pg('cark', { print: { kirmizi: 0.6, altin: 0.4 } }),
      material: paperMaterial({ ...big, through: 0.7, motion: SPIN_ALL, key: 'spinAll' }),
      perChunk: 1,
      place: (c) => {
        const m = this.landmark(c);
        if (m.what !== 'degirmen') return;
        c.add(m.x + Math.sin(m.rotY) * 2.75, gyMin(m.x, m.d, m.r * 0.6) + 9.4, m.d - Math.cos(m.rotY) * 2.75, { rotY: m.rotY });
      },
    });
    // Kemer ve turna kapısından sarkan turna dizileri (tren üstünde en az 9,5 m)
    this.addKind({
      name: 'diziler',
      geometry: pg('dizi'),
      material: paperMaterial({ line: 0.012, soft: 0.05, grain: 1.2, motion: SWING, key: 'swing' }),
      perChunk: 5,
      place: (c) => {
        const m = this.landmark(c);
        if (m.what === 'kemer') for (const [x, y, s] of [[0, 14.75, 1], [-4.3, 14.05, 0.92], [4.3, 14.05, 0.92], [-8, 12.1, 0.55], [8, 12.1, 0.55]]) c.add(x, GROUND.y + y, m.d - 0.9, { scale: s, rotY: x });
        else if (m.what === 'turnalar') for (const [x, y, s] of [[0, 16.4, 1.15], [-5.6, 14.9, 0.95], [5.6, 14.9, 0.95]]) c.add(x, GROUND.y + y, m.d + 0.6, { scale: s, rotY: x });
      },
    });

    // 2) Nehirleri aşan akordeon köprüler
    this.addKind({
      name: 'kopru',
      geometry: pg('kopru', { print: PRINT }),
      material: paperMaterial({ ...big, line: 0.04 }),
      perChunk: 2,
      place: (c) => {
        for (const [side, chance, s] of [[-1, 0.75, 1], [1, 0.4, 1.22]]) {
          if (!c.rng.chance(chance)) continue;
          const d = c.start + c.len * c.rng.range(0.12, 0.88);
          const x = paperRiverX(side, -d);
          const slope = (paperRiverX(side, -d + 0.5) - paperRiverX(side, -d - 0.5));
          const m = this.landmark(c);
          if (!m.what || Math.hypot(x - m.x, d - m.d) > m.r + 10) c.add(x, GROUND.y, d, { rotY: Math.atan(slope), scale: s });
        }
      },
    });

    // 3) Ağaçlar
    const grove = (o) =>
      this.addKind({
        name: o.name,
        geometry: pg(o.model, { tint: o.tint, colors: o.recolor }),
        material: paperMaterial({ line: 0.03, soft: 0.22, grain: 0.7, through: 0.6, ...o.paper }),
        perChunk: o.per,
        sway: o.sway,
        colors: !!o.colors,
        place: (c) => {
          const n = c.rng.int(o.min, o.per);
          for (let g = 0, tries = 0; g < n && tries < 60; tries++) { // küme küme
            const x0 = c.sideX(o.x[0], o.x[1]);
            const d0 = c.d();
            for (let i = c.rng.int(1, o.clump); i > 0 && g < n; i--) {
              const x = x0 + c.rng.range(-1, 1) * o.spread;
              const d = Math.min(c.end - 1, Math.max(c.start + 1, d0 + c.rng.range(-1, 1) * o.spread));
              const s = c.rng.range(...o.s);
              if (Math.abs(x) < o.x[0] || !this.free(c, x, d, o.r * s)) continue;
              c.add(x, gy(x, d), d, { rotY: c.rng.range(0, TAU), scale: s, sy: s * c.rng.range(0.92, 1.15), color: o.colors ? c.rng.pick(o.colors) : 0xffffff });
              g++;
            }
          }
        },
      });
    grove({ name: 'cam', model: 'cam', per: 30, min: 24, clump: 6, spread: 8, x: [17, 150], s: [0.8, 1.7], r: 2, sway: 0.12, colors: PINE, tint: { cam: 1, cam_koyu: 1, filiz: 0.6 }, recolor: { cam: 0x5da583, cam_koyu: 0x347a64 } });
    grove({ name: 'kiraz', model: 'kiraz', recolor: { pembe_koyu: 0xe88ba2 }, per: 2, min: 1, clump: 1, spread: 2, x: [15.5, 34], s: [0.9, 1.25], r: 3.2, sway: 0.08, paper: { line: 0.012, soft: 0.09, through: 0.8 } });
    grove({ name: 'kirazUzak', model: 'kiraz_uzak', recolor: { pembe_koyu: 0xe88ba2 }, per: 4, min: 3, clump: 3, spread: 8, x: [36, 110], s: [1.0, 1.7], r: 3.2, sway: 0.08, paper: { line: 0.02, soft: 0.12, through: 0.8 } });
    grove({ name: 'bambu', model: 'bambu', per: 3, min: 1, clump: 3, spread: 4, x: [15, 60], s: [0.85, 1.2], r: 1.8, sway: 0.3, paper: { line: 0.012, soft: 0.08, through: 0.9 } });

    // 4) Yol kıyısı: çiçekler, çimen tutamları, yel fırıldakları
    const edge = (name, per, o) =>
      this.addKind({
        name,
        geometry: pg(name, { tint: o.tint, colors: o.recolor }),
        material: paperMaterial({ line: 0.01, soft: 0.05, grain: 1.6, through: 0.9, motion: o.motion, key: o.key }),
        perChunk: per,
        sway: o.sway,
        colors: !!o.colors,
        place: (c) => {
          for (let i = 0, tries = 0; i < per && tries < 90; tries++) {
            const x0 = c.sideX(o.x[0], o.x[1]);
            const d0 = c.d();
            const color = o.colors ? c.rng.pick(o.colors) : 0xffffff;
            for (let q = c.rng.int(2, 6); q > 0 && i < per; q--) {
              const x = x0 + c.rng.range(-2.6, 2.6);
              const d = d0 + c.rng.range(-3.5, 3.5);
              if (Math.abs(x) < 9.6 || !this.free(c, x, d, 0.4)) continue;
              c.add(x, gy(x, d), d, { rotY: o.face ? c.rng.range(-0.6, 0.6) : c.rng.range(0, TAU), scale: c.rng.range(...o.s), color: o.face ? c.rng.pick(o.colors) : color });
              i++;
            }
          }
        },
      });
    edge('cicek', 11, { x: [10.5, 30], s: [0.9, 1.6], sway: 0.5, colors: PETAL, tint: { kar: 1, pembe: 0.7 }, recolor: { pembe: 0xffe2d0 } });
    edge('ot', 90, { x: [10, 40], s: [0.8, 1.7], sway: 0.6 });
    edge('firildak', 12, { x: [11, 28], s: [0.9, 1.5], face: true, motion: SPIN_HEAD, key: 'spinHead', colors: WHEEL, tint: { kirmizi: 1 }, recolor: { kirmizi: 0xffffff } });

    // 5) Nehirde nilüferler
    this.addKind({
      name: 'nilufer',
      geometry: pg('nilufer'),
      material: paperMaterial({ line: 0.014, soft: 0.09, grain: 1.1, through: 0.8, motion: BOB, key: 'bob' }),
      perChunk: 7,
      place: (c) => {
        for (let i = 0; i < 7; i++) {
          const side = i < 5 ? -1 : 1;
          const d = c.d();
          c.add(paperRiverX(side, -d) + c.rng.range(-1, 1) * (side < 0 ? 3.0 : 4.4), WATER, d, { rotY: c.rng.range(0, TAU), scale: c.rng.range(0.6, 1.05) });
        }
      },
    });

    // 6) Orta plan dağları
    this.addKind({
      name: 'dag',
      geometry: pg('dag'),
      material: paperMaterial({ line: 0.22, soft: 2.6, grain: 0.06, through: 0.3 }),
      perChunk: 2,
      place: (c) => {
        for (const side of [-1, 1]) {
          const x = side * c.rng.range(118, 175);
          const d = c.start + c.len * c.rng.range(0.2, 0.8);
          const s = c.rng.range(0.75, 1.35);
          c.add(x, GROUND.y - 1.2, d, { rotY: c.rng.range(-0.5, 0.5) + (c.rng.chance(0.5) ? Math.PI : 0), scale: s, sy: s * c.rng.range(0.85, 1.25) });
        }
      },
    });
  }

  buildFar() {
    const rnd = Math.random;
    const basic = () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const sun = new THREE.Vector3(...BIOMES.origami.palette.sunDir).normalize();
    const light = { base: 0.55, sun: [-0.55, 0.65, 0.5] };
    const flat = (name, o) => pg(name, { folds: false, ...o });

    // Güneş yelpazesi: gökyüzünün parladığı yönde dev pli rozet; ağır ağır döner
    const fanMat = basic();
    fanMat.color.setScalar(1.22);
    this.sunFan = new THREE.Mesh(shadeFar(flat('gunes'), 0xffe2b0, 0.12, { base: 0.62, sun: [0.75, 0.35, 0.5] }), fanMat);
    this.sunFan.position.copy(sun).multiplyScalar(980);
    this.sunFan.scale.setScalar(128);
    this.sunFan.lookAt(0, 0, 0);
    this.addFar(this.sunFan, { parallax: 0, wrap: false });

    // Ufuk sıradağları: arkaya doğru sise karışan üç katman
    const HAZE = 0xf3cda6;
    const mats = basic();
    for (const [x, z, s, sy, ry, mix, p] of [[-190, -480, 0.8, 0.75, 0.35, 0.3, 0.03], [210, -560, 0.95, 0.8, -0.3, 0.38, 0.03], [-40, -800, 1.5, 1.05, 0.05, 0.6, 0.012], [330, -860, 1.4, 1.2, -0.25, 0.64, 0.012]]) {
      const m = new THREE.Mesh(shadeFar(flat('sira'), HAZE, mix, light), mats);
      m.position.set(x, -6, z);
      m.rotation.y = ry;
      m.scale.set(s, s * sy, s);
      this.addFar(m, p > 0.02 ? { parallax: p, zMin: -760, zMax: -400 } : { parallax: p, zMin: -960, zMax: -740 });
    }
    // Kesme kâğıt bulutlar
    const cloud = shadeFar(flat('bulut'), HAZE, 0.12, { base: 0.86, sun: [-0.3, 0.5, 0.8] });
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(cloud, mats);
      m.position.set([-330, 260, 60, -120, 420][i] + rnd() * 40, 105 + (i % 3) * 46 + rnd() * 20, -520 - i * 85);
      m.scale.setScalar(2 + (i % 3) * 0.7);
      m.lookAt(0, 0, 0);
      this.addFar(m, { parallax: 0.02, zMin: -950, zMax: -500 });
    }
  }

  buildLife() {
    const inst = (name, n, paper, geo = {}) => {
      const m = new THREE.InstancedMesh(pg(name, geo), lifeTime(paperMaterial(paper), this.uTime), n);
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.life.add(m);
      return m;
    };
    // Turna sürüleri
    this.cranes = inst('turna', 24, { line: 0.025, soft: 0.14, grain: 0.9, through: 0.8, motion: FLAP, key: 'flap' });
    this.flocks = Array.from({ length: 3 }, (_, i) => ({ pos: new THREE.Vector3((i - 1) * 40, 17 + i * 5, -130 - i * 90), vel: new THREE.Vector3(i % 2 ? -3 : 3, 0, 3 + i), phase: i * 2 }));
    // Yükselen kâğıt fenerler
    this.lanternN = 22;
    this.lanterns = inst('fener', this.lanternN, { line: 0.012, soft: 0.05, grain: 1.2 }, { glow: { isik: 1.7 } });
    this.lan = Array.from({ length: this.lanternN }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (12 + Math.random() * 46), y: Math.random() * 30, z: -Math.random() * 300, v: 0.6 + Math.random() * 0.8, ph: Math.random() * TAU }));
    // Nehirde süzülen kâğıt gemiler, sudan sıçrayan koiler, trenle yarışan tilkiler
    this.boats = inst('kayik', 4, { line: 0.03, soft: 0.2, grain: 0.7, through: 0.7 });
    this.boatData = Array.from({ length: 4 }, (_, i) => ({ side: i === 3 ? 1 : -1, z: -35 - i * 85, v: 1.5 + (i % 2) * 0.7, off: (i % 2 ? 1 : -1) * 1.4 }));
    this.koiN = 9;
    this.koi = inst('balik', this.koiN, { line: 0.018, soft: 0.1, grain: 1.1, through: 0.6, motion: FISH, key: 'fish' });
    this.koiData = Array.from({ length: this.koiN }, (_, i) => ({ z: -25 - ((i / 3) | 0) * 75 - (i % 3) * 2.6, off: ((i % 3) - 1) * 1.7, ph: ((i / 3) | 0) * 2.3 + (i % 3) * 0.32 }));
    this.foxes = inst('tilki', 3, { line: 0.018, soft: 0.12, grain: 1.0, through: 0.5, motion: RUN, key: 'run' });
    this.foxData = [{ x: -11.6, z: -46 }, { x: -12.9, z: -50.5 }, { x: 12, z: -120 }];
  }

  _put(mesh, i, x, y, z, rx, ry, rz, s) {
    _e.set(rx, ry, rz);
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.setScalar(z < this.uRevealZ.value - 20 ? 0 : s));
    mesh.setMatrixAt(i, _m);
  }

  updateLife(dt, t, view) {
    const cam = view.camera.position;
    if (this.sunFan) this.sunFan.rotateZ(dt * 0.02);
    let k = 0;
    for (const f of this.flocks) {
      f.pos.addScaledVector(f.vel, dt);
      if (f.pos.z > cam.z + 40) {
        f.pos.set((Math.random() - 0.5) * 130, 13 + Math.random() * 18, cam.z - 230 - Math.random() * 140);
        f.vel.x = (Math.random() - 0.5) * 7;
      }
      const heading = Math.atan2(f.vel.x, f.vel.z);
      const cos = Math.cos(heading);
      const sin = Math.sin(heading);
      for (let b = 0; b < 8; b++) { // V düzeni
        const row = Math.ceil(b / 2);
        const lx = (b % 2 ? 1 : -1) * row * 4.2;
        const lz = -row * 3.6;
        this._put(this.cranes, k++, f.pos.x + lx * cos + lz * sin, f.pos.y + Math.sin(t * 0.9 + b * 1.3) * 0.7, f.pos.z - lx * sin + lz * cos, 0, heading, Math.sin(t * 0.5 + b) * 0.08, 0.92 + (b % 3) * 0.08);
      }
    }
    this.cranes.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.lanternN; i++) {
      const l = this.lan[i];
      l.y += l.v * dt;
      l.x += Math.sin(t * 0.5 + l.ph) * 0.3 * dt;
      if (l.y > 40 || l.z > cam.z + 20) {
        l.x = (Math.random() < 0.5 ? -1 : 1) * (11 + Math.random() * 48);
        l.y = -1 + Math.random() * 6;
        l.z = cam.z - 40 - Math.random() * 280;
      }
      this._put(this.lanterns, i, l.x, l.y, l.z, Math.sin(t + l.ph) * 0.08, l.ph + t * 0.15, 0, Math.min(1.15, Math.max(0, (l.y + 1) * 0.5)) * Math.min(1, (40 - l.y) * 0.25));
    }
    this.lanterns.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.boatData.length; i++) {
      const b = this.boatData[i];
      b.z += b.v * dt;
      if (b.z > cam.z + 40) b.z = cam.z - 270 - Math.random() * 60;
      const slope = paperRiverX(b.side, b.z + 1) - paperRiverX(b.side, b.z);
      this._put(this.boats, i, paperRiverX(b.side, b.z) + b.off, WATER + 0.16 + Math.sin(t * 1.1 + i) * 0.06, b.z, Math.sin(t * 0.9 + i * 2) * 0.035, Math.atan(slope), Math.sin(t * 0.7 + i) * 0.05, 1.05);
    }
    this.boats.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.koiN; i++) {
      const f = this.koiData[i];
      if (f.z > cam.z + 25) f.z -= 225;
      const u = ((t + f.ph) % 4.6) / 1.5; // 1,5 sn havada, sonra suyun altında
      const up = u < 1;
      const arc = 4 * u * (1 - u);
      const z = f.z + (u - 0.5) * 4.2;
      this._put(this.koi, i, paperRiverX(-1, z) + f.off, WATER - 0.5 + arc * 2.5, z, up ? -Math.atan2(2.5 * 4 * (1 - 2 * u), 4.2) : 0, 0, 0.25, up ? 0.95 : 0);
    }
    this.koi.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.foxData.length; i++) {
      const f = this.foxData[i];
      f.z -= 6.5 * dt; // trenle aynı yöne koşar
      if (f.z > cam.z + 25) {
        f.z = cam.z - 170 - Math.random() * 90;
        f.x = (i === 0 ? -1 : Math.random() < 0.5 ? -1 : 1) * (11 + Math.random() * 2.2);
      }
      this._put(this.foxes, i, f.x, gy(f.x, -f.z), f.z, 0, Math.PI, 0, 0.95);
    }
    this.foxes.instanceMatrix.needsUpdate = true;
  }

  /** Dev origami ejderha önden süzülerek gelir, rayların yanından kıvrılıp geçer. */
  createSpectacle(view) {
    const uTime = { value: 0 };
    const paper = { line: 0.06, soft: 0.5, grain: 0.35, through: 0.45 };
    const mat = lifeTime(paperMaterial(paper), uTime);
    const wingMat = lifeTime(paperMaterial({ ...paper, through: 0.8, motion: DRAGON_WING, key: 'dragonWing' }), uTime);
    const opt = { glow: { isik: 3 }, print: { kirmizi: 0.7, altin: 0.35 } };
    const NSEG = 18;
    const dragon = new THREE.Group();
    const piece = (name, m) => {
      const o = new THREE.Mesh(pg(name, opt), m);
      o.matrixAutoUpdate = false;
      o.frustumCulled = false;
      dragon.add(o);
      return o;
    };
    const head = piece('ejder_bas', mat);
    const wings = piece('ejder_kanat', wingMat);
    const tail = piece('ejder_kuyruk', mat);
    const body = new THREE.InstancedMesh(pg('ejder_govde', opt), mat, NSEG);
    body.frustumCulled = false;
    body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    dragon.add(body);
    view.scene.add(dragon);

    const side = Math.random() < 0.5 ? -1 : 1;
    const z0 = view.camera.position.z - 250;
    const pathAt = (tau, out) => {
      out.set(
        side * (42 - 13 * tau) + Math.sin(tau * 1.5) * 7,
        29 + Math.sin(tau * 1.1) * 5 + Math.sin(tau * 2.6) * 2 + Math.max(0, tau - 7) * 4,
        z0 + 8 * tau + Math.cos(tau * 0.9) * 10,
      );
      return out;
    };
    const place = (tau, sc, target) => {
      pathAt(tau, _p);
      pathAt(tau - 0.06, _p2);
      _m.lookAt(_p, _p2, UP);
      _m.scale(_s.set(sc, sc, sc));
      _m.setPosition(_p);
      if (target) {
        target.matrix.copy(_m);
        target.matrixWorldNeedsUpdate = true;
      }
      return _m;
    };
    /** Yol üstünde tau'dan geriye `dist` metre giden an (hız değişse de halkalar birbirine değer). */
    const back = (tau, dist) => {
      const step = 0.03;
      pathAt(tau, _p);
      for (let acc = 0, n = 0; n < 60; n++) {
        pathAt(tau - step, _p2);
        const l = _p.distanceTo(_p2);
        if (acc + l >= dist) return tau - (step * (dist - acc)) / l;
        acc += l;
        tau -= step;
        _p.copy(_p2);
      }
      return tau;
    };
    let t = 0;
    let emitT = 0;
    let whooshed = false;
    view.bus?.emit('sfx', { id: 'roar' });
    return {
      update(dt) {
        t += dt;
        uTime.value = t;
        place(t + 0.22, 0.95, head);
        let tau = back(t + 0.22, 3.6);
        for (let i = 0; i < NSEG; i++) {
          const sc = 1 - (i / NSEG) * 0.6;
          body.setMatrixAt(i, place(tau, sc * (i === 0 ? 0.9 : 1), null));
          if (i === 3) place(tau, 1, wings);
          tau = back(tau, 4.3 * (sc - 0.018));
        }
        place(tau, 0.42, tail);
        body.instanceMatrix.needsUpdate = true;
        emitT -= dt;
        if (view.particles && emitT <= 0) {
          emitT = 0.12;
          pathAt(tau, _p);
          view.particles.soft.emit({ x: _p.x, y: _p.y, z: _p.z, count: 6, speed: 2, spread: [1, 1, 1], dir: [0, -0.4, 0], color: 0xff8a7a, color2: 0xfff0dc, life: 2.2, size: 0.9, sizeEnd: 0.4, gravity: 1.2, drag: 0.8 });
          pathAt(t + 0.45, _p);
          view.particles.glow.emit({ x: _p.x, y: _p.y, z: _p.z, count: 4, speed: 3, spread: [1, 1, 1], dir: [0, 0, 0], color: 0xffd070, color2: 0xffffff, life: 0.8, size: 0.8, sizeEnd: 0.05, gravity: 0, drag: 1 });
        }
        if (!whooshed && t > 6.2) {
          whooshed = true;
          view.bus?.emit('sfx', { id: 'whoosh' });
        }
        return t < 11.5;
      },
      dispose() {
        view.scene.remove(dragon);
        for (const o of dragon.children) o.geometry.dispose();
        body.dispose();
        mat.dispose();
        wingMat.dispose();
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
    return [
      {
        id: 'paperArtist',
        name: 'Kâğıt Sanatçısı',
        build: (k) => {
          const g = new THREE.Group();
          const B = k.PRIM;
          const apron = 0x3a6ab8;
          const apronDk = 0x2a4a88;
          g.add(
            k.mesh([
              ...k.personParts({ body: 0xf0e8d8, legs: 0x3a4a6a, skin: 0xf2caa4 }),
              // yaka ve mavi papyon
              k.part(B.torus, 0xe2d6bc, { p: [0, 1.34, 0], r: [Math.PI / 2, 0, 0], s: [0.34, 0.28, 0.55] }),
              k.part(B.sphere, 0x3a7ad8, { p: [0, 1.31, 0.155], s: [0.045, 0.045, 0.04] }),
              k.part(B.octa, 0x3a7ad8, { p: [-0.055, 1.31, 0.15], r: [0, 0.2, 0.25], s: [0.08, 0.055, 0.03] }),
              k.part(B.octa, 0x3a7ad8, { p: [0.055, 1.31, 0.15], r: [0, -0.2, -0.25], s: [0.08, 0.055, 0.03] }),
              // boya önlüğü: göğüs-etek paneli, yan kanatlar, askılar, bel bağı
              k.part(B.box, apron, { p: [0, 0.975, 0.172], s: [0.2, 0.56, 0.012] }),
              k.part(B.box, apron, { p: [-0.135, 0.86, 0.146], r: [0, -0.65, 0], s: [0.13, 0.32, 0.012] }),
              k.part(B.box, apron, { p: [0.135, 0.86, 0.146], r: [0, 0.65, 0], s: [0.13, 0.32, 0.012] }),
              lim(B.box, apronDk, [-0.1, 1.25, 0.158], [-0.09, 1.34, 0.12], 0.035, 0.012),
              lim(B.box, apronDk, [0.1, 1.25, 0.158], [0.09, 1.34, 0.12], 0.035, 0.012),
              k.part(B.torus, apronDk, { p: [0, 0.74, 0], r: [Math.PI / 2, 0, 0], s: [0.48, 0.35, 0.16] }),
              // önlük cebi ve cepten çıkan renkli kâğıtlar
              k.part(B.box, apronDk, { p: [0, 0.93, 0.18], s: [0.13, 0.09, 0.014] }),
              k.part(B.box, 0xe85a4a, { p: [-0.035, 0.99, 0.177], r: [0, 0, 0.2], s: [0.05, 0.09, 0.01] }),
              k.part(B.box, 0xffd040, { p: [0.0, 0.995, 0.178], r: [0, 0, -0.05], s: [0.05, 0.1, 0.01] }),
              k.part(B.box, 0x5ab0f0, { p: [0.035, 0.99, 0.177], r: [0, 0, -0.2], s: [0.05, 0.09, 0.01] }),
              // sol elde boya fırçası
              lim(B.cyl, 0x8a5a2a, [-0.275, 0.74, 0.03], [-0.31, 1.0, 0.17], 0.024),
              lim(B.cyl, 0xc8c8d0, [-0.305, 0.97, 0.155], [-0.312, 1.02, 0.18], 0.032),
              k.part(B.sphere, 0xe83a4a, { p: [-0.316, 1.045, 0.19], s: [0.04, 0.06, 0.04] }),
              // saç: yan perçem, topuz; kulağın arkasında kalem
              k.part(B.sphere, 0x5a3a24, { p: [-0.2, 1.54, -0.04], s: [0.1, 0.15, 0.14] }),
              k.part(B.sphere, 0x5a3a24, { p: [0, 1.52, -0.2], s: [0.13, 0.13, 0.13] }),
              k.part(B.cyl, 0xffd23a, { p: [0.215, 1.575, 0.0], r: [Math.PI / 2, 0, 0], s: [0.02, 0.15, 0.02] }),
              k.part(B.cone, 0x3a2a1a, { p: [0.215, 1.575, 0.09], r: [Math.PI / 2, 0, 0], s: [0.02, 0.035, 0.02] }),
              k.part(B.sphere, 0xff9aaa, { p: [0.215, 1.575, -0.08], s: 0.024 }),
              // kenarı yana yatmış kırmızı bere
              dome(0xc82a3a, [0.025, 1.625, -0.03], [-0.38, 0, -0.16], [0.52, 0.3, 0.52]),
              k.part(B.cyl, 0xc82a3a, { p: [0.05, 1.77, -0.087], r: [-0.38, 0, -0.16], s: [0.035, 0.05, 0.035] }),
            ]),
          );
          // elinde küçük bir turna
          const crane = k.mesh([...craneBodyParts(0xff7a9a, 0.12)], { flat: true });
          crane.position.set(0.25, 0.86, 0.2);
          const wg = craneWingGeometry(0.17, 0xffb0c4, 0xff7a9a);
          const wl = new THREE.Mesh(wg, kit.flatMat());
          const wr = new THREE.Mesh(wg, kit.flatMat());
          wr.rotation.y = Math.PI;
          wl.rotation.z = 0.35;
          wr.rotation.z = 0.35;
          crane.add(wl, wr);
          g.add(crane);
          return g;
        },
      },
      {
        id: 'origamiFox',
        name: 'Origami Tilki',
        build: (k) => {
          const O = 0xf07a2a;
          const O2 = 0xd8641a;
          const W = 0xfff4e8;
          const D = 0x3a2418;
          const R = 0xd8403a;
          const hi = Math.PI;
          return k.mesh(
            [
              // bacaklar (ters piramit) ve koyu patiler
              k.part(PYR4, O2, { p: [-0.14, 0.36, 0], r: [hi, hi / 4, 0], s: [0.22, 0.72, 0.22] }),
              k.part(PYR4, O2, { p: [0.14, 0.36, 0], r: [hi, hi / 4, 0], s: [0.22, 0.72, 0.22] }),
              k.part(k.PRIM.box, D, { p: [-0.14, 0.035, 0.05], s: [0.15, 0.07, 0.24] }),
              k.part(k.PRIM.box, D, { p: [0.14, 0.035, 0.05], s: [0.15, 0.07, 0.24] }),
              // gövde ve beyaz göğüs kırımı
              k.part(k.PRIM.octa, O, { p: [0, 0.98, 0], s: [0.62, 0.9, 0.48] }),
              k.part(k.PRIM.octa, W, { p: [0, 1.0, 0.215], s: [0.3, 0.5, 0.1] }),
              // kollar (omuzdan öne-aşağı) ve beyaz pati uçları
              lim(PYR4, O, [-0.17, 1.1, 0.03], [-0.38, 0.8, 0.14], 0.13, 0.13),
              lim(PYR4, O, [0.17, 1.1, 0.03], [0.38, 0.8, 0.14], 0.13, 0.13),
              k.part(k.PRIM.tetra, W, { p: [-0.385, 0.79, 0.15], s: 0.1 }),
              k.part(k.PRIM.tetra, W, { p: [0.385, 0.79, 0.15], s: 0.1 }),
              // baş: yüzeye oturan gözler, kırımlı kulaklar, yanak tüyleri
              k.part(k.PRIM.sphereLow, O, { p: [0, 1.52, 0.02], s: [0.46, 0.4, 0.42] }),
              k.part(PYR4, W, { p: [0, 1.47, 0.3], r: [Math.PI / 2, Math.PI / 4, 0], s: [0.24, 0.36, 0.2] }),
              k.part(k.PRIM.sphereLow, D, { p: [0, 1.46, 0.47], s: 0.07 }),
              k.part(k.PRIM.sphereLow, D, { p: [-0.09, 1.55, 0.2], s: 0.06 }),
              k.part(k.PRIM.sphereLow, D, { p: [0.09, 1.55, 0.2], s: 0.06 }),
              k.part(k.PRIM.tetra, W, { p: [-0.2, 1.46, 0.08], r: [0, 0, 1.2], s: [0.14, 0.18, 0.14] }),
              k.part(k.PRIM.tetra, W, { p: [0.2, 1.46, 0.08], r: [0, 0, -1.2], s: [0.14, 0.18, 0.14] }),
              k.part(PYR4, O, { p: [-0.15, 1.82, -0.02], r: [0, hi / 4, 0.18], s: [0.16, 0.36, 0.12] }),
              k.part(PYR4, O, { p: [0.15, 1.82, -0.02], r: [0, hi / 4, -0.18], s: [0.16, 0.36, 0.12] }),
              k.part(PYR4, 0xffd0b0, { p: [-0.152, 1.8, 0.035], r: [0, hi / 4, 0.18], s: [0.09, 0.24, 0.05] }),
              k.part(PYR4, 0xffd0b0, { p: [0.152, 1.8, 0.035], r: [0, hi / 4, -0.18], s: [0.09, 0.24, 0.05] }),
              // kırmızı kâğıt atkı ve ucu
              k.part(k.PRIM.torus, R, { p: [0, 1.36, 0.02], r: [Math.PI / 2, 0, 0], s: [0.3, 0.27, 0.55] }),
              lim(k.PRIM.box, R, [0.03, 1.335, 0.1], [0.06, 1.12, 0.13], 0.08, 0.015),
              // kıvrılan kuyruk: üç parça ve beyaz uç
              lim(k.PRIM.sphereLow, O, [0.02, 0.78, -0.1], [0.12, 0.9, -0.42], 0.3, 0.3),
              lim(k.PRIM.sphereLow, O2, [0.12, 0.9, -0.42], [0.3, 1.2, -0.6], 0.32, 0.32),
              lim(k.PRIM.sphereLow, W, [0.3, 1.2, -0.6], [0.42, 1.55, -0.58], 0.26, 0.26),
              lim(PYR4, W, [0.42, 1.55, -0.58], [0.46, 1.82, -0.55], 0.2, 0.2),
            ],
            { flat: true },
          );
        },
      },
      {
        id: 'paperRobot',
        name: 'Kâğıt Robot',
        build: (k) => {
          const g = new THREE.Group();
          const B = k.PRIM;
          const paper = 0xf4ead8;
          const blue = 0x7ab0e0;
          const dark = 0x2a3a5a;
          // yürürken sallanması için uzuv etiketi (taraf: parçanın x yönü)
          const tag = (fig) => (p) => (p.computeBoundingBox(), Object.assign(p.userData, { fig, side: p.boundingBox.min.x + p.boundingBox.max.x < 0 ? -1 : 1 }), p);
          const L = tag('leg');
          const A = tag('arm');
          g.add(
            k.mesh(
              [
                // bacaklar, ayaklar ve kalça
                L(k.part(B.box, blue, { p: [-0.15, 0.3, 0], s: [0.18, 0.5, 0.2] })),
                L(k.part(B.box, blue, { p: [0.15, 0.3, 0], s: [0.18, 0.5, 0.2] })),
                L(k.part(B.box, 0x5a8ac0, { p: [-0.15, 0.05, 0.04], s: [0.22, 0.1, 0.3] })),
                L(k.part(B.box, 0x5a8ac0, { p: [0.15, 0.05, 0.04], s: [0.22, 0.1, 0.3] })),
                k.part(B.box, 0xe8dcc4, { p: [0, 0.62, 0], s: [0.5, 0.14, 0.34] }),
                // gövde, göğüs paneli ve kırmızı kâğıt kalp
                k.part(B.box, paper, { p: [0, 1.0, 0], s: [0.58, 0.64, 0.38] }),
                k.part(B.box, dark, { p: [0, 1.1, 0.196], s: [0.38, 0.3, 0.012] }),
                k.part(B.box, 0xe85a4a, { p: [0, 1.02, 0.2], r: [0, 0, Math.PI / 4], s: [0.1, 0.1, 0.02] }),
                // omuzlarda katlanmış kırmızı kapaklar
                k.part(PYR4, 0xe85a4a, { p: [-0.33, 1.36, 0], r: [0, Math.PI / 4, 0], s: [0.22, 0.14, 0.22] }),
                k.part(PYR4, 0xe85a4a, { p: [0.33, 1.36, 0], r: [0, Math.PI / 4, 0], s: [0.22, 0.14, 0.22] }),
                // kollar: üst kol, dirsek, ön kol ve kıskaç
                A(lim(B.box, blue, [-0.38, 1.24, 0], [-0.4, 0.98, 0.02], 0.13, 0.13)),
                A(lim(B.box, blue, [0.38, 1.24, 0], [0.4, 0.98, 0.02], 0.13, 0.13)),
                A(k.part(B.octa, dark, { p: [-0.4, 0.97, 0.02], s: 0.15 })),
                A(k.part(B.octa, dark, { p: [0.4, 0.97, 0.02], s: 0.15 })),
                A(lim(B.box, blue, [-0.4, 0.97, 0.02], [-0.4, 0.72, 0.08], 0.12, 0.12)),
                A(lim(B.box, blue, [0.4, 0.97, 0.02], [0.4, 0.72, 0.08], 0.12, 0.12)),
                A(k.part(B.box, dark, { p: [-0.43, 0.64, 0.09], s: [0.04, 0.14, 0.07] })),
                A(k.part(B.box, dark, { p: [-0.37, 0.64, 0.09], s: [0.04, 0.14, 0.07] })),
                A(k.part(B.box, dark, { p: [0.43, 0.64, 0.09], s: [0.04, 0.14, 0.07] })),
                A(k.part(B.box, dark, { p: [0.37, 0.64, 0.09], s: [0.04, 0.14, 0.07] })),
                // boyun, baş, vizör, ızgara ağız, kulaklar
                k.part(B.cyl, dark, { p: [0, 1.335, 0], s: [0.14, 0.09, 0.14] }),
                k.part(B.box, paper, { p: [0, 1.56, 0], s: [0.5, 0.4, 0.4] }),
                k.part(B.box, dark, { p: [0, 1.57, 0.206], s: [0.4, 0.18, 0.012] }),
                k.part(B.box, dark, { p: [-0.05, 1.43, 0.206], s: [0.025, 0.06, 0.012] }),
                k.part(B.box, dark, { p: [0, 1.43, 0.206], s: [0.025, 0.06, 0.012] }),
                k.part(B.box, dark, { p: [0.05, 1.43, 0.206], s: [0.025, 0.06, 0.012] }),
                k.part(B.cyl, 0xe85a4a, { p: [-0.27, 1.56, 0], r: [0, 0, Math.PI / 2], s: [0.12, 0.04, 0.12] }),
                k.part(B.cyl, 0xe85a4a, { p: [0.27, 1.56, 0], r: [0, 0, Math.PI / 2], s: [0.12, 0.04, 0.12] }),
                // katlanmış çatı ve anten
                k.part(PYR4, 0xe8dcc4, { p: [0, 1.82, 0], r: [0, Math.PI / 4, 0], s: [0.4, 0.12, 0.4] }),
                k.part(B.cyl, 0x5a5a6a, { p: [0, 1.92, 0], s: [0.02, 0.16, 0.02] }),
                // sırtta kurma anahtarı
                k.part(B.cyl, 0xb8b8c0, { p: [0, 1.05, -0.225], r: [Math.PI / 2, 0, 0], s: [0.03, 0.07, 0.03] }),
                k.part(B.box, 0xe8c040, { p: [0, 1.05, -0.275], s: [0.2, 0.07, 0.02] }),
                k.part(B.box, 0xe8c040, { p: [0, 1.05, -0.275], s: [0.07, 0.2, 0.02] }),
              ],
              { flat: true },
            ),
          );
          g.add(
            k.glowMesh(
              [
                k.part(B.sphere, 0x7affff, { p: [-0.09, 1.57, 0.205], s: [0.08, 0.08, 0.03] }),
                k.part(B.sphere, 0x7affff, { p: [0.09, 1.57, 0.205], s: [0.08, 0.08, 0.03] }),
                k.part(B.sphere, 0x7affff, { p: [-0.1, 1.17, 0.2], s: [0.06, 0.06, 0.03] }),
                k.part(B.sphere, 0xffd070, { p: [0, 1.17, 0.2], s: [0.06, 0.06, 0.03] }),
                k.part(B.sphere, 0xff6a5a, { p: [0.1, 1.17, 0.2], s: [0.06, 0.06, 0.03] }),
                k.part(B.sphere, 0xffd070, { p: [0, 2.03, 0], s: 0.08 }),
              ],
              2.4,
            ),
          );
          return g;
        },
      },
    ];
  })();

  static obstacles = {
    // Sürgülü kâğıt kapı (shoji): paneller akordeon gibi açılıp ortada kapanır
    paperDoor: (k) => {
      const g = new THREE.Group();
      const frame = [
        k.part(k.PRIM.box, 0x5a3a2a, { p: [-1.3, 1.85, 0], s: [0.2, 3.7, 0.32] }),
        k.part(k.PRIM.box, 0x5a3a2a, { p: [1.3, 1.85, 0], s: [0.2, 3.7, 0.32] }),
        k.part(k.PRIM.box, 0x5a3a2a, { p: [0, 3.7, 0], s: [2.9, 0.26, 0.4] }),
        k.part(PRISM3, 0xe85a4a, { p: [0, 4.0, 0], r: [-Math.PI / 2, 0, Math.PI / 2], s: [0.9, 3.1, 0.7] }),
        k.part(k.PRIM.box, 0x3a2a1a, { p: [0, 0.05, 0], s: [2.8, 0.1, 0.36] }),
      ];
      g.add(k.mesh(frame, { flat: true }));
      const panel = (sign) => {
        const parts = [k.part(k.PRIM.box, 0xfff6e4, { p: [0.6, 1.8, 0], s: [1.2, 3.3, 0.04] })];
        for (const x of [0.03, 0.4, 0.8, 1.17]) parts.push(k.part(k.PRIM.box, 0x6a4a32, { p: [x, 1.8, 0.03], s: [0.05, 3.3, 0.05] }));
        for (let i = 0; i < 6; i++) parts.push(k.part(k.PRIM.box, 0x6a4a32, { p: [0.6, 0.2 + i * 0.64, 0.03], s: [1.2, 0.05, 0.05] }));
        parts.push(k.part(k.PRIM.cylLow, 0xe83a3a, { p: [0.9, 2.2, 0.06], r: [Math.PI / 2, 0, 0], s: [0.34, 0.02, 0.34] }));
        const m = k.mesh(parts, { flat: true });
        const pivot = new THREE.Group();
        pivot.position.x = sign * -1.2;
        pivot.add(m);
        pivot.scale.x = sign;
        g.add(pivot);
        return pivot;
      };
      const left = panel(1);
      const right = panel(-1);
      const lampOn = k.glowMesh([k.part(k.PRIM.sphereLow, 0xff3a2a, { p: [0, 3.2, 0.3], s: [0.4, 0.5, 0.4] })], 2.8);
      const lampOff = k.glowMesh([k.part(k.PRIM.sphereLow, 0xfff0c8, { p: [0, 3.2, 0.3], s: [0.4, 0.5, 0.4] })], 1.1);
      g.add(lampOn, lampOff);
      g.userData.animate = (st, t) => {
        const o = Math.max(0, Math.min(1, st.open ?? (st.active ? 1 : 0)));
        const w = 0.08 + 0.92 * o;
        left.scale.x = w;
        right.scale.x = -w;
        const warn = st.active && (st.locked || Math.sin(t * 10) > 0);
        lampOn.visible = warn;
        lampOff.visible = !warn;
      };
      return g;
    },
    // Katlanan duvar: rayın üzerinde yatan kâğıt duvar iki menteşeyle açılarak dikilir
    foldWall: (k) => {
      const g = new THREE.Group();
      const panelParts = (h, stripes) => {
        const parts = [
          k.part(k.PRIM.box, 0xfff6ea, { p: [-0.67, h / 2, 0], r: [0, 0.12, 0], s: [1.36, h, 0.06] }),
          k.part(k.PRIM.box, 0xeee4d6, { p: [0.67, h / 2, 0], r: [0, -0.12, 0], s: [1.36, h, 0.06] }),
        ];
        for (let i = 0; i < stripes; i++) {
          const y = 0.3 + i * (h / stripes);
          parts.push(k.part(k.PRIM.box, 0xe83a3a, { p: [-0.67, y, 0.1], r: [0, 0.12, 0.6], s: [0.22, 0.9, 0.02] }));
          parts.push(k.part(k.PRIM.box, 0xe83a3a, { p: [0.67, y, 0.1], r: [0, -0.12, -0.6], s: [0.22, 0.9, 0.02] }));
        }
        return parts;
      };
      const base = new THREE.Group();
      g.add(base);
      base.add(k.mesh(panelParts(1.6, 2), { flat: true }));
      const upper = new THREE.Group();
      upper.position.y = 1.6;
      base.add(upper);
      upper.add(k.mesh([...panelParts(1.5, 2), k.part(PYR4, 0xe83a3a, { p: [0, 1.6, 0], r: [0, Math.PI / 4, 0], s: [0.5, 0.3, 0.1] })], { flat: true }));
      g.add(k.mesh([k.part(k.PRIM.cyl, 0xc8963a, { p: [0, 0.08, 0], r: [0, 0, Math.PI / 2], s: [0.16, 2.8, 0.16] }), k.part(k.PRIM.box, 0x5a3a2a, { p: [-1.38, 0.4, 0], s: [0.12, 0.8, 0.12] }), k.part(k.PRIM.box, 0x5a3a2a, { p: [1.38, 0.4, 0], s: [0.12, 0.8, 0.12] })], { metal: true }));
      const warnOn = k.glowMesh([k.part(k.PRIM.sphereLow, 0xff3a2a, { p: [-1.38, 0.95, 0], s: 0.3 }), k.part(k.PRIM.sphereLow, 0xff3a2a, { p: [1.38, 0.95, 0], s: 0.3 })], 3);
      const warnOff = k.glowMesh([k.part(k.PRIM.sphereLow, 0xfff0c8, { p: [-1.38, 0.95, 0], s: 0.26 }), k.part(k.PRIM.sphereLow, 0xfff0c8, { p: [1.38, 0.95, 0], s: 0.26 })], 1.1);
      g.add(warnOn, warnOff);
      g.userData.animate = (st, t) => {
        const o = Math.max(0, Math.min(1, st.open ?? (st.active ? 1 : 0)));
        // kapalıyken (o=0) yere yatık ve üst panel alt panelin üstüne katlı
        base.rotation.x = -(1 - o) * (Math.PI / 2 - 0.04);
        upper.rotation.x = (1 - o) * Math.PI * 0.96;
        const warn = st.active && (st.locked || Math.sin(t * 10) > 0);
        warnOn.visible = warn;
        warnOff.visible = !warn;
      };
      return g;
    },
    // Dev kâğıt turna: şerit değiştirir, kanat çırpar (korkutulabilir)
    paperCrane: (k) => {
      const g = new THREE.Group();
      const bird = new THREE.Group();
      bird.position.y = 1.5;
      g.add(bird);
      bird.add(k.mesh(craneBodyParts(0xff6a7a, 1.45, 0xff8a9a), { flat: true }));
      const wingMat = kit.flatMat();
      const wg = craneWingGeometry(1.35, 0xffd0d8, 0xff8a9a);
      const wl = new THREE.Mesh(wg, wingMat);
      const wr = new THREE.Mesh(wg, wingMat);
      wl.position.set(0.12, 0.15, 0);
      wr.position.set(-0.12, 0.15, 0);
      wr.rotation.y = Math.PI;
      bird.add(wl, wr);
      const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.3, 20), new THREE.MeshBasicMaterial({ color: 0x3a2a3a, transparent: true, opacity: 0.25, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.06;
      g.add(shadow);
      g.userData.animate = (st, t) => {
        const sp = st.locked ? 9 : 5;
        const flap = Math.sin(t * sp) * 0.55;
        wl.rotation.z = flap;
        wr.rotation.z = flap;
        bird.position.y = 1.5 + Math.sin(t * sp * 0.5) * 0.18;
        bird.rotation.z = Math.sin(t * 1.3) * 0.08;
        shadow.scale.setScalar(1 - Math.sin(t * sp * 0.5) * 0.08);
      };
      return g;
    },
  };
}
