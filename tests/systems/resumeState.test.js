import { describe, it, expect } from 'vitest';
import { normalizeResume, RESUME_VERSION } from '../../src/systems/ResumeState.js';

describe('normalizeResume', () => {
  it('boş/bozuk kayıt null döner', () => {
    expect(normalizeResume(null)).toBe(null);
    expect(normalizeResume('x')).toBe(null);
  });
  it('v2 kaydı olduğu gibi döner', () => {
    const d = { v: RESUME_VERSION, dist: 500, seed: 42, cars: ['cab', 'boiler'] };
    expect(normalizeResume(d)).toBe(d);
  });
  it('v1 kaydını güvenle dönüştürür', () => {
    const d = normalizeResume({ v: 1, stopName: 'Ay', dist: 1200, lives: 2, cars: { passenger: 2, observation: true, collection: false }, npcs: [{ variant: 'normal', destIn: 2 }] });
    expect(d.v).toBe(RESUME_VERSION);
    expect(d.legacy).toBe(true);
    expect(d.cars).toEqual(['cab', 'boiler', 'passenger', 'passenger', 'observation']);
    expect(d.npcs[0]).toMatchObject({ variant: 'normal', destIn: 2, carIdx: null, lookId: null });
    expect(d.lives).toBe(2);
    expect(d.tasks).toEqual([]);
    expect(d.seed).toBe(null);
  });
});
