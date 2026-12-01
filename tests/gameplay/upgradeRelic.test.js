import { describe, it, expect } from 'vitest';
import { UpgradeRelicSystem, TRAIN_UPGRADES, RELICS, BASE_STATS } from '../../src/gameplay/UpgradeRelicSystem.js';

describe('Tren yükseltmeleri', () => {
  it('7 yükseltme ve fiyatları', () => {
    expect(Object.keys(TRAIN_UPGRADES)).toHaveLength(7);
    expect(TRAIN_UPGRADES.belt_sling.price).toBe(25);
    expect(TRAIN_UPGRADES.cabin_telegraph.price).toBe(35);
  });

  it('yükseltme yokken temel değerler', () => {
    expect(new UpgradeRelicSystem().stats()).toEqual(BASE_STATS);
  });

  it('yükseltmelerin etkisi stats() içinde birleşir', () => {
    const s = new UpgradeRelicSystem();
    for (const id of Object.keys(TRAIN_UPGRADES)) s.grantUpgrade(id);
    const st = s.stats();
    expect(st.carrySlots).toBe(2);
    expect(st.traySpillChance).toBe(0);
    expect(st.pressureDrain).toBeCloseTo(0.6);
    expect(st.stoveMinHeat).toBe(0.45);
    expect(st.runSpeed).toBeCloseTo(1.2);
    expect(st.staminaRegen).toBe(2);
    expect(st.doorSense).toBeCloseTo(1.6);
    expect(st.remoteSwitch).toBe(true);
    expect(st.remoteSwitchCooldown).toBe(45);
    expect(st.perfectWindow).toBeCloseTo(1.6);
    expect(st.burnThreshold).toBe(2);
    expect(st.dishTip).toBe(1.5);
    expect(st.extinguish).toBe(2);
    expect(st.extRefillAtStop).toBe(true);
    expect(st.gramophoneTaskRate).toBeCloseTo(0.65);
  });

  it('aynı yükseltme iki kez alınmaz; bilinmeyen id reddedilir', () => {
    const s = new UpgradeRelicSystem();
    expect(s.grantUpgrade('steam_boots')).toBe(true);
    expect(s.grantUpgrade('steam_boots')).toBe(false);
    expect(s.grantUpgrade('nope')).toBe(false);
  });

  it('atölye stoku sahip olunmayanlardan, deterministik', () => {
    const a = new UpgradeRelicSystem(9);
    const b = new UpgradeRelicSystem(9);
    expect(a.rollStock(3)).toEqual(b.rollStock(3));
    a.grantUpgrade('belt_sling');
    for (let i = 0; i < 10; i++) {
      const st = a.rollStock(4);
      expect(st).toHaveLength(4);
      expect(st).not.toContain('belt_sling');
      expect(new Set(st).size).toBe(4);
    }
  });

  it('satın alma: stok/prizma kontrolü, kupon tek kullanımlık', () => {
    const s = new UpgradeRelicSystem(3);
    s.stock = ['copper_pan'];
    expect(s.buyUpgrade('steam_boots', 999)).toMatchObject({ ok: false, reason: 'stock' });
    expect(s.buyUpgrade('copper_pan', 10)).toMatchObject({ ok: false, reason: 'prisms', price: 25 });
    s.coupon = 0.5;
    expect(s.buyUpgrade('copper_pan', 13)).toMatchObject({ ok: true, price: 13 });
    expect(s.coupon).toBe(0);
    expect(s.has('copper_pan')).toBe(true);
  });
});

describe('Yadigâr sinerjileri', () => {
  const withRelic = (id) => {
    const s = new UpgradeRelicSystem();
    s.grantRelic(id);
    return s;
  };

  it('10 yadigâr tanımlı', () => {
    expect(Object.keys(RELICS)).toHaveLength(10);
  });

  it('yadigâr yoksa hiçbir olay efekt üretmez', () => {
    const s = new UpgradeRelicSystem();
    for (const ev of ['switch:perfect', 'dish:served', 'task:done', 'ticket:punched', 'photo:encounter', 'stop:arrive', 'story:end', 'whistle', 'route:complete']) {
      expect(s.evaluateTrigger(ev, { grade: 'perfect', type: 'fire', happy: true, route: 'nightmare' }, { lives: 1, maxLives: 3 })).toEqual([]);
    }
  });

  it('Saatçinin Çarkı: mükemmel makas → basınç +0.25', () => {
    expect(withRelic('watchmaker_gear').evaluateTrigger('switch:perfect')).toEqual([{ type: 'ADD_PRESSURE', amount: 0.25, relic: 'watchmaker_gear' }]);
  });

  it('Yıldız Baharatı: yalnızca tam kıvam', () => {
    const s = withRelic('chef_star_spice');
    expect(s.evaluateTrigger('dish:served', { grade: 'ok' })).toEqual([]);
    expect(s.evaluateTrigger('dish:served', { grade: 'perfect' }).map((f) => f.type)).toEqual(['INFINITE_STAMINA', 'ADD_COMBO']);
  });

  it('Sıcak Atkı: hasta ve pencere görevlerinde +15 sn', () => {
    const s = withRelic('warm_scarf');
    expect(s.evaluateTrigger('task:done', { type: 'sick' })[0]).toMatchObject({ type: 'EXTEND_TASKS', secs: 15 });
    expect(s.evaluateTrigger('task:done', { type: 'windowReq' })).toHaveLength(1);
    expect(s.evaluateTrigger('task:done', { type: 'ticket' })).toEqual([]);
  });

  it('İtfaiye Rozeti: yangın/cam → +10 ◆ ve tek kullanımlık combo kalkanı', () => {
    const s = withRelic('firefighter_badge');
    expect(s.evaluateTrigger('task:done', { type: 'fire' }).map((f) => f.type)).toEqual(['ADD_PRISMS', 'COMBO_SHIELD']);
    expect(s.consumeComboShield()).toBe(true);
    expect(s.consumeComboShield()).toBe(false);
  });

  it('Bilet Zımbası: makas uyarısı +12 sn erken', () => {
    expect(withRelic('ghost_puncher').evaluateTrigger('ticket:punched')[0]).toMatchObject({ type: 'SWITCH_EARLY', secs: 12 });
  });

  it('Balina Tüyü: kalp eksikse +1 kalp, tamsa +30 ◆', () => {
    const s = withRelic('whale_feather');
    expect(s.evaluateTrigger('photo:encounter', {}, { lives: 2, maxLives: 5 })[0]).toMatchObject({ type: 'ADD_LIFE', amount: 1 });
    expect(s.evaluateTrigger('photo:encounter', {}, { lives: 5, maxLives: 5 })[0]).toMatchObject({ type: 'ADD_PRISMS', amount: 30 });
  });

  it('Çaydanlık Tılsımı: durakta ilk alış %40 indirim, kalkış +30 sn', () => {
    const s = withRelic('teapot_charm');
    expect(s.evaluateTrigger('stop:arrive')[0]).toMatchObject({ type: 'DEPART_WINDOW', secs: 30 });
    expect(s.applyShopDiscount(10)).toBe(6);
    s.markBought();
    expect(s.applyShopDiscount(10)).toBe(10);
    s.evaluateTrigger('stop:arrive');
    expect(s.applyShopDiscount(10)).toBe(6);
    expect(new UpgradeRelicSystem().applyShopDiscount(10)).toBe(10);
  });

  it('Rüya Kavanozu: yalnızca mutlu son', () => {
    const s = withRelic('dream_jar');
    expect(s.evaluateTrigger('story:end', { happy: false })).toEqual([]);
    expect(s.evaluateTrigger('story:end', { happy: true }).map((f) => f.type)).toEqual(['ADD_FOCUS', 'ADD_PRISMS']);
  });

  it('Düdük Kamışı: 40 sn bekleme süresi', () => {
    const s = withRelic('brass_whistle_reed');
    expect(s.evaluateTrigger('whistle')).toHaveLength(1);
    expect(s.evaluateTrigger('whistle')).toEqual([]);
    s.tick(39);
    expect(s.evaluateTrigger('whistle')).toEqual([]);
    s.tick(1.5);
    expect(s.evaluateTrigger('whistle')[0]).toMatchObject({ type: 'ADD_PATIENCE', secs: 12 });
  });

  it('Prizma Pusula: yalnızca Kâbus Hattı tamamlanınca, yükseltme kuponu', () => {
    const s = withRelic('compass_prism');
    expect(s.evaluateTrigger('route:complete', { route: 'calm' })).toEqual([]);
    expect(s.evaluateTrigger('route:complete', { route: 'nightmare' }).map((f) => f.type)).toEqual(['ADD_PRISMS', 'UPGRADE_COUPON']);
    expect(s.coupon).toBe(0.5);
    s.stock = ['gold_gramophone'];
    expect(s.upgradePrice('gold_gramophone')).toBe(15);
  });

  it('yadigâr seçimi sahip olunmayanlardan, benzersiz', () => {
    const s = withRelic('dream_jar');
    const c = s.relicChoices(3, 1);
    expect(c).toHaveLength(3);
    expect(c).not.toContain('dream_jar');
    expect(new Set(c).size).toBe(3);
    expect(s.relicChoices(3, 1)).toEqual(c);
  });

  it('serialize/deserialize', () => {
    const s = new UpgradeRelicSystem(2);
    s.grantUpgrade('belt_sling');
    s.grantRelic('watchmaker_gear');
    s.coupon = 0.5;
    const t = new UpgradeRelicSystem(2).deserialize(JSON.parse(JSON.stringify(s.serialize())));
    expect(t.upgrades).toEqual(['belt_sling']);
    expect(t.relics).toEqual(['watchmaker_gear']);
    expect(t.coupon).toBe(0.5);
    expect(new UpgradeRelicSystem().deserialize({ v: 1, upgrades: ['bad'], relics: ['x'] }).upgrades).toEqual([]);
  });
});
