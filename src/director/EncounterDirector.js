// Karşılaşma yöneticisi: Dream Director'ın planladığı set-piece başladığında dev görseli oluşturur,
// bittiğinde kısa bir gecikmeyle kaldırır. Aynı anda yalnızca bir karşılaşma.
import { ENCOUNTERS } from './encounters/Encounters.js';

export class EncounterDirector {
  constructor(bus, ctx) {
    this.bus = bus;
    this.ctx = ctx; // { scene, particles, sky, trainPos(), speed() }
    this.active = null;
    bus.on('event:start', ({ def }) => {
      if (def.encounter) this.start(def);
    });
    bus.on('event:end', ({ def }) => {
      if (def.encounter && this.active && this.active.id === def.id) this.active.ending = 1.5;
    });
  }

  start(def) {
    this.stop();
    const factory = ENCOUNTERS[def.encounter];
    if (!factory) return;
    try {
      this.active = { id: def.id, def, inst: factory({ ...this.ctx, bus: this.bus }), ending: -1, t: 0 };
      this.bus.emit('encounter:start', { id: def.id, def });
    } catch (err) {
      console.error('[EncounterDirector] karşılaşma başlatılamadı:', def.id, err);
      this.active = null;
    }
  }

  stop() {
    if (!this.active) return;
    try {
      this.active.inst.end();
    } catch (err) {
      console.error(err);
    }
    this.bus.emit('encounter:end', { id: this.active.id });
    this.active = null;
  }

  update(dt) {
    const a = this.active;
    if (!a) return;
    a.t += dt;
    a.inst.update(dt);
    if (a.ending >= 0) {
      a.ending -= dt;
      if (a.ending <= 0) this.stop();
    }
    if (a.t > 45) this.stop(); // güvenlik
  }
}
