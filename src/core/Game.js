// Oyun orkestratörü: bütün sistemleri kurar, birbirine bağlar ve oyun döngüsünü yürütür.
import { StopSystem, STOP, stopThroat } from '../gameplay/StopSystem.js';
import { CAR } from '../interior/TrainLayout.js';
import { BUSINESS } from '../business/BusinessConfig.js';
import { fxMul, fxAdd } from '../business/SkillTree.js';
import { setVendorFx } from '../interior/vendorItems.js';
import { normalizeResume, RESUME_VERSION } from '../systems/ResumeState.js';
const CAR_GAP = CAR.gap;
import { Tutorial } from '../interior/Tutorial.js';
import * as THREE from 'three';
import { EventBus } from './EventBus.js';
import { setLodScale } from './AssetManager.js';
import { GameLoop } from './GameLoop.js';
import { GameState, STATE, createRunStats } from './GameState.js';
import { Random } from './Random.js';
import { GAME, SCORE } from '../config/gameConfig.js';
import { BIOMES, getBiomeData } from '../config/biomeConfig.js';
import { Renderer } from '../rendering/Renderer.js';
import { FollowCamera } from '../rendering/Camera.js';
import { Lighting } from '../rendering/Lighting.js';
import { ParticleSystem } from '../rendering/ParticleSystem.js';
import { PostProcessing } from '../rendering/PostProcessing.js';
import { WorldManager } from '../world/WorldManager.js';
import { Train } from '../train/Train.js';
import { TrainPath, targetLane } from '../gameplay/TrackPath.js';
import { SwitchSystem } from '../gameplay/SwitchSystem.js';
import { PatternGenerator } from '../gameplay/PatternGenerator.js';
import { ObstacleManager } from '../gameplay/ObstacleManager.js';
import { PassengerManager } from '../gameplay/PassengerManager.js';
import { CollectibleManager } from '../gameplay/CollectibleManager.js';
import { StationSystem, STATION_REWARDS } from '../gameplay/StationSystem.js';
import { RiskRewardSystem } from '../gameplay/RiskRewardSystem.js';
import { SecretPortalManager } from '../gameplay/SecretPortalManager.js';
import { WhistleSystem } from '../gameplay/WhistleSystem.js';
import { ScoringSystem } from '../gameplay/ScoringSystem.js';
import { HealthSystem } from '../gameplay/HealthSystem.js';
import { DifficultyDirector } from '../director/DifficultyDirector.js';
import { DreamDirector } from '../director/DreamDirector.js';
import { EventDirector } from '../director/EventDirector.js';
import { EncounterDirector } from '../director/EncounterDirector.js';
import { AudioManager } from '../audio/AudioManager.js';
import { MusicDirector } from '../audio/MusicDirector.js';
import { SoundEffects } from '../audio/SoundEffects.js';
import { AmbientSounds } from '../audio/AmbientSounds.js';
import { KeyboardInput } from '../input/KeyboardInput.js';
import { SaveSystem } from '../systems/SaveSystem.js';
import { AchievementSystem } from '../systems/AchievementSystem.js';
import { PerformanceMonitor } from '../systems/PerformanceMonitor.js';
import { TrackManager } from '../world/TrackManager.js';
import { SECRET_IDS } from '../config/biomeConfig.js';
import { PASSENGER_INFO } from '../gameplay/PassengerManager.js';
import { CRYSTAL_INFO } from '../gameplay/CollectibleManager.js';
import { TrainInterior } from '../interior/TrainInterior.js';
import { InteriorGame } from '../interior/InteriorGame.js';
import { Business } from '../business/Business.js';
import { routeOf, gapRange } from '../business/Routes.js';
import { repDelta } from '../business/Reputation.js';
import { driveTarget, stepSpeed, NOTCH_COUNT } from '../business/TrainPhysics.js';
import { drainMultiplier, topSpeedBonus, loungeMul } from '../business/Upgrades.js';
import { maintenanceCost, affordable, COAL, WATER } from '../business/OperatingCosts.js';
import { unpackBucket } from '../interior/WaterBucket.js';
import { STAFF, maintenanceWithStaff, repairWithStaff } from '../business/Staff.js';
import { FirstPersonController } from '../player/FirstPersonController.js';

const PASSENGER_POINTS = { normal: SCORE.passenger, biome: SCORE.biome, vip: SCORE.vip, rare: SCORE.rare, mystery: SCORE.mystery, ghost: SCORE.ghost };

export class Game {
  constructor(container) {
    this.container = container;
    this.THREE = THREE;
    this.bus = new EventBus();
    this.state = new GameState(this.bus);
    this.save = new SaveSystem();
    this.biz = new Business(this.save.data.business); // kalıcı işletme: tek para kaynağı (balance), biletler, sefer defteri
    this.rng = new Random(Date.now() >>> 0);

    // Render
    this.renderer = new Renderer(container);
    this.scene = new THREE.Scene();
    this.cam = new FollowCamera(window.innerWidth / window.innerHeight);
    this.camera = this.cam.camera;
    this.lighting = new Lighting(this.scene);
    this.particles = new ParticleSystem(this.scene);
    this.post = new PostProcessing(this.renderer.renderer, this.scene, this.camera);
    this.renderer.onResize((w, h, pr) => {
      this.cam.setAspect(w / h);
      this.post.setSize(w, h, pr);
    });

    // Dünya ve tren
    this.world = new WorldManager({ scene: this.scene, bus: this.bus, lighting: this.lighting, particles: this.particles, rng: this.rng });
    this.path = new TrainPath();
    this.train = new Train(this.scene, this.particles);

    // Oynanış
    this.scoring = new ScoringSystem(this.bus);
    this.health = new HealthSystem(this.bus);
    this.health.lethal = false; // işletme: can bitmez, hasar onarım gideridir (bkz. chargeRepair)
    this.whistle = new WhistleSystem(this.bus);
    this.obstacles = new ObstacleManager(this.scene, this.bus, this.particles);
    this.passengers = new PassengerManager(this.scene, this.bus, this.particles);
    this.collectibles = new CollectibleManager(this.scene, this.bus, this.particles);
    this.stations = new StationSystem(this.scene, this.bus);
    this.stops = new StopSystem(this.scene, this.bus);
    this.stops.trainLen = () => this.interior.layout.length;
    this.stops.reputation = () => this.biz.reputation;
    this.stops.passengerCars = () => Math.max(1, this.interior.layout.passengerCars.length);
    this.stops.demandMul = () => routeOf(this.biz.route).demand * fxMul(this.biz.fx, 'demand'); // ağaç: afiş, gazete, radyo
    this.stops.giftMul = () => fxMul(this.biz.fx, 'gift');
    setVendorFx(() => this.biz.fx); // Nuri'nin fiyatları ve tabelası ağaçtaki indirimleri okur
    this.stops.stationLevel = (name) => this.biz.stationLevel(name); // bekleme salonu yatırımı (durak adına göre)
    this.stops.gap = () => gapRange(this.biz.route);
    // vagon kapıları (körük ortaları) dünya z'si: tren önü -trainD'de, vagonlar arkada
    this.stops.doorZs = () => this.interior.layout.cars.slice(1).map((c) => -this.trainD + c.uStart - CAR_GAP / 2);
    // kapı başına yanındaki iki vagondaki boş koltuk (peron kuyruklarının dağılımı)
    this.stops.doorCaps = () => {
      const cars = this.interior.layout.cars;
      const free = (c) => (this.interior.viewOf(c)?.seats || []).filter((s) => !s.npc && !s.player).length;
      // vagonun boş koltukları komşu kapılara eşit paylaştırılır (iki kapı aynı koltuğu iki kez saymaz)
      const share = (i) => (i < 0 || i >= cars.length ? 0 : free(cars[i]) / ((i > 0 ? 1 : 0) + (i < cars.length - 1 ? 1 : 0) || 1));
      return cars.slice(1).map((c, i) => Math.round(share(i) + share(i + 1)));
    };
    this.stops.biomeAt = (d) => this.world.plan.segmentAt(d).id;
    this.risk = new RiskRewardSystem(this.scene, this.bus);
    this.portals = new SecretPortalManager(this.scene, this.bus);
    this.switches = new SwitchSystem(this._switchCallbacks());

    // Yönetmenler
    this.difficulty = new DifficultyDirector({
      ctx: { obstacleMul: () => routeOf(this.biz.route).obstacle, time: () => this.runTime, loop: () => this.world.plan.loop, mood: () => this.director.mood, relief: () => this.director.relief, biomesPassed: () => this.world.biomesPassed },
    });
    this.director = new DreamDirector({
      bus: this.bus,
      rng: this.rng.fork(3),
      ctx: {
        time: () => this.runTime,
        trainD: () => this.trainD,
        biomeId: () => this.world.currentId,
        biomeIdAt: (d) => this.world.plan.segmentAt(d).id,
        isMicroAt: (d) => this.world.plan.segmentAt(d).micro,
        isTransitioning: () => this.world.isTransitioning(),
        distToGate: (d) => this.world.plan.distToGate(d),
        isSafeAt: (d) => this.world.plan.isSafe(d),
      },
    });
    this.generator = new PatternGenerator({
      rng: this.rng.fork(5),
      sink: { add: (s) => this._spawn(s) },
      ctx: {
        speed: () => this.speedTarget(),
        stage: () => this.difficulty.stage(),
        windowScale: () => this.difficulty.windowScale(),
        biomeAt: (d) => this.world.plan.segmentAt(d),
        isSafe: (d) => this.world.plan.isSafe(d),
        nearGate: (d, r) => this.world.plan.nearGate(d, r),
        planContent: (d, gen) => (this.attract ? null : this.director.planContent(d, gen)),
        lives: () => this.health.lives,
        maxLives: () => this.health.maxLives,
      },
    });
    const view = () => this.view;
    this.events = new EventDirector(this.bus, {
      scene: this.scene, particles: this.particles, env: this.world.env, biomes: this.world.biomes, camera: this.cam,
      trainPos: () => this.train.front, speed: () => this.speed, difficulty: this.difficulty, scoring: this.scoring, view,
    });
    // EventDirector'ın kamera nesnesine ihtiyacı (position) var; FOV için FollowCamera'yı ayrıca ver
    this.events.ctx.camera = this.camera;
    this.events.ctx.cam = this.cam;
    this.encounters = new EncounterDirector(this.bus, { scene: this.scene, particles: this.particles, sky: this.world.env.sky, trainPos: () => this.train.front, speed: () => this.speed });

    // Ses
    this.audio = new AudioManager();
    this.music = new MusicDirector(this.audio, this.rng.fork(9), this.bus);
    this.sfx = new SoundEffects(this.audio);
    this.ambient = new AmbientSounds(this.audio);
    this.train.onChuff = () => this.sfx.chuff(this.speed);

    // Sistemler
    this.input = new KeyboardInput(this.bus);
    // Tren içi (FPS)
    this.interior = new TrainInterior(this.scene);
    this.fps = new FirstPersonController(this.camera, this.input);
    this.fps.fx = () => this.biz.fx;
    this.fps.onLockChange = (locked) => {
      if (!locked && this.state.is(STATE.PLAYING) && !this.noAutoPause && !this.inside?.cursorMode && !this.menuOpen) this.pause(); // imleç serbest (satıcı tezgâhı, yolcu sohbeti, Tab menüsü): duraklatma yok
    };
    this.inside = new InteriorGame(this);
    this.tutorial = new Tutorial(this.save);
    this.achievements = new AchievementSystem(this.save, this.bus);
    this.perf = new PerformanceMonitor();

    this.view = { camera: this.camera, scene: this.scene, speed: 0, trainD: 0, trainPos: this.train.front, bus: this.bus, particles: this.particles, rng: this.rng, now: 0, path: this.path, switches: this.switches };

    this.trainD = 0;
    this.speed = 0;
    this.runTime = 0;
    this.gameTime = 0;
    this.realTime = 0;
    this.attract = true;
    this.autopilot = false;
    this.deadTimer = -1;
    this.sinceWagon = 0;
    this.biomeBonusPending = false;
    this.flash = 0;
    this.damagePulse = 0;
    this.gatePulse = 0;
    this.chain = { step: 0 };
    this.loop = new GameLoop({ fixedUpdate: (dt) => this.fixedUpdate(dt), update: (dt) => this.update(dt), render: (dt) => this.render(dt) });

    this._wireEvents();
    this.applySettings();
    this.achievements.checkUnlocks();
  }

  // ======================================================================== kurulum
  _switchCallbacks() {
    return {
      onDecision: (zone, dir) => {
        this.sfx.decision({ dir });
        this.bus.emit('switch:decision', { zone, dir });
      },
      onExecute: (zone, dir, lane, to, perfect) => {
        this.sfx.switch({ type: zone.type, perfect: perfect && !this.attract });
        if (this.attract) return;
        const r = this.run;
        r.switches++;
        if (perfect) {
          r.perfectSwitches++;
          r.perfectStreak++;
          r.bestPerfectStreak = Math.max(r.bestPerfectStreak, r.perfectStreak);
          this.scoring.add(SCORE.perfectSwitch, { reason: 'perfect' });
          this.director.record('perfect'); // mükemmel zamanlama ekranda gösterilmez (işletme modunda refleks ödülü ikincil)
        } else r.perfectStreak = 0;
      },
      onFail: () => {
        this.sfx.fail();
        if (!this.attract) {
          this.director.record('fail');
          this.run.perfectStreak = 0;
          this.bus.emit('popup', { text: 'Mekanizma yetişmedi!', kind: 'warn' });
        }
      },
      onInvalid: () => this.sfx.invalid(),
      onBufferExpired: () => {
        if (!this.attract) this.bus.emit('popup', { text: 'Makas yok', kind: 'hint' });
      },
    };
  }

  _spawn(s) {
    switch (s.kind) {
      case 'switch': {
        // durak bölgesinde (boğaz dahil) makas açılmaz: tren perona hep orta şeritten yanaşır
        if (!this.attract && this.stops.blocks(s.zone.d)) break;
        this.switches.add(s.zone);
        const seg = this.world.plan.segmentAt(s.zone.d);
        this.world.track.addZone(s.zone, this._trackStyle(seg.id));
        break;
      }
      case 'obstacle':
        if (!this.attract && this.stops.blocks(s.d)) break; // durak peronunun önü engelsiz
        this.obstacles.add(s);
        break;
      case 'passenger':
        // Tren içinde yolcular yalnızca duraklardan biner; raydaki yolcular yalnızca menü sahnesinde
        if (this.attract) this.passengers.add(s);
        break;
      case 'crystal':
      case 'orb':
      case 'ring':
        // durak + boğaz bölgesinde yan şeritte (peron zemininde) toplanabilir üretilmez; orta şerit serbest
        if (!this.attract && this.stops.blocks(s.d) && (s.lane !== 1 || (s.fromLane !== undefined && s.fromLane !== 1))) break;
        this.collectibles.add(s);
        break;
      case 'station':
        // eski üç şeritli ödül istasyonu kaldırıldı (ödüller artık durak hediye sandığında)
        if (this.attract) this.stations.add(s);
        break;
      case 'sign':
        this.risk.addSign(s);
        break;
      case 'riskSection':
        this.risk.addSection(s);
        break;
      case 'secretPortal':
        this.portals.add(s);
        break;
      default:
        break;
    }
  }

  _trackStyle(id) {
    this._styles ||= new Map();
    if (!this._styles.has(id)) this._styles.set(id, TrackManager.styleFromPalette(getBiomeData(id).palette));
    return this._styles.get(id);
  }

  _wireEvents() {
    const bus = this.bus;
    bus.on('input', ({ action }) => this.onAction(action));
    bus.on('sfx', ({ id }) => this.sfx.play(id));
    bus.on('biome:enter', (e) => this.onBiomeEnter(e));
    bus.on('gate:approach', () => this.sfx.gateApproach());
    bus.on('combo:tier', ({ tier }) => {
      if (tier > 1) this.sfx.comboTier({ tier });
    });
    bus.on('combo:break', () => this.sfx.comboBreak());
    bus.on('event:start', ({ def }) => {
      if (this.attract) return;
      const r = this.run;
      if (def.category === 'encounter') {
        if (!r.encounters.includes(def.id)) r.encounters.push(def.id);
        if (def.legendary) r.legendary++;
        this.music.playEncounter(def.encounter);
      } else r.specialEvents.push(def.id);

    });
    bus.on('event:start', ({ def }) => {
      if (!this.attract) this.inside.onEventStart(def);
    });
    bus.on('atmo:start', ({ def }) => {
      if (!this.attract) this.inside.onEventStart(def);
    });
    bus.on('event:end', ({ def }) => {
      if (!this.attract) this.inside.onEventEnd(def);
    });
    bus.on('event:end', ({ def }) => {
      if (def.encounter) this.music.endEncounter();
    });
    bus.on('atmo:start', ({ def }) => {
      if (!this.attract) this.run.specialEvents.push(def.id);
    });
    bus.on('risk:complete', ({ risky }) => {
      if (this.attract || !risky) return;
      this.run.riskDone = (this.run.riskDone || 0) + 1;
      const g = this.scoring.add(2000, { reason: 'risk' });
      this.bus.emit('popup', { text: `RİSKLİ ROTA +${g}`, kind: 'big' });
    });
    bus.on('achievement', ({ def }) => this.sfx.achievement());
    bus.on('whistle', (r) => {
      if (this.attract) return;
      const parts = [];
      if (r.revealed) parts.push(`${r.revealed} hayalet`);
      if (r.scared) parts.push(`${r.scared} yaratık kaçtı`);
      if (r.called) parts.push(`${r.called} yolcu çağrıldı`);
      if (r.portals) parts.push('gizli portal açıldı');
      if (parts.length) this.bus.emit('popup', { text: parts.join(' · '), kind: 'whistle' });
    });
    bus.on('portal:open', () => this.sfx.sparkle());

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !this.noAutoPause && this.state.is(STATE.PLAYING)) this.pause();
    });
  }

  // ======================================================================== ayarlar
  applySettings() {
    const s = this.save.data.settings;
    this.audio.setVolumes({ master: s.master, music: s.music, sfx: s.sfx, ambient: s.ambient });
    this.audio.setMuted(!!s.muted);
    this.cam.shakeEnabled = s.shake !== false;
    this.fps.sensitivity = 0.0022 * (s.mouse ?? 1);
    this.fps.invertY = !!s.invertY;
    this.fps.baseFov = Math.max(60, Math.min(100, Number(s.fov) || 74));
    this.fps.headBob = s.headBob !== false;
    document.documentElement.style.setProperty('--ui-zoom', String({ small: 0.88, normal: 1, large: 1.2 }[s.textSize] || 1));
    document.body.classList.toggle('no-prompt', s.showPrompt === false);
    this.input.setBindings(s.keys);
    let q = s.quality;
    if (q === 'auto') q = PerformanceMonitor.guessQuality(this.renderer.renderer);
    this.setQuality(q);
    this.perf.adaptive = s.quality === 'auto' || s.adaptive !== false;
    const sel = this.save.data.selected;
    this.train.setSkin(sel.train);
    this.sfx.whistleType = sel.whistle;
  }

  setQuality(name) {
    this.qualityName = name;
    this.renderer.setQuality(name);
    const q = this.renderer.quality;
    this.post.setQuality(q);
    this.particles.setQuality(q);
    this.lighting.setShadows(q.shadows);
    this.world.biomes.setQuality(q.particles);
    setLodScale(q.lodScale ?? 1, this.scene); // Blender modellerinin LOD geçiş mesafeleri
    this.perf.scale = 1;
    this.renderer.resize();
  }

  // ======================================================================== yaşam döngüsü
  start() {
    this.resetWorld({ attract: true });
    this.state.set(STATE.MENU);
    this.loop.start();
  }

  /** İlk kullanıcı etkileşiminde ses başlat. */
  unlockAudio() {
    if (this.audio.init()) {
      this.sfx.startEngine();
      if (!this.music.current) {
        if (this.state.is(STATE.MENU)) this.music.playMenu();
        else this.music.playForBiome(this.world.currentId);
      }
      if (!this.ambient.id) this.ambient.setBiome(this.world.currentId);
    }
  }

  resetWorld({ attract, seed: fixedSeed = null }) {
    this.attract = attract;
    const seed = fixedSeed ?? (Math.random() * 1e9) >>> 0;
    this.seed = seed;
    this.generator.rng.setSeed(seed ^ 0x1234);
    this.director.rng.setSeed(seed ^ 0x9876);
    this.obstacles.reset();
    this.passengers.reset();
    this.collectibles.reset();
    this.stations.reset();
    this.stops.reset();
    this.risk.reset();
    this.portals.reset();
    this.switches.reset();
    this.events.reset();
    this.encounters.stop();
    this.particles.clearBursts();
    this.director.reset();
    this.difficulty.reset();
    this.scoring.reset();
    this.health.reset();
    this.health.godMode = attract || this.godMode === true;
    this.whistle.reset();
    this.train.reset();
    this.path.reset(1, 0);
    this.trainD = 0;
    this.distBase = 0; // devam edilen yolculukta önceden kat edilen mesafe
    this.runTime = 0;
    this._tutLast = null;
    this.gameTime = 0;
    this.speed = attract ? 20 : GAME.baseSpeed;
    this.deadTimer = -1;
    this.sinceWagon = 0;
    this.biomeBonusPending = false;
    this.chain = { step: 0 };
    this.run = createRunStats();
    const calm = Object.values(BIOMES).filter((b) => b.calm).map((b) => b.id);
    const first = this.forcedBiome || (this.save.data.runs === 0 && !attract ? 'clouds' : this.rng.pick(calm));
    this.world.track.clearAllStopThroats(); // eski durak boğazları (dış şerit boşlukları) yeni dünyaya taşınmasın
    this.world.reset({ firstBiome: first, seed });
    this.generator.reset(0);
    this.train.setPalette(getBiomeData(first).palette);
    this.train.setVisible(attract);
    this.interior.setSkin(this.save.data.selected.train);
    this.interior.setContext({ unlockedTrains: this.save.data.unlocked.trains, achievements: Object.keys(this.save.data.achievements).length });
    // Tren dizilimi kalıcı işletmeden gelir: kabin + kazan + business.cars (varsayılan: 1 yolcu vagonu). Vagonlar otomatik açılmaz, satın alınır.
    this.interior.setUpgrades(this.biz.upgrades);
    this.interior.rebuildTypes(['cab', 'boiler', ...this.biz.cars]);
    this.interior.setVisible(!attract);
    this.inside.reset();
    this.fps.reset();
    this.fps.enabled = !attract;
    this.camera.fov = attract ? 62 : this.fps.baseFov || 74;
    this.camera.updateProjectionMatrix();
    this.run.biomesSeen.push(first);
    this.cam.snap(this.train.front);
    this.cam.menuOrbit = attract ? 1 : 0;
    this.bus.emit('biome:enter', { id: first, data: getBiomeData(first), initial: true });
  }

  startRun() {
    this.unlockAudio();
    this.clearResume(); // yeni yolculuk eski kaydın yerini alır
    this.biz.newRun(); // bilet defteri sıfırlanır; bakiye ve tahsil kimlikleri kalıcıdır
    this.resetWorld({ attract: false });
    this.input.enabled = true;
    this.state.set(STATE.PLAYING);
    this.fps.requestLock(this.renderer.domElement);
    this.bus.emit('run:start', {});
    this._startAtStop();
  }

  /** Yolculuk bir durakta başlar: tren peronda durur, ilk yolcular biner; kalkmak için durak şalteri kaldırılır */
  _startAtStop() {
    const S = this.stops;
    const st = S._create(1, S.nameFor(S.made));
    st.announced = true;
    st.state = 'stopped';
    st.dwell = 0;
    st.gift = null;
    st.first = true;
    S.nextD = 1 + S.nextGap(); // sonraki durak seçili rotanın aralığıyla
    this.obstacles.dissolveRange(-10, STOP.zoneAfter + 40);
    this.speed = 0;
    this.interior.setStopLeverVisual(true, true);
    this.inside.stopArrive(st, { first: true });
  }

  pause() {
    if (!this.state.is(STATE.PLAYING)) return;
    this.state.set(STATE.PAUSED);
    this.fps.exitLock();
    this.audio.suspend();
  }

  resume() {
    if (!this.state.is(STATE.PAUSED)) return;
    this.unlockAudio();
    this.audio.resume();
    this.state.set(STATE.PLAYING);
    this.fps.requestLock(this.renderer.domElement);
  }

  toMenu() {
    this.fps.exitLock();
    this.audio.resume();
    this.resetWorld({ attract: true });
    this.state.set(STATE.MENU);
    this.music.playMenu();
  }

  endRun() {
    if (!this.state.is(STATE.PLAYING)) return;
    const r = this.run;
    r.score = this.scoring.score;
    r.maxCombo = this.scoring.maxCombo;
    r.distance = this.distBase + this.trainD;
    this.clearResume(); // yolculuk bitti: devam kaydı yok
    r.time = this.runTime;
    r.longestNoHit = Math.max(r.longestNoHit, r.timeSinceHit);
    const newAch = this.achievements.check(r);
    const record = this.save.recordRun(r);
    this.achievements.checkUnlocks(r);
    this.state.set(STATE.GAMEOVER);
    this.fps.exitLock();
    this.music.playGameOver();
    this.sfx.gameOver();
    this.bus.emit('run:end', { run: r, record, highScore: this.save.data.highScore, achievements: newAch });
  }

  // ======================================================================== giriş
  onAction(action) {
    if (action === 'mute') {
      const s = this.save.data.settings;
      s.muted = !s.muted;
      this.audio.setMuted(s.muted);
      this.save.save();
      this.bus.emit('popup', { text: s.muted ? 'Ses kapalı' : 'Ses açık', kind: 'hint' });
      return;
    }
    if (action === 'debug') {
      this.bus.emit('debug:toggle', {});
      return;
    }
    if (action === 'pause') {
      if (this.menuOpen) {
        this.bus.emit('menu:close', {}); // Esc: önce Tab menüsü kapanır
        return;
      }
      if (this.state.is(STATE.PLAYING)) this.pause();
      else if (this.state.is(STATE.PAUSED)) this.resume();
      return;
    }
    if (!this.state.is(STATE.PLAYING) || this.deadTimer >= 0) return;
    this.unlockAudio();
    if (this.menuOpen && action !== 'map' && action !== 'throttleUp' && action !== 'throttleDown') return; // menü açıkken etkileşim yok
    switch (action) {
      case 'interact':
        this.inside.interact();
        break;
      case 'use':
        // sol tık: söndürücü basılı tutularak kullanılır; diğer durumlarda etkileşim
        if (this.inside.held?.type !== 'extinguisher') this.inside.interact();
        break;
      case 'drop':
        this.inside.drop();
        break;
      case 'putBack':
        this.inside.secondary(); // sağ tık: mutfakta tava/malzeme, diğer yerlerde eşyayı yerine geri koy
        break;
      case 'map':
        this.bus.emit('map:toggle', {});
        break;
      case 'throttleUp':
        this.inside.setThrottle(this.inside.throttle + 1);
        break;
      case 'throttleDown':
        this.inside.setThrottle(this.inside.throttle - 1);
        break;
      case 'jump':
        this.inside.platform.jump(); // peron zıplatıcısı: koşullar tutmazsa bir şey olmaz
        break;
      default:
        break;
    }
  }

  /** İlk oyun ipuçları: konuma bağlı adımları burada yakala */
  _tutorialTick(dt) {
    // durumla ilgili ipuçları: yaklaşan durak (duyurudan önce de) ve kalkışa hazır durak
    const next = this.stops.stops.find((x) => x.state === 'ahead' && x.d - this.trainD < 900);
    const here = this.stops.stops.find((x) => x.state === 'stopped');
    this.tutorial.update(dt, { stopSoon: !!next, stopReady: !!here && this.stops.ready(here) });
    // birkaç metre yürüyünce ilk adım tamam
    const p = this.fps.pos;
    if (this._tutLast) this._tutWalked = (this._tutWalked || 0) + Math.hypot(p.u - this._tutLast.u, p.v - this._tutLast.v);
    this._tutLast = { u: p.u, v: p.v };
    if (this._tutWalked > 4) this.tutorial.complete('walk');
  }

  // ======================================================================== duraklar
  _updateStops(dt, playing) {
    const made = this.stops.plan(this.trainD);
    if (made) this.obstacles.dissolveRange(made.d - STOP.zoneBefore, made.d + STOP.zoneAfter);
    // duraklar her zaman orta şeritte (x=0): peronlar orta rayın iki yanında, dış raylar istasyon boğazında orta raya birleşir.
    // Tren yan şeritteyse birleşme bölgesinde raylar onu orta şeride götürür (makas gerekmez; bölgede makas açılmaz).
    for (const st of this.stops.stops) {
      if (!st._throat) {
        st._throat = stopThroat(st.d);
        this.world.track.addStopThroat(st.d, st._throat, this._trackStyle(this.world.plan.segmentAt(st.d).id));
      }
      st.group.position.x = 0;
      const t = st._throat; // kaçırılan duraktan da orta rayla geçilir: raylar durağa kadar tektir
      const path = this.path;
      if (path.lane !== 1 && !path.transition && this.trainD >= t.mergeStart && this.trainD < t.exitStart) {
        if (this.trainD < t.mergeEnd) path.beginTransition(1, t.mergeStart, t.mergeEnd - t.mergeStart);
        else path.lane = 1;
      }
    }
    const evs = (this._stopEvs ||= []);
    evs.length = 0;
    this.stops.update(dt, this.trainD, this.speed, evs);
    // peron ambiyansı: perondayken kalabalık uğultusu, durakta trenin içindeyken hafifçe, başka yerde yok (yumuşak geçişle)
    const here = this.stops.stops.find((x) => x.state === 'stopped');
    this.ambient.setCrowd(here && playing ? (this.fps.platform ? 1 : 0.22) : 0);
    if (!playing) return;
    if (here && !here._belled && this.stops.ready(here)) {
      here._belled = true; // kalkışa hazır olunca tek istasyon zili (kalkışta değil, bir kez)
      this.sfx.stationBell();
    }
    for (const e of evs) {
      const st = e.stop;
      switch (e.type) {
        case 'announce':
          this.bus.emit('popup', { text: `Sıradaki durak: ${st.name}`, kind: 'hint' });
          this.sfx.announce({ words: 5 + st.name.split(' ').length * 3 });
          this.inside.onStopAnnounce(st);
          break;
        case 'missed':
          this.interior.setStopLeverVisual(false);
          this.bus.emit('popup', { text: `${st.name} Durağı kaçtı!`, kind: 'warn' });
          this.sfx.fail();
          this.run.stopsMissed = (this.run.stopsMissed || 0) + 1;
          this.biz.addReputation('missed');
          this.failContracts(st);
          this.inside.journalNote('🚉', `${st.name} Durağı'nı kaçırdın`, false);
          this.inside.onStopMissed(st, this.stops.waitingCount(st));
          break;
        case 'arrive':
          this.inside.stopArrive(st);
          this.train.brakeSteam();
          this.sfx.brakeArrive();
          this.chargeMaintenance();
          this.chargeStaff();
          this.collectCargo();
          this.deliverContracts(st);
          if (this.biz.advanceRoute()) this.bus.emit('popup', { text: `+${repDelta('routeDone')} ⭐`, kind: 'gold' }); // hat tamamlandı
          this.saveResume(st);
          break;
        default:
          break;
      }
    }
  }

  // ======================================================================== durakta kayıt
  /** Durağa varınca yolculuğu kaydet: sekme kapansa da "Yolculuğa devam et" ile buradan sürer */
  saveResume(stop) {
    const L = this.interior.layout;
    const ig = this.inside;
    const run = { ...this.run, distance: this.distBase + this.trainD };
    const st = ig.packState();
    this.save.data.business = this.biz.toSave(); // kalıcı bakiye de durakta yazılır
    this.save.data.resume = {
      v: RESUME_VERSION,
      stopName: stop.name,
      stopNo: stop.no,
      nameBase: this.stops.nameBase,
      savedAt: Date.now(),
      dist: this.distBase + this.trainD,
      seed: this.seed,
      lane: this.path.targetLane,
      nextIn: Math.max(400, this.stops.nextD - this.trainD),
      runTime: this.runTime,
      biome: this.world.currentId,
      lives: this.health.lives,
      shield: this.health.shield || 0,
      run,
      sinceWagon: this.sinceWagon,
      cars: L.cars.map((c) => c.type),
      npcs: st.npcs,
      tasks: st.tasks,
      tour: st.tour,
      masks: st.masks,
      pressure: ig.pressure,
      coal: ig.coal,
      water: ig.water,
      throttle: ig.throttle,
      spareMedkit: ig.spareMedkit || 0,
      standCoal: !!ig.standCoal || ig.held?.type === 'shovelCoal', // eldeki kürek standına konmuş sayılır
      bucketFull: !!ig.bucket?.full, // bidon dolu/boş; eldeki bidon da standına konmuş sayılır
      business: this.biz.packResume(), // açık biletler + sefer defteri (bakiye burada değil: kalıcı business'ta)
    };
    this.save.save();
    this.bus.emit('popup', { text: 'Yolculuk kaydedildi', kind: 'hint' });
  }

  /** Prizma kazancı: bakiyeye girer (kategori: tips/food/other) ve yolculuk istatistiğine yazılır */
  earnPrisms(n, cat = 'other') {
    if (!this.biz.earn(n, cat)) return false;
    this.run.prisms += n;
    return true;
  }

  /** İşletmeyi kalıcı kayda yaz (durağa varış, hesaplaşma, harcama; her karede değil) */
  persistBusiness() {
    this.save.data.business = this.biz.toSave();
    this.save.save();
  }

  clearResume() {
    if (!this.save.data.resume) return;
    this.save.data.resume = null;
    this.save.save();
  }

  /** Kayıtlı duraktan yolculuğa devam et (v2: aynı dünya tohumu ve mesafe, aynı yolcular/koltuklar/görevler) */
  continueRun() {
    const saved = normalizeResume(this.save.data.resume);
    if (!saved) return this.startRun();
    const d = { ...saved };
    this.unlockAudio();
    this.forcedBiome = d.biome;
    this.resetWorld({ attract: false, seed: d.seed });
    this.forcedBiome = null;
    if (!d.legacy && d.seed != null) {
      // aynı mesafeye konumlan: aynı tohumdan dünya o noktadan devam eder
      this.trainD = d.dist;
      this.distBase = 0;
      this.path.reset(1, this.trainD); // duraklar hep orta şeritte (eski kayıtlarda yan şerit olabilir)
      this.world.warp(this.trainD, d.biome);
      this.generator.restartAt(this.trainD + 30);
      this.obstacles.clearAfter(-1e9);
    } else {
      this.distBase = d.dist;
    }
    this.runTime = d.runTime;
    this.run = Object.assign(this.run, d.run, { time: d.runTime }); // run.prisms yalnızca kazanç istatistiği; bakiye biz'de
    this.biz.loadResume(d.business); // eski kayıtta yok: biletsiz yüklenir; tahsil edilmiş biletler atılır
    this.health.lives = d.lives;
    this.health.shield = d.shield || 0;
    this.sinceWagon = d.sinceWagon || 0;
    // Kalıcı business.cars esastır (devam kaydındaki dizilimle çelişirse business kazanır: satın alınan vagon kaybolmaz).
    // Kayıttaki dizilim yeni dizilimin başı değilse vagon/koltuk indisleri geçersizdir: koltuklar yeniden atanır, vagona bağlı görevler düşer.
    const types = ['cab', 'boiler', ...this.biz.cars];
    const same = Array.isArray(d.cars) && d.cars.every((t, i) => types[i] === t);
    if (!same) {
      d.npcs = (d.npcs || []).map((n) => ({ ...n, carIdx: null, seatIdx: null }));
      d.tasks = (d.tasks || []).filter((t) => !t.suit && !t.item);
    }
    this.interior.setUpgrades(this.biz.upgrades);
    this.interior.rebuildTypes(types);
    const ig = this.inside;
    ig.reset();
    ig.pressure = d.pressure;
    ig.coal = Number.isFinite(d.coal) ? Math.max(0, d.coal) : COAL.start;
    ig.water = Number.isFinite(d.water) ? Math.min(WATER.max, Math.max(0, d.water)) : WATER.start;
    ig.setThrottle(d.throttle ?? ig.throttle, { silent: true, instant: true });
    ig.spareMedkit = d.spareMedkit;
    ig.standCoal = d.standCoal;
    ig.bucket = unpackBucket({ full: d.bucketFull });
    ig._syncHomes();
    // duraklar: aynı adlar ve sıra; kayıt durağında duruyoruz (yolcular binmiş, kalkışa hazır)
    const S = this.stops;
    if (d.nameBase != null) S.nameBase = d.nameBase;
    S.made = d.stopNo || 0;
    const st = S._create(this.trainD + 1, S.nameFor(S.made));
    for (const w of st.waiting) st.group.remove(w.fig);
    st.waiting = [];
    st.gift = null;
    st.announced = true;
    st.state = 'stopped';
    st.dwell = STOP.boardTime;
    S.nextD = this.trainD + (d.nextIn || 1200);
    this.obstacles.dissolveRange(this.trainD - STOP.zoneBefore, this.trainD + STOP.zoneAfter);
    this.speed = 0;
    ig.stopTimer = Infinity;
    ig.stopStation = st;
    this.interior.setStopLeverVisual(true, true);
    // yolcular eski kayıtta göreli varış durağı taşır
    if (d.legacy) for (const n of d.npcs) n.destNo = (S.made || 0) + (n.destIn || 1);
    ig.unpackState(d, this.world.currentId);
    ig._syncHomes();
    this.input.enabled = true;
    this.state.set(STATE.PLAYING);
    this.fps.requestLock(this.renderer.domElement);
    this.bus.emit('run:start', { resumed: true });
  }

  /** Kabindeki durak şalteri */
  toggleStopSwitch() {
    const r = this.stops.toggleSwitch(this.trainD, this.speed);
    const st = r.stop;
    switch (r.result) {
      case 'armed':
        this.tutorial.complete('stopArm');
        this.interior.setStopLeverVisual(true);
        this.sfx.switch({ type: 'delayed' });
        break;
      case 'cancelled':
        this.interior.setStopLeverVisual(false);
        this.sfx.ui({ kind: 'back' });
        break;
      case 'busy':
        this.sfx.invalid();
        break;
      case 'depart':
        this.interior.setStopLeverVisual(false);
        this.sfx.switch({ type: 'delayed' });
        this.inside.stopDepart(st);
        this.tutorial.complete('stopDepart');
        break;
      case 'cancelled-missed':
        this.interior.setStopLeverVisual(false);
        this.sfx.fail();
        this.bus.emit('popup', { text: `Fren bırakıldı — ${st.name} Durağı kaçtı`, kind: 'warn' });
        break;
      default:
        this.sfx.invalid();
    }
  }

  /** Düdük: kabindeki veya vagonlardaki ip çekilince */
  blowWhistle() {
    const r = this.whistle.blow({ trainD: this.trainD, passengers: this.passengers, obstacles: this.obstacles, portals: this.portals });
    if (!r) return null;
    this.sfx.whistle();
    this.inside.onWhistle();
    const p = this.train.chimneyWorld(new THREE.Vector3());
    this.particles.soft.emit({ x: p.x, y: p.y, z: p.z, count: 14, speed: 4, dir: [0, 2, 0], color: 0xffffff, life: 1.2, size: 1.2, sizeEnd: 4, alpha: 0.7, gravity: -1 });
    return r;
  }

  // ======================================================================== döngü
  speedTarget() {
    if (this.attract) return 12;
    if (this.inside.shouldStop()) return 0;
    // Hız artık gaz kolundan gelir (zorluk süreyle hızı artırmaz). Olay hız çarpanı (hız tüneli) yalnızca geçici etkidir.
    const armed = this.stops.stops.some((s) => s.state === 'armed');
    const notch = this.autopilot ? NOTCH_COUNT - 1 : this.inside.throttle;
    let v = driveTarget(notch, { pressureFactor: this.inside.speedFactor(), topBonus: topSpeedBonus(this.biz.upgrades) + fxAdd(this.biz.fx, 'topSpeed') }) * this.difficulty.speedMultiplier;
    // Durak şalteri çekiliyse tren durağa otomatik yanaşır (gaz 0 olsa da sürünerek varır; fren eğrisi frenlemeyi yönetir)
    if (armed) v = Math.max(v, 4);
    v = Math.min(v, this.stops.speedLimit(this.trainD));
    // Rüya Durağı: tren yavaşlayıp durur, yolcular biner
    for (const st of this.stations.stations) {
      if (st.stopped) continue;
      const rem = st.d - this.trainD;
      // sabit yavaşlamalı fren eğrisi (≈0.6 m/s²), son metrelerde yürüme hızında yanaşma
      if (rem > 0 && rem < 220) v = Math.min(v, Math.max(1.8, Math.sqrt(2 * 0.6 * Math.max(0, rem - 2))));
    }
    return v;
  }

  _checkStationStop() {
    for (const st of this.stations.stations) {
      if (st.stopped) continue;
      const rem = st.d - this.trainD;
      if (rem < 2.5 && rem > -5) {
        st.stopped = true;
        this.inside.stationArrive(st);
      }
    }
  }

  /** Trene takılı vagon sayısı (kabin ve kazan hariç; başlangıç treni 1): ivme ve kazan tüketimi buna göre ölçeklenir */
  wagonCount() {
    return Math.max(1, this.interior.layout.extraTypes().length);
  }

  /** Kazan tüketim çarpanı: kazan verimi yükseltmesi × ağır vagonlar (yük vagonu +%30) */
  drainMul() {
    return drainMultiplier(this.biz.upgrades, this.interior.layout.extraTypes()) * fxMul(this.biz.fx, 'coalDrain'); // ağaç: ateşleme dalı
  }

  /** Varışta sabit gelirler: posta ve yük vagonu */
  collectCargo() {
    if (this.attract) return;
    const n = this.biz.arrivalCargo();
    if (n > 0) this.persistBusiness();
  }

  /** Gider: bakiye yetmezse ne kadar varsa o kadar düşer (eksiye inmez). Ödenen tutarı döndürür. */
  chargeExpense(amount, cat, { popup = false } = {}) {
    if (this.attract) return 0;
    const paid = affordable(amount, this.biz.balance);
    if (paid <= 0 || !this.biz.spend(paid, cat)) return 0;
    this.persistBusiness();
    if (popup) this.bus.emit('popup', { text: `-${paid} ◆`, kind: 'warn' });
    return paid;
  }

  /** Hasar = onarım gideri. Kısa popup: -6 ◆ */
  chargeRepair(amount) {
    this.biz.addReputation('damage');
    return this.chargeExpense(Math.round(repairWithStaff(amount, this.biz.staff) * fxMul(this.biz.fx, 'repair') * 100) / 100, 'repair', { popup: true }); // teknisyen: −%30; ağaç: onarım kiti
  }

  /** Durağa varışta bakım: lokomotif + her vagon (bakiye yetmezse kalanı ödenir) */
  chargeMaintenance() {
    return this.chargeExpense(Math.round(maintenanceWithStaff(maintenanceCost(this.interior.layout.extraTypes()), this.biz.staff) * fxMul(this.biz.fx, 'maint') * 100) / 100, 'maintenance'); // teknisyen: −%40; ağaç: bakım dalı
  }

  /** Varışta personel maaşı (sessiz); bakiye yetmeyen personel ayrılır */
  chargeStaff() {
    if (this.attract) return;
    const r = this.biz.payStaff();
    if (r.paid > 0 || r.quit.length) this.persistBusiness();
    for (const role of r.quit) this.bus.emit('popup', { text: `${STAFF[role].icon} ayrıldı`, kind: 'warn' });
  }

  /** Hedef durağa varış: posta teslim (ödül + itibar). Küçük altın popup. */
  deliverContracts(stop) {
    const done = this.biz.deliverContracts(stop.no);
    if (!done.length) return;
    for (const c of done) {
      this.run.prisms += c.reward;
      this.bus.emit('popup', { text: `+${c.reward} ◆ 📮`, kind: 'gold' });
    }
    this.persistBusiness();
  }

  /** Hedef durak kaçtı: sözleşme düşer (itibar −1; Business.failContracts uygular) */
  failContracts(stop) {
    const failed = this.biz.failContracts(stop.no);
    if (!failed.length) return;
    this.bus.emit('popup', { text: '📮 ✖', kind: 'warn' });
    this.persistBusiness();
  }

  /** İç tehlikelerden (yangın) gelen hasar */
  damageFromInside(source) {
    const res = this.health.hit(source);
    if (res === 'ignored' || res === 'shielded') return;
    this.sfx.crash();
    this.damagePulse = 1;
    this.scoring.comboReset();
    this.director.record('hit');
    this.fps.hitStagger(0.5);
    this.run.hits++;
    this.run.timeSinceHit = 0;
    this.chargeRepair(BUSINESS.repair.fire);
    if (res === 'dead') this.deadTimer = 0;
  }

  fixedUpdate(dt) {
    const st = this.state.state;
    const running = st === STATE.PLAYING || st === STATE.MENU || st === STATE.GAMEOVER;
    if (!running) return;
    const gdt = dt;
    this.gameTime += gdt;
    if (st === STATE.PLAYING && this.deadTimer < 0) {
      this.runTime += gdt;
      this.run.time = this.runTime;
      this.run.timeSinceHit += gdt;
    }
    this.difficulty.update(gdt);
    // Hız: hedefe yumuşak yaklaşım; oyun sonunda yavaşla
    let target = this.speedTarget();
    if (this.deadTimer >= 0 || st === STATE.GAMEOVER) target = 0;
    this.speed = stepSpeed(this.speed, target, dt, this.wagonCount());
    const move = this.speed * gdt;
    this.trainD += move;
    if (st === STATE.PLAYING && this.deadTimer < 0) this.scoring.addDistance(move);
    this.path.update(this.trainD);
    this.switches.update(this.trainD, this.speed, this.gameTime, this.path);
    this.switches.cleanup(this.trainD);
    this.health.update(gdt);
    this.whistle.update(dt);
    if (this.attract || this.autopilot) this._autopilot();
  }

  /** Menü sahnesi ve otomatik test için basit pilot: engelden kaçar, yolculara yönelir. */
  _autopilot() {
    const zone = this.switches.activeZone();
    if (!zone || !zone.windowOpen || zone.decision || zone._apDone) return;
    zone._apDone = true;
    const lane = this.path.laneAt(zone.d);
    const blocked = new Set();
    for (const o of this.obstacles.list) {
      if (o.behavior === 'illusion' || o.resolved) continue;
      if (o.d > zone.d && o.d < zone.d + 55) for (const l of o.lanes) blocked.add(l);
    }
    const options = [{ dir: null, to: lane }, ...zone.dirs[lane].map((dir) => ({ dir, to: targetLane(lane, dir) }))];
    let best = null;
    let bestScore = -1e9;
    for (const opt of options) {
      let s = blocked.has(opt.to) ? -100 : 0;
      for (const p of this.passengers.list) if (p.lane === opt.to && p.d > zone.d && p.d < zone.d + 50) s += 3;
      s += Math.random();
      if (s > bestScore) {
        bestScore = s;
        best = opt;
      }
    }
    if (best && best.dir) this.switches.input(best.dir, this.gameTime, this.trainD, this.speed, this.path);
  }

  update(dt) {
    this.realTime += dt;
    this.perf.frame(dt);
    const sc = this.perf.adapt(dt);
    if (sc !== null) this.renderer.setScale(sc);
    const st = this.state.state;
    if (st === STATE.PAUSED) {
      this.ui?.update(dt);
      return;
    }
    const gdt = dt;
    const playing = st === STATE.PLAYING;

    // İçerik üretimi: hız arttıkça ufuk uzar
    const horizon = this.trainD + Math.max(GAME.contentHorizonMin, this.speed * GAME.contentHorizonTime);
    this.generator.generateUntil(horizon);

    // Görünüm bağlamı
    const v = this.view;
    v.speed = this.speed;
    v.trainD = this.trainD;
    v.now = this.gameTime;

    this.world.update(gdt, this.realTime, this.trainD, v);
    if (!this.attract) {
      this.interior.updateTransforms(this.trainD, this.path, Math.sin(this.realTime * 11) * 0.012 * Math.min(1, this.speed / 8));
      this.interior.drawSignal(this.inside.signalInfo(), dt);
      if (playing) {
        this._checkStationStop();
        this._updateStops(gdt, playing);
        this.inside.update(gdt);
        this._tutorialTick(dt);
      } else {
        this._updateStops(gdt, playing);
      }
    }
    this.train.update(gdt, { trainD: this.trainD, path: this.path, speed: this.speed, shield: this.health.shield, invulnerable: this.health.invulnerable, dead: this.deadTimer >= 0 || st === STATE.GAMEOVER });

    // Engeller ve çarpışmalar
    const evs = (this._evs ||= []);
    evs.length = 0;
    this.obstacles.update(gdt, this.trainD, this.speed, this.path, evs);
    if (playing && this.deadTimer < 0) for (const e of evs) this._onObstacleEvent(e);

    const o = (this._mo ||= {});
    o.trainD = this.trainD;
    o.path = this.path;
    o.trainPos = this.train.front;
    o.wagonCount = this.train.wagons.count;
    o.pixelRatio = this.renderer.renderer.getPixelRatio();
    const got = (this._got ||= []);
    got.length = 0;
    this.passengers.update(gdt, o, got);
    if (playing) for (const p of got) this._onPassenger(p);
    got.length = 0;
    this.collectibles.update(gdt, o, got);
    if (playing) for (const c of got) this._onCollectible(c);
    got.length = 0;
    this.stations.update(gdt, this.trainD, this.path, got);
    if (playing) for (const s of got) this._onStation(s);
    this.risk.update(gdt, this.trainD, this.path);
    const portal = this.portals.update(gdt, this.trainD, this.path);
    if (portal && playing) this._enterSecret(portal);

    // Yönetmenler
    if (!this.attract) {
      this.director.update(gdt);
    }
    this.events.update(gdt);
    this.encounters.update(gdt);

    // Oyun sonu yavaşlaması
    if (this.deadTimer >= 0) {
      this.deadTimer += dt;
      if (this.deadTimer > 1.8) {
        this.deadTimer = -1;
        this.endRun();
      }
    }

    // Kamera
    this.gatePulse = Math.max(0, this.gatePulse - dt * 0.35);
    const gateRem = this.world.gate.active ? this.world.gate.d - this.trainD : 999;
    const approach = gateRem > 0 && gateRem < 120 ? 1 - gateRem / 120 : 0;
    this.cam.gate = Math.max(approach * 0.6, Math.sin(Math.min(1, this.gatePulse) * Math.PI) * 0.9);
    this.cam.menuOrbit += ((this.attract ? 1 : 0) - this.cam.menuOrbit) * Math.min(1, dt * 1.5);
    if (this.attract) this.cam.update(dt, this.train.front, this.train.slope, this.speed);
    else if (st !== STATE.PAUSED) {
      this.cam.shakeAmp = Math.max(0, this.cam.shakeAmp - dt * 1.8);
      this.fps.update(dt, this.interior.layout, this.interior, { canMove: playing && this.deadTimer < 0, shake: this.cam.shakeAmp * this.cam.shakeAmp });
      if (playing) this.inside.postCamera();
    }

    // Işık, parçacık, efektler
    this.lighting.update(dt, this.train.front, this.world.env.darkness);
    this.particles.update(gdt, this.camera, this.renderer.renderer.getPixelRatio());
    this.flash = Math.max(0, this.flash - dt * 1.6);
    this.damagePulse = Math.max(0, this.damagePulse - dt * 1.5);
    const u = this.post.u;
    u.uFlash.value = this.flash;
    u.uDamage.value = this.damagePulse;
    u.uSpeedBlur.value = Math.max(0, (this.speed - 24) / 40) + (this.difficulty.speedMultiplier > 1.05 ? 0.4 : 0);
    u.uDark.value = this.world.env.darkness;
    this.post.setBloomStrength(this.world.env.bloom);
    this.renderer.renderer.toneMappingExposure = Math.min(0.98, this.world.env.exposure); // aşırı parlak biyomlar kısılır

    // Ses
    this.music.update();
    this.ambient.update(dt);
    this.sfx.updateEngine(dt, this.speed, st !== STATE.PAUSED, st === STATE.PLAYING && !this.interior.layout.carAt(this.fps.pos.u));
    if (playing) {
      let danger = 0;
      for (const ob of this.obstacles.list) if (!ob.resolved && ob.d - this.trainD < 70) danger++;
      this.music.setIntensity(Math.min(1, (this.scoring.multiplier - 1) / 4), Math.min(1, danger / 3 + (this.encounters.active ? 0.5 : 0)));
    }

    // Periyodik başarım kontrolü
    if (playing) {
      this._achT = (this._achT || 0) + dt;
      if (this._achT > 1) {
        this._achT = 0;
        const r = this.run;
        r.score = this.scoring.score;
        r.maxCombo = this.scoring.maxCombo;
        r.distance = this.trainD;
        this.achievements.check(r);
      }
    }
    this.ui?.update(dt);
    this.debug?.update(dt);
  }

  render(dt) {
    const info = this.renderer.renderer.info;
    info.autoReset = false;
    info.reset();
    this.post.render(dt);
  }

  // ======================================================================== oynanış olayları
  _onObstacleEvent(e) {
    if (e.type === 'near') {
      this.run.nearMisses++;
      this.scoring.add(SCORE.nearMiss, { reason: 'near' });
      this.director.record('nearMiss');
      this.sfx.nearMiss();
      return;
    }
    const res = this.health.hit(e.o.type);
    if (res === 'ignored') return;
    if (res === 'shielded') {
      this.sfx.shieldBlock();
      this.cam.shake(0.4);
      this.particles.sparkle(this.train.front.x, 2, this.train.front.z - 2, 0x8fffd0, 40);
      this.bus.emit('popup', { text: 'KALKAN!', kind: 'crystal' });
      return;
    }
    this.sfx.crash();
    this.cam.shake(1.1);
    this.train.hitEffect();
    this.inside.onHit();
    this.damagePulse = 1;
    this.scoring.comboReset();
    this.director.record('hit');
    const r = this.run;
    r.hits++;
    r.longestNoHit = Math.max(r.longestNoHit, r.timeSinceHit);
    r.timeSinceHit = 0;
    r.perfectStreak = 0;
    // Toparlanma: hemen öndeki engeller erir
    this.obstacles.dissolveRange(this.trainD + 1, this.trainD + this.speed * 1.8);
    this.chargeRepair(BUSINESS.repair.crash);
    if (res === 'dead') {
      this.deadTimer = 0;
      this.input.enabled = true;
    }
  }

  _onPassenger(p) {
    const r = this.run;
    r.passengers++;
    this.sinceWagon++;
    let pts = PASSENGER_POINTS[p.variant] || SCORE.passenger;
    if (p.variant === 'ghost') r.ghosts = (r.ghosts || 0) + 1;
    this.scoring.comboUp();
    let text = `+${this.scoring.add(pts, { reason: 'passenger' })}`;
    if (p.variant === 'mystery') {
      const roll = Math.random();
      if (roll < 0.35 && this.health.lives < this.health.maxLives) {
        this.health.heal(1);
        text = 'Gizemli: +1 can!';
      } else if (roll < 0.7) {
        this.earnPrisms(1, 'other');
        text = 'Gizemli: Prizma kristal!';
      } else {
        text = `Gizemli: +${this.scoring.add(1200, { reason: 'mystery' })}`;
      }
    }
    if (p.variant !== 'normal') text = `${PASSENGER_INFO[p.variant]?.name || ''} ${text}`;
    this.director.record('passenger');
    this.sfx.passenger({ variant: p.variant, combo: this.scoring.combo });
    this.particles.sparkle(p.x, 1.6, -p.d, PASSENGER_INFO[p.variant]?.color ?? 0xffffff, 18);
    this.bus.emit('popup', { text, kind: p.variant === 'normal' ? 'small' : 'gold' });
    this.inside.addPassenger(p.variant === 'normal' ? (Math.random() < 0.5 ? 'biome' : 'normal') : p.variant, this.world.currentId);
  }

  /** Trene yeni vagon ekle (yolcu / gözlem / koleksiyon). Yalnızca satın alma çağırır; kalıcı dizilim (biz.cars) güncellenir, kaydı çağıran yazar. */
  unlockCar(type) {
    const L = this.interior.layout;
    this.interior.setContext({ unlockedTrains: this.save.data.unlocked.trains, achievements: Object.keys(this.save.data.achievements).length }); // koleksiyon vagonu güncel verilerle kurulur
    const before = new Map(L.cars.map((c) => [c.id, c.uStart]));
    const view = type === 'passenger' ? this.interior.addPassengerCar() : this.interior.addCar(type);
    if (!view) return null;
    // ilk yolcu vagonu yemekli vagonun önüne girer: arkasında kalan oyuncu (ve yemekli vagon) aynı vagonda kalacak şekilde kayar
    const shifted = L.cars.find((c) => before.has(c.id) && Math.abs(c.uStart - before.get(c.id)) > 0.001);
    if (shifted && this.fps.pos.u >= before.get(shifted.id) - 0.5) this.fps.pos.u += shifted.uStart - before.get(shifted.id);
    this.biz.setCars(L.extraTypes());
    const names = { passenger: 'Yolcu Vagonu', dining: 'Yemekli Vagon', observation: 'Gözlem Vagonu', collection: 'Koleksiyon Vagonu', vip: 'VIP Vagonu', post: 'Posta Vagonu', freight: 'Yük Vagonu' };
    this.bus.emit('popup', { text: `+ ${names[type]}`, kind: 'big' });
    this.sfx.station();
    this.run.carsUnlocked = (this.run.carsUnlocked || 0) + 1;
    return view;
  }

  _onCollectible(c) {
    const r = this.run;
    if (c.kind === 'crystal') {
      r.crystals++;
      this.director.record('crystal');
      this.sfx.crystal({ variant: c.variant });
      switch (c.variant) {
        case 'score':
          this.scoring.add(SCORE.crystalScore, { reason: 'crystal', useCombo: false });
          break;
        case 'life':
          if (this.health.heal(1)) this.sfx.life();
          else this.scoring.add(800, { useCombo: false });
          break;
        case 'prism':
          this.earnPrisms(1, 'other');
          this.scoring.add(1000, { useCombo: false });
          break;
        default:
          break;
      }
      this.bus.emit('popup', { text: CRYSTAL_INFO[c.variant]?.name || 'Kristal', kind: 'crystal' });
    } else if (c.kind === 'orb') {
      if (c.missed) {
        if (this.chain.step > 0) this.bus.emit('popup', { text: 'Zincir koptu', kind: 'warn' });
        this.chain.step = 0;
        return;
      }
      this.chain.step++;
      this.sfx.orb({ step: this.chain.step });
      const g = this.scoring.add(SCORE.chainStep * this.chain.step, { reason: 'chain' });
      this.bus.emit('popup', { text: `Zincir ×${this.chain.step} +${g}`, kind: 'gold' });
    } else if (c.kind === 'ring') {
      this.sfx.ring();
      const g = this.scoring.add(SCORE.ringPass * (c.variant === 'cosmic' ? 2 : 1), { reason: 'ring' });
      this.bus.emit('popup', { text: `Halka +${g}`, kind: 'gold' });
    }
  }

  _onStation({ reward }) {
    this.run.stations++;
    this.sfx.station();
    const info = STATION_REWARDS[reward];
    switch (reward) {
      case 'heal':
        this.health.heal(1);
        break;
      case 'score':
        this.scoring.add(SCORE.stationScore, { useCombo: false });
        break;
      case 'crystals':
        this.earnPrisms(2, 'other');
        this.run.crystals += 5;
        break;
      case 'biomeBonus':
        this.biomeBonusPending = true;
        break;
      case 'shield':
        this.health.addShield(1);
        break;
      default:
        break;
    }
    this.bus.emit('popup', { text: `İstasyon: ${info?.name || reward}`, kind: 'big' });
  }

  _enterSecret(portal) {
    const seen = this.save.data.secretsFound;
    const pool = SECRET_IDS.filter((s) => !seen.includes(s));
    const id = portal.target || this.rng.pick(pool.length ? pool : SECRET_IDS);
    this.warpTo(id);
    if (!this.run.secretsFound.includes(id)) this.run.secretsFound.push(id);
    const g = this.scoring.add(SCORE.secretBiome, { useCombo: false });
    this.bus.emit('popup', { text: `GİZLİ DÜNYA +${g}`, kind: 'big' });
  }

  /** Beyaz flaş altında başka biyoma ışınlan (gizli geçit / debug). */
  warpTo(id) {
    this.flash = 1.6;
    this.sfx.warp();
    const cut = this.trainD + 2;
    this.obstacles.clearAfter(cut);
    this.passengers.clearAfter(cut);
    this.collectibles.clearAfter(cut);
    this.stations.clearAfter(cut);
    this.stops.clearAfter(cut);
    this.risk.clearAfter(cut);
    this.portals.clearAfter(cut + 1);
    this.switches.clearAfter(cut);
    this.world.track.clearZonesAfter(cut);
    this.world.track.clearStopThroatsAfter(cut);
    this.director.clearAfter(cut);
    this.world.warp(this.trainD, id);
    this.generator.restartAt(this.trainD + 70);
  }

  onBiomeEnter(e) {
    const data = e.data;
    this.train.setPalette(data.palette);
    this.ambient.setBiome(e.id);
    if (!e.initial) {
      this.gatePulse = 1;
      this.train.gateEffect();
      this.sfx.gate();
      this.audio.gateSweep();
      this.flash = Math.max(this.flash, e.warped ? 1.2 : 0.55);
    }
    if (this.attract) {
      if (!e.initial && this.audio.ready && this.state.is(STATE.MENU)) {
        /* menüde ana tema çalmaya devam eder */
      }
      return;
    }
    this.music.playForBiome(e.id);
    const r = this.run;
    if (!e.initial) {
      r.biomesPassed++;
      this.scoring.add(SCORE.biomeCleared, { useCombo: false, reason: 'biome' });
    }
    if (!r.biomesSeen.includes(e.id)) r.biomesSeen.push(e.id);
    // İstasyon bonusu: bu biyom boyunca skor ×1.5
    this.scoring.setBonus('biome', this.biomeBonusPending ? 1.5 : 1);
    this.biomeBonusPending = false;
    // ilk biyom (oyuna giriş) için ortada isim yazısı çıkmaz
    if (!e.initial) this.bus.emit('biome:banner', { id: e.id, name: data.name, subtitle: data.subtitle || (data.micro ? (data.secret ? 'Gizli dünya' : 'Mikro dünya') : ''), loop: this.world.plan.loop });
  }
}
