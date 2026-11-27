import { describe, it, expect } from 'vitest';
import { BiomePlan } from '../../src/world/BiomePlan.js';
import { Random } from '../../src/core/Random.js';
import { MAIN_BIOME_IDS, BIOMES, MICRO_BIOMES, SECRET_IDS } from '../../src/config/biomeConfig.js';
import { CHUNK_LENGTH } from '../../src/config/gameConfig.js';

describe('Biyom planı', () => {
  it('en az 12 ana biyom tanımlı ve hepsi farklı paletlere sahip', () => {
    expect(MAIN_BIOME_IDS.length).toBeGreaterThanOrEqual(12);
    const skies = new Set(MAIN_BIOME_IDS.map((id) => BIOMES[id].palette.skyTop + '-' + BIOMES[id].palette.fogColor));
    expect(skies.size).toBe(MAIN_BIOME_IDS.length);
    const grounds = new Set(MAIN_BIOME_IDS.map((id) => BIOMES[id].ground.pattern));
    expect(grounds.size).toBe(MAIN_BIOME_IDS.length);
  });

  it('segmentler bitişik ve chunk hizalı', () => {
    const p = new BiomePlan(new Random(9));
    p.ensure(60000);
    for (let i = 1; i < p.segments.length; i++) {
      expect(p.segments[i].start).toBe(p.segments[i - 1].end);
      expect(p.segments[i].start % CHUNK_LENGTH).toBe(0);
    }
  });

  it('ana biyomlar 12\'lik torbadan gelir; döngü bitince loop artar ve aynı biyom arka arkaya gelmez', () => {
    const p = new BiomePlan(new Random(5));
    p.ensure(120000);
    const mains = p.segments.filter((s) => !s.micro);
    const first12 = new Set(mains.slice(0, 12).map((s) => s.id));
    expect(first12.size).toBe(12);
    for (let i = 1; i < mains.length; i++) expect(mains[i].id).not.toBe(mains[i - 1].id);
    expect(mains[12].loop).toBe(1);
    expect(p.segments.some((s) => s.micro)).toBe(true);
  });

  it('ilk biyom belirtilebilir', () => {
    const p = new BiomePlan(new Random(1));
    p.reset({ firstBiome: 'clouds' });
    expect(p.segmentAt(0).id).toBe('clouds');
  });

  it('biyom kapısı çevresi güvenli bölgedir', () => {
    const p = new BiomePlan(new Random(2));
    const gate = p.segments[1].start;
    expect(p.isSafe(gate - 50)).toBe(true);
    expect(p.isSafe(gate + 50)).toBe(true);
    expect(p.isSafe(gate - 500)).toBe(false);
  });

  it('warp gizli biyomu chunk sınırından başlatır', () => {
    const p = new BiomePlan(new Random(3));
    const seg = p.warp(1234, SECRET_IDS[0]);
    expect(seg.start % CHUNK_LENGTH).toBe(0);
    expect(p.segmentAt(seg.start + 10).id).toBe(SECRET_IDS[0]);
    expect(MICRO_BIOMES[SECRET_IDS[0]].secret).toBe(true);
    for (let i = 1; i < p.segments.length; i++) expect(p.segments[i].start).toBe(p.segments[i - 1].end);
  });
});
