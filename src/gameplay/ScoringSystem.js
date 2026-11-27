// Skor ve combo — saf mantık.
import { COMBO_TIERS, SCORE } from '../config/gameConfig.js';

export function comboMultiplier(combo) {
  let m = 1;
  for (let i = 0; i < COMBO_TIERS.length; i++) if (combo >= COMBO_TIERS[i]) m = i + 1;
  return m;
}

export class ScoringSystem {
  constructor(bus = null) {
    this.bus = bus;
    this.reset();
  }

  reset() {
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.distanceAcc = 0;
    this.bonusMultiplier = 1; // Rüya Odağı, hız tüneli, istasyon bonusu
    this.bonusSources = new Map();
  }

  get multiplier() {
    return comboMultiplier(this.combo);
  }

  setBonus(source, mult) {
    if (mult === 1) this.bonusSources.delete(source);
    else this.bonusSources.set(source, mult);
    let m = 1;
    for (const v of this.bonusSources.values()) m *= v;
    this.bonusMultiplier = m;
  }

  /** Mesafe puanı (combo çarpanı uygulanmaz, bonus uygulanır). */
  addDistance(meters) {
    this.distanceAcc += meters * SCORE.perMeter * this.bonusMultiplier;
    if (this.distanceAcc >= 1) {
      const whole = Math.floor(this.distanceAcc);
      this.distanceAcc -= whole;
      this.score += whole;
    }
  }

  /** Puan ekle. useCombo: combo çarpanı uygulansın mı. */
  add(points, { useCombo = true, reason = '' } = {}) {
    const mult = (useCombo ? this.multiplier : 1) * this.bonusMultiplier;
    const gained = Math.round(points * mult);
    this.score += gained;
    this.bus?.emit('score:gain', { points: gained, reason, mult });
    return gained;
  }

  /** Yolcu toplandığında combo artar. */
  comboUp(n = 1) {
    const before = this.multiplier;
    this.combo += n;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    const after = this.multiplier;
    if (after !== before) this.bus?.emit('combo:tier', { tier: after });
    this.bus?.emit('combo:change', { combo: this.combo, mult: after });
  }

  comboReset() {
    if (this.combo === 0) return;
    this.combo = 0;
    this.bus?.emit('combo:change', { combo: 0, mult: 1 });
    this.bus?.emit('combo:break', {});
  }
}
