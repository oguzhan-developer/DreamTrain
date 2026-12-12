// TREN İÇİ OYNANIŞ — etkileşimler, elde taşınan eşyalar, kabin kontrolleri, kazan, yolcu NPC'leri ve görevler.
// Game bu sınıfı koşu sırasında her karede günceller; tren dışı sistemler (makas, engel, Director) olaylarla bağlanır.
import * as THREE from 'three';
import { GAME, BOILER, PLAYER, SCORE, laneX } from '../config/gameConfig.js';
import { CAR } from './TrainLayout.js';
import { kit } from '../biomes/kit.js';
import { buildPassengerFigure, buildNpcFigure, buildMaskProp, FIG_SCALE } from '../gameplay/PassengerManager.js';
import { makeCameraModel, buildPanModel, buildIngredientModel, glass, buildExtinguisherModel, buildShovelModel, buildBucketModel, buildTicketPadModel, buildLuggageModel, buildLostItemModel, lostItemHitbox, LUGGAGE_KINDS, LUGGAGE_COLORS, buildCrowbarModel } from './CarBuilder.js';
import { targetLane } from '../gameplay/TrackPath.js';
import { OBSTACLE_KINDS } from '../gameplay/ObstacleCatalog.js';
import { PACING } from '../config/difficultyConfig.js';
import { TRACKS } from '../audio/MusicLibrary.js';
import { STOP_GIFTS } from '../gameplay/StopSystem.js';
import { PassengerLife } from './PassengerLife.js';
import { turnGait, turnToward } from './turn.js';
import { separate } from './WalkerSeparation.js';
import { Q, DoorLocks } from './WalkerQueue.js';
import { allocateDoorSeats } from '../gameplay/PlatformQueue.js';
import { Progress, BoardGate } from './DoorCoordinator.js';
import { VENDOR_ITEMS, vendorPrice } from './vendorItems.js';
import { itemGuide, routeGuide, wagonGuide, upgradeGuide, buffetGuide, contractGuide, staffGuide, loungeGuide } from './vendorGuide.js';
import { recordBuy } from '../gameplay/Kiosk.js';
import { WAGONS, CATALOG_ORDER, canBuy, buy, capacityOf, fareMultiplier, wagonPrice } from '../business/WagonCatalog.js';
import { fxMul, fxAdd } from '../business/SkillTree.js';
import { DEFAULT_NOTCH, NOTCH_COUNT, clampNotch, drainFactor } from '../business/TrainPhysics.js';
import { saleFor, dishCost, BUFFET_KINDS, BUFFET_ICON, BUFFET_NAME, buffetPackPrice, buffetSale, nextSnackDelay, pickSnackKind, canAskSnack } from '../business/FoodSales.js';
import { BUSINESS } from '../business/BusinessConfig.js';
import { ROUTES, ROUTE_ORDER, canSelect, lockIcon } from '../business/Routes.js';
import { disembarkEvent } from '../business/Reputation.js';
import { canAccept } from '../business/Contracts.js';
import { UPGRADES, UPGRADE_ORDER, MAX_LEVEL, canUpgrade, comfortHappyStart, kitchenMul, loungeLevel, loungePrice, canInvest, LOUNGE_MAX } from '../business/Upgrades.js';
import { STAFF, STAFF_ORDER, STAFF_WORK, canHire, staffLockIcon, stokerShouldShovel } from '../business/Staff.js';
import { COAL, WATER, takeCoal, addSack, waterAfter, canRaisePressure, freeCoalSack, bucketFillCost } from '../business/OperatingCosts.js';
import { BUCKET, newBucket, takeBucket, fillBucket, pourBucket, canPour, returnBucket, heldTypeOf } from './WaterBucket.js';
import { MaskSystem } from './MaskSystem.js';
import { PlatformMode } from './PlatformMode.js';
import { newState as newStoryState, begin as storyBegin, choose as storyChoose, tickState as storyTick, refusalLine, packStory, unpackStory, FACE_EMOJI } from './DialogueEngine.js';
import { storyFor } from './stories/index.js';
import { Stove, pickRecipe, recipeById, ingredientById, VESSEL, tipFor, moodFor, RECIPES, heatFrom } from './KitchenSystem.js';

const DOOR_OPEN = 1.75; // mutfak dolabı kanat açısı (~100°)
const RESPAWN = 4; // alınan malzeme rafında bu kadar sn sonra yeniden belirir
const KITCHEN_KINDS = new Set(['stove', 'stoveCabinet', 'pan', 'pantryDoor', 'pantryShelf', 'ingredient']); // sağ tıkın mutfak anlamı taşıdığı hedefler

const { part, PRIM } = kit;
const F = CAR.floorY;
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _dir = new THREE.Vector3();

export const TASK_INFO = {
  ticket: { icon: '🎫', name: 'Bilet kontrolü' },
  bag: { icon: '🧳', name: 'Bagaj teslimi' },
  fire: { icon: '🔥', name: 'Yangını söndür' },
  window: { icon: '🪟', name: 'Kırık pencereyi kapat' },
  boiler: { icon: '♨', name: 'Kazanı besle' },
  lamps: { icon: '💡', name: 'Lambaları yak' },
  ghost: { icon: '👻', name: 'Hayalet yolcularla konuş' },
  crystal: { icon: '◆', name: 'Pencereden kristal yakala' },
  photo: { icon: '📷', name: 'Fotoğraf çek' },
  telescope: { icon: '🔭', name: 'Teleskopla gizli portalı bul' },
  switch: { icon: '⇄', name: 'Makas kararı' },
  lost: { icon: '🔍', name: 'Kayıp eşyayı bul' },
  sick: { icon: '💊', name: 'Hasta yolcuya ilk yardım' },
  windowReq: { icon: '🪟', name: 'Yolcu için pencereyi aç' },
  stowaway: { icon: '👤', name: 'Kaçak yolcuyu yakala' },
  jam: { icon: '🚪', name: 'Sıkışan kapıyı levyeyle aç' },
  ticketTour: { icon: '🎫', name: 'Bilet turu' },
  masks: { icon: '🎭', name: 'Yolculara maske tak' },
  maskTrouble: { icon: '🤧', name: 'Yolcu rahatsız: maskesiz' },
  maskCollect: { icon: '🎭', name: 'Maskeleri topla' },
  meal: { icon: '🍲', name: 'Siparişi hazırla' },
};

// Yolcu/kaçak görevlerinin temposu: başta seyrek, oyun ilerledikçe sıklaşır ama bir tavanı var.
// Oyun ~%35 daha sakin akar (eski değerler: gapStart 40, gapEnd 30, rampSec 600).
// İşletme modu: yolcu görevleri arası en az 120 sn, aynı anda en fazla 1 yolcu görevi (görevler işletmenin parçası, ana oyun değil).
export const TASK_PACE = { gapStart: 120, gapEnd: 120, maxStart: 1, maxEnd: 1, rampSec: 900 };
const PACE_SLOW = PACING.intervalSlow; // kaçak yolcu ve fotoğraf görevi aralıklarının çarpanı (config'de tek yerde)
const PACED = ['ticket', 'bag', 'lost', 'sick', 'windowReq', 'stowaway', 'meal'];

/** runTime (sn) → { gap: iki görev arası en az süre, max: aynı anda en fazla görev } */
export function taskPace(runTime) {
  const k = Math.min(1, Math.max(0, runTime / TASK_PACE.rampSec));
  return { gap: TASK_PACE.gapStart + (TASK_PACE.gapEnd - TASK_PACE.gapStart) * k, max: Math.round(TASK_PACE.maxStart + (TASK_PACE.maxEnd - TASK_PACE.maxStart) * k) };
}

export { VENDOR } from './vendorItems.js';
const EXT_MAX = 15; // söndürücü gazı: sürekli sıkma süresi (sn)
const escHtml = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const STOP_WAIT_NOTE = 60; // kalkış saatinden sonra deftere not (sn)

const LOST_ITEMS = [
  { id: 'glasses', label: 'Gözlük', mine: 'Gözlüğümü', yours: 'Gözlüğünüzü' },
  { id: 'umbrella', label: 'Şemsiye', mine: 'Şemsiyemi', yours: 'Şemsiyenizi' },
  { id: 'teddy', label: 'Oyuncak ayı', mine: 'Oyuncak ayımı', yours: 'Oyuncak ayınızı' },
  { id: 'hat', label: 'Şapka', mine: 'Şapkamı', yours: 'Şapkanızı' },
  { id: 'watch', label: 'Cep saati', mine: 'Cep saatimi', yours: 'Cep saatinizi' },
  { id: 'notebook', label: 'Defter', mine: 'Defterimi', yours: 'Defterinizi' },
];
const CALLS = ['Bakar mısınız kaptan?', 'Kaptan! Bir dakika gelebilir misiniz?', 'Pardon, yardımcı olur musunuz?', 'Hey kaptan, buraya bakar mısınız?'];
// Yolcu seslendikten sonra gidip konuşmak için süre; kabul edildikten sonra görevi bitirmek için süre (sn)
export const CALL_TIME = 100;
// Yemekli vagon: sipariş kabul edildikten sonra uzun sabır (diğer görevlerden çok daha uzun)
export const MEAL_WAIT = 150;
export const MEAL_WARN = 100; // bu kadar bekleyince ⌛
export const MEAL_EAT = 20; // yemek servis edildikten sonra yeme süresi
export const MAX_DINERS = 3;
export const SPILL_CHANCE = 0.4;
export const ACCEPT_TIME = { ticket: 120, bag: 150, lost: 170, sick: 130, windowReq: 90, meal: MEAL_WAIT };
const REQ_ICON = { ticket: '🎫', bag: '🧳', lost: '🔍', sick: '💊', windowReq: '🪟', meal: '🍽️' };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
// moodBubble simgesi → yüz ifadesi (olay yüz tepkileri)
const BUBBLE_FACE = { '😠': 'angry', '💢': 'angry', '😳': 'surprised', '😱': 'scared', '😋': 'happy', '☕': 'happy', '🧣': 'happy', '✅': 'happy', '🤧': 'sad', '💤': 'sleepy', '⌛': 'sad' };
const FACE_RANGE = 8; // bu mesafeden (m) uzaktaki yüzler güncellenmez
const STORY_FAR = 2.5; // sohbet kartı, oyuncu bundan fazla uzaklaşınca kapanır
const _fc = new THREE.Vector3();
const _fp = new THREE.Vector3();
/** Bilet turu süresi: yolcu başına 30 sn, en az 90 sn */
export const tourDuration = (n) => Math.max(90, n * 30);

const ITEM_NAMES = { snackTea: 'Çay', snackSandwich: 'Sandviç', shovel: 'Kürek', shovelCoal: 'Kürek (kömür)', bucket: 'Bidon', bucketFull: 'Bidon (dolu)', plank: 'Tahta', extinguisher: 'Yangın söndürücü', suitcase: 'Bavul', camera: 'Fotoğraf makinesi', medkit: 'İlk yardım çantası', lostItem: 'Kayıp eşya', ticketPad: 'Adisyon kağıdı', tea: 'Çay', blanket: 'Battaniye', mask: 'Maske', crowbar: 'Levye', ingredient: 'Malzeme', pan: 'Tava', dish: 'Yemek tepsisi' };

/** Eldeki kürek: sap sağ altta, kepçe ileride ve hafif aşağıda; kepçe yüzü (ve kömür) görünür */
/** Küçük taşınan eşyalar için ortak duruş: sağ altta, hafif içe dönük, ölçeği görüşü kapatmayacak kadar */
function carry(mesh, scale = 1) {
  const w = new THREE.Group();
  mesh.scale.multiplyScalar(scale);
  mesh.position.add(new THREE.Vector3(-0.04, 0.04, -0.06));
  mesh.rotation.y += -0.3;
  mesh.rotation.x += 0.12;
  w.add(mesh);
  return w;
}

function handShovel(coal) {
  const w = new THREE.Group();
  const m = buildShovelModel({ coal });
  m.position.set(0.06, -0.04, 0.02); // tutamak sağ altta ekrandan çıkar
  m.rotation.set(0.3, 0.32, -0.1, 'YXZ'); // kepçe yüzü oyuncuya dönük: içindeki kömür görünür
  w.add(m);
  return w;
}

/** Eldeki bidon: kulpundan tutulur, ağzı oyuncuya doğru eğik (içindeki su yüzeyi görünür). setFill: su seviyesi 0..1 */
function handBucket() {
  const w = new THREE.Group();
  const m = buildBucketModel();
  m.scale.setScalar(0.85);
  m.position.set(-0.04, -0.2, -0.02);
  m.rotation.set(0.5, 0.3, 0);
  w.add(m);
  w.userData.setFill = m.userData.setFill;
  return w;
}

function bubbleTexture(icon) {
  return kit.textTexture(icon, { w: 128, h: 128, font: '88px "Segoe UI Emoji", "Apple Color Emoji", sans-serif', color: '#fff' });
}

export class InteriorGame {
  constructor(game) {
    this.game = game;
    this.interior = game.interior;
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = PLAYER.reach;
    this.bubbleTex = {};
    // Oyuncunun taşıdığı lamba (yakın ışık)
    this.playerLight = new THREE.PointLight(0xffe2b0, 0, 9, 1.6);
    game.scene.add(this.playerLight);
    // El modeli (eşya) kameraya bağlı
    game.scene.add(game.camera);
    this.hand = new THREE.Group();
    this.hand.position.set(0.32, -0.3, -0.55);
    game.camera.add(this.hand);
    this.itemModels = this._buildItemModels();
    this.sprayT = 0;
    this.life = new PassengerLife(this);
    this.masks = new MaskSystem(this);
    this.platform = new PlatformMode(game, this); // peronda gezinme: inme/binme, sınırlar, bank, sefer tablosu
    this.interior.onDoor = (open) => game.sfx.door({ open });
    this.interior.onLever = () => game.sfx.ui({ kind: 'click' }); // kol yuvasına oturunca mekanik "tak"
    this._stepPhase = 0;
    this.cursorMode = false; // fare imleci serbest (satıcı tezgâhı ve hikâye sohbeti): Pointer Lock bırakılır, oyun duraklamaz
    this._onDlgKey = (e) => this._dialogExtraKey(e);
    window.addEventListener('keydown', this._onDlgKey);
    this.reset();
  }

  reset() {
    this.held = null; // { type, data }
    this.tasks = [];
    this.npcs = [];
    this.fires = [];
    this.crystals = [];
    this.ghosts = [];
    this.suitcases = [];
    this.pressure = 85;
    this.throttle = DEFAULT_NOTCH; // gaz kolu kademesi (0 / ¼ / ½ / tam)
    this.coal = COAL.start; // kömür deposu: kürek sayısı
    this.water = WATER.start; // kazan suyu 0–100
    this.interior?.setThrottleVisual?.(this.throttle, true);
    this.lever = null;
    this.hover = null;
    this.prompt = '';
    this.promptDim = false;
    this.platform?.reset();
    if (this.playerSeat) this.playerSeat.player = false;
    this.playerSeat = null;
    if (this.telescope) this._exitTelescope();
    this.telescope = null;
    this.stopTimer = 0;
    this.stopStation = null;
    this.boardGate = new BoardGate(); // iniş bitmeden biniş başlamaz (bkz. _boardPlatform)
    this.taskUid = 1;
    this.leverZone = null;
    for (const k of Object.keys(this.itemModels)) this.itemModels[k].visible = false;
    this.photoTarget = null;
    this.photoCooldown = 60 * PACE_SLOW; // ilk fotoğraf görevi en erken ~1,4 dk sonra (eski: 60)
    this.lostItems = [];
    this.standCoal = false;
    this.bucket = newBucket(); // su bidonu: standında, boş
    this._fill = null; // çeşmede dolma animasyonu { t }
    this._pour = null; // depoya boşaltma animasyonu { t, done }
    if (this.gift) this._removeGift();
    this.gift = null;
    this.spareMedkit = 0;
    this.spareTickets = 0; // adisyon kağıdı rulosundan kalan bilet
    this.careLeft = 0; // eldeki Nuri çayının / battaniyesinin yeteceği yolcu (termos, bohça)
    this.masks?.reset(); // Okyanus maske görevi: koli, el ve görev durumu
    this.stove = new Stove(); // yemekli vagon ocağı
    this.stoveOrder = null; // ocakta pişen siparişin görevi
    this._prevStagger = 0;
    this._orderT = 0;
    this._barT = 0;
    this._noteKey = null;
    this._sizzleT = 0;
    this._smokeT = 0;
    this.extFuel = this._extMax();
    this.lantern = false;
    for (const p of this.sprayParts || []) p.grp.remove(p.spr);
    this.sprayParts = [];
    this._stoke = null;
    this._heavy = null;
    this._pry = null;
    this.jamTask = null;
    this.tour = null;
    this.life?.reset();
    this.stowaway = null;
    this.stowawayIn = 100 * PACE_SLOW; // ilk kaçak yolcu en erken ~2,3 dk sonra (eski: 100)
    this.lastPacedT = -Infinity;
    this.closeDialog();
  }

  /** Tempo: yeni yolcu/kaçak görevi şu an başlayabilir mi? */
  _paceAllows() {
    if (this.tour) return false; // bilet turu bitmeden yeni yolcu görevi açılmaz
    const t = this.game.runTime || 0;
    const { gap, max } = taskPace(t);
    // masada bekleyen yemek siparişi (8 dk) tempo tavanını doldurup diğer görevleri kilitlemesin
    const active = this.tasks.filter((x) => PACED.includes(x.type) && !(x.type === 'meal' && x.data.accepted)).length;
    return active < max && t - this.lastPacedT >= gap;
  }

  _pacedStarted() {
    this.lastPacedT = this.game.runTime || 0;
  }

  _buildItemModels() {
    const m = {
      shovel: handShovel(false),
      shovelCoal: handShovel(true),
      bucket: handBucket(), // boş ve dolu bidon aynı model (setFill ile su seviyesi)
      plank: carry(kit.mesh([part(PRIM.box, 0xb08050, { p: [0, 0, -0.1], r: [0, 0.3, 0.2], s: [0.7, 0.06, 0.2] })]), 0.8),
      extinguisher: (() => {
        const w = new THREE.Group();
        const ext = buildExtinguisherModel();
        ext.position.set(-0.02, -0.33, 0.14);
        ext.rotation.y = 0.14; // hortum ekranın ortasına doğru
        w.add(ext);
        w.userData.tip = ext.userData.tip;
        return w;
      })(),
      suitcase: carry(kit.mesh([part(PRIM.box, 0x7a4a2a, { p: [0, -0.05, 0], s: [0.4, 0.3, 0.12] }), part(PRIM.box, 0xd9a441, { p: [0, 0.13, 0], s: [0.14, 0.04, 0.04] })]), 0.6),
      camera: carry(makeCameraModel(), 1),
      medkit: carry(kit.mesh([part(PRIM.box, 0xf4f0e8, { p: [0, -0.05, 0], s: [0.32, 0.22, 0.12] }), part(PRIM.box, 0xd82a2a, { p: [0, -0.05, 0.065], s: [0.16, 0.05, 0.01] }), part(PRIM.box, 0xd82a2a, { p: [0, -0.05, 0.065], s: [0.05, 0.16, 0.01] })]), 0.6),
      ticketPad: carry(buildTicketPadModel(), 1.1),
      crowbar: (() => {
        const w = new THREE.Group();
        const m = buildCrowbarModel();
        m.position.set(0.02, -0.05, -0.12);
        m.rotation.set(-1.0, 0.2, 0.3);
        w.add(m);
        return w;
      })(),
      tea: carry(kit.mesh([
        part(PRIM.cyl, 0xf4ecd8, { p: [0, -0.07, 0], s: [0.16, 0.012, 0.16] }), // tabak
        part(new THREE.CylinderGeometry(0.03, 0.022, 0.08, 14, 1, true), 0xf8f4ec, { p: [0, -0.025, 0] }), // ince belli bardak
        part(PRIM.cyl, 0x9a3a14, { p: [0, -0.005, 0], s: [0.056, 0.005, 0.056] }), // çay
        part(PRIM.box, 0xc8ccd4, { p: [0.05, -0.06, 0.02], r: [0, 0.4, 0], s: [0.07, 0.004, 0.01] }), // kaşık
      ]), 1.3),
      snackTea: carry(kit.mesh([
        part(PRIM.cyl, 0xf4ecd8, { p: [0, -0.07, 0], s: [0.16, 0.012, 0.16] }), // tabak
        part(new THREE.CylinderGeometry(0.03, 0.022, 0.08, 14, 1, true), 0xf8f4ec, { p: [0, -0.025, 0] }), // ince belli bardak
        part(PRIM.cyl, 0x9a3a14, { p: [0, -0.005, 0], s: [0.056, 0.005, 0.056] }), // çay
      ]), 1.3),
      snackSandwich: carry(kit.mesh([
        part(PRIM.cyl, 0xf4ecd8, { p: [0, -0.07, 0], s: [0.2, 0.012, 0.2] }), // tabak
        part(PRIM.box, 0xe0b070, { p: [0, -0.05, 0], s: [0.15, 0.025, 0.09] }), // alt ekmek
        part(PRIM.box, 0x58b848, { p: [0, -0.032, 0], s: [0.15, 0.012, 0.09] }), // marul
        part(PRIM.box, 0xe0b070, { p: [0, -0.016, 0], s: [0.15, 0.025, 0.09] }), // üst ekmek
      ]), 1.3),
      mask: (() => {
        const m = buildMaskProp(0.085);
        m.rotation.set(-0.3, Math.PI, 0); // yüzü oyuncuya dönük
        m.position.set(0, 0.1, 0);
        return carry(m, 1.2);
      })(),
      blanket: carry(kit.mesh([
        part(PRIM.box, 0xc0392b, { p: [0, -0.06, 0], s: [0.34, 0.1, 0.24] }),
        part(PRIM.box, 0xf2d27a, { p: [0, -0.06, 0], s: [0.345, 0.025, 0.245] }),
      ]), 1.0),
      ingredient: new THREE.Group(), // elde taşınan malzemenin modeli setHeld'de kurulur
      pan: (() => {
        const w = new THREE.Group();
        const m = buildPanModel();
        m.scale.setScalar(1.15);
        m.position.set(-0.04, -0.13, -0.14);
        m.rotation.set(0.35, -1.15, 0.05); // sap sağ alta, tavanın içi oyuncuya dönük
        w.add(m);
        return w;
      })(),
      dish: carry(kit.mesh([
        part(PRIM.box, 0x8a8a94, { p: [0, -0.09, 0], s: [0.36, 0.015, 0.26] }), // tepsi
        part(PRIM.cyl, 0xf4ecd8, { p: [0, -0.075, 0], s: [0.22, 0.012, 0.22] }), // tabak
        part(PRIM.sphere, 0xd9a05a, { p: [0, -0.05, 0], s: [0.14, 0.07, 0.14] }), // yemek
        part(PRIM.box, 0xc8ccd4, { p: [0.12, -0.08, 0.05], r: [0, 0.4, 0], s: [0.07, 0.004, 0.012] }), // kaşık
      ]), 1.3),
      lostItem: new THREE.Group(), // alınan eşyanın modeli setHeld'de kurulur
    };
    m.bucketFull = m.bucket; // aynı model: setFill ile dolu/boş görünür
    for (const k of Object.keys(m)) {
      m[k].visible = false;
      this.hand.add(m[k]);
    }
    return m;
  }

  // ====================================================================== yardımcılar
  get game_() {
    return this.game;
  }

  popup(text, kind = 'small') {
    this.game.bus.emit('popup', { text, kind });
  }

  addTask(type, data = {}, duration = 45) {
    const t = { id: this.taskUid++, type, data, left: duration, duration, done: false };
    this.tasks.push(t);
    this.game.bus.emit('task:new', { task: t });
    return t;
  }

  completeTask(t, points = 200, { combo = true, text = null, card = true } = {}) {
    if (!t || t.done) return;
    t.done = true;
    this.tasks = this.tasks.filter((x) => x !== t);
    const g = this.game;
    if (combo) g.scoring.comboUp();
    const gained = g.scoring.add(points, { reason: 'task', useCombo: combo });
    g.run.tasksDone = (g.run.tasksDone || 0) + 1;
    g.director.record('passenger');
    g.sfx.taskDone();
    void gained;
    // Yolculuk Defteri: puan yerine sakin bir not
    const npcTask = !!t.data.npc && !t.data.npc.ghost;
    if (npcTask) g.run.happyPassengers = (g.run.happyPassengers || 0) + 1;
    this.journalNote(TASK_INFO[t.type]?.icon || '✓', text || TASK_INFO[t.type]?.name || 'Görev', npcTask, card);
  }

  /** Yolculuk Defteri'ne not düş ve sağ altta kart göster */
  /** card=false: deftere yazılır ama ekranda kart çıkmaz (oyuncunun zaten gördüğü olaylar) */
  journalNote(icon, text, happy = false, card = true) {
    const g = this.game;
    const entry = { icon, text, happy, t: g.runTime || 0 };
    g.run.journal = g.run.journal || [];
    g.run.journal.push(entry);
    if (card) g.bus.emit('journal', entry);
  }

  failTask(t, text) {
    if (!t || t.done) return;
    t.done = true;
    t.data?.npc?.figure?.userData?.setFace?.('sad', 6); // görev zaman aşımı: yolcu üzülür
    this.tasks = this.tasks.filter((x) => x !== t);
    const g = this.game;
    g.scoring.comboReset();
    g.director.record('fail');
    g.run.tasksFailed = (g.run.tasksFailed || 0) + 1;
    this.popup(text || `${TASK_INFO[t.type]?.name || 'Görev'} kaçtı`, 'warn');
  }

  setHeld(type, data = null) {
    for (const k of Object.keys(this.itemModels)) this.itemModels[k].visible = false;
    const prev = this.held?.type;
    this.held = type ? { type, data } : null;
    if (type === 'suitcase' && data?.kind) this._setHandLuggage(data);
    if (type === 'lostItem' && data?.kind) this._setHandLost(data);
    if (type === 'ingredient') this._setHandIngredient(data);
    if (type && this.itemModels[type]) this.itemModels[type].visible = true;
    // yeni eşya alınınca elden aşağıdan yukarı kalkma animasyonu (kürek dolup boşalınca değil)
    const family = (t) => (t === 'shovelCoal' ? 'shovel' : t === 'bucketFull' ? 'bucket' : t);
    if (type && family(type) !== family(prev)) this._raise = 0;
    // duvardaki orijinal eşyayı gizle/göster
    this._syncHomes();
    this._syncKitchen();
    this.masks?.refreshHud();
  }

  /** Eldeki bavul modelini alınan bavulun tasarımıyla değiştir */
  _setHandLuggage(suit) {
    const w = this.itemModels.suitcase;
    while (w.children.length) w.remove(w.children[0]);
    const m = buildLuggageModel(suit.kind, suit.color);
    m.scale.setScalar(0.6);
    m.position.set(-0.04, -0.12, -0.06);
    m.rotation.set(0.12, -0.3, 0);
    w.add(m);
  }

  /** Eldeki kayıp eşya modeli: yerden alınan eşyanın kendisi */
  _setHandLost(item) {
    const w = this.itemModels.lostItem;
    while (w.children.length) w.remove(w.children[0]);
    const m = buildLostItemModel(item.kind.id);
    const sc = { umbrella: 0.55, hat: 0.7, teddy: 0.75 }[item.kind.id] || 1.1;
    m.scale.setScalar(sc);
    m.position.set(-0.04, -0.1, -0.06);
    m.rotation.set(0.5, -0.3, 0);
    w.add(m);
  }

  _syncHomes() {
    for (const v of this.interior.allViews) {
      v.group.traverse((o) => {
        const it = o.userData.interact;
        if (it?.kind === 'extinguisher' || it?.kind === 'medkit' || it?.kind === 'ticketPad' || it?.kind === 'crowbarStand' || it?.kind === 'maskCrate') o.userData.item.visible = !o.userData.empty; // stand yerinde kalır
        if (it?.kind === 'cameraPickup') o.userData.item.visible = this.held?.type !== 'camera'; // masa yerinde kalır
        if (it?.kind === 'shovelStand') {
          const sh = o.userData.shovel;
          sh.visible = this.held?.type !== 'shovel' && this.held?.type !== 'shovelCoal';
          sh.userData.full.visible = !!this.standCoal; // standa dolu bırakılan kürekte kömür kalır
          sh.userData.empty.visible = !this.standCoal;
        }
        if (it?.kind === 'bucketStand') {
          const bk = o.userData.bucket;
          bk.visible = this.bucket.at === 'stand'; // elde taşınırken standda görünmez
          bk.userData.setFill(this.bucket.full ? 1 : 0);
        }
      });
    }
  }

  drop() {
    if (this.dialog?.story) {
      this.closeDialog(); // Q: sohbetten ayrıl
      return;
    }
    if (this._dialogKey(1)) return;
    if (!this.held) return;
    if (this.held.type === 'shovel' || this.held.type === 'shovelCoal') {
      return;
    }
    if (this.held.type === 'bucket' || this.held.type === 'bucketFull') return; // yalnızca standının yanında sağ tıkla geri konur
    if (this.held.type === 'extinguisher') {
      return;
    }
    if (this.held.type === 'medkit') {
      return;
    }
    if (this.held.type === 'crowbar') {
      return;
    }
    if (this.held.type === 'camera') {
      this.popup('Fotoğraf makinesini gözlem vagonundaki masasına koy', 'hint');
      return;
    }
    if (this.held.type === 'ingredient') {
      return;
    }
    if (this.held.type === 'pan') {
      return;
    }
    if (this.held.type === 'dish') {
      return;
    }
    if (this.held.type === 'mask' || this.held.type === 'plank') return; // yalnızca yerinin yanında sağ tıkla geri konur
    if (this.held.type === 'blanket') {
      return;
    }
    if (this.held.type === 'tea') {
      this.setHeld(null);
      return;
    }
    if (this.held.type === 'snackTea' || this.held.type === 'snackSandwich') {
      this.game.biz.returnBuffet(this.held.type === 'snackTea' ? 'tea' : 'sandwich'); // bırakılan ürün büfe stoğuna döner
      this.game.persistBusiness();
      this.setHeld(null);
      return;
    }
    if (this.held.type === 'ticketPad') {
      return;
    }
    if (this.held.type === 'suitcase') {
      // bavul olduğu rafa döner
      const s = this.held.data;
      s.obj.visible = true;
      s.carried = false;
    }
    if (this.held.type === 'lostItem') {
      // kayıp eşya bulunduğu yere döner
      this.held.data.obj.visible = true;
      this.held.data.carried = false;
    }
    this.setHeld(null);
  }

  // ====================================================================== NPC'ler
  /** Yolcu trene bindi: boş koltuğa yerleşir. */
  addPassenger(variant, biome, opts = {}) {
    // vagonlar sırayla dolar: boş koltuğu olan ilk yolcu vagonuna (içinde rastgele) oturur
    let seats = [];
    // peron kuyruğunun kapısı (doorU): önce o körüğe komşu vagonlardaki boş koltuklar (içeri girince ışınlanmasın, peronda çapraz yürümesin)
    const adj = (v) => !!v.car && opts.doorU != null && (Math.abs(v.car.uStart - CAR.gap / 2 - opts.doorU) < 0.05 || Math.abs(v.car.uEnd + CAR.gap / 2 - opts.doorU) < 0.05);
    const hasFree = (v) => (v.seats || []).some((s) => !s.npc && !s.player);
    const near = opts.doorU != null ? this.interior.allViews.filter(adj) : [];
    const pool = near.some(hasFree) ? near : this.interior.allViews;
    // kayıttan: belirli vagon ve koltuk
    const fixedView = opts.carIdx != null ? this.interior.viewOf(this.interior.layout.cars[opts.carIdx]) : null;
    const fixedSeat = fixedView?.seats?.[opts.seatIdx];
    if (fixedSeat && !fixedSeat.npc) seats = [{ s: fixedSeat, v: fixedView }];
    else {
      // VIP vagonu: boş VIP koltuğu varsa yolcuların `pref` oranı oraya oturur (bileti ×3)
      if (Math.random() < BUSINESS.vip.pref) {
        const vv = pool.find((x) => x.car?.type === 'vip');
        const vf = (vv?.seats || []).filter((s) => !s.npc && !s.player).map((s) => ({ s, v: vv }));
        if (vf.length) seats = vf;
      }
      if (!seats.length)
      for (const v of pool) {
        const free = (v.seats || []).filter((s) => !s.npc && !s.player).map((s) => ({ s, v }));
        if (free.length) {
          seats = free;
          break;
        }
      }
    }
    if (!seats.length) return null;
    const { s, v } = seats[Math.floor(Math.random() * seats.length)];
    const { look, obj } = buildNpcFigure(variant, opts.lookBiome || biome, opts.lookId);
    const holder = new THREE.Group();
    holder.add(obj);
    holder.position.set(s.x, F, s.z);
    holder.rotation.y = s.facing;
    const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._bubble('🎫'), transparent: true, depthTest: true }));
    bubble.scale.set(0.45, 0.45, 1);
    bubble.position.y = 1.85;
    bubble.visible = false;
    holder.add(bubble);
    v.group.add(holder);
    const npc = { holder, figure: obj, bubble, seat: s, view: v, variant, name: look.name, request: null, task: null, askIn: 3 + Math.random() * 3, happy: Math.min(1.2, comfortHappyStart(this.game.biz.upgrades) + fxAdd(this.game.biz.fx, 'happyStart')), phase: Math.random() * 6, ghost: variant === 'ghost' };
    npc.uid = Math.random().toString(36).slice(2, 9); // bilet kaydındaki yolcu kimliği
    npc.ticketId = null; // kesilmiş biletin kimliği (yoksa biletsiz)
    npc.voicePitch = 0.75 + Math.random() * 0.7; // her yolcunun kendi ses perdesi
    npc.lookId = look.id;
    npc.lookBiome = opts.lookBiome || biome;
    npc.boardedAt = this.game.runTime || 0;
    npc.helped = 0;
    holder.userData.interact = { kind: 'npc', npc };
    s.npc = npc;
    this.npcs.push(npc);
    return npc;
  }

  _bubble(icon) {
    if (!this.bubbleTex[icon]) this.bubbleTex[icon] = bubbleTexture(icon);
    return this.bubbleTex[icon];
  }

  removeNpc(npc) {
    this.life?.endAct(npc, true);
    this._releaseDoors(npc);
    if (npc.ticketPending && this.tour) {
      npc.ticketPending = false;
      this.tour.data.total--;
      this.tour.data.npcs = this.tour.data.npcs.filter((x) => x !== npc);
      if (this.tour.data.done >= this.tour.data.total) {
        this.tasks = this.tasks.filter((x) => x !== this.tour);
        this.tour = null;
      }
    }
    npc.view.group.remove(npc.holder);
    if (npc.seat.npc === npc) npc.seat.npc = null; // koltuk yeni binen yolcuya geçmiş olabilir
    if (npc.task?.type === 'meal') this._cancelOrder(npc.task);
    if (npc.task?.data.item) this._removeLostItem(npc.task.data.item);
    if (npc.task?.data.suit) this._removeSuitcase(npc.task.data.suit);
    if (npc.task) this.tasks = this.tasks.filter((t) => t !== npc.task);
    this.npcs = this.npcs.filter((n) => n !== npc);
  }

  /** Yolcunun bundan sonra isteyebileceği şeyler. Bilet ve bavul birer kez; kayıp eşya / hastalık / pencere toplamda bir kez. */
  _npcOptions(npc) {
    const o = [];
    if (!npc.ticketChecked && !npc.ticketPending) o.push(['ticket', 3]);
    if (!npc.bagAsked && this._freeRack()) o.push(['bag', 2]);
    if (!npc.mealAsked && this._freeTable() && this.tasks.filter((t) => t.type === 'meal').length < MAX_DINERS) o.push(['meal', 2]);
    if (!npc.extraDone) {
      o.push(['lost', 1], ['sick', 1]);
      if (this._windowFor(npc)) o.push(['windowReq', 1]);
    }
    return o;
  }

  _npcRequest(npc) {
    if (npc.ghost) return;
    const opts = this._npcOptions(npc);
    if (!opts.length) {
      // her şeyini istedi: bir daha istek yok (raf doluysa sonra tekrar bakılır)
      npc.askIn = !npc.bagAsked || !npc.mealAsked ? 30 : Infinity;
      return;
    }
    // ilk istek her zaman bilet: yeni binen yolcu birkaç saniye içinde biletini gösterir (tempo sınırı uygulanmaz)
    const firstTicket = opts[0][0] === 'ticket' && !npc.asked;
    if (!firstTicket && !this._paceAllows()) {
      npc.askIn = 4 + Math.random() * 6; // sıra gelince tekrar dener
      return;
    }
    let type = firstTicket ? 'ticket' : null;
    if (!type) {
      let r = Math.random() * opts.reduce((s, x) => s + x[1], 0);
      for (const [t, w] of opts) if ((r -= w) <= 0) { type = t; break; }
      type ??= opts[opts.length - 1][0];
    }
    npc.asked = true;
    if (type === 'bag') npc.bagAsked = true;
    if (type === 'meal') npc.mealAsked = true;
    if (type === 'lost' || type === 'sick' || type === 'windowReq') npc.extraDone = true;
    const data = { npc, accepted: false };
    if (type === 'windowReq') data.pane = this._windowFor(npc);
    if (type === 'bag') data.suit = this._spawnSuitcase(this._freeRack(npc.view), npc); // bavul istekten önce rafta durur; sorulunca parlar
    // Yolcu önce seslenir; oyuncu gidip konuşunca görevi kabul eder ve asıl süre o zaman başlar
    npc.task = this.addTask(type, data, CALL_TIME);
    npc.request = type;
    this._pacedStarted();
    npc.bubble.material.map = this._bubble('❗');
    npc.bubble.material.needsUpdate = true;
    npc.bubble.visible = true;
    const call = pick(CALLS);
    this.popup(`${npc.name} (${this._carLabel(npc.view.car)}): "${call}"`, 'hint');
    this.game.sfx.ui({ kind: 'click' });
  }

  // ====================================================================== yolcu diyaloğu
  /**
   * Diyalog kartı: portre rozeti, yolcu adı (Cinzel), harf harf yazılan replik, köşede memnuniyet yüzü, altta eylem düğmeleri.
   * Yalnızca karşıdaki konuşur; düğmeler oyuncunun cümlesi değil eylem etiketidir (E: ilk, Q: ikinci, 1/2 rakamı doğrudan).
   * catalog: satıcı tezgâhı. Ürün satırları, ↑/↓ ile seçim, E/Enter satın alır, Q kapatır, rakam doğrudan alır.
   */
  openDialog(npc, line, options = [], { secs = null, catalog = false, sel = 0, story = false, face = null, tabs = null, tab = null } = {}) {
    clearInterval(this._typeTimer);
    clearTimeout(this._dlgHide);
    // tezgâh süreyle kapanmaz: Q, satıcıdan uzaklaşma ya da ayrılma kapatır
    const cursor = catalog || (story && options.length > 0); // seçenekli hikâye kartı da fareyle tıklanır
    this.dialog = { npc, line, options, catalog, tabs, tab: tab ?? tabs?.[0]?.id ?? null, story: story && cursor, sel: Math.min(sel, Math.max(0, options.length - 1)), picked: catalog && sel > 0, left: secs ?? (cursor ? Infinity : options.length ? 20 : 4.5) };
    this.game.tutorial?.complete('talk');
    this.game.sfx.voice({ pitch: npc.voicePitch || 1, syllables: Math.min(12, 3 + Math.round(line.length / 9)) });
    const el = document.getElementById('dialog');
    if (!el) return;
    const happy = npc.happy ?? 1;
    const mood = npc.vendor || npc.clerk ? '' : npc.angry || happy < 0.35 ? '😠' : happy < 0.7 ? '😕' : happy < 1 ? '🙂' : '😊';
    const faceName = face || npc.figure?.userData?.faceName?.();
    const faceEmoji = !npc.vendor && !npc.clerk && !npc.ghost && faceName ? FACE_EMOJI[faceName] || '' : '';
    const badge = npc.vendor ? '🛒' : npc.clerk ? '🎫' : npc.ghost ? '👻' : escHtml((npc.name || '?').trim().charAt(0).toLocaleUpperCase('tr'));
    const kind = npc.vendor || npc.clerk ? ' vendor' : npc.ghost ? ' ghost' : npc.variant === 'vip' ? ' vip' : '';
    el.innerHTML =
      `<div class="dlg-portrait${kind}">${badge}${faceEmoji ? `<span class="dlg-face" title="İfade">${faceEmoji}</span>` : ''}</div>` +
      `<div class="dlg-body"><div class="dlg-name">${escHtml(npc.name)}</div><div class="dlg-line"></div><div class="dlg-opts"></div></div>` +
      (mood ? `<div class="dlg-mood" title="Memnuniyet">${mood}</div>` : '');
    el.classList.toggle('catalog', catalog);
    el.classList.remove('hidden', 'out');
    if (cursor) this._openShop(el);
    else this._closeShop(el); // seçeneksiz kart: imleç bırakılmışsa bakış kontrolü geri gelir
    this._renderDlgOpts();
    this._typeLine(line);
  }

  /** Repliği harf harf yaz (kısa: en çok ~1 sn'de biter; uzun açıklama biraz daha sürer) */
  _typeLine(line) {
    clearInterval(this._typeTimer);
    const lineEl = document.getElementById('dialog')?.querySelector('.dlg-line');
    if (!lineEl) return;
    const text = `“${line}”`;
    lineEl.dataset.full = text;
    const per = Math.max(8, Math.min(26, 1000 / text.length));
    let i = 0;
    lineEl.classList.add('typing');
    this._typeTimer = setInterval(() => {
      i = Math.min(text.length, i + 1);
      lineEl.textContent = text.slice(0, i);
      if (i >= text.length) {
        clearInterval(this._typeTimer);
        lineEl.classList.remove('typing');
      }
    }, per);
  }

  /** Düğme alanını yeniden çiz (yazı efektine dokunmaz) */
  _renderDlgOpts() {
    const d = this.dialog;
    const box = document.getElementById('dialog')?.querySelector('.dlg-opts');
    if (!d || !box) return;
    if (!d.options.length) {
      box.innerHTML = '';
      return;
    }
    if (d.catalog) {
      // fiyatlar menüde yazmaz: büfenin duvar tabelasında okunur
      const have = Math.floor(this.game.biz.balance);
      const o = d.options[d.sel];
      // vitrin: ürün kartları ızgarası, seçilen ürünün ayrıntı paneli, kese ve kapatma (X)
      box.innerHTML =
        `<button class="dlg-close" data-close="1" title="Kapat (Q)" aria-label="Kapat">✕</button>` +
        (d.tabs ? `<div class="shop-tabs">${d.tabs.map((t) => `<button class="shop-tab${t.id === d.tab ? ' on' : ''}" data-tab="${t.id}" title="${escHtml(t.text)}">${t.icon}<span>${escHtml(t.text)}</span></button>`).join('')}</div>` : '') +
        (d.npc.clerk ? '' : `<div class="shop-grid">` + // gişe: tek kart, ızgara yok (ayrıntı paneli yeter)
        d.options
          .map((o, i) => (d.tabs && o.tab !== d.tab ? '' : `${o.group ? `<div class="shop-sec">${escHtml(o.group)}</div>` : ''}<div class="shop-card${d.picked && i === d.sel ? ' sel' : ''}${o.disabled ? ' off' : ''}" data-i="${i}"><span class="sc-ic">${o.icon}</span><span class="sc-nm">${escHtml(o.text)}</span>${o.sub ? `<span class="sc-sub">${escHtml(o.sub)}</span>` : ''}${o.sub2 ? `<span class="sc-sub">${escHtml(o.sub2)}</span>` : ''}</div>`))
          .join('') +
        `</div>`) +
        (d.picked
          ? `<div class="shop-detail"><span class="sd-ic">${o.icon}</span><div class="sd-tx"><b>${escHtml(o.text)}</b>${o.info ? `<div class="sd-info">${o.info.map(([e, t]) => `<span class="sd-row"><i>${e}</i>${escHtml(t)}</span>`).join('')}</div>` : o.html ? o.html : `<span>${escHtml(o.detail)}</span>`}</div>${o.disabled ? '' : `<button class="dlg-buy" data-buy="1">${escHtml(o.cta || 'Satın al')}</button>`}</div>`
          : `<div class="shop-detail empty">Bir karta tıkla, ne işe yaradığını anlatayım.</div>`) +
        `<div class="shop-foot"><span class="purse">◆ ${have}</span>${this.game.biz.collectible > 0 && !d.npc.clerk ? `<span class="purse coupon">🎫 ${this.game.biz.tickets.collectibles().length}</span>` : ''}</div>`;
      return;
    }
    if (d.story) {
      box.innerHTML =
        d.options.map((o, i) => `<div class="dlg-opt story" data-i="${i}"><kbd>${i + 1}</kbd> ${escHtml(o.text)}</div>`).join('') +
        `<div class="dlg-hint"><span>Tıkla ya da 1–${d.options.length} · Q: ayrıl</span></div>`;
      return;
    }
    const keys = ['E', 'Q', '3', '4'];
    box.innerHTML = d.options.map((o, i) => `<div class="dlg-opt"><kbd>${keys[i]}</kbd> ${escHtml(o.text)}</div>`).join('');
  }

  /** Tezgâh: fare imleci görünür (Pointer Lock bırakılır), ürünler tıklanarak seçilir, düğmeyle alınır */
  _openShop(el) {
    el.classList.add('shop');
    if (!this.cursorMode) {
      this.cursorMode = true;
      // menü/sohbet, açıldığı mesafeden ~0.8 m uzaklaşınca kapanır (tezgâh en az 1.8 m, sohbet en az 2.5 m)
      const n = this.dialog.npc;
      this._shopFar = Math.max(this.dialog.story ? STORY_FAR : 1.8, (n.vendor || n.clerk ? this._vendorDist(n) : this._npcDist(n)) + 0.8);
      this.game.fps.exitLock();
    }
    el.onclick = (e) => {
      const d = this.dialog;
      if (!d?.catalog && !d?.story) return;
      e.stopPropagation();
      if (e.target.closest('[data-close]')) {
        this.game.sfx.ui({ kind: 'click' });
        this.closeDialog();
        return;
      }
      if (d.story) {
        const row = e.target.closest('[data-i]');
        if (row) {
          this.game.sfx.ui({ kind: 'click' });
          d.options[Number(row.dataset.i)]?.fn();
        }
        return;
      }
      const tabBtn = e.target.closest('[data-tab]');
      if (tabBtn) {
        this._vendorTab(tabBtn.dataset.tab);
        return;
      }
      if (e.target.closest('[data-buy]')) {
        if (d.picked) d.options[d.sel].fn(); // fn kartı yeniden açar
        return;
      }
      const row = e.target.closest('[data-i]');
      if (!row) return;
      this.game.sfx.ui({ kind: 'click' });
      this._pickShopCard(Number(row.dataset.i));
    };
  }

  /** Tezgâhta kart seç: ayrıntı paneli açılır, satıcı seçilen şeyi anlatır */
  _pickShopCard(i) {
    const d = this.dialog;
    const same = d.picked && d.sel === i;
    d.sel = i;
    d.picked = true;
    this._renderDlgOpts();
    const say = d.options[i]?.say;
    if (!say || same) return;
    d.line = say;
    this.game.sfx.voice({ pitch: d.npc.voicePitch || 1, syllables: Math.min(12, 3 + Math.round(say.length / 9)) });
    this._typeLine(say);
  }

  /** Tezgâh sekmesini değiştir: seçim sıfırlanır, ilk kart imleçte */
  _vendorTab(id) {
    const d = this.dialog;
    if (!d?.tabs || d.tab === id) return;
    d.tab = id;
    d.sel = Math.max(0, d.options.findIndex((o) => o.tab === id));
    d.picked = false;
    this.game.sfx.ui({ kind: 'click' });
    this._renderDlgOpts();
  }

  /** Görünen (geçerli sekmedeki) seçeneklerin indisleri */
  _visibleOptions() {
    const d = this.dialog;
    return d.options.map((o, i) => i).filter((i) => !d.tabs || d.options[i].tab === d.tab);
  }

  /** Oyuncunun yolcuya (koridordaki yatay) uzaklığı, m */
  _npcDist(n) {
    const p = this.game.fps.pos;
    return Math.hypot(p.u - (n.view.car.uCenter + n.holder.position.z), p.v - n.holder.position.x);
  }

  /** Oyuncunun büfe satıcısının servis camına uzaklığı (peron yerel koordinatı); peronda değilse 99 */
  _vendorDist(v) {
    return this.platform.vendorDist(v);
  }

  _closeShop(el) {
    if (!this.cursorMode) return;
    this.cursorMode = false;
    if (el) {
      el.classList.remove('shop');
      el.onclick = null;
    }
    const g = this.game;
    if (g.state.state === 'playing') g.fps.requestLock(g.renderer.domElement); // bakış kontrolü geri gelir
  }

  closeDialog() {
    clearInterval(this._typeTimer);
    this.dialog = null;
    const el = document.getElementById('dialog');
    this._closeShop(el);
    if (!el || el.classList.contains('hidden')) return;
    el.classList.add('out');
    clearTimeout(this._dlgHide);
    this._dlgHide = setTimeout(() => {
      el.classList.add('hidden');
      el.classList.remove('out');
    }, 200);
  }

  /** Diyalog açıkken E/Q seçim yapar. true dönerse tuş tüketildi. */
  _dialogKey(i) {
    const d = this.dialog;
    if (!d || !d.options.length) return false;
    if (d.catalog) {
      if (i === 1) {
        this.closeDialog(); // Q: tezgâhtan ayrıl
        return true;
      }
      if (d.picked) d.options[d.sel].fn(); // E: seçili (özelliği görülmüş) ürünü al (fn kartı yeniler)
      return true;
    }
    const o = d.options[i];
    if (!o) return false;
    if (d.story) {
      o.fn(); // hikâye: kart bir sonraki düğümle yenilenir (imleç kapanıp açılmaz)
      return true;
    }
    this.closeDialog();
    o.fn();
    return true;
  }

  /** Rakam tuşları doğrudan seçer; tezgâhta ↑/↓ seçimi gezdirir, Enter onaylar */
  _dialogExtraKey(e) {
    const d = this.dialog;
    if (!d || !d.options.length || e.repeat) return;
    if (/^Digit[1-9]$/.test(e.code)) {
      const i = d.catalog ? this._visibleOptions()[Number(e.code.slice(5)) - 1] : Number(e.code.slice(5)) - 1;
      if (i == null || !d.options[i]) return;
      if (d.catalog) {
        this._pickShopCard(i); // rakam: önce seçer ve anlatır; alma düğmeyle/E ile
      } else this._dialogKey(i);
    } else if (d.catalog && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) {
      const vis = this._visibleOptions();
      const n = vis.length;
      const pos = Math.max(0, vis.indexOf(d.sel));
      this.game.sfx.ui({ kind: 'click' });
      this._pickShopCard(vis[(pos + (e.code === 'ArrowDown' ? 1 : n - 1)) % n]);
    } else if (d.catalog && d.tabs && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
      const k = d.tabs.findIndex((t) => t.id === d.tab);
      this._vendorTab(d.tabs[(k + (e.code === 'ArrowRight' ? 1 : d.tabs.length - 1)) % d.tabs.length].id);
    } else if (e.code === 'Enter' && !d.story) this._dialogKey(0);
  }

  /** Elimdeki şey bu yolcunun isteğini şimdi karşılıyor mu? */
  _canDeliver(n) {
    const h = this.held?.type;
    if (!h && this.spareTickets > 0 && !n.ghost && !n.leaving && (n.ticketPending || n.request === 'ticket')) return true; // yedek rulo
    if (!h || n.ghost || n.leaving) return false;
    if (h === 'blanket') return true; // battaniye herkese verilebilir
    if (h === 'snackTea' || h === 'snackSandwich') return n.snack?.kind === (h === 'snackTea' ? 'tea' : 'sandwich');
    if (h === 'mask') return !n.masked;
    const t = n.task;
    if (n.ticketPending || n.request === 'ticket') return h === 'ticketPad';
    if (n.request === 'bag') return h === 'suitcase' && this.held.data.owner === n;
    if (n.request === 'lost') return h === 'lostItem' && this.held.data.owner === n;
    if (n.request === 'sick') return h === 'blanket' || (!!t?.data.accepted && (h === 'medkit' || this.spareMedkit > 0));
    if (n.request === 'meal') return h === 'dish' && this.held.data.task === t;
    return h === 'tea' || h === 'blanket';
  }

  /** Uyandırılan yolcunun kızgınlığı: memnuniyet düşer (üst üste uyandırınca daha çok), sinirli satır; isteği varsa normal akış sürer */
  _wokenGrumpy(n) {
    const now = this.game.runTime || 0;
    n.wakeCount = now - (n.wakeAt ?? -999) < 90 ? (n.wakeCount || 0) + 1 : 1;
    n.wakeAt = now;
    (n.story ??= newStoryState()).flags.woken = true;
    n.happy = Math.max(0, (n.happy ?? 1) - 0.15 * n.wakeCount);
    if (n.wakeCount >= 3) n.angry = true; // sık uyandırılan gerçekten kızar (inerken şikâyet eder)
    this.moodBubble(n, '😠', 6);
    this.game.sfx.voice({ pitch: (n.voicePitch || 1) * 0.85, syllables: 4 });
    if (n.request || this.held?.type === 'tea' || (n.snack && (this.held?.type === 'snackTea' || this.held?.type === 'snackSandwich'))) {
      this._talkTo(n); // görev kabul ve çay ikramı akışı bozulmaz
      return;
    }
    this.openDialog(n, pick(['…Efendim?! Daha yeni uyumuştum!', 'Ne var kaptan, rüyamdaydım!', 'Tam güzel bir rüya görüyordum, neden uyandırdınız?', n.wakeCount >= 2 ? 'Yine mi?! Bir uyutmadınız!' : 'Hıh! Uyku da yasak mı bu trende?']));
  }

  /** Yolcu ile konuşma: görev durumuna göre repliği seç */
  _talkTo(n) {
    const t = n.task;
    const h = this.held?.type;
    const where = (car) => this._carLabel(car).toLowerCase();
    // --- çay ikramı (görevi olsun olmasın)
    if (h === 'tea') {
      const wasAngry = !!n.angry;
      this._spendCare();
      n.angry = false;
      n.happy = Math.min(1.2, (n.happy ?? 1) + 0.4 * fxMul(this.game.biz.fx, 'care'));
      (n.story ??= newStoryState()).flags.tea = true; // hikâye koşulu: çay ikram edildi
      this.moodBubble(n, '☕', 5);
      this.game.sfx.chime();
      this.openDialog(n, wasAngry ? 'Hıh… peki, bu çay iyi geldi. Kızgınlığım geçti kaptan.' : pick(['Ooo, ne incelik! Teşekkürler.', 'Tam da canım çay çekmişti, sağ olun!']), []);
      this.journalNote('☕', `${n.name} çay ikramına sevindi`, false);
      return undefined;
    }
    // --- büfe: atıştırmalık isteği (çay / sandviç) satılır
    if ((h === 'snackTea' || h === 'snackSandwich') && n.snack) {
      const kind = h === 'snackTea' ? 'tea' : 'sandwich';
      if (n.snack.kind === kind) return this._serveSnack(n, kind);
    }
    // --- battaniye: hasta yolcuyu hızla iyileştirir, diğerlerinin morali yükselir
    if (h === 'blanket') {
      this._spendCare();
      this.game.sfx.chime();
      (n.story ??= newStoryState()).flags.blanket = true;
      if (n.request === 'sick') {
        if (!n.task?.data.accepted) this._acceptTask(n, {}, 'sick');
        this.openDialog(n, pick(['Ohh… ne sıcacık, hemen kendime geldim. Sağ olun!', 'Battaniye çok iyi geldi, başım dönmüyor artık.']));
        this.moodBubble(n, '🧣', 5);
        return this._resolveRequest(n, 250, `${n.name} battaniyeyle iyileşti`);
      }
      n.angry = false;
      n.happy = Math.min(1.2, (n.happy ?? 1) + 0.35 * fxMul(this.game.biz.fx, 'care'));
      this.moodBubble(n, '🧣', 5);
      this.openDialog(n, pick(['Ne düşünceli! Tam üşüyordum, teşekkürler.', 'Oh, sıcacık… Sağ olun kaptan.']));
      this.journalNote('🧣', `${n.name} battaniye ikramına sevindi`, false);
      return undefined;
    }
    const pad = h === 'ticketPad' || (!h && this.spareTickets > 0); // yedek rulo kabine dönmeden bilet kestirir
    // --- bilet turu: yeni binen yolcu
    if (n.ticketPending) {
      if (pad) {
        this._punchTourTicket(n); // tek tık: bilet kesilir, yolcu teşekkür eder
        return undefined;
      }
      return this.openDialog(n, 'Biletim hazır kaptan, adisyon kağıdınızla gelin.');
    }
    // --- teslimler
    if (n.request === 'ticket' && pad) {
      this._usePad();
      n.ticketChecked = true;
      this._issueTicket(n);
      this._handOverTicket(n);
      this.game.sfx.ticketPunch?.();
      this.openDialog(n, pick(['Sağ olun kaptan, iyi yolculuklar!', 'Teşekkürler, rüyalarınız güzel olsun.']), []);
      this._resolveRequest(n, 200, 'Bilet kesildi');
      return undefined;
    }
    if (n.request === 'meal' && t?.data.accepted && h === 'dish') {
      if (this.held.data.task !== t) {
        this.openDialog(n, 'Bu benim siparişim değil ki…');
        return undefined;
      }
      return this._serveMeal(n);
    }
    if (n.request === 'bag' && h === 'suitcase' && this.held.data.owner === n) {
      this._removeSuitcase(this.held.data);
      this.setHeld(null);
      this.openDialog(n, pick(['Bavulum! Çok sağ olun kaptan.', 'İşte bu! İçinde rüya defterim vardı, teşekkürler.']), []);
      return this._resolveRequest(n, 350, 'Bavul teslim edildi');
    }
    if (n.request === 'lost' && h === 'lostItem' && this.held.data.owner === n) {
      const kind = this.held.data.kind;
      this._removeLostItem(this.held.data);
      this.openDialog(n, pick(['Yaşasın! Çok sağ olun!', 'Aaa, buldunuz mu? Size minnettarım kaptan!', 'Bir tanesiniz, teşekkür ederim!']), []);
      return this._resolveRequest(n, 350, 'Kayıp eşya sahibine döndü');
    }
    if (n.request === 'sick' && t?.data.accepted && (h === 'medkit' || this.spareMedkit > 0)) {
      if (h !== 'medkit') this.spareMedkit--; // duraktan alınan yedek ilk yardım malzemesi (çanta elde kalır, standına geri asılır)
      this.openDialog(n, pick(['Ohh… çok daha iyiyim, sağ olun.', 'Baş dönmem geçti, ellerinize sağlık kaptan.']), []);
      return this._resolveRequest(n, 300, `${n.name} iyileşti`);
    }
    // --- kabul edilmiş görev: hatırlatma
    if (t?.data.accepted) {
      if (n.request === 'bag') {
        const suit = t.data.suit;
        if (suit && !suit.carried) this._highlightSuit(suit);
        return this.openDialog(n, suit ? `Bavulum ${where(suit.rack.v.car)}, ${suit.rack.r.x < 0 ? 'sol' : 'sağ'} rafta olmalı.` : 'Bavulumu hâlâ bulamadım…');
      }
      if (n.request === 'lost') return this.openDialog(n, `${t.data.item.kind.mine.toLowerCase()} ${where(t.data.item.view.car)} tarafında düşürmüş olabilirim, parlayan bir şey görürseniz…`);
      if (n.request === 'sick') return this.openDialog(n, 'İlk yardım çantası kabindeymiş, sol duvarda…');
      if (n.request === 'windowReq') return this.openDialog(n, 'Şu yanımdaki pencereyi açabilirseniz…');
      if (n.request === 'meal') return this.openDialog(n, `${recipeById(t.data.recipeId).name} siparişi vermiştim kaptan, sabırla bekliyorum.`);
      if (n.request === 'ticket') return this.openDialog(n, 'Biletim hazır, adisyon kağıdınızı bekliyorum kaptan.');
      return;
    }
    // --- görevi yoksa kısa sohbet
    if (!n.request && n.snack) return this.openDialog(n, n.snack.kind === 'tea' ? 'Bir çay içsem fena olmazdı kaptan…' : 'Karnım acıktı, bir sandviç olsa…');
    if (!n.request) return n.angry || n.sleeping ? this.openDialog(n, this._smallTalk(n)) : this._openStory(n);
    // --- ilk konuşma: istek ve cevap seçenekleri
    const accept = (text, fn) => ({ text, fn });
    const later = accept('Şimdi işim var, sonra bakarım', () => {
      this.openDialog(n, pick(['Peki… unutmayın ama.', 'Tamam, beklerim.']), []);
      this.tasks = this.tasks.filter((x) => x !== n.task);
      if (n.task?.data.suit) this._removeSuitcase(n.task.data.suit);
      n.request = null;
      n.task = null;
      n.bubble.visible = false;
      n.askIn = 60 + Math.random() * 30;
      if (n.reqType === 'bag') n.bagAsked = false;
      if (n.reqType === 'meal') n.mealAsked = false;
    });
    n.reqType = n.request;
    const chat = { text: 'Sohbet et 💬', fn: () => this._openStory(n) }; // istek beklerken de tanışılabilir
    switch (n.request) {
      case 'ticket':
        // adisyon kağıdı olmadan bilet kesilemez
        return this.openDialog(n, pick(['Kaptan, biletimi kesecek misiniz?', 'Biletim hazır kaptan, buyurun.']), [
          accept('Adisyon kağıdını getiriyorum', () => {
            this._acceptTask(n, {}, 'ticket');
            this.openDialog(n, 'Tamam, burada bekliyorum.', []);
          }),
          later,
          chat,
        ]);
      case 'bag': {
        return this.openDialog(n, 'Bavulumu bindirirken başka bir rafa koymuşlar, getirebilir misiniz?', [
          accept('Hemen hallediyorum', () => {
            const suit = n.task?.data.suit || this._spawnSuitcase(this._freeRack(n.view), n);
            if (!suit) return this._resolveRequest(n, 0, 'Raflar dolu');
            const rack = suit.rack;
            this._acceptTask(n, { suit }, 'bag');
            this._highlightSuit(suit);
            this.openDialog(n, `Sağ olun! ${where(rack.v.car)}, ${rack.r.x < 0 ? 'sol' : 'sağ'} rafta olmalı.`, []);
          }),
          later,
          chat,
        ]);
      }
      case 'lost': {
        const kind = pick(LOST_ITEMS);
        const probable = this._lostSpotView(n);
        return this.openDialog(n, `Bakar mısınız kaptan? ${kind.mine} düşürdüm, galiba ${where(probable.car)}${where(probable.car).endsWith("vagonu") ? "nda" : "da"} kaldı.`, [
          accept('Hemen hallediyorum', () => {
            const it = this._spawnLostItem(n, probable, kind);
            this._acceptTask(n, { item: it }, 'lost');
            this.openDialog(n, 'Çok naziksiniz, burada bekliyorum!', []);
          }),
          later,
          chat,
        ]);
      }
      case 'sick':
        if (this.spareMedkit > 0)
          return this.openDialog(n, 'Kaptan… başım dönüyor, midem bulanıyor. Yardım edebilir misiniz?', [
            accept('Yanımda ilk yardım malzemesi var', () => {
              this.spareMedkit--;
              this._acceptTask(n, {}, 'sick');
              this.openDialog(n, 'Ohh… çok daha iyiyim, sağ olun.', []);
              this._resolveRequest(n, 300, `${n.name} iyileşti`);
            }),
            later,
          ]);
        return this.openDialog(n, 'Kaptan… başım dönüyor, midem bulanıyor. Yardım edebilir misiniz?', [
          accept('İlk yardım çantasını getiriyorum', () => {
            this._acceptTask(n, {}, 'sick');
            this.openDialog(n, 'Ah, teşekkürler… acele edin lütfen.', []);
          }),
          later,
        ]);
      case 'meal':
        return this.openDialog(n, 'Kaptan, yemekli vagonda bir şeyler var mı? Karnım zil çalıyor.', [
          accept('Buyurun, masanız hazır', () => this._acceptMeal(n)),
          { text: 'Şu an olmaz', fn: later.fn },
          chat,
        ]);
      case 'windowReq':
        return this.openDialog(n, 'Burası çok havasız, şu pencereyi açabilir misiniz?', [
          accept('Tabii, hemen açıyorum', () => {
            this._acceptTask(n, {}, 'windowReq');
            this.openDialog(n, 'Ne kadar naziksiniz.', []);
          }),
          later,
          chat,
        ]);
      default:
        return undefined;
    }
  }

  // ---------------------------------------------------------------------- yolcu hikâyeleri
  /** Koşulların bağlamı: biyom, eldeki eşya, memnuniyet, yolcunun yanındaki pencere açık mı */
  _storyCtx(n) {
    const open = (n.view?.panes || []).some((p) => p.side === n.seat?.side && p.open && !p.broken && Math.abs(p.z - n.seat.z) < 1.8);
    return { biome: this.game.world?.currentId, held: this.held?.type, happy: n.happy ?? 1, windowOpen: open };
  }

  /** Hikâye sohbeti: reddetme süresi, selamlaşma ya da kaldığı düğümden devam */
  _openStory(n) {
    const story = storyFor(n.lookId, n.name);
    if (!story) return this.openDialog(n, this._smallTalk(n));
    n.story ??= newStoryState();
    if (n.story.cooldown > 0) {
      n.figure.userData.setFace?.('angry', 4);
      return this.openDialog(n, refusalLine(story), [], { face: 'angry' });
    }
    const view = storyBegin(story, n.story, this._storyCtx(n));
    if (view.greeting) {
      const line = n.destName && Math.random() < 0.3 ? this._smallTalk(n) : view.say;
      n.figure.userData.setFace?.('happy', 4);
      return this.openDialog(n, line, [], { face: 'happy' });
    }
    this._applyStoryOutcome(n, view.outcome);
    return this._storyShow(n, story, view);
  }

  _storyShow(n, story, view) {
    const opts = view.options.map((o) => ({ text: o.text, fn: () => this._storyChoose(n, story, view.id, o.i) }));
    n.figure.userData.setFace?.(view.face, 10);
    return this.openDialog(n, view.say, opts, { story: true, face: view.face, secs: opts.length ? null : 5.5 });
  }

  _storyChoose(n, story, nodeId, i) {
    if (!this.npcs.includes(n)) return;
    const r = storyChoose(story, n.story, nodeId, i, this._storyCtx(n));
    if (!r) return;
    this._applyStoryOutcome(n, r.outcome);
    if (r.view) this._storyShow(n, story, r.view);
    else this.closeDialog();
  }

  /** Motorun sonucunu oyuna işle: memnuniyet, prizma bahşiş, puan, defter notu */
  _applyStoryOutcome(n, o) {
    if (!o) return;
    const g = this.game;
    if (o.happy) {
      n.happy = Math.max(0, Math.min(1.2, (n.happy ?? 1) + o.happy));
      if (o.happy > 0) n.angry = false;
    }
    if (o.prisms) {
      g.earnPrisms(o.prisms, 'tips');
      this.popup(`+${o.prisms} prizma bahşiş`, 'gold');
      g.sfx.chime();
    }
    if (o.score) g.scoring.add(o.score);
    if (o.note) this.journalNote(o.icon || '💬', o.note, o.happy > 0);
  }

  /** Görevsiz yolcunun repliği: kızgınlık, ineceği durak ya da yolculuk sohbeti */
  _smallTalk(n) {
    if (n.angry) return pick(['Durağımı kaçırdınız kaptan! Şimdi geri dönmem gerekecek.', 'Hâlâ kızgınım, durağımı nasıl kaçırırsınız?']);
    if (n.sleeping) return 'Hı? Ah, kaptan… uyuyakalmışım.';
    if (n.destName) return pick([`Ben ${n.destName} Durağı'nda ineceğim.`, `${n.destName} Durağı'na gidiyorum, orada beni bekleyen var.`, `${n.destName} Durağı'na daha çok var mı kaptan?`]);
    return pick(['Ne güzel bir yolculuk!', 'Bu trende rüyalar hep daha renkli.', 'Kaptan, bu manzaraya doyamıyorum.']);
  }

  /** Görev kabul edildi: asıl süre başlar, baloncuk görev simgesine döner */
  _acceptTask(n, extra, type) {
    const t = n.task;
    Object.assign(t.data, extra, { accepted: true });
    t.duration = t.left = (ACCEPT_TIME[type] || 90) * (n.angry && type !== 'meal' ? 0.7 : 1); // kızgın yolcu daha sabırsız (yemek siparişi hariç: uzun sabır)
    n.bubble.material.map = this._bubble(REQ_ICON[type] || '❗');
    n.bubble.material.needsUpdate = true;
    this.game.sfx.ui({ kind: 'click' });
  }

  /** Yolcunun yanındaki kapalı, sağlam pencere */
  _windowFor(npc) {
    let best = null;
    let bd = Infinity;
    for (const p of npc.view.panes) {
      if (p.side !== npc.seat.side || p.open || p.broken || p.boarded) continue;
      const d = Math.abs(p.z - npc.seat.z);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return bd < 2 ? best : null;
  }

  /** Kayıp eşyanın düşeceği vagon: mümkünse yolcunun vagonu dışında bir yolcu vagonu */
  _lostSpotView(npc) {
    const views = this.interior.allViews.filter((v) => v.seats?.length && v !== npc.view);
    return views.length ? pick(views) : npc.view;
  }

  /** Kayıp eşya: verilen vagonda, bir koltuğun dibinde */
  _spawnLostItem(npc, view = this._lostSpotView(npc), kind = pick(LOST_ITEMS), seatIdx = null) {
    const spots = (view.seats || []).filter((s) => s !== npc.seat).map((s) => ({ s, v: view }));
    const fixed = seatIdx != null && view.seats?.[seatIdx] && view.seats[seatIdx] !== npc.seat ? { s: view.seats[seatIdx], v: view } : null;
    const { s, v } = fixed || pick(spots);
    const obj = buildLostItemModel(kind.id);
    obj.add(lostItemHitbox());
    // koltuğun koridora bakan kenarında, yerde
    const edge = Math.abs(s.x) - 0.48;
    obj.position.set(Math.sign(s.x) * edge, F, s.z);
    obj.rotation.y = Math.random() * 3;
    const glow = kit.halo(0xffe48a, 0.7, 0.5);
    glow.position.y = 0.12;
    obj.add(glow);
    v.group.add(obj);
    const item = { obj, view: v, seat: s, owner: npc, kind, name: kind.label, carried: false, glow };
    obj.userData.interact = { kind: 'lostItem', item };
    this.lostItems.push(item);
    return item;
  }

  _removeLostItem(item) {
    if (!item) return;
    item.view.group.remove(item.obj);
    this.lostItems = this.lostItems.filter((x) => x !== item);
    if (this.held?.type === 'lostItem' && this.held.data === item) this.setHeld(null);
  }

  // ====================================================================== kaçak yolcu
  _spawnStowaway() {
    const cars = this.interior.layout.passengerCars;
    if (!cars.length) return false;
    const st = { flees: Math.random() < 0.5 ? 1 : 2, obj: null, view: null };
    this.stowaway = st;
    this._placeStowaway(st, null);
    st.task = this.addTask('stowaway', { stowaway: st }, 75);
    this._pacedStarted();
    this.popup(`Biletsiz bir gölge görüldü: ${this._carLabel(st.view.car)}`, 'warn');
    return true;
  }

  /** Kaçak yolcuyu bir yolcu vagonunun koridoruna koy (kaçarken başka vagona) */
  _placeStowaway(st, avoidView) {
    if (st.obj) st.view.group.remove(st.obj);
    const views = this.interior.layout.passengerCars.map((c) => this.interior.viewOf(c));
    const pool = views.length > 1 && avoidView ? views.filter((v) => v !== avoidView) : views;
    const v = pool[Math.floor(Math.random() * pool.length)];
    if (!st.obj) {
      const { obj } = buildPassengerFigure('normal');
      obj.traverse((o) => {
        if (o.isMesh) {
          o.material = new THREE.MeshBasicMaterial({ color: 0x15121c, transparent: true, opacity: 0.85 });
        }
      });
      const g = new THREE.Group();
      obj.position.y = -0.38;
      g.add(obj);
      const eyes = kit.glowMesh([part(PRIM.sphere, 0xffe48a, { p: [-0.07, 1.42, -0.2], s: 0.05 }), part(PRIM.sphere, 0xffe48a, { p: [0.07, 1.42, -0.2], s: 0.05 })], 2);
      g.add(eyes);
      const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._bubble('👤'), transparent: true }));
      bubble.scale.set(0.45, 0.45, 1);
      bubble.position.y = 1.95;
      g.add(bubble);
      g.userData.interact = { kind: 'stowaway', st };
      st.obj = g;
    }
    const len = v.car.len;
    st.obj.position.set(0, F, (Math.random() - 0.5) * (len - 3));
    st.obj.rotation.y = Math.random() < 0.5 ? 0 : Math.PI;
    st.view = v;
    v.group.add(st.obj);
  }

  _removeStowaway() {
    const st = this.stowaway;
    if (!st) return;
    if (st.obj) st.view.group.remove(st.obj);
    this.stowaway = null;
    this.stowawayIn = (180 + Math.random() * 90) * PACE_SLOW; // eski: 180–270
  }

  _freeRack(exceptView = null) {
    const racks = [];
    for (const v of this.interior.allViews) if (v !== exceptView) for (const r of v.racks || []) if (!r.used) racks.push({ r, v });
    if (!racks.length) for (const v of this.interior.allViews) for (const r of v.racks || []) if (!r.used) racks.push({ r, v });
    return racks.length ? racks[Math.floor(Math.random() * racks.length)] : null;
  }

  _spawnSuitcase(rack, npc, fixed = null) {
    if (!rack) return null;
    rack.r.used = true;
    const kind = LUGGAGE_KINDS.includes(fixed?.kind) ? fixed.kind : pick(LUGGAGE_KINDS);
    const color = fixed?.kind === kind && fixed?.color != null ? fixed.color : pick(LUGGAGE_COLORS[kind]);
    const obj = buildLuggageModel(kind, color);
    obj.rotation.y = Math.PI / 2 + (Math.random() - 0.5) * 0.3; // raf boyunca yatık
    obj.position.set(rack.r.x, rack.r.y, rack.r.z + (Math.random() - 0.5) * 0.6);
    rack.v.group.add(obj);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._bubble('🧳'), transparent: true }));
    tag.scale.set(0.3, 0.3, 1);
    tag.position.y = 0.6;
    obj.add(tag);
    // Vurgulama: duvarların arkasından da görünen parlak hale ve büyük etiket (yolcu sorulunca açılır)
    const beacon = new THREE.Group();
    const halo = kit.halo(0xffd36b, 1.6, 0.9);
    halo.material = halo.material.clone();
    halo.material.depthTest = false;
    halo.renderOrder = 20;
    halo.position.y = 0.15;
    const pin = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._bubble('🧳'), transparent: true, depthTest: false }));
    pin.renderOrder = 21;
    pin.scale.set(0.55, 0.55, 1);
    pin.position.y = 0.85;
    const frame = kit.glowMesh([
      ...[[-0.27, 0], [0.27, 0]].map(([x]) => part(PRIM.box, 0xffd36b, { p: [x, 0.15, 0], s: [0.03, 0.34, 0.36] })),
      ...[[0, -0.01], [0, 0.31]].map(([, y]) => part(PRIM.box, 0xffd36b, { p: [0, y, 0], s: [0.56, 0.03, 0.36] })),
    ], 2.6);
    beacon.add(halo, pin, frame);
    beacon.visible = false;
    obj.add(beacon);
    const suit = { obj, rack, owner: npc, carried: false, tag, beacon, halo, highlight: 0, kind, color };
    obj.userData.interact = { kind: 'suitcase', suit };
    this.suitcases.push(suit);
    return suit;
  }

  /** Yolcunun bavulunu parlat (duvar arkasından da görünür) */
  _highlightSuit(suit, secs = 25) {
    for (const o of this.suitcases) if (o !== suit) this._setSuitHighlight(o, 0);
    this._setSuitHighlight(suit, secs);
    this.game.sfx.sparkle();
  }

  _setSuitHighlight(suit, secs) {
    suit.highlight = secs;
    suit.beacon.visible = secs > 0;
    suit.tag.visible = secs <= 0;
  }

  _removeSuitcase(suit) {
    if (!suit) return;
    if (this.held?.type === 'suitcase' && this.held.data === suit) this.setHeld(null);
    suit.rack.v.group.remove(suit.obj);
    suit.rack.r.used = false;
    this.suitcases = this.suitcases.filter((s) => s !== suit);
  }

  // ====================================================================== tehlikeler
  // ====================================================================== yemekli vagon
  _diningView() {
    return this.interior.viewOf(this.interior.layout.carOfType('dining'));
  }

  /** Hiç yolcusu olmayan masa */
  _freeTable() {
    const v = this._diningView();
    return v?.tables?.find((t) => !t.seats.some((s) => s.npc || s.player)) || null; // oyuncunun oturduğu masa sipariş için kullanılmaz
  }

  /** Henüz pişirilmeye başlanmamış en eski sipariş */
  _pendingOrder() {
    return this.tasks.find((t) => t.type === 'meal' && t.data.accepted && t.data.status === 'ordered') || null;
  }

  /** Yemekli vagonun mutfak nesneleri (yoksa null) */
  _kitchen() {
    return this._diningView()?.kitchen || null;
  }

  /** Not ve ✓ ipuçlarının dayandığı sipariş: ocakta pişen, yoksa en eski bekleyen */
  _noteOrder() {
    const t = this.stoveOrder;
    if (t && !t.done && this.stove.busy) return t;
    return this._pendingOrder();
  }

  /** Kanatları menteşe etrafında aç/kapat (kısa tween); ikinci kanat sesi çiftlemez */
  _setDoors(leaves, open, instant = false) {
    leaves.forEach((l, i) => {
      const d = l.userData.dir;
      this.interior._setPose(l, open ? 1 : 0, (a) => {
        l.rotation.y = d * a * DOOR_OPEN;
      }, { instant, dur: 0.3, silent: i > 0 });
    });
  }

  _toggleDoors(part) {
    const k = this._kitchen();
    if (!k) return;
    const c = k[part];
    c.open = !c.open;
    this._setDoors(c.leaves, c.open);
    // kapanırken içindekiler kanatlar kapanana dek görünür kalır
    clearTimeout(c._closeT);
    c.closing = !c.open;
    if (c.closing) {
      c._closeT = setTimeout(() => {
        c.closing = false;
        this._syncKitchen();
      }, 330);
    }
    this._syncKitchen();
  }

  /** Tava (dolapta / ocakta / elde), kapak içleri ve raf malzemelerinin görünürlüğü */
  _syncKitchen() {
    const k = this._kitchen();
    if (!k) return;
    const s = this.stove;
    const cabShow = k.cab.open || k.cab.closing;
    const pantryShow = k.pantry.open || k.pantry.closing;
    k.cab.pan.visible = cabShow && !s.panOnStove && this.held?.type !== 'pan';
    k.cab.inner.visible = cabShow;
    k.pan.visible = s.panOnStove;
    k.pantry.inner.visible = pantryShow;
    for (const it of k.pantry.items) it.obj.visible = pantryShow && !k.pantry.taken.has(it.id);
  }

  /** Eldeki malzeme modelini raftakiyle aynı yap */
  _setHandIngredient(data) {
    const ing = ingredientById(data?.id);
    if (!ing) return;
    const w = this.itemModels.ingredient;
    while (w.children.length) w.remove(w.children[0]);
    const m = buildIngredientModel(ing);
    m.scale.setScalar(1.35);
    m.position.set(-0.03, -0.14, -0.06);
    m.rotation.set(0.12, -0.3, 0);
    w.add(m);
  }

  _takeIngredient(id) {
    const k = this._kitchen();
    if (this.held) {
      return;
    }
    if (!k || !ingredientById(id)) return;
    k.pantry.taken.set(id, RESPAWN);
    this.setHeld('ingredient', { id });
    this.game.sfx.ui({ kind: 'click' });
  }

  _takePan() {
    if (this.held) {
      return;
    }
    this.setHeld('pan');
    this.game.sfx.ui({ kind: 'click' });
  }

  /** Tavadaki yarım kalmış sipariş sıfırlanır: sipariş yeniden bekler, ocak boş tava ile kalır */
  _resetPanOrder() {
    const t = this.stoveOrder;
    if (t && !t.done) t.data.status = 'ordered';
    this.stoveOrder = null;
  }

  _useStove() {
    const s = this.stove;
    const h = this.held?.type;
    const g = this.game;
    if (h === 'pan') {
      if (s.panOnStove) {
        return;
      }
      s.placePan();
      this.setHeld(null);
      g.sfx.ui({ kind: 'click' });
      return;
    }
    if (h === 'ingredient') {
      if (!s.panOnStove) {
        return;
      }
      const t = this._noteOrder();
      if (!t) {
        this.popup('Bekleyen sipariş yok', 'hint');
        return;
      }
      const id = this.held.data.id;
      const starting = !s.busy;
      if (starting && g.biz.balance < dishCost(t.data.recipeId)) {
        this.popup(`Malzeme ${dishCost(t.data.recipeId)} ◆ — bakiye yetmiyor`, 'warn');
        g.sfx.invalid();
        return;
      }
      if (!s.busy) {
        s.begin(t.data.recipeId);
        this.stoveOrder = t;
        t.data.status = 'cooking';
      }
      const res = s.add(id);
      if (res === 'dup') {
        return;
      }
      if (res === 'cooking') {
        return;
      }
      this.setHeld(null);
      if (res === 'wrong') {
        // tava boşalır, sipariş baştan beklemeye döner
        this._resetPanOrder();
        this.popup('Yanlış malzeme! Tava boşaldı — baştan başla', 'warn');
        g.sfx.invalid();
        return;
      }
      if (starting) g.chargeExpense(dishCost(t.data.recipeId), 'supplies', { popup: true }); // malzeme maliyeti pişirmeye başlarken düşer
      g.sfx.ui({ kind: 'click' });
      if (s.ready) this.popup(heatFrom(this.pressure / BOILER.max) > 0 ? `${s.recipe.name} pişmeye başladı` : 'Ocak soğuk — kazanı besle!', 'hint');
      return;
    }
    if (h) {
      return;
    }
    if (!s.panOnStove) {
      this.popup('Ocakta tava yok — ocak altındaki dolaptan al', 'hint');
      return;
    }
    if (!s.busy) {
      return;
    }
    if (!s.ready) {
      this.popup(`Eksik malzeme: ${s.missing.map((i) => ingredientById(i)?.name || i).join(', ')}`, 'hint');
      return;
    }
    const task = this.stoveOrder;
    const out = s.take(); // tava ocakta boş kalır
    this.stoveOrder = null;
    if (task && !task.done) task.data.status = 'carrying';
    this.setHeld('dish', { task, recipeId: out.recipeId, grade: out.grade, biome: !!task?.data.biome });
    g.sfx.plateClink?.();
  }

  /** Sağ tık, mutfak hedefleri: tavayı al / boşalt, tavayı dolaba, malzemeyi rafına geri koy */
  _secondaryKitchen(kind) {
    const h = this.held?.type;
    const k = this._kitchen();
    const g = this.game;
    const s = this.stove;
    if (!k) return;
    if (kind === 'stove') {
      if (h || !s.panOnStove || s.ready) return; // pişme başladıktan sonra yok sayılır
      if (s.busy) {
        s.emptyPan();
        this._resetPanOrder();
        g.sfx.ui({ kind: 'back' });
      } else if (s.removePan()) {
        this.setHeld('pan');
        g.sfx.ui({ kind: 'click' });
      }
      return;
    }
    if (kind === 'stoveCabinet' || kind === 'pan') {
      if (h !== 'pan') return;
      if (!k.cab.open) {
        return;
      }
      this.setHeld(null); // tava dolaba döner
      g.sfx.ui({ kind: 'back' });
      return;
    }
    if (h !== 'ingredient') return;
    if (!k.pantry.open) {
      return;
    }
    k.pantry.taken.delete(this.held.data.id); // rafına hemen geri döner
    this.setHeld(null);
    g.sfx.ui({ kind: 'back' });
  }

  /** Tarif notunu ekranda büyük göster / kapat */
  _showNoteCard() {
    const k = this._kitchen();
    if (!k) return;
    this._updateNote(k);
    this.noteCard = true;
    this.game.bus.emit('recipe:card', { src: k.note.canvas.toDataURL('image/png') });
  }

  /** Büyütülmüş notu kapat (herhangi bir tık ya da nottan uzaklaşınca) */
  _closeNoteCard() {
    if (!this.noteCard) return false;
    this.noteCard = false;
    this.game.bus.emit('recipe:cardClose');
    return true;
  }

  /** Not içeriği değişmişse (sipariş / tavadaki malzeme) yeniden çiz */
  _updateNote(k) {
    const t = this._noteOrder();
    const s = this.stove;
    const added = t && s.busy && this.stoveOrder === t ? s.added : [];
    const key = t ? `${t.id}|${t.data.recipeId}|${added.join(',')}` : 'none';
    if (key === this._noteKey) return;
    this._noteKey = key;
    const { canvas, tex } = k.note;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = '#f3e8c8';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#d6c28e';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, W - 6, H - 6);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    if (!t) {
      ctx.fillStyle = '#8a7a5a';
      ctx.font = 'bold 30px Nunito, sans-serif';
      ctx.fillText('Sipariş yok', W / 2, H / 2);
    } else {
      const rec = recipeById(t.data.recipeId);
      const title = `Masa ${(t.data.table?.index ?? 0) + 1} — ${rec.name}`;
      let size = 26;
      ctx.font = `bold ${size}px Nunito, sans-serif`;
      while (size > 12 && ctx.measureText(title).width > W - 36) {
        size--;
        ctx.font = `bold ${size}px Nunito, sans-serif`;
      }
      ctx.fillStyle = '#3a2a14';
      ctx.fillText(title, W / 2, 52);
      ctx.strokeStyle = '#b89a5a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(24, 82);
      ctx.lineTo(W - 24, 82);
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.font = 'bold 26px Nunito, sans-serif';
      ctx.fillStyle = '#5a4424';
      ctx.fillText(`Kap: ${VESSEL}`, 30, 116);
      rec.ingredients.forEach((id, i) => {
        const y = 170 + i * 56;
        const done = added.includes(id);
        ctx.strokeStyle = '#3a2a14';
        ctx.lineWidth = 3;
        ctx.strokeRect(30, y - 16, 32, 32);
        if (done) {
          ctx.strokeStyle = '#2a9a3a';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(35, y);
          ctx.lineTo(44, y + 10);
          ctx.lineTo(64, y - 16);
          ctx.stroke();
        }
        ctx.fillStyle = done ? '#7a6a4a' : '#3a2a14';
        ctx.font = 'bold 28px Nunito, sans-serif';
        ctx.fillText(ingredientById(id)?.name || id, 78, y);
      });
    }
    tex.needsUpdate = true;
  }

  /** Seslenen yolcu yemek siparişini kabul etti: masaya yürür */
  _acceptMeal(n) {
    const table = this._freeTable();
    if (!table || !n.task) return this._resolveRequest(n, 0, 'Masa kalmadı');
    const pr = pickRecipe(this.game.world.currentId);
    this._acceptTask(n, { table, recipeId: pr.id, biome: pr.biome, status: 'ordered' }, 'meal');
    this.life.startDine(n, table.seats[0]);
    this.openDialog(n, 'Harika! Masada bekliyorum.', []);
    this.popup(`Masa ${table.index + 1}: ${pr.recipe.name} siparişi`, 'hint');
    return undefined;
  }

  onDinerSeated(n) {
    const t = n.task;
    if (t) this.popup(`${n.name} masaya oturdu — sipariş: ${recipeById(t.data.recipeId).name}`, 'hint');
    this.game.sfx.ui({ kind: 'click' });
  }

  /** Yemeği masadaki yolcuya ver */
  _serveMeal(n) {
    const g = this.game;
    const t = n.task;
    const d = this.held.data;
    const grade = d.grade;
    const rec = recipeById(d.recipeId);
    const gradeTr = { perfect: 'tam kıvamında', ok: 'idare eder', raw: 'çiğ', burnt: 'yanık' }[grade];
    this.setHeld(null);
    g.sfx.plateClink?.();
    const tip = tipFor(grade, d.biome);
    const sale = Math.round(saleFor(d.recipeId, grade) * kitchenMul(g.biz.upgrades) * fxMul(g.biz.fx, 'foodSale') * 10) / 10; // çiğ / yanık yemekte satış ücreti yok; mutfak yükseltmesi +%15 / seviye
    if (sale > 0 && g.earnPrisms(sale, 'food')) {
      g.persistBusiness();
      this.popup(`+${sale} ◆`, 'gold');
    }
    n.happy = Math.max(0, Math.min(1.2, (n.happy ?? 1) + moodFor(grade)));
    n.eatT = MEAL_EAT;
    const line = { perfect: 'Muhteşem! Ellerinize sağlık kaptan!', ok: 'Fena değil, teşekkürler kaptan.', raw: 'Bu yenmez ki… daha çiğ!', burnt: 'Bu yenmez ki… yanmış!' }[grade];
    this.openDialog(n, line, []);
    if (grade === 'perfect' && RECIPES[d.recipeId]) this._recordPerfectDish(d.recipeId);
    if (tip > 0) {
      g.earnPrisms(tip, 'tips');
      this.popup(`+${tip} prizma bahşiş`, 'gold');
      this._resolveRequest(n, grade === 'perfect' ? 400 : 250, `${n.name}: ${rec.name} (${gradeTr})`);
      this.moodBubble(n, '😋', MEAL_EAT);
    } else {
      this.failTask(t, `${n.name} yemekten memnun kalmadı`);
      n.request = null;
      n.task = null;
      n.bubble.visible = false;
      n.askIn = 40 + Math.random() * 30;
      this.journalNote('🍲', `${n.name}: ${rec.name} ${gradeTr} çıktı, şikâyet etti`, false);
      this.moodBubble(n, '😠', 6);
    }
    return undefined;
  }

  _recordPerfectDish(id) {
    const sv = this.game.save;
    if (!sv?.data) return;
    const list = (sv.data.perfectDishes ||= []);
    if (list.includes(id)) return;
    list.push(id);
    sv.save();
    this.popup(`İlk tam kıvam: ${RECIPES[id].name} (${list.length}/${Object.keys(RECIPES).length})`, 'gold');
    this.game.achievements?.check(this.game.run);
  }

  /** Sipariş düştü/iptal: ocak, eldeki malzeme ve tepsi temizlenir */
  _cancelOrder(t) {
    if (this.stoveOrder === t) {
      this.stove.clear();
      this.stoveOrder = null;
    }
    const h = this.held?.type;
    if (h === 'dish' && this.held.data.task === t) this.setHeld(null);
  }

  /** Sabır doldu: kabul edilmemişse eski akış, kabul edilmişse yolcu sessizce vazgeçip koltuğuna döner (yalnızca satış ve bahşiş kaybolur) */
  _mealTimeout(t) {
    const n = t.data.npc;
    this._cancelOrder(t);
    if (!n) {
      this.failTask(t);
      return;
    }
    if (!t.data.accepted) {
      this.failTask(t, `${n.name} seslendi ama kimse gelmedi`);
      n.request = null;
      n.task = null;
      n.bubble.visible = false;
      n.askIn = 30 + Math.random() * 30;
      n.happy = Math.max(0, (n.happy ?? 1) - 0.5);
      return;
    }
    this.failTask(t, `${n.name} yemekten vazgeçti`);
    n.request = null;
    n.task = null;
    n.bubble.visible = false;
    n.askIn = 40 + Math.random() * 30;
    n.happy = Math.max(0, (n.happy ?? 1) - 0.1);
    this.life.sendHome(n);
  }

  /** Tepsi döküldü: sipariş yeniden pişirilmeli */
  _spillDish() {
    const t = this.held?.data?.task;
    if (t && !t.done) t.data.status = 'ordered';
    this.setHeld(null);
    this.game.sfx.plateClink?.();
    this.game.sfx.invalid();
  }

  _stoveFire(view) {
    const k = view.kitchen;
    const t = this.stoveOrder;
    this.stove.clear();
    this.stoveOrder = null;
    if (t && !t.done) t.data.status = 'ordered';
    this.popup('Yemek yandı! Ocakta yangın çıktı', 'warn');
    this.spawnFire(view, { force: true, at: { x: k.x + 0.3, z: k.z } });
  }

  /** Test/debug: bir yolcuya hemen yemek siparişi verdir (en fazla MAX_DINERS) */
  forceTask(type = 'meal') {
    if (type !== 'meal') return false;
    if (!this._freeTable() || this.tasks.filter((t) => t.type === 'meal').length >= MAX_DINERS) return false;
    const ok = (n) => !n.ghost && !n.leaving && !n.boarding && !n.request && !n.ticketPending && n.holder.visible && n.act?.type !== 'dine';
    const n = this.npcs.find(ok) || this.addPassenger('normal', this.game.world.currentId);
    if (!n || !ok(n)) return false;
    if (n.act) this.life.endAct(n, true);
    n.mealAsked = true;
    n.asked = true;
    n.task = this.addTask('meal', { npc: n, accepted: false }, CALL_TIME);
    n.request = 'meal';
    n.bubble.material.map = this._bubble('❗');
    n.bubble.material.needsUpdate = true;
    n.bubble.visible = true;
    this.popup(`${n.name} (${this._carLabel(n.view.car)}): "${pick(CALLS)}"`, 'hint');
    return true;
  }

  /** Her kare: ocak ısısı/pişme, parıltı, pişme çubuğu, cızırtı, duman, yeme süresi, tepsi dökülmesi, sipariş panosu */
  _updateKitchen(dt) {
    const g = this.game;
    // büyütülmüş not: nottan uzaklaşınca (2 m) kapanır
    if (this.noteCard) {
      const hit = this._kitchen()?.note.hit;
      if (!hit || hit.getWorldPosition(_v).distanceTo(g.camera.position ?? g.camera.camera.position) > 2) this._closeNoteCard();
    }
    for (const n of this.npcs) {
      if (!(n.eatT > 0)) continue;
      n.eatT -= dt;
      if (n.eatT <= 0) {
        n.eatT = 0;
        n.moodT = 0;
        if (!n.request) n.bubble.visible = false;
        this.life.leaveTable(n);
      }
    }
    // tepsi: koşarken tren sarsılırsa dökülebilir
    const stg = g.fps.stagger;
    if (this.held?.type === 'dish' && stg > this._prevStagger + 0.2 && g.fps.speedNow > PLAYER.walkSpeed + 0.4 && Math.random() < SPILL_CHANCE) this._spillDish();
    this._prevStagger = stg;

    const view = this._diningView();
    const k = view?.kitchen;
    if (!k) return;
    const s = this.stove;
    const p01 = this.pressure / BOILER.max;
    let heat = 0;
    if (s.busy) {
      const r = s.update(dt, p01);
      heat = r.heat;
      if (r.fire) this._stoveFire(view);
    }
    const glow = s.panOnStove && s.busy && s.ready ? heat : heatFrom(p01) * 0.25; // ocak parıltısı ısıyla artar
    k.hob.material.color.setRGB(0.16 + glow * 2.6, 0.08 + glow * 0.9, 0.06 + glow * 0.2);
    this._syncKitchen();
    this._updateNote(k);
    for (const [id, t] of k.pantry.taken) {
      if (t - dt <= 0) k.pantry.taken.delete(id);
      else k.pantry.taken.set(id, t - dt);
    }
    k.pan.userData.blobs.forEach((b, i) => {
      const ing = ingredientById(s.added[i]);
      b.visible = !!ing;
      if (ing) b.material.color.setHex(ing.color).multiplyScalar(s.ready && s.grade === 'burnt' ? 0.25 : 0.9);
    });
    k.bar.visible = s.busy && s.ready;
    if (k.bar.visible) {
      this._barT -= dt;
      if (this._barT <= 0) {
        this._barT = 0.12;
        this._drawBar(k, s.doneness);
      }
      if (heat > 0) {
        this._sizzleT -= dt;
        if (this._sizzleT <= 0) {
          this._sizzleT = 0.4;
          if (Math.abs(g.fps.pos.u - view.car.uCenter) < 7) g.sfx.sizzle?.(heat);
        }
        if (s.grade === 'burnt') {
          this._smokeT -= dt;
          if (this._smokeT <= 0) {
            this._smokeT = 0.12;
            k.pan.getWorldPosition(_v);
            g.particles.soft.emit({ x: _v.x, y: _v.y + 0.3, z: _v.z, count: 1, speed: 0.8, dir: [0, 1, 0], color: 0x3a3438, life: 1.4, size: 0.3, sizeEnd: 1, alpha: 0.5, gravity: -1 });
          }
        }
      }
    }
    if (view.orderBoard) {
      this._orderT -= dt;
      if (this._orderT <= 0) {
        this._orderT = 0.5;
        this._drawOrders(view.orderBoard);
      }
    }
  }

  /** Pişme çubuğu: gri (çiğ) → yeşil (tam) → sarı (idare) → kırmızı (yanık) */
  _drawBar(k, d) {
    const ctx = k.barCanvas.getContext('2d');
    const W = k.barCanvas.width;
    const H = k.barCanvas.height;
    const MAX = 1.8;
    const x = (v) => Math.min(W, (v / MAX) * W);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(10,8,20,0.75)';
    ctx.fillRect(0, 0, W, H);
    const zones = [[0, 0.85, '#8a8a98'], [0.85, 1.15, '#4cd964'], [1.15, 1.4, '#ffd23a'], [1.4, MAX, '#ff4a3a']];
    for (const [a, b, c] of zones) {
      ctx.fillStyle = c;
      ctx.fillRect(x(a), 5, x(b) - x(a), H - 10);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.max(0, x(d) - 2), 1, 4, H - 2);
    k.barTex.needsUpdate = true;
  }

  /** Sipariş panosu: aktif siparişler (masa, yemek, kalan süre) */
  _drawOrders(tex) {
    const { ctx, canvas, texture } = tex;
    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = '#0d0a18';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, W - 8, H - 8);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d9a441';
    ctx.font = 'bold 28px Nunito, sans-serif';
    ctx.fillText('SİPARİŞLER', W / 2, 32);
    const orders = this.tasks.filter((t) => t.type === 'meal' && t.data.accepted);
    if (!orders.length) {
      ctx.fillStyle = '#8a8098';
      ctx.font = 'bold 32px Nunito, sans-serif';
      ctx.fillText('Sipariş yok', W / 2, H / 2 + 14);
    } else {
      ctx.textAlign = 'left';
      const cold = this.stove.busy && this.stove.ready && heatFrom(this.pressure / BOILER.max) <= 0 ? this.stoveOrder : null;
      orders.slice(0, MAX_DINERS).forEach((t, i) => {
        const left = Math.max(0, Math.ceil(t.left));
        const mm = Math.floor(left / 60);
        const ss = String(left % 60).padStart(2, '0');
        ctx.fillStyle = cold === t ? '#7fb8ff' : left < 90 ? '#ff8a7a' : '#fff8ee';
        ctx.font = 'bold 24px Nunito, "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
        ctx.fillText(`🍲 Masa ${(t.data.table?.index ?? 0) + 1} · ${recipeById(t.data.recipeId).name} · ${mm}:${ss}`, 20, 84 + i * 56);
      });
    }
    texture.needsUpdate = true;
  }

  /** Çarpışmada: yangın veya kırık pencere + sendeleme */
  onHit() {
    const g = this.game;
    g.fps.hitStagger(1);
    if (Math.random() < 0.55) this.spawnFire();
    else this.breakWindow();
    if (g.health.lives <= 1 && this.interior.layout.passengerCars.length) this.heavyDamage();
  }

  spawnFire(view = null, { force = false, at = null } = {}) {
    if (this.fires.length >= 3 && !force) return null;
    const views = this.interior.allViews.filter((v) => v.car.type !== 'cab');
    const v = view || views[Math.floor(Math.random() * views.length)];
    const x = at ? at.x : (Math.random() < 0.5 ? -1 : 1) * 0.3;
    const z = at ? at.z : (Math.random() - 0.5) * (v.car.len - 2.5);
    const flames = kit.glowMesh(Array.from({ length: 5 }, (_, i) => part(PRIM.cone, i % 2 ? 0xff7a2a : 0xffc04a, { p: [(i - 2) * 0.12, 0.3, (i % 2) * 0.1], s: [0.22, 0.6 + (i % 3) * 0.2, 0.22] })), 2.6);
    flames.position.set(x, F, z);
    v.group.add(flames);
    const fire = { obj: flames, view: v, hp: 1, burn: 0, task: null };
    flames.userData.interact = { kind: 'fire', fire };
    fire.task = this.addTask('fire', { fire }, 25);
    this.fires.push(fire);
    g_sfx(this.game, 'crash');
    this.popup(`🔥 Yangın: ${v.car.type === 'boiler' ? 'kazan dairesi' : v.car.type === 'dining' ? 'yemekli vagon' : v.car.type === 'passenger' ? `${v.car.index}. vagon` : 'arka vagonlar'}`, 'warn');
    return fire;
  }

  _extinguish(fire) {
    fire.view.group.remove(fire.obj);
    this.fires = this.fires.filter((f) => f !== fire);
    this.completeTask(fire.task, 300, { text: 'Yangın söndürüldü' });
  }

  breakWindow() {
    const panes = this.interior.allPanes().filter((p) => !p.broken && !p.boarded);
    if (!panes.length) return null;
    const pane = panes[Math.floor(Math.random() * panes.length)];
    this.interior.setPaneBroken(pane, true);
    pane.open = 0;
    pane.task = this.addTask('window', { pane }, 60);
    this.popup('Pencere kırıldı! Tahtayla kapat', 'warn');
    return pane;
  }

  _boardWindow(pane) {
    pane.broken = false;
    pane.boarded = true;
    pane.mesh.material = glass();
    const board = kit.mesh([part(PRIM.box, 0xb08050, { p: [0, 0.42, 0], r: [0.08, 0, 0], s: [0.04, 0.24, 1.75] }), part(PRIM.box, 0x9a7044, { p: [0, 0, 0], r: [-0.06, 0, 0], s: [0.04, 0.24, 1.75] }), part(PRIM.box, 0xb08050, { p: [0, -0.42, 0], r: [0.05, 0, 0], s: [0.04, 0.24, 1.75] })]);
    board.position.set(pane.side * ((pane.car.hw || CAR.halfWidth) - 0.01), F + (CAR.winSill + CAR.winTop) / 2, pane.z);
    pane.car && this.interior.viewOf(pane.car)?.group.add(board);
    pane.board = board;
    this.completeTask(pane.task, 250, { text: 'Pencere kapatıldı' });
    pane.task = null;
  }

  // ====================================================================== olaylar
  onEventStart(def) {
    const g = this.game;
    if (def.category === 'encounter' || ['giantCreature', 'spectacle'].includes(def.id)) this.life?.onBigEvent(12);
    switch (def.id) {
      case 'darkPassage':
        this.interior.setLamps(false);
        this.darkTask = this.addTask('lamps', {}, 60);
        break;
      case 'ghostTrain':
        this.ghostTask = this.addTask('ghost', {}, 50);
        this.ghostsReady = true;
        break;
      case 'crystalRain':
        this._spawnWindowCrystals(4);
        this.crystalTask = this.addTask('crystal', {}, 30);
        break;
      case 'secretPassage':
        if (this.interior.layout.has('observation')) this.scopeTask = this.addTask('telescope', {}, 40); // teleskop gözlem vagonundadır
        break;
      default:
        break;
    }
    // Fotoğraf görevi: yalnızca büyük gösteriler ve karşılaşmalar, gözlem vagonu açıkken,
    // görevler arasında en az 2 dakika ara ve oraya yürüyecek kadar süre
    const photogenic = def.category === 'encounter' || ['giantCreature', 'spectacle', 'lightPortal'].includes(def.id);
    if (photogenic && !this.photoTask && this.photoCooldown <= 0 && this.interior.layout.has('observation')) {
      this.photoTask = this.addTask('photo', { event: def.id, name: def.name }, Math.max(45, def.duration || 0));
      this.photoTarget = def;
    }
    void g;
  }

  onEventEnd(def) {
    switch (def.id) {
      case 'darkPassage':
        this.interior.setLamps(true);
        if (this.darkTask && !this.darkTask.done) this.failTask(this.darkTask, 'Karanlıkta yolcular korktu');
        this.darkTask = null;
        break;
      case 'ghostTrain':
        for (const n of this.npcs.filter((n) => n.ghost)) this.removeNpc(n);
        if (this.ghostTask && !this.ghostTask.done) this.failTask(this.ghostTask, 'Hayaletler kayboldu');
        this.ghostTask = null;
        this.ghostsReady = false;
        break;
      default:
        break;
    }
  }

  onWhistle() {
    if (this.ghostsReady && !this.npcs.some((n) => n.ghost)) {
      let n = 0;
      for (let i = 0; i < 3; i++) if (this.addPassenger('ghost', this.game.world.currentId)) n++;
      if (n) this.popup(`${n} hayalet yolcu belirdi!`, 'whistle');
    }
  }

  _spawnWindowCrystals(n) {
    const panes = this.interior.allPanes().filter((p) => !p.boarded);
    for (let i = 0; i < n && panes.length; i++) {
      const pane = panes.splice(Math.floor(Math.random() * panes.length), 1)[0];
      const variant = ['score', 'prism', 'score'][i % 3];
      const col = { score: 0xffd36b, prism: 0xffffff }[variant];
      const obj = kit.glowMesh([part(PRIM.octa, col, { s: [0.35, 0.55, 0.35] })], 2.4);
      obj.position.set(pane.side * (CAR.outerHalf + 0.45), F + (CAR.winSill + CAR.winTop) / 2, pane.z);
      const view = this.interior.viewOf(pane.car);
      view.group.add(obj);
      const c = { obj, pane, view, variant, life: 28 };
      obj.userData.interact = { kind: 'windowCrystal', c };
      this.crystals.push(c);
    }
    this._dirty = true;
  }

  // ====================================================================== durak
  /** İstasyonda duruş: yolcular biner */
  // ====================================================================== duraklar
  /** Tren durağa yanaştı: inenler iner, peronda bekleyenler biner, satıcı gelir */
  stopArrive(stop, { first = false } = {}) {
    const g = this.game;
    this.stopTimer = Infinity; // şalter kaldırılana kadar
    this.stopStation = stop;
    g.stops.interiorBusy = () => this._doorsBusy();
    g.stops.interiorAlighting = () => this._alighting();
    g.sfx.station();
    if (!first) g.run.stopsMade = (g.run.stopsMade || 0) + 1;
    // İnecekler: işi bitmiş ya da uzun süredir trende olan yolcular (en fazla 2)
    const now = g.runTime || 0;
    void now;
    const due = this.npcs.filter((n) => !n.ghost && n.holder.visible && !n.leaving && n.destNo !== undefined && n.destNo <= stop.no);
    // isteği süren yolcu (görevi yarım) bir sonraki durakta iner
    for (const n of due) if (n.request) n.destNo = stop.no + 1;
    const leavers = due.filter((n) => !n.request);
    for (const n of leavers) this._disembarkTicket(n); // devam kaydından önce, eşzamanlı
    this.life?.recallAll?.(leavers);
    leavers.forEach((n, i) => {
      n.leaving = { t: -i * 0.8, from: n.holder.position.clone(), stop };
      n.bubble.visible = false;
      n.seat.npc = null; // koltuk boşalıyor: binen yolcu oturabilir
    });
    this._boardPlatform(stop);
    if (stop.gift) this._spawnGift(stop);
  }

  /** Trende inmek isteyen (kapıya varmamış) yolcu ya da kapı kilidini tutan peron inen var mı */
  _alighting() {
    const st = this.stopStation;
    return this.npcs.filter((n) => n.leaving).length + (st && this.game.stops.platformAlighting(st) ? 1 : 0); // sayı: bekçi ilerlemeyi izler
  }

  /** Durak kapı evresi (hata ayıklama): inenler inerken 'alighting', binenler yürürken 'boarding', yoksa 'idle' */
  doorPhase() {
    if (this.boardGate.pending || this._alighting()) return 'alighting';
    const st = this.stopStation;
    if (this.npcs.some((n) => n.boardWalk || n.boarding) || (st && st.waiting.some((w) => w.walk && !w.walk.entered))) return 'boarding';
    return 'idle';
  }

  /** Peronda bekleyenlerden boş koltuk kadarı trene biner (varışta ve bekleme salonu yatırımıyla gelen ek yolcular için).
   *  Trenden inen varsa önce inişin bitmesi beklenir (en çok BOARD.alightMax sn); inen yoksa biniş hemen başlar. */
  _boardPlatform(stop) {
    if (this._alighting()) {
      this.boardGate.arm(stop);
      return;
    }
    this.boardGate.clear();
    this._boardNow(stop);
  }

  _boardNow(stop) {
    const g = this.game;
    // Binenler: yalnızca boş koltuk kadar yolcu trene yürür, sığmayanlar peronda kalır
    const waiting = g.stops.waitingCount(stop);
    const free = this.freeSeats(); // vagon otomatik açılmaz (satın alınır): sığmayanlar peronda kalır
    const count = g.stops.boardWaiting(stop, free);
    const walkers = g.stops.claimBoarders(stop);
    const cars = this.interior.layout.cars;
    let boarded = 0;
    const newcomers = [];
    const alloc = this._allocBoardSeats(walkers.slice(0, count)); // kuyruğun kapısına komşu vagonda koltuk: peronda/içeride kapıdan kapıya yürüme olmaz
    for (let i = 0; i < count; i++) {
      // Perondaki yolcunun aynı kılık ve varyantını koru
      const wk = walkers[i];
      const r = Math.random();
      const variant = wk?.variant || (r < 0.6 ? 'normal' : r < 0.85 ? 'biome' : 'vip');
      const biome = wk?.biome || g.world.currentId;
      const npc = this.addPassenger(variant, biome, { ...(wk?.lookId ? { lookId: wk.lookId, lookBiome: biome } : {}), doorU: wk?.queueU ?? null, ...(alloc[i] || {}) });
      if (!npc) continue;
      if (wk) {
        // Yolcuyu oturacağı vagonun en yakın körük kapısına yönlendir (içeri girince ışınlanmasın)
        const car = npc.view.car;
        const idx = cars.indexOf(car);
        const doors = [];
        if (idx > 0) doors.push({ u: car.uStart - CAR.gap / 2, entryZ: -car.len / 2 - CAR.gap / 2 });
        if (idx >= 0 && idx < cars.length - 1) doors.push({ u: car.uEnd + CAR.gap / 2, entryZ: car.len / 2 + CAR.gap / 2 });
        let chosen = doors[0] || { u: car.uStart - CAR.gap / 2, entryZ: -car.len / 2 - CAR.gap / 2 };
        const qd = wk.queueU != null ? doors.find((d) => Math.abs(d.u - wk.queueU) < 0.05) : null;
        if (qd) {
          chosen = qd; // peron kuyruğunun kapısı: yolcu kapıdan kapıya yürümez
          g.stops.locks.pickDoor([{ key: DoorLocks.key(qd.u), cost: 0 }], wk);
        } else if (doors.length > 1) {
          // yük dengeli: yakın kapı, ama sırası kısa olan tercih edilir
          const curWorldZ = stop.group.position.z + wk.doorZ;
          chosen = g.stops.locks.pickDoor(doors.map((d) => ({ ...d, key: DoorLocks.key(d.u), cost: Math.abs(-g.trainD + d.u - curWorldZ) })), wk) || chosen;
        } else g.stops.locks.pickDoor([{ key: DoorLocks.key(chosen.u), cost: 0 }], wk);
        wk.entryU = chosen.u;
        wk.doorZ = -g.trainD + chosen.u - stop.group.position.z;
        npc.boardWalk = { walk: wk, stop, entryZ: chosen.entryZ, entryU: chosen.u };
        npc.boardT = 0;
      } else {
        npc.boardT = 1.9 + i * 0.7;
      }
      npc.holder.visible = false;
      this.assignDestination(npc, stop.no);
      g.run.passengers++;
      g.sinceWagon++;
      boarded++;
      newcomers.push(npc);
    }
    if (newcomers.length) this._startTicketTour(newcomers, stop);
    const left = waiting - boarded;
    if (boarded) this.journalNote('🚉', `${stop.name} Durağı: ${boarded} yolcu bindi`, false, false);
    if (left > 0) {
      this.popup(`Tren dolu! ${left} yolcu peronda kaldı`, 'warn');
      this.journalNote('🚉', `${stop.name} Durağı: yer olmadığı için ${left} yolcu binemedi`, false);
    }
  }

  /**
   * Binenlere kuyruk kapılarına komşu vagonlardan koltuk ayırır (zincir paylaştırma, bkz. allocateDoorSeats). Dönüş: her binen için { carIdx, seatIdx } ya da null.
   * Komşu koltuğu kalmayan (nadir) binen en yakın boş koltuğa atanır ve kuyruk kapısı o koltuğun kapısına çevrilir.
   */
  _allocBoardSeats(walkers) {
    const cars = this.interior.layout.cars;
    const out = walkers.map(() => null);
    if (cars.length < 2) return out;
    const doorU = (k) => cars[k + 1].uStart - CAR.gap / 2;
    const views = cars.map((c) => this.interior.viewOf(c));
    const freeSeats = views.map((v) => (v?.seats || []).map((s, i) => (!s.npc && !s.player ? i : -1)).filter((i) => i >= 0));
    const demand = cars.slice(1).map(() => 0);
    const door = walkers.map((wk) => {
      if (wk?.queueU == null) return -1;
      for (let k = 0; k < demand.length; k++) if (Math.abs(doorU(k) - wk.queueU) < 0.05) return k;
      return -1;
    });
    door.forEach((k) => {
      if (k >= 0) demand[k]++;
    });
    const { seats, left } = allocateDoorSeats(demand, freeSeats.map((f) => f.length));
    const take = (c) => freeSeats[c].splice(Math.floor(Math.random() * freeSeats[c].length), 1)[0];
    walkers.forEach((wk, i) => {
      const k = door[i];
      if (k < 0) return;
      let c = seats[k].shift();
      if (c === undefined) {
        // komşu vagonlar doldu: en yakın boş koltuğun vagonu; kuyruk kapısı o vagonun (k'ya yakın) kapısı olur
        let bc = -1;
        for (let j = 0; j < left.length; j++) if (left[j] > 0 && (bc < 0 || Math.abs(j - k - 0.5) < Math.abs(bc - k - 0.5))) bc = j;
        if (bc < 0) return;
        left[bc]--;
        c = bc;
        const cand = [c - 1, c].filter((d) => d >= 0 && d < demand.length);
        const nd = cand.reduce((a, d) => (Math.abs(d - k) < Math.abs(a - k) ? d : a), cand[0]);
        wk.queueU = doorU(nd);
      }
      if (freeSeats[c]?.length) out[i] = { carIdx: c, seatIdx: take(c) };
    });
    return out;
  }

  /** Kapılarda yarım kalan biniş/iniş var mı? (StopSystem.ready bunu bekler) */
  _doorsBusy() {
    return !!this.boardGate.pending || this.npcs.some((n) => n.leaving || n.boardWalk || n.boarding?.owner);
  }

  /** Kalkışta yarım kalan biniş/inişler kesinleşir: binen koltuğunda (bilet turu listesinde kalır), inen perona geçmiş sayılır; kapı kilitleri bırakılır */
  _settleDoors() {
    this.boardGate.clear();
    for (const n of this.npcs.slice()) {
      if (n.boardWalk) {
        n.boardWalk = null;
        this._snapBoarder(n, true);
      } else if (n.boarding) this._snapBoarder(n);
      else if (n.leaving) this._forceLeave(n);
    }
    this.game.stops.locks.clear();
  }

  /** Binen yolcuyu doğrudan koltuğuna oturtur (bekçi / kalkış güvencesi): görünür, hafifçe büyüyerek belirir */
  _snapBoarder(n, reveal = false) {
    this._releaseDoors(n);
    n.boarding = null;
    n._sep = null;
    n.holder.position.set(n.seat.x, F, n.seat.z);
    n.holder.rotation.y = n.seat.facing;
    n.figure.userData.setPose?.('sit');
    if (reveal || !n.holder.visible) {
      n.holder.visible = true;
      n.holder.scale.setScalar(0.01);
      n.grow = 0;
    }
  }

  /** İnen yolcuyu kapıdan çıkmış sayar (bekçi / kalkış güvencesi): kapı eşiğinde perona devredilir; kapıya varamadıysa yan kapısız çıkar */
  _forceLeave(n) {
    const L = n.leaving;
    if (L.init && L.door && !L.door.fallback) {
      n.holder.position.x = (n.seat.side || 1) * 0.55;
      n.holder.position.z = L.door.entryZ;
    } else L.door = { fallback: true };
    this._farewell(n);
  }

  stopDepart(stop) {
    const g = this.game;
    // kalkış saati içinde kalkılırsa yolcular memnun
    const left = g.stops.departLeft({ ...stop, state: 'stopped' });
    if (left !== null && left >= 0) {
      for (const n of this.npcs) if (!n.ghost) n.happy = Math.min(1.2, (n.happy ?? 1) + 0.1);
      if (!stop.first) g.biz.addReputation('onTime'); // zamanında kalkış
      this.journalNote('⏱', `${stop.name} Durağı'ndan tam vaktinde kalkış`, false);
    }
    this._settleDoors();
    this._wait = null;
    this.stopTimer = 0;
    this.stopStation = null;
    if (this.dialog?.npc?.vendor || this.dialog?.npc?.clerk) this.closeDialog(); // tezgâh açıksa kapanır
    if (this.gift) {
      this.journalNote('🎁', `${STOP_GIFTS[this.gift.id].name} açılmadan durakta kaldı`, false);
      this._removeGift();
    }
    g.sfx.whistle?.();
  }

  // ---------------------------------------------------------------------- ruh hâli baloncuğu
  /** Görevi olmayan yolcunun başında geçici bir duygu simgesi (😠 ⌛ 💤 💬 👀 🧳) */
  moodBubble(n, icon, secs = 4) {
    if (n && !n.ghost && BUBBLE_FACE[icon]) n.figure?.userData?.setFace?.(BUBBLE_FACE[icon], Math.max(3, secs));
    if (!n || n.ghost || n.request) return;
    n.moodT = secs;
    n.moodIcon = icon;
    n.bubble.material.map = this._bubble(icon);
    n.bubble.material.needsUpdate = true;
    n.bubble.visible = true;
  }

  /** Yüz: dinlenme ifadesi (uyku/kızgın/memnuniyet) ve yakındaki (≤8 m) yolcular için göz kırpma + yumuşak geçiş */
  _updateFace(n, dt) {
    const fu = n.figure?.userData;
    if (!fu?.hasFace || !n.holder.visible || n.ghost) return;
    const hp = n.happy ?? 1;
    fu.setRest(n.sleeping ? 'sleepy' : n.angry ? 'angry' : hp < 0.35 ? 'sad' : hp >= 1.1 ? 'happy' : 'neutral');
    n.holder.getWorldPosition(_fp);
    this.game.camera.getWorldPosition(_fc);
    if (_fp.distanceToSquared(_fc) < FACE_RANGE * FACE_RANGE) fu.updateFace(dt);
  }

  /** Adisyon eldeyken bileti kesilmemiş yolcunun balonu öncelikle 🎫 olur (hasta vb. simgenin önüne geçer);
   *  bilet kesilince ya da adisyon bırakılınca eski balon geri gelir */
  _ticketBubbleOverride(n, padHeld) {
    const want = padHeld && (n.ticketPending || n.request === 'ticket') && n.holder.visible && !n.ghost && !n.leaving;
    const m = n.bubble.material;
    if (want) {
      const tk = this._bubble('🎫');
      if (m.map !== tk) {
        n._tkPrev = m.map;
        m.map = tk;
        m.needsUpdate = true;
      }
      n._tkOver = true;
      n.bubble.visible = true;
      n.bubble.position.y = 1.85 + Math.sin(n.phase * 3) * 0.05;
    } else if (n._tkOver) {
      n._tkOver = false;
      if (n._tkPrev) {
        m.map = n._tkPrev;
        m.needsUpdate = true;
      }
      n._tkPrev = null;
      n.bubble.visible = n.holder.visible && !!(n.request || n.moodT > 0 || n.ticketPending);
    }
  }

  _updateMood(n, dt) {
    if (!(n.moodT > 0)) return;
    n.moodT -= dt;
    if (n.request) {
      n.moodT = 0;
      return;
    }
    n.bubble.position.y = 1.85 + Math.sin(n.phase * 2.5) * 0.04;
    if (n.moodT <= 0) n.bubble.visible = false;
  }

  // ---------------------------------------------------------------------- büfe (yemekli vagon hızlı servis)
  /** Büfe tezgâhı: boş elle bir adet al, aynı üründen eldeyken geri koy */
  _useBuffet(kind) {
    const g = this.game;
    const held = kind === 'tea' ? 'snackTea' : 'snackSandwich';
    const h = this.held?.type;
    if (h === held) {
      g.biz.returnBuffet(kind);
      g.persistBusiness();
      this.setHeld(null);
      g.sfx.ui({ kind: 'back' });
      return;
    }
    if (h) return;
    if (!g.biz.takeBuffet(kind)) {
      g.sfx.invalid();
      return;
    }
    g.persistBusiness();
    this.setHeld(held);
    g.sfx.plateClink?.();
  }

  /** İstenen çay / sandviç yolcuya verildi: satış ücreti ('food' geliri) */
  _serveSnack(n, kind, { auto = false } = {}) {
    const g = this.game;
    const price = Math.round(buffetSale(kind) * kitchenMul(g.biz.upgrades) * fxMul(g.biz.fx, 'buffetSale') * 10) / 10;
    if (!auto) this.setHeld(null);
    n.snack = null;
    n.snackIn = this._snackDelay();
    g.sfx.plateClink?.();
    if (g.earnPrisms(price, 'food')) {
      g.persistBusiness();
      this.popup(`+${price} ◆`, 'gold');
    }
    n.happy = Math.min(1.2, (n.happy ?? 1) + 0.15 * fxMul(g.biz.fx, 'care'));
    this.moodBubble(n, kind === 'tea' ? '☕' : '😋', 4);
    if (auto) return undefined; // garson: diyalog açılmaz
    this.openDialog(n, kind === 'tea' ? pick(['Eline sağlık kaptan, tam istediğim!', 'Sıcacık çay, bir tanesiniz!']) : pick(['Ellerinize sağlık, tam zamanında!', 'Sandviç harika görünüyor, sağ olun.']), []);
    return undefined;
  }

  _clearSnack(n) {
    n.snack = null;
    if (!n.request && !n.ticketPending && !(n.moodT > 0)) n.bubble.visible = false;
  }

  /** Yemekli vagon varken yolcu vagonlarında oturan yolcular ara sıra çay / sandviç ister (yolcu başına ~90–180 sn, en fazla 2 aynı anda; görev sayılmaz) */
  _updateSnack(n, dt) {
    const L = this.interior.layout;
    if (n.ghost || n.leaving) {
      if (n.snack) this._clearSnack(n);
      return;
    }
    if (n.snack) {
      n.snack.left -= dt;
      if (n.snack.left <= 0 || !L.has('dining')) {
        this._clearSnack(n);
        return;
      }
      if (!n.request && !n.ticketPending && !(n.moodT > 0) && n.holder.visible) {
        const m = this._bubble(BUFFET_ICON[n.snack.kind]);
        if (n.bubble.material.map !== m) {
          n.bubble.material.map = m;
          n.bubble.material.needsUpdate = true;
        }
        n.bubble.visible = true;
        n.bubble.position.y = 1.85 + Math.sin(n.phase * 3) * 0.05;
      }
      return;
    }
    n.snackIn ??= this._snackDelay();
    n.snackIn -= dt;
    if (n.snackIn > 0) return;
    n.snackIn = this._snackDelay();
    if (n.request || n.ticketPending || n.act || n.boarding || n.sleeping || !n.holder.visible || !['passenger', 'vip'].includes(n.view?.car?.type)) return;
    if (!canAskSnack({ hasDining: L.has('dining'), active: this.npcs.filter((x) => x.snack).length })) return;
    n.snack = { kind: pickSnackKind(), left: BUSINESS.buffet.waitSec };
  }

  /** Durakta kalkış saati: süre geçince yolcular sabırsızlanır, anons tekrar çalar */
  _updateStopWait(dt) {
    const g = this.game;
    const st = this.stopStation;
    if (!st || st.state !== 'stopped' || !g.stops.ready(st) || st.first) return; // ilk durakta acele yok: oyuncu treni tanısın
    const left = g.stops.departLeft(st);
    this._wait ??= { warned: false, nextT: 0, noted: false };
    const w = this._wait;
    if (left > 0) return;
    const over = -left;
    if (!w.warned) {
      w.warned = true;
      w.nextT = 15;
      g.sfx.announce({ words: 6 });
      this.popup('Tren kalkmak üzere! Yolcular sabırsızlanıyor', 'warn');
      const pool = this.npcs.filter((n) => !n.ghost && !n.leaving && n.holder.visible);
      for (const n of pool.sort(() => Math.random() - 0.5).slice(0, 3)) {
        n.happy = (n.happy ?? 1) - 0.15;
        this.moodBubble(n, '⌛', 6);
      }
    } else if (over >= w.nextT) {
      w.nextT += 15;
      const pool = this.npcs.filter((n) => !n.ghost && !n.leaving && n.holder.visible);
      const n = pick(pool.length ? pool : [null]);
      if (n) {
        n.happy = (n.happy ?? 1) - 0.2;
        this.moodBubble(n, '⌛', 6);
        g.sfx.voice({ pitch: (n.voicePitch || 1) * 0.9, syllables: 4 });
        this.popup(`${n.name}: "${pick(['Ne zaman kalkıyoruz?', 'Kaptan, geç kalıyoruz!', 'Bu bekleme de ne böyle?'])}"`, 'hint');
      }
    }
    if (!w.noted && over >= STOP_WAIT_NOTE) {
      w.noted = true;
      this.journalNote('⌛', `${st.name} Durağı'nda gereğinden fazla beklendi`, false);
    }
  }

  /** Kapıdan giren yolcuyu koridordan koltuğuna yürütüp oturtur */
  _updateBoarder(n, dt) {
    const b = n.boarding;
    const p = n.holder.position;
    // bekçi: sınırlı sürede ilerlemeyen yolcu (koridor sıkışması, kapıda karşılaşma) doğrudan koltuğuna oturtulur
    b.wd ??= new Progress();
    const waiting = !!b.wait;
    b.wait = false;
    if (b.wd.step(dt, p.x, p.z, waiting)) {
      this._snapBoarder(n);
      return;
    }
    // körük boşluğundan koridora ≈0,8 m girince kapı kilidi ve geçiş kaydı bırakılır: karşı kaldırımdaki sıra başlayabilir
    if (b.owner && b.entryZ != null && (b.phase >= 2 || (b.phase === 1 && Math.abs(p.z - b.entryZ) > 0.8))) {
      this.game.stops.locks.releaseOwner(b.owner);
      b.owner = null;
    }
    if (n._sep?.hold && b.phase < 3) {
      p.y = F; // önü dolu: sırada bekler (yürüme salınımı yok)
      return;
    }
    // oyuncu önündeyse içinden geçmez, bekler (gezinen yolcular gibi)
    if (b.phase < 3) {
      const fp = this.game.fps.pos;
      const du = fp.u - (n.view.car.uCenter + p.z);
      const dv = fp.v - p.x;
      const ahead = b.phase === 1 ? Math.sign(du) === Math.sign(this._legroomZ(n.seat) - p.z) : true;
      b.ghostT = Math.max(0, (b.ghostT || 0) - dt);
      if (ahead && b.ghostT <= 0 && Math.hypot(du, dv) < 0.75) {
        // oyuncu yolda: kısa süre (≈1,5 sn) bekler, sonra oyuncunun yanından/içinden geçip ilerler (kapıda kalıcı donma olmaz)
        b.pw = (b.pw || 0) + dt;
        if (b.pw < 1.5) {
          b.wait = true;
          p.y = F;
          return;
        }
        b.ghostT = 1.5;
        b.pw = 0;
      } else if (!ahead || b.ghostT <= 0) b.pw = 0;
    }
    b.t += dt;
    p.y = F + Math.abs(Math.sin(b.t * 9)) * 0.04;
    if (b.phase === 0) {
      const step = 1.4 * dt;
      // kapıdan koridora doğru dön, dönmeden yürüme başlamasın
      const off = turnToward(n.holder, p.x > 0 ? -Math.PI / 2 : Math.PI / 2, dt);
      p.x -= Math.sign(p.x) * Math.min(Math.abs(p.x), step * turnGait(off)); // dönerken de yürür (duraksama yok)
      if (Math.abs(p.x) < 0.03) {
        p.x = 0;
        b.phase = 1;
      }
    } else if (b.phase === 1) {
      // koltuk çiftinin arasındaki diz boşluğuna yürür (koltuğun içinden geçmesin)
      const dz = this._legroomZ(n.seat) - p.z;
      const step = 1.6 * dt;
      const off = turnToward(n.holder, dz > 0 ? 0 : Math.PI, dt);
      p.z += Math.sign(dz) * Math.min(Math.abs(dz), step * turnGait(off));
      if (Math.abs(dz) < 0.04) {
        p.z = this._legroomZ(n.seat);
        // aynı diz boşluğunu paylaşan karşılıklı iki koltuk: aynı anda tek kişi girer, diğeri koridorda bekler
        if (!this.game.stops.locks.tryAcquire(this._rowKey(n.seat), n)) {
          b.wait = true; // diz boşluğu dolu: meşru bekleme
          p.y = F;
          return;
        }
        b.phase = 2;
      }
    } else if (b.phase === 2) {
      const dx = n.seat.x - p.x;
      const step = 1.4 * dt;
      const off = turnToward(n.holder, dx > 0 ? Math.PI / 2 : -Math.PI / 2, dt);
      p.x += Math.sign(dx) * Math.min(Math.abs(dx), step * turnGait(off));
      if (Math.abs(dx) < 0.03) {
        p.x = n.seat.x;
        b.phase = 3;
      }
    } else if (b.phase === 3) {
      // diz boşluğunda koltuğun yönüne (sırtı koltuğa) dön
      p.y = F;
      if (turnToward(n.holder, n.seat.facing, dt) < 0.06) {
        n.holder.rotation.y = n.seat.facing;
        b.phase = 4;
      }
    } else {
      // geri geri minderin ön kenarına adım at, sonra otur (bacaklar koltuğa girmez)
      const edge = this._legroomZ(n.seat, 0.3);
      const dz = edge - p.z;
      p.z += Math.sign(dz) * Math.min(Math.abs(dz), 0.8 * dt);
      p.y = F;
      if (Math.abs(dz) < 0.02) {
        p.set(n.seat.x, F, n.seat.z);
        n.figure.userData.setPose?.('sit');
        n.boarding = null;
        this.game.stops.locks.release(this._rowKey(n.seat), n);
      }
    }
  }

  /** Karşılıklı koltuk çiftinin ortak diz boşluğu için kilit anahtarı */
  _rowKey(seat) {
    return `row:${seat.car.id}:${seat.side}:${Math.round(this._legroomZ(seat) * 10)}`;
  }

  /** Yürüyenin tuttuğu körük kapısı kilitleri bırakılır (indi, oturdu ya da sahneden çıktı) */
  _releaseDoors(n) {
    const L = this.game.stops?.locks;
    if (!L) return;
    L.releaseOwner(n);
    L.releaseOwner(n.boarding?.owner);
    L.releaseOwner(n.boardWalk?.walk);
    L.releaseOwner(n.walk);
  }

  /** Koltuğun önündeki diz boşluğu (karşılıklı koltuk çiftinin ortası); d: koltuk merkezinden uzaklık */
  _legroomZ(seat, d = 0.5) {
    return seat.z + Math.cos(seat.facing) * d;
  }

  /** İnen yolcunun çıkacağı körük kapısı: en yakın kapı (yoksa vagon sonuna yürür, eski davranış) */
  _leaverDoor(n) {
    const car = n.view.car;
    const cars = this.interior.layout.cars;
    const idx = cars.indexOf(car);
    const doors = [];
    if (idx > 0) doors.push({ u: car.uStart - CAR.gap / 2, entryZ: -car.len / 2 - CAR.gap / 2 });
    if (idx >= 0 && idx < cars.length - 1) doors.push({ u: car.uEnd + CAR.gap / 2, entryZ: car.len / 2 + CAR.gap / 2 });
    if (!doors.length) return { u: car.uEnd, entryZ: car.len / 2 - 0.4, fallback: true };
    const z = n.holder.position.z;
    // yük dengeli: yakın kapı, ama sırası kısa olan tercih edilir
    return this.game.stops.locks.pickDoor(doors.map((d) => ({ ...d, key: DoorLocks.key(d.u), cost: Math.abs(d.entryZ - z) })), n);
  }

  /** İnen yolcu: koltuktan kalkar, koridordan en yakın körük kapısına yürür, yan kapıdan perona adım atar (aynı figür) */
  _updateLeavers(dt) {
    for (const n of this.npcs.slice()) {
      const L = n.leaving;
      if (!L) continue;
      L.t += dt;
      if (L.t < 0) continue;
      const h = n.holder;
      const p = h.position;
      L.wd ??= new Progress();
      const waiting = !!L.wait;
      L.wait = false;
      if (L.wd.step(dt, p.x, p.z, waiting)) {
        this._forceLeave(n); // bekçi: ilerlemedi → kapıdan çıkmış sayılır
        continue;
      }
      if (!L.init) {
        if (!this.game.stops.locks.tryAcquire(this._rowKey(n.seat), n)) {
          L.wait = true;
          continue; // diz boşluğu doluysa (başka biri oturuyor/kalkıyor) koltukta bekler
        }
        L.init = true;
        L.phase = 0;
        L.door = this._leaverDoor(n);
        n.figure.userData.setPose?.('stand'); // koltuktan kalkar
      }
      const side = n.seat.side || 1;
      p.y = F + Math.abs(Math.sin(L.t * 9)) * 0.04;
      if (n._sep?.hold && L.stepped && (L.phase === 0 || L.phase === 1)) {
        p.y = F; // önü dolu: koridorda bekler
        continue;
      }
      if (L.phase === -1 || L.phase === 0 && !L.stepped) {
        // önce koltuktan öne, diz boşluğuna adım (koltuğun içinden yana geçmesin)
        L.phase = -1;
        const dz = this._legroomZ(n.seat) - p.z;
        p.z += Math.sign(dz) * Math.min(Math.abs(dz), 0.9 * dt);
        if (Math.abs(dz) < 0.02) {
          L.stepped = true;
          L.phase = 0;
        }
      } else if (L.phase === 0) {
        // koridora çık: önce koridora dön, dönmeden yürüme
        const off = turnToward(h, p.x > 0 ? -Math.PI / 2 : Math.PI / 2, dt);
        if (off < 0.25) p.x -= Math.sign(p.x) * Math.min(Math.abs(p.x), 1.4 * dt);
        if (Math.abs(p.x) < 0.03) {
          p.x = 0;
          L.phase = 1;
          this.game.stops.locks.release(this._rowKey(n.seat), n); // koridora çıktı: diz boşluğu serbest
        }
      } else if (L.phase === 1) {
        // koridor boyunca kapıya; kapı tek kişilik: yaklaşırken kilidi ister, doluysa koridorda sırada bekler
        const dz = L.door.entryZ - p.z;
        if (!L.door.fallback && Math.abs(dz) <= Q.doorWait && !this.game.stops.locks.tryAcquire(DoorLocks.key(L.door.u), n, 'leave')) {
          L.wait = true; // kapı sırası: koridorda meşru bekleme
          p.y = F;
          continue;
        }
        const off = turnToward(h, dz > 0 ? 0 : Math.PI, dt);
        if (off < 0.25) p.z += Math.sign(dz) * Math.min(Math.abs(dz), 1.6 * dt);
        if (Math.abs(dz) < 0.04) {
          p.z = L.door.entryZ;
          L.phase = 2;
          if (L.door.fallback) this._farewell(n);
        }
      } else if (L.phase === 2) {
        // yan kapıdan perona: eşiği geçince figür peron sahnesine devredilir
        const off = turnToward(h, side > 0 ? Math.PI / 2 : -Math.PI / 2, dt);
        if (off < 0.25) p.x += side * 1.4 * dt;
        if (Math.abs(p.x) >= 0.55) this._farewell(n);
      }
    }
  }

  _farewell(n) {
    const g = this.game;
    const L = n.leaving;
    const stop = L.stop;
    const side = n.seat.side || 1;
    const helped = !n.angry && (n.helped || 0) > 0 && (n.happy ?? 1) >= 0.8;
    const handover = !!(stop?.group && L.door && !L.door.fallback);
    const repEv = disembarkEvent(n.happy ?? 1, n.angry);
    if (repEv) g.biz.addReputation(repEv); // memnun +0,5 / kızgın −1
    let token = null;
    if (handover) {
      stop.group.attach(n.holder); // dünya konumu korunur (vagon grupları zaten −trainD + u'da): aynı figür perona geçer
      token = {}; // kapı kilidi perondaki figüre devredilir: o uzaklaşana kadar sıradaki kapıya girmez
      g.stops.locks.reassign(DoorLocks.key(L.door.u), n, token);
    } else n.holder.getWorldPosition(_v);
    this.removeNpc(n);
    if (handover) g.stops.adoptLeaver(stop, n.holder, n.figure, side, token);
    else if (stop?.group) g.stops.addLeaver(stop, side, _v.z, n.variant === 'vip' ? 'vip' : 'normal');
    if (n.angry) {
      const line = pick(['Durağımı kaçırdınız kaptan, bir daha sizin treninize binmem!', 'Saatlerdir geri dönmeyi bekliyorum, rezalet!', 'Bir dahaki sefere durağı kaçırmayın kaptan!']);
      g.run.angryLeft = (g.run.angryLeft || 0) + 1;
      g.sfx.voice({ pitch: (n.voicePitch || 1) * 0.8, syllables: 7 });
      this.popup(`${n.name}: "${line}"`, 'warn');
      this.journalNote('😠', `${n.name} şikâyet ederek indi: "${line}"`, false);
      return;
    }
    const thanks = helped
      ? pick(['Harika bir yolculuktu, teşekkürler kaptan!', 'Her şey için sağ olun, size bir prizma bıraktım!', 'Bir daha yine sizin treninize bineceğim!'])
      : pick(['Vardık sonunda, iyi günler.', 'Hoşça kalın kaptan.', 'Yolculuk fena değildi.']);
    if (helped) {
      g.earnPrisms(1 + fxAdd(g.biz.fx, 'tip'), 'tips'); // ağaç: cömert yolcular
      g.sfx.crystal({ variant: 'prism' });
    }
    g.sfx.voice({ pitch: n.voicePitch || 1, syllables: 5 });
    this.popup(`${n.name}: "${thanks}"${helped ? ' +◆' : ''}`, helped ? 'gold' : 'hint');
    this.journalNote('👋', `${n.name} indi: "${thanks}"`, false);
  }

  /** Yolcuya ineceği durağı ata: bindiği duraktan sonraki 1–3 duraktan biri */
  assignDestination(n, boardedNo) {
    const stops = this.game.stops;
    const k = 1 + Math.floor(Math.random() * 3);
    n.boardedNo = boardedNo;
    n.destNo = boardedNo + k;
    n.destName = stops.nameFor(n.destNo);
  }

  /** Yolcunun biletini kaydet: ücret (sınıf fiyatı × durak sayısı) burada sabitlenir, bakiye değişmez. Zaten biletliyse dokunmaz. */
  _issueTicket(n) {
    if (n.ticketId || n.ghost) return null;
    const g = this.game;
    const from = n.boardedNo ?? Math.max(0, (n.destNo ?? 1) - 1);
    const to = Math.max(from + 1, n.destNo ?? from + 1);
    const t = g.biz.issueTicket({ npcId: n.uid, name: n.name, fromNo: from, fromName: g.stops.nameFor(from), toNo: to, toName: g.stops.nameFor(to), fareMul: fareMultiplier(this.interior.layout.cars.map((c) => c.type)) * (n.view?.car?.type === 'vip' ? BUSINESS.vip.fare : 1) }); // gözlem vagonu varsa ücret ×1.3 (kesildiği anda sabitlenir)
    if (!t) return null;
    n.ticketId = t.id;
    return t;
  }

  /** İnecek yolcunun bileti durum değiştirir: varış → completed, kaçırılan durak → late, biletsiz → void (ücret tahsilatı gişede) */
  _disembarkTicket(n) {
    this.game.biz.disembark(n.ticketId, { late: !!n.lateTrip });
  }

  /** Durak duyurulunca o durakta inecekler hazırlanır */
  onStopAnnounce(stop) {
    const goers = this.npcs.filter((n) => !n.ghost && n.destNo === stop.no);
    for (const n of goers) this.life?.endAct(n); // gezindiyse koltuğuna döner
    goers.forEach((n, i) => setTimeout(() => this.moodBubble(n, '🧳', 6), i * 400));
    if (goers.length) {
      const n = goers[0];
      this.popup(`${n.name}: "Sonunda! Ben ${stop.name} Durağı'nda iniyorum."`, 'hint');
    }
    return goers.length;
  }

  /** Durak kaçtı: o durakta inecekler kızar, peronda bekleyenler deftere geçer */
  onStopMissed(stop, waiting) {
    const g = this.game;
    const angry = this.npcs.filter((n) => !n.ghost && n.destNo === stop.no);
    for (const n of angry) {
      n.angry = true;
      n.lateTrip = true; // bir sonraki durakta (ertelense bile) inerse bileti late sayılır
      n.happy = (n.happy ?? 1) - 0.5;
      this.moodBubble(n, '😠', 10);
    }
    if (angry.length) {
      g.sfx.voice({ pitch: 0.75, syllables: 9 });
      const names = angry.slice(0, 2).map((n) => n.name).join(' ve ');
      const more = angry.length > 2 ? ` ve ${angry.length - 2} yolcu daha` : '';
      this.popup(`${names}${more} durağını kaçırdığı için kızgın!`, 'warn');
      this.journalNote('😠', `${names}${more} durağını kaçırdığı için kızgın`, false);
    }
    if (waiting > 0) this.journalNote('🚉', `${stop.name} Durağı'nda ${waiting} yolcu trenini kaçırdı`, false);
  }

  // ---------------------------------------------------------------------- kayıt (v2)
  /** Yolcuların ve süren yolcu görevlerinin kayda yazılabilir hâli */
  packState() {
    const L = this.interior.layout;
    const npcs = this.npcs.filter((n) => !n.ghost && !n.leaving);
    const idxOf = (n) => npcs.indexOf(n);
    const seatRef = (n) => {
      const view = n.home?.view || n.view; // masadaki yolcu kendi koltuğuna kaydedilir
      const seat = n.home?.seat || n.seat;
      return { carIdx: L.cars.indexOf(view.car), seatIdx: view.seats.indexOf(seat) };
    };
    const packed = npcs.map((n) => ({
      variant: n.variant, lookId: n.lookId, lookBiome: n.lookBiome, ...seatRef(n),
      ticketChecked: !!n.ticketChecked, ticketPending: !!n.ticketPending, bagAsked: !!n.bagAsked, extraDone: !!n.extraDone,
      helped: n.helped || 0, happy: n.happy ?? 1, angry: !!n.angry, destNo: n.destNo, boardedNo: n.boardedNo, uid: n.uid, ticketId: n.ticketId || null, lateTrip: !!n.lateTrip, asked: !!n.asked, masked: !!n.masked, story: packStory(n.story),
    }));
    const tasks = [];
    for (const t of this.tasks) {
      const n = t.data?.npc;
      if (!n || idxOf(n) < 0 || !['ticket', 'bag', 'lost', 'sick', 'windowReq'].includes(t.type)) continue;
      const e = { type: t.type, npc: idxOf(n), left: t.left, duration: t.duration, accepted: !!t.data.accepted };
      if (t.type === 'bag' && t.data.suit) {
        const su = t.data.suit;
        e.suit = { carIdx: L.cars.indexOf(su.rack.v.car), rackIdx: su.rack.v.racks.indexOf(su.rack.r), kind: su.kind, color: su.color, carried: !!su.carried };
      }
      if (t.type === 'lost' && t.data.item) e.item = { carIdx: L.cars.indexOf(t.data.item.view.car), seatIdx: t.data.item.view.seats?.indexOf(t.data.item.seat), kind: t.data.item.kind?.label };
      if (t.type === 'windowReq' && t.data.pane) e.pane = n.view.panes.indexOf(t.data.pane);
      tasks.push(e);
    }
    const tour = this.tour ? { npcs: this.tour.data.npcs.map(idxOf).filter((i) => i >= 0), done: this.tour.data.done, total: this.tour.data.total, left: this.tour.left, stopName: this.tour.data.stopName } : null;
    return { npcs: packed, tasks, tour, masks: this.masks.pack() };
  }

  /** Kayıttan yolcuları ve görevlerini geri kur */
  unpackState(state, biome) {
    const L = this.interior.layout;
    const made = [];
    this.masks.unpack(state.masks);
    for (const p of state.npcs || []) {
      const n = this.addPassenger(p.variant, biome, { lookId: p.lookId, lookBiome: p.lookBiome, carIdx: p.carIdx, seatIdx: p.seatIdx });
      made.push(n);
      if (!n) continue;
      Object.assign(n, { ticketChecked: p.ticketChecked, ticketPending: p.ticketPending, bagAsked: p.bagAsked, extraDone: p.extraDone, helped: p.helped, happy: p.happy, angry: p.angry, asked: p.asked ?? true, boardedNo: p.boardedNo, ticketId: p.ticketId || null, lateTrip: !!p.lateTrip });
      if (p.uid) n.uid = p.uid;
      if (p.story) n.story = unpackStory(p.story); // hikâye ilerlemesi (bayraklar, devam düğümü, reddetme süresi)
      if (p.masked) {
        n.masked = true;
        n.figure.userData.setMask?.(true);
      }
      if (p.destNo != null) {
        n.destNo = p.destNo;
        n.destName = this.game.stops.nameFor(n.destNo);
      }
      n.askIn = 15 + Math.random() * 30;
    }
    for (const e of state.tasks || []) {
      const n = made[e.npc];
      if (!n) continue;
      const data = { npc: n, accepted: e.accepted };
      if (e.type === 'bag' && e.suit) {
        const view = this.interior.viewOf(L.cars[e.suit.carIdx]);
        const r = view?.racks?.[e.suit.rackIdx];
        if (r && !r.used) data.suit = this._spawnSuitcase({ r, v: view }, n, { kind: e.suit.kind, color: e.suit.color });
      }
      if (e.type === 'lost' && e.item) {
        const view = this.interior.viewOf(L.cars[e.item.carIdx]) || this._lostSpotView(n);
        const kind = LOST_ITEMS.find((k) => k.label === e.item.kind) || pick(LOST_ITEMS);
        if (e.accepted) data.item = this._spawnLostItem(n, view, kind, e.item.seatIdx);
      }
      if (e.type === 'windowReq') data.pane = n.view.panes[e.pane] || this._windowFor(n);
      n.request = e.type;
      n.task = this.addTask(e.type, data, e.left);
      n.task.duration = e.duration;
      n.bubble.material.map = this._bubble(e.accepted ? REQ_ICON[e.type] : '❗');
      n.bubble.material.needsUpdate = true;
      n.bubble.visible = true;
    }
    if (state.tour) {
      const list = state.tour.npcs.map((i) => made[i]).filter(Boolean);
      if (list.length) {
        this.tour = this.addTask('ticketTour', { npcs: list, done: state.tour.done, total: state.tour.total, stopName: state.tour.stopName }, state.tour.left);
        for (const n of list) n.ticketPending = true;
      }
    }
    return made.filter(Boolean).length;
  }

  // ---------------------------------------------------------------------- bilet turu
  /** Durakta binenler için tek görev: hepsinin biletini kes */
  _startTicketTour(list, stop) {
    for (const n of list) {
      n.ticketPending = true;
      n.asked = true; // ayrı bilet isteği açılmaz
    }
    if (this.tour && !this.tour.done) {
      const d = this.tour.data;
      d.npcs.push(...list);
      d.total += list.length;
      this.tour.left = Math.max(this.tour.left, 30 * (d.total - d.done));
      this.tour.duration = Math.max(this.tour.duration, this.tour.left);
      return;
    }
    const dur = tourDuration(list.length);
    this.tour = this.addTask('ticketTour', { npcs: list.slice(), done: 0, total: list.length, stopName: stop?.name }, dur);
  }

  /** Yolcu elindeki bileti oyuncuya uzatır, kesilince bilet elinden gider */
  _handOverTicket(n) {
    const tk = n.figure.userData.ticket?.();
    if (!tk || !tk.visible) return;
    n.ticketAnim = { t: 0, mesh: tk, home: tk.position.clone(), scale: tk.scale.x };
  }

  _updateTicketAnim(n, dt) {
    const a = n.ticketAnim;
    a.t += dt;
    const m = a.mesh;
    // oyuncuya doğru uzanır (yarı yol), kısa bekler, sonra kesilip alınır (küçülerek kaybolur)
    const cam = this.game.camera.getWorldPosition(_v);
    const target = m.parent.worldToLocal(cam.clone());
    const dir = target.clone().sub(a.home);
    const reach = a.home.clone().addScaledVector(dir.normalize(), Math.min(0.5, target.distanceTo(a.home) * 0.45)); // kol boyu kadar uzatır
    const k = Math.min(1, a.t / 0.45);
    const e = k * k * (3 - 2 * k);
    m.position.copy(a.home).lerp(reach, e);
    m.lookAt(m.parent.localToWorld(target.clone()).setY(cam.y));
    const fade = a.t > 0.9 ? Math.max(0, 1 - (a.t - 0.9) / 0.3) : 1;
    m.scale.setScalar(a.scale * fade);
    if (a.t >= 1.2) {
      m.visible = false;
      m.position.copy(a.home);
      m.rotation.set(0, 0, 0);
      m.scale.setScalar(a.scale);
      n.ticketAnim = null;
    }
  }

  /** Elde adisyon kağıdı yoksa yedek rulodan bir bilet harcanır */
  _usePad() {
    if (this.held?.type === 'ticketPad' || !(this.spareTickets > 0)) return;
    this.spareTickets--;
    if (!this.spareTickets) this.popup('Yedek adisyon rulosu bitti', 'hint');
  }

  _punchTourTicket(n) {
    this._usePad();
    this._issueTicket(n);
    this._handOverTicket(n);
    this.game.sfx.ticketPunch?.();
    this.openDialog(n, pick(['Sağ olun kaptan, iyi yolculuklar!', 'Teşekkürler kaptan, rüyalarınız güzel olsun.', 'Sağ olun, iyi yolculuklar.']), []);
    this._finishTourTicket(n);
  }

  /** Bilet turundaki bir yolcunun bileti kesildi: tur sayacı ilerler, bitince görev tamamlanır */
  _finishTourTicket(n) {
    const t = this.tour;
    n.ticketPending = false;
    n.ticketChecked = true;
    if (!n.request) n.bubble.visible = false;
    if (!t) return;
    t.data.done++;
    if (t.data.done >= t.data.total) {
      this.completeTask(t, 150 + 60 * t.data.total, { text: `Bilet turu tamam (${t.data.total} yolcu)` });
      this.tour = null;
    }
  }

  /** Tur süresi doldu: kesilmeyenler biletsiz kalır, memnuniyetleri biraz düşer */
  _failTicketTour(t) {
    const left = t.data.npcs.filter((n) => n.ticketPending);
    for (const n of left) {
      n.ticketPending = false;
      n.ticketChecked = true;
      n.happy = (n.happy ?? 1) - 0.15;
      if (!n.request) n.bubble.visible = false;
    }
    this.failTask(t, `Bilet turu yetişmedi: ${left.length} yolcu biletsiz kaldı`);
    this.tour = null;
  }

  /** Trendeki boş koltuk sayısı */
  freeSeats() {
    let n = 0;
    for (const v of this.interior.allViews) for (const s of v.seats || []) if (!s.npc && !s.player) n++;
    return n;
  }

  // ---------------------------------------------------------------------- durak hediyesi
  /** Durak görevlisi trenin kapısına bir hediye sandığı bırakır (ilk yolcu vagonu, yoksa kazan dairesi) */
  _spawnGift(stop) {
    this._removeGift();
    const L = this.interior.layout;
    const car = L.passengerCars[0] || L.carOfType('boiler');
    const view = this.interior.viewOf(car);
    if (!view) return;
    const len = car.len;
    const box = new THREE.Group();
    box.add(kit.mesh([
      part(PRIM.box, 0x8a5a3a, { p: [0, 0.16, 0], s: [0.5, 0.32, 0.36] }),
      part(PRIM.box, 0x6a4028, { p: [0, 0.34, 0], s: [0.54, 0.06, 0.4] }), // kapak
      part(PRIM.box, 0xe2b45c, { p: [0, 0.2, 0], s: [0.07, 0.34, 0.37] }), // pirinç kuşak
      part(PRIM.box, 0xe2b45c, { p: [0, 0.2, 0], s: [0.51, 0.34, 0.07] }),
      part(PRIM.box, 0xe2b45c, { p: [0, 0.38, 0.19], s: [0.08, 0.06, 0.02] }), // kilit
    ]));
    const glow = kit.halo(0xffd36b, 1.1, 0.55);
    glow.position.y = 0.3;
    box.add(glow);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._bubble('🎁'), transparent: true }));
    tag.scale.set(0.4, 0.4, 1);
    tag.position.y = 0.8;
    box.add(tag);
    box.position.set(0.45, F, -len / 2 + 0.9);
    view.group.add(box);
    box.userData.interact = { kind: 'gift' };
    this.gift = { id: stop.gift, box, view, glow };
    this.popup(`Durak görevlisi bir hediye bıraktı: ${STOP_GIFTS[stop.gift].name} (${this._carLabel(car)})`, 'gold');
  }

  _removeGift() {
    if (!this.gift) return;
    this.gift.view.group.remove(this.gift.box);
    this.gift = null;
  }

  _openGift() {
    const g = this.game;
    const id = this.gift?.id;
    if (!id) return;
    const info = STOP_GIFTS[id];
    switch (id) {
      case 'heal':
        if (g.health.lives < g.health.maxLives) g.health.heal(1);
        else g.earnPrisms(2, 'other');
        break;
      case 'shield':
        g.health.addShield(1);
        break;
      case 'prisms':
        g.earnPrisms(3, 'other');
        break;
      case 'coal':
        this.coal = addSack(this.coal, 0, this._coalMax());
        break;
      default:
        break;
    }
    g.run.stations = (g.run.stations || 0) + 1;
    g.sfx.chime();
    g.sfx.sparkle();
    this.gift.box.getWorldPosition(_v);
    g.particles.glow.emit({ x: _v.x, y: _v.y + 0.4, z: _v.z, count: 24, speed: 2.5, dir: [0, 2, 0], spread: [0.8, 0.6, 0.8], color: 0xffd36b, color2: 0xffffff, life: 0.9, size: 0.12, gravity: -1 });
    this.popup(`${info.icon} ${info.name}: ${info.desc}`, 'big');
    this.journalNote('🎁', `Durak hediyesi: ${info.name}`, false);
    this._removeGift();
  }

  // ---------------------------------------------------------------------- satıcı (peron büfesi; bkz. gameplay/Kiosk.js)
  /** Büfe satıcısıyla konuş: menüde fiyat yok, fiyatlar büfenin duvar tabelasında */
  _talkToVendor(v, sel = 0, line = null) {
    v.buys ??= {};
    const options = VENDOR_ITEMS.map((it, idx) => ({
      icon: it.icon,
      text: it.name,
      detail: it.effect,
      sub: it.id === 'coal' && !v.freeCoal && freeCoalSack(this.coal, this.game.biz.balance) ? '0 ◆' : undefined, // bakiye yok + stok yok: durak başına bir çuval bedava
      ...itemGuide(it, { freeCoal: it.id === 'coal' && !v.freeCoal && freeCoalSack(this.coal, this.game.biz.balance), sack: COAL.sackShovels + fxAdd(this.game.biz.fx, 'sackExtra'), roll: 4 + fxAdd(this.game.biz.fx, 'roll'), medkits: 1 + fxAdd(this.game.biz.fx, 'medkit'), teas: 1 + fxAdd(this.game.biz.fx, 'teaServe'), blankets: 1 + fxAdd(this.game.biz.fx, 'blanketServe') }),
      fn: () => this._vendorBuy(v, it, idx),
    }));
    const biz = this.game.biz; // koçan teslimi gişede (bkz. _talkToClerk)
    let tabStart = 0;
    const tagTab = (t) => {
      for (let i = tabStart; i < options.length; i++) options[i].tab = t;
      tabStart = options.length;
    };
    const types = this.interior.layout.cars.map((c) => c.type);
    // Büfe: yemekli vagon varsa çay / sandviç paketi (stok Nuri'den alınır; tezgâh malı)
    if (types.includes('dining')) {
      BUFFET_KINDS.forEach((kind, i) => {
        const idx = options.length;
        const price = biz.buffetPrice(kind); // ağaç: toptan büfe
        const stock = biz.buffet[kind];
        options.push({
          icon: BUFFET_ICON[kind],
          text: `${BUFFET_NAME[kind]} ×${BUSINESS.buffet.pack}`,
          group: i === 0 ? 'Büfe' : null,
          sub: `${price} ◆`,
          sub2: `Stok ${stock}`,
          detail: '',
          html: `<span><b class="wg-price">${price} ◆</b></span><span>${BUFFET_ICON[kind]} ${stock}</span>`,
          cta: 'Satın al',
          ...buffetGuide(kind, { name: BUFFET_NAME[kind], pack: BUSINESS.buffet.pack, price, stock, max: BUSINESS.buffet.max, sale: buffetSale(kind), balance: biz.balance }),
          disabled: biz.balance < price || stock + BUSINESS.buffet.pack > BUSINESS.buffet.max,
          fn: () => this._vendorBuyBuffet(v, kind, idx),
        });
      });
    }
    tagTab('hesap');
    // Hat: rotalar (yalnızca durakta seçilir; kilitliler soluk kart + kilit nedeni)
    ROUTE_ORDER.forEach((id, i) => {
      const r = ROUTES[id];
      const chk = canSelect(id, biz, types);
      const cur = biz.route === id;
      const idx = options.length;
      const mul = `×${String(r.fare).replace('.', ',')}`;
      const lock = chk.ok ? '' : `🔒 ${lockIcon(chk)}`;
      options.push({
        icon: r.icon,
        text: r.name,
        group: i === 0 ? 'Hat' : null,
        sub: cur ? `✔ ${r.stops} durak` : `${r.stops} durak`,
        sub2: lock || `◆ ${mul}`,
        detail: '',
        html: `<span>${cur ? '✔ ' : ''}${r.stops} 🚉 · ◆ ${mul}</span>${lock ? `<span>${lock}</span>` : ''}`,
        cta: 'Seç',
        ...routeGuide(r, { chk, cur, atStop: !!this.stopStation, reputation: biz.reputation }),
        disabled: !chk.ok || cur || !this.stopStation,
        fn: () => this._vendorSelectRoute(v, id, idx),
      });
    });
    tagTab('hat');
    // Vagon Deposu: katalogdaki vagonlar (yalnızca satın alınabilenler aktif; diğerleri soluk kart + fiyat)
    CATALOG_ORDER.forEach((type, i) => {
      const w = WAGONS[type];
      const chk = canBuy(type, biz, types);
      const idx = options.length;
      const cap = capacityOf(type);
      const wp = wagonPrice(type, biz); // ağaç: vagon kampanyası
      const fmt = (x) => String(x).replace('.', ',');
      options.push({
        icon: w.icon,
        text: w.name,
        group: i === 0 ? 'Vagon Deposu' : null,
        sub: `${wp} ◆`,
        sub2: `${cap ? `${cap.icon} ${cap.n} · ` : ''}🔧 ${fmt(w.upkeep)}`,
        detail: '',
        html: `<span><b class="wg-price">${wp} ◆</b></span><span>${cap ? `${cap.icon} ${cap.n} · ` : ''}🔧 ${fmt(w.upkeep)} ◆</span>`,
        cta: 'Satın al',
        ...wagonGuide({ ...w, price: wp }, { chk, biz, B: BUSINESS }),
        disabled: !chk.ok,
        fn: () => this._vendorBuyWagon(v, type, idx),
      });
    });
    // Atölye: vagon ve lokomotif yükseltmeleri (kart: ikon, ad, seviye ●●○, fiyat)
    UPGRADE_ORDER.forEach((id, i) => {
      const u = UPGRADES[id];
      const lvl = biz.upgrades[id];
      const chk = canUpgrade(id, biz, types);
      const idx = options.length;
      const dots = '●'.repeat(lvl) + '○'.repeat(MAX_LEVEL - lvl);
      const lock = chk.reason === 'requires' ? '🔒 🍽' : '';
      const price = chk.price ?? null;
      options.push({
        icon: u.icon,
        text: u.name,
        group: i === 0 ? 'Atölye' : null,
        sub: dots,
        sub2: lock || (price == null ? 'MAX' : `${price} ◆`),
        detail: '',
        html: `<span>${dots}</span><span>${price == null ? 'MAX' : `<b class="wg-price">${price} ◆</b>`}${lock ? ` ${lock}` : ''}</span>`,
        cta: 'Yükselt',
        ...upgradeGuide(u, { lvl, max: MAX_LEVEL, chk, U: BUSINESS.upgrades, biz }),
        disabled: !chk.ok,
        fn: () => this._vendorUpgrade(v, id, idx),
      });
    });
    tagTab('depo');
    // Sözleşme: durakta 2 posta teklifi (itibar kilidi; en fazla 2 aktif)
    const stopNo = this.stopStation?.no;
    if (stopNo != null) {
      biz.offers(stopNo).forEach((o, i) => {
        const chk = canAccept(o, biz);
        const idx = options.length;
        const lock = chk.reason === 'reputation' ? `🔒 ⭐ ${chk.need}` : '';
        const name = this.game.stops.nameFor(o.toNo);
        options.push({
          icon: '📮',
          text: name,
          group: i === 0 ? 'Sözleşme' : null,
          sub: chk.reason === 'taken' ? `✔ ${o.k} durak` : `${o.k} durak`,
          sub2: lock || `${o.reward} ◆`,
          detail: '',
          html: `<span>${chk.reason === 'taken' ? '✔ ' : ''}${o.k} 🚉 · <b class="wg-price">${o.reward} ◆</b></span>${lock ? `<span>${lock}</span>` : ''}`,
          cta: 'Kabul',
          ...contractGuide(o, { name, chk }),
          disabled: !chk.ok,
          fn: () => this._vendorAcceptContract(v, o, idx),
        });
      });
    }
    tagTab('hat');
    // Personel: işe al / işten çıkar (maaş her varışta düşer)
    STAFF_ORDER.forEach((role, i) => {
      const s = STAFF[role];
      const hired = !!biz.staff[role];
      const chk = canHire(role, biz, types);
      const idx = options.length;
      const wage = String(s.wage).replace('.', ',');
      const lock = staffLockIcon(chk) ? `🔒 ${staffLockIcon(chk)}` : '';
      options.push({
        icon: s.icon,
        text: s.name,
        group: i === 0 ? 'Personel' : null,
        sub: hired ? `✔ ${wage} ◆` : `${wage} ◆`,
        sub2: lock || '/ varış',
        detail: '',
        html: `<span>${hired ? '✔ ' : ''}<b class="wg-price">${wage} ◆</b></span>${lock ? `<span>${lock}</span>` : ''}`,
        cta: hired ? 'İşten çıkar' : 'İşe al',
        ...staffGuide(s, { hired, chk, work: STAFF_WORK, biz }),
        disabled: !hired && !chk.ok,
        fn: () => this._vendorStaff(v, role, idx),
      });
    });
    tagTab('personel');
    // İstasyon: bekleme salonu bir sonraki durağa inşa edilir (seviye ●●)
    {
      const name = this._loungeTarget()?.name;
      const lvl = name ? loungeLevel(biz.stations, name) : 0;
      const chk = name ? canInvest(name, biz) : { ok: false };
      const idx = options.length;
      const dots = '●'.repeat(lvl) + '○'.repeat(LOUNGE_MAX - lvl);
      const price = lvl >= LOUNGE_MAX ? null : Math.round(loungePrice(lvl) * fxMul(biz.fx, 'invest')); // ağaç: müteahhit indirimi
      options.push({
        icon: '🪑',
        text: 'Bekleme salonu',
        group: name ? `→ ${name}` : 'İstasyon',
        sub: dots,
        sub2: price == null ? 'MAX' : `${price} ◆`,
        detail: '',
        html: `<span>${dots}</span><span>${price == null ? 'MAX' : `<b class="wg-price">${price} ◆</b>`}</span>`,
        cta: 'Yatırım yap',
        ...loungeGuide({ name, lvl, max: LOUNGE_MAX, price, boost: BUSINESS.stations.lounge.boost, chk, balance: biz.balance }),
        disabled: !chk.ok,
        fn: () => this._vendorInvest(v, idx),
      });
      tagTab('istasyon');
    }
    const tabs = [
      { id: 'hesap', icon: '🛒', text: 'Tezgâh' },
      { id: 'hat', icon: '🛤️', text: 'Hat' },
      { id: 'depo', icon: '🏭', text: 'Depo' },
      { id: 'personel', icon: '👷', text: 'Personel' },
      { id: 'istasyon', icon: '🚉', text: 'İstasyon' },
    ];
    this.openDialog(v, line ?? `Hoş geldiniz kaptan! Kömür, ilaç, battaniye, fener… ne lazımsa.`, options, { catalog: true, sel, tabs, tab: options[sel]?.tab });
  }

  /** Hat: rota seç (yalnızca durakta; sonraki duraktan itibaren geçerli). Kalıcı kayıt hemen yazılır. */
  _vendorSelectRoute(v, id, idx) {
    const g = this.game;
    const types = this.interior.layout.cars.map((c) => c.type);
    if (!this.stopStation || !g.biz.selectRoute(id, types)) {
      g.sfx.invalid();
      return this._talkToVendor(v, idx);
    }
    g.persistBusiness();
    g.sfx.chime();
    this._talkToVendor(v, idx, 'Yolunuz açık olsun kaptan.');
  }

  /** Vagon Deposu: yolcu vagonu satın al. Trene fiziksel eklenir, business.cars güncellenir, bakiye düşer, kalıcı kayıt hemen yazılır. */
  _vendorBuyWagon(v, type, idx) {
    const g = this.game;
    const types = this.interior.layout.cars.map((c) => c.type);
    const r = this.stopStation ? buy(type, g.biz, types, () => !!g.unlockCar(type)) : { ok: false }; // yalnızca durakta
    if (!r.ok) {
      g.sfx.invalid();
      return this._talkToVendor(v, idx);
    }
    g.persistBusiness();
    g.sfx.chime();
    v.kiosk?.react('happy', 2);
    this.journalNote('🚃', `${WAGONS[type].name} alındı (${r.price} ◆)`, false);
    this._talkToVendor(v, idx, 'Hayırlı olsun kaptan.');
  }

  /** Atölye: yükseltme satın al (yalnızca durakta). Görsel ipuçları hemen güncellenir. */
  _vendorUpgrade(v, id, idx) {
    const g = this.game;
    const types = this.interior.layout.cars.map((c) => c.type);
    if (!this.stopStation || !g.biz.upgrade(id, types)) {
      g.sfx.invalid();
      return this._talkToVendor(v, idx);
    }
    this.interior.setUpgrades(g.biz.upgrades);
    g.persistBusiness();
    g.sfx.chime();
    v.kiosk?.react('happy', 2);
    this.journalNote(UPGRADES[id].icon, `${UPGRADES[id].name} seviye ${g.biz.upgrades[id]}`, false);
    this._talkToVendor(v, idx, 'Hayırlı olsun kaptan.');
  }

  /** Bekleme salonunun inşa edileceği durak: bulunulan duraktan sonraki */
  _loungeTarget() {
    if (!this.stopStation) return null;
    const no = this.stopStation.no + 1;
    return { no, name: this.game.stops.nameFor(no) };
  }

  /** İstasyon yatırımı: bekleme salonu bir sonraki durağa inşa edilir (durak adına göre kalıcı) */
  _vendorInvest(v, idx) {
    const g = this.game;
    const target = this._loungeTarget();
    const name = target?.name;
    if (!name || !g.biz.investStation(name)) {
      g.sfx.invalid();
      return this._talkToVendor(v, idx);
    }
    g.persistBusiness();
    g.sfx.chime();
    v.kiosk?.react('happy', 2);
    this.journalNote('🪑', `${name}: bekleme salonu ${g.biz.stationLevel(name)}`, false);
    // sonraki durak önceden oluşturulduysa kulübe ve ek yolcular ona şimdi eklenir; değilse oluşturulurken işler
    const next = g.stops.stops.find((s) => s.no === target.no);
    if (next) g.stops.applyLounge(next);
    this.popup(`🪑 Bekleme salonu ${name} Durağı'na inşa edilecek`, 'gold');
    this._talkToVendor(v, idx, `Bekleme salonu ${name} Durağı'na inşa edilecek kaptan.`);
  }

  /** Sözleşme kabul: kalıcı kayıt hemen yazılır */
  _vendorAcceptContract(v, o, idx) {
    const g = this.game;
    if (!this.stopStation || !g.biz.acceptContract(o)) {
      g.sfx.invalid();
      return this._talkToVendor(v, idx);
    }
    g.persistBusiness();
    g.sfx.chime();
    this._talkToVendor(v, idx, 'Postayı emanet ettim kaptan.');
  }

  /** Personel: işe al ya da işten çıkar (kalıcı kayıt hemen yazılır) */
  _vendorStaff(v, role, idx) {
    const g = this.game;
    const types = this.interior.layout.cars.map((c) => c.type);
    const ok = g.biz.staff[role] ? g.biz.fire(role) : g.biz.hire(role, types);
    if (!ok) {
      g.sfx.invalid();
      return this._talkToVendor(v, idx);
    }
    g.persistBusiness();
    g.sfx.chime();
    this._talkToVendor(v, idx, g.biz.staff[role] ? 'Hayırlı olsun kaptan.' : 'Anlaştık kaptan.');
  }

  /** Büfe paketi (5 adet çay / sandviç): bakiyeden malzeme gideri olarak düşer, stok kalıcı kayda yazılır */
  _vendorBuyBuffet(v, kind, idx) {
    const g = this.game;
    if (!g.biz.buyBuffet(kind)) {
      g.sfx.invalid();
      return this._talkToVendor(v, idx);
    }
    g.persistBusiness();
    g.sfx.chime();
    this._talkToVendor(v, idx, 'Hayırlı olsun kaptan.');
  }

  /** Sefer tablosu (metin yok, sayı var): yalnızca dolu satırlar + net. */
  _tripTableHtml(t, open) {
    if (!t) return '<span>—</span>';
    const NAMES = { tickets: 'Bilet', tips: 'Bahşiş', food: 'Yemek', contract: 'Sözleşme', other: 'Diğer', fuel: 'Yakıt', water: 'Su', supplies: 'Malzeme', maintenance: 'Bakım', repair: 'Onarım', staff: 'Personel', refund: 'İade' };
    const fmt = (x) => String(Math.round(x * 100) / 100);
    const rows = [];
    for (const [k, v] of Object.entries(t.income)) if (v) rows.push(`<tr><td>${NAMES[k]}</td><td class="pos">+${fmt(v)}</td></tr>`);
    for (const [k, v] of Object.entries(t.expense)) if (v) rows.push(`<tr><td>${NAMES[k]}</td><td class="neg">−${fmt(v)}</td></tr>`);
    const fmtR = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
    const repRow = t.rep ? `<tr><td>⭐</td><td class="${t.rep < 0 ? 'neg' : 'pos'}">${t.rep < 0 ? '−' : '+'}${fmtR(Math.abs(t.rep))}</td></tr>` : '';
    const head = `<span class="trip-head">${open ? '🎫' : '✔'} ${t.completed ?? 0}${t.late ? ` · ⏱ ${t.late}` : ''}${t.voided ? ` · ✖ ${t.voided}` : ''}</span>`;
    return `<div class="trip">${head}<table>${rows.join('')}${repRow}<tr class="net"><td>Net</td><td class="${t.net < 0 ? 'neg' : 'pos'}">${t.net < 0 ? '−' : '+'}${fmt(Math.abs(t.net))}</td></tr></table></div>`;
  }

  // ---------------------------------------------------------------------- gişe (sol peron; bkz. gameplay/TicketBooth.js)
  /** Gişe ekranı: teslim edilecek koçanlar, bu gişenin bilet başı alış fiyatı, geç kesintisi ve toplam ödeme. Tek düğme: Teslim et. */
  _talkToClerk(c, line = null) {
    const biz = this.game.biz;
    const can = biz.collectible > 0;
    const fmt = (x) => String(Math.round(x * 100) / 100).replace('.', ',');
    let html;
    if (can) {
      const p = biz.economy.preview(undefined, c.rate * fxMul(biz.fx, 'booth'));
      const n = p.completed + p.late;
      const each = n ? p.gross / n : 0;
      const voided = biz.voidedThisTrip || 0;
      const rows = [
        `<tr><td>Bilet</td><td>🎫 ${n}${p.late ? ` (⏱ ${p.late})` : ''}${voided ? ` · ✖ ${voided}` : ''}</td></tr>`,
        `<tr><td>Bilet başı</td><td class="pos">${fmt(each)} ◆</td></tr>`,
        p.refund ? `<tr><td>Geç kesintisi</td><td class="neg">−${fmt(p.refund)}</td></tr>` : '',
        `<tr class="net"><td>Toplam</td><td class="pos">+${fmt(p.collect)} ◆</td></tr>`,
      ];
      html = `<div class="trip booth-${c.rate >= 1.15 ? 'hi' : c.rate <= 0.92 ? 'lo' : 'mid'}"><table>${rows.join('')}</table></div>`;
    } else html = this._tripTableHtml(biz.lastTrip, false);
    const options = [{ icon: '🎫', text: 'Koçan teslimi', detail: '', html, cta: 'Teslim et', disabled: !can, fn: () => this._clerkSettle(c) }];
    this.openDialog(c, line ?? (can ? 'Buyurun kaptan, koçanları alayım.' : 'Teslim edilecek koçan yok kaptan.'), options, { catalog: true });
    if (this.dialog) {
      this.dialog.picked = true; // tek kart: ayrıntı paneli doğrudan açık
      this._renderDlgOpts();
    }
  }

  /** Koçanları gişede teslim et: bu gişenin oranıyla bakiyeye geçer, sefer defteri kapanır, kalıcı kayıt yazılır */
  _clerkSettle(c) {
    const g = this.game;
    const rep = g.biz.settle(c.rate * fxMul(g.biz.fx, 'booth')); // ağaç: gişe dostluğu
    if (!rep) {
      g.sfx.invalid();
      return this._talkToClerk(c);
    }
    g.persistBusiness();
    g.sfx.cashRegister?.(); // tek ses: kasa (zil ayrıca çalınmaz, çift/yankılı duyuluyordu)
    c.booth?.happy();
    c.booth?.payout();
    this.journalNote('🎫', `Gişe: +${Math.round(rep.income.tickets - rep.expense.refund)} ◆`, true);
    this._talkToClerk(c, 'Hesap tamam kaptan, iyi yolculuklar.');
  }

  _vendorBuy(v, it, idx) {
    const g = this.game;
    const freeCoal = it.id === 'coal' && !v.freeCoal && freeCoalSack(this.coal, g.biz.balance); // takılıp kalmasın: durak başına bir çuval bedava
    const price = freeCoal ? 0 : vendorPrice(it, v.buys[it.id] || 0);
    const again = (line) => this._talkToVendor(v, idx, line);
    if (['tea', 'blanket'].includes(it.id) && this.held) {
      g.sfx.invalid();
      return again('Eliniz dolu kaptan, önce elinizdekini bırakın.');
    }
    if (it.id === 'lantern' && this.lantern) {
      g.sfx.invalid();
      return again('Fener zaten sizde kaptan.');
    }
    if (g.biz.balance < price) {
      g.sfx.invalid();
      v.kiosk?.react('surprised', 1.5);
      return again('Ona prizman yetmiyor, tabelaya bir bak.');
    }
    if (freeCoal) v.freeCoal = true;
    else if (!g.biz.spend(price, it.id === 'coal' ? 'fuel' : 'supplies')) return again('Ona prizman yetmiyor, tabelaya bir bak.'); // bakiye eksiye düşmez
    g.persistBusiness(); // her harcamada kalıcı kayıt
    recordBuy(v.buys, it.id);
    switch (it.id) {
      case 'coal':
        this.coal = addSack(this.coal, fxAdd(g.biz.fx, 'sackExtra'), this._coalMax()); // çuval = +10 kürek kömür stoğu (ağaç: dolu çuval)
        g.sfx.coal({ throwIn: true });
        break;
      case 'medkit':
        this.spareMedkit = (this.spareMedkit || 0) + 1 + fxAdd(g.biz.fx, 'medkit');
        break;
      case 'tea':
        this.setHeld('tea');
        this.careLeft = 1 + fxAdd(g.biz.fx, 'teaServe'); // ağaç: termos (bir çay birden çok yolcuya)
        break;
      case 'blanket':
        this.setHeld('blanket');
        this.careLeft = 1 + fxAdd(g.biz.fx, 'blanketServe'); // ağaç: battaniye bohçası
        break;
      case 'ticketRoll':
        this.spareTickets = (this.spareTickets || 0) + 4 + fxAdd(g.biz.fx, 'roll');
        break;
      case 'lantern':
        this.lantern = true;
        break;
      case 'maskCrate':
        this.masks.addCrate();
        break;
      default:
        break;
    }
    g.sfx.ui({ kind: 'click' });
    v.kiosk?.react('happy', 2);
    v.kiosk?.redraw(); // fiyat artışı tabelada görünür
    this.journalNote('🛒', `${it.name} alındı (${price} ◆)`, false);
    again(it.thanks);
  }

  stationArrive(station) {
    this.stopStation = station;
    this.stopTimer = 6;
    const g = this.game;
    g.sfx.station();
    this.popup('Rüya Durağı — yolcular biniyor', 'big');
    const n = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const npc = this.addPassenger(Math.random() < 0.3 ? 'vip' : 'biome', g.world.currentId);
      if (npc) {
        npc.boardT = 0.001 + i * 0.6;
        npc.holder.visible = false;
        g.run.passengers++;
        g.sinceWagon++;
      }
    }
  }

  // ====================================================================== etkileşim
  _targets() {
    // İç mekândaki nesne sayısı küçük; her kare yeniden toplamak güvenli ve basit
    this._targetList = this.interior.interactables();
    return this._targetList;
  }

  markDirty() {
    this._dirty = true;
  }

  _findHover() {
    const cam = this.game.camera;
    cam.updateMatrixWorld();
    this.raycaster.setFromCamera({ x: 0, y: 0 }, cam);
    this.raycaster.far = PLAYER.reach + (this.held?.type === 'extinguisher' ? 1.2 : 0);
    const hits = this.raycaster.intersectObjects(this.platform.active ? this.platform.targets() : this._targets(), true);
    const found = [];
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.interact) o = o.parent;
      if (!o || !o.visible) continue;
      if (o.userData.interact.kind === 'passengerSeat') {
        // yalnızca koltuğun yanındayken (yakından) seçilir; uzaktan etkileşim ve imleç değişimi yok
        const st = o.userData.interact.seat;
        const fp = this.game.fps.pos;
        if (st.npc || st.player || h.distance > 1.5 || Math.abs(fp.u - (st.car.uCenter + st.z)) > 0.6) continue;
      } // dolu koltuk: arkasındaki yolcu seçilsin
      if (o.userData.interact.kind === 'npc') {
        // geniş figürler (cin dumanı, kuşak, kanat) yanındaki koltuğa taşar: yalnız gövde ekseni çevresindeki isabet sayılır
        o.getWorldPosition(this._hoverTmp ??= new THREE.Vector3());
        if (Math.hypot(h.point.x - this._hoverTmp.x, h.point.z - this._hoverTmp.z) > 0.34) continue;
      }
      found.push({ obj: o, info: o.userData.interact, dist: h.distance, point: h.point });
    }
    if (!found.length) return null;
    // Öncelik: kristal > (kristalı/isteği olan) pencere > diğerleri. Yolcunun gövdesi pencerenin önünü kapatmasın.
    const crystal = found.find((f) => f.info.kind === 'windowCrystal' && f.info.c.pane.open);
    if (crystal) return crystal; // pencere açıksa kristal her şeyden önce gelir (kapalıyken cam açılabilmeli)
    // İstenen pencere ile oyuncu arasında yalnızca yolcu gövdeleri / koltuk kutuları varsa (karşılıklı oturan iki yolcunun
    // arasından ya da üzerinden bakılan cam) pencere seçilir; arada başka bir etkileşim nesnesi varsa o önde kalır.
    const wanted = (f) => {
      if (f.info.kind !== 'window') return false;
      const p = f.info.pane;
      if (p.boarded || p.broken) return false;
      return this.crystals.some((c) => c.pane === p) || this.npcs.some((n) => n.task?.type === 'windowReq' && n.task.data?.pane === p);
    };
    const wi = found.findIndex(wanted);
    if (wi > 0 && found.slice(0, wi).every((f) => f.info.kind === 'npc' || f.info.kind === 'passengerSeat')) return found[wi];
    return found[0];
  }

  /** Etkileşim etiketi: yalnızca nesnenin adı (null = etkileşim yok). Ne yapılacağı nesneden anlaşılır. */
  labelFor(info) {
    const h = this.held?.type;
    switch (info.kind) {
      case 'lever':
        return `Makas Kolu · ${info.dir === 'L' ? 'Sol' : info.dir === 'R' ? 'Sağ' : 'Düz'}`;
      case 'throttle':
        return 'Gaz Kolu';
      case 'platformWater':
        return h === 'bucket' ? 'Bidonu doldur' : 'Su Çeşmesi';
      case 'waterTank':
        return h === 'bucketFull' ? 'Suyu dök' : 'Su Deposu';
      case 'bucketStand':
        return h === 'bucket' || h === 'bucketFull' ? 'Bidon Standı' : this.bucket.at === 'stand' ? 'Bidon' : null;
      case 'cord':
        return 'Düdük İpi';
      case 'cabSeat':
        return this.game.fps.seated ? null : 'Makinist Koltuğu';
      case 'passengerSeat':
        return this.game.fps.seated ? null : 'Koltuk';
      case 'firebox':
        return 'Kömür Kazanı';
      case 'coal':
        return h === 'shovelCoal' ? null : 'Kömür';
      case 'shovelStand':
        return h === 'shovel' || h === 'shovelCoal' ? 'Kürek Standı' : 'Kürek';
      case 'planks':
        return 'Tahta';
      case 'extinguisher': {
        const empty = this.hover?.obj?.userData.empty ?? info.empty;
        if (empty) return h === 'extinguisher' ? 'Söndürücü Standı' : null;
        return 'Yangın Söndürücü';
      }
      case 'window': {
        const p = info.pane;
        if (p.boarded && !p.broken) return null;
        return p.broken ? 'Kırık Pencere' : 'Pencere';
      }
      case 'windowCrystal':
        return 'Kristal';
      case 'lamp':
        return info.lamp.on ? null : 'Lamba';
      case 'telescope':
        return 'Teleskop';
      case 'cameraPickup':
        return h === 'camera' ? 'Fotoğraf Masası' : 'Fotoğraf Makinesi';
      case 'gramophone':
        return 'Gramofon';
      case 'suitcase':
        return 'Bavul';
      case 'npc': {
        const n = info.npc;
        if (n.ghost) return n.talked ? null : 'Hayalet Yolcu';
        // açık kısa diyalog (seçeneksiz) teslimi engellemesin: elde teslim edilecek şey varsa hedef seçilebilir kalır
        if (this.dialog?.npc === n && !(this.dialog.options.length === 0 && this._canDeliver(n))) return null;
        if (n.leaving) return null;
        if (!n.request && h !== 'tea') return n.name; // görevsiz yolcuyla da sohbet edilebilir
        return n.name;
      }
      case 'lostItem':
        return info.item.name;
      case 'medkit': {
        const empty = this.hover?.obj?.userData.empty;
        if (empty) return h === 'medkit' ? 'İlk Yardım Standı' : null;
        return 'İlk Yardım Çantası';
      }
      case 'ticketPad': {
        const empty = this.hover?.obj?.userData.empty;
        if (empty) return h === 'ticketPad' ? 'Adisyon Standı' : null;
        return 'Adisyon Kağıdı';
      }
      case 'stopSwitch':
        return 'Durak Şalteri';
      case 'buffetTea':
      case 'buffetSandwich': {
        const kind = info.kind === 'buffetTea' ? 'tea' : 'sandwich';
        return `Büfe · ${BUFFET_NAME[kind]} (${this.game.biz.buffet[kind]})`;
      }
      case 'booth':
        return this.dialog?.npc === info.c || !this.platform.vendorReach(info.c) ? null : `E — ${info.c.name}`;
      case 'vendor':
        return this.dialog?.npc === info.v || !this.platform.vendorReach(info.v) ? null : `E — ${info.v.name}`;
      case 'stowaway':
        return 'Kaçak Yolcu';
      case 'gift':
        return 'Hediye Sandığı';
      case 'platformBench':
        return this.game.fps.seated ? null : this.platform.benchFull(info.seat) ? 'Bank dolu' : 'Bank';
      case 'platformBoard':
        return 'Sefer Tablosu';
      case 'platformNpc':
        return info.w.name || null;
      case 'jamDoor':
        return 'Sıkışmış Kapı';
      case 'crowbarStand': {
        const empty = this.hover?.obj?.userData.empty;
        if (empty) return h === 'crowbar' ? 'Levye Standı' : null;
        return 'Levye';
      }
      case 'maskCrate':
        return this.masks.crate <= 0 ? 'Maske Kolisi (Boş)' : 'Maske Kolisi';
      case 'fire':
        return 'Yangın';
      case 'stove': {
        const s = this.stove;
        if (!s.panOnStove) return h === 'pan' ? 'Ocak · tavayı koy' : 'Ocak';
        if (!s.busy) return h === 'ingredient' ? 'Tava · malzemeyi koy' : 'Tava';
        if (!s.ready) return `Tava · ${s.added.length}/${s.recipe.ingredients.length} malzeme`;
        if (heatFrom(this.pressure / BOILER.max) <= 0) return 'Tava · ocak soğuk — kazanı besle!';
        return `Tava · ${s.recipe.name} %${Math.round(s.doneness * 100)} — E: tabağı al`;
      }
      case 'stoveCabinet':
        return this._kitchen()?.cab.open ? 'Dolabı kapat' : 'Dolabı aç';
      case 'pan':
        return 'Tava';
      case 'pantryDoor':
        return this._kitchen()?.pantry.open ? 'Malzeme dolabını kapat' : 'Malzeme dolabını aç';
      case 'pantryShelf':
        return h === 'ingredient' ? 'Malzeme dolabı' : null;
      case 'ingredient': {
        const ing = ingredientById(info.id);
        const t = this._noteOrder();
        const need = !!t && recipeById(t.data.recipeId).ingredients.includes(info.id) && !(this.stove.busy && this.stove.added.includes(info.id));
        return ing ? ing.name + (need ? ' ✓' : '') : null;
      }
      case 'recipeNote':
        return 'Tarif notu';
      default:
        return null;
    }
  }

  /** Sağ tık: mutfak hedeflerinde tava/malzeme işlemleri; diğer yerlerde eski davranış (eşyayı yerine geri koy) */
  secondary() {
    if (this._closeNoteCard()) return;
    const hv = this.hover;
    if (!hv || this.dialog?.options.length || this.telescope) return;
    if (KITCHEN_KINDS.has(hv.info.kind)) this._secondaryKitchen(hv.info.kind);
    else this.putBack();
  }

  /** Sağ tık: eldeki eşya, bakılan kendi yerine (stand/koli/masa) yakındaysa geri konur; uzaktan konmaz */
  putBack() {
    const h = this.held?.type;
    const hv = this.hover;
    if (!h || !hv || this.dialog?.options.length || this.telescope) return;
    const home = { mask: 'maskCrate', plank: 'planks', crowbar: 'crowbarStand', extinguisher: 'extinguisher', medkit: 'medkit', ticketPad: 'ticketPad', shovel: 'shovelStand', shovelCoal: 'shovelStand', bucket: 'bucketStand', bucketFull: 'bucketStand', camera: 'cameraPickup', snackTea: 'buffetTea', snackSandwich: 'buffetSandwich' }[h];
    if (!home || hv.info.kind !== home) return;
    if (h === 'mask') return this.masks.deposit();
    if (h === 'bucket' || h === 'bucketFull') return this._putBucketBack();
    if (h === 'plank') {
      this.setHeld(null);
      this.game.sfx.ui({ kind: 'back' });
      return;
    }
    if (['crowbar', 'extinguisher', 'medkit', 'ticketPad'].includes(h) && !hv.obj.userData.empty) return; // dolu standa asılmaz
    this.interact(); // standın mevcut geri koyma davranışı
  }

  /** Eldeki eşyanın HUD adı: "Levye", "Maske", "2x Maske" */
  heldLabel() {
    const h = this.held?.type;
    if (!h) return '';
    if (h === 'mask') return this.masks.hand > 1 ? `${this.masks.hand}x Maske` : 'Maske';
    if (h === 'shovelCoal') return 'Kürek';
    if (h === 'bucketFull') return 'Bidon (dolu)';
    if (h === 'lostItem') return this.held.data?.kind?.label || ITEM_NAMES.lostItem;
    if (h === 'ingredient') return ingredientById(this.held.data?.id)?.name || ITEM_NAMES.ingredient;
    if (h === 'dish') return recipeById(this.held.data?.recipeId).name;
    return ITEM_NAMES[h] || h;
  }

  /** E / sol tık */
  interact() {
    const g = this.game;
    if (this._closeNoteCard()) return; // büyütülmüş not açıkken tık yalnızca notu kapatır
    if (this.dialog?.story) return; // sohbet açıkken E seçenek seçmez: fareyle tıkla ya da 1–4
    if (this._dialogKey(0)) return;
    if (this.telescope) {
      this._exitTelescope();
      return;
    }
    const hv = this.hover;
    if (this.held?.type === 'camera' && (!hv || hv.info.kind !== 'cameraPickup')) {
      this._takePhoto();
      return;
    }
    if (this.platform.interact(hv)) return; // peron: inme/binme, bank, sefer tablosu
    if (!hv) return;
    const info = hv.info;
    const h = this.held?.type;
    switch (info.kind) {
      case 'lever':
        this.setLever(info.dir);
        break;
      case 'throttle':
        this.setThrottle(info.level);
        break;
      case 'cord':
        g.blowWhistle();
        this._pullCord(hv.obj);
        break;
      case 'passengerSeat': {
        const s = info.seat;
        if (!g.fps.seated && !s.npc && !s.player) {
          // koltuğun baktığı yöne oturur; kalkınca koltuk yine yolculara açılır
          g.fps.sit({ u: s.car.uCenter + s.z, v: s.x, eye: 1.5, yaw: Math.cos(s.facing) > 0 ? Math.PI : 0 });
          s.player = true;
          this.playerSeat = s;
          g.sfx.ui({ kind: 'click' });
        }
        break;
      }
      case 'cabSeat':
        if (!g.fps.seated) {
          g.fps.sit({ u: info.u, v: info.v });
          g.sfx.ui({ kind: 'click' });
        }
        break;
      case 'firebox':
        // kapak açılır, kürekteki kömür içeri atılır, kapak kapanır (animasyon _updateStoke'ta)
        if (h === 'shovelCoal' && !this._stoke) {
          const view = this.interior.viewOf(this.interior.layout.carOfType('boiler'));
          if (view?.fireDoor) {
            this._stoke = { t: 0, view, thrown: false };
            g.sfx.ui({ kind: 'click' });
          } else this._feedBoiler();
        }
        break;
      case 'shovelStand':
        if (h === 'shovel' || h === 'shovelCoal') {
          this.standCoal = h === 'shovelCoal'; // kömür kürekte kalır
          this.setHeld(null); // kürek standına döner
          g.sfx.ui({ kind: 'back' });
        } else if (!h) {
          const full = !!this.standCoal;
          this.standCoal = false;
          this.setHeld(full ? 'shovelCoal' : 'shovel');
          g.sfx.ui({ kind: 'click' });
        }
        break;
      case 'bucketStand': {
        const r = !h && !this._fill && !this._pour ? takeBucket(this.bucket) : null; // alma: E / sol tık; bırakma yalnızca sağ tık (putBack)
        if (r) {
          this.bucket = r;
          this._syncBucketHeld();
          g.sfx.ui({ kind: 'click' });
        }
        break;
      }
      case 'waterTank':
        this._pourIntoTank();
        break;
      case 'coal':
        if (h === 'shovel') {
          const r = takeCoal(this.coal); // her kürek stoktan 1 düşer
          if (!r.ok) {
            g.sfx.invalid();
            break;
          }
          this.coal = r.stock;
          this.setHeld('shovelCoal');
          g.sfx.coal();
          g.sfx.ui({ kind: 'click' });
        }
        break;
      case 'planks':
        if (!h) this.setHeld('plank');
        break;
      case 'extinguisher': {
        const st = hv.obj;
        if (!h && !st.userData.empty) {
          st.userData.empty = true;
          this.setHeld('extinguisher', st);
          g.sfx.ui({ kind: 'click' });
        } else if (h === 'extinguisher' && st.userData.empty) {
          st.userData.empty = false; // herhangi bir boş söndürücü standına asılabilir
          this.setHeld(null);
          g.sfx.ui({ kind: 'back' });
        }
        break;
      }
      case 'window': {
        const p = info.pane;
        if (p.broken && h === 'plank') {
          this._boardWindow(p);
          this.setHeld(null);
        } else if (!p.broken && !p.boarded) {
          p.open = p.open ? 0 : 1;
          g.sfx.ui({ kind: p.open ? 'click' : 'back' });
        }
        break;
      }
      case 'windowCrystal': {
        const c = info.c;
        if (!c.pane.open) {
          break;
        }
        this._collectWindowCrystal(c);
        break;
      }
      case 'lamp':
        if (!info.lamp.on) {
          this.interior.setLamp(info.lamp, true);
          g.scoring.add(80, { useCombo: false });
          g.sfx.ui({ kind: 'click' });
          const { on, all } = this.interior.lampsLit;
          if (this.darkTask && on >= all) {
            this.completeTask(this.darkTask, 400, { text: 'Bütün lambalar yandı' });
            this.darkTask = null;
          }
        }
        break;
      case 'telescope':
        this._enterTelescope(info.scope);
        break;
      case 'cameraPickup':
        if (!h) this.setHeld('camera');
        else if (h === 'camera') {
          this.setHeld(null); // masasına geri konur
          g.sfx.ui({ kind: 'back' });
        }
        break;
      case 'gramophone': {
        const id = g.music.playForBiome(g.world.currentId, 2);
        g.run.gramophone = (g.run.gramophone || 0) + 1;
        this.popup(`♫ ${TRACKS[id]?.name || 'Plak değişti'}`, 'hint');
        break;
      }
      case 'suitcase':
        if (!h) {
          info.suit.obj.visible = false;
          info.suit.carried = true;
          this._setSuitHighlight(info.suit, 0);
          this.setHeld('suitcase', info.suit);
        }
        break;
      case 'npc': {
        const n = info.npc;
        if (this.masks.phase === 'collect' && n.masked && !n.ghost && !n.leaving && !n.boarding && this.masks.collect(n)) break; // biyom sonrası: maskeyi geri al
        if (this.held?.type === 'mask' && !n.ghost && !n.leaving && !n.boarding) {
          this.masks.apply(n); // maske yüze uzanır, yolcu başını eğer, baş çapasına maske geçer
          break;
        }
        if (!n.ghost && n.act) {
          if (this.life.scold(n)) break; // gezinen yolcu: ışınlanmadan koşar adım koltuğuna döner
          // uyuyan yolcu önce yumuşakça doğrulur; kızgınlık ve konuşma animasyon bitince başlar
          if (this.life.wake(n, () => this._wokenGrumpy(n))) break;
        }
        if (n.ghost && !n.talked) {
          n.talked = true;
          g.run.ghosts = (g.run.ghosts || 0) + 1;
          g.earnPrisms(1, 'other');
          g.scoring.add(400);
          g.sfx.passenger({ variant: 'ghost', combo: g.scoring.combo });
          this.popup('Hayalet: "Rüyanı unutma…" +Prizma', 'whistle');
          if (this.ghostTask && this.npcs.filter((x) => x.ghost).every((x) => x.talked)) {
            this.completeTask(this.ghostTask, 600, { text: 'Hayaletler huzur buldu' });
            this.ghostTask = null;
          }
        } else if (!n.ghost && !n.leaving) {
          this._talkTo(n);
        }
        break;
      }
      case 'lostItem':
        if (!h) {
          info.item.obj.visible = false;
          info.item.carried = true;
          this.setHeld('lostItem', info.item);
          g.sfx.ui({ kind: 'click' });
        }
        break;
      case 'ticketPad': {
        const st = hv.obj;
        if (!h && !st.userData.empty) {
          st.userData.empty = true;
          this.setHeld('ticketPad', st);
          g.sfx.ui({ kind: 'click' });
        } else if (h === 'ticketPad' && st.userData.empty) {
          st.userData.empty = false;
          this.setHeld(null);
          g.sfx.ui({ kind: 'back' });
        }
        break;
      }
      case 'medkit': {
        const st = hv.obj;
        if (!h && !st.userData.empty) {
          st.userData.empty = true;
          this.setHeld('medkit', st);
          g.sfx.ui({ kind: 'click' });
        } else if (h === 'medkit' && st.userData.empty) {
          st.userData.empty = false;
          this.setHeld(null);
          g.sfx.ui({ kind: 'back' });
        }
        break;
      }
      case 'stopSwitch':
        g.toggleStopSwitch();
        break;
      case 'gift':
        this._openGift();
        break;
      case 'maskCrate':
        this.masks.takeFromCrate();
        break;
      case 'crowbarStand': {
        const st = hv.obj;
        if (!h && !st.userData.empty) {
          st.userData.empty = true;
          this.setHeld('crowbar', st);
          g.sfx.ui({ kind: 'click' });
        } else if (h === 'crowbar' && st.userData.empty) {
          st.userData.empty = false;
          this.setHeld(null);
          g.sfx.ui({ kind: 'back' });
        }
        break;
      }
      case 'jamDoor':
        if (h === 'crowbar') this._startPry(info.car);
        else this.popup('Kapı sıkıştı — kazan dairesindeki levye gerekli', 'hint');
        break;
      case 'stove':
        this._useStove();
        break;
      case 'stoveCabinet':
        this._toggleDoors('cab');
        break;
      case 'pan':
        if (this._kitchen()?.cab.open) this._takePan(); // kapanırken alınmaz
        break;
      case 'pantryDoor':
        this._toggleDoors('pantry');
        break;
      case 'pantryShelf':
        break;
      case 'ingredient':
        if (this._kitchen()?.pantry.open) this._takeIngredient(info.id);
        break;
      case 'recipeNote':
        this._showNoteCard();
        break;
      case 'buffetTea':
      case 'buffetSandwich':
        this._useBuffet(info.kind === 'buffetTea' ? 'tea' : 'sandwich');
        break;
      case 'stowaway': {
        const st = info.st;
        if (st.flees > 0) {
          st.flees--;
          const from = st.view;
          this._placeStowaway(st, from);
          g.sfx.stowawayFlee();
          this.popup(`Kaçtı! Şimdi ${this._carLabel(st.view.car).toLowerCase()} içinde`, 'warn');
        } else {
          this.completeTask(st.task, 450, { text: 'Kaçak yolcu yakalandı, bileti kesildi' });
          this._removeStowaway();
        }
        break;
      }
      default:
        break;
    }
  }

  _resolveRequest(n, pts, text) {
    n.helped = (n.helped || 0) + 1;
    const pointsMul = n.variant === 'vip' ? 2 : n.variant === 'rare' ? 3 : 1;
    this.completeTask(n.task, pts * pointsMul, { text });
    n.request = null;
    n.task = null;
    n.bubble.visible = false;
    n.askIn = 25 + Math.random() * 30;
  }

  _collectWindowCrystal(c) {
    const g = this.game;
    c.view.group.remove(c.obj);
    this.crystals = this.crystals.filter((x) => x !== c);
    g.run.crystals++;
    if (c.variant === 'prism') g.earnPrisms(1, 'other');
    g.scoring.add(c.variant === 'score' ? 600 : 300, { useCombo: false });
    g.sfx.crystal({ variant: c.variant });
    if (this.crystalTask && !this.crystals.length) {
      this.completeTask(this.crystalTask, 400, { text: 'Kristal avı tamam' });
      this.crystalTask = null;
    }
  }

  setLever(dir) {
    const g = this.game;
    const zone = g.switches.activeZone();
    if (!zone || !zone.windowOpen || zone.resolved) {
      this.lever = dir;
      this.interior.setLeverVisual(dir);
      g.sfx.invalid();
      return;
    }
    const lane = g.path.laneAt(zone.d);
    if (dir && !(zone.dirs[lane] || []).includes(dir)) {
      g.sfx.invalid();
      this.popup(dir === 'L' ? 'Bu makas sola gitmiyor' : 'Bu makas sağa gitmiyor', 'warn');
      return;
    }
    g.switches.setLever(dir, g.gameTime, g.trainD, g.speed, g.path);
    g.tutorial?.complete('lever');
    this.lever = dir;
    this.leverZone = zone;
    this.interior.setLeverVisual(dir);
    if (dir === null) g.sfx.decision({ dir: 'S' });
  }

  _enterTelescope(scope) {
    const g = this.game;
    this.telescope = scope;
    // göz merceği tüpün oda tarafındaki (+z) ucunun hemen arkası
    g.fps.lockedView = { object: scope, offset: new THREE.Vector3(0, 0.12, 0.75) };
    scope.visible = false; // tüp görüşü kapatmasın; yerine dairesel dürbün maskesi
    document.getElementById('scope-overlay')?.classList.remove('hidden');
    this._scopeReturn = { yaw: g.fps.yaw, pitch: g.fps.pitch };
    // cama dön ve camdan aşağı bak (vagon yerelinde -x yönü)
    g.fps.yaw = Math.PI / 2;
    g.fps.pitch = -0.18;
    g.fps.zoom = 1;
  }

  _exitTelescope() {
    const g = this.game;
    if (this.telescope) this.telescope.visible = true;
    this.telescope = null;
    document.getElementById('scope-overlay')?.classList.add('hidden');
    g.fps.lockedView = null;
    g.fps.zoom = 0;
    if (this._scopeReturn) {
      g.fps.yaw = this._scopeReturn.yaw;
      g.fps.pitch = this._scopeReturn.pitch;
      this._scopeReturn = null;
    }
  }

  _takePhoto() {
    const g = this.game;
    g.flash = Math.max(g.flash, 0.35);
    g.sfx.ui({ kind: 'click' });
    // Duvara mı çekiyor? Görüş ışını iç mekânda 3 m içinde opak bir yüzeye çarpıyorsa başarısız.
    this.raycaster.setFromCamera({ x: 0, y: 0 }, g.camera);
    this.raycaster.far = 3;
    const hits = this.raycaster.intersectObject(this.interior.root, true).filter((h) => !(h.object.material?.transparent) && h.object.visible);
    this.raycaster.far = PLAYER.reach;
    if (hits.length) {
      return;
    }
    if (this.photoTask) {
      const name = this.photoTask.data.name;
      const photos = (g.save.data.photos ||= []);
      if (!photos.includes(this.photoTask.data.event)) photos.push(this.photoTask.data.event);
      g.run.photos = (g.run.photos || 0) + 1;
      this.completeTask(this.photoTask, 500, { text: `Fotoğraf: ${name}` });
      this.photoTask = null;
      this.photoCooldown = 120 * PACE_SLOW; // eski: 120
    } else {
      g.scoring.add(30, { useCombo: false });
    }
  }

  // ====================================================================== güncelleme
  /** Yürüyen yolcunun kaymasız (u, v) konumu; yürümüyorsa null */
  _walkerPos(n) {
    if (n.ghost || !n.holder.visible) return null;
    const a = n.act;
    if (n.boarding) return n.boarding.phase >= 3 ? null : { u: n.view.car.uCenter + n.holder.position.z, v: n.holder.position.x }; // koltuk önünde dönüp oturan koridorda sayılmaz
    if (n.leaving && n.leaving.t >= 0) return { u: n.view.car.uCenter + n.holder.position.z, v: n.holder.position.x };
    if (a && (a.type === 'wander' || a.type === 'shop' || a.type === 'dine') && (a.phase === 'walk' || a.phase === 'back' || a.phase === 'stand' || a.phase === 'leave' || a.phase === 'dsit')) return { u: a.u, v: a.v };
    return null;
  }

  /** Karenin başı: önceki karenin yan kaymasını geri al ve konumları kaydet */
  _walkBegin() {
    for (const n of this.npcs) {
      if (n._sepOff) {
        n.holder.position.x -= n._sepOff;
        n._sepOff = 0;
      }
      const p = this._walkerPos(n);
      if (!p && n._sep) {
        n._sep.off = 0;
        n._sep.hold = false;
        n._sep.blocked = false;
      }
      n._ws = p ? { ...p, hx: n.holder.position.x, hz: n.holder.position.z } : null;
    }
  }

  /** Karenin sonu: yürüyenleri ayır (kenara çek / gerekirse beklet) */
  _walkEnd(dt) {
    const ws = [];
    this.npcs.forEach((n, i) => {
      const s = n._ws;
      n._ws = null;
      if (!s) return;
      const p = this._walkerPos(n);
      if (!p) return;
      n._sep ??= {};
      // yana çekilme payı: körükte/kapı eşiğinde yok, vagon ucuna yakın dar (duvara/kapı kasasına girmesin)
      const car = this.interior.layout.carAt?.(p.u);
      const edge = car ? Math.min(p.u - car.uStart, car.uEnd - p.u) : -1;
      const maxOff = edge < 0 ? 0 : edge < 0.9 ? 0.18 : 0.5;
      // öncelik: kapı kilidini tutan > koltuğuna yaklaşan binen > diğerleri (sırayla)
      const lk = this.game.stops.locks;
      const rank = i - (lk.owns(n) || lk.owns(n.boarding?.owner) ? 1000 : 0) - (n.boarding?.phase >= 2 ? 100 : 0);
      ws.push({ n, key: n, rank, u: p.u, v: p.v, pu: s.u, pv: s.v, hx: s.hx, hz: s.hz, side: n.seat?.side || 1, st: n._sep, maxOff });
    });
    if (!ws.length) return;
    separate(ws, dt);
    for (const w of ws) {
      const n = w.n;
      if (w.st.hold) {
        const a = n.act;
        n.holder.position.x = w.hx;
        n.holder.position.z = w.hz;
        if (!n.leaving && !n.boarding && a) {
          a.u = w.pu;
          a.v = w.pv;
        }
      }
      n._sepOff = w.st.off;
      n.holder.position.x += n._sepOff;
    }
  }

  update(dt) {
    const g = this.game;
    if (this.playerSeat && !g.fps.seated) {
      this.playerSeat.player = false; // oyuncu kalktı
      this.playerSeat = null;
    }
    this._walkBegin();
    this.platform.update(dt);
    // Basınç düşer; düşük basınçta görev
    // basınç durakta da (daha yavaş) düşer: beklemek bedava değil
    // tüketim: gaz kademesi × vagon sayısı; durakta beklerken rölanti
    const idle = this.stopTimer > 0;
    this.pressure = Math.max(0, this.pressure - BOILER.drainPerSec * dt * drainFactor(g.wagonCount(), g.autopilot ? NOTCH_COUNT - 1 : this.throttle, { idle, mul: g.drainMul() * (idle ? fxMul(g.biz.fx, 'idleDrain') : 1) }));
    this.water = waterAfter(this.water, g.speed * dt * fxMul(g.biz.fx, 'water')); // su mesafeyle azalır (duraklatınca update çalışmaz: tüketim ilerlemez)
    if (this.stopStation && g.speed < 0.5) this.water = Math.min(WATER.max, this.water + dt * fxAdd(g.biz.fx, 'stopWater')); // ağaç: pınar borusu (durakta depo kendiliğinden dolar; kazan dairesindeki su göstergesi yükselir)
    if (this.pressure < BOILER.lowThreshold && !this.tasks.some((t) => t.type === 'boiler')) {
      this.addTask('boiler', {}, 9999);
    }
    this._updateStaff(dt);
    this.interior.setPressure(this.pressure / BOILER.max);
    this.interior.setFuel(this.water / WATER.max, this.coal / COAL.start);

    // Makas kolu: yeni makas gelince kol DÜZ konumuna döner
    const zone = g.switches.activeZone();
    if (zone !== this.leverZone) {
      this.leverZone = zone;
      this.lever = zone?.decision || null;
      this.interior.setLeverVisual(this.lever);
    }

    // Görev süreleri
    for (const t of this.tasks.slice()) {
      if (t.type === 'boiler') {
        if (this.pressure >= BOILER.lowThreshold + 15) this.completeTask(t, 0, { combo: false, text: 'Basınç normal' });
        continue;
      }
      if (t.type === 'masks' || t.type === 'maskTrouble' || t.type === 'maskCollect') continue; // süreyi MaskSystem yönetir (biyoma kalan süre)
      t.left -= dt;
      if (t.left > 0) continue;
      switch (t.type) {
        case 'fire': {
          const f = t.data.fire;
          // yangın büyür: tren hasar alır, süre yenilenir
          t.left = t.duration;
          g.damageFromInside('fire');
          f.obj.scale.multiplyScalar(1.2);
          break;
        }
        case 'window':
          t.left = t.duration;
          g.scoring.comboReset();
          this.popup('Rüzgâr yolcuları üşüttü', 'warn');
          break;
        case 'ticketTour':
          this._failTicketTour(t);
          break;
        case 'stowaway':
          this.failTask(t, 'Kaçak yolcu gözden kayboldu');
          this._removeStowaway();
          break;
        case 'meal':
          this._mealTimeout(t);
          break;
        case 'ticket':
        case 'bag':
        case 'lost':
        case 'sick':
        case 'windowReq': {
          const n = t.data.npc;
          if (t.type === 'bag') this._removeSuitcase(t.data.suit);
          if (t.type === 'lost') this._removeLostItem(t.data.item);
          const msg = !t.data.accepted ? `${n.name} seslendi ama kimse gelmedi` : { bag: `${n.name} bavulunu bulamadı`, ticket: `${n.name} biletsiz kaldı`, lost: `${n.name} eşyasını bulamadı`, sick: `${n.name} hâlâ hasta`, windowReq: `${n.name} bunaldı` }[t.type];
          this.failTask(t, msg);
          if (n) {
            n.request = null;
            n.task = null;
            n.bubble.visible = false;
            n.askIn = 30 + Math.random() * 30;
            n.happy = Math.max(0, n.happy - 0.5);
          }
          break;
        }
        case 'photo':
          this.photoTask = null;
          this.photoCooldown = 120 * PACE_SLOW; // eski: 120
          this.tasks = this.tasks.filter((x) => x !== t);
          break;
        case 'crystal':
          for (const c of this.crystals) c.view.group.remove(c.obj);
          this.crystals = [];
          this.crystalTask = null;
          this.tasks = this.tasks.filter((x) => x !== t);
          break;
        case 'telescope':
          this.scopeTask = null;
          this.tasks = this.tasks.filter((x) => x !== t);
          break;
        default:
          this.failTask(t);
      }
    }
    // Yemek siparişi: 360. sn'de sabırsızlanma uyarısı
    for (const t of this.tasks) {
      if (t.type !== 'meal' || !t.data.accepted || t.data.warned || t.duration - t.left < MEAL_WARN) continue;
      const n = t.data.npc;
      t.data.warned = true;
      n.bubble.material.map = this._bubble('⌛');
      n.bubble.material.needsUpdate = true;
      this.game.sfx.voice({ pitch: n.voicePitch || 1, syllables: 6 });
      this.popup(`${n.name}: "Kaptan, yemek ne âlemde?"`, 'warn');
    }
    // Pencere isteği: yolcunun yanındaki pencere açılınca tamam
    for (const n of this.npcs) {
      if (n.request !== 'windowReq') continue;
      const p = n.task?.data.pane;
      if (p && p.open) {
        this.openDialog(n, pick(['Ohh, temiz hava! Sağ olun kaptan.', 'Oh be, nefes aldım. Teşekkürler!']), []);
        this._resolveRequest(n, 200, 'Pencere açıldı');
      }
      else if (p && (p.broken || p.boarded)) this._resolveRequest(n, 0, 'Pencere kullanılamıyor');
    }

    // Diyalog: süre dolunca ya da oyuncu uzaklaşınca kapanır
    if (this.dialog) {
      this.dialog.left -= dt;
      const n = this.dialog.npc;
      // satıcı tezgâhı: azıcık uzaklaşınca kapanır
      const far = n.vendor || n.clerk
        ? this._vendorDist(n) > (this._shopFar ?? 1.8) // büfe: peron koordinatında servis camından uzaklaşma
        : n.view.car !== this.interior.layout.nearestCar(g.fps.pos.u) || Math.abs(g.fps.pos.u - (n.view.car.uCenter + n.seat.z)) > 3.5;
      const gone = !n.vendor && !n.clerk && !this.npcs.includes(n); // büfe satıcısı durağın parçası: kaybolmaz
      const strayed = !!this.dialog.story && !gone && this._npcDist(n) > (this._shopFar ?? STORY_FAR);
      if (this.dialog.left <= 0 || far || gone || strayed) this.closeDialog();
    }

    // Kaçak yolcu: tempo izin verdikçe ara sıra belirir
    if (!this.stowaway && this.interior.layout.passengerCars.length) {
      this.stowawayIn -= dt;
      if (this.stowawayIn <= 0) {
        if (this._paceAllows()) this._spawnStowaway();
        else this.stowawayIn = 8;
      }
    }
    if (this.stowaway?.obj) this.stowaway.obj.children[0].position.y = -0.38 + Math.sin(g.realTime * 3) * 0.03;

    // Kayıp eşyalar hafifçe parıldar
    for (const it of this.lostItems) it.glow.scale.setScalar(0.7 * (1 + Math.sin(g.realTime * 4) * 0.2));

    // Kırık pencere varken skor düşer
    g.scoring.setBonus('draft', this.interior.allPanes().some((p) => p.broken) ? 0.8 : 1);

    // NPC istekleri ve animasyon
    const padHeld = this.held?.type === 'ticketPad';
    for (const n of this.npcs) {
      n.phase += dt;
      if (n.boardWalk) {
        const bw = n.boardWalk;
        if (bw.walk.forced) {
          n.boardWalk = null; // peron bekçisi: kapıya varmış sayıldı → doğrudan koltuğunda
          this._snapBoarder(n, true);
        } else if (bw.walk.entered || bw.stop.state !== 'stopped') {
          const side = bw.walk.side || 1;
          const startX = bw.walk.enteredX != null ? bw.walk.enteredX : side * 0.45;
          n.holder.position.set(startX, F, bw.entryZ);
          n.holder.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
          n.holder.scale.setScalar(1);
          n.holder.visible = true;
          n.figure.userData.setPose?.('stand');
          n.boarding = { phase: 0, t: 0, entryU: bw.entryU, owner: bw.walk, entryZ: bw.entryZ };
          n.boardWalk = null;
        }
      }
      if (n.boarding) this._updateBoarder(n, dt);
      if (n.boardT > 0) {
        n.boardT -= dt;
        if (n.boardT <= 0) {
          n.holder.visible = true;
          n.holder.scale.setScalar(0.01);
          n.grow = 0;
        }
      }
      if (n.grow !== undefined && n.grow < 1) {
        n.grow = Math.min(1, n.grow + dt * 3);
        n.holder.scale.setScalar(n.grow);
      }
      n.figure.rotation.z = Math.sin(n.phase * 1.3) * 0.02;
      // elde bilet: yeni binen ve bileti kesilmemiş yolcu biletini tutar
      if (n.ticketAnim) this._updateTicketAnim(n, dt);
      else n.figure.userData.setTicket?.(!!(n.ticketPending || n.request === 'ticket'));
      if (n.ghost) n.figure.position.y = 0.12 + Math.sin(n.phase * 2) * 0.08;
      if (!n.request && !n.ghost && !n.leaving && !n.act && n.holder.visible) {
        n.askIn -= dt;
        if (n.askIn <= 0) this._npcRequest(n);
      }
      if (n.request) n.bubble.position.y = 1.85 + Math.sin(n.phase * 3) * 0.05;
      this._updateMood(n, dt);
      this._updateSnack(n, dt);
      if (n.story) storyTick(n.story, dt);
      this._updateFace(n, dt);
      if (n.holder.visible && !n.ghost) n.figure.userData.updateWalk?.(dt);
      if (n.ticketPending && !n.request && !(n.moodT > 0) && n.holder.visible && n.bubble.material.map !== this._bubble('🎫')) {
        n.bubble.material.map = this._bubble('🎫');
        n.bubble.material.needsUpdate = true;
        n.bubble.visible = true;
      }
      if (n.ticketPending && !n.request && !(n.moodT > 0)) {
        n.bubble.visible = n.holder.visible;
        n.bubble.position.y = 1.85 + Math.sin(n.phase * 3) * 0.05;
      }
      if (n.angry && !n.request && !(n.moodT > 0) && Math.random() < dt / 18) this.moodBubble(n, '😠', 4);
      this._ticketBubbleOverride(n, padHeld);
    }

    // Yangınlar: titreme + parçacık + söndürme
    for (const f of this.fires) {
      f.obj.scale.y = (0.8 + Math.sin(g.realTime * 17 + f.obj.id) * 0.15) * (f.obj.userData.base || 1);
      if (Math.random() < 0.35) {
        f.obj.getWorldPosition(_v);
        g.particles.glow.emit({ x: _v.x, y: _v.y + 0.4, z: _v.z, count: 2, speed: 1.2, dir: [0, 1.5, 0], color: 0xff8a2a, color2: 0xffd36b, life: 0.6, size: 0.18, gravity: -2 });
        g.particles.soft.emit({ x: _v.x, y: _v.y + 0.9, z: _v.z, count: 1, speed: 0.8, dir: [0, 1, 0], color: 0x3a3438, life: 1.4, size: 0.4, sizeEnd: 1.2, alpha: 0.5, gravity: -1 });
      }
    }
    // söndürücü yalnızca sol tıkla sıkılır (E standdan alırken püskürtmesin)
    if (this.held?.type !== 'extinguisher') this.extFuel = Math.min(this._extMax(), this.extFuel + dt * 0.4); // elden bırakınca yavaşça dolar (15 sn gaz; bir yangın ≈ 1,4 sn'de söner)
    else if (g.input.isDown('use') && this.extFuel <= 0 && !(this._extWarn > 0)) {
      this._extWarn = 0.5; // boş: ağızdan kuru bir püf çıkar, tık sesi gelir (yazı yok); standa asınca dolar
      this._sputterWant = true;
      g.sfx.invalid();
    }
    if (this._extWarn > 0) this._extWarn -= dt;
    if (this.held?.type === 'extinguisher' && g.input.isDown('use') && this.extFuel > 0) {
      this.extFuel = Math.max(0, this.extFuel - dt);
      this.sprayT += dt;
      g.camera.getWorldPosition(_v);
      g.camera.getWorldDirection(_dir);
      if (this.sprayT > 0.04) {
        this.sprayT = 0;
        this._sprayWant = true;
        g.sfx.spray(); // kamera bu karede yerleşince ağızdan çıkarılır (postCamera)
      }
      for (const f of this.fires.slice()) {
        f.obj.getWorldPosition(_v2);
        _v2.y += 0.4;
        const to = _v2.sub(_v);
        const dist = to.length();
        if (dist < 4 && to.normalize().dot(_dir) > 0.85) {
          f.hp -= dt * 0.7;
          f.obj.scale.setScalar(Math.max(0.2, f.hp));
          if (f.hp <= 0) this._extinguish(f);
        }
      }
    }

    this._updateSpray(dt);
    this._updateCords(dt);
    this._updateStoke(dt);
    this._updateBucket(dt);
    this._updateHeavy(dt);
    this._updatePry(dt);
    this.life.update(dt);
    this._updateLeavers(dt);
    if (this.boardGate.pending) {
      const bs = this.boardGate.tick(dt, this._alighting());
      if (bs && bs === this.stopStation) this._boardNow(bs);
    }
    this._updateStopWait(dt);
    this.masks.update(dt);
    this._updateKitchen(dt);
    this._walkEnd(dt);

    // Ayak sesleri: yürüme salınımının her yarım periyodunda bir adım
    const fps = g.fps;
    const phase = Math.floor(fps.bobT / Math.PI);
    if (phase !== this._stepPhase) {
      this._stepPhase = phase;
      if (fps.speedNow > 0.4) g.sfx.footstep({ run: fps.speedNow > PLAYER.walkSpeed + 0.4, soft: fps.crouch > 0.5, alt: phase % 2 === 0 });
    }

    if (this.photoCooldown > 0) this.photoCooldown -= dt;

    // Vurgulanan bavullar nabız gibi parlar
    for (const su of this.suitcases) {
      if (su.highlight <= 0) continue;
      su.highlight -= dt;
      const k = 1 + Math.sin(g.realTime * 6) * 0.25;
      su.halo.scale.set(1.6 * k, 1.6 * k, 1);
      su.beacon.children[1].position.y = 0.85 + Math.sin(g.realTime * 4) * 0.08;
      if (su.highlight <= 0 || su.carried) this._setSuitHighlight(su, 0);
    }

    // Pencere kristalleri
    for (const c of this.crystals.slice()) {
      c.life -= dt;
      c.obj.rotation.y += dt * 2;
      c.obj.position.y = F + (CAR.winSill + CAR.winTop) / 2 + Math.sin(g.realTime * 2 + c.pane.z) * 0.15;
      if (c.life <= 0) {
        c.view.group.remove(c.obj);
        this.crystals = this.crystals.filter((x) => x !== c);
      }
    }

    // Kırık pencereden rüzgâr
    for (const p of this.interior.allPanes()) {
      if (!p.broken || Math.random() > 0.3) continue;
      p.mesh.getWorldPosition(_v);
      g.particles.soft.emit({ x: _v.x, y: _v.y, z: _v.z, count: 1, speed: 2, dir: [-p.side * 1.2, 0, 1], color: 0xe8f0ff, life: 1, size: 0.12, sizeEnd: 0.4, alpha: 0.4 });
    }

    // Teleskop: gizli portalı ara
    if (this.telescope) {
      g.camera.getWorldDirection(_dir);
      for (const p of g.portals.portals) {
        if (p.open || p.used) continue;
        _v.set(laneX(p.lane), 3, -p.d).sub(g.camera.position).normalize();
        if (_v.dot(_dir) > 0.994) {
          p.open = true;
          g.bus.emit('portal:open', { p });
          this.popup(`Gizli portal ${p.lane === 0 ? 'SOL' : 'SAĞ'} şeritte! Makası ayarla`, 'big');
          if (this.scopeTask) {
            this.completeTask(this.scopeTask, 500, { text: 'Gizli portal bulundu' });
            this.scopeTask = null;
          }
        }
      }
    }

    // Durak duruşu
    if (this.stopTimer > 0) {
      this.stopTimer -= dt;
    }

    const walkerUs = this.life.walkerUs();
    const activeSideDoors = this.game.stops.activeDoorZs();
    this.platform.openDoorZs(activeSideDoors); // oyuncu körük kapısındayken yan kapı açık
    for (const n of this.npcs) {
      if (n.boarding && n.view?.car) {
        walkerUs.push(n.view.car.uCenter + n.holder.position.z);
        if (n.boarding.phase === 0 && Math.abs(n.holder.position.x) > 0.15 && n.boarding.entryU != null) {
          activeSideDoors.push(-this.game.trainD + n.boarding.entryU);
        }
      } else if (n.leaving?.init && n.view?.car) {
        // inen yolcu: kapıya yaklaşırken vagon sonu ve yan kapı açılır
        walkerUs.push(n.view.car.uCenter + n.holder.position.z);
        if (n.leaving.phase >= 1 && n.leaving.door && !n.leaving.door.fallback && Math.abs(n.leaving.door.entryZ - n.holder.position.z) < 1.4) {
          activeSideDoors.push(-this.game.trainD + n.leaving.door.u);
        }
      } else if (n.boardWalk?.walk.phase === 2 && n.boardWalk.entryU != null) {
        walkerUs.push(n.boardWalk.entryU);
      }
    }
    // Peronda pencerelerden tüm vagonlar görünür; içerideyken uzak vagonlar çizilmez
    this.interior.update(dt, this.game.fps.pos.u, walkerUs, activeSideDoors, !this.platform.active);
  }

  /** Söndürücü spreyi: parçacıklar oyuncunun bulunduğu vagonun yerel uzayında yaşar,
   *  böylece tren hızla ilerlerken geride kalmaz ve tam bakılan yöne gider. */
  /** dry: boş söndürücünün kuru püfü (tek, gri, yavaş ve kısa ömürlü bulut) */
  _emitSpray(camPos, camDir, dry = false) {
    const view = this.interior.viewOf(this.interior.layout.nearestCar(this.game.fps.pos.u));
    if (!view) return;
    const grp = view.group;
    this._sprayQ ??= new THREE.Quaternion();
    grp.getWorldQuaternion(this._sprayQ).invert();
    const dirL = _v2.copy(camDir).applyQuaternion(this._sprayQ).normalize();
    // çıkış: eldeki söndürücünün huni ucu; yön: ucundan nişangâhın baktığı noktaya
    const nozzle = new THREE.Vector3();
    this.itemModels.extinguisher.userData.tip.getWorldPosition(nozzle);
    const aim = new THREE.Vector3().copy(camPos).addScaledVector(camDir, 4);
    dirL.copy(aim.sub(nozzle)).normalize().applyQuaternion(this._sprayQ).normalize();
    grp.worldToLocal(nozzle);
    this.sprayParts ??= [];
    for (let k = 0; k < (dry ? 1 : 3); k++) {
      const spr = kit.halo(dry ? 0xa8a8a8 : 0xffffff, dry ? 0.14 : 0.2, 0.75);
      spr.material = spr.material.clone();
      spr.material.blending = THREE.NormalBlending;
      spr.position.copy(nozzle);
      grp.add(spr);
      const sp = dry ? 0.8 + Math.random() * 0.5 : 6 + Math.random() * 2.5;
      const vel = new THREE.Vector3(dirL.x + (Math.random() - 0.5) * 0.16, dirL.y + (Math.random() - 0.5) * 0.16, dirL.z + (Math.random() - 0.5) * 0.16).multiplyScalar(sp);
      const life = dry ? 0.35 : 0.55;
      this.sprayParts.push({ spr, grp, vel, life, max: life });
    }
  }

  // ---------------------------------------------------------------------- ağır hasar
  /**
   * Son canda çarpışma: bir yolcu vagonunda büyük yangın çıkar ve (oyuncuyu kapana kısmayacak şekilde)
   * bir kapı sıkışır. Hiçbir vagon, yolcu ya da görev silinmez.
   */
  heavyDamage() {
    const g = this.game;
    const L = this.interior.layout;
    const pcs = L.passengerCars;
    const car = pcs[pcs.length - 1];
    const view = this.interior.viewOf(car);
    if (!view) return;
    // büyük yangın: söndürmesi yaklaşık üç kat uzun sürer
    const fire = this.spawnFire(view, { force: true });
    if (fire) {
      fire.hp = 2.2;
      fire.big = true;
      fire.obj.userData.base = 1.6;
      fire.obj.scale.setScalar(1.6);
    }
    // sıkışacak kapı: oyuncu kazan dairesine (levyeye) ulaşabilecek tarafta kalmalı
    const idx = L.cars.indexOf(car);
    const pu = g.fps.pos.u;
    let jamCar = null;
    const front = L.cars[idx - 1]; // ön kapı = önceki vagonun arka kapısı
    if (front && pu < car.uStart) jamCar = front;
    else if (idx < L.cars.length - 1 && pu < car.uEnd) jamCar = car; // oyuncu bu vagondaysa arka kapı
    if (jamCar && this.interior.setDoorJammed(jamCar, true)) {
      this.jamTask = this.addTask('jam', { jamCar }, 9999);
      this.popup('Ağır hasar! Kapı sıkıştı — kazan dairesindeki levyeyi getir', 'warn');
    }
    this._heavy = { car, view, t: 0 };
    g.sfx.crash();
    this.journalNote('💥', `Ağır hasar: ${this._carLabel(car)} alev aldı${jamCar ? ', kapı sıkıştı' : ''}`, false);
  }

  /** Ağır hasar sürdükçe o vagondaki yolcular korkar ve memnuniyetleri düşer */
  _updateHeavy(dt) {
    const h = this._heavy;
    if (!h) return;
    const burning = this.fires.some((f) => f.view === h.view && f.big);
    const jammed = !!this.jamTask;
    if (!burning && !jammed) {
      this._heavy = null;
      return;
    }
    h.t += dt;
    if (h.t < 20) return;
    h.t = 0;
    const inCar = this.npcs.filter((n) => !n.ghost && n.view === h.view);
    for (const n of inCar) n.happy = (n.happy ?? 1) - 0.15;
    const n = pick(inCar.length ? inCar : [null]);
    if (n) {
      this.moodBubble(n, '😱', 4);
      this.game.sfx.voice({ pitch: (n.voicePitch || 1) * 1.25, syllables: 6 });
      this.popup(`${n.name}: "${pick(['Yangın! Yardım edin!', 'Kapı açılmıyor, kurtarın bizi!', 'Kaptan, çabuk olun!'])}"`, 'warn');
    }
  }

  /** Nuri'nin çayı / battaniyesi bir yolcuya verildi: termos / bohçada kalan varsa elde kalır, sonuncusunda el boşalır */
  _spendCare() {
    this.careLeft = Math.max(0, (this.careLeft || 1) - 1);
    if (!this.careLeft) this.setHeld(null);
  }

  /** Levye ile sıkışan kapıyı zorlayarak aç (kısa animasyon) */
  _startPry(car) {
    if (this._pry) return;
    const view = this.interior.viewOf(car);
    if (!view?.door) return;
    this._pry = { car, door: view.door, t: 0 };
    this.game.sfx.rumble();
  }

  _updatePry(dt) {
    const p = this._pry;
    if (!p) return;
    p.t += dt;
    // kanatlar sarsılarak aralanır
    p.door.set(Math.min(0.25, p.t * 0.18) + Math.sin(p.t * 40) * 0.02);
    if (p.t >= 1.4) {
      this.interior.setDoorJammed(p.car, false);
      this._pry = null;
      this.game.sfx.ui({ kind: 'click' });
      if (this.jamTask) this.completeTask(this.jamTask, 300, { text: 'Sıkışan kapı açıldı' });
      this.jamTask = null;
    }
  }

  /** Personel işleri (business.staff): ateşçi düşük basınçta kürek atar, kondüktör bilet keser, garson atıştırmalık verir */
  _updateStaff(dt) {
    const g = this.game;
    const s = g.biz.staff;
    if (g.attract || !(s.stoker || s.conductor || s.waiter)) return;
    const T = (this._staffT ??= { stoker: 0, conductor: 0, waiter: 0 });
    if (s.stoker && stokerShouldShovel(this.pressure, this.coal) && canRaisePressure(this.water)) {
      T.stoker -= dt;
      if (T.stoker <= 0) {
        T.stoker = STAFF_WORK.stoker.every * fxMul(g.biz.fx, 'stoker', 0.2);
        const r = takeCoal(this.coal);
        if (r.ok) {
          this.coal = r.stock;
          this.pressure = Math.min(BOILER.max, this.pressure + this._shovelGain());
          g.sfx.coal({ throwIn: true });
        }
      }
    } else T.stoker = Math.min(T.stoker, 1); // basınç normale dönünce ilk kürek kısa gecikmeyle
    if (s.conductor) {
      T.conductor -= dt;
      if (T.conductor <= 0) {
        T.conductor = STAFF_WORK.conductor.every * fxMul(g.biz.fx, 'helpers', 0.2);
        const n = this.npcs.find((x) => x.ticketPending && !x.ghost && !x.leaving && !x.boarding && x.holder.visible);
        if (n) {
          this._issueTicket(n);
          this._handOverTicket(n);
          g.sfx.ticketPunch?.();
          this._finishTourTicket(n);
        }
      }
    }
    if (s.waiter && this.interior.layout.has('dining')) {
      T.waiter -= dt;
      if (T.waiter <= 0) {
        T.waiter = STAFF_WORK.waiter.every * fxMul(g.biz.fx, 'helpers', 0.2);
        const n = this.npcs.find((x) => x.snack && !x.ghost && !x.leaving && x.holder.visible && g.biz.buffet[x.snack.kind] > 0);
        if (n && g.biz.takeBuffet(n.snack.kind)) this._serveSnack(n, n.snack.kind, { auto: true });
      }
    }
  }

  /** Bir kürekte basınç artışı (ağaç: geniş kürek, kömür ustası) */
  _shovelGain() {
    return BOILER.shovel * fxMul(this.game.biz.fx, 'shovel');
  }

  /** Kömür deposu üst sınırı, kürek (ağaç: geniş kömürlük) */
  _coalMax() {
    return COAL.max; // 40 kürek: bir durak arası ≈ 4 kürek yanar, Nuri her durakta (depoyu büyütmek işe yaramaz)
  }

  /** Söndürücü gazı, sn (ağaç: büyük tüp) */
  _extMax() {
    return EXT_MAX;
  }

  /** Yolcunun bir sonraki atıştırmalık isteğine kalan süre (ağaç: vitrin dolabı) */
  _snackDelay() {
    return nextSnackDelay() * fxMul(this.game.biz.fx, 'snack', 0.3);
  }

  /** Kazanı besle: basınç artar, kürek boşalır */
  _feedBoiler() {
    const g = this.game;
    // su yetersizse kazan buhar yapmaz: kömür boşa gider, basınç artmaz
    const dry = !canRaisePressure(this.water);
    if (!dry) this.pressure = Math.min(BOILER.max, this.pressure + this._shovelGain());
    else this.popup('💧 Su yok — basınç çıkmıyor', 'warn');
    g.tutorial?.complete('coal');
    g.sfx.coal({ throwIn: true });
    this.setHeld('shovel');
    g.sfx.rumble();
    if (dry) return;
    const bt = this.tasks.find((t) => t.type === 'boiler');
    if (bt && this.pressure > BOILER.lowThreshold + 15) this.completeTask(bt, 120, { text: 'Kazan beslendi', card: false });
  }

  /** Kazan kapağı: 0–0.3 açılır, 0.3–0.6 kömür atılır, 0.75–1.1 kapanır */
  _updateStoke(dt) {
    const s = this._stoke;
    if (!s) return;
    const g = this.game;
    s.t += dt;
    const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
    const open = s.t < 0.75 ? ease(s.t / 0.3) : 1 - ease((s.t - 0.75) / 0.35);
    s.view.fireDoor.rotation.y = -1.9 * open;
    s.view.firebox.scale.setScalar(Math.max(s.view.firebox.scale.x, 0.4 + open * 0.7));
    if (!s.thrown && s.t >= 0.48) {
      s.thrown = true;
      this._feedBoiler();
      s.view.fireMouth.getWorldPosition(_v);
      g.particles.glow.emit({ x: _v.x, y: _v.y, z: _v.z, count: 18, speed: 2.2, dir: [0, 1.4, 0], spread: [0.6, 0.5, 0.6], color: 0xff8a2a, color2: 0xffd36b, life: 0.7, size: 0.12, gravity: -1.5 });
    }
    if (s.t >= 1.1) {
      s.view.fireDoor.rotation.y = 0;
      this._stoke = null;
    }
  }

  /** Düdük ipi: hızla aşağı çekilir, yaylanarak eski yerine döner */
  _pullCord(obj) {
    if (!obj) return;
    if (obj.userData.baseY === undefined) obj.userData.baseY = obj.position.y;
    this._cords ??= [];
    const ex = this._cords.find((c) => c.obj === obj);
    if (ex) ex.t = 0;
    else this._cords.push({ obj, t: 0 });
  }

  _updateCords(dt) {
    if (!this._cords?.length) return;
    for (const c of this._cords) {
      c.t += dt;
      const t = c.t;
      const pull = 0.24;
      const off = t < 0.11 ? -pull * (t / 0.11) : -pull * Math.exp(-6.5 * (t - 0.11)) * Math.cos(13 * (t - 0.11));
      c.obj.position.y = c.obj.userData.baseY + off;
    }
    this._cords = this._cords.filter((c) => {
      if (c.t < 1.2) return true;
      c.obj.position.y = c.obj.userData.baseY;
      return false;
    });
  }

  _updateSpray(dt) {
    if (!this.sprayParts?.length) return;
    for (const p of this.sprayParts) {
      p.life -= dt;
      p.vel.multiplyScalar(Math.max(0, 1 - 2.2 * dt));
      p.spr.position.addScaledVector(p.vel, dt);
      const t = 1 - p.life / p.max;
      p.spr.scale.setScalar(0.2 + t * 0.9);
      p.spr.material.opacity = 0.75 * (1 - t);
      if (p.life <= 0) {
        p.grp.remove(p.spr);
        p.spr.material.dispose();
      }
    }
    this.sprayParts = this.sprayParts.filter((p) => p.life > 0);
  }

  /** Kamera bu karede konumlandıktan sonra: etkileşim hedefi, ipucu, el ve oyuncu ışığı. */
  postCamera() {
    const g = this.game;
    // Etkileşim hedefi ve ipucu
    this.hover = this._findHover();
    const label = this.hover ? this.labelFor(this.hover.info) : null;
    if (!label) this.hover = null;
    this.prompt = label || '';
    this.promptDim = false;
    const pm = this.platform;
    pm.act = null;
    if (pm.hint && !this.telescope && !this.dialog && (!this.hover || this.hover.dist > 1.2)) {
      // körük kapısında / peronda kapı önünde: inme-binme ipucu (yakındaki bir nesne yoksa)
      this.hover = null;
      this.prompt = pm.hint.text;
      this.promptDim = !!pm.hint.dim;
      pm.act = pm.hint.act ? pm.hint : null;
    }
    if (this.telescope) {
      this.hover = null;
      this.prompt = 'E: Teleskoptan ayrıl · fareyle etrafa bak';
    } else if (g.fps.seated && !label) {
      this.prompt = 'Koltukta oturuyorsun · kalkmak için W A S D';
    }

    // El: yürüme salınımı, bakış gecikmesi (sway) ve eşya alma animasyonu
    const now = g.realTime;
    const hdt = Math.min(0.1, now - (this._handT ?? now));
    this._handT = now;
    this._raise = Math.min(1, (this._raise ?? 1) + hdt * 4.5);
    const k = 1 - Math.pow(1 - this._raise, 3); // easeOutCubic
    const moving = g.fps.speedNow > 0.2 && g.fps.headBob !== false;
    const bobY = moving ? Math.abs(Math.sin(g.fps.bobT)) * -0.018 : Math.sin(now * 1.6) * 0.004; // nefes
    const bobX = moving ? Math.sin(g.fps.bobT) * 0.012 : 0;
    const dyaw = g.fps.yaw - (this._prevYaw ?? g.fps.yaw);
    const dpitch = g.fps.pitch - (this._prevPitch ?? g.fps.pitch);
    this._prevYaw = g.fps.yaw;
    this._prevPitch = g.fps.pitch;
    this._swayX = THREE.MathUtils.lerp(this._swayX || 0, THREE.MathUtils.clamp(dyaw * 1.2, -0.05, 0.05), Math.min(1, hdt * 10));
    this._swayY = THREE.MathUtils.lerp(this._swayY || 0, THREE.MathUtils.clamp(-dpitch * 1.2, -0.04, 0.04), Math.min(1, hdt * 10));
    // kazana kömür atarken kürek ileri savrulur
    const st = this._stoke ? Math.sin(Math.min(1, Math.max(0, (this._stoke.t - 0.25) / 0.4)) * Math.PI) : 0;
    // bidon: su seviyesi, boşaltırken öne eğilir
    const bv = this.held?.type === 'bucket' || this.held?.type === 'bucketFull' ? this._bucketVisual() : null;
    if (bv) this.itemModels.bucket.userData.setFill(bv.fill);
    const bt = bv ? bv.tilt : 0;
    this.hand.position.set(0.32 + bobX + this._swayX - st * 0.08 - bt * 0.1, -0.3 + bobY + this._swayY - 0.32 * (1 - k) + st * 0.06 + bt * 0.06, -0.55 - st * 0.28 - bt * 0.12);
    this.hand.rotation.set(-0.5 * (1 - k) - st * 0.45 - bt * 0.9, 0, 0);
    if (this._sprayWant || this._sputterWant) {
      const dry = !this._sprayWant;
      this._sprayWant = this._sputterWant = false;
      g.camera.updateMatrixWorld(true);
      this._emitSpray(g.camera.getWorldPosition(_v), g.camera.getWorldDirection(_dir), dry);
    }

    // Oyuncu ışığı
    this.playerLight.position.copy(g.camera.position);
    const dark = !this.interior.lampsOn;
    this.playerLight.intensity = (dark ? 3.5 : 1.6) * (this.lantern ? (dark ? 1.9 : 1.35) : 1);
    this.playerLight.distance = this.lantern ? 14 : 9;
  }

  /** Hız çarpanı: yalnızca kazan basıncı (düşük basınçta yavaşlar ama durmaz: durağa varış hep mümkün). Fren ayrı: Game.speedTarget */
  speedFactor() {
    const p = Math.min(1, this.pressure / BOILER.lowThreshold);
    return 0.4 + 0.6 * p;
  }

  setThrottle(n, { silent = false, instant = false } = {}) {
    const k = clampNotch(n);
    if (k === this.throttle && !instant) return;
    this.throttle = k;
    this.interior.setThrottleVisual(k, instant);
    if (!silent) this.game.sfx.switch({ type: 'delayed' });
  }

  /** Bidon durumuna göre eldeki eşyayı ve standdaki görünümü eşitle */
  _syncBucketHeld() {
    const t = heldTypeOf(this.bucket);
    if (t) this.setHeld(t);
    else {
      if (this.held?.type === 'bucket' || this.held?.type === 'bucketFull') this.setHeld(null);
      this._syncHomes();
    }
  }

  /** Sağ tık, bakılan hedef bidon standı: bidon (dolu/boş) standa döner. Dolum/boşaltma sürerken olmaz. */
  _putBucketBack() {
    if (this._fill || this._pour) return;
    const r = returnBucket(this.bucket, true);
    if (!r) return;
    this.bucket = r;
    this._syncBucketHeld();
    this.game.sfx.ui({ kind: 'back' });
  }

  /** Perondaki çeşme: boş bidon ~1 sn'de dolar (küçük bir bedel: bucketFillCost, bakiye yetmezse bedava) */
  useFountain() {
    if (this.held?.type !== 'bucket' || this._fill || this._pour) return false;
    this._fill = { t: 0 };
    this.game.sfx.ui({ kind: 'click' });
    return true;
  }

  /** Dolu bidonu vagondaki su deposuna boşalt (depo doluysa boşaltılmaz) */
  _pourIntoTank() {
    if (this._fill || this._pour) return;
    if (this.held?.type !== 'bucketFull') return;
    if (!canPour(this.bucket, this.water)) {
      this.game.sfx.invalid();
      return;
    }
    this._pour = { t: 0, done: false };
    this.game.sfx.ui({ kind: 'click' });
  }

  /** Bidon animasyonları: dolma (çeşme) ve boşalma (depo). Eldeki bidon değişirse/oyuncu perondan ayrılırsa dolma iptal. */
  _updateBucket(dt) {
    const g = this.game;
    if (this._fill) {
      if (this.held?.type !== 'bucket' || !g.fps.platform) this._fill = null;
      else {
        this._fill.t += dt;
        if (this._fill.t >= BUCKET.fillTime) {
          const cost = bucketFillCost(g.biz.balance);
          if (cost > 0) g.biz.spend(cost, 'water');
          const r = fillBucket(this.bucket);
          this._fill = null;
          if (r) {
            this.bucket = r;
            this._syncBucketHeld();
            g.persistBusiness();
            g.sfx.coal({ throwIn: true });
          }
        }
      }
    }
    if (this._pour) {
      const p = this._pour;
      p.t += dt;
      if (!p.done && p.t >= BUCKET.pourAt) {
        p.done = true;
        const r = pourBucket(this.bucket, this.water, WATER.bucket * fxMul(g.biz.fx, 'bucket')); // ağaç: geniş bidon
        if (r) {
          this.bucket = r.bucket;
          this.water = r.water;
          g.sfx.coal({ throwIn: true });
        }
      }
      if (p.t >= BUCKET.pourTime) {
        this._pour = null;
        this._syncBucketHeld();
      }
    }
  }

  /** Eldeki bidonun su seviyesi (0..1) ve boşaltırken öne eğimi (0..1) */
  _bucketVisual() {
    if (this._fill) return { fill: this._fill.t / BUCKET.fillTime, tilt: 0 };
    if (this._pour) {
      const x = this._pour.t / BUCKET.pourTime;
      const tilt = Math.sin(Math.min(1, x / 0.9) * Math.PI); // yavaşça eğilir, geri döner
      return { fill: Math.min(1, Math.max(0, 1 - (this._pour.t - 0.2) / 0.6)), tilt }; // su eğilirken boşalır (0,2–0,8 sn)
    }
    return { fill: this.bucket.full ? 1 : 0, tilt: 0 };
  }

  /** HUD ve tren haritası için görev listesi */
  taskList() {
    const mk = this.masks.passengers();
    const mkDone = mk.filter((n) => n.masked).length;
    // yolcu görevi: yolcuyla konuşulana dek ne istediği bilinmez, kartta '?' ve 'Yolcu seslendi' görünür (vagonu da yazmaz)
    return this.tasks.map((t) => {
      let where = '';
      if (t.type === 'masks') where = 'Koli: kazan dairesi';
      else if (t.type === 'maskCollect') where = [...new Set(mk.filter((n) => n.masked).map((n) => this._carLabel(n.view.car)))].join(', ') || 'Koli: kazan dairesi';
      else if (t.type === 'maskTrouble') where = [...new Set(mk.filter((n) => !n.masked).map((n) => this._carLabel(n.view.car)))].join(', ');
      if (t.data.npc) where = t.data.accepted || t.data.npc.ghost ? this._carLabel(t.data.npc.view.car) : '';
      else if (t.data.fire) where = this._carLabel(t.data.fire.view.car);
      else if (t.data.pane) where = this._carLabel(t.data.pane.car);
      else if (t.type === 'boiler') where = 'Kazan dairesi';
      else if (t.type === 'telescope' || t.type === 'photo') where = 'Gözlem vagonu';
      else if (t.data.stowaway) where = this._carLabel(t.data.stowaway.view?.car);
      else if (t.data.jamCar) where = `${this._carLabel(t.data.jamCar)} arka kapısı`;
      else if (t.type === 'ticketTour') where = [...new Set(t.data.npcs.filter((n) => n.ticketPending).map((n) => this._carLabel(n.view.car)))].join(', ') || 'Adisyon: kabin';
      const unknown = t.data.npc && !t.data.accepted && !t.data.npc.ghost; // konuşulana dek görev bilinmez
      return { id: t.id, type: t.type, icon: unknown ? '?' : TASK_INFO[t.type]?.icon || '•', name: t.type === 'maskCollect' ? `Maskeleri topla: ${mkDone} yolcuda, elde ${this.masks.hand}` : t.type === 'masks' ? `Yolculara maske tak ${mkDone}/${mk.length}` : t.type === 'maskTrouble' ? `Yolcu rahatsız: ${mk.length - mkDone} maskesiz` : t.type === 'ticketTour' ? `Bilet turu ${t.data.done}/${t.data.total}` : unknown ? 'Yolcu seslendi' : TASK_INFO[t.type]?.name || t.type, left: t.type === 'boiler' || t.type === 'maskTrouble' || t.type === 'maskCollect' ? null : t.left, where, car: t.data.npc?.view.car || t.data.fire?.view.car || t.data.pane?.car || t.data.stowaway?.view?.car || t.data.jamCar || null };
    });
  }

  _carLabel(car) {
    if (!car) return '';
    return { cab: 'Kabin', boiler: 'Kazan dairesi', dining: 'Yemekli vagon', observation: 'Gözlem vagonu', collection: 'Koleksiyon vagonu', vip: 'VIP vagonu', post: 'Posta vagonu', freight: 'Yük vagonu' }[car.type] || `${car.index}. yolcu vagonu`;
  }

  /** Sinyal panosu bilgisi */
  signalInfo() {
    const g = this.game;
    const z = g.switches.activeZone();
    if (!z || !z.windowOpen) return null;
    const lane = g.path.laneAt(z.d);
    const options = (z.dirs[lane] || []).map((d) => targetLane(lane, d));
    const lanes = [0, 1, 2].map(() => ({ danger: false, reward: false }));
    for (const o of g.obstacles.list) {
      if (o.resolved || o.behavior === 'illusion') continue;
      if (o.d > z.d && o.d < z.d + 60) for (const l of o.lanes) lanes[l].danger = true;
    }
    for (const p of g.passengers.list) if (p.d > z.d && p.d < z.d + 60 && p.state === 'waiting') lanes[p.lane].reward = true;
    for (const c of g.collectibles.items) if (c.d > z.d && c.d < z.d + 60) lanes[c.lane].reward = true;
    const seconds = (z.d - g.trainD) / Math.max(1, g.speed);
    const target = z.decision ? targetLane(lane, z.decision) : lane;
    const hidden = z.hidden && !z._track?.revealed;
    const leverText = z.type === 'delayed' ? 'Gecikmeli: kolu en az 3 sn önce çek' : z.type === 'flicker' ? 'Titrek: kol yönü yakalayınca kilitlenir' : z.type === 'fast' ? 'Hızlı makas: acele et!' : `Kol: ${z.decision === 'L' ? 'SOL' : z.decision === 'R' ? 'SAĞ' : 'DÜZ'}`;
    return { type: z.type, seconds, lane, options, lanes: hidden ? lanes.map(() => ({ danger: false, reward: false })) : lanes, target, hidden, leverText, decision: z.decision };
  }

  /** Durakta tren dursun mu? */
  shouldStop() {
    return this.stopTimer > 0;
  }
}

function g_sfx(game, id) {
  try {
    if (id === 'crash') game.sfx.crash();
  } catch {
    /* ses kapalı */
  }
}

export { OBSTACLE_KINDS };
