import { describe, it, expect } from 'vitest';
import { BUSINESS, defaultBusiness } from '../../src/business/BusinessConfig.js';
import { TicketSystem, TICKET } from '../../src/business/TicketSystem.js';
import { EconomySystem } from '../../src/business/EconomySystem.js';
import { Business, sanitizeBusiness } from '../../src/business/Business.js';
import { SaveSystem, defaultSave, SAVE_VERSION, SAVE_KEY } from '../../src/systems/SaveSystem.js';

const info = (n, from = 1, to = 3, extra = {}) => ({ npcId: `n${n}`, name: `Yolcu ${n}`, fromNo: from, fromName: `D${from}`, toNo: to, toName: `D${to}`, ...extra });

describe('BusinessConfig', () => {
  it('başlangıç değerleri tasarımla uyumlu', () => {
    expect(BUSINESS.startBalance).toBe(25);
    expect(BUSINESS.fare.economy).toBe(2);
    expect(BUSINESS.fare.standard).toBe(3);
    expect(BUSINESS.startReputation).toBe(10);
    expect(BUSINESS.lateRate).toBe(0.5);
  });
});

describe('TicketSystem', () => {
  it('ücret sınıf fiyatı × durak sayısı ve kesildiği anda sabit', () => {
    const ts = new TicketSystem();
    const t = ts.issue(info(1, 1, 4));
    expect(t.fare).toBe(6);
    expect(t.state).toBe(TICKET.ISSUED);
    ts.fares = { economy: 99, standard: 99 };
    expect(ts.get(t.id).fare).toBe(6);
    const s = new TicketSystem().issue(info(2, 1, 3, { cls: 'standard' }));
    expect(s.fare).toBe(6);
  });

  it('geçersiz bilet reddedilir; aynı yolcuya ikinci açık bilet kesilmez', () => {
    const ts = new TicketSystem();
    expect(ts.issue(info(1, 3, 3))).toBeNull();
    expect(ts.issue(info(1, 3, 2))).toBeNull();
    expect(ts.issue(info(1, 1, 2, { cls: 'vip' }))).toBeNull();
    expect(ts.issue(info(1, 1, 2))).not.toBeNull();
    expect(ts.issue(info(1, 1, 3))).toBeNull();
  });

  it('kimlikler tekil', () => {
    const ts = new TicketSystem();
    const ids = new Set();
    for (let i = 0; i < 20; i++) ids.add(ts.issue(info(i)).id);
    expect(ids.size).toBe(20);
  });

  it('settledIds yalnızca son N kimliği tutar', () => {
    const ts = new TicketSystem({ settledMax: 5 });
    for (let i = 0; i < 12; i++) {
      const t = ts.issue(info(i));
      ts.complete(t.id);
      ts.markSettled(t.id);
    }
    expect(ts.settledIds.length).toBe(5);
    expect(ts.settledIds[4]).toBe('T12');
  });
});

describe('EconomySystem: çift yazım ve tamamlanmayan yolculuk', () => {
  const mk = () => {
    const tickets = new TicketSystem();
    return { tickets, eco: new EconomySystem({ tickets }) };
  };

  it('bir bilet geliri iki kez yazılamaz', () => {
    const { tickets, eco } = mk();
    const t = tickets.issue(info(1, 1, 3)); // 4 ◆
    tickets.complete(t.id);
    const r1 = eco.settle(tickets);
    expect(r1.income.tickets).toBe(4);
    expect(eco.balance).toBe(25 + 4);
    expect(eco.settle(tickets)).toBeNull();
    expect(eco.balance).toBe(29);
    expect(tickets.markSettled(t.id)).toBeNull();
    // bilet satırı elle geri yüklense bile kalıcı kimlik engeller
    tickets.list.push({ ...t, state: TICKET.COMPLETED });
    expect(eco.settle(tickets)).toBeNull();
    expect(eco.balance).toBe(29);
  });

  it('earn("tickets") reddedilir: bilet geliri yalnızca settle ile girer', () => {
    const { eco } = mk();
    expect(eco.earn(10, 'tickets')).toBe(false);
    expect(eco.balance).toBe(25);
  });

  it('tamamlanmayan yolculuk tahsil edilemez', () => {
    const { tickets, eco } = mk();
    const t = tickets.issue(info(1, 1, 3));
    expect(eco.settle(tickets)).toBeNull();
    expect(tickets.markSettled(t.id)).toBeNull();
    expect(eco.balance).toBe(25);
    tickets.voidTicket(t.id);
    expect(tickets.complete(t.id)).toBeNull(); // void sonrası tamamlanamaz
    expect(eco.settle(tickets)).toBeNull();
    expect(eco.balance).toBe(25);
  });

  it('bakiye eksiye düşmez; yetmeyen gider false döner ve hiçbir şeyi değiştirmez', () => {
    const { eco } = mk();
    expect(eco.spend(30, 'supplies')).toBe(false);
    expect(eco.balance).toBe(25);
    expect(eco.ledger.expense.supplies).toBe(0);
    expect(eco.spend(25, 'supplies')).toBe(true);
    expect(eco.balance).toBe(0);
    expect(eco.spend(1, 'fuel')).toBe(false);
    expect(eco.balance).toBe(0);
    expect(eco.spend(-5, 'fuel')).toBe(false);
    expect(eco.spend(1, 'bilinmeyen')).toBe(false);
    expect(eco.spend(1, 'refund')).toBe(false);
  });
});

describe('iade/late muhasebesi', () => {
  it('late bilet: brüt ücret gelir, kesilen yarısı iade; bakiye = brüt − iade; pending tutarlı', () => {
    const tickets = new TicketSystem();
    const eco = new EconomySystem({ tickets });
    const a = tickets.issue(info(1, 1, 4)); // 6
    const b = tickets.issue(info(2, 1, 3)); // 4
    const c = tickets.issue(info(3, 1, 2)); // 2
    expect(eco.pending).toBe(12);
    tickets.complete(a.id);
    tickets.late(b.id);
    expect(eco.pending).toBe(6 + 2 + 2); // completed 6 + late 2 + issued 2
    expect(tickets.collectibleTotal()).toBe(8);
    const rep = eco.settle(tickets);
    expect(rep.income.tickets).toBe(10);
    expect(rep.expense.refund).toBe(2);
    expect(rep.net).toBe(8);
    expect(eco.balance).toBe(25 + 8);
    expect(rep.completed).toBe(1);
    expect(rep.late).toBe(1);
    expect(eco.pending).toBe(2); // yalnızca hâlâ trendeki c
    expect(tickets.get(c.id).state).toBe(TICKET.ISSUED);
  });

  it('pending her an issued+completed+late kalan değerlerin toplamı', () => {
    const tickets = new TicketSystem();
    const eco = new EconomySystem({ tickets });
    const list = [1, 2, 3, 4, 5].map((i) => tickets.issue(info(i, 1, 1 + i)));
    const expected = () => tickets.list.reduce((s, t) => s + (t.state === 'issued' ? t.fare : t.state === 'completed' ? t.fare : t.state === 'late' ? t.fare * 0.5 : 0), 0);
    expect(eco.pending).toBe(expected());
    tickets.complete(list[0].id);
    expect(eco.pending).toBe(expected());
    tickets.late(list[1].id);
    expect(eco.pending).toBe(expected());
    tickets.voidTicket(list[2].id);
    expect(eco.pending).toBe(expected());
    eco.settle(tickets);
    expect(eco.pending).toBe(expected());
  });
});

describe('sefer gelir/gider', () => {
  it('rapor satırları doğru; net = iki hesaplaşma arası bakiye değişimi', () => {
    const b = new Business(null);
    const start = b.balance;
    b.earn(3, 'tips');
    b.earn(5, 'food');
    b.earn(2, 'other');
    expect(b.spend(2, 'supplies')).toBe(true);
    expect(b.spend(1, 'water')).toBe(true);
    expect(b.spend(4, 'fuel')).toBe(true);
    expect(b.spend(1, 'maintenance')).toBe(true);
    expect(b.spend(3, 'repair')).toBe(true);
    const t1 = b.issueTicket(info(1, 1, 3)); // 4
    const t2 = b.issueTicket(info(2, 1, 4)); // 6, late: 3
    b.disembark(t1.id);
    b.disembark(t2.id, { late: true });
    b.disembark(null); // biletsiz
    const prev = b.preview();
    const r = b.settle();
    expect(r.income).toEqual({ tickets: 10, tips: 3, food: 5, contract: 0, other: 2 });
    expect(r.expense).toEqual({ fuel: 4, water: 1, supplies: 2, maintenance: 1, repair: 3, staff: 0, refund: 3 });
    expect(r.totalIncome).toBe(20);
    expect(r.totalExpense).toBe(14);
    expect(r.net).toBe(6);
    expect(b.balance - start).toBe(r.net);
    expect(prev.net).toBe(r.net);
    expect(r.voided).toBe(1);
    expect(b.lastTrip.net).toBe(6);
    // defter kapandı: ikinci sefer sıfırdan
    b.earn(1, 'tips');
    const t3 = b.issueTicket(info(3, 5, 6)); // 2
    b.disembark(t3.id);
    const r2 = b.settle();
    expect(r2.net).toBe(3);
    expect(r2.tripNo).toBe(2);
  });
});

describe('Business: serialize → deserialize', () => {
  it('bakiye ve biletler korunur', () => {
    const b = new Business(null);
    b.earn(7, 'tips');
    b.spend(3, 'supplies');
    const t1 = b.issueTicket(info(1, 1, 3));
    b.issueTicket(info(2, 1, 2));
    b.disembark(t1.id);
    const save = JSON.parse(JSON.stringify(b.toSave()));
    const resume = JSON.parse(JSON.stringify(b.packResume()));
    const b2 = new Business(save);
    b2.loadResume(resume);
    expect(b2.balance).toBe(b.balance);
    expect(b2.pending).toBe(b.pending);
    expect(b2.collectible).toBe(4);
    expect(b2.tickets.list.map((t) => [t.id, t.state])).toEqual(b.tickets.list.map((t) => [t.id, t.state]));
    expect(b2.economy.ledger).toEqual(b.economy.ledger);
    // yeniden hesaplaşma sorunsuz
    const r = b2.settle();
    expect(r.income.tickets).toBe(4);
  });

  it('bozuk kayıt güvenli varsayılana döner', () => {
    expect(sanitizeBusiness(null)).toEqual({ ...defaultBusiness(), econV: 2 }); // temizlenmiş kayıt ölçek sürümünü taşır
    const s = sanitizeBusiness({ balance: 'x', settledIds: 'y', stats: 5, ledger: { income: { tips: -3 } } });
    expect(s.balance).toBe(25);
    expect(s.settledIds).toEqual([]);
    expect(s.ledger.income.tips).toBe(0);
    expect(sanitizeBusiness({ balance: -9 }).balance).toBe(0);
  });
});

describe('devam kaydıyla çift ödeme', () => {
  it('kaydet → hesaplaş → yeniden yükle → tekrar hesaplaş: bakiye değişmez', () => {
    const b = new Business(null);
    const t1 = b.issueTicket(info(1, 1, 3)); // 4
    const t2 = b.issueTicket(info(2, 1, 4)); // 6
    b.disembark(t1.id);
    b.disembark(t2.id);
    // durağa varış anı: devam kaydı (biletler orada hâlâ completed)
    const resume = JSON.parse(JSON.stringify(b.packResume()));
    // Nuri'de hesaplaşma → kalıcı bakiye kaydedilir
    expect(b.settle().net).toBe(10);
    const persisted = JSON.parse(JSON.stringify(b.toSave()));
    expect(persisted.balance).toBe(35);
    // sekme kapandı; kalıcı blok (hesaplaşma sonrası) + varış anı devam kaydı yüklenir
    const b2 = new Business(persisted);
    b2.loadResume(resume);
    expect(b2.balance).toBe(35);
    expect(b2.collectible).toBe(0);
    expect(b2.settle()).toBeNull();
    expect(b2.balance).toBe(35);
  });

  it('tahsil edilmiş bir bilet yeniden yolculukta tamamlansa da ödenmez', () => {
    const b = new Business(null);
    const t = b.issueTicket(info(1, 1, 3));
    const resume = JSON.parse(JSON.stringify(b.packResume())); // yolcu daha trende, bilet issued
    b.disembark(t.id);
    b.settle(); // bakiye 29
    const b2 = new Business(JSON.parse(JSON.stringify(b.toSave())));
    b2.loadResume(resume);
    expect(b2.tickets.get(t.id)).toBeNull();
    expect(b2.disembark(t.id)).toBe(TICKET.VOID);
    expect(b2.settle()).toBeNull();
    expect(b2.balance).toBe(29);
  });

  it('devam kaydındaki eski sefer defteri hesaplaşma sonrası yeniden görünmez', () => {
    const b = new Business(null);
    b.earn(5, 'tips');
    const t = b.issueTicket(info(1, 1, 2));
    b.disembark(t.id);
    const resume = JSON.parse(JSON.stringify(b.packResume()));
    b.settle();
    const b2 = new Business(JSON.parse(JSON.stringify(b.toSave())));
    b2.loadResume(resume);
    expect(b2.economy.ledger.income.tips).toBe(0);
  });

  it('yeni yolculukta bilet kimlikleri kalıcı sayaçla tekil kalır', () => {
    const b = new Business(null);
    const t = b.issueTicket(info(1, 1, 2));
    b.disembark(t.id);
    b.settle();
    const b2 = new Business(JSON.parse(JSON.stringify(b.toSave()))); // yeni oturum, yeni yolculuk
    b2.newRun();
    const t2 = b2.issueTicket(info(1, 1, 2));
    expect(t2.id).not.toBe(t.id);
    expect(b2.tickets.isSettled(t2.id)).toBe(false);
    b2.disembark(t2.id);
    expect(b2.settle().net).toBe(2);
  });

  it('eski devam kaydı (bilet yok) çökmeden biletsiz yüklenir', () => {
    const b = new Business(null);
    expect(() => b.loadResume(undefined)).not.toThrow();
    expect(() => b.loadResume({ tickets: 'bozuk' })).not.toThrow();
    expect(b.tickets.list).toEqual([]);
  });
});

describe('SaveSystem v3 migration', () => {
  const memStore = (init = {}) => {
    const m = { ...init };
    return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; }, m };
  };

  it('SAVE_VERSION 3 ve varsayılan business bloğu', () => {
    expect(SAVE_VERSION).toBe(3);
    const d = defaultSave();
    expect(d.version).toBe(3);
    expect(d.business.balance).toBe(25);
    expect(d.business.settledIds).toEqual([]);
  });

  it('v2 kayıt yüklenince business varsayılanla eklenir, mevcut veriler korunur', () => {
    const v2 = { version: 2, highScore: 777, runs: 4, totals: { prisms: 9 }, resume: null };
    const s = new SaveSystem(memStore({ [SAVE_KEY]: JSON.stringify(v2) }));
    expect(s.data.version).toBe(3);
    expect(s.data.highScore).toBe(777);
    expect(s.data.totals.prisms).toBe(9);
    expect(s.data.business.balance).toBe(25);
    expect(new Business(s.data.business).balance).toBe(25);
  });

  it('bozuk business bloğu çökertmez', () => {
    const s = new SaveSystem(memStore({ [SAVE_KEY]: JSON.stringify({ version: 3, business: { balance: 'abc', settledIds: 7 } }) }));
    expect(s.data.business.balance).toBe(25);
    expect(Array.isArray(s.data.business.settledIds)).toBe(true);
  });

  it('eski ölçekteki atölye / salon seviyeleri yüklemede bir kez çevrilir; kaydet-yükle döngüsü seviyeleri şişirmez', () => {
    const store = memStore({ [SAVE_KEY]: JSON.stringify({ version: 3, business: { balance: 40, upgrades: { comfort: 1, kitchen: 0, boiler: 2, cylinder: 3 }, stations: { 'Ay Işığı': { lounge: 1 } } } }) });
    let s = new SaveSystem(store);
    let b = new Business(s.data.business);
    const want = { comfort: 2, kitchen: 0, boiler: 4, cylinder: 5 };
    expect(b.upgrades).toEqual(want);
    expect(b.stations).toEqual({ 'Ay Işığı': { lounge: 2 } });
    for (let i = 0; i < 3; i++) {
      s.data.business = b.toSave();
      s.save();
      s = new SaveSystem(store);
      b = new Business(s.data.business);
      expect(b.upgrades).toEqual(want);
      expect(b.stations).toEqual({ 'Ay Işığı': { lounge: 2 } });
    }
  });

  it('kaydedilen bakiye yeniden yüklenince korunur', () => {
    const store = memStore();
    const s = new SaveSystem(store);
    const b = new Business(s.data.business);
    b.earn(12, 'tips');
    s.data.business = b.toSave();
    s.save();
    const s2 = new SaveSystem(store);
    expect(new Business(s2.data.business).balance).toBe(37);
  });
});
