// Rüya Odağı — dolduğunda kullanılabilen özel yetenek. Saf mantık; görsel/ses etkileri olaylarla tetiklenir.
import { GAME } from '../config/gameConfig.js';

export class DreamFocus {
  constructor(bus = null) {
    this.bus = bus;
    this.reset();
  }

  reset() {
    this.energy = 0;
    this.active = false;
    this.remaining = 0;
    this.uses = 0;
  }

  get ready() {
    return !this.active && this.energy >= 100;
  }

  /** 0..1 — aktifken kalan süre oranı */
  get progress() {
    return this.active ? this.remaining / GAME.focusDuration : this.energy / 100;
  }

  get timeScale() {
    if (!this.active) return 1;
    // giriş ve çıkışta yumuşak geçiş
    const t = this.remaining;
    const edge = 0.35;
    const k = Math.min(1, Math.min(t, GAME.focusDuration - t) / edge);
    return 1 + (GAME.focusTimeScale - 1) * k;
  }

  gain(amount) {
    if (this.active) return;
    const was = this.ready;
    this.energy = Math.min(100, this.energy + amount);
    this.bus?.emit('focus:energy', { energy: this.energy });
    if (!was && this.ready) this.bus?.emit('focus:ready', {});
  }

  activate() {
    if (!this.ready) return false;
    this.active = true;
    this.remaining = GAME.focusDuration;
    this.energy = 0;
    this.uses++;
    this.bus?.emit('focus:start', {});
    return true;
  }

  /** dt: gerçek (ölçeklenmemiş) zaman */
  update(dt) {
    if (!this.active) return;
    this.remaining -= dt;
    if (this.remaining <= 0) {
      this.active = false;
      this.remaining = 0;
      this.bus?.emit('focus:end', {});
    }
  }
}
