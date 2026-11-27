// Biyom modülleri için duman testi (WebGL gerektirmez): inşa, chunk doldurma, güncelleme, gösteri,
// yolcu ve engel görsellerinin üretimi. Her yeni biyom modülü bu testten geçmelidir.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { BIOME_CLASSES } from '../../src/biomes/index.js';
import { BIOMES, MICRO_BIOMES } from '../../src/config/biomeConfig.js';
import { biomeKinds } from '../../src/gameplay/ObstacleCatalog.js';
import { kit } from '../../src/biomes/kit.js';
import { Random } from '../../src/core/Random.js';
import { CHUNK_LENGTH } from '../../src/config/gameConfig.js';

// Node ortamında canvas yok — doku üreten yardımcıları sahte belgeyle besle
if (typeof globalThis.document === 'undefined') {
  const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : typeof k === 'string' && k.startsWith('create') ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => ((t[k] = v), true) });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }) };
}

function makeView(scene) {
  const camera = new THREE.PerspectiveCamera(60, 1.6, 0.3, 1400);
  camera.position.set(0, 5, 10);
  return { camera, scene, speed: 24, trainD: 0, trainPos: new THREE.Vector3(), bus: { emit() {} }, particles: null, rng: new Random(1) };
}

const ids = [...Object.keys(BIOMES), ...Object.keys(MICRO_BIOMES)];

describe('Biyom modülleri', () => {
  for (const id of ids) {
    it(`${id}: modül kayıtlı ve inşa edilebilir`, () => {
      const Cls = BIOME_CLASSES[id];
      expect(Cls, `src/biomes/${id}/index.js veya MicroBiomes.js eksik`).toBeTruthy();
      const scene = new THREE.Scene();
      const b = new Cls(id, scene);
      b.build();
      expect(b.kinds.length, 'en az 3 prop türü').toBeGreaterThanOrEqual(MICRO_BIOMES[id] ? 2 : 3);
      const rng = new Random(7);
      for (let slot = 0; slot < 3; slot++) b.populate(slot, slot * CHUNK_LENGTH, (slot + 1) * CHUNK_LENGTH, rng);
      const filled = b.kinds.filter((k) => k.counts.slice(0, 3).some((n) => n > 0)).length;
      expect(filled, 'prop türlerinin çoğu doldurulmalı').toBeGreaterThanOrEqual(Math.min(2, b.kinds.length));
      b.setVisible(true);
      const view = makeView(scene);
      for (let i = 0; i < 30; i++) {
        view.camera.position.z -= 1;
        b.update(1 / 30, i / 30, view);
      }
      b.clear(0);
      b.hideBeyond(-500);
      b.startReveal(-500);
      b.update(0.5, 2, view);
      if (!MICRO_BIOMES[id]) expect(b.farItems.length, 'uzak katman').toBeGreaterThan(0);
      b.dispose();
    });

    if (BIOMES[id]) {
      it(`${id}: 3 yolcu türü, bütün biyom engelleri ve gösteri`, () => {
        const Cls = BIOME_CLASSES[id];
        expect(Cls.passengers?.length).toBeGreaterThanOrEqual(3);
        for (const p of Cls.passengers) {
          expect(p.name).toBeTruthy();
          const obj = p.build(kit);
          expect(obj).toBeInstanceOf(THREE.Object3D);
        }
        for (const kind of biomeKinds(id)) {
          const builder = Cls.obstacles?.[kind.id];
          expect(builder, `engel görseli eksik: ${kind.id}`).toBeTypeOf('function');
          const obj = builder(kit);
          expect(obj).toBeInstanceOf(THREE.Object3D);
          const st = { x: 0, y: 0, d: 0, active: true, visible: true, marker: true, open: 0.5, phase: 0.3, locked: false };
          obj.userData.animate?.(st, 1.2, 0.016);
        }
        const scene = new THREE.Scene();
        const b = new Cls(id, scene);
        b.build();
        const view = makeView(scene);
        const sp = b.createSpectacle(view);
        expect(sp, 'biyom gösterisi').toBeTruthy();
        let alive = true;
        for (let i = 0; i < 120 && alive; i++) alive = sp.update(1 / 10);
        sp.dispose();
      });
    }
  }
});
