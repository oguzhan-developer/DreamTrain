// 9.4 GECE OKYANUSU — ay ışığında sığ bir rüya denizi.
// Sahne Blender modelleriyle kurulur (tools/blender/deniz_yapi.py, deniz_ada.py, deniz_canli.py → public/models/deniz_*.glb):
// karaya oturmuş ışıklı kalyon, kayalıkta deniz feneri, batık mermer tapınak, rayın üstünde balina iskeletinden tünel,
// mercan bahçeleri, ay nilüferleri, saydam denizanaları, vatozlar, balık sürüleri; uzakta balıkçı kasabası ve adalar.
// Modellerde gölge ve renk geçişi köşe rengine pişmiştir. Model yoksa (ör. testte) tür boş geometriyle kurulur.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';
import { hasModel } from '../../core/AssetManager.js';
import { glowVC, modelGeo, shadeFar } from '../modelGeo.js';
import { BIOMES } from '../../config/biomeConfig.js';

const TAU = Math.PI * 2;
const SEA = -1.4; // su yüzeyi (biomeConfig.ocean.ground.y); modellerde z = 0

// Blender paletiyle aynı adlar (tools/blender/deniz_ortak.py PAL); oyunda materyal yuvası → köşe rengi
const COL = {
  ahsap: 0x7a5a42, ahsap_koyu: 0x4a3528, yelken: 0xcfc6b2, halat: 0x8f7a58,
  mermer: 0xc9d2d6, mermer_koyu: 0x8b9aa6, kemik: 0xd9d2bd, siva: 0xe4ded0,
  kirmizi: 0xa63f38, cati: 0x3f4d63, metal: 0x5a6672, altin: 0xd9a94a,
  kaya: 0x56636f, kaya_acik: 0x7f8c96, yosun: 0x3f6b4a, kum: 0xb9a988,
  mercan_pembe: 0xe0647f, mercan_turuncu: 0xe08a4a, mercan_mor: 0x8a62c8, mercan_krem: 0xe6d3b0, mercan_mavi: 0x3f8fc0,
  yaprak: 0x2f7a62, yaprak_alt: 0x7a3f5f, tac: 0xf0c6e0,
  balina: 0x33495e, balina_karin: 0xb8c6cf, vatoz: 0x2f4a78, inci: 0xf4f0e6,
  isik: 0xffcf87, biyo: 0x5fe8ff, biyo_mor: 0xb48aff, biyo_pembe: 0xff8fd0,
};
/** Işıyan yuvaların parlaklığı (1'in üstü → glowVC'de ışıma, bloom ile parlar). */
const GLOW = { isik: 3.2, biyo: 1.7, biyo_mor: 1.8, biyo_pembe: 1.8 };
const mg = (name, o = {}) => modelGeo(name, COL, { mul: GLOW, ...o });
const FOG = 0x0f3a5e; // biomeConfig.ocean.palette.fogColor
const MOON = new THREE.Vector3(...BIOMES.ocean.palette.sunDir).normalize();

/** Ay ışığı kenar parlamalı ortak malzeme. */
const seaMat = (opts = {}, rim = 0.5, fill = 0.2) => glowVC(kit.vcStandard({ roughness: 0.62, metalness: 0, ...opts }), { rim, rimColor: 0x9fd0ff, fill });

/** Fener merceğinin model içindeki yeri (three: x, y, z) — tools/blender/deniz_ada.py fener() */
const LENS = [-3.3, 27.25, -1.1];

/** Ön yüzü (+Z) raya ve gelen trene çeviren açı. */
const faceTrack = (x, jitter = 0) => (x > 0 ? -1 : 1) * (Math.PI / 2 - 0.5) + jitter;

/** Mevcut eklentinin üstüne köşe hareketi ekler (kod `transformed`, `position`, `uTime`, `iPos` kullanır). */
function motion(mat, key, glsl) {
  const own = Object.hasOwn(mat, 'onBeforeCompile') ? mat.onBeforeCompile : null;
  const ownKey = own ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (shader, renderer) => {
    own?.call(mat, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${glsl}`);
  };
  mat.customProgramCacheKey = () => `${ownKey}|${key}`;
  return mat;
}

/** addKind dışındaki örneklenmiş canlılar için uTime ve iPos'u tanımlar (BiomeBase.patch'in sağladıkları). */
function lifeUniforms(mat, uTime) {
  const own = mat.onBeforeCompile;
  const ownKey = mat.customProgramCacheKey();
  mat.onBeforeCompile = (shader, renderer) => {
    own.call(mat, shader, renderer);
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 iPos = vec3(float(gl_InstanceID) * 3.7, 0.0, float(gl_InstanceID) * 1.9);
#else
  vec3 iPos = vec3(0.0);
#endif`);
  };
  mat.customProgramCacheKey = () => `${ownKey}|life`;
  return mat;
}

/** Saydam, toplamalı denizanası: yüz bakışa dikleştikçe (kenar) parlar, içi loş kalır; şemsiyesi nabız gibi atar. */
function jellyMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n  vec3 jCol = vColor.rgb;\n  diffuseColor.rgb = vec3(0.0);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float jRim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.2);
  float jFade = exp(-pow(length(vViewPosition) * 0.0075, 2.0));
  totalEmissiveRadiance += jCol * (0.10 + 0.75 * jRim) * jFade;`);
  };
  m.customProgramCacheKey = () => 'ocean:jelly';
  return motion(m, 'pulse', `
  float jp = uTime * 1.5 + iPos.x * 0.31 + iPos.z * 0.17;
  float jb = smoothstep(-1.6, 0.9, position.y);
  transformed.xz *= 1.0 + sin(jp) * 0.09 * jb;
  transformed.y += cos(jp) * 0.10 * jb + sin(uTime * 0.33 + iPos.x) * 0.9;
  float jt = max(0.0, -position.y);
  transformed.x += sin(jp * 0.6 + position.y * 0.9) * 0.10 * jt;
  transformed.z += cos(jp * 0.5 + position.y * 0.8 + position.x) * 0.08 * jt;`);
}

// Ay: kraterli, denizli (karanlık ovalı) disk — gökyüzündeki parlamanın tam ortasında durur
const MOON_FRAG = /* glsl */ `
varying vec2 vUv;
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { v += a * vn(p); p = p * 2.03 + 11.7; a *= 0.5; } return v; }
float crater(vec2 p, float s) {
  vec2 g = p * s; vec2 n = floor(g); vec2 f = fract(g); float v = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j)); vec2 c = o + 0.2 + 0.6 * vec2(h2(n + o), h2(n + o + 19.0));
    float r = 0.10 + 0.32 * h2(n + o + 7.0) * h2(n + o + 3.0); float d = length(f - c) / r;
    v += smoothstep(1.35, 1.0, d) * smoothstep(0.75, 1.0, d) * 0.5 - smoothstep(1.0, 0.2, d) * 0.35;
  }
  return v;
}
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float z = sqrt(max(0.0, 1.0 - r * r));
  vec2 s = p / (0.55 + 0.45 * z);
  float maria = smoothstep(0.42, 0.62, fb(s * 1.5 + 4.2));
  float b = 0.98 - maria * 0.34 + (fb(s * 7.0) - 0.5) * 0.22 + crater(s, 3.0) * 0.20 + crater(s + 3.1, 7.0) * 0.12;
  b *= 0.62 + 0.38 * pow(z, 0.45);
  gl_FragColor = vec4(vec3(0.93, 0.97, 1.0) * b * 0.95, smoothstep(1.0, 0.975, r));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const UV_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

/** Fener ışını: mercekten iki yana uzayan, uca doğru sönen iki koni (köşe rengi = parlaklık). */
function beamGeo(len = 95, r1 = 7.5) {
  const parts = [0, Math.PI].map((a) => {
    const g = new THREE.CylinderGeometry(0.55, r1, len, 20, 8, true);
    g.rotateZ(-Math.PI / 2);
    g.translate(-len / 2, 0, 0); // dar uç merkezde, -X'e açılır
    g.rotateY(a);
    const pos = g.attributes.position;
    const c = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const t = Math.min(1, Math.hypot(pos.getX(i), pos.getZ(i)) / len);
      c.fill((1 - t) ** 2.4, i * 3, i * 3 + 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g.toNonIndexed();
  });
  return kit.merge(parts);
}

/** Işın malzemesi: koni yüzü bakışa dikleştikçe (kenarda) söner, sert kenar görünmez; mercek çevresinde döner. */
function beamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: `
#include <common>
varying vec3 vN; varying vec3 vP; varying float vK;
void main() {
  #include <begin_vertex>
  float ba = uTime * 0.45 + iPos.z * 0.05;
  mat2 br = mat2(cos(ba), -sin(ba), sin(ba), cos(ba));
  transformed.xz = br * transformed.xz;
  vec3 nn = normal;
  nn.xz = br * nn.xz;
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(transformed, 1.0);
  vN = normalize((modelViewMatrix * instanceMatrix * vec4(nn, 0.0)).xyz);
  vP = mv.xyz;
  vK = color.r;
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `
varying vec3 vN; varying vec3 vP; varying float vK;
void main() {
  float face = abs(dot(normalize(vN), normalize(vP)));
  float near = smoothstep(4.0, 30.0, length(vP)); // ışının içinden geçerken ekranı örtmez
  gl_FragColor = vec4(vec3(1.0, 0.83, 0.55) * face * face * vK * near * 0.18, 1.0);
}`,
  });
}

/** Balinanın omurga dalgası: gövde + Z (baş) yönünde; kuyruk (-Z) en çok oynar. */
const SWIM = `
  float sw0 = clamp((4.0 - position.z) / 11.0, 0.0, 1.3);
  transformed.y += sin(uTime * 2.4 + position.z * 0.28 + iPos.x) * 1.15 * sw0 * sw0;`;

const LANDMARKS = ['arch', 'galleon', 'lighthouse', 'temple', 'arch', 'galleon', 'lighthouse', 'temple', null, null];

export default class OceanBiome extends BiomeVisual {
  static id = 'ocean';

  /** Chunk başına en çok bir büyük yapı; hepsi aynı kararı okur, art arda aynısı gelmez. */
  landmark(c) {
    if (this._mark?.start === c.start) return this._mark;
    let what = c.rng.pick(LANDMARKS);
    if (what && what === this._mark?.what) what = LANDMARKS[(LANDMARKS.indexOf(what) + 1) % 4];
    const far = { galleon: [34, 52], lighthouse: [32, 58], temple: [27, 46] }[what];
    const x = far ? c.side() * c.rng.range(far[0], far[1]) : 0;
    this._mark = { start: c.start, what, x, d: c.start + c.len * c.rng.range(0.3, 0.7), rotY: far ? faceTrack(x, c.rng.range(-0.25, 0.25)) : 0, scale: c.rng.range(0.95, 1.15) };
    return this._mark;
  }

  buildProps() {
    const mark = (name, model, o = {}) =>
      this.addKind({
        name,
        geometry: mg(model),
        material: seaMat({}, 0.55),
        perChunk: 1,
        place: (c) => {
          const m = this.landmark(c);
          if (m.what === name) c.add(m.x, SEA + (o.dy ?? 0), m.d, { rotY: m.rotY, scale: o.scale ?? m.scale });
        },
      });

    // 1) Büyük yapılar (chunk başına en çok biri)
    mark('arch', 'deniz_kemer', { scale: 1 });
    mark('galleon', 'deniz_gemi');
    mark('lighthouse', 'deniz_fener');
    mark('temple', 'deniz_tapinak');

    // Fenerin dönen ışını (aynı karara bakar)
    this.addKind({
      name: 'beams',
      geometry: hasModel('deniz_fener') ? beamGeo() : new THREE.BufferGeometry(),
      material: beamMaterial(),
      perChunk: 1,
      place: (c) => {
        const m = this.landmark(c);
        if (m.what !== 'lighthouse') return;
        const [lx, ly, lz] = LENS;
        const cos = Math.cos(m.rotY);
        const sin = Math.sin(m.rotY);
        c.add(m.x + (lx * cos + lz * sin) * m.scale, SEA + ly * m.scale, m.d - (-lx * sin + lz * cos) * m.scale, { scale: 1 });
      },
    });

    // 2) Mercan bahçeleri: iki farklı kompozisyon; yakında ayrıntılı, uzakta sade
    const clear = (c, x, d, r) => {
      const m = this.landmark(c);
      if (!m.what || m.what === 'arch') return true;
      return Math.hypot(x - m.x, d - m.d) > r + 13;
    };
    for (const [name, model, lod, perChunk, xMin, xMax, sMin, sMax] of [
      ['reefA', 'deniz_mercan_a', 0, 2, 13, 34, 0.7, 1.25],
      ['reefB', 'deniz_mercan_b', 0, 2, 13, 34, 0.7, 1.25],
      ['reefFarA', 'deniz_mercan_a', 1, 3, 36, 95, 1.1, 2.1],
      ['reefFarB', 'deniz_mercan_b', 1, 3, 36, 95, 1.1, 2.1],
    ]) {
      this.addKind({
        name,
        geometry: mg(model, { lod }),
        material: seaMat({ side: THREE.DoubleSide }, 0.35, 0.42), // mercan kendi rengiyle hafif ışır
        perChunk,
        place: (c) => {
          for (let i = 0; i < perChunk; i++) {
            const x = c.sideX(xMin, xMax);
            const d = c.d();
            const s = Math.min(c.rng.range(sMin, sMax), (Math.abs(x) - 9.5) / 3.4);
            if (clear(c, x, d, 3 * s)) c.add(x, SEA, d, { rotY: c.rng.range(0, TAU), scale: s });
          }
        },
      });
    }

    // 3) Ay nilüferleri: ray boyunca suyun üstünde, hafifçe inip kalkar
    this.addKind({
      name: 'lilies',
      geometry: mg('deniz_nilufer', { mul: { ...GLOW, biyo_pembe: 2.8 } }),
      material: motion(seaMat({ side: THREE.DoubleSide, roughness: 0.45 }, 0.3, 0.38), 'bob', `
  transformed.y += sin(uTime * 0.9 + iPos.x * 0.7 + iPos.z * 0.3) * 0.05 + sin(uTime * 0.7 + position.x * 0.6 + iPos.z) * 0.03;`),
      perChunk: 7,
      place: (c) => {
        const beds = c.rng.int(1, 3);
        for (let b = 0; b < beds; b++) {
          const side = c.side();
          const d0 = c.d();
          const n = c.rng.int(1, 3);
          for (let i = 0; i < n; i++) {
            const x = side * c.rng.range(12.5, 24);
            c.add(x, SEA + 0.04, d0 + c.rng.range(-6, 6), { rotY: c.rng.range(0, TAU), scale: c.rng.range(0.6, 1.05) });
          }
        }
      },
    });

    // 4) Kayalıklar
    this.addKind({
      name: 'stacks',
      geometry: mg('deniz_kaya'),
      material: seaMat({ roughness: 0.85 }, 0.5),
      perChunk: 4,
      place: (c) => {
        const n = c.rng.int(1, 4);
        for (let i = 0; i < n; i++) {
          const x = c.sideX(20, 120);
          const d = c.d();
          const s = Math.min(c.rng.range(0.6, 2.4), (Math.abs(x) - 11) / 6);
          if (clear(c, x, d, 5 * s)) c.add(x, SEA, d, { rotY: c.rng.range(0, TAU), scale: s, sy: s * c.rng.range(0.85, 1.35) });
        }
      },
    });

    // 5) Dev denizanaları: havada süzülen saydam fenerler
    this.addKind({
      name: 'jellies',
      geometry: mg('deniz_anasi', { mul: { biyo: 1.5, biyo_mor: 1.5, biyo_pembe: 1.7 } }),
      material: jellyMaterial(),
      perChunk: 5,
      place: (c) => {
        const n = c.rng.int(2, 5);
        for (let i = 0; i < n; i++) {
          const s = c.rng.range(0.7, 2.1);
          c.add(c.sideX(13 + s * 2, 70), SEA + 5.5 * s + c.rng.range(2, 12), c.d(), { rotY: c.rng.range(0, TAU), rotX: c.rng.range(-0.15, 0.15), rotZ: c.rng.range(-0.15, 0.15), scale: s });
        }
      },
    });
  }

  buildFar() {
    const rnd = Math.random;
    const basic = () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const light = { base: 0.35, sun: [0.45, 0.75, 0.2] };

    // Ay ve halesi
    const moon = new THREE.Mesh(new THREE.PlaneGeometry(104, 104), new THREE.ShaderMaterial({ vertexShader: UV_VERT, fragmentShader: MOON_FRAG, transparent: true, depthWrite: false, fog: false }));
    moon.position.copy(MOON).multiplyScalar(930);
    moon.lookAt(0, 0, 0);
    const halo = kit.halo(0xbfe0ff, 330, 0.35);
    halo.position.copy(MOON).multiplyScalar(940);
    this.addFar(halo, { parallax: 0, wrap: false });
    this.addFar(moon, { parallax: 0, wrap: false });

    // Balıkçı kasabası: ışıklı pencereleri sisin içinden parlar
    if (hasModel('deniz_kasaba')) {
      const mat = basic();
      for (let i = 0; i < 2; i++) {
        const m = new THREE.Mesh(shadeFar(mg('deniz_kasaba', { mul: { isik: 4.5 } }), FOG, 0.22 + i * 0.14, light), mat);
        m.position.set((i ? 1 : -1) * (215 + rnd() * 70), SEA - 0.5, -430 - i * 230);
        m.rotation.y = (i ? -1 : 1) * 0.4;
        this.addFar(m, { parallax: 0.03, zMin: -820, zMax: -360 });
      }
    }
    // Ada sırası
    if (hasModel('deniz_adalar')) {
      const mat = basic();
      for (let i = 0; i < 3; i++) {
        const m = new THREE.Mesh(shadeFar(mg('deniz_adalar'), FOG, 0.45 + i * 0.13, light), mat);
        m.position.set([-300, 330, -40][i], SEA - 1, [-660, -760, -930][i]);
        m.rotation.y = [0.25, -0.3, 0][i];
        m.scale.set(i === 1 ? -1 : 1, 0.9 + i * 0.15, 1);
        this.addFar(m, { parallax: 0.012, zMin: -1000, zMax: -600 });
      }
    }
  }

  buildLife() {
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler(0, 0, 0, 'YXZ');
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    const inst = (geo, mat, n) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.frustumCulled = false;
      this.life.add(m);
      return m;
    };
    // Işıklı balık sürüleri: kuyruk dalgası gölgelendiricide
    this.fishN = 72;
    this.fish = inst(
      mg('deniz_balik', { mul: { biyo: 1.15, biyo_mor: 1.1 } }),
      lifeUniforms(motion(seaMat({ side: THREE.DoubleSide }, 0.3), 'fish', `
  transformed.x += sin(uTime * 9.0 + iPos.x * 5.0 - position.z * 5.0) * 0.10 * smoothstep(0.35, -0.5, position.z);`), this.uTime),
      this.fishN,
    );
    this.schools = Array.from({ length: 3 }, (_, i) => ({ pos: new THREE.Vector3((i - 1) * 26, 7 + i * 3, -120 - i * 80), phase: i * 2.1 }));
    // Süzülen vatozlar: kanat çırpışı |x| ile büyür
    this.rayN = 4;
    this.rays = inst(
      mg('deniz_vatoz'),
      lifeUniforms(motion(seaMat({ side: THREE.DoubleSide }, 0.6), 'ray', `
  float rw = abs(position.x);
  transformed.y += sin(uTime * 1.7 + iPos.x - rw * 0.55) * 0.16 * rw * rw * 0.42;`), this.uTime),
      this.rayN,
    );
    this.rayData = Array.from({ length: this.rayN }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (20 + i * 7), y: 9 + i * 2.5, z: -70 - i * 65, ph: i * 1.9, s: 1 + (i % 3) * 0.35 }));
  }

  _put(mesh, i, x, y, z, rx, ry, rz, s) {
    this._e.set(rx, ry, rz);
    this._m.compose(this._v.set(x, y, z), this._q.setFromEuler(this._e), this._s.setScalar(s));
    mesh.setMatrixAt(i, this._m);
  }

  updateLife(dt, t, view) {
    const cam = view.camera.position;
    let k = 0;
    const per = this.fishN / this.schools.length;
    for (const s of this.schools) {
      s.pos.z += 5 * dt;
      s.pos.x += Math.sin(t * 0.3 + s.phase) * 3 * dt;
      if (s.pos.z > cam.z + 30) s.pos.set((Math.random() < 0.5 ? -1 : 1) * (15 + Math.random() * 34), 4 + Math.random() * 10, cam.z - 230 - Math.random() * 110);
      for (let i = 0; i < per; i++) {
        // girdap hâlinde dönen sürü; balık gidiş yönüne bakar
        const lane = 2.2 + (i % 6) * 0.75;
        const a = i * 2.399 + (t * 1.5) / (0.6 + lane * 0.18) + s.phase;
        const y = Math.sin(i * 1.7 + t * 0.6) * 1.6 + (i % 5) * 0.4;
        this._put(this.fish, k++, s.pos.x + Math.cos(a) * lane, s.pos.y + y, s.pos.z + Math.sin(a) * lane * 1.3, 0, -a, 0, 0.8 + (i % 4) * 0.18);
      }
    }
    this.fish.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.rayN; i++) {
      const r = this.rayData[i];
      r.z += 3.2 * dt;
      if (r.z > cam.z + 30) {
        r.z = cam.z - 200 - Math.random() * 120;
        r.x = (Math.random() < 0.5 ? -1 : 1) * (17 + Math.random() * 34);
        r.y = 6 + Math.random() * 9;
      }
      const turn = Math.sin(t * 0.25 + r.ph);
      this._put(this.rays, i, r.x + turn * 5, r.y + Math.sin(t * 0.5 + r.ph) * 1.4, r.z, -Math.cos(t * 0.5 + r.ph) * 0.12, Math.cos(t * 0.25 + r.ph) * 0.35, -Math.cos(t * 0.25 + r.ph) * 0.35, r.s);
    }
    this.rays.instanceMatrix.needsUpdate = true;
  }

  /** Dev balina sudan sıçrar, havada süzülür, ışıklar saçarak denize düşer (iki sıçrayış). */
  createSpectacle(view) {
    const uTime = { value: 0 };
    const mat = lifeUniforms(motion(seaMat({ side: THREE.DoubleSide, roughness: 0.35 }, 0.9), 'swim', SWIM), uTime);
    const geo = mg('deniz_balina', { mul: { ...GLOW, biyo: 3 } });
    const whale = new THREE.Mesh(geo, mat);
    whale.frustumCulled = false;
    whale.rotation.order = 'YXZ';
    const SIZE = 2.3; // ≈35 m
    whale.scale.setScalar(SIZE);
    view.scene.add(whale);
    view.bus?.emit('sfx', { id: 'whaleSong' });

    const side = Math.random() < 0.5 ? -1 : 1;
    const LEAPS = [{ t0: 1.6, dz: -112, x: 50 }, { t0: 8.6, dz: -98, x: 44 }];
    const AIR = 5; // sudan çıkıştan dalışa süre
    const H = 17; // sıçrayış yüksekliği (gövde merkezi)
    const SPAN = 58;
    const DURATION = 14;
    let t = 0;
    let leap = -1;
    let phase = 0; // 0: su altında, 1: havada, 2: daldı
    const base = new THREE.Vector3();
    const burst = (x, z, n, speed) => {
      const p = view.particles;
      if (!p) return;
      p.soft?.emit({ x, y: SEA + 0.5, z, count: n, speed: speed * 0.6, spread: [1, 0.6, 1], dir: [0, 1, 0], color: 0xd8f0ff, color2: 0x7ab8d8, life: 1.8, size: 3, sizeEnd: 8, gravity: 5, drag: 0.7, alpha: 0.5 });
      p.glow?.emit({ x, y: SEA + 0.5, z, count: n * 2, speed, spread: [1, 0.8, 1], dir: [0, 1, 0], color: 0x8ff3ff, color2: 0xffffff, life: 1.7, size: 0.6, sizeEnd: 0.1, gravity: 8, drag: 0.4 });
    };
    whale.visible = false;
    return {
      update(dt) {
        t += dt;
        uTime.value = t;
        const cam = view.camera.position;
        const next = LEAPS[leap + 1];
        if (next && t >= next.t0) {
          leap++;
          phase = 1;
          base.set(cam.x + side * next.x, 0, cam.z + next.dz);
          whale.visible = true;
          burst(base.x, base.z + SPAN * -0.4, 36, 15);
        }
        if (phase === 1) {
          const u = (t - LEAPS[leap].t0) / AIR; // 0..1
          const vz = SPAN;
          const y = SEA - 9 + 4 * (H + 9) * u * (1 - u);
          const vy = 4 * (H + 9) * (1 - 2 * u);
          whale.position.set(base.x - side * u * 9, y, base.z + (u - 0.5) * SPAN);
          whale.rotation.set(-Math.atan2(vy, vz) * 0.95, -side * 0.26, side * (0.25 + u * 0.9)); // sıçrarken yan döner
          if (u > 0.86 && !whale.userData.splash) {
            whale.userData.splash = true;
            burst(whale.position.x, whale.position.z + 10, 60, 20);
            view.bus?.emit('sfx', { id: 'rumble' });
          }
          if (u >= 1.08) {
            phase = 2;
            whale.visible = false;
            whale.userData.splash = false;
          }
        }
        return t < DURATION;
      },
      dispose() {
        view.scene.remove(whale);
        geo.dispose();
        mat.dispose();
      },
    };
  }

  static passengers = [
    { id: 'keeper', name: 'Deniz Feneri Bekçisi', build: (k) => {
      const g = new THREE.Group();
      const NAVY = 0x1e3048;
      const DARK = 0x16243a;
      const BRASS = 0xd8a640;
      const GREY = 0xd0ccc4;
      const P = k.personParts({ body: NAVY, legs: 0x262a33, skin: 0xe6b48c, shoes: 0x16161a });
      P[6].computeBoundingBox();
      const hL = P[6].boundingBox.getCenter(new THREE.Vector3()); // sol el (sağ elde bilet tutulur)
      const sit = hL.z > 0.15;
      // fener: ayakta sol elden sarkar, otururken dizinin üstünde durur (L = cam merkezi)
      const L = sit ? [hL.x + 0.02, 0.84, 0.38] : [hL.x - 0.03, hL.y - 0.21, 0.08];
      const half = new THREE.CylinderGeometry(0.5, 0.5, 1, 16, 1, false, -Math.PI / 2, Math.PI); // ön yarım disk (kasket siperi)
      g.add(k.mesh([
        ...P,
        // kalın lacivert denizci ceketi: yakalar, balıkçı yaka kazak, çift sıra pirinç düğme, cep kapakları
        ...[-1, 1].map((s) => k.part(k.PRIM.box, DARK, { p: [s * 0.085, 1.21, 0.15], r: [-0.23, 0, -s * 0.3], s: [0.07, 0.23, 0.02] })),
        k.part(k.PRIM.box, 0xe8e0cc, { p: [0, 1.27, 0.158], r: [-0.4, 0, 0], s: [0.09, 0.1, 0.02] }),
        k.part(k.PRIM.cyl, 0xe8e0cc, { p: [0, 1.375, 0], s: [0.18, 0.1, 0.18] }),
        ...[1.1, 0.98, 0.86].flatMap((y) => [-1, 1].map((s) => k.part(k.PRIM.sphere, BRASS, { p: [s * 0.065, y, 0.166], s: 0.032 }))),
        ...[-1, 1].map((s) => k.part(k.PRIM.box, DARK, { p: [s * 0.14, 0.82, 0.145], r: [0, s * 0.55, 0], s: [0.1, 0.028, 0.02] })),
        // lastik çizmeler
        ...[-1, 1].map((s) => k.part(k.PRIM.cyl, 0x16161a, { p: [s * 0.13, 0.21, 0], s: [0.226, 0.22, 0.226] })),
        // kır saç (arka ve yanlar), kır sakal ve bıyık
        k.part(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), GREY, { p: [0, 1.555, -0.005], r: [-0.7, 0, 0], s: 0.45 }),
        k.part(new THREE.SphereGeometry(0.5, 16, 8, Math.PI / 2 - 0.9, 1.8, Math.PI * 0.62, Math.PI * 0.3), GREY, { p: [0, 1.55, 0.005], s: [0.44, 0.465, 0.445] }), // sakal yüze oturur (baş yarıçapı 0,21)
        ...[-1, 1].map((s) => k.part(k.PRIM.capsule, GREY, { p: [s * 0.04, 1.515, 0.205], r: [0, 0, s * 1.25], s: [0.034, 0.036, 0.03] })),
        // denizci kasketi: hafif geriye yatık tepe, siper, altın şerit ve çapa rozeti
        k.part(new THREE.CylinderGeometry(0.2, 0.21, 0.14, 20), 0x1a2a40, { p: [0, 1.71, 0], r: [-0.12, 0, 0] }),
        k.part(half, 0x10161e, { p: [0, 1.672, 0.06], r: [0.1, 0, 0], s: [0.42, 0.016, 0.34] }),
        k.part(new THREE.TorusGeometry(0.207, 0.011, 6, 28), BRASS, { p: [0, 1.676, -0.004], r: [Math.PI / 2 - 0.12, 0, 0] }),
        k.part(k.PRIM.box, BRASS, { p: [0, 1.735, 0.205], r: [-0.12, 0, Math.PI / 4], s: [0.04, 0.04, 0.012] }),
        // ağızda pipo
        k.part(k.PRIM.cyl, 0x3a2418, { p: [0.075, 1.484, 0.245], r: [1.86, 0, -0.48], s: [0.016, 0.1, 0.016] }),
        k.part(k.PRIM.cyl, 0x5a3420, { p: [0.1, 1.47, 0.29], s: [0.045, 0.055, 0.045] }),
      ]));
      // pirinç gemici feneri: taban, kapak, çatı, dört köşe çubuğu ve sap. Ayaktayken tek parça olarak sol kolun
      // eklemine bağlanır (kol sallanınca fenerin tamamı, camı ve ışığıyla birlikte elde sallanır)
      const lantern = new THREE.Group();
      lantern.add(k.mesh([
        k.part(k.PRIM.cyl, BRASS, { p: [L[0], L[1] - 0.095, L[2]], s: [0.15, 0.03, 0.15] }),
        k.part(k.PRIM.cyl, BRASS, { p: [L[0], L[1] + 0.092, L[2]], s: [0.15, 0.025, 0.15] }),
        k.part(k.PRIM.cone, BRASS, { p: [L[0], L[1] + 0.13, L[2]], s: [0.12, 0.06, 0.12] }),
        ...[0, 1, 2, 3].map((i) => k.part(k.PRIM.box, BRASS, { p: [L[0] + Math.cos(i * Math.PI / 2 + 0.78) * 0.06, L[1], L[2] + Math.sin(i * Math.PI / 2 + 0.78) * 0.06], s: [0.012, 0.17, 0.012] })),
        k.part(new THREE.TorusGeometry(0.05, 0.008, 4, 12, Math.PI), BRASS, { p: [L[0], L[1] + 0.105, L[2]] }),
      ]));
      lantern.add(k.glowMesh([k.part(k.PRIM.cyl, 0xfff2a0, { p: L, s: [0.11, 0.16, 0.11] })], 3));
      const h = k.halo(0xffe8a0, 0.8, 0.55);
      h.position.set(L[0], L[1], L[2]);
      lantern.add(h);
      const body = g.children[0];
      const _b = new THREE.Box3();
      const arm = sit ? null : body.children.find((c) => c.isMesh && c.position.y > 1 && Math.sign(_b.setFromBufferAttribute(c.geometry.attributes.position).getCenter(new THREE.Vector3()).x) === Math.sign(hL.x));
      if (arm) {
        arm.add(lantern);
        lantern.position.copy(arm.position).multiplyScalar(-1); // kol ekleminin yerel uzayı = gövde uzayı − eklem konumu
      } else g.add(lantern);
      return g;
    } },
    { id: 'jellyFolk', name: 'Işıklı Denizanası', build: (k) => {
      const g = new THREE.Group();
      // şemsiye: yarım küre (yarıçap 0.5, yükseklik 0.4), alt yüz, kenar fırfırları, parlak benekler
      const bell = new THREE.SphereGeometry(0.5, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      const onBell = (a, e, d = 0) => [Math.sin(a) * (0.5 + d) * Math.cos(e), 1.3 + (0.4 + d) * Math.sin(e), Math.cos(a) * (0.5 + d) * Math.cos(e)];
      const glow = [
        k.part(bell, 0xb08aff, { p: [0, 1.3, 0], s: [1, 0.8, 1] }),
        k.part(k.PRIM.cyl, 0x7a5ad8, { p: [0, 1.305, 0], s: [0.96, 0.012, 0.96] }),
        ...Array.from({ length: 10 }, (_, i) => k.part(k.PRIM.sphere, i % 2 ? 0xd8c0ff : 0xc0a0ff, { p: [Math.sin(i * 0.628) * 0.48, 1.3, Math.cos(i * 0.628) * 0.48], s: [0.15, 0.08, 0.15] })),
        ...Array.from({ length: 5 }, (_, i) => k.part(k.PRIM.sphere, 0xf0e0ff, { p: onBell(Math.PI * 0.6 + i * 0.55, 0.8 + (i % 2) * 0.25), s: 0.08 })),
      ];
      // dokunaçlar: kenardan sarkan, hafif dalgalı üçer parça
      for (let i = 0; i < 8; i++) {
        const a = i * 0.785 + 0.39;
        let x = Math.sin(a) * 0.36;
        let z = Math.cos(a) * 0.36;
        let y = 1.3;
        for (let j = 0; j < 3; j++) {
          const dx = (j % 2 ? -1 : 1) * 0.04 * Math.cos(a);
          const dz = (j % 2 ? 1 : -1) * 0.04 * Math.sin(a);
          const len = 0.3;
          const tilt = Math.atan2(Math.hypot(dx, dz), len);
          glow.push(k.part(k.PRIM.cyl, j === 2 ? 0xc8f8ff : 0x8ae8ff, { p: [x + dx / 2, y - len / 2, z + dz / 2], r: [-Math.atan2(dz, len), 0, Math.atan2(dx, len)], s: [0.04 - j * 0.008, len / Math.cos(tilt), 0.04 - j * 0.008] }));
          x += dx;
          z += dz;
          y -= len;
        }
      }
      // ortadaki fırfırlı ağız kolları
      for (let i = 0; i < 3; i++) {
        const a = i * 2.09;
        for (let j = 0; j < 4; j++) glow.push(k.part(k.PRIM.sphere, j % 2 ? 0xffb0e8 : 0xff90d8, { p: [Math.sin(a) * (0.08 + j * 0.02), 1.2 - j * 0.15, Math.cos(a) * (0.08 + j * 0.02)], r: [0, a, j * 0.4], s: [0.1 - j * 0.012, 0.18, 0.05] }));
      }
      g.add(k.glowMesh(glow, 1.6));
      // sevimli yüz: şemsiyenin ön yüzünde gözler, parıltılar, yanaklar ve gülümseme
      g.add(k.mesh([
        ...[-1, 1].map((s) => k.part(k.PRIM.sphere, 0x1a1030, { p: onBell(s * 0.25, 0.4), r: [0, s * 0.25, 0], s: [0.075, 0.09, 0.04] })),
        ...[-1, 1].map((s) => k.part(k.PRIM.sphere, 0xffffff, { p: onBell(s * 0.25 + 0.03, 0.46, 0.015), s: 0.022 })),
        ...[-1, 1].map((s) => k.part(k.PRIM.sphere, 0xff8ac8, { p: onBell(s * 0.55, 0.26), r: [0, s * 0.55, 0], s: [0.08, 0.04, 0.025] })),
        k.part(new THREE.TorusGeometry(0.04, 0.009, 5, 10, Math.PI), 0x5a2a6a, { p: onBell(0, 0.28, 0.005), r: [-0.3, 0, Math.PI] }),
      ]));
      const h = k.halo(0xb08aff, 1.7, 0.35);
      h.position.set(0, 1.35, 0);
      g.add(h);
      return g;
    } },
    { id: 'diver', name: 'Derin Deniz Kâşifi', build: (k) => {
      const g = new THREE.Group();
      const BRASS = 0xc8963a;
      const CANVAS = 0xb89a6a;
      // kanvas dalış elbisesi; eller kahverengi deri eldiven, baş pirinç başlığın içinde kalır
      const P = k.personParts({ body: CANVAS, legs: CANVAS, head: BRASS, skin: 0x6a4a2a, shoes: 0x34343a });
      g.add(k.mesh([
        ...P,
        // korse altındaki lastik conta, kurşun ağırlıklı kemer, diz yamaları, ağır çizmeler
        k.part(new THREE.TorusGeometry(0.5, 0.05, 6, 28), 0x2a2420, { p: [0, 1.262, 0], r: [Math.PI / 2, 0, 0], s: [0.58, 0.48, 0.4] }),
        k.part(k.PRIM.torus, 0x3a3028, { p: [0, 0.76, 0], r: [Math.PI / 2, 0, 0], s: [0.48, 0.35, 0.2] }),
        ...[-1, 1].map((s) => k.part(k.PRIM.box, 0x6a6a72, { p: [s * 0.1, 0.76, 0.17], s: [0.08, 0.1, 0.035] })),
        ...[-1, 1].map((s) => k.part(k.PRIM.sphere, 0x7a5a3a, { p: [s * 0.13, 0.45, 0.07], s: [0.16, 0.12, 0.08] })),
        ...[-1, 1].map((s) => k.part(k.PRIM.cyl, 0x34343a, { p: [s * 0.13, 0.2, 0], s: [0.23, 0.22, 0.23] })),
        // sırttaki hava tüpü ve başlığa giden hortum
        k.part(k.PRIM.cyl, 0x8a8a9a, { p: [0, 1.08, -0.255], s: [0.18, 0.4, 0.18] }),
        k.part(k.PRIM.sphere, 0x8a8a9a, { p: [0, 1.28, -0.255], s: [0.18, 0.08, 0.18] }),
        k.part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.1, 1.6, -0.25), new THREE.Vector3(0.2, 1.46, -0.33), new THREE.Vector3(0.06, 1.33, -0.27)]), 10, 0.022, 6), 0x3a3a34),
      ]));
      g.add(k.mesh([
        // pirinç başlık (baş içinde), göğüs korsesi, boyun halkası, cıvatalar
        k.part(k.PRIM.sphere, BRASS, { p: [0, 1.57, 0], s: 0.54 }),
        k.part(new THREE.CylinderGeometry(0.16, 0.29, 0.16, 20), BRASS, { p: [0, 1.34, 0], s: [1, 1, 0.8] }),
        k.part(new THREE.TorusGeometry(0.195, 0.028, 8, 24), 0xa87a2a, { p: [0, 1.38, 0], r: [Math.PI / 2, 0, 0], s: [1, 0.85, 1] }),
        ...[-1.2, -0.6, 0, 0.6, 1.2].map((a) => k.part(k.PRIM.sphere, 0x8a6a2a, { p: [Math.sin(a) * 0.255, 1.3, Math.cos(a) * 0.205], s: 0.035 })),
        // ön lumbuz: kalın çerçeve ve iki koruma çubuğu; yan lumbuzlar
        k.part(new THREE.TorusGeometry(0.1, 0.022, 8, 20), 0xa87a2a, { p: [0, 1.57, 0.255] }),
        ...[-1, 1].map((s) => k.part(k.PRIM.box, 0xa87a2a, { p: [s * 0.04, 1.57, 0.29], s: [0.014, 0.19, 0.014] })),
        ...[-1, 1].map((s) => k.part(new THREE.TorusGeometry(0.06, 0.016, 6, 16), 0xa87a2a, { p: [s * 0.258, 1.58, 0], r: [0, Math.PI / 2, 0] })),
        // tepe valfi ve hortum çıkışı
        k.part(k.PRIM.cyl, 0xa87a2a, { p: [0, 1.85, -0.03], s: [0.08, 0.06, 0.08] }),
        k.part(k.PRIM.sphere, BRASS, { p: [0, 1.885, -0.03], s: 0.05 }),
        k.part(k.PRIM.cyl, 0xa87a2a, { p: [0.1, 1.6, -0.25], r: [Math.PI / 2, 0, 0], s: [0.06, 0.05, 0.06] }),
        // pirinç burunlu çizmeler
        ...[-1, 1].map((s) => k.part(k.PRIM.sphere, BRASS, { p: [s * 0.13, 0.07, 0.15], s: [0.12, 0.07, 0.08] })),
      ], { metal: true }));
      g.add(k.glowMesh([
        k.part(k.PRIM.cyl, 0x8ff3ff, { p: [0, 1.57, 0.274], r: [Math.PI / 2, 0, 0], s: [0.19, 0.02, 0.19] }),
        ...[-1, 1].map((s) => k.part(k.PRIM.cyl, 0x8ff3ff, { p: [s * 0.266, 1.58, 0], r: [0, 0, Math.PI / 2], s: [0.12, 0.02, 0.12] })),
      ], 2));
      return g;
    } },
  ];

  static obstacles = {
    tideWave: (k) => {
      const g = new THREE.Group();
      const wave = k.mesh(Array.from({ length: 7 }, (_, i) => k.part(k.PRIM.sphereLow, i % 2 ? 0x1a6a9a : 0x2a8ac0, { p: [(i - 3) * 0.42, 1.4, (i % 2) * 0.3], s: [1.2, 3, 1.4] })), { flat: true });
      const foam = k.glowMesh(Array.from({ length: 5 }, (_, i) => k.part(k.PRIM.sphereLow, 0xdffbff, { p: [(i - 2) * 0.55, 3, 0.4], s: [0.6, 0.35, 0.6] })), 1.6);
      const warn = k.glowMesh([k.part(k.PRIM.box, 0xff3a4a, { p: [0, 0.3, 1.4], s: [2.6, 0.12, 0.12] })], 3);
      g.add(wave, foam, warn);
      g.userData.animate = (st, t) => {
        const o = Math.max(0.04, st.open);
        wave.scale.set(1, o, 1);
        wave.rotation.x = Math.sin(t * 3) * 0.06;
        foam.position.y = (o - 1) * 3;
        foam.visible = o > 0.2;
        warn.visible = st.locked && st.active ? true : Math.sin(t * 8) > 0;
      };
      return g;
    },
    seaSerpent: (k) => {
      const g = new THREE.Group();
      const segs = [];
      for (let i = 0; i < 6; i++) {
        const m = k.mesh([k.part(k.PRIM.sphere, i ? 0x2a7a6a : 0x3a9a7a, { s: [0.9, 0.9, 0.9] }), k.part(k.PRIM.cone, 0xff7a5a, { p: [0, 0.5, 0], s: [0.2, 0.5, 0.2] })]);
        m.position.x = (i - 2.5) * 0.6;
        g.add(m);
        segs.push(m);
      }
      segs[0].add(k.glowMesh([k.part(k.PRIM.sphere, 0xfff2a0, { p: [-0.2, 0.25, 0.35], s: 0.15 }), k.part(k.PRIM.sphere, 0xfff2a0, { p: [0.2, 0.25, 0.35], s: 0.15 })], 3));
      g.userData.animate = (st, t) => { segs.forEach((m, i) => (m.position.y = 1 + Math.sin(t * 5 + i * 0.8) * 0.5)); };
      return g;
    },
    jellyCluster: (k) => {
      const g = new THREE.Group();
      const jellies = [];
      for (let i = 0; i < 4; i++) {
        const j = k.glowMesh([k.part(new THREE.SphereGeometry(0.55, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xff6ad8, { s: [1, 0.8, 1] }), ...Array.from({ length: 5 }, (_, q) => k.part(k.PRIM.cyl, 0xffb0e8, { p: [Math.cos(q) * 0.3, -0.6, Math.sin(q) * 0.3], s: [0.03, 1.2, 0.03] }))], 1.8);
        j.position.set((i % 2 ? 0.6 : -0.6), 1.2 + i * 0.6, (i - 1.5) * 0.3);
        g.add(j);
        jellies.push(j);
      }
      g.userData.animate = (st, t) => { jellies.forEach((j, i) => { j.scale.y = 0.85 + Math.sin(t * 4 + i) * 0.15; j.position.y = 1.2 + (i % 2) * 0.8 + Math.sin(t * 2 + i) * 0.3; }); };
      return g;
    },
  };
}
