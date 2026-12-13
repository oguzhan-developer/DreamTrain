// Peron zıplatıcısı: iki peronda, gişe ile büfe arasında karşılıklı yaylı platform. Oyuncu üstüne çıkıp karşı perona
// bakarak Boşluk'a basınca rayların üstünden yay çizerek karşı perona sıçrar.
// Peron çatısı (alt yüzü ≈4,5 m) trenin tavanından (≈5,05 m) alçakta ve trenin üstüne uzanır: trenin üstünden görünür bir yay
// çizilemez. Bu yüzden tren zıplatıcıların hizasını kapatıyorsa (uzun tren) zıplanmaz; zıplatıcılar kırmızıya döner, basınca
// kırmızı sarsılır (yazı yok: durumu zıplatıcının kendisi anlatır). Hiza boşken yay saçağın altında kalır, ekran hiç örtülmez.
// Mantık saf ve test edilir (padSpots, canJump, hopPose, trainSpan, trainBlocks, landingSpot); görsel createJumpPads ile kurulur.
import * as THREE from 'three';
import { inside } from '../interior/PlatformWalk.js';
import { modelGeometries } from '../core/AssetManager.js';

export const JUMP = {
  z: 6, // durak yerel z: gişe (−5,65) ile büfe (13,4–22,6) arasında; lamba (z 0 / 8) ve kolon-konsol (z 4 / 12) hizasından 2 m uzak
  dx: 1.65, // peron kenarından (platformX) içeri: merkez x = ±(platformX + dx) ≈ ±3,8
  r: 0.55, // zıplatıcı yarıçapı: oyuncu merkezi bu daire içindeyken tetiklenir
  keep: 0.35, // bekleyen yolcular ve peron sakinleri zıplatıcının bu kadar dışında durur (üstünden yürüyüp geçebilirler)
  look: 0.6, // karşı perona bakış eşiği (peron ↔ tren kapı ipucuyla aynı)
  dur: 1.1, // toplam süre (sn)
  crouch: 0.11, // çömelme: sürenin bu oranı
  land: 0.86, // havada kalışın bittiği oran; sonrası iniş yaylanması
  dip: 0.16, // çömelme derinliği (m)
  bounce: 0.12, // inişte göz bu kadar iner, geri çıkar (m)
  peak: 1.6, // göz tepe yükselmesi (m): saçak danteli (≈4,46) ve çatının altında kalır
  rush: 0.35, // yatay ilerleme biçimi: uçlarda biraz yavaş, ortada biraz hızlı (doğal sıçrayış)
  fov: 9, // havada görüş açısı artışı (derece)
  trainPad: 0.35, // tren zıplatıcı hizasının (z ± r) bu kadar yakınına uzanıyorsa yol kapalı
  cool: 0.6, // inişten sonra yeni zıplama için bekleme (sn)
};

/** İki zıplatıcının yeri (durak yerel uzayı): aynı z, karşılıklı x */
export function padSpots(platformX) {
  return [-1, 1].map((side) => ({ side, x: side * (platformX + JUMP.dx), z: JUMP.z, r: JUMP.r }));
}

/** pos zıplatıcılardan birinin üstündeyse o zıplatıcı, değilse null */
export function padAt(pads, pos) {
  for (const p of pads) if (Math.hypot(pos.x - p.x, pos.z - p.z) <= p.r) return p;
  return null;
}

/** Bakış (yaw) karşı perona, yani rayların tarafına dönük mü? side: oyuncunun peron tarafı */
export function looksAcross(yaw, side) {
  return -Math.sin(yaw) * -side >= JUMP.look;
}

/** Trenin durak yerel z aralığı: ön (u = 0) ve arka (u = uzunluk). trainD: trenin katettiği yol, groupZ: durak grubunun z'si */
export function trainSpan(trainD, groupZ, len) {
  const z0 = -trainD - groupZ;
  return { z0, z1: z0 + len };
}

/** Tren zıplatıcıların hizasını (aralarındaki rayı) kapatıyor mu? Kapatıyorsa karşı zıplatıcı görünmez, zıplanmaz */
export function trainBlocks(span, z = JUMP.z) {
  const m = JUMP.r + JUMP.trainPad;
  return !!span && span.z1 > z - m && span.z0 < z + m;
}

/**
 * Zıplama yapılabilir mi? busy: geçiş, oturma, diyalog, teleskop, bekleme süresi, durak durmuyor vb. herhangi biri.
 * blocked: tren aradaki rayı kapatıyor.
 * @returns {{from:object, to:object}|null}
 */
export function canJump({ pads, pos, yaw, busy = false, blocked = false }) {
  if (busy || blocked || !pos) return null;
  const from = padAt(pads, pos);
  if (!from || !looksAcross(yaw, from.side)) return null;
  const to = pads.find((p) => p.side === -from.side);
  return to ? { from, to } : null;
}

const hitsBox = (list, x, z, radius) => list.some((b) => x > b.x0 - radius && x < b.x1 + radius && z > b.z0 - radius && z < b.z1 + radius);

/** İniş noktası: zıplatıcının ortası; orada biri duruyorsa (dyn: yolcu kutuları) en yakın boş, yürünebilir nokta */
export function landingSpot(area, pad, dyn = [], radius = 0.28) {
  const ok = (x, z) => (!area || inside(area, x, z, radius)) && !hitsBox(dyn, x, z, radius);
  if (ok(pad.x, pad.z)) return { x: pad.x, z: pad.z };
  for (const d of [0.35, 0.7, 1.05, 1.4]) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const x = pad.x + Math.cos(a) * d;
      const z = pad.z + Math.sin(a) * d;
      if (ok(x, z)) return { x, z };
    }
  }
  return { x: pad.x, z: pad.z }; // her yer dolu: ortaya iner (yolcunun içinden kendi kendine çıkabilir, bkz. moveOnPlatform)
}

/**
 * Zıplamanın k anındaki (0..1, toplam sürenin oranı) duruşu.
 * s: başlangıçtan hedefe yatay ilerleme (0..1, tekdüze artar); dy: göz yüksekliğine ek (m); fov: görüş açısı artışı.
 */
export function hopPose(k) {
  const J = JUMP;
  k = Math.max(0, Math.min(1, k));
  if (k < J.crouch) return { s: 0, dy: -J.dip * Math.sin((k / J.crouch) * (Math.PI / 2)), fov: 0, air: false };
  if (k < J.land) {
    const q = (k - J.crouch) / (J.land - J.crouch);
    const s = q - (J.rush * Math.sin(2 * Math.PI * q)) / (2 * Math.PI);
    return { s, dy: J.peak * Math.sin(Math.PI * q) - J.dip * (1 - q) ** 3, fov: J.fov * Math.sin(Math.PI * q), air: true };
  }
  const r = (k - J.land) / (1 - J.land);
  return { s: 1, dy: -J.bounce * Math.sin(Math.PI * r), fov: 0, air: false };
}

/** Kuyruk planı için "durma" kutuları (zıplatıcı + pay); planQueues blockers'ına verilir */
export function noStandBoxes(platformX) {
  const e = JUMP.r + JUMP.keep;
  return padSpots(platformX).map((p) => ({ x0: p.x - e, x1: p.x + e, z0: p.z - e, z1: p.z + e }));
}

/** Peron sakinlerinin ve bekleyenlerin durmayacağı daireler: [{ x, z, r }] */
export function noStandSpots(platformX) {
  return padSpots(platformX).map((p) => ({ x: p.x, z: p.z, r: p.r + JUMP.keep }));
}

/** (x, z) bir zıplatıcının "durma" dairesinde mi? */
export function onPad(platformX, x, z, extra = JUMP.keep) {
  return padSpots(platformX).some((p) => Math.hypot(x - p.x, z - p.z) < p.r + extra);
}

/** pos zıplatıcı dairesindeyse z boyunca dışarı iter (yerinde değiştirir) */
export function nudgeOffPad(platformX, pos, extra = JUMP.keep) {
  for (const p of padSpots(platformX)) {
    const lim = p.r + extra;
    const dx = pos.x - p.x;
    if (Math.abs(dx) >= lim) continue;
    const need = Math.sqrt(lim * lim - dx * dx) + 0.05;
    if (Math.abs(pos.z - p.z) < need) pos.z = p.z + (pos.z >= p.z ? 1 : -1) * need;
  }
  return pos;
}

// ---------------------------------------------------------------- görsel
let _geo; // undefined: henüz kurulmadı, null: model yok
const BEAM_H = 1.2; // göz hizasının (1,65) altında: üstünde dururken oyuncu sütunun içinden bakmaz
let _mats = null;

/**
 * Zıplatıcı geometrisi (Blender: ziplatici_govde = base/rim/plate yuvaları, ziplatici_isik = ring/core/chev/beam yuvaları;
 * orijin pedin merkezi, y = 0 peron yüzeyi, ok +x'e bakar, ışın tabandan 1,2 m yükselir). Model yoksa null.
 */
function geos() {
  if (_geo !== undefined) return _geo;
  const body = modelGeometries('ziplatici_govde');
  const light = modelGeometries('ziplatici_isik');
  if (!body || !light) return (_geo = null);
  const sh = (g) => {
    g.userData.shared = true; // durak silinirken atılmaz (tüm duraklar paylaşır)
    return g;
  };
  // ışın dokusu dikey gradyan: v = yükseklik / 1,2 (tabanda 0, tepede 1)
  const bp = light.beam.attributes.position;
  const uv = new Float32Array(bp.count * 2);
  for (let i = 0; i < bp.count; i++) {
    uv[i * 2] = Math.atan2(bp.getZ(i), bp.getX(i)) / (Math.PI * 2) + 0.5;
    uv[i * 2 + 1] = bp.getY(i) / BEAM_H;
  }
  light.beam.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  _geo = {
    base: sh(body.base),
    rim: sh(body.rim),
    plate: sh(body.plate),
    ring: sh(light.ring),
    core: sh(light.core),
    chev: sh(light.chev),
    beam: sh(light.beam),
  };
  return _geo;
}

function beamTexture() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 64, 0, 0);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 4, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function sharedMats() {
  if (_mats) return _mats;
  _mats = {
    base: new THREE.MeshStandardMaterial({ color: 0x2e3440, roughness: 0.6, metalness: 0.4 }),
    rim: new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 0.8 }),
    plate: new THREE.MeshStandardMaterial({ color: 0x1f2b66, roughness: 0.45, metalness: 0.2, emissive: 0x16205a, emissiveIntensity: 0.6 }),
    beamMap: beamTexture(),
  };
  return _mats;
}

// yol kapalı (tren aradaki rayı kapatıyor): zıplatıcının ışıkları bu renklere döner
const RED = { ring: new THREE.Color(0xff5a4a), core: new THREE.Color(0xff3a30), chev: new THREE.Color(0xff6a50), beam: new THREE.Color(0xff6a5a) };

const EMPTY_GEO = new THREE.BufferGeometry();
EMPTY_GEO.userData.shared = true;
const EMPTY_GEOS = { base: EMPTY_GEO, rim: EMPTY_GEO, plate: EMPTY_GEO, ring: EMPTY_GEO, core: EMPTY_GEO, chev: EMPTY_GEO, beam: EMPTY_GEO };

const glow = (color, opacity, map = null) => {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, map });
  return m;
};

/**
 * Durağa iki zıplatıcı ekler.
 * @param {{parent:THREE.Object3D, px:number, H:number}} o parent: durağın süsleme grubu (uzaktayken gizlenir)
 * @returns {{ pads:Array, tick(dt:number, hot:number, blocked:boolean):void, flare(side:number):void, deny(side:number):void }}
 */
export function createJumpPads({ parent, px, H }) {
  const G = geos() || EMPTY_GEOS; // model yoksa pedler görünmez ama mantık çalışır
  const M = sharedMats();
  const pads = padSpots(px).map((s) => {
    const grp = new THREE.Group();
    grp.position.set(s.x, H, s.z);
    grp.rotation.y = s.side > 0 ? Math.PI : 0; // oklar raylara (karşı perona) bakar
    const add = (geo, mat, y = 0, own = false) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.y = y;
      if (own) m.userData.own = true; // durağa özel malzeme: durak silinirken atılır
      grp.add(m);
      return m;
    };
    add(G.base, M.base);
    add(G.rim, M.rim);
    add(G.plate, M.plate);
    const core = add(G.core, glow(0x6fa8ff, 0.25), 0.056, true);
    const ring = add(G.ring, glow(0x9fe0ff, 0.5), 0.058, true);
    const chevs = [-0.17, 0, 0.17].map((x) => {
      const c = add(G.chev, glow(0xffd36b, 0.5), 0.062, true);
      c.position.x = x;
      return c;
    });
    const beam = add(G.beam, glow(0x9fd8ff, 0.12, M.beamMap), 0.06, true);
    beam.renderOrder = 2;
    parent.add(grp);
    const base = { ring: ring.material.color.clone(), core: core.material.color.clone(), chev: chevs[0].material.color.clone(), beam: beam.material.color.clone() };
    return { ...s, grp, core, ring, chevs, beam, base, t: Math.random() * 6, flare: 0, heat: 0, block: 0, deny: 0 };
  });

  return {
    pads,
    /**
     * hot: oyuncunun üstünde durup karşıya baktığı zıplatıcının tarafı (yoksa 0).
     * blocked: tren aradaki rayı kapatıyor: ışıklar kırmızıya döner, oklar akmaz, halka uyarı gibi atar.
     */
    tick(dt, hot = 0, blocked = false) {
      for (const p of pads) {
        p.heat += ((p.side === hot ? 1 : 0) - p.heat) * Math.min(1, dt * 6);
        p.block += ((blocked ? 1 : 0) - p.block) * Math.min(1, dt * 4);
        p.flare = Math.max(0, p.flare - dt * 1.8);
        p.deny = Math.max(0, p.deny - dt * 2.2);
        p.t += dt * (1 + p.heat * 1.6);
        const b = p.block;
        const pulse = 0.5 + 0.5 * Math.sin(p.t * (2.4 + b * 1.8));
        const h = p.heat * (1 - b);
        const f = p.flare;
        const d = p.deny;
        p.ring.material.color.copy(p.base.ring).lerp(RED.ring, b);
        p.core.material.color.copy(p.base.core).lerp(RED.core, b);
        p.beam.material.color.copy(p.base.beam).lerp(RED.beam, b);
        p.ring.material.opacity = Math.min(1, 0.35 + 0.25 * pulse + h * 0.35 + b * 0.15 + f * 0.6 + d * 0.5);
        p.ring.scale.set(1 + 0.04 * pulse + f * 0.35 + d * 0.12, 1, 1 + 0.04 * pulse + f * 0.35 + d * 0.12);
        p.core.material.opacity = Math.min(1, 0.15 + 0.12 * pulse + h * 0.25 + b * 0.1 + f * 0.6 + d * 0.5);
        p.chevs.forEach((c, i) => {
          c.material.color.copy(p.base.chev).lerp(RED.chev, b);
          const w = Math.max(0, Math.sin(p.t * 3.2 - i * 1.1)) * (1 - b); // ışık oklar boyunca raylara doğru akar (yol kapalıyken durur)
          c.material.opacity = Math.min(1, 0.25 + w * (0.45 + h * 0.3) + b * 0.15 + f * 0.5 + d * 0.4);
        });
        p.beam.material.opacity = Math.min(0.9, 0.08 + 0.05 * pulse + h * 0.22 + f * 0.6 + d * 0.3);
        p.beam.scale.set(1, 1 + f * 0.25, 1);
        p.grp.position.z = p.z + Math.sin(d * 38) * 0.05 * d; // "olmaz" sarsılması: yana sallanıp durulur
      }
    },
    /** Yol kapalıyken Boşluk'a basıldı: zıplatıcı kırmızı parlayıp sarsılır */
    deny(side) {
      const p = pads.find((x) => x.side === side);
      if (p) p.deny = 1;
    },
    /** Kalkış/inişte zıplatıcı parlar */
    flare(side) {
      const p = pads.find((x) => x.side === side);
      if (p) p.flare = 1;
    },
  };
}
