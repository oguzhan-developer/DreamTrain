import { describe, it, expect } from 'vitest';
import { TrainLayout, CAR, MAX_PASSENGER_CARS } from '../../src/interior/TrainLayout.js';

describe('Tren iç düzeni', () => {
  it('vagonlar kabinden koleksiyon vagonuna sıralı ve körüklerle ayrılmış', () => {
    const l = new TrainLayout(2);
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'passenger', 'passenger', 'dining', 'observation', 'collection']);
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
    const l = new TrainLayout(1);
    for (let i = 0; i < 10; i++) l.addPassengerCar();
    expect(l.passengerCars.length).toBe(MAX_PASSENGER_CARS);
    expect(l.cars[l.cars.length - 1].type).toBe('passenger'); // yeni vagonlar en arkaya eklenir
    for (let i = 0; i < 10; i++) l.removeLastPassengerCar();
    expect(l.passengerCars.length).toBe(1);
  });

  it('yolcu vagonu eklenip çıkarılınca yemekli vagon tek ve yerinde kalır', () => {
    const l = new TrainLayout(1);
    for (let i = 0; i < 6; i++) l.addPassengerCar();
    expect(l.cars.filter((c) => c.type === 'dining').length).toBe(1);
    const dIndex = l.cars.findIndex((c) => c.type === 'dining');
    expect(l.cars[dIndex - 1].type).toBe('passenger');
    expect(l.cars[dIndex + 1].type).toBe('observation');
    for (let i = 0; i < 10; i++) l.removeLastPassengerCar();
    expect(l.cars.filter((c) => c.type === 'dining').length).toBe(1);
    expect(l.passengerCars.length).toBe(1);
  });

  it('yemekli vagonsuz eski kayıt yüklenince gözlem vagonunun önüne eklenir', () => {
    const l = new TrainLayout(0);
    l.buildTypes(['cab', 'boiler', 'passenger', 'observation']);
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'passenger', 'dining', 'observation']);
    l.buildTypes(['cab', 'boiler', 'passenger']);
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'passenger', 'dining']);
    l.buildTypes(['cab', 'boiler', 'dining', 'passenger']);
    expect(l.cars.filter((c) => c.type === 'dining').length).toBe(1);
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

  it('oyun kabin, kazan ve yemekli vagonla başlar, açılan her vagon en arkaya eklenir', () => {
    const l = new TrainLayout(0, { observation: false, collection: false });
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'dining']);
    l.addPassengerCar();
    l.addCar('collection');
    l.addCar('observation');
    l.addPassengerCar();
    expect(l.cars.map((c) => c.type)).toEqual(['cab', 'boiler', 'dining', 'passenger', 'collection', 'observation', 'passenger']);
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
    const l = new TrainLayout(2);
    const gapU = l.cars[2].uEnd + CAR.gap / 2;
    expect(l.walkable(gapU, 0)).toBe(true);
    l.dyn.push({ u0: gapU - 0.2, u1: gapU + 0.2, v0: -0.2, v1: 0.2 });
    expect(l.walkable(gapU, 0)).toBe(false);
  });
});
