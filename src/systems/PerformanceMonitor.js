// Performans izleyici: gerçek FPS ve kare süresi ölçümü, uyarlanabilir çözünürlük ve otomatik kalite seçimi.
export class PerformanceMonitor {
  constructor() {
    this.samples = new Float32Array(120);
    this.idx = 0;
    this.count = 0;
    this.fps = 60;
    this.frameMs = 16.7;
    this.worstMs = 0;
    this.lowTimer = 0;
    this.highTimer = 0;
    this.adaptive = true;
    this.scale = 1;
    this.history = []; // saniyelik ortalamalar (debug/test)
    this.secAcc = 0;
    this.secFrames = 0;
  }

  frame(dt) {
    const ms = dt * 1000;
    this.samples[this.idx] = ms;
    this.idx = (this.idx + 1) % this.samples.length;
    this.count = Math.min(this.count + 1, this.samples.length);
    let sum = 0;
    let worst = 0;
    for (let i = 0; i < this.count; i++) {
      sum += this.samples[i];
      if (this.samples[i] > worst) worst = this.samples[i];
    }
    this.frameMs = sum / this.count;
    this.fps = 1000 / this.frameMs;
    this.worstMs = worst;
    this.secAcc += dt;
    this.secFrames++;
    if (this.secAcc >= 1) {
      this.history.push(Math.round(this.secFrames / this.secAcc));
      if (this.history.length > 300) this.history.shift();
      this.secAcc = 0;
      this.secFrames = 0;
    }
  }

  /**
   * Uyarlanabilir çözünürlük: düşük FPS'te ölçeği azalt, yüksek FPS'te geri artır.
   * @returns {number|null} yeni ölçek (değiştiyse)
   */
  adapt(dt) {
    if (!this.adaptive || this.count < 60) return null;
    if (this.fps < 50) {
      this.lowTimer += dt;
      this.highTimer = 0;
      if (this.lowTimer > 2.5 && this.scale > 0.75) {
        this.lowTimer = 0;
        this.scale = Math.max(0.75, this.scale - 0.05);
        return this.scale;
      }
    } else if (this.fps > 58.5) {
      this.highTimer += dt;
      this.lowTimer = 0;
      if (this.highTimer > 6 && this.scale < 1) {
        this.highTimer = 0;
        this.scale = Math.min(1, this.scale + 0.05);
        return this.scale;
      }
    } else {
      this.lowTimer = Math.max(0, this.lowTimer - dt);
      this.highTimer = 0;
    }
    return null;
  }

  /** Cihaza göre başlangıç kalitesi tahmini */
  static guessQuality(renderer) {
    try {
      const gl = renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
      const cores = navigator.hardwareConcurrency || 4;
      if (/swiftshader|llvmpipe|software/i.test(name)) return 'low';
      if (/intel|uhd|iris|mali|adreno/i.test(name) || cores <= 4) return 'medium';
      return 'high';
    } catch {
      return 'medium';
    }
  }
}
