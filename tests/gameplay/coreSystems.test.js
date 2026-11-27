import { describe, it, expect } from 'vitest';
import { ScoringSystem, comboMultiplier } from '../../src/gameplay/ScoringSystem.js';
import { HealthSystem } from '../../src/gameplay/HealthSystem.js';
import { DreamFocus } from '../../src/gameplay/DreamFocus.js';
import { obstacleState, hitTest, laneShiftX } from '../../src/gameplay/ObstacleBehavior.js';
import { EventBus } from '../../src/core/EventBus.js';
import { GAME, laneX } from '../../src/config/gameConfig.js';

describe('Skor ve combo', () => {
  it('combo çarpanı ×1..×5 arasında kademelenir', () => {
    expect(comboMultiplier(0)).toBe(1);
    expect(comboMultiplier(2)).toBe(1);
    expect(comboMultiplier(3)).toBe(2);
    expect(comboMultiplier(6)).toBe(3);
    expect(comboMultiplier(10)).toBe(4);
    expect(comboMultiplier(15)).toBe(5);
    expect(comboMultiplier(99)).toBe(5);
  });

  it('yolcu puanı combo çarpanıyla, hasar comboyu sıfırlar', () => {
    const s = new ScoringSystem(new EventBus());
    for (let i = 0; i < 6; i++) s.comboUp();
    expect(s.multiplier).toBe(3);
    expect(s.add(100)).toBe(300);
    s.comboReset();
    expect(s.combo).toBe(0);
    expect(s.maxCombo).toBe(6);
    expect(s.add(100)).toBe(100);
  });

  it('bonus çarpanları çarpılarak uygulanır ve kaldırılabilir', () => {
    const s = new ScoringSystem();
    s.setBonus('focus', 2);
    s.setBonus('tunnel', 2);
    expect(s.add(10, { useCombo: false })).toBe(40);
    s.setBonus('focus', 1);
    expect(s.add(10, { useCombo: false })).toBe(20);
  });

  it('mesafe puanı birikir', () => {
    const s = new ScoringSystem();
    for (let i = 0; i < 100; i++) s.addDistance(0.5);
    expect(s.score).toBe(50);
  });
});

describe('Can sistemi', () => {
  it('çarpışma can düşürür, dokunulmazlık süresi tekrar hasarı engeller', () => {
    const h = new HealthSystem();
    expect(h.hit()).toBe('hit');
    expect(h.lives).toBe(GAME.startLives - 1);
    expect(h.hit()).toBe('ignored');
    h.update(GAME.invulnerableTime + 0.1);
    expect(h.hit()).toBe('hit');
  });

  it('kalkan bir çarpışmayı emer', () => {
    const h = new HealthSystem();
    h.addShield();
    expect(h.hit()).toBe('shielded');
    expect(h.lives).toBe(GAME.startLives);
  });

  it('can bitince ölüm', () => {
    const h = new HealthSystem();
    for (let i = 0; i < GAME.startLives; i++) {
      h.update(10);
      h.hit();
    }
    expect(h.dead).toBe(true);
  });

  it('iyileşme maksimumu aşmaz', () => {
    const h = new HealthSystem();
    for (let i = 0; i < 10; i++) h.heal();
    expect(h.lives).toBe(GAME.maxLives);
  });
});

describe('Rüya Odağı', () => {
  it('enerji dolunca etkinleşir, süre sonunda biter, zaman yavaşlar', () => {
    const f = new DreamFocus();
    expect(f.activate()).toBe(false);
    f.gain(100);
    expect(f.ready).toBe(true);
    expect(f.activate()).toBe(true);
    f.update(GAME.focusDuration / 2);
    expect(f.timeScale).toBeCloseTo(GAME.focusTimeScale);
    f.update(GAME.focusDuration);
    expect(f.active).toBe(false);
    expect(f.energy).toBe(0);
  });
});

describe('Engel davranışları ve çarpışma', () => {
  it('sabit engel kendi şeridinde çarpar, yan şeritte çarpmaz', () => {
    const o = { behavior: 'static', lanes: [1], lane: 1, d: 100, params: {} };
    const st = obstacleState(o, 99);
    expect(hitTest(st, o, laneX(1))).toBe(true);
    expect(hitTest(st, o, laneX(0))).toBe(false);
    expect(hitTest(st, o, laneX(2))).toBe(false);
  });

  it('şerit değiştiren engel kilit mesafesinde son şeridindedir', () => {
    const keys = [{ rem: 150, lane: 0 }, { rem: 110, lane: 2 }, { rem: 70, lane: 1 }];
    expect(laneShiftX(keys, 200)).toBe(laneX(0));
    expect(laneShiftX(keys, 70)).toBe(laneX(1));
    expect(laneShiftX(keys, 10)).toBe(laneX(1));
  });

  it('zamanlı engel kilitlendikten sonra varış durumunu korur (hızdan bağımsız)', () => {
    const o = { behavior: 'timed', lanes: [2], lane: 2, d: 300, params: { cycle: 20, duty: 0.5, activeAtArrival: true, lockRem: 60, phase: 0.3 } };
    for (let trainD = 241; trainD < 300; trainD += 3) expect(obstacleState(o, trainD).active).toBe(true);
  });

  it('düşen engel yere inmeden çarpışma üretmez', () => {
    const o = { behavior: 'falling', lanes: [0], lane: 0, d: 300, params: { markerRem: 200, fallStart: 100, fallEnd: 60, height: 30 } };
    expect(obstacleState(o, 220).active).toBe(false);
    expect(obstacleState(o, 220).marker).toBe(true);
    expect(obstacleState(o, 299).active).toBe(true);
  });

  it('yanılsama engeli zarar vermez', () => {
    const o = { behavior: 'illusion', lanes: [1], lane: 1, d: 100, params: {} };
    const st = obstacleState(o, 99.5);
    expect(hitTest(st, o, 0)).toBe(false);
  });

  it('kesen engel varışta kendi şeritlerini kapatır', () => {
    const o = { behavior: 'crossing', lanes: [0, 1], lane: 0, d: 100, params: { dirSign: 1, rate: 0.3 } };
    const st = obstacleState(o, 100);
    expect(hitTest(st, o, laneX(0))).toBe(true);
    expect(hitTest(st, o, laneX(1))).toBe(true);
    expect(hitTest(st, o, laneX(2))).toBe(false);
  });

  it('takip eden engel kilitlendikten sonra şerit değiştirmez', () => {
    const o = { behavior: 'tracking', lanes: [1], lane: 1, d: 300, params: { lockRem: 80 } };
    for (let d = 100; d < 215; d += 1) obstacleState(o, d, 2, 0.05);
    const locked = obstacleState(o, 221, 0, 0.05);
    expect(locked.locked).toBe(true);
    expect(o.lanes[0]).toBe(2);
    for (let d = 222; d < 300; d += 1) obstacleState(o, d, 0, 0.05);
    expect(o.lanes[0]).toBe(2);
  });
});
