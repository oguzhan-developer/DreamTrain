// Gişe: sol perondaki istasyon binasının gişe penceresinde duran memur. Koçanlar burada teslim edilir;
// her durağın gişesi farklı orandan alır (bkz. business/BoothRate.js). Geometri (tezgâh, pervaz) PlatformDecor'da.
import * as THREE from 'three';
import { modelGeometries } from '../core/AssetManager.js';
import { buildNpcFigure, FIG_SCALE } from './PassengerManager.js';
import { BOOTH, boothRate } from '../business/BoothRate.js';

let _hitMat = null;
let _coinGeo = null;
let _coinMat = null;
let _hitGeo = null;

/**
 * Durağa gişe memurunu ve etkileşim kutusunu ekler.
 * @param {{group:THREE.Group, decor:THREE.Group, px:number, W:number, H:number, no:number}} o
 * @returns booth: { clerk, rate, cash, react(name, secs), happy(), payout(amount), take(to), tick(dt) }
 */
export function createBooth({ group, decor, px, W, H, no }) {
  const face = -(px + W); // bina cephesi (sol peron dış kenarı)
  const z = BOOTH.z;
  const { obj } = buildNpcFigure('normal', null, 'reader');
  obj.userData.setPose('stand');
  obj.scale.setScalar(FIG_SCALE);
  const holder = new THREE.Group();
  holder.add(obj);
  holder.position.set(face - 0.32, H + 0.32, z); // binanın içinde, açıklığın arkasında (yükselti üstünde: tezgâhın üstünden görünür)
  const baseYaw = Math.PI / 2; // raya (+x) dönük
  holder.rotation.y = baseYaw;
  decor.add(holder);
  // etkileşim kutusu: pencere önü (stop.group'un doğrudan çocuğu; ışın vurur, çizilmez)
  _hitMat ??= new THREE.MeshBasicMaterial({ visible: false });
  _hitGeo ??= new THREE.BoxGeometry(1, 1, 1);
  _hitGeo.userData.shared = true;
  const hit = new THREE.Mesh(_hitGeo, _hitMat);
  hit.position.set(face + 0.15, H + 1.5, z);
  hit.scale.set(0.8, 1.3, 1.3);
  group.add(hit);
  const rate = boothRate(no);
  const clerk = { name: 'Gişe Memuru', clerk: true, voicePitch: 1.1, holder, figure: obj, rate, window: { x: face + 0.45, z }, booth: null };
  hit.userData.interact = { kind: 'booth', c: clerk };
  // tezgâhtaki para: teslimden sonra paralar tezgâhta durur, oyuncu alınca bakiyeye geçer (yalnız para varken seçilir)
  const cashHit = new THREE.Mesh(_hitGeo, _hitMat);
  cashHit.position.set(face + 0.02, H + 1.17, z);
  cashHit.scale.set(0.5, 0.14, 0.62);
  cashHit.visible = false;
  cashHit.userData.interact = { kind: 'boothCash', c: clerk };
  group.add(cashHit);
  let t = Math.random() * 20;
  let faceLeft = 0;
  let look = 0; // oyuncuya dönme (0..1)
  const arm = (obj.userData.limbs || []).find((l) => l.kind === 'arm' && l.side === 1);
  const coins = [];
  const TOP = H + 1.135; // tezgâh tablası üstü
  const booth = {
    clerk,
    rate,
    /** Tezgâhta duran, henüz alınmamış para (◆) */
    cash: 0,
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
    /** Teslim: camın altından tezgâh üstünde oyuncuya doğru kayan madeni paralar; alınana kadar tezgâhta durur (yığın tutarla büyür) */
    payout(amount = 0) {
      booth.cash = Math.round((booth.cash + Math.max(0, amount)) * 100) / 100;
      cashHit.visible = booth.cash > 0;
      if (!_coinGeo) {
        _coinGeo = modelGeometries('gise_para')?.para || null; // Blender madeni parası (ø 0,15; ekseni y)
        if (_coinGeo) _coinGeo.userData.shared = true;
      }
      if (!_coinGeo) return; // model yüklenemediyse para çizilmez
      _coinMat ??= new THREE.MeshStandardMaterial({ color: 0xf2c24a, metalness: 0.85, roughness: 0.3, emissive: 0x3a2800 });
      for (const c of coins) decor.remove(c.m);
      coins.length = 0;
      const n = Math.max(3, Math.min(12, Math.ceil(booth.cash / 3)));
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(_coinGeo, _coinMat);
        m.userData.keep = true;
        m.visible = false;
        decor.add(m);
        coins.push({ m, t: -0.3 - i * 0.11, dz: (Math.random() - 0.5) * 0.36, stack: Math.floor(i / 3), spin: Math.random() * 6, fly: null });
      }
    },
    /** Oyuncu parayı alır: paralar to'ya (durak yereli, oyuncunun eli) uçup kaybolur. Alınan tutar döner. */
    take(to) {
      const a = booth.cash;
      booth.cash = 0;
      cashHit.visible = false;
      coins.forEach((c, i) => {
        c.t = Math.max(c.t, 0.4);
        c.fly = { t: -i * 0.035, from: c.m.position.clone(), to };
      });
      return a;
    },
    /** Kalkış: tezgâhta kalan para (oyuncu almadıysa) gösterimden kalkar; tutarı çağıran bakiyeye geçirir */
    clearCash() {
      const a = booth.cash;
      booth.cash = 0;
      cashHit.visible = false;
      for (const c of coins) decor.remove(c.m);
      coins.length = 0;
      return a;
    },
    /** Boşta: deftere yazar (kol), ara sıra başını kaldırıp bakar; oyuncu yakınsa ona döner */
    tick(dt) {
      t += dt;
      // kayan paralar: 0,4 sn'de pencere altından öne kayar ve yığılır; oyuncu alınca eline doğru uçup küçülerek kaybolur
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        if (c.fly) {
          c.fly.t += dt;
          const k = Math.max(0, Math.min(1, c.fly.t / 0.3));
          c.m.position.lerpVectors(c.fly.from, c.fly.to, k * k);
          c.m.position.y += Math.sin(k * Math.PI) * 0.15;
          c.m.rotation.x += dt * 14;
          c.m.scale.setScalar(1 - k * 0.7);
          if (k >= 1) {
            decor.remove(c.m);
            coins.splice(i, 1);
          }
          continue;
        }
        c.t += dt;
        if (c.t < 0) continue;
        const k = Math.min(1, c.t / 0.4);
        const e = 1 - (1 - k) * (1 - k) * (1 - k);
        c.m.visible = true;
        c.m.position.set(face - 0.25 + e * 0.38, TOP + 0.003 + (k >= 1 ? (c.stack % 4) * 0.019 : 0), z + c.dz * (0.4 + 0.6 * e));
        c.m.rotation.set(k < 1 ? Math.sin(c.t * 40) * 0.08 : 0, c.spin + e * 3, 0);
        c.m.scale.setScalar(1);
      }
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
