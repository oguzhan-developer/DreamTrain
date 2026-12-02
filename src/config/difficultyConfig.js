// Zorluk aşamaları. Saniye cinsinden süre eşiklerine göre açılan içerik.
// switchTypes: o aşamada üretilebilecek makas türleri ve ağırlıkları.
// behaviors: engel davranışları ve ağırlıkları.

export const SWITCH_TYPES = {
  single: { label: 'Tek Makas' },
  double: { label: 'Çift Makas' },
  chain: { label: 'Zincir Makas' },
  flicker: { label: 'Titrek Makas' },
  delayed: { label: 'Gecikmeli Makas' },
  fast: { label: 'Hızlı Makas' },
  hidden: { label: 'Gizli Makas' },
};

// TEMPO (oyun ~%35 daha sakin akar). Tüm yavaşlatma çarpanları burada, eski değerler yorumda.
export const PACING = {
  beatSpacing: 1.35, // makas bölgeleri / desen beat'leri arası mesafe (eski reaction: 26/23/20/18/16 sn, calmBeat 70 m / 13 sn)
  intervalSlow: 1.4, // kaçak yolcu, fotoğraf görevi ve tren içi olay başlatıcı aralıkları
  eventChance: 0.75, // Dream Director olay çıkma olasılığı (eski gapChance 0.4 / 0.55 / 0.7)
  switchSpread: 2.4, // işletme modu: makas bölgeleri arası mesafe çarpanı (makas seyrek; eski 1)
};
const SP = PACING.beatSpacing;

export const STAGES = [
  {
    from: 0,
    name: 'Tanışma',
    reaction: 26 * SP, // engel satırları arasında bırakılan minimum süre (s)
    obstacleChance: 0.08,
    doubleBlockChance: 0.0,
    switchTypes: { single: 3, double: 4 },
    behaviors: { static: 1 },
    passengerChance: 0.75,
    crystalChance: 0.25,
    riskRouteChance: 0,
  },
  {
    from: 90,
    name: 'Hareket',
    reaction: 23 * SP,
    obstacleChance: 0.08,
    doubleBlockChance: 0.12,
    switchTypes: { single: 2, double: 5, fast: 1 },
    behaviors: { static: 4, laneShift: 2, biome: 2 },
    passengerChance: 0.75,
    crystalChance: 0.3,
    riskRouteChance: 0.1,
  },
  {
    from: 210,
    name: 'Seçimler',
    reaction: 20 * SP,
    obstacleChance: 0.08,
    doubleBlockChance: 0.25,
    switchTypes: { single: 2, double: 5, fast: 2, delayed: 1, hidden: 1 },
    behaviors: { static: 3, laneShift: 2, timed: 1, falling: 1, biome: 3 },
    passengerChance: 0.72,
    crystalChance: 0.32,
    riskRouteChance: 0.16,
  },
  {
    from: 360,
    name: 'Kombinasyon',
    reaction: 18 * SP,
    obstacleChance: 0.08,
    doubleBlockChance: 0.38,
    switchTypes: { single: 1, double: 5, fast: 2, delayed: 2, hidden: 1 },
    behaviors: { static: 3, laneShift: 2, timed: 2, falling: 2, tracking: 1, crossing: 1, biome: 4 },
    passengerChance: 0.7,
    crystalChance: 0.34,
    riskRouteChance: 0.2,
  },
  {
    from: 540,
    name: 'Usta',
    reaction: 16 * SP,
    obstacleChance: 0.08,
    doubleBlockChance: 0.48,
    switchTypes: { single: 1, double: 5, flicker: 2, fast: 2, delayed: 2, hidden: 2 },
    behaviors: { static: 2, laneShift: 2, timed: 2, falling: 2, tracking: 2, crossing: 1, oncoming: 1, biome: 5 },
    passengerChance: 0.7,
    crystalChance: 0.36,
    riskRouteChance: 0.22,
  },
];

export function stageForTime(t) {
  let s = STAGES[0];
  for (const st of STAGES) if (t >= st.from) s = st;
  return s;
}
