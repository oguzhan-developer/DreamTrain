// Genel oyun sabitleri. Oynanış sayıları tek bir yerde tutulur.

export const LANE_COUNT = 3;
export const LANE_WIDTH = 4;
export const laneX = (lane) => (lane - 1) * LANE_WIDTH;

export const CHUNK_LENGTH = 90;
export const CHUNKS_AHEAD = 6;
export const CHUNKS_BEHIND = 2; // durakta başlarken peronun gerisine kadar ray görünsün
export const CHUNK_SLOTS = CHUNKS_AHEAD + CHUNKS_BEHIND + 1;

export const GAME = {
  fixedStep: 1 / 120,
  maxFrameDelta: 0.1,

  // Hız (m/s)
  baseSpeed: 9,
  speedGain: 6,
  speedTau: 420,
  loopSpeedBonus: 1.5,
  maxSpeed: 16,

  // Makas
  crossoverLength: 16,
  switchWindowTime: 32, // saniye — makas bu kadar önce duyurulur, kol o andan itibaren ayarlanabilir
  switchWindowMin: 24,
  fastWindowTime: 9,
  delayedThrowTime: 3,
  flickerPeriod: 1.3,
  inputBufferTime: 0.4,
  coyoteTime: 0.35,
  perfectWindow: 4,
  hiddenRevealDistance: 110,

  // Çarpışma
  trainHalfWidth: 1.15,
  nearMissMargin: 1.5,

  // Can
  startLives: 3,
  maxLives: 5,
  invulnerableTime: 1.6,

  // Düdük
  whistleCooldown: 1.2,
  whistleRange: 70,

  // Vagon
  passengersPerWagon: 5,
  maxWagons: 6,
  wagonSpacing: 9.2,

  // İçerik ufku
  contentHorizonMin: 360,
  contentHorizonTime: 34,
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

export const QUALITY = {
  // pixelRatio/maxPixelRatio: ekran yoğunluğunun (devicePixelRatio) üst sınırı; supersample: yoğunluğun çarpanı (ultra: ekrandan
  // büyük çizip küçültür). msaa: sahne hedefinde kenar yumuşatma örneği (efekt zincirinde tarayıcının MSAA'sı çalışmaz; iGPU'da
  // 1920x1200'de 4 örnek 2'ye göre kare başına ~5 ms pahalı: yüksekte 2, ultrada 4).
  // sharpen: son karede hafif keskinleştirme. Seçilen kalitede çözünürlük düşürülmez (uyarlanabilir ölçek yalnız 'auto').
  low: { pixelRatio: 0.75, bloom: false, particles: 0.35, shadows: false, post: false, maxPixelRatio: 1, lodScale: 0.6, msaa: 0, sharpen: 0 },
  medium: { pixelRatio: 1.25, bloom: true, particles: 0.7, shadows: false, post: true, maxPixelRatio: 1.25, lodScale: 1, msaa: 2, sharpen: 0.3 },
  high: { pixelRatio: 2, bloom: true, particles: 1, shadows: true, post: true, maxPixelRatio: 2, lodScale: 1.5, msaa: 2, sharpen: 0.35 },
  ultra: { pixelRatio: 3, bloom: true, particles: 1, shadows: true, post: true, maxPixelRatio: 3, supersample: 1.5, lodScale: 2.5, msaa: 4, sharpen: 0.25 },
};

export const DEFAULT_KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft', 'ShiftRight'],
  crouch: ['KeyC'],
  interact: ['KeyE'],
  drop: ['KeyQ'],
  map: ['Tab'],
  pause: ['KeyP', 'Escape'],
  mute: ['KeyM'],
  debug: ['F3'],
  throttleUp: ['KeyR'],
  throttleDown: ['KeyF'],
  jump: ['Space'],
};

export const ACTION_LABELS = {
  forward: 'İleri yürü',
  back: 'Geri yürü',
  left: 'Sola yürü',
  right: 'Sağa yürü',
  run: 'Koş',
  crouch: 'Eğil',
  interact: 'Etkileşim',
  drop: 'Eşyayı bırak',
  map: 'Harita ve geliştirmeler',
  pause: 'Duraklat',
  mute: 'Ses aç/kapat',
  debug: 'Debug paneli',
  throttleUp: 'Gaz kolunu aç',
  throttleDown: 'Gaz kolunu kıs',
  jump: 'Karşı perona zıpla',
};

// Tren içi (FPS) sabitleri
export const PLAYER = {
  walkSpeed: 3.4,
  runSpeed: 6.2,
  crouchSpeed: 1.8,
  eyeHeight: 1.65,
  crouchEye: 1.05,
  radius: 0.3,
  reach: 2.6,
  stamina: 6, // saniye koşu
  staminaRegen: 0.8,
  mouseSensitivity: 0.0022,
};

export const BOILER = {
  max: 100,
  drainPerSec: 0.45, // tam gazda (tek vagon): dolu kazan ~220 sn'de boşalır; bir kürek ≈ 1 dakika. Gaz kademesi ve vagon sayısı çarpar (bkz. TrainPhysics)
  shovel: 28,
  lowThreshold: 35,
};
