// Engel yöneticisi: üretilen engel kayıtlarını görselleriyle eşler, davranışlarını günceller,
// çarpışma ve kıl payı testlerini yapar, düdükle kaçan yaratıkları ve çarpışma sonrası rahatlamayı yönetir.
import * as THREE from 'three';
import { laneX, GAME } from '../config/gameConfig.js';
import { obstacleState, hitTest, nearMissTest } from './ObstacleBehavior.js';
import { OBSTACLE_KINDS } from './ObstacleCatalog.js';
import { ObstacleFactory } from './ObstacleFactory.js';
import { kit } from '../biomes/kit.js';

const MAX_MARKERS = 16;

export class ObstacleManager {
  constructor(scene, bus, particles) {
    this.scene = scene;
    this.bus = bus;
    this.particles = particles;
    this.factory = new ObstacleFactory();
    this.group = new THREE.Group();
    this.group.name = 'obstacles';
    scene.add(this.group);
    this.list = [];
    // Düşen engel zemin işaretleri
    const ringGeo = new THREE.RingGeometry(1.2, 1.6, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this.markerMat = new THREE.MeshBasicMaterial({ color: 0xff3a3a, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
    this.markers = [];
    for (let i = 0; i < MAX_MARKERS; i++) {
      const m = new THREE.Mesh(ringGeo, this.markerMat);
      const inner = new THREE.Mesh(new THREE.CircleGeometry(1.0, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x400000, transparent: true, opacity: 0.55, depthWrite: false }));
      inner.position.y = -0.01;
      m.add(inner);
      m.visible = false;
      this.group.add(m);
      this.markers.push(m);
    }
    this.glowHalos = [];
    this.time = 0;
    this.hitsThisRun = 0;
  }

  reset() {
    for (const o of this.list) this._release(o);
    this.list.length = 0;
    for (const m of this.markers) m.visible = false;
  }

  add(spec) {
    const o = { ...spec, lanes: spec.lanes.slice(), rt: null, state: null, resolved: false, threatened: false, scared: false, scareT: 0, dissolved: false, dissolveT: 0, hitT: -1 };
    o.obj = this.factory.create(spec.type);
    o.obj.visible = true;
    o.obj.scale.setScalar(1);
    o.obj.rotation.set(0, 0, 0);
    if (spec.glow) {
      o.halo = kit.halo(0xff3a3a, 5, 0.9);
      o.halo.position.y = 2.2;
      o.obj.add(o.halo);
    }
    this.group.add(o.obj);
    this.list.push(o);
    return o;
  }

  _release(o) {
    if (o.halo) {
      o.obj.remove(o.halo);
      o.halo = null;
    }
    this.group.remove(o.obj);
    this.factory.release(o.obj);
  }

  /** Düdük: menzildeki korkutulabilir yaratıkları kaçır. */
  scare(trainD, range) {
    let n = 0;
    for (const o of this.list) {
      if (o.scared || o.resolved) continue;
      const kind = OBSTACLE_KINDS[o.type];
      if (!kind?.scareable) continue;
      const rem = o.d - trainD;
      if (rem > 0 && rem < range) {
        o.scared = true;
        o.scareT = 0;
        o.scareDir = o.state && o.state.x < 0 ? -1 : 1;
        n++;
        this.particles.glow.emit({ x: o.state?.x ?? 0, y: 2, z: -o.d, count: 18, speed: 5, spread: [1, 1, 1], color: 0xfff2a0, color2: 0xb88aff, life: 0.8, size: 0.4 });
      }
    }
    return n;
  }

  /** Çarpışma sonrası rahatlama: yakın engelleri eritir. */
  dissolveRange(d0, d1) {
    for (const o of this.list) {
      if (!o.resolved && !o.dissolved && o.d > d0 && o.d < d1) {
        o.dissolved = true;
        o.dissolveT = 0;
      }
    }
  }

  clearAfter(d) {
    this.list = this.list.filter((o) => {
      if (o.d >= d) {
        this._release(o);
        return false;
      }
      return true;
    });
  }

  /**
   * @returns {Array} bu karedeki olaylar: { type: 'hit'|'near', o }
   */
  update(dt, trainD, speed, path, events) {
    this.time += dt;
    const t = this.time;
    const trainLane = path.laneAt(trainD);
    let markerIdx = 0;
    const trainX = path.xAt(trainD);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const o = this.list[i];
      if (o.d < trainD - GAME.cleanupBehind) {
        this._release(o);
        this.list.splice(i, 1);
        continue;
      }
      const st = obstacleState(o, trainD, trainLane, dt);
      const obj = o.obj;
      obj.position.set(st.x, st.y, -st.d);
      obj.visible = st.visible;
      obj.userData.animate?.(st, t, dt);

      // Düşen engel işareti
      if (st.marker && st.y > 0.5 && markerIdx < MAX_MARKERS) {
        const m = this.markers[markerIdx++];
        m.visible = true;
        m.position.set(laneX(o.lanes[0]), 0.35, -o.d);
        const s = 0.8 + 0.3 * Math.sin(t * 10);
        m.scale.setScalar(s);
      }

      // Korkutulan yaratık kaçar
      if (o.scared) {
        o.scareT += dt;
        obj.position.x += o.scareDir * o.scareT * o.scareT * 14;
        obj.position.y += o.scareT * 8;
        obj.rotation.z = o.scareDir * o.scareT * 2;
        if (o.scareT > 1.2) obj.visible = false;
      }
      // Rahatlama: eriyip kaybolma
      if (o.dissolved) {
        o.dissolveT += dt;
        const s = Math.max(0.001, 1 - o.dissolveT * 2.5);
        obj.scale.setScalar(s);
        if (o.dissolveT < 0.05) this.particles.glow.emit({ x: st.x, y: 1.5, z: -st.d, count: 14, speed: 4, color: 0xbfe8ff, life: 0.7, size: 0.4 });
      }
      // Çarpılan engel parçalanır
      if (o.hitT >= 0) {
        o.hitT += dt;
        obj.scale.setScalar(Math.max(0.001, 1 - o.hitT * 3));
        obj.position.y += o.hitT * 6;
      }

      if (o.resolved) continue;

      // Tehdit kaydı (kıl payı için): son 0.7 saniyede trenin şeridindeydi
      const rem = o.d - trainD;
      if (st.active && rem > 0 && rem < speed * 0.75 && o.lanes.includes(trainLane) && !path.isTransitioning) o.threatened = true;

      // Ön tampon engele ulaştı
      if (rem <= 1.0) {
        o.resolved = true;
        if (o.scared || o.dissolved || o.behavior === 'illusion') {
          if (o.behavior === 'illusion') this._illusionPop(o, st);
          continue;
        }
        if (hitTest(st, o, trainX)) {
          o.hitT = 0;
          events.push({ type: 'hit', o });
        } else if (st.active && (o.threatened || nearMissTest(st, o, trainX))) {
          events.push({ type: 'near', o });
        }
      }
    }
    for (let i = markerIdx; i < MAX_MARKERS; i++) this.markers[i].visible = false;
  }

  _illusionPop(o, st) {
    o.hitT = 0;
    this.particles.glow.emit({ x: st.x, y: 1.5, z: -st.d, count: 20, speed: 4, color: 0xffe0a8, color2: 0xffffff, life: 0.6, size: 0.35 });
    this.bus.emit('obstacle:illusion', { o });
  }

  get count() {
    return this.list.length;
  }
}
