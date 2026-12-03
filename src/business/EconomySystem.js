// Bakiye ve sefer defteri (saf mantık). Para tek kaynaktan akar: balance.
// Bilet geliri yalnızca settle() ile girer (earn('tickets') reddedilir) — bilet başına tek yazım.
import { BUSINESS, emptyLedger } from './BusinessConfig.js';

const r2 = (x) => Math.round(x * 100) / 100;
const sum = (o) => r2(Object.values(o).reduce((a, b) => a + b, 0));

export class EconomySystem {
  /** @param {{tickets?: import('./TicketSystem.js').TicketSystem, balance?: number}} opts */
  constructor({ tickets = null, balance = BUSINESS.startBalance } = {}) {
    this.tickets = tickets;
    this.balance = r2(Math.max(0, balance));
    this.ledger = emptyLedger(); // açık sefer defteri
    this.tripNo = 0; // kapanan sefer sayısı
    this.lastTrip = null;
  }

  /** Kesilmiş ama tahsil edilmemiş bilet değeri (biletlerden türetilir: sapma olamaz) */
  get pending() {
    return this.tickets ? this.tickets.pendingValue() : 0;
  }

  /** Anında gelir (bahşiş, yemek, diğer). Bilet geliri buradan girmez. */
  earn(amount, cat = 'other') {
    if (!Number.isFinite(amount) || amount <= 0) return false;
    if (cat === 'tickets' || !(cat in this.ledger.income)) return false;
    this.balance = r2(this.balance + amount);
    this.ledger.income[cat] = r2(this.ledger.income[cat] + amount);
    return true;
  }

  /** Gider. Bakiye yetmezse false döner, hiçbir şey değişmez; bakiye eksiye düşmez. */
  spend(amount, cat = 'supplies') {
    if (!Number.isFinite(amount) || amount < 0) return false;
    if (cat === 'refund' || !(cat in this.ledger.expense)) return false; // iade yalnızca settle içinde
    if (amount > this.balance + 1e-9) return false;
    this.balance = r2(this.balance - amount);
    this.ledger.expense[cat] = r2(this.ledger.expense[cat] + amount);
    return true;
  }

  /** Yatırım (vagon satın alma): bakiyeden düşer, sefer defterine yazılmaz. Yetmezse false, hiçbir şey değişmez. */
  invest(amount) {
    if (!Number.isFinite(amount) || amount <= 0 || amount > this.balance + 1e-9) return false;
    this.balance = r2(this.balance - amount);
    return true;
  }

  /** Açık defterin anlık özeti (sefer raporu biçiminde); `extra` tahsil edilecek koçan satırlarını ekler */
  snapshot(extra = null) {
    const income = { ...this.ledger.income };
    const expense = { ...this.ledger.expense };
    if (extra) {
      income.tickets = r2(income.tickets + extra.gross);
      expense.refund = r2(expense.refund + extra.refund);
    }
    const totalIncome = sum(income);
    const totalExpense = sum(expense);
    return { income, expense, totalIncome, totalExpense, net: r2(totalIncome - totalExpense) };
  }

  /** Tahsil edilecek koçanların (completed + late) brüt/iade/net özeti; hiçbir şeyi değiştirmez */
  preview(tickets = this.tickets, rate = 1) {
    const list = tickets.collectibles();
    let gross = 0;
    let refund = 0;
    let completed = 0;
    let late = 0;
    for (const t of list) {
      gross += t.fare;
      refund += t.fare - tickets.collectible(t);
      if (t.state === 'late') late++;
      else completed++;
    }
    gross = r2(gross * rate); // gişenin alış oranı (durağa göre)
    refund = r2(refund * rate);
    return { gross, refund, collect: r2(gross - refund), completed, late, count: list.length };
  }

  /**
   * Hesaplaşma: completed + late koçanlar teslim edilir, bakiyeye girer, defter kapanır.
   * Tahsil edilecek koçan yoksa null (defter açık kalır). Rapor lastTrip olur.
   * Bilet satırı brüt ücrettir; late biletin kesilen kısmı `refund` satırına yazılır; bakiye = brüt − iade.
   */
  settle(tickets = this.tickets, { voided = 0, rate = 1 } = {}) {
    rate = Number.isFinite(rate) && rate > 0 ? rate : 1;
    if (!tickets) return null;
    let gross = 0;
    let refund = 0;
    let completed = 0;
    let late = 0;
    for (const t of tickets.collectibles()) {
      const done = tickets.markSettled(t.id); // ikinci tahsil: null
      if (!done) continue;
      const got = done.state === 'late' ? r2(done.fare * tickets.lateRate) : done.fare;
      gross += done.fare;
      refund += done.fare - got;
      if (done.state === 'late') late++;
      else completed++;
    }
    if (completed + late === 0) return null;
    gross = r2(gross * rate); // gişenin alış oranı (durağa göre); geç kesintisi orandan önce uygulanmış olur
    refund = r2(refund * rate);
    this.balance = r2(this.balance + gross - refund);
    this.ledger.income.tickets = r2(this.ledger.income.tickets + gross);
    this.ledger.expense.refund = r2(this.ledger.expense.refund + refund);
    const snap = this.snapshot();
    this.tripNo++;
    this.lastTrip = { tripNo: this.tripNo, ...snap, completed, late, voided, rate, balance: this.balance };
    this.ledger = emptyLedger();
    tickets.prune();
    return this.lastTrip;
  }

  serialize() {
    return { balance: this.balance, ledger: { income: { ...this.ledger.income }, expense: { ...this.ledger.expense } }, tripNo: this.tripNo, lastTrip: this.lastTrip ? JSON.parse(JSON.stringify(this.lastTrip)) : null };
  }

  deserialize(d) {
    const num = (x, def = 0) => (Number.isFinite(x) ? x : def);
    this.balance = r2(Math.max(0, num(d?.balance, BUSINESS.startBalance)));
    this.ledger = emptyLedger();
    for (const c of Object.keys(this.ledger.income)) this.ledger.income[c] = Math.max(0, num(d?.ledger?.income?.[c]));
    for (const c of Object.keys(this.ledger.expense)) this.ledger.expense[c] = Math.max(0, num(d?.ledger?.expense?.[c]));
    this.tripNo = Math.max(0, num(d?.tripNo) | 0);
    this.lastTrip = d?.lastTrip && typeof d.lastTrip === 'object' ? d.lastTrip : null;
  }
}
