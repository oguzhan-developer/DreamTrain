// GÖKKUŞAĞI TÜNELİ — yağmur yeni dinmiş; ıslak arduvaz ovada kireçtaşı ayaklar üstünde kesme cam kemerler.
// Güneş arkadadır: beyaz ışık kilit camına iner, tayfa ayrılıp ıslak zemine düşer; karşıda gerçek bir gökkuşağı durur.
// Modeller: tools/blender/gok_yapi.py, gok_doga.py → public/models/gok_*.glb. Model yoksa tür boş geometriyle kurulur.
// Yansıma: yapıların aynalanmış kopyası (sy < 0) zeminden önce çizilir, ıslak zemin (desen 24) onu yarı saydam örter.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';
import { hasModel } from '../../core/AssetManager.js';
import { modelGeo, shadeFar } from '../modelGeo.js';
import { MICRO_BIOMES } from '../../config/biomeConfig.js';

const TAU = Math.PI * 2;
const CFG = MICRO_BIOMES.rainbow;
const GY = CFG.ground.y; // düz zemin; modellerde z = 0
const FOG = CFG.palette.fogColor;

// Blender paletiyle aynı adlar (tools/blender/gok_ortak.py PAL)
const COL = {
  tas: 0xd9cdbb, pirinc: 0xb98f4c, cam: 0xe6f2f8, kaya: 0x747c8c, yosun: 0x64824c,
  yaprak: 0x4f7d58, yaprak_acik: 0x86a96a, tac: 0xffffff, tac_goz: 0xffcf58, uzak: 0x6d7894,
};
const MARK = 4; // cam ve taç yaprağı yuvaları köşe renginde 1'in üstüne çıkar: gölgelendirici onları böyle tanır
const mg = (name) => modelGeo(name, COL, { mul: { cam: MARK, tac: MARK } });

const ARCHES = [{ d: 15, kind: 'kemer', h: 13.6 }, { d: 45, kind: 'sivri', h: 16.6 }, { d: 75, kind: 'kemer', h: 13.6 }];

const v3 = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
const SUN = new THREE.Vector3(...CFG.palette.sunDir).normalize();

const SPECTRUM = /* glsl */ `
float gkB(float t, float c, float w) { float x = (t - c) / w; return exp(-x * x); }
/** 0 = kırmızı → 1 = mor; yumuşak geçişli */
vec3 gkSpec(float t) {
  return vec3(gkB(t, 0.14, 0.25) + 0.34 * gkB(t, 0.98, 0.17), 0.86 * gkB(t, 0.45, 0.21), 1.1 * gkB(t, 0.80, 0.22));
}`;

// Kesme cam: kırılan bakış ışını, renk başına ayrı kırılma indisiyle çözümsel gökyüzünden okunur (gerçek renk ayrışması)
const GLASS = /* glsl */ `
varying vec3 vGkW; varying float vGkMir;
vec3 gkEnv(vec3 d) {
  float up = clamp(d.y, 0.0, 1.0);
  vec3 c = d.y > 0.0 ? mix(${v3(CFG.palette.skyHorizon)}, ${v3(CFG.palette.skyTop)}, pow(up, 0.55)) : mix(${v3(CFG.palette.skyHorizon)} * 0.75, vec3(0.012, 0.016, 0.03), pow(-d.y, 0.4));
  float s = max(dot(d, vec3(${SUN.x.toFixed(4)}, ${SUN.y.toFixed(4)}, ${SUN.z.toFixed(4)})), 0.0);
  c += vec3(1.0, 0.92, 0.8) * (pow(s, 5.0) * 0.55 + pow(s, 40.0) * 2.2);
  c *= 0.5 + 1.0 * smoothstep(-0.25, 0.25, sin(d.x * 7.0 - d.y * 5.0 + d.z * 3.0)); // kesimin iç yansıma kuşakları
  return c;
}
vec3 gkGlass(vec3 V, vec3 N, vec3 p, vec3 tint) {
  vec3 q = floor(vec3(dot(p, vec3(0.62, 0.41, 0.2)), dot(p, vec3(-0.4, 0.66, 0.3)), dot(p, vec3(0.2, -0.3, 0.7)))); // arka fasetler
  vec3 back = normalize(vec3(sin(q.x * 2.7 + q.z), cos(q.y * 3.1 + q.x), sin(q.z * 1.9 + q.y)) + 0.001);
  vec3 r = refract(-V, N, 1.0 / 1.36);
  vec3 g = refract(-V, N, 1.0 / 1.50);
  vec3 b = refract(-V, N, 1.0 / 1.68);
  vec3 thru = vec3(gkEnv(r).r, gkEnv(g).g, gkEnv(b).b);
  vec3 inner = vec3(gkEnv(reflect(r, back)).r, gkEnv(reflect(g, back)).g, gkEnv(reflect(b, back)).b);
  float f = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
  vec3 body = mix(vec3(dot(tint, vec3(0.34))), tint, 0.8); // berrak cam, hafif boya
  return (thru * 0.85 + inner * 0.8) * body * 1.25 + gkEnv(reflect(-V, N)) * f + body * 0.03;
}`;

/** Taş + pirinç + cam tek malzemede; yapılar kapalı yüzeydir, aynalanmış kopya da doğru aydınlanır. */
function buildMat({ fill = 0.1, roughness = 0.6 } = {}) {
  const m = kit.vcStandard({ roughness, metalness: 0.05, side: THREE.DoubleSide });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGkW; varying float vGkMir;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  vGkW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  vGkMir = instanceMatrix[1][1] < 0.0 ? 1.0 : 0.0;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLASS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  if (vGkMir > 0.5 && vGkW.y > ${GY.toFixed(3)}) discard;
  float gkOn = step(1.001, max(max(vColor.r, vColor.g), vColor.b));
  vec3 gkTint = vColor.rgb * ${(1 / MARK).toFixed(4)};
  diffuseColor.rgb *= 1.0 - gkOn;`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += diffuseColor.rgb * ${fill.toFixed(3)};
  if (gkOn > 0.5) totalEmissiveRadiance += gkGlass(inverseTransformDirection(normalize(vViewPosition), viewMatrix), inverseTransformDirection(normal, viewMatrix), vGkW, gkTint);`);
  };
  m.customProgramCacheKey = () => `gok:yapi:${fill}`;
  return m;
}

/** Süsen: taç yaprağının rengi yol boyunca tayfın üstünde yavaşça ilerler. */
function irisMat() {
  const m = kit.vcStandard({ roughness: 0.55, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${SPECTRUM}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  if (vColor.b > 1.001) {
    float h = abs(fract(iPos.z / 210.0 + fract(iPos.x * 7.3) * 0.12) * 2.0 - 1.0);
    vColor.rgb = vColor.rgb * ${(1 / MARK).toFixed(4)} * mix(vec3(0.85), gkSpec(h), 0.72);
  }`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * 0.22;');
  };
  m.customProgramCacheKey = () => 'gok:susen';
  return m;
}

/**
 * Işık: kilit camına inen beyaz huzme (tür 1), tayf yelpazesi (tür 0) ve zemindeki izi (tür 2).
 * Birim: kilit camının zeminden yüksekliği = 1. color = (yelpaze boyunca u, ışık yolu t, tür).
 */
function lightGeo() {
  const pos = [];
  const col = [];
  const sheet = (fn, kind, nu, nt) => {
    const at = (i, j) => { pos.push(...fn(i / nu, j / nt)); col.push(i / nu, j / nt, kind); };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nt; j++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) at(i + a, j + b);
  };
  const hit = (u) => [2.45 - 1.3 * u, 0, 0.72 - 0.5 * u]; // kırmızı dışta
  sheet((u, t) => { const h = hit(u); return [0.03 + (h[0] - 0.03) * t, 1 - 0.03 * u + (0.03 * u - 1) * t, h[2] * t]; }, 0, 16, 8);
  sheet((u, t) => { const h = hit(u); return [h[0] + (t - 0.5) * 0.16, 0.006, h[2] + (t - 0.5) * 0.62]; }, 2, 16, 4);
  for (const [ax, az] of [[1, 0], [0, 1]]) {
    sheet((u, t) => { const w = (u - 0.5) * (0.10 + 0.24 * t); return [-0.55 * t + w * ax, 0.98 + 1.5 * t, 0.5 * t + w * az]; }, 1, 8, 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

function lightMat(gain, late) {
  return new THREE.ShaderMaterial({
    transparent: late, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexColors: true, forceSinglePass: true,
    vertexShader: `
#include <common>
varying vec3 vK; varying vec3 vW; varying float vD;
void main() {
  #include <begin_vertex>
  vK = color;
  vec4 w = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
  vW = w.xyz;
  vec4 mv = viewMatrix * w;
  vD = length(mv.xyz);
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `
uniform float uTime;
varying vec3 vK; varying vec3 vW; varying float vD;
${SPECTRUM}
void main() {
  float u = vK.x; float t = vK.y;
  float edge = smoothstep(0.0, 0.16, u) * smoothstep(1.0, 0.84, u);
  vec3 c;
  if (vK.z < 0.5) { // yelpaze: uçta yoğun beyaz, açıldıkça renklenir ve incelir
    float ray = 0.82 + 0.18 * sin(u * 31.0 + sin(uTime * 0.35 + vW.z) * 1.6) * sin(u * 13.0 - uTime * 0.22);
    vec3 s = mix(vec3(0.9), gkSpec(u), smoothstep(0.0, 0.16, t));
    c = s * edge * ray * (0.30 + 0.9 * exp(-t * 7.0)) * smoothstep(1.0, 0.8, t + 0.12);
    c += s * edge * ray * 0.10 * t;
  } else if (vK.z < 1.5) { // beyaz huzme
    float a = 0.5 - 0.5 * cos(u * 6.2832); a *= a;
    c = vec3(1.0, 0.95, 0.86) * a * pow(1.0 - t, 1.6) * smoothstep(0.0, 0.08, t) * 0.26;
  } else { // zemindeki ışık izi
    float a = smoothstep(0.0, 0.42, t) * smoothstep(1.0, 0.45, t);
    float w = 0.75 + 0.25 * sin(vW.x * 2.1 + sin(vW.z * 1.7 + uTime * 0.5) * 1.5);
    c = gkSpec(u) * edge * a * w * 0.62;
  }
  c *= ${gain.toFixed(3)} * exp(-pow(vD * 0.0048, 2.0)) * smoothstep(1.5, 9.0, vD);
  gl_FragColor = vec4(c, 1.0);
}`,
  });
}

export class RainbowMicro extends BiomeVisual {
  static id = 'rainbow';

  /** Kemer + ışığının yönü: ışık bir sağa bir sola düşer. */
  arches(c) {
    const n = Math.round(c.start / c.len) * ARCHES.length;
    return ARCHES.map((a, i) => ({ ...a, d: c.start + a.d, side: (n + i) % 2 ? -1 : 1 }));
  }

  /** Yol kenarındaki büyük yapı: chunk başına bir; türler sırayla gelir, ışığın düşmediği yana kurulur. */
  landmark(c) {
    if (this._mark?.start === c.start) return this._mark;
    const n = Math.round(c.start / c.len);
    const side = -this.arches(c)[1].side;
    const x = side * c.rng.range(28, 38);
    this._mark = { start: c.start, kind: n % 2 ? 'dikit' : 'mercek', x, d: c.start + 45 + c.rng.range(-6, 6), rotY: -side * (Math.PI / 2 - 0.62) + c.rng.range(-0.15, 0.15), scale: c.rng.range(0.95, 1.15) };
    return this._mark;
  }

  /** Nesne + ıslak zemindeki aynalı kopyası. */
  addWet(c, x, d, o) {
    const s = o.scale ?? 1;
    c.add(x, GY, d, { ...o, sx: s, sy: s, sz: s });
    c.add(x, GY, d, { ...o, sx: s, sy: -s, sz: s });
  }

  /** Kemer ayağına ya da büyük yapıya girmeyen boş yer mi? */
  isFree(c, x, d, r) {
    for (const a of this.arches(c)) if (Math.abs(d - a.d) < 3.4 + r && Math.abs(Math.abs(x) - 15) < 4 + r) return false;
    const m = this.landmark(c);
    return Math.hypot(x - m.x, d - m.d) > 9.5 * m.scale + r;
  }

  buildProps() {
    const before = (k) => { k.mesh.renderOrder = -20; return k; }; // zeminden önce (yansıma için)

    // 1) Rayın üstünden geçen iki kemer türü
    for (const kind of ['kemer', 'sivri']) {
      before(this.addKind({
        name: kind, geometry: mg(`gok_${kind}`), material: buildMat(), perChunk: 4,
        place: (c) => { for (const a of this.arches(c)) if (a.kind === kind) this.addWet(c, 0, a.d, { rotY: a.side > 0 ? 0 : Math.PI }); },
      }));
    }
    // 2) Yol kenarındaki dev mercek ve prizma dikitler
    for (const kind of ['mercek', 'dikit']) {
      before(this.addKind({
        name: kind, geometry: mg(`gok_${kind}`), material: buildMat(), perChunk: 2,
        place: (c) => { const m = this.landmark(c); if (m.kind === kind) this.addWet(c, m.x, m.d, m); },
      }));
    }
    // 3) Işık: huzme, yelpaze, zemindeki iz; yansıması zeminden önce ayrı çizilir
    const light = lightGeo();
    for (const mir of [false, true]) {
      const k = this.addKind({
        name: mir ? 'isikYansi' : 'isik', geometry: light, material: lightMat(mir ? 0.9 : 1, !mir), perChunk: 3,
        place: (c) => { for (const a of this.arches(c)) c.add(0, GY + (mir ? -0.02 : 0.02), a.d - 1.2, { sx: a.side * a.h, sy: mir ? -a.h : a.h, sz: a.h }); },
      });
      k.mesh.renderOrder = mir ? -15 : 3;
    }
    // 4) Kuvars damarlı arduvaz (yansımalı) ve yassı kayalar
    before(this.addKind({
      name: 'kume', geometry: mg('gok_kume'), material: buildMat({ roughness: 0.68 }), perChunk: 6,
      place: (c) => {
        for (let i = 0; i < 3; i++) {
          const x = c.sideX(18, 48);
          const d = c.d();
          const s = c.rng.range(0.7, 1.7);
          if (this.isFree(c, x, d, 3 * s)) this.addWet(c, x, d, { rotY: c.rng.range(0, TAU), scale: s });
        }
      },
    }));
    this.addKind({
      name: 'kaya', geometry: mg('gok_kaya'), material: buildMat({ roughness: 0.68 }), perChunk: 4,
      place: (c) => {
        for (let i = 0; i < 4; i++) {
          const x = c.sideX(20, 95);
          const d = c.d();
          const s = Math.min(c.rng.range(0.6, 2.2), (Math.abs(x) - 11) / 5);
          if (this.isFree(c, x, d, 4 * s)) c.add(x, GY - 0.05, d, { rotY: c.rng.range(0, TAU), scale: s, sy: s * c.rng.range(0.7, 1.2) });
        }
      },
    });
    // 5) Süsen tarhları
    this.addKind({
      name: 'susen', geometry: mg('gok_susen'), material: irisMat(), perChunk: 20, sway: 0.5,
      place: (c) => {
        for (let b = 0; b < 6; b++) {
          const side = b % 2 ? 1 : -1;
          const x0 = c.rng.range(11.5, 19);
          const d0 = c.d();
          const n = c.rng.int(3, 5);
          for (let i = 0; i < n; i++) {
            const x = side * (x0 + c.rng.range(-1.3, 1.3));
            const d = d0 + (i - n / 2) * 1.3 + c.rng.range(-0.4, 0.4);
            if (this.isFree(c, x, d, 0.4)) c.add(x, GY - 0.1, d, { rotY: c.rng.range(0, TAU), scale: c.rng.range(1.0, 1.5) });
          }
        }
      },
    });
  }

  buildFar() {
    // Karşıdaki gökkuşağı: iç yay, içi hafif aydınlık; dışta ters sıralı soluk ikinci yay. Alt yarı = zemindeki yansıması.
    const bow = new THREE.Mesh(new THREE.PlaneGeometry(1240, 1000), new THREE.ShaderMaterial({
      depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
varying vec2 vP;
${SPECTRUM}
void main() {
  float y = abs(vP.y);
  float r = length(vec2(vP.x, y + 70.0));
  float a = (440.0 - r) / 56.0;
  float b = (r - 520.0) / 80.0;
  vec3 c = gkSpec(a) * smoothstep(-0.15, 0.12, a) * smoothstep(1.2, 0.85, a) * 0.46;
  c += gkSpec(b) * smoothstep(-0.1, 0.2, b) * smoothstep(1.15, 0.8, b) * 0.07;
  c += vec3(0.75, 0.8, 1.0) * smoothstep(-0.0, 1.2, a) * 0.035;
  c *= smoothstep(0.0, 90.0, y) * (0.72 + 0.28 * sin(vP.x * 0.006 + 1.0)); // ayakları pusta erir
  gl_FragColor = vec4(c, 1.0);
}`,
    }));
    bow.position.set(0, GY, -860);
    bow.renderOrder = -900;
    this.addFar(bow, { parallax: 0, wrap: false });

    if (hasModel('gok_sirt')) {
      const parts = [];
      for (const [x, z, ry, sy, mix] of [[-390, -620, 0.35, 0.8, 0.42], [400, -660, -0.4, 0.95, 0.5], [40, -840, 0, 0.55, 0.72]]) {
        for (const m of [1, -1]) {
          const g = shadeFar(mg('gok_sirt'), FOG, mix, { base: 0.35, sun: [-0.5, 0.6, 0.6] });
          g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, m * sy, 1)));
          parts.push(g);
        }
      }
      const m = new THREE.Mesh(kit.merge(parts), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
      m.position.y = GY;
      m.renderOrder = -800;
      this.addFar(m, { parallax: 0, wrap: false });
    }
  }
}
