import { describe, it, expect } from 'vitest';
import { selectEvent, DreamDirector, PerformanceTracker } from '../../src/director/DreamDirector.js';
import { EVENTS } from '../../src/director/EventCatalog.js';
import { Random } from '../../src/core/Random.js';
import { EventBus } from '../../src/core/EventBus.js';

const base = (o = {}) => ({ time: 500, biome: 'clouds', mood: 'normal', history: [], majorActive: false, ...o });

describe('Olay seçimi', () => {
  it('aynı olay arka arkaya seçilmez', () => {
    const rng = new Random(1);
    const pool = EVENTS.filter((e) => e.category === 'atmospheric');
    let history = [];
    for (let i = 0; i < 200; i++) {
      const ev = selectEvent(pool, base({ history, time: 500 + i * 1000 }), rng);
      if (history.length) expect(ev.id).not.toBe(history[history.length - 1].id);
      history.push({ id: ev.id, time: 500 + i * 1000 });
    }
  });

  it('cooldown süresindeki olay seçilmez', () => {
    const rng = new Random(2);
    const ev = EVENTS.find((e) => e.id === 'crystalRain');
    const others = EVENTS.filter((e) => e.id === 'crystalRain' || e.id === 'dreamChain');
    for (let i = 0; i < 50; i++) {
      const pick = selectEvent(others, base({ history: [{ id: 'crystalRain', time: 490 }, { id: 'goldenConvoy', time: 495 }] }), rng);
      expect(pick.id).toBe('dreamChain');
    }
    expect(ev.cooldown).toBeGreaterThan(10);
  });

  it('nadirlik ağırlıkları uygulanır: efsanevi olaylar çok nadirdir', () => {
    const rng = new Random(3);
    const pool = EVENTS.filter((e) => e.category === 'encounter' || e.category === 'gameplay');
    const counts = {};
    for (let i = 0; i < 20000; i++) {
      const ev = selectEvent(pool, base({ biome: 'cosmic' }), rng);
      counts[ev.id] = (counts[ev.id] || 0) + 1;
    }
    expect(counts.cosmicGate).toBeGreaterThan(0);
    expect(counts.cosmicGate).toBeLessThan(counts.crystalRain / 8);
    expect(counts.dreamChain).toBeGreaterThan(counts.ghostTrain); // yaygın olay, nadir olaydan sık seçilir
  });

  it('biyom uyumu: Leviathan çölde görünmez', () => {
    const rng = new Random(4);
    for (let i = 0; i < 2000; i++) {
      const ev = selectEvent(EVENTS.filter((e) => e.category === 'encounter'), base({ biome: 'desert' }), rng);
      if (ev) expect(ev.id).not.toBe('leviathan');
    }
  });

  it('büyük olay sürerken başka büyük olay başlamaz', () => {
    const rng = new Random(5);
    for (let i = 0; i < 500; i++) {
      const ev = selectEvent(EVENTS, base({ majorActive: true }), rng);
      if (ev) expect(ev.major).toBeFalsy();
    }
  });

  it('zorlanan oyuncuya kristal yağmuru, iyi oyuncuya riskli rota daha sık sunulur', () => {
    const pool = EVENTS.filter((e) => e.id === 'crystalRain' || e.id === 'riskRoute');
    const ratio = (mood) => {
      const rng = new Random(6);
      let rain = 0;
      for (let i = 0; i < 5000; i++) if (selectEvent(pool, base({ mood }), rng).id === 'crystalRain') rain++;
      return rain / 5000;
    };
    expect(ratio('struggling')).toBeGreaterThan(ratio('excelling') + 0.3);
  });
});

describe('Performans takibi', () => {
  it('son 20 saniyedeki hatalar zorlanma moduna sokar, eski hatalar unutulur', () => {
    const p = new PerformanceTracker(20);
    p.record('hit', 10);
    p.record('hit', 12);
    expect(p.mood(13)).toBe('struggling');
    expect(p.mood(40)).toBe('normal');
    for (let i = 0; i < 10; i++) p.record('perfect', 50 + i);
    expect(p.mood(60)).toBe('excelling');
  });
});

describe('DreamDirector', () => {
  it('farklı seed\'lerle farklı olay dizileri üretir', () => {
    const seq = (seed) => {
      let t = 0;
      let d = 0;
      const bus = new EventBus();
      const ids = [];
      bus.on('atmo:start', (e) => ids.push(e.id));
      bus.on('director:planned', (e) => ids.push(e.id));
      const dir = new DreamDirector({
        bus,
        rng: new Random(seed),
        ctx: { time: () => t, trainD: () => d, biomeId: () => 'clouds', isTransitioning: () => false, distToGate: () => 5000 },
      });
      for (let i = 0; i < 4000; i++) {
        t += 0.1;
        d += 2.5;
        dir.update(0.1);
        dir.planContent(d + 200, null);
      }
      return ids.join(',');
    };
    const a = seq(1);
    const b = seq(2);
    expect(a.length).toBeGreaterThan(0);
    expect(a).not.toBe(b);
  });

  it('çarpışma sonrası toparlanırken yeni olay planlanmaz', () => {
    let t = 100;
    const dir = new DreamDirector({ bus: null, rng: new Random(1), ctx: { time: () => t, trainD: () => 1000, biomeId: () => 'clouds', isTransitioning: () => false, distToGate: () => 5000 } });
    dir.record('hit');
    for (let i = 0; i < 50; i++) expect(dir.planContent(1100 + i * 50, null)).toBe(null);
  });
});
