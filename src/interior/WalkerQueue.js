// Yürüyen yolcuların sıraya girip beklemesi için saf (Three.js'siz, test edilebilir) kurallar:
//  - yolun önünde (≈0,75 m) başka biri varsa bekle (blockerAhead)
//  - kapı/körük tek kişilik: kapı kilidi (DoorLocks), sıradaki dışarıda / koridorda bekler
//  - çok uzun beklemede (≈4 sn) düşük öncelikli olan koltuk sırasının boşluğuna çekilir (refugeOffset)
// Koordinatlar: u = trenin boyuna konumu, v = yanal (koridor ortası 0, koltuk sıraları ±0,8 civarı).

export const Q = {
  ahead: 0.75, // yolun önünde bu kadar yakında biri varsa dur
  body: 0.42, // yanal olarak bundan yakınsa "aynı yolda" sayılır
  sidestepAfter: 2.5, // bu kadar sn bekleyen, düşük öncelikli olan koltuk sırası boşluğuna çekilir (görev tanımındaki ≈4 sn: deadlock 2 sn rol değişiminden sonra)
  ghostAfter: 9, // yine de çözülmezse kısa süre içinden geçilir (kalıcı tıkanma olmasın)
  ghostFor: 1.5,
  overlap: 0.3, // iç içe geçmişse yön gözetmeden (öncelikli olmayan) durur
  refuge: 0.85, // koltuk sırası boşluğunun yanal konumu (|v|)
  doorZone: 1.9, // biniş yapan, kapı merkezinden bu kadar (≈ inenin bekleme noktasının ötesine) uzaklaşınca kilidi bırakır
  queueGap: 0.9, // peronda sıradaki, kapı doluyken kapının bu kadar önünde bekler
  doorWait: 1.7, // inen, kapı merkezine bu kadar yaklaşınca kilit ister (doluysa burada bekler)
  lockMax: 14, // sahipsiz/takılı kilit en çok bu kadar sn tutulur
};

/**
 * Yürüyenin gideceği yönde (du, dv) hemen önünde duran en yakın kişiyi bulur.
 * @param {{u:number, v:number, du:number, dv:number, rank?:number, id?:number}} me  konum ve (normalize edilmemiş) yürüme yönü
 * @param {Array<{u:number, v:number, rank?:number, id?:number}>} others  diğerleri (me hariç)
 * @returns {object|null}
 */
export function blockerAhead(me, others, { ahead = Q.ahead, body = Q.body } = {}) {
  const len = Math.hypot(me.du, me.dv);
  if (len < 1e-6) return null;
  const du = me.du / len;
  const dv = me.dv / len;
  let best = null;
  let bd = Infinity;
  for (const o of others) {
    const ru = o.u - me.u;
    const rv = o.v - me.v;
    const along = ru * du + rv * dv;
    const lat = Math.abs(ru * dv - rv * du);
    // iç içe geçmiş (yön gözetmeden): öncelikli olmayan durur, diğeri uzaklaşır
    const stacked = me.rank !== undefined && o.rank !== undefined && Math.hypot(ru, rv) < Q.overlap && yieldsTo(me, o);
    if (stacked || (along > 0 && along < ahead && lat < body && along < bd)) {
      bd = stacked ? -1 : along;
      best = o;
    }
  }
  return best;
}

/** a, b'ye yol vermeli mi? rank büyük olan yol verir; eşitse kimliği büyük olan. */
export function yieldsTo(a, b) {
  if (a.rank !== b.rank) return a.rank > b.rank;
  return (a.id ?? 0) > (b.id ?? 0);
}

/**
 * Uzun beklemede yol veren yolcunun gideceği yan konum (koltuk sırasının boşluğu): koltuk tarafına, |v| = refuge.
 * @returns {number} v'ye eklenecek yan kayma
 */
export function refugeOffset(side, v) {
  return (side >= 0 ? 1 : -1) * Q.refuge - v;
}

/**
 * Kapı/körük kilidi: aynı anda tek kişi. key → sahip (kimlik nesnesi). Sahip değişmez; bırakmazsa lockMax sn sonra düşer.
 */
export class DoorLocks {
  constructor() {
    this.map = new Map(); // key → { owner, t }
  }

  holder(key) {
    return this.map.get(key)?.owner ?? null;
  }

  /** Kilidi alır (boşsa ya da zaten sahibiyse). Alamazsa false. */
  tryAcquire(key, owner) {
    const e = this.map.get(key);
    if (e && e.owner !== owner) return false;
    if (!e) this.map.set(key, { owner, t: 0 });
    return true;
  }

  /** Bu sahip herhangi bir kilidi tutuyor mu? */
  owns(owner) {
    if (!owner) return false;
    for (const e of this.map.values()) if (e.owner === owner) return true;
    return false;
  }

  /** Başkası tutuyor mu? (sahibi sen değilsen ve dolu ise true) */
  busyFor(key, owner) {
    const e = this.map.get(key);
    return !!e && e.owner !== owner;
  }

  release(key, owner) {
    const e = this.map.get(key);
    if (e && e.owner === owner) this.map.delete(key);
  }

  /** Kilidin sahibini devret (iç yürüyenden perondaki figüre vb.) */
  reassign(key, from, to) {
    const e = this.map.get(key);
    if (e && e.owner === from) e.owner = to;
  }

  releaseOwner(owner) {
    if (!owner) return;
    for (const [k, e] of this.map) if (e.owner === owner) this.map.delete(k);
  }

  /** Zaman ilerler; çok uzun tutulan kilit düşer (kilitlenme güvencesi) */
  tick(dt) {
    for (const [k, e] of this.map) {
      e.t += dt;
      if (e.t > Q.lockMax) this.map.delete(k);
    }
  }

  clear() {
    this.map.clear();
  }

  /** Kapı anahtarı: aynı körük kapısı için hep aynı sayı (iki yan kapı da aynı kilidi paylaşır) */
  static key(u) {
    return Math.round(u * 10);
  }
}
