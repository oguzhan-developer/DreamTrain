// Başarımlar ve kozmetik kilit açma sistemi.
import { TRAIN_SKINS, WHISTLES } from '../train/TrainSkins.js';
import { MAIN_BIOME_IDS } from '../config/biomeConfig.js';

export const ACHIEVEMENTS = [
  { id: 'first100', name: 'İlk 100 Yolcu', desc: 'Toplam 100 yolcu taşı.', check: (r, s) => s.totals.passengers + r.passengers >= 100 },
  { id: 'explorer5', name: 'Beş Dünya', desc: 'Beş farklı biyom keşfet.', check: (r, s) => new Set([...s.biomesSeen, ...r.biomesSeen]).size >= 5 },
  { id: 'untouchable', name: 'Dokunulmaz', desc: 'Hasar almadan iki dakika sür.', check: (r) => Math.max(r.longestNoHit, r.timeSinceHit) >= 120 },
  { id: 'perfect10', name: 'Kusursuz Makasçı', desc: 'Üst üste 10 mükemmel makas.', check: (r) => r.bestPerfectStreak >= 10 },
  { id: 'secret', name: 'Gizli Dünya', desc: 'Bir gizli biyom keşfet.', check: (r, s) => r.secretsFound.length + s.secretsFound.length > 0 },
  { id: 'legendary', name: 'Efsane', desc: 'Efsanevi bir karşılaşma yaşa.', check: (r) => r.legendary > 0 },
  { id: 'combo15', name: 'Beşinci Kat', desc: '×5 combo çarpanına ulaş.', check: (r) => r.maxCombo >= 15 },
  { id: 'distance3k', name: 'Uzun Yolculuk', desc: 'Tek koşuda 3 km yol al.', check: (r) => r.distance >= 3000 },
  { id: 'riskTaker', name: 'Cesur Rota', desc: 'Riskli bir rotayı baştan sona tamamla.', check: (r) => (r.riskDone || 0) > 0 },
  { id: 'station', name: 'İstasyon Şefi', desc: 'Bir durak hediye sandığını aç.', check: (r) => r.stations > 0 },
  { id: 'whaleFriend', name: 'Balinanın Dostu', desc: 'Dev Gökyüzü Balinası ile karşılaş.', check: (r) => r.encounters.includes('skyWhale') },
  { id: 'ghostSeer', name: 'Hayaletleri Gördüm', desc: 'Bir hayalet yolcu topla.', check: (r) => (r.ghosts || 0) > 0 },
  { id: 'nearMiss10', name: 'Kıl Payı', desc: 'Bir koşuda 10 kıl payı geçiş.', check: (r) => r.nearMisses >= 10 },
  { id: 'collector', name: 'Kristal Avcısı', desc: 'Toplam 100 kristal topla.', check: (r, s) => s.totals.crystals + r.crystals >= 100 },
  { id: 'conductor', name: 'Usta Kondüktör', desc: 'Bir koşuda 25 tren içi görev tamamla.', check: (r) => (r.tasksDone || 0) >= 25 },
  { id: 'photographer', name: 'Rüya Fotoğrafçısı', desc: 'Bir özel olayın fotoğrafını çek.', check: (r) => (r.photos || 0) > 0 },
  { id: 'dreamCook', name: 'Rüya Aşçısı', desc: 'Her ana biyomun yemeğini tam kıvamında pişir.', check: (r, s) => MAIN_BIOME_IDS.every((b) => (s.perfectDishes || []).includes(b)) },
  { id: 'atlas', name: 'Rüya Atlası', desc: 'Bütün ana biyomları gör.', check: (r, s) => MAIN_BIOME_IDS.every((b) => s.biomesSeen.includes(b) || r.biomesSeen.includes(b)) },
];

function unlockMet(u, run, save) {
  if (!u) return true;
  const t = save.totals;
  switch (u.type) {
    case 'score':
      return Math.max(save.highScore, run?.score || 0) >= u.value;
    case 'prisms':
      return t.prisms + (run?.prisms || 0) >= u.value;
    case 'biomes':
      return new Set([...save.biomesSeen, ...(run?.biomesSeen || [])]).size >= u.value;
    case 'combo':
      return Math.max(save.best.combo, run?.maxCombo || 0) >= u.value;
    case 'perfects':
      return t.perfectSwitches + (run?.perfectSwitches || 0) >= u.value;
    case 'runs':
      return save.runs >= u.value;
    case 'passengers':
      return t.passengers + (run?.passengers || 0) >= u.value;
    case 'secret':
      return save.secretsFound.length + (run?.secretsFound?.length || 0) >= u.value;
    case 'distance':
      return Math.max(save.best.distance, run?.distance || 0) >= u.value;
    default:
      return false;
  }
}

export class AchievementSystem {
  constructor(save, bus) {
    this.save = save;
    this.bus = bus;
  }

  get data() {
    return this.save.data;
  }

  /** Koşu sırasında ve sonunda çağrılır. */
  check(run) {
    const s = this.data;
    const got = [];
    for (const a of ACHIEVEMENTS) {
      if (s.achievements[a.id]) continue;
      let ok = false;
      try {
        ok = a.check(run, s);
      } catch {
        ok = false;
      }
      if (ok) {
        s.achievements[a.id] = Date.now();
        got.push(a);
        this.bus.emit('achievement', { def: a });
      }
    }
    this.checkUnlocks(run);
    if (got.length) this.save.save();
    return got;
  }

  checkUnlocks(run = null) {
    const s = this.data;
    let changed = false;
    for (const skin of Object.values(TRAIN_SKINS)) {
      if (!s.unlocked.trains.includes(skin.id) && unlockMet(skin.unlock, run, s)) {
        s.unlocked.trains.push(skin.id);
        changed = true;
        this.bus.emit('unlock', { kind: 'train', item: skin });
      }
    }
    for (const w of Object.values(WHISTLES)) {
      if (!s.unlocked.whistles.includes(w.id) && unlockMet(w.unlock, run, s)) {
        s.unlocked.whistles.push(w.id);
        changed = true;
        this.bus.emit('unlock', { kind: 'whistle', item: w });
      }
    }
    if (changed) this.save.save();
  }

  progress() {
    const s = this.data;
    return ACHIEVEMENTS.map((a) => ({ ...a, done: !!s.achievements[a.id], at: s.achievements[a.id] || null }));
  }
}
