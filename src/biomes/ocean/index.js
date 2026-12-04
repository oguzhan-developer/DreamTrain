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
      const NAVY = 0x1e3048;
      const DARK = 0x16243a;
      const BRASS = 0xd8a640;
      const GREY = 0xd0ccc4;
      const P = k.personParts({ body: NAVY, legs: 0x262a33, skin: 0xe6b48c, shoes: 0x16161a });
      P[6].computeBoundingBox();
      const hL = P[6].boundingBox.getCenter(new THREE.Vector3()); // sol el (sağ elde bilet tutulur)
      const sit = hL.z > 0.15;
      // fener: ayakta sol elden sarkar, otururken dizinin üstünde durur (L = cam merkezi)
      const L = sit ? [hL.x + 0.02, 0.84, 0.38] : [hL.x - 0.03, hL.y - 0.21, 0.08];
      const half = new THREE.CylinderGeometry(0.5, 0.5, 1, 16, 1, false, -Math.PI / 2, Math.PI); // ön yarım disk (kasket siperi)
      g.add(k.mesh([
        ...P,
        // kalın lacivert denizci ceketi: yakalar, balıkçı yaka kazak, çift sıra pirinç düğme, cep kapakları
        ...[-1, 1].map((s) => k.part(k.PRIM.box, DARK, { p: [s * 0.085, 1.21, 0.15], r: [-0.23, 0, -s * 0.3], s: [0.07, 0.23, 0.02] })),
        k.part(k.PRIM.box, 0xe8e0cc, { p: [0, 1.27, 0.158], r: [-0.4, 0, 0], s: [0.09, 0.1, 0.02] }),
        k.part(k.PRIM.cyl, 0xe8e0cc, { p: [0, 1.375, 0], s: [0.18, 0.1, 0.18] }),
        ...[1.1, 0.98, 0.86].flatMap((y) => [-1, 1].map((s) => k.part(k.PRIM.sphere, BRASS, { p: [s * 0.065, y, 0.166], s: 0.032 }))),
        ...[-1, 1].map((s) => k.part(k.PRIM.box, DARK, { p: [s * 0.14, 0.82, 0.145], r: [0, s * 0.55, 0], s: [0.1, 0.028, 0.02] })),
        // lastik çizmeler
        ...[-1, 1].map((s) => k.part(k.PRIM.cyl, 0x16161a, { p: [s * 0.13, 0.21, 0], s: [0.226, 0.22, 0.226] })),
        // kır saç (arka ve yanlar), kır sakal ve bıyık
        k.part(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), GREY, { p: [0, 1.555, -0.005], r: [-0.7, 0, 0], s: 0.45 }),
        k.part(new THREE.SphereGeometry(0.5, 16, 8, Math.PI / 2 - 0.9, 1.8, Math.PI * 0.62, Math.PI * 0.3), GREY, { p: [0, 1.55, 0.005], s: [0.44, 0.465, 0.445] }), // sakal yüze oturur (baş yarıçapı 0,21)
        ...[-1, 1].map((s) => k.part(k.PRIM.capsule, GREY, { p: [s * 0.04, 1.515, 0.205], r: [0, 0, s * 1.25], s: [0.034, 0.036, 0.03] })),
        // denizci kasketi: hafif geriye yatık tepe, siper, altın şerit ve çapa rozeti
        k.part(new THREE.CylinderGeometry(0.2, 0.21, 0.14, 20), 0x1a2a40, { p: [0, 1.71, 0], r: [-0.12, 0, 0] }),
        k.part(half, 0x10161e, { p: [0, 1.672, 0.06], r: [0.1, 0, 0], s: [0.42, 0.016, 0.34] }),
        k.part(new THREE.TorusGeometry(0.207, 0.011, 6, 28), BRASS, { p: [0, 1.676, -0.004], r: [Math.PI / 2 - 0.12, 0, 0] }),
        k.part(k.PRIM.box, BRASS, { p: [0, 1.735, 0.205], r: [-0.12, 0, Math.PI / 4], s: [0.04, 0.04, 0.012] }),
        // ağızda pipo
        k.part(k.PRIM.cyl, 0x3a2418, { p: [0.075, 1.484, 0.245], r: [1.86, 0, -0.48], s: [0.016, 0.1, 0.016] }),
        k.part(k.PRIM.cyl, 0x5a3420, { p: [0.1, 1.47, 0.29], s: [0.045, 0.055, 0.045] }),
      ]));
      // pirinç gemici feneri: taban, kapak, çatı, dört köşe çubuğu ve sap. Ayaktayken tek parça olarak sol kolun
      // eklemine bağlanır (kol sallanınca fenerin tamamı, camı ve ışığıyla birlikte elde sallanır)
      const lantern = new THREE.Group();
      lantern.add(k.mesh([
        k.part(k.PRIM.cyl, BRASS, { p: [L[0], L[1] - 0.095, L[2]], s: [0.15, 0.03, 0.15] }),
        k.part(k.PRIM.cyl, BRASS, { p: [L[0], L[1] + 0.092, L[2]], s: [0.15, 0.025, 0.15] }),
        k.part(k.PRIM.cone, BRASS, { p: [L[0], L[1] + 0.13, L[2]], s: [0.12, 0.06, 0.12] }),
        ...[0, 1, 2, 3].map((i) => k.part(k.PRIM.box, BRASS, { p: [L[0] + Math.cos(i * Math.PI / 2 + 0.78) * 0.06, L[1], L[2] + Math.sin(i * Math.PI / 2 + 0.78) * 0.06], s: [0.012, 0.17, 0.012] })),
        k.part(new THREE.TorusGeometry(0.05, 0.008, 4, 12, Math.PI), BRASS, { p: [L[0], L[1] + 0.105, L[2]] }),
      ]));
      lantern.add(k.glowMesh([k.part(k.PRIM.cyl, 0xfff2a0, { p: L, s: [0.11, 0.16, 0.11] })], 3));
      const h = k.halo(0xffe8a0, 0.8, 0.55);
      h.position.set(L[0], L[1], L[2]);
      lantern.add(h);
      const body = g.children[0];
      const _b = new THREE.Box3();
      const arm = sit ? null : body.children.find((c) => c.isMesh && c.position.y > 1 && Math.sign(_b.setFromBufferAttribute(c.geometry.attributes.position).getCenter(new THREE.Vector3()).x) === Math.sign(hL.x));
      if (arm) {
        arm.add(lantern);
        lantern.position.copy(arm.position).multiplyScalar(-1); // kol ekleminin yerel uzayı = gövde uzayı − eklem konumu
      } else g.add(lantern);
      return g;
    } },
    { id: 'jellyFolk', name: 'Işıklı Denizanası', build: (k) => {
      const g = new THREE.Group();
      // şemsiye: yarım küre (yarıçap 0.5, yükseklik 0.4), alt yüz, kenar fırfırları, parlak benekler
      const bell = new THREE.SphereGeometry(0.5, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      const onBell = (a, e, d = 0) => [Math.sin(a) * (0.5 + d) * Math.cos(e), 1.3 + (0.4 + d) * Math.sin(e), Math.cos(a) * (0.5 + d) * Math.cos(e)];
      const glow = [
        k.part(bell, 0xb08aff, { p: [0, 1.3, 0], s: [1, 0.8, 1] }),
        k.part(k.PRIM.cyl, 0x7a5ad8, { p: [0, 1.305, 0], s: [0.96, 0.012, 0.96] }),
        ...Array.from({ length: 10 }, (_, i) => k.part(k.PRIM.sphere, i % 2 ? 0xd8c0ff : 0xc0a0ff, { p: [Math.sin(i * 0.628) * 0.48, 1.3, Math.cos(i * 0.628) * 0.48], s: [0.15, 0.08, 0.15] })),
        ...Array.from({ length: 5 }, (_, i) => k.part(k.PRIM.sphere, 0xf0e0ff, { p: onBell(Math.PI * 0.6 + i * 0.55, 0.8 + (i % 2) * 0.25), s: 0.08 })),
      ];
      // dokunaçlar: kenardan sarkan, hafif dalgalı üçer parça
      for (let i = 0; i < 8; i++) {
        const a = i * 0.785 + 0.39;
        let x = Math.sin(a) * 0.36;
        let z = Math.cos(a) * 0.36;
        let y = 1.3;
        for (let j = 0; j < 3; j++) {
          const dx = (j % 2 ? -1 : 1) * 0.04 * Math.cos(a);
          const dz = (j % 2 ? 1 : -1) * 0.04 * Math.sin(a);
          const len = 0.3;
          const tilt = Math.atan2(Math.hypot(dx, dz), len);
          glow.push(k.part(k.PRIM.cyl, j === 2 ? 0xc8f8ff : 0x8ae8ff, { p: [x + dx / 2, y - len / 2, z + dz / 2], r: [-Math.atan2(dz, len), 0, Math.atan2(dx, len)], s: [0.04 - j * 0.008, len / Math.cos(tilt), 0.04 - j * 0.008] }));
          x += dx;
          z += dz;
          y -= len;
        }
      }
      // ortadaki fırfırlı ağız kolları
      for (let i = 0; i < 3; i++) {
        const a = i * 2.09;
        for (let j = 0; j < 4; j++) glow.push(k.part(k.PRIM.sphere, j % 2 ? 0xffb0e8 : 0xff90d8, { p: [Math.sin(a) * (0.08 + j * 0.02), 1.2 - j * 0.15, Math.cos(a) * (0.08 + j * 0.02)], r: [0, a, j * 0.4], s: [0.1 - j * 0.012, 0.18, 0.05] }));
      }
      g.add(k.glowMesh(glow, 1.6));
      // sevimli yüz: şemsiyenin ön yüzünde gözler, parıltılar, yanaklar ve gülümseme
      g.add(k.mesh([
        ...[-1, 1].map((s) => k.part(k.PRIM.sphere, 0x1a1030, { p: onBell(s * 0.25, 0.4), r: [0, s * 0.25, 0], s: [0.075, 0.09, 0.04] })),
        ...[-1, 1].map((s) => k.part(k.PRIM.sphere, 0xffffff, { p: onBell(s * 0.25 + 0.03, 0.46, 0.015), s: 0.022 })),
        ...[-1, 1].map((s) => k.part(k.PRIM.sphere, 0xff8ac8, { p: onBell(s * 0.55, 0.26), r: [0, s * 0.55, 0], s: [0.08, 0.04, 0.025] })),
        k.part(new THREE.TorusGeometry(0.04, 0.009, 5, 10, Math.PI), 0x5a2a6a, { p: onBell(0, 0.28, 0.005), r: [-0.3, 0, Math.PI] }),
      ]));
      const h = k.halo(0xb08aff, 1.7, 0.35);
      h.position.set(0, 1.35, 0);
      g.add(h);
      return g;
    } },
    { id: 'diver', name: 'Derin Deniz Kâşifi', build: (k) => {
      const g = new THREE.Group();
      const BRASS = 0xc8963a;
      const CANVAS = 0xb89a6a;
      // kanvas dalış elbisesi; eller kahverengi deri eldiven, baş pirinç başlığın içinde kalır
      const P = k.personParts({ body: CANVAS, legs: CANVAS, head: BRASS, skin: 0x6a4a2a, shoes: 0x34343a });
      g.add(k.mesh([
        ...P,
        // korse altındaki lastik conta, kurşun ağırlıklı kemer, diz yamaları, ağır çizmeler
        k.part(new THREE.TorusGeometry(0.5, 0.05, 6, 28), 0x2a2420, { p: [0, 1.262, 0], r: [Math.PI / 2, 0, 0], s: [0.58, 0.48, 0.4] }),
        k.part(k.PRIM.torus, 0x3a3028, { p: [0, 0.76, 0], r: [Math.PI / 2, 0, 0], s: [0.48, 0.35, 0.2] }),
        ...[-1, 1].map((s) => k.part(k.PRIM.box, 0x6a6a72, { p: [s * 0.1, 0.76, 0.17], s: [0.08, 0.1, 0.035] })),
        ...[-1, 1].map((s) => k.part(k.PRIM.sphere, 0x7a5a3a, { p: [s * 0.13, 0.45, 0.07], s: [0.16, 0.12, 0.08] })),
        ...[-1, 1].map((s) => k.part(k.PRIM.cyl, 0x34343a, { p: [s * 0.13, 0.2, 0], s: [0.23, 0.22, 0.23] })),
        // sırttaki hava tüpü ve başlığa giden hortum
        k.part(k.PRIM.cyl, 0x8a8a9a, { p: [0, 1.08, -0.255], s: [0.18, 0.4, 0.18] }),
        k.part(k.PRIM.sphere, 0x8a8a9a, { p: [0, 1.28, -0.255], s: [0.18, 0.08, 0.18] }),
        k.part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.1, 1.6, -0.25), new THREE.Vector3(0.2, 1.46, -0.33), new THREE.Vector3(0.06, 1.33, -0.27)]), 10, 0.022, 6), 0x3a3a34),
      ]));
      g.add(k.mesh([
        // pirinç başlık (baş içinde), göğüs korsesi, boyun halkası, cıvatalar
        k.part(k.PRIM.sphere, BRASS, { p: [0, 1.57, 0], s: 0.54 }),
        k.part(new THREE.CylinderGeometry(0.16, 0.29, 0.16, 20), BRASS, { p: [0, 1.34, 0], s: [1, 1, 0.8] }),
        k.part(new THREE.TorusGeometry(0.195, 0.028, 8, 24), 0xa87a2a, { p: [0, 1.38, 0], r: [Math.PI / 2, 0, 0], s: [1, 0.85, 1] }),
        ...[-1.2, -0.6, 0, 0.6, 1.2].map((a) => k.part(k.PRIM.sphere, 0x8a6a2a, { p: [Math.sin(a) * 0.255, 1.3, Math.cos(a) * 0.205], s: 0.035 })),
        // ön lumbuz: kalın çerçeve ve iki koruma çubuğu; yan lumbuzlar
        k.part(new THREE.TorusGeometry(0.1, 0.022, 8, 20), 0xa87a2a, { p: [0, 1.57, 0.255] }),
        ...[-1, 1].map((s) => k.part(k.PRIM.box, 0xa87a2a, { p: [s * 0.04, 1.57, 0.29], s: [0.014, 0.19, 0.014] })),
        ...[-1, 1].map((s) => k.part(new THREE.TorusGeometry(0.06, 0.016, 6, 16), 0xa87a2a, { p: [s * 0.258, 1.58, 0], r: [0, Math.PI / 2, 0] })),
        // tepe valfi ve hortum çıkışı
        k.part(k.PRIM.cyl, 0xa87a2a, { p: [0, 1.85, -0.03], s: [0.08, 0.06, 0.08] }),
        k.part(k.PRIM.sphere, BRASS, { p: [0, 1.885, -0.03], s: 0.05 }),
        k.part(k.PRIM.cyl, 0xa87a2a, { p: [0.1, 1.6, -0.25], r: [Math.PI / 2, 0, 0], s: [0.06, 0.05, 0.06] }),
        // pirinç burunlu çizmeler
        ...[-1, 1].map((s) => k.part(k.PRIM.sphere, BRASS, { p: [s * 0.13, 0.07, 0.15], s: [0.12, 0.07, 0.08] })),
      ], { metal: true }));
      g.add(k.glowMesh([
        k.part(k.PRIM.cyl, 0x8ff3ff, { p: [0, 1.57, 0.274], r: [Math.PI / 2, 0, 0], s: [0.19, 0.02, 0.19] }),
        ...[-1, 1].map((s) => k.part(k.PRIM.cyl, 0x8ff3ff, { p: [s * 0.266, 1.58, 0], r: [0, 0, Math.PI / 2], s: [0.12, 0.02, 0.12] })),
      ], 2));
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
