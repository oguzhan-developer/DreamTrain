// Körük kapısı koordinatörü ve ilerleme bekçisi (saf mantık, Three.js'siz, test edilebilir).
//  - Her kapının tek yetkili sırası vardır (FIFO): önce inenler, sonra binenler; eşikte aynı anda en fazla 1 kişi.
//  - Kapı seçimi yük dengelidir (pickDoor): yakınlık + o kapıdaki sıra uzunluğu.
//  - Progress: yürüyücünün ilerlemesini izler; sınırlı sürede ilerlemezse "takıldı" der (çağıran hedefe yumuşakça yerleştirir).
//  - Karşılıklı kaldırımlar: bir körük kapısına iki perondan binen varsa önce FIRST_SIDE (sol peron) biner, karşı taraf sırada bekler.
//    Eşikten giren binen, körük boşluğundan çıkana dek "geçişte" sayılır (cross); karşı yön o sürede kapıya giremez (ortada çarpışma olmaz).
// Düz kilitler (tür verilmeyen tryAcquire) koltuk sırası diz boşluğu gibi sıra gerektirmeyen yerler içindir.

export const DOOR = {
  holdMax: 14, // sahipsiz/takılı kilit en çok bu kadar sn tutulur (son güvence)
  queueStale: 1, // sıradaki, bu kadar sn tryAcquire çağırmazsa sıradan düşer
  stall: 3.5, // anlamlı ilerleme olmadan bu kadar sn → takıldı
  hardMax: 60, // bir biniş/iniş yürüyüşü en çok bu kadar sürer (kuyrukta beklemek dahil)
  speedEps: 0.15, // bundan yavaşsa "ilerlemiyor" (m/sn)
  loadPenalty: 3, // kapıdaki her kişi için ek maliyet (m)
  crossMax: 10, // körükte geçiş kaydı en çok bu kadar sn tutulur (iç yürüyüş bitmezse güvence)
};

/** Karşılıklı kaldırımlardan binişte önce binen taraf: trenin gidiş yönüne göre sol peron (x < 0) */
export const FIRST_SIDE = -1;

export const BOARD = {
  alightMax: 25, // inenlerin bitmesi en çok bu kadar beklenir; sonra biniş yine de başlar (kilitlenme güvencesi)
};

/**
 * Biniş kapısı: bir durakta önce inenler iner, sonra binenler biner. arm(stop) ile biniş beklemeye alınır;
 * tick(dt, alighting) her karede çağrılır: inen kalmadıysa ya da alightMax dolduysa bekleyen durağı döndürür (biniş başlar).
 */
export class BoardGate {
  constructor(max = BOARD.alightMax) {
    this.max = max;
    this.pending = null;
    this.t = 0;
    this.last = null;
  }

  /** Aynı durak zaten bekliyorsa süre sıfırlanmaz */
  arm(stop) {
    if (this.pending === stop) return;
    this.pending = stop;
    this.t = 0;
  }

  clear() {
    this.pending = null;
    this.t = 0;
    this.last = null;
  }

  /** alighting: kalan inen sayısı (ya da bool). Süre iniş ilerledikçe sıfırlanır: yalnız takılan iniş zaman aşımına düşer */
  tick(dt, alighting) {
    if (!this.pending) return null;
    const n = +alighting;
    if (this.last != null && n < this.last) this.t = 0;
    this.last = n;
    this.t += dt;
    if (alighting && this.t < this.max) return null;
    const s = this.pending;
    this.clear();
    return s;
  }
}

export class DoorLocks {
  constructor() {
    this.map = new Map(); // key → { owner, t }
    this.queues = new Map(); // key → [{ owner, prio, seq, idle }]
    this.claims = new Map(); // owner → key (henüz sıraya girmemiş ama o kapıya yönelmiş)
    this.cross = new Map(); // owner → { key, side, t }: eşikten girmiş, körük boşluğundan henüz çıkmamış binen
    this.seq = 0;
  }

  holder(key) {
    return this.map.get(key)?.owner ?? null;
  }

  /**
   * Kilidi alır (boşsa ve sıra sendeyse ya da zaten sahibiyse). Alamazsa false.
   * kind: 'leave' | 'board' → kapı sırası (inen önce, sonra giriş sırasına göre); verilmezse düz kilit.
   * side: binenin peron tarafı (−1 / 1; verilmezse owner.side). Karşı taraf körükteyken ya da sıra öbür taraftayken binen giremez.
   */
  tryAcquire(key, owner, kind = null, side = owner?.side ?? 0) {
    const e = this.map.get(key);
    if (e?.owner === owner) return true;
    if (!kind) {
      if (e) return false;
      this.map.set(key, { owner, t: 0 });
      return true;
    }
    let q = this.queues.get(key);
    if (!q) this.queues.set(key, (q = []));
    let me = q.find((x) => x.owner === owner);
    if (!me) {
      me = { owner, prio: kind === 'leave' ? 0 : 1, seq: ++this.seq, idle: 0, side: kind === 'board' ? Math.sign(side || 0) : 0 };
      q.push(me);
    }
    me.idle = 0;
    if (e) return false; // kapı dolu: sırada bekler
    const turn = this.turnOf(key);
    // körükte karşı yönde yürüyen varken girilmez: inen için herhangi bir binen, binen için öbür taraftan binen
    if (me.prio === 0 ? this.crossing(key) : turn && me.side && me.side !== turn) return false;
    // sıra başı: inenler önce; binenlerden yalnızca sırası gelen taraf (taraf bilinmeyen her zaman uygun)
    let head = null;
    for (const x of q) {
      if (x.prio === 1 && turn && x.side && x.side !== turn) continue;
      if (!head || x.prio < head.prio || (x.prio === head.prio && x.seq < head.seq)) head = x;
    }
    if (head !== me) return false;
    this._unqueue(owner);
    this.claims.delete(owner);
    this.map.set(key, { owner, t: 0 });
    if (kind === 'board') this.cross.set(owner, { key, side: me.side, t: 0 });
    return true;
  }

  /** Bu kapının körük boşluğunda geçişi süren binen var mı? */
  crossing(key) {
    for (const c of this.cross.values()) if (c.key === key) return true;
    return false;
  }

  /**
   * Kapının sırası hangi tarafta: körükte geçen varsa onun tarafı (akış sürer); yoksa o kapıya yönelmiş/sıradaki binenlerden
   * FIRST_SIDE (sol) varsa o, yoksa öbür taraf. 0: kısıt yok (binen yok ya da tarafı bilinmiyor).
   */
  turnOf(key) {
    for (const c of this.cross.values()) if (c.key === key && c.side) return c.side;
    let first = false;
    let other = 0;
    const see = (side) => {
      const s = Math.sign(side || 0);
      if (s === FIRST_SIDE) first = true;
      else if (s) other = s;
    };
    for (const x of this.queues.get(key) || []) if (x.prio === 1) see(x.side);
    for (const [o, k] of this.claims) if (k === key) see(o?.side);
    return first ? FIRST_SIDE : other;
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
    if (this.cross.get(owner)?.key === key) this.cross.delete(owner); // açıkça bırakan geçmiş sayılır
  }

  /** Kilidin sahibini devret (iç yürüyenden perondaki figüre vb.) */
  reassign(key, from, to) {
    const e = this.map.get(key);
    if (e && e.owner === from) e.owner = to;
  }

  /**
   * Sahibin tuttuğu tüm kilitleri bırakır; sıradan ve niyet kaydından da düşer.
   * keepCross: binen basamaktan içeri adım atınca kapı aynı taraftan sıradakine açılır ama körükten çıkana dek geçişte sayılır.
   */
  releaseOwner(owner, { keepCross = false } = {}) {
    if (!owner) return;
    for (const [k, e] of this.map) if (e.owner === owner) this.map.delete(k);
    this._unqueue(owner);
    this.claims.delete(owner);
    if (!keepCross) this.cross.delete(owner);
  }

  _unqueue(owner) {
    for (const [k, q] of this.queues) {
      const i = q.findIndex((x) => x.owner === owner);
      if (i >= 0) q.splice(i, 1);
      if (!q.length) this.queues.delete(k);
    }
  }

  /** Kapıdaki yük: tutan + sırada bekleyen + ona yönelmiş (henüz gelmemiş) kişi sayısı */
  load(key) {
    let n = (this.map.has(key) ? 1 : 0) + (this.queues.get(key)?.length || 0);
    for (const k of this.claims.values()) if (k === key) n++;
    return n;
  }

  /** Sıradakilerin sahipleri (sırayla: inenler önce) */
  queueOf(key) {
    return (this.queues.get(key) || []).slice().sort((a, b) => a.prio - b.prio || a.seq - b.seq).map((x) => x.owner);
  }

  /**
   * Yük dengeli kapı seçimi: en düşük (mesafe + yük × ceza). cands: [{ key, cost, ... }]. owner verilirse kapıya yönelmiş sayılır.
   * @returns {object|null} seçilen aday
   */
  pickDoor(cands, owner = null) {
    let best = null;
    let bc = Infinity;
    for (const c of cands) {
      const v = c.cost + this.load(c.key) * DOOR.loadPenalty;
      if (v < bc) {
        bc = v;
        best = c;
      }
    }
    if (best && owner) this.claims.set(owner, best.key);
    return best;
  }

  /** Zaman ilerler; çok uzun tutulan kilit düşer, uzun süredir istemeyen sıradan düşer (kilitlenme güvencesi) */
  tick(dt) {
    for (const [k, e] of this.map) {
      e.t += dt;
      if (e.t > DOOR.holdMax) this.map.delete(k);
    }
    for (const [k, q] of this.queues) {
      for (let i = q.length - 1; i >= 0; i--) {
        q[i].idle += dt;
        if (q[i].idle > DOOR.queueStale) q.splice(i, 1);
      }
      if (!q.length) this.queues.delete(k);
    }
    for (const [o, c] of this.cross) if ((c.t += dt) > DOOR.crossMax) this.cross.delete(o);
  }

  clear() {
    this.map.clear();
    this.queues.clear();
    this.claims.clear();
    this.cross.clear();
  }

  /** Hata ayıklama: kapı → { holder, queue } */
  snapshot(label = (o) => o?.name ?? o?.uid ?? String(o)) {
    const out = {};
    const keys = new Set([...this.map.keys(), ...this.queues.keys(), ...this.claims.values()]);
    for (const k of keys) out[k] = { holder: this.map.has(k) ? label(this.map.get(k).owner) : null, held: this.map.get(k)?.t ?? 0, queue: this.queueOf(k).map(label), claimed: [...this.claims.values()].filter((v) => v === k).length };
    return out;
  }

  /**
   * Kapı anahtarı: aynı körük kapısı için hep aynı sayı (iki yan kapı da aynı kilidi paylaşır).
   * Kapı u'su öndeki vagondan (uEnd + körük/2) ya da arkadakinden (uStart − körük/2) hesaplanabilir; ikisi kayan nokta
   * gürültüsüyle farklıdır (70,45 / 70,4499…). Önce gürültü silinir, sonra 0,1 m'ye yuvarlanır: iki hesap aynı anahtarı verir.
   */
  static key(u) {
    return Math.round(Math.round(u * 1000) / 100);
  }
}

/**
 * İlerleme bekçisi: step(dt, x, z, waiting) her karede çağrılır. Hızı eşiğin altındaysa ve meşru beklemede değilse
 * (kuyrukta başkasının geçmesini bekliyor) takılma sayacı işler; hareket sayacı sıfırlar. Toplam süre hardMax'ı aşarsa da takılmıştır.
 */
export class Progress {
  constructor({ stall = DOOR.stall, hard = DOOR.hardMax, eps = DOOR.speedEps } = {}) {
    this.stallMax = stall;
    this.hard = hard;
    this.eps = eps;
    this.stall = 0;
    this.age = 0;
    this.lx = null;
    this.lz = null;
  }

  step(dt, x, z, waiting = false) {
    this.age += dt;
    if (this.lx !== null && dt > 0) {
      if (Math.hypot(x - this.lx, z - this.lz) / dt > this.eps) this.stall = 0;
      else if (!waiting) this.stall += dt;
    }
    this.lx = x;
    this.lz = z;
    return this.stuck;
  }

  get stuck() {
    return this.stall >= this.stallMax || this.age >= this.hard;
  }
}
