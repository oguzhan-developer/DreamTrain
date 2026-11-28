// Rüya Kristalleri, Rüya Zinciri küreleri ve halkalar (hız tüneli / kozmik kapı).
// Kristal gövdeleri tek InstancedMesh, parıltılar tek Points nesnesi — az çizim çağrısı.
import * as THREE from 'three';
import { laneX, GAME } from '../config/gameConfig.js';
import { crossoverX } from './TrackPath.js';
import { glowTexture } from '../core/AssetManager.js';

export const CRYSTAL_INFO = {
  score: { name: 'Altın Kristal', color: 0xffd36b, desc: 'Özel puan' },
  life: { name: 'Kalp Kristali', color: 0xff4a7a, desc: 'Ekstra can' },
  prism: { name: 'Prizma Kristali', color: 0xffffff, desc: 'Kozmetik kilitleri açar' },
};

const MAX = 160;
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

const haloVert = /* glsl */ `
attribute vec3 aColor; attribute float aSize;
uniform float uPixelRatio;
varying vec3 vColor;
void main(){ vColor = aColor; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uPixelRatio * (320.0 / max(1.0, -mv.z)); }`;
const haloFrag = /* glsl */ `
uniform sampler2D uMap; varying vec3 vColor;
void main(){ vec4 t = texture2D(uMap, gl_PointCoord); if (t.a < 0.01) discard; gl_FragColor = vec4(vColor * t.rgb, t.a); }`;

export class CollectibleManager {
  constructor(scene, bus, particles) {
    this.scene = scene;
    this.bus = bus;
    this.particles = particles;
    this.group = new THREE.Group();
    this.group.name = 'collectibles';
    scene.add(this.group);
    const geo = new THREE.OctahedronGeometry(0.55, 0);
    geo.scale(1, 1.6, 1);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < MAX; i++) this.mesh.setMatrixAt(i, ZERO);
    this.group.add(this.mesh);
    // parıltılar
    const hg = new THREE.BufferGeometry();
    this.hPos = new Float32Array(MAX * 3);
    this.hCol = new Float32Array(MAX * 3);
    this.hSize = new Float32Array(MAX);
    hg.setAttribute('position', new THREE.BufferAttribute(this.hPos, 3).setUsage(THREE.DynamicDrawUsage));
    hg.setAttribute('aColor', new THREE.BufferAttribute(this.hCol, 3).setUsage(THREE.DynamicDrawUsage));
    hg.setAttribute('aSize', new THREE.BufferAttribute(this.hSize, 1).setUsage(THREE.DynamicDrawUsage));
    this.haloUniforms = { uPixelRatio: { value: 1 }, uMap: { value: glowTexture() } };
    this.halos = new THREE.Points(hg, new THREE.ShaderMaterial({ uniforms: this.haloUniforms, vertexShader: haloVert, fragmentShader: haloFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.halos.frustumCulled = false;
    this.group.add(this.halos);
    // halkalar
    this.ringGeo = new THREE.TorusGeometry(2.2, 0.16, 10, 40);
    this.ringMat = { speed: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7affd8).multiplyScalar(2.2) }), cosmic: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xc8a8ff).multiplyScalar(2.6) }) };
    this.ringPool = [];
    // küreler (Rüya Zinciri)
    this.orbGeo = new THREE.SphereGeometry(0.55, 16, 12);
    this.orbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2b0).multiplyScalar(2.2) });
    this.orbPool = [];
    this.items = [];
    this.slots = new Array(MAX).fill(null);
    this.time = 0;
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._c = new THREE.Color();
    this.chain = { next: 0, streak: 0, event: null };
  }

  reset() {
    for (const it of this.items) this._release(it);
    this.items.length = 0;
    this.chain = { next: 0, streak: 0, event: null };
  }

  add(spec) {
    const it = { ...spec, state: 'idle', t: Math.random() * 6 };
    if (spec.fromLane !== undefined) it.x = crossoverX(laneX(spec.fromLane), laneX(spec.lane), spec.t);
    else it.x = laneX(spec.lane);
    if (spec.kind === 'crystal') {
      const slot = this.slots.indexOf(null);
      if (slot < 0) return null;
      this.slots[slot] = it;
      it.slot = slot;
      it.color = new THREE.Color(CRYSTAL_INFO[spec.variant]?.color ?? 0xffffff);
    } else if (spec.kind === 'ring') {
      it.obj = this.ringPool.pop() || new THREE.Mesh(this.ringGeo, this.ringMat.speed);
      it.obj.material = this.ringMat[spec.variant] || this.ringMat.speed;
      it.obj.visible = true;
      it.obj.scale.setScalar(1);
      it.obj.position.set(it.x, 2.4, -spec.d);
      this.group.add(it.obj);
    } else if (spec.kind === 'orb') {
      it.obj = this.orbPool.pop() || new THREE.Mesh(this.orbGeo, this.orbMat);
      it.obj.visible = true;
      it.obj.scale.setScalar(1);
      it.obj.position.set(it.x, 1.6, -spec.d);
      this.group.add(it.obj);
    }
    this.items.push(it);
    return it;
  }

  _release(it) {
    if (it.kind === 'crystal' && it.slot !== undefined) {
      this.mesh.setMatrixAt(it.slot, ZERO);
      this.hSize[it.slot] = 0;
      this.slots[it.slot] = null;
    } else if (it.obj) {
      this.group.remove(it.obj);
      it.obj.visible = false;
      (it.kind === 'ring' ? this.ringPool : this.orbPool).push(it.obj);
    }
  }

  clearAfter(d) {
    this.items = this.items.filter((it) => {
      if (it.d >= d) {
        this._release(it);
        return false;
      }
      return true;
    });
  }

  /**
   * @param {Array} out toplanan öğeler { kind, variant, ... }
   */
  update(dt, o, out) {
    this.time += dt;
    const t = this.time;
    const trainX = o.path.xAt(o.trainD);
    const m = this._m;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      const rem = it.d - o.trainD;
      if (rem < -GAME.cleanupBehind || (it.state === 'gone' && it.gt > 0.5)) {
        this._release(it);
        this.items.splice(i, 1);
        continue;
      }
      it.t += dt;
      if (it.kind === 'crystal') {
        let y = 1.5 + Math.sin(it.t * 2.6) * 0.25;
        let sc = it.variant === 'prism' ? 1.25 : 1;
        if (it.state === 'flying') {
          it.ft += dt;
          const k = Math.min(1, it.ft / 0.25);
          it.x += (o.trainPos.x - it.x) * k;
          it.d += (o.trainD - 3 - it.d) * k;
          y += k * 1.5;
          sc *= 1 - k * 0.8;
          if (k >= 1) {
            it.state = 'gone';
            it.gt = 1;
          }
        } else if (it.state === 'gone') {
          sc = 0;
          it.gt += dt;
        } else {
          const near = Math.abs(trainX - it.x) < 2.2 && rem <= 1.5 && rem > -2.5;
          if (near) {
            it.state = 'gone';
            it.ft = 0;
            it.gt = 0;
            out.push(it);
            this.particles.sparkle(it.x, y, -it.d, it.color.getHex(), 24);
          }
        }
        this._e.set(0, it.t * 2.2, 0);
        this._q.setFromEuler(this._e);
        this._v.set(it.x, y, -it.d);
        this._s.setScalar(Math.max(0.0001, sc));
        m.compose(this._v, this._q, this._s);
        this.mesh.setMatrixAt(it.slot, m);
        let c = this._c.copy(it.color);
        if (it.variant === 'prism') c.setHSL((t * 0.3 + it.t * 0.1) % 1, 0.8, 0.7);
        c.multiplyScalar(2.2);
        this.mesh.setColorAt(it.slot, c);
        const s = it.slot;
        this.hPos[s * 3] = it.x;
        this.hPos[s * 3 + 1] = y;
        this.hPos[s * 3 + 2] = -it.d;
        this.hCol[s * 3] = c.r * 0.35;
        this.hCol[s * 3 + 1] = c.g * 0.35;
        this.hCol[s * 3 + 2] = c.b * 0.35;
        this.hSize[s] = sc > 0.01 ? 3.6 * sc : 0;
      } else if (it.kind === 'orb') {
        if (it.state === 'idle') {
          it.obj.position.y = 1.6 + Math.sin(it.t * 3) * 0.3;
          it.obj.scale.setScalar(1 + Math.sin(it.t * 6) * 0.12);
          if (rem <= 1.2) {
            const hit = Math.abs(trainX - it.x) < 2.2;
            it.state = 'gone';
            it.gt = 0;
            if (hit) {
              out.push(it);
              this.particles.sparkle(it.x, 1.6, -it.d, 0xfff2b0, 20);
            } else {
              out.push({ ...it, missed: true });
            }
          }
        } else {
          it.gt += dt;
          it.obj.scale.setScalar(Math.max(0.01, 1 - it.gt * 4));
        }
      } else if (it.kind === 'ring') {
        it.obj.rotation.z = it.t * 1.5;
        if (it.state === 'idle' && rem <= 0.5) {
          it.state = 'gone';
          it.gt = 0;
          if (Math.abs(trainX - it.x) < 1.8) {
            out.push(it);
            this.particles.sparkle(it.x, 2.4, -it.d, it.variant === 'cosmic' ? 0xc8a8ff : 0x7affd8, 40);
          }
        } else if (it.state === 'gone') {
          it.gt += dt;
          it.obj.scale.setScalar(1 + it.gt * 2);
        }
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
    const g = this.halos.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.aColor.needsUpdate = true;
    g.attributes.aSize.needsUpdate = true;
    this.haloUniforms.uPixelRatio.value = o.pixelRatio || 1;
  }

  get count() {
    return this.items.length;
  }
}
