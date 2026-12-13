// Retro-fütüristik buharlı lokomotif: gövde, tekerlekler, biyeller ve pistonlar Blender modelleridir (tools/blender/models).
// Model materyal yuvaları (gövde, pirinç, koyu metal, süs, ışık) kaplama renkleriyle boyanır; model yoksa hiçbir görsel çizilmez
// (mantık için boş grup/yer tutucular kalır). Tekerlekler InstancedMesh, biyel ve pistonlar model grubudur; her karede animasyonludur.
import * as THREE from 'three';
import { hasModel, modelGeometries, bakeModel } from '../core/AssetManager.js';

export const LOCO_LENGTH = 10;
export const DRIVER_R = 0.82;
export const SMALL_R = 0.5;

export function buildLocomotive() {
  const modelGeo = hasModel('loko_govde') ? modelGeometries('loko_govde') : null;
  const bigWheel = hasModel('loko_tekerlek_buyuk') ? modelGeometries('loko_tekerlek_buyuk') : null;
  const smallWheel = hasModel('loko_tekerlek_kucuk') ? modelGeometries('loko_tekerlek_kucuk') : null;
  const slots = ['body', 'brass', 'dark', 'trim', 'glow'];
  // Model materyalleri köşe rengi taşımaz; kaplama (skin) renkleri applySkin ile malzemelere verilir
  const mats = {
    body: new THREE.MeshStandardMaterial({ metalness: 0.55, roughness: 0.35 }),
    brass: new THREE.MeshStandardMaterial({ metalness: 0.9, roughness: 0.25 }),
    dark: new THREE.MeshStandardMaterial({ metalness: 0.6, roughness: 0.45 }),
    trim: new THREE.MeshStandardMaterial({ metalness: 0.95, roughness: 0.2 }),
    glow: new THREE.MeshBasicMaterial({}),
  };
  const group = new THREE.Group();
  group.name = 'locomotive';
  const meshes = {};
  for (const k of slots) {
    const geo = modelGeo?.[k];
    if (!geo) continue;
    const m = new THREE.Mesh(geo, mats[k]);
    m.castShadow = k !== 'glow';
    meshes[k] = m;
    group.add(m);
  }

  // Tekerlekler (instanced) — 6 sürücü + 4 küçük. Modelde iki materyal: wheel (demir) ve trim (skin süs rengi).
  const wheelMat = new THREE.MeshStandardMaterial({ metalness: 0.8, roughness: 0.35 });
  const wheelGroups = (modelSet, count) => {
    const list = [];
    if (modelSet?.wheel) list.push(new THREE.InstancedMesh(modelSet.wheel, wheelMat, count));
    if (modelSet?.trim) list.push(new THREE.InstancedMesh(modelSet.trim, mats.trim, count));
    for (const im of list) {
      im.castShadow = true;
      im.frustumCulled = false;
      group.add(im);
    }
    return list;
  };
  const drivers = wheelGroups(bigWheel, 6);
  const smalls = wheelGroups(smallWheel, 4);
  const driverPos = [];
  for (const z of [-2.2, -0.45, 1.3]) for (const sx of [-1, 1]) driverPos.push([sx * 1.12, DRIVER_R + 0.05, z, sx]);
  const smallPos = [];
  for (const z of [-4.25, 3.7]) for (const sx of [-1, 1]) smallPos.push([sx * 1.05, SMALL_R + 0.05, z, sx]);

  // Biyeller (bağlantı kolu: loko_biyel) ve piston kolları (loko_piston): model grupları; model yoksa boş (animasyon mantığı çalışır)
  const rodPart = (name, sx) => {
    const g = bakeModel(name, [new THREE.Matrix4()]) || new THREE.Group();
    g.userData.sx = sx;
    group.add(g);
    return g;
  };
  const rods = [-1, 1].map((sx) => rodPart('loko_biyel', sx));
  const pistons = [-1, 1].map((sx) => rodPart('loko_piston', sx));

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
