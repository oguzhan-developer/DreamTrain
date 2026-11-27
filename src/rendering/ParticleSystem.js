// Parçacık sistemleri:
//  - AmbientParticles: biyom atmosfer parçacıkları (kar, kum, yağmur, kabarcık...). Tamamen GPU'da hareket eder,
//    kamera çevresindeki bir kutuda sarılır (wrap) → CPU maliyeti sıfır.
//  - BurstParticles: buhar, kıvılcım, toplama ışıltısı, çarpışma parçaları. CPU havuzlu, tek çizim çağrısı.
import * as THREE from 'three';

const ambientVert = /* glsl */ `
attribute vec4 aSeed;
uniform vec3 uCenter; uniform vec3 uBox; uniform float uTime; uniform vec3 uVel; uniform float uSway;
uniform float uSize; uniform float uPixelRatio; uniform float uShape;
varying float vMix; varying float vAlpha; varying float vRot;
void main() {
  vec3 p = aSeed.xyz * uBox + uVel * uTime * (0.7 + aSeed.w * 0.6);
  p.x += sin(uTime * (0.6 + aSeed.w) + aSeed.y * 30.0) * uSway;
  p.y += cos(uTime * (0.5 + aSeed.w * 0.7) + aSeed.x * 20.0) * uSway * 0.5;
  vec3 rel = mod(p - uCenter + uBox * 0.5, uBox) - uBox * 0.5;
  vec3 world = uCenter + rel;
  vec4 mv = modelViewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mv;
  float edge = min(min(uBox.x * 0.5 - abs(rel.x), uBox.y * 0.5 - abs(rel.y)), uBox.z * 0.5 - abs(rel.z));
  vAlpha = smoothstep(0.0, 6.0, edge);
  vMix = aSeed.w;
  vRot = aSeed.w * 6.2831 + uTime * (0.8 + aSeed.x);
  float s = uSize * (0.6 + aSeed.w * 0.8);
  gl_PointSize = s * uPixelRatio * (320.0 / max(1.0, -mv.z));
}`;

const ambientFrag = /* glsl */ `
uniform vec3 uColor; uniform vec3 uColor2; uniform float uShape; uniform float uOpacity;
varying float vMix; varying float vAlpha; varying float vRot;
void main() {
  vec2 pc = gl_PointCoord - 0.5;
  float a = 0.0;
  if (uShape < 0.5) { // nokta
    a = smoothstep(0.5, 0.0, length(pc));
  } else if (uShape < 1.5) { // çizgi (yağmur/kum)
    a = smoothstep(0.06, 0.0, abs(pc.x)) * smoothstep(0.5, 0.1, abs(pc.y));
  } else if (uShape < 2.5) { // yıldız ışıltısı
    float cross = max(smoothstep(0.08, 0.0, abs(pc.x)) * smoothstep(0.5, 0.0, abs(pc.y)), smoothstep(0.08, 0.0, abs(pc.y)) * smoothstep(0.5, 0.0, abs(pc.x)));
    a = max(cross, smoothstep(0.22, 0.0, length(pc)));
  } else if (uShape < 3.5) { // yaprak
    float c = cos(vRot), s = sin(vRot);
    vec2 q = vec2(c * pc.x - s * pc.y, s * pc.x + c * pc.y);
    a = smoothstep(0.02, -0.02, length(q * vec2(1.0, 2.2)) - 0.36);
  } else if (uShape < 4.5) { // kabarcık
    float d = length(pc);
    a = smoothstep(0.08, 0.0, abs(d - 0.38)) + smoothstep(0.12, 0.0, length(pc - vec2(-0.14, 0.14))) * 0.8;
  } else { // sayfa / kâğıt
    float c = cos(vRot), s = sin(vRot);
    vec2 q = vec2(c * pc.x - s * pc.y, s * pc.x + c * pc.y);
    a = step(abs(q.x), 0.32) * step(abs(q.y), 0.22);
  }
  a *= vAlpha * uOpacity;
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(uColor, uColor2, vMix), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class AmbientParticles {
  constructor(max = 1600) {
    this.max = max;
    const g = new THREE.BufferGeometry();
    const seeds = new Float32Array(max * 4);
    for (let i = 0; i < max * 4; i++) seeds[i] = Math.random();
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 3), 3));
    this.uniforms = {
      uCenter: { value: new THREE.Vector3() },
      uBox: { value: new THREE.Vector3(80, 34, 120) },
      uTime: { value: 0 },
      uVel: { value: new THREE.Vector3() },
      uSway: { value: 0 },
      uSize: { value: 0.3 },
      uPixelRatio: { value: 1 },
      uShape: { value: 0 },
      uColor: { value: new THREE.Color() },
      uColor2: { value: new THREE.Color() },
      uOpacity: { value: 1 },
    };
    this.materials = {
      normal: new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: ambientVert, fragmentShader: ambientFrag, transparent: true, depthWrite: false }),
      additive: new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: ambientVert, fragmentShader: ambientFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    };
    this.points = new THREE.Points(g, this.materials.normal);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.qualityScale = 1;
    this.desired = 600;
    this.fade = 1;
    this.pending = null;
    this.extraDensity = 1;
  }

  setQuality(scale) {
    this.qualityScale = scale;
    this._applyCount();
  }

  _applyCount() {
    const n = Math.min(this.max, Math.round(this.desired * this.qualityScale * this.extraDensity));
    this.points.geometry.setDrawRange(0, n);
  }

  /** Biyom parçacık ayarı (geçişte yumuşak değişim). */
  configure(cfg, immediate = false) {
    if (immediate) this._apply(cfg);
    else this.pending = cfg;
  }

  _apply(cfg) {
    const u = this.uniforms;
    u.uColor.value.set(cfg.color);
    u.uColor2.value.set(cfg.color2);
    u.uSize.value = cfg.size;
    u.uShape.value = cfg.shape;
    u.uVel.value.set(cfg.vel[0], cfg.vel[1], cfg.vel[2]);
    u.uSway.value = cfg.sway;
    this.points.material = cfg.additive ? this.materials.additive : this.materials.normal;
    this.desired = cfg.count;
    this._applyCount();
  }

  setDensity(mult) {
    this.extraDensity = mult;
    this._applyCount();
  }

  update(dt, camera, pixelRatio) {
    const u = this.uniforms;
    u.uTime.value += dt;
    u.uPixelRatio.value = pixelRatio;
    // Kutunun merkezi kameranın biraz önünde
    camera.getWorldDirection(_dir);
    u.uCenter.value.copy(camera.position).addScaledVector(_dir, 30);
    if (this.pending) {
      this.fade -= dt * 2.5;
      if (this.fade <= 0) {
        this._apply(this.pending);
        this.pending = null;
        this.fade = 0;
      }
    } else if (this.fade < 1) {
      this.fade = Math.min(1, this.fade + dt * 1.5);
    }
    u.uOpacity.value = this.fade;
  }
}
const _dir = new THREE.Vector3();

// ------------------------------------------------------------------------------- patlama parçacıkları

const burstVert = /* glsl */ `
attribute vec4 aColor; attribute float aSize;
uniform float uPixelRatio;
varying vec4 vColor;
void main() {
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uPixelRatio * (320.0 / max(1.0, -mv.z));
}`;
const burstFrag = /* glsl */ `
varying vec4 vColor;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.05, d) * vColor.a;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor.rgb, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class BurstParticles {
  constructor(max = 1500, additive = false) {
    this.max = max;
    this.count = 0;
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.size = new Float32Array(max);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.size0 = new Float32Array(max);
    this.size1 = new Float32Array(max);
    this.alpha0 = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr = new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.posAttr);
    g.setAttribute('aColor', this.colAttr);
    g.setAttribute('aSize', this.sizeAttr);
    this.uniforms = { uPixelRatio: { value: 1 } };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: burstVert,
      fragmentShader: burstFrag,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    this.scale = 1;
    this._c = new THREE.Color();
  }

  /**
   * @param {object} o { x,y,z, count, speed, spread:[x,y,z], dir:[x,y,z], color, color2, life, size, sizeEnd, gravity, drag, alpha }
   */
  emit(o) {
    const n = Math.max(1, Math.round((o.count || 10) * this.scale));
    const c = this._c;
    for (let k = 0; k < n; k++) {
      if (this.count >= this.max) return;
      const i = this.count++;
      const sp = o.spread || [1, 1, 1];
      this.pos[i * 3] = o.x + (Math.random() - 0.5) * (o.jitter || 0);
      this.pos[i * 3 + 1] = o.y + (Math.random() - 0.5) * (o.jitter || 0);
      this.pos[i * 3 + 2] = o.z + (Math.random() - 0.5) * (o.jitter || 0);
      const sp0 = (o.speed ?? 4) * (0.5 + Math.random() * 0.8);
      const d = o.dir || [0, 0, 0];
      this.vel[i * 3] = (d[0] + (Math.random() - 0.5) * 2 * sp[0]) * sp0;
      this.vel[i * 3 + 1] = (d[1] + (Math.random() - 0.5) * 2 * sp[1]) * sp0;
      this.vel[i * 3 + 2] = (d[2] + (Math.random() - 0.5) * 2 * sp[2]) * sp0;
      c.set(o.color2 !== undefined && Math.random() < 0.5 ? o.color2 : o.color ?? 0xffffff);
      this.col[i * 4] = c.r;
      this.col[i * 4 + 1] = c.g;
      this.col[i * 4 + 2] = c.b;
      this.alpha0[i] = o.alpha ?? 1;
      this.col[i * 4 + 3] = this.alpha0[i];
      this.maxLife[i] = (o.life ?? 1) * (0.7 + Math.random() * 0.6);
      this.life[i] = this.maxLife[i];
      this.size0[i] = (o.size ?? 0.4) * (0.7 + Math.random() * 0.6);
      this.size1[i] = o.sizeEnd ?? this.size0[i] * 0.2;
      this.size[i] = this.size0[i];
      this.grav[i] = o.gravity ?? 0;
      this.drag[i] = o.drag ?? 0.5;
    }
  }

  clear() {
    this.count = 0;
    this.points.geometry.setDrawRange(0, 0);
  }

  update(dt, pixelRatio) {
    this.uniforms.uPixelRatio.value = pixelRatio;
    let i = 0;
    while (i < this.count) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        // son elemanla yer değiştir
        const j = --this.count;
        if (i !== j) this._move(j, i);
        continue;
      }
      const t = 1 - this.life[i] / this.maxLife[i];
      const dr = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i * 3] *= dr;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * dr - this.grav[i] * dt;
      this.vel[i * 3 + 2] *= dr;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.size[i] = this.size0[i] + (this.size1[i] - this.size0[i]) * t;
      this.col[i * 4 + 3] = this.alpha0[i] * (1 - t * t) * Math.min(1, t * 12 + 0.2);
      i++;
    }
    const g = this.points.geometry;
    g.setDrawRange(0, this.count);
    this.posAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true;
  }

  _move(from, to) {
    for (let k = 0; k < 3; k++) {
      this.pos[to * 3 + k] = this.pos[from * 3 + k];
      this.vel[to * 3 + k] = this.vel[from * 3 + k];
    }
    for (let k = 0; k < 4; k++) this.col[to * 4 + k] = this.col[from * 4 + k];
    this.size[to] = this.size[from];
    this.life[to] = this.life[from];
    this.maxLife[to] = this.maxLife[from];
    this.size0[to] = this.size0[from];
    this.size1[to] = this.size1[from];
    this.alpha0[to] = this.alpha0[from];
    this.grav[to] = this.grav[from];
    this.drag[to] = this.drag[from];
  }
}

export class ParticleSystem {
  constructor(scene) {
    this.ambient = new AmbientParticles(1600);
    this.soft = new BurstParticles(1400, false); // buhar, toz, duman
    this.glow = new BurstParticles(1600, true); // kıvılcım, ışıltı
    scene.add(this.ambient.points, this.soft.points, this.glow.points);
  }

  setQuality(q) {
    this.ambient.setQuality(q.particles);
    this.soft.scale = Math.max(0.4, q.particles);
    this.glow.scale = Math.max(0.4, q.particles);
  }

  /** Toplama ışıltısı */
  sparkle(x, y, z, color = 0xffe58a, count = 26, color2 = 0xffffff) {
    this.glow.emit({ x, y, z, count, speed: 5, spread: [1, 1, 1], dir: [0, 0.6, 0], color, color2, life: 0.8, size: 0.55, sizeEnd: 0.05, gravity: 3, drag: 2 });
  }

  /** Çarpışma parçaları */
  debris(x, y, z, color = 0xff8a4a) {
    this.glow.emit({ x, y, z, count: 40, speed: 9, spread: [1, 0.8, 1], dir: [0, 0.8, 0.4], color, color2: 0xffffff, life: 0.9, size: 0.5, sizeEnd: 0.05, gravity: 14, drag: 1 });
    this.soft.emit({ x, y, z, count: 22, speed: 4, spread: [1, 0.6, 1], dir: [0, 0.6, 0], color: 0x9a8a88, life: 1.4, size: 1.6, sizeEnd: 4, gravity: -0.6, drag: 1.5, alpha: 0.6 });
  }

  update(dt, camera, pixelRatio) {
    this.ambient.update(dt, camera, pixelRatio);
    this.soft.update(dt, pixelRatio);
    this.glow.update(dt, pixelRatio);
  }

  clearBursts() {
    this.soft.clear();
    this.glow.clear();
  }
}
