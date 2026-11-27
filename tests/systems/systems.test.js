import { describe, it, expect } from 'vitest';
import { SaveSystem, SAVE_KEY, defaultSave } from '../../src/systems/SaveSystem.js';
import { ShuffleBag } from '../../src/audio/ShuffleBag.js';
import { Random } from '../../src/core/Random.js';
import { createRunStats } from '../../src/core/GameState.js';

function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    _m: m,
  };
}

describe('Kayıt sistemi', () => {
  it('kayıt yazılır ve yeniden açılışta korunur', () => {
    const st = memoryStorage();
    const a = new SaveSystem(st);
    const run = { ...createRunStats(), score: 1234, passengers: 10, distance: 500, biomesSeen: ['clouds'] };
    expect(a.recordRun(run)).toBe(true);
    a.data.settings.music = 0.3;
    a.save();
    const b = new SaveSystem(st);
    expect(b.data.highScore).toBe(1234);
    expect(b.data.biomesSeen).toContain('clouds');
    expect(b.data.settings.music).toBe(0.3);
  });

  it('bozuk kayıtta varsayılana döner', () => {
    const st = memoryStorage();
    st.setItem(SAVE_KEY, '{bozuk json');
    const s = new SaveSystem(st);
    expect(s.data.highScore).toBe(0);
  });

  it('depolama erişilemezse oyun çökmez', () => {
    const broken = {
      getItem() {
        throw new Error('erişim yok');
      },
      setItem() {
        throw new Error('erişim yok');
      },
      removeItem() {},
    };
    const s = new SaveSystem(broken);
    expect(s.available).toBe(false);
    expect(s.save()).toBe(false);
    expect(s.data.version).toBe(defaultSave().version);
    const none = new SaveSystem(null);
    expect(none.save()).toBe(false);
  });

  it('eski kayıtlara yeni alanlar eklenir', () => {
    const st = memoryStorage();
    st.setItem(SAVE_KEY, JSON.stringify({ highScore: 99, settings: { music: 0.1 } }));
    const s = new SaveSystem(st);
    expect(s.data.highScore).toBe(99);
    expect(s.data.settings.sfx).toBe(defaultSave().settings.sfx);
    expect(s.data.unlocked.trains).toContain('brass');
  });
});

describe('ShuffleBag', () => {
  it('aynı öğe arka arkaya gelmez ve her döngüde bütün öğeler çalınır', () => {
    const bag = new ShuffleBag(['a', 'b', 'c'], new Random(42));
    let prev = null;
    const counts = { a: 0, b: 0, c: 0 };
    for (let i = 0; i < 300; i++) {
      const x = bag.next();
      expect(x).not.toBe(prev);
      prev = x;
      counts[x]++;
    }
    expect(counts.a).toBe(100);
    expect(counts.b).toBe(100);
  });

  it('iki öğeli torbada da tekrar yok', () => {
    const bag = new ShuffleBag(['x', 'y'], new Random(1));
    let prev = null;
    for (let i = 0; i < 50; i++) {
      const v = bag.next();
      expect(v).not.toBe(prev);
      prev = v;
    }
  });
});
