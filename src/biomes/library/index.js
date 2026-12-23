// 9.8 UÇAN KÜTÜPHANE — tavanı gökyüzüne açılan sonsuz bir barok kütüphane salonu.
// Sahne Blender modelleriyle kurulur (tools/blender/kutup_*.py → public/models/kutup_*.glb): 15 m'lik duvar modülleri
// (kitaplık, saatli ve merdivenli kitaplık, perdeli pencere, geçit), ray üstü kaburga kemerler, yıldız resimli tonoz, avizeler,
// yan salonda büyük yapılar (kitap kulesi, gök küresi, anıt saat), okuma masaları; uzakta kat kat galeriler ve uçan adalar.
// "Zaman durdu": bütün saatler 10.08'i gösterir, toz havada asılıdır; yalnız kitaplar kanat çırpar.
// Model yoksa (ör. testte) tür boş geometriyle kurulur.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';
import { glowVC, modelGeo, shadeFar } from '../modelGeo.js';
import { modelGeometries } from '../../core/AssetManager.js';
import { groundHeight } from '../../world/Ground.js';
import { BIOMES } from '../../config/biomeConfig.js';

const PI = Math.PI;
const TAU = PI * 2;
const GROUND = BIOMES.library.ground;
const GY = GROUND.y; // salon zemini; modellerde z = 0

// Yolcu ve engel görsellerinin renkleri
const SPINES = [0x8a2424, 0x24447a, 0x24684a, 0x7a5424, 0x5a2a6e, 0xb8862e, 0x9a4626, 0x34345a, 0xa8364a, 0x3e7272, 0x6a6a2a, 0x2e2a2a];
const WOOD = 0x5a3418;
const WOOD_D = 0x3a200e;
const WOOD_L = 0x7a4a24;
const GOLD = 0xd8b04a;
const PAPER = 0xf4e8c8;
const FLAME = 0xffc060;

// Blender paletiyle aynı adlar (tools/blender/kutup_ortak.py PAL)
const COL = {
  ceviz: 0x7a4a2a, ceviz_koyu: 0x3b2417, mese: 0xa8764a, yaldiz: 0xd6a64c, tas: 0xd8c8a8, mermer: 0x2f5a4c, mermer_koyu: 0x2b2a30,
  demir: 0x2c2f36, lacivert: 0x22305e, kadife: 0x7a2230, yesil: 0x24503f, kagit: 0xefe3c4, kitap: 0xffffff, kapak: 0xffffff,
  cam: 0xffd79a, alev: 0xffb95e, abajur: 0x2fb870, yildiz: 0xffdf9a,
};
/** Işıyan yuvaların parlaklığı (1'in üstü → glowVC'de ışıma). */
const GLOW = { cam: 1.75, alev: 4.2, abajur: 1.35, yildiz: 1.7 };
const COVERS = [0x9a3a34, 0x2f5a86, 0x2f7258, 0xc08a3a, 0x6a3f78, 0xa8536a, 0x3f8080, 0xd8c08a, 0xa8623c]; // uçan kitap ciltleri
const FOG = BIOMES.library.palette.fogColor;
const mg = (name, o = {}) => modelGeo(name, COL, { mul: GLOW, ...o });

/** Salon malzemesi: gölgede kendi renginden dolgu (kenar parlaması yok: sıyırarak görülen raf panoları ağarır). */
const hallMat = (opts = {}, fill = 0.24) => glowVC(kit.vcStandard({ roughness: 0.58, metalness: 0, ...opts }), { fill });

const BAY = 15; // duvar modülü genişliği; chunk = 6 modül, kemerler iki modülde bir
const WALL = 13; // duvar ön yüzünün |x|'i
const NEAR_AHEAD = 78; // bu aralıktaki modüller ayrıntılı, ötesi sade modelle çizilir
const NEAR_BACK = 48;
const faceTrack = (x) => (x > 0 ? -PI / 2 : PI / 2); // ön yüz (+Z) raya bakar

// Duvar dizilimleri: A kitaplık, B saatli/merdivenli kitaplık, P pencere, G geçit, - boşluk (yan salon görünür)
const CLOSED = ['APBAPA', 'PABPAB', 'BPAPAP', 'APAGBP', 'GAPBPA'];
const OPEN = ['AG--GB', 'PB--AG', 'GA--BP', 'BG--GA'];
const LANDMARKS = ['kule', 'kure', 'saat'];

/** Mevcut eklentinin üstüne köşe hareketi ekler (`transformed`, `position`, `objectNormal` kullanılabilir). */
function motion(mat, key, uTime, glsl) {
  const own = Object.hasOwn(mat, 'onBeforeCompile') ? mat.onBeforeCompile : null;
  const ownKey = own ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (shader, renderer) => {
    own?.call(mat, shader, renderer);
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n  float iId = float(gl_InstanceID);\n${glsl}`);
  };
  mat.customProgramCacheKey = () => `${ownKey}|${key}`;
  return mat;
}

/** Kanat çırpan kitap: kapaklar sırtın (x = 0) iki yanında açılıp kapanır, sayfalar gecikmeyle kıvrılır. */
const FLAP = `
  float fw = abs(position.x);
  float fa = 0.35 + sin(uTime * (6.5 + fract(iId * 0.37) * 2.5) + iId * 1.7 - fw * 1.3) * 0.62;
  transformed.x = sign(position.x) * (fw * cos(fa) - position.y * sin(fa));
  transformed.y = fw * sin(fa) + position.y * cos(fa);`;

/** Uçan kitap sürüsü: kapak (örnek rengi) ve sayfa olmak üzere iki InstancedMesh. */
function bookFlock(n, uTime, emissive = 0) {
  const geos = modelGeometries('kutup_kitap') || {};
  const geo = (slot) => (geos[slot] ? kit.merge([kit.part(geos[slot], COL[slot], {})]) : new THREE.BufferGeometry());
  const mat = (key) => motion(kit.vcStandard({ roughness: 0.6, side: THREE.DoubleSide, emissive: 0x6a4a20, emissiveIntensity: emissive }), `lib:${key}`, uTime, FLAP);
  const meshes = [new THREE.InstancedMesh(geo('kapak'), mat('kapak'), n), new THREE.InstancedMesh(geo('kagit'), mat('kagit'), n)];
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) meshes[0].setColorAt(i, c.set(COVERS[(i * 5) % COVERS.length]));
  for (const m of meshes) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  return meshes;
}

/** Y ekseni etrafında döndürülmüş ofset (bileşik parçaları birlikte çevirmek için). */
function rotOff(x, z, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x * c + z * s, -x * s + z * c];
}

/** Dev kitap parçaları: kapak, sayfa bloğu, sırt ve altın şerit. */
function bookParts(k, { w, h, d, color, at = [0, 0, 0], rotY = 0 }) {
  const out = [];
  const add = (geo, col, ox, oy, oz, s) => {
    const [rx, rz] = rotOff(ox, oz, rotY);
    out.push(k.part(geo, col, { p: [at[0] + rx, at[1] + oy, at[2] + rz], r: [0, rotY, 0], s }));
  };
  const board = h * 0.14;
  add(k.PRIM.box, color, 0, board / 2, 0, [w, board, d]);
  add(k.PRIM.box, color, 0, h - board / 2, 0, [w, board, d]);
  add(k.PRIM.box, PAPER, 0.04, h / 2, 0, [w - 0.16, h - board * 2 + 0.02, d - 0.1]);
  add(k.PRIM.box, color, -w / 2 + 0.05, h / 2, 0, [0.12, h, d + 0.02]);
  add(k.PRIM.box, GOLD, -w / 2 + 0.02, h / 2, 0, [0.08, h * 0.18, d + 0.05]);
  return out;
}

/** Sahibi olunan materyal/geometrileri serbest bırak (gösteri temizliği). */
function disposeOwned(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
}

/** Uzak silüetin eteği sisin içinde erir: y0'da tam sis rengi, y1'de hiç. */
function mist(geo, y0, y1) {
  const { position: p, color: c } = geo.attributes;
  if (!c) return geo;
  const f = new THREE.Color(FOG);
  for (let i = 0; i < c.count; i++) {
    const k = THREE.MathUtils.smoothstep(p.getY(i), y0, y1);
    c.setXYZ(i, f.r + (c.getX(i) - f.r) * k, f.g + (c.getY(i) - f.g) * k, f.b + (c.getZ(i) - f.b) * k);
  }
  return geo;
}

// ------------------------------------------------------------------ pencere huzmesi
const SUN = new THREE.Vector3(...BIOMES.library.palette.sunDir).normalize();

/**
 * Sağ duvardaki pencereden giren ışık: pencere bölmelerinden güneşin tersine uzanan yumuşak kenarlı şeritler ve zemindeki
 * bölme bölme ışık lekesi. Orijin pencerenin zemindeki orta noktası. aK: parlaklık, aE: şerit eni (0..1; -1 = zemin lekesi).
 */
function shaftGeo() {
  const pos = [];
  const k = [];
  const e = [];
  const quad = (a, b, c, d, ka, kb, flat) => { // a-b pencere kenarı, d-c uzak kenar
    for (const [p, kk, ee] of [[a, ka, 0], [b, ka, 1], [c, kb, 1], [a, ka, 0], [c, kb, 1], [d, kb, 0]]) {
      pos.push(...p);
      k.push(kk);
      e.push(flat ? -1 : ee);
    }
  };
  const at = (y, z, len) => [0.9 - SUN.x * len, y - SUN.y * len, z - SUN.z * len];
  const strip = (y0, z0, y1, z1, g) => {
    const L = 17;
    const N = 4;
    for (let i = 0; i < N; i++) {
      const u = i / N;
      const v = (i + 1) / N;
      quad(at(y0, z0, L * u), at(y1, z1, L * u), at(y1, z1, L * v), at(y0, z0, L * v), g * (1 - u) ** 1.5, g * (1 - v) ** 1.5);
    }
  };
  for (const z of [-1.8, 0, 1.8]) strip(1.9, z, z ? 12.4 : 13.3, z, 1);
  for (const y of [3, 6, 9.4, 11.8]) strip(y, -2.6, y, 2.6, 0.8);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 9; j++) {
      const h = 2.9 + j * 1.15;
      if (h > 6.4 && h < 9) continue; // asma katın gölgesi
      const z = -1.8 + i * 1.8;
      const pt = (hh, zz) => {
        const x = 0.9 - (SUN.x / SUN.y) * hh;
        return [x, groundHeight(GROUND, WALL + x, 0) - GY + 0.1, zz - (SUN.z / SUN.y) * hh];
      };
      const g = 0.9 - j * 0.07;
      quad(pt(h, z - 0.78), pt(h, z + 0.78), pt(h + 1, z + 0.78), pt(h + 1, z - 0.78), g, g, true);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 1));
  g.setAttribute('aE', new THREE.Float32BufferAttribute(e, 1));
  return g;
}

function shaftMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `
#include <common>
attribute float aK; attribute float aE;
varying float vK; varying float vE; varying vec3 vP; varying vec3 vL;
void main() {
  #include <begin_vertex>
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(transformed, 1.0);
  vP = mv.xyz; vL = position + iPos * 0.37; vK = aK * rv; vE = aE;
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `
varying float vK; varying float vE; varying vec3 vP; varying vec3 vL;
void main() {
  float d = length(vP);
  float fog = exp(-pow(d * 0.0085, 2.0));
  float a;
  if (vE < -0.5) a = 0.34;
  else {
    vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
    float face = abs(dot(n, vP / d)); // yandan görülen şerit söner
    float s = sin(vE * 3.14159);
    a = 0.14 * s * s * smoothstep(0.02, 0.35, face) * smoothstep(1.0, 9.0, d) * (0.8 + 0.2 * sin(vE * 23.0 + vL.z));
  }
  gl_FragColor = vec4(vec3(1.0, 0.74, 0.40) * a * vK * fog, 1.0);
}`,
  });
}

// ------------------------------------------------------------------ biyom
export default class LibraryBiome extends BiomeVisual {
  static id = 'library';

  /** Chunk'ın mimari planı: bütün türler aynı kararı okur. Yan salon en çok bir yanda açılır, art arda aynı yapı gelmez. */
  plan(c) {
    if (this._plan?.start === c.start) return this._plan;
    const r = c.rng;
    const open = r.chance(0.78) ? (this._plan?.open ? -this._plan.open : c.side()) : 0;
    const wall = {};
    for (const s of [-1, 1]) wall[s] = r.pick(s === open ? OPEN : CLOSED);
    let what = null;
    if (open) {
      what = r.pick(LANDMARKS);
      if (what === this._lastMark) what = LANDMARKS[(LANDMARKS.indexOf(what) + 1) % LANDMARKS.length];
      this._lastMark = what;
    }
    const sky = r.int(0, 3); // 3 → bütün tonoz kapalı
    this._plan = { start: c.start, open, wall, what, x: open * r.range(27, 31), turn: r.range(-0.18, 0.18), roof: [0, 1, 2].map((i) => i !== sky && !(sky === 0 && i === 1)) };
    return this._plan;
  }

  /** Aynı yerleşimi iki modelle çizer: yakında ayrıntılı, uzakta sade (bkz. pack). */
  addLod(name, model, perChunk, place, mat = {}) {
    for (const band of ['near', 'far']) {
      this.addKind({ name: `${name}:${band}`, geometry: mg(band === 'near' ? model : `${model}_uzak`), material: hallMat(mat), perChunk, place, band });
    }
  }

  pack(kind) {
    if (!kind.band) return super.pack(kind);
    const z0 = this.lodZ ?? 0;
    const { mesh, per, counts, mats } = kind;
    let n = 0;
    for (let slot = 0; slot < counts.length; slot++) {
      for (let i = 0; i < counts[slot]; i++) {
        const o = (slot * per + i) * 16;
        const dz = mats[o + 14] - z0;
        if ((dz > -NEAR_AHEAD && dz < NEAR_BACK) !== (kind.band === 'near')) continue;
        mesh.instanceMatrix.array.set(mats.subarray(o, o + 16), n * 16);
        n++;
      }
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  }

  build() {
    if (this.built) return;
    super.build();
    // Uzak katman her karede kamerayla gider; ayrıntı bandı da onun yerine göre, çizimden hemen önce seçilir.
    const base = this.root.updateMatrixWorld;
    this.root.updateMatrixWorld = (force) => {
      const z = this.far.position.z;
      if (Math.abs(z - (this.lodZ ?? 1e9)) > 5) {
        this.lodZ = z;
        for (const k of this.kinds) if (k.band) this.pack(k);
      }
      base.call(this.root, force);
    };
  }

  buildProps() {
    // 1) Duvar modülleri
    for (const [ch, name, model] of [['A', 'shelfA', 'kutup_raf_a'], ['B', 'shelfB', 'kutup_raf_b'], ['P', 'window', 'kutup_pencere'], ['G', 'gate', 'kutup_gecit']]) {
      this.addLod(name, model, ch === 'G' ? 3 : 6, (c) => {
        const p = this.plan(c);
        for (const s of [-1, 1]) for (let i = 0; i < 6; i++) if (p.wall[s][i] === ch) c.add(s * WALL, GY, c.start + (i + 0.5) * BAY, { rotY: faceTrack(s) });
      });
    }

    // 2) Kemerler, avizeler ve yıldızlı tonoz (rayı 13 m'den yüksekte geçer)
    this.addLod('ribs', 'kutup_kemer', 3, (c) => {
      for (let i = 0; i < 3; i++) c.add(0, GY, c.start + i * 2 * BAY);
    });
    this.addLod('chandeliers', 'kutup_avize', 3, (c) => {
      for (let i = 0; i < 3; i++) c.add(0, GY + 23.95, c.start + i * 2 * BAY, { rotY: i * 0.4 });
    });
    this.addLod('vault', 'kutup_tavan', 3, (c) => {
      const p = this.plan(c);
      for (let i = 0; i < 3; i++) if (p.roof[i]) c.add(0, GY, c.start + (i * 2 + 1) * BAY);
    });

    // 3) Güneş sağdadır: sağ pencerelerden eğik ışık süzülür
    this.addKind({
      name: 'shafts',
      geometry: shaftGeo(),
      material: shaftMaterial(),
      perChunk: 3,
      place: (c) => {
        const w = this.plan(c).wall[1];
        for (let i = 0; i < 6; i++) if (w[i] === 'P') c.add(WALL, GY, c.start + (i + 0.5) * BAY);
      },
    });

    // 4) Yan salondaki büyük yapı
    for (const what of LANDMARKS) {
      this.addKind({
        name: what,
        geometry: mg(`kutup_${what}`),
        material: hallMat({}, 0.3),
        perChunk: 1,
        place: (c) => {
          const p = this.plan(c);
          if (p.what === what) c.add(p.x, GY, c.start + 3 * BAY, { rotY: faceTrack(p.x) + p.turn });
        },
      });
    }
    // yan salonun arka rafları
    this.addKind({
      name: 'stacks',
      geometry: mg('kutup_raf_a_uzak'),
      material: hallMat({}, 0.3),
      perChunk: 9,
      place: (c) => {
        const { open, wall } = this.plan(c);
        for (const s of [-1, 1]) {
          for (let i = 0; i < 6; i++) {
            // açık yanda baştan sona, kapalı yanda yalnız geçidin arkasında
            const seen = s === open ? i !== 1 : [i - 1, i, i + 1].some((j) => wall[s][j] === 'G');
            if (seen) c.add(s * (s === open ? 52 + (i % 2) * 5 : 38), GY - 0.4, c.start + (i + 0.5) * BAY, { rotY: faceTrack(s), scale: 1.2 });
          }
        }
      },
    });

    // 5) Koridor boyunca eşyalar: duvarla ray arasında ve yan salonda
    const spots = (c, i) => {
      const p = this.plan(c);
      if (p.items?.[i]) return p.items[i];
      p.items ||= [];
      const list = (p.items[i] = []);
      const model = ['masa', 'koltuk', 'yigin', 'kucuk_kure'][i];
      for (const s of [-1, 1]) {
        for (let b = 0; b < 6; b++) {
          const w = p.wall[s][b];
          if ('GP'.includes(w)) continue;
          p.bay ||= {};
          const pick = (p.bay[`${s}${b}`] ??= c.rng.pick(w === '-' ? [0, 0] : [0, 1, 2, 3, 2, 9, 9]));
          if (pick !== i) continue;
          const x = s * (w === '-' ? 17.5 : model === 'masa' ? 10.4 : 11.2);
          list.push([x, c.start + (b + 0.5) * BAY + (model === 'masa' ? 0 : c.rng.range(-3, 3)), s]);
        }
      }
      return list;
    };
    for (const [i, model] of ['kutup_masa', 'kutup_koltuk', 'kutup_yigin', 'kutup_kucuk_kure'].entries()) {
      this.addKind({
        name: model,
        geometry: mg(model),
        material: hallMat(),
        perChunk: 5,
        place: (c) => {
          for (const [x, d, s] of spots(c, i)) c.add(x, groundHeight(GROUND, x, -d) + 0.02, d, { rotY: faceTrack(s) + (i === 0 ? 0 : c.rng.range(-0.5, 0.5)) });
        },
      });
    }
  }

  buildFar() {
    const rnd = Math.random;
    const basic = () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const light = { base: 0.55, sun: [0.5, 0.7, 0.4] };
    // Kat kat raf galerileri: salonun iki yanında sisin içinde yükselir
    for (let i = 0; i < 2; i++) {
      const geo = mist(shadeFar(mg('kutup_galeri', { colors: { cam: 0xffb45a }, mul: { cam: 1.35 } }), FOG, 0.42 + i * 0.22, light), -4, 62);
      const mat = basic();
      for (const s of [-1, 1]) {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(s * (150 + i * 90), GY - 2, -230 - i * 260 - (s > 0 ? 60 : 0));
        m.rotation.y = -s * (PI / 2 - 0.35);
        m.scale.setScalar(1 + i * 0.5);
        this.addFar(m, { parallax: 0.05 - i * 0.02, zMin: -700, zMax: -90 });
      }
    }
    // Uçan adalar: kökleri raflardan, kubbeli küçük kütüphaneler
    const ada = shadeFar(mg('kutup_ada', { mul: { cam: 2.6 } }), FOG, 0.28, light);
    const mat = basic();
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(ada, mat);
      m.position.set([-70, 95, -20][i], [78, 104, 128][i], [-330, -470, -640][i]);
      m.rotation.y = rnd() * TAU;
      m.scale.setScalar([1, 1.3, 1.5][i]);
      this.addFar(m, { parallax: 0.03, zMin: -760, zMax: -240 });
    }
  }

  buildLife() {
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    const r = Math.random;
    // Kitap sürüleri: tonozun altında, kuş gibi
    this.bookN = 30;
    this.books = bookFlock(this.bookN, this.uTime, 0.12);
    this.life.add(...this.books);
    this.bookD = Array.from({ length: this.bookN }, () => this._spawnBook({}, 0, true));
    // Süzülen sayfalar
    this.pageN = 22;
    this.pages = new THREE.InstancedMesh(mg('kutup_sayfa'), kit.vcStandard({ roughness: 1, side: THREE.DoubleSide, emissive: 0x3a2a14, emissiveIntensity: 0.4 }), this.pageN);
    this.pages.frustumCulled = false;
    this.pages.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.life.add(this.pages);
    this.pageD = Array.from({ length: this.pageN }, () => ({ x: (r() < 0.5 ? -1 : 1) * (3 + r() * 9), y: 2 + r() * 13, z: -r() * 200, ph: r() * TAU }));
  }

  _spawnBook(b, camZ, initial) {
    const r = Math.random;
    b.x = (r() - 0.5) * 18;
    b.y = 11 + r() * 5;
    b.z = camZ - (initial ? r() * 280 : 170 + r() * 160);
    b.vx = (r() - 0.5) * 3;
    b.vz = 3 + r() * 6;
    b.ph = r() * TAU;
    b.s = 0.9 + r() * 0.6;
    return b;
  }

  updateLife(dt, t, view) {
    const camZ = view.camera.position.z;
    const { _m: m, _q: q, _e: e, _v: v, _s: s } = this;
    for (let i = 0; i < this.bookN; i++) {
      const b = this.bookD[i];
      b.vx += (Math.sin(t * 0.35 + b.ph) * 1.4 - b.x * 0.12) * dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      if (b.z > camZ + 30) this._spawnBook(b, camZ, false);
      v.set(b.x, b.y + Math.sin(t * 1.1 + b.ph) * 0.8, b.z);
      e.set(-Math.cos(t * 1.1 + b.ph) * 0.18, Math.atan2(b.vx, b.vz), -b.vx * 0.12, 'YXZ');
      m.compose(v, q.setFromEuler(e), s.setScalar(b.s));
      for (const bm of this.books) bm.setMatrixAt(i, m);
    }
    for (const bm of this.books) bm.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.pageN; i++) {
      const p = this.pageD[i];
      p.x += Math.sin(t * 0.5 + p.ph) * 0.8 * dt;
      p.y += Math.sin(t * 0.8 + p.ph * 2) * 0.4 * dt;
      p.z += 0.5 * dt;
      if (p.z > camZ + 15) p.z = camZ - 100 - Math.random() * 110;
      e.set(Math.sin(t * 0.7 + p.ph) * 0.9, t * 0.35 + p.ph, Math.sin(t * 0.9 + p.ph) * 0.6, 'XYZ');
      m.compose(v.set(p.x, p.y, p.z), q.setFromEuler(e), s.setScalar(1.3));
      this.pages.setMatrixAt(i, m);
    }
    this.pages.instanceMatrix.needsUpdate = true;
  }

  /**
   * Kitap Fırtınası: yüzlerce kitap ışıklı bir girdaptan havalanır, salonun içinden sarmal bir şerit çizerek trenin üstünden
   * geçer; ileride dev bir hayalet saat belirir ve durmuş zaman yeniden akar.
   */
  createSpectacle(view) {
    const root = new THREE.Group();
    root.name = 'spectacle:library';
    view.scene.add(root);
    const side = Math.random() < 0.5 ? -1 : 1;
    const r = Math.random;
    const uTime = { value: 0 };
    const N = 170;
    const flock = bookFlock(N, uTime, 0.5);
    root.add(...flock);
    const D = Array.from({ length: N }, (_, i) => ({ delay: 0.5 + (i / N) * 5 + r() * 0.3, rad: 0.35 + r() * 0.65, th: r() * TAU, sc: 1.1 + r() * 0.9 }));

    // kaynak girdap: salonun ucunda, kemerlerin altında
    const portalMat = new THREE.SpriteMaterial({ map: kit.glowTexture(), color: 0xffd08a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const portal = new THREE.Sprite(portalMat);
    const P0 = new THREE.Vector3(side * 5, 13, -190);
    portal.position.copy(P0);
    portal.scale.set(20, 20, 1);
    root.add(portal);

    // dev hayalet saat (kadran ve ibreler Blender modeli)
    const clock = new THREE.Group();
    const ghost = (k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc870).multiplyScalar(k), vertexColors: true, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const ringMat = ghost(1.1);
    const handMat = ghost(1.8);
    const white = { colors: { yaldiz: 0xffffff, demir: 0xffffff } };
    const dial = new THREE.Mesh(mg('kutup_kadran', white), ringMat);
    const hour = new THREE.Mesh(mg('kutup_akrep', white), handMat);
    const minute = new THREE.Mesh(mg('kutup_yelkovan', white), handMat);
    hour.position.z = 0.1;
    minute.position.z = 0.15;
    clock.add(dial, hour, minute);
    clock.position.set(0, 14.8, -72);
    root.add(clock);

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler(0, 0, 0, 'YXZ');
    const v = new THREE.Vector3();
    const s3 = new THREE.Vector3();
    const fx = { x: 0, y: 0, z: 0, count: 6, speed: 3, spread: [1, 1, 1], dir: [0, 0.3, 0], color: 0xffd08a, color2: 0xffffff, life: 1.2, size: 0.5, sizeEnd: 0.05, gravity: -0.5, drag: 1.2 };
    let t = 0;
    let fxT = 0;
    let chimed = false;
    const T = 14;
    const DUR = 9;
    const sm = (a, b, x) => {
      const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return k * k * (3 - 2 * k);
    };
    view.bus?.emit('sfx', { id: 'whoosh' });

    return {
      update(dt) {
        t += dt;
        uTime.value = t * 1.5;
        root.position.z = view.camera.position.z;
        portalMat.opacity = 0.7 * sm(0, 1, t) * (1 - sm(6, 8, t));
        portalMat.rotation = t * 0.8;
        let headU = -1;
        for (let i = 0; i < N; i++) {
          const d = D[i];
          const u = (t - d.delay) / DUR;
          let k = 0;
          if (u > 0 && u < 1) {
            // girdaptan çıkıp tonozun altından, trenin üstünden arkaya akan burgu
            const ang = d.th + u * 11 + t * 0.7;
            const rr = (0.8 + 5.2 * Math.sin(PI * Math.min(1, u * 1.2))) * d.rad;
            v.set(P0.x * (1 - u) + Math.sin(u * 5 + 1) * 3 + Math.cos(ang) * rr * 1.5, 13.5 + Math.sin(u * 4) * 1.2 + Math.sin(ang) * rr * 0.55, P0.z + 240 * u);
            k = d.sc * sm(0, 0.06, u) * (1 - sm(0.92, 1, u));
            e.set(Math.cos(ang) * 0.25, Math.cos(ang) * 0.4, Math.sin(ang) * 0.5);
            if (u > headU) {
              headU = u;
              fx.x = v.x;
              fx.y = v.y;
              fx.z = v.z + root.position.z;
            }
          }
          m.compose(v, q.setFromEuler(e), s3.setScalar(k));
          for (const w of flock) w.setMatrixAt(i, m);
        }
        for (const w of flock) w.instanceMatrix.needsUpdate = true;
        fxT -= dt;
        if (view.particles && headU > 0 && fxT <= 0) {
          fxT = 0.08;
          view.particles.glow.emit(fx);
        }
        // dev saat: belirir, donmuş ibreler hızla döner, sonra kaybolur
        const ck = sm(2.5, 4.5, t) * (1 - sm(T - 2.5, T, t));
        if (!chimed && t > 3) {
          chimed = true;
          view.bus?.emit('sfx', { id: 'chime' });
        }
        clock.scale.setScalar(Math.max(0.001, ck * 6.6));
        ringMat.opacity = ck * 0.7;
        handMat.opacity = ck;
        const run = Math.max(0, t - 4.5);
        minute.rotation.z = -(8 / 60) * TAU - run * run * 0.35;
        hour.rotation.z = -((10 + 8 / 60) / 12) * TAU - (run * run * 0.35) / 12;
        return t < T;
      },
      dispose() {
        view.scene.remove(root);
        disposeOwned(root);
      },
    };
  }

  static passengers = [
    {
      id: 'wanderingLibrarian',
      name: 'Gezgin Kütüphaneci',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const CREAM = 0xf2e8d0;
        const HAIR = 0xd8d4cc;
        const CARDI = 0x4a2e6a;
        const FRAME = 0x2a2a2a;
        const pp = k.personParts({ body: 0x5a3a7a, legs: 0x3a2a4a, skin: 0xf0c8a0, shoes: 0x2a1a1a });
        const ctr = (g) => (g.computeBoundingBox(), g.boundingBox.getCenter(new THREE.Vector3()));
        const hand = ctr(pp[7]); // sağ el: fener asası burada tutulur (elin önünde, kola değmeden)
        const sx = hand.x;
        const sz = hand.z + 0.085;
        const parts = [
          ...pp,
          // gömlek yakası, papyon, gömlek önlüğü ve hırka yakaları
          pt(P.torus, CREAM, { p: [0, 1.34, 0], r: [PI / 2, 0, 0], s: [0.34, 0.28, 0.55] }),
          pt(P.sphere, 0xa83a3a, { p: [0, 1.285, 0.162], s: [0.04, 0.04, 0.03] }),
          pt(P.box, 0xa83a3a, { p: [-0.05, 1.285, 0.158], r: [0, 0, 0.3], s: [0.06, 0.04, 0.015] }),
          pt(P.box, 0xa83a3a, { p: [0.05, 1.285, 0.158], r: [0, 0, -0.3], s: [0.06, 0.04, 0.015] }),
          pt(P.box, CREAM, { p: [0, 1.1, 0.172], s: [0.13, 0.3, 0.012] }),
          pt(P.box, CARDI, { p: [-0.085, 1.1, 0.167], r: [0, 0, 0.12], s: [0.075, 0.34, 0.014] }),
          pt(P.box, CARDI, { p: [0.085, 1.1, 0.167], r: [0, 0, -0.12], s: [0.075, 0.34, 0.014] }),
          pt(P.box, 0x3a2455, { p: [0, 0.82, 0.172], s: [0.016, 0.28, 0.012] }),
          // altın düğmeler, rozet
          pt(P.sphere, GOLD, { p: [0, 0.9, 0.173], s: 0.03 }),
          pt(P.sphere, GOLD, { p: [0, 0.82, 0.173], s: 0.03 }),
          pt(P.sphere, GOLD, { p: [0, 0.74, 0.173], s: 0.03 }),
          pt(P.box, GOLD, { p: [0.13, 1.18, 0.15], r: [0, 0.3, 0], s: [0.05, 0.03, 0.012] }),
          // kır saç (başa oturan kubbe) ve topuz
          pt(new THREE.SphereGeometry(0.5, 18, 10, 0, PI * 2, 0, PI * 0.56), HAIR, { p: [0, 1.56, -0.015], r: [-0.42, 0, 0], s: 0.46 }),
          pt(P.sphere, HAIR, { p: [0, 1.66, -0.22], s: 0.15 }),
          // yuvarlak gözlük: çerçeveler, köprü ve sapları
          pt(P.box, FRAME, { p: [0, 1.58, 0.21], s: [0.05, 0.012, 0.012] }),
          // asa: fener direği, çerçevesi ve camı
          pt(P.cyl, WOOD, { p: [sx, 1.27, sz], s: [0.035, 1.14, 0.035] }),
          pt(P.box, GOLD, { p: [sx, 1.84, sz], s: [0.15, 0.025, 0.15] }),
          pt(P.box, GOLD, { p: [sx, 2.04, sz], s: [0.17, 0.025, 0.17] }),
          pt(P.cone, GOLD, { p: [sx, 2.1, sz], s: [0.17, 0.09, 0.17] }),
        ];
        for (const x of [-1, 1]) {
          parts.push(
            pt(P.torus, FRAME, { p: [x * 0.078, 1.578, 0.2], r: [0, x * 0.38, 0], s: [0.12, 0.12, 0.35] }),
            pt(P.box, FRAME, { p: [x * 0.18, 1.58, 0.09], r: [0, -x * 0.31, 0], s: [0.012, 0.012, 0.195] }),
            ...[-1, 1].map((z) => pt(P.box, GOLD, { p: [sx + x * 0.065, 1.94, sz + z * 0.065], s: [0.02, 0.2, 0.02] })),
          );
        }
        // hırka cepleri; soldan kırmızı küçük bir kitap görünüyor
        parts.push(pt(P.box, 0xa83a3a, { p: [-0.13, 0.88, 0.152], s: [0.07, 0.1, 0.025] }), pt(P.box, GOLD, { p: [-0.13, 0.9, 0.166], s: [0.07, 0.015, 0.004] }));
        parts.push(pt(P.box, CARDI, { p: [-0.13, 0.8, 0.145], s: [0.11, 0.09, 0.018] }), pt(P.box, CARDI, { p: [0.13, 0.8, 0.145], s: [0.11, 0.09, 0.018] }));
        const g = new THREE.Group();
        g.add(k.mesh(parts));
        g.add(k.glowMesh([k.part(P.sphere, FLAME, { p: [sx, 1.94, sz], s: [0.1, 0.14, 0.1] })], 3));
        return g;
      },
    },
    {
      id: 'ghostWriter',
      name: 'Hayalet Yazar',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const COAT = 0x7aa8e8;
        const PALE = 0xe8f4ff;
        const pp = k.personParts({ body: 0x9ad0ff, legs: 0x7ab0e8, skin: 0xd8f0ff, shoes: 0x6a98d8 });
        const ctr = (g) => (g.computeBoundingBox(), g.boundingBox.getCenter(new THREE.Vector3()));
        const hr = ctr(pp[7]); // sağ el: tomar
        const hl = ctr(pp[6]); // sol el: tüy kalem
        const parts = [
          ...pp,
          // yaka, atkı ve atkı ucu, yelek önlüğü, düğmeler, ceket yakaları
          pt(P.torus, 0xb8e0ff, { p: [0, 1.335, 0], r: [PI / 2, 0, 0], s: [0.4, 0.3, 0.7] }),
          pt(P.box, 0xb8e0ff, { p: [0.1, 1.13, 0.168], r: [-0.1, 0, 0.1], s: [0.1, 0.38, 0.025] }),
          pt(P.box, PALE, { p: [0, 1.05, 0.172], s: [0.14, 0.34, 0.012] }),
          pt(P.box, COAT, { p: [-0.09, 1.1, 0.167], r: [0, 0, 0.12], s: [0.08, 0.36, 0.014] }),
          pt(P.box, COAT, { p: [0.09, 1.1, 0.167], r: [0, 0, -0.12], s: [0.08, 0.36, 0.014] }),
          // eski usul silindir şapka: kenar, gövde, bant
          pt(P.cyl, 0x8ab8f0, { p: [0, 1.66, 0], s: [0.5, 0.03, 0.5] }),
          pt(P.cyl, 0x8ab8f0, { p: [0, 1.81, 0], s: [0.34, 0.3, 0.34] }),
          pt(P.cyl, 0x6a98d8, { p: [0, 1.7, 0], s: [0.35, 0.06, 0.35] }),
          // tomar: elde dik tutulan parşömen ve bağı
          pt(P.cyl, PALE, { p: [hr.x, hr.y + 0.05, hr.z + 0.085], s: [0.07, 0.3, 0.07] }),
          pt(P.torus, 0x9ad0ff, { p: [hr.x, hr.y + 0.05, hr.z + 0.085], r: [PI / 2, 0, 0], s: [0.075, 0.075, 0.5] }),
        ];
        for (const x of [-1, 1]) {
          parts.push(
            pt(P.sphere, COAT, { p: [x * 0.1, 0.6, -0.2], r: [0.12, 0, 0], s: [0.15, 0.4, 0.04] }), // ceket kuyruğu: belden arkaya sarkan ince panel
            pt(P.sphere, GOLD, { p: [x * 0.07, 1.0, 0.176], s: 0.026 }), // yelek düğmeleri
            pt(P.sphere, 0xb8e0ff, { p: [x * 0.2, 0.07, x > 0 ? 0.12 : 0.2], s: [0.2, 0.1, 0.2] }), // ayaklarda sis
          );
        }
        const g = new THREE.Group();
        g.add(k.mesh(parts, { material: k.ghostMaterial() }));
        // ışıldayan tüy kalem (sol elde, öne uzanır) ve şapka bandında tüy
        g.add(
          k.glowMesh(
            [
              pt(P.sphere, 0xe0d8ff, { p: [hl.x, hl.y + 0.06, hl.z + 0.12], r: [1.1, 0, 0], s: [0.07, 0.32, 0.016] }),
              pt(P.cone, 0x9a8aff, { p: [hl.x, hl.y + 0.157, hl.z + 0.287], r: [1.1, 0, 0], s: [0.02, 0.06, 0.02] }),
              pt(P.sphere, 0xe0d8ff, { p: [0.15, 1.78, 0.1], r: [0.2, 0, -0.5], s: [0.04, 0.22, 0.012] }),
              pt(P.sphere, 0x9a8aff, { p: [hl.x, hl.y + 0.03, hl.z + 0.3], s: 0.025 }),
            ],
            2.4,
          ),
        );
        return g;
      },
    },
    {
      id: 'bookCollector',
      name: 'Kitap Toplayıcı',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const KNIT = 0xc8502a;
        const YEL = 0xe8c040;
        const pp = k.personParts({ body: 0x3a7a5a, legs: 0x5a4a3a, skin: 0xe8b890, shoes: 0x4a3418 });
        const stripe = new THREE.TorusGeometry(0.5, 0.05, 6, 28);
        const parts = [
          ...pp,
          // bere: başa oturan kubbe, kıvrık kenar, ponpon
          pt(new THREE.SphereGeometry(0.5, 18, 10, 0, PI * 2, 0, PI * 0.56), KNIT, { p: [0, 1.56, -0.01], r: [-0.62, 0, 0], s: 0.46 }),
          pt(P.torus, 0xa8401e, { p: [0, 1.526, 0.014], r: [PI / 2 - 0.62, 0, 0], s: [0.44, 0.44, 0.46] }),
          pt(P.sphere, 0xf4e8d0, { p: [0, 1.776, -0.163], s: 0.1 }),
          // atkı ve sarkan ucu
          pt(P.torus, YEL, { p: [0, 1.335, 0], r: [PI / 2, 0, 0], s: [0.4, 0.3, 0.7] }),
          pt(P.box, YEL, { p: [0.09, 1.14, 0.168], r: [-0.1, 0, 0.1], s: [0.08, 0.3, 0.02] }),
          // kazak şeritleri, etek bandı ve cep
          pt(stripe, YEL, { p: [0, 1.17, 0], r: [PI / 2, 0, 0], s: [0.47, 0.34, 0.5] }),
          pt(stripe, YEL, { p: [0, 1.05, 0], r: [PI / 2, 0, 0], s: [0.47, 0.34, 0.5] }),
          pt(stripe, 0x2a5a3e, { p: [0, 0.76, 0], r: [PI / 2, 0, 0], s: [0.47, 0.34, 0.5] }),
          pt(P.box, 0x2f6a4c, { p: [0.12, 0.86, 0.15], r: [0, 0.3, 0], s: [0.11, 0.1, 0.02] }),
          // sırt çantası (gövdeden geniş değil): gövde, kapak, arka cep, yan harita tüpü
          pt(P.box, 0x7a4a24, { p: [0, 1.0, -0.25], s: [0.4, 0.5, 0.24] }),
          pt(P.box, 0x5a3418, { p: [0, 1.27, -0.25], s: [0.42, 0.1, 0.26] }),
          pt(P.box, 0x5a3418, { p: [0, 0.86, -0.385], s: [0.3, 0.2, 0.05] }),
          pt(P.box, GOLD, { p: [0, 1.17, -0.385], s: [0.05, 0.12, 0.02] }),
          pt(P.cyl, PAPER, { p: [0.23, 0.98, -0.25], s: [0.07, 0.5, 0.07] }),
          // çantadan taşan kitaplar
          pt(P.box, 0x24447a, { p: [-0.14, 1.42, -0.32], r: [0, 0, 0.15], s: [0.09, 0.36, 0.16] }),
          pt(P.box, 0xb8862e, { p: [-0.03, 1.44, -0.32], r: [0, 0, -0.05], s: [0.08, 0.4, 0.15] }),
          pt(P.box, 0x8a2424, { p: [0.07, 1.41, -0.32], r: [0, 0, -0.2], s: [0.09, 0.34, 0.16] }),
          pt(P.box, 0x24684a, { p: [0.16, 1.38, -0.3], r: [0, 0, -0.35], s: [0.08, 0.3, 0.15] }),
          // göğüs cebinden kitap
          pt(P.box, 0x24447a, { p: [-0.12, 0.89, 0.154], s: [0.07, 0.1, 0.025] }),
          pt(P.box, 0x2f6a4c, { p: [-0.12, 0.84, 0.15], r: [0, -0.3, 0], s: [0.11, 0.1, 0.02] }),
        ];
        for (const x of [-1, 1]) parts.push(pt(P.box, 0x5a3418, { p: [x * 0.115, 1.05, 0.158], s: [0.05, 0.55, 0.014] })); // çanta askıları
        return k.mesh(parts);
      },
    },
  ];

  static obstacles = {
    // Kayan raf: şerit değiştirirken sallanır, kitaplar takırdar, tepedeki fener yanıp söner
    shelfShift: (k) => {
      const g = new THREE.Group();
      const body = new THREE.Group();
      g.add(body);
      const frame = [
        k.part(k.PRIM.box, WOOD, { p: [-1.25, 2.0, 0], s: [0.24, 3.5, 1.3] }),
        k.part(k.PRIM.box, WOOD, { p: [1.25, 2.0, 0], s: [0.24, 3.5, 1.3] }),
        k.part(k.PRIM.box, WOOD_D, { p: [0, 2.0, -0.58], s: [2.3, 3.5, 0.12] }),
        k.part(k.PRIM.box, WOOD_L, { p: [0, 3.82, 0.04], s: [2.8, 0.3, 1.5] }),
        k.part(k.PRIM.box, WOOD_L, { p: [0, 0.38, 0.04], s: [2.75, 0.3, 1.45] }),
        // tekerlekli kızak
        k.part(k.PRIM.box, 0x2a2a2a, { p: [0, 0.12, 0], s: [2.6, 0.1, 1.2] }),
      ];
      for (const x of [-1.05, 1.05]) for (const z of [-0.45, 0.45]) frame.push(k.part(k.PRIM.cyl, 0x4a4a4a, { p: [x, 0.16, z], r: [0, 0, PI / 2], s: [0.28, 0.14, 0.28] }));
      for (let r = 0; r < 4; r++) frame.push(k.part(k.PRIM.box, WOOD_L, { p: [0, 0.55 + r * 0.82, 0.02], s: [2.3, 0.1, 1.2] }));
      // yanlarda hareket okları (kakma)
      for (const sx of [-1, 1]) frame.push(k.part(k.PRIM.coneLow, GOLD, { p: [sx * 1.38, 2.0, 0.3], r: [0, 0, -sx * PI / 2], s: [0.35, 0.3, 0.12] }));
      body.add(k.mesh(frame));
      const bp = [];
      let seed = 3;
      const rr = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let r = 0; r < 4; r++) {
        let x = -1.1;
        while (x < 1.0) {
          const bw = 0.16 + rr() * 0.14;
          const bh = 0.5 + rr() * 0.22;
          bp.push(k.part(k.PRIM.box, SPINES[Math.floor(rr() * SPINES.length)], { p: [x + bw / 2, 0.6 + r * 0.82 + bh / 2, 0.12], s: [bw, bh, 0.9] }));
          x += bw + 0.015;
        }
      }
      const books = k.mesh(bp);
      body.add(books);
      const lamp = new THREE.Group();
      lamp.position.set(0, 4.0, 0.2);
      lamp.add(k.mesh([k.part(k.PRIM.box, GOLD, { p: [0, 0.05, 0], s: [0.4, 0.08, 0.4] }), k.part(k.PRIM.coneLow, GOLD, { p: [0, 0.58, 0], s: [0.5, 0.3, 0.5] })], { metal: true }));
      const lampGlow = k.glowMesh([k.part(k.PRIM.sphere, 0xffa040, { p: [0, 0.3, 0], s: [0.3, 0.42, 0.3] })], 3);
      lamp.add(lampGlow);
      body.add(lamp);
      let prevX = null;
      let vel = 0;
      g.userData.animate = (st, t, dt) => {
        if (prevX === null) prevX = st.x;
        let raw = dt > 1e-4 ? (st.x - prevX) / dt : 0;
        prevX = st.x;
        if (Math.abs(raw) > 40) raw = 0; // havuzdan yeniden kullanımda sıçrama
        vel += (raw - vel) * Math.min(1, dt * 8);
        const moving = Math.abs(vel) > 0.25;
        body.rotation.z = Math.max(-0.12, Math.min(0.12, -vel * 0.035)) + Math.sin(t * 2.1) * 0.01;
        books.position.y = moving ? Math.abs(Math.sin(t * 24)) * 0.05 : 0;
        books.position.x = moving ? Math.sin(t * 31) * 0.02 : 0;
        lampGlow.visible = st.locked || !moving || Math.sin(t * 12) > 0;
        lamp.rotation.z = -body.rotation.z * 2;
      };
      return g;
    },

    // Mürekkep dalgası: kapalıyken yerde parlak bir mürekkep gölü; aktifken kıvrılan dev bir dalga yükselir
    inkWave: (k) => {
      const g = new THREE.Group();
      const inkMat = k.cachedMaterial('library:ink', () => k.vcStandard({ roughness: 0.1, metalness: 0.4 }));
      const puddle = k.mesh(
        [
          k.part(k.PRIM.cyl, 0x120c22, { p: [0, 0.03, 0], s: [2.7, 0.06, 2.2] }),
          k.part(k.PRIM.sphere, 0x1a1430, { p: [-0.7, 0.06, 0.4], s: [0.5, 0.12, 0.5] }),
          k.part(k.PRIM.sphere, 0x1a1430, { p: [0.6, 0.06, -0.3], s: [0.6, 0.14, 0.5] }),
        ],
        { material: inkMat },
      );
      const wave = new THREE.Group();
      wave.position.z = -0.3;
      const body = k.mesh(
        [
          k.part(k.PRIM.sphere, 0x15102a, { p: [0, 0.7, -0.15], s: [2.8, 1.7, 1.9] }),
          k.part(k.PRIM.sphere, 0x1c1638, { p: [0, 1.7, 0], s: [2.6, 1.8, 1.4] }),
          k.part(k.PRIM.sphere, 0x241a48, { p: [0, 2.65, 0.3], s: [2.4, 1.2, 1.15] }),
          k.part(k.PRIM.sphere, 0x2c2056, { p: [0, 3.1, 0.75], r: [0.6, 0, 0], s: [2.3, 0.55, 1.15] }),
          ...[-0.85, -0.3, 0.25, 0.8].map((x, i) => k.part(k.PRIM.sphere, 0x15102a, { p: [x, 2.72 - (i % 2) * 0.15, 1.12], s: [0.2, 0.5, 0.2] })),
        ],
        { material: inkMat },
      );
      const crest = k.glowMesh(
        Array.from({ length: 8 }, (_, i) => k.part(k.PRIM.sphere, i % 2 ? 0x9a7aff : 0xc8a8ff, { p: [-1.05 + i * 0.3, 3.32 + Math.sin(i * 1.7) * 0.06, 0.95], s: [0.3, 0.13, 0.24] })),
        2.3,
      );
      // dalganın içinde dönen ışıklı harfler
      const glyphs = new THREE.Group();
      glyphs.position.set(0, 1.8, 0.3);
      const gp = [];
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU;
        const rr = 0.6 + (i % 3) * 0.25;
        gp.push(k.part(k.PRIM.box, 0xd8c8ff, { p: [Math.cos(a) * rr, (i % 4) * 0.35 - 0.5, Math.sin(a) * rr * 0.6], r: [0, 0, a], s: [0.06, 0.22, 0.04] }));
        gp.push(k.part(k.PRIM.box, 0xd8c8ff, { p: [Math.cos(a) * rr + 0.06, (i % 4) * 0.35 - 0.42, Math.sin(a) * rr * 0.6], s: [0.14, 0.05, 0.04] }));
      }
      glyphs.add(k.glowMesh(gp, 2.6));
      wave.add(body, crest, glyphs);
      // uyarı direkleri (tüy kalem biçiminde)
      const warn = k.glowMesh(
        [-1.3, 1.3].flatMap((x) => [
          k.part(k.PRIM.cyl, 0xff3a6a, { p: [x, 0.6, 1.0], s: [0.07, 1.2, 0.07] }),
          k.part(k.PRIM.sphere, 0xff3a6a, { p: [x, 1.35, 1.0], s: [0.16, 0.5, 0.06] }),
        ]),
        2.6,
      );
      g.add(puddle, wave, warn);
      g.userData.animate = (st, t) => {
        const o = st.open ?? (st.active ? 1 : 0);
        const e = o * o * (3 - 2 * o);
        wave.scale.set(0.75 + 0.25 * e, Math.max(0.03, e), 0.55 + 0.45 * e);
        wave.position.z = -0.3 + 0.25 * e + Math.sin(t * 2.2) * 0.06 * e;
        wave.visible = e > 0.01;
        body.rotation.x = Math.sin(t * 2.6) * 0.05 * e;
        crest.position.y = Math.sin(t * 3.4) * 0.08;
        glyphs.rotation.y = t * 1.1;
        glyphs.visible = e > 0.3;
        // kapalıyken mürekkep kaynar (önceden uyarı)
        const boil = 1 - e;
        puddle.scale.set(1 + Math.sin(t * 5) * 0.05 * boil, 1 + Math.abs(Math.sin(t * 7)) * 2.5 * boil, 1 + Math.cos(t * 4.3) * 0.05 * boil);
        warn.visible = st.locked ? st.active : o > 0.08 && Math.sin(t * 11) > 0;
      };
      return g;
    },

    // Dev kitap yığını — tepesinde açık bir kitap ve titreyen mum
    bookStack: (k) => {
      const g = new THREE.Group();
      const parts = [];
      const stack = [
        { w: 2.6, h: 0.55, d: 1.7, c: 0x8a2424, r: 0.06 },
        { w: 2.45, h: 0.48, d: 1.6, c: 0x24447a, r: -0.1 },
        { w: 2.5, h: 0.6, d: 1.65, c: 0x24684a, r: 0.04 },
        { w: 2.2, h: 0.42, d: 1.5, c: 0xb8862e, r: -0.12 },
        { w: 2.0, h: 0.5, d: 1.4, c: 0x5a2a6e, r: 0.11 },
      ];
      let y = 0;
      for (const b of stack) {
        parts.push(...bookParts(k, { w: b.w, h: b.h, d: b.d, color: b.c, at: [0, y, 0], rotY: b.r }));
        y += b.h;
      }
      // açık kitap (sayfalar havada kıvrık)
      parts.push(k.part(k.PRIM.box, 0x7a5424, { p: [0, y + 0.04, 0], r: [0, 0.2, 0], s: [1.7, 0.08, 1.2] }));
      parts.push(k.part(k.PRIM.box, PAPER, { p: [-0.4, y + 0.14, 0.05], r: [0, 0.2, 0.12], s: [0.78, 0.1, 1.05] }));
      parts.push(k.part(k.PRIM.box, PAPER, { p: [0.4, y + 0.14, -0.05], r: [0, 0.2, -0.12], s: [0.78, 0.1, 1.05] }));
      parts.push(k.part(k.PRIM.box, 0xfaf2dc, { p: [0.1, y + 0.45, 0], r: [0, 0.2, -0.9], s: [0.7, 0.02, 0.9] }));
      // mum
      parts.push(k.part(k.PRIM.cyl, GOLD, { p: [-0.75, y + 0.2, -0.3], s: [0.4, 0.06, 0.4] }));
      parts.push(k.part(k.PRIM.cyl, 0xf6ecd8, { p: [-0.75, y + 0.55, -0.3], s: [0.2, 0.7, 0.2] }));
      parts.push(k.part(k.PRIM.sphere, 0xfff6e6, { p: [-0.7, y + 0.75, -0.3], s: [0.1, 0.22, 0.1] }));
      g.add(k.mesh(parts));
      const flame = k.glowMesh([k.part(k.PRIM.sphere, FLAME, { p: [0, 0.14, 0], s: [0.16, 0.3, 0.16] }), k.part(k.PRIM.cone, 0xff8a30, { p: [0, 0.34, 0], s: [0.09, 0.2, 0.09] })], 3.2);
      flame.position.set(-0.75, y + 0.92, -0.3);
      g.add(flame);
      g.userData.animate = (st, t) => {
        flame.scale.set(1, 1 + Math.sin(t * 13) * 0.12 + Math.sin(t * 23) * 0.06, 1);
        flame.rotation.z = Math.sin(t * 3.1) * 0.08;
      };
      return g;
    },
  };
}
