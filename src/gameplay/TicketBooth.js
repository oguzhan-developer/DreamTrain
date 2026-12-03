// Gişe: sol perondaki istasyon binasının gişe penceresinde duran memur. Koçanlar burada teslim edilir;
// her durağın gişesi farklı orandan alır (bkz. business/BoothRate.js). Geometri (tezgâh, pervaz) PlatformDecor'da.
import * as THREE from 'three';
import { buildNpcFigure, FIG_SCALE } from './PassengerManager.js';
import { BOOTH, boothRate } from '../business/BoothRate.js';

let _hitMat = null;
let _hitGeo = null;

/**
 * Durağa gişe memurunu ve etkileşim kutusunu ekler.
 * @param {{group:THREE.Group, decor:THREE.Group, px:number, W:number, H:number, no:number}} o
 * @returns booth: { clerk, entry, rate, react(name, secs), happy(), tick(dt) }
 */
export function createBooth({ group, decor, px, W, H, no }) {
  const face = -(px + W); // bina cephesi (sol peron dış kenarı)
  const z = BOOTH.z;
  const { obj } = buildNpcFigure('normal', null, 'reader');
  obj.userData.setPose('stand');
  obj.scale.setScalar(FIG_SCALE);
  const holder = new THREE.Group();
  holder.add(obj);
  holder.position.set(face + 0.16, H + 0.32, z); // gişe içinde yükselti üstünde; gövdenin arkası duvarda, önü tezgâhın üstünde görünür
  const baseYaw = Math.PI / 2; // raya (+x) dönük
  holder.rotation.y = baseYaw;
  decor.add(holder);
  // etkileşim kutusu: pencere önü (stop.group'un doğrudan çocuğu; ışın vurur, çizilmez)
  _hitMat ??= new THREE.MeshBasicMaterial({ visible: false });
  _hitGeo ??= new THREE.BoxGeometry(1, 1, 1);
  _hitGeo.userData.shared = true;
  const hit = new THREE.Mesh(_hitGeo, _hitMat);
  hit.position.set(face + 0.35, H + 1.5, z);
  hit.scale.set(0.8, 1.3, 1.3);
  group.add(hit);
  const rate = boothRate(no);
  const clerk = { name: 'Gişe Memuru', clerk: true, voicePitch: 1.1, holder, figure: obj, rate, window: { x: face + 0.45, z }, booth: null };
  hit.userData.interact = { kind: 'booth', c: clerk };
  const entry = { fig: holder, clerk: true, name: clerk.name };
  let t = Math.random() * 20;
  let faceLeft = 0;
  let look = 0; // oyuncuya dönme (0..1)
  const arm = (obj.userData.limbs || []).find((l) => l.kind === 'arm' && l.side === 1);
  const booth = {
    clerk,
    entry,
    rate,
    /** Oyuncunun konumu (durak yerel); yakınsa memur ona döner */
    player: null,
    react(name, secs) {
      obj.userData.setFace?.(name, secs);
      faceLeft = secs;
    },
    /** Teslimden sonra: gülümser, başını sallar */
    happy() {
      booth.react('happy', 2.5);
      t = 0;
      booth._nod = 1.2;
    },
    _nod: 0,
    /** Boşta: deftere yazar (kol), ara sıra başını kaldırıp bakar; oyuncu yakınsa ona döner */
    tick(dt) {
      t += dt;
      const p = booth.player;
      const near = p && Math.hypot(p.x - clerk.window.x, p.z - z) < 4;
      look += ((near ? 1 : 0) - look) * Math.min(1, dt * 3);
      const toP = near ? Math.atan2(p.x - holder.position.x, p.z - holder.position.z) : baseYaw;
      const yaw = Math.max(baseYaw - 0.7, Math.min(baseYaw + 0.7, toP));
      holder.rotation.y = baseYaw + (yaw - baseYaw) * look + Math.sin(t * 0.4) * 0.08 * (1 - look);
      if (arm) {
        const c = t % 9; // ~3 sn deftere yazma, sonra bekleme
        const k = c < 3 && look < 0.5 ? Math.sin((c / 3) * Math.PI) : 0;
        arm.obj.rotation.x = -0.9 * Math.min(1, k * 2) + Math.sin(t * 14) * 0.05 * k;
      }
      if (booth._nod > 0) {
        booth._nod -= dt;
        obj.rotation.x = Math.max(0, Math.sin((1.2 - booth._nod) * 7)) * 0.12;
      } else obj.rotation.x = 0;
      obj.userData.updateFace?.(dt);
      if (faceLeft > 0) faceLeft -= dt;
    },
  };
  clerk.booth = booth;
  return booth;
}
