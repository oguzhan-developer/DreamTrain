// Engel türlerinin saf meta verisi (davranış, genişlik, biyom). Görseller ObstacleFactory ve biyom modüllerindedir.
// behavior:
//   static    — sabit
//   laneShift — şerit değiştirir, kilit mesafesinde son şeridine yerleşir
//   timed     — açılıp kapanır; kilit mesafesinde son durumuna kilitlenir
//   falling   — gökten düşer; önceden zemin işareti gösterilir
//   crossing  — rayları yatay olarak keser; varışta belirli şeritleri kapatır
//   tracking  — oyuncunun şeridini takip eder, karar penceresinden önce kilitlenir
//   oncoming  — karşıdan gelen tren
//   illusion  — serap/yanılsama; zarar vermez

export const OBSTACLE_KINDS = {
  // Genel
  barrier: { behavior: 'static', name: 'Metal bariyer' },
  rock: { behavior: 'static', name: 'Kaya' },
  brokenRail: { behavior: 'static', name: 'Kopmuş ray' },
  wreck: { behavior: 'static', name: 'Devrilmiş vagon' },
  shifter: { behavior: 'laneShift', name: 'Hareketli platform' },
  gate: { behavior: 'timed', name: 'Kapanan kapı' },
  crate: { behavior: 'falling', name: 'Düşen sandık' },
  creature: { behavior: 'laneShift', name: 'Rüya yaratığı', scareable: true },
  sentinel: { behavior: 'tracking', name: 'Gözcü küre' },
  oncoming: { behavior: 'oncoming', name: 'Karşı tren' },
  crossTrainGeneric: { behavior: 'crossing', width: 2, name: 'Kesen tren' },

  // Bulut Ovası
  cloudBlock: { behavior: 'laneShift', biome: 'clouds', name: 'Bulut bloğu' },
  fadingCloud: { behavior: 'timed', biome: 'clouds', name: 'Kaybolan bulut platformu' },
  windBalloons: { behavior: 'crossing', biome: 'clouds', name: 'Rüzgârın ittiği balonlar' },
  // Çöl
  mirage: { behavior: 'illusion', biome: 'desert', name: 'Serap' },
  sandDrift: { behavior: 'static', biome: 'desert', name: 'Kum yığını' },
  sandColumn: { behavior: 'laneShift', biome: 'desert', name: 'Antik sütun' },
  sunkenRail: { behavior: 'timed', biome: 'desert', name: 'Kuma gömülen ray' },
  // Neon
  signalGate: { behavior: 'timed', biome: 'neon', name: 'Sinyal kapısı' },
  electricBarrier: { behavior: 'timed', biome: 'neon', name: 'Elektrik bariyeri' },
  crossTrain: { behavior: 'crossing', width: 2, biome: 'neon', name: 'Kesen tren' },
  hoverCar: { behavior: 'laneShift', biome: 'neon', name: 'Uçan araç' },
  // Okyanus
  tideWave: { behavior: 'timed', biome: 'ocean', name: 'Gelgit dalgası' },
  seaSerpent: { behavior: 'crossing', biome: 'ocean', name: 'Deniz yılanı', scareable: true },
  jellyCluster: { behavior: 'laneShift', biome: 'ocean', name: 'Denizanası sürüsü', scareable: true },
  // Kozmik
  meteor: { behavior: 'falling', biome: 'cosmic', name: 'Meteor' },
  asteroid: { behavior: 'static', biome: 'cosmic', name: 'Asteroit' },
  voidRift: { behavior: 'timed', biome: 'cosmic', name: 'Boşluk yarığı' },
  // Orman
  rootWall: { behavior: 'timed', biome: 'forest', name: 'Yükselen kökler' },
  vineSwing: { behavior: 'laneShift', biome: 'forest', name: 'Sarmaşık' },
  snapFlower: { behavior: 'timed', biome: 'forest', name: 'Açılıp kapanan çiçek' },
  fallenLog: { behavior: 'static', biome: 'forest', name: 'Devrik kütük' },
  // Buzul
  iceFall: { behavior: 'falling', biome: 'ice', name: 'Buz düşüşü' },
  crackedIce: { behavior: 'timed', biome: 'ice', name: 'Çatlayan buz' },
  iceSpikes: { behavior: 'static', biome: 'ice', name: 'Buz sivrileri' },
  // Kütüphane
  shelfShift: { behavior: 'laneShift', biome: 'library', name: 'Kayan raf' },
  inkWave: { behavior: 'timed', biome: 'library', name: 'Mürekkep dalgası' },
  bookStack: { behavior: 'static', biome: 'library', name: 'Kitap yığını' },
  // Volkan
  lavaGeyser: { behavior: 'timed', biome: 'volcano', name: 'Lav fışkırması' },
  lavaRock: { behavior: 'falling', biome: 'volcano', name: 'Volkanik kaya' },
  magmaCrack: { behavior: 'timed', biome: 'volcano', name: 'Magma çatlağı' },
  obsidianSpire: { behavior: 'static', biome: 'volcano', name: 'Obsidyen sivri' },
  // Bahçe
  flowerTunnel: { behavior: 'timed', biome: 'garden', name: 'Çiçek tüneli' },
  giantLeaf: { behavior: 'static', biome: 'garden', name: 'Dev yaprak' },
  insectSwarm: { behavior: 'laneShift', biome: 'garden', name: 'Böcek sürüsü', scareable: true },
  // Zaman
  clockGate: { behavior: 'timed', biome: 'time', name: 'Saat kapısı' },
  pendulum: { behavior: 'crossing', biome: 'time', name: 'Sarkaç' },
  hourglass: { behavior: 'static', biome: 'time', name: 'Kum saati' },
  // Origami
  paperDoor: { behavior: 'timed', biome: 'origami', name: 'Kâğıt kapı' },
  foldWall: { behavior: 'timed', biome: 'origami', name: 'Katlanan duvar' },
  paperCrane: { behavior: 'laneShift', biome: 'origami', name: 'Kâğıt turna', scareable: true },

  // Karşılaşma engelleri
  whaleTail: { behavior: 'timed', encounter: 'skyWhale', name: 'Balina kuyruğu' },
  ghostCrossing: { behavior: 'crossing', encounter: 'ghostLoco', name: 'Hayalet lokomotif' },
  leviathanWave: { behavior: 'timed', encounter: 'leviathan', name: 'Leviathan dalgası' },
  dragonFire: { behavior: 'falling', encounter: 'mechDragon', name: 'Ejderha ateşi' },
};

for (const [id, k] of Object.entries(OBSTACLE_KINDS)) {
  k.id = id;
  k.width = k.width || 1;
}

export const GENERIC_BY_BEHAVIOR = {};
for (const k of Object.values(OBSTACLE_KINDS)) {
  if (k.biome || k.encounter) continue;
  (GENERIC_BY_BEHAVIOR[k.behavior] ||= []).push(k);
}

export function biomeKinds(biomeId) {
  return Object.values(OBSTACLE_KINDS).filter((k) => k.biome === biomeId);
}

export function isBlocking(kind) {
  return kind.behavior !== 'illusion';
}
