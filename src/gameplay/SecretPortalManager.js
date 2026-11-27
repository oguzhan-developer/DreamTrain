// Gizli geçitler: nadiren bir yan şeritte soluk bir portal belirir. Düdük çalınca tamamen açılır ve parlar.
// Tren portalın şeridinden geçerse gizli biyoma ışınlanır (beyaz warp flaşı). Kaçırmak cezalandırılmaz.
import * as THREE from 'three';
import { laneX } from '../config/gameConfig.js';
import { kit } from '../biomes/kit.js';

const vert = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const frag = /* glsl */ `
uniform float uTime; uniform float uOpen; varying vec2 vUv;
void main(){
  vec2 c = vUv - 0.5; float r = length(c); float a = atan(c.y, c.x);
  float sw = sin(a * 5.0 + r * 18.0 - uTime * 4.0) * 0.5 + 0.5;
  vec3 col = mix(vec3(0.6, 0.4, 1.0), vec3(1.0, 0.9, 0.6), sw);
  float alpha = smoothstep(0.5, 0.3, r) * (0.25 + 0.75 * uOpen) * (0.4 + 0.6 * sw);
  gl_FragColor = vec4(col * (1.0 + uOpen * 1.5), alpha);
}`;

export class SecretPortalManager {
  constructor(scene, bus) {
    this.scene = scene;
    this.bus = bus;
    this.portals = [];
  }

  reset() {
    for (const p of this.portals) this.scene.remove(p.group);
    this.portals.length = 0;
  }

  add(spec) {
    const g = new THREE.Group();
    g.position.set(laneX(spec.lane), 0, -spec.d);
    const uniforms = { uTime: { value: 0 }, uOpen: { value: 0 } };
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 5.6), new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    disc.position.y = 2.8;
    const ring = kit.glowMesh([kit.part(new THREE.TorusGeometry(2.4, 0.14, 8, 40), 0xd8b8ff, { p: [0, 2.8, 0], s: [1, 1.2, 1] })], 2.4);
    g.add(disc, ring);
    this.scene.add(g);
    this.portals.push({ ...spec, group: g, uniforms, open: false, used: false, ring });
  }

  /** Düdükle aç */
  whistle(trainD, range) {
    let n = 0;
    for (const p of this.portals) {
      const rem = p.d - trainD;
      if (!p.open && rem > 0 && rem < range) {
        p.open = true;
        n++;
        this.bus.emit('portal:open', { p });
      }
    }
    return n;
  }

  clearAfter(d) {
    this.portals = this.portals.filter((p) => {
      if (p.d >= d) {
        this.scene.remove(p.group);
        return false;
      }
      return true;
    });
  }

  /** @returns {object|null} girilen portal */
  update(dt, trainD, path) {
    let entered = null;
    for (let i = this.portals.length - 1; i >= 0; i--) {
      const p = this.portals[i];
      p.uniforms.uTime.value += dt;
      p.uniforms.uOpen.value += ((p.open ? 1 : 0) - p.uniforms.uOpen.value) * Math.min(1, dt * 3);
      p.ring.rotation.z += dt * (p.open ? 2 : 0.4);
      const rem = p.d - trainD;
      if (!p.used && rem <= 0) {
        p.used = true;
        if (path.laneAt(trainD) === p.lane) entered = p;
        else this.bus.emit('portal:missed', { p });
      }
      if (rem < -30) {
        this.scene.remove(p.group);
        this.portals.splice(i, 1);
      }
    }
    return entered;
  }
}
