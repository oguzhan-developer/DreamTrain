// İşletme: ekonomi + bilet muhasebesi + kalıcılık köprüsü (saf mantık; Three.js ve DOM yok).
// Oyun tek bir `game.biz` nesnesi tutar; InteriorGame yalnızca olay çağırır.
import { BUSINESS, ECON_V, defaultBusiness, defaultStats, emptyLedger } from './BusinessConfig.js';
import { TicketSystem, TICKET } from './TicketSystem.js';
import { EconomySystem } from './EconomySystem.js';
import { sanitizeCars } from './Cars.js';
import { ROUTES, routeOf, sanitizeRoute, sanitizeLeg, canSelect } from './Routes.js';
import { clampRep, repDelta, pickFareClass } from './Reputation.js';
import { sanitizeContracts, canAccept, resolveArrival, resolveMiss, offersFor } from './Contracts.js';
import { STAFF, sanitizeStaff, canHire, payWages } from './Staff.js';
import { sanitizeUpgrades, sanitizeStations, canUpgrade, canInvest, loungeLevel, comfortFareMul, UPGRADES, legacyUpgrades, legacyStations } from './Upgrades.js';
import { sanitizeTree, treeEffects, canUnlock, fxMul } from './SkillTree.js';

/** Kayıttan okunan `business` bloğunu güvenli biçime getirir (eksik/bozuk alanlar varsayılanla doldurulur). */
export function sanitizeBusiness(b) {
  const d = defaultBusiness();
  if (!b || typeof b !== 'object') return { ...d, econV: ECON_V };
  const num = (x, def, min = 0) => (Number.isFinite(x) ? Math.max(min, x) : def);
  const legacy = !(b.econV >= ECON_V); // eski ölçek (atölye 3, bekleme salonu 2 seviye): seviyeler yeni merdivene çevrilir
  const out = {
    balance: num(b.balance, d.balance),
    reputation: clampRep(Number.isFinite(b.reputation) ? b.reputation : d.reputation),
    route: sanitizeRoute(b.route),
    repTrip: Number.isFinite(b.repTrip) ? Math.round(b.repTrip * 100) / 100 : 0,
    stats: { ...defaultStats() },
    lastTrip: b.lastTrip && typeof b.lastTrip === 'object' ? b.lastTrip : null,
    cars: sanitizeCars(b.cars),
    buffet: { tea: 0, sandwich: 0 },
    ledger: emptyLedger(),
    tripNo: Math.floor(num(b.tripNo, 0)),
    ticketSeq: Math.floor(num(b.ticketSeq, 0)),
    staff: sanitizeStaff(b.staff),
    contracts: sanitizeContracts(b.contracts, BUSINESS.contracts.maxActive + BUSINESS.post.slots),
    upgrades: sanitizeUpgrades(legacy ? legacyUpgrades(b.upgrades) : b.upgrades),
    stations: sanitizeStations(legacy ? legacyStations(b.stations) : b.stations),
    tree: sanitizeTree(b.tree),
    econV: ECON_V, // çıktı artık yeni ölçekte: tekrar temizlenince (SaveSystem + Business) ikinci kez çevrilmez
    settledIds: Array.isArray(b.settledIds) ? b.settledIds.filter((x) => typeof x === 'string').slice(-BUSINESS.settledIdsMax) : [],
  };
  for (const k of Object.keys(out.stats)) out.stats[k] = num(b.stats?.[k], 0);
  for (const k of Object.keys(out.buffet)) out.buffet[k] = Math.min(BUSINESS.buffet.max, Math.floor(num(b.buffet?.[k], 0)));
  for (const c of Object.keys(out.ledger.income)) out.ledger.income[c] = num(b.ledger?.income?.[c], 0);
  for (const c of Object.keys(out.ledger.expense)) out.ledger.expense[c] = num(b.ledger?.expense?.[c], 0);
  out.routeLeg = sanitizeLeg(b.routeLeg, out.route);
  return out;
}

export class Business {
  /** @param {object|null} data save.data.business (referans tutulmaz; kopya alınır) */
  constructor(data = null) {
    this.load(data);
  }

  load(data) {
    const b = sanitizeBusiness(data);
    this.tickets = new TicketSystem();
    this.tickets.seq = b.ticketSeq;
    this.tickets.settledIds = b.settledIds.slice();
    this.economy = new EconomySystem({ tickets: this.tickets, balance: b.balance });
    this.economy.deserialize({ balance: b.balance, ledger: b.ledger, tripNo: b.tripNo, lastTrip: b.lastTrip });
    this.counterCash = 0; // gişe tezgâhında duran, henüz alınmamış koçan parası (kayıtta bakiyeye katılır)
    this.reputation = b.reputation;
    this.route = b.route; // seçili rota kimliği (Routes.js)
    this.routeLeg = b.routeLeg; // rotada tamamlanan durak sayısı
    this.repTrip = b.repTrip; // açık seferin toplam itibar değişimi (hesaplaşmada tabloya yazılır)
    this.rand = Math.random;
    this.cars = b.cars; // kalıcı tren dizilimi (kabin + kazan hariç)
    this.stats = b.stats;
    this.buffet = b.buffet; // { tea, sandwich }
    this.staff = b.staff; // { stoker, conductor, waiter, technician } boolean
    this.contracts = b.contracts; // aktif posta sözleşmeleri [{ id, toNo, dueNo, reward }]
    this.upgrades = b.upgrades; // { comfort, kitchen, boiler, cylinder } seviye 0–5
    this.stations = b.stations; // durak adı → { lounge: 1–4 }
    this.tree = b.tree; // geliştirme ağacında açılmış daireler (SkillTree.js)
    this._applyTree();
    this.voidedThisTrip = 0;
  }

  /** Ağaç etkilerini yeniden topla (yükleme ve her açılışta): this.fx, geç bilet tahsilat oranı */
  _applyTree() {
    this.fx = treeEffects(this.tree);
    this.tickets.lateRate = Math.min(1, BUSINESS.lateRate * fxMul(this.fx, 'lateRate'));
  }

  /** Geliştirme ağacında bir daire aç: önkoşul + bakiye; bedel yatırım olarak düşer (sefer defterine yazılmaz). Başarıda true. */
  unlockNode(id) {
    const chk = canUnlock(id, this.tree, this.balance);
    if (!chk.ok || !this.purchase(chk.cost, { car: false })) return false;
    this.tree = sanitizeTree([...this.tree, id]);
    this._applyTree();
    return true;
  }

  get balance() {
    return this.economy.balance;
  }

  /**
   * Gişe ödemesi tezgâha konur: settle() geliri deftere yazar; bu tutar oyuncu parayı alana kadar bakiyeden ayrı durur.
   * Gelir defteri değişmez (gelir zaten yazıldı), yalnızca bakiye ile tezgâh arasında taşınır.
   */
  holdCash(amount) {
    const a = Math.min(Math.max(0, amount || 0), this.economy.balance);
    if (!(a > 0)) return 0;
    this.economy.balance = Math.round((this.economy.balance - a) * 100) / 100;
    this.counterCash = Math.round((this.counterCash + a) * 100) / 100;
    return a;
  }

  /** Tezgâhtaki parayı al (amount yoksa hepsi): bakiyeye geçer. Alınan tutar döner. */
  releaseCash(amount = this.counterCash) {
    const a = Math.min(Math.max(0, amount || 0), this.counterCash);
    if (!(a > 0)) return 0;
    this.counterCash = Math.round((this.counterCash - a) * 100) / 100;
    this.economy.balance = Math.round((this.economy.balance + a) * 100) / 100;
    return a;
  }
  get pending() {
    return this.economy.pending;
  }
  /** Gişede tahsil edilebilir koçan tutarı (completed + late) */
  get collectible() {
    return this.tickets.collectibleTotal();
  }
  get lastTrip() {
    return this.economy.lastTrip;
  }

  earn(amount, cat = 'other') {
    return this.economy.earn(amount, cat);
  }
  spend(amount, cat = 'supplies') {
    return this.economy.spend(amount, cat);
  }

  /** İtibar olayı: delta uygulanır (0–100), seferlik toplama eklenir. Uygulanan değişimi döner. */
  addReputation(event) {
    const before = this.reputation;
    let delta = typeof event === 'number' ? event : repDelta(event);
    if (delta > 0) delta *= fxMul(this.fx, 'repGain');
    else if (delta < 0) delta *= fxMul(this.fx, 'repLoss', 0);
    this.reputation = clampRep(before + delta);
    const d = Math.round((this.reputation - before) * 100) / 100;
    this.repTrip = Math.round((this.repTrip + d) * 100) / 100;
    return d;
  }

  /** Rota seç (yalnızca kurallar uyarsa; force: kurallar atlanır). Rota değişirse ilerleme sıfırlanır. */
  selectRoute(id, layoutTypes = [], { force = false } = {}) {
    if (!ROUTES[id]) return false;
    if (!force && !canSelect(id, this, layoutTypes).ok) return false;
    if (id !== this.route) this.routeLeg = 0;
    this.route = id;
    return true;
  }

  /** Bir durağa varıldı: rotada ilerler; son duraksa hat tamamlanır (itibar +2, ilerleme sıfırlanır). true = hat tamamlandı. */
  advanceRoute() {
    this.routeLeg++;
    if (this.routeLeg < routeOf(this.route).stops) return false;
    this.routeLeg = 0;
    this.addReputation('routeDone');
    return true;
  }

  /** Posta vagonu: sözleşme yuvası +2 */
  get maxContracts() {
    return BUSINESS.contracts.maxActive + (this.cars.includes('post') ? BUSINESS.post.slots : 0);
  }

  /** Posta vagonu: sözleşme ödülü ×1,5 */
  get contractMul() {
    return this.cars.includes('post') ? BUSINESS.post.rewardMul : 1;
  }

  /** Durakta sunulan teklifler (ödül posta vagonuyla çarpılmış) */
  offers(stopNo) {
    const m = this.contractMul * fxMul(this.fx, 'contract');
    return offersFor(stopNo).map((o) => ({ ...o, reward: Math.round(o.reward * m * 10) / 10 }));
  }

  /** Varışta sabit gelirler: posta vagonu ('contract'), yük vagonu ('other'). Kazancı döner. */
  arrivalCargo() {
    let n = 0;
    const m = fxMul(this.fx, 'cargo'); // ağaç: navlun pazarlığı
    const post = Math.round(BUSINESS.post.perArrival * m * 10) / 10;
    const freight = Math.round(BUSINESS.freight.perArrival * m * 10) / 10;
    if (this.cars.includes('post') && this.earn(post, 'contract')) n += post;
    if (this.cars.includes('freight') && this.earn(freight, 'other')) n += freight;
    return n;
  }

  /** Vagon/lokomotif yükseltmesi satın al (kurallar uyarsa; force: kurallar ve bakiye atlanır). Başarıda true. */
  upgrade(id, layoutTypes = [], { force = false } = {}) {
    if (!UPGRADES[id]) return false;
    const chk = canUpgrade(id, this, layoutTypes);
    if (chk.reason === 'max') return false;
    if (!force && !chk.ok) return false;
    if (!force && !this.purchase(chk.price, { car: false })) return false;
    if (force) this.stats.upgradesBought++;
    this.upgrades[id]++;
    return true;
  }

  /** Bu durağın bekleme salonu seviyesi (0–4) */
  stationLevel(name) {
    return loungeLevel(this.stations, name);
  }

  /** Bulunulan duraktaki bekleme salonunu bir seviye yükselt (force: bakiye atlanır). Başarıda true. */
  investStation(name, { force = false } = {}) {
    const chk = canInvest(name, this);
    if (chk.reason === 'unknown' || chk.reason === 'max') return false;
    if (!force && !this.purchase(chk.price, { car: false })) return false;
    if (force) this.stats.upgradesBought++;
    this.stations[name] = { lounge: this.stationLevel(name) + 1 };
    return true;
  }

  /** Sözleşme kabul et (itibar kilidi, azami aktif sayı, aynı teklif iki kez olmaz). Başarıda true. */
  acceptContract(offer) {
    if (!canAccept(offer, this).ok) return false;
    this.contracts.push({ id: offer.id, toNo: offer.toNo, dueNo: offer.dueNo, reward: offer.reward });
    return true;
  }

  /** Durağa varıldı: hedefi bu durak olan sözleşmeler teslim edilir (ödül 'contract' geliri + itibar). Teslim edilenleri döner. */
  deliverContracts(stopNo) {
    const { delivered, rest } = resolveArrival(this.contracts, stopNo);
    this.contracts = rest;
    for (const c of delivered) {
      this.earn(c.reward, 'contract');
      this.addReputation('contractDone');
    }
    return delivered;
  }

  /** Durak kaçırıldı: hedefi bu durak olan sözleşmeler düşer (itibar −1, gelir yok). Düşenleri döner. */
  failContracts(stopNo) {
    const { failed, rest } = resolveMiss(this.contracts, stopNo);
    this.contracts = rest;
    for (let i = 0; i < failed.length; i++) this.addReputation('contractFail');
    return failed;
  }

  /** İşe al (kurallar uyarsa) */
  hire(role, layoutTypes = [], { force = false } = {}) {
    if (!STAFF[role]) return false;
    if (!force && !canHire(role, this, layoutTypes).ok) return false;
    this.staff[role] = true;
    return true;
  }

  fire(role) {
    if (!this.staff[role]) return false;
    this.staff[role] = false;
    return true;
  }

  /** Varışta maaşlar: bakiye yetmeyen personel ayrılır. { paid, quit: [rol] } */
  payStaff() {
    const r = payWages(this.staff, (w) => this.spend(w, 'staff'), fxMul(this.fx, 'wages'));
    for (const role of r.quit) this.staff[role] = false;
    return r;
  }

  /** Tren dizilimi değişti (vagon eklendi): kabin/kazan çıkarılır, geçersizler ayıklanır */
  setCars(types) {
    this.cars = sanitizeCars((types || []).filter((t) => t !== 'cab' && t !== 'boiler'));
  }

  /** Vagon satın alma bedeli: bakiyeden düşer, sefer defterine yazılmaz (yatırım). Yetmezse false. */
  purchase(price, { car = true } = {}) {
    if (!this.economy.invest(price)) return false;
    this.stats.invested = Math.round((this.stats.invested + price) * 100) / 100;
    if (car) this.stats.carsBought++;
    else this.stats.upgradesBought++;
    return true;
  }

  /** Büfe paketi satın al (bakiye yetmezse false; malzeme gideri) */
  /** Büfe paketi fiyatı (ağaç: toptan büfe indirimi) */
  buffetPrice(kind) {
    const p = BUSINESS.buffet.price[kind];
    return p == null ? null : Math.round(p * fxMul(this.fx, 'buffetPack') * 10) / 10;
  }

  buyBuffet(kind) {
    const price = this.buffetPrice(kind);
    if (price == null || this.buffet[kind] + BUSINESS.buffet.pack > BUSINESS.buffet.max) return false;
    if (!this.spend(price, 'supplies')) return false;
    this.buffet[kind] += BUSINESS.buffet.pack;
    return true;
  }

  /** Büfeden 1 adet al (stok yoksa false) */
  takeBuffet(kind) {
    if (!(this.buffet[kind] > 0)) return false;
    this.buffet[kind]--;
    return true;
  }

  /** Alınan ürünü büfeye geri koy */
  returnBuffet(kind) {
    if (this.buffet[kind] == null) return false;
    this.buffet[kind] = Math.min(BUSINESS.buffet.max, this.buffet[kind] + 1);
    return true;
  }

  /** Yeni yolculuk: yolcular sıfırlanır, açık biletler (inmemiş) düşer. Bakiye, defter ve tahsil kimlikleri kalır. */
  newRun() {
    this.tickets.list = [];
    this.voidedThisTrip = 0;
    this.routeLeg = 0; // yeni yolculuk rotanın başından
    this.contracts = []; // durak numaraları sıfırlanır: açık sözleşmeler düşer
  }

  /** Bilet kesildi (pending artar, bakiye değişmez). Geçersiz/çift ise null.
   *  Ücret çarpanı = gözlem bonusu (info.fareMul) × rota ücreti; sınıf itibara göre seçilir (Standart eşikten sonra yarı yarıya). */
  issueTicket(info) {
    const cls = info.cls ?? pickFareClass(this.reputation, this.rand, BUSINESS.standardAt);
    return this.tickets.issue({ ...info, cls, fareMul: (info.fareMul ?? 1) * routeOf(this.route).fare * comfortFareMul(this.upgrades) * fxMul(this.fx, 'fare') });
  }

  /** Yolcu indi. ticketId yoksa/yok sayılıysa biletsizdir (void). late: durak kaçırıldı. Sonuç durumu döner. */
  disembark(ticketId, { late = false } = {}) {
    const t = ticketId ? this.tickets.get(ticketId) : null;
    if (!t || t.state !== TICKET.ISSUED) {
      this.stats.voidTickets++;
      this.voidedThisTrip++;
      return TICKET.VOID;
    }
    if (late) {
      this.tickets.late(t.id);
      this.stats.lateTickets++;
      return TICKET.LATE;
    }
    this.tickets.complete(t.id);
    return TICKET.COMPLETED;
  }

  /** Gişede hesaplaşma önizlemesi: açık defter + tahsil edilecek koçanlar. */
  preview(rate = 1) {
    const p = this.economy.preview(undefined, rate);
    return { ...p, ...this.economy.snapshot({ gross: p.gross, refund: p.refund }), rep: this.repTrip };
  }

  /** Hesaplaşma. Tahsil edilecek koçan yoksa null. */
  settle(rate = 1) {
    const rep = this.economy.settle(this.tickets, { voided: this.voidedThisTrip, rate });
    if (!rep) return null;
    rep.rep = this.repTrip; // seferlik itibar değişimi tek satır (lastTrip aynı nesne)
    this.repTrip = 0;
    this.stats.tripsSettled++;
    this.stats.ticketsSettled += rep.completed + rep.late;
    this.voidedThisTrip = 0;
    return rep;
  }

  /** Kalıcı kayıt bloğu (save.data.business). Her çağrıda yeni nesne. */
  toSave() {
    const e = this.economy.serialize();
    return {
      balance: Math.round((e.balance + (this.counterCash || 0)) * 100) / 100, // tezgâhta kalan para kaybolmaz
      reputation: this.reputation,
      route: this.route,
      routeLeg: this.routeLeg,
      repTrip: this.repTrip,
      stats: { ...this.stats },
      lastTrip: e.lastTrip,
      cars: this.cars.slice(),
      buffet: { ...this.buffet },
      staff: { ...this.staff },
      contracts: this.contracts.map((c) => ({ ...c })),
      upgrades: { ...this.upgrades },
      stations: JSON.parse(JSON.stringify(this.stations)),
      tree: this.tree.slice(),
      econV: ECON_V,
      ledger: e.ledger,
      tripNo: e.tripNo,
      ticketSeq: this.tickets.seq,
      settledIds: this.tickets.settledIds.slice(),
    };
  }

  /** Devam kaydına yazılacak bölüm: açık biletler ve sefer defteri anlık görüntüsü */
  packResume() {
    const e = this.economy.serialize();
    return { tickets: this.tickets.serialize(), ledger: e.ledger, tripNo: e.tripNo };
  }

  /**
   * Devam kaydını yükle. Biletler yalnızca kayıttaki halleriyle gelir; kalıcı settledIds'te olanlar
   * (devam kaydından sonra gişede tahsil edilmiş) atılır — böylece aynı bilet iki kez ödenmez.
   * Bakiye ve defter kalıcı işletmeden gelir, devam kaydı bunlara dokunmaz.
   */
  loadResume(r) {
    this.voidedThisTrip = 0;
    this.tickets.restore(r?.tickets, this.tickets.settledIds); // seq: max(kalıcı, kayıt)
    this.tickets.seq = Math.max(this.tickets.seq, Number(r?.tickets?.seq) || 0);
    // Devam kaydındaki defter yalnızca kalıcı defter boşsa ve sefer sayısı tutuyorsa kullanılır
    const empty = Object.values(this.economy.ledger.income).every((x) => !x) && Object.values(this.economy.ledger.expense).every((x) => !x);
    if (empty && r?.ledger && r.tripNo === this.economy.tripNo) {
      const keep = this.economy.serialize();
      this.economy.deserialize({ ...keep, ledger: r.ledger });
    }
  }
}
