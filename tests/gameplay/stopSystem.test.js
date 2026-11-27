import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { StopSystem, STOP, brakeDistance, secondsToBrakePoint, brakingSpeed, maxTrainLength, PLATFORM_LEN } from '../../src/gameplay/StopSystem.js';

const bus = { emit() {} };
const mk = () => new StopSystem(new THREE.Scene(), bus, { headless: true });

describe('Rüya durakları', () => {
  it('fren mesafesi hızla büyür, kalan süre frenleme noktasına göre hesaplanır', () => {
    expect(brakeDistance(16)).toBeGreaterThan(brakeDistance(9));
    expect(secondsToBrakePoint(brakeDistance(12), 12)).toBeCloseTo(0);
    expect(secondsToBrakePoint(brakeDistance(12) + 120, 12)).toBeCloseTo(10);
    expect(brakingSpeed(0.2)).toBe(0);
  });

  it('duraklar ileriye planlanır ve çevresi engelsizdir', () => {
    const s = mk();
    const st = s.plan(STOP.firstAt);
    expect(st.d).toBe(STOP.firstAt);
    expect(s.blocks(st.d - 50)).toBe(true);
    expect(s.blocks(st.d + 300)).toBe(false);
    expect(s.nextD - st.d).toBeGreaterThanOrEqual(STOP.gapMin);
  });

  it('şalter çekilmezse frenleme noktasında durak kaçar', () => {
    const s = mk();
    const st = s.plan(STOP.firstAt);
    const ev = [];
    let d = st.d - STOP.announce - 5;
    for (let i = 0; i < 600 && st.state === 'ahead'; i++) {
      d += 1;
      s.update(0.08, d, 12, ev);
    }
    expect(st.state).toBe('missed');
    expect(ev.map((e) => e.type)).toEqual(['announce', 'missed']);
    expect(st.d - d).toBeCloseTo(brakeDistance(12), -1);
  });

  it('şalter çekilince tren durur; şalter kaldırılmadan kalkmaz', () => {
    const s = mk();
    const st = s.plan(STOP.firstAt);
    const ev = [];
    let d = st.d - 400;
    let v = 12;
    s.update(0.016, d, v, ev);
    expect(s.toggleSwitch(d, v).result).toBe('armed');
    for (let i = 0; i < 20000 && st.state !== 'stopped'; i++) {
      const dt = 0.05;
      v = Math.min(12, s.speedLimit(d));
      d += v * dt;
      s.update(dt, d, v, ev);
    }
    expect(ev.map((e) => e.type)).toEqual(['announce', 'arrive']);
    // yolcular binerken şalter kaldırılamaz
    expect(s.toggleSwitch(d, 0).result).toBe('busy');
    // uzun süre beklese de kendiliğinden kalkmaz
    for (let i = 0; i < 2000; i++) s.update(0.05, d, 0, ev);
    expect(st.state).toBe('stopped');
    expect(s.speedLimit(d)).toBe(0);
    expect(s.toggleSwitch(d, 0).result).toBe('depart');
    expect(s.speedLimit(d)).toBe(Infinity);
  });

  it('frenleme noktasından önce şalter geri alınabilir', () => {
    const s = mk();
    const st = s.plan(STOP.firstAt);
    s.update(0.016, st.d - 400, 12, []);
    s.toggleSwitch(st.d - 400, 12);
    expect(s.toggleSwitch(st.d - 399, 12).result).toBe('cancelled');
    expect(st.state).toBe('ahead');
  });

  it('kalkış saati: yolcular bindikten sonra geri sayar, sonra gecikmeye döner', () => {
    const s = mk();
    const st = s.plan(STOP.firstAt);
    st.state = 'stopped';
    st.dwell = 0;
    expect(s.departLeft(st)).toBeCloseTo(STOP.boardTime + STOP.departWindow);
    s.update(STOP.boardTime + STOP.departWindow + 10, st.d, 0, []);
    expect(s.departLeft(st)).toBeCloseTo(-10);
    expect(st.state).toBe('stopped'); // kendiliğinden kalkmaz
  });

  it('duraklar sıra numarası alır, ileride inilecek durağın adı önceden bilinir', () => {
    const s = mk();
    const a = s.plan(STOP.firstAt);
    expect(a.no).toBe(0);
    expect(a.name).toBe(s.nameFor(0));
    const b = s.plan(s.nextD);
    expect(b.no).toBe(1);
    expect(b.name).toBe(s.nameFor(1));
    expect(s.nextNo()).toBe(0);
  });

  it('peron en uzun trenin tamamını alır, engelsiz bölge peron boyunca uzanır', () => {
    expect(maxTrainLength()).toBeGreaterThan(80);
    expect(PLATFORM_LEN).toBeGreaterThanOrEqual(maxTrainLength() + 16);
    expect(STOP.length).toBe(PLATFORM_LEN);
    expect(STOP.zoneBefore).toBeGreaterThan(PLATFORM_LEN);
  });
});
