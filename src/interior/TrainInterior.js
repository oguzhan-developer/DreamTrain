// Trenin iç mekânı: vagon görselleri, her karede tren yoluna yerleştirme, etkileşim nesneleri, sinyal panoları.
import * as THREE from 'three';
import { TrainLayout, CAR } from './TrainLayout.js';
import { buildCar, buildBellows, buildSlidingDoor, createSignalTexture, brokenGlass, glass, applyCarUpgrades } from './CarBuilder.js';
import { TRAIN_SKINS } from '../train/TrainSkins.js';
import { bakeModel } from '../core/AssetManager.js';
import { SWITCH_COLORS } from '../world/TrackManager.js';
import { SWITCH_TYPES } from '../config/difficultyConfig.js';

const _v = new THREE.Vector3();

export class TrainInterior {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'trainInterior';
    scene.add(this.root);
    this.layout = new TrainLayout(2);
    this._tweens = new Set(); // süren kol animasyonları
    this.views = new Map(); // car.id → view
    this.skin = TRAIN_SKINS.brass;
    this.signal = createSignalTexture();
    this.ctx = { unlockedTrains: ['brass'], achievements: 0 };
    this.upgrades = null; // business.upgrades: vagon içi görsel ipuçları (konfor / mutfak)
    this.visible = false;
    this.root.visible = false;
    this.lampsOn = true;
    this.time = 0;
    this._signalT = 0;
  }

  setVisible(v) {
    this.visible = v;
    this.root.visible = v;
  }

  setContext(ctx) {
    Object.assign(this.ctx, ctx);
  }

  /** Yükseltme seviyeleri değişti: mevcut ve sonradan kurulacak vagonlara görsel ipuçları uygulanır */
  setUpgrades(up) {
    this.upgrades = up ? { ...up } : null;
    for (const v of this.views.values()) applyCarUpgrades(v, this.upgrades);
  }

  setSkin(id) {
    this.skin = TRAIN_SKINS[id] || TRAIN_SKINS.brass;
  }

  /** Bütün treni baştan kur (yeni koşu). */
  /** Kayıttan: vagon türleri sırasıyla */
  rebuildTypes(types) {
    for (const v of this.views.values()) this._disposeView(v);
    this.views.clear();
    this._tweens.clear();
    this.layout.buildTypes(types);
    for (const car of this.layout.cars) this._buildView(car);
    this._refreshBellows();
    this.lampsOn = true;
  }

  rebuild(passengerCars = 2, opts = {}) {
    for (const v of this.views.values()) this._disposeView(v);
    this.views.clear();
    this._tweens.clear();
    this.layout.build(passengerCars, opts);
    for (const car of this.layout.cars) this._buildView(car);
    this._refreshBellows();
    this.lampsOn = true;
  }

  _buildView(car) {
    const view = buildCar(car, this.skin, this.signal, this.ctx);
    view.car = car;
    view.group.userData.car = car;
    this.root.add(view.group);
    this.views.set(car.id, view);
    if (this.upgrades) applyCarUpgrades(view, this.upgrades);
    return view;
  }

  _disposeView(view) {
    this.root.remove(view.group);
    view.group.traverse((o) => {
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      if (o.material && o.material.map && o.material.map !== this.signal.texture && o.material.map.isCanvasTexture && o.material !== brokenGlass()) {
        /* paylaşılan yazı dokuları korunur */
      }
    });
  }

  _refreshBellows() {
    const cars = this.layout.cars;
    cars.forEach((car, i) => {
      // Koleksiyon vagonu: son vagonsa arkası cam, arkasına vagon eklendiyse kapılı model
      if (car.type === 'collection' && !!car.rearDoor !== i < cars.length - 1) {
        car.rearDoor = i < cars.length - 1;
        const old = this.views.get(car.id);
        this._disposeView(old);
        car.blockers = [];
        this._buildView(car);
      }
      const view = this.views.get(car.id);
      if (view.bellows) {
        view.group.remove(view.bellows);
        view.bellows = null;
      }
      if (i < cars.length - 1) {
        view.bellows = buildBellows(car.len);
        view.group.add(view.bellows);
      }
      // Arka kapı: son vagon koleksiyonsa arka ucu camdır, kapısı yok
      if (!(car.type === 'collection' && !car.rearDoor) && !view.door) {
        view.door = buildSlidingDoor(car.len);
        view.group.add(view.door.group);
      }
      // Arkasında henüz açılmamış vagon varsa kapı kilitli ve kapalı kalır
      if (view.door) view.door.locked = i >= cars.length - 1;
    });
  }

  addPassengerCar() {
    const car = this.layout.addPassengerCar();
    if (!car) return null;
    const view = this._buildView(car);
    this._refreshBellows();
    return view;
  }

  /** Gözlem / koleksiyon vagonunu aç */
  addCar(type) {
    const car = this.layout.addCar(type);
    if (!car) return null;
    const view = this._buildView(car);
    this._refreshBellows();
    return view;
  }

  removeLastPassengerCar() {
    const car = this.layout.removeLastPassengerCar();
    if (!car) return null;
    const view = this.views.get(car.id);
    this.views.delete(car.id);
    this._disposeView(view);
    this._refreshBellows();
    return view;
  }

  viewOf(car) {
    return car ? this.views.get(car.id) : null;
  }

  get allViews() {
    return this.layout.cars.map((c) => this.views.get(c.id));
  }

  /** Bütün etkileşimli nesneler (raycast için) */
  interactables() {
    const out = [];
    for (const v of this.views.values()) v.group.traverse((o) => o.userData.interact && out.push(o));
    return out;
  }

  /** Vagonları tren yoluna yerleştir. */
  updateTransforms(trainD, path, bob = 0) {
    const xAt = (d) => (d >= trainD - 0.25 ? path.xAt(d) : path.sampleHistory(d));
    for (const car of this.layout.cars) {
      const view = this.views.get(car.id);
      const df = trainD - car.uStart;
      const dr = trainD - car.uEnd;
      const xf = xAt(df);
      const xr = xAt(dr);
      const g = view.group;
      g.position.set((xf + xr) / 2, bob * (car.type === 'cab' ? 1 : 0.7), -(df + dr) / 2);
      g.rotation.set(0, -Math.atan2(xf - xr, car.len), (xf - xr) * 0.015);
      g.updateMatrixWorld(true);
    }
  }

  /** Tren koordinatından (u, v, y) dünya koordinatına */
  toWorld(u, v, y, out = new THREE.Vector3()) {
    const car = this.layout.nearestCar(u);
    const view = this.views.get(car.id);
    out.set(v, y, u - car.uCenter);
    return view.group.localToWorld(out);
  }

  /** Vagonun dünya dönüşü (kamera için) */
  carQuaternion(u, out = new THREE.Quaternion()) {
    const car = this.layout.nearestCar(u);
    return this.views.get(car.id).group.getWorldQuaternion(out);
  }

  setLamps(on) {
    this.lampsOn = on;
    for (const v of this.views.values()) for (const l of v.lamps) this.setLamp(l, on);
  }

  setLamp(lamp, on) {
    lamp.on = on;
    lamp.mesh.material.color.set(on ? 0xffd890 : 0x2a2420).multiplyScalar(on ? 2.2 : 1);
  }

  get lampsLit() {
    let on = 0;
    let all = 0;
    for (const v of this.views.values())
      for (const l of v.lamps) {
        all++;
        if (l.on) on++;
      }
    return { on, all };
  }

  setPaneBroken(pane, broken) {
    pane.broken = broken;
    pane.mesh.material = broken ? brokenGlass() : glass();
    pane.mesh.visible = true;
  }

  setPaneOpen(pane, open) {
    pane.open = open ? 1 : 0;
  }

  allPanes() {
    const out = [];
    for (const v of this.views.values()) out.push(...v.panes);
    return out;
  }

  /** Makas kollarının görsel konumu */
  setLeverVisual(dir) {
    const cab = this.viewOf(this.layout.carOfType('cab'));
    if (!cab) return;
    for (const [k, g] of Object.entries(cab.levers)) {
      const active = (dir === null && k === 'S') || dir === k;
      const { stick, knob } = g.userData;
      this._setPose(stick, active ? 1 : 0, (a) => {
        stick.rotation.x = 0.25 - a * 0.8;
        knob.position.set(0, 0.6 - 0.06 * a, 0.15 - 0.47 * a);
        knob.scale.setScalar(1 + 0.35 * a);
      }, { dur: 0.36 });
    }
  }

  /** Vagonun arka kapısını sıkıştır / serbest bırak: kırmızı uyarı ışıkları ve etkileşim */
  setDoorJammed(car, on) {
    const view = this.viewOf(car);
    const d = view?.door;
    if (!d) return false;
    d.jammed = on;
    if (on) this.layout.jammed.add(car.id);
    else this.layout.jammed.delete(car.id);
    if (!d.jamLights) {
      d.jamLights = [];
      for (const side of [-1, 1]) {
        // Blender uyarı lambası (ariza_lambasi): cam kısmı parlak kırmızı; model yoksa görünmez yer tutucu grup
        const l = bakeModel('ariza_lambasi', [new THREE.Matrix4()], { distances: [1e6, 1e6] }) || new THREE.Group();
        l.traverse((o) => o.isMesh && o.name === 'lamba_cam' && (o.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3030).multiplyScalar(2.5) })));
        l.position.set(side * 0.7, CAR.floorY + 2.3, 0);
        d.group.add(l);
        d.jamLights.push(l);
      }
    }
    for (const l of d.jamLights) l.visible = on;
    d.group.userData.interact = on ? { kind: 'jamDoor', car } : undefined;
    return true;
  }

  /**
   * Kol animasyonu: `obj` için 0..1 "konum" değerini hedefe ease-in-out ile götürür, sonunda hafif geri tepme yapar
   * ve kol yuvasına oturunca `onLever` (mekanik "tak" sesi) çağrılır. Animasyon sürerken ters yöne basılırsa
   * mevcut konumdan devam eder; aynı hedef tekrar istenirse yok sayılır (çift tetiklenme/ses yok).
   * `instant`: animasyonsuz (oyun başı, kayıttan devam).
   */
  _setPose(obj, target, apply, { instant = false, dur = 0.42, silent = false } = {}) {
    const u = obj.userData;
    if (u._pose === undefined && !instant) {
      // ilk çağrı: kol önce 'çekilmemiş' (0) konuma oturur, sonra hedefe animasyonla gider (ışınlanma yok)
      u._pose = 0;
      u._poseTo = 0;
      apply(0);
    }
    if (instant || u._pose === undefined) {
      u._pose = target;
      u._poseTo = target;
      u._tw = null;
      this._tweens.delete(obj);
      apply(target);
      return;
    }
    if (u._poseTo === target) return;
    u._poseTo = target;
    u._tw = { from: u._pose, to: target, t: 0, dur, apply, clack: silent };
    this._tweens.add(obj);
  }

  /** Kol animasyonlarını ilerlet */
  _updateTweens(dt) {
    for (const obj of this._tweens) {
      const tw = obj.userData._tw;
      if (!tw) {
        this._tweens.delete(obj);
        continue;
      }
      tw.t += dt;
      const u = Math.min(1, tw.t / tw.dur);
      const HIT = 0.78; // bu orandan sonra kol yuvaya oturur ve hafif geri tepme yapar
      let e;
      if (u < HIT) {
        const k = u / HIT;
        e = (0.5 - 0.5 * Math.cos(k * Math.PI)) * 1.07; // ease-in-out, hedefi %7 aşar
      } else {
        const k = (u - HIT) / (1 - HIT);
        e = 1.07 - 0.07 * (1 - Math.pow(1 - k, 3)); // geri tepme: 1.07 → 1
      }
      if (!tw.clack && u >= HIT) {
        tw.clack = true;
        this.onLever?.();
      }
      const v = tw.from + (tw.to - tw.from) * e;
      obj.userData._pose = u >= 1 ? tw.to : v;
      tw.apply(obj.userData._pose);
      if (u >= 1) {
        obj.userData._tw = null;
        this._tweens.delete(obj);
      }
    }
  }

  /** Durak şalteri: çekili (true) / yukarıda (false) */
  setStopLeverVisual(on, instant = false) {
    const cab = this.viewOf(this.layout.carOfType('cab'));
    if (!cab?.stopLever) return;
    const arm = cab.stopLever.userData.arm;
    const lamps = cab.stopLever.userData.lamps;
    this._setPose(arm, on ? 1 : 0, (a) => {
      arm.rotation.x = a * 1.0;
      if (lamps) {
        // yeşil = şalter çekili (duruyor/hazır), kırmızı = hareket
        lamps.green.material.color.setHex(a > 0.5 ? 0x3dff7a : 0x1f6b3a);
        lamps.red.material.color.setHex(a > 0.5 ? 0x5a1a16 : 0xff3b30);
      }
    }, { instant, dur: 0.5 });
  }

  setPressure(p01) {
    for (const v of this.views.values()) for (const g of v.gauges || []) g.set(p01);
    const b = this.viewOf(this.layout.carOfType('boiler'));
    if (b && b.firebox) b.firebox.scale.setScalar(0.4 + p01 * 0.6);
  }

  /** Su göstergesi (kazan dairesi) ve kömür yığını: water01 0..1, coal01 1 = başlangıç stoğu (üstü de olabilir) */
  setFuel(water01, coal01) {
    const b = this.viewOf(this.layout.carOfType('boiler'));
    if (!b) return;
    b.waterGauge?.set(Math.max(0, Math.min(1, water01)));
    if (b.waterTank) b.waterTank.level.scale.y = Math.max(0.001, Math.min(1, water01)); // su deposunun seviye camı
    const pile = b.coalPile;
    if (pile) {
      const f = Math.max(0, Math.min(1.4, coal01));
      pile.visible = f > 0.001;
      pile.scale.set(0.55 + 0.45 * Math.min(1, f), 0.3 + 0.7 * Math.min(1, f) + 0.2 * Math.max(0, f - 1), 0.55 + 0.45 * Math.min(1, f));
    }
  }

  /** Gaz kolu: kademe 0..3 (kol eğilir, işaret noktası yanar) */
  setThrottleVisual(level, instant = false) {
    const cab = this.viewOf(this.layout.carOfType('cab'));
    const t = cab?.throttle;
    if (!t) return;
    const { pivot, dots, angles } = t.userData;
    dots.forEach((d, i) => d.material.color.setHex(i === level ? 0xffd36b : i < level ? 0xa8863a : 0x5a4a30));
    const a0 = angles[0];
    const a1 = angles[angles.length - 1];
    this._setPose(pivot, level / (angles.length - 1), (a) => (pivot.rotation.x = a0 + (a1 - a0) * a), { instant, dur: 0.3 });
  }

  update(dt, playerU = null, otherUs = [], activeSideDoorZs = [], cullFar = false) {
    this.time += dt;
    this._updateTweens(dt);
    this._cullCars(cullFar ? playerU : null);
    // Kayar kapılar: oyuncu yaklaşınca açılır, uzaklaşınca yumuşakça kapanır
    for (const car of this.layout.cars) {
      const view = this.views.get(car.id);
      const d = view?.door;
      if (d) {
        const gu = car.uEnd + CAR.gap / 2;
        let du = playerU == null ? Infinity : Math.abs(playerU - gu);
        for (const u of otherUs) du = Math.min(du, Math.abs(u - gu) + 0.6);
        const target = !d.locked && !d.jammed && du < 2.4 ? 1 : 0;
        if (d.jamLights) for (const l of d.jamLights) l.visible = d.jammed && Math.sin(this.time * 8) > 0;
        if (d.target !== undefined && d.target !== target && du < 6) this.onDoor?.(target === 1);
        d.target = target;
        const o = d.open + (target - d.open) * Math.min(1, dt * (target ? 7 : 4));
        d.set(Math.abs(o - target) < 0.002 ? target : o);
      }
      // Körük yan kapıları: varsayılan olarak kapalıdır, yalnızca durakta yolcu binerken/inerken açılır
      const b = view?.bellows;
      if (b?.userData?.setSideDoors) {
        let open = false;
        if (activeSideDoorZs.length) {
          _v.set(0, CAR.floorY, car.len / 2 + CAR.gap / 2);
          view.group.localToWorld(_v);
          for (const dz of activeSideDoorZs) {
            if (Math.abs(dz - _v.z) < 0.9) {
              open = true;
              break;
            }
          }
        }
        const target = open ? 1 : 0;
        const cur = b.userData.open ?? 0;
        const next = cur + (target - cur) * Math.min(1, dt * (target ? 6 : 4));
        b.userData.setSideDoors(Math.abs(next - target) < 0.002 ? target : next);
      }
    }
    // açık pencereler aşağı kayar
    for (const v of this.views.values()) {
      for (const p of v.panes) {
        const target = p.open ? (CAR.winTop - CAR.winSill) * 0.85 : 0;
        p.slide = (p.slide || 0) + (target - (p.slide || 0)) * Math.min(1, dt * 6);
        p.mesh.position.y = CAR.floorY + (CAR.winSill + CAR.winTop) / 2 - p.slide;
      }
    }
  }

  /**
   * Performans: oyuncu trenin içindeyken yalnızca bulunduğu vagon ve iki komşusu çizilir
   * (aradaki kapalı uç duvarlar ötesini zaten gizler). playerU null ise hepsi görünür (peron, dış görünüm).
   */
  _cullCars(playerU) {
    const cars = this.layout.cars;
    let idx = -1;
    if (playerU != null) {
      idx = cars.findIndex((c) => playerU >= c.uStart - CAR.gap && playerU <= c.uEnd + CAR.gap);
    }
    cars.forEach((car, i) => {
      const view = this.views.get(car.id);
      // kabuk hep çizilir (dışarıdan/virajda boşluk görünmesin); yalnızca iç eşyalar gizlenir
      if (view) (view.contents || view.group).visible = idx < 0 || Math.abs(i - idx) <= 1;
    });
  }

  /** Bütün vagonlardaki sinyal panolarını çiz (paylaşılan doku). */
  drawSignal(info, dt) {
    this._signalT -= dt;
    if (this._signalT > 0) return;
    this._signalT = 0.2;
    const { ctx, canvas, texture } = this.signal;
    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = '#0d0a18';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, W - 8, H - 8);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (!info) {
      // yaklaşan makas yoksa pano boş kalır
      texture.needsUpdate = true;
      return;
    }
    const col = '#' + (SWITCH_COLORS[info.type] || 0x5fe8ff).toString(16).padStart(6, '0');
    const urgent = info.seconds < 8;
    ctx.fillStyle = col;
    ctx.font = 'bold 30px Nunito, sans-serif';
    ctx.fillText(info.hidden ? 'GİZLİ MAKAS ?' : (SWITCH_TYPES[info.type]?.label || 'MAKAS').toUpperCase(), W / 2, 34);
    ctx.fillStyle = urgent && Math.floor(this.time * 4) % 2 ? '#ff5a6a' : '#fff8ee';
    ctx.font = 'bold 64px Nunito, sans-serif';
    ctx.fillText(`${Math.max(0, info.seconds).toFixed(0)} sn`, W / 2, 92);
    // üç şerit: mevcut şerit, seçenekler, öndeki tehlikeler
    const lx = [W / 2 - 150, W / 2, W / 2 + 150];
    for (let l = 0; l < 3; l++) {
      const x = lx[l];
      const isCur = l === info.lane;
      const isTarget = l === info.target;
      const reachable = l === info.lane || info.options.includes(l);
      ctx.fillStyle = isTarget ? col : reachable ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(x - 55, 128, 110, 92);
      ctx.strokeStyle = isCur ? '#fff8ee' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = isCur ? 4 : 2;
      ctx.strokeRect(x - 55, 128, 110, 92);
      ctx.font = 'bold 40px Nunito, sans-serif';
      const icons = info.lanes[l];
      ctx.fillStyle = isTarget ? '#0d0a18' : '#fff8ee';
      ctx.fillText(icons.danger ? '⚠' : icons.reward ? '◆' : '·', x, 166);
      ctx.font = 'bold 18px Nunito, sans-serif';
      ctx.fillText(isCur ? 'BURADASIN' : reachable ? 'GEÇİLEBİLİR' : '—', x, 204);
    }
    ctx.fillStyle = '#d9c8a8';
    ctx.font = '20px Nunito, sans-serif';
    ctx.fillText(info.leverText, W / 2, H - 18);
    texture.needsUpdate = true;
  }

  worldPosOfObject(obj, out = new THREE.Vector3()) {
    return obj.getWorldPosition(out);
  }

  _tmp() {
    return _v;
  }
}
