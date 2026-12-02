// Bilet yaşam döngüsü (saf mantık): issued → completed / late / void → settled.
// Ücret kesildiği anda sabitlenir; settled bilet bir daha tahsil edilemez.
import { BUSINESS, FARE_CLASSES } from './BusinessConfig.js';

export const TICKET = { ISSUED: 'issued', COMPLETED: 'completed', LATE: 'late', VOID: 'void', SETTLED: 'settled' };

const r2 = (x) => Math.round(x * 100) / 100;

export class TicketSystem {
  constructor({ lateRate = BUSINESS.lateRate, fares = BUSINESS.fare, settledMax = BUSINESS.settledIdsMax } = {}) {
    this.lateRate = lateRate;
    this.fares = fares;
    this.settledMax = settledMax;
    this.list = []; // açık (henüz kapanmamış) bilet kayıtları
    this.seq = 0;
    this.settledIds = []; // yalnızca son N tahsil edilmiş kimlik
  }

  /** Bilet düzenle; ücret = sınıf fiyatı × durak sayısı × fareMul (gözlem vagonu bonusu). Yolcunun açık bileti varsa ya da geçersizse null. */
  issue({ npcId = null, name = '', fromNo, fromName = '', toNo, toName = '', cls = 'economy', fareMul = 1 }) {
    if (!FARE_CLASSES.includes(cls)) return null;
    if (!Number.isFinite(fromNo) || !Number.isFinite(toNo) || toNo <= fromNo) return null;
    if (npcId != null && this.list.some((t) => t.npcId === npcId && this.isOpen(t))) return null;
    const id = `T${++this.seq}`;
    const t = { id, npcId, name, fromNo, fromName, toNo, toName, cls, fare: r2(this.fares[cls] * (toNo - fromNo) * (fareMul > 0 ? fareMul : 1)), state: TICKET.ISSUED };
    this.list.push(t);
    return t;
  }

  get(id) {
    return this.list.find((t) => t.id === id) || null;
  }

  isOpen(t) {
    return t.state === TICKET.ISSUED || t.state === TICKET.COMPLETED || t.state === TICKET.LATE;
  }

  isSettled(id) {
    return this.settledIds.includes(id);
  }

  /** Yolcu varış durağında indi */
  complete(id) {
    const t = this.get(id);
    if (!t || t.state !== TICKET.ISSUED) return null;
    t.state = TICKET.COMPLETED;
    return t;
  }

  /** Durak kaçtığı için sonraki durakta indi */
  late(id) {
    const t = this.get(id);
    if (!t || t.state !== TICKET.ISSUED) return null;
    t.state = TICKET.LATE;
    return t;
  }

  /** Bilet iptal (yolculuk tamamlanmadı / yolcu kayboldu): gelir yok */
  voidTicket(id) {
    const t = this.get(id);
    if (!t || t.state !== TICKET.ISSUED) return null;
    t.state = TICKET.VOID;
    return t;
  }

  /** Bu biletten tahsil edilebilir tutar */
  collectible(t) {
    if (t.state === TICKET.COMPLETED) return t.fare;
    if (t.state === TICKET.LATE) return r2(t.fare * this.lateRate);
    return 0;
  }

  /** Tahsil edilebilir koçanlar (completed + late) */
  collectibles() {
    return this.list.filter((t) => t.state === TICKET.COMPLETED || t.state === TICKET.LATE);
  }

  collectibleTotal() {
    return r2(this.collectibles().reduce((s, t) => s + this.collectible(t), 0));
  }

  /** Kesilmiş ama tahsil edilmemiş: issued + completed + late biletlerin kalan değeri */
  pendingValue() {
    let s = 0;
    for (const t of this.list) s += t.state === TICKET.ISSUED ? t.fare : this.collectible(t);
    return r2(s);
  }

  /** Tahsil edildi olarak işaretle (yalnızca completed/late); ikinci kez asla */
  markSettled(id) {
    const t = this.get(id);
    if (!t || this.isSettled(id)) return null;
    if (t.state !== TICKET.COMPLETED && t.state !== TICKET.LATE) return null;
    const done = { ...t };
    t.state = TICKET.SETTLED;
    this.settledIds.push(id);
    if (this.settledIds.length > this.settledMax) this.settledIds.splice(0, this.settledIds.length - this.settledMax);
    return done; // tahsil anındaki hâli (completed/late) döner
  }

  /** Kapanmış (settled/void) kayıtları defterden at */
  prune() {
    this.list = this.list.filter((t) => this.isOpen(t));
  }

  serialize() {
    return { seq: this.seq, list: this.list.map((t) => ({ ...t })) };
  }

  /** Devam kaydından yükle: kalıcı settledIds'te olan biletler (hangi durumda olursa olsun) settled sayılır ve atılır. */
  restore(data, settledIds = this.settledIds) {
    this.settledIds = Array.isArray(settledIds) ? settledIds.slice(-this.settledMax) : [];
    this.seq = Math.max(this.seq, Number(data?.seq) || 0);
    this.list = [];
    for (const t of Array.isArray(data?.list) ? data.list : []) {
      if (!t || typeof t.id !== 'string' || !FARE_CLASSES.includes(t.cls) || !Object.values(TICKET).includes(t.state)) continue;
      if (!Number.isFinite(t.fare) || t.fare < 0) continue;
      if (this.isSettled(t.id) || t.state === TICKET.SETTLED) continue; // zaten tahsil edilmiş
      this.list.push({ ...t });
    }
  }
}
