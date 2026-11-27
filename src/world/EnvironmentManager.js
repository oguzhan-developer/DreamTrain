// Ortam yöneticisi: palet durumunu gökyüzü, sis, ışıklar, zemin, parçacıklar ve bloom'a uygular.
import * as THREE from 'three';
import { Sky } from '../rendering/Sky.js';
import { Ground } from './Ground.js';

export class EnvironmentManager {
  constructor(scene, lighting, particles) {
    this.scene = scene;
    this.lighting = lighting;
    this.particles = particles;
    this.sky = new Sky();
    this.ground = new Ground();
    scene.add(this.sky.mesh, this.ground.mesh);
    this.fog = new THREE.FogExp2(0xffffff, 0.006);
    scene.fog = this.fog;
    this.fogBoost = 0; // kum fırtınası, kar fırtınası vb.
    this.fogBoostTarget = 0;
    this.darkness = 0; // karanlık geçit
    this.darknessTarget = 0;
    this.exposure = 1;
    this.bloom = 0.6;
    this._fogCol = new THREE.Color();
  }

  apply(p, dt) {
    this.sky.apply(p);
    this.lighting.apply(p);
    this.ground.applyLight(p);
    this.fogBoost += (this.fogBoostTarget - this.fogBoost) * Math.min(1, dt * 1.2);
    this.darkness += (this.darknessTarget - this.darkness) * Math.min(1, dt * 1.5);
    this._fogCol.copy(p.fogColor).multiplyScalar(1 - this.darkness * 0.85);
    this.fog.color.copy(this._fogCol);
    this.fog.density = p.fogDensity * (1 + this.fogBoost) * (1 + this.darkness * 0.6);
    this.lighting.hemi.intensity = p.hemiIntensity * (1 - this.darkness * 0.8);
    this.lighting.sun.intensity = p.dirIntensity * (1 - this.darkness * 0.85);
    this.exposure = p.exposure;
    this.bloom = p.bloom;
  }

  update(dt, camera) {
    this.sky.update(dt, camera);
    this.ground.update(dt, camera);
  }
}
