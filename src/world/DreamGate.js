// RÜYA KAPISI — biyomlar arasında devasa ışıklı portal. Çerçeve mevcut biyomun stilinde, portal yüzeyi
// yeni biyomun renklerinde döner. Tren geçtiğinde kapı parçalanarak ışığa dönüşür.
import * as THREE from 'three';
import { kit } from '../biomes/kit.js';

const { part, PRIM } = kit;

const portalVert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const portalFrag = /* glsl */ `
uniform float uTime; uniform vec3 uColA; uniform vec3 uColB; uniform float uOpen; uniform float uFade;
varying vec2 vUv;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 c = vUv - 0.5;
  c.x *= 1.25;
  float r = length(c);
  float a = atan(c.y, c.x);
  float sw = a + r * 9.0 - uTime * 1.6;
  float band = n(vec2(sw * 2.0, r * 6.0 - uTime)) * 0.7 + 0.3 * sin(sw * 6.0);
  vec3 col = mix(uColA, uColB, smoothstep(0.1, 0.9, band));
  float core = smoothstep(0.5, 0.0, r);
  col += vec3(1.0) * pow(core, 3.0) * 0.8;
  float edge = smoothstep(0.5, 0.42, r);
  float alpha = edge * (0.35 + 0.5 * band + core * 0.4) * uOpen * uFade;
  gl_FragColor = vec4(col * (1.2 + core), alpha);
}`;

function frameFor(style, accent) {
  const g = new THREE.Group();
  const gold = 0xffd36b;
  const add = (parts, opts) => g.add(kit.mesh(parts, opts));
  const glow = (parts, k = 2.4) => g.add(kit.glowMesh(parts, k));
  const W = 9;
  switch (style) {
    case 'stone':
    case 'obsidian': {
      const c = style === 'stone' ? 0xc8a070 : 0x1e1820;
      const trim = style === 'stone' ? 0x8a6a40 : 0xff5a1a;
      add([part(PRIM.box, c, { p: [-W, 6, 0], s: [2.6, 13, 2.6] }), part(PRIM.box, c, { p: [W, 6, 0], s: [2.6, 13, 2.6] }), part(PRIM.box, c, { p: [0, 13.4, 0], s: [W * 2 + 4, 2.4, 3] }), part(PRIM.box, trim, { p: [0, 15, 0], s: [W * 2 + 1, 1, 2.4] }), part(PRIM.coneLow, c, { p: [-W, 15.2, 0], s: [2.6, 3, 2.6] }), part(PRIM.coneLow, c, { p: [W, 15.2, 0], s: [2.6, 3, 2.6] })], { flat: true });
      glow([part(PRIM.box, accent, { p: [-W + 1.35, 6, 0.4], s: [0.15, 10, 0.4] }), part(PRIM.box, accent, { p: [W - 1.35, 6, 0.4], s: [0.15, 10, 0.4] }), part(PRIM.box, accent, { p: [0, 12.1, 0.4], s: [W * 2 - 2, 0.15, 0.4] })]);
      break;
    }
    case 'digital': {
      for (let i = 0; i < 8; i++) {
        const y = 1 + i * 1.7;
        glow([part(PRIM.box, i % 2 ? 0x37f2ff : 0xff3fbf, { p: [-W, y, 0], s: [0.4, 1.2, 0.4] }), part(PRIM.box, i % 2 ? 0xff3fbf : 0x37f2ff, { p: [W, y, 0], s: [0.4, 1.2, 0.4] })], 3);
      }
      add([part(PRIM.box, 0x1a1c2a, { p: [-W, 7, -0.6], s: [1.2, 14, 1] }), part(PRIM.box, 0x1a1c2a, { p: [W, 7, -0.6], s: [1.2, 14, 1] }), part(PRIM.box, 0x1a1c2a, { p: [0, 14, -0.6], s: [W * 2 + 1.2, 1.2, 1] })], { metal: true });
      glow([part(PRIM.box, 0x37f2ff, { p: [0, 14, 0], s: [W * 2, 0.3, 0.3] })], 3);
      break;
    }
    case 'jelly': {
      add([part(PRIM.sphere, 0x8ae8ff, { p: [0, 13, 0], s: [W * 2.3, 6, 6] })], {});
      for (let i = 0; i < 9; i++) glow([part(PRIM.cyl, i % 2 ? 0x52e6ff : 0xb08aff, { p: [-W + i * (W / 4), 6, 0], s: [0.25, 12, 0.25] })], 2);
      glow([part(PRIM.sphere, 0xd8fbff, { p: [0, 13.5, 1], s: [6, 2.5, 2] })], 2.2);
      break;
    }
    case 'starRing':
    case 'rainbow':
    case 'mirror': {
      const ring = new THREE.TorusGeometry(10.5, 0.55, 12, 64);
      const col = style === 'rainbow' ? 0xff8ad8 : style === 'mirror' ? 0xe8eeff : 0xb49bff;
      glow([part(ring, col, { p: [0, 7, 0] })], 2.6);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        glow([part(PRIM.octa, 0xffffff, { p: [Math.cos(a) * 11.6, 7 + Math.sin(a) * 11.6, 0], s: 0.9 })], 3);
      }
      break;
    }
    case 'roots':
    case 'flower': {
      const stem = style === 'roots' ? 0x5a3a22 : 0x4f9a2a;
      for (let i = 0; i < 14; i++) {
        const a = Math.PI * (i / 13);
        add([part(PRIM.sphereLow, stem, { p: [Math.cos(a) * W * 1.1, Math.sin(a) * 12 + 1, 0], s: [2.2, 2.2, 2.2] })], { flat: true });
      }
      const bloom = style === 'roots' ? 0x9dff8a : 0xff7ab8;
      for (let i = 0; i < 7; i++) glow([part(PRIM.sphereLow, bloom, { p: [Math.cos(Math.PI * (i / 6)) * W * 1.1, Math.sin(Math.PI * (i / 6)) * 12 + 2.4, 1.2], s: 1.2 })], 2.2);
      break;
    }
    case 'crystal': {
      for (let i = 0; i < 11; i++) {
        const a = Math.PI * (i / 10);
        glow([part(PRIM.octa, i % 2 ? 0x8ff0ff : 0xe0a0ff, { p: [Math.cos(a) * W * 1.15, Math.sin(a) * 12.5 + 1, 0], r: [0, 0, a], s: [1.6, 4.2, 1.6] })], 1.8);
      }
      break;
    }
    case 'book': {
      const cols = [0x8a2a2a, 0x2a4a8a, 0x2a6a3a, 0x8a6a2a, 0x5a2a6a];
      const parts = [];
      for (let i = 0; i < 18; i++) {
        const left = i < 9;
        const y = (i % 9) * 1.5 + 0.8;
        parts.push(part(PRIM.box, cols[i % 5], { p: [left ? -W : W, y, 0], r: [0, 0, (i % 3 - 1) * 0.1], s: [3, 1.3, 2.2] }));
      }
      parts.push(part(PRIM.box, 0x6a4024, { p: [0, 14, 0], s: [W * 2 + 3, 1.6, 2.6] }));
      add(parts);
      glow([part(PRIM.box, 0xffc46a, { p: [0, 12.9, 1], s: [W * 2, 0.3, 0.3] })], 2.6);
      break;
    }
    case 'clock': {
      const ring = new THREE.TorusGeometry(10, 0.9, 10, 60);
      add([part(ring, 0xb08040, { p: [0, 7, 0] })], { metal: true });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        glow([part(PRIM.box, 0xffd890, { p: [Math.cos(a) * 9, 7 + Math.sin(a) * 9, 0.5], r: [0, 0, a], s: [1.4, 0.35, 0.3] })], 2.4);
      }
      break;
    }
    case 'paper': {
      const cols = [0xe85a4a, 0x7ac0e8, 0xffd36b, 0x9ae0a0];
      for (let i = 0; i < 10; i++) {
        const a = Math.PI * (i / 9);
        add([part(PRIM.tetra, cols[i % 4], { p: [Math.cos(a) * W * 1.1, Math.sin(a) * 12 + 1, 0], r: [i, i * 0.5, 0], s: 3.2 })], { flat: true });
      }
      break;
    }
    case 'arch':
    default: {
      const ring = new THREE.TorusGeometry(10, 0.7, 12, 48, Math.PI);
      add([part(ring, 0xfff4e0, { p: [0, 2, 0] })], { metal: true });
      glow([part(new THREE.TorusGeometry(10.9, 0.18, 8, 48, Math.PI), gold, { p: [0, 2, 0.3] })], 2.8);
      add([part(PRIM.cyl, 0xfff4e0, { p: [-10, 1, 0], s: [1.6, 3, 1.6] }), part(PRIM.cyl, 0xfff4e0, { p: [10, 1, 0], s: [1.6, 3, 1.6] })], { metal: true });
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (i / 8);
        glow([part(PRIM.sphere, 0xffe8a8, { p: [Math.cos(a) * 11.6, 2 + Math.sin(a) * 11.6, 0], s: 0.7 })], 3);
      }
    }
  }
  return g;
}

export class DreamGate {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'dreamGate';
    this.group.visible = false;
    scene.add(this.group);
    this.uniforms = {
      uTime: { value: 0 },
      uColA: { value: new THREE.Color() },
      uColB: { value: new THREE.Color() },
      uOpen: { value: 0 },
      uFade: { value: 1 },
    };
    this.surface = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 16),
      new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: portalVert, fragmentShader: portalFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    this.surface.position.y = 7;
    this.surface.renderOrder = 3;
    this.glowSprite = kit.halo(0xffffff, 30, 0.5);
    this.glowSprite.position.y = 7;
    this.group.add(this.surface, this.glowSprite);
    this.frames = new Map();
    this.frame = null;
    this.d = 0;
    this.active = false;
    this.passed = false;
    this.shatter = 0;
  }

  /** Kapıyı d mesafesinde göster. style: mevcut biyomun kapı stili, colors: yeni biyomun renkleri */
  show(d, style, colA, colB) {
    if (this.frame) this.group.remove(this.frame);
    let f = this.frames.get(style);
    if (!f) {
      f = frameFor(style, colA);
      this.frames.set(style, f);
    }
    this.frame = f;
    this.group.add(f);
    this.d = d;
    this.group.position.set(0, 0, -d);
    this.group.scale.setScalar(1);
    this.uniforms.uColA.value.set(colA);
    this.uniforms.uColB.value.set(colB);
    this.glowSprite.material = kit.halo(colA, 30, 0.45).material;
    this.uniforms.uOpen.value = 0;
    this.uniforms.uFade.value = 1;
    this.group.visible = true;
    this.active = true;
    this.passed = false;
    this.shatter = 0;
  }

  hide() {
    this.group.visible = false;
    this.active = false;
  }

  /** @returns {boolean} bu karede geçildiyse true */
  update(dt, trainD, particles) {
    if (!this.active) return false;
    this.uniforms.uTime.value += dt;
    const rem = this.d - trainD;
    // Kapı uzaktan belirir ve açılır
    const open = THREE.MathUtils.clamp(1 - (rem - 60) / 260, 0, 1);
    this.uniforms.uOpen.value = open;
    if (this.frame) this.frame.position.y = -8 * (1 - Math.min(1, open * 1.4));
    let justPassed = false;
    if (!this.passed && rem <= 0) {
      this.passed = true;
      justPassed = true;
      if (particles) {
        for (let i = 0; i < 6; i++) {
          particles.glow.emit({ x: (i - 2.5) * 3.5, y: 4 + (i % 3) * 3, z: -this.d, count: 40, speed: 12, spread: [1, 1, 0.6], dir: [0, 0.2, 0.5], color: this.uniforms.uColA.value.getHex(), color2: 0xffffff, life: 1.4, size: 0.8, sizeEnd: 0.05, gravity: 2, drag: 1.2 });
        }
      }
    }
    if (this.passed) {
      this.shatter += dt;
      this.group.scale.setScalar(1 + this.shatter * 0.8);
      this.uniforms.uFade.value = Math.max(0, 1 - this.shatter * 1.5);
      if (this.frame) this.frame.position.y -= dt * 18 * this.shatter;
      if (this.shatter > 1.2) this.hide();
    }
    return justPassed;
  }
}
