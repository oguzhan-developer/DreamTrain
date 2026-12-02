// Ekonomi modeli (saf, deterministik, seed'li): bir "sefer"i (seçili rotanın tüm durakları) ve oyuncunun kariyer boyunca
// ilerlemesini (para yettikçe vagon, rota, personel) hesaplar. Gerçek modüllerin fonksiyonları kullanılır; sayılar kopyalanmaz.
// Tasarım: docs/isletme-tasarim.md §11. Test: tests/business/economySim.test.js.
// Not: oyuncu davranışı (bilet kesme oranı, çarpma, yemek servisi...) PLAYERS içindeki VARSAYIMLARDIR; oyun kodunda yoktur.
import { BUSINESS } from './BusinessConfig.js';
import { WAGONS, canBuy, fareMultiplier } from './WagonCatalog.js';
import { ROUTES, ROUTE_ORDER, canSelect, GAP_SPREAD } from './Routes.js';
import { waitingPassengers } from './PassengerDemand.js';
import { pickFareClass, repDelta, clampRep } from './Reputation.js';
import { COAL, WATER, WATER_PER_METER, coalSackPrice, waterFillCost, freeCoalSack, maintenanceCost, addSack } from './OperatingCosts.js';
import { STAFF, STAFF_ORDER, canHire, maintenanceWithStaff, repairWithStaff } from './Staff.js';
import { offersFor, canAccept } from './Contracts.js';
import { dishSale, dishCost } from './FoodSales.js';
import { drainFactor, accelFactor } from './TrainPhysics.js';
import { UPGRADE_ORDER, MAX_LEVEL, LOUNGE_MAX, canUpgrade, upgradePrice, comfortFareMul, kitchenMul, topSpeedBonus, drainMultiplier, loungeMul, loungePrice, defaultUpgrades } from './Upgrades.js';
import { BOILER } from '../config/gameConfig.js';
import { RECIPES, tipFor } from '../interior/KitchenSystem.js';

export const r2 = (x) => Math.round(x * 100) / 100;

/** mulberry32 */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const mix = (...xs) => xs.reduce((h, x) => (Math.imul(h ^ (x | 0), 0x9e3779b1) + 0x7f4a7c15) >>> 0, 0x12345);

/** Modelin varsayımları (oyun kodunda olmayan, gerçek zamanlı davranıştan tahmin edilen sayılar) */
export const MODEL = {
  speedWagonLoss: 0.5, // ivme kaybının ortalama hıza yansıyan kısmı
  maxSeatsPerCar: 16,
  stallSlow: 1.3, // kömürsüz kalınca süre çarpanı
  paxHappyWithDining: 0.05, // yemekli vagon varken memnun inme olasılığı artışı
  mealPerMin: 0.5, // yemek siparişi (dakikada, tüm yolcular)
  snackPerMinMax: 2, // tamamen buna odaklanan oyuncunun dakikada karşılayabildiği atıştırmalık isteği
  snackMeanAsk: (BUSINESS.buffet.askEvery[0] + BUSINESS.buffet.askEvery[1]) / 2,
  topThrottleShare: 0.5, // sürüş süresinin tam gazda geçen payı (silindir yükseltmesi ortalama hıza bu oranda yansır)
  stokerWasteSaved: true, // ateşçi küreği tam gerektiği kadar atar (israf yok)
  stokerMissMul: 0.5, // kazan basıncı sorunlarından kaçan durak azalır
  stokerPBonus: 0.05, // ateşçi oyuncuyu kürekten kurtarır: bilet kesmeye vakit kalır
  conductorCatch: 0.75, // kondüktör bileti kesilmemiş yolcunun bu oranına bilet keser
  waiterAttention: 0.85, // garson varken atıştırmalık isteklerinin karşılanma oranı üst sınırı
};

const MEAL = (() => {
  const ids = Object.keys(RECIPES);
  const avg = (f) => ids.reduce((s, id) => s + f(id), 0) / ids.length;
  return { sale: avg(dishSale), cost: avg(dishCost), tipOk: (tipFor('ok') + tipFor('perfect')) / 2 };
})();
const SNACK = {
  sale: (BUSINESS.buffet.sale.tea + BUSINESS.buffet.sale.sandwich) / 2,
  cost: (BUSINESS.buffet.price.tea + BUSINESS.buffet.price.sandwich) / 2 / BUSINESS.buffet.pack,
};

/**
 * Oyuncu tipleri. p: bilet kesme oranı; crashLeg: durak arası çarpma olasılığı (rota engel çarpanıyla çarpılır);
 * miss: durağı kaçırma; speed: ortalama hız (m/s); dwell: durakta geçen süre (sn); waste: kömür israfı;
 * fillBelow: su bu seviyenin altındayken doldurur; meal/snack: yemek siparişi ve büfe isteği karşılama oranı;
 * contract: sözleşme kabul olasılığı; happy/angry: inen yolcunun memnun/kızgın olasılığı; late: geç kalkış olasılığı.
 */
export const PLAYERS = {
  weak: { id: 'weak', name: 'Zayıf', p: 0.6, crashLeg: 1 / 3, miss: 0.08, speed: 8, dwell: 55, waste: 1.3, fillBelow: 20, meal: 0, snack: 0, contract: 0.4, happy: 0.5, angry: 0.15, late: 0.25, reserve: 6, order: ['passenger', 'observation', 'collection', 'dining', 'passenger', 'passenger', 'passenger'] },
  mid: { id: 'mid', name: 'Orta', p: 0.85, crashLeg: 0.07, miss: 0.04, speed: 9, dwell: 35, waste: 1.15, fillBelow: 45, meal: 0.5, snack: 0.35, contract: 0.8, happy: 0.72, angry: 0.08, late: 0.12, reserve: 6, order: ['passenger', 'dining', 'observation', 'collection', 'passenger', 'passenger', 'passenger'] },
  good: { id: 'good', name: 'İyi', p: 0.95, crashLeg: 0.02, miss: 0.01, speed: 10.5, dwell: 28, waste: 1.05, fillBelow: 45, meal: 0.85, snack: 0.6, contract: 1, happy: 0.85, angry: 0.03, late: 0.04, reserve: 6, order: ['passenger', 'dining', 'observation', 'collection', 'passenger', 'passenger', 'passenger'] },
};

export const initialState = (o = {}) => ({
  balance: o.balance ?? BUSINESS.startBalance,
  rep: o.rep ?? BUSINESS.startReputation,
  cars: { passenger: 1, dining: 0, observation: 0, collection: 0, vip: 0, post: 0, freight: 0, ...(o.cars || {}) },
  up: { ...defaultUpgrades(), ...(o.up || {}) }, // vagon / lokomotif yükseltme seviyeleri
  lounge: o.lounge ? o.lounge.slice() : Array(BUSINESS.stations.count).fill(0), // durak sırası (no mod 12) → bekleme salonu seviyesi
  staff: { stoker: false, conductor: false, waiter: false, technician: false, ...(o.staff || {}) },
  coal: o.coal ?? COAL.start,
  water: o.water ?? WATER.start,
  stopNo: 1,
  contracts: [],
  route: 'short',
  tripNo: 0,
  timeSec: 0,
});
const cloneState = (s) => ({ ...s, cars: { ...s.cars }, up: { ...s.up }, lounge: s.lounge.slice(), staff: { ...s.staff }, contracts: s.contracts.map((c) => ({ ...c })) });

export const layoutOf = (st) => {
  const t = [];
  for (const [k, n] of Object.entries(st.cars)) for (let i = 0; i < n; i++) t.push(k);
  return t;
};

/**
 * Bir sefer: seçili rotanın tüm durakları. st DEĞİŞİR (bakiye, itibar, stok...). Rapor: gelir/gider kategorileri, süre.
 */
export function simulateTrip(st, routeId, pl, rand) {
  const r = ROUTES[routeId];
  const S = r.stops;
  const types = layoutOf(st);
  const wagons = types.length;
  const hasVip = st.cars.vip > 0;
  const hasPost = st.cars.post > 0;
  const seats = MODEL.maxSeatsPerCar * st.cars.passenger + (hasVip ? BUSINESS.vip.seats : 0);
  const fareMul = fareMultiplier(types) * comfortFareMul(st.up);
  const kMul = kitchenMul(st.up);
  const dMul = drainMultiplier(st.up, types);
  const speed = pl.speed + topSpeedBonus(st.up) * MODEL.topThrottleShare;
  const contractMul = hasPost ? BUSINESS.post.rewardMul : 1;
  const staff = st.staff;
  const hasDining = st.cars.dining > 0;
  const rep0 = st.rep;
  const inc = { tickets: 0, tips: 0, food: 0, contract: 0, other: 0 };
  const exp = { fuel: 0, water: 0, supplies: 0, maintenance: 0, repair: 0, staff: 0 };
  const pay = (amount, cat) => {
    const a = Math.floor(Math.max(0, Math.min(amount, st.balance)) * 100) / 100;
    st.balance = r2(st.balance - a);
    exp[cat] = r2(exp[cat] + a);
    return a;
  };
  const eP = Math.min(1, pl.p + (staff.stoker ? MODEL.stokerPBonus : 0));
  const pTicket = staff.conductor ? eP + (1 - eP) * MODEL.conductorCatch : eP;
  const pMiss = pl.miss * (staff.stoker ? MODEL.stokerMissMul : 1);
  const pHappy = Math.min(1, pl.happy + (hasDining ? MODEL.paxHappyWithDining * (pl.meal > 0 ? 1 : 0) : 0) + (st.up.comfort || 0) * 0.05);
  const waste = staff.stoker && MODEL.stokerWasteSaved ? 1 : pl.waste;
  const sizeSlow = 1 - MODEL.speedWagonLoss * (1 - accelFactor(wagons));
  let pending = 0;
  let secs = 0;
  let crashes = 0;
  let onboard = [];
  let missed = 0;
  let pax = 0;
  const addRep = (e) => (st.rep = clampRep(st.rep + repDelta(e)));

  for (let i = 0; i < S; i++) {
    const stopAbs = st.stopNo + i;
    // --- durakta: biniş
    const n = waitingPassengers({ reputation: st.rep, demandMul: r.demand, cars: st.cars.passenger, stationMul: loungeMul(st.lounge[stopAbs % st.lounge.length]), rand });
    const k = Math.min(n, Math.max(0, seats - onboard.length));
    for (let j = 0; j < k; j++) {
      // VIP vagonu: boş VIP koltuğu varsa yolcuların `pref` oranı oraya oturur (bileti ×3)
      const vip = hasVip && onboard.filter((x) => x.vip).length < BUSINESS.vip.seats && rand() < BUSINESS.vip.pref;
      const ride = Math.min(1 + Math.floor(rand() * BUSINESS.sim.maxRide), S - i);
      const cls = pickFareClass(st.rep, rand, BUSINESS.standardAt);
      const fare = r2(BUSINESS.fare[cls] * ride * r.fare * fareMul * (vip ? BUSINESS.vip.fare : 1));
      onboard.push({ dest: i + 1, fare, ticketed: rand() < pTicket, vip });
      pax++;
    }
    // sözleşme teklifi (oyuncu kabul eder: en çok ödeyen, bu seferin içinde teslim edilebilen)
    if (rand() < pl.contract) {
      const offers = offersFor(stopAbs)
        .filter((o) => o.k <= S - i)
        .sort((a, b) => b.reward - a.reward);
      for (const o of hasPost ? offers : offers.slice(0, 1)) {
        const offer = { ...o, reward: Math.round(o.reward * contractMul * 10) / 10 }; // posta vagonu: ödül ×1,5, yuva +2
        if (canAccept(offer, { reputation: st.rep, contracts: st.contracts, maxContracts: BUSINESS.contracts.maxActive + (hasPost ? BUSINESS.post.slots : 0) }).ok) st.contracts.push({ id: offer.id, toNo: offer.toNo, reward: offer.reward });
      }
    }
    if (i > 0 || st.tripNo > 0) if (rand() >= pl.late) addRep('onTime');

    // --- yol: kömür, süre, su, çarpma
    const gap = r.gap + (rand() * 2 - 1) * GAP_SPREAD;
    const driveSec = gap / (speed * sizeSlow);
    const dwell = pl.dwell;
    const pressure = BOILER.drainPerSec * (drainFactor(wagons, 2, { mul: dMul }) * driveSec + drainFactor(wagons, 0, { idle: true, mul: dMul }) * dwell);
    const need = (pressure / BOILER.shovel) * waste;
    let slow = 1;
    if (st.coal < need + 1) {
      if (st.balance >= coalSackPrice()) {
        pay(coalSackPrice(), 'fuel');
        st.coal = addSack(st.coal);
      } else if (freeCoalSack(st.coal, st.balance)) st.coal = addSack(st.coal); // bedava çuval (durak başına bir)
    }
    if (st.coal < need) slow = MODEL.stallSlow;
    st.coal = Math.max(0, st.coal - need);
    secs += driveSec * slow + dwell;
    st.water = Math.max(0, st.water - gap * WATER_PER_METER);
    if (rand() < Math.min(0.9, pl.crashLeg * r.obstacle)) {
      crashes++;
      pay(repairWithStaff(BUSINESS.repair.crash, staff), 'repair');
      addRep('damage');
      secs += 20;
    }

    // --- yemekli vagon geliri (yolculuk + durak süresi boyunca)
    if (hasDining) {
      const t = driveSec * slow + dwell;
      const meals = Math.floor((t / 60) * MODEL.mealPerMin * pl.meal + rand());
      for (let m = 0; m < meals; m++) {
        pay(MEAL.cost, 'supplies');
        if (rand() < 0.85) {
          const sale = r2(MEAL.sale * kMul);
          inc.food = r2(inc.food + sale);
          inc.tips = r2(inc.tips + MEAL.tipOk);
          st.balance = r2(st.balance + sale + MEAL.tipOk);
        }
      }
      const attn = staff.waiter ? Math.max(pl.snack, MODEL.waiterAttention) : pl.snack;
      const ask = (onboard.length * 60) / MODEL.snackMeanAsk; // dakikada gelen istek
      const snacks = Math.floor((Math.min(ask, MODEL.snackPerMinMax) * attn * t) / 60 + rand());
      for (let m = 0; m < snacks; m++) {
        if (!pay(SNACK.cost, 'supplies') && st.balance < SNACK.cost) break;
        inc.food = r2(inc.food + SNACK.sale * kMul);
        st.balance = r2(st.balance + SNACK.sale * kMul);
      }
    }

    // --- varış (durak kaçırılabilir)
    const here = i + 1;
    const gone = onboard.filter((x) => x.dest === here);
    onboard = onboard.filter((x) => x.dest !== here);
    if (rand() < pMiss) {
      missed++;
      addRep('missed');
      for (const x of gone) if (x.ticketed) pending += r2(x.fare * BUSINESS.lateRate);
      const failed = st.contracts.filter((c) => c.toNo === stopAbs + 1);
      st.contracts = st.contracts.filter((c) => c.toNo !== stopAbs + 1);
      for (let q = 0; q < failed.length; q++) addRep('contractFail');
      continue;
    }
    for (const x of gone) {
      if (x.ticketed) {
        pending += x.fare;
        if (rand() < pHappy) {
          addRep('happy');
          if (rand() < BUSINESS.sim.tipChance) {
            inc.tips += 1;
            st.balance = r2(st.balance + 1);
          }
        } else if (rand() < pl.angry) addRep('angry');
      } else if (rand() < pl.angry + 0.25) addRep('angry'); // biletsiz inen yolcu kızar
    }
    pay(maintenanceWithStaff(maintenanceCost(types), staff), 'maintenance');
    for (const role of STAFF_ORDER) {
      if (!staff[role]) continue;
      if (pay(STAFF[role].wage, 'staff') < STAFF[role].wage) staff[role] = false; // ödenemeyen personel ayrılır
    }
    const done = st.contracts.filter((c) => c.toNo === stopAbs + 1);
    st.contracts = st.contracts.filter((c) => c.toNo !== stopAbs + 1);
    for (const c of done) {
      inc.contract += c.reward;
      st.balance = r2(st.balance + c.reward);
      addRep('contractDone');
    }
    if (hasPost) {
      inc.contract = r2(inc.contract + BUSINESS.post.perArrival);
      st.balance = r2(st.balance + BUSINESS.post.perArrival);
    }
    if (st.cars.freight > 0) {
      inc.other = r2(inc.other + BUSINESS.freight.perArrival);
      st.balance = r2(st.balance + BUSINESS.freight.perArrival);
    }
    // su vinci: bakiye yetmezse bedava
    if (st.water < pl.fillBelow) {
      const c = waterFillCost(st.water, st.balance);
      if (c !== null) {
        if (c > 0) pay(c, 'water');
        st.water = WATER.max;
      }
    }
  }
  st.stopNo += S;
  st.tripNo++;
  // hat tamamlandı
  st.rep = clampRep(st.rep + repDelta('routeDone'));
  // hesaplaşma
  inc.tickets = r2(pending);
  st.balance = r2(st.balance + pending);
  st.timeSec += secs;
  const gross = r2(inc.tickets + inc.tips + inc.food + inc.contract + inc.other);
  const cost = r2(Object.values(exp).reduce((a, b) => a + b, 0));
  return { route: routeId, inc, exp, gross, cost, net: r2(gross - cost), minutes: secs / 60, rep: r2(st.rep - rep0), pax, crashes, missed };
}

/** Rotayı (başlangıç durumundan) birkaç örnekle değerlendir: ortalama net ve dakika */
function evalRoute(st, rid, pl, seed, N = 8) {
  let net = 0;
  let min = 0;
  for (let s = 0; s < N; s++) {
    const c = cloneState(st);
    const rep = simulateTrip(c, rid, pl, rng(mix(seed, st.tripNo, rid.length, rid.charCodeAt(0), s)));
    net += rep.net;
    min += rep.minutes;
  }
  return { net: net / N, minutes: min / N };
}

function meanNet(st, pl, seed, N = 10) {
  let net = 0;
  for (let s = 0; s < N; s++) net += simulateTrip(cloneState(st), st.route, pl, rng(mix(seed, st.tripNo, 77, s))).net;
  return net / N;
}

const PASSENGER_MAX = WAGONS.passenger.max;
const LATE_WAGONS = ['vip', 'post', 'freight'];
const STATIONS = BUSINESS.stations.count;

/** Geç oyunda alınabilecek her şeyin toplam bedeli (komple tamamlanmış durum; konfor 5 yolcu vagonu bedeliyle) */
export function lateCatalogTotal() {
  let sum = 0;
  for (const t of LATE_WAGONS) sum += WAGONS[t].price;
  for (const id of UPGRADE_ORDER) for (let l = 0; l < MAX_LEVEL; l++) sum += upgradePrice(id, l, { passengerCars: PASSENGER_MAX });
  for (let l = 0; l < LOUNGE_MAX; l++) sum += loungePrice(l) * STATIONS;
  return sum;
}

/** Şu an alınabilir geç oyun hedefleri (bakiye hariç kurallar): vagonlar, yükseltmeler, bir sonraki bekleme salonu seviyesi */
export function lateCandidates(st) {
  const types = layoutOf(st);
  const out = [];
  for (const id of LATE_WAGONS) if (canBuy(id, { balance: Infinity, reputation: st.rep }, types).ok) out.push({ kind: 'wagon', id, price: WAGONS[id].price });
  for (const id of UPGRADE_ORDER) {
    const chk = canUpgrade(id, { balance: Infinity, upgrades: st.up }, types);
    if (chk.ok) out.push({ kind: 'upgrade', id, price: chk.price });
  }
  const m = Math.min(...st.lounge);
  if (m < LOUNGE_MAX) out.push({ kind: 'station', id: 'lounge', level: m + 1, price: loungePrice(m) });
  return out;
}

function applyCandidate(st, c) {
  if (c.kind === 'wagon') st.cars[c.id]++;
  else if (c.kind === 'upgrade') st.up[c.id]++;
  else {
    const m = Math.min(...st.lounge);
    const from = st.stopNo % STATIONS; // oyuncu önce yolunun üstündeki durakları yatırımlar
    for (let o = 0; o < STATIONS; o++) {
      const i = (from + o) % STATIONS;
      if (st.lounge[i] === m) {
        st.lounge[i]++;
        break;
      }
    }
  }
}

/** Hedefin geri dönüşü: dakika başına ek net / bedel (eşlenmiş örneklerle). İstasyon: bütün durakların bir seviye artması / durak sayısı. */
function roiOf(st, c, pl, seed, N = 10) {
  const run = (s0) => {
    let net = 0;
    let min = 0;
    for (let s = 0; s < N; s++) {
      const r = simulateTrip(cloneState(s0), s0.route, pl, rng(mix(seed, st.tripNo, 91, s)));
      net += r.net;
      min += r.minutes;
    }
    return net / min;
  };
  const a = cloneState(st);
  const b = cloneState(st);
  if (c.kind === 'station') {
    a.lounge.fill(c.level - 1);
    b.lounge.fill(c.level);
    return (run(b) - run(a)) / STATIONS / c.price;
  }
  applyCandidate(b, c);
  return (run(b) - run(a)) / c.price;
}
const allWagons = (st) => st.cars.passenger >= PASSENGER_MAX && st.cars.dining && st.cars.observation && st.cars.collection;
const allRoutes = (st) => ROUTE_ORDER.every((id) => canSelect(id, { reputation: st.rep }, layoutOf(st)).ok);

/**
 * Bir oyuncunun kariyeri: her seferden sonra (Nuri'de) para yettikçe vagon → rota → personel.
 * Dönen: rows (sefer başına), milestones (kaçıncı seferden sonra ne olduğu), totals.
 */
export function simulateCareer({ player = 'mid', seed = 1, trips = 60, start = {}, stopWhenDone = false } = {}) {
  const pl = typeof player === 'string' ? PLAYERS[player] : player;
  const st = initialState(start);
  const rand = rng(mix(seed, 1));
  const rows = [];
  const miles = { staff: {} };
  const bought = {};
  let invested = 0;
  let lateSpent = 0;
  const lateTotal = lateCatalogTotal();
  const roiCache = new Map(); // hedef anahtarı → { roi, t }: geri dönüş 4 sefer boyunca yeniden hesaplanmaz
  for (let t = 1; t <= trips; t++) {
    // rota seçimi: kilidi açık olanlar arasında dakika başına beklenen net en yüksek
    let best = null;
    for (const id of ROUTE_ORDER) {
      if (!canSelect(id, { reputation: st.rep }, layoutOf(st)).ok) continue;
      const e = evalRoute(st, id, pl, seed);
      const score = e.net / e.minutes;
      if (!best || score > best.score) best = { id, score };
    }
    st.route = best.id;
    const rep = simulateTrip(st, st.route, pl, rand);
    // Nuri: satın almalar
    const buys = [];
    let waiting = false; // eski sıradaki bir vagon için para birikiyor (yeni hedefler beklemeli)
    const lockedPrice = new Map(); // yalnızca itibar kilidi bekleyen eski vagonlar: bedelleri ayrılır (kilit açılınca alınabilsin)
    for (let guard = 0; guard < 10; guard++) {
      let did = false;
      waiting = false;
      lockedPrice.clear();
      const counts = { passenger: 1 }; // başlangıçta 1 yolcu vagonu var
      for (const type of pl.order) {
        counts[type] = (counts[type] || 0) + 1;
        const have = st.cars[type] || 0;
        if (have >= counts[type]) continue; // sırada bu kopya zaten alınmış
        const chk = canBuy(type, { balance: st.balance - pl.reserve, reputation: st.rep }, layoutOf(st));
        if (chk.reason === 'reputation' || chk.reason === 'requires' || chk.reason === 'max') {
          if (chk.reason === 'reputation') lockedPrice.set(type, WAGONS[type].price);
          continue;
        }
        waiting = true;
        if (chk.ok) {
          waiting = false;
          st.balance = r2(st.balance - WAGONS[type].price);
          st.cars[type]++;
          invested += WAGONS[type].price;
          buys.push(type);
          bought[type] = bought[type] || [];
          bought[type].push(t);
          did = true;
        }
        break; // yetmediyse bekle (sırayı atlama)
      }
      if (!did) break;
    }
    // geç oyun: eski sıra bitince (ya da yalnızca itibar kilidi kaldıysa) en iyi geri dönüşlü hedef; yetmezse en iyisi için biriktirilir
    if (!waiting) {
      const reserve = pl.reserve + [...lockedPrice.values()].reduce((a, b) => a + b, 0);
      for (let guard = 0; guard < 6; guard++) {
        const cands = lateCandidates(st);
        if (!cands.length) break;
        const avail = st.balance - reserve;
        if (avail < Math.min(...cands.map((c) => c.price))) break;
        const ranked = cands
          .map((c) => {
            const key = `${c.kind}:${c.id}:${c.level ?? (c.kind === 'upgrade' ? st.up[c.id] : 0)}`;
            let hit = roiCache.get(key);
            if (!hit || t - hit.t >= 4) roiCache.set(key, (hit = { roi: roiOf(st, c, pl, seed), t }));
            return { ...c, roi: hit.roi };
          })
          .sort((x, y) => y.roi - x.roi);
        const best = ranked[0];
        // en iyisi yetmiyorsa, onun geri dönüşünün %60'ından iyi ve alınabilen ilk hedefi al
        const pick = best.price <= avail ? best : ranked.find((c) => c.price <= avail && c.roi >= best.roi * 0.6);
        if (!pick) break;
        st.balance = r2(st.balance - pick.price);
        applyCandidate(st, pick);
        invested += pick.price;
        lateSpent += pick.price;
        buys.push(pick.kind === 'station' ? `lounge${pick.level}` : pick.id + (pick.kind === 'upgrade' ? st.up[pick.id] : ''));
        bought[pick.id] = bought[pick.id] || [];
        bought[pick.id].push(t);
      }
    }
    for (const role of STAFF_ORDER) {
      if (st.staff[role] || !canHire(role, { reputation: st.rep, staff: st.staff }, layoutOf(st)).ok) continue;
      const without = meanNet(st, pl, seed + 1);
      const withR = meanNet({ ...cloneState(st), staff: { ...st.staff, [role]: true } }, pl, seed + 1);
      if (withR >= without && st.balance >= 3) {
        st.staff[role] = true;
        miles.staff[role] = miles.staff[role] ?? t;
        buys.push(role);
      }
    }
    rows.push({ trip: t, ...rep, balance: st.balance, repNow: r2(st.rep), cars: { ...st.cars }, up: { ...st.up }, lounge: st.lounge.slice(), staff: { ...st.staff }, buys, invested, lateSpent, lateDone: lateSpent / lateTotal });
    if (bought.passenger?.length >= 1) miles.passenger2 ??= bought.passenger[0];
    if (st.cars.dining) miles.dining ??= bought.dining[0];
    if (st.cars.observation) miles.observation ??= bought.observation[0];
    if (st.cars.collection) miles.collection ??= bought.collection[0];
    if (allWagons(st)) miles.allWagons ??= t;
    if (allRoutes(st)) miles.allRoutes ??= t;
    if (miles.allWagons && miles.allRoutes) miles.all ??= t;
    if (lateSpent >= lateTotal) miles.late ??= t; // geç oyun hedeflerinin hepsi alındı
    if (st.cars.vip) miles.vip ??= t;
    if (UPGRADE_ORDER.every((id) => st.up[id] >= MAX_LEVEL)) miles.upgrades ??= t;
    if (stopWhenDone && miles.all && miles.staff.technician) break;
  }
  return { player: pl.id, rows, miles, bought, state: st };
}

/** Birçok kariyerin ortalaması/ortancası: kilometre taşları ve sefer başına ortalamalar */
export function careerStats(player, { n = 40, trips = 60, seed0 = 1 } = {}) {
  const runs = [];
  for (let s = 0; s < n; s++) runs.push(simulateCareer({ player, seed: seed0 + s, trips }));
  const med = (xs) => {
    const a = xs.filter((x) => x != null).sort((x, y) => x - y);
    return a.length ? a[Math.floor(a.length / 2)] : null;
  };
  const m = (f) => med(runs.map(f));
  const miles = {};
  for (const k of ['passenger2', 'dining', 'observation', 'collection', 'allWagons', 'allRoutes', 'all', 'late', 'vip', 'upgrades']) miles[k] = m((r) => r.miles[k]);
  const staff = {};
  for (const role of STAFF_ORDER) staff[role] = m((r) => r.miles.staff[role]);
  return { player, runs, miles, staff, med };
}
