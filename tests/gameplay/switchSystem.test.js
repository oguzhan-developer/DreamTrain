import { describe, it, expect } from 'vitest';
import { SwitchSystem, createZone, buildDirs } from '../../src/gameplay/SwitchSystem.js';
import { TrainPath, crossoverX } from '../../src/gameplay/TrackPath.js';
import { GAME, laneX } from '../../src/config/gameConfig.js';

const SPEED = 20;
const DT = 1 / 120;

function sim({ zones, inputs = [], from = 0, to = 200, startLane = 1 }) {
  const path = new TrainPath();
  path.reset(startLane, from);
  const log = [];
  const sys = new SwitchSystem({
    onExecute: (z, dir, lane, toLane, perfect) => log.push({ type: 'exec', dir, lane, toLane, perfect }),
    onFail: (z, dir) => log.push({ type: 'fail', dir }),
    onInvalid: (z, dir) => log.push({ type: 'invalid', dir }),
    onBufferExpired: (dir) => log.push({ type: 'expired', dir }),
  });
  for (const z of zones) sys.add(z);
  let d = from;
  let t = 0;
  const pending = inputs.slice().sort((a, b) => a.d - b.d);
  while (d < to) {
    while (pending.length && d >= pending[0].d) {
      const inp = pending.shift();
      sys.input(inp.dir, t, d, SPEED, path);
    }
    d += SPEED * DT;
    t += DT;
    sys.update(d, SPEED, t, path);
    path.update(d);
  }
  return { path, log, sys };
}

describe('TrackPath', () => {
  it('çapraz eğri uç noktaları şerit merkezleridir', () => {
    expect(crossoverX(-4, 0, 0)).toBe(-4);
    expect(crossoverX(-4, 0, 1)).toBe(0);
    expect(crossoverX(-4, 0, 0.5)).toBeCloseTo(-2);
  });

  it('geçiş sırasında konum sürekli değişir, ışınlanma yoktur', () => {
    const p = new TrainPath();
    p.reset(1, 0);
    p.beginTransition(2, 10, 16);
    let prev = p.xAt(0);
    for (let d = 0; d <= 30; d += 0.25) {
      const x = p.xAt(d);
      expect(Math.abs(x - prev)).toBeLessThan(0.5);
      prev = x;
    }
    expect(p.xAt(26)).toBeCloseTo(laneX(2));
  });

  it('vagonlar için geçmiş örneklemesi geride kalan konumu verir', () => {
    const p = new TrainPath();
    p.reset(1, 0);
    p.beginTransition(0, 20, 16);
    for (let d = 0; d <= 80; d += 0.1) p.update(d);
    expect(p.lane).toBe(0);
    expect(p.sampleHistory(10)).toBeCloseTo(laneX(1), 3);
    expect(p.sampleHistory(70)).toBeCloseTo(laneX(0), 3);
    expect(p.sampleHistory(28)).toBeCloseTo(crossoverX(0, -4, 0.5), 1);
  });
});

describe('SwitchSystem', () => {
  it('makas yokken şerit değişmez', () => {
    const { path, log } = sim({ zones: [], inputs: [{ d: 20, dir: 'L' }] });
    expect(path.lane).toBe(1);
    expect(log.some((l) => l.type === 'expired')).toBe(true);
  });

  it('karar penceresinde verilen karar uygulanır', () => {
    const z = createZone({ d: 100, type: 'double', dirs: buildDirs('double') });
    const { path, log } = sim({ zones: [z], inputs: [{ d: 80, dir: 'R' }] });
    expect(path.lane).toBe(2);
    expect(log[0]).toMatchObject({ type: 'exec', dir: 'R', lane: 1, toLane: 2 });
  });

  it('pencere açılmadan hemen önce verilen giriş tamponda tutulur', () => {
    const z = createZone({ d: 100, type: 'double', dirs: buildDirs('double'), windowTime: 2 });
    const wDist = z.windowTime * SPEED;
    const early = 100 - wDist - GAME.inputBufferTime * SPEED * 0.6;
    const { path } = sim({ zones: [z], inputs: [{ d: early, dir: 'L' }] });
    expect(path.lane).toBe(0);
  });

  it('tampon süresinden çok önce verilen giriş kaybolur', () => {
    const z = createZone({ d: 100, type: 'double', dirs: buildDirs('double'), windowTime: 2 });
    const wDist = z.windowTime * SPEED;
    const tooEarly = 100 - wDist - GAME.inputBufferTime * SPEED * 2;
    const { path } = sim({ zones: [z], inputs: [{ d: tooEarly, dir: 'L' }] });
    expect(path.lane).toBe(1);
  });

  it('coyote süresi içinde geç verilen karar kabul edilir', () => {
    const z = createZone({ d: 100, type: 'double', dirs: buildDirs('double') });
    const late = 100 + GAME.coyoteTime * SPEED * 0.5;
    const { path, log } = sim({ zones: [z], inputs: [{ d: late, dir: 'R' }] });
    expect(path.lane).toBe(2);
    expect(log[0].perfect).toBe(false);
  });

  it('coyote süresinden sonra verilen karar uygulanmaz', () => {
    const z = createZone({ d: 100, type: 'double', dirs: buildDirs('double') });
    const late = 100 + GAME.coyoteTime * SPEED * 2;
    const { path } = sim({ zones: [z], inputs: [{ d: late, dir: 'R' }] });
    expect(path.lane).toBe(1);
  });

  it('kenar şeritte geçersiz yön reddedilir', () => {
    const z = createZone({ d: 100, type: 'double', dirs: buildDirs('double') });
    const { path, log } = sim({ zones: [z], inputs: [{ d: 90, dir: 'L' }], startLane: 0 });
    expect(path.lane).toBe(0);
    expect(log.some((l) => l.type === 'invalid')).toBe(true);
  });

  it('tek makas yalnızca tek yöne izin verir', () => {
    const z = createZone({ d: 100, type: 'single', dirs: buildDirs('single', 'L') });
    const { path } = sim({ zones: [z], inputs: [{ d: 90, dir: 'R' }] });
    expect(path.lane).toBe(1);
    const z2 = createZone({ d: 100, type: 'single', dirs: buildDirs('single', 'L') });
    expect(sim({ zones: [z2], inputs: [{ d: 90, dir: 'L' }] }).path.lane).toBe(0);
  });

  it('son anda verilen karar mükemmel sayılır', () => {
    const z = createZone({ d: 1000, type: 'double', dirs: buildDirs('double') });
    const { log } = sim({ zones: [z], inputs: [{ d: 1000 - GAME.perfectWindow * SPEED * 0.5, dir: 'L' }], to: 1200 });
    expect(log[0].perfect).toBe(true);
    const z2 = createZone({ d: 1000, type: 'double', dirs: buildDirs('double') });
    const r2 = sim({ zones: [z2], inputs: [{ d: 1000 - (GAME.perfectWindow + 4) * SPEED, dir: 'L' }], to: 1200 });
    expect(r2.log[0].perfect).toBe(false);
  });

  it('gecikmeli makas: mekanizma açılmadan varılırsa geçiş olmaz', () => {
    const z = createZone({ d: 1000, type: 'delayed', dirs: buildDirs('double') });
    const r = sim({ zones: [z], inputs: [{ d: 1000 - GAME.delayedThrowTime * SPEED * 0.4, dir: 'L' }], to: 1200 });
    expect(r.path.lane).toBe(1);
    expect(r.log.some((l) => l.type === 'fail')).toBe(true);
    const z2 = createZone({ d: 1000, type: 'delayed', dirs: buildDirs('double') });
    expect(sim({ zones: [z2], inputs: [{ d: 1000 - (GAME.delayedThrowTime + 1) * SPEED, dir: 'L' }], to: 1200 }).path.lane).toBe(0);
  });

  it('titrek makas: karar bıçak aynı yönü gösterince kilitlenir', () => {
    const z = createZone({ d: 100, type: 'flicker', dirs: buildDirs('double'), flickerPhase: 0 });
    const r = sim({ zones: [z], inputs: [{ d: 100 - 3 * GAME.flickerPeriod * SPEED, dir: 'R' }], from: -200 });
    expect(r.path.lane).toBe(2);
  });

  it('kol Düz konumuna alınınca karar iptal edilir', () => {
    const path = new TrainPath();
    path.reset(1, 0);
    const sys = new SwitchSystem();
    const z = sys.add(createZone({ d: 100, type: 'double', dirs: buildDirs('double') }));
    let d = 0;
    let t = 0;
    sys.update(d, SPEED, t, path);
    expect(sys.setLever('L', t, d, SPEED, path)).toBe(true);
    expect(z.decision).toBe('L');
    sys.setLever(null, t, d, SPEED, path);
    expect(z.decision).toBe(null);
    while (d < 200) {
      d += SPEED * DT;
      t += DT;
      sys.update(d, SPEED, t, path);
      path.update(d);
    }
    expect(path.lane).toBe(1);
  });

  it('zincir makaslar art arda uygulanır', () => {
    const z1 = createZone({ d: 100, type: 'chain', dirs: buildDirs('double') });
    const z2 = createZone({ d: 140, type: 'chain', dirs: buildDirs('double') });
    const r = sim({ zones: [z1, z2], inputs: [{ d: 92, dir: 'L' }, { d: 125, dir: 'R' }], to: 240 });
    expect(r.log.filter((l) => l.type === 'exec').length).toBe(2);
    expect(r.path.lane).toBe(1);
  });
});
