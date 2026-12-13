// Son işlem zinciri, iki tam ekran geçiş: Sahne (kendi MSAA'lı HDR hedefi) → Final (parlama eklenir; vinyet, film grain,
// kromatik sapma, keskinleştirme, radyal hız bulanıklığı, hasar, flaş, karanlık geçit + ACES ton eşleme ve sRGB).
// Parlama dokusu sahne dokusundan küçük hedeflerde üretilir (UnrealBloom'un mip zinciri); sahneye ayrı karışım geçişi yok.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const FinalShader = {
  uniforms: {
    tDiffuse: { value: null },
    tBloom: { value: null },
    uBloomOn: { value: 0 },
    uTime: { value: 0 },
    uVignette: { value: 0.3 },
    uGrain: { value: 0.01 },
    uAberration: { value: 0 }, // taban renk kayması (hasar kendi payını ekler)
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
    uniform sampler2D tDiffuse; uniform sampler2D tBloom; uniform float uBloomOn; uniform float uTime; uniform float uVignette; uniform float uGrain;
    uniform float uAberration; uniform float uSpeedBlur; uniform float uDamage;
    uniform float uFlash; uniform vec3 uFlashColor; uniform float uDark; uniform vec2 uResolution; uniform float uSharpen;
    varying vec2 vUv;
    float rand(vec2 co) { return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 uv = vUv;
      vec2 c = uv - vec2(0.5, 0.46);
      float r = length(c);
      // Kromatik sapma (kenarlara doğru artar): normalde kapalı (tek okuma), hasar anında açılır
      float ab = (uAberration + uDamage * 0.002) * r * 2.0;
      vec3 col = texture2D(tDiffuse, uv).rgb;
      if (ab > 0.00001) {
        col.r = texture2D(tDiffuse, uv + c * ab).r;
        col.b = texture2D(tDiffuse, uv - c * ab).b;
      }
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
      // Bozuk piksel (NaN/sonsuz) siyaha, aşırı parlak 64'e sınırlanır (NaN kendine eşit değildir)
      col = (col == col) ? clamp(col, 0.0, 64.0) : vec3(0.0);
      // Parlama (yarım çözünürlükte üretilmiş, yumuşak: keskinleştirme/sapma gerektirmez)
      if (uBloomOn > 0.5) col += texture2D(tBloom, uv).rgb;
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
      // ekrana çizerken ACES ton eşleme + sRGB (ayrı çıktı geçişi yok: bir tam ekran okuma/yazma eksik)
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

/**
 * UnrealBloom'un parlak alan → mip bulanıklıkları → birleşim adımları; sonuç dokusu Final'de sahneye eklenir
 * (UnrealBloomPass.render'ın son tam ekran karışım geçişi atlanır). Parlak alan süzgeci bozuk pikselleri
 * (NaN/sonsuz) siyaha çeker: yoksa bulanıklık onları kare kare yayar.
 */
class BloomTexture extends UnrealBloomPass {
  constructor(...args) {
    super(...args);
    const m = this.materialHighPassFilter;
    const line = 'vec4 texel = texture2D( tDiffuse, vUv );';
    if (m.fragmentShader.includes(line)) {
      m.fragmentShader = m.fragmentShader.replace(
        line,
        line + '\n\t\t\ttexel = ( texel.r == texel.r && texel.g == texel.g && texel.b == texel.b ) ? clamp( texel, 0.0, 64.0 ) : vec4( 0.0, 0.0, 0.0, 1.0 );',
      );
      m.needsUpdate = true;
    }
  }

  /** @returns {THREE.Texture} birleşik parlama (renderTargetBright boyutunda) */
  renderTexture(renderer, input) {
    renderer.getClearColor(this._oldClearColor);
    const oldAlpha = renderer.getClearAlpha();
    const oldAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setClearColor(this.clearColor, 0);
    const quad = this.fsQuad;
    const pass = (mat, target) => {
      quad.material = mat;
      renderer.setRenderTarget(target);
      renderer.clear();
      quad.render(renderer);
    };
    this.highPassUniforms.tDiffuse.value = input;
    this.highPassUniforms.luminosityThreshold.value = this.threshold;
    pass(this.materialHighPassFilter, this.renderTargetBright);
    let src = this.renderTargetBright;
    for (let i = 0; i < this.nMips; i++) {
      const blur = this.separableBlurMaterials[i];
      blur.uniforms.colorTexture.value = src.texture;
      blur.uniforms.direction.value = UnrealBloomPass.BlurDirectionX;
      pass(blur, this.renderTargetsHorizontal[i]);
      blur.uniforms.colorTexture.value = this.renderTargetsHorizontal[i].texture;
      blur.uniforms.direction.value = UnrealBloomPass.BlurDirectionY;
      pass(blur, this.renderTargetsVertical[i]);
      src = this.renderTargetsVertical[i];
    }
    const comp = this.compositeMaterial;
    comp.uniforms.bloomStrength.value = this.strength;
    comp.uniforms.bloomRadius.value = this.radius;
    comp.uniforms.bloomTintColors.value = this.bloomTintColors;
    pass(comp, this.renderTargetsHorizontal[0]);
    renderer.setClearColor(this._oldClearColor, oldAlpha);
    renderer.autoClear = oldAutoClear;
    return this.renderTargetsHorizontal[0].texture;
  }
}

const _size = new THREE.Vector2();

export class PostProcessing {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.enabled = true;
    this.bloomEnabled = true;
    // Sahne hedefi: MSAA'lı HDR. Kenar yumuşatma yalnız geometriye uygulanır; çözülen doku hem parlamanın hem son
    // geçişin girdisi (ara kopya, ping-pong tampon ve ayrı çıktı geçişi yok: iGPU'da her tam ekran geçiş bant genişliği yer)
    renderer.getDrawingBufferSize(_size);
    this.target = new THREE.WebGLRenderTarget(_size.x, _size.y, { type: THREE.HalfFloatType, samples: 4 });
    // eşik 0.95: yalnız gerçekten parlak yüzeyler (lamba, ateş, işaret) parlar; açık gökyüzü ve pastel yüzeyler pus yapmaz
    this.bloom = new BloomTexture(_size, 0.6, 0.35, 0.95);
    this.final = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.clone(FinalShader.uniforms),
        vertexShader: FinalShader.vertexShader,
        fragmentShader: FinalShader.fragmentShader,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.u = this.final.material.uniforms;
    this.bloomBase = 0.6;
    this.bloomBoost = 0;
    // Sade efektler (düşük kalite) için DOM katmanı
    this.overlay = document.getElementById('fx-overlay');
  }

  /** Renderer yeniden boyutlandıktan sonra çağrılır (w, h, pr yerine tuvalin kendi çizim boyutu kullanılır) */
  setSize() {
    this.renderer.getDrawingBufferSize(_size); // tuvalle birebir
    this.target.setSize(_size.x, _size.y);
    this.bloom.setSize(_size.x, _size.y); // parlak alan yarım, mipler çeyrek ve altı çözünürlükte
    this.u.uResolution.value.copy(_size);
  }

  setQuality(q) {
    this.enabled = q.post;
    this.bloomEnabled = q.bloom;
    this.u.uSharpen.value = q.sharpen ?? 0;
    const n = q.msaa ?? 0;
    if (this.target.samples !== n) {
      this.target.samples = n;
      this.target.dispose(); // örnek sayısı değişince hedef yeniden kurulur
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
      const r = this.renderer;
      r.setRenderTarget(this.target);
      r.render(this.scene, this.camera);
      this.u.tDiffuse.value = this.target.texture;
      const bloomOn = this.bloomEnabled && this.bloom.strength > 0.001;
      this.u.uBloomOn.value = bloomOn ? 1 : 0;
      if (bloomOn) this.u.tBloom.value = this.bloom.renderTexture(r, this.target.texture);
      r.setRenderTarget(null);
      this.final.render(r);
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
