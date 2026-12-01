import { describe, it, expect } from 'vitest';
import { buildPlatformArea } from '../../src/interior/PlatformWalk.js';
import { PlatformLocals, benchSeats, pickFreeSeat, standSpotFor, segmentClear, pickWanderTarget, SEAT } from '../../src/gameplay/PlatformLocals.js';

const area = buildPlatformArea({ platformX: 2.15, width: 4.2, length: 80, obstacles: [{ x0: 4.87, x1: 5.43, z0: 9.05, z1: 10.95 }] });
const benches = [
  { x: 5.15, z: 10, side: 1 },
  { x: -5.15, z: -10, side: -1 },
  { x: 5.15, z: -20, side: 1 },
];
const seq = (a) => {
  let i = 0;
  return () => a[i++ % a.length];
};
const lcg = (s = 7) => () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
const fig = () => {
  const calls = [];
  return {
    position: { x: 0, y: 0, z: 0 },
    rotation: { y: 0 },
    visible: true,
    userData: { setPose: (p) => calls.push(p), setRest() {}, setFace(n) { calls.push('face:' + n); }, updateWalk() {}, updateFace() {} },
    calls,
  };
};

describe('PlatformLocals', () => {
  it('bankın iki koltuğu vardır ve anahtarları farklıdır', () => {
    const s = benchSeats(benches[0]);
    expect(s).toHaveLength(2);
    expect(s[0].key).not.toBe(s[1].key);
    expect(s[0].z).toBeCloseTo(10 + SEAT.offsets[0]);
  });

  it('en yakın boş koltuk seçilir; dolu atlanır; hepsi doluysa null', () => {
    const s = benchSeats(benches[0]);
    expect(pickFreeSeat(s, () => false, { x: 5, z: 11 }).idx).toBe(1);
    expect(pickFreeSeat(s, (k) => k === s[1].key, { x: 5, z: 11 }).idx).toBe(0);
    expect(pickFreeSeat(s, () => true, { x: 5, z: 11 })).toBeNull();
  });

  it('koltuğun önünde yürünebilir durma noktası bulunur', () => {
    const sp = standSpotFor(area, benchSeats(benches[0])[0]);
    expect(sp).not.toBeNull();
    expect(sp.x).toBeLessThan(4.87);
  });

  it('segmentClear engelin ve kapı bandının içinden geçmez', () => {
    expect(segmentClear(area, { x: 4.9, z: 0 }, { x: 4.9, z: 20 })).toBe(false);
    expect(segmentClear(area, { x: 4.4, z: -5 }, { x: 4.4, z: 5 })).toBe(true);
    expect(segmentClear(area, { x: 4.4, z: -5 }, { x: 4.4, z: 5 }, 0.25, [{ z: 0, half: 1.7 }])).toBe(false);
  });

  it('gezinti hedefi aynı peronda, yürünebilir ve bant dışında', () => {
    const r = lcg();
    for (let i = 0; i < 30; i++) {
      const t = pickWanderTarget(area, { x: 4, z: -5 }, r, { bands: [{ z: 3, half: 1.7 }] });
      if (!t) continue;
      expect(t.x).toBeGreaterThan(0);
      expect(Math.abs(t.z - 3)).toBeGreaterThan(1.7);
    }
  });

  it('~%55 oturur, koltuk çakışmaz, oyuncu boş koltuğa oturur, dolu banka oturamaz', () => {
    const L = new PlatformLocals({ area, benches, rng: lcg(3) });
    L.spawn(6, fig);
    const sitting = L.list.filter((l) => l.state === 'sit');
    expect(sitting.length).toBeGreaterThanOrEqual(2);
    const keys = sitting.map((l) => l.seat.key);
    expect(new Set(keys).size).toBe(keys.length);
    const b = sitting[0].seat.bench;
    const seat = L.seatFor(b, { x: b.x, z: b.z });
    expect(seat).not.toBeNull();
    expect(L.taken(seat.key)).toBe(false);
    L.sitPlayer(seat);
    expect(L.benchFull(b)).toBe(true); // yan koltukta sakin, diğerinde oyuncu
    expect(L.seatFor(b, { x: b.x, z: b.z })).toBeNull();
    L.releasePlayer();
    expect(L.benchFull(b)).toBe(false);
  });

  it('oyuncu yanına oturunca komşu sakin gülümser', () => {
    const L = new PlatformLocals({ area, benches: [benches[0]], rng: seq([0.1, 0.2, 0.3]) });
    L.spawn(1, fig);
    // n=1 → want=round(0.55)=1: oturur
    const l = L.list[0];
    expect(l.state).toBe('sit');
    L.sitPlayer(L.seatFor(benches[0], { x: 5, z: 10 }));
    expect(l.fig.calls).toContain('face:happy');
  });

  it('oturan sakin kalkar ve gezinir; kapı bandına girmez, oyuncunun içinden geçmez', () => {
    const L = new PlatformLocals({ area, benches, rng: lcg(11) });
    L.spawn(5, fig);
    const player = { x: 4.0, z: 0 };
    const bands = [{ z: -12, half: 1.7 }];
    let walked = false;
    for (let i = 0; i < 60 * 200; i++) {
      L.tick(1 / 20, { bands, others: [], player, near: false });
      for (const l of L.list) {
        if (l.state === 'walk') walked = true;
        if (l.state !== 'sit') {
          expect(Math.hypot(l.fig.position.x - player.x, l.fig.position.z - player.z)).toBeGreaterThan(0.3);
        }
      }
    }
    expect(walked).toBe(true);
    // birbirlerinin içinden geçmez
    const st = L.list.filter((l) => l.state !== 'sit');
    for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) expect(Math.hypot(st[i].fig.position.x - st[j].fig.position.x, st[i].fig.position.z - st[j].fig.position.z)).toBeGreaterThan(0.2);
  });
});
