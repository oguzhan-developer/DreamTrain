// Peron zıplatıcısı: iki peronda, gişe ile büfe arasında karşılıklı yaylı platform. Oyuncu üstüne çıkıp karşı perona
// bakarak Boşluk'a basınca trenin üstünden karşı perona sıçrar.
// Peron çatısı (alt yüzü ≈4,5 m, saçak x ≈ 1,9) trenin tavanının (≈5,05 m) üstünü kapattığı için görünür bir yay trenin
// üstünden geçemez: oyuncu saçağın altında yükselir, kamera tren hizasına girince (|x| < coverFull) ekran tamamen
// "rüya parıltısıyla" beyazlar, karşı tarafta inişe geçerken açılır. Işınlanır gibi bir sıçrayış.
// Mantık saf ve test edilir (padSpots, canJump, hopPose, hopCover, landingSpot); görsel createJumpPads ile durak başına kurulur.
import * as THREE from 'three';
import { inside } from '../interior/PlatformWalk.js';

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
  peak: 1.6, // göz tepe yükselmesi (m): görünürken saçağın altında kalır
  rush: 0.95, // yatay ilerleme biçimi: uçlarda yavaş (önce yükselir), ortada hızlı (trenin üstü parıltıda geçer)
  fov: 9, // havada görüş açısı artışı (derece)
  coverIn: 2.8, // kamera |x| bundan küçükse parıltı başlar
  coverFull: 2.2, // bundan küçükse ekran tamamen beyaz (vagon dış yanı ≈1,75, saçak 1,9)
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

/**
 * Zıplama yapılabilir mi? busy: geçiş, oturma, diyalog, teleskop, bekleme süresi, durak durmuyor vb. herhangi biri.
 * @returns {{from:object, to:object}|null}
 */
export function canJump({ pads, pos, yaw, busy = false }) {
  if (busy || !pos) return null;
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

/** Parıltı örtüsü (0..1): kameranın durak yerel x'ine göre; trenin ve saçağın hizasında tamamen beyaz */
export function hopCover(x) {
  const c = Math.max(0, Math.min(1, (JUMP.coverIn - Math.abs(x)) / (JUMP.coverIn - JUMP.coverFull)));
  return c * c * (3 - 2 * c);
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
let _geo = null;
let _mats = null;

function geos() {
  if (_geo) return _geo;
  const r = JUMP.r;
  const sh = (g) => {
    g.userData.shared = true; // durak silinirken atılmaz (tüm duraklar paylaşır)
    return g;
  };
  // ok: rayların yönünü (+x) gösteren yere yatık "›" işareti
  const chev = new THREE.Shape();
  chev.moveTo(-0.07, -0.15);
  chev.lineTo(0.03, -0.15);
  chev.lineTo(0.13, 0);
  chev.lineTo(0.03, 0.15);
  chev.lineTo(-0.07, 0.15);
  chev.lineTo(0.03, 0);
  chev.closePath();
  const beamH = 1.2; // göz hizasının (1,65) altında: üstünde dururken oyuncu sütunun içinden bakmaz
  _geo = {
    base: sh(new THREE.CylinderGeometry(r + 0.1, r + 0.14, 0.05, 40)),
    rim: sh(new THREE.TorusGeometry(r + 0.07, 0.035, 8, 48).rotateX(Math.PI / 2)),
    plate: sh(new THREE.CircleGeometry(r + 0.04, 40).rotateX(-Math.PI / 2)),
    ring: sh(new THREE.RingGeometry(r * 0.78, r * 0.95, 48).rotateX(-Math.PI / 2)),
    core: sh(new THREE.CircleGeometry(r * 0.66, 40).rotateX(-Math.PI / 2)),
    chev: sh(new THREE.ShapeGeometry(chev).rotateX(-Math.PI / 2)),
    beam: sh(new THREE.CylinderGeometry(r * 0.9, r * 0.95, beamH, 32, 1, true).translate(0, beamH / 2, 0)),
    bolt: sh(new THREE.SphereGeometry(0.03, 8, 6)),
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

const glow = (color, opacity, map = null) => {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, map });
  return m;
};

/**
 * Durağa iki zıplatıcı ekler.
 * @param {{parent:THREE.Object3D, px:number, H:number}} o parent: durağın süsleme grubu (uzaktayken gizlenir)
 * @returns {{ pads:Array, tick(dt:number, hot:number):void, flare(side:number):void }}
 */
export function createJumpPads({ parent, px, H }) {
  const G = geos();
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
    add(G.base, M.base, 0.025);
    add(G.rim, M.rim, 0.055);
    add(G.plate, M.plate, 0.052);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const b = add(G.bolt, M.rim, 0.058);
      b.position.x = Math.cos(a) * (JUMP.r + 0.07);
      b.position.z = Math.sin(a) * (JUMP.r + 0.07);
    }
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
    return { ...s, grp, core, ring, chevs, beam, t: Math.random() * 6, flare: 0, heat: 0 };
  });

  return {
    pads,
    /** hot: oyuncunun üstünde durup karşıya baktığı zıplatıcının tarafı (yoksa 0) */
    tick(dt, hot = 0) {
      for (const p of pads) {
        const want = p.side === hot ? 1 : 0;
        p.heat += (want - p.heat) * Math.min(1, dt * 6);
        p.flare = Math.max(0, p.flare - dt * 1.8);
        p.t += dt * (1 + p.heat * 1.6);
        const pulse = 0.5 + 0.5 * Math.sin(p.t * 2.4);
        const h = p.heat;
        const f = p.flare;
        p.ring.material.opacity = Math.min(1, 0.35 + 0.25 * pulse + h * 0.35 + f * 0.6);
        p.ring.scale.setScalar(1 + 0.04 * pulse + f * 0.35);
        p.core.material.opacity = Math.min(1, 0.15 + 0.12 * pulse + h * 0.25 + f * 0.6);
        p.chevs.forEach((c, i) => {
          const w = Math.max(0, Math.sin(p.t * 3.2 - i * 1.1)); // ışık oklar boyunca raylara doğru akar
          c.material.opacity = Math.min(1, 0.25 + w * (0.45 + h * 0.3) + f * 0.5);
        });
        p.beam.material.opacity = Math.min(0.9, 0.08 + 0.05 * pulse + h * 0.22 + f * 0.6);
        p.beam.scale.set(1, 1 + f * 0.25, 1);
      }
    },
    /** Kalkış/inişte zıplatıcı parlar */
    flare(side) {
      const p = pads.find((x) => x.side === side);
      if (p) p.flare = 1;
    },
  };
}
