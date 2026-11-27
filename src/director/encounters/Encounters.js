// Özel karşılaşmaların (set-piece) görsel tarafı. Engeller desen üreticisi tarafından üretilir;
// burada karşılaşmanın dev görsel karakteri ve atmosferi yönetilir.
import * as THREE from 'three';
import { kit } from '../../biomes/kit.js';
import { buildSkyWhale } from '../../biomes/clouds/index.js';
import { buildLocomotive } from '../../train/Locomotive.js';

const { part, PRIM } = kit;

/** Gökyüzü balinası trenin yanında yüzer; kuyruğu raylara iner. */
export function skyWhaleEncounter(ctx) {
  const whale = buildSkyWhale(0.7);
  const side = Math.random() < 0.5 ? -1 : 1;
  ctx.scene.add(whale);
  let t = 0;
  ctx.bus.emit('sfx', { id: 'whaleSong' });
  return {
    update(dt) {
      t += dt;
      const z = ctx.trainPos().z - 30 - Math.sin(t * 0.3) * 20;
      whale.position.set(side * (22 + Math.sin(t * 0.5) * 3), 14 + Math.sin(t * 0.8) * 2, z);
      whale.userData.animate(t);
      if (Math.random() < 0.1) ctx.particles.glow.emit({ x: whale.position.x, y: whale.position.y - 3, z: whale.position.z + 8, count: 4, speed: 2, color: 0xaef4ff, life: 1.5, size: 0.5, gravity: 2 });
    },
    end() {
      ctx.scene.remove(whale);
    },
  };
}

/** Hayalet lokomotif yan rayda paralel gider, ara sıra rayları keser (kesme engelleri üreticiden). */
export function ghostLocoEncounter(ctx) {
  const loco = buildLocomotive();
  const ghost = kit.ghostMaterial();
  loco.group.traverse((o) => {
    if (o.isMesh) o.material = ghost;
  });
  const side = Math.random() < 0.5 ? -1 : 1;
  const trackGlow = kit.glowMesh([part(PRIM.box, 0x7affc8, { p: [-0.75, 0.2, 0], s: [0.1, 0.1, 200] }), part(PRIM.box, 0x7affc8, { p: [0.75, 0.2, 0], s: [0.1, 0.1, 200] })], 1.6);
  ctx.scene.add(loco.group, trackGlow);
  let t = 0;
  let angle = 0;
  ctx.bus.emit('sfx', { id: 'whoosh' });
  return {
    update(dt) {
      t += dt;
      const tp = ctx.trainPos();
      angle += ctx.speed() * dt * 1.2;
      loco.animate(angle);
      loco.group.position.set(side * 11.5, Math.sin(t * 3) * 0.1, tp.z - 18 + Math.sin(t * 0.7) * 12);
      trackGlow.position.set(side * 11.5, 0, tp.z - 60);
      if (Math.random() < 0.3) {
        const p = loco.group.position;
        ctx.particles.soft.emit({ x: p.x, y: 4.6, z: p.z - 4, count: 2, speed: 2, dir: [0, 1, 1], color: 0x9affd8, life: 1.2, size: 1, sizeEnd: 3, alpha: 0.4, gravity: -0.5 });
      }
    },
    end() {
      ctx.scene.remove(loco.group, trackGlow);
    },
  };
}

/** Okyanus Leviathanı: dev yılansı gövde rayların yanında dalgalanır. */
export function leviathanEncounter(ctx) {
  const segs = [];
  const g = new THREE.Group();
  const bodyMat = kit.std();
  for (let i = 0; i < 18; i++) {
    const s = 3.4 - Math.abs(i - 6) * 0.12;
    const m = new THREE.Mesh(kit.merge([part(PRIM.sphere, 0x1a4a6a, { s: [s, s, s * 1.3] }), part(PRIM.cone, 0x2a7aa0, { p: [0, s * 0.55, 0], s: [s * 0.25, s * 0.6, s * 0.25] })]), bodyMat);
    g.add(m);
    segs.push(m);
  }
  const eyes = kit.glowMesh([part(PRIM.sphere, 0x8ff3ff, { p: [-1.2, 1.2, -2], s: 0.6 }), part(PRIM.sphere, 0x8ff3ff, { p: [1.2, 1.2, -2], s: 0.6 })], 3);
  segs[0].add(eyes);
  const side = Math.random() < 0.5 ? -1 : 1;
  ctx.scene.add(g);
  let t = 0;
  ctx.bus.emit('sfx', { id: 'roar' });
  return {
    update(dt) {
      t += dt;
      const tp = ctx.trainPos();
      for (let i = 0; i < segs.length; i++) {
        const ph = t * 1.6 - i * 0.45;
        segs[i].position.set(side * (17 + Math.sin(ph * 0.5) * 4), -3 + Math.sin(ph) * 6, tp.z - 40 + i * 5.5 + Math.sin(t * 0.4) * 15);
      }
      if (Math.random() < 0.25) {
        const p = segs[3].position;
        ctx.particles.soft.emit({ x: p.x, y: 0, z: p.z, count: 6, speed: 4, spread: [1, 0.3, 1], dir: [0, 1.5, 0], color: 0xdffbff, life: 1, size: 1.2, sizeEnd: 2.6, gravity: 6, alpha: 0.7 });
      }
    },
    end() {
      ctx.scene.remove(g);
    },
  };
}

/** Mekanik ejderha trenin üzerinde uçar; ateş topları üreticiden düşer. */
export function mechDragonEncounter(ctx) {
  const g = new THREE.Group();
  const body = kit.mesh([
    part(PRIM.capsule, 0x3a3a48, { r: [Math.PI / 2, 0, 0], s: [2.4, 6, 2.4] }),
    part(PRIM.cone, 0x4a4a5a, { p: [0, 0.4, -6.5], r: [-Math.PI / 2, 0, 0], s: [1.8, 3.4, 1.6] }),
    ...Array.from({ length: 6 }, (_, i) => part(PRIM.cone, 0xb08040, { p: [0, 1.4, -3 + i * 1.4], s: [0.4, 1.2, 0.6] })),
    part(PRIM.capsule, 0x3a3a48, { p: [0, -0.2, 6], r: [Math.PI / 2, 0, 0], s: [0.9, 6, 0.9] }),
  ], { metal: true });
  const wingGeo = kit.merge([part(PRIM.box, 0x5a5a6a, { p: [4.5, 0, 0], s: [9, 0.2, 3.6] }), ...Array.from({ length: 4 }, (_, i) => part(PRIM.box, 0xb08040, { p: [1.5 + i * 2.2, 0.15, 0], r: [0, 0.3, 0], s: [0.25, 0.25, 4.2] }))]);
  const wingL = new THREE.Mesh(wingGeo, kit.metal());
  const wingR = new THREE.Mesh(wingGeo, kit.metal());
  wingR.scale.x = -1;
  wingL.position.set(1.2, 0.8, -1);
  wingR.position.set(-1.2, 0.8, -1);
  const eyes = kit.glowMesh([part(PRIM.sphere, 0xff6a2a, { p: [-0.7, 1.0, -7.4], s: 0.45 }), part(PRIM.sphere, 0xff6a2a, { p: [0.7, 1.0, -7.4], s: 0.45 })], 4);
  const core = kit.glowMesh([part(PRIM.sphere, 0xffa040, { p: [0, -0.6, -1], s: [1.4, 0.8, 2.6] })], 2.5);
  g.add(body, wingL, wingR, eyes, core);
  g.rotation.y = Math.PI;
  ctx.scene.add(g);
  let t = 0;
  ctx.bus.emit('sfx', { id: 'roar' });
  return {
    update(dt) {
      t += dt;
      const tp = ctx.trainPos();
      g.position.set(Math.sin(t * 0.6) * 8, 22 + Math.sin(t * 1.3) * 2, tp.z - 70 + Math.sin(t * 0.35) * 20);
      g.rotation.z = Math.sin(t * 0.6) * 0.25;
      g.rotation.y = Math.PI + Math.cos(t * 0.6) * 0.2;
      const flap = Math.sin(t * 4) * 0.55;
      wingL.rotation.z = flap;
      wingR.rotation.z = -flap;
      if (Math.random() < 0.35) ctx.particles.glow.emit({ x: g.position.x, y: g.position.y - 1, z: g.position.z + 5, count: 3, speed: 3, dir: [0, -0.5, 1], color: 0xff8a2a, color2: 0xffd36b, life: 0.8, size: 0.6, gravity: 4 });
    },
    end() {
      ctx.scene.remove(g);
    },
  };
}

/** Kozmik Kapı: trenin etrafında art arda yıldız halkaları; doğru makas kararları halka bonusları verir. */
export function cosmicGateEncounter(ctx) {
  const g = new THREE.Group();
  const ringGeo = new THREE.TorusGeometry(11, 0.4, 10, 60);
  const mats = [0xb49bff, 0x7fd8ff, 0xffd890].map((c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.4) }));
  const rings = [];
  for (let i = 0; i < 8; i++) {
    const r = new THREE.Mesh(ringGeo, mats[i % 3]);
    rings.push(r);
    g.add(r);
  }
  ctx.scene.add(g);
  ctx.sky.auroraTarget = 1;
  ctx.sky.uniforms.uAuroraColor.value.set(0xb49bff);
  let t = 0;
  ctx.bus.emit('sfx', { id: 'chime' });
  return {
    update(dt) {
      t += dt;
      const tp = ctx.trainPos();
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        let z = r.userData.z ?? tp.z - 40 - i * 55;
        if (z > tp.z + 20) z -= rings.length * 55;
        r.userData.z = z;
        r.position.set(0, 6, z);
        r.rotation.z = t * (i % 2 ? 0.5 : -0.5);
      }
    },
    end() {
      ctx.scene.remove(g);
      ctx.sky.auroraTarget = 0;
    },
  };
}

export const ENCOUNTERS = {
  skyWhale: skyWhaleEncounter,
  ghostLoco: ghostLocoEncounter,
  leviathan: leviathanEncounter,
  mechDragon: mechDragonEncounter,
  cosmicGate: cosmicGateEncounter,
};
