// RÜYA DURAKLARI — yol boyunca fiziksel peronlar.
// Tren kendiliğinden durmaz: oyuncu kabindeki DURAK ŞALTERİNİ frenleme noktasından önce çekmelidir.
// Şalter çekilmezse frenleme noktası geçilince durak kaçar. Durunca yolcular iner/biner, satıcı gelir.
import * as THREE from 'three';
import { kit } from '../biomes/kit.js';
import { buildPassengerFigure } from './PassengerManager.js';
import { CAR_TYPES, CAR, MAX_PASSENGER_CARS } from '../interior/TrainLayout.js';

const { part, PRIM } = kit;

/** Trenin alabileceği en uzun hâli (kabin + kazan + tüm yolcu vagonları + gözlem + koleksiyon + körükler) */
export function maxTrainLength() {
  const lens = [CAR_TYPES.cab.len, CAR_TYPES.boiler.len, ...Array(MAX_PASSENGER_CARS).fill(CAR_TYPES.passenger.len), CAR_TYPES.observation.len, CAR_TYPES.collection.len];
  return lens.reduce((a, b) => a + b, 0) + (lens.length - 1) * CAR.gap;
}
/** Peron boyu: en uzun tren + 16 m, 8 m'lik kanopi aralığına yuvarlanmış */
export const PLATFORM_LEN = Math.max(64, Math.ceil((maxTrainLength() + 16) / 8) * 8);

export const STOP = {
  firstAt: 1200, // durak planı başlangıcı (yolculuk zaten bir durakta başlar; bkz. Game._startAtStop)
  gapMin: 1100, // duraklar arası
  gapMax: 1500,
  announce: 520, // bu mesafede duyurulur (m)
  decel: 0.9, // şalterle fren ivmesi (m/s²)
  margin: 10, // frenleme noktasına ek pay (m)
  boardTime: 6, // yolcuların inip binmesi için en az bekleme (sn); kalkış şalter kaldırılınca
  departWindow: 25, // yolcular bindikten sonra 'kalkış saati': bu süre içinde kalkmak zamanında sayılır
  overstayNote: 60, // kalkış saatinden bu kadar sonra deftere 'fazla beklendi' notu
  zoneBefore: PLATFORM_LEN + 30, // engelsiz/makassız bölge: peron boyunca ve öncesinde
  zoneAfter: 160, // durak noktasından sonra (kalkıştan sonra kaçılamayacak engel olmasın)
  platformX: 2.15, // peron kenarı trenin şerit ekseninden (yolcu vagonu dış yarı genişliği 1,75 + 0,4 boşluk)
  length: PLATFORM_LEN, // peron boyu: en uzun tren sığar
};

export const STOP_NAMES = ['Lale Bahçesi', 'Ay Işığı', 'Pamuk Tepe', 'Fener Koyu', 'Mavi Çarşı', 'Kristal Köprü', 'Yıldız Pazarı', 'Sisli Liman', 'Kuş Tüyü', 'Gül Kurusu', 'Bal Peteği', 'Gümüş Su'];

/** Durak hediyeleri: bazı duraklarda görevli trene bir hediye sandığı bırakır (eski ödül istasyonunun yerine) */
export const STOP_GIFTS = {
  heal: { name: 'Tamir Takımı', icon: '❤', desc: '1 can yenilenir' },
  shield: { name: 'Koruyucu Muska', icon: '⬢', desc: 'Bir çarpışmaya karşı kalkan' },
  prisms: { name: 'Prizma Kesesi', icon: '◆', desc: '3 prizma' },
  coal: { name: 'Kömür Sandığı', icon: '♨', desc: 'Kazan tam dolar' },
  focus: { name: 'Rüya Tozu', icon: '✦', desc: 'Rüya Odağı dolar' },
};
const GIFT_CHANCE = 0.45;
function pickGift() {
  if (Math.random() > GIFT_CHANCE) return null;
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
    this.doorZs = () => []; // Game bağlar: vagon kapılarının (körüklerin) dünya z'leri
    this._shared = null;
    this.reset();
  }

  reset() {
    for (const s of this.stops) this._dispose(s);
    this.stops = [];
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
      this.nextD += STOP.gapMin + Math.random() * (STOP.gapMax - STOP.gapMin);
    }
    return created;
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
    return s.state === 'stopped' && s.dwell >= STOP.boardTime;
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
    const W = 4.2; // peron genişliği
    const parts = [];
    for (const s of [-1, 1]) {
      const cx = s * (px + W / 2);
      // peron gövdesi ve sarı emniyet çizgisi
      parts.push(part(PRIM.box, 0xd8cfc0, { p: [cx, 0.45, 0], s: [W, 0.9, L] }));
      parts.push(part(PRIM.box, 0xf2c94c, { p: [s * (px + 0.25), 0.905, 0], s: [0.22, 0.01, L] }));
      parts.push(part(PRIM.box, 0xb8ad9c, { p: [s * (px + 0.02), 0.85, 0], s: [0.06, 0.12, L] }));
      // kanopi: direkler + çatı
      for (let z = -L / 2 + 4; z <= L / 2 - 8; z += 8) {
        parts.push(part(PRIM.cyl, 0x5a4a6a, { p: [s * (px + W - 0.7), 2.9, z], s: [0.22, 4, 0.22] }));
        // bank
        parts.push(part(PRIM.box, 0x8a5a3a, { p: [s * (px + W - 1.2), 1.35, z + 4], s: [0.5, 0.08, 1.8] }));
        parts.push(part(PRIM.box, 0x8a5a3a, { p: [s * (px + W - 0.98), 1.65, z + 4], s: [0.06, 0.5, 1.8] }));
        // fener direği
        parts.push(part(PRIM.cyl, 0x2a2630, { p: [s * (px + 0.9), 2.2, z + 4], s: [0.08, 2.6, 0.08] }));
      }
      parts.push(part(PRIM.box, 0x7a4a8a, { p: [s * (px + W / 2 - 0.2), 4.95, 0], r: [0, 0, s * 0.12], s: [W + 0.9, 0.16, L] }));
      parts.push(part(PRIM.box, 0xf0e2c4, { p: [s * (px - 0.25), 4.75, 0], s: [0.12, 0.35, L] }));
      // arka duvar / korkuluk
      parts.push(part(PRIM.box, 0xb08aa8, { p: [s * (px + W - 0.05), 1.45, 0], s: [0.1, 1.1, L] }));
    }
    const lampGeo = kit.merge([part(PRIM.sphere, 0xffffff, { s: 0.36 })]);
    this._shared = { body: kit.merge(parts), lampGeo };
    this._shared.body.userData.shared = true;
    return this._shared;
  }

  _signTexture(name) {
    return kit.textTexture(`${name} Durağı`, { w: 1024, h: 160, font: 'bold 84px Cinzel, serif', color: '#2a1c14', bg: '#f4e6c4' });
  }

  _create(d, name) {
    const no = this.made++;
    if (this.headless) {
      const stop = { no, d, name, group: new THREE.Group(), state: 'ahead', announced: false, dwell: 0, waiting: [], walkers: [], gift: pickGift() };
      this.stops.push(stop);
      return stop;
    }
    const sh = this._sharedGeo();
    const g = new THREE.Group();
    // durak noktası = trenin önünün duracağı yer; vagonlar onun arkasında (+z) uzanır
    g.position.set(0, 0, -d + STOP.length / 2 - 6);
    g.add(new THREE.Mesh(sh.body, kit.std()));
    const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd890).multiplyScalar(2) });
    for (const s of [-1, 1]) {
      for (let z = -STOP.length / 2 + 8; z <= STOP.length / 2 - 4; z += 8) {
        const l = new THREE.Mesh(sh.lampGeo, lampMat);
        l.position.set(s * (STOP.platformX + 0.9), 3.55, z);
        g.add(l);
      }
      // istasyon tabelaları (iki yüzlü)
      for (const z of [-STOP.length / 2 + 14, 0, STOP.length / 2 - 14]) {
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.66), new THREE.MeshBasicMaterial({ map: this._signTexture(name), side: THREE.DoubleSide }));
        sign.position.set(s * (STOP.platformX + 1.4), 3.9, z);
        sign.rotation.y = Math.PI / 2;
        g.add(sign);
      }
    }
    this.scene.add(g);
    const stop = { no, d, name, group: g, state: 'ahead', announced: false, dwell: 0, waiting: [], walkers: [], gift: pickGift() };
    // bekleyen yolcular: iki perona dağılmış
    const n = 2 + Math.floor(Math.random() * 3);
    // tren önü yerelde -L/2+6'da; yolcu vagonları kabin+kazandan sonra başlar, trenin o anki boyu kadar uzanır
    const front = -STOP.length / 2 + 6;
    const span = Math.max(10, Math.min(STOP.length - 24, this.trainLen() - 18));
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const fig = this._figure(Math.random() < 0.25 ? 'vip' : 'normal');
      const lz = front + 16 + Math.random() * span; // yerel z: vagon hizaları
      fig.position.set(side * (STOP.platformX + 1.4 + Math.random() * 1.2), 0.9, lz);
      fig.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; // raya dönük
      g.add(fig);
      stop.waiting.push({ fig, side, phase: Math.random() * 6 });
    }
    this.stops.push(stop);
    return stop;
  }

  _figure(variant) {
    const { obj } = buildPassengerFigure(variant);
    const holder = new THREE.Group();
    obj.position.y = -0.38;
    holder.add(obj);
    return holder;
  }

  /** Durakta bekleyenlerden en fazla `max` kişi trene doğru yürür; binenlerin sayısını döndürür. Yer yoksa kalanlar peronda bekler. */
  boardWaiting(stop, max = Infinity) {
    let n = 0;
    for (const w of stop.waiting) {
      if (w.walk || w.left) continue;
      if (n >= max) {
        w.left = true; // trene sığmadı: peronda kalır
        continue;
      }
      const doors = this.doorZs().map((z) => z - stop.group.position.z);
      let dz = w.fig.position.z;
      let best = Infinity;
      for (const z of doors) if (Math.abs(z - w.fig.position.z) < best) {
        best = Math.abs(z - w.fig.position.z);
        dz = z;
      }
      w.walk = { phase: 0, edgeX: w.side * (STOP.platformX + 0.35), doorZ: dz, t: 0, delay: n * 0.35 };
      n++;
    }
    return n;
  }

  /** Bekleyen (henüz binmemiş) yolcu sayısı */
  waitingCount(stop) {
    return stop.waiting.filter((w) => !w.walk).length;
  }

  /** İnen yolcu en yakın kapıdan perona çıkar, uzaklaşırken el sallar. worldZ: yolcunun dünya z'si */
  addLeaver(stop, side, worldZ, variant = 'normal') {
    const fig = this._figure(variant);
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
    stop.walkers.push({ fig, side, t: 0 });
  }

  _animate(s, dt) {
    for (const w of s.waiting) {
      w.phase += dt;
      if (w.walk) {
        const wk = w.walk;
        if ((wk.delay -= dt) > 0) continue;
        const f = w.fig.position;
        const step = 1.3 * dt;
        f.y = 0.9 + Math.abs(Math.sin(w.phase * 9)) * 0.05;
        if (wk.phase === 0) {
          // peron kenarına
          f.x += Math.sign(wk.edgeX - f.x) * Math.min(Math.abs(wk.edgeX - f.x), step);
          w.fig.rotation.y = w.side > 0 ? -Math.PI / 2 : Math.PI / 2;
          if (Math.abs(wk.edgeX - f.x) < 0.02) wk.phase = 1;
        } else if (wk.phase === 1) {
          // kenar boyunca en yakın vagon kapısına
          const d = wk.doorZ - f.z;
          w.fig.rotation.y = d > 0 ? 0 : Math.PI;
          f.z += Math.sign(d) * Math.min(Math.abs(d), step);
          if (Math.abs(d) < 0.03) wk.phase = 2;
        } else {
          // kapıdan trene adım atar ve içeri girer
          w.fig.rotation.y = w.side > 0 ? -Math.PI / 2 : Math.PI / 2;
          f.x -= w.side * step;
          f.y = 0.9 + Math.min(0.15, (wk.t += dt) * 0.4); // basamak
          if (Math.abs(f.x) < STOP.platformX - 0.1) w.fig.visible = false;
        }
      } else {
        w.fig.children[0].rotation.z = Math.sin(w.phase * 1.4) * 0.04;
        // kaçırılan durakta yolcular boynunu büker
        if (s.state === 'missed' || s.state === 'gone') w.fig.children[0].rotation.x = 0.25;
      }
    }
    for (const w of s.walkers) {
      w.t += dt;
      w.fig.position.x += w.side * dt * 0.9;
      w.fig.position.y = 0.9 + Math.abs(Math.sin(w.t * 9)) * 0.05;
      w.fig.children[0].rotation.z = Math.sin(w.t * 6) * 0.15; // el sallar gibi
      if (w.t > 3.2) w.fig.visible = false;
    }
  }

  _dispose(s) {
    this.scene.remove(s.group);
    s.group.traverse((o) => {
      if (o.isMesh && o.geometry && !o.geometry.userData.shared && o.geometry !== this._shared?.lampGeo) o.geometry.dispose();
    });
  }
}
