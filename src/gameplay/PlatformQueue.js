// Peronda kapı önü kuyrukları (saf mantık, Three.js'siz, test edilebilir).
// Her bekleyen yolcu bir kapıya atanır (yük dengeli; vagon kapasitesi verilirse ona oranlı) ve o kapının YANINDA,
// peron kenarından ~1 m içeride tek sıra durur; sıra uzarsa ikinci/üçüncü sıra daha içeride açılır.
// Kapının tam önü (inenlerin çıkış koridoru, ±doorClear) hiçbir zaman dolmaz. Yerel durak uzayı: x yandan, z peron boyunca.
import { inside } from '../interior/PlatformWalk.js';

export const QUEUE = {
  edgeIn: 1.0, // ilk sıra: peron kenarından (platformX) bu kadar içeride
  rowGap: 0.85, // sıralar arası (peron içine doğru)
  rows: 4,
  perRow: 7, // bir sırada en çok kişi (daha fazlası arkaya uzar: aday sayısı kadar)
  spacing: 0.72, // sıradakiler arası (peron boyunca)
  doorClear: 1.5, // kapı ekseninden ilk kuyruk noktasına uzaklık; bu bant (inenlerin kapıdan peron içine düz yürüdüğü koridor, gövde payıyla) boş kalır
  minGap: 0.62, // iki kuyruk noktası arası en az
  radius: 0.3, // gövde yarıçapı (engel payı)
  endPad: 1.0, // peron uçlarından pay
};

const cols = (QUEUE.perRow + 6);

/** Verilen yön için tek bir kapı+peron tarafının aday noktaları (kapıya yakından uzağa) */
function candidates(doorZ, side, dir, platformX) {
  const out = [];
  for (let row = 0; row < QUEUE.rows; row++) {
    const stag = row % 2 ? QUEUE.spacing / 2 : 0;
    for (let c = 0; c < cols; c++) {
      out.push({ x: side * (platformX + QUEUE.edgeIn + row * QUEUE.rowGap), z: doorZ + dir * (QUEUE.doorClear + stag + c * QUEUE.spacing), row, col: c });
    }
  }
  // kapıya yakından uzağa: önce yakın noktalar (sıra 0'ın önü, sonra ikinci sıra...)
  out.sort((a, b) => Math.abs(a.z - doorZ) + a.row * 0.55 - (Math.abs(b.z - doorZ) + b.row * 0.55));
  return out;
}

/**
 * Giriş listesi → kapı ataması (her peron tarafında ayrı). entries: [{ side, prefer? }]; doors: yerel z listesi;
 * caps: kapı başına kapasite (yoksa eşit). Her yolcu (yük+1)/kapasite'si en düşük kapıya gider; eşitlikte tercih edilen z'ye yakın olan.
 * @returns {number[]} her giriş için kapı indeksi
 */
export function balanceDoors(entries, doors, caps = null) {
  const loads = { '-1': doors.map(() => 0), 1: doors.map(() => 0) };
  return entries.map((e) => {
    const l = loads[e.side < 0 ? -1 : 1];
    let best = 0;
    let bs = Infinity;
    for (let d = 0; d < doors.length; d++) {
      const cap = caps ? Math.max(0.25, caps[d] ?? 1) : 1;
      // kapasite (komşu vagonlardaki boş koltuk) dolmuş kapı, boşu olan varken seçilmez: binenin koltuğu kapısına komşu kalır
      const full = caps && l[d] >= (caps[d] ?? 1) ? 1000 : 0;
      const s = (l[d] + 1) / cap + full + (e.prefer != null ? Math.abs(doors[d] - e.prefer) * 0.002 : 0);
      if (s < bs) {
        bs = s;
        best = d;
      }
    }
    l[best]++;
    return best;
  });
}

/**
 * Kuyruk noktalarını planlar.
 * @param {{entries:Array<{side:number, prefer?:number}>, doors:number[], length:number, platformX:number,
 *   area?:object, blockers?:Array<{x0,x1,z0,z1}>, caps?:number[]}} o
 * @returns {Array<{door:number, rank:number, x:number, z:number, dir:number}|null>} girişle aynı sırada; yer bulunamayan null
 */
export function planQueues({ entries, doors, length, platformX, area = null, blockers = [], caps = null }) {
  const res = entries.map(() => null);
  if (!doors.length || !entries.length) return res;
  const door = balanceDoors(entries, doors, caps);
  const taken = [];
  const zMax = length / 2 - QUEUE.endPad;
  const valid = (x, z) => {
    if (Math.abs(z) > zMax) return false;
    for (const dz of doors) if (Math.abs(z - dz) < QUEUE.doorClear - 0.05) return false;
    if (area && !inside(area, x, z, QUEUE.radius)) return false;
    for (const b of blockers) if (x > b.x0 - QUEUE.radius && x < b.x1 + QUEUE.radius && z > b.z0 - QUEUE.radius && z < b.z1 + QUEUE.radius) return false;
    return true;
  };
  for (const side of [-1, 1]) {
    for (let d = 0; d < doors.length; d++) {
      const idx = [];
      entries.forEach((e, i) => {
        if ((e.side < 0 ? -1 : 1) === side && door[i] === d) idx.push(i);
      });
      if (!idx.length) continue;
      // yön: kuyruk kapının arkasına (+z) ya da önüne (-z) uzar; peron ucuna ve engele daha az takılan seçilir
      let best = null;
      let bc = -1;
      for (const dir of [1, -1]) {
        const free = candidates(doors[d], side, dir, platformX).filter((c) => valid(c.x, c.z));
        const score = Math.min(free.length, idx.length) * 10 - (dir < 0 ? 1 : 0);
        if (score > bc) {
          bc = score;
          best = free;
          best.dir = dir;
        }
      }
      let rank = 0;
      for (const i of idx) {
        const pick = best.find((c) => !c.used && taken.every((t) => Math.hypot(t.x - c.x, t.z - c.z) >= QUEUE.minGap));
        if (!pick) continue;
        pick.used = true;
        taken.push(pick);
        res[i] = { door: d, rank: rank++, x: pick.x, z: pick.z, dir: best.dir };
      }
    }
  }
  return res;
}

/**
 * Binenleri koltuklara kapıya komşu vagonlardan paylaştırır (zincir: kapı k, cars[k] ve cars[k+1] arasındadır; solda kalan koltuk önce kullanılır).
 * demand[k]: k. kapının kuyruğundaki binen sayısı; free[c]: c. vagonda boş koltuk sayısı.
 * @returns {{ seats: Array<Array<number>>, over: number[] }} seats[k] = o kapıya düşen vagon indeksleri (her biri bir koltuk); over[k] = karşılanamayan sayı
 */
export function allocateDoorSeats(demand, free) {
  const left = free.slice();
  const seats = demand.map(() => []);
  const over = demand.map(() => 0);
  demand.forEach((n, k) => {
    for (let i = 0; i < n; i++) {
      const c = left[k] > 0 ? k : left[k + 1] > 0 ? k + 1 : -1; // k: solda kalan vagon, k+1: sağ komşu
      if (c < 0) {
        over[k]++;
        continue;
      }
      left[c]--;
      seats[k].push(c);
    }
  });
  return { seats, over, left };
}
