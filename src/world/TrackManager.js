// Ray çizimi: düz raylar (chunk slotları), çapraz raylar (makas bölgeleri), makas okları ve sinyal lambaları.
// Hepsi InstancedMesh — toplam ~10 çizim çağrısı. Çapraz raylar trenle aynı eğri fonksiyonunu kullanır.
import * as THREE from 'three';
import { CHUNK_SLOTS, CHUNK_LENGTH, CHUNKS_AHEAD, LANE_COUNT, laneX, GAME } from '../config/gameConfig.js';
import { crossoverX, targetLane } from '../gameplay/TrackPath.js';
import { merge, modelParts } from '../core/AssetManager.js';

const GAUGE = 0.75; // ray yarı açıklığı
const SLEEPER_STEP = 1.5;
const RAIL_Y = 0.22;
const SEGMENTS = 12;
const MAX_CROSS = 56;
const MAX_ARROWS = 96;
const MAX_ZONES = 24;
const MAX_THROATS = 4; // aynı anda boğazı çizili durak sayısı
const THROAT_SEGS = 24; // boğaz çaprazı parça sayısı (her parçada bir travers)
const FAR_LEN = 1600; // uzak ray uzunluğu (kamera uzak düzlemi 1400 m: ufukta kesilir, sisle kaybolur)
const FAR_SLEEPER = 1.5;
const NEAR_HALF = 60; // ayrıntılı travers modeli kameranın önünde/arkasında bu mesafeye kadar (m)
const NEAR_MAX = 1024; // yakın pencere örnek kapasitesi (3 şerit × 80 + makas/boğaz traversleri)

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();
const _c = new THREE.Color();
const _v = new THREE.Vector3();

export const SWITCH_COLORS = {
  single: 0xffd36b,
  double: 0x5fe8ff,
  chain: 0xc08aff,
  flicker: 0xff9a3a,
  delayed: 0x7aff8a,
  fast: 0xff4a5a,
  hidden: 0xffffff,
};

function arrowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.shadowColor = '#fff';
  g.shadowBlur = 12;
  g.beginPath();
  g.moveTo(64, 10);
  g.lineTo(112, 64);
  g.lineTo(84, 64);
  g.lineTo(84, 118);
  g.lineTo(44, 118);
  g.lineTo(44, 64);
  g.lineTo(16, 64);
  g.closePath();
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Blender modelini tek vertex-renkli geometriye çevirir ve gerçek ölçüsüne böler (sx, sy, sz): örnek matrisleri
 * eskiden birim kutuya verdikleri ölçekle modeli gerçek boyutuna getirir. Model renkleri gölge çarpanıdır,
 * örnek rengiyle (biyom paleti) çarpılır. Model yoksa görünmez boş geometri.
 */
function unitModel(name, sx = 1, sy = 1, sz = 1) {
  const parts = modelParts(name);
  if (!parts) return new THREE.BufferGeometry();
  const g = merge(parts);
  g.scale(1 / sx, 1 / sy, 1 / sz);
  g.computeBoundingSphere();
  return g;
}

/** Boş (sıfır ölçekli) örnek: setMatrixAt(i, ZERO) */
function isEmpty(e, o) {
  return e[o] === 0 && e[o + 5] === 0 && e[o + 10] === 0;
}

/**
 * Çizilen örnek sayısını kullanılan son örneğe indirir: kapasite (ör. 56 makas × 12 parça) hep dolu değildir,
 * sıfır ölçekli örnekler de köşe gölgelendiricisinden geçer. Matrisler değişmediyse (sürüm aynı) taramaz.
 */
function trimCount(m) {
  const a = m.instanceMatrix;
  if (a.version === m.userData.trimV) return;
  m.userData.trimV = a.version;
  const e = a.array;
  let n = a.count;
  while (n > 0 && isEmpty(e, (n - 1) * 16)) n--;
  m.count = n;
}

function trimBeforeRender() {
  trimCount(this);
}

function makeInstanced(geo, mat, count, { colors = true, trim = true } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, count);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < count; i++) m.setMatrixAt(i, ZERO);
  if (colors) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
  m.frustumCulled = false;
  if (trim) m.onBeforeRender = trimBeforeRender; // çizimden hemen önce: o karede yazılan örnekler de sayılır
  return m;
}

/** Uzak travers: tabansız kutu (10 üçgen), birim ölçü; renk 1 (örnek rengi = biyom paleti) */
function plainSleeper() {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const idx = Array.from(g.index.array).filter((_, i) => i < 18 || i >= 24); // alt yüz (-y) çıkar
  g.setIndex(idx);
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  g.deleteAttribute('uv');
  return g;
}

function setInst(mesh, i, x, y, z, rotY, sx, sy, sz, color = null, colorScale = 1) {
  _p.set(x, y, z);
  _e.set(0, rotY, 0);
  _q.setFromEuler(_e);
  _s.set(sx, sy, sz);
  _m.compose(_p, _q, _s);
  mesh.setMatrixAt(i, _m);
  if (color && mesh.instanceColor) {
    _c.copy(color).multiplyScalar(colorScale);
    mesh.setColorAt(i, _c);
  }
}

export class TrackManager {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'track';
    scene.add(this.group);
    const box = new THREE.BoxGeometry(1, 1, 1); // yalnız parlayan şerit (efekt)
    // Blender modelleri (tools/blender/ray_parcalar.py): örnek ölçekleri birim kutu ölçüsüyle aynı kalır
    const railGeo = unitModel('ray_profil', 0.12, 0.2, 1);
    const sleeperGeo = unitModel('ray_travers', 2.3, 0.14, 0.38);
    const midSleeperGeo = unitModel('ray_travers_uzak', 2.3, 0.14, 0.38);
    const bedGeo = unitModel('ray_yatak', 2.9, 0.2, 1);
    const railMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.35, vertexColors: true }); // ortam haritası yok: yüksek metallik rayı karartır
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.05, roughness: 0.9, vertexColors: true });
    // Travers LOD: ayrıntılı model (çelik plaka, çivi, pah) yalnız kameranın ±NEAR_HALF m çevresinde ayrı bir
    // örnek kümesinde çizilir; asıl kümeler sade modelle çizilir ve pencere içindeki örnekleri köşe
    // gölgelendiricisinde tek noktaya çöker (aynı traversin iki modeli üst üste binmez, titreme olmaz).
    this.lodWin = { lo: { value: 0 }, hi: { value: 0 } };
    const sleeperLodMat = sleeperMat.clone();
    sleeperLodMat.onBeforeCompile = (sh) => {
      sh.uniforms.uNearLo = this.lodWin.lo;
      sh.uniforms.uNearHi = this.lodWin.hi;
      sh.vertexShader = 'uniform float uNearLo;\nuniform float uNearHi;\n' + sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          if (instanceMatrix[3].z > uNearLo && instanceMatrix[3].z < uNearHi) transformed = vec3(0.0);
        #endif`,
      );
    };
    sleeperLodMat.customProgramCacheKey = () => 'sleeperLod';
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true });
    const bedMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: 1, transparent: true, opacity: 0.92, vertexColors: true });

    // Düz raylar: slot başına şerit × (2 ray + 2 ışık + 1 yatak + traversler)
    this.sleepersPerLane = Math.ceil(90 / SLEEPER_STEP);
    this.rails = makeInstanced(railGeo, railMat, CHUNK_SLOTS * LANE_COUNT * 2);
    this.glows = makeInstanced(box, glowMat, CHUNK_SLOTS * LANE_COUNT * 2);
    this.beds = makeInstanced(bedGeo, bedMat, CHUNK_SLOTS * LANE_COUNT);
    this.sleepers = makeInstanced(midSleeperGeo, sleeperLodMat, CHUNK_SLOTS * LANE_COUNT * this.sleepersPerLane);
    this.sleepers.receiveShadow = true;
    this.beds.receiveShadow = true;

    // Çapraz raylar
    this.xRails = makeInstanced(railGeo, railMat, MAX_CROSS * 2 * SEGMENTS);
    this.xGlows = makeInstanced(box, glowMat, MAX_CROSS * 2 * SEGMENTS);
    this.xSleepers = makeInstanced(midSleeperGeo, sleeperLodMat, MAX_CROSS * SEGMENTS);
    this.xSlots = new Array(MAX_CROSS).fill(null);

    // Durak boğazları: dış raylar orta raya birleşir, çıkışta yeniden ayrılır (durak başına 4 çapraz: 2 giriş + 2 çıkış)
    this.sRails = makeInstanced(railGeo, railMat, MAX_THROATS * 4 * 2 * THROAT_SEGS);
    this.sGlows = makeInstanced(box, glowMat, MAX_THROATS * 4 * 2 * THROAT_SEGS);
    this.sSleepers = makeInstanced(midSleeperGeo, sleeperLodMat, MAX_THROATS * 4 * THROAT_SEGS);
    this.sSleepers.receiveShadow = this.xSleepers.receiveShadow = true;
    // yakın pencere: üç kümeden pencere içindekiler her kare buraya kopyalanır (count elle verilir)
    this.nearSleepers = makeInstanced(sleeperGeo, sleeperMat, NEAR_MAX, { trim: false });
    this.nearSleepers.count = 0;
    this.nearSleepers.receiveShadow = true;
    this.throats = new Array(MAX_THROATS).fill(null);
    this.gaps = []; // dış şeritlerin çizilmediği aralıklar { d0, d1, stopD }
    this.slotRange = new Array(CHUNK_SLOTS).fill(null);

    // Oklar ve sinyaller
    const arrowGeo = new THREE.PlaneGeometry(1.5, 1.5);
    arrowGeo.rotateX(-Math.PI / 2);
    this.arrowMat = new THREE.MeshBasicMaterial({ map: arrowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    this.arrows = makeInstanced(arrowGeo, this.arrowMat, MAX_ARROWS);
    this.arrows.renderOrder = 4;
    // Sinyal direği (Blender, orijin zeminde; lamba küresi 3.4 m'de direğin plakasının önünde parlar)
    this.posts = makeInstanced(unitModel('sinyal_diregi'), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.5, roughness: 0.5, vertexColors: true }), MAX_ZONES, { colors: false });
    this.lamps = makeInstanced(new THREE.SphereGeometry(0.42, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_ZONES);
    this.zoneSlots = new Array(MAX_ZONES).fill(null);

    // Uzak raylar: yüklenen son chunk'tan ufka kadar (sis içinde kaybolur), yalnızca ufuk 90 m kayınca yeniden dizilir
    this.farRails = makeInstanced(railGeo, railMat, LANE_COUNT * 2);
    this.farGlows = makeInstanced(box, glowMat, LANE_COUNT * 2);
    this.farBeds = makeInstanced(bedGeo, bedMat, LANE_COUNT);
    this.farSleepers = makeInstanced(plainSleeper(), sleeperMat, LANE_COUNT * Math.ceil(FAR_LEN / FAR_SLEEPER));
    this.farFrom = null;
    this.group.add(this.farRails, this.farGlows, this.farBeds, this.farSleepers);
    this.group.add(this.rails, this.glows, this.beds, this.sleepers, this.nearSleepers, this.xRails, this.xGlows, this.xSleepers, this.sRails, this.sGlows, this.sSleepers, this.arrows, this.posts, this.lamps);
    this.slotStyles = new Array(CHUNK_SLOTS).fill(null);
    this.time = 0;
  }

  static styleFromPalette(p) {
    return {
      rail: new THREE.Color(p.rail),
      glow: new THREE.Color(p.railEmissive),
      glowStrength: p.railGlow,
      sleeper: new THREE.Color(p.sleeper),
      bed: new THREE.Color(p.sleeper).multiplyScalar(0.45),
    };
  }

  // ------------------------------------------------------------------ düz raylar
  /** Dış şeritlerin (0 ve 2) bu aralıkta görünen parçası: durak boğazı aralıkları çıkarılır. null: hiç görünmez. */
  _outerSpan(start, end) {
    let s = start;
    let e = end;
    for (const g of this.gaps) {
      if (g.d1 <= s || g.d0 >= e) continue;
      if (g.d0 <= s && g.d1 >= e) return null;
      if (g.d0 > s) e = Math.min(e, g.d0);
      else s = Math.max(s, g.d1);
    }
    return e - s > 0.05 ? [s, e] : null;
  }

  populateChunk(slot, start, end, style, relayFar = true) {
    this.slotStyles[slot] = style;
    this.slotRange[slot] = { start, end };
    if (relayFar && start >= (this.farStyleAt ?? -Infinity)) {
      this.farStyleAt = start;
      this.farStyle = style;
      this.farFrom = null; // renk değişti: uzak raylar yeniden dizilsin
    }
    for (let lane = 0; lane < LANE_COUNT; lane++) {
      const x = laneX(lane);
      const ri = (slot * LANE_COUNT + lane) * 2;
      const span = lane === 1 ? [start, end] : this._outerSpan(start, end);
      const sb = (slot * LANE_COUNT + lane) * this.sleepersPerLane;
      if (!span) {
        this.rails.setMatrixAt(ri, ZERO);
        this.rails.setMatrixAt(ri + 1, ZERO);
        this.glows.setMatrixAt(ri, ZERO);
        this.glows.setMatrixAt(ri + 1, ZERO);
        this.beds.setMatrixAt(slot * LANE_COUNT + lane, ZERO);
        for (let i = 0; i < this.sleepersPerLane; i++) this.sleepers.setMatrixAt(sb + i, ZERO);
        continue;
      }
      const len = span[1] - span[0];
      const zc = -(span[0] + len / 2);
      setInst(this.rails, ri, x - GAUGE, RAIL_Y, zc, 0, 0.12, 0.2, len + 0.02, style.rail);
      setInst(this.rails, ri + 1, x + GAUGE, RAIL_Y, zc, 0, 0.12, 0.2, len + 0.02, style.rail);
      const gs = Math.max(0.05, style.glowStrength);
      setInst(this.glows, ri, x - GAUGE - 0.1, RAIL_Y - 0.06, zc, 0, 0.05, 0.05, len + 0.02, style.glow, gs);
      setInst(this.glows, ri + 1, x + GAUGE + 0.1, RAIL_Y - 0.06, zc, 0, 0.05, 0.05, len + 0.02, style.glow, gs);
      setInst(this.beds, slot * LANE_COUNT + lane, x, -0.12, zc, 0, 2.9, 0.2, len + 0.02, style.bed);
      for (let i = 0; i < this.sleepersPerLane; i++) {
        const d = start + i * SLEEPER_STEP + SLEEPER_STEP / 2;
        if (d > end || d < span[0] || d > span[1]) {
          this.sleepers.setMatrixAt(sb + i, ZERO);
          continue;
        }
        setInst(this.sleepers, sb + i, x, 0.04, -d, 0, 2.3, 0.14, 0.38, style.sleeper);
      }
    }
    this._flagAll();
  }

  clearChunk(slot) {
    for (let lane = 0; lane < LANE_COUNT; lane++) {
      const ri = (slot * LANE_COUNT + lane) * 2;
      this.rails.setMatrixAt(ri, ZERO);
      this.rails.setMatrixAt(ri + 1, ZERO);
      this.glows.setMatrixAt(ri, ZERO);
      this.glows.setMatrixAt(ri + 1, ZERO);
      this.beds.setMatrixAt(slot * LANE_COUNT + lane, ZERO);
      const sb = (slot * LANE_COUNT + lane) * this.sleepersPerLane;
      for (let i = 0; i < this.sleepersPerLane; i++) this.sleepers.setMatrixAt(sb + i, ZERO);
    }
    this.slotStyles[slot] = null;
    this.slotRange[slot] = null;
    this._flagAll();
  }

  // ------------------------------------------------------------------ durak boğazı
  /**
   * Durak boğazı: [mergeStart, exitEnd] aralığında yalnız orta ray kalır; dış raylar mergeStart..mergeEnd'de
   * orta raya birleşir, exitStart..exitEnd'de yeniden ayrılır. Tren aynı eğriyi (crossoverX) takip eder.
   */
  addStopThroat(stopD, t, style) {
    const ti = this.throats.indexOf(null);
    if (ti < 0 || this.throats.some((e) => e && e.stopD === stopD)) return;
    const entry = { stopD, t, ti };
    this.throats[ti] = entry;
    this.gaps.push({ d0: t.mergeStart, d1: t.exitEnd, stopD });
    this._writeThroat(entry, style);
    // zaten çizilmiş chunk'ları dış şeritsiz yeniden yaz
    for (let slot = 0; slot < CHUNK_SLOTS; slot++) {
      const r = this.slotRange[slot];
      if (r && this.slotStyles[slot] && r.end > t.mergeStart && r.start < t.exitEnd) this.populateChunk(slot, r.start, r.end, this.slotStyles[slot], false);
    }
  }

  _writeThroat(entry, style) {
    const { t, ti } = entry;
    const legs = [
      [laneX(0), laneX(1), t.mergeStart, t.mergeEnd],
      [laneX(2), laneX(1), t.mergeStart, t.mergeEnd],
      [laneX(1), laneX(0), t.exitStart, t.exitEnd],
      [laneX(1), laneX(2), t.exitStart, t.exitEnd],
    ];
    for (let k = 0; k < legs.length; k++) {
      const [x0, x1, dStart, dEnd] = legs[k];
      const L = dEnd - dStart;
      const ci = ti * 4 + k;
      for (let s = 0; s < THROAT_SEGS; s++) {
        const t0 = s / THROAT_SEGS;
        const t1 = (s + 1) / THROAT_SEGS;
        const d0 = dStart + t0 * L;
        const d1 = dStart + t1 * L;
        for (let side = 0; side < 2; side++) {
          const off = side ? GAUGE : -GAUGE;
          const xa = crossoverX(x0, x1, t0) + off;
          const xb = crossoverX(x0, x1, t1) + off;
          const len = Math.hypot(xb - xa, d1 - d0) + 0.03;
          const rot = Math.atan2(xb - xa, -(d1 - d0));
          const idx = (ci * 2 + side) * THROAT_SEGS + s;
          setInst(this.sRails, idx, (xa + xb) / 2, RAIL_Y + 0.01, -(d0 + d1) / 2, rot, 0.12, 0.2, len, style.rail);
          setInst(this.sGlows, idx, (xa + xb) / 2 + (side ? 0.1 : -0.1), RAIL_Y - 0.05, -(d0 + d1) / 2, rot, 0.05, 0.05, len, style.glow, Math.max(0.3, style.glowStrength) * 1.3);
        }
        const tm = (t0 + t1) / 2;
        const slope = (crossoverX(x0, x1, tm + 0.01) - crossoverX(x0, x1, tm - 0.01)) / (0.02 * L);
        setInst(this.sSleepers, ci * THROAT_SEGS + s, crossoverX(x0, x1, tm), 0.06, -(dStart + tm * L), Math.atan(slope), 2.3, 0.14, 0.36, style.sleeper);
      }
    }
    this._flagThroats();
  }

  _flagThroats() {
    for (const m of [this.sRails, this.sGlows, this.sSleepers]) {
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    }
  }

  removeStopThroat(entry) {
    for (let k = 0; k < 4; k++) {
      const ci = entry.ti * 4 + k;
      for (let s = 0; s < THROAT_SEGS; s++) {
        this.sRails.setMatrixAt(ci * 2 * THROAT_SEGS + s, ZERO);
        this.sRails.setMatrixAt((ci * 2 + 1) * THROAT_SEGS + s, ZERO);
        this.sGlows.setMatrixAt(ci * 2 * THROAT_SEGS + s, ZERO);
        this.sGlows.setMatrixAt((ci * 2 + 1) * THROAT_SEGS + s, ZERO);
        this.sSleepers.setMatrixAt(ci * THROAT_SEGS + s, ZERO);
      }
    }
    this.throats[entry.ti] = null;
    this.gaps = this.gaps.filter((g) => g.stopD !== entry.stopD);
    this._flagThroats();
  }

  /** Verilen mesafeden sonraki durakların boğazlarını kaldır (warp/yeniden üretim). Çağıran sonra chunk'ları yeniden üretir. */
  clearStopThroatsAfter(d) {
    for (const e of this.throats) if (e && e.stopD > d) this.removeStopThroat(e);
  }

  clearAllStopThroats() {
    for (const e of this.throats) if (e) this.removeStopThroat(e);
  }

  _flagAll() {
    for (const m of [this.rails, this.glows, this.beds, this.sleepers]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  // ------------------------------------------------------------------ makas bölgeleri
  addZone(zone, style) {
    const zi = this.zoneSlots.indexOf(null);
    if (zi < 0) return;
    const entry = { zone, style, crosses: [], arrows: [], born: this.time, revealed: !zone.hidden, revealTime: zone.hidden ? -1 : this.time, zi };
    this.zoneSlots[zi] = entry;
    for (let lane = 0; lane < LANE_COUNT; lane++) {
      for (const dir of zone.dirs[lane]) {
        const xi = this.xSlots.indexOf(null);
        if (xi < 0) continue;
        const to = targetLane(lane, dir);
        const cross = { xi, lane, to, dir };
        this.xSlots[xi] = entry;
        entry.crosses.push(cross);
        const ai = this._allocArrow();
        if (ai >= 0) entry.arrows.push({ ai, lane, dir });
      }
    }
    zone._track = entry;
    this._writeZone(entry, entry.revealed ? 0.001 : -1);
  }

  _allocArrow() {
    this._arrowUsed ||= new Array(MAX_ARROWS).fill(false);
    const i = this._arrowUsed.indexOf(false);
    if (i >= 0) this._arrowUsed[i] = true;
    return i;
  }

  /** Bölgenin çapraz raylarını yaz. rise: 0..1 (yükselme animasyonu), -1 gizli */
  _writeZone(entry, rise) {
    const z = entry.zone;
    const L = GAME.crossoverLength;
    const yOff = rise < 0 ? -50 : -2.5 * (1 - easeOut(rise));
    const style = entry.style;
    for (const c of entry.crosses) {
      const x0 = laneX(c.lane);
      const x1 = laneX(c.to);
      for (let s = 0; s < SEGMENTS; s++) {
        const t0 = s / SEGMENTS;
        const t1 = (s + 1) / SEGMENTS;
        const d0 = z.d + t0 * L;
        const d1 = z.d + t1 * L;
        for (let side = 0; side < 2; side++) {
          const off = side ? GAUGE : -GAUGE;
          const xa = crossoverX(x0, x1, t0) + off;
          const xb = crossoverX(x0, x1, t1) + off;
          const dx = xb - xa;
          const dd = d1 - d0;
          const len = Math.hypot(dx, dd) + 0.03;
          const rot = Math.atan2(dx, -dd);
          const idx = (c.xi * 2 + side) * SEGMENTS + s;
          if (rise < 0) {
            this.xRails.setMatrixAt(idx, ZERO);
            this.xGlows.setMatrixAt(idx, ZERO);
          } else {
            setInst(this.xRails, idx, (xa + xb) / 2, RAIL_Y + 0.01 + yOff, -(d0 + d1) / 2, rot, 0.12, 0.2, len, style.rail);
            setInst(this.xGlows, idx, (xa + xb) / 2 + (side ? 0.1 : -0.1), RAIL_Y - 0.05 + yOff, -(d0 + d1) / 2, rot, 0.05, 0.05, len, style.glow, Math.max(0.3, style.glowStrength) * 1.3);
          }
        }
        const sIdx = c.xi * SEGMENTS + s;
        if (rise < 0 || s % 2) this.xSleepers.setMatrixAt(sIdx, ZERO);
        else {
          const tm = (t0 + t1) / 2;
          const xm = crossoverX(x0, x1, tm);
          const dm = z.d + tm * L;
          const slope = (crossoverX(x0, x1, tm + 0.01) - crossoverX(x0, x1, tm - 0.01)) / (0.02 * L);
          setInst(this.xSleepers, sIdx, xm, 0.06 + yOff, -dm, Math.atan(slope), 2.3, 0.14, 0.36, style.sleeper);
        }
      }
    }
    for (const m of [this.xRails, this.xGlows, this.xSleepers]) {
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    }
    // sinyal direği (sağ taraf)
    setInst(this.posts, entry.zi, laneX(2) + 3.2, yOff, -(z.d - 18), 0, 1, 1, 1);
    this.posts.instanceMatrix.needsUpdate = true;
  }

  removeZone(entry) {
    for (const c of entry.crosses) {
      this.xSlots[c.xi] = null;
      for (let s = 0; s < SEGMENTS; s++) {
        this.xRails.setMatrixAt(c.xi * 2 * SEGMENTS + s, ZERO);
        this.xRails.setMatrixAt((c.xi * 2 + 1) * SEGMENTS + s, ZERO);
        this.xGlows.setMatrixAt(c.xi * 2 * SEGMENTS + s, ZERO);
        this.xGlows.setMatrixAt((c.xi * 2 + 1) * SEGMENTS + s, ZERO);
        this.xSleepers.setMatrixAt(c.xi * SEGMENTS + s, ZERO);
      }
    }
    for (const a of entry.arrows) {
      this.arrows.setMatrixAt(a.ai, ZERO);
      this._arrowUsed[a.ai] = false;
    }
    this.posts.setMatrixAt(entry.zi, ZERO);
    this.lamps.setMatrixAt(entry.zi, ZERO);
    this.zoneSlots[entry.zi] = null;
    for (const m of [this.xRails, this.xGlows, this.xSleepers, this.arrows, this.posts, this.lamps]) m.instanceMatrix.needsUpdate = true;
  }

  clearZonesAfter(d) {
    for (const e of this.zoneSlots) if (e && e.zone.d >= d) this.removeZone(e);
  }

  clearAllZones() {
    for (const e of this.zoneSlots) if (e) this.removeZone(e);
  }

  /**
   * Her kare: yükselme animasyonları, gizli makasların açığa çıkması, ok durumları, temizlik.
   * @param {number} trainD
   * @param {number} now oyun zamanı (titrek makas fazı için)
   * @param {object} path TrainPath
   * @param {object} switches SwitchSystem
   */
  /** Uzak raylar: d = from'dan from + FAR_LEN'e kadar tüm şeritler; traversler seyrek */
  _layFar(from) {
    const st = this.farStyle;
    if (!st) return;
    this.farFrom = from;
    const zc = -(from + FAR_LEN / 2);
    const n = Math.ceil(FAR_LEN / FAR_SLEEPER);
    for (let lane = 0; lane < LANE_COUNT; lane++) {
      const x = laneX(lane);
      setInst(this.farRails, lane * 2, x - GAUGE, RAIL_Y, zc, 0, 0.12, 0.2, FAR_LEN, st.rail);
      setInst(this.farRails, lane * 2 + 1, x + GAUGE, RAIL_Y, zc, 0, 0.12, 0.2, FAR_LEN, st.rail);
      const gs = Math.max(0.05, st.glowStrength);
      setInst(this.farGlows, lane * 2, x - GAUGE - 0.1, RAIL_Y - 0.06, zc, 0, 0.05, 0.05, FAR_LEN, st.glow, gs);
      setInst(this.farGlows, lane * 2 + 1, x + GAUGE + 0.1, RAIL_Y - 0.06, zc, 0, 0.05, 0.05, FAR_LEN, st.glow, gs);
      setInst(this.farBeds, lane, x, -0.12, zc, 0, 2.9, 0.2, FAR_LEN, st.bed);
      for (let i = 0; i < n; i++) setInst(this.farSleepers, lane * n + i, x, 0.04, -(from + i * FAR_SLEEPER + FAR_SLEEPER / 2), 0, 2.3, 0.14, 0.38, st.sleeper);
    }
    for (const m of [this.farRails, this.farGlows, this.farBeds, this.farSleepers]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  /**
   * Yakın traversler: kameranın ±NEAR_HALF m çevresindeki örnekler ayrıntılı kümeye kopyalanır, sade kümelerde aynı
   * pencere gölgelendiricide gizlenir. Pencere sınırları float32'ye yuvarlanır: CPU ve GPU aynı karşılaştırmayı yapar.
   */
  _updateNear(camera) {
    if (!camera) return;
    this.group.worldToLocal(camera.getWorldPosition(_v));
    const lo = Math.fround(_v.z - NEAR_HALF);
    const hi = Math.fround(_v.z + NEAR_HALF);
    this.lodWin.lo.value = lo;
    this.lodWin.hi.value = hi;
    const dst = this.nearSleepers;
    const dm = dst.instanceMatrix.array;
    const dc = dst.instanceColor.array;
    let k = 0;
    for (const src of [this.sleepers, this.xSleepers, this.sSleepers]) {
      trimCount(src);
      const e = src.instanceMatrix.array;
      const c = src.instanceColor.array;
      for (let i = 0; i < src.count && k < NEAR_MAX; i++) {
        const o = i * 16;
        const z = e[o + 14];
        if (z <= lo || z >= hi || isEmpty(e, o)) continue;
        dm.set(e.subarray(o, o + 16), k * 16);
        dc.set(c.subarray(i * 3, i * 3 + 3), k * 3);
        k++;
      }
    }
    dst.count = k;
    dst.instanceMatrix.needsUpdate = true;
    dst.instanceColor.needsUpdate = true;
  }

  update(dt, trainD, now, path, switches, camera) {
    this.time += dt;
    for (const e of this.throats) if (e && e.t.exitEnd < trainD - 400) this.removeStopThroat(e); // geride kalan boğaz
    const farFrom = (Math.floor(trainD / CHUNK_LENGTH) + CHUNKS_AHEAD + 1) * CHUNK_LENGTH;
    if (farFrom !== this.farFrom) this._layFar(farFrom);
    const pulse = 0.6 + 0.4 * Math.sin(this.time * 10);
    let arrowsDirty = false;
    for (const e of this.zoneSlots) {
      if (!e) continue;
      const z = e.zone;
      if (z.d + GAME.crossoverLength < trainD - 25) {
        this.removeZone(e);
        continue;
      }
      // Gizli makas: yaklaşınca belir
      if (!e.revealed && z.d - trainD < GAME.hiddenRevealDistance) {
        e.revealed = true;
        e.revealTime = this.time;
      }
      const age = e.revealed ? this.time - e.revealTime : -1;
      if (e.revealed && age < 0.9) this._writeZone(e, Math.min(1, age / 0.7));
      else if (!e.revealed && !e.hiddenWritten) {
        this._writeZone(e, -1);
        e.hiddenWritten = true;
      }

      // Oklar
      const color = SWITCH_COLORS[z.type] || SWITCH_COLORS.double;
      _c.set(color);
      const lane = path.laneAt(z.d);
      const blade = z.type === 'flicker' ? switches.flickerBlade(z, now) : null;
      for (const a of e.arrows) {
        let b = 0.35;
        const fromCurrent = a.lane === lane;
        if (!fromCurrent) b = 0.1;
        if (z.windowOpen && fromCurrent) b = 0.75;
        if (z.decision && fromCurrent) b = z.decision === a.dir ? (z.locked ? 2.6 : 1.6 * pulse + 0.4) : 0.08;
        if (blade && fromCurrent && !z.locked) b *= blade === a.dir ? 1.6 : 0.3;
        if (z.type === 'delayed' && z.decision === a.dir && fromCurrent) b *= 0.4 + Math.min(1, (now - z.throwStart) / GAME.delayedThrowTime) * 0.8;
        if (z.resolved) b *= 0.25;
        if (!e.revealed) {
          // gizli makas: yalnızca ileride parlayan zemin işaretleri
          const mx = laneX(a.lane);
          setInst(this.arrows, a.ai, mx, RAIL_Y + 0.15, -(z.d - 22), 0, 0.9, 1, 0.9, _c.setRGB(1, 1, 1), 0.8 * pulse);
        } else {
          const rot = a.dir === 'L' ? 0.62 : -0.62;
          setInst(this.arrows, a.ai, laneX(a.lane) + (a.dir === 'L' ? -0.6 : 0.6), RAIL_Y + 0.16, -(z.d - 4), rot, 1, 1, 1.25, _c.set(color), b);
        }
        arrowsDirty = true;
      }
      // Sinyal lambası: pencere açıkken parlak, kararda yeşil/kilit
      let lamp = z.windowOpen ? 2.2 : 0.6;
      if (z.decision) lamp = 3;
      if (z.resolved) lamp = 0.3;
      _c.set(color);
      if (z.type === 'flicker' && !z.locked) lamp *= pulse;
      setInst(this.lamps, e.zi, laneX(2) + 3.2, 3.4, -(z.d - 18), 0, 1, 1, 1, _c, lamp);
    }
    if (arrowsDirty) {
      this.arrows.instanceMatrix.needsUpdate = true;
      this.arrows.instanceColor.needsUpdate = true;
    }
    this.lamps.instanceMatrix.needsUpdate = true;
    this.lamps.instanceColor.needsUpdate = true;
    this._updateNear(camera); // en sonda: bu karede yazılan makas/boğaz traversleri de pencereye girer
  }
}

function easeOut(t) {
  return 1 - (1 - t) * (1 - t) * (1 - t);
}
