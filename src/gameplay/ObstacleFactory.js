// Engel görselleri. Genel ve karşılaşma engelleri burada; biyoma özel engeller biyom modüllerindedir.
// Her üretici bir Object3D döndürür; obj.userData.animate(st, t, dt) durumu (open/active/locked/marker) yansıtır.
// Tehlike yalnızca renkle değil şekil ve animasyonla da okunur (yanıp sönen lambalar, uyarı şeritleri, sivri hatlar).
import * as THREE from 'three';
import { kit } from '../biomes/kit.js';
import { biomeObstacleBuilders } from '../biomes/index.js';

const { part, PRIM } = kit;

function lamp(x, y, z, color = 0xff2a2a, s = 0.22) {
  return part(PRIM.sphere, color, { p: [x, y, z], s });
}

const GENERIC = {
  barrier: (k) => {
    const g = new THREE.Group();
    g.add(k.mesh([...k.stripeParts(2.7, 0.45, 0.25, 0xff3a3a, 0xffffff, 7, [0, 1.3, 0]), ...k.stripeParts(2.7, 0.3, 0.25, 0xffffff, 0xff3a3a, 7, [0, 0.6, 0]), part(PRIM.box, 0x3a3a44, { p: [-1.3, 0.8, 0], s: [0.18, 1.6, 0.18] }), part(PRIM.box, 0x3a3a44, { p: [1.3, 0.8, 0], s: [0.18, 1.6, 0.18] })], { metal: true }));
    const lamps = k.glowMesh([lamp(-1.3, 1.75, 0), lamp(1.3, 1.75, 0)], 3);
    g.add(lamps);
    g.userData.animate = (st, t) => {
      lamps.visible = Math.sin(t * 9) > 0;
    };
    return g;
  },
  rock: (k) => {
    const g = new THREE.Group();
    const parts = [];
    for (let i = 0; i < 5; i++) parts.push(part(PRIM.dodeca, i % 2 ? 0x6a5a58 : 0x8a7a70, { p: [(i - 2) * 0.55, 0.7 + (i % 2) * 0.5, (i % 3 - 1) * 0.4], r: [i, i * 2, i * 0.5], s: 1.1 + (i % 3) * 0.35 }));
    parts.push(part(PRIM.octa, 0xffb04a, { p: [0.3, 1.9, 0.2], s: [0.3, 0.6, 0.3] }));
    g.add(k.mesh(parts, { flat: true }));
    return g;
  },
  brokenRail: (k) => {
    const g = new THREE.Group();
    const parts = [];
    parts.push(part(PRIM.box, 0x9a9aa8, { p: [-0.75, 0.9, 0.2], r: [0.9, 0.3, 0.2], s: [0.14, 0.2, 2.6] }));
    parts.push(part(PRIM.box, 0x9a9aa8, { p: [0.75, 0.7, -0.3], r: [-0.7, -0.4, -0.3], s: [0.14, 0.2, 2.2] }));
    parts.push(part(PRIM.box, 0x5a3a2a, { p: [0, 0.35, 0.6], r: [0.4, 0.5, 0.3], s: [2.4, 0.16, 0.38] }));
    parts.push(part(PRIM.box, 0x5a3a2a, { p: [0.2, 0.5, -0.5], r: [-0.5, -0.3, 0.6], s: [2.2, 0.16, 0.38] }));
    parts.push(part(PRIM.cone, 0xffd23a, { p: [0, 1.9, 0.6], s: [1.1, 0.95, 0.12] }));
    parts.push(part(PRIM.box, 0x1a1a1a, { p: [0, 1.85, 0.68], s: [0.12, 0.45, 0.04] }));
    g.add(k.mesh(parts, { metal: true }));
    const spark = k.glowMesh([lamp(-0.6, 1.5, 0.6, 0xffc04a, 0.15), lamp(0.6, 1.2, -0.2, 0xffc04a, 0.12)], 4);
    g.add(spark);
    g.userData.animate = (st, t) => {
      spark.visible = Math.sin(t * 23) > 0.3;
    };
    return g;
  },
  wreck: (k) => {
    const g = new THREE.Group();
    const parts = [part(PRIM.box, 0x7a4a3a, { p: [0, 1.25, 0], r: [0, 0, Math.PI / 2 - 0.15], s: [2.4, 2.6, 3.4] }), part(PRIM.box, 0x3a2a26, { p: [0.9, 1.4, 0], r: [0, 0, Math.PI / 2 - 0.15], s: [0.3, 2.8, 3.6] })];
    for (const z of [-1.1, 1.1]) for (const y of [0.6, 2.0]) parts.push(part(PRIM.cyl, 0x2a2630, { p: [1.25, y, z], r: [0, 0, Math.PI / 2], s: [0.8, 0.2, 0.8] }));
    parts.push(...k.stripeParts(2.4, 0.3, 0.1, 0xffd23a, 0x1a1a1a, 6, [0, 0.4, 1.75]));
    g.add(k.mesh(parts));
    return g;
  },
  shifter: (k) => {
    const g = new THREE.Group();
    g.add(k.mesh([part(PRIM.box, 0x5a6070, { p: [0, 1.2, 0], s: [2.5, 0.5, 2.2] }), ...k.stripeParts(2.5, 0.2, 0.05, 0xffd23a, 0x1a1a1a, 8, [0, 1.2, 1.12]), part(PRIM.box, 0x3a3a48, { p: [0, 2.0, 0], s: [1.6, 1.2, 1.4] }), part(PRIM.cone, 0xff5a3a, { p: [0, 3.0, 0], s: [0.9, 0.8, 0.9] })], { metal: true }));
    const under = k.glowMesh([part(PRIM.cyl, 0x5fe8ff, { p: [0, 0.85, 0], s: [1.8, 0.08, 1.6] })], 2.5);
    g.add(under);
    g.userData.animate = (st, t) => {
      g.children[0].position.y = Math.sin(t * 3) * 0.12;
      under.scale.setScalar(0.85 + Math.sin(t * 8) * 0.1);
    };
    return g;
  },
  gate: (k) => {
    const g = new THREE.Group();
    g.add(k.mesh([part(PRIM.box, 0x3a3a48, { p: [-1.55, 1.7, 0], s: [0.3, 3.4, 0.4] }), part(PRIM.box, 0x3a3a48, { p: [1.55, 1.7, 0], s: [0.3, 3.4, 0.4] }), part(PRIM.box, 0x3a3a48, { p: [0, 3.5, 0], s: [3.5, 0.35, 0.45] })], { metal: true }));
    const left = k.mesh([...k.stripeParts(1.4, 2.8, 0.2, 0xff4a3a, 0xf0f0f0, 4, [0, 0, 0])]);
    const right = k.mesh([...k.stripeParts(1.4, 2.8, 0.2, 0xf0f0f0, 0xff4a3a, 4, [0, 0, 0])]);
    left.position.set(-0.7, 1.7, 0);
    right.position.set(0.7, 1.7, 0);
    const light = k.glowMesh([lamp(0, 3.5, 0.3, 0xffffff, 0.3)], 3);
    g.add(left, right, light);
    const red = new THREE.Color(0xff2a2a).multiplyScalar(3);
    const green = new THREE.Color(0x4aff6a).multiplyScalar(2);
    light.material = light.material.clone();
    g.userData.animate = (st) => {
      const o = st.open;
      left.position.x = -0.7 - (1 - o) * 1.35;
      right.position.x = 0.7 + (1 - o) * 1.35;
      light.material.color.copy(o > 0.5 ? red : green);
    };
    return g;
  },
  crate: (k) => {
    const g = new THREE.Group();
    const parts = [part(PRIM.box, 0xa8743a, { p: [0, 1.1, 0], s: 2.2 })];
    for (const x of [-1, 1]) for (const y of [0, 2.2]) parts.push(part(PRIM.box, 0x4a4a52, { p: [x * 1.05, y, 0], s: [0.2, 0.2, 2.3] }));
    parts.push(part(PRIM.box, 0x7a5028, { p: [0, 1.1, 1.11], r: [0, 0, 0.78], s: [0.25, 2.9, 0.04] }));
    g.add(k.mesh(parts));
    return g;
  },
  creature: (k) => {
    const g = new THREE.Group();
    const body = k.mesh([
      part(PRIM.sphere, 0x8a5ad8, { p: [0, 1.3, 0], s: [2.2, 1.9, 2.0] }),
      part(PRIM.sphere, 0xb88aff, { p: [0, 1.0, 0.5], s: [1.4, 1.1, 1.2] }),
      part(PRIM.cone, 0xffd36b, { p: [-0.6, 2.4, 0], r: [0, 0, 0.4], s: [0.3, 0.8, 0.3] }),
      part(PRIM.cone, 0xffd36b, { p: [0.6, 2.4, 0], r: [0, 0, -0.4], s: [0.3, 0.8, 0.3] }),
      part(PRIM.capsule, 0x6a3ab8, { p: [-0.6, 0.35, 0.2], s: [0.35, 0.3, 0.35] }),
      part(PRIM.capsule, 0x6a3ab8, { p: [0.6, 0.35, 0.2], s: [0.35, 0.3, 0.35] }),
    ]);
    const eyes = k.glowMesh([part(PRIM.sphere, 0xfff2a0, { p: [-0.4, 1.6, 0.95], s: 0.38 }), part(PRIM.sphere, 0xfff2a0, { p: [0.4, 1.6, 0.95], s: 0.38 })], 2.5);
    g.add(body, eyes);
    g.userData.animate = (st, t) => {
      body.position.y = Math.abs(Math.sin(t * 5)) * 0.35;
      eyes.position.y = body.position.y;
      eyes.scale.y = Math.sin(t * 2.3) > 0.95 ? 0.1 : 1;
    };
    return g;
  },
  sentinel: (k) => {
    const g = new THREE.Group();
    const orb = k.mesh([part(PRIM.sphere, 0x2a2a36, { p: [0, 2, 0], s: 2 }), part(PRIM.torus, 0x8a8aa0, { p: [0, 2, 0], r: [Math.PI / 2, 0, 0], s: [3.2, 3.2, 2] })], { metal: true });
    const eye = k.glowMesh([part(PRIM.sphere, 0xff3a4a, { p: [0, 2, 0.85], s: [0.7, 0.7, 0.35] })], 3.5);
    g.add(orb, eye);
    g.userData.animate = (st, t) => {
      orb.rotation.z = t * 1.5;
      eye.scale.setScalar(st.locked ? 1.3 : 0.8 + Math.sin(t * 6) * 0.15);
      g.position.y = Math.sin(t * 2) * 0.2;
    };
    return g;
  },
  oncoming: (k) => {
    const g = new THREE.Group();
    g.add(k.mesh([part(PRIM.box, 0x2a2436, { p: [0, 1.9, -2], s: [2.4, 2.6, 7] }), part(new THREE.CylinderGeometry(1, 1, 3, 18).rotateX(Math.PI / 2), 0x3a3048, { p: [0, 2.2, 1.6] }), part(PRIM.box, 0x1a1420, { p: [0, 0.8, -2], s: [2.2, 0.6, 7.2] }), ...Array.from({ length: 5 }, (_, i) => part(PRIM.box, 0x8a8aa0, { p: [(i - 2) * 0.42, 0.6, 3.2], r: [0.7, 0, 0], s: [0.12, 0.9, 0.1] }))], { metal: true }));
    const light = k.glowMesh([part(PRIM.cyl, 0xfff4c0, { p: [0, 3.1, 3.15], r: [Math.PI / 2, 0, 0], s: [0.7, 0.1, 0.7] }), lamp(-0.9, 1.2, 3.2, 0xff3a3a, 0.2), lamp(0.9, 1.2, 3.2, 0xff3a3a, 0.2)], 4);
    g.add(light, k.halo(0xfff0c0, 5, 0.7));
    g.children[2].position.set(0, 3.1, 3.4);
    return g;
  },
  crossTrainGeneric: (k) => {
    const g = new THREE.Group();
    g.add(k.mesh([part(PRIM.box, 0x4a5a7a, { p: [0, 2, 0], s: [8.4, 2.6, 2.4] }), part(PRIM.box, 0x2a3040, { p: [0, 0.8, 0], s: [8.2, 0.5, 2] }), ...Array.from({ length: 6 }, (_, i) => part(PRIM.box, 0x1a2030, { p: [-3.5 + i * 1.4, 2.4, 1.21], s: [0.9, 0.8, 0.02] }))], { metal: true }));
    g.add(k.glowMesh([part(PRIM.box, 0xffe08a, { p: [0, 1.4, 1.22], s: [8.2, 0.12, 0.02] }), lamp(-4.2, 2.2, 0, 0xffffff, 0.35), lamp(4.2, 2.2, 0, 0xffffff, 0.35)], 3));
    return g;
  },
  // ---------------- karşılaşma engelleri
  whaleTail: (k) => {
    const g = new THREE.Group();
    const tail = new THREE.Group();
    tail.add(k.mesh([part(PRIM.sphere, 0x5a68c0, { p: [0, 3, 0], s: [1.6, 6, 1.6] }), part(PRIM.sphere, 0x6a7ad8, { p: [0, 0.4, 0], s: [5.2, 0.6, 2.2] }), part(PRIM.sphere, 0xe8eaff, { p: [0, 0.6, 0.4], s: [3.6, 0.3, 1.4] })]));
    tail.add(k.glowMesh([part(PRIM.sphere, 0xaef4ff, { p: [-1.2, 0.8, 0.9], s: 0.3 }), part(PRIM.sphere, 0xaef4ff, { p: [1.2, 0.8, 0.9], s: 0.3 })], 2.5));
    g.add(tail);
    g.userData.animate = (st, t) => {
      const o = st.open;
      tail.position.y = (1 - o) * 7 + Math.sin(t * 3) * 0.2 * (1 - o);
      tail.rotation.x = (1 - o) * -0.6;
    };
    return g;
  },
  ghostCrossing: (k) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(
      kit.merge([part(PRIM.box, 0x7affc8, { p: [0, 1.9, 0], s: [3.4, 2.4, 2.2] }), part(new THREE.CylinderGeometry(0.9, 0.9, 2.4, 16).rotateZ(Math.PI / 2), 0x9affd8, { p: [0.4, 2.1, 0] }), part(PRIM.cyl, 0x7affc8, { p: [1.2, 3.4, 0], s: [0.5, 1.2, 0.5] })]),
      kit.ghostMaterial(),
    );
    g.add(m, k.glowMesh([lamp(1.75, 2.1, 0, 0xd8fff0, 0.4)], 4));
    g.userData.animate = (st, t) => {
      m.position.y = Math.sin(t * 4) * 0.15;
    };
    return g;
  },
  leviathanWave: (k) => {
    const g = new THREE.Group();
    const wave = k.mesh(Array.from({ length: 7 }, (_, i) => part(PRIM.sphereLow, i % 2 ? 0x2a7ab0 : 0x3a9ad0, { p: [(i - 3) * 0.45, 1.2 + Math.sin(i) * 0.3, (i % 2) * 0.4], s: [1.3, 2.8, 1.4] })), { flat: true });
    const foam = k.glowMesh(Array.from({ length: 5 }, (_, i) => part(PRIM.sphereLow, 0xdffbff, { p: [(i - 2) * 0.6, 2.7, 0.3], s: [0.7, 0.4, 0.7] })), 1.6);
    g.add(wave, foam);
    g.userData.animate = (st, t) => {
      const o = Math.max(0.05, st.open);
      wave.scale.set(1, o, 1);
      foam.position.y = (o - 1) * 2.7 + Math.sin(t * 5) * 0.1;
      foam.visible = o > 0.2;
    };
    return g;
  },
  dragonFire: (k) => {
    const g = new THREE.Group();
    const core = k.glowMesh([part(PRIM.ico, 0xffb04a, { p: [0, 1.2, 0], s: 2.2 })], 3);
    const shell = k.mesh([part(PRIM.ico, 0x6a2a1a, { p: [0, 1.2, 0], s: 2.0 })], { flat: true });
    g.add(shell, core, k.halo(0xff7a2a, 6, 0.8));
    g.children[2].position.y = 1.2;
    g.userData.animate = (st, t) => {
      core.rotation.y = t * 3;
      shell.rotation.x = t * 2;
      core.scale.setScalar(1 + Math.sin(t * 20) * 0.08);
    };
    return g;
  },
};

export class ObstacleFactory {
  constructor() {
    this.builders = { ...GENERIC, ...biomeObstacleBuilders() };
    this.pools = new Map();
  }

  create(type) {
    const pool = this.pools.get(type);
    if (pool && pool.length) return pool.pop();
    const b = this.builders[type] || this.builders.barrier;
    let obj;
    try {
      obj = b(kit);
    } catch (err) {
      console.error(`[ObstacleFactory] "${type}" oluşturulamadı:`, err);
      obj = GENERIC.barrier(kit);
    }
    obj.userData.type = type;
    return obj;
  }

  release(obj) {
    const type = obj.userData.type;
    if (!this.pools.has(type)) this.pools.set(type, []);
    obj.visible = false;
    this.pools.get(type).push(obj);
  }
}
