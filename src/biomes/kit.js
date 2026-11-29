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
function personParts({ body = 0x4a7ad8, skin = 0xf2c9a0, legs = 0x2a2a3a, head = null, scale = 1, wide = 1, pose = 'stand', face = head == null, shoes = 0x2a2020 } = {}) {
  const s = scale;
  // ilk iki öğe her zaman bacaklardır (ayakkabılarla birlikte tek parça): bazı modeller slice(2) ile bacakları atar
  const leg = (x) => {
    if (pose === 'sit') {
      // oturuş: uyluk öne yatay, baldır dik, ayak yerde
      return merge([
        part(PRIM.capsule, legs, { p: [x * s, 0.62 * s, 0.17 * s], r: [Math.PI / 2, 0, 0], s: [0.21 * s, 0.26 * s, 0.21 * s] }),
        part(PRIM.capsule, legs, { p: [x * s, 0.29 * s, 0.36 * s], s: [0.19 * s, 0.44 * s, 0.19 * s] }),
        part(PRIM.sphere, shoes, { p: [x * s, 0.0, 0.42 * s], s: [0.15 * s, 0.1 * s, 0.26 * s] }),
      ]);
    }
    return merge([
      part(PRIM.capsule, legs, { p: [x * s, 0.42 * s, 0], s: [0.2 * s, 0.32 * s, 0.2 * s] }),
      part(PRIM.sphere, shoes, { p: [x * s, 0.06 * s, 0.05 * s], s: [0.16 * s, 0.11 * s, 0.27 * s] }),
    ]);
  };
  const out = [
    leg(-0.13),
    leg(0.13),
    part(PRIM.capsule, body, { p: [0, 1.0 * s, 0], s: [0.48 * s * wide, 0.42 * s, 0.34 * s] }),
    // kollar omuzdan çıkar: omuzda küçük küre (aynı parçada), kol gövdeye paralel iner; oturuşta öne/aşağı uzanıp dizde biter
    ...[-1, 1].map((x) =>
      merge([
        pose === 'sit'
          ? part(PRIM.capsule, body, { p: [x * 0.255 * s * wide, 1.045 * s, 0.135 * s], r: [-0.5, 0, x * 0.05], s: [0.13 * s, 0.28 * s, 0.13 * s] })
          : part(PRIM.capsule, body, { p: [x * 0.255 * s * wide, 1.06 * s, 0], r: [0, 0, x * 0.055], s: [0.13 * s, 0.28 * s, 0.13 * s] }),
        part(PRIM.sphere, body, { p: [x * 0.24 * s * wide, 1.28 * s, 0], s: 0.15 * s }),
      ]),
    ),
    part(PRIM.sphere, head ?? skin, { p: [0, 1.55 * s, 0], s: 0.42 * s }),
  ];
  // eller
  for (const x of [-1, 1]) {
    const hp = pose === 'sit' ? [x * 0.27 * wide * s, 0.8 * s, 0.27 * s] : [x * 0.27 * wide * s, 0.76 * s, 0.02 * s];
    out.push(part(PRIM.sphere, skin, { p: hp, s: [0.12 * s, 0.13 * s, 0.12 * s] }));
  }
  // boyun
  out.push(part(PRIM.cyl, skin, { p: [0, 1.36 * s, 0], s: [0.15 * s, 0.1 * s, 0.15 * s] }));
  if (face) {
    const sk = new THREE.Color(skin);
    const deep = sk.clone().multiplyScalar(0.86).getHex();
    for (const x of [-1, 1]) {
      out.push(part(PRIM.sphere, 0x1e1814, { p: [x * 0.075 * s, 1.578 * s, 0.183 * s], s: [0.05 * s, 0.06 * s, 0.04 * s] })); // göz
      out.push(part(PRIM.sphere, 0xffffff, { p: [(x * 0.075 + 0.012) * s, 1.592 * s, 0.2 * s], s: 0.016 * s })); // göz parıltısı
      out.push(part(PRIM.box, 0x3a2a20, { p: [x * 0.078 * s, 1.64 * s, 0.176 * s], r: [-0.35, 0, x * -0.12], s: [0.07 * s, 0.014 * s, 0.02 * s] })); // kaş
      out.push(part(PRIM.sphere, 0xf09a9a, { p: [x * 0.118 * s, 1.515 * s, 0.155 * s], s: [0.06 * s, 0.035 * s, 0.03 * s] })); // yanak
    }
    out.push(part(PRIM.sphere, deep, { p: [0, 1.538 * s, 0.2 * s], s: [0.05 * s, 0.05 * s, 0.045 * s] })); // burun
    out.push(part(new THREE.TorusGeometry(0.03, 0.007, 5, 10, Math.PI), 0x7a2a2a, { p: [0, 1.497 * s, 0.188 * s], r: [-0.25, 0, Math.PI], s: [s, s, s] })); // gülümseme
  }
  return out;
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
