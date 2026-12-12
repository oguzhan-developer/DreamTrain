// Peron zıplatıcısı: yerleşim, koşullar, yay biçimi, NPC'lerin zıplatıcıda durmaması ve gerçek kamera + peron moduyla uçtan uca zıplama.
import { describe, it, expect, vi, afterEach, beforeAll } from 'vitest';
import * as THREE from 'three';
import { StopSystem, STOP, PLATFORM_LEN } from '../../src/gameplay/StopSystem.js';
import { JUMP, padSpots, padAt, canJump, looksAcross, hopPose, hopCover, landingSpot, onPad, nudgeOffPad } from '../../src/gameplay/JumpPad.js';
import { inside, PLATFORM_H } from '../../src/interior/PlatformWalk.js';
import { pickWanderTarget, PlatformLocals } from '../../src/gameplay/PlatformLocals.js';
import { BOOTH } from '../../src/business/BoothRate.js';
import { KIOSK } from '../../src/gameplay/Kiosk.js';
import { PLAYER } from '../../src/config/gameConfig.js';
import { DoorLocks } from '../../src/interior/DoorCoordinator.js';

const bus = { emit() {} };
const px = STOP.platformX;
const seeded = (seed) => {
  let a = seed >>> 0;
  return () => ((a = (Math.imul(a, 1664525) + 1013904223) >>> 0) / 4294967296);
};

let sh;
beforeAll(() => {
  sh = new StopSystem(new THREE.Scene(), bus, { headless: true })._sharedGeo();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Yerleşim', () => {
  it('iki zıplatıcı karşılıklı: aynı z, zıt x; gişe ile büfe arasında', () => {
    const [L, R] = padSpots(px);
    expect(L.side).toBe(-1);
    expect(R.side).toBe(1);
    expect(L.z).toBe(R.z);
    expect(L.x).toBeCloseTo(-R.x, 6);
    expect(L.z).toBeGreaterThan(BOOTH.z);
    expect(L.z).toBeLessThan(KIOSK.openZ0);
    expect(Math.abs(L.z - BOOTH.z)).toBeLessThan(14);
    expect(Math.abs(L.z - KIOSK.z)).toBeLessThan(14);
  });

  it('yürünebilir alanın içinde; hiçbir engel (lamba, kolon, bank, bina/büfe cephesi) zıplatıcı + oyuncu payına girmez', () => {
    for (const p of padSpots(px)) {
      expect(inside(sh.area, p.x, p.z, PLAYER.radius)).toBe(true);
      const rect = sh.area.rects.find((r) => p.x >= r.x0 && p.x <= r.x1);
      expect(p.x - p.r).toBeGreaterThanOrEqual(rect.x0);
      expect(p.x + p.r).toBeLessThanOrEqual(rect.x1);
      for (const b of sh.area.obstacles) {
        const dx = Math.max(b.x0 - p.x, 0, p.x - b.x1);
        const dz = Math.max(b.z0 - p.z, 0, p.z - b.z1);
        expect(Math.hypot(dx, dz), JSON.stringify(b)).toBeGreaterThan(p.r + PLAYER.radius);
      }
    }
  });

  it('kolon/konsol ve lamba hizalarından en az 1,5 m uzak (sıçrayış yolunda demir yok)', () => {
    for (let bay = -PLATFORM_LEN / 2 + 4; bay <= PLATFORM_LEN / 2 - 8; bay += 8) {
      expect(Math.abs(JUMP.z - bay)).toBeGreaterThanOrEqual(1.5); // kolon ve trene uzanan konsollar
      expect(Math.abs(JUMP.z - (bay + 4))).toBeGreaterThanOrEqual(1.5); // fener direkleri
    }
    expect(Math.abs(JUMP.z - 0)).toBeGreaterThan(2.1 + 1); // z=0'daki asılı tabela (±2,1)
  });
});

describe('Koşullar (canJump)', () => {
  const pads = padSpots(px);
  const [L, R] = pads;
  const across = (side) => (side < 0 ? -Math.PI / 2 : Math.PI / 2); // sol perondan +x'e, sağdan −x'e bakış

  it('zıplatıcıda karşıya bakarken: hedef karşı zıplatıcı', () => {
    const a = canJump({ pads, pos: { x: L.x, z: L.z }, yaw: across(-1) });
    expect(a.from).toBe(L);
    expect(a.to).toBe(R);
    const b = canJump({ pads, pos: { x: R.x + 0.3, z: R.z - 0.2 }, yaw: across(1) + 0.4 });
    expect(b.to).toBe(L);
  });

  it('olumsuz: zıplatıcı dışı, peron boyunca bakış, ters bakış, meşgul', () => {
    expect(canJump({ pads, pos: { x: L.x, z: L.z + 0.8 }, yaw: across(-1) })).toBeNull();
    expect(canJump({ pads, pos: { x: L.x, z: L.z }, yaw: 0 })).toBeNull();
    expect(canJump({ pads, pos: { x: L.x, z: L.z }, yaw: Math.PI })).toBeNull();
    expect(canJump({ pads, pos: { x: L.x, z: L.z }, yaw: across(1) })).toBeNull(); // arkasını raylara dönmüş
    expect(canJump({ pads, pos: { x: L.x, z: L.z }, yaw: across(-1), busy: true })).toBeNull();
    expect(looksAcross(across(-1), -1)).toBe(true);
    expect(padAt(pads, { x: 0, z: JUMP.z })).toBeNull();
  });
});

describe('Yay biçimi (hopPose + hopCover)', () => {
  const [A, B] = padSpots(px);
  const eye0 = PLATFORM_H + PLAYER.eyeHeight;

  it('uçlar: başta yerinde, sonda hedefte; yatay ilerleme hep artar; çömelme ve iniş yaylanması var', () => {
    expect(hopPose(0).s).toBe(0);
    expect(hopPose(0).dy).toBeCloseTo(0, 6);
    expect(hopPose(1).s).toBe(1);
    expect(hopPose(1).dy).toBeCloseTo(0, 6);
    expect(hopPose(JUMP.crouch * 0.9).dy).toBeLessThan(-0.1);
    expect(hopPose((JUMP.land + 1) / 2).dy).toBeLessThan(-0.05);
    let last = -1;
    for (let k = 0; k <= 1; k += 0.001) {
      const s = hopPose(k).s;
      expect(s).toBeGreaterThanOrEqual(last - 1e-9);
      last = s;
    }
  });

  it('görünürken kamera saçağın altında; tren hizasında ekran tamamen beyaz; beyazlık kısa', () => {
    let white = 0;
    let rise = 0;
    let fov = 0;
    const dk = 0.0005;
    for (let k = 0; k <= 1; k += dk) {
      const h = hopPose(k);
      const x = A.x + (B.x - A.x) * h.s;
      const c = hopCover(x);
      const y = eye0 + h.dy;
      rise = Math.max(rise, h.dy);
      fov = Math.max(fov, h.fov);
      if (Math.abs(x) < JUMP.coverFull) expect(c, `k=${k.toFixed(3)} x=${x.toFixed(2)}`).toBeGreaterThan(0.999); // vagon ve saçak hizası hiç görünmez
      if (c < 0.999) expect(y, `k=${k.toFixed(3)}`).toBeLessThan(4.4); // saçak dantelinin (≈4,46) ve çatı alt yüzünün altında
      if (c >= 0.999) white += dk * JUMP.dur;
    }
    expect(rise).toBeGreaterThan(1.2); // gözle görülür sıçrayış
    expect(fov).toBeGreaterThan(5);
    expect(white).toBeGreaterThan(0.15);
    expect(white).toBeLessThan(0.35); // ışınlanma hissi: kısa parıltı
  });

  it('örtü: peronda 0, tren hizasında 1, arada tekdüze', () => {
    expect(hopCover(A.x)).toBe(0);
    expect(hopCover(0)).toBe(1);
    expect(hopCover(JUMP.coverFull)).toBe(1);
    expect(hopCover(-JUMP.coverIn)).toBe(0);
    let last = 0;
    for (let x = 3.5; x >= 0; x -= 0.05) {
      expect(hopCover(x)).toBeGreaterThanOrEqual(last);
      last = hopCover(x);
    }
  });
});

describe('İniş noktası', () => {
  const [, R] = padSpots(px);
  it('boşsa zıplatıcının ortası; biri duruyorsa yakındaki boş, yürünebilir nokta', () => {
    expect(landingSpot(sh.area, R, [])).toEqual({ x: R.x, z: R.z });
    const dyn = [{ x0: R.x - 0.2, x1: R.x + 0.2, z0: R.z - 0.2, z1: R.z + 0.2 }];
    const p = landingSpot(sh.area, R, dyn);
    expect(inside(sh.area, p.x, p.z, 0.28)).toBe(true);
    expect(p.x > dyn[0].x0 - 0.28 && p.x < dyn[0].x1 + 0.28 && p.z > dyn[0].z0 - 0.28 && p.z < dyn[0].z1 + 0.28).toBe(false);
    expect(Math.hypot(p.x - R.x, p.z - R.z)).toBeLessThan(1.5);
  });
});

describe('Yolcular ve sakinler zıplatıcının üstünde durmaz', () => {
  const lim = JUMP.r + JUMP.keep;
  const near = (x, z) => padSpots(px).some((p) => Math.hypot(x - p.x, z - p.z) < lim - 1e-6);

  it('kapı kuyrukları zıplatıcının üstüne uzanmaz (kuyruk zıplatıcıya doğru uzasa da)', () => {
    for (let seed = 1; seed <= 5; seed++) {
      vi.spyOn(Math, 'random').mockImplementation(seeded(seed));
      const ss = new StopSystem(new THREE.Scene(), bus, { headless: true });
      ss.doorZs = () => [-1.4, 9.6]; // iki kapı da zıplatıcıya yakın: kuyruk noktaları z=6 hizasından geçer
      ss.trainLen = () => 60;
      ss.passengerCars = () => 4;
      const st = ss.plan(STOP.firstAt);
      st.group.position.set(0, 0, 0);
      st.area = sh.area;
      st.state = 'stopped';
      ss._lastTrainD = 0;
      ss._spawnWaiting(st, 30);
      let queued = 0;
      for (const w of st.waiting) {
        if (w.q) {
          queued++;
          expect(near(w.q.x, w.q.z), `seed ${seed} q ${w.q.x.toFixed(2)},${w.q.z.toFixed(2)}`).toBe(false);
        }
        if (!w.seat) expect(onPad(px, w.fig.position.x, w.fig.position.z, 0), `seed ${seed}`).toBe(false);
      }
      expect(queued).toBeGreaterThan(18);
      vi.restoreAllMocks();
    }
  }, 20000); // yolcu figürü kurmak ağır: tam takım koşusunda yük altında 5 sn'yi aşabilir

  it('bekleyen yolcunun ilk yeri zıplatıcıdaysa dışarı itilir', () => {
    const p = nudgeOffPad(px, { x: px + JUMP.dx + 0.1, z: JUMP.z + 0.2 });
    expect(onPad(px, p.x, p.z)).toBe(false);
    expect(Math.abs(p.z - JUMP.z)).toBeLessThan(1.5);
  });

  it('sakinlerin gezinti hedefi ve ilk yerleri zıplatıcıda olmaz', () => {
    const noStand = padSpots(px).map((p) => ({ x: p.x, z: p.z, r: lim }));
    const rng = seeded(7);
    let n = 0;
    for (let i = 0; i < 600; i++) {
      const from = { x: (i % 2 ? 1 : -1) * (px + 1.2 + rng() * 2), z: JUMP.z + (rng() * 2 - 1) * 8 };
      const t = pickWanderTarget(sh.area, from, rng, { maxDist: 6, tries: 20, noStand });
      if (!t) continue;
      n++;
      expect(near(t.x, t.z), `${t.x.toFixed(2)},${t.z.toFixed(2)}`).toBe(false);
    }
    expect(n).toBeGreaterThan(300);
    for (let seed = 1; seed <= 6; seed++) {
      const lc = new PlatformLocals({ area: sh.area, benches: sh.benches, boards: sh.boards, rng: seeded(seed) });
      lc.noStand = noStand;
      lc.spawn(40, () => {
        const f = new THREE.Group();
        f.userData.setPose = () => {};
        return f;
      });
      for (const l of lc.list) if (l.state !== 'sit') expect(near(l.fig.position.x, l.fig.position.z)).toBe(false);
    }
  });

  it('inen yolcu peron boyunca yürüyüp zıplatıcının üstünde durmaz', () => {
    for (let seed = 1; seed <= 30; seed++) {
      vi.spyOn(Math, 'random').mockImplementation(seeded(seed));
      const ss = new StopSystem(new THREE.Scene(), bus, { headless: true });
      ss.doorZs = () => [0, 12];
      const st = ss.plan(STOP.firstAt);
      st.group.position.set(0, 0, 0);
      st.state = 'stopped';
      ss._lastTrainD = 0;
      const side = seed % 2 ? 1 : -1;
      const fig = new THREE.Group();
      fig.add(new THREE.Group());
      fig.position.set(side * 0.55, 0.9, seed % 4 < 2 ? 0 : 12);
      st.group.add(fig);
      ss.adoptLeaver(st, fig, fig.children[0], side, null);
      for (let t = 0; t < 30; t += 0.05) {
        ss.update(0.05, 0, 0, []);
        st.state = 'stopped';
      }
      const w = st.walkers.find((x) => x.fig === fig);
      expect(w.adopt.phase, `seed ${seed}`).toBe(2);
      expect(onPad(px, fig.position.x, fig.position.z, 0.1), `seed ${seed} ${fig.position.x.toFixed(2)},${fig.position.z.toFixed(2)}`).toBe(false);
      vi.restoreAllMocks();
    }
  });
});

describe('Uçtan uca: gerçek kamera denetleyicisi + peron modu', () => {
  async function env() {
    const els = [];
    vi.stubGlobal('document', {
      addEventListener() {},
      pointerLockElement: null,
      createElement: () => {
        const el = { style: {}, offsetWidth: 0 };
        els.push(el);
        return el;
      },
      body: { appendChild() {} },
    });
    const { FirstPersonController } = await import('../../src/player/FirstPersonController.js');
    const { PlatformMode } = await import('../../src/interior/PlatformMode.js');
    const held = new Set(['forward']); // ileri tuşu basılı: zıplarken konumu değiştirmemeli
    const fps = new FirstPersonController(new THREE.PerspectiveCamera(70, 1.6, 0.06, 1000), { isDown: (a) => held.has(a) });
    const stop = { state: 'stopped', group: new THREE.Group(), waiting: [], walkers: [], area: sh.area, pads: { flares: [], flare(s) { this.flares.push(s); }, tick() {} } };
    const sfx = { calls: [], spring() { this.calls.push('spring'); }, whoosh() {}, sparkle() { this.calls.push('sparkle'); }, footstep() {}, door() {} };
    const game = {
      fps,
      sfx,
      input: { bindings: { jump: ['Space'] } },
      deadTimer: -1,
      trainD: 0,
      interior: { layout: { cars: [{ uStart: 0, uCenter: 3 }, { uStart: 8, uCenter: 12 }] } },
      stops: { stops: [stop], locks: new DoorLocks(), departLeft: () => null },
      particles: { glow: { emit() {} } },
    };
    const ig = { dialog: null, telescope: null, popup() {}, closeDialog() {} };
    const pm = new PlatformMode(game, ig);
    const [L, R] = padSpots(px);
    fps.platform = { stop, area: sh.area, pos: { x: L.x, z: L.z } };
    fps.yaw = -Math.PI / 2; // sol perondan karşıya (+x)
    const layout = { move() {}, rescue() {} };
    const interior = { toWorld: (u, v, y, out) => out.set(v, y, u), carQuaternion: (u, q) => q.identity() };
    const frame = (dt = 1 / 60) => {
      pm.update(dt);
      fps.update(dt, layout, interior, { canMove: true });
      pm.postCamera();
    };
    frame();
    return { fps, pm, stop, sfx, game, ig, L, R, frame, els, held };
  }

  it('Boşluk: karşı perona sıçrar; tren hizasında örtü tam; ileri tuşu konumu bozmaz; iner, bekleme sonrası geri zıplanır', async () => {
    const { fps, pm, stop, sfx, L, R, frame, held } = await env();
    expect(pm.hint?.act).toBe('jump');
    expect(pm.hint.text).toBe('Boşluk — Karşı perona zıpla');
    expect(stop.padHot).toBe(-1);
    expect(pm.jump()).toBe(true);
    expect(sfx.calls).toContain('spring');
    expect(stop.pads.flares).toEqual([-1]);
    let t = 0;
    let maxCover = 0;
    let maxY = 0;
    while (fps.trans && t < 3) {
      frame();
      t += 1 / 60;
      const x = fps.camera.position.x;
      maxY = Math.max(maxY, fps.camera.position.y);
      maxCover = Math.max(maxCover, fps.hopCover);
      if (Math.abs(x) < JUMP.coverFull) expect(pm.coverEl.style.opacity).toBe('1');
      if (!fps.trans) break; // bu karede indi
      expect(pm.hint).toBeNull(); // zıplarken ipucu yok
      expect(pm.interact(null)).toBe(true); // E/sol tık geçişte tüketilir
      expect(pm.jump()).toBe(false);
    }
    expect(t).toBeGreaterThan(JUMP.dur - 0.05);
    expect(t).toBeLessThan(JUMP.dur + 0.1);
    expect(maxCover).toBe(1);
    expect(maxY).toBeGreaterThan(PLATFORM_H + PLAYER.eyeHeight + 1.2);
    // iniş karesi: ileri tuşu bütün sıçrayış boyunca basılıydı ama konum tam hedefte (havada yürünmez)
    expect(fps.platform.pos.x).toBeCloseTo(R.x, 6);
    expect(fps.platform.pos.z).toBeCloseTo(R.z, 6);
    expect(fps.camera.position.x).toBeCloseTo(R.x, 2);
    held.clear();
    frame();
    expect(pm.coverEl.style.display).toBe('none');
    expect(sfx.calls).toContain('sparkle');
    expect(stop.pads.flares).toEqual([-1, 1]);
    // inişten hemen sonra bekleme süresi: karşıya bakarken bile zıplamaz
    fps.yaw = Math.PI / 2;
    expect(pm.jump()).toBe(false);
    for (let i = 0; i < 50; i++) frame();
    expect(pm.hint?.act).toBe('jump');
    expect(pm.jump()).toBe(true);
    while (fps.trans) frame();
    frame();
    expect(fps.platform.pos.x).toBeCloseTo(L.x, 6);
  });

  it('diyalog açıkken, otururken ya da ters bakarken zıplamaz', async () => {
    const { fps, pm, ig } = await env();
    ig.dialog = {};
    expect(pm.jump()).toBe(false);
    ig.dialog = null;
    fps.yaw = Math.PI / 2;
    expect(pm.jump()).toBe(false);
    fps.yaw = -Math.PI / 2;
    fps.seated = { u: 0, v: 0 };
    expect(pm.jump()).toBe(false);
    fps.seated = null;
    expect(pm.jump()).toBe(true);
  });

  it('zıplarken tren kalkarsa: iniş tamamlanır, sonra oyuncu trene alınır; takılı örtü/durum kalmaz', async () => {
    const { fps, pm, stop, frame } = await env();
    expect(pm.jump()).toBe(true);
    for (let i = 0; i < 20; i++) frame();
    stop.state = 'gone';
    for (let i = 0; i < 200 && fps.platform; i++) frame();
    expect(fps.platform).toBeNull();
    for (let i = 0; i < 60; i++) frame();
    expect(fps.trans).toBeNull();
    expect(pm.hop).toBeNull();
    expect(pm.coverEl.style.display).toBe('none');
    expect(fps.hopFov).toBe(0);
  });
});
