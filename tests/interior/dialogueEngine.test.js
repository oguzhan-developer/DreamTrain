import { describe, it, expect } from 'vitest';
import { newState, begin, choose, matches, openNode, tickState, packStory, unpackStory, isFinished, validateStory, refusalLine, FACES } from '../../src/interior/DialogueEngine.js';

const rng = () => 0;
const story = {
  id: 't', name: 'Test', bio: 'Deneme hikayesi için yazar notu.', mood: 'neutral', greetings: ['Selam', 'Merhaba', 'Günaydın'], refuse: ['…'],
  nodes: {
    start: {
      say: 'Merhaba', face: 'neutral',
      options: [
        { text: 'Kibar ol', to: 'kind', effect: { happy: 0.2, flag: 'kindly', note: 'Not' } },
        { text: 'Kaba ol', to: 'rude', effect: { happy: -0.15, cooldown: 90 } },
        { text: 'Okyanus', to: 'sea', if: { biome: 'ocean' } },
        { text: 'Çay içtik', to: 'tea', if: { flag: 'tea' } },
      ],
    },
    kind: { say: 'Sağ ol', face: 'happy', effect: { resume: 'second', prisms: 1 }, options: [{ text: 'Rica ederim', to: 'bye' }] },
    bye: { say: 'Hoşça kal', end: true },
    rude: { say: 'Hıh!', face: 'angry', end: true },
    sea: { say: ['Deniz!'], face: 'surprised', options: [{ text: 'Evet', to: 'bye', if: { windowOpen: true } }, { text: 'Kapalı', if: { windowOpen: false } }] },
    tea: { say: 'Çay güzel', end: true },
    second: { say: 'Devam', face: 'happy', done: true, options: [{ text: 'Tamam', to: 'bye', if: { flag: 'kindly' } }, { text: 'Hıı', to: 'bye' }] },
  },
};

describe('DialogueEngine', () => {
  it('koşullar: biyom, bayrak, pencere, memnuniyet, elde tutulan', () => {
    const s = newState();
    expect(matches(null, {}, s)).toBe(true);
    expect(matches({ biome: 'ocean' }, { biome: 'ocean' }, s)).toBe(true);
    expect(matches({ biome: ['ocean', 'ice'] }, { biome: 'ice' }, s)).toBe(true);
    expect(matches({ biome: 'ocean' }, { biome: 'ice' }, s)).toBe(false);
    expect(matches({ flag: 'x' }, {}, s)).toBe(false);
    s.flags.x = true;
    expect(matches({ flag: 'x' }, {}, s)).toBe(true);
    expect(matches({ notFlag: 'x' }, {}, s)).toBe(false);
    expect(matches({ happyMin: 0.8 }, { happy: 1 }, s)).toBe(true);
    expect(matches({ happyMin: 0.8 }, { happy: 0.5 }, s)).toBe(false);
    expect(matches({ held: 'tea' }, { held: 'tea' }, s)).toBe(true);
    expect(matches({ windowOpen: true }, { windowOpen: false }, s)).toBe(false);
  });

  it('başlangıç görünümü: koşulsuz seçenekler görünür, koşullular gizli', () => {
    const v = begin(story, newState(), { biome: 'ice' }, rng);
    expect(v.say).toBe('Merhaba');
    expect(v.options.map((o) => o.text)).toEqual(['Kibar ol', 'Kaba ol']);
    const o = begin(story, newState(), { biome: 'ocean' }, rng);
    expect(o.options.map((x) => x.text)).toContain('Okyanus');
  });

  it('seçenek: düğüm geçişi, memnuniyet, bayrak, not ve prizma sonucu', () => {
    const s = newState();
    begin(story, s, {}, rng);
    const r = choose(story, s, 'start', 0, {}, rng);
    expect(r.view.id).toBe('kind');
    expect(r.view.face).toBe('happy');
    expect(r.outcome.happy).toBeCloseTo(0.2);
    expect(r.outcome.prisms).toBe(1); // düğüm etkisi de eklenir
    expect(r.outcome.note).toBe('Not');
    expect(s.flags.kindly).toBe(true);
    expect(s.resume).toBe('second');
  });

  it('gizli ya da geçersiz seçenek seçilemez', () => {
    const s = newState();
    expect(choose(story, s, 'start', 2, { biome: 'ice' }, rng)).toBeNull();
    expect(choose(story, s, 'start', 9, {}, rng)).toBeNull();
  });

  it('cooldown: reddedilince süre kurulur ve zamanla azalır', () => {
    const s = newState();
    const r = choose(story, s, 'start', 1, {}, rng);
    expect(r.outcome.cooldown).toBe(90);
    expect(r.view.end).toBe(true);
    expect(s.cooldown).toBe(90);
    tickState(s, 30);
    expect(s.cooldown).toBe(60);
    tickState(s, 100);
    expect(s.cooldown).toBe(0);
    expect(refusalLine(story, rng)).toBe('…');
  });

  it('resume: ikinci konuşma devam düğümünden başlar, done sonrası selamlaşma gelir', () => {
    const s = newState();
    begin(story, s, {}, rng);
    choose(story, s, 'start', 0, {}, rng);
    expect(isFinished(story, s)).toBe(false);
    const v2 = begin(story, s, {}, rng);
    expect(v2.id).toBe('second');
    expect(s.resume).toBeNull(); // tüketildi
    expect(s.done).toBe(true);
    const v3 = begin(story, s, {}, rng);
    expect(v3.greeting).toBe(true);
    expect(story.greetings).toContain(v3.say);
    expect(v3.options).toEqual([]);
  });

  it('seçeneği olmayan ya da end düğümü konuşmayı bitirir; to olmayan seçenek kapatır', () => {
    const s = newState();
    expect(openNode(story, s, 'bye', {}, rng).end).toBe(true);
    const sea = openNode(story, s, 'sea', { windowOpen: false }, rng);
    expect(sea.options.map((o) => o.text)).toEqual(['Kapalı']);
    expect(choose(story, s, 'sea', 1, { windowOpen: false }, rng).view).toBeNull();
  });

  it('say dizisinden rastgele seçilir; otomatik bayrak koşulu çalışır', () => {
    const s = newState();
    s.flags.tea = true;
    const v = begin(story, s, {}, rng);
    expect(v.options.map((o) => o.text)).toContain('Çay içtik');
  });

  it('kayıt: paketle/aç ilerlemeyi korur', () => {
    const s = newState();
    begin(story, s, {}, rng);
    choose(story, s, 'start', 0, {}, rng);
    choose(story, s, 'kind', 0, {}, rng);
    s.cooldown = 42.4;
    const json = JSON.parse(JSON.stringify(packStory(s)));
    const r = unpackStory(json);
    expect(r.flags.kindly).toBe(true);
    expect(r.resume).toBe('second');
    expect(r.cooldown).toBe(42);
    expect(r.seen.kind).toBe(true);
    expect(unpackStory(null).done).toBe(false);
  });

  it('doğrulama: bozuk hikâyeyi yakalar, iyiyi geçirir', () => {
    expect(validateStory(story)).toEqual([]);
    const bad = JSON.parse(JSON.stringify(story));
    bad.nodes.kind.options[0].to = 'yok';
    bad.nodes.rude.say = 'x'.repeat(141);
    bad.nodes.rude.face = 'havalı';
    const p = validateStory(bad).join('|');
    expect(p).toMatch(/to geçersiz/);
    expect(p).toMatch(/>140/);
    expect(p).toMatch(/face geçersiz/);
    expect(FACES).toContain('sleepy');
  });
});
