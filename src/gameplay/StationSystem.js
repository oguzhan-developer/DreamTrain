// Özel istasyonlar: üç şeritte üç farklı ödül kapısı. Oyuncu istasyona varmadan makaslarla şeridini seçer;
// tren hangi şeritten geçerse o ödülü alır.
import * as THREE from 'three';
import { laneX } from '../config/gameConfig.js';
import { kit } from '../biomes/kit.js';

const { part, PRIM } = kit;

export const STATION_REWARDS = {
  heal: { name: 'Can Yenileme', icon: '❤', color: 0xff4a7a },
  score: { name: 'Ekstra Skor', icon: '★', color: 0xffd36b },
  crystals: { name: 'Kristal Hazinesi', icon: '◆', color: 0x5fd8ff },
  biomeBonus: { name: 'Sonraki Biyom Bonusu', icon: '✦', color: 0xc08aff },
  shield: { name: 'Geçici Kalkan', icon: '⬢', color: 0x7affc8 },
};

function boardTexture(reward) {
  const info = STATION_REWARDS[reward];
  const c = '#' + new THREE.Color(info.color).getHexString();
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  g.fillStyle = 'rgba(16,12,30,0.85)';
  g.fillRect(0, 0, 512, 256);
  g.strokeStyle = c;
  g.lineWidth = 10;
  g.strokeRect(8, 8, 496, 240);
  g.fillStyle = c;
  g.font = 'bold 110px Nunito, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(info.icon, 256, 100);
  g.fillStyle = '#ffffff';
  g.font = 'bold 40px Nunito, sans-serif';
  g.fillText(info.name, 256, 200);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class StationSystem {
  constructor(scene, bus) {
    this.scene = scene;
    this.bus = bus;
    this.stations = [];
    this.textures = {};
    this.frame = kit.merge([
      part(PRIM.box, 0xe8e0d0, { p: [0, 0.3, 0], s: [15, 0.4, 8] }),
      ...[-6, -2, 2, 6].map((x) => part(PRIM.cyl, 0xd8c8a8, { p: [x, 3.2, 0], s: [0.45, 6, 0.45] })),
      part(PRIM.box, 0x6a4a8a, { p: [0, 6.4, 0], s: [15.5, 0.6, 3] }),
      part(PRIM.coneLow, 0x8a5ab0, { p: [0, 7.6, 0], s: [9, 2, 3.2] }),
    ]);
  }

  reset() {
    for (const s of this.stations) this.scene.remove(s.group);
    this.stations.length = 0;
  }

  tex(reward) {
    if (!this.textures[reward]) this.textures[reward] = boardTexture(reward);
    return this.textures[reward];
  }

  add(spec) {
    const g = new THREE.Group();
    g.position.z = -spec.d;
    const frame = new THREE.Mesh(this.frame, kit.std());
    g.add(frame);
    spec.rewards.forEach((r, lane) => {
      const info = STATION_REWARDS[r];
      const board = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), new THREE.MeshBasicMaterial({ map: this.tex(r), transparent: true }));
      board.position.set(laneX(lane), 5.0, 1.55);
      const arch = kit.glowMesh([part(new THREE.TorusGeometry(1.9, 0.12, 8, 32, Math.PI), info.color, { p: [laneX(lane), 0.4, 1.2] })], 2.6);
      g.add(board, arch);
    });
    const title = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.2), new THREE.MeshBasicMaterial({ map: kit.textTexture('RÜYA İSTASYONU', { w: 1024, h: 160, font: 'bold 96px Cinzel, serif', color: '#ffe8b0' }), transparent: true }));
    title.position.set(0, 7.3, 1.65);
    g.add(title);
    this.scene.add(g);
    const st = { ...spec, group: g, done: false, announced: false };
    this.stations.push(st);
    return st;
  }

  clearAfter(d) {
    this.stations = this.stations.filter((s) => {
      if (s.d >= d) {
        this.scene.remove(s.group);
        return false;
      }
      return true;
    });
  }

  /** @returns {Array} { station, reward } */
  update(dt, trainD, path, out) {
    for (let i = this.stations.length - 1; i >= 0; i--) {
      const s = this.stations[i];
      const rem = s.d - trainD;
      if (!s.announced && rem < 260) {
        s.announced = true;
        this.bus.emit('station:approach', { rewards: s.rewards, d: s.d });
      }
      if (!s.done && rem <= 0) {
        s.done = true;
        const lane = path.laneAt(trainD);
        out.push({ station: s, reward: s.rewards[lane], lane });
      }
      if (rem < -40) {
        this.scene.remove(s.group);
        s.group.traverse((o) => {
          if (o.isMesh && o.geometry !== this.frame && !o.geometry.userData.shared) o.geometry.dispose();
        });
        this.stations.splice(i, 1);
      }
    }
  }
}
