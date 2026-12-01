// Kalıcı meta-ilerleme: 4 lokomotif sınıfı (saf veri + açılım kuralları).

export const TRAIN_CLASSES = {
  classic: {
    id: 'classic',
    name: 'Klasik Buharlı',
    icon: '🚂',
    unlock: { type: 'default' },
    lives: 3,
    startUpgrades: [],
    startRelics: [],
    mods: {},
  },
  banquet: {
    id: 'banquet',
    name: 'Ziyafet Ekspresi',
    icon: '🍽',
    unlock: { type: 'act', value: 1 },
    lives: 3,
    startUpgrades: ['copper_pan'],
    startRelics: [],
    mods: { dishPrisms: 1.75, boilerDrain: 1.15 },
  },
  express: {
    id: 'express',
    name: 'Sürat Postası',
    icon: '⚡',
    unlock: { type: 'victory', value: 1 },
    lives: 2,
    startUpgrades: ['steam_boots'],
    startRelics: [],
    mods: { perfectSwitch: 2 },
  },
  explorer: {
    id: 'explorer',
    name: 'Kâşif Kervanı',
    icon: '🔭',
    unlock: { type: 'relics', value: 5 },
    lives: 3,
    startUpgrades: [],
    startRelics: 'random1',
    mods: { openCars: ['observation', 'collection'] },
  },
};

export const CLASS_ORDER = ['classic', 'banquet', 'express', 'explorer'];

export function defaultMeta() {
  return { classes: ['classic'], selectedClass: 'classic', actsCleared: 0, victories: 0, relicsSeen: [] };
}

/** Meta kaydını güvenli biçime getir (eksik alanlar varsayılan) */
export function normalizeMeta(m) {
  const d = defaultMeta();
  if (!m || typeof m !== 'object') return d;
  const classes = Array.isArray(m.classes) ? m.classes.filter((c) => TRAIN_CLASSES[c]) : [];
  if (!classes.includes('classic')) classes.unshift('classic');
  return {
    classes,
    selectedClass: classes.includes(m.selectedClass) ? m.selectedClass : 'classic',
    actsCleared: Math.max(0, m.actsCleared | 0),
    victories: Math.max(0, m.victories | 0),
    relicsSeen: Array.isArray(m.relicsSeen) ? [...new Set(m.relicsSeen)] : [],
  };
}

/** Açılım koşulu sağlanıyor mu */
export function isUnlocked(id, meta) {
  const c = TRAIN_CLASSES[id];
  if (!c) return false;
  const u = c.unlock;
  switch (u.type) {
    case 'default':
      return true;
    case 'act':
      return meta.actsCleared >= u.value;
    case 'victory':
      return meta.victories >= u.value;
    case 'relics':
      return meta.relicsSeen.length >= u.value;
    default:
      return false;
  }
}

/** Meta'yı güncelle; yeni açılan sınıf id'lerini döndürür */
export function refreshUnlocks(meta) {
  const fresh = [];
  for (const id of CLASS_ORDER) {
    if (!meta.classes.includes(id) && isUnlocked(id, meta)) {
      meta.classes.push(id);
      fresh.push(id);
    }
  }
  return fresh;
}

/** Sınıfın açılım koşulunun kısa etiketi (kilitli kart için) */
export function unlockLabel(id) {
  const u = TRAIN_CLASSES[id]?.unlock;
  if (!u) return '';
  if (u.type === 'act') return 'I. perde';
  if (u.type === 'victory') return '1 zafer';
  if (u.type === 'relics') return `${u.value} yadigâr`;
  return '';
}
