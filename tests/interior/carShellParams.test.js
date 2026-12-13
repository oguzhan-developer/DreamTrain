import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { collectCarParams } from '../../tools/blender/carParams.mjs';
import { CAR } from '../../src/interior/TrainLayout.js';

// Blender kabuk modelleri (kabuk_<tip>) tools/blender/car_params.json'dan üretilir: kod değişirse JSON eskimiş olur.
describe('vagon kabuğu parametreleri', () => {
  const live = collectCarParams();
  const file = JSON.parse(readFileSync(new URL('../../tools/blender/car_params.json', import.meta.url), 'utf8'));

  it('car_params.json oyun kodundan üretilenle aynı (güncellemek için: node tools/blender/dump_car_params.mjs)', () => {
    expect(file.shells).toEqual(live.shells);
    expect(file.car).toEqual(live.car);
  });

  it('her vagon tipinin kabuk modeli ve pencereleri (camlar) tanımlı', () => {
    for (const key of ['cab', 'boiler', 'passenger', 'dining', 'observation', 'collection', 'collection_son', 'vip', 'post', 'freight']) {
      const s = live.shells[key];
      expect(s, key).toBeTruthy();
      expect(s.panes.length).toBe(s.windows.length * 2);
      expect(s.ends.length).toBe(2);
      for (const p of s.panes) expect(Math.abs(p.z) + p.w / 2).toBeLessThan(s.len / 2);
    }
  });

  it('kapı açıklığı CAR.doorHalf ile aynı', () => {
    expect(live.car.doorHalf).toBe(CAR.doorHalf);
  });
});
