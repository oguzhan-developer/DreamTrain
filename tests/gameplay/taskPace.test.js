import { describe, it, expect } from 'vitest';
import { taskPace, TASK_PACE } from '../../src/interior/InteriorGame.js';

describe('Görev temposu', () => {
  it('başta seyrek, zamanla sıklaşır', () => {
    const a = taskPace(0);
    const b = taskPace(300);
    expect(a.gap).toBe(TASK_PACE.gapStart);
    expect(a.max).toBe(1);
    expect(b.gap).toBeLessThan(a.gap);
  });

  it('tavanı aşmaz', () => {
    for (const t of [TASK_PACE.rampSec, 1200, 99999]) {
      const p = taskPace(t);
      expect(p.gap).toBe(TASK_PACE.gapEnd);
      expect(p.max).toBe(TASK_PACE.maxEnd);
    }
  });
});
