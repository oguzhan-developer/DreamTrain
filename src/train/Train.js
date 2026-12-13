// Tren: lokomotif + vagonlar + kalkan + buhar/kıvılcım efektleri. Konum TrainPath'ten okunur.
import * as THREE from 'three';
import { buildLocomotive, DRIVER_R } from './Locomotive.js';
import { WagonManager } from './WagonManager.js';
import { TrainAnimation } from './TrainAnimation.js';
import { TRAIN_SKINS } from './TrainSkins.js';

const shieldVert = /* glsl */ `
varying vec3 vN; varying vec3 vV;
void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const shieldFrag = /* glsl */ `
uniform float uTime; uniform float uStrength; uniform vec3 uColor;
varying vec3 vN; varying vec3 vV;
void main(){
  float f = pow(1.0 - abs(dot(vN, vV)), 2.5);
  float bands = 0.6 + 0.4 * sin(vN.y * 18.0 + uTime * 4.0);
  float a = f * bands * uStrength;
  gl_FragColor = vec4(uColor * (1.5 + f), a);
}`;

const LOCO_FRONT = 5.45;
const LOCO_SPAN = 9.6;

export class Train {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;
    this.loco = buildLocomotive();
    scene.add(this.loco.group);
    this.wagons = new WagonManager(scene, this.loco.mats);
    this.anim = new TrainAnimation();
    this.shieldUniforms = { uTime: { value: 0 }, uStrength: { value: 0 }, uColor: { value: new THREE.Color(0x8fd8ff) } };
    this.shield = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 20),
      new THREE.ShaderMaterial({ uniforms: this.shieldUniforms, vertexShader: shieldVert, fragmentShader: shieldFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this.shield.userData.procedural = 'efekt (kalkan balonu)'; // ışıldayan shader küresi: model değil, görsel efekt
    this.shield.scale.set(3.2, 3.2, 7.2);
    this.shield.renderOrder = 7;
    scene.add(this.shield);
    this.wheelAngle = 0;
    this.steamColor = new THREE.Color(0xffffff);
    this.steamTimer = 0;
    this.chuffPhase = 0;
    this.sparkTimer = 0;
    this.front = new THREE.Vector3();
    this.heading = 0;
    this.slope = 0;
    this._v = new THREE.Vector3();
    this.skin = TRAIN_SKINS.brass;
    this.setSkin('brass');
    this.onChuff = null;
    this.visible = true;
    this._path = null;
    this._xAt = (dd) => this._path.sampleHistory(dd);
  }

  setSkin(id) {
    this.skin = TRAIN_SKINS[id] || TRAIN_SKINS.brass;
    this.loco.applySkin(this.skin);
  }

  setPalette(p) {
    this.steamColor.set(this.skin.steam ?? p.steam);
    this.wagons.setWindowColor(p.window);
  }

  reset() {
    this.anim.reset();
    this.wagons.reset();
    this.wheelAngle = 0;
  }

  setVisible(v) {
    this.visible = v;
    this.loco.group.visible = v;
    this.wagons.group.visible = v;
  }

  /**
   * @param {number} dt
   * @param {object} s { trainD, path, speed, shield, invulnerable, dead }
   */
  update(dt, s) {
    const path = s.path;
    const d = s.trainD;
    const xf = path.xAt(d);
    const xr = path.sampleHistory(d - LOCO_SPAN);
    this.slope = path.slopeAt(d);
    this.anim.update(dt, { speed: s.speed, slope: this.slope, dead: s.dead });
    const pose = this.anim.pose();
    const g = this.loco.group;
    const centerD = d - LOCO_FRONT;
    const xc = xf + (xr - xf) * (LOCO_FRONT / LOCO_SPAN);
    g.position.set(xc, pose.bob, -centerD);
    this.heading = -Math.atan2(xf - xr, LOCO_SPAN);
    g.rotation.set(pose.pitch, this.heading + pose.yawJitter, pose.roll);
    this.front.set(xf, 0, -d);

    this.wheelAngle += (s.speed * dt) / DRIVER_R;
    this.loco.animate(this.wheelAngle);
    this._path = path;
    this.wagons.update(dt, d, this._xAt, this.wheelAngle, pose.bob * 0.6);

    // Hasar parlaması: gövde malzemelerine kırmızı emissive
    const hit = this.anim.hit;
    const em = this.loco.mats.body.emissive;
    em.setRGB(hit * 0.9, 0, 0);
    this.loco.mats.trim.emissive.setRGB(hit * 0.5, this.anim.gate * 0.4, this.anim.gate * 0.3);

    // Kalkan balonu
    this.shieldUniforms.uTime.value += dt;
    const shieldTarget = Math.max(s.shield > 0 ? 0.45 : 0, s.invulnerable > 0 ? 0.25 * (Math.sin(this.anim.time * 30) > 0 ? 1 : 0) : 0);
    this.shieldUniforms.uStrength.value += (shieldTarget - this.shieldUniforms.uStrength.value) * Math.min(1, dt * 8);
    this.shield.visible = this.shieldUniforms.uStrength.value > 0.01 && this.visible;
    this.shield.position.set(xc, 2.4, -(d - 4.6));
    this.shield.rotation.y = this.heading;
    this.shieldUniforms.uColor.value.set(s.shield > 0 ? 0x8fffd0 : 0xff8a8a);

    // Buhar: sürekli tüten ve tekerlek dönüşüne bağlı "çuf" atışları
    if (this.visible && !s.dead) this._emitSteam(dt, s.speed);
    // Kıvılcımlar
    this.sparkTimer -= dt;
    const switching = Math.abs(this.slope) > 0.05;
    if (this.visible && this.sparkTimer <= 0 && (switching || Math.random() < 0.02)) {
      this.sparkTimer = switching ? 0.04 : 0.3;
      const side = Math.random() < 0.5 ? -1 : 1;
      this._v.set(side * 1.1, 0.25, -1).applyEuler(g.rotation).add(g.position);
      this.particles.glow.emit({ x: this._v.x, y: 0.25, z: this._v.z, count: switching ? 6 : 3, speed: 5, spread: [1, 0.6, 0.6], dir: [side * 0.4, 0.8, 1.2], color: 0xffc46a, color2: 0xffffff, life: 0.35, size: 0.22, sizeEnd: 0.02, gravity: 18, drag: 1 });
    }
  }

  /** Varış: tekerleklerin iki yanından fren buharı fışkırır */
  brakeSteam() {
    const g = this.loco.group;
    for (const side of [-1, 1]) for (const z of [-2.6, 0.2, 2.4]) {
      this._v.set(side * 1.25, 0.45, z).applyEuler(g.rotation).add(g.position);
      this.particles.soft.emit({ x: this._v.x, y: this._v.y, z: this._v.z, count: 7, speed: 2.4, spread: [0.3, 0.2, 0.5], dir: [side * 2.2, 0.9, 0], color: 0xf2f2f2, life: 1.8, size: 0.6, sizeEnd: 2.8, gravity: -0.5, drag: 1.4, alpha: 0.5 });
    }
  }

  _emitSteam(dt, speed) {
    const g = this.loco.group;
    this._v.copy(this.loco.chimneyLocal).applyEuler(g.rotation).add(g.position);
    const c = this.steamColor.getHex();
    this.steamTimer -= dt;
    if (this.steamTimer <= 0) {
      this.steamTimer = 0.05;
      this.particles.soft.emit({ x: this._v.x, y: this._v.y, z: this._v.z, count: 2, speed: 1.6, spread: [0.4, 0.2, 0.4], dir: [0, 1.6, speed * 0.04], color: c, life: 1.3, size: 0.7, sizeEnd: 2.4, gravity: -0.6, drag: 0.8, alpha: 0.35 });
    }
    // çuf: her tekerlek turunda 4 atış
    const phase = Math.floor((this.wheelAngle / (Math.PI * 2)) * 4);
    if (phase !== this.chuffPhase) {
      this.chuffPhase = phase;
      this.particles.soft.emit({ x: this._v.x, y: this._v.y + 0.2, z: this._v.z, count: 5, speed: 3, spread: [0.5, 0.3, 0.5], dir: [0, 2.2, speed * 0.05], color: c, life: 1.1, size: 0.9, sizeEnd: 3.0, gravity: -0.8, drag: 1.2, alpha: 0.45 });
      this.onChuff?.();
    }
  }

  /** Çarpışma efekti */
  hitEffect() {
    this.anim.triggerHit();
    const p = this.front;
    this.particles.debris(p.x, 1.5, p.z - 1);
  }

  gateEffect() {
    this.anim.triggerGate();
  }

  chimneyWorld(out) {
    return out.copy(this.loco.chimneyLocal).applyEuler(this.loco.group.rotation).add(this.loco.group.position);
  }
}
