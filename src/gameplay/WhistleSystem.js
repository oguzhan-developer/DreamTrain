// Düdük — yalnızca ses değil, oynanış etkisi de üretir:
//  • hayalet yolcuları görünür yapar, • korkutulabilir yaratıkları uzaklaştırır,
//  • gizli portalları/mekanizmaları etkinleştirir, • yakın şeritlerdeki özel yolcuları çağırır,
//  • biyoma özgü olayları tetikleyebilir (EventDirector dinler).
import { GAME } from '../config/gameConfig.js';

export class WhistleSystem {
  constructor(bus) {
    this.bus = bus;
    this.reset();
  }

  reset() {
    this.cooldown = 0;
    this.uses = 0;
  }

  get ready() {
    return this.cooldown <= 0;
  }

  get progress() {
    return 1 - Math.max(0, this.cooldown) / GAME.whistleCooldown;
  }

  update(dt) {
    if (this.cooldown > 0) this.cooldown -= dt;
  }

  /**
   * @param {object} targets { trainD, passengers, obstacles, portals }
   * @returns {object|null} etki özeti
   */
  blow(targets) {
    if (!this.ready) return null;
    this.cooldown = GAME.whistleCooldown;
    this.uses++;
    const range = GAME.whistleRange;
    const p = targets.passengers.whistle(targets.trainD, range);
    const scared = targets.obstacles.scare(targets.trainD, range * 0.8);
    const portals = targets.portals ? targets.portals.whistle(targets.trainD, range * 1.5) : 0;
    const result = { revealed: p.revealed, called: p.called, scared, portals };
    this.bus.emit('whistle', result);
    return result;
  }
}
