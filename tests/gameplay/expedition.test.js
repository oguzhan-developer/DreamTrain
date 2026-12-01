import { describe, it, expect } from 'vitest';
import { ExpeditionSystem, EXP_STATE, ACTS, APPROACH_DIST, RETRY_DIST, ACT_COMPLETE_TIME, SEALS_REQUIRED, ENDLESS_TRIAL_EVERY } from '../../src/gameplay/ExpeditionSystem.js';

/** d mesafesine kadar adım adım ilerlet, olayları topla */
function drive(e, from, to, step = 10, dt = 1) {
  const evs = [];
  for (let d = from + step; d <= to; d += step) evs.push(...e.update(dt, d));
  return evs;
}

describe('ExpeditionSystem — mühürler', () => {
  it('3 perde tanımlı ve sırası doğru', () => {
    expect(ACTS.map((a) => a.trial)).toEqual(['nightmare_fog', 'storm_leviathan', 'cosmic_finale']);
    expect(SEALS_REQUIRED).toBe(3);
  });

  it('herhangi 3 mühür (aynı kategori dahil) perdeyi tamamlar ve fazlası sayılmaz', () => {
    const e = new ExpeditionSystem();
    expect(e.addSeal('gonul')).toBe(true);
    expect(e.addSeal('gonul')).toBe(true);
    expect(e.addSeal('gonul')).toBe(true);
    expect(e.sealCount).toBe(3);
    expect(e.addSeal('kesif')).toBe(false);
    expect(e.sealSlots()).toEqual(['gonul', 'gonul', 'gonul']);
  });

  it('geçersiz mühür reddedilir; bonus mühür sayılır', () => {
    const e = new ExpeditionSystem();
    expect(e.addSeal('xyz')).toBe(false);
    expect(e.addSeal('bonus')).toBe(true);
    expect(e.sealSlots()).toEqual(['bonus', null, null]);
  });

  it('3 ardışık mükemmel makas ustalık mührü verir; arada normal makas sayacı sıfırlar', () => {
    const e = new ExpeditionSystem();
    e.note('switch:perfect');
    e.note('switch:perfect');
    e.note('switch:normal');
    e.note('switch:perfect');
    e.note('switch:perfect');
    expect(e.seals.ustalik).toBe(0);
    expect(e.note('switch:perfect')).toBe('ustalik');
    expect(e.seals.ustalik).toBe(1);
  });

  it('2 tam kıvam servis ustalık mührü verir, diğer kıvamlar sayılmaz', () => {
    const e = new ExpeditionSystem();
    e.note('dish:served', { grade: 'ok' });
    e.note('dish:served', { grade: 'perfect' });
    expect(e.seals.ustalik).toBe(0);
    expect(e.note('dish:served', { grade: 'perfect' })).toBe('ustalik');
  });

  it('hasarsız durak arası geçiş ustalık verir; hasar alınırsa vermez; ilk durak sayılmaz', () => {
    const e = new ExpeditionSystem();
    expect(e.note('stop:arrive', { first: true })).toBe(null);
    e.note('hit');
    expect(e.note('stop:arrive')).toBe(null);
    expect(e.note('stop:arrive')).toBe('ustalik');
  });
});

describe('ExpeditionSystem — durum makinesi', () => {
  it('3 mühür dolunca sınav yaklaşır, 400 m sonra başlar', () => {
    const e = new ExpeditionSystem();
    e.addSeal('gonul');
    e.addSeal('kesif');
    e.addSeal('ustalik');
    const ev = e.update(1, 10);
    expect(ev[0]).toMatchObject({ type: 'trial:approach', trial: 'nightmare_fog' });
    expect(e.state).toBe(EXP_STATE.TRIAL_APPROACHING);
    const ev2 = drive(e, 10, 10 + APPROACH_DIST);
    expect(ev2.some((x) => x.type === 'trial:start')).toBe(true);
    expect(e.state).toBe(EXP_STATE.TRIAL_ACTIVE);
  });

  it('mühür olmasa da perde mesafe eşiğinde sınav gelir', () => {
    const e = new ExpeditionSystem();
    const ev = drive(e, 0, ACTS[0].dist, 50);
    expect(ev.some((x) => x.type === 'trial:approach')).toBe(true);
  });

  it('başarısız sınav aynı perdeye döner ve RETRY_DIST sonra yeniden yaklaşır', () => {
    const e = new ExpeditionSystem();
    e.forceTrial(0);
    expect(e.finishTrial(false)).toBe('trial:retry');
    expect(e.state).toBe(EXP_STATE.TRAVELING);
    e.addSeal('gonul');
    e.addSeal('gonul');
    e.addSeal('gonul');
    expect(e.update(1, 10)).toEqual([]); // yeniden deneme mesafesi dolmadı
    const ev = drive(e, 10, RETRY_DIST + 20);
    expect(ev.some((x) => x.type === 'trial:approach')).toBe(true);
  });

  it('başarılı sınav → ACT_COMPLETE → sonraki perde; mühürler sıfırlanır', () => {
    const e = new ExpeditionSystem();
    e.addSeal('kesif');
    e.forceTrial(0);
    expect(e.finishTrial(true)).toBe('act:complete');
    expect(e.state).toBe(EXP_STATE.ACT_COMPLETE);
    const ev = e.update(ACT_COMPLETE_TIME + 0.1, 100);
    expect(ev).toEqual([{ type: 'act:next', act: 1 }]);
    expect(e.act).toBe(1);
    expect(e.sealCount).toBe(0);
    expect(e.trialId).toBe('storm_leviathan');
  });

  it('3. perde sınavı geçilince VICTORY', () => {
    const e = new ExpeditionSystem();
    e.forceTrial(2);
    e.finishTrial(true);
    const ev = e.update(ACT_COMPLETE_TIME + 0.1, 0);
    expect(ev).toEqual([{ type: 'victory' }]);
    expect(e.state).toBe(EXP_STATE.VICTORY);
  });

  it('Sonsuz Gece: sınavlar ENDLESS_TRIAL_EVERY aralıkla döngüde, zafer yok', () => {
    const e = new ExpeditionSystem();
    e.startEndless(0);
    expect(e.mode).toBe('endless');
    const ev = drive(e, 0, ENDLESS_TRIAL_EVERY, 100);
    expect(ev.some((x) => x.type === 'trial:approach' && x.trial === 'cosmic_finale')).toBe(true);
    e.forceTrial();
    e.finishTrial(true);
    expect(e.update(ACT_COMPLETE_TIME + 1, 0)).toEqual([{ type: 'act:next', act: 2 }]);
  });

  it('finishTrial sınav dışında yok sayılır', () => {
    const e = new ExpeditionSystem();
    expect(e.finishTrial(true)).toBe(null);
  });

  it('sınav ve ACT_COMPLETE sırasında mühür eklenmez', () => {
    const e = new ExpeditionSystem();
    e.forceTrial(0);
    expect(e.addSeal('gonul')).toBe(false);
  });
});

describe('ExpeditionSystem — kayıt', () => {
  it('serialize/deserialize gidiş-dönüş', () => {
    const e = new ExpeditionSystem();
    e.addSeal('gonul');
    e.note('switch:perfect');
    drive(e, 0, 900, 100);
    e.recordRoute('calm');
    e.recordRelic('dream_jar');
    const s = JSON.parse(JSON.stringify(e.serialize()));
    const f = new ExpeditionSystem().deserialize(s, 900);
    expect(f.act).toBe(0);
    expect(f.seals.gonul).toBe(1);
    expect(f.actDist).toBe(e.actDist);
    expect(f.counters.perfectStreak).toBe(1);
    expect(f.stats.routes).toEqual(['calm']);
    expect(f.stats.relics).toEqual(['dream_jar']);
  });

  it('sınav ortası kayıt yolculuğa döner; bozuk/eski kayıt varsayılana düşer', () => {
    const e = new ExpeditionSystem();
    e.forceTrial(1);
    expect(e.serialize().state).toBe(EXP_STATE.TRAVELING);
    const f = new ExpeditionSystem().deserialize(null, 500);
    expect(f.act).toBe(0);
    expect(f.state).toBe(EXP_STATE.TRAVELING);
    const g = new ExpeditionSystem().deserialize({ v: 1, act: 99, state: 'nonsense', seals: { gonul: -3 } });
    expect(g.act).toBe(2);
    expect(g.state).toBe(EXP_STATE.TRAVELING);
    expect(g.seals.gonul).toBe(0);
  });
});
