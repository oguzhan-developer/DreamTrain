import { describe, it, expect } from 'vitest';
import { MaskSystem, MASK } from '../../src/interior/MaskSystem.js';

// MaskSystem'in akış mantığı için sahte iç oyun
function fake({ npcCount = 3 } = {}) {
  const tasks = [];
  const notes = [];
  const oc = { id: 'ocean', start: 1000, end: 1600 };
  const other = { id: 'clouds', start: 0, end: 1000 };
  const npcs = Array.from({ length: npcCount }, (_, i) => ({
    name: 'Y' + i, holder: { visible: true }, happy: 1, bubble: { visible: false, material: {}, position: { y: 0 } }, phase: 0,
    figure: { userData: { setMask() {}, maskNode: () => ({ visible: false }) }, rotation: { x: 0 } },
  }));
  const ig = {
    npcs, tasks, interior: { allViews: [] },
    game: { trainD: 0, speed: 20, attract: false, sfx: { announce() {}, ui() {}, chime() {}, voice() {}, invalid() {} }, world: { plan: { segments: [other, oc], segmentAt: (d) => (d >= oc.start && d < oc.end ? oc : other) } } },
    popup() {}, journalNote: (...a) => notes.push(a), moodBubble() {}, _bubble: (i) => i,
    addTask: (type, data, left) => { const t = { type, data, left, duration: left, done: false }; tasks.push(t); return t; },
    completeTask(t) { t.done = true; ig.tasks.splice(ig.tasks.indexOf(t), 1); },
    failTask(t) { t.done = true; ig.tasks.splice(ig.tasks.indexOf(t), 1); },
    _syncHomes() {}, setHeld() {}, held: null,
  };
  return { ig, M: new MaskSystem(ig), oc, notes };
}

describe('okyanus maske görevi', () => {
  it('biyoma ~28 sn kala duyuru ve görev açılır', () => {
    const { ig, M } = fake();
    ig.game.trainD = 1000 - 40 * 20; // 40 sn kala
    M.update(0.1);
    expect(M.phase).toBe('idle');
    ig.game.trainD = 1000 - MASK.announceSecs * 20 + 5;
    M.update(0.1);
    expect(M.phase).toBe('announced');
    expect(ig.tasks.filter((t) => t.type === 'masks')).toHaveLength(1);
    expect(ig.tasks[0].left).toBeLessThanOrEqual(MASK.announceSecs);
  });

  it('herkes maskelenince görev tamamlanır', () => {
    const { ig, M } = fake();
    ig.game.trainD = 1000 - 25 * 20;
    M.update(0.1);
    ig.npcs.forEach((n) => (n.masked = true));
    M.update(0.1);
    expect(M.phase).toBe('ready');
    expect(ig.tasks).toHaveLength(0);
  });

  it('biyoma maskesiz girilirse rahatsızlık görevi açılır, maske takılınca kapanır, çıkınca maskeler çıkar', () => {
    const { ig, M } = fake();
    ig.game.trainD = 1000 - 25 * 20;
    M.update(0.1);
    ig.npcs[0].masked = true;
    ig.game.trainD = 1005;
    M.update(0.1);
    expect(M.phase).toBe('biome');
    expect(ig.tasks.map((t) => t.type)).toEqual(['maskTrouble']);
    expect(ig.npcs[1].happy).toBeLessThan(1);
    ig.npcs.forEach((n) => (n.masked = true));
    M.update(0.1);
    expect(ig.tasks).toHaveLength(0);
    ig.game.trainD = 1700;
    M.update(0.1);
    expect(M.phase).toBe('collect'); // maskeler hâlâ takılı: toplanacak
    expect(ig.npcs.every((n) => n.masked)).toBe(true);
    expect(ig.tasks.map((t) => t.type)).toEqual(['maskCollect']);
  });

  it('biyom sonrası maskeler toplanıp koliye boşaltılınca görev biter', () => {
    const { ig, M } = fake({ npcCount: 4 });
    M.crate = 0;
    ig.game.trainD = 1000 - 25 * 20;
    M.update(0.1);
    ig.npcs.forEach((n) => (n.masked = true));
    ig.game.trainD = 1005;
    M.update(0.1);
    ig.game.trainD = 1700;
    M.update(0.1);
    expect(M.phase).toBe('collect');
    ig.held = null;
    // elde en fazla 3 taşınır
    for (const n of ig.npcs) {
      ig.setHeld = (type) => (ig.held = type ? { type } : null);
      M.collect(n);
    }
    expect(M.hand).toBe(MASK.handMax);
    expect(ig.npcs.filter((n) => n.masked)).toHaveLength(1);
    M.takeFromCrate(); // koliye E: boşalt
    expect(M.crate).toBe(3);
    expect(M.hand).toBe(0);
    expect(M.phase).toBe('collect'); // bir yolcuda hâlâ maske var
    M.collect(ig.npcs.find((n) => n.masked));
    M.takeFromCrate();
    expect(M.crate).toBe(4);
    expect(M.phase).toBe('idle');
    expect(ig.tasks).toHaveLength(0);
  });

  it('yolcu sayısı değişince görev güncel sayıyla çalışır', () => {
    const { ig, M } = fake({ npcCount: 2 });
    ig.game.trainD = 1000 - 25 * 20;
    M.update(0.1);
    ig.npcs.forEach((n) => (n.masked = true));
    M.update(0.1);
    expect(M.phase).toBe('ready');
    ig.npcs.push({ ...ig.npcs[0], masked: false }); // yeni yolcu bindi
    M.update(0.1);
    expect(M.phase).toBe('announced');
    ig.npcs.pop(); // inen yolcu
    M.update(0.1);
    expect(M.phase).toBe('ready');
  });

  it('kayıt: koli sayısı ve görev durumu geri yüklenir', () => {
    const { ig, M } = fake();
    ig.game.trainD = 900;
    M.unpack({ crate: 7, phase: 'announced', entry: 1000, announcedFor: 1000 });
    expect(M.crate).toBe(7);
    expect(M.phase).toBe('announced');
    expect(ig.tasks.filter((t) => t.type === 'masks')).toHaveLength(1);
    M.hand = 2;
    expect(M.pack().crate).toBe(9); // eldeki maskeler de kayda koliyle yazılır
  });
});
