// Olay yöneticisi: Dream Director'ın başlattığı atmosferik olayların görsellerini ve oynanış olaylarının
// çalışma zamanı etkilerini (hız tüneli, karanlık geçit, hayalet tren...) uygular.
import * as THREE from 'three';
import { kit } from '../biomes/kit.js';
import { buildSkyWhale } from '../biomes/clouds/index.js';

const { part, PRIM } = kit;

function silhouette(obj, color, glowColor = null) {
  const mat = new THREE.MeshBasicMaterial({ color, fog: false });
  const glow = glowColor ? new THREE.MeshBasicMaterial({ color: new THREE.Color(glowColor).multiplyScalar(2), fog: false }) : null;
  obj.traverse((o) => {
    if (!o.isMesh) return;
    const isGlow = o.material && o.material.type === 'MeshBasicMaterial';
    o.material = isGlow && glow ? glow : mat;
  });
  return obj;
}

function farFog(env, k = 0.55) {
  return env.fog.color.clone().lerp(new THREE.Color(0x000000), 1 - k);
}

export class EventDirector {
  constructor(bus, ctx) {
    this.bus = bus;
    this.ctx = ctx; // { scene, particles, env, biomes, camera, trainPos(), speed(), difficulty, scoring, view() }
    this.active = new Map();
    bus.on('atmo:start', ({ def }) => this.startAtmo(def));
    bus.on('atmo:end', ({ def }) => this.end(def.id));
    bus.on('event:start', ({ def, plan }) => {
      if (!def.encounter) this.startGameplay(def, plan);
    });
    bus.on('event:end', ({ def }) => {
      if (!def.encounter) this.end(def.id);
    });
  }

  reset() {
    for (const id of [...this.active.keys()]) this.end(id);
  }

  end(id) {
    const fx = this.active.get(id);
    if (!fx) return;
    try {
      fx.end?.();
    } catch (err) {
      console.error(err);
    }
    this.active.delete(id);
  }

  _add(id, fx) {
    this.end(id);
    this.active.set(id, fx);
  }

  // ---------------------------------------------------------------- atmosferik
  startAtmo(def) {
    const c = this.ctx;
    const make = this[`atmo_${def.id}`];
    if (!make) return;
    try {
      const fx = make.call(this, c, def);
      if (fx) this._add(def.id, fx);
      const text = def.id === 'spectacle' ? SPECTACLE_NAMES[c.biomes.current] || def.name : def.name;
      this.bus.emit('banner', { text, kind: 'atmo', rarity: def.rarity });
    } catch (err) {
      console.error('[EventDirector] atmosferik olay hatası:', def.id, err);
    }
  }

  atmo_spectacle(c) {
    const sp = c.biomes.createSpectacle(c.view());
    if (!sp) return null;
    return { update: (dt) => sp.update(dt), end: () => sp.dispose() };
  }

  atmo_giantCreature(c) {
    const biome = c.biomes.current;
    const flying = !['ocean', 'ice'].includes(biome);
    const col = farFog(c.env, 0.45);
    let obj;
    if (flying && Math.random() < 0.5) {
      obj = silhouette(buildSkyWhale(3.2), col, 0xaef4ff);
    } else {
      // dev uzun boyunlu yaratık silüeti
      obj = new THREE.Group();
      obj.add(new THREE.Mesh(kit.merge([part(PRIM.sphere, 0xffffff, { s: [30, 20, 50] }), part(PRIM.capsule, 0xffffff, { p: [0, 30, -28], r: [-0.6, 0, 0], s: [6, 40, 6] }), part(PRIM.sphere, 0xffffff, { p: [0, 52, -44], s: [10, 8, 14] }), ...[-12, 12].flatMap((x) => [part(PRIM.capsule, 0xffffff, { p: [x, -22, -14], s: [6, 26, 6] }), part(PRIM.capsule, 0xffffff, { p: [x, -22, 14], s: [6, 26, 6] })])]), new THREE.MeshBasicMaterial({ color: col, fog: false })));
      obj.add(new THREE.Mesh(kit.merge([part(PRIM.sphere, 0xffffff, { p: [-3, 54, -50], s: 2 }), part(PRIM.sphere, 0xffffff, { p: [3, 54, -50], s: 2 })]), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2c0).multiplyScalar(2), fog: false })));
    }
    const side = Math.random() < 0.5 ? -1 : 1;
    let t = 0;
    const dur = 16;
    c.scene.add(obj);
    this.bus.emit('sfx', { id: flying ? 'whaleSong' : 'roar' });
    return {
      update: (dt) => {
        t += dt;
        const k = t / dur;
        const cam = c.camera.position;
        obj.position.set(side * (-420 + k * 840), flying ? 90 + Math.sin(t * 0.4) * 10 : 20, cam.z - 520);
        obj.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        obj.userData.animate?.(t);
        return t < dur;
      },
      end: () => c.scene.remove(obj),
    };
  }

  atmo_meteorShower(c) {
    const heads = [];
    let t = 0;
    let spawn = 0;
    this.bus.emit('sfx', { id: 'whoosh' });
    return {
      update: (dt) => {
        t += dt;
        spawn -= dt;
        const cam = c.camera.position;
        if (t < 10 && spawn <= 0) {
          spawn = 0.12 + Math.random() * 0.2;
          heads.push({ x: cam.x + (Math.random() - 0.5) * 500, y: 140 + Math.random() * 80, z: cam.z - 250 - Math.random() * 300, vx: (Math.random() < 0.5 ? -1 : 1) * (60 + Math.random() * 40), vy: -40 - Math.random() * 30, vz: 10, life: 1.6 });
        }
        for (let i = heads.length - 1; i >= 0; i--) {
          const h = heads[i];
          h.life -= dt;
          h.x += h.vx * dt;
          h.y += h.vy * dt;
          h.z += h.vz * dt;
          c.particles.glow.emit({ x: h.x, y: h.y, z: h.z, count: 2, speed: 0.5, color: 0xfff0d0, color2: 0xffa060, life: 0.6, size: 4, sizeEnd: 0.3, drag: 2 });
          if (h.life <= 0) heads.splice(i, 1);
        }
        return t < 12;
      },
    };
  }

  atmo_distantCity(c) {
    const g = new THREE.Group();
    const col = farFog(c.env, 0.4);
    const parts = [];
    const glowParts = [];
    for (let i = 0; i < 26; i++) {
      const w = 14 + Math.random() * 18;
      const h = 60 + Math.random() * 180;
      const x = (i - 13) * 26 + Math.random() * 10;
      parts.push(part(PRIM.box, 0xffffff, { p: [x, h / 2, Math.random() * 30], s: [w, h, w] }));
      if (Math.random() < 0.7) parts.push(part(PRIM.coneLow, 0xffffff, { p: [x, h + 12, 0], s: [w * 0.6, 24, w * 0.6] }));
      for (let k = 0; k < 6; k++) glowParts.push(part(PRIM.box, 0xffffff, { p: [x + (Math.random() - 0.5) * w * 0.7, Math.random() * h, w / 2 + 0.5], s: [2, 2, 0.5] }));
    }
    g.add(new THREE.Mesh(kit.merge(parts), new THREE.MeshBasicMaterial({ color: col, fog: false })));
    g.add(new THREE.Mesh(kit.merge(glowParts), new THREE.MeshBasicMaterial({ color: new THREE.Color(c.env.fog.color).lerp(new THREE.Color(0xffe8a0), 0.6).multiplyScalar(1.6), fog: false })));
    const side = Math.random() < 0.5 ? -1 : 1;
    c.scene.add(g);
    let t = 0;
    const dur = 16;
    return {
      update: (dt) => {
        t += dt;
        const rise = Math.min(1, t / 4) * Math.min(1, (dur - t) / 3);
        g.position.set(side * 260 + c.camera.position.x, -260 + rise * 230, c.camera.position.z - 700);
        return t < dur;
      },
      end: () => c.scene.remove(g),
    };
  }

  atmo_skyShift(c) {
    const sky = c.env.sky;
    const hue = Math.random();
    sky.uniforms.uTint.value.setHSL(hue, 0.6, 0.55);
    sky.tintTarget = 0.35;
    sky.auroraTarget = 1;
    sky.uniforms.uAuroraColor.value.setHSL((hue + 0.4) % 1, 0.9, 0.6);
    return {
      update: () => true,
      end: () => {
        sky.tintTarget = 0;
        sky.auroraTarget = 0;
      },
    };
  }

  atmo_lightPortal(c) {
    const g = new THREE.Group();
    g.add(kit.glowMesh([part(new THREE.TorusGeometry(60, 3, 12, 80), 0xfff2c0)], 2.2));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(58, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xbfe8ff).multiplyScalar(1.4), transparent: true, opacity: 0.25, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    g.add(disc);
    g.traverse((o) => {
      if (o.material) o.material.fog = false;
    });
    const side = Math.random() < 0.5 ? -1 : 1;
    c.scene.add(g);
    let t = 0;
    const dur = 12;
    this.bus.emit('sfx', { id: 'chime' });
    return {
      update: (dt) => {
        t += dt;
        const open = Math.min(1, t / 2) * Math.min(1, (dur - t) / 2);
        g.scale.setScalar(Math.max(0.01, open));
        g.rotation.z = t * 0.3;
        g.position.set(c.camera.position.x + side * 140, 150, c.camera.position.z - 600);
        if (Math.random() < 0.3) c.particles.glow.emit({ x: g.position.x + (Math.random() - 0.5) * 100, y: g.position.y + (Math.random() - 0.5) * 100, z: g.position.z, count: 3, speed: 8, color: 0xfff2c0, life: 1.5, size: 6 });
        return t < dur;
      },
      end: () => c.scene.remove(g),
    };
  }

  atmo_collapse(c) {
    const g = new THREE.Group();
    const col = farFog(c.env, 0.4);
    const mat = new THREE.MeshBasicMaterial({ color: col, fog: false });
    const blocks = [];
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(30 - i, 18, 30 - i), mat);
      m.position.set(0, 9 + i * 18, 0);
      g.add(m);
      blocks.push({ m, vx: (Math.random() - 0.5) * 20, vy: 0, vr: (Math.random() - 0.5) * 1.4 });
    }
    const side = Math.random() < 0.5 ? -1 : 1;
    c.scene.add(g);
    let t = 0;
    return {
      update: (dt) => {
        t += dt;
        g.position.set(c.camera.position.x + side * 220, -40, c.camera.position.z - 650);
        if (t > 2.5) {
          if (t - dt <= 2.5) this.bus.emit('sfx', { id: 'rumble' });
          for (const b of blocks) {
            b.vy -= 30 * dt;
            b.m.position.x += b.vx * dt;
            b.m.position.y += b.vy * dt;
            b.m.rotation.z += b.vr * dt;
          }
          if (Math.random() < 0.4) c.particles.soft.emit({ x: g.position.x + (Math.random() - 0.5) * 60, y: 20 + Math.random() * 40, z: g.position.z, count: 3, speed: 6, color: col.getHex(), life: 3, size: 20, sizeEnd: 50, alpha: 0.5, gravity: -1 });
        }
        return t < 12;
      },
      end: () => c.scene.remove(g),
    };
  }

  // ---------------------------------------------------------------- oynanış olayları
  startGameplay(def, plan) {
    const c = this.ctx;
    this.bus.emit('banner', { text: def.name, kind: 'event', rarity: def.rarity, hint: GAMEPLAY_HINTS[def.id] });
    let fx = null;
    switch (def.id) {
      case 'speedTunnel': {
        c.difficulty.speedMultTarget = def.speedMult || 1.3;
        c.scoring.setBonus('tunnel', def.scoreMult || 2);
        c.particles.ambient.setDensity(2.2);
        c.cam.fovExtra = 8;
        fx = {
          update: () => true,
          end: () => {
            c.difficulty.speedMultTarget = 1;
            c.scoring.setBonus('tunnel', 1);
            c.particles.ambient.setDensity(1);
            c.cam.fovExtra = 0;
          },
        };
        break;
      }
      case 'darkPassage':
        c.env.darknessTarget = 1;
        fx = { update: () => true, end: () => (c.env.darknessTarget = 0) };
        break;
      case 'crystalRain': {
        fx = {
          update: () => {
            const p = c.trainPos();
            if (Math.random() < 0.5) c.particles.glow.emit({ x: p.x + (Math.random() - 0.5) * 40, y: 25, z: p.z - 30 - Math.random() * 60, count: 2, speed: 1, dir: [0, -6, 0], color: 0x9fe8ff, color2: 0xffd36b, life: 2, size: 0.6, gravity: 6 });
            return true;
          },
        };
        break;
      }
      case 'ghostTrain': {
        const loco = silhouette(new THREE.Group().add(new THREE.Mesh(kit.merge([part(PRIM.box, 0xffffff, { p: [0, 2, 0], s: [2.6, 3, 30] }), part(PRIM.cyl, 0xffffff, { p: [0, 4, -12], s: [0.6, 2, 0.6] })]), kit.ghostMaterial())), 0x9affd8);
        loco.traverse((o) => {
          if (o.isMesh) o.material = kit.ghostMaterial();
        });
        const side = Math.random() < 0.5 ? -1 : 1;
        c.scene.add(loco);
        let t = 0;
        fx = {
          update: (dt) => {
            t += dt;
            const p = c.trainPos();
            loco.position.set(side * 12, 0, p.z - 120 + t * 14);
            return true;
          },
          end: () => c.scene.remove(loco),
        };
        break;
      }
      default:
        break;
    }
    if (fx) this._add(def.id, fx);
    void plan;
  }

  update(dt) {
    for (const [id, fx] of this.active) {
      let alive = true;
      try {
        alive = fx.update(dt) !== false;
      } catch (err) {
        console.error('[EventDirector] güncelleme hatası:', id, err);
        alive = false;
      }
      if (!alive) this.end(id);
    }
  }
}

export const GAMEPLAY_HINTS = {
  crystalRain: 'Kristaller her şeritte!',
  goldenConvoy: 'Altın yolcuları takip et',
  ghostTrain: 'Hayalet yolcular için DÜDÜK çal',
  speedTunnel: 'Hız ×1.3 · Skor ×2',
  darkPassage: 'Yalnızca farın aydınlatıyor',
  dreamChain: 'Işık kürelerini sırayla topla',
  riskRoute: 'Risk mi, güven mi?',
  specialStation: 'İstasyona varmadan şeridini seç',
  secretPassage: 'Bir fısıltı… Düdük çal ve portala gir',
};

export const SPECTACLE_NAMES = {
  clouds: 'Dev Gökyüzü Balinası', desert: 'Ufuktaki Kum Fırtınası', neon: 'Işıklı Dron Gösterisi', ocean: 'Derinlerden Gelen Dev',
  cosmic: 'Yükselen Gezegen', forest: 'Ateş Böceklerinin Uçuşu', ice: 'Parçalanan Buz Dağı', library: 'Kitap Sürüsü',
  volcano: 'Volkan Patlaması', garden: 'Kelebek Bulutu', time: 'Saat Kulesinin Çanı', origami: 'Origami Ejderhası',
};
