// Yıldız Garı Seferi — oyun motoru köprüsü.
// Saf modülleri (ExpeditionSystem, RouteChoiceSystem, UpgradeRelicSystem, TrialSystem, TrainClassConfig) oyuna bağlar:
// olayları toplar, efekt listelerini uygular, sınav koreografisini yürütür, dünya içi göstergeleri ve kartları yönetir.
// Kurallar saf modüllerdedir; burada yalnızca uygulama ve görsel/ses vardır.
import * as THREE from 'three';
import { ExpeditionSystem, EXP_STATE, ACTS, SEALS_REQUIRED } from '../gameplay/ExpeditionSystem.js';
import { RouteChoiceSystem, ROUTES, LEVER_ROUTE, FORK_WINDOW } from '../gameplay/RouteChoiceSystem.js';
import { UpgradeRelicSystem, TRAIN_UPGRADES, RELICS } from '../gameplay/UpgradeRelicSystem.js';
import { TrialSystem, TRIALS } from '../gameplay/TrialSystem.js';
import { TRAIN_CLASSES, normalizeMeta, refreshUnlocks } from '../gameplay/TrainClassConfig.js';
import { BOILER, PLAYER } from '../config/gameConfig.js';
import { OBSTACLE_KINDS, biomeKinds } from '../gameplay/ObstacleCatalog.js';
import { kit } from '../biomes/kit.js';

const { part, PRIM } = kit;
const FOCUS_TIME = 6;
const GRAMO_TIME = 90; // gramofon bir plakta bu kadar çalar
const SEAL_PASSENGERS_PER_ACT = 2;
const SEAL_COLORS = { gonul: 0xff7a9a, kesif: 0x5fe8ff, ustalik: 0xffd36b, bonus: 0xc08aff };
const TRIAL_SWITCH_TYPE = { single: 'single', double: 'double', fast: 'fast', flicker: 'flicker' };
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

export class ExpeditionBridge {
  constructor(game) {
    this.g = game;
    this.exp = new ExpeditionSystem();
    this.routes = new RouteChoiceSystem(1);
    this.ur = new UpgradeRelicSystem(1);
    this.trials = new TrialSystem();
    this.cls = TRAIN_CLASSES.classic;
    this.reset();
  }

  /** Yeni yolculuk (ya da menü sahnesi) için sıfırla */
  reset(seed = 1) {
    this.exp.reset({ startD: this.g.trainD || 0, startTime: this.g.runTime || 0 });
    this.routes = new RouteChoiceSystem(seed ^ 0x51ed);
    this.ur = new UpgradeRelicSystem(seed ^ 0x7a11);
    this.trials.stop();
    this.focusCharge = 0;
    this.focusT = 0;
    this.staminaInfT = 0;
    this.telegraphCd = 0;
    this.gramoT = 0;
    this.switchEarly = 0;
    this.sealPassengers = 0;
    this.stopsThisAct = 0;
    this.trialDrain = 1;
    this.speedOverride = null;
    this.trialHold = false;
    this.trialZones = [];
    this.trialFog = 0;
    this.dimmed = false;
    this.repairOffer = false;
    this.extraStock = 0;
    this.relicQueue = [];
    this.victoryShown = false;
    this._statsCache = null;
    this._visKey = '';
    this._relicVisKey = '';
    this._closeCard();
    this._closeVictory();
  }

  get meta() {
    const d = this.g.save.data;
    d.meta = normalizeMeta(d.meta);
    return d.meta;
  }

  /** Yeni seferin başlangıcı: lokomotif sınıfını uygula */
  startRun(classId) {
    const g = this.g;
    this.reset(g.seed);
    this.cls = TRAIN_CLASSES[classId] || TRAIN_CLASSES.classic;
    g.health.lives = Math.min(g.health.maxLives, this.cls.lives);
    for (const id of this.cls.startUpgrades) this.ur.grantUpgrade(id);
    if (this.cls.startRelics === 'random1') {
      const r = this.ur.relicChoices(1, 99)[0];
      if (r) this._grantRelic(r, { silent: true });
    } else for (const id of this.cls.startRelics) this._grantRelic(id, { silent: true });
    this._statsCache = null;
  }

  /** Sınıfın açık vagonları (startAtStop sonrası) */
  openClassCars() {
    for (const t of this.cls.mods.openCars || []) if (!this.g.interior.layout.has(t)) this.g.unlockCar(t);
  }

  // ====================================================================== çarpanlar
  get stats() {
    this._statsCache ??= this.ur.stats();
    return this._statsCache;
  }

  routeMods() {
    return this.routes.getModifiers();
  }

  /** Dünya zaman ölçeği (Rüya Odağı) */
  get timeScale() {
    return this.focusT > 0 ? 0.5 : 1;
  }

  /** Prizma kazanımı: rota ve sınıf çarpanları */
  prisms(n, src = '') {
    let m = this.routeMods().prisms;
    if (src === 'dish') m *= (this.cls.mods.dishPrisms || 1) * this.stats.dishTip;
    return Math.max(0, Math.round(n * m));
  }

  /** Kazan basınç düşüşü çarpanı */
  drainMult() {
    return this.stats.pressureDrain * (this.cls.mods.boilerDrain || 1) * this.trialDrain;
  }

  /** Hız hedefi çarpanı/üst değeri */
  speed(v) {
    if (this.speedOverride != null && v > 0) return Math.max(v, this.speedOverride);
    return v * this.routeMods().speed;
  }

  perfectSwitchMult() {
    return this.cls.mods.perfectSwitch || 1;
  }

  /** Hasar combo'yu sıfırlayacak: kalkan varsa harcanır, true = sıfırlama */
  shouldResetCombo() {
    return !this.ur.consumeComboShield();
  }

  /** Durak kalkış penceresine ek süre (Çaydanlık Tılsımı) */
  extraDepartWindow(stop) {
    return stop?.extraWindow || 0;
  }

  // ====================================================================== olaylar
  /** Oyun olayları: mühür sayaçları, yadigâr sinerjileri, sınav geri bildirimi, odak şarjı */
  on(event, payload = {}) {
    const g = this.g;
    if (!g || g.attract) return;
    const sealed = this.exp.note(event, payload);
    if (sealed) this._sealGained(sealed);
    switch (event) {
      case 'switch:perfect':
        this.addFocus(0.15);
        break;
      case 'hit':
        this.trials.noteHit();
        break;
      case 'task:done':
        this.addFocus(0.1);
        break;
      case 'photo:encounter':
        if (this.exp.addSeal('kesif')) this._sealGained('kesif');
        if (this.trials.notePhoto(payload.event)) this.relicQueue.push({ golden: true });
        break;
      case 'telescope:portal':
        if (this.exp.addSeal('kesif')) this._sealGained('kesif');
        break;
      case 'story:end':
        if (payload.happy) this.addFocus(0.2);
        if (payload.npc?.isSealPassenger && payload.happy) this._gonul(payload.npc);
        break;
      case 'request:done':
        if (payload.npc?.isSealPassenger && (payload.npc.happy ?? 1) >= 1) this._gonul(payload.npc);
        break;
      default:
        break;
    }
    const fx = this.ur.evaluateTrigger(event, payload, { lives: g.health.lives, maxLives: g.health.maxLives });
    if (fx.length) this.applyFx(fx);
  }

  _gonul(npc) {
    if (npc._sealDone) return;
    npc._sealDone = true;
    if (npc._sealStar) npc._sealStar.visible = false;
    if (this.exp.addSeal('gonul')) this._sealGained('gonul');
    this.relicQueue.push({ golden: false });
  }

  addFocus(n) {
    if (this.focusT > 0) return;
    const before = this.focusCharge;
    this.focusCharge = Math.min(1, this.focusCharge + n);
    if (before < 1 && this.focusCharge >= 1) this.g.sfx.sparkle?.();
  }

  /** Boşluk: Rüya Odağı */
  activateFocus() {
    if (this.focusT > 0 || this.focusCharge < 1) {
      this.g.sfx.invalid?.();
      return false;
    }
    this.focusCharge = 0;
    this.focusT = FOCUS_TIME;
    this.g.sfx.focus?.({ on: true });
    return true;
  }

  /** Efekt listesini oyuna uygula */
  applyFx(fx) {
    const g = this.g;
    const ig = g.inside;
    const shown = new Set();
    for (const f of fx) {
      switch (f.type) {
        case 'ADD_PRESSURE':
          ig.pressure = Math.min(BOILER.max, ig.pressure + f.amount * BOILER.max);
          break;
        case 'INFINITE_STAMINA':
          this.staminaInfT = Math.max(this.staminaInfT, f.secs);
          break;
        case 'ADD_COMBO':
          g.scoring.comboUp(f.amount);
          break;
        case 'EXTEND_TASKS':
          for (const t of ig.tasks) if (isFinite(t.left) && t.left < 9000 && t.type !== 'boiler') t.left += f.secs;
          break;
        case 'ADD_PRISMS':
          g.run.prisms += f.amount;
          break;
        case 'SWITCH_EARLY':
          this.switchEarly = Math.max(this.switchEarly, f.secs);
          break;
        case 'ADD_LIFE':
          g.health.heal(f.amount);
          g.sfx.life?.();
          break;
        case 'DEPART_WINDOW': {
          const st = ig.stopStation;
          if (st) st.extraWindow = (st.extraWindow || 0) + f.secs;
          break;
        }
        case 'ADD_FOCUS':
          this.addFocus(f.amount);
          break;
        case 'ADD_PATIENCE':
          for (const t of ig.tasks) if (t.data?.npc && isFinite(t.left)) t.left += f.secs;
          break;
        default:
          break;
      }
      if (f.relic && !shown.has(f.relic)) {
        shown.add(f.relic);
        const r = RELICS[f.relic];
        ig.popup(`${r.icon} ${r.name}`, 'gold');
      }
    }
  }

  // ====================================================================== mühürler ve yolcular
  _sealGained(type) {
    const g = this.g;
    const n = this.exp.sealCount;
    g.sfx.seal?.({ n });
    g.inside.popup(`${'●'.repeat(n)}${'○'.repeat(SEALS_REQUIRED - n)}`, 'gold');
    const names = { gonul: 'Gönül mührü', kesif: 'Keşif mührü', ustalik: 'Ustalık mührü', bonus: 'Kâbus mührü' };
    g.inside.journalNote('◈', names[type] || 'Mühür', true);
    this._visKey = '';
  }

  /** Duraktan binen yolcu: perde başına 1–2 Mühür Yolcusu (başında altın yıldız) */
  onBoard(n) {
    if (!n || n.ghost || this.g.attract) return;
    if (this.sealPassengers >= SEAL_PASSENGERS_PER_ACT) return;
    if (this.exp.state !== EXP_STATE.TRAVELING) return;
    const force = this.sealPassengers === 0 && this.stopsThisAct >= 2;
    if (!force && Math.random() > 0.3) return;
    this.sealPassengers++;
    n.isSealPassenger = true;
    const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTexture(), color: 0xffe08a, transparent: true, depthWrite: false }));
    star.scale.setScalar(0.26);
    star.position.set(0, 2.18, 0);
    star.renderOrder = 5;
    n.holder.add(star);
    n._sealStar = star;
  }

  // ====================================================================== duraklar ve rota
  onStopArrive(stop, first = false) {
    const g = this.g;
    if (g.attract) return;
    this.stopsThisAct++;
    this.on('stop:arrive', { first });
    // varılan durakta geçilen rotanın bonusu
    const done = this.routes.active;
    this.repairOffer = false;
    this.extraStock = 0;
    if (done && !first) {
      const b = ROUTES[done].bonus;
      if (b.repair) this.repairOffer = true;
      if (b.extraUpgrade) this.extraStock = b.extraUpgrade;
      if (b.goldenRelic) this.relicQueue.push({ golden: true });
      if (b.bonusSeal && this.exp.addSeal('bonus')) this._sealGained('bonus');
      this.on('route:complete', { route: done });
    }
    this.ur.rollStock(3 + this.extraStock);
    if (this.stats.extRefillAtStop) g.inside.extFuel = g.inside.extMax;
    if (!stop.final) {
      this.routes.openFork();
      g.sfx.fork?.({ route: 'discovery' });
    }
    this._visKey = '';
  }

  onStopDepart() {
    const g = this.g;
    const c = this.routes.commit();
    if (!c) return;
    this.exp.recordRoute(c.route);
    const r = ROUTES[c.route];
    g.inside.popup(`${r.icon} ${r.name}`, 'big');
    g.sfx.fork?.({ route: c.route });
    g.difficulty.invalidate?.();
    this._visKey = '';
  }

  /** Kol: kavşak açıksa rota seçer. true = kol rotaya gitti */
  onLever(dir) {
    const g = this.g;
    if (!this.routes.isOpen) return false;
    const zone = g.switches.activeZone();
    if (!g.inside.stopStation && zone && zone.windowOpen && !zone.resolved) return false; // yolda makas önceliklidir
    const id = this.routes.choose(dir);
    if (!id) return false;
    g.sfx.fork?.({ route: id });
    this._visKey = '';
    return true;
  }

  /** Debug: yolda süreli kavşak */
  triggerFork() {
    this.routes.openFork({ timeLeft: this.g.inside.stopStation ? Infinity : FORK_WINDOW });
    this._visKey = '';
    return this.routes.fork;
  }

  // ====================================================================== güncelleme
  update(dt) {
    const g = this.g;
    if (g.attract) return;
    const ig = g.inside;
    this.ur.tick(dt);
    if (this.focusT > 0) {
      this.focusT -= dt;
      if (this.focusT <= 0) g.sfx.focus?.({ on: false });
    }
    if (this.staminaInfT > 0) {
      this.staminaInfT -= dt;
      g.fps.stamina = PLAYER.stamina;
    }
    // yükseltmeler: oyuncu hareketi ve ocak
    const st = this.stats;
    g.fps.runMul = st.runSpeed;
    g.fps.regenMul = st.staminaRegen;
    g.interior.doorSense = st.doorSense;
    ig.stove.mods.perfectWindow = st.perfectWindow;
    ig.stove.mods.burn = st.burnThreshold;
    ig.stove.mods.minHeat = st.stoveMinHeat;
    if (this.telegraphCd > 0) this.telegraphCd = Math.max(0, this.telegraphCd - dt);
    // Altın Gramofon İğnesi: plak çalarken yolcu görevleri yavaş akar, mutluluk artar
    if (this.gramoT > 0) {
      this.gramoT -= dt;
      if (st.gramophoneTaskRate < 1) {
        for (const t of ig.tasks) if (t.data?.npc && isFinite(t.left)) t.left += dt * (1 - st.gramophoneTaskRate);
        for (const n of ig.npcs) if (!n.ghost) n.happy = Math.min(1.2, (n.happy ?? 1) + st.gramophoneHappy * dt);
      }
    }
    // kavşak (debug yol kavşağı süreli)
    const c = this.routes.update(dt);
    if (c) {
      this.exp.recordRoute(c.route);
      ig.popup(`${ROUTES[c.route].icon} ${ROUTES[c.route].name}`, 'big');
      this._visKey = '';
    }
    // sefer durum makinesi
    for (const e of this.exp.update(dt, g.trainD)) this._onExpEvent(e);
    // sınav
    if (this.trials.running) {
      this._checkTrialZones();
      const evs = this.trials.update(dt, { pressure: ig.pressure / BOILER.max, alive: g.health.lives > 0 && g.deadTimer < 0 });
      for (const e of evs) this._onTrialEvent(e);
    }
    if (this.trialFog > 0) g.world.env.fogBoostTarget = Math.max(g.world.env.fogBoostTarget, this.trialFog);
    // yadigâr seçimi: ekranda kart yoksa ve diyalog açık değilse sıradakini göster
    if (this.relicQueue.length && !this.card && !ig.dialog && !this.victoryEl) this._showRelicCard(this.relicQueue.shift());
    this._updateFocusGlow();
    this._syncVisuals();
  }

  _onExpEvent(e) {
    const g = this.g;
    const ig = g.inside;
    switch (e.type) {
      case 'trial:approach': {
        const t = TRIALS[e.trial];
        ig.popup(`${this.exp.actInfo.roman} · ${t.icon} ${t.name}`, 'big');
        g.sfx.trialSting?.();
        break;
      }
      case 'trial:start':
        this.startTrial(e.trial);
        break;
      case 'act:next':
        this.sealPassengers = 0;
        this.stopsThisAct = 0;
        ig.popup(`${this.exp.actInfo.roman} · ${this.exp.actInfo.name}`, 'big');
        g.sfx.chime?.();
        this._visKey = '';
        break;
      case 'victory':
        this.beginVictory();
        break;
      default:
        break;
    }
  }

  // ====================================================================== Rüya Sınavı
  startTrial(id) {
    const g = this.g;
    if (!TRIALS[id]) return false;
    if (this.exp.state !== EXP_STATE.TRIAL_ACTIVE) this.exp.forceTrial(ACTS.findIndex((a) => a.trial === id));
    this.trials.start(id);
    this.trialZones = [];
    // sınav kendi koreografisini kurar: ileride üretilmiş içerik temizlenir, üretim duraklar
    const from = g.trainD + 140;
    g.obstacles.dissolveRange(from, from + 4000);
    g.switches.clearAfter?.(from);
    g.world.track.clearZonesAfter?.(from);
    // sınav sırasında durak yok: planlı duraklar sınavın ötesine kayar (durak bölgesi makas/engel engellemesin)
    g.stops.clearAfter(g.trainD + 60);
    g.stops.nextD = Math.max(g.stops.nextD, g.trainD + 1400);
    this.trialHold = true;
    g.sfx.trialSting?.();
    this._visKey = '';
    return true;
  }

  _onTrialEvent(e) {
    const g = this.g;
    const ig = g.inside;
    switch (e.type) {
      case 'FOG_ON':
        this.trialFog = 2.2;
        g.world.env.fogBoostTarget = 2.2;
        break;
      case 'STORM_ON':
        this.trialFog = 1.4;
        g.world.env.fogBoostTarget = 1.4;
        g.cam.shakeAmp = Math.max(g.cam.shakeAmp, 0.5);
        break;
      case 'DIM_LIGHTS':
        if (g.interior.lampsOn) {
          g.interior.setLamps(false);
          this.dimmed = true;
        }
        break;
      case 'SPAWN_GHOSTS':
        for (let i = 0; i < e.count; i++) ig.addPassenger('ghost', g.world.currentId);
        break;
      case 'SPAWN_SWITCH':
        this._trialSwitch(TRIAL_SWITCH_TYPE[e.kind] || 'double');
        break;
      case 'PRESSURE_DRAIN':
        this.trialDrain = e.mult;
        break;
      case 'BREAK_WINDOW':
        ig.breakWindow();
        break;
      case 'SPAWN_ENCOUNTER':
        g.director.force?.(e.id);
        break;
      case 'SPEED':
        this.speedOverride = e.value;
        break;
      case 'TRIGGER_FIRE':
        ig.spawnFire(null, { force: true });
        break;
      case 'JAM_DOOR':
        this._jamDoor();
        break;
      case 'GATE_OPEN':
        g.sfx.gate?.();
        g.flash = Math.max(g.flash, 0.6);
        break;
      case 'TRIAL_COMPLETE':
        this._finishTrial(e.passed, e.photoBonus);
        break;
      default:
        break;
    }
  }

  /** Sınav makası: 300 m ileride, trenin şeridini engelleyen tek satır (kaçınılabilir) */
  _trialSwitch(type) {
    const g = this.g;
    const gen = g.generator;
    const d = g.trainD + Math.max(130, g.speed * 14);
    gen.reachable = [true, true, true];
    // engel trenin o mesafedeki şeridini kapatır, makas kaçış yolunu açar (durak bölgesinde engel konmaz)
    const lane = g.path.laneAt(d);
    const zone = gen.placeSwitch(d, type) || gen.placeSwitch(d + 40, 'double');
    if (!zone) return;
    this.trialZones.push({ zone, hits: this.trials.active?.hits ?? 0 });
    if (!(zone.dirs[lane] || []).length) return;
    const kinds = biomeKinds(g.world.currentId).filter((k) => k.behavior === 'static');
    const kind = kinds[0] || Object.values(OBSTACLE_KINDS).find((k) => k.behavior === 'static');
    if (kind) gen.emitObstacle(kind, [lane], d + 48, { lockRem: 0 });
  }

  /** Sınav makasları: tren bölgeyi hasarsız geçerse 'doğru geçiş' sayılır */
  _checkTrialZones() {
    const g = this.g;
    const a = this.trials.active;
    if (!a) return;
    this.trialZones = this.trialZones.filter((z) => {
      if (g.trainD < z.zone.d + 30) return true;
      this.trials.noteSwitch(a.hits === z.hits);
      return false;
    });
  }

  _jamDoor() {
    const g = this.g;
    const ig = g.inside;
    const L = g.interior.layout;
    if (ig.jamTask) return;
    const pu = g.fps.pos.u;
    // oyuncunun arkasında kalan ilk kapı: levyeye (kazan dairesi, önde) yolu kapanmaz
    const car = L.cars.find((c, i) => i < L.cars.length - 1 && c.uStart > pu && c.type !== 'cab' && c.type !== 'boiler');
    if (car && g.interior.setDoorJammed(car, true)) ig.jamTask = ig.addTask('jam', { jamCar: car }, 9999);
  }

  _finishTrial(passed, photoBonus) {
    const g = this.g;
    const ig = g.inside;
    const act = this.exp.act;
    this.trialFog = 0;
    g.world.env.fogBoostTarget = 0;
    if (this.dimmed && !ig.darkTask) g.interior.setLamps(true);
    this.dimmed = false;
    this.trialDrain = 1;
    this.speedOverride = null;
    this.trialHold = false;
    g.generator.restartAt(g.trainD + 220);
    g.sfx.trialSting?.({ end: true, passed });
    const res = this.exp.finishTrial(passed);
    if (res === 'act:complete') {
      ig.popup(`${ACTS[act].roman} ✓`, 'big');
      ig.journalNote('🏅', `${ACTS[act].name} sınavı geçildi`, true);
      this.relicQueue.push({ golden: false });
      if (photoBonus) this.relicQueue.push({ golden: true });
      const m = this.meta;
      m.actsCleared = Math.max(m.actsCleared, act + 1);
      this._metaUnlocks();
    } else {
      ig.popup(`${TRIALS[this.trials.active?.id]?.icon || '✕'} ✕`, 'warn');
      ig.journalNote('🌫', `${ACTS[act].name} sınavı tekrar edilecek`, false);
    }
    this.trials.stop();
    this._visKey = '';
  }

  _metaUnlocks() {
    const g = this.g;
    const m = this.meta;
    for (const id of this.ur.relics) if (!m.relicsSeen.includes(id)) m.relicsSeen.push(id);
    const fresh = refreshUnlocks(m);
    for (const id of fresh) g.inside.popup(`${TRAIN_CLASSES[id].icon} ${TRAIN_CLASSES[id].name}`, 'big');
    g.save.save();
    return fresh;
  }

  // ====================================================================== yükseltme/yadigâr verme
  grantUpgrade(id) {
    const ok = this.ur.grantUpgrade(id);
    if (ok) {
      this._statsCache = null;
      const u = TRAIN_UPGRADES[id];
      this.g.inside.journalNote(u.icon, u.name, true);
    }
    return ok;
  }

  _grantRelic(id, { silent = false } = {}) {
    if (!this.ur.grantRelic(id)) return false;
    this.exp.recordRelic(id);
    const m = this.meta;
    if (!m.relicsSeen.includes(id)) m.relicsSeen.push(id);
    if (!silent) {
      const r = RELICS[id];
      this.g.sfx.relic?.();
      this.g.inside.journalNote(r.icon, r.name, true);
      this._metaUnlocks();
    }
    this._relicVisKey = '';
    return true;
  }

  grantRelic(id) {
    return this._grantRelic(id);
  }

  /** Atölye satın alımı (Nuri). Dönüş: { ok, price, reason } */
  buyUpgrade(id) {
    const g = this.g;
    const r = this.ur.buyUpgrade(id, g.run.prisms || 0);
    if (r.ok) {
      g.run.prisms -= r.price;
      this._statsCache = null;
      const u = TRAIN_UPGRADES[id];
      g.inside.journalNote(u.icon, u.name, true);
      g.sfx.relic?.();
    }
    return r;
  }

  /** Huzur Hattı sonrası tamir: 15 ◆ → +1 kalp */
  buyRepair() {
    const g = this.g;
    const price = this.ur.applyShopDiscount(15);
    if (!this.repairOffer) return { ok: false, reason: 'stock' };
    if ((g.run.prisms || 0) < price) return { ok: false, reason: 'prisms', price };
    if (g.health.lives >= g.health.maxLives) return { ok: false, reason: 'full' };
    g.run.prisms -= price;
    g.health.heal(1);
    g.sfx.life?.();
    this.ur.markBought();
    this.repairOffer = false;
    return { ok: true, price };
  }

  // ====================================================================== Kabin Telgrafı
  telegraphReady() {
    return this.stats.remoteSwitch && this.telegraphCd <= 0;
  }

  telegraph(dir) {
    if (!this.telegraphReady()) {
      this.g.sfx.invalid?.();
      return false;
    }
    const z = this.g.switches.activeZone();
    if (!z || !z.windowOpen || z.resolved) {
      this.g.sfx.invalid?.();
      return false;
    }
    this.g.inside.setLever(dir);
    this.telegraphCd = this.stats.remoteSwitchCooldown;
    return true;
  }

  onGramophone() {
    this.gramoT = GRAMO_TIME;
  }

  // ====================================================================== Rüya Odağı parıltısı
  _updateFocusGlow() {
    const ig = this.g.inside;
    const on = this.focusT > 0;
    if (!on && !this._glowOn) return;
    this._glowOn = on;
    const pulse = 1 + Math.sin(this.g.realTime * 6) * 0.15;
    for (const n of ig.npcs) {
      if (!n.bubble) continue;
      if (n.request) n.bubble.scale.setScalar(on ? 0.55 * pulse : 0.45);
      if (n.bubble.material?.color) n.bubble.material.color.setHex(on && n.request ? 0xffd36b : 0xffffff);
    }
    for (const it of ig.lostItems) if (it.glow) it.glow.material.color?.setHex(on ? 0xffd36b : 0xffffff);
    for (const s of ig.suitcases) if (s.owner?.task || s.task) ig._setSuitHighlight?.(s, on ? 1 : 0);
  }

  // ====================================================================== dünya içi göstergeler
  _syncVisuals() {
    const g = this.g;
    const slots = this.exp.sealSlots();
    const fork = this.routes.isOpen ? this.routes.fork.choice || 'open' : this.routes.active || '';
    const key = `${slots.join(',')}|${fork}|${this.routes.isOpen}|${this.telegraphCd > 0}|${this.stats.remoteSwitch}`;
    const blink = this.routes.isOpen && !this.routes.fork.choice;
    if (key !== this._visKey || blink) {
      this._visKey = key;
      const on = Math.sin(g.realTime * 6) > 0;
      g.interior.root?.traverse((o) => {
        const u = o.userData;
        if (u.sealSocket !== undefined) {
          const t = slots[u.sealSocket];
          u.lamp.material.color.setHex(t ? SEAL_COLORS[t] : 0x3a2a1a);
        }
        if (u.routeLamp) {
          const id = LEVER_ROUTE[u.routeLamp];
          const lit = this.routes.isOpen ? (this.routes.fork.choice ? this.routes.fork.choice === id : on) : this.routes.active === id;
          u.lamp.material.color.setHex(lit ? ROUTES[id].color : 0x2a2018);
        }
        if (u.telegraphLamp) {
          const st = this.stats.remoteSwitch;
          u.telegraphLamp.material.color.setHex(!st ? 0x2a2018 : this.telegraphCd > 0 ? 0xff5a3a : 0x6aff8a);
        }
      });
    }
    // koleksiyon vagonu yadigârları
    const rk = `${this.ur.relics.join(',')}|${g.interior.layout.has('collection')}`;
    if (rk !== this._relicVisKey) {
      this._relicVisKey = rk;
      this._placeRelics();
    }
  }

  _placeRelics() {
    const g = this.g;
    g.interior.root?.traverse((o) => {
      if (!o.userData.relicSlots) return;
      const slots = o.userData.relicSlots;
      for (const s of slots) {
        if (s.mesh) {
          s.group.remove(s.mesh);
          s.mesh = null;
        }
      }
      this.ur.relics.forEach((id, i) => {
        const s = slots[i];
        if (!s) return;
        const m = relicModel(id);
        m.position.copy(s.pos);
        m.userData.interact = { kind: 'relic', id };
        m.traverse((c) => {
          if (c.isMesh) c.userData.interact = { kind: 'relic', id };
        });
        s.group.add(m);
        s.mesh = m;
      });
    });
  }

  // ====================================================================== yadigâr seçim kartı
  _showRelicCard(entry) {
    const g = this.g;
    const salt = this.ur.relics.length * 7 + this.exp.act * 31 + (entry.golden ? 3 : 0);
    if (entry.golden) {
      const id = this.ur.relicChoices(1, salt)[0];
      if (id) {
        this._grantRelic(id);
        const r = RELICS[id];
        g.inside.popup(`${r.icon} ${r.name}`, 'big');
      }
      return;
    }
    const choices = this.ur.relicChoices(3, salt);
    if (!choices.length) return;
    const el = document.createElement('div');
    el.className = 'relic-card';
    el.innerHTML =
      `<div class="rc-title">◈</div><div class="rc-row">` +
      choices.map((id) => `<button class="rc-opt" data-relic="${id}"><span class="rc-ic">${RELICS[id].icon}</span><b>${esc(RELICS[id].name)}</b><span class="rc-fx">${esc(RELICS[id].short)}</span></button>`).join('') +
      `</div>`;
    el.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-relic]');
      if (!b) return;
      ev.stopPropagation();
      this._grantRelic(b.dataset.relic);
      this._closeCard();
    });
    document.body.appendChild(el);
    this.card = el;
    const ig = g.inside;
    this._cardCursor = !ig.cursorMode;
    if (this._cardCursor) {
      ig.cursorMode = true;
      g.fps.exitLock();
    }
  }

  _closeCard() {
    if (!this.card) return;
    this.card.remove();
    this.card = null;
    const g = this.g;
    if (this._cardCursor && g.inside) {
      g.inside.cursorMode = false;
      if (g.state.state === 'playing') g.fps.requestLock(g.renderer.domElement);
    }
    this._cardCursor = false;
  }

  // ====================================================================== Yıldızlar Garı
  beginVictory() {
    const g = this.g;
    if (this._finalStop) return;
    this._finalStop = g.stops.spawnFinal?.(g.trainD + 650);
    g.sfx.fanfare?.();
    g.inside.popup('✦ Yıldızlar Garı ✦', 'big');
  }

  /** Final durağına yanaşıldı */
  onVictoryArrive(stop) {
    const g = this.g;
    if (this.victoryShown) return;
    this.victoryShown = true;
    this.exp.stats.victoryTime = g.runTime;
    for (const n of g.inside.npcs) n.figure?.userData?.setFace?.('happy', 20);
    g.sfx.fanfare?.();
    const m = this.meta;
    m.victories = (m.victories || 0) + 1;
    const fresh = this._metaUnlocks();
    setTimeout(() => this._showVictory(stop, fresh), 2200);
  }

  _showVictory(stop, fresh) {
    const g = this.g;
    const mm = Math.floor((g.runTime || 0) / 60);
    const ss = String(Math.floor((g.runTime || 0) % 60)).padStart(2, '0');
    const routes = this.exp.stats.routes.map((r) => ROUTES[r]?.icon || '').join(' ');
    const relics = this.ur.relics.map((id) => RELICS[id].icon).join(' ');
    const el = document.createElement('div');
    el.className = 'victory-screen';
    el.innerHTML = `<div class="vs-card">
      <div class="vs-star">✦</div>
      <h1>Yıldızlar Garı</h1>
      <div class="vs-grid">
        <div><span>⏱</span><b>${mm}:${ss}</b></div>
        <div><span>🛤</span><b>${routes || '—'}</b></div>
        <div><span>◈</span><b>${relics || '—'}</b></div>
        ${fresh.length ? `<div><span>🚂</span><b>${fresh.map((id) => esc(TRAIN_CLASSES[id].name)).join(', ')}</b></div>` : ''}
      </div>
      <div class="vs-btns"><button data-v="endless">Sonsuz Gece'ye Devam Et</button><button data-v="new" class="primary">Yeni Sefer</button></div>
    </div>`;
    el.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-v]');
      if (!b) return;
      ev.stopPropagation();
      this._closeVictory();
      if (b.dataset.v === 'endless') {
        this.exp.startEndless(g.trainD);
        g.stops.resumePlanning?.(g.trainD);
        this._finalStop = null;
        g.inside.popup('☾ Sonsuz Gece', 'big');
      } else g.startRun();
    });
    document.body.appendChild(el);
    this.victoryEl = el;
    g.inside.cursorMode = true;
    g.fps.exitLock();
  }

  _closeVictory() {
    if (!this.victoryEl) return;
    this.victoryEl.remove();
    this.victoryEl = null;
    const g = this.g;
    if (g.inside) g.inside.cursorMode = false;
    if (g.state?.state === 'playing') g.fps.requestLock(g.renderer.domElement);
  }

  /** Debug: zafer sekansı */
  reachVictory() {
    this.exp.forceVictory(this.g.runTime);
    this.beginVictory();
  }

  // ====================================================================== HUD verisi
  hud() {
    const e = this.exp;
    const t = this.trials.active;
    return {
      roman: e.mode === 'endless' ? '☾' : e.actInfo.roman,
      seals: e.sealSlots(),
      focus: this.focusT > 0 ? this.focusT / FOCUS_TIME : this.focusCharge,
      focusActive: this.focusT > 0,
      trial: t && !t.done ? { icon: t.def.icon, p: this.trials.progress(), resonance: t.def.goal.resonance !== undefined ? t.resonance : null } : null,
      fork: this.routes.isOpen ? { choice: this.routes.fork.choice } : null,
      route: this.routes.active,
      slots: this.stats.carrySlots,
    };
  }

  /** Hata ayıklama özeti */
  debugInfo() {
    return {
      mode: this.exp.mode,
      act: this.exp.act,
      state: this.exp.state,
      seals: this.exp.sealSlots(),
      actDist: Math.round(this.exp.actDist),
      route: this.routes.active,
      fork: this.routes.fork ? { ...this.routes.fork } : null,
      mods: this.routeMods(),
      upgrades: this.ur.upgrades.slice(),
      relics: this.ur.relics.slice(),
      stock: this.ur.stock.slice(),
      class: this.cls.id,
      focus: { charge: this.focusCharge, t: this.focusT },
      trial: this.trials.active ? { id: this.trials.active.id, t: this.trials.active.t, resonance: this.trials.active.resonance } : null,
    };
  }

  // ====================================================================== kayıt
  serialize() {
    return { v: 1, cls: this.cls.id, exp: this.exp.serialize(), routes: this.routes.serialize(), ur: this.ur.serialize(), focus: this.focusCharge };
  }

  deserialize(d, trainD = 0) {
    if (!d || d.v !== 1) return;
    this.cls = TRAIN_CLASSES[d.cls] || TRAIN_CLASSES.classic;
    this.exp.deserialize(d.exp, trainD);
    this.routes.deserialize(d.routes);
    this.ur.deserialize(d.ur);
    this.focusCharge = Number(d.focus) || 0;
    this._statsCache = null;
    this._visKey = '';
    this._relicVisKey = '';
  }
}

// ---------------------------------------------------------------------- yardımcı görseller
let _starTex = null;
function starTexture() {
  if (_starTex) return _starTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const grd = x.createRadialGradient(32, 32, 2, 32, 32, 30);
  grd.addColorStop(0, 'rgba(255,240,180,1)');
  grd.addColorStop(1, 'rgba(255,200,80,0)');
  x.fillStyle = grd;
  x.fillRect(0, 0, 64, 64);
  x.fillStyle = '#fff4c0';
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 9 : 22;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
  }
  x.closePath();
  x.fill();
  _starTex = new THREE.CanvasTexture(c);
  _starTex.colorSpace = THREE.SRGBColorSpace;
  return _starTex;
}

const RELIC_PARTS = {
  watchmaker_gear: () => [part(new THREE.TorusGeometry(0.1, 0.03, 6, 12), 0xd9a441, { r: [Math.PI / 2, 0, 0] }), ...Array.from({ length: 8 }, (_, i) => part(PRIM.box, 0xd9a441, { p: [Math.cos((i * Math.PI) / 4) * 0.13, 0, Math.sin((i * Math.PI) / 4) * 0.13], r: [0, -(i * Math.PI) / 4, 0], s: [0.05, 0.04, 0.03] }))],
  chef_star_spice: () => [part(PRIM.cyl, 0xe8d8b0, { p: [0, 0.05, 0], s: [0.1, 0.12, 0.1] }), part(PRIM.octa, 0xffd23a, { p: [0, 0.16, 0], s: 0.09 })],
  warm_scarf: () => [part(new THREE.TorusGeometry(0.09, 0.035, 6, 14), 0xc83a4a, { r: [Math.PI / 2, 0, 0] }), part(PRIM.box, 0xc83a4a, { p: [0.06, -0.06, 0.06], r: [0.3, 0, 0.2], s: [0.05, 0.14, 0.02] })],
  firefighter_badge: () => [part(PRIM.cyl, 0xd9a441, { r: [Math.PI / 2, 0, 0], s: [0.18, 0.02, 0.18] }), part(PRIM.cone, 0xff7a2a, { p: [0, 0.01, 0.02], r: [Math.PI / 2, 0, 0], s: [0.06, 0.08, 0.02] })],
  ghost_puncher: () => [part(PRIM.box, 0x8a8aa0, { s: [0.06, 0.05, 0.18] }), part(PRIM.box, 0x8a8aa0, { p: [0, 0.05, -0.05], r: [-0.3, 0, 0], s: [0.05, 0.03, 0.12] }), part(PRIM.sphere, 0xcfeaff, { p: [0, 0.1, 0.05], s: 0.06 })],
  whale_feather: () => [part(PRIM.cone, 0xbfe8ff, { r: [0, 0, 0.5], s: [0.05, 0.3, 0.02] }), part(PRIM.cyl, 0x8ab0c8, { p: [0.07, -0.13, 0], r: [0, 0, 0.5], s: [0.008, 0.12, 0.008] })],
  teapot_charm: () => [part(PRIM.sphere, 0xb8d8c8, { s: [0.16, 0.13, 0.16] }), part(PRIM.cyl, 0xb8d8c8, { p: [0.1, 0.02, 0], r: [0, 0, -0.8], s: [0.025, 0.1, 0.025] }), part(PRIM.sphere, 0xd9a441, { p: [0, 0.08, 0], s: 0.04 })],
  dream_jar: () => [part(PRIM.cyl, 0xa8d8ff, { s: [0.12, 0.16, 0.12] }), part(PRIM.cyl, 0x8a5a3a, { p: [0, 0.09, 0], s: [0.11, 0.03, 0.11] }), part(PRIM.sphere, 0xffe08a, { p: [0, 0, 0], s: 0.06 })],
  brass_whistle_reed: () => [part(PRIM.cyl, 0xd9a441, { r: [0, 0, Math.PI / 2], s: [0.04, 0.22, 0.04] }), part(PRIM.cone, 0xd9a441, { p: [0.13, 0, 0], r: [0, 0, -Math.PI / 2], s: [0.07, 0.06, 0.07] })],
  compass_prism: () => [part(PRIM.cyl, 0xd9a441, { s: [0.16, 0.03, 0.16] }), part(PRIM.octa, 0xc08aff, { p: [0, 0.08, 0], s: [0.07, 0.12, 0.07] })],
};

function relicModel(id) {
  const g = new THREE.Group();
  const m = kit.mesh((RELIC_PARTS[id] || RELIC_PARTS.compass_prism)());
  m.position.y = 0.12;
  g.add(m);
  const h = kit.halo(0xffe08a, 0.5, 0.35);
  h.position.y = 0.14;
  g.add(h);
  return g;
}
