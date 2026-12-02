import { describe, it, expect } from 'vitest';
import { TrainLayout, CAR, MAX_PASSENGER_CARS } from '../../src/interior/TrainLayout.js';

describe('Tren iç düzeni', () => {
  it('vagonlar kabinden koleksiyon vagonuna sıralı ve körüklerle ayrılmış', () => {
    const l = new TrainLayout(2, { dining: true, observation: true, collection: true });
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'passenger', 'dining', 'passenger', 'observation', 'collection']);
    for (let i = 1; i < l.cars.length; i++) expect(l.cars[i].uStart).toBeCloseTo(l.cars[i - 1].uEnd + CAR.gap);
  });

  it('duvarlardan geçilemez, kapıdan diğer vagona geçilir', () => {
    const l = new TrainLayout(2);
    const pos = { u: 3, v: 0 };
    l.move(pos, 0, 5);
    expect(pos.v).toBeLessThanOrEqual(CAR.halfWidth);
    // kapıdan (v≈0) arkaya yürü
    const p2 = { u: 3, v: 0 };
    for (let i = 0; i < 200; i++) l.move(p2, 0.1, 0);
    expect(p2.u).toBeGreaterThan(l.cars[2].uStart);
    // kapı dışından (v=1.0) geçilemez
    const p3 = { u: 3, v: 1.0 };
    for (let i = 0; i < 200; i++) l.move(p3, 0.1, 0);
    expect(p3.u).toBeLessThan(l.cars[0].uEnd);
  });

  it('engeller yürümeyi engeller', () => {
    const l = new TrainLayout(1);
    l.cars[0].blockers.push({ u0: 2, u1: 3, v0: -2, v1: 2 });
    const p = { u: 1, v: 0 };
    for (let i = 0; i < 50; i++) l.move(p, 0.1, 0);
    expect(p.u).toBeLessThan(2);
  });

  it('yolcu vagonu eklenir/çıkarılır, sınırlar korunur', () => {
    const l = new TrainLayout(1, { observation: false, collection: false });
    for (let i = 0; i < 10; i++) l.addPassengerCar();
    expect(l.passengerCars.length).toBe(MAX_PASSENGER_CARS);
    expect(l.cars[l.cars.length - 1].type).toBe('passenger'); // gözlem/koleksiyon yoksa yeni vagon en arkaya gelir
    for (let i = 0; i < 10; i++) l.removeLastPassengerCar();
    expect(l.passengerCars.length).toBe(1);
  });

  it('yemekli vagon 1. yolcu vagonunun hemen arkasında; yeni yolcu vagonları onun arkasına, gözlemin önüne eklenir', () => {
    const l = new TrainLayout(1, { dining: true, observation: true, collection: true });
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'passenger', 'dining', 'observation', 'collection']);
    const first = l.cars[2];
    const dining = l.cars[3];
    const dStart = dining.uStart;
    l.addPassengerCar();
    l.addPassengerCar();
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'passenger', 'dining', 'passenger', 'passenger', 'observation', 'collection']);
    // öndeki vagonların konumu değişmez
    expect(l.cars[2]).toBe(first);
    expect(dining.uStart).toBe(dStart);
  });

  it('addCar(dining): satın alınınca da 1. yolcu vagonunun arkasına girer; extraTypes yeniden yüklemede aynı kalır', () => {
    const l = new TrainLayout(1);
    l.addPassengerCar();
    l.addPassengerCar();
    l.addCar('observation');
    expect(l.addCar('dining')).toBeTruthy();
    expect(l.addCar('dining')).toBeNull();
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'passenger', 'dining', 'passenger', 'passenger', 'observation']);
    const saved = l.extraTypes();
    const r = new TrainLayout(1);
    r.buildTypes(['cab', 'boiler', ...saved]);
    expect(r.cars.map((c) => c.type)).toEqual(l.cars.map((c) => c.type));
  });

  it('yemekli vagon ve 1. yolcu vagonu vagon kaybında asla kaybolmaz; kaybolan en sondaki yolcu vagonu', () => {
    const l = new TrainLayout(1, { dining: true, observation: true, collection: true });
    for (let i = 0; i < 6; i++) l.addPassengerCar();
    const first = l.passengerCars[0];
    const lastP = l.passengerCars[l.passengerCars.length - 1];
    expect(l.removeLastPassengerCar()).toBe(lastP);
    for (let i = 0; i < 10; i++) l.removeLastPassengerCar();
    expect(l.cars.filter((c) => c.type === 'dining').length).toBe(1);
    expect(l.passengerCars).toEqual([first]);
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'passenger', 'dining', 'observation', 'collection']);
    expect(l.removeLastPassengerCar()).toBe(null);
  });

  it('ilk yolcu vagonu, yolcusuz başlayan trende yemekli vagonun önüne girer', () => {
    const l = new TrainLayout(0, { dining: true });
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'dining']);
    l.addPassengerCar();
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'passenger', 'dining']);
    l.addPassengerCar();
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'passenger', 'dining', 'passenger']);
  });

  it('yemekli vagon yalnızca dizilimde varsa olur; varsa 1. yolcu vagonunun hemen arkasına çekilir, yinelenmez', () => {
    const l = new TrainLayout(0);
    l.buildTypes(['cab', 'boiler', 'passenger', 'observation']);
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'passenger', 'observation']);
    expect(l.has('dining')).toBe(false);
    l.buildTypes(['cab', 'boiler', 'passenger']);
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'passenger']);
    l.buildTypes(['cab', 'boiler', 'dining', 'passenger']);
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'passenger', 'dining']);
    l.buildTypes(['cab', 'boiler', 'passenger', 'passenger', 'dining', 'observation']);
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'passenger', 'dining', 'passenger', 'observation']);
    l.buildTypes(['cab', 'boiler', 'passenger', 'dining', 'dining']);
    expect(l.cars.filter((c) => c.type === 'dining').length).toBe(1);
    l.buildTypes(['cab', 'boiler']);
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler']);
  });

  it('kabin ve kazan listede yoksa öne eklenir; extraTypes onları saymaz', () => {
    const l = new TrainLayout(0);
    l.buildTypes(['passenger']);
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'passenger']);
    expect(l.extraTypes()).toEqual(['passenger']);
    l.addPassengerCar();
    expect(l.extraTypes()).toEqual(['passenger', 'passenger']);
  });

  it('başlangıç dizilimi kabin + kazan + 1 yolcu vagonudur (yemekli, gözlem, koleksiyon yok)', () => {
    const l = new TrainLayout(1);
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'passenger']);
    expect(l.has('dining') || l.has('observation') || l.has('collection')).toBe(false);
  });

  it('silinen vagondaki oyuncu güvenli noktaya taşınır', () => {
    const l = new TrainLayout(3);
    const last = l.passengerCars[2];
    const pos = { u: last.uCenter, v: 0.5 };
    l.removeLastPassengerCar();
    l.rescue(pos);
    expect(l.walkable(pos.u, pos.v)).toBe(true);
  });

  it('yolcu vagonu diğerlerinden geniş', () => {
    const l = new TrainLayout(1);
    const p = l.passengerCars[0];
    expect(p.hw).toBeGreaterThan(CAR.halfWidth);
    expect(l.walkable(p.uCenter, CAR.halfWidth)).toBe(true);
    expect(l.walkable(l.cars[0].uCenter + 1, CAR.halfWidth)).toBe(false);
  });

  it('açılan her vagon yerine eklenir; yemekli vagon yalnızca bir tane', () => {
    const l = new TrainLayout(0, { dining: true });
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'dining']);
    l.addPassengerCar();
    l.addCar('collection');
    l.addCar('observation');
    l.addPassengerCar();
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'passenger', 'dining', 'passenger', 'collection', 'observation']);
    expect(l.addCar('dining')).toBe(null); // yalnızca bir yemekli vagon
    expect(l.addCar('observation')).toBe(null);
    const p = { u: 2, v: 0 };
    for (let i = 0; i < 800; i++) l.move(p, 0.1, 0);
    expect(p.u).toBeGreaterThan(l.cars[l.cars.length - 1].uStart);
  });

  it('küçük bir engelin köşesine takılan oyuncu yanından kayarak geçer', () => {
    const l = new TrainLayout(1);
    const car = l.cars[1];
    car.blockers.push({ u0: 3, u1: 3.4, v0: 0.2, v1: 1.4 }); // sağdan uzanan küçük engel
    const p = { u: car.uStart + 1, v: 0.25 };
    for (let i = 0; i < 120; i++) l.move(p, 0.05, 0);
    expect(p.u).toBeGreaterThan(car.uStart + 3.4);
  });

  it('sıkışan kapı geçidi kapatır, açılınca geçilir', () => {
    const l = new TrainLayout(1);
    const boiler = l.cars[1];
    l.jammed.add(boiler.id);
    const p = { u: boiler.uCenter, v: 0 };
    for (let i = 0; i < 200; i++) l.move(p, 0.05, 0);
    expect(p.u).toBeLessThan(boiler.uEnd + 0.5);
    l.jammed.delete(boiler.id);
    for (let i = 0; i < 200; i++) l.move(p, 0.05, 0);
    expect(p.u).toBeGreaterThan(l.cars[2].uStart);
  });

  it('gezinen yolcunun hareketli engeli tren boyunca (körükte de) geçerlidir', () => {
    const l = new TrainLayout(2, { dining: true });
    const gapU = l.cars[2].uEnd + CAR.gap / 2;
    expect(l.walkable(gapU, 0)).toBe(true);
    l.dyn.push({ u0: gapU - 0.2, u1: gapU + 0.2, v0: -0.2, v1: 0.2 });
    expect(l.walkable(gapU, 0)).toBe(false);
  });
});
