// Üçüncü şahıs takip kamerası: hıza göre FOV, makaslarda roll, çarpışmada sarsıntı,
// Rüya Odağı ve biyom geçişinde sinematik hareket, çok hafif doğal titreşim.
import * as THREE from 'three';

const tmp = new THREE.Vector3();

export class FollowCamera {
  constructor(aspect) {
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.06, 1400);
    this.offset = new THREE.Vector3(0, 7.4, 22.5);
    this.lookAhead = new THREE.Vector3(0, 1.2, -22);
    this.pos = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.shakeAmp = 0;
    this.shakeTime = 0;
    this.roll = 0;
    this.rollTarget = 0;
    this.fovBase = 62;
    this.fovExtra = 0;
    this.cinematic = 0; // 0..1 Rüya Odağı
    this.gate = 0; // 0..1 biyom geçişi
    this.menuOrbit = 0; // 0..1 ana menü sahnesi
    this.time = 0;
    this.shakeEnabled = true;
    this.initialized = false;
  }

  setAspect(a) {
    this.camera.aspect = a;
    this.camera.updateProjectionMatrix();
  }

  shake(amount = 0.6) {
    if (!this.shakeEnabled) amount *= 0.15;
    this.shakeAmp = Math.max(this.shakeAmp, amount);
  }

  snap(train) {
    this.initialized = false;
    this.update(0.016, train, 0, 22);
  }

  /**
   * @param {number} dt
   * @param {{x:number,y:number,z:number,heading:number}} train  tren ön konumu
   * @param {number} slope  yanal eğim (roll için)
   * @param {number} speed
   */
  update(dt, train, slope, speed) {
    this.time += dt;
    const t = this.time;
    // Roll: makas geçişinde dönüş yönüne hafif eğim
    this.rollTarget = THREE.MathUtils.clamp(-slope * 0.35, -0.09, 0.09);
    this.roll += (this.rollTarget - this.roll) * Math.min(1, dt * 4);

    // İstenen konum
    const cin = this.cinematic;
    const gate = this.gate;
    const orbit = this.menuOrbit;
    const ox = this.offset.x + Math.sin(t * 0.35) * 1.4 * cin + Math.sin(t * 0.12) * 7 * orbit;
    const oy = this.offset.y - 1.2 * cin - 1.1 * gate + 1.2 * orbit + Math.sin(t * 0.2) * 0.8 * orbit;
    const oz = this.offset.z - 2.5 * cin - 3.2 * gate + 4 * orbit;
    tmp.set(train.x * 0.72 + ox, train.y + oy, train.z + oz);

    if (!this.initialized) {
      this.pos.copy(tmp);
      this.initialized = true;
    } else {
      const kx = Math.min(1, dt * 5.5);
      const kz = Math.min(1, dt * 14);
      this.pos.x += (tmp.x - this.pos.x) * kx;
      this.pos.y += (tmp.y - this.pos.y) * Math.min(1, dt * 4);
      this.pos.z += (tmp.z - this.pos.z) * kz;
    }

    // Bakış noktası
    const lx = train.x * 0.85 + this.lookAhead.x;
    const ly = train.y + this.lookAhead.y + 0.5 * gate;
    const lz = train.z + this.lookAhead.z - 6 * gate;
    this.look.set(lx, ly, lz);

    // Sarsıntı + doğal titreşim
    this.shakeAmp = Math.max(0, this.shakeAmp - dt * 1.8);
    this.shakeTime += dt * 38;
    const s = this.shakeAmp * this.shakeAmp;
    const idle = 0.025 + speed * 0.0009;
    const jx = Math.sin(this.shakeTime * 1.3) * s + Math.sin(t * 13.7) * idle * 0.4;
    const jy = Math.cos(this.shakeTime * 1.7) * s + Math.sin(t * 17.3 + 1.2) * idle * 0.5;

    this.camera.position.set(this.pos.x + jx, this.pos.y + jy, this.pos.z);
    this.camera.lookAt(this.look);
    this.camera.rotateZ(this.roll + Math.sin(this.shakeTime) * s * 0.03);

    // FOV: hız, odak, geçiş
    const fov = this.fovBase + Math.max(0, speed - 20) * 0.45 + this.fovExtra + gate * 9 - cin * 5;
    if (Math.abs(fov - this.camera.fov) > 0.01) {
      this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 3);
      this.camera.updateProjectionMatrix();
    }
  }
}
