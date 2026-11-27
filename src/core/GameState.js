// Oyunun üst düzey durumu ve bir koşuya (run) ait istatistikler.
export const STATE = {
  BOOT: 'boot',
  MENU: 'menu',
  PLAYING: 'playing',
  PAUSED: 'paused',
  GAMEOVER: 'gameover',
};

export function createRunStats() {
  return {
    score: 0,
    distance: 0,
    passengers: 0,
    maxCombo: 0,
    biomesPassed: 0,
    biomesSeen: [],
    perfectSwitches: 0,
    perfectStreak: 0,
    bestPerfectStreak: 0,
    nearMisses: 0,
    specialEvents: [],
    encounters: [],
    crystals: 0,
    prisms: 0,
    time: 0,
    hits: 0,
    timeSinceHit: 0,
    longestNoHit: 0,
    secretsFound: [],
    legendary: 0,
    stations: 0,
    switches: 0,
    happyPassengers: 0, // yardım edilip memnun kalan yolcu
    journal: [], // Yolculuk Defteri: { icon, text, t }
  };
}

export class GameState {
  constructor(bus) {
    this.bus = bus;
    this.state = STATE.BOOT;
    this.run = createRunStats();
  }

  set(next) {
    if (next === this.state) return;
    const prev = this.state;
    this.state = next;
    this.bus.emit('state:change', { prev, next });
  }

  is(s) {
    return this.state === s;
  }

  resetRun() {
    this.run = createRunStats();
  }
}
