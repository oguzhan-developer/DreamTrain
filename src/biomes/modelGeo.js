// Biyomların Blender modellerini InstancedMesh'e hazırlayan ortak yardımcılar.
// Model materyal yuvaları (palet adları) köşe rengine çevrilip tek geometride birleşir.
import * as THREE from 'three';
import { kit } from './kit.js';
import { modelGeometries } from '../core/AssetManager.js';

const { part, merge } = kit;

/** Köşe renklerini çarpar (1'in üstü → HDR, bloom ile parlar). */
export function boost(geo, k) {
  const a = geo.attributes.color.array;
  for (let i = 0; i < a.length; i++) a[i] *= k;
  return geo;
}

/**
 * Blender modelini materyal yuvası başına renklenmiş tek geometriye çevirir (InstancedMesh için).
 * @param {string} name model adı
 * @param {object} pal yuva → renk (biyom paleti)
 * @param {{lod?:number, colors?:object, mul?:object, t?:object}} o colors: yuva → renk, mul: yuva → parlaklık çarpanı
 * @returns {THREE.BufferGeometry} model yoksa boş geometri
 */
export function modelGeo(name, pal, { lod = 0, colors = {}, mul = {}, t = {} } = {}) {
  const geos = modelGeometries(name, lod);
  if (!geos) return new THREE.BufferGeometry();
  const parts = [];
  for (const [slot, g] of Object.entries(geos)) {
    const p = part(g, colors[slot] ?? pal[slot] ?? 0xffffff, t);
    g.dispose();
    if (mul[slot]) boost(p, mul[slot]);
    parts.push(p);
  }
  return merge(parts);
}

/** Uzak katman için: sahte güneş gölgelemesi + sis rengine karışma (MeshBasic, sis kapalı). */
export function shadeFar(geo, fog, mix, { base = 0.6, sun = [0.35, 0.75, 0.55] } = {}) {
  const c = geo.attributes.color;
  const n = geo.attributes.normal;
  if (!c) return geo;
  const L = new THREE.Vector3(...sun).normalize();
  const f = new THREE.Color(fog);
  for (let i = 0; i < c.count; i++) {
    const d = Math.max(0, n.getX(i) * L.x + n.getY(i) * L.y + n.getZ(i) * L.z);
    const k = base + (1 - base) * d;
    c.setXYZ(i, c.getX(i) * k * (1 - mix) + f.r * mix, c.getY(i) * k * (1 - mix) + f.g * mix, c.getZ(i) * k * (1 - mix) + f.b * mix);
  }
  c.needsUpdate = true;
  return geo;
}
