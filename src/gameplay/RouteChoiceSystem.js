// Kader Kavşakları — risk/ödül rota seçimi (saf mantık, Three.js bağımsız).
// Durakta (tren dururken) kabindeki SOL / DÜZ / SAĞ kolları rota seçer: SOL = Huzur (mavi), DÜZ = Keşif (altın), SAĞ = Kâbus (kızıl).
// Seçilen rota sıradaki durağa kadar geçerlidir; çarpanlar DifficultyDirector/DreamDirector/Scoring/PatternGenerator tarafından okunur.
import { Random } from '../core/Random.js';

export const ROUTES = {
  calm: {
    id: 'calm',
    name: 'Huzur',
    icon: '🕊',
    color: 0x5fb8ff,
    css: '#5fb8ff',
    mods: { obstacle: 0.65, chainFlicker: 0.7, speed: 0.9, fire: 0.5, jam: 0.5, story: 1.4, meal: 1.4, prisms: 0.9, encounter: 1.0, portal: 1.0 },
    bonus: { repair: true },
  },
  discovery: {
    id: 'discovery',
    name: 'Keşif',
    icon: '🧭',
    color: 0xffd36b,
    css: '#ffd36b',
    mods: { obstacle: 1.0, chainFlicker: 1.0, speed: 1.0, fire: 1.0, jam: 1.0, story: 1.0, meal: 1.0, prisms: 1.35, encounter: 1.8, portal: 1.8 },
    bonus: { extraUpgrade: 1 },
  },
  nightmare: {
    id: 'nightmare',
    name: 'Kâbus',
    icon: '🌑',
    color: 0xff4a5a,
    css: '#ff4a5a',
    mods: { obstacle: 1.45, chainFlicker: 1.45, speed: 1.15, fire: 1.5, jam: 1.5, story: 1.0, meal: 1.0, prisms: 2.0, encounter: 1.2, portal: 1.2 },
    bonus: { goldenRelic: true, bonusSeal: 1 },
  },
};

/** Kol yönü → rota (sabit, renk tutarlı) */
export const LEVER_ROUTE = { L: 'calm', S: 'discovery', R: 'nightmare' };
export const DEFAULT_ROUTE = 'discovery';
export const FORK_WINDOW = 25; // yolda açılan kavşak (debug) için seçim süresi (sn)

const NEUTRAL = { obstacle: 1, chainFlicker: 1, speed: 1, fire: 1, jam: 1, story: 1, meal: 1, prisms: 1, encounter: 1, portal: 1 };

export class RouteChoiceSystem {
  constructor(seed = 1) {
    this.seed = seed >>> 0;
    this.reset();
  }

  reset() {
    this.forkNo = 0;
    this.fork = null; // { no, choice, open, timeLeft, rewardRelicRoll }
    this.active = null; // geçerli rota id'si (null = nötr, ilk durak öncesi)
    this.legNo = 0;
    this.completed = []; // tamamlanan rotalar
  }

  /** Durakta kavşak aç (tren dururken). timeLeft: Infinity = kalkışa kadar */
  openFork({ timeLeft = Infinity } = {}) {
    const no = ++this.forkNo;
    const rng = new Random((this.seed ^ Math.imul(no, 0x9e3779b1)) >>> 0);
    this.fork = { no, choice: null, open: true, timeLeft, roll: rng.next() };
    return this.fork;
  }

  get isOpen() {
    return !!this.fork?.open;
  }

  /** Kol çekildi: rota seçimi. dir: 'L' | null(DÜZ) | 'R' (ya da 'S'). Dönüş: seçilen rota id'si ya da null */
  choose(dir) {
    if (!this.isOpen) return null;
    const key = dir == null ? 'S' : dir;
    const id = LEVER_ROUTE[key];
    if (!id) return null;
    this.fork.choice = id;
    return id;
  }

  /**
   * Kavşağı kapat ve rotayı etkinleştir (durak kalkışı ya da süre bitişi).
   * Önceki rota tamamlanmış sayılır. Dönüş: { route, completed } — completed: biten önceki rota id'si
   */
  commit() {
    if (!this.fork) return null;
    const route = this.fork.choice || DEFAULT_ROUTE;
    const completed = this.active;
    if (completed) this.completed.push(completed);
    this.active = route;
    this.legNo++;
    this.fork.open = false;
    const f = this.fork;
    this.fork = null;
    return { route, completed, forkNo: f.no, roll: f.roll };
  }

  /** Yolda açılan kavşağın süresi (debug triggerFork). Süre dolunca otomatik commit. */
  update(dt) {
    if (!this.isOpen || !isFinite(this.fork.timeLeft)) return null;
    this.fork.timeLeft -= dt;
    if (this.fork.timeLeft <= 0) return this.commit();
    return null;
  }

  /** Geçerli rotanın çarpan nesnesi (kopya) */
  getModifiers() {
    const r = this.active ? ROUTES[this.active] : null;
    return { route: this.active, ...(r ? r.mods : NEUTRAL) };
  }

  /** Durak bonusları (varılan durakta rota bonusu) */
  getBonus() {
    return this.active ? { ...ROUTES[this.active].bonus } : {};
  }

  serialize() {
    return { v: 1, forkNo: this.forkNo, active: this.active, legNo: this.legNo, completed: this.completed.slice() };
  }

  deserialize(d) {
    this.reset();
    if (!d || d.v !== 1) return this;
    this.forkNo = d.forkNo | 0;
    this.active = ROUTES[d.active] ? d.active : null;
    this.legNo = d.legNo | 0;
    this.completed = Array.isArray(d.completed) ? d.completed.filter((x) => ROUTES[x]) : [];
    return this;
  }
}
