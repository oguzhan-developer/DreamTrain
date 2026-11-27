// Biyom yöneticisi: biyom görsellerini (tembel inşa), mevcut/sonraki biyomu ve geçiş durumunu yönetir.
// Palet karışımı burada hesaplanır; EnvironmentManager sonucu gökyüzü/sis/ışık/zemine uygular.
import * as THREE from 'three';
import { getBiomeData } from '../config/biomeConfig.js';
import { BIOME_CLASSES } from '../biomes/index.js';

const COLOR_KEYS = ['skyTop', 'skyHorizon', 'skyBottom', 'sunColor', 'fogColor', 'hemiSky', 'hemiGround', 'dirColor'];
const NUM_KEYS = ['sunSize', 'sunGlow', 'stars', 'cloudiness', 'fogDensity', 'hemiIntensity', 'dirIntensity', 'exposure', 'bloom'];

export function makePalette(data) {
  const p = {};
  for (const k of COLOR_KEYS) p[k] = new THREE.Color(data[k]);
  for (const k of NUM_KEYS) p[k] = data[k];
  p.sunDir = new THREE.Vector3(...data.sunDir).normalize();
  return p;
}

export function copyPalette(out, a) {
  for (const k of COLOR_KEYS) out[k].copy(a[k]);
  for (const k of NUM_KEYS) out[k] = a[k];
  out.sunDir.copy(a.sunDir);
  return out;
}

export function lerpPalette(out, a, b, t) {
  for (const k of COLOR_KEYS) out[k].copy(a[k]).lerp(b[k], t);
  for (const k of NUM_KEYS) out[k] = a[k] + (b[k] - a[k]) * t;
  out.sunDir.copy(a.sunDir).lerp(b.sunDir, t).normalize();
  return out;
}

export class BiomeManager {
  constructor(scene, bus) {
    this.scene = scene;
    this.bus = bus;
    this.visuals = new Map();
    this.palettes = new Map();
    this.current = null; // biyom id
    this.next = null;
    this.state = makePalette(getBiomeData('clouds').palette);
    this.from = makePalette(getBiomeData('clouds').palette);
    this.transition = null; // { from, to, t, dur }
    this.quality = 1;
  }

  palette(id) {
    if (!this.palettes.has(id)) this.palettes.set(id, makePalette(getBiomeData(id).palette));
    return this.palettes.get(id);
  }

  data(id) {
    return getBiomeData(id);
  }

  /** Biyom görseli (gerekirse inşa edilir). */
  visual(id) {
    let v = this.visuals.get(id);
    if (!v) {
      const Cls = BIOME_CLASSES[id];
      if (!Cls) {
        console.warn(`[BiomeManager] "${id}" için görsel modül bulunamadı.`);
        return null;
      }
      v = new Cls(id, this.scene);
      v.quality = this.quality;
      v.build();
      this.visuals.set(id, v);
    }
    return v;
  }

  /** Geçişsiz anında biyom ayarla (başlangıç, warp). */
  setImmediate(id) {
    for (const [vid, v] of this.visuals) if (vid !== id) v.setVisible(false);
    this.current = id;
    this.next = null;
    this.transition = null;
    copyPalette(this.state, this.palette(id));
    const v = this.visual(id);
    if (v) {
      v.setVisible(true);
      v.revealAll();
    }
  }

  /** Kapı yaklaşırken sonraki biyomu hazırla. */
  prepareNext(id, gateZ) {
    if (this.next === id) return;
    this.next = id;
    const v = this.visual(id);
    if (v && id !== this.current) {
      v.setVisible(true);
      v.setFarVisible(false);
      v.hideBeyond(gateZ + 32);
    }
  }

  /** Kapıdan geçildi: palet geçişini başlat. */
  enterNext(gateZ, duration = 3.2) {
    const id = this.next;
    if (!id) return null;
    const prev = this.current;
    copyPalette(this.from, this.state);
    this.transition = { to: this.palette(id), t: 0, dur: duration, prev };
    this.current = id;
    this.next = null;
    const v = this.visual(id);
    if (v) {
      v.setVisible(true);
      v.setFarVisible(true);
      v.startReveal(gateZ + 32, 380);
    }
    const old = this.visuals.get(prev);
    if (old && prev !== id) old.setFarVisible(false);
    return { prev, id };
  }

  update(dt, t, view) {
    if (this.transition) {
      const tr = this.transition;
      tr.t += dt;
      const k = Math.min(1, tr.t / tr.dur);
      const e = k * k * (3 - 2 * k);
      lerpPalette(this.state, this.from, tr.to, e);
      if (k >= 1) this.transition = null;
    }
    for (const [id, v] of this.visuals) {
      if (!v.visible) continue;
      // eski biyomun bütün chunk'ları temizlendiyse gizle
      if (id !== this.current && id !== this.next && !v.inUse) {
        v.setVisible(false);
        continue;
      }
      v.update(dt, t, view);
    }
  }

  setQuality(q) {
    this.quality = q;
    for (const v of this.visuals.values()) v.quality = q;
  }

  /** Bir biyomun gösterisini oluştur. */
  createSpectacle(view) {
    const v = this.visuals.get(this.current);
    return v ? v.createSpectacle(view) : null;
  }
}
