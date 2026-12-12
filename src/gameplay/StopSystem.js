// RÜYA DURAKLARI — yol boyunca fiziksel peronlar.
// Tren kendiliğinden durmaz: oyuncu kabindeki DURAK ŞALTERİNİ frenleme noktasından önce çekmelidir.
// Şalter çekilmezse frenleme noktası geçilince durak kaçar. Durunca yolcular iner/biner, satıcı gelir.
import * as THREE from 'three';
import { kit } from '../biomes/kit.js';
import { buildPassengerFigure, buildNpcFigure } from './PassengerManager.js';
import { PlatformLocals, LOCAL, benchSeats } from './PlatformLocals.js';
import { newIdle, tickIdle, hipHeight, sitY, applySitLegs } from './PlatformIdle.js';
import { CAR_TYPES, CAR, MAX_PASSENGER_CARS } from '../interior/TrainLayout.js';
import { turnGait, turnToward } from '../interior/turn.js';
import { DoorLocks, Q } from '../interior/WalkerQueue.js';
import { Progress } from '../interior/DoorCoordinator.js';
import { buildPlatformArea, PLATFORM_H } from '../interior/PlatformWalk.js';
import { planQueues, QUEUE } from './PlatformQueue.js';
import { buildDecor, flowerPalette, biomeNight, decalAtlas, makeBoardTexture, drawBoard } from './PlatformDecor.js';
import { kioskParts, createKiosk } from './Kiosk.js';
import { createBooth } from './TicketBooth.js';
import { createJumpPads, noStandBoxes, noStandSpots, nudgeOffPad, onPad, trainSpan, trainBlocks, JUMP } from './JumpPad.js';
import { waitingPassengers } from '../business/PassengerDemand.js';
import { loungeMul } from '../business/Upgrades.js';
const SIT_RATE = 1.1; // bankta oturma/kalkma hızı (≈0,9 sn)
const SIT_STEP = 0.38; // oturup kalkarken koltuğun önündeki adım (m)

const { part, PRIM } = kit;

/** Kırma çatı: taban ±a (x) × ±b (z), yükseklik h; mahya z ekseninde ±(b−a). Taban y=0. */
function hipRoofGeo(a, b, h) {
  const r = Math.max(0, b - a);
  const A = [-a, 0, -b], B = [a, 0, -b], C2 = [a, 0, b], D = [-a, 0, b], R0 = [0, h, -r], R1 = [0, h, r];
  const tri = [A, R0, B, B, R0, R1, B, R1, C2, C2, R1, D, D, R1, R0, D, R0, A];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tri.flat(), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(tri.length * 2), 2)); // birleştirme için diğer parçalarla aynı öznitelikler
  g.computeVertexNormals();
  return g;
}
const PLAYER_W = { walk: { doorIdle: false }, player: true }; // peronda oyuncunun yolcu sırası hesabındaki temsili (yolcu oyuncu çekilene kadar bekler)

/** Trenin alabileceği en uzun hâli (kabin + kazan + tüm yolcu vagonları + gözlem + koleksiyon + VIP + posta + yük + körükler) */
/** Peronda gösterilmeyen görünümler: küçük dört ayaklılar banka oturamıyor, yürürken bacakları oynamıyor */
const NO_PLATFORM = new Set(['arcticFox', 'origamiFox', 'dreamFox', 'robotCat']);

export function maxTrainLength() {
  const lens = [CAR_TYPES.cab.len, CAR_TYPES.boiler.len, ...Array(MAX_PASSENGER_CARS).fill(CAR_TYPES.passenger.len), CAR_TYPES.observation.len, CAR_TYPES.collection.len, CAR_TYPES.vip.len, CAR_TYPES.post.len, CAR_TYPES.freight.len];
  return lens.reduce((a, b) => a + b, 0) + (lens.length - 1) * CAR.gap;
}
/** Peron boyu: en uzun tren + 16 m, 8 m'lik kanopi aralığına yuvarlanmış */
export const PLATFORM_LEN = Math.max(64, Math.ceil((maxTrainLength() + 16) / 8) * 8);

const PLATFORM_W = 4.2; // peron genişliği (büfe ve peron geometrisi ortak)

export const STOP = {
  firstAt: 1200, // durak planı başlangıcı (yolculuk zaten bir durakta başlar; bkz. Game._startAtStop)
  gapMin: 1100, // duraklar arası
  gapMax: 1500,
  announce: 520, // bu mesafede duyurulur (m)
  decel: 0.9, // şalterle fren ivmesi (m/s²)
  margin: 10, // frenleme noktasına ek pay (m)
  boardTime: 6, // yolcuların inip binmesi için en az bekleme (sn); kalkış şalter kaldırılınca
  departWindow: 180, // yolcular bindikten sonra 'kalkış saati': bu süre içinde kalkmak zamanında sayılır
  overstayNote: 60, // kalkış saatinden bu kadar sonra deftere 'fazla beklendi' notu
  zoneBefore: PLATFORM_LEN + 70, // engelsiz/makassız bölge: peron boyunca, boğaz birleşmesi ve bir makas çaprazı payı
  zoneAfter: 160, // durak noktasından sonra (kalkıştan sonra kaçılamayacak engel olmasın)
  platformX: 2.15, // peron kenarı trenin şerit ekseninden (yolcu vagonu dış yarı genişliği 1,75 + 0,4 boşluk)
  length: PLATFORM_LEN, // peron boyu: en uzun tren sığar
  throatLen: 36, // istasyon boğazı: dış raylar orta raya birleşir / çıkışta ayrılır (m)
};

/** Durak boğazı: durak noktası d'ye göre ray birleşme/ayrılma aralıkları (peronlar her zaman x=0 eksenindedir). */
export function stopThroat(d) {
  const mergeEnd = d - STOP.length + 2; // peron rampasının başlamasından hemen önce raylar tek ray olmuş olur
  const exitStart = d + 10; // peron rampasının bitişinden sonra raylar yeniden ayrılır
  return { mergeStart: mergeEnd - STOP.throatLen, mergeEnd, exitStart, exitEnd: exitStart + STOP.throatLen };
}

export const STOP_NAMES = ['Lale Bahçesi', 'Ay Işığı', 'Pamuk Tepe', 'Fener Koyu', 'Mavi Çarşı', 'Kristal Köprü', 'Yıldız Pazarı', 'Sisli Liman', 'Kuş Tüyü', 'Gül Kurusu', 'Bal Peteği', 'Gümüş Su'];

/** Durak hediyeleri: bazı duraklarda görevli trene bir hediye sandığı bırakır (eski ödül istasyonunun yerine) */
export const STOP_GIFTS = {
  heal: { name: 'Tamir Takımı', icon: '❤', desc: '1 can yenilenir' },
  shield: { name: 'Koruyucu Muska', icon: '⬢', desc: 'Bir çarpışmaya karşı kalkan' },
  prisms: { name: 'Prizma Kesesi', icon: '◆', desc: '3 prizma' },
  coal: { name: 'Kömür Sandığı', icon: '♨', desc: 'Kazan tam dolar' },
};
const GIFT_CHANCE = 0.45;
function pickGift(mul = 1) {
  if (Math.random() > Math.min(0.9, GIFT_CHANCE * mul)) return null; // mul: geliştirme ağacı (şanslı durak, hediye avcısı)
  const ids = Object.keys(STOP_GIFTS);
  return ids[Math.floor(Math.random() * ids.length)];
}

/** v hızındaki trenin şalterle durması için gereken mesafe */
export function brakeDistance(v) {
  return (v * v) / (2 * STOP.decel) + STOP.margin;
}

/** Şalteri çekmek için kalan süre (sn). <0: frenleme noktası geçildi */
export function secondsToBrakePoint(rem, v) {
  const left = rem - brakeDistance(v);
  return left / Math.max(1, v);
}

/** Şalter çekiliyken izin verilen en yüksek hız (durağa tam yanaşma eğrisi) */
export function brakingSpeed(rem) {
  return Math.sqrt(2 * STOP.decel * Math.max(0, rem - 0.4));
}

export class StopSystem {
  /** opts.headless: model kurmadan yalnızca mantık (testler) */
  constructor(scene, bus, opts = {}) {
    this.headless = !!opts.headless;
    this.scene = scene;
    this.bus = bus;
    this.stops = [];
    this.nameBase = Math.floor(Math.random() * STOP_NAMES.length);
    this.trainLen = () => 30; // Game bağlar: trenin o anki uzunluğu
    this.reputation = () => 0; // Game bağlar: işletme itibarı (bekleyen yolcu sayısını hafifçe artırır)
    this.passengerCars = () => 1; // Game bağlar: trendeki yolcu vagonu sayısı (talep vagonla ölçeklenir)
    this.demandMul = () => 1; // Game bağlar: seçili rotanın talep çarpanı
    this.giftMul = () => 1; // Game bağlar: durak hediyesi olasılık çarpanı (geliştirme ağacı)
    this.stationLevel = () => 0; // Game bağlar: durak adına göre bekleme salonu seviyesi (0–4)
    this.gap = () => ({ min: STOP.gapMin, max: STOP.gapMax }); // Game bağlar: seçili rotanın durak aralığı (m)
    this.doorZs = () => []; // Game bağlar: vagon kapılarının (körüklerin) dünya z'leri
    this.doorCaps = null; // Game bağlar (isteğe bağlı): kapı başına yanındaki vagonlardaki boş koltuk sayısı (kuyruk dağılımı)
    this.biomeAt = () => null; // Game bağlar: durak mesafesindeki biyom id'si
    this._lastTrainD = 0;
    this._shared = null;
    this.locks = new DoorLocks(); // körük kapıları: tek yetkili sıra (inen önce, sonra binen), eşikte tek kişi (InteriorGame da kullanır)
    this.interiorBusy = () => false; // InteriorGame bağlar: iç mekânda yarım kalan biniş/iniş var mı
    this.interiorAlighting = () => false; // InteriorGame bağlar: iç mekânda inecek (henüz inmemiş) yolcu ya da bekleyen biniş var mı
    this.reset();
  }

  reset() {
    for (const s of this.stops) this._dispose(s);
    this.stops = [];
    this.locks.clear();
    this.nextD = STOP.firstAt;
    this.made = 0; // oluşturulan durak sayısı: durak sıra numarası (no)
  }

  /** n. durağın adı (yolcular ileride inecekleri durağın adını önceden bilir) */
  nameFor(no) {
    return STOP_NAMES[(this.nameBase + no) % STOP_NAMES.length];
  }

  /** Sıradaki (henüz varılmamış) durağın sıra numarası */
  nextNo() {
    const ahead = this.stops.find((s) => s.state === 'ahead' || s.state === 'armed');
    return ahead ? ahead.no : this.made;
  }

  /** Bu mesafe bir durağın engelsiz bölgesinde mi? */
  blocks(d) {
    if (d >= this.nextD - STOP.zoneBefore && d <= this.nextD + STOP.zoneAfter) return true;
    return this.stops.some((s) => d >= s.d - STOP.zoneBefore && d <= s.d + STOP.zoneAfter);
  }

  /** Oyuncunun ilgilenmesi gereken durak: duyurulmuş, henüz geçilmemiş/kalkmamış */
  current() {
    return this.stops.find((s) => s.announced && (s.state === 'ahead' || s.state === 'armed' || s.state === 'stopped')) || null;
  }

  /** Planlama ve modelleri oluşturma. Yeni durak oluşturulursa döndürür. */
  plan(trainD) {
    let created = null;
    while (this.nextD < trainD + 760) {
      created = this._create(this.nextD, this.nameFor(this.made));
      this.nextD += this.nextGap();
    }
    return created;
  }

  /** Sonraki durağa uzaklık (m): seçili rotanın aralığında rastgele */
  nextGap() {
    const { min, max } = this.gap();
    return min + Math.random() * (max - min);
  }

  clearAfter(d) {
    this.stops = this.stops.filter((s) => {
      if (s.d > d && s.state === 'ahead') {
        this._dispose(s);
        return false;
      }
      return true;
    });
    this.made = this.stops.reduce((m, s) => Math.max(m, s.no + 1), 0);
    if (this.nextD < d + 200) this.nextD = d + 400;
  }

  /**
   * @returns {Array<{type:string, stop:object}>} olaylar: announce | missed | arrive | depart
   */
  update(dt, trainD, speed, events) {
    this._lastTrainD = trainD;
    this.locks.tick(dt);
    for (let i = this.stops.length - 1; i >= 0; i--) {
      const s = this.stops[i];
      const rem = s.d - trainD;
      if (!s.announced && rem < STOP.announce) {
        s.announced = true;
        events.push({ type: 'announce', stop: s });
      }
      if (s.state === 'ahead' && s.announced && secondsToBrakePoint(rem, speed) < 0 && rem < STOP.announce) {
        s.state = 'missed';
        events.push({ type: 'missed', stop: s });
      }
      if (s.state === 'armed' && rem < 0.8) {
        s.state = 'stopped';
        s.dwell = 0;
        events.push({ type: 'arrive', stop: s });
      }
      // durakta: tren şalter kaldırılana kadar bekler (kendiliğinden kalkmaz)
      if (s.state === 'stopped') s.dwell += dt;
      this._animate(s, dt);
      this._tickDecor(s, dt, trainD);
      this._tickLocals(s, dt, trainD);
      if (rem < -STOP.length - 40) {
        this._dispose(s);
        this.stops.splice(i, 1);
      }
    }
    return events;
  }

  /** Kalkış saatine kalan süre (sn). Negatifse gecikme. Durakta değilse null. */
  departLeft(s) {
    if (!s || s.state !== 'stopped') return null;
    return STOP.boardTime + STOP.departWindow - s.dwell;
  }

  /** Durakta yolcuların inip binmesi bitti mi? */
  ready(s) {
    return s.state === 'stopped' && s.dwell >= STOP.boardTime && !this.doorBusy(s);
  }

  /** Kapılarda yarım kalan biniş/iniş var mı? (peronda yürüyen binen, kapı kilidini tutan inen, içerideki biniş/iniş) */
  doorBusy(s) {
    return s.waiting.some((w) => w.walk && !w.walk.entered) || s.walkers.some((w) => w.lock) || this.interiorBusy();
  }

  /** Perondaki bir inen hâlâ kapı kilidini tutuyor mu? (kapıdan yeni çıktı, henüz uzaklaşmadı) */
  platformAlighting(s) {
    return s.walkers.some((w) => w.lock && w.fig.visible);
  }

  /** Bu durakta iniş sürüyor mu? (içeride inecek yolcu, bekleyen biniş ya da perondaki inen): kuyruktakiler kapı koridorundan uzak durur, binenler beklemede */
  alighting(s) {
    return s.state === 'stopped' && (this.interiorAlighting() || this.platformAlighting(s));
  }

  /** Binmekte olan peron yolcusunu kapıya varmış sayar: iç mekân onu doğrudan koltuğuna yerleştirir */
  _forceBoard(w) {
    const wk = w.walk;
    wk.entered = true;
    wk.forced = true;
    wk.enteredX = w.side * 0.45;
    w.fig.visible = false;
    this.locks.releaseOwner(wk);
  }

  /** Kalkışta yarım kalan her şey kesinleşir: binenler içeridedir, inenler peronda kaybolur, kapı kilitleri bırakılır */
  finalizeDeparture(s) {
    s.locals?.waveGoodbye();
    for (const w of s.waiting) if (w.walk && !w.walk.entered) this._forceBoard(w);
    for (const w of s.walkers) {
      if (w.lock) this.locks.releaseOwner(w.lock);
      w.lock = null; // inenler yürümeye devam eder, uzaklaşınca yumuşakça kaybolur (ani gizlenmez)
    }
  }

  /**
   * Şalter (toggle). Sonuç: 'armed' | 'cancelled' | 'cancelled-missed' | 'depart' | 'busy' | 'none'
   * Durakta şalteri kaldırmak treni kaldırır; yolcular binmeden kaldırılamaz.
   */
  toggleSwitch(trainD, speed) {
    const s = this.current();
    if (!s) return { result: 'none', stop: s };
    if (s.state === 'stopped') {
      if (!this.ready(s)) return { result: 'busy', stop: s };
      s.state = 'gone';
      this.finalizeDeparture(s);
      return { result: 'depart', stop: s };
    }
    if (s.state === 'armed') {
      // frenleme başladıktan sonra iptal edilirse tren yine hızlanır ama durak kaçar
      if (secondsToBrakePoint(s.d - trainD, speed) < 0) {
        s.state = 'missed';
        return { result: 'cancelled-missed', stop: s };
      }
      s.state = 'ahead';
      return { result: 'cancelled', stop: s };
    }
    s.state = 'armed';
    return { result: 'armed', stop: s };
  }

  /** Şalter çekiliyse hız sınırı (yoksa Infinity) */
  speedLimit(trainD) {
    let v = Infinity;
    for (const s of this.stops) {
      if (s.state === 'armed') v = Math.min(v, Math.max(0.6, brakingSpeed(s.d - trainD)));
      if (s.state === 'stopped') v = 0;
    }
    return v;
  }

  // ------------------------------------------------------------------ model
  _sharedGeo() {
    if (this._shared) return this._shared;
    const L = STOP.length;
    const px = STOP.platformX;
    const W = PLATFORM_W; // peron genişliği
    const H = PLATFORM_H; // peron üst yüzeyi
    const parts = [];
    const obs = []; // yürüme engelleri (yerel x/z kutuları): mobilya PlatformDecor'da aynı döngüden üretilir
    const gaps = [];
    const P = (geo, col, t) => parts.push(part(geo, col, t));
    const C = { stone: 0xd8cfc0, coping: 0xeee6d8, brick: 0x9a5444, mortar: 0xc9b7a2, iron: 0x2e3440, iron2: 0x46506a, wood: 0x8a5a3a, woodD: 0x5e3a22, roof: 0x6a4a7a, roofD: 0x4e3660, cream: 0xf0e2c4, gold: 0xd9a441, glass: 0x2a3a5a, green: 0x3f7a4a };
    const bays = [];
    for (let z = -L / 2 + 4; z <= L / 2 - 8; z += 8) bays.push(z);
    for (const s of [-1, 1]) {
      const X = (x) => s * x; // perona göre (kenardan dışa) x
      const OB = (cx, cz, hx, hz) => obs.push({ x0: Math.min(X(cx - hx), X(cx + hx)), x1: Math.max(X(cx - hx), X(cx + hx)), z0: cz - hz, z1: cz + hz });
      const cx = X(px + W / 2);
      // ---- peron: tuğla gövde, taş üst, taş kenar, sarı emniyet çizgisi, döşeme derzleri
      P(PRIM.box, C.brick, { p: [cx, (H - 0.12) / 2, 0], s: [W - 0.06, H - 0.12, L] });
      for (let y = 0.1; y < H - 0.14; y += 0.15) P(PRIM.box, C.mortar, { p: [X(px + 0.025), y, 0], s: [0.012, 0.016, L] });
      P(PRIM.box, C.stone, { p: [cx, H - 0.06, 0], s: [W, 0.12, L] });
      P(PRIM.box, 0xf2c94c, { p: [X(px + 0.62), H + 0.003, 0], s: [0.14, 0.012, L] });
      // uçlarda rampa ve korkuluk
      for (const e of [-1, 1]) {
        P(PRIM.box, C.stone, { p: [cx, H / 2 - 0.25, e * (L / 2 + 1.6)], r: [e * 0.27, 0, 0], s: [W, 0.12, 3.4] });
        P(PRIM.box, C.brick, { p: [cx, (H - 0.5) / 2, e * (L / 2 + 1.0)], s: [W - 0.06, H - 0.5, 2] });
        for (let x = px + 0.9; x < px + W; x += 0.5) P(PRIM.cylLow, C.iron, { p: [X(x), H + 0.5, e * (L / 2 - 0.1)], s: [0.04, 1, 0.04] });
        P(PRIM.box, C.iron, { p: [X(px + 0.9 + (W - 0.9) / 2), H + 1.0, e * (L / 2 - 0.1)], s: [W - 0.9, 0.05, 0.05] });
        P(PRIM.box, C.iron, { p: [X(px + 0.9 + (W - 0.9) / 2), H + 0.55, e * (L / 2 - 0.1)], s: [W - 0.9, 0.04, 0.04] });
      }
      // ---- arka sınır: alçak tuğla duvar, taş başlık, dökme demir parmaklık (bina önünde açık)
      const gap = s < 0 ? [-10.2, 10.2] : [13.4, 22.6];
      gaps.push({ side: s, z0: gap[0], z1: gap[1] });
      const backX = px + W - 0.1;
      const runs = [[-L / 2, gap[0]], [gap[1], L / 2]];
      for (const [z0, z1] of runs) {
        const len = z1 - z0;
        const zc = (z0 + z1) / 2;
        P(PRIM.box, C.brick, { p: [X(backX), H + 0.3, zc], s: [0.22, 0.6, len] });
        P(PRIM.box, C.coping, { p: [X(backX), H + 0.63, zc], s: [0.3, 0.06, len] });
        P(PRIM.box, C.iron, { p: [X(backX), H + 1.5, zc], s: [0.05, 0.05, len] });
        P(PRIM.box, C.iron, { p: [X(backX), H + 0.95, zc], s: [0.04, 0.04, len] });
        for (let z = z0 + 0.25; z < z1; z += 0.25) {
          P(PRIM.cylLow, C.iron, { p: [X(backX), H + 1.08, z], s: [0.025, 0.86, 0.025] });
          P(PRIM.coneLow, C.iron, { p: [X(backX), H + 1.58, z], s: [0.05, 0.12, 0.05] }); // mızrak uç
        }
      }
      // ---- kanopi: dökme demir sütunlar, konsollar, oluklu çatı, alt tavan, saçak dantelası
      const colX = px + W - 0.7;
      for (const z of bays) {
        OB(colX, z, 0.22, 0.22);
        P(PRIM.box, C.iron2, { p: [X(colX), H + 0.15, z], s: [0.42, 0.3, 0.42] }); // kaide
        P(PRIM.box, C.iron, { p: [X(colX), H + 0.32, z], s: [0.32, 0.06, 0.32] });
        P(PRIM.cyl, C.iron, { p: [X(colX), 2.85, z], s: [0.2, 3.5, 0.2] }); // gövde
        for (const y of [1.45, 4.35]) P(PRIM.torus, C.gold, { p: [X(colX), y, z], r: [Math.PI / 2, 0, 0], s: [0.24, 0.24, 0.4] });
        P(PRIM.box, C.iron2, { p: [X(colX), 4.58, z], s: [0.36, 0.14, 0.36] }); // başlık
        // trene doğru uzanan kavisli konsol ve geriye kısa konsol
        P(PRIM.box, C.iron, { p: [X(colX - 1.0), 4.45, z], r: [0, 0, s * -0.42], s: [2.0, 0.07, 0.07] });
        P(PRIM.box, C.iron, { p: [X(colX - 1.6), 4.68, z], s: [2.6, 0.08, 0.08] });
        P(PRIM.torus, C.iron, { p: [X(colX - 0.55), 4.42, z], r: [0, 0, 0], s: [0.45, 0.45, 0.35] }); // süs halkası
        P(PRIM.box, C.iron, { p: [X(colX + 0.35), 4.6, z], r: [0, 0, s * 0.5], s: [0.7, 0.07, 0.07] });
      }
      const roofCx = px + W / 2 - 0.2;
      const roofW = W + 0.9;
      P(PRIM.box, C.roof, { p: [X(roofCx), 4.95, 0], r: [0, 0, s * 0.12], s: [roofW, 0.12, L] });
      P(PRIM.box, C.cream, { p: [X(roofCx), 4.86, 0], r: [0, 0, s * 0.12], s: [roofW - 0.2, 0.04, L - 0.2] }); // alt tavan
      for (let i = 0; i < 9; i++) {
        const ox = -roofW / 2 + 0.3 + i * ((roofW - 0.6) / 8);
        P(PRIM.box, C.roofD, { p: [X(roofCx + ox), 5.02 + s * s * ox * 0.12 * 1, 0], r: [0, 0, s * 0.12], s: [0.05, 0.05, L] }); // oluk çizgileri
      }
      P(PRIM.box, C.cream, { p: [X(px - 0.25), 4.75, 0], s: [0.12, 0.35, L] }); // saçak tahtası
      P(PRIM.box, C.gold, { p: [X(px - 0.32), 4.9, 0], s: [0.03, 0.04, L] });
      for (let z = -L / 2 + 0.15; z < L / 2; z += 0.3) P(PRIM.box, C.cream, { p: [X(px - 0.25), 4.58, z], r: [Math.PI / 4, 0, 0], s: [0.05, 0.17, 0.17] }); // dantel uçlar
      // tabelaların askıları
      for (const z of [-L / 2 + 14, 0, L / 2 - 14]) for (const dz of [-1.7, 1.7]) P(PRIM.cylLow, C.iron, { p: [X(px + 1.4), 4.42, z + dz], s: [0.025, 0.7, 0.025] });
      // ---- fener direkleri: kaide, flütlü gövde, fener kafesi (ampul ayrı malzemeyle eklenir)
      for (const z of bays) {
        const lz = z + 4;
        const lx = X(px + 0.9);
        OB(px + 0.9, lz, 0.12, 0.12);
        P(PRIM.cyl, C.iron2, { p: [lx, H + 0.12, lz], s: [0.22, 0.24, 0.22] });
        P(PRIM.cyl, C.iron, { p: [lx, H + 0.3, lz], s: [0.15, 0.14, 0.15] });
        P(PRIM.cyl, C.iron, { p: [lx, 2.2, lz], s: [0.08, 2.6, 0.08] });
        P(PRIM.torus, C.gold, { p: [lx, 2.0, lz], r: [Math.PI / 2, 0, 0], s: [0.12, 0.12, 0.3] });
        P(PRIM.box, C.iron, { p: [lx, 3.3, lz], s: [0.3, 0.05, 0.3] }); // fener tabanı
        for (const ax of [-0.13, 0.13]) for (const az of [-0.13, 0.13]) P(PRIM.box, C.iron, { p: [lx + ax, 3.56, lz + az], s: [0.025, 0.5, 0.025] });
        P(PRIM.coneLow, C.iron, { p: [lx, 3.92, lz], r: [0, Math.PI / 4, 0], s: [0.42, 0.22, 0.42] }); // şapka
        P(PRIM.sphere, C.gold, { p: [lx, 4.06, lz], s: 0.06 });
      }
      // bölmelerin mobilyası (bank, saksı, bagaj arabası, sefer tablosu, posta kutusu, pınar, tartı) PlatformDecor.js'te üretilir:
      // görsel ve çarpışma kutuları aynı döngüden çıkar
      // ---- çift yüzlü asma saat
      for (const z of [-28, 28]) {
        const sx = X(px + 1.4);
        P(PRIM.cylLow, C.iron, { p: [sx, 4.4, z], s: [0.03, 0.8, 0.03] });
        P(PRIM.cyl, C.iron, { p: [sx, 3.75, z], r: [Math.PI / 2, 0, 0], s: [0.7, 0.18, 0.7] });
        P(PRIM.torus, C.gold, { p: [sx, 3.75, z], s: [0.7, 0.7, 0.9] });
        for (const f of [-1, 1]) {
          P(PRIM.cyl, 0xfaf4e4, { p: [sx, 3.75, z + f * 0.092], r: [Math.PI / 2, 0, 0], s: [0.6, 0.01, 0.6] });
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            P(PRIM.box, 0x1a1a1a, { p: [sx + Math.sin(a) * 0.25, 3.75 + Math.cos(a) * 0.25, z + f * 0.1], r: [0, 0, -a], s: [0.015, i % 3 ? 0.04 : 0.07, 0.005] });
          }
          P(PRIM.box, 0x1a1a1a, { p: [sx + 0.05, 3.8, z + f * 0.104], r: [0, 0, -0.8], s: [0.025, 0.16, 0.005] });
          P(PRIM.box, 0x1a1a1a, { p: [sx - 0.03, 3.85, z + f * 0.106], r: [0, 0, 0.3], s: [0.018, 0.22, 0.005] });
        }
      }
    }
    // ---- istasyon binası (sol peronun arkasında): tuğla, pencere çerçeveleri, kemerli kapı, kırma çatı, baca
    {
      const bx = -(px + W + 2.6);
      const face = -(px + W); // perona bakan cephe
      P(PRIM.box, C.brick, { p: [bx, (H - 0.12) / 2, 0], s: [5.6, H - 0.12, 20.6] }); // temel (peronla aynı)
      P(PRIM.box, C.stone, { p: [bx, H - 0.06, 0], s: [5.6, 0.12, 20.6] });
      // gövde: ön duvar (0,6 m) gişe açıklığı çevresinde parçalı; memur açıklığın içinde, binada durur (bkz. TicketBooth.js)
      const G = { z0: -6.1, z1: -5.2, y0: H + 1.1, y1: H + 2.1, d: 0.6 };
      P(PRIM.box, C.brick, { p: [bx - G.d / 2, H + 1.6, 0], s: [5.2 - G.d, 3.2, 20] });
      const slab = (z0, z1, y0, y1) => P(PRIM.box, C.brick, { p: [face - G.d / 2, (y0 + y1) / 2, (z0 + z1) / 2], s: [G.d, y1 - y0, z1 - z0] });
      slab(-10, G.z0, H, H + 3.2);
      slab(G.z1, 10, H, H + 3.2);
      slab(G.z0, G.z1, H, G.y0);
      slab(G.z0, G.z1, G.y1, H + 3.2);
      P(PRIM.box, C.stone, { p: [bx, H + 0.2, 0], s: [5.3, 0.4, 20.1] }); // kaide
      P(PRIM.box, C.cream, { p: [bx, H + 3.25, 0], s: [5.4, 0.22, 20.2] }); // korniş
      for (let y = H + 0.5; y < H + 3.1; y += 0.18) {
        if (y < G.y0 || y > G.y1) P(PRIM.box, C.mortar, { p: [face - 0.01, y, 0], s: [0.012, 0.014, 20] });
        else for (const [z0, z1] of [[-10, G.z0], [G.z1, 10]]) P(PRIM.box, C.mortar, { p: [face - 0.01, y, (z0 + z1) / 2], s: [0.012, 0.014, z1 - z0] }); // gişe açıklığını kesmez
      }
      for (const z of [-7.5, -3.8, 3.8, 7.5]) {
        P(PRIM.box, C.cream, { p: [face + 0.02, H + 1.75, z], s: [0.08, 1.7, 1.3] });
        P(PRIM.box, C.glass, { p: [face + 0.04, H + 1.75, z], s: [0.06, 1.5, 1.1] });
        P(PRIM.box, C.cream, { p: [face + 0.06, H + 1.75, z], s: [0.03, 1.5, 0.05] });
        P(PRIM.box, C.cream, { p: [face + 0.06, H + 1.95, z], s: [0.03, 0.05, 1.1] });
        P(PRIM.box, C.cream, { p: [face + 0.1, H + 0.85, z], s: [0.18, 0.08, 1.45] }); // denizlik
        P(PRIM.box, C.green, { p: [face + 0.02, H + 1.75, z - 0.8], s: [0.05, 1.6, 0.28] }); // panjur
        P(PRIM.box, C.green, { p: [face + 0.02, H + 1.75, z + 0.8], s: [0.05, 1.6, 0.28] });
      }
      // kemerli çift kanat kapı ve üstünde 'BİLET' levhası
      P(PRIM.box, C.cream, { p: [face + 0.03, H + 1.25, 0], s: [0.1, 2.5, 2.0] });
      P(PRIM.box, C.woodD, { p: [face + 0.06, H + 1.15, 0], s: [0.06, 2.3, 1.7] });
      P(new THREE.CylinderGeometry(0.85, 0.85, 0.07, 20, 1, false, 0, Math.PI), C.glass, { p: [face + 0.06, H + 2.3, 0], r: [0, 0, Math.PI / 2], s: [1, 1, 1] });
      P(PRIM.box, C.wood, { p: [face + 0.1, H + 1.15, 0], s: [0.02, 2.2, 0.04] });
      for (const dz of [-0.2, 0.2]) P(PRIM.sphere, C.gold, { p: [face + 0.12, H + 1.15, dz], s: 0.06 });
      P(PRIM.box, C.woodD, { p: [face + 0.12, H + 3.0, 0], s: [0.06, 0.32, 1.6] });
      P(PRIM.box, C.gold, { p: [face + 0.155, H + 3.0, 0], s: [0.01, 0.24, 1.5] });
      // çatı (dört yana eğimli), mahya, baca
      // kırma çatı: binanın tabanına hizalı (eski döndürülmüş piramit ölçekten sonra dönüp perona/dışarı taşıyordu)
      P(hipRoofGeo(3.0, 10.6, 1.9), C.roofD, { p: [bx, H + 3.35, 0] });
      P(PRIM.box, C.gold, { p: [bx, H + 3.35 + 1.9, 0], s: [0.08, 0.08, 2 * (10.6 - 3.0)] });
      P(PRIM.box, C.brick, { p: [bx - 1.0, H + 5.0, 5], s: [0.6, 1.6, 0.6] });
      P(PRIM.box, C.stone, { p: [bx - 1.0, H + 5.85, 5], s: [0.75, 0.12, 0.75] });
    }
    // ---- gazete büfesi (sağ peronun arkasında): içi boş kabuk, açık servis camı, iç raflar, fiyat tabelası çerçevesi (bkz. Kiosk.js)
    const K = kioskParts({ px, W, H, C });
    parts.push(...K.body);
    // tente: servis tezgâhının üstünde çizgili gölgelik
    {
      const face = px + W;
      for (let i = 0; i < 12; i++) P(PRIM.box, i % 2 ? 0xc83a4a : C.cream, { p: [face - 0.55, H + 2.75, 14.25 + i * 0.68], r: [0, 0, 0.45], s: [1.2, 0.04, 0.68] });
    }
    const D = buildDecor({ part, PRIM, H, px, W, L, bays, C, obs }); // süsleme + mobilya (çarpışma kutuları obs'a eklenir)
    D.glass.push(...K.glass); // büfe camları yarı saydam: içerisi görünür
    D.glow.push(...K.glow); // büfe iç lambaları ve fenerler
    const fin = (arr) => {
      const geo = kit.merge(arr);
      geo.userData.shared = true;
      return geo;
    };
    this._shared = {
      body: fin(parts), furn: fin(D.furn), glow: fin(D.glow), glass: fin(D.glass), red: fin(D.red), green: fin(D.green), redHalo: fin(D.redHalo), greenHalo: fin(D.greenHalo),
      obstacles: obs, benches: D.benches, boards: D.boards, fountains: D.fountains, gaps, area: buildPlatformArea({ platformX: px, width: W, length: L, gaps, obstacles: obs }),
      flowers: D.flowers, domeCount: D.domes.length, domeData: D.domes, decals: D.decals.length ? fin(D.decals.map((d) => d.geo)) : null,
    };
    return this._shared;
  }

  // ------------------------------------------------------------------ süsleme meshleri (paylaşılan geometri + durak başına birkaç mesh)
  /** Durak başına ek çizim: furn (LOD), instanced çiçek/nokta, yazı, cam, 2 sefer tablosu, sinyal, kedi; fener ışığı biyoma göre */
  _attachDecor(g, sh, biomeId, catBench) {
    const std = kit.std();
    const decor = new THREE.Group();
    decor.name = 'decor';
    decor.add(new THREE.Mesh(sh.furn, std));
    // biyom paletli çiçekler (instanced, örnek rengi)
    const pal = flowerPalette(biomeId);
    this._flowerG ??= kit.merge([part(PRIM.ico, 0xffffff, {})]);
    this._flowerG.userData.shared = true;
    const fm = new THREE.InstancedMesh(this._flowerG, std, Math.max(1, sh.flowers.length));
    const m4 = new THREE.Matrix4();
    const q0 = new THREE.Quaternion();
    sh.flowers.forEach((f, i) => {
      m4.compose(new THREE.Vector3(f.x, f.y, f.z), q0, new THREE.Vector3(f.sc, f.sc * 0.8, f.sc));
      fm.setMatrixAt(i, m4);
      fm.setColorAt(i, pal[f.ci % pal.length]);
    });
    fm.count = sh.flowers.length;
    decor.add(fm);
    // kabartmalı sarı hissedilebilir yüzey (instanced noktalar)
    this._domeG ??= kit.merge([part(new THREE.ConeGeometry(0.5, 1, 4, 1, true), 0xe8b830, {})]);
    this._domeG.userData.shared = true;
    const dm = new THREE.InstancedMesh(this._domeG, std, sh.domeCount);
    sh.domeData.forEach((d, i) => {
      m4.compose(new THREE.Vector3(d[0], d[1] + 0.012, d[2]), q0, new THREE.Vector3(0.06, 0.04, 0.06));
      dm.setMatrixAt(i, m4);
    });
    decor.add(dm);
    // yer yazısı + gişe tabelası (atlas), peron uçlarında cam
    this._decalMat ??= new THREE.MeshBasicMaterial({ map: decalAtlas(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    if (sh.decals) decor.add(new THREE.Mesh(sh.decals, this._decalMat));
    this._glassMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.22, depthWrite: false, roughness: 0.1, metalness: 0.2 });
    decor.add(new THREE.Mesh(sh.glass, this._glassMat));
    // sefer tabloları: her peronun kendi dokusu (Rıhtım 1 / 2)
    const boards = [];
    for (const s of [-1, 1]) {
      const list = sh.boards.filter((b) => b.side === s);
      if (!list.length) continue;
      const geo = kit.merge(list.map((b) => part(PRIM.plane, 0xffffff, { p: [b.x, b.y, b.z], r: [0, s < 0 ? Math.PI / 2 : -Math.PI / 2, 0], s: [1.04, 0.72, 1] })));
      const tex = makeBoardTexture();
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex }));
      mesh.userData.own = true;
      decor.add(mesh);
      boards.push({ tex, side: s, list, rail: s < 0 ? 1 : 2 });
    }
    g.add(decor);
    // sinyal: kırmızı / yeşil (tren durakta bekletirken kırmızı, kalkış izni gelince yeşil)
    const sigMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    sigMat.color.setScalar(2.4);
    const sigRed = new THREE.Mesh(sh.red, sigMat);
    const sigGreen = new THREE.Mesh(sh.green, sigMat);
    sigGreen.visible = false;
    sigRed.userData.own = true;
    // lambanın etrafında yumuşak ışık halesi: yolcular binip kalkış hazır olunca kırmızıdan yeşile döner
    this._haloMat ??= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false });
    sigRed.add(new THREE.Mesh(sh.redHalo, this._haloMat));
    sigGreen.add(new THREE.Mesh(sh.greenHalo, this._haloMat));
    g.add(sigRed, sigGreen);
    // lambalar: gece/alacakaranlık biyomlarında belirgin, gündüz sönük
    const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    glowMat.color.setScalar(1.05 + 1.95 * biomeNight(biomeId));
    const glow = new THREE.Mesh(sh.glow, glowMat);
    glow.userData.own = true;
    g.add(glow);
    // istasyon kedisi: bankta kıvrılmış uyur, ara sıra kuyruğunu sallar
    let cat = null;
    if (catBench) {
      const col = Math.random() < 0.5 ? 0xd8913a : 0x8a8f9a;
      const body = kit.mesh([
        part(PRIM.sphere, col, { p: [0, 0.12, 0], s: [0.5, 0.26, 0.34] }),
        part(PRIM.sphere, 0xf2e2c8, { p: [0.02, 0.06, 0.12], s: [0.3, 0.12, 0.2] }),
        part(PRIM.sphere, col, { p: [0.22, 0.17, 0.1], s: 0.2 }),
        part(PRIM.coneLow, col, { p: [0.27, 0.29, 0.03], s: [0.07, 0.1, 0.07] }),
        part(PRIM.coneLow, col, { p: [0.27, 0.29, 0.17], s: [0.07, 0.1, 0.07] }),
      ]);
      const tail = kit.mesh([part(PRIM.capsule, col, { p: [-0.12, 0, 0], r: [0, 0, Math.PI / 2], s: [0.07, 0.18, 0.07] })]);
      tail.position.set(-0.2, 0.1, 0.1);
      const grp = new THREE.Group();
      grp.add(body, tail);
      grp.position.set(catBench.x - catBench.side * 0.1, PLATFORM_H + 0.47, catBench.z + 0.25);
      grp.rotation.y = catBench.side > 0 ? 0.3 : Math.PI - 0.3;
      decor.add(grp);
      cat = { grp, tail, body };
    }
    return { decor, boards, sigRed, sigGreen, cat, _boardT: 99, _sig: null };
  }

  /** Süsleme: LOD (tren 120 m'den uzaktaysa gizli), sinyal rengi, kedi kuyruğu, sefer tablosu (oyuncu yakınken saniyede bir) */
  _tickDecor(s, dt, trainD) {
    if (!s.decor) return;
    const gap = Math.max(0, Math.abs(-trainD - s.group.position.z) - STOP.length / 2);
    const near = gap < 120;
    if (s.decor.visible !== near) s.decor.visible = near;
    const green = (s.state === 'stopped' && this.ready(s)) || s.state === 'gone';
    if (s._sig !== green) {
      s._sig = green;
      s.sigRed.visible = !green;
      s.sigGreen.visible = green;
    }
    if (!near) return;
    s.kiosk?.tick(dt);
    if (s.pads) s.pads.tick(dt, s.padHot || 0, trainBlocks(trainSpan(trainD, s.group.position.z, this.trainLen()))); // tren aradaki rayı kapatınca kırmızı
    if (s.booth) {
      s.booth.player = s.player;
      s.booth.tick(dt);
    }
    if (s.cat) {
      s._catT = (s._catT || 0) + dt;
      s.cat.tail.rotation.y = Math.sin(s._catT * 1.6) * 0.55;
      s.cat.body.scale.y = 1 + Math.sin(s._catT * 2.2) * 0.035;
    }
    if (s.player) {
      s._boardT += dt;
      if (s._boardT >= 1) {
        s._boardT = 0;
        const left = this.departLeft(s);
        const mm = (x) => `${Math.floor(Math.abs(x) / 60)}:${String(Math.floor(Math.abs(x) % 60)).padStart(2, '0')}`;
        const time = s.state === 'stopped' ? (s.first ? 'HAZIR OLUNCA' : left >= 0 ? mm(left) : `-${mm(left)}`) : s.state === 'gone' ? 'KALKTI' : 'YAKLAŞIYOR';
        const next = this.nameFor(s.no + 1);
        for (const b of s.boards) {
          let dmin = Infinity;
          for (const it of b.list) dmin = Math.min(dmin, Math.hypot(it.x - s.player.x, it.z - s.player.z));
          if (dmin < 15) drawBoard(b.tex, { rail: b.rail, next, time, state: s.state === 'stopped' && left < 0 && !s.first ? 'late' : 'ok' });
        }
      }
    }
  }

  _signFrameGeo() {
    this._frameGeo ??= kit.merge([part(PRIM.box, 0xd9a441, { p: [0, 0.36, 0], s: [0.08, 0.07, 4.36] }), part(PRIM.box, 0xd9a441, { p: [0, -0.36, 0], s: [0.08, 0.07, 4.36] }), part(PRIM.box, 0xd9a441, { p: [0, 0, 2.14], s: [0.08, 0.79, 0.08] }), part(PRIM.box, 0xd9a441, { p: [0, 0, -2.14], s: [0.08, 0.79, 0.08] }), part(PRIM.sphere, 0xd9a441, { p: [0, 0.44, 2.14], s: 0.1 }), part(PRIM.sphere, 0xd9a441, { p: [0, 0.44, -2.14], s: 0.1 })]);
    this._frameGeo.userData.shared = true;
    return this._frameGeo;
  }

  /** Durak tabelası: koyu bordo zemin, pirinç çift çerçeve, krem yazı ve süs elmasları */
  _signTexture(name) {
    const w = 1024;
    const h = 160;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    const grd = x.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#5a1e2c');
    grd.addColorStop(1, '#3a1220');
    x.fillStyle = grd;
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#d9a441';
    x.lineWidth = 8;
    x.strokeRect(8, 8, w - 16, h - 16);
    x.lineWidth = 2;
    x.strokeRect(22, 22, w - 44, h - 44);
    x.fillStyle = '#d9a441';
    for (const cx of [60, w - 60]) {
      x.beginPath();
      x.moveTo(cx, h / 2 - 18);
      x.lineTo(cx + 14, h / 2);
      x.lineTo(cx, h / 2 + 18);
      x.lineTo(cx - 14, h / 2);
      x.closePath();
      x.fill();
    }
    x.font = 'bold 76px Cinzel, serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = '#f4e6c4';
    x.shadowColor = 'rgba(0,0,0,0.5)';
    x.shadowBlur = 6;
    x.fillText(`${name} Durağı`, w / 2, h / 2 + 4);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  /**
   * Havada süzülen peron: peron gövdesinin altında aşağı doğru sivrilen kaya kütlesi (yüzen ada tabanı),
   * kenarlarda sarkan kökler/sarmaşıklar. Paylaşılan tek geometri (deterministik rastgele).
   */
  _floatGeo() {
    if (this._floatShared) return this._floatShared;
    const L = STOP.length;
    const px = STOP.platformX;
    const W = 4.2;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const parts = [];
    const rock = [0x7a6a5a, 0x6a5a4c, 0x8a7a66, 0x5e5044];
    for (const sd of [-1, 1]) {
      const cx = sd * (px + W / 2);
      // üst katman: peron gövdesinin hemen altında geniş, düzensiz kaya kuşağı
      for (let z = -L / 2 - 1.5; z <= L / 2 + 1.5; z += 2.2) {
        const w = W * (0.85 + rnd() * 0.3);
        // yalnızca dikey eksende döner: kaya tepesi peron zemininin (0) altında kalır, yürüme yüzeyine taşmaz
        parts.push(part(PRIM.dodeca, rock[Math.floor(rnd() * 4)], { p: [cx + (rnd() - 0.5) * 0.3, -0.95, z], r: [0, rnd() * 3, 0], s: [Math.min(w, W - 0.2), 1.1, 2.6] }));
      }
      // alt katman: aşağı sivrilen kaya sarkıtları (ters koniler)
      for (let z = -L / 2 + 1; z <= L / 2 - 1; z += 3.1 + rnd() * 1.6) {
        const h = 2.2 + rnd() * 3.2;
        const r = 1.2 + rnd() * 1.1;
        const x = cx + (rnd() - 0.5) * 1.6;
        parts.push(part(PRIM.coneLow, rock[Math.floor(rnd() * 4)], { p: [x, -0.9 - h / 2, z], r: [Math.PI, rnd() * 3, 0], s: [r * 2, h, r * 2] }));
        if (rnd() < 0.5) parts.push(part(PRIM.coneLow, rock[Math.floor(rnd() * 4)], { p: [x + (rnd() - 0.5), -0.9 - h * 0.9, z + (rnd() - 0.5)], r: [Math.PI, 0, 0], s: [r * 0.8, h * 0.6, r * 0.8] }));
      }
      // kenarlarda yosun ve sarkan kökler
      for (let z = -L / 2; z <= L / 2; z += 1.4 + rnd()) {
        const ex = sd * (px + W - 0.05 + rnd() * 0.1);
        parts.push(part(PRIM.sphereLow, 0x5f8a4a, { p: [ex, 0.02, z], s: [0.35, 0.22, 0.9 + rnd() * 0.6] }));
        if (rnd() < 0.55) {
          const len = 0.8 + rnd() * 2.2;
          parts.push(part(PRIM.cylLow, rnd() < 0.5 ? 0x4e6a3a : 0x6a4e34, { p: [ex, -len / 2 - 0.1, z + (rnd() - 0.5) * 0.4], r: [(rnd() - 0.5) * 0.2, 0, (rnd() - 0.5) * 0.2], s: [0.05, len, 0.05] }));
        }
      }
    }
    this._floatShared = kit.merge(parts);
    return this._floatShared;
  }

  /** Peronun çevresinde yavaşça süzülen küçük kaya parçaları ve altında yumuşak ışıltı */
  _addFloaters(g) {
    this._floaterGeo ??= kit.merge([
      part(PRIM.dodeca, 0x7a6a5a, { s: [1, 0.8, 1] }),
      part(PRIM.sphereLow, 0x5f8a4a, { p: [0, 0.36, 0], s: [0.8, 0.25, 0.8] }),
      part(PRIM.coneLow, 0x6a5a4c, { p: [0, -0.6, 0], r: [Math.PI, 0, 0], s: [0.7, 0.7, 0.7] }),
    ]);
    const out = [];
    const L = STOP.length;
    for (const sd of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const m = new THREE.Mesh(this._floaterGeo, kit.flatMat());
        const sc = 0.35 + Math.random() * 0.8;
        m.scale.setScalar(sc);
        const x = sd * (STOP.platformX + 4.2 + 1.2 + Math.random() * 4);
        const y = -1.5 + Math.random() * 3.5;
        const z = -L / 2 + Math.random() * L;
        m.position.set(x, y, z);
        m.rotation.y = Math.random() * 6;
        g.add(m);
        out.push({ m, y, ph: Math.random() * 6, sp: 0.4 + Math.random() * 0.5, amp: 0.15 + Math.random() * 0.25, rs: (Math.random() - 0.5) * 0.3 });
      }
      for (const z of [-L / 3, 0, L / 3]) {
        const h = kit.halo(0xbfe8ff, 9, 0.22);
        h.position.set(sd * (STOP.platformX + 2.1), -2.5, z);
        g.add(h);
      }
    }
    return out;
  }

  _create(d, name) {
    const no = this.made++;
    if (this.headless) {
      const stop = { no, d, name, group: new THREE.Group(), state: 'ahead', announced: false, dwell: 0, waiting: [], walkers: [], gift: pickGift(this.giftMul()) };
      this.stops.push(stop);
      return stop;
    }
    const sh = this._sharedGeo();
    const g = new THREE.Group();
    // durak noktası = trenin önünün duracağı yer; vagonlar onun arkasında (+z) uzanır
    g.position.set(0, 0, -d + STOP.length / 2 - 6);
    g.add(new THREE.Mesh(sh.body, kit.std()));
    g.add(new THREE.Mesh(this._floatGeo(), kit.flatMat())); // yüzen ada tabanı
    const floaters = this._addFloaters(g);
    const biomeId = this.biomeAt(d);
    const catBench = Math.random() < 0.4 ? sh.benches[Math.floor(Math.random() * sh.benches.length)] : null; // istasyon kedisi: her durakta değil (%40)
    this._addHitboxes(g, sh, catBench);
    const decor = this._attachDecor(g, sh, biomeId, catBench);
    for (const s of [-1, 1]) {
      // istasyon tabelaları (iki yüzlü)
      for (const z of [-STOP.length / 2 + 14, 0, STOP.length / 2 - 14]) {
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.66), new THREE.MeshBasicMaterial({ map: this._signTexture(name), side: THREE.DoubleSide }));
        sign.userData.own = true;
        sign.position.set(s * (STOP.platformX + 1.4), 3.9, z);
        sign.rotation.y = Math.PI / 2;
        g.add(sign);
        const frame = new THREE.Mesh(this._signFrameGeo(), kit.std());
        frame.position.copy(sign.position);
        g.add(frame);
      }
    }
    const lounge = this.stationLevel(name);
    const loungeMesh = lounge > 0 ? this._addLounge(g, lounge) : null;
    this.scene.add(g);
    const stop = { no, d, name, group: g, state: 'ahead', announced: false, dwell: 0, waiting: [], walkers: [], gift: pickGift(this.giftMul()), area: sh.area, player: null, floaters, floatT: 0, catBench, benchList: sh.benches, ...decor };
    stop.kiosk = createKiosk({ group: g, decor: decor.decor, px: STOP.platformX, W: PLATFORM_W, H: PLATFORM_H }); // büfedeki satıcı Nuri + fiyat tabelası (alış sayacı durağa özel)
    stop.booth = createBooth({ group: g, decor: decor.decor, px: STOP.platformX, W: PLATFORM_W, H: PLATFORM_H, no }); // sol peron gişesi: koçanlar burada, durağa özel alış oranıyla teslim edilir
    stop.pads = createJumpPads({ parent: decor.decor, px: STOP.platformX, H: PLATFORM_H }); // gişe ile büfe arasında karşılıklı zıplatıcılar (bkz. JumpPad.js)
    // bekleyen yolcular: iki perona dağılmış
    const n = waitingPassengers({ reputation: this.reputation(), demandMul: this.demandMul(), cars: this.passengerCars(), stationMul: loungeMul(lounge) }); // 3–6 (itibarla hafif artan), bkz. business/PassengerDemand.js
    // tren önü yerelde -L/2+6'da; yolcu vagonları kabin+kazandan sonra başlar, trenin o anki boyu kadar uzanır
    const biome = this.biomeAt(d);
    stop.biome = biome;
    stop.lounge = lounge;
    stop.loungeMesh = loungeMesh;
    stop.baseWaiting = n / loungeMul(lounge); // salonsuz talep: yatırım anında ek yolcu hesabı için
    this._spawnWaiting(stop, n);
    this._spawnLocals(stop, sh, biome);
    this.stops.push(stop);
    return stop;
  }

  /** Perona `count` bekleyen yolcu koyar (iki perona dağılır, vagon hizalarında). */
  _spawnWaiting(stop, count) {
    const g = stop.group;
    const biome = stop.biome;
    const front = -STOP.length / 2 + 6;
    const span = Math.max(10, Math.min(STOP.length - 24, this.trainLen() - 18));
    const start = stop.waiting.length;
    for (let i = start; i < start + count; i++) {
      const side = i % 2 ? 1 : -1;
      const variant = Math.random() < 0.2 ? 'vip' : Math.random() < 0.45 ? 'biome' : 'normal';
      const { holder: fig, look } = this._figure(variant, biome);
      const lz = front + 16 + Math.random() * span; // yerel z: vagon hizaları
      fig.position.set(side * (STOP.platformX + 1.4 + Math.random() * 1.2), 0.9, lz);
      nudgeOffPad(STOP.platformX, fig.position); // zıplatıcının üstünde beklenmez
      fig.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; // raya dönük
      g.add(fig);
      const entry = { fig, side, phase: Math.random() * 6, variant, lookId: look.id, biome, name: look.name };
      // bir kısmı boş bir banka oturmuş bekler (binme sırası gelince kalkar; bkz. boardWaiting)
      const hip = hipHeight(fig.children[0]);
      const seat = hip != null && Math.random() < 0.35 ? this._freeSeat(stop, side, front + 4, front + 16 + span + 8) : null; // yalnız vagonların hizasındaki banklar (uzaktan yürüyüp gelmesin)
      if (seat) {
        // durak görünürken (duruyorken) gelen, koltuğun önünden yavaşça oturur; önceden gelen zaten oturuyordur
        const b = stop.state === 'stopped' ? 0 : 1;
        Object.assign(entry, { seat, seatPos: seat, hip, sitB: b, qPlaced: true }); // qPlaced: kuyruk planı bankta oturanı ışınlamaz
        fig.position.set(seat.x - seat.side * SIT_STEP * (1 - b), sitY(0.9, hip, 0.92, b), seat.z);
        fig.rotation.y = (-seat.side * Math.PI) / 2;
        stop.locals?.seats.set(seat.key, entry);
      }
      fig.userData.interact = { kind: 'platformNpc', w: entry };
      stop.waiting.push(entry);
    }
    this._planQueue(stop);
  }

  /** Bekleyen için `side` tarafında boş bir bank koltuğu (kedinin bankı, sakinlerin ve diğer bekleyenlerin koltukları hariç); yoksa null */
  _freeSeat(stop, side, z0 = -Infinity, z1 = Infinity) {
    const free = [];
    for (const b of stop.benchList || []) {
      if (b === stop.catBench || b.z < z0 || b.z > z1) continue;
      for (const s of benchSeats(b)) if (s.side === side && !stop.locals?.taken(s.key) && !stop.waiting.some((w) => w.seat?.key === s.key)) free.push(s);
    }
    return free.length ? free[Math.floor(Math.random() * free.length)] : null;
  }

  /** Oturan bekleyen kalkar: koltuk boşalır, yumuşakça ayağa kalkış `_sitStep` ile sürer (binme gecikmesi bundan uzun) */
  _unsit(stop, w) {
    if (stop.locals?.seats.get(w.seat.key) === w) stop.locals.seats.delete(w.seat.key);
    w.seat = null;
    w.wasSeat = true;
  }

  /** Oturma karışımı (0 ayakta .. 1 oturuyor): bacaklar öne kalkar, gövde minder hizasına iner. updateWalk'tan sonra çağrılır */
  _sitStep(w, dt) {
    const b0 = w.sitB || 0;
    w.sitB = w.seat ? Math.min(1, b0 + dt * SIT_RATE) : Math.max(0, b0 - dt * SIT_RATE);
    applySitLegs(w.fig.children[0], w.sitB);
    if (b0 > 0 || w.sitB > 0) w.fig.position.y = sitY(0.9, w.hip, 0.92, w.sitB);
    // oturup kalkarken koltuğun önüne bir adım: yerinde ışınlanır gibi değil, öne kalkıp/geriye oturarak
    const sp = w.seatPos;
    if (sp && (!w.walk || w.walk.delay > 0) && b0 !== w.sitB) {
      const e = w.sitB * w.sitB * (3 - 2 * w.sitB);
      w.fig.position.x = sp.x - sp.side * SIT_STEP * (1 - e);
    }
  }

  /** Kuyruk planı için kapıların yerel z'leri: durakta gerçek konum, öncesinde tren durağın önünde duracak varsayımıyla tahmin */
  _queueDoors(s) {
    const raw = this.doorZs();
    if (s.state === 'stopped') return raw.map((z) => z - s.group.position.z);
    return raw.map((z) => z + this._lastTrainD - STOP.length / 2 + 6);
  }

  /**
   * Bekleyen (henüz yürümeyen) yolcuları kapı önü kuyruklarına dizer (bkz. PlatformQueue.js). Kapılar/kapasite/kişi sayısı değişmedikçe iş yapmaz.
   * Yeni gelenler doğrudan kuyruk noktasında belirir; eskiler `_queueStep` ile yürüyerek kayar.
   */
  _planQueue(s) {
    const list = s.waiting.filter((w) => !w.walk && !w.entered && !w.seat); // oturanlar kuyruğa girmez
    if (!list.length) return;
    const doors = this._queueDoors(s);
    const caps = this.doorCaps ? this.doorCaps() : null;
    const sig = `${doors.map((z) => Math.round(z * 4)).join()}|${caps ? caps.join() : ''}|${list.length}|${s.waiting.length}`;
    if (s.qSig === sig) return;
    s.qSig = sig;
    const px = STOP.platformX;
    const L = STOP.length;
    const plan = planQueues({
      entries: list.map((w) => ({ side: w.side, prefer: w.fig.position.z })),
      doors,
      length: L,
      platformX: px,
      area: s.area || null,
      blockers: [{ x0: px + 2, x1: px + 4.3, z0: L / 2 - 10.5, z1: L / 2 - 5.5 }, ...noStandBoxes(px)], // bekleme salonu kulübesi (yatırım sonradan gelebilir); zıplatıcıların üstünde kuyruk olmaz
      caps,
    });
    list.forEach((w, i) => {
      const p = plan[i];
      if (!p) {
        w.q = null;
        return;
      }
      const old = w.q;
      w.q = { door: p.door, rank: p.rank, x: p.x, z: p.z, dir: p.dir, jx: old?.jx ?? (Math.random() - 0.5) * 0.2, jz: old?.jz ?? (Math.random() - 0.5) * 0.14, face: old?.face ?? (Math.random() - 0.5) * 0.5 };
      if (!w.qPlaced) {
        w.qPlaced = true;
        w.fig.position.set(p.x + w.q.jx, 0.9, p.z + w.q.jz);
        w.fig.rotation.y = this._queueFace(w.q);
      }
    });
  }

  /** Kuyruktaki yolcunun bakış yönü: kapıya (kuyruğun başına) doğru, hafif sapmalı */
  _queueFace(q) {
    return (q.dir > 0 ? Math.PI : 0) + q.face;
  }

  /** Kuyruk noktasına yürür (öndeki biniş yapınca kayan kuyruk), varınca kapıya döner */
  _queueStep(w, dt, bands = null) {
    const f = w.fig.position;
    const q = w.q;
    const dx = q.x + q.jx - f.x;
    const dz = q.z + q.jz - f.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.03) {
      const st = Math.min(d, 1.1 * dt);
      let mx = (dx / d) * st;
      let mz = (dz / d) * st;
      if (bands) {
        // iniş sürerken kapı koridoruna (kapı ekseni ± doorClear) girilmez; içindeyse koridordan dışarı çıkılır
        const half = QUEUE.doorClear - 0.1;
        for (const bz of bands) {
          if (Math.abs(f.z - bz) < half) {
            mx = 0;
            mz = (f.z >= bz ? 1 : -1) * st;
            break;
          }
          if (Math.abs(f.z + mz - bz) < half) {
            mx = 0;
            mz = 0;
            break;
          }
        }
      }
      f.x += mx;
      f.z += mz;
      f.y = 0.9 + Math.abs(Math.sin(w.phase * 9)) * 0.04;
      turnToward(w.fig, Math.atan2(dx, dz), dt);
    } else {
      f.y = 0.9;
      turnToward(w.fig, this._queueFace(q), dt);
    }
  }

  /**
   * Bekleme salonu yatırımı o an bulunulan durakta hemen işler: kulübe yenilenir, artan talep kadar yolcu perona gelir.
   * Döndürür: eklenen yolcu sayısı.
   */
  applyLounge(stop) {
    const lvl = this.stationLevel(stop.name);
    if (!(lvl > (stop.lounge || 0))) return 0;
    if (stop.loungeMesh) {
      stop.group.remove(stop.loungeMesh);
      stop.loungeMesh.geometry?.dispose?.();
    }
    stop.loungeMesh = this._addLounge(stop.group, lvl);
    const base = stop.baseWaiting ?? stop.waiting.length;
    const extra = Math.max(1, Math.round(base * loungeMul(lvl)) - Math.round(base * loungeMul(stop.lounge || 0)));
    stop.lounge = lvl;
    this._spawnWaiting(stop, extra);
    return extra;
  }

  /** Bekleme salonu yatırımı: peronda küçük kulübe; her seviyede büyür (2: ikinci bank ve fener, 3: arka cam duvar ve saksılar, 4: alınlık, iki fener, minder). Seviyeyi kulübenin kendisi gösterir. */
  _addLounge(g, lvl) {
    const side = 1;
    const x = side * (STOP.platformX + 3.3);
    const z = STOP.length / 2 - 8;
    const parts = [];
    const { part, PRIM } = kit;
    for (const dz of [-1.6, 1.6]) for (const dx of [-0.6, 0.6]) parts.push(part(PRIM.box, 0x4a2e1a, { p: [x + dx, 1.1, z + dz], s: [0.12, 2.2, 0.12] }));
    parts.push(part(PRIM.box, 0x2a4a7a, { p: [x, 2.3, z], s: [1.7, 0.14, 3.8] })); // çatı
    parts.push(part(PRIM.box, 0xd9a441, { p: [x, 2.4, z], s: [1.8, 0.04, 3.9] })); // pirinç kenar
    parts.push(part(PRIM.box, 0x6a4428, { p: [x + 0.5, 0.45, z], s: [0.4, 0.08, 2.6] })); // bank
    parts.push(part(PRIM.box, 0x6a4428, { p: [x + 0.7, 0.8, z], s: [0.08, 0.6, 2.6] }));
    if (lvl >= 2) {
      parts.push(part(PRIM.box, 0x6a4428, { p: [x - 0.5, 0.45, z], s: [0.4, 0.08, 2.6] }));
      parts.push(part(PRIM.cyl, 0xd9a441, { p: [x, 2.0, z + 1.7], s: [0.08, 0.3, 0.08] })); // fener
    }
    if (lvl >= 3) {
      parts.push(part(PRIM.box, 0x9fc4e8, { p: [x + 0.62, 1.45, z], s: [0.05, 1.1, 3.1] })); // arka cam duvar (rüzgârlık)
      parts.push(part(PRIM.box, 0xd9a441, { p: [x + 0.62, 2.02, z], s: [0.07, 0.05, 3.2] })); // cam üst pervazı
      parts.push(part(PRIM.box, 0xd9a441, { p: [x + 0.62, 0.88, z], s: [0.07, 0.05, 3.2] })); // cam alt pervazı
      for (const dz of [-1.75, 1.75]) {
        parts.push(part(PRIM.cyl, 0x8a4a2a, { p: [x - 0.6, 0.18, z + dz], s: [0.28, 0.36, 0.28] })); // saksı
        parts.push(part(PRIM.sphere, 0x4f9a5a, { p: [x - 0.6, 0.5, z + dz], s: 0.22 })); // çalı
        parts.push(part(PRIM.sphere, 0xf2a7c3, { p: [x - 0.55, 0.62, z + dz + 0.06], s: 0.07 })); // çiçek
      }
    }
    if (lvl >= 4) {
      parts.push(part(PRIM.box, 0x2a4a7a, { p: [x - 0.85, 2.55, z], s: [0.06, 0.4, 2.2] })); // alınlık (perona bakan)
      parts.push(part(PRIM.box, 0xd9a441, { p: [x - 0.88, 2.55, z], s: [0.02, 0.3, 2.0] })); // alınlık pirinç levha
      parts.push(part(PRIM.sphere, 0xd9a441, { p: [x, 2.78, z], s: 0.12 })); // çatı topuzu
      parts.push(part(PRIM.cyl, 0xd9a441, { p: [x, 2.0, z - 1.7], s: [0.08, 0.3, 0.08] })); // ikinci fener
      for (const bx of [x + 0.5, x - 0.5]) parts.push(part(PRIM.box, 0xb0384a, { p: [bx, 0.51, z], s: [0.36, 0.05, 2.5] })); // bordo minderler
    }
    const m = kit.mesh(parts);
    m.userData.own = true;
    g.add(m);
    return m;
  }

  /** Peron sakinleri: trene binmeyen 9-13 kişi; ~%55'i bankta oturur, kalanı gezinir. Ad balonu ve etkileşim yok (yalnızca yanlarına oturulur). */
  _spawnLocals(stop, sh, biome) {
    const lc = new PlatformLocals({ area: sh.area, benches: sh.benches, boards: sh.boards });
    lc.noStand = noStandSpots(STOP.platformX); // sakinler zıplatıcının üstünde durmaz (yürüyüp geçebilir)
    const others = stop.waiting.map((w) => ({ x: w.fig.position.x, z: w.fig.position.z }));
    for (const w of stop.waiting) if (w.seat) lc.seats.set(w.seat.key, w); // oturan bekleyenlerin koltukları sakinlere/oyuncuya kapalı
    lc.spawn(9 + Math.floor(Math.random() * 5), () => { // kalabalık, canlı peron
      let { look, obj } = buildNpcFigure(Math.random() < 0.5 ? 'biome' : 'normal', biome);
      if (NO_PLATFORM.has(look.id)) ({ obj } = buildNpcFigure('normal', biome));
      stop.group.add(obj);
      return obj;
    }, others);
    stop.locals = lc;
  }

  /** Sakinler: durak 120 m'den uzaktaysa gizli ve durur; yalnızca oyuncuya yakın (40 m) duraklarda yüz/yürüyüş animasyonu */
  _tickLocals(s, dt, trainD) {
    const lc = s.locals;
    if (!lc) return;
    const gap = Math.max(0, Math.abs(-trainD - s.group.position.z) - STOP.length / 2);
    const near = gap < 120;
    for (const l of lc.list) if (l.fig.visible !== near) l.fig.visible = near;
    if (!near) return;
    const bands = s.state === 'stopped' ? this.doorZs().map((z) => ({ z: z - s.group.position.z, half: LOCAL.doorBand })) : [];
    const others = [];
    for (const w of s.waiting) if (w.fig.visible) others.push({ x: w.fig.position.x, z: w.fig.position.z });
    for (const w of s.walkers) if (w.fig.visible) others.push({ x: w.fig.position.x, z: w.fig.position.z });
    lc.tick(Math.min(dt, 0.1), { bands, others, player: s.player, near: gap < 40 });
  }

  /** Peronda etkileşilen şeyler için görünmez kutular (bank, sefer tablosu): çizilmez, yalnızca ışın vurur */
  _addHitboxes(g, sh, skipBench = null) {
    this._hitMat ??= new THREE.MeshBasicMaterial({ visible: false });
    this._hitGeo ??= new THREE.BoxGeometry(1, 1, 1);
    this._hitGeo.userData.shared = true;
    const mk = (kind, data, x, y, z, sx, sy, sz) => {
      const m = new THREE.Mesh(this._hitGeo, this._hitMat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.userData.interact = { kind, ...data };
      g.add(m);
    };
    for (const b of sh.benches) if (b !== skipBench) mk('platformBench', { seat: b }, b.x, PLATFORM_H + 0.5, b.z, 0.7, 1.0, 1.9);
    for (const b of sh.boards) mk('platformBoard', { board: b }, b.x, PLATFORM_H + 1.45, b.z, 0.2, 0.9, 1.3);
    for (const f of sh.fountains || []) mk('platformWater', {}, f.x, PLATFORM_H + 0.7, f.z, 0.9, 1.5, 0.9); // su vinci (pınar): kazan suyu
  }

  _figure(variant, biome = null) {
    let { look, obj } = buildPassengerFigure(variant, biome);
    if (NO_PLATFORM.has(look.id)) ({ look, obj } = buildPassengerFigure('normal', biome));
    const holder = new THREE.Group();
    obj.scale.setScalar(0.92);
    holder.add(obj);
    holder.userData.updateWalk = (dt) => obj.userData.updateWalk?.(dt); // bacak/kol sallanması (figürün kendisinde; holder'da yoktu)
    return { holder, look };
  }

  /** Durakta bekleyenlerden en fazla `max` kişi trene doğru yürür; binenlerin sayısını döndürür. Yer yoksa kalanlar peronda bekler. */
  boardWaiting(stop, max = Infinity) {
    let n = 0;
    // oturanlar en son biner: ayakta bekleyenlerden artan yer kadarı kalkar, kalanlar bankta kalır
    const seated = stop.waiting.filter((w) => w.seat && !w.walk);
    if (seated.length) {
      let room = max - stop.waiting.filter((w) => !w.walk && !w.left && !w.seat).length;
      for (const w of seated) {
        if (room-- > 0) this._unsit(stop, w);
        else w.left = true;
      }
    }
    this._planQueue(stop); // kapılar son haliyle (gerçek konum) kuyruk yeniden dizilir
    const doors = this.doorZs().map((z) => z - stop.group.position.z);
    // kuyruğun başındakiler önce biner (kapılar arası dönüşümlü); kuyruksuzlar (eski düzen) sona
    const order = stop.waiting.filter((w) => !w.walk && !w.left && !w.seat).sort((a, b) => (a.q ? a.q.rank : 99) - (b.q ? b.q.rank : 99));
    for (const w of order) {
      if (n >= max) {
        w.left = true; // trene sığmadı: peronda kalır
        continue;
      }
      let dz = w.fig.position.z;
      let queueU = null;
      if (w.q && doors[w.q.door] !== undefined) {
        dz = doors[w.q.door];
        queueU = dz + stop.group.position.z + this._lastTrainD; // kuyruğun kapısı (tren uzayında u): iç mekân aynı kapıyı kullanır
      } else {
        let best = Infinity;
        for (const z of doors) if (Math.abs(z - w.fig.position.z) < best) {
          best = Math.abs(z - w.fig.position.z);
          dz = z;
        }
      }
      const delay = (w.q ? w.q.rank * 0.5 + w.q.door * 0.05 : n * 0.35) + (w.wasSeat ? 1.3 : 0); // kalkış (≈1 sn) bitmeden yürümeye başlamaz
      if (w.idle) {
        w.idle = null; // yarım kalan idle duruşu sıfırlanır
        w.fig.children[0].rotation.set(0, 0, 0);
      }
      w.walk = { phase: 0, edgeX: w.side * (STOP.platformX + 0.35), doorZ: dz, queueU, t: 0, delay, entered: false, side: w.side, variant: w.variant, lookId: w.lookId, biome: w.biome };
      n++;
    }
    return n;
  }

  /** Henüz bir iç NPC ile eşleşmemiş, trene binmekte olan yolcular */
  claimBoarders(stop) {
    const out = [];
    for (const w of stop.waiting) {
      if (w.walk && !w.walk.assigned) {
        w.walk.assigned = true;
        out.push(w.walk);
      }
    }
    return out;
  }

  /** Bekleyen (henüz binmemiş) yolcu sayısı */
  waitingCount(stop) {
    return stop.waiting.filter((w) => !w.walk).length;
  }

  /** Şu an kapıdan binmekte/inmekte olan yolcuların dünya Z koordinatları */
  activeDoorZs() {
    const out = [];
    for (const s of this.stops) {
      if (s.state !== 'stopped') continue;
      const sz = s.group.position.z;
      for (const w of s.waiting) {
        if (!w.walk || !w.fig.visible || w.walk.delay > 0) continue;
        if (w.walk.phase === 2 || (w.walk.phase === 1 && Math.abs(w.walk.doorZ - w.fig.position.z) < 1.2)) {
          out.push(sz + w.walk.doorZ);
        }
      }
      for (const w of s.walkers) {
        if (w.fig.visible && w.t < 0.8 && !w.adopt) out.push(sz + w.fig.position.z);
      }
    }
    return out;
  }

  /** İnen yolcu en yakın kapıdan perona çıkar, uzaklaşırken el sallar. worldZ: yolcunun dünya z'si */
  addLeaver(stop, side, worldZ, variant = 'normal') {
    const { holder: fig } = this._figure(variant);
    let lz = worldZ - stop.group.position.z;
    let best = Infinity;
    for (const z of this.doorZs()) {
      const l = z - stop.group.position.z;
      if (Math.abs(l - lz) < best) {
        best = Math.abs(l - lz);
        lz = l;
      }
    }
    lz = Math.max(-STOP.length / 2 + 2, Math.min(STOP.length / 2 - 2, lz)); // peron içinde
    fig.position.set(side * (STOP.platformX + 0.4), 0.9, lz);
    fig.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2; // raydan uzağa
    stop.group.add(fig);
    stop.walkers.push({ fig, side, t: 0, adopt: { phase: 0 } });
  }

  /**
   * İnen yolcu aynı figürle perona geçer: yan kapıdan peron kenarına iner, durmadan, dönmeden peron boyunca uzaklaşır; uzakta yumuşakça kaybolur.
   * `fig` dünya konumu korunarak `stop.group` içine alınmış olmalıdır.
   */
  adoptLeaver(stop, fig, body, side, lock = null) {
    // attach() vagonun hafif yatışından dolayı dönüşü (π, π−θ, π) gibi çözebilir: rotation.y o zaman ters yön olur
    // (figür geri geri yürür). Yalnız yatay yönü (yaw) bırak.
    const e = new THREE.Euler().setFromQuaternion(fig.quaternion, 'YXZ');
    fig.rotation.set(0, e.y, 0);
    stop.walkers.push({ fig, body, side, t: 0, adopt: { phase: 0, t: 0 }, lock }); // lock: kapı kilidi, inen kapıdan uzaklaşınca bırakılır
  }

  _animate(s, dt) {
    if (s.floaters) {
      s.floatT += dt;
      for (const f of s.floaters) {
        f.m.position.y = f.y + Math.sin(s.floatT * f.sp + f.ph) * f.amp;
        f.m.rotation.y += f.rs * dt;
      }
    }
    if (s.d - this._lastTrainD < 300) this._planQueue(s);
    const hold = this.alighting(s);
    const bands = hold ? this.doorZs().map((z) => z - s.group.position.z) : null; // inenlerin koridorları (kapı ekseni)
    for (const w of s.waiting) {
      w.phase += dt;
      w.fig.userData.updateWalk?.(dt);
      if (w.sitB > 0 || w.seat) this._sitStep(w, dt);
      if (w.walk) {
        const wk = w.walk;
        if ((wk.delay -= dt) > 0 || wk.entered) continue;
        const f = w.fig.position;
        wk.prog ??= new Progress();
        if (wk.prog.step(dt, f.x, f.z, !!wk.waitFlag)) {
          if (wk.prog.age >= wk.prog.hard) {
            this._forceBoard(w); // son çare (≈60 sn): kapıya varmış sayılır
            continue;
          }
          // takıldı: ışınlanmaz; kısa süre önündekilerin yanından/içinden geçerek yürümeye devam eder
          wk.prog.stall = 0;
          wk.ghostT = Math.max(wk.ghostT || 0, 2.5);
        }
        wk.waitFlag = false;
        if (wk.entryU != null) wk.doorZ = -this._lastTrainD + wk.entryU - s.group.position.z;
        const step = 1.3 * dt;
        wk.rem = this._approachRem(w); // öncelik, hareketten ÖNCEKİ konuma göre (sıra sonradan hareket edenin lehine bozulmasın)
        const px = f.x;
        const pz = f.z;
        let idle = false;
        f.y = 0.9 + Math.abs(Math.sin(w.phase * 9)) * 0.04;
        if (wk.phase === 0) {
          // peron kenarına
          const off = turnToward(w.fig, w.side > 0 ? -Math.PI / 2 : Math.PI / 2, dt);
          f.x += Math.sign(wk.edgeX - f.x) * Math.min(Math.abs(wk.edgeX - f.x), step * turnGait(off));
          if (Math.abs(wk.edgeX - f.x) < 0.02) wk.phase = 1;
        } else if (wk.phase === 1) {
          // kenar boyunca en yakın vagon kapısına. Kapının ~1 m önüne gelince kapı kilidini ister (tek tek girilir):
          // kilit başkasındaysa ya da kapıdan inen biri eşikteyse burada sırada bekler
          const d = wk.doorZ - f.z;
          const off = turnToward(w.fig, d > 0 ? 0 : Math.PI, dt);
          const near = Math.abs(d) <= Q.queueGap + step;
          const have = wk.entryU == null || (near && !hold && this.locks.tryAcquire(DoorLocks.key(wk.entryU), wk, 'board', w.side)); // iniş sürerken (içeride inecek ya da eşikte inen varken) kapıya girilmez; karşı kaldırımda önce sol peron biner
          wk.doorIdle = false;
          if (near && !have) {
            idle = true;
            wk.doorIdle = true;
            // kapı önünde duruyorsa sıra yerine geri çekilir (kapıdan inenin yolunu kapatmasın)
            if (Math.abs(d) < Q.queueGap) {
              wk.qdir ??= f.z >= wk.doorZ ? 1 : -1;
              f.z += wk.qdir * Math.min(step, Q.queueGap - Math.abs(d));
            }
          } else f.z += Math.sign(d) * Math.min(Math.abs(d), step * turnGait(off));
          if (!idle && Math.abs(d) < 0.03) wk.phase = 2;
        } else {
          // kapıdan trene adım atar ve körük camlı kapısından içeri girer
          turnToward(w.fig, w.side > 0 ? -Math.PI / 2 : Math.PI / 2, dt);
          f.x -= w.side * (1.5 * dt);
          f.z += Math.sign(wk.doorZ - f.z) * Math.min(Math.abs(wk.doorZ - f.z), step);
          f.y = 0.9 + Math.min(0.15, (wk.t += dt) * 0.25) + Math.abs(Math.sin(w.phase * 9)) * 0.04; // basamak → vagon zemini
          // basamağa çıkınca kapı sıradakine açılır: arkadaki ≈1 m geriden akar (kapıda duraksama yok)
          if (Math.abs(f.x) < Math.abs(wk.edgeX) - 1.0 && !this.interiorAlighting?.() && !(this.locks.queues.get(DoorLocks.key(wk.entryU)) || []).some((x) => x.prio === 0)) this.locks.releaseOwner(wk, { keepCross: true }); // körükten çıkana dek geçişte: karşı taraf beklemeye devam eder
          if (Math.abs(f.x) <= 0.45) {
            wk.enteredX = f.x;
            w.fig.visible = false;
            wk.entered = true;
          }
        }
        // sıra: yolun önünde biri varsa (kapıdakiler, inenler, öndeki yolcu) adım geri alınır, yerinde bekler
        if (wk.phase < 2 && !wk.entered) {
          const dx = f.x - px;
          const dz = f.z - pz;
          let blocked = false;
          let leaverAhead = null;
          let blocker = null;
          if (dx || dz) {
            const ghosting = (wk.ghostT = (wk.ghostT || 0) - dt) > 0;
            const pghost = (wk.pgT = (wk.pgT || 0) - dt) > 0; // oyuncu ≈1,5 sn yolda durursa kısa süre yanından/içinden geçilir (donma olmaz)
            let others = this._platformOthers(s, w);
            if (pghost) others = others.filter((o) => o.w !== PLAYER_W);
            if (ghosting) others = others.filter((o) => o.w === PLAYER_W);
            // deterministik öncelik: kapıya kalan yolu kısa olan (sonra sıra no) her zaman ilerler; yalnızca daha öncelikli biri ≈0,6 m önündeyse beklenir
            const b = this._approachBlocker(s, w, dx, dz, others, wk.phase === 1 && wk.doorIdle && Math.sign(dz) !== Math.sign(wk.doorZ - f.z)); // geri çekilirken arkadaki herkes (öncelik gözetmeden) engeldir
            if (b) {
              blocked = true;
              blocker = b;
              if (b.w === PLAYER_W) {
                if ((wk.pT = (wk.pT || 0) + dt) > 1.5) {
                  wk.pgT = 1.5;
                  wk.pT = 0;
                }
              } else wk.pT = 0;
              if (!b.w) leaverAhead = b; // inen biri (iç yürüyen değil, perondaki): yolundan çekilmek gerekir
              const ow = b.w?.walk;
              const mine = wk.entryU != null && this.locks.holder(DoorLocks.key(wk.entryU)) === wk; // kapı kilidi bende: yol hakkı benim
              // kapıda sırada bekleyenin ya da inenin arkasında beklemek kilitlenme değil: yalnızca gerçek tıkanma zamanlayıcıyı işletir
              wk.waitT = !mine && (ow?.doorIdle || !b.w) ? 0 : (wk.waitT || 0) + dt; // inen de sonlu sürede uzaklaşır
              if (!b.w?.player && wk.waitT > (mine ? 2 : Q.ghostAfter)) {
                wk.ghostT = Q.ghostFor; // son çare: kısa süre içinden geçilir (kalıcı tıkanma olmasın)
                wk.waitT = 0;
              }
            }
          } else if (idle) blocked = true;
          // meşru bekleme: yalnızca gerçekten kapı kilidi/sırası dolu (kapıda sırada) ya da önündeki kapıda sırada bekliyorsa; yürüyen birini beklemek (ya da kapı boşken beklemek) bekçiyi durdurmaz
          if (blocked || idle) wk.waitFlag = !(wk.entryU != null && this.locks.holder(DoorLocks.key(wk.entryU)) === wk) && ((idle && this._lockBusy(wk)) || !!blocker?.w?.walk?.doorIdle || !!blocker?.w?.walk?.waitFlag); // kapıda sırada bekleyenin (ya da onu bekleyenin) arkasında beklemek de meşru: öncelik toplam sıralı olduğu için zincir döngüsüz biter
          if (blocked) {
            f.x = px;
            f.z = pz;
            f.y = 0.9; // beklerken yürüme salınımı yok
            if (leaverAhead) f.z += (f.z >= leaverAhead.u ? 1 : -1) * step; // inenin şeridinden yana çekilir (inen kimseyi beklemez)
          } else wk.waitT = 0;
        }
      } else {
        if (w.q) this._queueStep(w, dt, bands);
        w.fig.children[0].rotation.z = Math.sin(w.phase * 1.4) * 0.04;
        // kaçırılan durakta yolcular boynunu büker
        const gone = s.state === 'missed' || s.state === 'gone';
        if (gone) w.fig.children[0].rotation.x = 0.25;
        if (w.fig.visible && !w.walk) tickIdle((w.idle ??= newIdle()), w.fig.children[0], dt, w.fig.position.x, w.fig.position.z, !!w.seat, gone ? 0.25 : 0); // saatine bakma, bakınma, ağırlık verme...
      }
    }
    for (const w of s.walkers) {
      if (!w.fig.visible) continue;
      (w.body || w.fig.children[0])?.userData?.updateWalk?.(dt); // inen: bacaklar yürürken sallanır (binenlerle aynı yürüyüş)
      this._animateAdopted(w, dt, s);
    }
    s.walkers = s.walkers.filter((w) => w.fig.visible || w.fig.parent);
  }

  /** Kapı kilidi başkasında ya da sırada önümde biri var mı? (sıra karşı kaldırımdaysa da meşru bekleme) */
  _lockBusy(wk) {
    if (wk.entryU == null) return false;
    const key = DoorLocks.key(wk.entryU);
    const turn = this.locks.turnOf(key);
    if (turn && wk.side && turn !== Math.sign(wk.side)) return true;
    const h = this.locks.holder(key);
    if (h && h !== wk) return true;
    const q = this.locks.queueOf(key);
    return q.length > 0 && q[0] !== wk;
  }

  /** Kapıya yaklaşma önceliği anahtarı: küçük olan önce (kapıdan adım atan en önde; sonra kalan yola göre) */
  _approachRem(w) {
    const wk = w.walk;
    if (wk.phase >= 2) return -100;
    const f = w.fig.position;
    const rem = Math.abs((wk.doorZ ?? f.z) - f.z) + (wk.phase === 0 ? Math.abs((wk.edgeX ?? f.x) - f.x) : 0);
    return Math.round(rem * 100);
  }

  /**
   * Yaklaşan yolcunun yolundaki (≈0,6 m ileride ya da iç içe) ÖNCELİKLİ en yakın kişi. Öncelik toplam sıralıdır
   * (kalan yol, sonra sıra no): kimse kendinden önceliksiz birini beklemez, karşılıklı bekleme olamaz.
   */
  _approachBlocker(s, w, dx, dz, others, retreat = false) {
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) return null;
    const f = w.fig.position;
    const my = w.walk.rem ?? this._approachRem(w);
    const idx = s.waiting.indexOf(w);
    const ux = dx / len;
    const uz = dz / len;
    let best = null;
    let bd = Infinity;
    for (const o of others) {
      const rx = o.v - f.x;
      const rz = o.u - f.z;
      const dist = Math.hypot(rx, rz);
      if ((!retreat || dist < 0.3) && o.w && o.w !== PLAYER_W && !(o.rem < my || (o.rem === my && o.rank < idx))) continue; // önceliksiz: ben ilerlerim, o beklesin (geri çekilirken yalnız iç içe olanlar öncelikle çözülür)
      const along = rx * ux + rz * uz;
      const lat = Math.abs(rx * uz - rz * ux);
      if (dist < 0.3 || (along > 0 && along < 0.6 && lat < Q.body)) {
        if (dist < bd) {
          bd = dist;
          best = o;
        }
      }
    }
    return best;
  }

  /** Perondaki yürüyen yolcunun yolunu kesebilecek diğer figürler (bekleyenler, inenler); u = z, v = x */
  _platformOthers(s, self) {
    const out = [];
    for (const o of s.waiting) {
      if (o === self || !o.fig.visible || !o.walk || o.walk.delay > 0) continue; // yerinde duranlar peron kenarından uzakta
      out.push({ u: o.fig.position.z, v: o.fig.position.x, rank: s.waiting.indexOf(o), rem: this._approachRem(o), w: o });
    }
    for (const o of s.walkers) if (o.fig.visible) out.push({ u: o.fig.position.z, v: o.fig.position.x, w: null });
    if (s.player) out.push({ u: s.player.z, v: s.player.x, w: PLAYER_W });
    return out;
  }

  /** Yolcu yumuşakça kaybolmaya başlar (≈0,5 sn küçülür); kapı kilidi hemen bırakılır */
  _startFade(w) {
    w.adopt.fade ??= 0;
    if (w.lock) {
      this.locks.releaseOwner(w.lock);
      w.lock = null;
    }
  }

  /**
   * İnen yolcu (yalın durum makinesi; figür hep baktığı yöne yürür, asla geri geri gitmez):
   *  0 iniş: yüzü raydan dışa dönük, eşikten kaldırıma iner (kilit kaldırıma varınca bırakılır)
   *  1 dönüş + yürüyüş: sağa ya da sola döner, kaldırım boyunca birkaç metre yürür
   *  2 sonra peron sakini olur (banka oturur / dolaşır / raylara dönüp bekler); sakin sistemi yoksa raylara dönüp bekler.
   * Tren duraktayken kaybolmaz; kalkınca hâlâ yürüyenler yumuşakça kaybolur.
   */
  _animateAdopted(w, dt, s = null) {
    const a = w.adopt;
    const f = w.fig.position;
    const fig = w.fig;
    w.body ??= fig.children[0];
    w.t += dt;
    a.px ??= f.x;
    a.pz ??= f.z;
    if (w.lock) {
      w.prog ??= new Progress({ hard: 40 });
      if (w.prog.step(dt, f.x, f.z, false)) {
        this.locks.releaseOwner(w.lock); // bekçi: kapı serbest (figür kaybolmaz)
        w.lock = null;
      }
    }
    if (a.fade === undefined && s && s.state !== 'stopped') {
      a.goneT = (a.goneT || 0) + dt;
      if (a.goneT > 1.5) this._startFade(w);
    }
    const out = w.side > 0 ? Math.PI / 2 : -Math.PI / 2; // raydan dışa
    const curb = STOP.platformX + 1.1; // kaldırımda yürüyüş hattı
    const half = STOP.length / 2 - 3;
    let goal = null; // hedef nokta (durak yerel); yoksa durur
    if (a.phase === 0) {
      goal = { x: w.side * (curb + 0.6), z: f.z };
      if (w.side * f.x >= curb - 0.05) {
        a.phase = 1;
        a.dirZ = Math.abs(f.z) > half - 4 ? -Math.sign(f.z) : Math.random() < 0.5 ? -1 : 1; // sağa ya da sola
        a.goalZ = Math.max(-half, Math.min(half, f.z + a.dirZ * (4 + Math.random() * 8)));
        if (onPad(STOP.platformX, w.side * curb, a.goalZ, JUMP.keep + 0.2)) a.goalZ = JUMP.z + a.dirZ * (JUMP.r + JUMP.keep + 0.9); // zıplatıcının üstünde durmaz
      }
    } else if (a.phase === 1) {
      goal = { x: w.side * curb, z: a.goalZ };
      if (Math.abs(f.z - a.goalZ) < 0.3) a.phase = 2;
    }
    if (a.phase === 2 && a.fade === undefined) {
      if (s?.locals && s.state === 'stopped' && w.body && w.body.parent === fig) {
        // peron sakini olur: aynı figür, dünya konumu/yönü korunur
        f.y = PLATFORM_H;
        fig.updateMatrixWorld(true);
        s.group.attach(w.body);
        w.body.rotation.set(0, new THREE.Euler().setFromQuaternion(w.body.quaternion, 'YXZ').y, 0); // yalnız yaw
        w.body.userData.setPose?.('stand');
        if (w.lock) this.locks.releaseOwner(w.lock);
        w.lock = null;
        s.group.remove(fig);
        fig.visible = false;
        const r = Math.random();
        s.locals.adopt(w.body, r < 0.35 ? 'sit' : r < 0.7 ? 'wander' : 'rails');
        return;
      }
      turnToward(fig, -out, dt); // sakin sistemi yok: raylara dönüp bekler
      f.y = PLATFORM_H;
    }
    if (goal) {
      // önündeki oyuncu / figürlerden kaçınma: hedefi yana kaydırır (geri itme yok)
      let side = 0;
      const fx = Math.sin(fig.rotation.y);
      const fz = Math.cos(fig.rotation.y);
      const avoid = (ox, oz) => {
        const dx = ox - f.x;
        const dz = oz - f.z;
        const ahead = dx * fx + dz * fz;
        const lat = dx * fz - dz * fx;
        if (ahead > 0 && ahead < 1.2 && Math.abs(lat) < 0.6) side += lat >= 0 ? -1 : 1;
      };
      if (s?.player) avoid(s.player.x, s.player.z);
      if (s) {
        for (const o of s.waiting) if (o.fig.visible && o.walk && o.walk.delay <= 0) avoid(o.fig.position.x, o.fig.position.z);
        for (const o of s.walkers) if (o !== w && o.fig.visible) avoid(o.fig.position.x, o.fig.position.z);
      }
      let gx = goal.x;
      let gz = goal.z;
      if (side && !(a.dodgeT > 0) && w.side * f.x > STOP.platformX - 0.2) { // eşikteyken düz iner (kapı ağzında yan yana kaymaz)
        a.dodge = Math.sign(side); // yön seçimi bir süre korunur (titreşmez)
        a.dodgeT = 0.9;
      }
      if (a.dodgeT > 0) {
        a.dodgeT -= dt;
        // engelin yanından geçer: hedef yürüyüş yönüne dik kayar
        gx = f.x + fx * 1.0 + a.dodge * fz * 0.9;
        gz = f.z + fz * 1.0 - a.dodge * fx * 0.9;
        if (a.phase === 0 || w.side * gx < curb - 0.4) gx = w.side * Math.max(w.side * gx, w.side * f.x + 0.3); // trene doğru kaçmaz
      }
      const straight = a.phase === 0 && !(a.dodgeT > 0); // eşikten kaldırıma: düz dışarı
      const head = straight ? out : Math.hypot(gx - f.x, gz - f.z) > 0.05 ? Math.atan2(gx - f.x, gz - f.z) : fig.rotation.y;
      const off = turnToward(fig, head, dt, 5);
      const v = 1.25 * Math.max(0, Math.cos(Math.min(off, Math.PI / 2))); // dönerken yavaşlar, hiç geri gitmez
      if (straight) {
        if (off < 0.6) f.x += w.side * 1.3 * dt;
      } else {
        f.x += Math.sin(fig.rotation.y) * v * dt;
        f.z += Math.cos(fig.rotation.y) * v * dt;
      }
      const k = Math.min(1, Math.max(0, (w.side * f.x - 0.5) / 0.6));
      const yBase = PLATFORM_H + 0.15 * (1 - k); // eşikten kaldırıma iner
      f.y = yBase + (v > 0.2 || straight ? Math.abs(Math.sin(w.t * 9)) * 0.05 : 0);
      const sx = w.side * f.x; // peron içinde kalsın
      if (sx > STOP.platformX + 3.6) f.x = w.side * (STOP.platformX + 3.6);
      if (a.phase > 0 && sx < STOP.platformX + 0.35) f.x = w.side * (STOP.platformX + 0.35);
    }
    w.body.rotation.z = goal ? Math.sin(w.t * 6) * 0.03 : 0;
    const mv = Math.hypot(f.x - a.px, f.z - a.pz);
    a.walked = (a.walked || 0) + mv;
    a.travel = (a.travel || 0) + mv;
    a.px = f.x;
    a.pz = f.z;
    if (a.fade !== undefined) {
      a.fade += dt;
      const k = Math.max(0.001, 1 - a.fade / 0.5);
      fig.scale.setScalar(k);
      if (a.fade >= 0.5) fig.visible = false;
    }
    // kapı kilidi: inen kaldırıma varıp kapı hattından çekilince bırakılır, sıradaki ancak o zaman biner
    if (w.lock && (a.phase >= 1 || a.travel > 3 || !fig.visible)) {
      this.locks.releaseOwner(w.lock);
      w.lock = null;
    }
  }

  _dispose(s) {
    this.scene.remove(s.group);
    s.group.traverse((o) => {
      if (o.isMesh && o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      if (o.isInstancedMesh) o.dispose();
      if (o.isMesh && o.userData.own) {
        o.material.map?.dispose();
        o.material.dispose();
      }
      if (o.isSprite) {
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
  }
}
