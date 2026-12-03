import { describe, it, expect } from 'vitest';
import { STOP, stopThroat } from '../../src/gameplay/StopSystem.js';
import { GAME } from '../../src/config/gameConfig.js';

describe('durak boğazı', () => {
  it('birleşme peron rampasından önce biter, ayrılma sonra başlar', () => {
    const t = stopThroat(1000);
    expect(t.mergeEnd - t.mergeStart).toBe(STOP.throatLen);
    expect(t.mergeEnd).toBeLessThan(1000 - STOP.length + 6 - 3.3);
    expect(t.exitStart).toBeGreaterThan(1000 + 6 + 3.3);
    expect(t.exitEnd - t.exitStart).toBe(STOP.throatLen);
  });
  it('engelsiz bölge boğaz girişinden bir makas çaprazı kadar önce başlar', () => {
    const t = stopThroat(1000);
    expect(1000 - STOP.zoneBefore + GAME.crossoverLength).toBeLessThan(t.mergeStart);
    expect(t.exitEnd).toBeLessThan(1000 + STOP.zoneAfter);
  });
});
