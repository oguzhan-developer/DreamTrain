// Peron yürüme alanı (saf mantık, Three.js'e bağımlı değil): yürünebilir dikdörtgenler, engel kutuları, kapı cepleri.
// Tüm sayılar yerel durak uzayındadır (x: şerit ekseninden yana, z: peron boyunca). Sol peron x<0, sağ peron x>0.

/** Peron üst yüzeyi yüksekliği (StopSystem ile ortak) */
export const PLATFORM_H = 0.9;

/** Raya bakan iç kenar payı (sarı çizginin biraz gerisi), dış kenar payı (parmaklığın önü), uç payı */
export const WALK = { inner: 0.75, outer: 0.35, end: 0.6, pocketX: 0.2, pocketHalf: 0.7, doorReach: 1.2, gapDepth: 0.55 };

const rect = (side, a, b, z0, z1) => ({ x0: side < 0 ? -b : a, x1: side < 0 ? -a : b, z0, z1 });

/**
 * Peron alanını kurar.
 * @param {{platformX:number, width:number, length:number, gaps?:Array<{side:number,z0:number,z1:number}>, obstacles?:Array<{x0,x1,z0,z1}>}} o
 *   gaps: parmaklıktaki açıklıklar (bina/büfe önü) — görsel olarak açık, ama yürünemez: bir cephe kutusuyla kapatılır.
 */
export function buildPlatformArea({ platformX, width, length, gaps = [], obstacles = [] }) {
  const rects = [];
  const zl = length / 2 - WALK.end;
  for (const s of [-1, 1]) rects.push(rect(s, platformX + WALK.inner, platformX + width - WALK.outer, -zl, zl));
  const boxes = obstacles.map((b) => ({ ...b }));
  for (const g of gaps) {
    const s = g.side < 0 ? -1 : 1;
    boxes.push(rect(s, platformX + width - WALK.gapDepth, platformX + width + 4, g.z0, g.z1));
  }
  return { platformX, width, length, rects, obstacles: boxes, pockets: [], doors: [], dyn: [] };
}

/** Körük kapılarının önüne cep açar (iç kenar platformX+0.2'ye iner). doors: [{z}] ya da [{z, side}] (side yoksa iki peron). Yeni alan döndürür. */
export function doorPockets(area, doors) {
  const pockets = [];
  const ds = [];
  for (const d of doors) {
    for (const s of d.side ? [d.side < 0 ? -1 : 1] : [-1, 1]) {
      pockets.push(rect(s, area.platformX + WALK.pocketX, area.platformX + WALK.inner + 0.3, d.z - WALK.pocketHalf, d.z + WALK.pocketHalf));
      ds.push({ z: d.z, side: s });
    }
  }
  return { ...area, pockets, doors: ds };
}

const within = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

const hits = (list, x, z, radius) => {
  for (const b of list) if (x > b.x0 - radius && x < b.x1 + radius && z > b.z0 - radius && z < b.z1 + radius) return true;
  return false;
};

/** (x,z) merkezli yarıçaplı gövde yürünebilir mi? (dyn: hareketli kutular — yolcular — dahil değildir, bkz. moveOnPlatform) */
export function inside(area, x, z, radius = 0.28) {
  let ok = false;
  for (const r of area.rects) if (within(r, x, z)) ok = true;
  if (!ok) for (const r of area.pockets) if (within(r, x, z)) ok = true;
  if (!ok) return false;
  return !hits(area.obstacles, x, z, radius);
}

/** Alan dışına düşmüş (kapı cebi kapandı, engel belirdi) konumu en yakın yürünebilir yere çeker */
export function rescue(area, pos, radius = 0.28) {
  if (inside(area, pos.x, pos.z, radius)) return pos;
  let best = null;
  let bd = Infinity;
  for (const r of [...area.rects, ...area.pockets]) {
    const x = Math.min(r.x1, Math.max(r.x0, pos.x));
    const z = Math.min(r.z1, Math.max(r.z0, pos.z));
    const d = (x - pos.x) ** 2 + (z - pos.z) ** 2;
    if (d < bd && inside(area, x, z, radius)) {
      bd = d;
      best = { x, z };
    }
  }
  if (best) {
    pos.x = best.x;
    pos.z = best.z;
  }
  return pos;
}

/** Hareketi x ve z için ayrı ayrı uygular (kutuya/kenara sürtünüp kayar). Büyük adımlar parçalanır (içinden geçme yok). */
export function moveOnPlatform(area, pos, delta, radius = 0.28) {
  if (!inside(area, pos.x, pos.z, radius)) rescue(area, pos, radius);
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(delta.dx), Math.abs(delta.dz)) / 0.05));
  const sx = delta.dx / n;
  const sz = delta.dz / n;
  const dyn = area.dyn || [];
  // hareketli engelin (yolcu) içindeyse onu yok say: kendi kendine çıkabilsin, sıkışıp kalmasın
  const free = dyn.length === 0 || !hits(dyn, pos.x, pos.z, radius);
  const ok = (x, z) => inside(area, x, z, radius) && (!free || !hits(dyn, x, z, radius));
  for (let i = 0; i < n; i++) {
    if (sx && ok(pos.x + sx, pos.z)) pos.x += sx;
    if (sz && ok(pos.x, pos.z + sz)) pos.z += sz;
  }
  return { x: pos.x, z: pos.z };
}

/** pos'a en yakın (aynı peron tarafındaki) kapı; maxDist içinde değilse null. Kapı noktası: kapı cebinin iç kenarı */
export function nearestDoor(area, pos, maxDist = WALK.doorReach) {
  let best = null;
  let bd = maxDist;
  for (const d of area.doors) {
    if (Math.sign(pos.x) !== d.side) continue;
    const dist = Math.hypot(pos.x - d.side * (area.platformX + WALK.pocketX), pos.z - d.z);
    if (dist <= bd) {
      bd = dist;
      best = { z: d.z, side: d.side };
    }
  }
  return best;
}
