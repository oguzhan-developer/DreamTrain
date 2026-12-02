import { describe, it, expect } from 'vitest';
import { ROUTES, ROUTE_ORDER, canSelect, gapRange, sanitizeRoute, sanitizeLeg, lockIcon } from '../../src/business/Routes.js';
import { REP, repDelta, disembarkEvent, clampRep, pickFareClass } from '../../src/business/Reputation.js';
import { Business } from '../../src/business/Business.js';
import { BUSINESS } from '../../src/business/BusinessConfig.js';

describe('Routes', () => {
  it('tablo değerleri', () => {
    expect(ROUTE_ORDER).toEqual(['short', 'long', 'scenic', 'storm']);
    expect(ROUTES.short).toMatchObject({ stops: 3, demand: 1, fare: 1, obstacle: 1 });
    expect(ROUTES.long.stops).toBeGreaterThan(ROUTES.short.stops); // uzun hat: daha çok durak
    expect(ROUTES.long).toMatchObject({ obstacle: 1.5 });
    expect(ROUTES.scenic).toMatchObject({ obstacle: 1 });
    expect(ROUTES.storm).toMatchObject({ obstacle: 3 });
    expect(ROUTES.storm.reputation).toBeGreaterThan(0);
    // rota kimliği: manzara = yüksek ücret / az talep; fırtına = yüksek risk, yüksek ücret ve talep
    expect(ROUTES.scenic.fare).toBeGreaterThanOrEqual(1.3);
    expect(ROUTES.scenic.demand).toBeLessThan(1);
    expect(ROUTES.storm.fare).toBeGreaterThanOrEqual(1.4);
    expect(ROUTES.storm.demand).toBeGreaterThan(1);
    expect(ROUTES.long.fare).toBeGreaterThan(1);
    for (const id of ROUTE_ORDER) {
      expect(ROUTES[id].fare).toBeGreaterThanOrEqual(1); // kısa hattan ucuz rota olmaz
      expect(ROUTES[id].demand).toBeGreaterThan(0);
      expect(ROUTES[id].gap).toBeGreaterThanOrEqual(700); // durak duyurusu 520 m, gap ± GAP_SPREAD
    }
  });

  it('kilitler: vagon ve itibar', () => {
    const cars = ['cab', 'boiler', 'passenger'];
    expect(canSelect('short', { reputation: 0 }, cars).ok).toBe(true);
    expect(canSelect('long', { reputation: 0 }, cars)).toMatchObject({ ok: false, reason: 'requires' });
    expect(canSelect('long', { reputation: 0 }, [...cars, 'passenger']).ok).toBe(true);
    expect(canSelect('scenic', { reputation: 0 }, cars).ok).toBe(false);
    expect(canSelect('scenic', { reputation: 0 }, [...cars, 'observation']).ok).toBe(true);
    const need = ROUTES.storm.reputation;
    expect(canSelect('storm', { reputation: need - 1 }, cars)).toMatchObject({ ok: false, reason: 'reputation', need });
    expect(canSelect('storm', { reputation: need }, cars).ok).toBe(true);
    expect(canSelect('nope', {}, cars).reason).toBe('unknown');
    expect(lockIcon(canSelect('storm', { reputation: 0 }, cars))).toBe(`⭐ ${ROUTES.storm.reputation}`);
  });

  it('aralık ve sanitize', () => {
    const g = gapRange('short');
    expect(g.min).toBeLessThan(ROUTES.short.gap);
    expect(g.max).toBeGreaterThan(ROUTES.short.gap);
    expect(sanitizeRoute('x')).toBe('short');
    expect(sanitizeRoute('storm')).toBe('storm');
    expect(sanitizeLeg(99, 'short')).toBe(2);
    expect(sanitizeLeg(-3, 'short')).toBe(0);
    expect(sanitizeLeg(NaN, 'long')).toBe(0);
  });
});

describe('Reputation', () => {
  it('olay deltaları', () => {
    for (const [k, v] of Object.entries(REP.events)) expect(repDelta(k)).toBe(v);
    for (const k of ['onTime', 'happy', 'routeDone', 'contractDone']) expect(repDelta(k)).toBeGreaterThan(0);
    for (const k of ['angry', 'missed', 'damage', 'contractFail']) expect(repDelta(k)).toBeLessThan(0);
    expect(repDelta('missed')).toBeLessThan(repDelta('angry')); // durak kaçırmak kızgın yolcudan ağır
    expect(repDelta('?')).toBe(0);
  });

  it('iniş olayı eşikleri', () => {
    expect(disembarkEvent(0.8, false)).toBe('happy');
    expect(disembarkEvent(1.2, false)).toBe('happy');
    expect(disembarkEvent(0.79, false)).toBeNull();
    expect(disembarkEvent(0.3, false)).toBeNull();
    expect(disembarkEvent(0.29, false)).toBe('angry');
    expect(disembarkEvent(1, true)).toBe('angry');
  });

  it('0–100 sınırı', () => {
    expect(clampRep(-5)).toBe(0);
    expect(clampRep(150)).toBe(REP.max);
    expect(clampRep(NaN)).toBe(0);
    const b = new Business({ reputation: 99.5 });
    expect(b.addReputation('routeDone')).toBe(0.5);
    expect(b.reputation).toBe(100);
    const c = new Business({ reputation: 1 });
    expect(c.addReputation('missed')).toBe(-1);
    expect(c.reputation).toBe(0);
  });

  it('Standart bilet itibar 25 ve üzerinde, yarı yarıya', () => {
    expect(BUSINESS.fare.standard).toBe(3);
    expect(pickFareClass(24, () => 0)).toBe('economy');
    expect(pickFareClass(25, () => 0.49)).toBe('standard');
    expect(pickFareClass(25, () => 0.5)).toBe('economy');
    const b = new Business({ reputation: 30 });
    b.rand = () => 0.1;
    const t = b.issueTicket({ npcId: 1, fromNo: 0, toNo: 2 });
    expect(t.cls).toBe('standard');
    expect(t.fare).toBe(6); // 3 ◆ × 2 durak × kısa hat ×1
    b.rand = () => 0.9;
    expect(b.issueTicket({ npcId: 2, fromNo: 0, toNo: 2 }).fare).toBe(4);
  });
});

describe('Business rota', () => {
  it('rota ücreti ve gözlem bonusu bilet kesilirken sabitlenir', () => {
    const b = new Business({ reputation: 10 });
    b.selectRoute('scenic', [], { force: true });
    const t = b.issueTicket({ npcId: 1, fromNo: 0, toNo: 1, fareMul: 1.3 });
    const want = Math.round(BUSINESS.fare.economy * 1.3 * ROUTES.scenic.fare * 100) / 100; // sınıf × durak × gözlem × rota
    expect(t.fare).toBe(want);
    b.selectRoute('short', [], { force: true });
    expect(b.tickets.get(t.id).fare).toBe(want);
  });

  it('seçim kuralları, ilerleme, hat tamamlanınca routeDone itibarı', () => {
    const b = new Business({ reputation: 10 });
    expect(b.route).toBe('short');
    expect(b.selectRoute('storm', ['passenger'])).toBe(false);
    expect(b.selectRoute('long', ['passenger'])).toBe(false);
    expect(b.selectRoute('long', ['passenger', 'passenger'])).toBe(true);
    expect(b.routeLeg).toBe(0);
    const S = ROUTES.long.stops;
    for (let i = 0; i < S - 1; i++) expect(b.advanceRoute()).toBe(false);
    expect(b.routeLeg).toBe(S - 1);
    expect(b.advanceRoute()).toBe(true);
    expect(b.routeLeg).toBe(0);
    expect(b.route).toBe('long');
    expect(b.reputation).toBeCloseTo(10 + repDelta('routeDone'), 5);
  });

  it('kayıt: rota, ilerleme ve seferlik itibar korunur; bozuk değer onarılır', () => {
    const b = new Business({ reputation: 20 });
    b.selectRoute('scenic', [], { force: true });
    b.advanceRoute();
    b.addReputation('happy');
    const again = new Business(b.toSave());
    expect(again.route).toBe('scenic');
    expect(again.routeLeg).toBe(1);
    expect(again.repTrip).toBeCloseTo(repDelta('happy'), 5);
    expect(again.reputation).toBeCloseTo(20 + repDelta('happy'), 5);
    const bad = new Business({ route: 'zzz', routeLeg: 'x', reputation: 500, repTrip: 'a' });
    expect(bad.route).toBe('short');
    expect(bad.routeLeg).toBe(0);
    expect(bad.reputation).toBe(100);
    expect(bad.repTrip).toBe(0);
  });

  it('hesaplaşma seferlik itibar değişimini tek satır olarak taşır ve sıfırlar', () => {
    const b = new Business({ reputation: 10 });
    const t = b.issueTicket({ npcId: 1, fromNo: 0, toNo: 1 });
    b.addReputation('onTime');
    b.addReputation('happy');
    b.addReputation('missed');
    const sum = repDelta('onTime') + repDelta('happy') + repDelta('missed');
    expect(b.preview().rep).toBeCloseTo(sum, 5);
    b.disembark(t.id);
    const rep = b.settle();
    expect(rep.rep).toBeCloseTo(sum, 5);
    expect(b.lastTrip.rep).toBeCloseTo(sum, 5);
    expect(b.repTrip).toBe(0);
  });
});
