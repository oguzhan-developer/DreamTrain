import { describe, it, expect } from 'vitest';
import { offersFor, canAccept, sanitizeContracts, resolveArrival, resolveMiss, contractReward } from '../../src/business/Contracts.js';
import { STAFF, STAFF_ORDER, canHire, totalWage, payWages, sanitizeStaff, maintenanceWithStaff, repairWithStaff, stokerShouldShovel, staffLockIcon } from '../../src/business/Staff.js';
import { Business } from '../../src/business/Business.js';
import { BUSINESS } from '../../src/business/BusinessConfig.js';
import { repDelta } from '../../src/business/Reputation.js';

describe('Contracts', () => {
  it('teklifler deterministik, 2 adet, farklı k, ödül base + perStop·k', () => {
    for (let no = 0; no < 40; no++) {
      const a = offersFor(no);
      expect(a).toEqual(offersFor(no));
      expect(a).toHaveLength(2);
      expect(a[0].k).not.toBe(a[1].k);
      for (const o of a) {
        expect(o.k).toBeGreaterThanOrEqual(1);
        expect(o.k).toBeLessThanOrEqual(3);
        expect(o.toNo).toBe(no + o.k);
        expect(o.reward).toBe(contractReward(o.k));
      }
    }
    expect(contractReward(2)).toBe(BUSINESS.contracts.base + 2 * BUSINESS.contracts.perStop);
  });

  it('kabul kuralları: itibar 15, en fazla 2 aktif, aynı teklif iki kez olmaz', () => {
    const [o1, o2] = offersFor(5);
    const [p1] = offersFor(9);
    expect(canAccept(o1, { reputation: 14, contracts: [] })).toMatchObject({ ok: false, reason: 'reputation', need: 15 });
    expect(canAccept(o1, { reputation: 15, contracts: [] }).ok).toBe(true);
    expect(canAccept(o1, { reputation: 50, contracts: [o1] }).reason).toBe('taken');
    expect(canAccept(p1, { reputation: 50, contracts: [o1, o2] }).reason).toBe('full');
  });

  it('teslim / kaçırma / sanitize', () => {
    const list = [{ id: 'a', toNo: 3, dueNo: 3, reward: 10 }, { id: 'b', toNo: 5, dueNo: 5, reward: 14 }];
    expect(resolveArrival(list, 3).delivered.map((c) => c.id)).toEqual(['a']);
    expect(resolveArrival(list, 4).rest.map((c) => c.id)).toEqual(['b']);
    expect(resolveMiss(list, 5).failed.map((c) => c.id)).toEqual(['b']);
    expect(sanitizeContracts('x')).toEqual([]);
    expect(sanitizeContracts([null, { id: 1 }, { id: 'a', toNo: 'x', reward: 3 }, ...list, { id: 'c', toNo: 9, reward: 1 }])).toHaveLength(2);
  });

  it('Business: kabul → teslim (ödül + itibar), kaçırma (itibar −1), kayıt gidiş-dönüş', () => {
    const b = new Business(null);
    b.reputation = 20;
    const [o] = offersFor(1);
    expect(b.acceptContract(o)).toBe(true);
    expect(b.acceptContract(o)).toBe(false);
    const b2 = new Business(JSON.parse(JSON.stringify(b.toSave())));
    expect(b2.contracts).toEqual(b.contracts);
    const bal = b.balance;
    expect(b.deliverContracts(o.toNo)).toHaveLength(1);
    expect(b.balance).toBe(bal + o.reward);
    expect(b.economy.ledger.income.contract).toBe(o.reward);
    expect(b.reputation).toBeCloseTo(20 + repDelta('contractDone'), 5);
    expect(b.contracts).toHaveLength(0);
    b.acceptContract(offersFor(2)[0]);
    const rep = b.reputation;
    const t = b.contracts[0].toNo;
    expect(b.failContracts(t)).toHaveLength(1);
    expect(b.reputation).toBeCloseTo(rep + repDelta('contractFail'), 5);
    expect(b.balance).toBe(bal + o.reward);
    b.acceptContract(offersFor(3)[0]);
    b.newRun();
    expect(b.contracts).toEqual([]);
  });

  it('itibar kilidi Business.acceptContract içinde de geçerli', () => {
    const b = new Business(null);
    expect(b.acceptContract(offersFor(1)[0])).toBe(false);
  });
});

describe('Staff', () => {
  it('tablo ve kilitler', () => {
    expect(STAFF_ORDER).toEqual(['stoker', 'conductor', 'waiter', 'technician']);
    expect(STAFF.stoker).toMatchObject({ reputation: 15 });
    expect(STAFF.conductor).toMatchObject({ reputation: 25 });
    expect(STAFF.waiter).toMatchObject({ requires: 'dining' });
    expect(STAFF.technician).toMatchObject({ reputation: 20 });
    for (const r of STAFF_ORDER) expect(STAFF[r].wage).toBeGreaterThan(0);
    expect(canHire('stoker', { reputation: 14 })).toMatchObject({ ok: false, reason: 'reputation', need: 15 });
    expect(canHire('stoker', { reputation: 15 }).ok).toBe(true);
    expect(canHire('waiter', { reputation: 0 }, ['cab', 'boiler', 'passenger'])).toMatchObject({ ok: false, reason: 'requires' });
    expect(canHire('waiter', { reputation: 0 }, ['dining']).ok).toBe(true);
    expect(canHire('technician', { reputation: 50, staff: { technician: true } }).reason).toBe('hired');
    expect(staffLockIcon(canHire('conductor', { reputation: 0 }))).toBe('⭐ 25');
  });

  it('maaş: yetmeyen ayrılır; toplam', () => {
    const staff = { stoker: true, conductor: true, waiter: false, technician: true };
    expect(totalWage(staff)).toBeCloseTo(STAFF.stoker.wage + STAFF.conductor.wage + STAFF.technician.wage, 5);
    let bal = STAFF.stoker.wage + STAFF.conductor.wage;
    const r = payWages(staff, (w) => (w <= bal + 1e-9 ? ((bal -= w), true) : false));
    expect(r.quit).toEqual(['technician']); // ateşçi + kondüktör ödenir, kalan 0: teknisyen ayrılır
  });

  it('indirimler ve ateşçi koşulu', () => {
    expect(maintenanceWithStaff(5, { technician: true })).toBe(3);
    expect(maintenanceWithStaff(5, {})).toBe(5);
    expect(repairWithStaff(6, { technician: true })).toBe(4.2);
    expect(stokerShouldShovel(34, 1)).toBe(true);
    expect(stokerShouldShovel(35, 5)).toBe(false);
    expect(stokerShouldShovel(10, 0)).toBe(false);
  });

  it('Business: işe al / çıkar, maaş defteri, bakiye yetmeyince ayrılır, kayıt gidiş-dönüş', () => {
    const b = new Business(null);
    b.reputation = 30;
    expect(b.hire('stoker')).toBe(true);
    expect(b.hire('waiter', ['passenger'])).toBe(false);
    expect(b.hire('conductor')).toBe(true);
    const b2 = new Business(JSON.parse(JSON.stringify(b.toSave())));
    expect(b2.staff).toEqual(b.staff);
    const bal = b.balance;
    const r = b.payStaff();
    const wages = STAFF.stoker.wage + STAFF.conductor.wage;
    expect(r.paid).toBeCloseTo(wages, 5);
    expect(b.balance).toBeCloseTo(bal - wages, 5);
    expect(b.economy.ledger.expense.staff).toBeCloseTo(wages, 5);
    b.economy.balance = STAFF.stoker.wage; // ateşçiye yeter, kondüktöre yetmez
    const r2 = b.payStaff();
    expect(r2.quit).toEqual(['conductor']);
    expect(b.staff.conductor).toBe(false);
    expect(b.staff.stoker).toBe(true);
    expect(b.fire('stoker')).toBe(true);
    expect(sanitizeStaff({ stoker: 'x', conductor: true })).toEqual({ stoker: false, conductor: true, waiter: false, technician: false });
  });
});
