// Tren animasyon durumları: normal sürüş sallantısı, hızlanma, makas eğimi, çarpışma sarsıntısı ve kırmızı parlama,
// Rüya Odağı aurası, biyom geçişi ışıltısı ve oyun sonu yavaşlaması.
export class TrainAnimation {
  constructor() {
    this.reset();
  }

  reset() {
    this.hit = 0; // 1 → 0 çarpışma etkisi
    this.focus = 0; // 0..1
    this.gate = 0; // 0..1 biyom geçişi parıltısı
    this.dying = 0; // oyun sonu
    this.accel = 0; // hızlanma eğimi
    this.lean = 0;
    this.time = 0;
    this.lastSpeed = 0;
  }

  triggerHit() {
    this.hit = 1;
  }

  triggerGate() {
    this.gate = 1;
  }

  update(dt, { speed, slope, focusActive, dead }) {
    this.time += dt;
    this.hit = Math.max(0, this.hit - dt * 1.6);
    this.gate = Math.max(0, this.gate - dt * 0.5);
    this.focus += ((focusActive ? 1 : 0) - this.focus) * Math.min(1, dt * 5);
    this.dying += ((dead ? 1 : 0) - this.dying) * Math.min(1, dt * 1.2);
    const a = (speed - this.lastSpeed) / Math.max(dt, 1e-3);
    this.lastSpeed = speed;
    this.accel += (Math.max(-3, Math.min(3, a)) - this.accel) * Math.min(1, dt * 2);
    this.lean += (-slope * 0.55 - this.lean) * Math.min(1, dt * 6);
  }

  /** Gövde dönüş ofsetleri */
  pose() {
    const t = this.time;
    const shake = this.hit * this.hit;
    return {
      bob: Math.sin(t * 11) * 0.025 + Math.sin(t * 3.1) * 0.015,
      pitch: -this.accel * 0.004 + Math.sin(t * 9) * 0.003 + shake * Math.sin(t * 50) * 0.04,
      roll: this.lean + shake * Math.sin(t * 43) * 0.08 + this.dying * 0.08,
      yawJitter: shake * Math.sin(t * 37) * 0.05,
    };
  }
}
