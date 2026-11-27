// Kozmetik tren kaplamaları — oynanış avantajı sağlamaz, yalnızca görünüm.
export const TRAIN_SKINS = {
  brass: {
    id: 'brass', name: 'Pirinç Rüya', desc: 'Klasik pirinç ve koyu metal gövde.',
    body: 0xb5702e, brass: 0xd9a441, dark: 0x2a2630, trim: 0xffd36b, glow: 0xffd890, steam: null, flat: false,
    unlock: null,
  },
  golden: {
    id: 'golden', name: 'Altın Lokomotif', desc: 'Saf altından bir rüya.',
    body: 0xffc94a, brass: 0xfff0b0, dark: 0x4a3410, trim: 0xfff6d8, glow: 0xfff2c0, steam: 0xfff6d8, flat: false,
    unlock: { type: 'score', value: 25000, text: 'Tek koşuda 25.000 puan' },
  },
  cosmic: {
    id: 'cosmic', name: 'Kozmik Lokomotif', desc: 'Yıldız tozuyla kaplı gece mavisi.',
    body: 0x2a1a6a, brass: 0x8a7aff, dark: 0x0c0a1e, trim: 0xd0c0ff, glow: 0xb49bff, steam: 0xd2c4ff, flat: false,
    unlock: { type: 'prisms', value: 12, text: 'Toplam 12 prizma kristal' },
  },
  ice: {
    id: 'ice', name: 'Buz Lokomotifi', desc: 'Kristal buzdan oyulmuş.',
    body: 0xbfe6f5, brass: 0xe8fbff, dark: 0x4a6a8a, trim: 0xffffff, glow: 0x9ff4ff, steam: 0xffffff, flat: false,
    unlock: { type: 'biomes', value: 8, text: '8 farklı biyom keşfet' },
  },
  neon: {
    id: 'neon', name: 'Neon Lokomotif', desc: 'Gece şehrinin elektrik nabzı.',
    body: 0x16162a, brass: 0x37f2ff, dark: 0x08080e, trim: 0xff3fbf, glow: 0x37f2ff, steam: 0xc6b8ff, flat: false,
    unlock: { type: 'combo', value: 20, text: '20 combo yap' },
  },
  origami: {
    id: 'origami', name: 'Origami Lokomotifi', desc: 'Tek bir kâğıttan katlanmış.',
    body: 0xfff4e8, brass: 0xe85a4a, dark: 0x7ac0e8, trim: 0xe85a4a, glow: 0xffd36b, steam: 0xffffff, flat: true,
    unlock: { type: 'perfects', value: 60, text: 'Toplam 60 mükemmel makas' },
  },
};

export const WHISTLES = {
  classic: { id: 'classic', name: 'Klasik Buhar', desc: 'Sıcak, üç notalı buhar düdüğü.', unlock: null },
  chord: { id: 'chord', name: 'Rüya Akoru', desc: 'Yumuşak beş sesli akor.', unlock: { type: 'runs', value: 3, text: '3 yolculuk tamamla' } },
  flute: { id: 'flute', name: 'Orman Flütü', desc: 'Nefesli, kuş sesine benzer.', unlock: { type: 'passengers', value: 100, text: 'Toplam 100 yolcu' } },
  cosmic: { id: 'cosmic', name: 'Kozmik Yankı', desc: 'Uzay boşluğunda yankılanan sinüs.', unlock: { type: 'secret', value: 1, text: 'Bir gizli biyom keşfet' } },
  toy: { id: 'toy', name: 'Oyuncak Kornet', desc: 'Neşeli, kısa ve tiz.', unlock: { type: 'distance', value: 5000, text: 'Tek koşuda 5 km' } },
};
