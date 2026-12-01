// Zorluk Direktörü — süre, döngü sayısı ve son 20 saniyelik performansa göre hız ve desen parametrelerini belirler.
import { GAME } from '../config/gameConfig.js';
import { stageForTime } from '../config/difficultyConfig.js';

export class DifficultyDirector {
  constructor({ ctx }) {
    // ctx: { time(), loop(), mood(), relief() , biomesPassed() }
    this.ctx = ctx;
    this.speedMultiplier = 1; // hız tüneli vb.
    this.speedMultTarget = 1;
  }

  reset() {
    this.speedMultiplier = 1;
    this.speedMultTarget = 1;
  }

  /** Temel hız (m/s) — zamana göre üstel yaklaşım + döngü bonusu. */
  baseSpeed(t = this.ctx.time()) {
    const loop = this.ctx.loop();
    const v = GAME.baseSpeed + GAME.speedGain * (1 - Math.exp(-t / GAME.speedTau)) + loop * GAME.loopSpeedBonus;
    return Math.min(GAME.maxSpeed, v);
  }

  get speed() {
    return this.baseSpeed() * this.speedMultiplier;
  }

  update(dt) {
    const k = Math.min(1, dt * 1.5);
    this.speedMultiplier += (this.speedMultTarget - this.speedMultiplier) * k;
  }

  /** Performans ve döngüye göre düzenlenmiş aşama. */
  stage() {
    const t = this.ctx.time();
    // İkinci döngüde ileri aşama içerikleri daha erken açılır
    const effT = t + this.ctx.loop() * 90;
    const base = stageForTime(effT);
    const mood = this.ctx.mood();
    const relief = this.ctx.relief() > 0;
    const st = { ...base, switchTypes: { ...base.switchTypes }, behaviors: { ...base.behaviors } };
    if (mood === 'struggling' || relief) {
      st.reaction *= 1.18;
      st.obstacleChance *= relief ? 0.45 : 0.72;
      st.doubleBlockChance *= 0.4;
      delete st.switchTypes.flicker;
      delete st.switchTypes.chain;
      st.passengerChance = Math.min(0.95, st.passengerChance * 1.15);
      st.crystalChance = Math.min(0.9, st.crystalChance * 1.4);
    } else if (mood === 'excelling') {
      st.reaction *= 0.94;
      st.obstacleChance = Math.min(0.95, st.obstacleChance * 1.08);
      st.doubleBlockChance = Math.min(0.6, st.doubleBlockChance + 0.1);
      if (t > 60) st.switchTypes.chain = (st.switchTypes.chain || 0) + 1;
    }
    // Döngü bonusu: daha çok biyom mekaniği
    const loop = this.ctx.loop();
    if (loop > 0) st.behaviors.biome = (st.behaviors.biome || 1) + loop * 2;
    st.reaction = Math.max(0.95, st.reaction);
    // Kader Kavşağı rota çarpanları (Huzur / Keşif / Kâbus)
    const rm = this.ctx.routeMods?.();
    if (rm) {
      st.obstacleChance = Math.min(0.97, st.obstacleChance * rm.obstacle);
      st.doubleBlockChance = Math.min(0.7, st.doubleBlockChance * rm.obstacle);
      for (const k of ['chain', 'flicker']) if (st.switchTypes[k]) st.switchTypes[k] *= rm.chainFlicker;
      if (rm.chainFlicker > 1.2 && !st.switchTypes.chain) st.switchTypes.chain = 0.6;
    }
    return st;
  }

  /** Karar penceresi ölçeği (zorluk arttıkça kısalır). */
  windowScale() {
    const t = this.ctx.time() + this.ctx.loop() * 120;
    const min = GAME.switchWindowMin / GAME.switchWindowTime;
    return Math.max(min, 1 - (t / 300) * (1 - min));
  }

  info() {
    const st = this.stage();
    return { stage: st.name, speed: this.speed.toFixed(1), reaction: st.reaction.toFixed(2), obstacle: st.obstacleChance.toFixed(2), window: this.windowScale().toFixed(2) };
  }
}
