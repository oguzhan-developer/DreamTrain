// Son işlem zinciri: Render → Bloom → Final (vinyet, film grain, kromatik sapma, radyal hız bulanıklığı,
// hasar renk tonu, flaş, karanlık geçit) → Output (ACES tone mapping + sRGB).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Bozuk pikselleri (NaN/sonsuz/aşırı parlak) temizler; yoksa bloom bunları siyah kareler hâlinde yayar
const SanitizeShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      // NaN kendine eşit değildir; sonsuz/aşırı değerler de sınırlanır
      bool bad = !(c.r == c.r) || !(c.g == c.g) || !(c.b == c.b) || !(c.a == c.a);
      c = bad ? vec4(0.0, 0.0, 0.0, 1.0) : clamp(c, 0.0, 64.0);
      gl_FragColor = c;
    }`,
};

const FinalShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.3 },
    uGrain: { value: 0.01 },
    uAberration: { value: 0.0004 },
    uSharpen: { value: 0.35 },
    uSpeedBlur: { value: 0 },
    uDamage: { value: 0 },
    uFlash: { value: 0 },
    uFlashColor: { value: new THREE.Color(1, 1, 1) },
    uDark: { value: 0 },
    uResolution: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uVignette; uniform float uGrain;
    uniform float uAberration; uniform float uSpeedBlur; uniform float uDamage;
    uniform float uFlash; uniform vec3 uFlashColor; uniform float uDark; uniform vec2 uResolution; uniform float uSharpen;
    varying vec2 vUv;
    float rand(vec2 co) { return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 uv = vUv;
      vec2 c = uv - vec2(0.5, 0.46);
      float r = length(c);
      // Kromatik sapma (kenarlara doğru artar)
      float ab = uAberration * (1.0 + uDamage * 4.0) * r * 2.0;
      vec3 col;
      col.r = texture2D(tDiffuse, uv + c * ab).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - c * ab).b;
      // Keskinleştirme (komşu ortalamasından fark; komşuların min/max'ı ile sınırlanır: hale bırakmaz)
      if (uSharpen > 0.001) {
        vec2 px = 1.0 / uResolution;
        vec3 n = texture2D(tDiffuse, uv + vec2(0.0, px.y)).rgb;
        vec3 s = texture2D(tDiffuse, uv - vec2(0.0, px.y)).rgb;
        vec3 e = texture2D(tDiffuse, uv + vec2(px.x, 0.0)).rgb;
        vec3 w = texture2D(tDiffuse, uv - vec2(px.x, 0.0)).rgb;
        vec3 mn = min(min(n, s), min(e, w));
        vec3 mx = max(max(n, s), max(e, w));
        vec3 avg = (n + s + e + w) * 0.25;
        col = clamp(col + (col - avg) * uSharpen * 2.0, min(mn, col), max(mx, col));
      }
      // Radyal hız bulanıklığı — merkez net kalır, okunabilirlik korunur
      if (uSpeedBlur > 0.001) {
        vec3 acc = col;
        float amt = uSpeedBlur * smoothstep(0.18, 0.75, r);
        for (int i = 1; i < 6; i++) {
          float k = float(i) / 6.0;
          acc += texture2D(tDiffuse, uv - c * amt * k * 0.12).rgb;
        }
        col = acc / 6.0;
      }
      // Hasar: kırmızı kenar
      col = mix(col, col * vec3(1.4, 0.55, 0.5), uDamage * smoothstep(0.15, 0.8, r));
      // Karanlık geçit: merkez dışını kararta
      col *= mix(1.0, smoothstep(0.75, 0.12, r) * 0.9 + 0.08, uDark);
      // Vinyet
      col *= 1.0 - smoothstep(0.42, 1.05, r) * uVignette;
      // Film grain
      float g = rand(uv * uResolution + fract(uTime * 7.13)) - 0.5;
      col += g * uGrain;
      // Flaş (portal/warp)
      col = mix(col, uFlashColor * 1.5, clamp(uFlash, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export class PostProcessing {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.enabled = true;
    this.bloomEnabled = true;
    // Kenar yumuşatmalı (MSAA) HDR hedef: tarayıcının antialias'ı yalnız ekrana doğrudan çizimde çalışır,
    // efekt zinciri hedefe çizdiği için örnek sayısı burada verilir (setQuality ile değişir)
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, rt);
    this.renderPass = new RenderPass(scene, camera);
    // eşik 0.95: yalnız gerçekten parlak yüzeyler (lamba, ateş, işaret) parlar; açık gökyüzü ve pastel yüzeyler pus yapmaz
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.6, 0.35, 0.95);
    this.sanitize = new ShaderPass(SanitizeShader);
    this.final = new ShaderPass(FinalShader);
    this.output = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.sanitize);
    this.composer.addPass(this.bloom);
    this.composer.addPass(this.final);
    this.composer.addPass(this.output);
    this.u = this.final.uniforms;
    this.bloomBase = 0.6;
    this.bloomBoost = 0;
    // Sade efektler (düşük kalite) için DOM katmanı
    this.overlay = document.getElementById('fx-overlay');
  }

  setSize(w, h, pr) {
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    const bloomScale = this.bloomHalf ? 0.5 : 1;
    this.bloom.resolution.set(w * pr * bloomScale, h * pr * bloomScale);
    this.u.uResolution.value.set(w * pr, h * pr);
  }

  setQuality(q) {
    this.enabled = q.post;
    this.bloomEnabled = q.bloom;
    this.bloom.enabled = q.bloom;
    this.bloomHalf = (q.msaa ?? 0) < 4;
    this.u.uSharpen.value = q.sharpen ?? 0;
    const n = q.msaa ?? 0;
    for (const t of [this.composer.renderTarget1, this.composer.renderTarget2]) {
      if (t.samples !== n) {
        t.samples = n;
        t.dispose(); // örnek sayısı değişince hedef yeniden kurulur
      }
    }
  }

  setBloomStrength(s) {
    // parlama kısık: biyom değerinin ~%55'i, en fazla 0.55 (parlak biyomlarda HUD yazısı okunabilsin)
    s = Math.min(0.55, s * 0.55);
    this.bloomBase = s;
  }

  render(dt) {
    this.u.uTime.value += dt;
    this.bloom.strength = this.bloomBase + this.bloomBoost;
    if (this.enabled) {
      this.composer.render(dt);
      if (this.overlay) this.overlay.style.opacity = 0;
    } else {
      this.renderer.render(this.scene, this.camera);
      // Düşük kalitede flaş ve hasar DOM katmanıyla gösterilir
      if (this.overlay) {
        const f = Math.max(this.u.uFlash.value, this.u.uDamage.value * 0.35);
        this.overlay.style.opacity = f.toFixed(3);
        this.overlay.style.background = this.u.uFlash.value > this.u.uDamage.value * 0.35 ? '#fff' : 'radial-gradient(circle, transparent 40%, #b0202a 120%)';
      }
    }
  }
}
