// Biyomların veri tanımları (renk paleti, zemin, parçacık, müzik, ambiyans).
// Görsel inşa kodu src/biomes/<id>/ altındadır; bu dosya yalnızca veridir.

export const GROUND = {
  CLOUDS: 0, DUNES: 1, CITY: 2, WATER: 3, VOID: 4, FOREST: 5, ICE: 6,
  LIBRARY: 7, LAVA: 8, GRASS: 9, AUTUMN: 10, PAPER: 11, RAINBOW: 12, MIRROR: 13, GLACIER: 14, SEA: 15,
  CLOCKWORK: 32,
};

export const PARTICLE_SHAPE = { DOT: 0, STREAK: 1, SPARKLE: 2, LEAF: 3, BUBBLE: 4, PAGE: 5 };

const P = PARTICLE_SHAPE;
const G = GROUND;

export const BIOMES = {
  clouds: {
    id: 'clouds', name: 'Bulut Ovası', subtitle: 'Pastel bir gökyüzünün sessiz rüyası', calm: true,
    palette: {
      skyTop: 0x5a86da, skyHorizon: 0xf6c8e0, skyBottom: 0xf4e4f0, sunColor: 0xfff1c9, sunDir: [0.3, 0.32, -1], sunSize: 0.035, sunGlow: 0.6,
      stars: 0, cloudiness: 0.8, fogColor: 0xeac8de, fogDensity: 0.0034,
      hemiSky: 0xe8f0ff, hemiGround: 0xffd6e8, hemiIntensity: 1.1, dirColor: 0xfff0d8, dirIntensity: 1.8, exposure: 0.88, bloom: 0.35,
      rail: 0xf6f2e8, railEmissive: 0xffd77a, railGlow: 0.9, sleeper: 0xd9b98a, steam: 0xffffff, window: 0xffe6a8, accent: '#ffd36b',
    },
    ground: { pattern: G.CLOUDS, colorA: 0xffffff, colorB: 0xf2d6ea, colorC: 0xc9d8ff, scale: 0.012, height: 2.6, speed: 0.6, emissive: 0xfff3fb, emissiveStrength: 0.04, y: -3.2 },
    particles: { shape: P.DOT, color: 0xffffff, color2: 0xffe3f1, size: 0.35, count: 600, vel: [0.4, 0.15, 0.6], sway: 0.6, additive: true },
    music: ['clouds_a', 'clouds_b', 'clouds_c'], ambient: 'clouds', gate: 'arch',
  },
  desert: {
    id: 'desert', name: 'Çöl Mirajı', subtitle: 'Kumların altında uyuyan antik sırlar', calm: false,
    palette: {
      skyTop: 0x3d7fd0, skyHorizon: 0xffc982, skyBottom: 0xf7b36a, sunColor: 0xfff2c0, sunDir: [-0.2, 0.22, -1], sunSize: 0.075, sunGlow: 1.0,
      stars: 0, cloudiness: 0.1, fogColor: 0xf3c48c, fogDensity: 0.0055,
      hemiSky: 0xffe3b0, hemiGround: 0xc98a4a, hemiIntensity: 1.1, dirColor: 0xffe1a8, dirIntensity: 2.4, exposure: 1.02, bloom: 0.45,
      rail: 0x9c7b52, railEmissive: 0xff9a3c, railGlow: 0.25, sleeper: 0x6e4a2c, steam: 0xfff0d6, window: 0xffb764, accent: '#ffb05a',
    },
    ground: { pattern: G.DUNES, colorA: 0xf0c07a, colorB: 0xc98d4f, colorC: 0xffe2a8, scale: 0.02, height: 5.5, speed: 0.0, emissive: 0x000000, emissiveStrength: 0, y: -1.1 },
    particles: { shape: P.STREAK, color: 0xf6d29a, color2: 0xe0a868, size: 0.22, count: 900, vel: [-6, 0.2, 2], sway: 0.3, additive: false },
    music: ['desert_a', 'desert_b'], ambient: 'desert', gate: 'stone',
  },
  neon: {
    id: 'neon', name: 'Neon Şehir', subtitle: 'Yağmurlu geleceğin parıldayan metropolü', calm: false,
    palette: {
      skyTop: 0x080418, skyHorizon: 0x5a1a6e, skyBottom: 0x14082a, sunColor: 0xff4fd8, sunDir: [0, 0.12, -1], sunSize: 0.0, sunGlow: 0.0,
      stars: 0.15, cloudiness: 0.3, fogColor: 0x2a1240, fogDensity: 0.0078,
      hemiSky: 0x6a4cff, hemiGround: 0xff2f9a, hemiIntensity: 0.75, dirColor: 0x8fa4ff, dirIntensity: 0.6, exposure: 1.05, bloom: 1.05,
      rail: 0x2a2f45, railEmissive: 0x37f2ff, railGlow: 2.2, sleeper: 0x1a1c2a, steam: 0xc6b8ff, window: 0x6ff8ff, accent: '#3ff0ff',
    },
    ground: { pattern: G.CITY, colorA: 0x0c0d18, colorB: 0x1d2140, colorC: 0xff3fbf, scale: 0.05, height: 0, speed: 0, emissive: 0x2ce8ff, emissiveStrength: 0.9, y: -0.6 },
    particles: { shape: P.STREAK, color: 0x9fdcff, color2: 0xff8ad8, size: 0.12, count: 1400, vel: [0.4, -22, 2], sway: 0, additive: true },
    music: ['neon_a', 'neon_b', 'neon_c'], ambient: 'neon', gate: 'digital',
  },
  ocean: {
    id: 'ocean', name: 'Gece Okyanusu', subtitle: 'Ay ışığında uyuyan derinlikler', calm: true,
    palette: {
      skyTop: 0x020a1e, skyHorizon: 0x10406a, skyBottom: 0x031628, sunColor: 0xd9f2ff, sunDir: [0.4, 0.35, -1], sunSize: 0, sunGlow: 0.6,
      stars: 0.7, cloudiness: 0.15, fogColor: 0x0f3a5e, fogDensity: 0.0068,
      hemiSky: 0x4f8fd0, hemiGround: 0x0a2440, hemiIntensity: 0.9, dirColor: 0xbfe2ff, dirIntensity: 0.9, exposure: 1.1, bloom: 0.95,
      rail: 0x6ea5c8, railEmissive: 0x52e6ff, railGlow: 1.5, sleeper: 0x2e4a5c, steam: 0xb8f0ff, window: 0x7ff0ff, accent: '#6fe4ff',
    },
    ground: { pattern: G.SEA, colorA: 0x03182e, colorB: 0x0c4a66, colorC: 0x3a78a8, scale: 0.03, height: 0.35, speed: 1.0, emissive: 0x35e0ff, emissiveStrength: 0.55, y: -1.4 },
    particles: { shape: P.DOT, color: 0x8ff4ff, color2: 0xc8a8ff, size: 0.2, count: 420, vel: [0.15, 0.35, 0.2], sway: 1.2, additive: true },
    music: ['ocean_a', 'ocean_b'], ambient: 'ocean', gate: 'jelly',
  },
  cosmic: {
    id: 'cosmic', name: 'Kozmik Boşluk', subtitle: 'Gerçekliğin sınırları ötesinde', calm: false,
    palette: {
      skyTop: 0x02010a, skyHorizon: 0x1a0d3c, skyBottom: 0x05030f, sunColor: 0xaee6ff, sunDir: [-0.5, 0.25, -1], sunSize: 0.02, sunGlow: 0.7,
      stars: 1.0, cloudiness: 0, fogColor: 0x0b0620, fogDensity: 0.0042,
      hemiSky: 0x7f6cff, hemiGround: 0x1c0f3a, hemiIntensity: 0.8, dirColor: 0xd8e6ff, dirIntensity: 1.1, exposure: 1.1, bloom: 1.15,
      rail: 0xc8d8ff, railEmissive: 0x9f7bff, railGlow: 2.4, sleeper: 0x2a2450, steam: 0xd2c4ff, window: 0xc6a8ff, accent: '#b49bff',
    },
    ground: { pattern: G.VOID, colorA: 0x03020a, colorB: 0x241450, colorC: 0x7fd8ff, scale: 0.01, height: 0, speed: 0.2, emissive: 0x6a4cff, emissiveStrength: 0.6, y: -22 },
    particles: { shape: P.SPARKLE, color: 0xe6e0ff, color2: 0x8fd4ff, size: 0.28, count: 800, vel: [0, 0, 3], sway: 0.2, additive: true },
    music: ['cosmic_a', 'cosmic_b'], ambient: 'cosmic', gate: 'starRing',
  },
  forest: {
    id: 'forest', name: 'Zümrüt Orman', subtitle: 'Devlerin ve ateş böceklerinin yurdu', calm: true,
    palette: {
      skyTop: 0x1d4a3a, skyHorizon: 0x9fd6a2, skyBottom: 0x2d5a3a, sunColor: 0xfffcc2, sunDir: [0.2, 0.5, -1], sunSize: 0.03, sunGlow: 0.8,
      stars: 0, cloudiness: 0.2, fogColor: 0x5e9a6e, fogDensity: 0.0075,
      hemiSky: 0xbfffd0, hemiGround: 0x2a4a22, hemiIntensity: 1.0, dirColor: 0xfff4c8, dirIntensity: 1.6, exposure: 1.0, bloom: 0.7,
      rail: 0x7a6a4a, railEmissive: 0x9dff8a, railGlow: 0.55, sleeper: 0x4a3420, steam: 0xe8ffe0, window: 0xd8ff9a, accent: '#9dff8a',
    },
    ground: { pattern: G.FOREST, colorA: 0x4a3c28, colorB: 0x3a5424, colorC: 0x5c7a2e, scale: 0.06, height: 0.8, speed: 0, emissive: 0x7dffb0, emissiveStrength: 0.03, y: -0.4 },
    particles: { shape: P.DOT, color: 0xd8ff6a, color2: 0x8affc4, size: 0.28, count: 450, vel: [0.2, 0.3, 0.2], sway: 1.4, additive: true },
    music: ['forest_a', 'forest_b'], ambient: 'forest', gate: 'roots',
  },
  ice: {
    id: 'ice', name: 'Kristal Buzul', subtitle: 'Kuzey ışıklarının altında donmuş krallık', calm: false,
    palette: {
      skyTop: 0x0b1f4a, skyHorizon: 0x8fd8e8, skyBottom: 0xbfe6f5, sunColor: 0xe8fbff, sunDir: [0.1, 0.18, -1], sunSize: 0.03, sunGlow: 0.5,
      stars: 0.35, cloudiness: 0.2, fogColor: 0xbfe2ef, fogDensity: 0.0066,
      hemiSky: 0xdff7ff, hemiGround: 0x8ab8d8, hemiIntensity: 1.2, dirColor: 0xe6f8ff, dirIntensity: 1.5, exposure: 1.0, bloom: 0.75,
      rail: 0xcfe8f5, railEmissive: 0x8ff0ff, railGlow: 1.1, sleeper: 0x6d8ea6, steam: 0xffffff, window: 0xaef4ff, accent: '#9ff4ff',
    },
    ground: { pattern: G.GLACIER, colorA: 0xe9f1f7, colorB: 0xaecadf, colorC: 0x4c8fb6, scale: 0.04, height: 1.6, speed: 0, emissive: 0x7ff6ff, emissiveStrength: 0.03, y: -0.5 },
    particles: { shape: P.SPARKLE, color: 0xffffff, color2: 0xd8f6ff, size: 0.24, count: 1100, vel: [-1.4, -2.2, 1], sway: 0.9, additive: false },
    music: ['ice_a', 'ice_b'], ambient: 'ice', gate: 'crystal',
  },
  library: {
    id: 'library', name: 'Uçan Kütüphane', subtitle: 'Zamanın durduğu sonsuz raflar', calm: true,
    palette: {
      skyTop: 0x1a0f26, skyHorizon: 0x7a4a3a, skyBottom: 0x2a1820, sunColor: 0xffd59a, sunDir: [0.3, 0.3, -1], sunSize: 0.0, sunGlow: 0.3,
      stars: 0.4, cloudiness: 0.1, fogColor: 0x4a2e2e, fogDensity: 0.0074,
      hemiSky: 0xffd8a8, hemiGround: 0x3a2018, hemiIntensity: 0.85, dirColor: 0xffc890, dirIntensity: 1.2, exposure: 1.05, bloom: 0.9,
      rail: 0xb08a4a, railEmissive: 0xffc46a, railGlow: 0.9, sleeper: 0x4a2a18, steam: 0xfff0d8, window: 0xffc86e, accent: '#ffc46a',
    },
    ground: { pattern: G.LIBRARY, colorA: 0x3a2214, colorB: 0x6a4024, colorC: 0xd8a860, scale: 0.12, height: 0, speed: 0, emissive: 0xffa040, emissiveStrength: 0.05, y: -0.5 },
    particles: { shape: P.PAGE, color: 0xf8ecd0, color2: 0xe8d0a0, size: 0.4, count: 260, vel: [0.6, 0.2, 0.4], sway: 1.6, additive: false },
    music: ['library_a', 'library_b'], ambient: 'library', gate: 'book',
  },
  volcano: {
    id: 'volcano', name: 'Volkanik Cam Dünyası', subtitle: 'Obsidyen ve ateşin karanlık yurdu', calm: false,
    palette: {
      skyTop: 0x12040a, skyHorizon: 0x9a2a12, skyBottom: 0x2a0806, sunColor: 0xff6a2a, sunDir: [-0.3, 0.14, -1], sunSize: 0.05, sunGlow: 1.1,
      stars: 0, cloudiness: 0.5, fogColor: 0x3a120c, fogDensity: 0.0072,
      hemiSky: 0xff8a5a, hemiGround: 0x2a0606, hemiIntensity: 0.8, dirColor: 0xff9a6a, dirIntensity: 1.3, exposure: 1.05, bloom: 1.1,
      rail: 0x3a3238, railEmissive: 0xff5a1a, railGlow: 1.6, sleeper: 0x1a1214, steam: 0x8a7a78, window: 0xff9a4a, accent: '#ff6a2a',
    },
    ground: { pattern: G.LAVA, colorA: 0x0e0a0e, colorB: 0x2a1a20, colorC: 0xff5a10, scale: 0.035, height: 1.2, speed: 0.4, emissive: 0xff4a08, emissiveStrength: 1.6, y: -0.8 },
    particles: { shape: P.DOT, color: 0xff7a2a, color2: 0x6a5a58, size: 0.2, count: 900, vel: [0.3, 1.2, 0.6], sway: 0.7, additive: true },
    music: ['volcano_a', 'volcano_b'], ambient: 'volcano', gate: 'obsidian',
  },
  garden: {
    id: 'garden', name: 'Dev Bahçe', subtitle: 'Minicik bir trenin dev dünyası', calm: true,
    palette: {
      skyTop: 0x5ab0ff, skyHorizon: 0xd8f6d0, skyBottom: 0xbfe8a8, sunColor: 0xfff8d0, sunDir: [0.4, 0.55, -1], sunSize: 0.04, sunGlow: 0.7,
      stars: 0, cloudiness: 0.5, fogColor: 0xcfeec0, fogDensity: 0.0056,
      hemiSky: 0xeaffd8, hemiGround: 0x6a9a3a, hemiIntensity: 1.25, dirColor: 0xfff6d8, dirIntensity: 2.1, exposure: 1.0, bloom: 0.5,
      rail: 0x9a8a6a, railEmissive: 0xffe07a, railGlow: 0.3, sleeper: 0x7a5a3a, steam: 0xffffff, window: 0xffeaa0, accent: '#ffe07a',
    },
    ground: { pattern: G.GRASS, colorA: 0x4f9a2a, colorB: 0x7fc84a, colorC: 0xff7ab8, scale: 0.08, height: 0.4, speed: 0, emissive: 0x000000, emissiveStrength: 0, y: -0.3 },
    particles: { shape: P.DOT, color: 0xfff6a0, color2: 0xffffff, size: 0.18, count: 700, vel: [0.6, 0.25, 0.3], sway: 1.2, additive: true },
    music: ['garden_a', 'garden_b'], ambient: 'garden', gate: 'flower',
  },
  time: {
    id: 'time', name: 'Zaman Vadisi', subtitle: 'Zamanın farklı hızlarda aktığı sonbahar', calm: false,
    palette: {
      skyTop: 0x4a3a6a, skyHorizon: 0xffb07a, skyBottom: 0xe08a5a, sunColor: 0xffd8a0, sunDir: [0.5, 0.15, -1], sunSize: 0.05, sunGlow: 0.9,
      stars: 0.1, cloudiness: 0.4, fogColor: 0xd89a7a, fogDensity: 0.0068,
      hemiSky: 0xffd0a8, hemiGround: 0x6a3a2a, hemiIntensity: 1.05, dirColor: 0xffc890, dirIntensity: 1.7, exposure: 1.0, bloom: 0.6,
      rail: 0xa08060, railEmissive: 0xffc070, railGlow: 0.5, sleeper: 0x5a3a2a, steam: 0xfff0e0, window: 0xffc070, accent: '#ffb070',
    },
    ground: { pattern: G.AUTUMN, colorA: 0x8a3a1a, colorB: 0xd8702a, colorC: 0xffc04a, scale: 0.07, height: 0.9, speed: 0, emissive: 0x000000, emissiveStrength: 0, y: -0.4 },
    particles: { shape: P.LEAF, color: 0xff8a2a, color2: 0xd84a1a, size: 0.42, count: 380, vel: [1.2, -0.8, 0.6], sway: 1.8, additive: false },
    music: ['time_a', 'time_b'], ambient: 'time', gate: 'clock',
  },
  origami: {
    id: 'origami', name: 'Origami Krallığı', subtitle: 'Her şeyin kâğıttan katlandığı diyar', calm: true,
    palette: {
      skyTop: 0x9ad0ff, skyHorizon: 0xfff2e0, skyBottom: 0xffe6d0, sunColor: 0xfff0d0, sunDir: [-0.3, 0.4, -1], sunSize: 0.05, sunGlow: 0.4,
      stars: 0, cloudiness: 0.3, fogColor: 0xfbe9dc, fogDensity: 0.0058,
      hemiSky: 0xffffff, hemiGround: 0xf0c8b0, hemiIntensity: 1.3, dirColor: 0xffffff, dirIntensity: 1.8, exposure: 1.0, bloom: 0.35,
      rail: 0xe85a4a, railEmissive: 0xff8a6a, railGlow: 0.2, sleeper: 0xf0e0c8, steam: 0xffffff, window: 0xfff0c0, accent: '#ff7a6a',
    },
    ground: { pattern: G.PAPER, colorA: 0xf6efe4, colorB: 0xe8d8c4, colorC: 0x7ac0e8, scale: 0.05, height: 1.4, speed: 0, emissive: 0x000000, emissiveStrength: 0, y: -0.6 },
    particles: { shape: P.PAGE, color: 0xff8a7a, color2: 0x7ac8ff, size: 0.32, count: 300, vel: [1.0, -0.4, 0.8], sway: 1.4, additive: false },
    music: ['origami_a', 'origami_b'], ambient: 'origami', gate: 'paper',
  },
};

export const MAIN_BIOME_IDS = Object.keys(BIOMES);

// Mikro-biyomlar: 8–15 saniyelik ara dünyalar. secret=true olanlar yalnızca gizli geçitle açılır.
export const MICRO_BIOMES = {
  rainbow: {
    id: 'rainbow', name: 'Gökkuşağı Tüneli', micro: true,
    palette: { skyTop: 0x3a1a6a, skyHorizon: 0xff9ad8, skyBottom: 0x1a0a3a, sunColor: 0xffffff, sunDir: [0, 0.2, -1], sunSize: 0, sunGlow: 0, stars: 0.3, cloudiness: 0, fogColor: 0x5a2a8a, fogDensity: 0.006, hemiSky: 0xffffff, hemiGround: 0xff7ad8, hemiIntensity: 1.1, dirColor: 0xffffff, dirIntensity: 1, exposure: 1.05, bloom: 1.2, rail: 0xffffff, railEmissive: 0xffffff, railGlow: 2, sleeper: 0x6a4a9a, steam: 0xffd8ff, window: 0xffffff, accent: '#ff9ad8' },
    ground: { pattern: G.RAINBOW, colorA: 0xff4a4a, colorB: 0x4aff8a, colorC: 0x4a8aff, scale: 0.02, height: 0, speed: 1, emissive: 0xffffff, emissiveStrength: 0.7, y: -0.8 },
    particles: { shape: P.SPARKLE, color: 0xffffff, color2: 0xffb0f0, size: 0.3, count: 700, vel: [0, 0.5, 4], sway: 0.4, additive: true },
    music: ['micro_rainbow'], ambient: 'cosmic', gate: 'rainbow',
  },
  mirrors: {
    id: 'mirrors', name: 'Sonsuz Aynalar Koridoru', micro: true,
    palette: { skyTop: 0x0a0a12, skyHorizon: 0x9aa8c8, skyBottom: 0x1a1a24, sunColor: 0xffffff, sunDir: [0, 0.1, -1], sunSize: 0, sunGlow: 0, stars: 0, cloudiness: 0, fogColor: 0x6a7494, fogDensity: 0.0075, hemiSky: 0xe0e8ff, hemiGround: 0x404a6a, hemiIntensity: 1.1, dirColor: 0xffffff, dirIntensity: 1.2, exposure: 1.05, bloom: 0.9, rail: 0xe8eeff, railEmissive: 0xbfd0ff, railGlow: 1.6, sleeper: 0x3a4058, steam: 0xe8eeff, window: 0xd8e4ff, accent: '#d8e4ff' },
    ground: { pattern: G.MIRROR, colorA: 0x1a1e2e, colorB: 0x8a96b8, colorC: 0xffffff, scale: 0.1, height: 0, speed: 0, emissive: 0xbfd0ff, emissiveStrength: 0.3, y: -0.5 },
    particles: { shape: P.SPARKLE, color: 0xffffff, color2: 0xbfd0ff, size: 0.22, count: 500, vel: [0, 0.2, 1], sway: 0.2, additive: true },
    music: ['micro_mirrors'], ambient: 'cosmic', gate: 'mirror',
  },
  lightfall: {
    id: 'lightfall', name: 'Işık Şelalesi', micro: true,
    palette: { skyTop: 0x0a2a4a, skyHorizon: 0xfff6c8, skyBottom: 0x2a5a7a, sunColor: 0xffffff, sunDir: [0, 0.6, -1], sunSize: 0.06, sunGlow: 1.2, stars: 0.2, cloudiness: 0.2, fogColor: 0xbfe0e8, fogDensity: 0.0062, hemiSky: 0xffffff, hemiGround: 0x6ab0d0, hemiIntensity: 1.3, dirColor: 0xffffff, dirIntensity: 1.6, exposure: 1.05, bloom: 1.3, rail: 0xffffff, railEmissive: 0xfff2b0, railGlow: 1.8, sleeper: 0x8ab0c8, steam: 0xffffff, window: 0xfff2b0, accent: '#fff2b0' },
    ground: { pattern: G.WATER, colorA: 0x2a6a9a, colorB: 0x8ad8ff, colorC: 0xffffff, scale: 0.04, height: 0.6, speed: 2, emissive: 0xfff2b0, emissiveStrength: 0.5, y: -1.2 },
    particles: { shape: P.STREAK, color: 0xfff8d8, color2: 0xffffff, size: 0.16, count: 1000, vel: [0, -14, 0], sway: 0, additive: true },
    music: ['micro_lightfall'], ambient: 'ocean', gate: 'arch',
  },
  stardust: {
    id: 'stardust', name: 'Yıldız Tozu Geçidi', micro: true,
    palette: { skyTop: 0x05041a, skyHorizon: 0x3a2a7a, skyBottom: 0x0a0820, sunColor: 0xffe0a0, sunDir: [0.2, 0.2, -1], sunSize: 0.02, sunGlow: 0.8, stars: 1, cloudiness: 0, fogColor: 0x1a1240, fogDensity: 0.005, hemiSky: 0xbfa8ff, hemiGround: 0x2a1a5a, hemiIntensity: 1, dirColor: 0xffe8c0, dirIntensity: 1.1, exposure: 1.1, bloom: 1.3, rail: 0xffe8a0, railEmissive: 0xffd060, railGlow: 2.2, sleeper: 0x2a2050, steam: 0xffe8b0, window: 0xffd890, accent: '#ffd890' },
    ground: { pattern: G.VOID, colorA: 0x05030f, colorB: 0x3a2a6a, colorC: 0xffd890, scale: 0.015, height: 0, speed: 0.4, emissive: 0xffc860, emissiveStrength: 0.8, y: -18 },
    particles: { shape: P.SPARKLE, color: 0xffe8a0, color2: 0xffffff, size: 0.34, count: 1100, vel: [0, 0.3, 6], sway: 0.5, additive: true },
    music: ['micro_stardust'], ambient: 'cosmic', gate: 'starRing',
  },
  crystalcave: {
    id: 'crystalcave', name: 'Kristal Mağara', micro: true,
    palette: { skyTop: 0x0a0418, skyHorizon: 0x3a1a5a, skyBottom: 0x0a0418, sunColor: 0xd0a0ff, sunDir: [0, 0.3, -1], sunSize: 0, sunGlow: 0, stars: 0.2, cloudiness: 0, fogColor: 0x2a0f45, fogDensity: 0.0085, hemiSky: 0xc890ff, hemiGround: 0x1a0830, hemiIntensity: 0.9, dirColor: 0xd8b0ff, dirIntensity: 0.9, exposure: 1.1, bloom: 1.4, rail: 0xd8b0ff, railEmissive: 0xc070ff, railGlow: 2, sleeper: 0x2a1840, steam: 0xe0c0ff, window: 0xe0a0ff, accent: '#d890ff' },
    ground: { pattern: G.ICE, colorA: 0x2a1040, colorB: 0x6a2a9a, colorC: 0xe07aff, scale: 0.05, height: 0.8, speed: 0, emissive: 0xc060ff, emissiveStrength: 0.5, y: -0.6 },
    particles: { shape: P.SPARKLE, color: 0xf0b0ff, color2: 0x9ad8ff, size: 0.26, count: 600, vel: [0, 0.3, 0.5], sway: 0.3, additive: true },
    music: ['micro_crystal'], ambient: 'ice', gate: 'crystal',
  },
  balloons: {
    id: 'balloons', name: 'Renkli Balonlar Dünyası', micro: true,
    palette: { skyTop: 0x4ab0ff, skyHorizon: 0xfff0f8, skyBottom: 0xffe0f0, sunColor: 0xffffff, sunDir: [0.2, 0.5, -1], sunSize: 0.04, sunGlow: 0.5, stars: 0, cloudiness: 0.6, fogColor: 0xffe8f4, fogDensity: 0.005, hemiSky: 0xffffff, hemiGround: 0xffc0e0, hemiIntensity: 1.3, dirColor: 0xffffff, dirIntensity: 1.8, exposure: 1, bloom: 0.5, rail: 0xffffff, railEmissive: 0xff8ad8, railGlow: 0.8, sleeper: 0xffb0d0, steam: 0xffffff, window: 0xffe0f0, accent: '#ff8ad8' },
    ground: { pattern: G.CLOUDS, colorA: 0xffffff, colorB: 0xffd8ec, colorC: 0xbfe0ff, scale: 0.012, height: 2.2, speed: 0.8, emissive: 0xffffff, emissiveStrength: 0.15, y: -3 },
    particles: { shape: P.DOT, color: 0xff9ad8, color2: 0x9ad8ff, size: 0.3, count: 500, vel: [0.3, 0.8, 0.3], sway: 0.8, additive: true },
    music: ['micro_balloons'], ambient: 'clouds', gate: 'arch',
  },
  // Gizli dünyalar
  silent: {
    id: 'silent', name: 'Sessiz Rüya Koridoru', micro: true, secret: true,
    palette: { skyTop: 0x000000, skyHorizon: 0x1a1a2a, skyBottom: 0x000000, sunColor: 0xffffff, sunDir: [0, 0.1, -1], sunSize: 0.01, sunGlow: 0.3, stars: 0.6, cloudiness: 0, fogColor: 0x0a0a14, fogDensity: 0.006, hemiSky: 0x8a8aff, hemiGround: 0x000000, hemiIntensity: 0.6, dirColor: 0xffffff, dirIntensity: 0.6, exposure: 1.15, bloom: 1.6, rail: 0xffffff, railEmissive: 0xffffff, railGlow: 3, sleeper: 0x1a1a24, steam: 0xffffff, window: 0xffffff, accent: '#ffffff' },
    ground: { pattern: G.MIRROR, colorA: 0x000000, colorB: 0x14141e, colorC: 0xffffff, scale: 0.04, height: 0, speed: 0, emissive: 0xffffff, emissiveStrength: 0.25, y: -0.5 },
    particles: { shape: P.SPARKLE, color: 0xffffff, color2: 0xaab0ff, size: 0.2, count: 400, vel: [0, 0.1, 0.4], sway: 0.1, additive: true },
    music: ['secret_silent'], ambient: 'cosmic', gate: 'mirror',
  },
  sunset: {
    id: 'sunset', name: 'Sonsuz Gün Batımı', micro: true, secret: true,
    palette: { skyTop: 0x2a1a5a, skyHorizon: 0xff7a3a, skyBottom: 0xff4a6a, sunColor: 0xffb060, sunDir: [0, 0.06, -1], sunSize: 0.12, sunGlow: 1.6, stars: 0.2, cloudiness: 0.6, fogColor: 0xff8a6a, fogDensity: 0.005, hemiSky: 0xffb08a, hemiGround: 0x6a2a4a, hemiIntensity: 1.1, dirColor: 0xffa060, dirIntensity: 2, exposure: 1.05, bloom: 1.1, rail: 0xffd0a0, railEmissive: 0xffa040, railGlow: 1.4, sleeper: 0x6a3a3a, steam: 0xffe0c0, window: 0xffb060, accent: '#ffa040' },
    ground: { pattern: G.WATER, colorA: 0x6a2a4a, colorB: 0xff6a4a, colorC: 0xffd890, scale: 0.03, height: 0.8, speed: 0.5, emissive: 0xff8a3a, emissiveStrength: 0.5, y: -1.2 },
    particles: { shape: P.DOT, color: 0xffd0a0, color2: 0xff8a6a, size: 0.22, count: 400, vel: [0.2, 0.3, 0.5], sway: 0.5, additive: true },
    music: ['secret_sunset'], ambient: 'ocean', gate: 'arch',
  },
  clockwork: {
    // Cep saati mekanizmasının içi: mürekkep karası loşluk, karşıda arkadan ışıklı kadran (sunDir = kadranın yönü)
    id: 'clockwork', name: 'Dev Saatin İçi', micro: true, secret: true,
    palette: { skyTop: 0x07080d, skyHorizon: 0x2a2220, skyBottom: 0x14110f, sunColor: 0xffe0b0, sunDir: [0, 0.3, -1], sunSize: 0, sunGlow: 0.25, stars: 0, cloudiness: 0, fogColor: 0x231d1e, fogDensity: 0.0074, hemiSky: 0xcfd6ea, hemiGround: 0x5a4632, hemiIntensity: 0.9, dirColor: 0xffe2b4, dirIntensity: 1.6, exposure: 1.0, bloom: 0.45, rail: 0xd8a84a, railEmissive: 0xffc860, railGlow: 0.8, sleeper: 0x2b2a30, steam: 0xfff0d0, window: 0xffd890, accent: '#ffc860' },
    ground: { pattern: G.CLOCKWORK, colorA: 0x4a4b52, colorB: 0x7d7a76, colorC: 0xffdca4, scale: 0.09, height: 0, speed: 0, emissive: 0xd9a441, emissiveStrength: 0.35, y: -0.5 },
    particles: { shape: P.DOT, color: 0xffe2b0, color2: 0xffffff, size: 0.09, count: 260, vel: [0.05, 0.12, 0.2], sway: 0.4, additive: true },
    music: ['secret_clockwork'], ambient: 'time', gate: 'clock',
  },
  reverseRiver: {
    id: 'reverseRiver', name: 'Tersine Akan Nehir', micro: true, secret: true,
    palette: { skyTop: 0x1a3a5a, skyHorizon: 0xa8f0d8, skyBottom: 0x3a7a8a, sunColor: 0xffffff, sunDir: [0.2, 0.4, -1], sunSize: 0.03, sunGlow: 0.6, stars: 0.3, cloudiness: 0.4, fogColor: 0x8ad0c8, fogDensity: 0.006, hemiSky: 0xe0fff8, hemiGround: 0x2a6a6a, hemiIntensity: 1.2, dirColor: 0xffffff, dirIntensity: 1.5, exposure: 1, bloom: 0.8, rail: 0xd0fff0, railEmissive: 0x7affd8, railGlow: 1.3, sleeper: 0x2a5a5a, steam: 0xffffff, window: 0xaaffe8, accent: '#7affd8' },
    ground: { pattern: G.WATER, colorA: 0x0a4a5a, colorB: 0x3aaab0, colorC: 0xe0fff8, scale: 0.035, height: 0.9, speed: -2.2, emissive: 0x7affd8, emissiveStrength: 0.3, y: -1.2 },
    particles: { shape: P.BUBBLE, color: 0xd0fff0, color2: 0x7affd8, size: 0.26, count: 600, vel: [0, -1.4, -3], sway: 0.6, additive: true },
    music: ['secret_river'], ambient: 'ocean', gate: 'jelly',
  },
};

export const MICRO_IDS = Object.keys(MICRO_BIOMES).filter((k) => !MICRO_BIOMES[k].secret);
export const SECRET_IDS = Object.keys(MICRO_BIOMES).filter((k) => MICRO_BIOMES[k].secret);

export function getBiomeData(id) {
  return BIOMES[id] || MICRO_BIOMES[id];
}

// Ana biyom uzunluğu (chunk) ve mikro biyom uzunluğu
export const BIOME_CHUNKS = { min: 16, max: 19 };
export const MICRO_CHUNKS = { min: 4, max: 6 };
export const MICRO_CHANCE = 0.35;
