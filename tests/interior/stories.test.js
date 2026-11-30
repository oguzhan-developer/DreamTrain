import { describe, it, expect } from 'vitest';
import { STORY_LIST, STORIES, FALLBACK_STORIES, storyFor } from '../../src/interior/stories/index.js';
import { validateStory } from '../../src/interior/DialogueEngine.js';
import { allLooks } from '../../src/gameplay/PassengerManager.js';
import { BIOME_CLASSES } from '../../src/biomes/index.js';

const looks = allLooks(Object.keys(BIOME_CLASSES));

describe('yolcu hikâye verisi', () => {
  it('her mevcut görünümün kendi (yedek olmayan) hikâyesi var', () => {
    expect(looks.length).toBeGreaterThanOrEqual(50);
    const missing = looks.filter((l) => !STORIES[l.id]).map((l) => l.id);
    expect(missing).toEqual([]);
  });

  it('hikâye kimlikleri benzersiz ve gerçek bir görünüme ait', () => {
    const ids = STORY_LIST.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    const known = new Set(looks.map((l) => l.id));
    expect(ids.filter((i) => !known.has(i))).toEqual([]);
  });

  it('her hikâye geçerli: to/resume/face, ≥2 son, ≥3 katman, ≤140 karakter, biyom dalı', () => {
    const problems = [...STORY_LIST, ...FALLBACK_STORIES].flatMap((s) => validateStory(s));
    expect(problems).toEqual([]);
  });

  it('yedek havuz en az 3 hikâye içerir ve bilinmeyen görünüm yedeğe düşer', () => {
    expect(FALLBACK_STORIES.length).toBeGreaterThanOrEqual(3);
    const s = storyFor('bilinmeyen-gorunum', 'Yabancı');
    expect(s.id).toBe('bilinmeyen-gorunum');
    expect(s.nodes.start).toBeTruthy();
  });

  it('hikâyelerin repliği çeşitli: aynı açılış cümlesi iki hikâyede tekrarlanmaz', () => {
    const starts = STORY_LIST.map((s) => [].concat(s.nodes.start.say)[0]);
    expect(new Set(starts).size).toBe(starts.length);
  });
});
