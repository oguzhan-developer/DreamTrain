// Can sistemi — saf mantık.
import { GAME } from '../config/gameConfig.js';

export class HealthSystem {
  constructor(bus = null) {
    this.bus = bus;
    this.reset();
  }

  reset() {
    this.lives = GAME.startLives;
    this.maxLives = GAME.maxLives;
    this.invulnerable = 0;
    this.shield = 0; // engellenebilecek çarpışma sayısı
    this.dead = false;
    this.godMode = false;
    // lethal=false (işletme modu): hasar can götürmez, oyun bitmez; dönüş 'hit'. Gideri çağıran (Game) keser.
    if (this.lethal === undefined) this.lethal = true;
  }

  update(dt) {
    if (this.invulnerable > 0) this.invulnerable = Math.max(0, this.invulnerable - dt);
  }

  addShield(n = 1) {
    this.shield = Math.min(2, this.shield + n);
    this.bus?.emit('shield:change', { shield: this.shield });
  }

  /** Hasar uygula. Dönüş: 'ignored' | 'shielded' | 'hit' | 'dead' */
  hit(source = 'obstacle') {
    if (this.dead || this.invulnerable > 0) return 'ignored';
    if (this.shield > 0) {
      this.shield--;
      this.invulnerable = 0.6;
      this.bus?.emit('shield:change', { shield: this.shield });
      this.bus?.emit('health:shielded', { source });
      return 'shielded';
    }
    if (this.godMode || !this.lethal) {
      this.invulnerable = GAME.invulnerableTime;
      this.bus?.emit('health:hit', { lives: this.lives, source, god: this.godMode });
      return 'hit';
    }
    this.lives--;
    this.invulnerable = GAME.invulnerableTime;
    this.bus?.emit('health:change', { lives: this.lives, max: this.maxLives });
    if (this.lives <= 0) {
      this.dead = true;
      this.bus?.emit('health:dead', { source });
      return 'dead';
    }
    this.bus?.emit('health:hit', { lives: this.lives, source });
    return 'hit';
  }

  heal(n = 1) {
    if (this.dead) return false;
    const before = this.lives;
    this.lives = Math.min(this.maxLives, this.lives + n);
    if (this.lives !== before) this.bus?.emit('health:change', { lives: this.lives, max: this.maxLives, healed: true });
    return this.lives !== before;
  }
}
