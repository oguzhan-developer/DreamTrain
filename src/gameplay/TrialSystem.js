// Perde Sonu Rüya Sınavları — zaman çizelgesi ve başarı koşulları (saf mantık, Three.js bağımsız).
// update(dt, state) o karede tetiklenecek olayları döndürür; motor bunları sis/ışık/makas/yangın/karşılaşma olarak uygular.
// Makaslar sınav bitmeden geçilebilecek şekilde zamanlanır (makas ~14 sn ileriye kurulur; son makas bitişten ≥ 20 sn önce).

export const TRIALS = {
  nightmare_fog: {
    id: 'nightmare_fog',
    name: 'Kâbus Sisi',
    icon: '🌫',
    duration: 60,
    timeline: [
      { t: 0, type: 'FOG_ON', color: 0x6a3a9a },
      { t: 0, type: 'DIM_LIGHTS' },
      { t: 6, type: 'SPAWN_GHOSTS', count: 2 },
      { t: 8, type: 'SPAWN_SWITCH', kind: 'single' },
      { t: 22, type: 'SPAWN_SWITCH', kind: 'single' },
      { t: 36, type: 'SPAWN_SWITCH', kind: 'single' },
    ],
    goal: { noHit: true, minSwitches: 2 },
  },
  storm_leviathan: {
    id: 'storm_leviathan',
    name: 'Fırtına ve Leviathan',
    icon: '⛈',
    duration: 70,
    timeline: [
      { t: 0, type: 'STORM_ON' },
      { t: 0, type: 'PRESSURE_DRAIN', mult: 1.8 },
      { t: 8, type: 'BREAK_WINDOW' },
      { t: 14, type: 'SPAWN_SWITCH', kind: 'double' },
      { t: 30, type: 'SPAWN_ENCOUNTER', id: 'leviathan', bonus: 'goldenRelic' },
      { t: 42, type: 'SPAWN_SWITCH', kind: 'double' },
    ],
    goal: { alive: true, pressureNeverZero: true },
  },
  cosmic_finale: {
    id: 'cosmic_finale',
    name: 'Kozmik Rezonans',
    icon: '🌌',
    duration: 75,
    timeline: [
      { t: 0, type: 'SPEED', value: 17 },
      { t: 0, type: 'RESONANCE_ON' },
      { t: 8, type: 'SPAWN_SWITCH', kind: 'fast' },
      { t: 18, type: 'TRIGGER_FIRE' },
      { t: 22, type: 'SPAWN_SWITCH', kind: 'flicker' },
      { t: 34, type: 'JAM_DOOR' },
      { t: 38, type: 'SPAWN_SWITCH', kind: 'fast' },
      { t: 52, type: 'SPAWN_SWITCH', kind: 'flicker' },
    ],
    goal: { resonance: 1 },
  },
};

export const RESONANCE_RATE = 0.022; // basınç eşiğin üstündeyken saniyede
export const RESONANCE_PRESSURE = 0.55; // basınç oranı eşiği (0..1)

export class TrialSystem {
  constructor() {
    this.active = null;
  }

  /** Sınavı başlat. Dönüş: başlangıç durumu */
  start(id) {
    const def = TRIALS[id];
    if (!def) return null;
    this.active = {
      id,
      def,
      t: 0,
      next: 0, // timeline indeksi
      hits: 0,
      switchesOk: 0,
      switchesFail: 0,
      pressureZero: false,
      resonance: 0,
      gateOpen: false,
      photoBonus: false,
      done: false,
      passed: null,
    };
    return this.active;
  }

  get running() {
    return !!this.active && !this.active.done;
  }

  // ------------------------------------------------------------------ oyun geri bildirimi
  noteHit() {
    if (this.running) this.active.hits++;
  }

  noteSwitch(ok) {
    if (!this.running) return;
    if (ok) this.active.switchesOk++;
    else this.active.switchesFail++;
  }

  notePhoto(encounterId) {
    if (!this.running) return false;
    const ev = this.active.def.timeline.find((e) => e.type === 'SPAWN_ENCOUNTER');
    if (ev && ev.id === encounterId && !this.active.photoBonus) {
      this.active.photoBonus = true;
      return true;
    }
    return false;
  }

  /**
   * state: { pressure: 0..1, alive: bool }
   * Dönüş: bu karede tetiklenen olaylar ([{type,...}]); bitişte TRIAL_COMPLETE {passed}
   */
  update(dt, state = {}) {
    const a = this.active;
    if (!a || a.done) return [];
    const out = [];
    a.t += dt;
    const tl = a.def.timeline;
    while (a.next < tl.length && tl[a.next].t <= a.t) out.push({ ...tl[a.next++] });
    if ((state.pressure ?? 1) <= 0.001) a.pressureZero = true;
    if (a.def.goal.resonance !== undefined && !a.gateOpen) {
      if ((state.pressure ?? 0) >= RESONANCE_PRESSURE) a.resonance = Math.min(1, a.resonance + RESONANCE_RATE * dt);
      if (a.resonance >= 1) {
        a.gateOpen = true;
        out.push({ type: 'GATE_OPEN' });
      }
    }
    if (state.alive === false || a.t >= a.def.duration) {
      a.done = true;
      a.passed = state.alive !== false && this.evaluate();
      out.push({ type: 'TRIAL_COMPLETE', passed: a.passed, photoBonus: a.photoBonus });
    }
    return out;
  }

  /** Başarı koşulu */
  evaluate() {
    const a = this.active;
    if (!a) return false;
    const g = a.def.goal;
    if (g.noHit && a.hits > 0) return false;
    if (g.minSwitches !== undefined && a.switchesOk < g.minSwitches) return false;
    if (g.pressureNeverZero && a.pressureZero) return false;
    if (g.resonance !== undefined && a.resonance < g.resonance) return false;
    return true;
  }

  /** 0..1 ilerleme (HUD gerilim çubuğu) */
  progress() {
    const a = this.active;
    if (!a) return 0;
    return Math.min(1, a.t / a.def.duration);
  }

  stop() {
    this.active = null;
  }
}
