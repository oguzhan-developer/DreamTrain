// Ses grafiği: ana kazanç → kompresör → çıkış; müzik / efekt / ambiyans ayrı kazanç zincirleri,
// ortak reverb (üretilmiş impuls) ve odak filtresi. AudioContext ilk kullanıcı etkileşiminde başlar;
// başlatılamazsa oyun sessiz devam eder.
export class AudioManager {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.failed = false;
    this.volumes = { master: 0.8, music: 0.7, sfx: 0.8, ambient: 0.6 };
    this.muted = false;
    this.listeners = new Set();
  }

  onReady(fn) {
    if (this.ready) fn(this);
    else this.listeners.add(fn);
  }

  /** Kullanıcı etkileşiminden çağrılır. */
  init() {
    if (this.ready || this.failed) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ready;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error('Web Audio API desteklenmiyor');
      const ctx = new AC({ latencyHint: 'interactive' });
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.comp = ctx.createDynamicsCompressor();
      this.comp.threshold.value = -16;
      this.comp.knee.value = 12;
      this.comp.ratio.value = 3.5;
      this.comp.attack.value = 0.006;
      this.comp.release.value = 0.25;
      this.master.connect(this.comp).connect(ctx.destination);

      this.musicBus = ctx.createGain();
      this.musicFilter = ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 20000;
      this.musicFilter.Q.value = 0.8;
      this.musicBus.connect(this.musicFilter).connect(this.master);

      this.sfxBus = ctx.createGain();
      this.sfxBus.connect(this.master);
      this.ambientBus = ctx.createGain();
      this.ambientBus.connect(this.master);

      // Reverb
      this.reverbIn = ctx.createGain();
      this.reverbIn.gain.value = 1;
      this.reverb = ctx.createConvolver();
      this.reverb.buffer = this._impulse(3.2, 2.6);
      this.reverbOut = ctx.createGain();
      this.reverbOut.gain.value = 0.42;
      this.reverbIn.connect(this.reverb).connect(this.reverbOut).connect(this.musicFilter);
      this.sfxReverb = ctx.createGain();
      this.sfxReverb.gain.value = 0.25;
      this.sfxReverb.connect(this.reverbIn);

      // Beyaz gürültü tamponu
      const len = ctx.sampleRate * 2;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // Pembe gürültü (rüzgâr, deniz)
      this.pink = ctx.createBuffer(1, len, ctx.sampleRate);
      const pd = this.pink.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
      this.ready = true;
      this.applyVolumes();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      for (const fn of this.listeners) fn(this);
      this.listeners.clear();
      return true;
    } catch (err) {
      console.warn('[AudioManager] Ses başlatılamadı, oyun sessiz çalışacak:', err);
      this.failed = true;
      return false;
    }
  }

  _impulse(seconds, decayPow) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decayPow);
    }
    return buf;
  }

  get now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  setVolumes(v) {
    Object.assign(this.volumes, v);
    this.applyVolumes();
  }

  setMuted(m) {
    this.muted = m;
    this.applyVolumes();
  }

  applyVolumes() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const v = this.volumes;
    this.master.gain.setTargetAtTime(this.muted ? 0 : v.master, t, 0.05);
    this.musicBus.gain.setTargetAtTime(v.music * 0.32, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(v.sfx, t, 0.05);
    this.ambientBus.gain.setTargetAtTime(v.ambient * 0.7, t, 0.05);
  }

  /** Rüya Odağı: müzik filtrelenir ve yankı artar. */
  setFocus(on) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.musicFilter.frequency.setTargetAtTime(on ? 900 : 20000, t, on ? 0.12 : 0.4);
    this.reverbOut.gain.setTargetAtTime(on ? 0.9 : 0.42, t, 0.3);
  }

  /** Biyom geçişinde kısa filtre süpürmesi. */
  gateSweep() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const f = this.musicFilter.frequency;
    f.cancelScheduledValues(t);
    f.setValueAtTime(f.value, t);
    f.exponentialRampToValueAtTime(600, t + 0.6);
    f.exponentialRampToValueAtTime(20000, t + 3.2);
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }
}
