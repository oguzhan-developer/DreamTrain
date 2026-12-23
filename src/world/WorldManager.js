// Dünya yöneticisi: biyom planı, chunk'lar, raylar, ortam ve Rüya Kapısı arasındaki yapıştırıcı.
import { CHUNK_LENGTH } from '../config/gameConfig.js';
import { BiomePlan } from './BiomePlan.js';
import { BiomeManager } from './BiomeManager.js';
import { TrackManager } from './TrackManager.js';
import { ChunkManager } from './ChunkManager.js';
import { EnvironmentManager } from './EnvironmentManager.js';
import { DreamGate } from './DreamGate.js';

const GATE_APPROACH = 520;

export class WorldManager {
  constructor({ scene, bus, lighting, particles, rng }) {
    this.scene = scene;
    this.bus = bus;
    this.particles = particles;
    this.plan = new BiomePlan(rng.fork(11));
    this.biomes = new BiomeManager(scene, bus);
    this.track = new TrackManager(scene);
    this.chunks = new ChunkManager({ plan: this.plan, track: this.track, biomes: this.biomes });
    this.env = new EnvironmentManager(scene, lighting, particles);
    this.gate = new DreamGate(scene);
    this.gateFor = null;
    this.commitAt = null;
    this.biomesPassed = 0;
    this.transitioning = 0;
  }

  reset({ firstBiome = null, seed = 1 } = {}) {
    this.plan.rng.setSeed(seed ^ 0x5bd1e995);
    this.plan.reset({ firstBiome });
    this.chunks.reset(seed);
    this.track.clearAllZones();
    const seg = this.plan.segmentAt(0);
    this._setImmediate(seg.id);
    this.gate.hide();
    this.gateFor = null;
    this.commitAt = null;
    this.biomesPassed = 0;
    this.transitioning = 0;
  }

  _setImmediate(id) {
    this.biomes.setImmediate(id);
    const data = this.biomes.data(id);
    this.env.ground.setGround(data.ground);
    this.particles.ambient.configure(data.particles, true);
    this.env.apply(this.biomes.state, 1);
  }

  get currentId() {
    return this.biomes.current;
  }

  segmentAt(d) {
    return this.plan.segmentAt(d);
  }

  update(dt, t, trainD, view) {
    this._lastTrainD = trainD;
    this.plan.ensure(trainD + 3000);
    this.chunks.update(trainD);

    // Kapı yaklaşımı
    const seg = this.plan.segmentAt(trainD);
    const gateD = seg.end;
    if (gateD - trainD < GATE_APPROACH && this.gateFor !== gateD && !this.gate.active) {
      const next = this.plan.segmentAt(gateD + 1);
      const cur = this.biomes.data(seg.id);
      const nd = this.biomes.data(next.id);
      if (this.commitAt !== null) this._commitGround();
      this.gateFor = gateD;
      this.gate.show(gateD, cur.gate, nd.palette.accent, nd.palette.skyHorizon);
      this.biomes.prepareNext(next.id, -gateD);
      this.env.ground.setNext(nd.ground, -gateD);
      // Yeni biyomun gölgelendiricileri kapıya varmadan hazır olsun: girişte oyun donmasın
      const v = this.biomes.visual(next.id);
      if (v) for (const o of [v.root, v.far, v.life]) this.env.ground.precompile(o);
      this.bus.emit('gate:approach', { d: gateD, next: next.id, name: nd.name });
    }
    if (this.gate.update(dt, trainD, this.particles)) {
      const next = this.plan.segmentAt(this.gate.d + 1);
      this._onGatePassed(next);
    }
    if (this.commitAt !== null && trainD > this.commitAt) this._commitGround();
    if (this.transitioning > 0) this.transitioning -= dt;

    this.biomes.update(dt, t, view);
    this.env.apply(this.biomes.state, dt);
    this.env.update(dt, view.camera);
    this.track.update(dt, trainD, view.now, view.path, view.switches, view.camera);
  }

  _commitGround() {
    this.env.ground.commitNext(this.biomes.data(this.biomes.current).ground);
    this.commitAt = null;
  }

  _onGatePassed(seg) {
    const res = this.biomes.enterNext(-seg.start);
    const data = this.biomes.data(seg.id);
    this.particles.ambient.configure(data.particles);
    this.biomesPassed++;
    this.commitAt = seg.start + 150;
    this.transitioning = 4;
    this.bus.emit('biome:enter', { id: seg.id, prev: res?.prev, data, seg, micro: seg.micro, secret: seg.secret });
  }

  /** Bir sonraki ana olaya geçmeden biyomu anında değiştir (gizli geçit, debug). Beyaz flaş altında çağrılmalı. */
  warp(trainD, id) {
    const prev = this.biomes.current;
    const seg = this.plan.warp(trainD, id);
    this.chunks.regenerateFrom(Math.floor(trainD / CHUNK_LENGTH));
    this.gate.hide();
    this.gateFor = null;
    this.commitAt = null;
    this._setImmediate(id);
    this.chunks.update(trainD);
    this.biomesPassed++;
    this.transitioning = 3;
    this.bus.emit('biome:enter', { id, prev, data: this.biomes.data(id), seg, micro: seg.micro, secret: seg.secret, warped: true });
    return seg;
  }

  isTransitioning() {
    return this.transitioning > 0 || (this.gate.active && this.gate.d - (this._lastTrainD || 0) < 200);
  }
}
