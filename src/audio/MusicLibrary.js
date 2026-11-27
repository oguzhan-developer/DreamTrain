// Özgün müzik kütüphanesi — her parça bir "beste tanımı"dır: tempo, gam, akor ilerlemesi, form ve partiler.
// Katmanlar: 0 taban (pad, bas) · 1 ritim (davul, arpej) · 2 melodi · 3 yoğunluk (karşı ezgi, parıltı, ek vurmalı)
// Hiçbir parça mevcut bir eseri kopyalamaz; melodiler motif üreticisiyle sabit seed'lerden türetilir.

const pad = (inst = 'pad', o = {}) => ({ inst, layer: 0, pattern: 'pad', octave: -1, vel: 0.7, ...o });
const bass = (inst = 'bass', o = {}) => ({ inst, layer: 0, pattern: 'bass', octave: -2, vel: 0.8, params: { steps: [0, 8], notes: ['r', '5'] }, ...o });
const arp = (inst, o = {}) => ({ inst, layer: 1, pattern: 'arp', octave: 0, vel: 0.7, params: { rate: 2, order: 'up', span: 2 }, ...o });
const mel = (inst, o = {}) => ({ inst, layer: 2, pattern: 'melody', octave: 1, vel: 0.85, params: {}, ...o });
const counter = (inst, o = {}) => ({ inst, layer: 3, pattern: 'counter', octave: 0, vel: 0.6, params: { steps: [0, 8], dur: 8 }, ...o });
const sparkle = (inst, o = {}) => ({ inst, layer: 3, pattern: 'sparkle', octave: 1, vel: 0.6, params: { prob: 0.28, rate: 2, lift: 7 }, ...o });
const drum = (inst, pattern, o = {}) => ({ inst, layer: 1, pattern: 'drum', vel: 0.8, params: { pattern }, ...o });
const drum3 = (inst, pattern, o = {}) => ({ inst, layer: 3, pattern: 'drum', vel: 0.8, params: { pattern }, ...o });

export const TRACKS = {
  // ------------------------------------------------------------ Ana menü ve oyun sonu
  menu: {
    name: 'Rüya Treni (Ana Tema)', bpm: 78, root: 62, scale: 'lydian', prog: [0, 4, 5, 3], progB: [1, 4, 0, 4], form: 'AABA', seed: 101, reverb: 0.5,
    parts: [pad('pad'), bass('bass'), arp('harp', { params: { rate: 2, order: 'updown', span: 2 } }), mel('piano', { params: { rhythm: 0, rhythmB: 4 } }), counter('strings'), sparkle('glass')],
  },
  gameover: {
    name: 'Uyanış', bpm: 60, root: 60, scale: 'major', prog: [0, 5, 3, 4], form: 'AB', seed: 102, reverb: 0.6,
    parts: [pad('strings', { octave: -1, vel: 0.6 }), mel('piano', { octave: 0, params: { rhythm: 4, rhythmB: 1 } }), sparkle('glass', { params: { prob: 0.15, rate: 4, lift: 7 } })],
  },

  // ------------------------------------------------------------ Bulut Ovası (harp, piyano, pad, yaylılar)
  clouds_a: {
    name: 'Pamuk Uykusu', bpm: 74, root: 65, scale: 'lydian', prog: [0, 4, 1, 0], progB: [3, 4, 5, 4], form: 'AABA', seed: 201, reverb: 0.5,
    parts: [pad('pad'), bass('bass'), arp('harp', { params: { rate: 2, order: 'up', span: 2 } }), mel('piano', { params: { rhythm: 0 } }), counter('strings'), sparkle('glass')],
  },
  clouds_b: {
    name: 'Gökyüzü Balonları', bpm: 92, root: 67, scale: 'major', prog: [0, 5, 3, 4], progB: [3, 0, 3, 4], form: 'AABB', seed: 202, reverb: 0.4,
    parts: [pad('strings', { vel: 0.55 }), bass('bass', { params: { steps: [0, 6, 8], notes: ['r', 'r', '5'] } }), arp('piano', { octave: 0, params: { rate: 2, order: 'updown', span: 2 } }), mel('harp', { params: { rhythm: 2 } }), drum3('shaker', 'x.x.x.x.x.x.x.x.', { vel: 0.5 }), counter('strings', { octave: 1, vel: 0.45 })],
  },
  clouds_c: {
    name: 'Pembe Ufuk', bpm: 66, root: 62, scale: 'major', prog: [0, 3, 5, 4], barsPerChord: 2, form: 'AB', seed: 203, reverb: 0.6,
    parts: [pad('pad'), bass('bass', { params: { steps: [0], notes: ['r'] } }), mel('piano', { params: { rhythm: 4, rhythmB: 0 } }), arp('harp', { params: { rate: 4, order: 'up', span: 2 } }), sparkle('glass', { params: { prob: 0.2, rate: 2, lift: 9 } })],
  },

  // ------------------------------------------------------------ Çöl Mirajı (perküsyon, flüt, etnik ezgi, bas)
  desert_a: {
    name: 'Kum Kervanı', bpm: 96, root: 62, scale: 'hijaz', prog: [0, 1, 0, 6], progB: [3, 1, 6, 0], form: 'AABA', seed: 301, reverb: 0.35,
    parts: [pad('pad', { vel: 0.5 }), bass('bass', { params: { steps: [0, 3, 10], notes: ['r', 'r', '5'] } }), drum('frameDrum', 'X..x..x.X..x.x..'), drum('tabla', 'x.ox..x.x.ox..o.', { params: { pattern: 'x.ox..x.x.ox..o.', pitch: 64 } }), { inst: 'pluck', layer: 1, pattern: 'ostinato', octave: 0, vel: 0.6, params: { seq: [0, 1, 2, 1, 0, -1, 0, 2], rate: 2 } }, mel('flute', { params: { rhythm: 7 } }), drum3('shaker', '..x...x...x...x.', { vel: 0.6 })],
  },
  desert_b: {
    name: 'Serap Rüzgârı', bpm: 82, root: 64, scale: 'phrygian', prog: [0, 1, 0, 6], progB: [5, 6, 1, 0], form: 'AABB', seed: 302, reverb: 0.45,
    parts: [pad('choir', { vel: 0.45 }), bass('bass', { params: { steps: [0, 8, 11], notes: ['r', 'r', '5'] } }), drum('tabla', 'x..xo.x.x..xo...', { params: { pattern: 'x..xo.x.x..xo...', pitch: 60 } }), drum('taiko', 'X...............'), mel('flute', { params: { rhythm: 3 } }), sparkle('kalimba', { params: { prob: 0.3, rate: 2, lift: 7 } })],
  },

  // ------------------------------------------------------------ Neon Şehir (synthwave, analog synth, arpej)
  neon_a: {
    name: 'Yağmurlu Neon', bpm: 112, root: 57, scale: 'minor', prog: [0, 5, 2, 6], progB: [3, 5, 6, 4], form: 'AABA', seed: 401, reverb: 0.3,
    parts: [pad('pad', { vel: 0.6 }), bass('synthBass', { params: { steps: [0, 2, 4, 6, 8, 10, 12, 14], notes: ['r', 'r', 'o', 'r', 'r', 'r', 'o', 'r'], legato: 0.6 } }), drum('kick', 'X...x...X...x...'), drum('snare', '....X.......X...'), drum('hat', 'x.x.x.x.x.x.x.x.', { vel: 0.6 }), arp('arp', { params: { rate: 1, order: 'updown', span: 2 } }), mel('lead', { params: { rhythm: 6 } })],
  },
  neon_b: {
    name: 'Gece Otoyolu', bpm: 120, root: 62, scale: 'dorian', prog: [0, 3, 0, 4], progB: [5, 3, 6, 4], form: 'AABB', seed: 402, reverb: 0.28,
    parts: [pad('pad', { vel: 0.5 }), bass('synthBass', { params: { steps: [0, 3, 6, 8, 11, 14], notes: ['r', 'r', 'o', 'r', '5', 'r'], legato: 0.5 } }), drum('kick', 'X..x..x.X..x....'), drum('clap', '....X.......X...'), drum('hat', '..x...x...x...x.', { vel: 0.7 }), arp('arp', { octave: 1, params: { rate: 2, order: 'random', span: 2 } }), mel('lead', { params: { rhythm: 2 } }), drum3('hat', 'x.x.x.x.x.x.x.x.', { vel: 0.4 })],
  },
  neon_c: {
    name: 'Hologram Kalbi', bpm: 98, root: 60, scale: 'minor', prog: [0, 6, 5, 4], form: 'AAB', seed: 403, reverb: 0.38,
    parts: [{ inst: 'epiano', layer: 0, pattern: 'block', octave: 0, vel: 0.7, params: { steps: [0, 6, 12], dur: 4, size: 4 } }, bass('synthBass', { params: { steps: [0, 10], notes: ['r', '5'] } }), drum('kick', 'X.......X.x.....'), drum('snare', '........X.......'), drum('hat', 'x.xxx.x.x.xxx.x.', { vel: 0.5 }), mel('lead', { octave: 1, vel: 0.7, params: { rhythm: 5 } }), sparkle('bell', { params: { prob: 0.18, rate: 4, lift: 7 } })],
  },

  // ------------------------------------------------------------ Gece Okyanusu (derin pad, yankılı piyano, su)
  ocean_a: {
    name: 'Derin Mavi', bpm: 64, root: 58, scale: 'minor', prog: [0, 5, 3, 4], barsPerChord: 2, form: 'AB', seed: 501, reverb: 0.7,
    parts: [pad('pad'), bass('bass', { params: { steps: [0], notes: ['r'] } }), mel('epiano', { params: { rhythm: 1, rest: 0.15 } }), sparkle('glass', { params: { prob: 0.25, rate: 2, lift: 9 } }), counter('choir', { vel: 0.4 })],
  },
  ocean_b: {
    name: 'Fener Işığı', bpm: 70, root: 62, scale: 'dorian', prog: [0, 3, 4, 0], progB: [5, 3, 6, 4], form: 'AABA', seed: 502, reverb: 0.65,
    parts: [pad('choir', { vel: 0.5 }), bass('bass', { params: { steps: [0, 10], notes: ['r', '5'] } }), arp('piano', { params: { rate: 4, order: 'up', span: 2 } }), mel('piano', { params: { rhythm: 3 } }), drum3('shaker', '....x.......x...', { vel: 0.4 }), sparkle('bell', { params: { prob: 0.15, rate: 4, lift: 7 } })],
  },

  // ------------------------------------------------------------ Kozmik Boşluk (geniş pad, koro, epik arpej)
  cosmic_a: {
    name: 'Yıldız Halkası', bpm: 84, root: 60, scale: 'lydian', prog: [0, 1, 0, 4], progB: [5, 4, 3, 1], form: 'AABA', seed: 601, reverb: 0.6,
    parts: [pad('choir', { vel: 0.6 }), bass('synthBass', { params: { steps: [0, 8], notes: ['r', 'o'] } }), arp('arp', { params: { rate: 1, order: 'updown', span: 3 } }), drum('taiko', 'X.......x.......'), mel('bell', { params: { rhythm: 4 } }), counter('strings', { octave: 1, vel: 0.5 })],
  },
  cosmic_b: {
    name: 'Sonsuz Boşluk', bpm: 72, root: 57, scale: 'minor', prog: [0, 5, 6, 4], barsPerChord: 2, form: 'AB', seed: 602, reverb: 0.75,
    parts: [pad('pad'), bass('synthBass', { vel: 0.5, params: { steps: [0], notes: ['r'] } }), mel('choir', { octave: 0, params: { rhythm: 4, rhythmB: 1 } }), arp('glass', { params: { rate: 2, order: 'random', span: 2 } }), sparkle('glass', { params: { prob: 0.22, rate: 2, lift: 9 } })],
  },

  // ------------------------------------------------------------ Zümrüt Orman (flüt, akustik, harp)
  forest_a: {
    name: 'Zümrüt Patika', bpm: 88, root: 62, scale: 'dorian', prog: [0, 3, 0, 6], progB: [5, 3, 4, 0], form: 'AABA', seed: 701, reverb: 0.45,
    parts: [pad('pad', { vel: 0.5 }), bass('bass', { params: { steps: [0, 6, 10], notes: ['r', '5', 'r'] } }), arp('harp', { params: { rate: 2, order: 'updown', span: 2 } }), drum('frameDrum', 'X.....x.X.......', { vel: 0.6 }), drum('shaker', 'x.x.x.x.x.x.x.x.', { vel: 0.4 }), mel('flute', { params: { rhythm: 0 } }), counter('kalimba', { octave: 1, params: { steps: [4, 12], dur: 4 } })],
  },
  forest_b: {
    name: 'Ateş Böceği Dansı', bpm: 104, root: 65, scale: 'major', prog: [0, 4, 5, 3], progB: [1, 4, 0, 4], form: 'AABB', seed: 702, reverb: 0.4,
    parts: [{ inst: 'pluck', layer: 0, pattern: 'block', octave: 0, vel: 0.6, params: { steps: [0, 3, 6, 10, 12], dur: 2 } }, bass('bass', { params: { steps: [0, 8, 12], notes: ['r', '5', 'r'] } }), drum('shaker', 'x.xxx.xxx.xxx.xx', { vel: 0.4 }), drum('tabla', '..x...x...x..x..', { params: { pattern: '..x...x...x..x..', pitch: 67 }, vel: 0.6 }), mel('flute', { params: { rhythm: 2 } }), sparkle('harp', { params: { prob: 0.35, rate: 2, lift: 7 } })],
  },

  // ------------------------------------------------------------ Kristal Buzul (çan, piyano, kristalimsi tınılar)
  ice_a: {
    name: 'Kristal Sessizlik', bpm: 70, root: 61, scale: 'minor', prog: [0, 5, 2, 6], barsPerChord: 2, form: 'AB', seed: 801, reverb: 0.7,
    parts: [pad('strings', { vel: 0.55 }), bass('bass', { params: { steps: [0], notes: ['r'] } }), arp('glass', { params: { rate: 4, order: 'up', span: 2 } }), mel('piano', { params: { rhythm: 1 } }), sparkle('bell', { params: { prob: 0.2, rate: 4, lift: 7 } })],
  },
  ice_b: {
    name: 'Kuzey Işıkları', bpm: 86, root: 64, scale: 'lydian', prog: [0, 1, 4, 0], progB: [5, 1, 3, 4], form: 'AABA', seed: 802, reverb: 0.6,
    parts: [pad('pad', { vel: 0.55 }), bass('bass', { params: { steps: [0, 8], notes: ['r', '5'] } }), arp('glass', { params: { rate: 2, order: 'updown', span: 2 } }), drum('tick', 'x...x...x...x...', { vel: 0.5, params: { pattern: 'x...x...x...x...', pitch: 96 } }), mel('bell', { params: { rhythm: 6 } }), counter('strings', { octave: 1, vel: 0.45 })],
  },

  // ------------------------------------------------------------ Uçan Kütüphane (piyano, müzik kutusu, harp, koro)
  library_a: {
    name: 'Tozlu Sayfalar', bpm: 78, root: 60, scale: 'major', prog: [0, 5, 1, 4], progB: [3, 4, 2, 5], form: 'AABA', seed: 901, reverb: 0.55,
    parts: [pad('choir', { vel: 0.4 }), bass('bass', { params: { steps: [0, 8], notes: ['r', '5'] } }), arp('musicBox', { octave: 1, params: { rate: 2, order: 'up', span: 2 } }), mel('piano', { params: { rhythm: 3 } }), sparkle('harp', { params: { prob: 0.25, rate: 2, lift: 7 } }), drum3('tick', 'x.......x.......', { vel: 0.35, params: { pattern: 'x.......x.......', pitch: 90 } })],
  },
  library_b: {
    name: 'Mum Işığında', bpm: 66, root: 62, scale: 'harmonicMinor', prog: [0, 3, 4, 0], barsPerChord: 2, form: 'AB', seed: 902, reverb: 0.6,
    parts: [pad('choir', { vel: 0.45 }), bass('cello', { octave: -1, params: { steps: [0, 8], notes: ['r', '5'] } }), arp('piano', { params: { rate: 2, order: 'updown', span: 2 } }), mel('musicBox', { params: { rhythm: 0 } }), sparkle('glass', { params: { prob: 0.15, rate: 4, lift: 9 } })],
  },

  // ------------------------------------------------------------ Volkanik Cam (derin bas, vurmalılar, karanlık synth)
  volcano_a: {
    name: 'Obsidyen Kalp', bpm: 92, root: 52, scale: 'phrygian', prog: [0, 1, 0, 6], progB: [5, 6, 1, 0], form: 'AABA', seed: 1001, reverb: 0.4,
    parts: [pad('choir', { octave: 0, vel: 0.5 }), { inst: 'synthBass', layer: 0, pattern: 'ostinato', octave: -1, vel: 0.8, params: { seq: [0, 0, 1, 0, 0, 0, -1, 0], rate: 2 } }, drum('taiko', 'X.....x.X.......'), drum('tom', '..........x.x.x.', { params: { pattern: '..........x.x.x.', pitch: 45 } }), mel('lead', { octave: 1, vel: 0.7, params: { rhythm: 7 } }), counter('strings', { octave: 1, vel: 0.5 })],
  },
  volcano_b: {
    name: 'Magma Yürüyüşü', bpm: 108, root: 50, scale: 'harmonicMinor', prog: [0, 5, 3, 4], progB: [0, 6, 5, 4], form: 'AABB', seed: 1002, reverb: 0.35,
    parts: [pad('pad', { octave: 0, vel: 0.5 }), bass('synthBass', { octave: -1, params: { steps: [0, 2, 4, 6, 8, 10, 12, 14], notes: ['r', 'r', 'r', 'o', 'r', 'r', '5', 'r'], legato: 0.5 } }), drum('kick', 'X...X...X...X...'), drum('snare', '....X.......X..x'), drum('frameDrum', '..x...x...x...x.', { vel: 0.5 }), { inst: 'strings', layer: 3, pattern: 'block', octave: 1, vel: 0.5, params: { steps: [0, 3], dur: 2 } }, mel('lead', { octave: 1, params: { rhythm: 2 } })],
  },

  // ------------------------------------------------------------ Dev Bahçe (marimba, gitar, piyano, hafif perküsyon)
  garden_a: {
    name: 'Minik Dev', bpm: 110, root: 67, scale: 'major', prog: [0, 3, 4, 0], progB: [5, 3, 1, 4], form: 'AABA', seed: 1101, reverb: 0.3,
    parts: [{ inst: 'piano', layer: 0, pattern: 'block', octave: -1, vel: 0.55, params: { steps: [0, 8], dur: 6 } }, bass('bass', { params: { steps: [0, 4, 8, 12], notes: ['r', '5', 'o', '5'], legato: 0.7 } }), arp('pluck', { params: { rate: 2, order: 'updown', span: 2 } }), drum('shaker', 'x.x.x.x.x.x.x.x.', { vel: 0.4 }), drum('kick', 'x.......x.......', { vel: 0.5 }), mel('marimba', { params: { rhythm: 2 } })],
  },
  garden_b: {
    name: 'Polen Valsi', bpm: 96, root: 62, scale: 'mixolydian', prog: [0, 6, 3, 0], progB: [3, 4, 6, 0], form: 'AABB', seed: 1102, reverb: 0.4,
    parts: [pad('pad', { vel: 0.4 }), bass('bass', { params: { steps: [0, 6, 10], notes: ['r', '5', 'r'] } }), arp('marimba', { params: { rate: 2, order: 'up', span: 2 } }), mel('piano', { params: { rhythm: 3 } }), { inst: 'pluck', layer: 3, pattern: 'block', octave: 0, vel: 0.5, params: { steps: [4, 12], dur: 2 } }, drum('tabla', 'x...o...x...o.x.', { vel: 0.5, params: { pattern: 'x...o...x...o.x.', pitch: 69 } })],
  },

  // ------------------------------------------------------------ Zaman Vadisi (viyolonsel, piyano, saat tik takları, yaylılar)
  time_a: {
    name: 'Sonbahar Saati', bpm: 72, root: 57, scale: 'minor', prog: [0, 5, 3, 4], progB: [2, 5, 6, 4], form: 'AABA', seed: 1201, reverb: 0.55,
    parts: [pad('strings', { vel: 0.5 }), bass('cello', { octave: -1, params: { steps: [0, 8], notes: ['r', '5'] } }), arp('piano', { params: { rate: 2, order: 'updown', span: 2 } }), drum('tick', 'x...x...x...x...', { vel: 0.6, params: { pattern: 'x...x...x...x...', pitch: 88 } }), mel('cello', { octave: 0, params: { rhythm: 1 } }), sparkle('bell', { params: { prob: 0.12, rate: 4, lift: 7 } })],
  },
  time_b: {
    name: 'Yankılanan Anlar', bpm: 84, root: 62, scale: 'dorian', prog: [0, 3, 6, 4], form: 'AAB', seed: 1202, reverb: 0.6,
    parts: [pad('strings', { vel: 0.5 }), counter('cello', { layer: 0, octave: -1, vel: 0.6, params: { steps: [0, 8], dur: 8 } }), arp('harp', { params: { rate: 2, order: 'down', span: 2 } }), drum('tick', 'x.x.x.x.x.x.x.x.', { vel: 0.4, params: { pattern: 'x.x.x.x.x.x.x.x.', pitch: 92 } }), mel('piano', { params: { rhythm: 6 } }), drum3('rim', '....x.......x...', { vel: 0.5 })],
  },

  // ------------------------------------------------------------ Origami Krallığı (müzik kutusu, oyuncak çalgılar, piyano)
  origami_a: {
    name: 'Katlanan Dünya', bpm: 106, root: 60, scale: 'major', prog: [0, 4, 5, 3], progB: [1, 4, 0, 4], form: 'AABA', seed: 1301, reverb: 0.35,
    parts: [pad('pad', { vel: 0.35 }), bass('bass', { params: { steps: [0, 8, 12], notes: ['r', '5', 'r'] } }), arp('toyPiano', { octave: 1, params: { rate: 2, order: 'updown', span: 2 } }), mel('musicBox', { params: { rhythm: 2 } }), drum('shaker', 'x.x.x.x.x.x.x.x.', { vel: 0.35 }), sparkle('kalimba', { params: { prob: 0.3, rate: 2, lift: 7 } })],
  },
  origami_b: {
    name: 'Kâğıt Turnalar', bpm: 94, root: 62, scale: 'pentatonic', prog: [0, 3, 1, 4], form: 'AABB', seed: 1302, reverb: 0.4,
    parts: [{ inst: 'piano', layer: 0, pattern: 'block', octave: -1, vel: 0.5, params: { steps: [0, 8], dur: 7 } }, bass('bass', { params: { steps: [0, 10], notes: ['r', '5'] } }), arp('musicBox', { octave: 1, params: { rate: 2, order: 'random', span: 2 } }), mel('toyPiano', { params: { rhythm: 0 } }), drum('clap', '....x.......x...', { vel: 0.4 }), sparkle('glass', { params: { prob: 0.2, rate: 4, lift: 9 } })],
  },

  // ------------------------------------------------------------ Mikro-biyomlar
  micro_rainbow: { name: 'Gökkuşağı Tüneli', bpm: 118, root: 62, scale: 'major', prog: [0, 4, 5, 3], form: 'A', seed: 1401, reverb: 0.4, parts: [pad('pad', { vel: 0.5 }), arp('glass', { params: { rate: 1, order: 'updown', span: 3 } }), mel('toyPiano', { params: { rhythm: 2 } }), drum('shaker', 'x.x.x.x.x.x.x.x.', { vel: 0.4 }), bass('bass', { params: { steps: [0, 4, 8, 12], notes: ['r', '5', 'r', 'o'] } })] },
  micro_mirrors: { name: 'Sonsuz Aynalar', bpm: 90, root: 60, scale: 'wholeTone', prog: [0, 1, 0, 2], form: 'A', seed: 1402, reverb: 0.75, parts: [pad('pad'), arp('glass', { params: { rate: 2, order: 'up', span: 2 } }), mel('bell', { params: { rhythm: 5 } }), sparkle('glass', { params: { prob: 0.3, rate: 2, lift: 4 } })] },
  micro_lightfall: { name: 'Işık Şelalesi', bpm: 76, root: 64, scale: 'lydian', prog: [0, 1, 4, 0], form: 'A', seed: 1403, reverb: 0.7, parts: [pad('choir', { vel: 0.5 }), arp('harp', { params: { rate: 1, order: 'down', span: 3 } }), mel('piano', { params: { rhythm: 4 } }), sparkle('glass')] },
  micro_stardust: { name: 'Yıldız Tozu', bpm: 88, root: 62, scale: 'lydian', prog: [0, 4, 1, 4], form: 'A', seed: 1404, reverb: 0.65, parts: [pad('pad'), arp('arp', { params: { rate: 2, order: 'updown', span: 3 } }), mel('bell', { params: { rhythm: 0 } }), drum('taiko', 'X.......X.......', { vel: 0.5 }), sparkle('glass')] },
  micro_crystal: { name: 'Kristal Mağara', bpm: 82, root: 61, scale: 'minor', prog: [0, 5, 6, 4], form: 'A', seed: 1405, reverb: 0.8, parts: [pad('pad'), arp('glass', { params: { rate: 2, order: 'random', span: 2 } }), mel('glass', { octave: 1, params: { rhythm: 1 } }), bass('bass', { params: { steps: [0], notes: ['r'] } })] },
  micro_balloons: { name: 'Renkli Balonlar', bpm: 120, root: 65, scale: 'major', prog: [0, 3, 4, 0], form: 'A', seed: 1406, reverb: 0.35, parts: [{ inst: 'toyPiano', layer: 0, pattern: 'block', octave: 0, vel: 0.5, params: { steps: [0, 4, 8, 12], dur: 2 } }, bass('bass', { params: { steps: [0, 8], notes: ['r', '5'] } }), mel('marimba', { params: { rhythm: 2 } }), drum('clap', '....x.......x...', { vel: 0.35 }), sparkle('kalimba')] },

  // ------------------------------------------------------------ Gizli biyomlar
  secret_silent: { name: 'Sessiz Rüya', bpm: 56, root: 62, scale: 'pentatonic', prog: [0, 3], barsPerChord: 2, form: 'A', seed: 1501, reverb: 0.85, parts: [pad('pad', { vel: 0.5 }), mel('piano', { octave: 0, params: { rhythm: 4, rest: 0.3 } }), sparkle('glass', { params: { prob: 0.1, rate: 4, lift: 9 } })] },
  secret_sunset: { name: 'Sonsuz Gün Batımı', bpm: 72, root: 60, scale: 'mixolydian', prog: [0, 6, 3, 0], form: 'AB', seed: 1502, reverb: 0.55, parts: [pad('strings', { vel: 0.5 }), bass('bass', { params: { steps: [0, 6, 10], notes: ['r', '5', 'r'] } }), arp('pluck', { params: { rate: 2, order: 'updown', span: 2 } }), mel('epiano', { params: { rhythm: 3 } }), drum('shaker', '..x...x...x...x.', { vel: 0.35 })] },
  secret_clockwork: { name: 'Dev Saatin İçi', bpm: 100, root: 57, scale: 'harmonicMinor', prog: [0, 3, 4, 0], form: 'AB', seed: 1503, reverb: 0.45, parts: [bass('cello', { octave: -1, params: { steps: [0, 4, 8, 12], notes: ['r', '5', 'r', '5'] } }), drum('tick', 'x.x.x.x.x.x.x.x.', { vel: 0.6, params: { pattern: 'x.x.x.x.x.x.x.x.', pitch: 90 } }), drum('rim', 'x...x...x...x...', { vel: 0.5 }), arp('musicBox', { octave: 1, params: { rate: 1, order: 'up', span: 2 } }), mel('cello', { octave: 0, params: { rhythm: 7 } })] },
  secret_river: { name: 'Tersine Akan Nehir', bpm: 68, root: 62, scale: 'dorian', prog: [0, 6, 5, 6], form: 'A', seed: 1504, reverb: 0.75, parts: [pad('pad'), arp('kalimba', { params: { rate: 2, order: 'down', span: 2 } }), mel('flute', { params: { rhythm: 1 } }), sparkle('glass', { params: { prob: 0.2, rate: 2, lift: 9 } })] },

  // ------------------------------------------------------------ Nadir karşılaşmalar
  enc_whale: { name: 'Balinanın Şarkısı', bpm: 66, root: 58, scale: 'lydian', prog: [0, 4, 1, 4], barsPerChord: 2, form: 'A', seed: 1601, reverb: 0.8, parts: [pad('choir', { vel: 0.6 }), bass('bass', { params: { steps: [0], notes: ['r'] } }), mel('bell', { params: { rhythm: 4 } }), counter('strings', { octave: 1 }), sparkle('glass')] },
  enc_ghostLoco: { name: 'Hayalet Ray', bpm: 104, root: 57, scale: 'harmonicMinor', prog: [0, 5, 3, 4], form: 'A', seed: 1602, reverb: 0.5, parts: [pad('choir', { vel: 0.45 }), bass('synthBass', { params: { steps: [0, 3, 6, 8, 11, 14], notes: ['r', 'r', '5', 'r', 'r', 'o'], legato: 0.5 } }), drum('tick', 'x.x.x.x.x.x.x.x.', { vel: 0.5, params: { pattern: 'x.x.x.x.x.x.x.x.', pitch: 84 } }), drum('frameDrum', 'X.......X.......'), mel('lead', { params: { rhythm: 7 } })] },
  enc_leviathan: { name: 'Derinlerin Efendisi', bpm: 70, root: 52, scale: 'phrygian', prog: [0, 1, 0, 6], form: 'A', seed: 1603, reverb: 0.6, parts: [pad('choir', { octave: 0, vel: 0.6 }), drum('taiko', 'X.......X...x...'), bass('cello', { octave: -1, params: { steps: [0, 8], notes: ['r', '5'] } }), mel('cello', { octave: 1, params: { rhythm: 1 } }), counter('strings', { octave: 1 })] },
  enc_dragon: { name: 'Çelik Kanatlar', bpm: 128, root: 50, scale: 'harmonicMinor', prog: [0, 5, 6, 4], form: 'A', seed: 1604, reverb: 0.35, parts: [bass('synthBass', { octave: -1, params: { steps: [0, 2, 4, 6, 8, 10, 12, 14], notes: ['r', 'r', 'o', 'r', 'r', 'r', '5', 'r'], legato: 0.5 } }), drum('kick', 'X...X...X...X...'), drum('snare', '....X.......X.X.'), drum('taiko', 'X.......X.......'), { inst: 'strings', layer: 2, pattern: 'block', octave: 1, vel: 0.6, params: { steps: [0, 3, 6], dur: 2 } }, mel('lead', { octave: 1, params: { rhythm: 2 } })] },
  enc_cosmicGate: { name: 'Kozmik Kapı', bpm: 92, root: 62, scale: 'lydian', prog: [0, 1, 4, 5], form: 'A', seed: 1605, reverb: 0.7, parts: [pad('choir', { vel: 0.6 }), arp('arp', { params: { rate: 1, order: 'updown', span: 3 } }), drum('taiko', 'X.....x.X.......'), mel('bell', { params: { rhythm: 6 } }), counter('strings', { octave: 1 }), bass('synthBass', { params: { steps: [0, 8], notes: ['r', 'o'] } })] },
};

export const ENCOUNTER_MUSIC = {
  skyWhale: 'enc_whale',
  ghostLoco: 'enc_ghostLoco',
  leviathan: 'enc_leviathan',
  mechDragon: 'enc_dragon',
  cosmicGate: 'enc_cosmicGate',
};

for (const [id, t] of Object.entries(TRACKS)) t.id = id;
