// Prosedürel model kiti: biyom, yolcu ve engel inşa fonksiyonlarına verilen ortak yardımcılar.
import * as THREE from 'three';
import { part, merge, PRIM, vcStandard, vcBasic, flatten, glowTexture, textTexture, cachedMaterial } from '../core/AssetManager.js';

const sharedStd = () => cachedMaterial('kit:std', () => vcStandard({ roughness: 0.7, metalness: 0.08 }));
const sharedMetal = () => cachedMaterial('kit:metal', () => vcStandard({ roughness: 0.35, metalness: 0.75 }));
const sharedFlat = () => cachedMaterial('kit:flat', () => vcStandard({ roughness: 0.85, metalness: 0, flatShading: true }));

function glowMaterial(intensity = 2) {
  return cachedMaterial(`kit:glow:${intensity}`, () => {
    const m = vcBasic({ toneMapped: true });
    m.color.setScalar(intensity);
    return m;
  });
}

function ghostMaterial() {
  return cachedMaterial('kit:ghost', () => {
    const m = vcBasic({ transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
    m.color.setScalar(1.6);
    return m;
  });
}

function haloMaterial(color, opacity = 0.8) {
  return cachedMaterial(`kit:halo:${color}:${opacity}`, () => new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
}

/** Parçalardan tek mesh. */
function mesh(parts, { metal = false, flat = false, material = null } = {}) {
  const g = merge(parts);
  const m = new THREE.Mesh(g, material || (metal ? sharedMetal() : flat ? sharedFlat() : sharedStd()));
  m.castShadow = false;
  return m;
}

function glowMesh(parts, intensity = 2) {
  return new THREE.Mesh(merge(parts), glowMaterial(intensity));
}

function halo(color, size = 3, opacity = 0.8) {
  const s = new THREE.Sprite(haloMaterial(color, opacity));
  s.scale.set(size, size, 1);
  return s;
}

/**
 * Temel yolcu figürü parçaları (≈1.7 m). Aksesuarlar biyom modüllerinde eklenir.
 * @param {object} o { body, skin, legs, head, scale, pose }
 */
function personParts({ body = 0x4a7ad8, skin = 0xf2c9a0, legs = 0x2a2a3a, head = null, scale = 1, wide = 1 } = {}) {
  const s = scale;
  return [
    part(PRIM.capsule, legs, { p: [-0.13 * s, 0.42 * s, 0], s: [0.2 * s, 0.32 * s, 0.2 * s] }),
    part(PRIM.capsule, legs, { p: [0.13 * s, 0.42 * s, 0], s: [0.2 * s, 0.32 * s, 0.2 * s] }),
    part(PRIM.capsule, body, { p: [0, 1.0 * s, 0], s: [0.48 * s * wide, 0.42 * s, 0.34 * s] }),
    part(PRIM.capsule, body, { p: [-0.33 * s * wide, 1.02 * s, 0], r: [0, 0, 0.25], s: [0.13 * s, 0.38 * s, 0.13 * s] }),
    part(PRIM.capsule, body, { p: [0.33 * s * wide, 1.02 * s, 0], r: [0, 0, -0.25], s: [0.13 * s, 0.38 * s, 0.13 * s] }),
    part(PRIM.sphere, head ?? skin, { p: [0, 1.55 * s, 0], s: 0.42 * s }),
  ];
}

/** Uyarı şeritli kutu parçaları (bariyerler için). */
function stripeParts(w, h, d, colA = 0xffd23a, colB = 0x1a1a1a, n = 5, at = [0, 0, 0]) {
  const parts = [];
  const sw = w / n;
  for (let i = 0; i < n; i++) {
    parts.push(part(PRIM.box, i % 2 ? colB : colA, { p: [at[0] - w / 2 + sw * (i + 0.5), at[1], at[2]], s: [sw, h, d] }));
  }
  return parts;
}

export const kit = {
  THREE,
  part,
  merge,
  PRIM,
  vcStandard,
  vcBasic,
  flatten,
  glowTexture,
  textTexture,
  cachedMaterial,
  mesh,
  glowMesh,
  glowMaterial,
  ghostMaterial,
  halo,
  personParts,
  stripeParts,
  std: sharedStd,
  metal: sharedMetal,
  flatMat: sharedFlat,
};
