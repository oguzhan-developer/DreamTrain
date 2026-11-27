// Dream Director olay kataloğu. İçerik üreten olayların generate() fonksiyonları saf mantıktır.
// category: atmospheric (yalnızca görsel), gameplay (içerik üretir), encounter (set-piece: görsel + içerik)
import { GAME } from '../config/gameConfig.js';
import { targetLane } from '../gameplay/TrackPath.js';

export const RARITY = {
  common: { weight: 10, label: 'Yaygın' },
  rare: { weight: 4, label: 'Nadir' },
  veryRare: { weight: 1.6, label: 'Çok Nadir' },
  legendary: { weight: 0.55, label: 'Efsanevi' },
};

const L = GAME.crossoverLength;
const LANES = [0, 1, 2];

function neighbor(rng, lane) {
  const opts = [lane - 1, lane + 1].filter((l) => l >= 0 && l <= 2);
  return rng.pick(opts);
}

/** Basit beat: makas + isteğe bağlı engel satırı; dönüş { zone, o, blocked } */
function beat(gen, c, { type = 'double', obstacleChance = 0.6, rowOpts = {}, reactScale = 1, speedScale = 1 } = {}) {
  const stage = gen.ctx.stage();
  const speed = gen.speedEstimate(speedScale);
  const s = c + stage.reaction * reactScale * speed;
  const zone = gen.placeSwitch(s, type);
  const o = s + L + 6;
  let blocked = null;
  if (zone && gen.rng.chance(obstacleChance)) blocked = gen.placeObstacleRow(o, zone, stage, { speed, ...rowOpts });
  return { zone, o, s, blocked, stage, speed };
}

// ------------------------------------------------------------------ içerik üreticileri

function genCrystalRain(gen, c) {
  const b = beat(gen, c, { obstacleChance: 0.35, rowOpts: { doubleChance: 0 } });
  for (const lane of LANES) {
    if (b.blocked && b.blocked.includes(lane)) continue;
    gen.placeCrystals(lane, c + 4, 3, gen.rng.chance(0.65) ? 'score' : 'focus', 4.5);
  }
  return b.o + 5;
}

function genGoldenConvoy(gen, c, ev) {
  const st = (ev.state ||= { lane: 1 });
  const next = gen.rng.chance(0.7) ? neighbor(gen.rng, st.lane) : st.lane;
  const b = beat(gen, c, { obstacleChance: 0.55, rowOpts: { avoidLanes: [next], doubleChance: 0 } });
  gen.placePassengers(next, b.o - 3, 3, 'vip', { event: 'goldenConvoy' });
  st.lane = next;
  return b.o + 8;
}

function genGhostTrain(gen, c) {
  const b = beat(gen, c, { obstacleChance: 0.45 });
  const free = LANES.filter((l) => !b.blocked || !b.blocked.includes(l));
  gen.placePassengers(gen.rng.pick(free), b.o + 4, 3, 'ghost', { hidden: true, event: 'ghostTrain' });
  return b.o + 6;
}

function genSpeedTunnel(gen, c) {
  const b = beat(gen, c, { obstacleChance: 0.4, speedScale: 1.3, rowOpts: { behaviors: ['static'], doubleChance: 0 } });
  const free = LANES.filter((l) => !b.blocked || !b.blocked.includes(l));
  gen.emit({ kind: 'ring', lane: gen.rng.pick(free), d: b.o + 3, variant: 'speed' });
  return b.o + 6;
}

function genDarkPassage(gen, c) {
  const b = beat(gen, c, { obstacleChance: 0.7, reactScale: 1.12, rowOpts: { glow: true, behaviors: ['static', 'laneShift', 'biome'] } });
  if (gen.rng.chance(0.6)) {
    const free = LANES.filter((l) => !b.blocked || !b.blocked.includes(l));
    gen.placeCrystals(gen.rng.pick(free), b.o + 6, 2, 'score');
  }
  return b.o + 5;
}

function genDreamChain(gen, c, ev) {
  const st = (ev.state ||= { lane: 1, index: 0 });
  const next = neighbor(gen.rng, st.lane);
  const b = beat(gen, c, { obstacleChance: 0.5, rowOpts: { avoidLanes: [next], doubleChance: 0 } });
  for (let i = 0; i < 3; i++) gen.emit({ kind: 'orb', lane: next, d: b.o - 4 + i * 4, index: st.index++, event: ev.uid });
  st.lane = next;
  return b.o + 8;
}

function genRiskRoute(gen, c, ev) {
  const rng = gen.rng;
  const stage = gen.ctx.stage();
  const speed = gen.speedEstimate();
  const side = rng.chance(0.5) ? 0 : 2;
  const safe = 2 - side;
  const pair = [side, 1];
  // Giriş makası — her yöne geçilebilir
  const s0 = c + stage.reaction * speed + 10;
  const entry = gen.placeSwitch(s0, 'double', { tag: 'riskEntry' });
  gen.emit({ kind: 'sign', d: s0 - 30, lane: side, text: 'RİSKLİ ROTA', style: 'risk' });
  gen.emit({ kind: 'sign', d: s0 - 30, lane: safe, text: 'GÜVENLİ ROTA', style: 'safe' });
  let cur = s0 + L + 12;
  const start = cur;
  const beats = rng.int(4, 5);
  for (let i = 0; i < beats; i++) {
    const s = cur + stage.reaction * 0.8 * speed;
    const zone = gen.placeSwitch(s, 'double', { lanesFilter: (l) => pair.includes(l), tag: 'risk' });
    const o = s + L + 6;
    if (zone) {
      const blocked = gen.placeObstacleRow(o, zone, stage, { speed, lanes: pair, doubleChance: 0 }) || [];
      // Ödüller riskli çiftte, engelsiz şeritte
      const open = pair.filter((l) => !blocked.includes(l));
      gen.placeCrystals(rng.pick(open.length ? open : pair), o + 4, 2, null, 3.5, { prismScale: 3.5 });
      gen.placePassengers(rng.pick(pair), o + 12, 2, rng.chance(0.5) ? 'vip' : null, { rareScale: 2.5 });
    }
    // Güvenli şeritte seyrek ödül
    if (i % 2 === 0) gen.placePassengers(safe, o, 1, 'normal');
    cur = o + 6;
  }
  gen.emit({ kind: 'riskSection', d0: start, d1: cur, side, safe });
  void entry;
  return cur + 10;
}

function genStation(gen, c, ev) {
  const rng = gen.rng;
  const speed = gen.speedEstimate();
  const s = c + Math.max(14 * speed, 120);
  gen.placeSwitch(s, 'double', { tag: 'station' });
  const st = s + L + Math.max(60, speed * 5);
  const pool = ['heal', 'score', 'crystals', 'biomeBonus', 'shield'];
  if (gen.ctx.lives() >= gen.ctx.maxLives()) pool.splice(pool.indexOf('heal'), 1);
  const rewards = rng.shuffle(pool).slice(0, 3);
  gen.emit({ kind: 'station', d: st, rewards, event: ev.uid });
  return st + 30;
}

function genSecretPassage(gen, c, ev) {
  const rng = gen.rng;
  const speed = gen.speedEstimate();
  const s = c + Math.max(14 * speed, 120);
  gen.placeSwitch(s, 'double', { tag: 'secret' });
  const lane = rng.pick([0, 2]);
  const d = s + L + 34;
  gen.emit({ kind: 'secretPortal', lane, d, target: ev.target || null, event: ev.uid });
  gen.placeCrystals(lane, s + L + 4, 3, 'prism', 7);
  return d + 30;
}

function encounterBeats(kind, obstacleChance = 0.85) {
  return (gen, c) => {
    const b = beat(gen, c, { obstacleChance, rowOpts: { kind, doubleChance: kind === 'leviathanWave' ? 0.4 : 0.2 } });
    const free = LANES.filter((l) => !b.blocked || !b.blocked.includes(l));
    if (gen.rng.chance(0.55)) gen.placeCrystals(gen.rng.pick(free), b.o + 6, 2, gen.rng.chance(0.3) ? 'prism' : 'score');
    return b.o + 6;
  };
}

function genCosmicGate(gen, c, ev) {
  const st = (ev.state ||= { lane: 1, index: 0 });
  const b = beat(gen, c, { obstacleChance: 0.35, rowOpts: { doubleChance: 0, behaviors: ['static'] } });
  const free = LANES.filter((l) => !b.blocked || !b.blocked.includes(l));
  const lane = free.includes(targetLane(st.lane, 'L')) && gen.rng.chance(0.5) ? targetLane(st.lane, 'L') : gen.rng.pick(free);
  gen.emit({ kind: 'ring', lane, d: b.o + 6, variant: 'cosmic', index: st.index++, event: ev.uid });
  st.lane = lane;
  return b.o + 10;
}

// ------------------------------------------------------------------ katalog

export const EVENTS = [
  // Atmosferik
  { id: 'giantCreature', name: 'Dev Canlı Geçişi', category: 'atmospheric', rarity: 'common', cooldown: 40, minTime: 8, duration: 14 },
  { id: 'meteorShower', name: 'Meteor Yağmuru', category: 'atmospheric', rarity: 'common', cooldown: 45, minTime: 15, duration: 12, major: true },
  { id: 'distantCity', name: 'Uzak Şehir', category: 'atmospheric', rarity: 'rare', cooldown: 70, minTime: 20, duration: 16 },
  { id: 'skyShift', name: 'Gökyüzü Değişimi', category: 'atmospheric', rarity: 'common', cooldown: 35, minTime: 10, duration: 14 },
  { id: 'lightPortal', name: 'Işık Portalı', category: 'atmospheric', rarity: 'rare', cooldown: 60, minTime: 25, duration: 12 },
  { id: 'collapse', name: 'Çevresel Yıkım', category: 'atmospheric', rarity: 'rare', cooldown: 70, minTime: 30, duration: 12, major: true },
  { id: 'spectacle', name: 'Büyük Rüya Gösterisi', category: 'atmospheric', rarity: 'common', cooldown: 30, minTime: 6, duration: 14, major: true },

  // Oynanış
  { id: 'crystalRain', name: 'Kristal Yağmuru', category: 'gameplay', rarity: 'common', cooldown: 50, minTime: 20, length: 240, generate: genCrystalRain, perf: { struggling: 2.2, excelling: 0.8 } },
  { id: 'goldenConvoy', name: 'Altın Yolcu Konvoyu', category: 'gameplay', rarity: 'rare', cooldown: 70, minTime: 30, length: 260, generate: genGoldenConvoy, perf: { struggling: 1.2, excelling: 1.3 } },
  { id: 'ghostTrain', name: 'Hayalet Tren', category: 'gameplay', rarity: 'rare', cooldown: 80, minTime: 40, length: 260, generate: genGhostTrain },
  { id: 'speedTunnel', name: 'Hız Tüneli', category: 'gameplay', rarity: 'rare', cooldown: 70, minTime: 45, length: 300, generate: genSpeedTunnel, speedMult: 1.32, scoreMult: 2, perf: { struggling: 0.4, excelling: 1.6 } },
  { id: 'darkPassage', name: 'Karanlık Geçit', category: 'gameplay', rarity: 'veryRare', cooldown: 100, minTime: 75, length: 260, generate: genDarkPassage, perf: { struggling: 0.2, excelling: 1.6 } },
  { id: 'dreamChain', name: 'Rüya Zinciri', category: 'gameplay', rarity: 'common', cooldown: 45, minTime: 25, length: 260, generate: genDreamChain },
  { id: 'riskRoute', name: 'Riskli Rota', category: 'gameplay', rarity: 'common', cooldown: 40, minTime: 35, length: 0, generate: genRiskRoute, perf: { struggling: 0.5, excelling: 2.0 } },
  { id: 'specialStation', name: 'Özel İstasyon', category: 'gameplay', rarity: 'rare', cooldown: 90, minTime: 40, length: 0, generate: genStation, perf: { struggling: 1.8, excelling: 1 } },
  { id: 'secretPassage', name: 'Gizli Geçit', category: 'gameplay', rarity: 'veryRare', cooldown: 150, minTime: 60, length: 0, generate: genSecretPassage, noMicro: true },

  // Özel karşılaşmalar (set-piece)
  { id: 'skyWhale', name: 'Dev Gökyüzü Balinası', category: 'encounter', rarity: 'rare', cooldown: 150, minTime: 50, length: 380, biomes: ['clouds', 'ocean', 'cosmic', 'garden', 'origami'], generate: encounterBeats('whaleTail', 0.75), encounter: 'skyWhale', major: true },
  { id: 'ghostLoco', name: 'Hayalet Lokomotif', category: 'encounter', rarity: 'veryRare', cooldown: 180, minTime: 70, length: 380, biomes: null, generate: encounterBeats('ghostCrossing', 0.8), encounter: 'ghostLoco', major: true },
  { id: 'leviathan', name: 'Okyanus Leviathanı', category: 'encounter', rarity: 'veryRare', cooldown: 180, minTime: 60, length: 380, biomes: ['ocean', 'ice', 'cosmic'], generate: encounterBeats('leviathanWave', 0.85), encounter: 'leviathan', major: true },
  { id: 'mechDragon', name: 'Mekanik Ejderha', category: 'encounter', rarity: 'veryRare', cooldown: 200, minTime: 90, length: 400, biomes: ['volcano', 'neon', 'desert', 'time', 'library'], generate: encounterBeats('dragonFire', 0.9), encounter: 'mechDragon', major: true },
  { id: 'cosmicGate', name: 'Kozmik Kapı', category: 'encounter', rarity: 'legendary', cooldown: 240, minTime: 60, length: 340, biomes: null, generate: genCosmicGate, encounter: 'cosmicGate', major: true, legendary: true },
];

export const EVENT_BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
