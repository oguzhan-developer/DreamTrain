// Risk–ödül rotaları: yol tabelaları, riskli bölüm ayırıcı çitleri ve rota tamamlama bonusu.
import * as THREE from 'three';
import { laneX } from '../config/gameConfig.js';
import { kit } from '../biomes/kit.js';

const MAX_POSTS = 160;
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export class RiskRewardSystem {
  constructor(scene, bus) {
    this.scene = scene;
    this.bus = bus;
    this.signs = [];
    this.sections = [];
    this.posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.09, 1.2, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_POSTS);
    this.posts.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_POSTS * 3), 3);
    this.posts.frustumCulled = false;
    for (let i = 0; i < MAX_POSTS; i++) this.posts.setMatrixAt(i, ZERO);
    scene.add(this.posts);
    this.postUsed = new Array(MAX_POSTS).fill(false);
    this.signTex = {};
    this._m = new THREE.Matrix4();
    this._c = new THREE.Color();
  }

  reset() {
    for (const s of this.signs) this.scene.remove(s.group);
    this.signs.length = 0;
    for (const sec of this.sections) this._freePosts(sec);
    this.sections.length = 0;
  }

  _tex(text, style) {
    const key = text + style;
    if (!this.signTex[key]) {
      const risk = style === 'risk';
      this.signTex[key] = kit.textTexture(text, { w: 512, h: 160, font: 'bold 64px Nunito, sans-serif', color: risk ? '#ffffff' : '#0a2a1a', bg: risk ? '#d8283a' : '#7affc8' });
    }
    return this.signTex[key];
  }

  addSign(spec) {
    const g = new THREE.Group();
    const side = spec.lane === 0 ? -1 : spec.lane === 2 ? 1 : 0;
    const x = side === 0 ? 0 : laneX(spec.lane) + side * 3.4;
    g.position.set(x, 0, -spec.d);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.15), new THREE.MeshBasicMaterial({ map: this._tex(spec.text, spec.style) }));
    board.position.y = 4.2;
    const post = kit.mesh([kit.part(kit.PRIM.cyl, 0x3a3a44, { p: [0, 1.8, -0.05], s: [0.18, 3.6, 0.18] })], { metal: true });
    const arrow = kit.glowMesh([kit.part(kit.PRIM.cone, spec.style === 'risk' ? 0xff3a4a : 0x7affc8, { p: [-side * 1.0, 4.2, 0.05], r: [0, 0, side ? (side > 0 ? Math.PI / 2 : -Math.PI / 2) : Math.PI], s: [0.4, 0.5, 0.1] })], 2.5);
    g.add(board, post, arrow);
    this.scene.add(g);
    this.signs.push({ ...spec, group: g });
  }

  addSection(spec) {
    const sec = { ...spec, posts: [], inRisk: true, checked: false, started: false };
    const x = (laneX(spec.safe) + laneX(1)) / 2;
    this._c.set(0xff3a4a).multiplyScalar(2.2);
    for (let d = spec.d0; d < spec.d1; d += 7) {
      const i = this.postUsed.indexOf(false);
      if (i < 0) break;
      this.postUsed[i] = true;
      sec.posts.push(i);
      this._m.makeTranslation(x, 0.6, -d);
      this.posts.setMatrixAt(i, this._m);
      this.posts.setColorAt(i, this._c);
    }
    this.posts.instanceMatrix.needsUpdate = true;
    this.posts.instanceColor.needsUpdate = true;
    this.sections.push(sec);
  }

  _freePosts(sec) {
    for (const i of sec.posts) {
      this.posts.setMatrixAt(i, ZERO);
      this.postUsed[i] = false;
    }
    sec.posts.length = 0;
    this.posts.instanceMatrix.needsUpdate = true;
  }

  clearAfter(d) {
    this.signs = this.signs.filter((s) => {
      if (s.d >= d) {
        this.scene.remove(s.group);
        return false;
      }
      return true;
    });
    this.sections = this.sections.filter((s) => {
      if (s.d0 >= d) {
        this._freePosts(s);
        return false;
      }
      return true;
    });
  }

  update(dt, trainD, path) {
    for (let i = this.signs.length - 1; i >= 0; i--) {
      const s = this.signs[i];
      if (s.d < trainD - 40) {
        this.scene.remove(s.group);
        this.signs.splice(i, 1);
      }
    }
    for (let i = this.sections.length - 1; i >= 0; i--) {
      const sec = this.sections[i];
      if (trainD >= sec.d0 && trainD < sec.d1) {
        if (!sec.started) {
          sec.started = true;
          sec.inRisk = path.laneAt(trainD) !== sec.safe;
          this.bus.emit('risk:enter', { risky: sec.inRisk });
        }
        if (path.laneAt(trainD) === sec.safe) sec.inRisk = false;
      }
      if (!sec.checked && trainD >= sec.d1) {
        sec.checked = true;
        this.bus.emit('risk:complete', { risky: sec.inRisk });
      }
      if (trainD > sec.d1 + 40) {
        this._freePosts(sec);
        this.sections.splice(i, 1);
      }
    }
  }
}
