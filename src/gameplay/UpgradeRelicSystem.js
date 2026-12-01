// Nuri Atölyesi tren yükseltmeleri + Koleksiyon Vagonu yadigârları (saf mantık, Three.js bağımsız).
// Yükseltmeler sefer boyunca kalıcı stat çarpanları verir; yadigârlar olay tabanlı sinerjiler üretir.
// Motor yalnızca stats() ve evaluateTrigger() çıktısını uygular — tüm kurallar burada ve testlidir.
import { Random } from '../core/Random.js';

export const TRAIN_UPGRADES = {
  belt_sling: { id: 'belt_sling', icon: '🎒', name: 'Kemer Askısı', price: 25, short: '2 el · tepsi dökülmez', stats: { carrySlots: 2, traySpillChance: 0 } },
  pressure_valve: { id: 'pressure_valve', icon: '🔩', name: 'Pirinç Basınç Valfi', price: 30, short: 'Basınç ↓ yavaş · ocak sönmez', stats: { pressureDrain: 0.6, stoveMinHeat: 0.45 } },
  steam_boots: { id: 'steam_boots', icon: '🥾', name: 'Buhar Çizmeleri', price: 20, short: 'Koşu ↑ · nefes ↑', stats: { runSpeed: 1.2, staminaRegen: 2.0, doorSense: 1.6 } },
  cabin_telegraph: { id: 'cabin_telegraph', icon: '📟', name: 'Kabin Telgrafı', price: 35, short: 'Panodan makas', stats: { remoteSwitch: true, remoteSwitchCooldown: 45 } },
  copper_pan: { id: 'copper_pan', icon: '🍳', name: 'Bakır Ocak Tavası', price: 25, short: 'Tam kıvam ↑ · bahşiş ↑', stats: { perfectWindow: 1.6, burnThreshold: 2.0, dishTip: 1.5 } },
  super_extinguisher: { id: 'super_extinguisher', icon: '🧯', name: 'Süper Söndürücü', price: 20, short: 'Söndürme ×2 · durakta dolar', stats: { extinguish: 2.0, extRefillAtStop: true } },
  gold_gramophone: { id: 'gold_gramophone', icon: '📯', name: 'Altın Gramofon İğnesi', price: 30, short: 'Plak çalarken sabır ↑', stats: { gramophoneTaskRate: 0.65, gramophoneHappy: 0.01 } },
};

export const RELICS = {
  watchmaker_gear: { id: 'watchmaker_gear', icon: '⚙️', name: 'Saatçinin Çarkı', short: 'Mükemmel makas → basınç +%25' },
  chef_star_spice: { id: 'chef_star_spice', icon: '✨', name: 'Yıldız Baharatı', short: 'Tam kıvam → nefes ∞ · combo +1' },
  warm_scarf: { id: 'warm_scarf', icon: '🧣', name: 'Sıcak Atkı', short: 'Hasta/pencere → görevlere +15 sn' },
  firefighter_badge: { id: 'firefighter_badge', icon: '🎖', name: 'Pirinç İtfaiye Rozeti', short: 'Yangın/cam → +10 ◆ · combo kalkanı' },
  ghost_puncher: { id: 'ghost_puncher', icon: '🎟', name: 'Hayalet Bilet Zımbası', short: 'Bilet → makas +12 sn erken' },
  whale_feather: { id: 'whale_feather', icon: '🪶', name: 'Gök Balinası Tüyü', short: 'Dev canlı fotoğrafı → +1 ♥' },
  teapot_charm: { id: 'teapot_charm', icon: '🫖', name: 'Çaydanlık Tılsımı', short: 'İlk alış −%40 · kalkış +30 sn' },
  dream_jar: { id: 'dream_jar', icon: '🫙', name: 'Rüya Yankısı Kavanozu', short: 'Mutlu son → odak +%50 · +20 ◆' },
  brass_whistle_reed: { id: 'brass_whistle_reed', icon: '🎺', name: 'Pirinç Düdük Kamışı', short: 'Düdük → sabır +12 sn' },
  compass_prism: { id: 'compass_prism', icon: '🧭', name: 'Prizma Pusula', short: 'Kâbus sonu → +25 ◆ · yükseltme −%50' },
};

export const BASE_STATS = {
  carrySlots: 1,
  traySpillChance: null, // null = oyunun kendi olasılığı
  pressureDrain: 1,
  stoveMinHeat: 0,
  runSpeed: 1,
  staminaRegen: 1,
  doorSense: 1,
  remoteSwitch: false,
  remoteSwitchCooldown: 45,
  perfectWindow: 1,
  burnThreshold: 1,
  dishTip: 1,
  extinguish: 1,
  extRefillAtStop: false,
  gramophoneTaskRate: 1,
  gramophoneHappy: 0,
};

const WHISTLE_COOLDOWN = 40;

export class UpgradeRelicSystem {
  constructor(seed = 1) {
    this.seed = seed >>> 0;
    this.reset();
  }

  reset() {
    this.upgrades = [];
    this.relics = [];
    this.cooldowns = {}; // yadigâr id → kalan sn
    this.coupon = 0; // sıradaki yükseltmeye indirim oranı (Prizma Pusula)
    this.comboShield = 0; // hasarda combo sıfırlanmasını koruyan hak
    this.firstBuyDone = false; // bu durakta ilk alış yapıldı mı (Çaydanlık Tılsımı)
    this.stock = []; // bu durağın atölye stoku (yükseltme id'leri)
    this.stockNo = 0;
  }

  has(id) {
    return this.upgrades.includes(id) || this.relics.includes(id);
  }

  grantUpgrade(id) {
    if (!TRAIN_UPGRADES[id] || this.upgrades.includes(id)) return false;
    this.upgrades.push(id);
    this.stock = this.stock.filter((x) => x !== id);
    return true;
  }

  grantRelic(id) {
    if (!RELICS[id] || this.relics.includes(id)) return false;
    this.relics.push(id);
    return true;
  }

  /** Yükseltmelerin birleşik etkisi (çarpanlar çarpılır, bayraklar OR, sayılar max) */
  stats() {
    const s = { ...BASE_STATS };
    for (const id of this.upgrades) {
      for (const [k, v] of Object.entries(TRAIN_UPGRADES[id].stats)) {
        if (typeof v === 'boolean') s[k] = s[k] || v;
        else if (k === 'carrySlots' || k === 'stoveMinHeat' || k === 'remoteSwitchCooldown' || k === 'gramophoneHappy') s[k] = v;
        else if (k === 'traySpillChance') s[k] = v;
        else s[k] = (s[k] ?? 1) * v;
      }
    }
    return s;
  }

  // ------------------------------------------------------------------ atölye
  /** Durakta atölye stoku: sahip olunmayan yükseltmelerden n tane (deterministik) */
  rollStock(n = 3) {
    const no = ++this.stockNo;
    const rng = new Random((this.seed ^ Math.imul(no, 0x85ebca6b)) >>> 0);
    const pool = Object.keys(TRAIN_UPGRADES).filter((id) => !this.upgrades.includes(id));
    const out = [];
    while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
    this.stock = out;
    this.firstBuyDone = false;
    return out;
  }

  /** Yükseltme fiyatı (kupon uygulanmış) */
  upgradePrice(id) {
    const base = TRAIN_UPGRADES[id]?.price ?? 0;
    return Math.max(1, Math.round(base * (1 - this.coupon)));
  }

  /** Atölyeden satın al. Dönüş: { ok, price, reason } — prizma düşümü çağıranın işi */
  buyUpgrade(id, prisms) {
    if (!this.stock.includes(id)) return { ok: false, reason: 'stock' };
    if (this.upgrades.includes(id)) return { ok: false, reason: 'owned' };
    const price = this.applyShopDiscount(this.upgradePrice(id));
    if (prisms < price) return { ok: false, reason: 'prisms', price };
    this.grantUpgrade(id);
    this.coupon = 0;
    this.markBought();
    return { ok: true, price };
  }

  /** Çaydanlık Tılsımı: bu duraktaki ilk alış %40 indirimli */
  applyShopDiscount(price) {
    if (this.relics.includes('teapot_charm') && !this.firstBuyDone) return Math.max(1, Math.round(price * 0.6));
    return price;
  }

  markBought() {
    this.firstBuyDone = true;
  }

  /** Yadigâr seçimi: sahip olunmayanlardan n aday (deterministik tohum) */
  relicChoices(n = 3, salt = 0) {
    const rng = new Random((this.seed ^ Math.imul(salt + 1, 0xc2b2ae35)) >>> 0);
    const pool = Object.keys(RELICS).filter((id) => !this.relics.includes(id));
    const out = [];
    while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
    return out;
  }

  // ------------------------------------------------------------------ sinerjiler
  tick(dt) {
    for (const k of Object.keys(this.cooldowns)) {
      this.cooldowns[k] -= dt;
      if (this.cooldowns[k] <= 0) delete this.cooldowns[k];
    }
  }

  /** Hasar: combo kalkanı varsa harcar ve true döner (combo korunur) */
  consumeComboShield() {
    if (this.comboShield <= 0) return false;
    this.comboShield--;
    return true;
  }

  /**
   * Olay → efekt listesi. ctx: { lives, maxLives } (whale_feather için).
   * Efektler: ADD_PRESSURE, INFINITE_STAMINA, ADD_COMBO, EXTEND_TASKS, ADD_PRISMS, COMBO_SHIELD, SWITCH_EARLY,
   *           ADD_LIFE, SHOP_DISCOUNT, DEPART_WINDOW, ADD_FOCUS, ADD_PATIENCE, UPGRADE_COUPON
   */
  evaluateTrigger(event, payload = {}, ctx = {}) {
    const fx = [];
    const R = (id) => this.relics.includes(id);
    switch (event) {
      case 'switch:perfect':
        if (R('watchmaker_gear')) fx.push({ type: 'ADD_PRESSURE', amount: 0.25, relic: 'watchmaker_gear' });
        break;
      case 'dish:served':
        if (R('chef_star_spice') && payload.grade === 'perfect') {
          fx.push({ type: 'INFINITE_STAMINA', secs: 20, relic: 'chef_star_spice' });
          fx.push({ type: 'ADD_COMBO', amount: 1, relic: 'chef_star_spice' });
        }
        break;
      case 'task:done': {
        const t = payload.type;
        if (R('warm_scarf') && (t === 'sick' || t === 'windowReq' || t === 'window')) fx.push({ type: 'EXTEND_TASKS', secs: 15, relic: 'warm_scarf' });
        if (R('firefighter_badge') && (t === 'fire' || t === 'window')) {
          fx.push({ type: 'ADD_PRISMS', amount: 10, relic: 'firefighter_badge' });
          fx.push({ type: 'COMBO_SHIELD', amount: 1, relic: 'firefighter_badge' });
          this.comboShield = Math.max(this.comboShield, 1);
        }
        break;
      }
      case 'ticket:punched':
        if (R('ghost_puncher')) fx.push({ type: 'SWITCH_EARLY', secs: 12, relic: 'ghost_puncher' });
        break;
      case 'photo:encounter':
        if (R('whale_feather')) {
          if ((ctx.lives ?? 0) < (ctx.maxLives ?? 0)) fx.push({ type: 'ADD_LIFE', amount: 1, relic: 'whale_feather' });
          else fx.push({ type: 'ADD_PRISMS', amount: 30, relic: 'whale_feather' });
        }
        break;
      case 'stop:arrive':
        this.firstBuyDone = false;
        if (R('teapot_charm')) fx.push({ type: 'DEPART_WINDOW', secs: 30, relic: 'teapot_charm' });
        break;
      case 'story:end':
        if (R('dream_jar') && payload.happy) {
          fx.push({ type: 'ADD_FOCUS', amount: 0.5, relic: 'dream_jar' });
          fx.push({ type: 'ADD_PRISMS', amount: 20, relic: 'dream_jar' });
        }
        break;
      case 'whistle':
        if (R('brass_whistle_reed') && !this.cooldowns.brass_whistle_reed) {
          fx.push({ type: 'ADD_PATIENCE', secs: 12, relic: 'brass_whistle_reed' });
          this.cooldowns.brass_whistle_reed = WHISTLE_COOLDOWN;
        }
        break;
      case 'route:complete':
        if (R('compass_prism') && payload.route === 'nightmare') {
          fx.push({ type: 'ADD_PRISMS', amount: 25, relic: 'compass_prism' });
          fx.push({ type: 'UPGRADE_COUPON', amount: 0.5, relic: 'compass_prism' });
          this.coupon = 0.5;
        }
        break;
      default:
        break;
    }
    return fx;
  }

  serialize() {
    return { v: 1, upgrades: this.upgrades.slice(), relics: this.relics.slice(), coupon: this.coupon, comboShield: this.comboShield, stockNo: this.stockNo };
  }

  deserialize(d) {
    this.reset();
    if (!d || d.v !== 1) return this;
    for (const id of d.upgrades || []) this.grantUpgrade(id);
    for (const id of d.relics || []) this.grantRelic(id);
    this.coupon = Number(d.coupon) || 0;
    this.comboShield = d.comboShield | 0;
    this.stockNo = d.stockNo | 0;
    return this;
  }
}
