// Yolcu yöneticisi: peron diskleri üzerinde bekleyen yolcular, doğru şeritten geçildiğinde otomatik biner.
// Türler: normal, biyoma özel, altın VIP, nadir fantastik, gizemli, hayalet (düdükle görünür), etkinlik.
import * as THREE from 'three';
import { laneX, GAME } from '../config/gameConfig.js';
import { kit } from '../biomes/kit.js';
import { biomePassengers } from '../biomes/index.js';

const { part, PRIM } = kit;

export const PASSENGER_INFO = {
  normal: { name: 'Rüya Yolcusu', color: 0xffffff },
  biome: { name: 'Yerel Yolcu', color: 0x9fe8ff },
  vip: { name: 'Altın VIP', color: 0xffd36b },
  rare: { name: 'Nadir Yolcu', color: 0xff8ad8 },
  mystery: { name: 'Gizemli Yolcu', color: 0xb49bff },
  ghost: { name: 'Hayalet Yolcu', color: 0x9affd8 },
};

const GENERIC_LOOKS = [
  { id: 'traveler', name: 'Rüya Yolcusu', build: (k) => k.mesh([...k.personParts({ body: 0x4a7ad8, legs: 0x2a2a3a }), part(PRIM.box, 0x8a5a3a, { p: [0.45, 0.55, 0], s: [0.25, 0.45, 0.6] }), part(PRIM.cyl, 0x2a2a3a, { p: [0, 1.88, 0], s: [0.5, 0.08, 0.5] }), part(PRIM.cyl, 0x2a2a3a, { p: [0, 2.0, 0], s: [0.32, 0.25, 0.32] })]) },
  { id: 'dreamer', name: 'Uykucu', build: (k) => k.mesh([...k.personParts({ body: 0xd88aff, legs: 0xd88aff }), part(PRIM.cone, 0x9a5ad8, { p: [0, 1.95, 0], r: [0, 0, -0.3], s: [0.4, 0.55, 0.4] }), part(PRIM.box, 0xffffff, { p: [0, 1.2, 0.3], s: [0.6, 0.4, 0.15] })]) },
  { id: 'reader', name: 'Kitap Kurdu', build: (k) => k.mesh([...k.personParts({ body: 0x4aa86a, legs: 0x3a3a2a }), part(PRIM.box, 0xc84a3a, { p: [0, 1.15, 0.35], r: [0.4, 0, 0], s: [0.55, 0.4, 0.08] }), part(PRIM.torus, 0x1a1a1a, { p: [0, 1.6, 0.2], s: [0.35, 0.18, 0.2] })]) },
  { id: 'wanderer', name: 'Gezgin', build: (k) => k.mesh([...k.personParts({ body: 0xe8a04a, legs: 0x4a3a2a }), part(PRIM.box, 0x6a4a2a, { p: [0, 1.15, -0.32], s: [0.6, 0.7, 0.3] }), part(PRIM.cone, 0xd8b070, { p: [0, 1.9, 0], s: [0.9, 0.3, 0.9] })]) },
];

const RARE_LOOKS = [
  {
    id: 'starCat',
    name: 'Yıldız Kedisi',
    build: (k) => {
      const g = new THREE.Group();
      g.add(k.mesh([part(PRIM.sphere, 0x2a1a4a, { p: [0, 0.7, 0], s: [1.0, 0.8, 1.3] }), part(PRIM.sphere, 0x2a1a4a, { p: [0, 1.4, 0.4], s: 0.75 }), part(PRIM.cone, 0x2a1a4a, { p: [-0.22, 1.85, 0.4], s: [0.2, 0.35, 0.2] }), part(PRIM.cone, 0x2a1a4a, { p: [0.22, 1.85, 0.4], s: [0.2, 0.35, 0.2] }), part(PRIM.capsule, 0x2a1a4a, { p: [0, 1.1, -0.7], r: [0.8, 0, 0], s: [0.12, 0.6, 0.12] })]));
      g.add(k.glowMesh([part(PRIM.sphere, 0xfff2a0, { p: [-0.16, 1.48, 0.72], s: 0.12 }), part(PRIM.sphere, 0xfff2a0, { p: [0.16, 1.48, 0.72], s: 0.12 }), ...Array.from({ length: 6 }, (_, i) => part(PRIM.octa, 0xffe8a0, { p: [Math.cos(i) * 0.5, 0.6 + (i % 3) * 0.3, Math.sin(i) * 0.6], s: 0.1 }))], 3));
      return g;
    },
  },
  {
    id: 'dreamFox',
    name: 'Rüya Tilkisi',
    build: (k) => {
      const g = new THREE.Group();
      g.add(k.mesh([part(PRIM.sphere, 0xff8a4a, { p: [0, 0.75, 0], s: [0.9, 0.8, 1.4] }), part(PRIM.sphere, 0xff8a4a, { p: [0, 1.35, 0.55], s: 0.7 }), part(PRIM.cone, 0xffffff, { p: [0, 1.25, 0.95], r: [Math.PI / 2, 0, 0], s: [0.3, 0.45, 0.3] }), part(PRIM.cone, 0xff8a4a, { p: [-0.22, 1.8, 0.5], s: [0.2, 0.4, 0.15] }), part(PRIM.cone, 0xff8a4a, { p: [0.22, 1.8, 0.5], s: [0.2, 0.4, 0.15] })]));
      g.add(k.glowMesh([part(PRIM.sphere, 0xb8f0ff, { p: [0, 1.0, -1.0], s: [0.5, 0.5, 1.1] })], 2.2));
      return g;
    },
  },
  {
    id: 'moonOwl',
    name: 'Ay Baykuşu',
    build: (k) => {
      const g = new THREE.Group();
      g.add(k.mesh([part(PRIM.sphere, 0xc8c0e8, { p: [0, 1.0, 0], s: [1.1, 1.4, 1.0] }), part(PRIM.cone, 0xa8a0d8, { p: [-0.3, 1.8, 0], s: [0.18, 0.35, 0.18] }), part(PRIM.cone, 0xa8a0d8, { p: [0.3, 1.8, 0], s: [0.18, 0.35, 0.18] }), part(PRIM.cone, 0xffc04a, { p: [0, 1.15, 0.5], r: [Math.PI / 2, 0, 0], s: [0.12, 0.2, 0.12] })]));
      g.add(k.glowMesh([part(PRIM.sphere, 0xffe8a0, { p: [-0.22, 1.35, 0.45], s: 0.26 }), part(PRIM.sphere, 0xffe8a0, { p: [0.22, 1.35, 0.45], s: 0.26 })], 3));
      return g;
    },
  },
];

const MYSTERY_LOOK = {
  id: 'mystery',
  name: 'Gizemli Yolcu',
  build: (k) => {
    const g = new THREE.Group();
    g.add(k.mesh([part(PRIM.cone, 0x2a1a3a, { p: [0, 1.05, 0], s: [1.1, 2.1, 1.0] }), part(PRIM.sphere, 0x2a1a3a, { p: [0, 1.85, 0], s: 0.6 })]));
    const q = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: kit.textTexture('?', { w: 128, h: 128, font: 'bold 110px Nunito, sans-serif', color: '#e8d8ff' }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    q.position.set(0, 2.9, 0);
    g.add(q, k.glowMesh([part(PRIM.sphere, 0xb49bff, { p: [-0.15, 1.85, 0.42], s: 0.1 }), part(PRIM.sphere, 0xb49bff, { p: [0.15, 1.85, 0.42], s: 0.1 })], 4));
    g.userData.billboard = q;
    return g;
  },
};

const GHOST_LOOK = {
  id: 'ghost',
  name: 'Hayalet Yolcu',
  build: (k) => {
    const m = new THREE.Mesh(kit.merge([...k.personParts({ body: 0x9affd8, legs: 0x7affc8, skin: 0xcffff0 }), part(PRIM.cone, 0x9affd8, { p: [0, 0.5, 0], s: [0.9, 1.0, 0.7] })]), k.ghostMaterial());
    return m;
  },
};

/** Yolcu türüne ve biyoma göre görünüm seçimi (tren içi NPC'ler de kullanır). */
export function passengerLook(variant, biome) {
  const biomeLooks = biomePassengers(biome);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  switch (variant) {
    case 'biome':
    case 'vip':
      return biomeLooks.length ? pick(biomeLooks) : GENERIC_LOOKS[0];
    case 'rare':
      return pick(RARE_LOOKS);
    case 'mystery':
      return MYSTERY_LOOK;
    case 'ghost':
      return GHOST_LOOK;
    default:
      return Math.random() < 0.35 && biomeLooks.length ? pick(biomeLooks) : pick(GENERIC_LOOKS);
  }
}

/** Yolcu figürü üret (hata olursa genel görünüm). */
export function buildPassengerFigure(variant, biome) {
  const look = passengerLook(variant, biome);
  try {
    return { look, obj: look.build(kit) };
  } catch (err) {
    console.error('[Passenger] figür oluşturulamadı:', look.id, err);
    return { look: GENERIC_LOOKS[0], obj: GENERIC_LOOKS[0].build(kit) };
  }
}

function padGeometry() {
  return new THREE.RingGeometry(0.75, 1.05, 28).rotateX(-Math.PI / 2);
}

export class PassengerManager {
  constructor(scene, bus, particles) {
    this.scene = scene;
    this.bus = bus;
    this.particles = particles;
    this.group = new THREE.Group();
    this.group.name = 'passengers';
    scene.add(this.group);
    this.pools = new Map();
    this.list = [];
    this.padGeo = padGeometry();
    this.padMats = {};
    for (const [k, v] of Object.entries(PASSENGER_INFO)) this.padMats[k] = new THREE.MeshBasicMaterial({ color: new THREE.Color(v.color).multiplyScalar(1.6), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
    this.crownGeo = kit.merge([part(new THREE.CylinderGeometry(0.28, 0.32, 0.22, 8, 1, true), 0xffd36b, {}), ...Array.from({ length: 5 }, (_, i) => part(PRIM.cone, 0xffe48a, { p: [Math.cos((i / 5) * 6.28) * 0.28, 0.2, Math.sin((i / 5) * 6.28) * 0.28], s: [0.1, 0.22, 0.1] }))]);
    this.time = 0;
    this.collected = 0;
  }

  reset() {
    for (const p of this.list) this._release(p);
    this.list.length = 0;
  }

  _look(variant, biome) {
    const biomeLooks = biomePassengers(biome);
    switch (variant) {
      case 'biome':
      case 'vip':
        return biomeLooks.length ? biomeLooks[Math.floor(Math.random() * biomeLooks.length)] : GENERIC_LOOKS[0];
      case 'rare':
        return RARE_LOOKS[Math.floor(Math.random() * RARE_LOOKS.length)];
      case 'mystery':
        return MYSTERY_LOOK;
      case 'ghost':
        return GHOST_LOOK;
      default:
        return Math.random() < 0.35 && biomeLooks.length ? biomeLooks[Math.floor(Math.random() * biomeLooks.length)] : GENERIC_LOOKS[Math.floor(Math.random() * GENERIC_LOOKS.length)];
    }
  }

  _acquire(look, variant) {
    const key = look.id;
    const pool = this.pools.get(key);
    let holder;
    if (pool && pool.length) holder = pool.pop();
    else {
      holder = new THREE.Group();
      let figure;
      try {
        figure = look.build(kit);
      } catch (err) {
        console.error('[PassengerManager] yolcu oluşturulamadı:', look.id, err);
        figure = GENERIC_LOOKS[0].build(kit);
      }
      holder.add(figure);
      holder.userData.figure = figure;
      holder.userData.key = key;
      const pad = new THREE.Mesh(this.padGeo, this.padMats.normal);
      pad.position.y = 0.32;
      holder.add(pad);
      holder.userData.pad = pad;
      const crown = new THREE.Mesh(this.crownGeo, kit.glowMaterial(1.8));
      crown.position.y = 2.15;
      holder.add(crown);
      holder.userData.crown = crown;
    }
    holder.userData.pad.material = this.padMats[variant] || this.padMats.normal;
    holder.userData.crown.visible = variant === 'vip';
    holder.visible = true;
    holder.scale.setScalar(1);
    holder.userData.figure.position.set(0, 0, 0);
    holder.userData.figure.rotation.set(0, 0, 0);
    return holder;
  }

  _release(p) {
    this.group.remove(p.obj);
    p.obj.visible = false;
    const key = p.obj.userData.key;
    if (!this.pools.has(key)) this.pools.set(key, []);
    this.pools.get(key).push(p.obj);
  }

  add(spec) {
    const look = this._look(spec.variant, spec.biome);
    const obj = this._acquire(look, spec.variant);
    const x = laneX(spec.lane) + (Math.random() - 0.5) * 0.3;
    obj.position.set(x, 0, -spec.d);
    obj.rotation.y = Math.PI * (0.9 + Math.random() * 0.2) - Math.PI;
    this.group.add(obj);
    const p = { ...spec, look, obj, x, state: spec.hidden ? 'hidden' : 'waiting', t: Math.random() * 6, revealT: 0, phase: Math.random() * 6 };
    if (p.state === 'hidden') obj.visible = false;
    this.list.push(p);
    return p;
  }

  /** Düdük: hayaletleri görünür yapar, yakındaki özel yolcuları çağırır. */
  whistle(trainD, range) {
    let revealed = 0;
    let called = 0;
    for (const p of this.list) {
      const rem = p.d - trainD;
      if (rem < -2 || rem > range) continue;
      if (p.state === 'hidden') {
        p.state = 'waiting';
        p.obj.visible = true;
        p.revealT = 0.001;
        revealed++;
        this.particles.glow.emit({ x: p.x, y: 1.4, z: -p.d, count: 20, speed: 3, color: 0x9affd8, color2: 0xffffff, life: 0.9, size: 0.45 });
      }
      if (p.state === 'waiting' && ['vip', 'rare', 'mystery', 'ghost'].includes(p.variant) && rem < range * 0.45) {
        p.called = true;
        called++;
      }
    }
    return { revealed, called };
  }

  clearAfter(d) {
    this.list = this.list.filter((p) => {
      if (p.d >= d) {
        this._release(p);
        return false;
      }
      return true;
    });
  }

  /**
   * @param {object} o { trainD, path, magnet, trainPos }
   * @param {Array} collected çıktı: toplanan yolcular
   */
  update(dt, o, collected) {
    this.time += dt;
    const t = this.time;
    const trainX = o.path.xAt(o.trainD);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      const rem = p.d - o.trainD;
      if (rem < -GAME.cleanupBehind) {
        this._release(p);
        this.list.splice(i, 1);
        continue;
      }
      const fig = p.obj.userData.figure;
      if (p.state === 'waiting' || p.state === 'hidden') {
        p.t += dt;
        // bekleme animasyonu: zıplama ve el sallama
        fig.position.y = Math.abs(Math.sin(p.t * 3 + p.phase)) * (p.variant === 'vip' || p.variant === 'rare' ? 0.35 : 0.18);
        fig.rotation.z = Math.sin(p.t * 6 + p.phase) * 0.08;
        if (p.revealT > 0) {
          p.revealT += dt;
          p.obj.scale.setScalar(Math.min(1, p.revealT * 3));
        }
        if (p.obj.userData.crown.visible) p.obj.userData.crown.rotation.y = t * 2;
        if (p.state === 'hidden') {
          // hafif titreşim: yalnızca dikkatli bakan görür
          continue;
        }
        const inLane = Math.abs(trainX - p.x) < 2.3 && rem <= 1.5 && rem > -3;
        const magnet = o.magnet && rem < GAME.focusMagnetRange && rem > -3;
        const called = p.called && rem < 28 && rem > -3;
        if (inLane || magnet || called) {
          p.state = 'boarding';
          p.bt = 0;
          p.from = p.obj.position.clone();
          collected.push(p);
        } else if (rem < -3) {
          p.state = 'missed';
        }
      } else if (p.state === 'boarding') {
        p.bt += dt;
        const k = Math.min(1, p.bt / 0.42);
        const tx = o.trainPos.x;
        const tz = o.trainPos.z + 9 + Math.min(3, o.wagonCount) * 3;
        p.obj.position.set(p.from.x + (tx - p.from.x) * k, p.from.y + Math.sin(k * Math.PI) * 3 + k * 1.5, p.from.z + (tz - p.from.z) * k);
        p.obj.scale.setScalar(Math.max(0.01, 1 - k * 0.85));
        fig.rotation.y += dt * 12;
        if (k >= 1) {
          this._release(p);
          this.list.splice(i, 1);
        }
      } else if (p.state === 'missed') {
        fig.rotation.z = Math.sin(t * 8) * 0.2;
      }
    }
  }

  get count() {
    return this.list.length;
  }
}
