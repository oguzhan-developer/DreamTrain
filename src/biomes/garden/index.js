// 9.10 DEV BAHÇE — karınca gözünden, yağmur sonrası bir yaz ikindisi.
// Sahne Blender modelleriyle kurulur (tools/blender/bahce_bitki.py, bahce_esya.py → public/models/bahce_*.glb):
// rayın üstünde gündüzsefası sarmış dal kemeri, devrik saksı, sulama kabı, toprağa saplı kürek; papatya, lale, gelincik,
// karahindiba, çançiçeği, yonca, çim, mantar, çakıl, salyangoz; uzakta bahçe çiti, kır evi ve çiçek tarlası.
// Güneş hep karşıdan gelir: yaprak malzemesi ışığı içinden geçirir. Model yoksa (ör. testte) tür boş geometriyle kurulur.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';
import { modelGeo, shadeFar } from '../modelGeo.js';
import { groundHeight } from '../../world/Ground.js';
import { BIOMES } from '../../config/biomeConfig.js';

const TAU = Math.PI * 2;
const CFG = BIOMES.garden;
const FOG = CFG.palette.fogColor;
const SUN = new THREE.Vector3(...CFG.palette.sunDir).normalize();
/** Zeminin o noktadaki yüksekliği; d = ray boyunca mesafe (dünya z = -d). */
const gy = (x, d) => groundHeight(CFG.ground, x, -d);

// Blender paletiyle aynı adlar ve renkler (tools/blender/bahce_ortak.py PAL)
const COL = {
  // bitki
  cim: 0x8fc63f, sap: 0x7fb040, yaprak: 0x6fae3a, yonca: 0x6cb544, sarmasik: 0x5f9e3c,
  beyaz_tac: 0xfffaf0, sari_goz: 0xffc21f, lale_kirmizi: 0xf2402f, lale_pembe: 0xff8fb4, lale_sari: 0xffd23c,
  gelincik: 0xff4a22, sefa: 0x6f7cff, can: 0x9a86ff, tohum: 0xfff6e2, yonca_cicek: 0xffd9e6,
  siyah: 0x2a2230, dal: 0x8a6a4a, toprak: 0x8a6446,
  // mantar
  sapka: 0xe8402c, mantar_sap: 0xf7ecd6, benek: 0xfff8e8,
  // eşya
  pismis: 0xd9774a, pismis_ic: 0xa9583a, cinko: 0xa9c4c6, pirinc: 0xe0b252, celik: 0xc3ccd0,
  boya: 0x3f8f8a, ahsap: 0xc08a56, beyaz_boya: 0xf4efe2, tas: 0xb9b2a4, tas_sicak: 0xc9a888, kiremit: 0xc8603f,
  cam: 0xffdf9a,
  // canlı
  kabuk: 0xe0a05a, kabuk_acik: 0xf7dcae, salyangoz: 0xd8b98e, ugur: 0xf0341f, krem: 0xfff3d8,
  kanat: 0xffffff, ari_sari: 0xffc63a, ari_kanat: 0xeaf4ff,
  cig: 0xffffff,
};
/** cig: 1'in üstü → malzeme o yüzeyi su damlası gibi gölgeler. */
const mg = (name, o = {}) => modelGeo(name, COL, { mul: { cig: 2 }, ...o });

const v3 = (v) => `vec3(${v.x.toFixed(4)}, ${v.y.toFixed(4)}, ${v.z.toFixed(4)})`;
const rgb = (hex, k = 1) => { const c = new THREE.Color(hex).multiplyScalar(k); return v3({ x: c.r, y: c.g, z: c.b }); };

/**
 * Bahçe malzemesi: köşe rengi + karşıdan gelen güneşin yapraktan süzülen ışığı + sıcak kenar ışığı + çiy damlaları.
 * @param {{through?:number, fill?:number, rim?:number}} o through: ışık geçirgenliği (0 = katı cisim), fill: gölgede kendi
 *   renginden dolgu, rim: güneş yönündeki kenar parlaması
 */
function gardenMat(o = {}, { through = 0, fill = 0.12, rim = 0.35 } = {}) {
  const mat = kit.vcStandard({ roughness: 0.7, metalness: 0, ...o });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  float dew = step(1.001, max(max(vColor.r, vColor.g), vColor.b));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  vec3 gSun = normalize((viewMatrix * vec4(${v3(SUN)}, 0.0)).xyz);
  vec3 gUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  vec3 gEye = normalize(vViewPosition);
  float gBack = max(0.0, -dot(normal, gSun));
  float gInto = pow(max(0.0, -dot(gEye, gSun)), 5.0);
  vec3 gTint = diffuseColor.rgb * (0.45 + 0.75 * diffuseColor.rgb);
  totalEmissiveRadiance += gTint * ${rgb(CFG.palette.dirColor)} * (${through.toFixed(3)} * (0.22 + 0.78 * gBack + 0.55 * gInto)) + diffuseColor.rgb * ${fill.toFixed(3)};
  float gRim = pow(1.0 - abs(dot(normal, gEye)), 3.0) * max(0.0, dot(normal, normalize(gSun + gUp)) * 0.6 + 0.4);
  totalEmissiveRadiance += ${rgb(CFG.palette.dirColor)} * (diffuseColor.rgb * 0.7 + 0.3) * gRim * ${rim.toFixed(3)};`)
      .replace('#include <opaque_fragment>', `
  if (dew > 0.5) { // damla: üstü koyu, altı parlak (ışığı ters çevirir), kenarı göğü yansıtır, tepede pırıltı
    float dUp = dot(normal, gUp);
    float dv = abs(dot(normal, gEye));
    outgoingLight = mix(vec3(0.95, 1.0, 0.72), vec3(0.16, 0.34, 0.12), smoothstep(-0.75, 0.35, dUp));
    outgoingLight = mix(outgoingLight, vec3(0.92, 0.98, 1.0), pow(1.0 - dv, 2.5) * 0.8);
    outgoingLight += vec3(2.6, 2.4, 1.9) * smoothstep(0.955, 0.985, dot(normal, normalize(gEye + gSun * 0.5 + gUp * 0.9)));
  }
#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `garden:${through},${fill},${rim}`;
  return mat;
}
/** Tek katlı bitki yüzeyi. */
const leafMat = (through = 0.75) => gardenMat({ side: THREE.DoubleSide, roughness: 0.62 }, { through, fill: 0.16, rim: 0.12 });
const solidMat = (o) => gardenMat(o, { fill: 0.14, rim: 0.5 });

/** Mevcut eklentinin üstüne köşe hareketi ekler (kod `transformed`, `position`, `uTime`, `iPos` kullanır). */
function motion(mat, key, uTime, glsl) {
  const own = mat.onBeforeCompile;
  const ownKey = mat.customProgramCacheKey();
  mat.onBeforeCompile = (shader, renderer) => {
    own.call(mat, shader, renderer);
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n  float iId = float(gl_InstanceID);\n${glsl}`);
  };
  mat.customProgramCacheKey = () => `${ownKey}|${key}`;
  return mat;
}

/** Ön yüzü (+Z) raya ve gelen trene çeviren açı. */
const faceTrack = (x, jitter = 0) => (x > 0 ? -1 : 1) * (Math.PI / 2 - 0.55) + jitter;

// Büyük eşyalar: [x en az, x en çok, taban yarıçapı]
const BIG = { pot: [27, 40, 15], can: [28, 42, 15], trowel: [21, 34, 7], shrooms: [19, 30, 8] };
const LANDMARKS = ['arch', 'pot', 'shrooms', 'can', 'arch', 'trowel', 'pot', 'can', 'trowel', 'shrooms'];

export default class GardenBiome extends BiomeVisual {
  static id = 'garden';

  /** Chunk başına bir büyük nesne; art arda aynısı gelmez. Bitkiler bunun çevresine dizilir (bkz. spot). */
  landmark(c) {
    if (this._mark?.start === c.start) return this._mark;
    let what = c.rng.pick(LANDMARKS);
    if (what === this._mark?.what) what = LANDMARKS[(LANDMARKS.indexOf(what) + 1) % 4];
    const big = BIG[what];
    const x = big ? c.side() * c.rng.range(big[0], big[1]) : 0;
    this._mark = { start: c.start, what, x, d: c.start + c.len * c.rng.range(0.3, 0.7), rotY: big ? faceTrack(x, c.rng.range(-0.25, 0.25)) : 0, scale: big ? c.rng.range(0.94, 1.1) : 1 };
    this._busy = big ? [[x, this._mark.d, big[2]]] : [[-13, this._mark.d, 5], [13, this._mark.d, 5]];
    return this._mark;
  }

  /** Dolu yerlere girmeyen bir nokta bulur ve ayırır; yer yoksa null. r: taban yarıçapı, x en az koridor + r. */
  spot(c, xMin, xMax, r, tries = 7) {
    this.landmark(c);
    for (let i = 0; i < tries; i++) {
      const x = c.sideX(Math.max(xMin, 9 + r), xMax);
      const d = c.d();
      if (this._busy.some(([bx, bd, br]) => (bx - x) ** 2 + (bd - d) ** 2 < (br + r) ** 2)) continue;
      this._busy.push([x, d, r]);
      return { x, d, y: gy(x, d) };
    }
    return null;
  }

  buildProps() {
    // 1) Büyük nesneler (chunk başına bir)
    const mark = (name, model, material) =>
      this.addKind({ name, geometry: mg(model), material, perChunk: 1,
        place: (c) => {
          if (name === 'arch' && this._mark?.start === c.start) this._mark.start = NaN; // aynı parça yeniden dolduruluyor: baştan karar ver
          const m = this.landmark(c);
          if (m.what === name) c.add(m.x, name === 'arch' ? CFG.ground.y : gy(m.x, m.d), m.d, { rotY: m.rotY, scale: m.scale });
        } });
    mark('arch', 'bahce_kemer', leafMat(0.6));
    mark('pot', 'bahce_saksi', solidMat({ roughness: 0.85, side: THREE.DoubleSide }));
    mark('can', 'bahce_sulama', solidMat({ roughness: 0.4, metalness: 0.15, side: THREE.DoubleSide }));
    mark('trowel', 'bahce_kurek', solidMat({ roughness: 0.6, metalness: 0.1 }));
    mark('shrooms', 'bahce_mantar', solidMat({ roughness: 0.5, side: THREE.DoubleSide }));

    // 2) Bitkiler: r = taban yarıçapı (ölçek 1'de)
    const plants = (name, model, { n, x, r, s, sway = 0.12, through = 0.8, chance = 1, material = leafMat(through), tilt = 0.05 }) =>
      this.addKind({ name, geometry: mg(model), material, perChunk: n, sway,
        place: (c) => {
          for (let i = 0; i < n; i++) {
            if (!c.rng.chance(chance)) continue;
            const k = c.rng.range(s[0], s[1]);
            const p = this.spot(c, x[0], x[1], r * k);
            if (p) c.add(p.x, p.y, p.d, { rotY: c.rng.range(0, TAU), rotX: c.rng.range(-tilt, tilt), rotZ: c.rng.range(-tilt, tilt), scale: k });
          }
        } });
    plants('daisies', 'bahce_papatya', { n: 1, x: [16, 26], r: 4, s: [0.8, 1.1] });
    plants('tulips', 'bahce_lale', { n: 1, x: [15, 28], r: 4, s: [0.75, 1.05], through: 0.95 });
    plants('poppies', 'bahce_gelincik', { n: 1, x: [15, 26], r: 4, s: [0.8, 1.1], through: 1.05 });
    plants('dandelions', 'bahce_karahindiba', { n: 1, x: [15, 34], r: 3.5, s: [0.8, 1.15], chance: 0.65, through: 1.0 });
    plants('bells', 'bahce_cancicegi', { n: 1, x: [14, 24], r: 3.5, s: [0.8, 1.1], through: 0.95 });
    plants('clover', 'bahce_yonca', { n: 3, x: [11, 24], r: 3, s: [0.6, 1.0] });
    plants('pebbles', 'bahce_cakil', { n: 3, x: [11, 30], r: 2.6, s: [0.6, 1.3], sway: 0, tilt: 0, material: solidMat({ roughness: 0.8 }) });
    plants('snails', 'bahce_salyangoz', { n: 1, x: [12, 20], r: 3.5, s: [0.8, 1.1], sway: 0, tilt: 0, chance: 0.4, material: solidMat({ roughness: 0.35 }) });
    plants('grass', 'bahce_cim', { n: 20, x: [10, 34], r: 1.0, s: [0.5, 1.3], sway: 0.25 });
    // Uzak kopyalar: az bölmeli modeller
    plants('daisiesFar', 'bahce_papatya_uzak', { n: 4, x: [32, 95], r: 3, s: [0.9, 1.5] });
    plants('tulipsFar', 'bahce_lale_uzak', { n: 3, x: [32, 90], r: 3, s: [0.9, 1.5], through: 0.95 });
    plants('poppiesFar', 'bahce_gelincik_uzak', { n: 3, x: [32, 90], r: 3, s: [0.9, 1.6], through: 1.05 });
    plants('cloverFar', 'bahce_yonca_uzak', { n: 5, x: [26, 60], r: 2.5, s: [0.9, 1.5] });
    plants('grassFar', 'bahce_cim_uzak', { n: 80, x: [24, 125], r: 0.6, s: [1.0, 2.6], sway: 0.25 });
  }

  buildFar() {
    const basic = () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
    const light = { base: 0.62, sun: [0.5, 0.7, -0.35] };
    const put = (model, mix, x, z, rot, s, o) => {
      const m = new THREE.Mesh(shadeFar(mg(model), FOG, mix, light), basic());
      m.position.set(x, CFG.ground.y - 1, z);
      m.rotation.y = rot;
      if (Array.isArray(s)) m.scale.set(...s); else m.scale.setScalar(s);
      this.addFar(m, o);
    };
    // Kır evi ve ağaçlar: göğün önünde en solgun katman
    put('bahce_ev', 0.6, -250, -860, 0.25, 1, { parallax: 0.004, zMin: -960, zMax: -700 });
    // Bahçe çiti: gökdelen boyunda, iki kanat
    put('bahce_cit', 0.46, -330, -640, 0.35, 1, { parallax: 0.01, zMin: -800, zMax: -520 });
    put('bahce_cit', 0.5, 340, -700, -0.35, [-1, 1, 1], { parallax: 0.01, zMin: -860, zMax: -560 });
    // Dev çiçek tarlası
    put('bahce_tarla', 0.30, -240, -430, 0.3, 1, { parallax: 0.03, zMin: -620, zMax: -330 });
    put('bahce_tarla', 0.38, 250, -540, -0.3, [-1, 1.15, 1], { parallax: 0.03, zMin: -680, zMax: -380 });
  }

  buildLife() {
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler(0, 0, 0, 'YXZ');
    this._s = new THREE.Vector3(1, 1, 1);
    this._v = new THREE.Vector3();
    const inst = (geo, mat, n) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.frustumCulled = false;
      this.life.add(m);
      return m;
    };
    // Kelebekler: kanat çırpışı gölgelendiricide (|x| ile), renk örnek başına
    this.bN = 34;
    this.fly = inst(mg('bahce_kelebek'), motion(leafMat(0.9), 'flap', this.uTime, `
  float fa = sin(uTime * (9.0 + mod(iId, 4.0)) + iId * 1.7) * 0.75 + 0.35;
  float fx = abs(position.x);
  transformed.x = sign(position.x) * fx * cos(fa);
  transformed.y += fx * sin(fa);`), this.bN);
    const cols = [0xff9a2e, 0x7fb4ff, 0xffe45c, 0xff7fae, 0xfff6e6, 0xb48cff];
    const c = new THREE.Color();
    for (let i = 0; i < this.bN; i++) this.fly.setColorAt(i, c.set(cols[i % cols.length]));
    this.bugs = Array.from({ length: this.bN }, (_, i) => ({ p: new THREE.Vector3((i % 2 ? 1 : -1) * (10 + Math.random() * 34), 4 + Math.random() * 13, -Math.random() * 300), ph: Math.random() * 6, s: 0.55 + Math.random() * 0.6 }));
    // Arılar: çiçekten çiçeğe
    this.beeN = 12;
    this.bees = inst(mg('bahce_ari'), motion(gardenMat({ side: THREE.DoubleSide, roughness: 0.6 }, { through: 0.35, fill: 0.2, rim: 0.4 }), 'buzz', this.uTime, `
  float bw = smoothstep(0.30, 1.1, abs(position.x)) * step(0.28, position.y);
  transformed.y += sin(uTime * 70.0 + iId) * 0.45 * bw;`), this.beeN);
    this.beeData = Array.from({ length: this.beeN }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (13 + Math.random() * 16), y: 7 + Math.random() * 8, z: -20 - i * 24, ph: i * 1.7 }));
  }

  _put(mesh, i, x, y, z, rx, ry, rz, s) {
    this._e.set(rx, ry, rz);
    this._m.compose(this._v.set(x, y, z), this._q.setFromEuler(this._e), this._s.setScalar(s));
    mesh.setMatrixAt(i, this._m);
  }

  _drawButterflies(list, t) {
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      this._put(this.fly, i, b.p.x, b.p.y, b.p.z, -0.35 + Math.sin(t * 1.3 + b.ph) * 0.2, b.yaw ?? b.ph + Math.sin(t * 0.7 + b.ph) * 0.9, Math.sin(t * 1.1 + b.ph) * 0.25, b.s);
    }
    this.fly.instanceMatrix.needsUpdate = true;
  }

  updateLife(dt, t, view) {
    const camZ = view.camera.position.z;
    for (const b of this.bugs) {
      b.p.x += Math.sin(t * 0.9 + b.ph) * 2 * dt;
      b.p.y += Math.cos(t * 1.3 + b.ph) * 1.2 * dt;
      if (Math.abs(b.p.x) < 9) b.p.x += Math.sign(b.p.x || 1) * 6 * dt;
      if (b.p.z > camZ + 10) b.p.set((Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 40), 4 + Math.random() * 13, camZ - 150 - Math.random() * 200);
    }
    this._drawButterflies(this.bugs, t);
    for (let i = 0; i < this.beeN; i++) {
      const b = this.beeData[i];
      if (b.z > camZ + 14) {
        b.z = camZ - 180 - Math.random() * 110;
        b.x = (Math.random() < 0.5 ? -1 : 1) * (13 + Math.random() * 18);
        b.y = 7 + Math.random() * 8;
      }
      // sekiz çizerek dolanır, ara ara havada asılı kalır; gidiş yönüne bakar
      const a = t * 0.8 + b.ph + Math.sin(t * 0.5 + b.ph) * 0.8;
      const dx = Math.cos(a) * 3.2;
      const dz = Math.cos(a * 2) * 3;
      this._put(this.bees, i, b.x + Math.sin(a) * 3.2, b.y + Math.sin(t * 1.9 + b.ph) * 0.5, b.z + Math.sin(a * 2) * 1.5, 0.12, Math.atan2(dx, dz), -Math.sin(a) * 0.2, 0.9);
    }
    this.bees.instanceMatrix.needsUpdate = true;
  }

  /** Dev kelebek bulutu trenin üzerinden geçer. */
  createSpectacle(view) {
    const self = this;
    const swarm = Array.from({ length: this.bN }, (_, i) => ({ p: new THREE.Vector3(), ph: i * 0.7, a: Math.random() * TAU, r: 4 + Math.random() * 12, yaw: 0, s: 0.7 + Math.random() * 0.6 }));
    let t = 0;
    const saved = this.bugs;
    this.bugs = [];
    view.bus?.emit('sfx', { id: 'sparkle' });
    return {
      update(dt) {
        t += dt;
        const cz = view.camera.position.z;
        const cx = -44 + t * 7.4;
        for (const s of swarm) {
          s.a += dt * 1.1;
          s.p.set(cx + Math.cos(s.a) * s.r, 12.5 + Math.sin(s.a * 1.7 + s.ph) * 3, cz - 46 + Math.sin(s.a) * s.r);
          s.yaw = -s.a + Math.sin(t * 2 + s.ph) * 0.3 + Math.PI;
        }
        self._drawButterflies(swarm, t);
        if (view.particles && Math.random() < 0.4) view.particles.glow.emit({ x: cx, y: 12, z: cz - 46, count: 3, speed: 3, color: 0xffd36b, color2: 0xff9ac0, life: 1.2, size: 0.4 });
        return t < 12;
      },
      dispose() { self.bugs = saved; },
    };
  }

  static passengers = [
    {
      id: 'gnome',
      name: 'Bahçe Cücesi',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const PI = Math.PI;
        const S = 0.75; // cüce boyu
        const W = 1.2; // tıknaz gövde
        const RED = 0xe83a3a;
        const WHITE = 0xf4f4f8;
        const pp = k.personParts({ body: 0x3a6ad8, legs: 0x6a4a2a, skin: 0xf2c9a0, scale: S, wide: W, shoes: 0x3a2418 });
        const ctr = (g) => (g.computeBoundingBox(), g.boundingBox.getCenter(new THREE.Vector3()));
        const dome = new THREE.SphereGeometry(0.5, 18, 10, 0, PI * 2, 0, PI * 0.56);
        const beltGeo = new THREE.TorusGeometry(0.5, 0.05, 6, 28);
        // kişi ölçeğine göre yerleştirilen parça: konum ve boyutlar S ile çarpılır
        const q = (geo, col, p, s, r = [0, 0, 0]) => pt(geo, col, { p: p.map((v) => v * S), r, s: Array.isArray(s) ? s.map((v) => v * S) : s * S });
        const parts = [
          ...pp,
          // kırmızı sivri külah: başa oturan kubbe ve geriye yatık koni
          q(dome, RED, [0, 1.56, -0.01], 0.47, [-0.5, 0, 0]),
          q(P.cone, RED, [0, 2.008, -0.254], [0.34, 0.72, 0.34], [-0.5, 0, 0]),
          // sivri kulaklar, iri burun
          ...[-1, 1].map((x) => q(P.cone, 0xf2c9a0, [x * 0.26, 1.5, 0], [0.07, 0.15, 0.05], [0, 0, -x * 1.2])),
          q(P.sphere, 0xf09a8a, [0, 1.535, 0.21], 0.075),
          // gür sakal: çene, göğse inen sivri uç ve favoriler
          q(P.sphere, WHITE, [0, 1.42, 0.115], [0.3, 0.14, 0.2]),
          q(P.cone, WHITE, [0, 1.2, 0.14], [0.3, 0.52, 0.12], [PI, 0, 0]),
          ...[-1, 1].map((x) => q(P.sphere, WHITE, [x * 0.19, 1.5, 0.02], [0.07, 0.13, 0.1])),
          // kemer ve tokası
          q(beltGeo, 0x3a2418, [0, 0.74, 0], [0.47 * W, 0.34, 0.5], [PI / 2, 0, 0]),
          q(P.box, 0xd9a441, [0, 0.74, 0.18], [0.075, 0.06, 0.02]),
        ];
        for (const x of [-1, 1]) {
          parts.push(
            // askılar ve kopçaları, yan cepler
            q(P.box, RED, [x * 0.14, 0.99, 0.15], [0.05, 0.5, 0.014]),
            q(P.box, 0xd9a441, [x * 0.14, 0.77, 0.157], [0.05, 0.04, 0.02]),
            q(P.box, 0x2a54b8, [x * 0.215, 0.9, 0.12], [0.1, 0.09, 0.02], [0, x * 0.4, 0]),
            // paçalar kıvrık, eldivenler
            q(P.torus, 0x8a6a42, [x * 0.13, 0.27, 0], [0.21, 0.21, 0.6], [PI / 2, 0, 0]),
            pt(P.sphere, 0x6a3a2a, { p: ctr(pp[x < 0 ? 6 : 7]).toArray(), s: [0.15 * S, 0.16 * S, 0.15 * S] }),
          );
        }
        return k.mesh(parts);
      },
    },
    {
      id: 'ladybug',
      name: 'Uğur Böceği',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const PI = Math.PI;
        const RED = 0xe83a3a;
        const SHELL = 0xc82a2a;
        const BLK = 0x1a1a1a;
        const parts = [
          // siyah kafa, boyun ve eller; yüz elle çizilir
          ...k.personParts({ body: RED, legs: BLK, skin: BLK, head: BLK, shoes: 0xc82a2a }),
          // yakalık, kemer, fermuar, göğüs benekleri
          pt(P.torus, BLK, { p: [0, 1.34, 0], r: [PI / 2, 0, 0], s: [0.34, 0.28, 0.55] }),
          pt(new THREE.TorusGeometry(0.5, 0.05, 6, 28), BLK, { p: [0, 0.74, 0], r: [PI / 2, 0, 0], s: [0.47, 0.34, 0.5] }),
          pt(P.box, 0xffd23a, { p: [0, 0.74, 0.18], s: [0.06, 0.045, 0.015] }),
          pt(P.box, BLK, { p: [0, 1.0, 0.172], s: [0.018, 0.6, 0.012] }),
          // sırtta iki kabuk kanat, orta dikiş ve benekler
          pt(P.box, BLK, { p: [0, 1.03, -0.175], s: [0.014, 0.52, 0.024] }),
          // gülümseme ve yanaklar
          pt(new THREE.TorusGeometry(0.03, 0.007, 5, 10, PI), 0xffc0c0, { p: [0, 1.497, 0.188], r: [-0.25, 0, PI] }),
        ];
        for (const x of [-1, 1]) {
          parts.push(
            pt(P.sphere, 0xffffff, { p: [x * 0.08, 1.585, 0.178], s: [0.09, 0.1, 0.05] }), // iri beyaz gözler
            pt(P.sphere, BLK, { p: [x * 0.082, 1.585, 0.2], s: [0.045, 0.055, 0.03] }),
            pt(P.sphere, 0xffffff, { p: [x * 0.088, 1.6, 0.213], s: 0.014 }),
            pt(P.sphere, 0xff7a8a, { p: [x * 0.118, 1.515, 0.155], s: [0.06, 0.035, 0.03] }),
            pt(P.sphere, SHELL, { p: [x * 0.1, 1.03, -0.13], s: [0.2, 0.5, 0.12] }), // kabuk kanat
            pt(P.sphere, BLK, { p: [x * 0.13, 0.92, 0.142], s: [0.1, 0.1, 0.03] }), // önde benekler
            // anten: kafa tepesinden geriye ve dışa, ucunda top
            pt(P.cyl, BLK, { p: [x * 0.12, 1.88, -0.05], r: [-0.2, 0, -x * 0.35], s: [0.025, 0.3, 0.025] }),
            pt(P.sphere, RED, { p: [x * 0.172, 2.025, -0.082], s: 0.075 }),
          );
        }
        // kabuk benekleri (arkada)
        for (const [x, y] of [[-0.1, 1.15], [-0.1, 0.9], [0.1, 1.0], [0.1, 1.22]]) parts.push(pt(P.sphere, BLK, { p: [x, y, -0.185], s: [0.08, 0.08, 0.03] }));
        return k.mesh(parts);
      },
    },
    {
      id: 'petalGuard',
      name: 'Çiçek Koruyucusu',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const PI = Math.PI;
        const LEAF = 0x8ad04a;
        const pp = k.personParts({ body: 0x4f9a3a, legs: 0x3a6a2a, skin: 0xf2c9a0, shoes: 0x4a3a22 });
        const ctr = (g) => (g.computeBoundingBox(), g.boundingBox.getCenter(new THREE.Vector3()));
        const hand = ctr(pp[7]); // sağ el: çiçek asası burada tutulur (elin önünde, kola değmeden)
        const sx = hand.x;
        const sz = hand.z + 0.085;
        const parts = [
          ...pp,
          // yaprak göğüslük, yaka ve sarmaşık kemer
          ...[-1, 1].map((x) => pt(P.sphere, LEAF, { p: [x * 0.09, 1.12, 0.152], r: [0, x * 0.25, x * 0.25], s: [0.17, 0.34, 0.05] })),
          pt(P.box, 0x3a7a1a, { p: [0, 1.12, 0.172], s: [0.014, 0.4, 0.01] }),
          pt(P.torus, LEAF, { p: [0, 1.335, 0], r: [PI / 2, 0, 0], s: [0.36, 0.3, 0.7] }),
          pt(new THREE.TorusGeometry(0.5, 0.05, 6, 28), 0x6a4a2a, { p: [0, 0.74, 0], r: [PI / 2, 0, 0], s: [0.47, 0.34, 0.5] }),
          pt(P.sphere, LEAF, { p: [0, 0.74, 0.19], r: [0, 0, 0.8], s: [0.1, 0.06, 0.03] }),
          // sırtta yaprak pelerin: ince paneller
          ...[-0.15, 0, 0.15].map((x, i) => pt(P.sphere, i === 1 ? 0x6ab83a : LEAF, { p: [x, 1.0, -0.19 + Math.abs(x) * 0.2], r: [0.12, 0, x * 1.5], s: [0.2, 0.62, 0.04] })),
          // çiçek tacı: sarı merkez kubbe ve etrafında pembe taç yapraklar
          pt(new THREE.SphereGeometry(0.5, 18, 10, 0, PI * 2, 0, PI * 0.56), 0xffd24a, { p: [0, 1.555, -0.01], r: [-0.5, 0, 0], s: 0.45 }),
        ];
        const up = new THREE.Vector3(0, 1, 0);
        const d = new THREE.Vector3();
        const qt = new THREE.Quaternion();
        const e = new THREE.Euler();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * PI * 2;
          d.set(Math.cos(a) * 0.84, 0.54, Math.sin(a) * 0.84);
          e.setFromQuaternion(qt.setFromUnitVectors(up, d));
          parts.push(pt(P.sphere, i % 2 ? 0xff9ad8 : 0xffc8ec, { p: [Math.cos(a) * 0.17 + d.x * 0.12, 1.7 + d.y * 0.12, Math.sin(a) * 0.17 + d.z * 0.12], r: [e.x, e.y, e.z], s: [0.14, 0.26, 0.045] }));
        }
        // çiçek asası: sap, iki yaprak, yüzü öne dönük çiçek
        parts.push(
          pt(P.cyl, 0x3a8a2a, { p: [sx, 1.28, sz], s: [0.035, 1.16, 0.035] }),
          pt(P.sphere, LEAF, { p: [sx + 0.05, 1.45, sz], r: [0, 0, -0.9], s: [0.14, 0.04, 0.07] }),
          pt(P.sphere, LEAF, { p: [sx - 0.05, 1.2, sz], r: [0, 0, 0.9], s: [0.14, 0.04, 0.07] }),
          pt(P.sphere, 0xffd24a, { p: [sx, 1.92, sz], s: [0.08, 0.08, 0.05] }),
        );
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * PI * 2;
          parts.push(pt(P.sphere, i % 2 ? 0xff7ab8 : 0xff9ad8, { p: [sx + Math.cos(a) * 0.065, 1.92 + Math.sin(a) * 0.065, sz - 0.005], r: [0, 0, a - PI / 2], s: [0.06, 0.11, 0.03] }));
        }
        return k.mesh(parts);
      },
    },
  ];

  static obstacles = {
    flowerTunnel: (k) => {
      const g = new THREE.Group();
      const petals = [];
      for (let i = 0; i < 6; i++) {
        const p = k.mesh([k.part(k.PRIM.sphereLow, i % 2 ? 0xff5a9a : 0xff8ab8, { p: [0, 1.8, 0], s: [1.1, 3.6, 0.3] })]);
        p.position.x = (i < 3 ? -1 : 1) * 1.6;
        p.position.z = (i % 3 - 1) * 0.5;
        g.add(p);
        petals.push(p);
      }
      const warn = k.glowMesh([k.part(k.PRIM.sphere, 0xffe14a, { p: [0, 3.8, 0], s: 0.5 })], 3);
      g.add(warn);
      g.userData.animate = (st, t) => {
        const o = st.open;
        petals.forEach((p, i) => (p.rotation.z = (i < 3 ? -1 : 1) * (0.1 + (1 - o) * 1.1)));
        warn.visible = st.locked && st.active ? true : Math.sin(t * 9) > 0;
      };
      return g;
    },
    giantLeaf: (k) => {
      const g = new THREE.Group();
      g.add(k.mesh([k.part(k.PRIM.sphereLow, 0x4f9a2a, { p: [0, 0.6, 0], r: [0, 0.3, 0.15], s: [3.2, 0.5, 2.2] }), k.part(k.PRIM.box, 0x3a7a1a, { p: [0, 0.9, 0], r: [0, 0.3, 0.15], s: [2.8, 0.1, 0.12] }), k.part(k.PRIM.sphereLow, 0x6ab83a, { p: [0.3, 1.4, 0.2], r: [0.3, 0, -0.3], s: [2.2, 0.4, 1.6] })], { flat: true }));
      g.add(k.glowMesh([k.part(k.PRIM.sphere, 0xaef4ff, { p: [0.6, 1.8, 0.4], s: 0.25 })], 2));
      return g;
    },
    insectSwarm: (k) => {
      const g = new THREE.Group();
      const bees = [];
      for (let i = 0; i < 9; i++) {
        const b = k.mesh([k.part(k.PRIM.sphere, 0xffc83a, { s: [0.45, 0.4, 0.6] }), k.part(k.PRIM.box, 0x1a1a1a, { s: [0.47, 0.42, 0.12] }), k.part(k.PRIM.sphere, 0xe8f4ff, { p: [0, 0.3, 0], s: [0.6, 0.08, 0.3] })]);
        g.add(b);
        bees.push(b);
      }
      g.userData.animate = (st, t) => {
        bees.forEach((b, i) => b.position.set(Math.cos(t * 3 + i) * 1.1, 1.4 + Math.sin(t * 4 + i * 2) * 0.8 + (i % 3) * 0.4, Math.sin(t * 3 + i) * 0.8));
      };
      return g;
    },
  };
}
