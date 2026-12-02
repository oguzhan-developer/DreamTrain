import { describe, it, expect } from 'vitest';
import { taskPace, TASK_PACE, tourDuration } from '../../src/interior/InteriorGame.js';

describe('Görev temposu', () => {
  it('işletme temposu: görevler arası en az 120 sn, aynı anda en fazla 1', () => {
    for (const t of [0, 300, 900, 5000]) {
      const p = taskPace(t);
      expect(p.gap).toBeGreaterThanOrEqual(120);
      expect(p.max).toBe(1);
    }
    expect(taskPace(0).gap).toBe(TASK_PACE.gapStart);
  });

  it('tavanı aşmaz', () => {
    for (const t of [TASK_PACE.rampSec, 1200, 99999]) {
      const p = taskPace(t);
      expect(p.gap).toBe(TASK_PACE.gapEnd);
      expect(p.max).toBe(TASK_PACE.maxEnd);
    }
  });

  it('bilet turu süresi yolcu sayısıyla uzar, en az 90 sn', () => {
    expect(tourDuration(1)).toBe(90);
    expect(tourDuration(5)).toBe(150);
  });
});
