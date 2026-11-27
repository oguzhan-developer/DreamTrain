// 9.10 DEV BAHÇE — oyuncunun kendini minyatür hissettiği dev bitki dünyası.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';

const { part, merge, PRIM } = kit;

function flower(petal, center) {
  const parts = [part(PRIM.cylLow, 0x4f9a2a, { p: [0, 7, 0], s: [0.6, 14, 0.6] }), part(PRIM.sphereLow, 0x6ab83a, { p: [1.4, 5, 0], r: [0, 0, -0.8], s: [3, 0.3, 1.4] })];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    parts.push(part(PRIM.sphereLow, petal, { p: [Math.cos(a) * 2.2, 14, Math.sin(a) * 2.2], r: [0, -a, 0.4], s: [2.6, 0.4, 1.4] }));
  }
  parts.push(part(PRIM.sphereLow, center, { p: [0, 14.3, 0], s: [1.8, 1, 1.8] }));
  return merge(parts);
}

export default class GardenBiome extends BiomeVisual {
  static id = 'garden';

  buildProps() {
    const mat = () => kit.vcStandard({ roughness: 0.7 });
    // 1-2) Dev çiçekler (iki renk)
    this.addKind({ name: 'flowersPink', geometry: flower(0xff7ab8, 0xffd36b), material: mat(), perChunk: 7, sway: 0.25,
      place: (c) => { for (let i = 0; i < 7; i++) c.add(c.sideX(10, 70), -0.3, c.d(), { rotY: c.rng.range(0, 6.28), scale: c.rng.range(0.7, 1.6) }); } });
    this.addKind({ name: 'flowersBlue', geometry: flower(0x7ab8ff, 0xffffff), material: mat(), perChunk: 6, sway: 0.25,
      place: (c) => { for (let i = 0; i < 6; i++) c.add(c.sideX(12, 80), -0.3, c.d(), { rotY: c.rng.range(0, 6.28), scale: c.rng.range(0.8, 1.8) }); } });
    // 3) Dev yapraklar / çimen bıçakları
    const blade = merge([0, 1, 2, 3, 4].map((i) => part(PRIM.coneLow, i % 2 ? 0x5aaa30 : 0x7ac84a, { p: [(i - 2) * 0.8, 4, (i % 2) * 0.6], r: [0, i, (i - 2) * 0.12], s: [0.9, 8 + i, 0.3] })));
    this.addKind({ name: 'grassBlades', geometry: blade, material: kit.vcStandard({ roughness: 0.8, flatShading: true }), perChunk: 16, sway: 0.4,
      place: (c) => { for (let i = 0; i < 16; i++) c.add(c.sideX(9, 60), -0.3, c.d(), { rotY: c.rng.range(0, 6.28), scale: c.rng.range(0.6, 1.4) }); } });
    // 4) Dev mantarlar
    const shroom = merge([part(PRIM.cylLow, 0xf6efe0, { p: [0, 3, 0], s: [1.4, 6, 1.4] }), part(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xe84a4a, { p: [0, 5.8, 0], s: [4.4, 3, 4.4] }), ...Array.from({ length: 6 }, (_, i) => part(PRIM.sphereLow, 0xffffff, { p: [Math.cos(i) * 2.6, 7.4, Math.sin(i) * 2.6], s: 0.5 }))]);
    this.addKind({ name: 'mushrooms', geometry: shroom, material: mat(), perChunk: 4,
      place: (c) => { for (let i = 0; i < 4; i++) c.add(c.sideX(12, 70), -0.3, c.d(), { rotY: c.rng.range(0, 6.28), scale: c.rng.range(0.7, 1.5) }); } });
    // 5) Minyatür evler
    const house = merge([part(PRIM.box, 0xfff0d8, { p: [0, 0.7, 0], s: [1.6, 1.4, 1.4] }), part(PRIM.coneLow, 0xc85a3a, { p: [0, 1.9, 0], r: [0, Math.PI / 4, 0], s: [1.6, 1, 1.6] }), part(PRIM.box, 0x6a4a2a, { p: [0, 0.45, 0.71], s: [0.35, 0.6, 0.04] })]);
    this.addKind({ name: 'tinyHouses', geometry: house, material: kit.vcStandard({ roughness: 0.8, flatShading: true }), perChunk: 6,
      place: (c) => { for (let i = 0; i < 6; i++) if (c.rng.chance(0.7)) c.add(c.sideX(9.5, 30), -0.3, c.d(), { rotY: c.rng.range(0, 6.28), scale: c.rng.range(0.8, 1.2) }); } });
    // 6) Küçük su kanalları (parlak şerit)
    const canal = new THREE.BoxGeometry(2.2, 0.1, 90);
    const cm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x5ac8ff).multiplyScalar(1.3) });
    this.addKind({ name: 'canals', geometry: canal, material: cm, perChunk: 2,
      place: (c) => { c.add(-12, -0.2, c.start + 45); if (c.rng.chance(0.5)) c.add(14, -0.2, c.start + 45); } });
  }

  buildFar() {
    const mat = this.farMaterial(0x8ac870);
    const hedge = merge(Array.from({ length: 8 }, (_, i) => part(PRIM.sphereLow, 0xffffff, { p: [(i - 4) * 50, 0, Math.random() * 30], s: [60, 70 + Math.random() * 60, 50] })));
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(hedge, mat);
      m.position.set((i % 2 ? -1 : 1) * 320, -10, -450 - i * 150);
      this.addFar(m, { parallax: 0.04, zMin: -1000, zMax: -300 });
    }
    // dev salyangoz silueti
    const snail = new THREE.Mesh(merge([part(PRIM.sphere, 0xffffff, { p: [0, 40, 0], s: [70, 70, 30] }), part(PRIM.capsule, 0xffffff, { p: [50, 10, 0], r: [0, 0, Math.PI / 2], s: [18, 80, 18] })]), this.farMaterial(0x9ab878));
    snail.position.set(-420, -10, -700);
    this.addFar(snail, { parallax: 0.02, zMin: -1000, zMax: -400 });
  }

  buildLife() {
    // Kelebekler — kanat çırpan InstancedMesh
    const wing = new THREE.PlaneGeometry(0.9, 0.7);
    wing.translate(0.45, 0, 0);
    this.bN = 40;
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    this.wl = new THREE.InstancedMesh(wing, mat, this.bN);
    this.wr = new THREE.InstancedMesh(wing, mat, this.bN);
    const cols = [0xff7ab8, 0xffd36b, 0x7ab8ff, 0xb07aff];
    const c = new THREE.Color();
    for (let i = 0; i < this.bN; i++) {
      c.set(cols[i % 4]).multiplyScalar(1.4);
      this.wl.setColorAt(i, c);
      this.wr.setColorAt(i, c);
    }
    this.wl.frustumCulled = this.wr.frustumCulled = false;
    this.life.add(this.wl, this.wr);
    this.bugs = Array.from({ length: this.bN }, () => ({ p: new THREE.Vector3((Math.random() - 0.5) * 80, 2 + Math.random() * 10, -Math.random() * 300), ph: Math.random() * 6 }));
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._s = new THREE.Vector3(1, 1, 1);
    this._v = new THREE.Vector3();
  }

  _drawButterflies(list, t) {
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      const flap = Math.sin(t * 14 + b.ph) * 1.1;
      this._v.copy(b.p);
      this._e.set(0, b.ph, flap);
      this._q.setFromEuler(this._e);
      this._m.compose(this._v, this._q, this._s);
      this.wl.setMatrixAt(i, this._m);
      this._e.set(0, b.ph + Math.PI, -flap);
      this._q.setFromEuler(this._e);
      this._m.compose(this._v, this._q, this._s);
      this.wr.setMatrixAt(i, this._m);
    }
    this.wl.instanceMatrix.needsUpdate = this.wr.instanceMatrix.needsUpdate = true;
  }

  updateLife(dt, t, view) {
    const camZ = view.camera.position.z;
    for (const b of this.bugs) {
      b.p.x += Math.sin(t * 0.9 + b.ph) * 2 * dt;
      b.p.y += Math.cos(t * 1.3 + b.ph) * 1.2 * dt;
      if (Math.abs(b.p.x) < 7) b.p.x += Math.sign(b.p.x || 1) * 6 * dt;
      if (b.p.z > camZ + 10) b.p.set((Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 40), 2 + Math.random() * 10, camZ - 150 - Math.random() * 200);
    }
    this._drawButterflies(this.bugs, t);
  }

  /** Dev kelebek bulutu trenin üzerinden geçer. */
  createSpectacle(view) {
    const self = this;
    const swarm = Array.from({ length: this.bN }, (_, i) => ({ p: new THREE.Vector3(), ph: i * 0.7, a: Math.random() * 6.28, r: 4 + Math.random() * 10 }));
    let t = 0;
    const saved = this.bugs;
    this.bugs = [];
    view.bus?.emit('sfx', { id: 'sparkle' });
    return {
      update(dt) {
        t += dt;
        const cz = view.camera.position.z;
        for (const s of swarm) {
          s.a += dt * 1.5;
          s.p.set(-40 + t * 7 + Math.cos(s.a) * s.r, 9 + Math.sin(s.a * 1.7) * 3, cz - 50 + Math.sin(s.a) * s.r);
        }
        self._drawButterflies(swarm, t);
        if (view.particles && Math.random() < 0.4) view.particles.glow.emit({ x: -40 + t * 7, y: 9, z: cz - 50, count: 3, speed: 3, color: 0xffd36b, color2: 0xff7ab8, life: 1, size: 0.4 });
        return t < 12;
      },
      dispose() { self.bugs = saved; },
    };
  }

  static passengers = [
    { id: 'gnome', name: 'Bahçe Cücesi', build: (k) => k.mesh([...k.personParts({ body: 0x3a6ad8, legs: 0x5a3a2a, scale: 0.75, wide: 1.2 }), k.part(k.PRIM.cone, 0xe83a3a, { p: [0, 1.7, 0], s: [0.5, 0.8, 0.5] }), k.part(k.PRIM.cone, 0xffffff, { p: [0, 0.95, 0.2], r: [Math.PI, 0, 0], s: [0.35, 0.5, 0.2] })]) },
    { id: 'ladybug', name: 'Uğur Böceği', build: (k) => k.mesh([...k.personParts({ body: 0xe83a3a, legs: 0x1a1a1a, head: 0x1a1a1a }), ...[0.9, 1.1, 1.25].map((y, i) => k.part(k.PRIM.sphere, 0x1a1a1a, { p: [(i - 1) * 0.15, y, 0.28], s: 0.12 })), k.part(k.PRIM.cyl, 0x1a1a1a, { p: [-0.15, 2.0, 0], r: [0, 0, 0.3], s: [0.03, 0.5, 0.03] }), k.part(k.PRIM.cyl, 0x1a1a1a, { p: [0.15, 2.0, 0], r: [0, 0, -0.3], s: [0.03, 0.5, 0.03] })]) },
    { id: 'petalGuard', name: 'Çiçek Koruyucusu', build: (k) => k.mesh([...k.personParts({ body: 0x6ab83a, legs: 0x3a6a2a }), ...Array.from({ length: 6 }, (_, i) => k.part(k.PRIM.sphereLow, 0xff9ad8, { p: [Math.cos(i) * 0.35, 1.9, Math.sin(i) * 0.35], s: [0.4, 0.15, 0.25] })), k.part(k.PRIM.cyl, 0x8a6a3a, { p: [0.45, 1.0, 0], s: [0.05, 2, 0.05] })]) },
  ];

  static obstacles = {
    flowerTunnel: (k) => {
      const g = new THREE.Group();
      const petals = [];
      for (let i = 0; i < 6; i++) {
        const p = k.mesh([k.part(k.PRIM.sphereLow, i % 2 ? 0xff5a9a : 0xff8ab8, { p: [0, 1.8, 0], s: [1.1, 3.6, 0.3] })]);
        p.position.x = (i < 3 ? -1 : 1) * 1.6;
        p.position.z = (i % 3 - 1) * 0.5;
        g.add(p);
        petals.push(p);
      }
      const warn = k.glowMesh([k.part(k.PRIM.sphere, 0xffe14a, { p: [0, 3.8, 0], s: 0.5 })], 3);
      g.add(warn);
      g.userData.animate = (st, t) => {
        const o = st.open;
        petals.forEach((p, i) => (p.rotation.z = (i < 3 ? -1 : 1) * (0.1 + (1 - o) * 1.1)));
        warn.visible = st.locked && st.active ? true : Math.sin(t * 9) > 0;
      };
      return g;
    },
    giantLeaf: (k) => {
      const g = new THREE.Group();
      g.add(k.mesh([k.part(k.PRIM.sphereLow, 0x4f9a2a, { p: [0, 0.6, 0], r: [0, 0.3, 0.15], s: [3.2, 0.5, 2.2] }), k.part(k.PRIM.box, 0x3a7a1a, { p: [0, 0.9, 0], r: [0, 0.3, 0.15], s: [2.8, 0.1, 0.12] }), k.part(k.PRIM.sphereLow, 0x6ab83a, { p: [0.3, 1.4, 0.2], r: [0.3, 0, -0.3], s: [2.2, 0.4, 1.6] })], { flat: true }));
      g.add(k.glowMesh([k.part(k.PRIM.sphere, 0xaef4ff, { p: [0.6, 1.8, 0.4], s: 0.25 })], 2));
      return g;
    },
    insectSwarm: (k) => {
      const g = new THREE.Group();
      const bees = [];
      for (let i = 0; i < 9; i++) {
        const b = k.mesh([k.part(k.PRIM.sphere, 0xffc83a, { s: [0.45, 0.4, 0.6] }), k.part(k.PRIM.box, 0x1a1a1a, { s: [0.47, 0.42, 0.12] }), k.part(k.PRIM.sphere, 0xe8f4ff, { p: [0, 0.3, 0], s: [0.6, 0.08, 0.3] })]);
        g.add(b);
        bees.push(b);
      }
      g.userData.animate = (st, t) => {
        bees.forEach((b, i) => b.position.set(Math.cos(t * 3 + i) * 1.1, 1.4 + Math.sin(t * 4 + i * 2) * 0.8 + (i % 3) * 0.4, Math.sin(t * 3 + i) * 0.8));
      };
      return g;
    },
  };
}
