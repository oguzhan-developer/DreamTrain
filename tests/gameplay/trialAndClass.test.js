import { describe, it, expect } from 'vitest';
import { TrialSystem, TRIALS, RESONANCE_RATE, RESONANCE_PRESSURE } from '../../src/gameplay/TrialSystem.js';
import { TRAIN_CLASSES, defaultMeta, normalizeMeta, isUnlocked, refreshUnlocks, CLASS_ORDER } from '../../src/gameplay/TrainClassConfig.js';

/** sınavı dt adımlarla sonuna kadar oynat */
function run(ts, state = { pressure: 1, alive: true }, dt = 0.5, hook = null) {
  const all = [];
  for (let i = 0; i < 1000 && ts.running; i++) {
    hook?.(ts.active.t);
    all.push(...ts.update(dt, typeof state === 'function' ? state(ts.active.t) : state));
  }
  return all;
}

describe('TrialSystem', () => {
  it('3 sınav ve süreleri', () => {
    expect(TRIALS.nightmare_fog.duration).toBe(60);
    expect(TRIALS.storm_leviathan.duration).toBe(70);
    expect(TRIALS.cosmic_finale.duration).toBe(75);
  });

  it('zaman çizelgesi olayları doğru anda ve bir kez tetiklenir', () => {
    const ts = new TrialSystem();
    ts.start('nightmare_fog');
    const first = ts.update(0.01, { pressure: 1 });
    expect(first.map((e) => e.type)).toEqual(['FOG_ON', 'DIM_LIGHTS']);
    const evs = run(ts);
    const switches = evs.filter((e) => e.type === 'SPAWN_SWITCH');
    expect(switches).toHaveLength(3);
    expect(evs.filter((e) => e.type === 'SPAWN_GHOSTS')).toHaveLength(1);
    expect(evs.at(-1).type).toBe('TRIAL_COMPLETE');
  });

  it('Sınav 1: hasarsız + 2 doğru makas → geçer; hasar ya da az makas → kalır', () => {
    const ts = new TrialSystem();
    ts.start('nightmare_fog');
    ts.noteSwitch(true);
    ts.noteSwitch(true);
    expect(run(ts).at(-1)).toMatchObject({ type: 'TRIAL_COMPLETE', passed: true });
    ts.start('nightmare_fog');
    ts.noteSwitch(true);
    ts.noteSwitch(true);
    ts.noteHit();
    expect(run(ts).at(-1).passed).toBe(false);
    ts.start('nightmare_fog');
    ts.noteSwitch(true);
    ts.noteSwitch(false);
    expect(run(ts).at(-1).passed).toBe(false);
  });

  it('Sınav 2: basınç hiç sıfırlanmamalı; Leviathan fotoğrafı bonus', () => {
    const ts = new TrialSystem();
    ts.start('storm_leviathan');
    expect(ts.notePhoto('leviathan')).toBe(true);
    expect(ts.notePhoto('leviathan')).toBe(false);
    const evs = run(ts, { pressure: 0.5, alive: true });
    expect(evs.some((e) => e.type === 'SPAWN_ENCOUNTER' && e.id === 'leviathan')).toBe(true);
    expect(evs.at(-1)).toMatchObject({ passed: true, photoBonus: true });
    ts.start('storm_leviathan');
    expect(run(ts, (t) => ({ pressure: t > 20 && t < 21 ? 0 : 0.6, alive: true })).at(-1).passed).toBe(false);
  });

  it('Sınav 3: rezonans yalnızca basınç eşiğin üstündeyken dolar, %100 olunca kapı açılır', () => {
    const ts = new TrialSystem();
    ts.start('cosmic_finale');
    ts.update(10, { pressure: RESONANCE_PRESSURE - 0.01 });
    expect(ts.active.resonance).toBe(0);
    ts.update(10, { pressure: RESONANCE_PRESSURE });
    expect(ts.active.resonance).toBeCloseTo(RESONANCE_RATE * 10);
    const evs = run(ts, { pressure: 0.9, alive: true }, 0.5);
    expect(evs.some((e) => e.type === 'GATE_OPEN')).toBe(true);
    expect(evs.at(-1).passed).toBe(true);
  });

  it('Sınav 3: basınç düşük kalırsa geçemez', () => {
    const ts = new TrialSystem();
    ts.start('cosmic_finale');
    expect(run(ts, { pressure: 0.3, alive: true }).at(-1).passed).toBe(false);
  });

  it('oyuncu ölürse sınav anında başarısız biter', () => {
    const ts = new TrialSystem();
    ts.start('storm_leviathan');
    const ev = ts.update(1, { pressure: 1, alive: false });
    expect(ev.at(-1)).toMatchObject({ type: 'TRIAL_COMPLETE', passed: false });
    expect(ts.running).toBe(false);
  });

  it('ilerleme 0..1, bilinmeyen sınav başlamaz', () => {
    const ts = new TrialSystem();
    expect(ts.start('xyz')).toBe(null);
    ts.start('nightmare_fog');
    ts.update(30, { pressure: 1 });
    expect(ts.progress()).toBeCloseTo(0.5);
  });
});

describe('TrainClassConfig', () => {
  it('4 sınıf ve belgedeki özellikler', () => {
    expect(CLASS_ORDER).toEqual(['classic', 'banquet', 'express', 'explorer']);
    expect(TRAIN_CLASSES.classic.lives).toBe(3);
    expect(TRAIN_CLASSES.banquet.startUpgrades).toEqual(['copper_pan']);
    expect(TRAIN_CLASSES.banquet.mods).toEqual({ dishPrisms: 1.75, boilerDrain: 1.15 });
    expect(TRAIN_CLASSES.express.lives).toBe(2);
    expect(TRAIN_CLASSES.express.mods.perfectSwitch).toBe(2);
    expect(TRAIN_CLASSES.explorer.mods.openCars).toEqual(['observation', 'collection']);
  });

  it('açılım kuralları', () => {
    const m = defaultMeta();
    expect(isUnlocked('classic', m)).toBe(true);
    expect(isUnlocked('banquet', m)).toBe(false);
    m.actsCleared = 1;
    expect(isUnlocked('banquet', m)).toBe(true);
    m.victories = 1;
    m.relicsSeen = ['a', 'b', 'c', 'd'];
    expect(isUnlocked('explorer', m)).toBe(false);
    m.relicsSeen.push('e');
    expect(refreshUnlocks(m)).toEqual(['banquet', 'express', 'explorer']);
    expect(refreshUnlocks(m)).toEqual([]);
  });

  it('normalizeMeta eksik/bozuk kaydı onarır', () => {
    expect(normalizeMeta(null)).toEqual(defaultMeta());
    const m = normalizeMeta({ classes: ['banquet', 'bogus'], selectedClass: 'express', relicsSeen: ['x', 'x'] });
    expect(m.classes).toEqual(['classic', 'banquet']);
    expect(m.selectedClass).toBe('classic');
    expect(m.relicsSeen).toEqual(['x']);
  });
});

describe('Sınav makas zamanlaması', () => {
  it('son makas bitişten en az 20 sn önce kurulur (sınav bitmeden geçilebilir)', () => {
    for (const t of Object.values(TRIALS)) {
      const sw = t.timeline.filter((e) => e.type === 'SPAWN_SWITCH').map((e) => e.t);
      expect(Math.max(...sw)).toBeLessThanOrEqual(t.duration - 20);
    }
  });
});
