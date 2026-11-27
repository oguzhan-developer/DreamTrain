// 9.4 GECE OKYANUSU — derin, huzurlu ve gizemli su altı dünyası.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';

const { part, merge, PRIM } = kit;

function coral(rng) {
  const parts = [];
  const cols = [0xff6a9a, 0xff9a5a, 0xb07aff, 0x5affd8];
  for (let i = 0; i < 6; i++) {
    const a = rng() * 6.28;
    const h = 1.5 + rng() * 3;
    const c = cols[i % 4];
    parts.push(part(PRIM.cylLow, c, { p: [Math.cos(a) * 0.8, h / 2, Math.sin(a) * 0.8], r: [rng() * 0.5 - 0.25, 0, rng() * 0.5 - 0.25], s: [0.35, h, 0.35] }));
    parts.push(part(PRIM.sphereLow, c, { p: [Math.cos(a) * 0.8, h, Math.sin(a) * 0.8], s: 0.7 }));
  }
  return merge(parts);
}

export default class OceanBiome extends BiomeVisual {
  static id = 'ocean';

  buildProps() {
    const r = Math.random;
    // 1) Mercan kümeleri (salınımlı)
    this.addKind({
      name: 'coral', geometry: coral(r), material: kit.vcStandard({ roughness: 0.6, emissive: 0x2a0a3a, emissiveIntensity: 0.4 }), perChunk: 14, sway: 0.6,
      place: (c) => { for (let i = 0; i < 14; i++) c.add(c.sideX(10, 70), -1.4, c.d(), { rotY: c.rng.range(0, 6.28), scale: c.rng.range(0.8, 2.2) }); },
    });
    // 2) Antik su altı kalıntıları (sütunlar ve kemerler)
    const ruin = merge([
      part(PRIM.cylLow, 0x5a7a8a, { p: [-3, 4, 0], s: [1.4, 8, 1.4] }),
      part(PRIM.cylLow, 0x4a6a7a, { p: [3, 3, 0], s: [1.4, 6, 1.4] }),
      part(PRIM.box, 0x5a7a8a, { p: [-1, 8.4, 0], r: [0, 0, -0.15], s: [8, 1, 2] }),
      part(PRIM.box, 0x3a5a6a, { p: [2, 0.4, 1.5], r: [0.2, 0.4, 0], s: [2, 0.8, 1.6] }),
    ]);
    this.addKind({
      name: 'ruins', geometry: ruin, material: kit.vcStandard({ roughness: 0.9, flatShading: true }), perChunk: 3,
      place: (c) => { const n = c.rng.int(1, 3); for (let i = 0; i < n; i++) c.add(c.sideX(16, 90), -1.6, c.d(), { rotY: c.rng.range(0, 6.28), scale: c.rng.range(0.9, 1.8) }); },
    });
    // 3) Dev denizanası fenerleri (parlayan, süzülen)
    const jelly = merge([
      part(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0x8ae8ff, { s: [1.6, 1.2, 1.6] }),
      ...Array.from({ length: 6 }, (_, i) => part(PRIM.cyl, 0xb08aff, { p: [Math.cos(i) * 0.8, -1.6, Math.sin(i) * 0.8], s: [0.06, 3.2, 0.06] })),
    ]);
    const jellyMat = kit.vcBasic({ transparent: true, opacity: 0.75 });
    jellyMat.color.setScalar(1.8);
    this.addKind({
      name: 'jellyLanterns', geometry: jelly, material: jellyMat, perChunk: 6, sway: 0.4,
      place: (c) => { for (let i = 0; i < 6; i++) c.add(c.sideX(10, 60), c.rng.range(4, 18), c.d(), { scale: c.rng.range(0.8, 2.4) }); },
    });
    // 4) Işık huzmeleri (aşağıdan yukarı)
    const beam = new THREE.CylinderGeometry(0.8, 4, 40, 10, 1, true);
    beam.translate(0, 18, 0);
    this.addKind({
      name: 'lightShafts', geometry: beam,
      material: new THREE.MeshBasicMaterial({ color: 0x6ff0ff, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
      perChunk: 3, place: (c) => { for (let i = 0; i < 3; i++) if (c.rng.chance(0.7)) c.add(c.sideX(12, 70), -2, c.d(), { rotZ: c.rng.range(-0.25, 0.25), scale: c.rng.range(0.8, 1.6) }); },
    });
    // 5) Deniz fenerleri
    const lh = merge([
      part(PRIM.cylLow, 0xe8e0d0, { p: [0, 5, 0], s: [2, 10, 2] }),
      part(PRIM.cylLow, 0xc84a4a, { p: [0, 4, 0], s: [2.05, 1.2, 2.05] }),
      part(PRIM.cylLow, 0xc84a4a, { p: [0, 7.5, 0], s: [1.85, 1.2, 1.85] }),
      part(PRIM.coneLow, 0x3a3a48, { p: [0, 12, 0], s: [2.4, 1.6, 2.4] }),
    ]);
    this.addKind({
      name: 'lighthouses', geometry: lh, material: kit.vcStandard({ roughness: 0.7 }), perChunk: 1,
      place: (c) => { if (c.rng.chance(0.4)) c.add(c.sideX(30, 80), -1.4, c.d(), { scale: c.rng.range(1, 1.6) }); },
    });
  }

  buildFar() {
    // Ay ve yansıması + uzak kayalık siluetleri
    const moonHalo = kit.halo(0xd9f2ff, 140, 0.5);
    moonHalo.position.set(240, 230, -800);
    this.addFar(moonHalo, { parallax: 0 });
    const ref = new THREE.Mesh(new THREE.PlaneGeometry(30, 400), new THREE.MeshBasicMaterial({ color: 0x8fd8ff, transparent: true, opacity: 0.18, fog: false, blending: THREE.AdditiveBlending, depthWrite: false }));
    ref.rotation.x = -Math.PI / 2;
    ref.position.set(160, -1.2, -600);
    this.addFar(ref, { parallax: 0 });
    const rock = merge(Array.from({ length: 6 }, (_, i) => part(PRIM.coneLow, 0x0a1e30, { p: [(i - 3) * 40, 0, Math.random() * 20], s: [50, 40 + Math.random() * 60, 40] })));
    const mat = this.farMaterial(0x0c2a44);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(rock, mat);
      m.position.set((i % 2 ? -1 : 1) * 300, -5, -500 - i * 200);
      this.addFar(m, { parallax: 0.03, zMin: -1000, zMax: -300 });
    }
  }

  buildLife() {
    // Parlayan balık sürüleri — InstancedMesh
    const fish = merge([part(PRIM.sphere, 0x7affe8, { s: [0.3, 0.3, 0.9] }), part(PRIM.cone, 0x7affe8, { p: [0, 0, 0.6], r: [Math.PI / 2, 0, 0], s: [0.3, 0.4, 0.1] })]);
    const fm = kit.vcBasic();
    fm.color.setScalar(1.8);
    this.fishN = 60;
    this.fish = new THREE.InstancedMesh(fish, fm, this.fishN);
    this.fish.frustumCulled = false;
    this.life.add(this.fish);
    this.schools = Array.from({ length: 3 }, (_, i) => ({ pos: new THREE.Vector3((i - 1) * 30, 6 + i * 3, -150 - i * 80), phase: i * 2 }));
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
  }

  updateLife(dt, t, view) {
    const camZ = view.camera.position.z;
    let k = 0;
    for (const s of this.schools) {
      s.pos.z += 6 * dt;
      s.pos.x += Math.sin(t * 0.3 + s.phase) * 4 * dt;
      if (s.pos.z > camZ + 30) s.pos.set((Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * 40), 3 + Math.random() * 12, camZ - 250 - Math.random() * 100);
      for (let i = 0; i < 20; i++) {
        const a = i * 2.4 + t * 1.2 + s.phase;
        this._v.set(s.pos.x + Math.cos(a) * (2 + (i % 5)), s.pos.y + Math.sin(a * 1.3) * 1.5, s.pos.z + Math.sin(a) * (2 + (i % 4)));
        this._e.set(0, -a + Math.PI / 2, 0);
        this._q.setFromEuler(this._e);
        this._m.compose(this._v, this._q, this._s);
        this.fish.setMatrixAt(k++, this._m);
      }
    }
    this.fish.instanceMatrix.needsUpdate = true;
  }

  /** Dev deniz canlısı trenin altından/yanından geçer. */
  createSpectacle(view) {
    const g = new THREE.Group();
    const segs = [];
    for (let i = 0; i < 14; i++) {
      const s = 5 - Math.abs(i - 4) * 0.25;
      const m = kit.mesh([part(PRIM.sphere, 0x1a5a7a, { s: [s, s * 0.8, s * 1.3] })]);
      g.add(m);
      segs.push(m);
    }
    segs[0].add(kit.glowMesh(Array.from({ length: 10 }, (_, i) => part(PRIM.sphere, 0x8ff3ff, { p: [(i % 2 ? 1 : -1) * 2, 1, -3 + i * 0.5], s: 0.4 })), 3));
    view.scene.add(g);
    view.bus?.emit('sfx', { id: 'whaleSong' });
    let t = 0;
    const side = Math.random() < 0.5 ? -1 : 1;
    const z0 = view.camera.position.z - 300;
    return {
      update(dt) {
        t += dt;
        for (let i = 0; i < segs.length; i++) {
          const ph = t * 1.2 - i * 0.4;
          segs[i].position.set(side * (14 + Math.sin(ph * 0.6) * 6) - side * t * 1.5, -6 + Math.sin(ph) * 3, z0 + t * 18 + i * 7);
        }
        if (view.particles && Math.random() < 0.3) {
          const p = segs[2].position;
          view.particles.glow.emit({ x: p.x, y: 0, z: p.z, count: 4, speed: 3, dir: [0, 1, 0], color: 0x8ff3ff, life: 1.2, size: 0.5, gravity: -1 });
        }
        return t < 18;
      },
      dispose() { view.scene.remove(g); },
    };
  }

  static passengers = [
    { id: 'keeper', name: 'Deniz Feneri Bekçisi', build: (k) => {
      const g = new THREE.Group();
      g.add(k.mesh([...k.personParts({ body: 0x2a4a7a, legs: 0x1a2a3a }), k.part(k.PRIM.cyl, 0xffd36b, { p: [0, 1.85, 0], s: [0.45, 0.15, 0.45] }), k.part(k.PRIM.box, 0x3a3a48, { p: [0.45, 0.9, 0.2], s: [0.25, 0.35, 0.25] })]));
      g.add(k.glowMesh([k.part(k.PRIM.sphere, 0xfff2a0, { p: [0.45, 0.9, 0.35], s: 0.2 })], 3));
      return g;
    } },
    { id: 'jellyFolk', name: 'Işıklı Denizanası', build: (k) => {
      const g = new THREE.Group();
      g.add(k.glowMesh([k.part(new THREE.SphereGeometry(0.6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xb08aff, { p: [0, 1.4, 0], s: [1, 0.9, 1] }), ...Array.from({ length: 6 }, (_, i) => k.part(k.PRIM.cyl, 0x8ae8ff, { p: [Math.cos(i) * 0.35, 0.8, Math.sin(i) * 0.35], s: [0.04, 1.2, 0.04] }))], 1.6));
      return g;
    } },
    { id: 'diver', name: 'Derin Deniz Kâşifi', build: (k) => {
      const g = new THREE.Group();
      g.add(k.mesh([...k.personParts({ body: 0xc8a04a, legs: 0x7a6a3a, head: 0xb08040 }), k.part(k.PRIM.sphere, 0xd8b060, { p: [0, 1.58, 0], s: 0.56 }), k.part(k.PRIM.cyl, 0x8a8a9a, { p: [0, 1.1, -0.3], s: [0.3, 0.7, 0.3] })], { metal: true }));
      g.add(k.glowMesh([k.part(k.PRIM.cyl, 0x8ff3ff, { p: [0, 1.6, 0.27], r: [Math.PI / 2, 0, 0], s: [0.3, 0.05, 0.3] })], 2));
      return g;
    } },
  ];

  static obstacles = {
    tideWave: (k) => {
      const g = new THREE.Group();
      const wave = k.mesh(Array.from({ length: 7 }, (_, i) => k.part(k.PRIM.sphereLow, i % 2 ? 0x1a6a9a : 0x2a8ac0, { p: [(i - 3) * 0.42, 1.4, (i % 2) * 0.3], s: [1.2, 3, 1.4] })), { flat: true });
      const foam = k.glowMesh(Array.from({ length: 5 }, (_, i) => k.part(k.PRIM.sphereLow, 0xdffbff, { p: [(i - 2) * 0.55, 3, 0.4], s: [0.6, 0.35, 0.6] })), 1.6);
      const warn = k.glowMesh([k.part(k.PRIM.box, 0xff3a4a, { p: [0, 0.3, 1.4], s: [2.6, 0.12, 0.12] })], 3);
      g.add(wave, foam, warn);
      g.userData.animate = (st, t) => {
        const o = Math.max(0.04, st.open);
        wave.scale.set(1, o, 1);
        wave.rotation.x = Math.sin(t * 3) * 0.06;
        foam.position.y = (o - 1) * 3;
        foam.visible = o > 0.2;
        warn.visible = st.locked && st.active ? true : Math.sin(t * 8) > 0;
      };
      return g;
    },
    seaSerpent: (k) => {
      const g = new THREE.Group();
      const segs = [];
      for (let i = 0; i < 6; i++) {
        const m = k.mesh([k.part(k.PRIM.sphere, i ? 0x2a7a6a : 0x3a9a7a, { s: [0.9, 0.9, 0.9] }), k.part(k.PRIM.cone, 0xff7a5a, { p: [0, 0.5, 0], s: [0.2, 0.5, 0.2] })]);
        m.position.x = (i - 2.5) * 0.6;
        g.add(m);
        segs.push(m);
      }
      segs[0].add(k.glowMesh([k.part(k.PRIM.sphere, 0xfff2a0, { p: [-0.2, 0.25, 0.35], s: 0.15 }), k.part(k.PRIM.sphere, 0xfff2a0, { p: [0.2, 0.25, 0.35], s: 0.15 })], 3));
      g.userData.animate = (st, t) => { segs.forEach((m, i) => (m.position.y = 1 + Math.sin(t * 5 + i * 0.8) * 0.5)); };
      return g;
    },
    jellyCluster: (k) => {
      const g = new THREE.Group();
      const jellies = [];
      for (let i = 0; i < 4; i++) {
        const j = k.glowMesh([k.part(new THREE.SphereGeometry(0.55, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xff6ad8, { s: [1, 0.8, 1] }), ...Array.from({ length: 5 }, (_, q) => k.part(k.PRIM.cyl, 0xffb0e8, { p: [Math.cos(q) * 0.3, -0.6, Math.sin(q) * 0.3], s: [0.03, 1.2, 0.03] }))], 1.8);
        j.position.set((i % 2 ? 0.6 : -0.6), 1.2 + i * 0.6, (i - 1.5) * 0.3);
        g.add(j);
        jellies.push(j);
      }
      g.userData.animate = (st, t) => { jellies.forEach((j, i) => { j.scale.y = 0.85 + Math.sin(t * 4 + i) * 0.15; j.position.y = 1.2 + (i % 2) * 0.8 + Math.sin(t * 2 + i) * 0.3; }); };
      return g;
    },
  };
}
