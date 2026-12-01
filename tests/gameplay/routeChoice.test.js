import { describe, it, expect } from 'vitest';
import { RouteChoiceSystem, ROUTES, LEVER_ROUTE, DEFAULT_ROUTE } from '../../src/gameplay/RouteChoiceSystem.js';

describe('RouteChoiceSystem', () => {
  it('çarpan tablosu belgeyle aynı', () => {
    expect(ROUTES.calm.mods).toMatchObject({ obstacle: 0.65, speed: 0.9, fire: 0.5, story: 1.4, meal: 1.4, prisms: 0.9 });
    expect(ROUTES.discovery.mods).toMatchObject({ obstacle: 1, prisms: 1.35, encounter: 1.8, portal: 1.8 });
    expect(ROUTES.nightmare.mods).toMatchObject({ obstacle: 1.45, chainFlicker: 1.45, speed: 1.15, fire: 1.5, jam: 1.5, prisms: 2 });
    expect(ROUTES.calm.bonus.repair).toBe(true);
    expect(ROUTES.discovery.bonus.extraUpgrade).toBe(1);
    expect(ROUTES.nightmare.bonus).toMatchObject({ goldenRelic: true, bonusSeal: 1 });
  });

  it('kol eşlemesi sabit: SOL Huzur, DÜZ Keşif, SAĞ Kâbus', () => {
    expect(LEVER_ROUTE).toEqual({ L: 'calm', S: 'discovery', R: 'nightmare' });
  });

  it('kavşak kapalıyken seçim yapılmaz; rota yokken çarpanlar nötr', () => {
    const r = new RouteChoiceSystem(5);
    expect(r.choose('L')).toBe(null);
    expect(r.getModifiers()).toMatchObject({ route: null, obstacle: 1, prisms: 1, speed: 1 });
    expect(r.getBonus()).toEqual({});
  });

  it('seçim değiştirilebilir, commit son seçimi etkinleştirir', () => {
    const r = new RouteChoiceSystem(5);
    r.openFork();
    expect(r.choose('L')).toBe('calm');
    expect(r.choose('R')).toBe('nightmare');
    const c = r.commit();
    expect(c.route).toBe('nightmare');
    expect(c.completed).toBe(null);
    expect(r.getModifiers()).toMatchObject({ route: 'nightmare', obstacle: 1.45 });
    expect(r.isOpen).toBe(false);
  });

  it('DÜZ kol (null) Keşif seçer; seçim yapılmazsa varsayılan Keşif', () => {
    const r = new RouteChoiceSystem(5);
    r.openFork();
    expect(r.choose(null)).toBe('discovery');
    r.commit();
    r.openFork();
    expect(r.commit().route).toBe(DEFAULT_ROUTE);
  });

  it('yeni rota commit edilince önceki rota tamamlanmış sayılır', () => {
    const r = new RouteChoiceSystem(5);
    r.openFork();
    r.choose('R');
    r.commit();
    r.openFork();
    r.choose('L');
    const c = r.commit();
    expect(c.completed).toBe('nightmare');
    expect(r.completed).toEqual(['nightmare']);
  });

  it('süreli kavşak süre bitince otomatik commit olur', () => {
    const r = new RouteChoiceSystem(5);
    r.openFork({ timeLeft: 2 });
    r.choose('L');
    expect(r.update(1)).toBe(null);
    const c = r.update(1.5);
    expect(c.route).toBe('calm');
  });

  it('kavşak zarı tohuma göre deterministik', () => {
    const a = new RouteChoiceSystem(42).openFork().roll;
    const b = new RouteChoiceSystem(42).openFork().roll;
    const c = new RouteChoiceSystem(43).openFork().roll;
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  it('getModifiers kopya döndürür (tablo bozulmaz)', () => {
    const r = new RouteChoiceSystem(1);
    r.openFork();
    r.choose('L');
    r.commit();
    const m = r.getModifiers();
    m.obstacle = 99;
    expect(ROUTES.calm.mods.obstacle).toBe(0.65);
  });

  it('serialize/deserialize', () => {
    const r = new RouteChoiceSystem(1);
    r.openFork();
    r.choose('R');
    r.commit();
    const s = new RouteChoiceSystem(1).deserialize(JSON.parse(JSON.stringify(r.serialize())));
    expect(s.active).toBe('nightmare');
    expect(s.forkNo).toBe(1);
    expect(new RouteChoiceSystem(1).deserialize({ v: 1, active: 'bogus' }).active).toBe(null);
  });
});
