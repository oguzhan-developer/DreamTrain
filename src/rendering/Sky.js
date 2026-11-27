// Gökyüzü kubbesi: gradyan, güneş/ay diski, yıldızlar, bulut tülleri ve aurora — tek shader.
import * as THREE from 'three';

const vert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  gl_Position.z = gl_Position.w; // her zaman en arkada
}`;

const frag = /* glsl */ `
uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uBottom;
uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uSunSize; uniform float uSunGlow;
uniform float uStars; uniform float uCloud; uniform float uTime;
uniform float uAurora; uniform vec3 uAuroraColor; uniform vec3 uTint; uniform float uTintAmount;
uniform float uFlash;
varying vec3 vDir;

float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }

void main() {
  vec3 dir = normalize(vDir);
  float h = dir.y;
  vec3 col = h > 0.0 ? mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.55)) : mix(uHorizon, uBottom, pow(clamp(-h, 0.0, 1.0), 0.45));

  // Yıldızlar
  if (uStars > 0.001) {
    vec3 p = dir * 220.0;
    vec3 cell = floor(p);
    float r = hash(cell);
    if (r > 0.982) {
      vec3 c = cell + 0.5 + (vec3(hash(cell + 1.3), hash(cell + 2.7), hash(cell + 4.1)) - 0.5) * 0.6;
      float dd = length(p - c);
      float tw = 0.65 + 0.35 * sin(uTime * (1.5 + r * 4.0) + r * 60.0);
      float s = smoothstep(0.42, 0.0, dd) * tw * uStars * smoothstep(-0.05, 0.25, h);
      col += vec3(0.85 + r * 0.15, 0.9, 1.0) * s * 1.6;
    }
    // samanyolu tülü
    float band = exp(-pow(dot(dir, normalize(vec3(0.3, 0.8, -0.5))) * 3.2, 2.0));
    col += uTop * 0.0 + vec3(0.45, 0.4, 0.75) * band * fbm(dir.xz * 6.0 + dir.y * 3.0) * 0.35 * uStars * smoothstep(0.0, 0.3, h);
  }

  // Güneş / ay
  float sd = max(dot(dir, normalize(uSunDir)), 0.0);
  float disc = smoothstep(cos(uSunSize), cos(uSunSize * 0.82), sd);
  col = mix(col, uSunColor * 2.4, disc * step(0.0001, uSunSize));
  col += uSunColor * (pow(sd, 48.0) * 0.55 + pow(sd, 6.0) * 0.22) * uSunGlow;

  // Bulut tülleri
  if (uCloud > 0.001 && h > -0.02) {
    vec2 uv = dir.xz / (h + 0.18) * 1.4 + vec2(uTime * 0.012, uTime * 0.004);
    float n = fbm(uv);
    float c = smoothstep(0.48, 0.78, n) * uCloud * smoothstep(-0.02, 0.18, h);
    vec3 cc = mix(uHorizon, vec3(1.0), 0.55) + uSunColor * pow(sd, 4.0) * 0.4;
    col = mix(col, cc, c * 0.75);
  }

  // Aurora
  if (uAurora > 0.001 && h > 0.05) {
    float x = atan(dir.x, -dir.z);
    float wave = sin(x * 3.0 + uTime * 0.25 + fbm(vec2(x * 2.0, uTime * 0.05)) * 4.0);
    float y = h - 0.32 - wave * 0.08;
    float a = exp(-y * y * 90.0) * (0.6 + 0.4 * fbm(vec2(x * 9.0, uTime * 0.2)));
    col += uAuroraColor * a * uAurora * 1.4;
  }

  col = mix(col, uTint, uTintAmount * smoothstep(-0.1, 0.5, h));
  col += vec3(uFlash);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Sky {
  constructor() {
    this.uniforms = {
      uTop: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uBottom: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 0.3, -1) },
      uSunColor: { value: new THREE.Color() },
      uSunSize: { value: 0.03 },
      uSunGlow: { value: 0.5 },
      uStars: { value: 0 },
      uCloud: { value: 0 },
      uTime: { value: 0 },
      uAurora: { value: 0 },
      uAuroraColor: { value: new THREE.Color(0x5affb0) },
      uTint: { value: new THREE.Color() },
      uTintAmount: { value: 0 },
      uFlash: { value: 0 },
    };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: vert,
      fragmentShader: frag,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), this.material);
    this.mesh.renderOrder = -1000;
    this.mesh.frustumCulled = false;
    this.auroraTarget = 0;
    this.tintTarget = 0;
  }

  /** Palet değerlerini uygula (BiomeManager karışımı hesaplar). */
  apply(p) {
    const u = this.uniforms;
    u.uTop.value.copy(p.skyTop);
    u.uHorizon.value.copy(p.skyHorizon);
    u.uBottom.value.copy(p.skyBottom);
    u.uSunColor.value.copy(p.sunColor);
    u.uSunDir.value.copy(p.sunDir);
    u.uSunSize.value = p.sunSize;
    u.uSunGlow.value = p.sunGlow;
    u.uStars.value = p.stars;
    u.uCloud.value = p.cloudiness;
  }

  update(dt, camera) {
    this.uniforms.uTime.value += dt;
    this.mesh.position.copy(camera.position);
    const u = this.uniforms;
    u.uAurora.value += (this.auroraTarget - u.uAurora.value) * Math.min(1, dt * 0.8);
    u.uTintAmount.value += (this.tintTarget - u.uTintAmount.value) * Math.min(1, dt * 0.8);
  }
}
