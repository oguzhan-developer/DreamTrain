// Tren iç düzeni — saf mantık (Three.js bağımsız).
// "Tren koordinatı": u = trenin önünden geriye doğru metre, v = yanal (sağ +).
// Vagonlar arasında kapılı körük geçitleri vardır. Yürünebilir alan = vagon içleri ∪ körük koridorları − engeller.

export const CAR_TYPES = {
  cab: { len: 6, name: 'Makinist Kabini' },
  boiler: { len: 7, name: 'Kazan Dairesi' },
  passenger: { len: 10, name: 'Yolcu Vagonu', hw: 1.6 }, // daha geniş: rahat orta koridor
  observation: { len: 9, name: 'Gözlem Vagonu' },
  collection: { len: 8, name: 'Koleksiyon Vagonu' },
};

export const CAR = {
  halfWidth: 1.3, // iç yarı genişlik
  outerHalf: 1.45,
  height: 3.2, // tavan yüksekliği (daha ferah iç mekân)
  winSill: 0.85, // pencere alt kenarı (zeminden)
  winTop: 2.35, // pencere üst kenarı
  winW: 1.6, // varsayılan pencere genişliği
  floorY: 1.05, // ray üstünden zemin yüksekliği
  gap: 1.3, // körük
  doorHalf: 0.55,
  wall: 0.12,
};

export const MAX_PASSENGER_CARS = 5;

export class TrainLayout {
  constructor(passengerCars = 2, opts = {}) {
    this.cars = [];
    this.uid = 1;
    this.build(passengerCars, opts);
  }

  /** Kabin + kazan her zaman vardır; diğer vagonlar seçeneğe göre (oyun ilerledikçe açılır). */
  build(passengerCars, { observation = true, collection = true } = {}) {
    this.cars = [];
    const types = ['cab', 'boiler', ...Array(passengerCars).fill('passenger')];
    if (observation) types.push('observation');
    if (collection) types.push('collection');
    for (const t of types) this.cars.push(this._make(t));
    this.recompute();
  }

  _make(type) {
    return { id: this.uid++, type, len: CAR_TYPES[type].len, hw: CAR_TYPES[type].hw || CAR.halfWidth, blockers: [] };
  }

  recompute() {
    let u = 0;
    let pIndex = 0;
    for (const c of this.cars) {
      c.uStart = u;
      c.uEnd = u + c.len;
      c.uCenter = u + c.len / 2;
      if (c.type === 'passenger') c.index = ++pIndex;
      u = c.uEnd + CAR.gap;
    }
    this.length = this.cars.length ? this.cars[this.cars.length - 1].uEnd : 0;
  }

  get passengerCars() {
    return this.cars.filter((c) => c.type === 'passenger');
  }

  has(type) {
    return this.cars.some((c) => c.type === type);
  }

  /** Yeni yolcu vagonu: gözlem/koleksiyon vagonlarının önüne (yoksa sona) eklenir. */
  addPassengerCar() {
    if (this.passengerCars.length >= MAX_PASSENGER_CARS) return null;
    let idx = this.cars.findIndex((c) => c.type === 'observation' || c.type === 'collection');
    if (idx < 0) idx = this.cars.length;
    const car = this._make('passenger');
    this.cars.splice(idx, 0, car);
    this.recompute();
    return car;
  }

  /** Gözlem veya koleksiyon vagonunu aç (gözlem koleksiyonun önünde durur). */
  addCar(type) {
    if (this.has(type)) return null;
    const car = this._make(type);
    let idx = this.cars.length;
    if (type === 'observation') {
      const ci = this.cars.findIndex((c) => c.type === 'collection');
      if (ci >= 0) idx = ci;
    }
    this.cars.splice(idx, 0, car);
    this.recompute();
    return car;
  }

  /** Son yolcu vagonunu çıkar (en az bir yolcu vagonu kalır). */
  removeLastPassengerCar() {
    const ps = this.passengerCars;
    if (ps.length <= 1) return null;
    const car = ps[ps.length - 1];
    this.cars.splice(this.cars.indexOf(car), 1);
    this.recompute();
    return car;
  }

  carAt(u) {
    for (const c of this.cars) if (u >= c.uStart - 0.01 && u <= c.uEnd + 0.01) return c;
    return null;
  }

  /** u'ya en yakın vagon (körükteyken önceki/sonraki) */
  nearestCar(u) {
    let best = this.cars[0];
    let bd = Infinity;
    for (const c of this.cars) {
      const d = u < c.uStart ? c.uStart - u : u > c.uEnd ? u - c.uEnd : 0;
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best;
  }

  carOfType(type) {
    return this.cars.find((c) => c.type === type) || null;
  }

  /** Bir noktanın (yarıçaplı) yürünebilir olup olmadığı. */
  walkable(u, v, r = 0.3) {
    const car = this.carAt(u);
    if (car && u >= car.uStart + r - 0.05 && u <= car.uEnd - r + 0.05) {
      if (Math.abs(v) > (car.hw || CAR.halfWidth) - r) return false;
      for (const b of car.blockers) {
        const lu = u - car.uStart;
        if (lu > b.u0 - r && lu < b.u1 + r && v > b.v0 - r && v < b.v1 + r) return false;
      }
      return true;
    }
    // körük / kapı koridoru: önceki vagonun sonu ile sonrakinin başı arasında
    for (let i = 0; i < this.cars.length - 1; i++) {
      const a = this.cars[i];
      const b = this.cars[i + 1];
      if (u >= a.uEnd - r - 0.1 && u <= b.uStart + r + 0.1) return Math.abs(v) <= CAR.doorHalf - r * 0.6;
    }
    return false;
  }

  /** Eksen ayrık çarpışma çözümü ile hareket. */
  move(pos, du, dv, r = 0.3) {
    const nu = pos.u + du;
    const nv = pos.v + dv;
    if (this.walkable(nu, nv, r)) {
      pos.u = nu;
      pos.v = nv;
      return pos;
    }
    if (du !== 0 && this.walkable(nu, pos.v, r)) pos.u = nu;
    else if (dv !== 0 && this.walkable(pos.u, nv, r)) pos.v = nv;
    else if (du !== 0 && dv !== 0) {
      // köşede kaymayı dene
      if (this.walkable(pos.u + du * 0.5, pos.v, r)) pos.u += du * 0.5;
      if (this.walkable(pos.u, pos.v + dv * 0.5, r)) pos.v += dv * 0.5;
    }
    return pos;
  }

  /** Oyuncu yürünemez bir yerde kaldıysa (vagon silindi vb.) en yakın güvenli noktaya taşı. */
  rescue(pos, r = 0.3) {
    if (this.walkable(pos.u, pos.v, r)) return pos;
    const car = this.nearestCar(pos.u);
    pos.u = Math.min(car.uEnd - 1, Math.max(car.uStart + 1, pos.u));
    pos.v = 0;
    if (!this.walkable(pos.u, pos.v, r)) pos.u = car.uCenter;
    return pos;
  }
}
