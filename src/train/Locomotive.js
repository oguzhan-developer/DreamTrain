// Prosedürel retro-fütüristik buharlı lokomotif.
// Parçalar malzeme yuvalarına göre (gövde, pirinç, koyu metal, süs, ışık) birleştirilir; kaplama değişince yalnızca
// malzeme renkleri güncellenir. Tekerlekler ve biyeller InstancedMesh ile her karede animasyonludur.
import * as THREE from 'three';
import { part, merge, PRIM, hasModel, modelGeometries } from '../core/AssetManager.js';

const W = 0xffffff;
const G = 0xbdbdbd;
const DG = 0x8a8a8a;

export const LOCO_LENGTH = 10;
export const DRIVER_R = 0.82;
export const SMALL_R = 0.5;

function wheelGeometry(r, spokes) {
  const parts = [];
  const disc = new THREE.CylinderGeometry(r, r, 0.22, 24);
  parts.push(part(disc, DG, { r: [0, 0, Math.PI / 2] }));
  parts.push(part(new THREE.TorusGeometry(r * 0.96, 0.07, 6, 24), W, { r: [0, Math.PI / 2, 0], p: [0.12, 0, 0] }));
  parts.push(part(new THREE.CylinderGeometry(r * 0.22, r * 0.22, 0.3, 12), W, { r: [0, 0, Math.PI / 2] }));
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    parts.push(part(PRIM.box, W, { p: [0.13, Math.sin(a) * r * 0.5, Math.cos(a) * r * 0.5], r: [a, 0, 0], s: [0.06, r * 0.95, 0.09] }));
  }
  // krank pimi
  parts.push(part(PRIM.cyl, W, { p: [0.2, r * 0.5, 0], r: [0, 0, Math.PI / 2], s: [0.16, 0.2, 0.16] }));
  return merge(parts);
}

export function buildLocomotive() {
  // Blender modeli yüklendiyse gövde/tekerlekler ondan gelir; yoksa aşağıdaki prosedürel yol (yedek) çalışır.
  const modelGeo = hasModel('loko_govde') ? modelGeometries('loko_govde') : null;
  const bigWheel = hasModel('loko_tekerlek_buyuk') ? modelGeometries('loko_tekerlek_buyuk') : null;
  const smallWheel = hasModel('loko_tekerlek_kucuk') ? modelGeometries('loko_tekerlek_kucuk') : null;
  const vc = !modelGeo; // model materyalleri köşe rengi taşımaz
  const slots = { body: [], brass: [], dark: [], trim: [], glow: [] };
  const add = (slot, geo, color, t) => slots[slot].push(part(geo, color, t));
  const cylZ = (r, len, segs = 24) => new THREE.CylinderGeometry(r, r, len, segs).rotateX(Math.PI / 2);

  if (!modelGeo) buildProcedural();
  function buildProcedural() {
  // Şasi
  add('dark', PRIM.box, W, { p: [0, 0.95, 0.4], s: [2.3, 0.45, 9.4] });
  add('dark', PRIM.box, G, { p: [0, 0.62, 0.4], s: [1.6, 0.3, 9.0] });
  // Yan yürüme platformları + altın şerit
  for (const sx of [-1, 1]) {
    add('dark', PRIM.box, W, { p: [sx * 1.28, 1.25, -0.8], s: [0.32, 0.08, 6.8] });
    add('trim', PRIM.box, W, { p: [sx * 1.44, 1.18, -0.8], s: [0.04, 0.12, 6.8] });
  }
  // Kazan
  add('body', cylZ(1.02, 5.6), W, { p: [0, 2.15, -1.3] });
  for (const z of [-3.6, -2.2, -0.8, 0.6]) add('trim', new THREE.TorusGeometry(1.04, 0.06, 6, 28), W, { p: [0, 2.15, z] });
  // Duman kutusu ve ön kapak
  add('dark', cylZ(1.08, 1.2), W, { p: [0, 2.15, -4.4] });
  add('dark', cylZ(0.98, 0.12), G, { p: [0, 2.15, -5.02] });
  add('trim', new THREE.TorusGeometry(0.98, 0.07, 8, 32), W, { p: [0, 2.15, -5.06] });
  add('brass', cylZ(0.18, 0.2, 10), W, { p: [0, 2.15, -5.12] });
  // Baca (genişleyen)
  add('dark', new THREE.CylinderGeometry(0.34, 0.42, 1.3, 16), W, { p: [0, 3.55, -4.3] });
  add('dark', new THREE.CylinderGeometry(0.62, 0.36, 0.55, 16), W, { p: [0, 4.4, -4.3] });
  add('trim', new THREE.TorusGeometry(0.6, 0.06, 6, 20), W, { p: [0, 4.68, -4.3], r: [Math.PI / 2, 0, 0] });
  // Buhar ve kum kubbeleri
  add('brass', new THREE.SphereGeometry(0.55, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), W, { p: [0, 3.1, -2.2], s: [1, 1.2, 1.2] });
  add('brass', new THREE.SphereGeometry(0.45, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), W, { p: [0, 3.08, -0.6], s: [1, 1.1, 1.1] });
  // Çan ve düdük
  add('brass', PRIM.cone, W, { p: [0, 3.5, -1.4], s: [0.35, 0.4, 0.35] });
  add('brass', PRIM.cyl, W, { p: [0.3, 3.4, 0.9], s: [0.12, 0.6, 0.12] });
  // Silindirler (piston)
  for (const sx of [-1, 1]) {
    add('dark', cylZ(0.36, 1.4, 16), W, { p: [sx * 1.15, 1.35, -3.3] });
    add('trim', new THREE.TorusGeometry(0.36, 0.04, 6, 16), W, { p: [sx * 1.15, 1.35, -2.6] });
    add('trim', new THREE.TorusGeometry(0.36, 0.04, 6, 16), W, { p: [sx * 1.15, 1.35, -4.0] });
  }
  // Kabin
  add('body', PRIM.box, W, { p: [0, 2.55, 2.75], s: [2.5, 2.4, 2.6] });
  add('dark', PRIM.box, G, { p: [0, 1.5, 2.75], s: [2.56, 0.35, 2.66] });
  add('body', new THREE.CylinderGeometry(1.7, 1.7, 3.0, 24, 1, false, -0.7, 1.4).rotateX(Math.PI / 2).rotateZ(0), G, { p: [0, 2.35, 2.75], s: [1, 1, 1] });
  add('trim', PRIM.box, W, { p: [0, 3.82, 2.75], s: [2.7, 0.08, 3.1] });
  add('dark', PRIM.box, W, { p: [0, 3.92, 2.75], s: [2.8, 0.12, 3.2] });
  // Kabin pencereleri (ışık)
  for (const sx of [-1, 1]) {
    add('glow', PRIM.box, W, { p: [sx * 1.26, 2.95, 2.45], s: [0.04, 0.8, 0.9] });
    add('glow', PRIM.box, W, { p: [sx * 1.26, 2.95, 3.45], s: [0.04, 0.8, 0.5] });
    add('trim', PRIM.box, W, { p: [sx * 1.27, 2.95, 2.45], s: [0.02, 0.92, 1.02] });
  }
  add('glow', PRIM.box, W, { p: [-0.62, 3.0, 1.44], s: [0.6, 0.6, 0.04] });
  add('glow', PRIM.box, W, { p: [0.62, 3.0, 1.44], s: [0.6, 0.6, 0.04] });
  // Kömür/tender arka bölmesi
  add('dark', PRIM.box, G, { p: [0, 1.9, 4.35], s: [2.3, 1.4, 0.7] });
  // Ön far
  add('dark', cylZ(0.42, 0.7, 18), W, { p: [0, 3.15, -4.75] });
  add('trim', new THREE.TorusGeometry(0.4, 0.06, 6, 20), W, { p: [0, 3.15, -5.1] });
  add('glow', cylZ(0.34, 0.05, 18), W, { p: [0, 3.15, -5.12] });
  // Yan fenerler
  for (const sx of [-1, 1]) {
    add('brass', PRIM.box, W, { p: [sx * 0.95, 1.55, -5.05], s: [0.28, 0.36, 0.28] });
    add('glow', PRIM.box, W, { p: [sx * 0.95, 1.55, -5.2], s: [0.2, 0.24, 0.04] });
  }
  // Mahmuz (cowcatcher)
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.34;
    add('trim', PRIM.box, i % 2 ? W : G, { p: [x, 0.62, -5.45 + Math.abs(x) * 0.25], r: [-0.75, 0, 0], s: [0.12, 0.95, 0.1] });
  }
  add('dark', PRIM.box, W, { p: [0, 0.95, -5.2], s: [2.4, 0.25, 0.35] });
  // Kazan yanında rüya ışığı şeritleri
  for (const sx of [-1, 1]) add('glow', PRIM.box, W, { p: [sx * 1.0, 1.55, -1.3], s: [0.05, 0.05, 5.2] });

  }

  const mats = {
    body: new THREE.MeshStandardMaterial({ vertexColors: vc, metalness: 0.55, roughness: 0.35 }),
    brass: new THREE.MeshStandardMaterial({ vertexColors: vc, metalness: 0.9, roughness: 0.25 }),
    dark: new THREE.MeshStandardMaterial({ vertexColors: vc, metalness: 0.6, roughness: 0.45 }),
    trim: new THREE.MeshStandardMaterial({ vertexColors: vc, metalness: 0.95, roughness: 0.2 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: vc }),
  };
  const group = new THREE.Group();
  group.name = 'locomotive';
  const meshes = {};
  for (const k of Object.keys(slots)) {
    const geo = modelGeo ? modelGeo[k] : merge(slots[k]);
    if (!geo) continue;
    const m = new THREE.Mesh(geo, mats[k]);
    m.castShadow = k !== 'glow';
    meshes[k] = m;
    group.add(m);
  }

  // Tekerlekler (instanced) — 6 sürücü + 4 küçük. Modelde iki materyal: wheel (demir) ve trim (skin süs rengi).
  const wheelMat = new THREE.MeshStandardMaterial({ vertexColors: !(bigWheel && smallWheel), metalness: 0.8, roughness: 0.35 });
  const wheelGroups = (modelSet, procGeo, count) => {
    const list = [];
    if (modelSet) {
      if (modelSet.wheel) list.push(new THREE.InstancedMesh(modelSet.wheel, wheelMat, count));
      if (modelSet.trim) list.push(new THREE.InstancedMesh(modelSet.trim, vc ? wheelMat : mats.trim, count));
    } else {
      list.push(new THREE.InstancedMesh(procGeo, wheelMat, count));
    }
    for (const im of list) {
      im.castShadow = true;
      im.frustumCulled = false;
      group.add(im);
    }
    return list;
  };
  const useModelWheels = !!(bigWheel && smallWheel);
  const drivers = wheelGroups(useModelWheels ? bigWheel : null, useModelWheels ? null : wheelGeometry(DRIVER_R, 10), 6);
  const smalls = wheelGroups(useModelWheels ? smallWheel : null, useModelWheels ? null : wheelGeometry(SMALL_R, 6), 4);
  const driverPos = [];
  for (const z of [-2.2, -0.45, 1.3]) for (const sx of [-1, 1]) driverPos.push([sx * 1.12, DRIVER_R + 0.05, z, sx]);
  const smallPos = [];
  for (const z of [-4.25, 3.7]) for (const sx of [-1, 1]) smallPos.push([sx * 1.05, SMALL_R + 0.05, z, sx]);

  // Biyeller (bağlantı kolu) ve piston kolları
  const rodGeo = new THREE.BoxGeometry(0.1, 0.14, 3.6);
  const rodMat = new THREE.MeshStandardMaterial({ color: 0xd8d8e0, metalness: 0.95, roughness: 0.2 });
  const rods = [-1, 1].map((sx) => {
    const r = new THREE.Mesh(rodGeo, rodMat);
    r.userData.sx = sx;
    group.add(r);
    return r;
  });
  const pistonGeo = new THREE.BoxGeometry(0.08, 0.08, 2.2);
  const pistons = [-1, 1].map((sx) => {
    const p = new THREE.Mesh(pistonGeo, rodMat);
    p.userData.sx = sx;
    group.add(p);
    return p;
  });

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3(1, 1, 1);

  return {
    group,
    meshes,
    mats,
    /** Tekerlek açısı (radyan) ile tekerlek/biyel/piston animasyonu */
    animate(angle) {
      for (let i = 0; i < driverPos.length; i++) {
        const [x, y, z, sx] = driverPos[i];
        e.set(-angle + (sx > 0 ? Math.PI / 2 : 0), sx > 0 ? 0 : Math.PI, 0);
        q.setFromEuler(e);
        v.set(x, y, z);
        m4.compose(v, q, s);
        for (const im of drivers) im.setMatrixAt(i, m4);
      }
      const sa = angle * (DRIVER_R / SMALL_R);
      for (let i = 0; i < smallPos.length; i++) {
        const [x, y, z, sx] = smallPos[i];
        e.set(-sa, sx > 0 ? 0 : Math.PI, 0);
        q.setFromEuler(e);
        v.set(x, y, z);
        m4.compose(v, q, s);
        for (const im of smalls) im.setMatrixAt(i, m4);
      }
      for (const im of drivers) im.instanceMatrix.needsUpdate = true;
      for (const im of smalls) im.instanceMatrix.needsUpdate = true;
      for (const r of rods) {
        const sx = r.userData.sx;
        const a = -angle + (sx > 0 ? Math.PI / 2 : 0);
        const py = Math.cos(a) * DRIVER_R * 0.5;
        const pz = -Math.sin(a) * DRIVER_R * 0.5;
        r.position.set(sx * 1.36, DRIVER_R + 0.05 + py, -0.45 + pz);
      }
      for (const p of pistons) {
        const sx = p.userData.sx;
        const a = -angle + (sx > 0 ? Math.PI / 2 : 0);
        const pz = -Math.sin(a) * DRIVER_R * 0.5;
        p.position.set(sx * 1.2, 1.35, -3.3 + pz * 0.9 + 1.2);
      }
    },
    applySkin(skin) {
      mats.body.color.set(skin.body);
      mats.brass.color.set(skin.brass);
      mats.dark.color.set(skin.dark);
      mats.trim.color.set(skin.trim);
      mats.glow.color.set(skin.glow).multiplyScalar(1.8);
      for (const k of ['body', 'brass', 'dark', 'trim']) mats[k].flatShading = !!skin.flat;
      for (const k of ['body', 'brass', 'dark', 'trim']) mats[k].needsUpdate = true;
      if (skin.flat) {
        mats.body.metalness = 0;
        mats.body.roughness = 0.9;
      } else {
        mats.body.metalness = 0.55;
        mats.body.roughness = 0.35;
      }
    },
    chimneyLocal: new THREE.Vector3(0, 4.75, -4.3),
    headlightLocal: new THREE.Vector3(0, 3.15, -5.2),
  };
}
