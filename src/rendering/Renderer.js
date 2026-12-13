// WebGL renderer, yeniden boyutlandırma ve uyarlanabilir çözünürlük.
import * as THREE from 'three';
import { QUALITY } from '../config/gameConfig.js';

export class Renderer {
  constructor(container) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = false;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.domElement.id = 'game-canvas';
    container.appendChild(this.renderer.domElement);
    this.qualityName = 'high';
    this.quality = QUALITY.high;
    this.scale = 1; // uyarlanabilir çözünürlük çarpanı
    this.listeners = new Set();
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      console.error('[Renderer] WebGL bağlamı kaybedildi.');
    });
    this.resize();
  }

  get domElement() {
    return this.renderer.domElement;
  }

  onResize(fn) {
    this.listeners.add(fn);
  }

  setQuality(name) {
    this.qualityName = name;
    this.quality = QUALITY[name] || QUALITY.medium;
    this.renderer.shadowMap.enabled = this.quality.shadows;
    this.scale = 1;
    this.resize();
  }

  get pixelRatio() {
    const q = this.quality;
    const base = Math.min((window.devicePixelRatio || 1) * (q.supersample || 1), q.maxPixelRatio, q.pixelRatio);
    return Math.max(0.5, base * this.scale);
  }

  /** Uyarlanabilir çözünürlük: FPS düşükse ölçeği azalt. */
  setScale(s) {
    const clamped = Math.max(0.75, Math.min(1, s)); // %75'in altı belirgin bulanıklaştırır
    if (Math.abs(clamped - this.scale) < 0.01) return;
    this.scale = clamped;
    this.resize();
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.width = w;
    this.height = h;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = w + 'px';
    this.renderer.domElement.style.height = h + 'px';
    for (const fn of this.listeners) fn(w, h, this.renderer.getPixelRatio());
  }

  info() {
    const i = this.renderer.info;
    return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs ? i.programs.length : 0 };
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.renderer.dispose();
  }
}
