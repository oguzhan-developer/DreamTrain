// Vagon kabuğu parametrelerini koddan çıkarır (CarBuilder'ın gerçekten kurduğu değerler; elle kopyalama yok).
// Kullanım: node tools/blender/dump_car_params.mjs  -> tools/blender/car_params.json
// tests/interior/carShellParams.test.js aynı fonksiyonla JSON'un güncel olduğunu denetler.
import * as THREE from 'three';
import { CAR, CAR_TYPES } from '../../src/interior/TrainLayout.js';
import { TRAIN_SKINS } from '../../src/train/TrainSkins.js';
import { buildCar, shellKey } from '../../src/interior/CarBuilder.js';

// buildCar canvas dokusu yaratır (sinyal panosu, kırık cam): düğümde sahte bir document yeter.
function stubDocument() {
  if (globalThis.document) return;
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k, v) => ((t[k] = v), true) });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
}

const r4 = (n) => Math.round(n * 1e4) / 1e4;

export function collectCarParams() {
  stubDocument();
  const skin = TRAIN_SKINS.brass;
  const tex = { texture: new THREE.Texture() };
  const out = {
    _doc: 'Üretici: node tools/blender/dump_car_params.mjs. Elle düzenlemeyin. Eksen: x yanal, z vagon boyu (ön -len/2), dikey zeminden.',
    car: {
      height: CAR.height, winSill: CAR.winSill, winTop: CAR.winTop, wall: CAR.wall, doorHalf: CAR.doorHalf,
      outerExtra: r4(CAR.outerHalf - CAR.halfWidth), gap: CAR.gap, floorY: CAR.floorY,
    },
    shells: {},
  };
  let id = 1;
  for (const type of Object.keys(CAR_TYPES)) {
    const variants = type === 'collection' ? [{ rearDoor: true }, { rearDoor: false }] : [{}];
    for (const extra of variants) {
      const car = { id: id++, type, len: CAR_TYPES[type].len, hw: CAR_TYPES[type].hw || CAR.halfWidth, blockers: [], ...extra };
      const view = buildCar(car, skin, tex, {});
      const sp = view.shellSpec;
      const key = shellKey(type, sp);
      out.shells[key] = {
        type, len: sp.len, hw: sp.hw, oh: r4(sp.hw + (CAR.outerHalf - CAR.halfWidth)),
        windows: sp.windows.map(r4), winW: sp.winW, glassRoof: sp.glassRoof,
        ends: sp.ends.map((e) => ({ z: e.z, kind: e.kind })),
        panes: view.panes.map((p) => ({ side: p.side, z: r4(p.z), w: r4(p.mesh.geometry.parameters.width) })),
      };
    }
  }
  return out;
}
