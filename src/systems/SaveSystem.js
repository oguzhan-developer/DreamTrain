// Kayıt sistemi — localStorage üzerinde, her okuma/yazma try/catch ile korunur.
// Depolama erişilemezse oyun bellek içi kayıtla devam eder.
import { defaultBusiness } from '../business/BusinessConfig.js';
import { sanitizeBusiness } from '../business/Business.js';

export const SAVE_KEY = 'ruyaTreni.save.v2'; // anahtar değişmez: v2 kayıtlar v3'e yüklemede taşınır
export const SAVE_VERSION = 3; // 3: kalıcı işletme (business) bloğu

export function defaultSave() {
  return {
    version: SAVE_VERSION,
    highScore: 0,
    runs: 0,
    totals: { passengers: 0, distance: 0, crystals: 0, prisms: 0, perfectSwitches: 0, nearMisses: 0, playTime: 0, encounters: 0 },
    best: { distance: 0, combo: 0, biomes: 0, passengers: 0, time: 0, helped: 0 },
    biomesSeen: [],
    secretsFound: [],
    eventsSeen: [],
    perfectDishes: [], // tam kıvamda pişirilen biyom yemekleri (Rüya Aşçısı)
    achievements: {},
    unlocked: { trains: ['brass'], whistles: ['classic'] },
    selected: { train: 'brass', whistle: 'classic' },
    tutorial: {}, // ilk oyun ipuçları: tamamlanan adımlar
    resume: null, // son durakta alınan yolculuk kaydı (devam et)
    business: defaultBusiness(), // kalıcı işletme: bakiye, itibar, istatistik, açık sefer defteri, tahsil edilmiş bilet kimlikleri
    settings: {
      master: 0.8,
      music: 0.7,
      sfx: 0.8,
      ambient: 0.6,
      quality: 'auto',
      shake: true,
      showFps: false,
      fov: 74, // görüş açısı
      textSize: 'normal', // small | normal | large
      headBob: true, // yürürken baş/el sallanması
      showPrompt: true, // bakılan nesnenin adı
      muted: false,
      keys: null,
    },
  };
}

function mergeDeep(base, data) {
  if (Array.isArray(base)) return Array.isArray(data) ? data.slice() : base;
  if (!data || typeof data !== 'object') return base;
  const out = { ...base };
  for (const k of Object.keys(data)) {
    const b = base[k];
    const v = data[k];
    if (b && typeof b === 'object' && !Array.isArray(b) && v && typeof v === 'object' && !Array.isArray(v)) out[k] = mergeDeep(b, v);
    else if (v !== undefined) out[k] = v;
  }
  return out;
}

export class SaveSystem {
  constructor(storage = undefined) {
    this.storage = storage;
    if (this.storage === undefined) {
      try {
        this.storage = typeof window !== 'undefined' ? window.localStorage : null;
      } catch {
        this.storage = null;
      }
    }
    this.available = this._probe();
    this.data = this.load();
  }

  _probe() {
    try {
      if (!this.storage) return false;
      const k = '__rt_probe__';
      this.storage.setItem(k, '1');
      this.storage.removeItem(k);
      return true;
    } catch {
      return false;
    }
  }

  load() {
    try {
      if (!this.storage) return defaultSave();
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      const d = mergeDeep(defaultSave(), JSON.parse(raw));
      d.version = SAVE_VERSION; // eski sürüm kayıt yüklenince güncellenir (mergeDeep eski numarayı korurdu)
      d.business = sanitizeBusiness(d.business); // v2'de yok: varsayılan; bozuksa onarılır
      return d;
    } catch (err) {
      console.warn('[SaveSystem] Kayıt okunamadı, varsayılan kullanılıyor:', err);
      return defaultSave();
    }
  }

  save() {
    try {
      if (!this.storage) return false;
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
      return true;
    } catch (err) {
      console.warn('[SaveSystem] Kayıt yazılamadı:', err);
      return false;
    }
  }

  /** İlerlemeyi sıfırla (ayarlar korunur). */
  reset() {
    const settings = this.data.settings;
    this.data = defaultSave();
    this.data.settings = settings;
    this.save();
  }

  /** Koşu sonu istatistiklerini kaydet. Yeni rekor ise true döner. */
  recordRun(run) {
    const d = this.data;
    d.runs++;
    const isRecord = run.score > d.highScore;
    if (isRecord) d.highScore = run.score;
    d.totals.passengers += run.passengers;
    d.totals.distance += Math.round(run.distance);
    d.totals.crystals += run.crystals;
    d.totals.prisms += run.prisms; // yolculukta kazanılan toplam (istatistik); bakiye ayrı: business.balance
    d.totals.perfectSwitches += run.perfectSwitches;
    d.totals.nearMisses += run.nearMisses;
    d.totals.playTime += Math.round(run.time);
    d.totals.encounters += run.encounters.length;
    d.best.distance = Math.max(d.best.distance, Math.round(run.distance));
    d.best.combo = Math.max(d.best.combo, run.maxCombo);
    d.best.biomes = Math.max(d.best.biomes, run.biomesPassed);
    d.best.passengers = Math.max(d.best.passengers, run.passengers);
    d.best.time = Math.max(d.best.time, Math.round(run.time));
    d.best.helped = Math.max(d.best.helped || 0, run.happyPassengers || 0);
    for (const b of run.biomesSeen) if (!d.biomesSeen.includes(b)) d.biomesSeen.push(b);
    for (const s of run.secretsFound) if (!d.secretsFound.includes(s)) d.secretsFound.push(s);
    for (const e of [...run.specialEvents, ...run.encounters]) if (!d.eventsSeen.includes(e)) d.eventsSeen.push(e);
    this.save();
    return isRecord;
  }
}
