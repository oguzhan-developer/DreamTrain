// Sahne ışıkları: gökyüzü yarımküre ışığı, güneş (yönlü, gölgeli), trenin far ışığı ve odak aurası.
import * as THREE from 'three';

export class Lighting {
  constructor(scene) {
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.0);
    scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xffffff, 1.5);
    this.sun.position.set(30, 60, 20);
    this.sun.castShadow = false;
    this.sun.shadow.mapSize.set(1024, 1024);
    const sc = this.sun.shadow.camera;
    sc.left = -22;
    sc.right = 22;
    sc.top = 22;
    sc.bottom = -22;
    sc.near = 1;
    sc.far = 140;
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.02;
    scene.add(this.sun);
    scene.add(this.sun.target);

    // Dolgu ışığı: kamera tarafından trene vurur (arkadan bakarken gövde okunur kalsın)
    this.fill = new THREE.DirectionalLight(0xffffff, 0.9);
    scene.add(this.fill);
    scene.add(this.fill.target);

    // Far: önündeki rayları aydınlatır, karanlık biyomlarda belirgin
    this.headlight = new THREE.SpotLight(0xfff0c8, 0, 120, Math.PI / 7, 0.45, 1.2);
    scene.add(this.headlight);
    scene.add(this.headlight.target);

    // Rüya Odağı / hasar için treni saran ışık
    this.aura = new THREE.PointLight(0x9fd8ff, 0, 18, 2);
    scene.add(this.aura);

    this.sunOffset = new THREE.Vector3(30, 60, 20);
    this.headlightBase = 0;
    this.auraTarget = 0;
    this.auraColor = new THREE.Color(0x9fd8ff);
  }

  setShadows(enabled) {
    this.sun.castShadow = enabled;
  }

  apply(p) {
    this.hemi.color.copy(p.hemiSky);
    this.hemi.groundColor.copy(p.hemiGround);
    this.hemi.intensity = p.hemiIntensity;
    this.sun.color.copy(p.dirColor);
    this.sun.intensity = p.dirIntensity;
    this.fill.color.copy(p.hemiSky);
    this.fill.intensity = 0.55 + p.hemiIntensity * 0.35;
    // Güneş yönünü gökyüzündeki güneşe yakın tut
    this.sunOffset.set(p.sunDir.x * 60, Math.max(25, p.sunDir.y * 120), p.sunDir.z * 60 + 40);
    // Karanlık biyomlarda far daha güçlü
    const lum = p.hemiIntensity * (p.skyHorizon.r + p.skyHorizon.g + p.skyHorizon.b) / 3;
    this.headlightBase = THREE.MathUtils.clamp(2.2 - lum * 3.2, 0.4, 2.4) * 60;
  }

  update(dt, trainPos, darkness = 0) {
    this.sun.position.copy(trainPos).add(this.sunOffset);
    this.sun.target.position.copy(trainPos);
    this.fill.position.set(trainPos.x + 4, trainPos.y + 10, trainPos.z + 30);
    this.fill.target.position.copy(trainPos);
    this.headlight.position.set(trainPos.x, trainPos.y + 2.6, trainPos.z - 4.5);
    this.headlight.target.position.set(trainPos.x, 0, trainPos.z - 40);
    this.headlight.intensity = this.headlightBase * (1 + darkness * 2.5);
    this.aura.position.set(trainPos.x, trainPos.y + 2, trainPos.z);
    this.aura.color.copy(this.auraColor);
    this.aura.intensity += (this.auraTarget - this.aura.intensity) * Math.min(1, dt * 6);
  }
}
