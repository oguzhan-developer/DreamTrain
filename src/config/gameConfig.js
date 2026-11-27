// Genel oyun sabitleri. Oynanış sayıları tek bir yerde tutulur.

export const LANE_COUNT = 3;
export const LANE_WIDTH = 4;
export const laneX = (lane) => (lane - 1) * LANE_WIDTH;

export const CHUNK_LENGTH = 90;
export const CHUNKS_AHEAD = 6;
export const CHUNKS_BEHIND = 1;
export const CHUNK_SLOTS = CHUNKS_AHEAD + CHUNKS_BEHIND + 1;

export const GAME = {
  fixedStep: 1 / 120,
  maxFrameDelta: 0.1,

  // Hız (m/s)
  baseSpeed: 21,
  speedGain: 13,
  speedTau: 170,
  loopSpeedBonus: 3.5,
  maxSpeed: 40,

  // Makas
  crossoverLength: 16,
  switchWindowTime: 2.1, // saniye — normal makasta karar penceresi
  switchWindowMin: 1.45,
  fastWindowTime: 0.95,
  delayedThrowTime: 0.5,
  flickerPeriod: 0.55,
  inputBufferTime: 0.3,
  coyoteTime: 0.12,
  perfectWindow: 0.42,
  hiddenRevealDistance: 38,

  // Çarpışma
  trainHalfWidth: 1.15,
  nearMissMargin: 1.5,

  // Can
  startLives: 3,
  maxLives: 5,
  invulnerableTime: 1.6,

  // Odak / düdük
  focusDuration: 4,
  focusTimeScale: 0.55,
  focusScoreBonus: 2,
  focusMagnetRange: 28,
  whistleCooldown: 1.2,
  whistleRange: 70,

  // Vagon
  passengersPerWagon: 5,
  maxWagons: 6,
  wagonSpacing: 9.2,

  // İçerik ufku
  contentHorizonMin: 230,
  contentHorizonTime: 8.5,
  cleanupBehind: 30,
};

export const SCORE = {
  perMeter: 1,
  passenger: 100,
  vip: 300,
  rare: 650,
  biome: 400,
  mystery: 250,
  ghost: 220,
  event: 400,
  crystalScore: 500,
  perfectSwitch: 150,
  nearMiss: 120,
  biomeCleared: 1000,
  stationScore: 2500,
  chainStep: 150,
  ringPass: 600,
  secretBiome: 5000,
};

export const COMBO_TIERS = [0, 3, 6, 10, 15]; // ×1..×5 eşikleri

export const FOCUS_GAIN = {
  perfect: 12,
  passenger: 4,
  nearMiss: 7,
  crystal: 25,
};

export const QUALITY = {
  low: { pixelRatio: 0.75, bloom: false, particles: 0.35, shadows: false, post: false, maxPixelRatio: 1 },
  medium: { pixelRatio: 1, bloom: true, particles: 0.7, shadows: false, post: true, maxPixelRatio: 1.25 },
  high: { pixelRatio: 1.5, bloom: true, particles: 1, shadows: true, post: true, maxPixelRatio: 2 },
};

export const DEFAULT_KEYS = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  whistle: ['KeyW', 'ArrowUp'],
  focus: ['Space'],
  pause: ['KeyP', 'Escape'],
  mute: ['KeyM'],
  debug: ['F3'],
};

export const ACTION_LABELS = {
  left: 'Sol makas',
  right: 'Sağ makas',
  whistle: 'Düdük',
  focus: 'Rüya Odağı',
  pause: 'Duraklat',
  mute: 'Ses aç/kapat',
  debug: 'Debug paneli',
};
