import { describe, it, expect } from 'vitest';
import { DreamFocus } from '../../src/gameplay/DreamFocus.js';
import { GAME, FOCUS_GAIN } from '../../src/config/gameConfig.js';

describe('Rüya Odağı (tren içi)', () => {
  it('yalnızca tren içi başarılarla dolar', () => {
    expect(FOCUS_GAIN.crystal).toBe(0);
    expect(FOCUS_GAIN.passenger).toBe(0);
    expect(FOCUS_GAIN.task).toBeGreaterThan(0);
    expect(FOCUS_GAIN.onTime).toBeGreaterThan(0);
  });

  it('etkinken zaman ~%40 yavaş akar ve süre dolunca normale döner', () => {
    const f = new DreamFocus();
    f.gain(100);
    expect(f.ready).toBe(true);
    f.activate();
    f.update(GAME.focusDuration / 2);
    expect(f.timeScale).toBeCloseTo(GAME.focusTimeScale);
    expect(GAME.focusTimeScale).toBeCloseTo(0.6);
    f.update(GAME.focusDuration);
    expect(f.active).toBe(false);
    expect(f.timeScale).toBe(1);
  });
});
