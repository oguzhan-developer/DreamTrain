// 9.1 BULUT OVASI — sakin, büyülü, pastel gökyüzü.
import * as THREE from 'three';
import { BiomeVisual } from '../BiomeBase.js';
import { kit } from '../kit.js';

const { part, merge, PRIM } = kit;

function cloudCluster(rng, colA = 0xffffff, colB = 0xffe4f2, n = 7) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const r = 0.6 + rng() * 0.7;
    parts.push(part(PRIM.sphereLow, rng() < 0.7 ? colA : colB, { p: [(rng() - 0.5) * 2.6, (rng() - 0.3) * 0.7, (rng() - 0.5) * 1.6], s: [r * 1.4, r, r * 1.2] }));
  }
  return merge(parts);
}

export default class CloudsBiome extends BiomeVisual {
  static id = 'clouds';

  buildProps() {
    const r = Math.random;
    // 1) Bulut kümeleri
    this.addKind({
      name: 'cloudPuffs',
      geometry: cloudCluster(r, 0xffffff, 0xffdcee, 9),
      material: kit.vcStandard({ roughness: 1, emissive: 0xffeef8, emissiveIntensity: 0.25 }),
      perChunk: 16,
      place: (c) => {
        for (let i = 0; i < 16; i++) {
          const s = c.rng.range(2.5, 8);
          c.add(c.sideX(9 + 3.2 * s, 110 + 3 * s), c.rng.range(-3.5, 4), c.d(), { rotY: c.rng.range(0, 6.28), sx: s * 1.3, sy: s * 0.7, sz: s });
        }
      },
    });
    // 2) Yüzen adalar (kaya + çimen + minik ağaçlar)
    const island = [];
    island.push(part(PRIM.coneLow, 0x9a8aa8, { p: [0, -2.2, 0], r: [Math.PI, 0, 0], s: [6, 5, 6] }));
    island.push(part(PRIM.cylLow, 0xb8a6c0, { p: [0, -0.1, 0], s: [6.1, 0.8, 6.1] }));
    island.push(part(PRIM.cylLow, 0x9fe0a0, { p: [0, 0.45, 0], s: [6.3, 0.35, 6.3] }));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const x = Math.cos(a) * 1.8;
      const z = Math.sin(a) * 1.8;
      island.push(part(PRIM.cylLow, 0x8a6a5a, { p: [x, 1.2, z], s: [0.25, 1.4, 0.25] }));
      island.push(part(PRIM.sphereLow, i % 2 ? 0xffb8d8 : 0xc8f0b0, { p: [x, 2.4, z], s: [1.6, 1.4, 1.6] }));
    }
    island.push(part(PRIM.box, 0xfff4e0, { p: [-0.6, 1.0, -0.8], s: [1.4, 1.2, 1.2] }));
    island.push(part(PRIM.coneLow, 0xff9aa8, { p: [-0.6, 2.0, -0.8], s: [1.6, 0.9, 1.6] }));
    this.addKind({
      name: 'islands',
      geometry: merge(island),
      material: kit.vcStandard({ roughness: 0.85, flatShading: true }),
      perChunk: 3,
      sway: 0,
      place: (c) => {
        const n = c.rng.int(1, 3);
        for (let i = 0; i < n; i++) c.add(c.sideX(26, 120), c.rng.range(6, 26), c.d(), { rotY: c.rng.range(0, 6.28), scale: c.rng.range(0.8, 1.8) });
      },
    });
    // 3) Dev bulut sütunları
    const pillar = [];
    for (let i = 0; i < 7; i++) pillar.push(part(PRIM.sphereLow, i % 3 ? 0xffffff : 0xffe8f4, { p: [(r() - 0.5) * 1.5, i * 2.6, (r() - 0.5) * 1.5], s: [4.4 - i * 0.25, 3.2, 4.2 - i * 0.25] }));
    this.addKind({
      name: 'pillars',
      geometry: merge(pillar),
      material: kit.vcStandard({ roughness: 1, emissive: 0xfff0f8, emissiveIntensity: 0.3 }),
      perChunk: 2,
      place: (c) => {
        if (c.rng.chance(0.75)) c.add(c.sideX(40, 150), -6, c.d(), { scale: c.rng.range(1.2, 2.6), rotY: c.rng.range(0, 6) });
      },
    });
    // 4) Sıcak hava balonları
    const balloon = [];
    const stripes = [0xff7aa8, 0xffd36b, 0x7ac8ff, 0xffffff];
    for (let i = 0; i < 8; i++) {
      const g = new THREE.SphereGeometry(2.2, 6, 10, (i / 8) * Math.PI * 2, (Math.PI * 2) / 8);
      balloon.push(part(g, stripes[i % 4], { p: [0, 4, 0], s: [1, 1.15, 1] }));
    }
    balloon.push(part(PRIM.cylLow, 0x8a5a3a, { p: [0, 0.4, 0], s: [1.0, 0.8, 1.0] }));
    for (const [x, z] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) balloon.push(part(PRIM.cyl, 0x6a4a3a, { p: [x, 1.5, z], s: [0.04, 1.8, 0.04] }));
    this.addKind({
      name: 'balloons',
      geometry: merge(balloon),
      material: kit.vcStandard({ roughness: 0.6 }),
      perChunk: 3,
      sway: 0.3,
      place: (c) => {
        const n = c.rng.int(0, 3);
        for (let i = 0; i < n; i++) c.add(c.sideX(16, 90), c.rng.range(8, 34), c.d(), { scale: c.rng.range(0.7, 1.4), rotY: c.rng.range(0, 6) });
      },
    });
    // 5) Güneş ışınları (eklemeli şeffaf koniler)
    const beam = new THREE.CylinderGeometry(1.2, 6, 60, 12, 1, true);
    beam.translate(0, 30, 0);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff2c4, transparent: true, opacity: 0.11, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.addKind({
      name: 'sunbeams',
      geometry: beam,
      material: beamMat,
      perChunk: 2,
      place: (c) => {
        if (c.rng.chance(0.6)) c.add(c.sideX(20, 80), -8, c.d(), { rotZ: c.rng.range(-0.35, 0.35), rotX: -0.25, scale: c.rng.range(0.8, 1.5) });
      },
    });
  }

  buildFar(group) {
    void group;
    const rnd = Math.random;
    // Ufuktaki bulut setleri
    const bank = merge(Array.from({ length: 10 }, (_, i) => part(PRIM.sphereLow, i % 2 ? 0xffe6f2 : 0xfff6fb, { p: [(i - 5) * 22 + rnd() * 8, rnd() * 6, rnd() * 10], s: [30 + rnd() * 20, 14 + rnd() * 10, 18] })));
    const bankMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, color: 0xffffff });
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(bank, bankMat);
      m.position.set((i % 2 ? 1 : -1) * (180 + rnd() * 160), -20 + rnd() * 10, -300 - i * 180);
      m.scale.setScalar(1.4 + rnd());
      this.addFar(m, { parallax: 0.04, zMin: -1000, zMax: -260 });
    }
    // Uzak yüzen ada silüetleri
    const isl = merge([part(PRIM.coneLow, 0xc8b0d8, { p: [0, -6, 0], r: [Math.PI, 0, 0], s: [24, 18, 24] }), part(PRIM.cylLow, 0xd8f0d0, { p: [0, 1, 0], s: [24, 2, 24] }), part(PRIM.sphereLow, 0xf0d8f0, { p: [4, 6, 2], s: [10, 9, 10] })]);
    const islMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.75 });
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(isl, islMat);
      m.position.set((i % 2 ? -1 : 1) * (260 + rnd() * 100), 40 + rnd() * 60, -500 - i * 150);
      this.addFar(m, { parallax: 0.08, zMin: -900, zMax: -300 });
    }
  }

  buildLife() {
    // Kuş sürüleri — iki InstancedMesh (sol/sağ kanat)
    const wing = new THREE.BufferGeometry();
    wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1.2, 0.1, 0.35, 0.2, 0, 0.6], 3));
    wing.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({ color: 0x8a7aa8, side: THREE.DoubleSide });
    this.birdCount = 24;
    this.wingL = new THREE.InstancedMesh(wing, mat, this.birdCount);
    this.wingR = new THREE.InstancedMesh(wing, mat, this.birdCount);
    this.wingL.frustumCulled = this.wingR.frustumCulled = false;
    this.life.add(this.wingL, this.wingR);
    this.flocks = Array.from({ length: 3 }, (_, i) => ({ pos: new THREE.Vector3((i - 1) * 50, 22 + i * 6, -200 - i * 90), vel: new THREE.Vector3(i % 2 ? -3 : 3, 0, 2 + i), phase: i * 2 }));
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
  }

  updateLife(dt, t, view) {
    const camZ = view.camera.position.z;
    const m = this._m;
    let k = 0;
    for (let f = 0; f < this.flocks.length; f++) {
      const fl = this.flocks[f];
      fl.pos.addScaledVector(fl.vel, dt);
      if (fl.pos.z > camZ + 40) {
        fl.pos.set((Math.random() - 0.5) * 160, 16 + Math.random() * 26, camZ - 260 - Math.random() * 160);
        fl.vel.x = (Math.random() - 0.5) * 8;
      }
      for (let b = 0; b < 8; b++) {
        const row = Math.ceil(b / 2);
        const side = b % 2 ? 1 : -1;
        const flap = Math.sin(t * 9 + b * 0.7 + fl.phase) * 0.7;
        this._v.set(fl.pos.x + side * row * 2.2, fl.pos.y + Math.sin(t * 2 + b) * 0.3, fl.pos.z + row * 2.4);
        this._e.set(0, Math.atan2(fl.vel.x, fl.vel.z), flap);
        this._q.setFromEuler(this._e);
        m.compose(this._v, this._q, this._s);
        this.wingL.setMatrixAt(k, m);
        this._e.set(0, Math.atan2(fl.vel.x, fl.vel.z) + Math.PI, -flap);
        this._q.setFromEuler(this._e);
        this._e.set(0, 0, 0);
        m.compose(this._v, this._q, this._s);
        this.wingR.setMatrixAt(k, m);
        k++;
      }
    }
    this.wingL.instanceMatrix.needsUpdate = true;
    this.wingR.instanceMatrix.needsUpdate = true;
  }

  /** Dev gökyüzü balinası trenin yanından süzülür. */
  createSpectacle(view) {
    const whale = buildSkyWhale(1);
    const side = Math.random() < 0.5 ? -1 : 1;
    whale.position.set(side * 62, 28, view.camera.position.z - 250);
    view.scene.add(whale);
    let t = 0;
    view.bus?.emit('sfx', { id: 'whaleSong' });
    return {
      update(dt) {
        t += dt;
        // Balina trenle aynı yöne ama daha yavaş yüzer; tren onu yavaşça geçer
        whale.position.z -= view.speed * 0.35 * dt;
        whale.position.y = 28 + Math.sin(t * 0.6) * 4;
        whale.userData.animate(t);
        return t < 20;
      },
      dispose() {
        view.scene.remove(whale);
      },
    };
  }

  static passengers = [
    {
      id: 'balloonKid',
      name: 'Balonlu Çocuk',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const g = new THREE.Group();
        const S = 0.72;
        const u = (a) => a.map((v) => v * S); // ölçeksiz figür koordinatı → çocuk ölçeği
        const pp = k.personParts({ body: 0xff9ec0, legs: 0x5a7ad8, skin: 0xf6d2b0, scale: S, shoes: 0xffd23a });
        const ctr = (geo) => (geo.computeBoundingBox(), geo.boundingBox.getCenter(new THREE.Vector3()));
        const sit = ctr(pp[0]).z > 0.13 * S; // oturuşta bacaklar öne uzanır
        const hand = ctr(pp[6]); // balon sol elde (sağ el bilet tutar)
        const coat = 0xf07aa0;
        const hair = 0x7a4a2a;
        const parts = [
          ...pp,
          // pembe yağmurluk: beyaz yaka, düğme pervazı, düğmeler, cepler
          pt(P.torus, 0xffffff, { p: u([0, 1.34, 0]), r: [Math.PI / 2, 0, 0], s: u([0.34, 0.28, 0.35]) }),
          pt(P.box, coat, { p: u([0, 0.99, 0.171]), s: u([0.05, 0.44, 0.012]) }),
          ...[1.14, 0.99, 0.84].map((y) => pt(P.sphere, 0xffffff, { p: u([0, y, 0.18]), s: u([0.05, 0.05, 0.02]) })),
          ...[-1, 1].flatMap((x) => [
            pt(P.box, coat, { p: u([x * 0.13, 0.86, 0.146]), r: [0, x * 0.43, 0], s: u([0.1, 0.09, 0.015]) }),
            pt(P.box, 0xd85a88, { p: u([x * 0.13, 0.905, 0.152]), r: [0, x * 0.43, 0], s: u([0.11, 0.025, 0.02]) }),
          ]),
          // sırta düşmüş kapüşon
          pt(P.sphere, coat, { p: u([0, 1.29, -0.19]), s: u([0.3, 0.17, 0.14]) }),
          pt(P.sphere, 0xc0507a, { p: u([0, 1.335, -0.2]), s: u([0.2, 0.06, 0.1]) }),
          // saç: başı saran kahküllü kep (yüz açık), yanlarda kurdeleli iki tutam
          pt(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hair, { p: u([0, 1.56, -0.01]), r: [-0.7, 0, 0], s: u([0.45, 0.45, 0.45]) }),
          ...[-1, 1].flatMap((x) => [
            pt(P.sphere, hair, { p: u([x * 0.06, 1.675, 0.168]), r: [-0.5, 0, x * 0.3], s: u([0.11, 0.06, 0.05]) }),
            pt(P.sphere, hair, { p: u([x * 0.23, 1.49, -0.04]), s: u([0.13, 0.17, 0.13]) }),
            pt(P.sphere, 0xff4a8a, { p: u([x * 0.205, 1.575, -0.03]), s: u([0.07, 0.06, 0.07]) }),
            pt(P.cyl, 0xffd23a, { p: u([x * 0.13, 0.2, 0]), s: u([0.23, 0.2, 0.23]) }), // sarı yağmur çizmesi konçu
          ]),
        ];
        // balon ipi: sol elin önünden yukarı (koldan geçmez)
        const bx = hand.x - 0.04;
        const bz = hand.z + 0.12;
        const a = new THREE.Vector3(hand.x, hand.y + 0.02, hand.z + 0.04);
        const b = new THREE.Vector3(bx, 1.41, bz);
        const d = b.clone().sub(a);
        const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
        parts.push(pt(P.cyl, 0xffffff, { p: a.clone().add(b).multiplyScalar(0.5).toArray(), r: [e.x, e.y, e.z], s: [0.008, d.length(), 0.008] }));
        g.add(k.mesh(parts));
        g.add(k.glowMesh([
          pt(P.sphere, 0xff5a8a, { p: [bx, 1.64, bz], s: [0.36, 0.42, 0.36] }),
          pt(P.cone, 0xff5a8a, { p: [bx, 1.42, bz], r: [Math.PI, 0, 0], s: 0.05 }),
          pt(P.sphere, 0xffd0e0, { p: [bx - 0.07, 1.74, bz + 0.12], s: [0.06, 0.09, 0.04] }), // parıltı
        ], 1.3));
        return g;
      },
    },
    {
      id: 'pajama',
      name: 'Pijamalı Yolcu',
      build: (k) => {
        const { part: pt, PRIM: P } = k;
        const g = new THREE.Group();
        const skin = 0xf2c9a0;
        const pj = 0x8ac8ff;
        const pipe = 0x3a5ac8;
        const pp = k.personParts({ body: pj, legs: pj, skin, face: false, shoes: 0xf4b8d0 });
        const ctr = (geo) => (geo.computeBoundingBox(), geo.boundingBox.getCenter(new THREE.Vector3()));
        const sit = ctr(pp[0]).z > 0.13;
        // kol ekseni boyunca nokta ve yön (t<0 bileğe doğru), duruşa göre
        const arm = (x, t) => (sit ? { p: [x * (0.255 - 0.045 * t), 1.045 + 0.878 * t, 0.135 - 0.479 * t], r: [-0.5, 0, x * 0.05] } : { p: [x * (0.255 - 0.055 * t), 1.06 + 0.998 * t, 0], r: [0, 0, x * 0.055] });
        const parts = [...pp];
        // uykulu yüz: yarı kapalı göz kapakları, esneyen ağız
        for (const x of [-1, 1]) {
          parts.push(
            pt(P.sphere, 0x1e1814, { p: [x * 0.075, 1.578, 0.183], s: [0.05, 0.05, 0.04] }),
            pt(P.sphere, 0xe0b690, { p: [x * 0.075, 1.592, 0.186], s: [0.064, 0.036, 0.045] }),
            pt(P.box, 0x5a3a28, { p: [x * 0.08, 1.64, 0.176], r: [-0.35, 0, x * -0.2], s: [0.07, 0.014, 0.02] }),
            pt(P.sphere, 0xf09a9a, { p: [x * 0.118, 1.515, 0.155], s: [0.06, 0.035, 0.03] }),
          );
        }
        parts.push(
          pt(P.sphere, 0xd8ad8a, { p: [0, 1.538, 0.2], s: [0.05, 0.05, 0.045] }),
          pt(P.sphere, 0x8a3a3a, { p: [0, 1.488, 0.192], s: [0.04, 0.045, 0.02] }),
        );
        // pijama üstü: biyeli yaka, pervaz, düğmeler, cep, ay-yıldız baskı, etek biyesi, kol ağızları
        for (const x of [-1, 1]) {
          const c = arm(x, -0.2);
          parts.push(
            pt(P.box, pipe, { p: [x * 0.065, 1.27, 0.155], r: [-0.4, 0, -x * 0.45], s: [0.08, 0.17, 0.014] }),
            pt(P.cyl, pipe, { p: c.p, r: c.r, s: [0.15, 0.05, 0.15] }),
            pt(P.cyl, pipe, { p: [x * 0.13, 0.2, 0], s: [0.215, 0.04, 0.215] }), // paça biyesi
            pt(P.sphere, 0xffffff, { p: [x * 0.13, 0.12, 0.18], s: 0.08 }), // terlik ponponu
          );
        }
        parts.push(
          pt(P.box, pipe, { p: [0.025, 1.0, 0.17], s: [0.022, 0.4, 0.012] }),
          ...[1.15, 1.02, 0.89].map((y) => pt(P.sphere, 0xffffff, { p: [-0.008, y, 0.176], s: [0.035, 0.035, 0.015] })),
          pt(P.box, 0xa8d8ff, { p: [-0.12, 1.1, 0.15], r: [0, -0.39, 0], s: [0.1, 0.1, 0.012] }),
          pt(P.box, pipe, { p: [-0.12, 1.15, 0.152], r: [0, -0.39, 0], s: [0.1, 0.015, 0.016] }),
          ...[[0.13, 1.12], [0.16, 0.88], [-0.1, 0.86]].map(([x, y]) => pt(P.octa, 0xffe27a, { p: [x, y, 0.17 * Math.sqrt(1 - (x / 0.24) ** 2) + 0.004], s: [0.04, 0.04, 0.02] })),
          pt(new THREE.TorusGeometry(0.5, 0.05, 6, 28), pipe, { p: [0, 0.76, 0], r: [Math.PI / 2, 0, 0], s: [0.49, 0.355, 0.5] }),
        );
        // gece takkesi: başı saran yumuşak kep (alın açık), beyaz kürk kenar, yana sarkan uç ve ponpon
        const capC = new THREE.Vector3(0, 1.56, -0.01);
        const capPt = (th, ph) => new THREE.Vector3().setFromSphericalCoords(0.234, th, ph).applyEuler(new THREE.Euler(-0.7, 0, 0)).add(capC).toArray();
        const seg = (a, b, r0, r1, col) => {
          const A = new THREE.Vector3(...a);
          const B = new THREE.Vector3(...b);
          const d = B.clone().sub(A);
          const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
          return pt(new THREE.CylinderGeometry(r1, r0, d.length(), 12), col, { p: A.add(B).multiplyScalar(0.5).toArray(), r: [e.x, e.y, e.z] });
        };
        const cap = 0x4a5ad8;
        parts.push(
          pt(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), cap, { p: capC.toArray(), r: [-0.7, 0, 0], s: 0.46 }),
          pt(new THREE.TorusGeometry(0.226, 0.028, 6, 28), 0xffffff, { p: [0, 1.527, 0.018], r: [Math.PI / 2 - 0.7, 0, 0] }),
          seg([0, 1.7, -0.12], [0.12, 1.86, -0.22], 0.11, 0.075, cap),
          pt(P.sphere, cap, { p: [0.12, 1.86, -0.22], s: 0.15 }),
          seg([0.12, 1.86, -0.22], [0.3, 1.74, -0.27], 0.075, 0.035, cap),
          pt(P.sphere, 0xffffff, { p: [0.32, 1.71, -0.28], s: 0.11 }),
          ...[[0.75, 1.3], [1.2, -1.1], [1.0, 2.4], [1.45, 0.6]].map(([th, ph]) => pt(P.octa, 0xffe27a, { p: capPt(th, ph), s: 0.045 })),
        );
        // kolunun altında oyuncak ayı (oturuşta kucakta)
        const h = ctr(pp[6]);
        const c = sit ? [h.x + 0.08, 0.81, h.z + 0.03] : [h.x - 0.02, h.y - 0.12, h.z + 0.12];
        const at = (x, y, z) => [c[0] + x, c[1] + y, c[2] + z];
        const fur = 0xc08a5a;
        const light = 0xf0d0a8;
        parts.push(
          pt(P.sphere, fur, { p: at(0, 0, 0), s: [0.13, 0.15, 0.11] }),
          pt(P.sphere, light, { p: at(0, -0.01, 0.045), s: [0.08, 0.09, 0.03] }),
          pt(P.sphere, fur, { p: at(0, 0.12, 0.005), s: 0.11 }),
          pt(P.sphere, light, { p: at(0, 0.105, 0.05), s: [0.045, 0.035, 0.03] }),
          pt(P.sphere, 0x2a1a14, { p: at(0, 0.115, 0.065), s: 0.018 }),
          pt(P.box, 0xd83a4a, { p: at(0, 0.065, 0.05), s: [0.05, 0.02, 0.02] }),
          ...[-1, 1].flatMap((x) => [
            pt(P.sphere, fur, { p: at(x * 0.045, 0.17, 0), s: [0.045, 0.045, 0.03] }),
            pt(P.sphere, 0x2a1a14, { p: at(x * 0.022, 0.135, 0.052), s: 0.014 }),
            pt(P.sphere, fur, { p: at(x * 0.07, 0.02, 0.02), r: [0, 0, x * 0.4], s: [0.045, 0.08, 0.045] }),
            pt(P.sphere, fur, { p: at(x * 0.04, -0.075, 0.04), s: [0.05, 0.05, 0.07] }),
          ]),
        );
        g.add(k.mesh(parts));
        return g;
      },
    },
    {
      id: 'skyWanderer',
      name: 'Gökyüzü Gezgini',
      build: (k) => {
        const g = new THREE.Group();
        g.add(k.mesh([
          ...k.personParts({ body: 0x8a5a36, legs: 0x5a5440, skin: 0xf2c9a0 }), // deri pilot ceketi, haki pantolon
          // ceket ayrıntıları: kürk yaka, fermuar, göğüs cepleri, kemer
          k.part(k.PRIM.torus, 0xf2e6d0, { p: [0, 1.34, 0], r: [Math.PI / 2, 0, 0], s: [0.34, 0.28, 0.55] }),
          k.part(k.PRIM.box, 0x5a3a22, { p: [0, 1.0, 0.172], s: [0.02, 0.62, 0.012] }),
          k.part(k.PRIM.box, 0x6a4428, { p: [-0.1, 1.12, 0.165], s: [0.1, 0.09, 0.02] }),
          k.part(k.PRIM.box, 0x6a4428, { p: [0.1, 1.12, 0.165], s: [0.1, 0.09, 0.02] }),
          k.part(k.PRIM.torus, 0x2a1a10, { p: [0, 0.74, 0], r: [Math.PI / 2, 0, 0], s: [0.48, 0.35, 0.2] }),
          k.part(k.PRIM.box, 0xd9a441, { p: [0, 0.74, 0.18], s: [0.06, 0.045, 0.015] }),
          // deri pilot başlığı ve kulaklıklar (alın açık)
          k.part(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), 0x6a4428, { p: [0, 1.555, -0.01], r: [-0.42, 0, 0], s: [0.45, 0.45, 0.45] }),
          k.part(k.PRIM.box, 0x6a4428, { p: [-0.205, 1.5, -0.01], s: [0.04, 0.17, 0.12] }),
          k.part(k.PRIM.box, 0x6a4428, { p: [0.205, 1.5, -0.01], s: [0.04, 0.17, 0.12] }),
          // alına kaldırılmış pilot gözlüğü
          k.part(k.PRIM.torus, 0x3a2a1a, { p: [0, 1.7, 0.0], r: [Math.PI / 2 + 0.25, 0, 0], s: [0.34, 0.34, 0.3] }),
          k.part(k.PRIM.cyl, 0xb08a4a, { p: [-0.072, 1.7, 0.145], r: [Math.PI / 2 - 0.55, 0, 0], s: [0.1, 0.05, 0.1] }),
          k.part(k.PRIM.cyl, 0xb08a4a, { p: [0.072, 1.7, 0.145], r: [Math.PI / 2 - 0.55, 0, 0], s: [0.1, 0.05, 0.1] }),
          k.part(k.PRIM.cyl, 0x9ad8ff, { p: [-0.072, 1.712, 0.167], r: [Math.PI / 2 - 0.55, 0, 0], s: [0.075, 0.01, 0.075] }),
          k.part(k.PRIM.cyl, 0x9ad8ff, { p: [0.072, 1.712, 0.167], r: [Math.PI / 2 - 0.55, 0, 0], s: [0.075, 0.01, 0.075] }),
          // uçuşan beyaz atkı
          k.part(k.PRIM.box, 0xffffff, { p: [0.08, 1.14, 0.168], r: [-0.12, 0, 0.1], s: [0.08, 0.28, 0.015] }),
          k.part(k.PRIM.box, 0xffffff, { p: [-0.12, 1.24, -0.2], r: [-0.5, 0, 0.3], s: [0.09, 0.3, 0.025] }),
        ]));
        g.add(k.glowMesh([k.part(k.PRIM.cone, 0xfff4c0, { p: [-0.45, 1.2, -0.2], r: [0.3, 0, 1.2], s: [0.25, 0.9, 0.05] }), k.part(k.PRIM.cone, 0xfff4c0, { p: [0.45, 1.2, -0.2], r: [0.3, 0, -1.2], s: [0.25, 0.9, 0.05] })], 1.4));
        return g;
      },
    },
  ];

  static obstacles = {
    // Şerit değiştiren fırtına bulutu
    cloudBlock: (k) => {
      const g = new THREE.Group();
      const parts = [];
      for (let i = 0; i < 9; i++) parts.push(k.part(k.PRIM.sphereLow, i % 2 ? 0x5a5070 : 0x6e6488, { p: [(Math.random() - 0.5) * 2.4, 1.2 + Math.random() * 1.6, (Math.random() - 0.5) * 1.6], s: 1.2 + Math.random() * 0.6 }));
      g.add(k.mesh(parts, { flat: true }));
      const bolt = k.glowMesh([
        k.part(k.PRIM.box, 0xffe14a, { p: [0, 1.6, 1.05], r: [0, 0, 0.5], s: [0.18, 1.1, 0.1] }),
        k.part(k.PRIM.box, 0xffe14a, { p: [0.18, 1.0, 1.05], r: [0, 0, -0.5], s: [0.18, 0.9, 0.1] }),
      ], 3);
      g.add(bolt);
      g.userData.animate = (st, t) => {
        bolt.visible = Math.sin(t * 13) > -0.2;
        g.children[0].rotation.y = Math.sin(t * 0.8) * 0.2;
      };
      return g;
    },
    // Kaybolan bulut platformu: aktifken rayın altında boşluk ve kırmızı uyarı
    fadingCloud: (k) => {
      const g = new THREE.Group();
      const bridge = k.mesh(Array.from({ length: 6 }, (_, i) => k.part(k.PRIM.sphereLow, 0xffffff, { p: [(i % 3 - 1) * 1.1, -0.3, (i < 3 ? -1 : 1) * 1.2], s: [1.4, 0.6, 1.4] })));
      const voidM = new THREE.Mesh(new THREE.CircleGeometry(1.9, 24), new THREE.MeshBasicMaterial({ color: 0x1a0a2a, transparent: true, opacity: 0.9 }));
      voidM.rotation.x = -Math.PI / 2;
      voidM.position.y = 0.05;
      const posts = k.glowMesh([k.part(k.PRIM.sphere, 0xff3a4a, { p: [-1.9, 0.9, 0], s: 0.35 }), k.part(k.PRIM.sphere, 0xff3a4a, { p: [1.9, 0.9, 0], s: 0.35 }), k.part(k.PRIM.cyl, 0xff3a4a, { p: [-1.9, 0.4, 0], s: [0.08, 0.8, 0.08] }), k.part(k.PRIM.cyl, 0xff3a4a, { p: [1.9, 0.4, 0], s: [0.08, 0.8, 0.08] })], 2.5);
      g.add(bridge, voidM, posts);
      g.userData.animate = (st, t) => {
        const o = st.open ?? (st.active ? 1 : 0);
        bridge.scale.setScalar(Math.max(0.01, 1 - o));
        voidM.scale.setScalar(Math.max(0.01, o));
        posts.visible = o > 0.3 && (st.locked || Math.sin(t * 10) > 0);
      };
      return g;
    },
    // Rüzgârın ittiği balon kümesi (rayları yatay keser)
    windBalloons: (k) => {
      const g = new THREE.Group();
      const cols = [0xff5a7a, 0xffc84a, 0x5ac8ff, 0xa87aff, 0x7aff9a];
      const parts = [];
      for (let i = 0; i < 7; i++) {
        const x = (i - 3) * 0.55;
        const y = 1.8 + Math.sin(i) * 0.6;
        parts.push(k.part(k.PRIM.sphere, cols[i % 5], { p: [x, y, (i % 2) * 0.4], s: [0.9, 1.05, 0.9] }));
        parts.push(k.part(k.PRIM.cyl, 0xffffff, { p: [x * 0.5, y * 0.5, 0], r: [0, 0, x * 0.2], s: [0.02, y, 0.02] }));
      }
      parts.push(...k.stripeParts(2.4, 0.5, 0.6, 0xff3a4a, 0xffffff, 6, [0, 0.3, 0]));
      g.add(k.mesh(parts));
      g.userData.animate = (st, t) => {
        g.children[0].position.y = Math.sin(t * 2.2) * 0.25;
        g.children[0].rotation.z = Math.sin(t * 1.7) * 0.08;
      };
      return g;
    },
  };
}

/** Gökyüzü balinası modeli (karşılaşma ve gösteri için ortak). */
export function buildSkyWhale(scale = 1) {
  const g = new THREE.Group();
  const body = kit.mesh([
    part(PRIM.sphere, 0x6a7ad8, { p: [0, 0, 0], s: [9, 7, 26] }),
    part(PRIM.sphere, 0xe8eaff, { p: [0, -1.6, 1], s: [7, 4.5, 22] }),
    part(PRIM.sphere, 0x5a68c0, { p: [0, 1.2, -8], s: [7.5, 6, 12] }),
  ]);
  g.add(body);
  const finL = kit.mesh([part(PRIM.sphere, 0x5a68c0, { p: [-6, -1.5, -2], s: [9, 0.8, 3.5] })]);
  const finR = kit.mesh([part(PRIM.sphere, 0x5a68c0, { p: [6, -1.5, -2], s: [9, 0.8, 3.5] })]);
  const tail = new THREE.Group();
  tail.position.set(0, 0, 12);
  tail.add(kit.mesh([part(PRIM.sphere, 0x5a68c0, { p: [0, 0, 4], s: [3, 2.5, 8] }), part(PRIM.sphere, 0x6a7ad8, { p: [0, 0, 8.5], s: [12, 0.7, 4] })]));
  const spots = kit.glowMesh(Array.from({ length: 14 }, (_, i) => part(PRIM.sphere, 0xaef4ff, { p: [(i % 2 ? 1 : -1) * (3.5 + (i % 3)), 1.5 + (i % 4) * 0.6, -8 + i * 1.3], s: 0.5 })), 2.5);
  const eye = kit.glowMesh([part(PRIM.sphere, 0xffffff, { p: [-3.8, 0.5, -10], s: 0.9 }), part(PRIM.sphere, 0xffffff, { p: [3.8, 0.5, -10], s: 0.9 })], 2);
  g.add(finL, finR, tail, spots, eye);
  g.scale.setScalar(scale);
  g.userData.animate = (t) => {
    tail.rotation.x = Math.sin(t * 1.4) * 0.35;
    finL.rotation.z = Math.sin(t * 1.4 + 1) * 0.25;
    finR.rotation.z = -Math.sin(t * 1.4 + 1) * 0.25;
    g.rotation.x = Math.sin(t * 1.4 - 0.5) * 0.04;
  };
  return g;
}
