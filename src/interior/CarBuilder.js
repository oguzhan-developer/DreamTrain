// Vagon iç mekân modelleri. Her vagon kendi yerel koordinatında kurulur:
// x = yanal (v), z = vagonun ortasına göre (ön = -len/2, arka = +len/2), y = ray seviyesi (zemin CAR.floorY'de).
// Kabuk parçaları vertex-color ile birleştirilir; camlar, lambalar ve etkileşimli nesneler ayrı mesh'lerdir.
import * as THREE from 'three';
import { kit } from '../biomes/kit.js';
import { CAR } from './TrainLayout.js';
import { TRAIN_SKINS } from '../train/TrainSkins.js';
import { INGREDIENTS } from './KitchenSystem.js';
import { bakeModel, hasModel, modelParts, modelGeometries } from '../core/AssetManager.js';

const { part, merge, PRIM } = kit;

// Blender modelleri (public/models) oyun kurulmadan önce yüklenir; yüklenemeyen model için prosedürel yedek kullanılır.
const _mx = new THREE.Matrix4();
/** Konum + Y ekseni dönüşü matrisi */
function placeAt(x, y, z, rotY = 0) {
  return _mx.makeRotationY(rotY).setPosition(x, y, z).clone();
}
/**
 * Tek bir Blender modeli kopyası (Group; materyal başına bir mesh, mesh.name = materyal adı). Orijin modelin kendi orijinidir.
 * colors: materyal adı → renk (örn. { govde: 0x7a4a2a }); o materyal klonlanıp boyanır, böylece paylaşımlı model etkilenmez.
 * Model yüklenmediyse (testler) boş bir Group döner: görsel çizilmez, mantık nesneleri çalışır.
 */
export function modelProp(name, colors = null) {
  const o = bakeModel(name, [new THREE.Matrix4()]) || new THREE.Group();
  if (colors) {
    o.traverse((m) => {
      if (!m.isMesh || colors[m.name] === undefined) return;
      m.material = m.material.clone();
      m.material.userData.shared = false;
      m.material.color.set(colors[m.name]);
    });
  }
  return o;
}
const F = CAR.floorY;
const H = CAR.height;
// Vagon başına genişlik: buildCar her vagon için ayarlar
let HW = CAR.halfWidth;
let OH = CAR.outerHalf;

const WOOD = 0x6a4428;
const WOOD_D = 0x4a2e1a;
const PANEL = 0x7a2e2a;
const BRASS = 0xd9a441;
const CREAM = 0xf0e2c4;
const DARK = 0x2a2630;
const SEAT = 0x8a2a3a;

let glassMat = null;
function glass() {
  if (!glassMat) glassMat = new THREE.MeshStandardMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0.3, depthWrite: false, side: THREE.DoubleSide });
  return glassMat;
}
let brokenMat = null;
function brokenGlass() {
  if (!brokenMat) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      g.beginPath();
      g.moveTo(64, 64);
      const a = (i / 14) * Math.PI * 2;
      g.lineTo(64 + Math.cos(a) * 70, 64 + Math.sin(a) * 70);
      g.stroke();
    }
    for (let r = 14; r < 64; r += 16) {
      g.beginPath();
      g.arc(64, 64, r, 0, Math.PI * 2);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    brokenMat = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
  }
  return brokenMat;
}

/** Etkileşim kaydı oluşturur */
function interactable(obj, opts) {
  obj.userData.interact = opts;
  return obj;
}

// ------------------------------------------------------------------ vagon kabuğu (Blender: kabuk_<tip>)
// Kabuk (zemin, iç/dış duvar, tavan, çatı, uç duvarlar, şasi altı) Blender modelidir. shell() ve endWall() yalnızca
// kabuğun parametrelerini (pencereler, uç duvar türleri) kaydeder; buildCar bunlara göre doğru modeli seçer.
// Modeller tools/blender/car_params.json'dan üretilir (tests/interior/carShellParams.test.js senkronu denetler).
let shellSpec = null;

/** Uç duvar (kapılı / kapısız / ön camlı), z konumunda: yalnızca kaydedilir, model çizer */
function endWall(parts, z, door, skin, windowed = false) {
  void parts;
  void skin;
  if (shellSpec) shellSpec.ends.push({ z: z < 0 ? -1 : 1, kind: door ? 'door' : windowed ? 'glass' : 'blank' });
}

/** Spec'e göre model anahtarı: arka ucu camlı/kapısız vagonlar (gözlem sonu gibi) '_son' modelini kullanır */
export function shellKey(type, spec) {
  const rear = spec.ends.find((e) => e.z > 0);
  return rear && rear.kind !== 'door' ? `${type}_son` : type;
}

/** Kavisli çatı: yay merkezi F+H−1.25, yarıçap OH'ye göre; kesit yay + kiriş, uçları kapalı (uç duvarların 1 cm dışında) */
function roofR() {
  return (1.7 * OH) / 1.45;
}

/** Ortak kabuk parametreleri (pencere z listesi, genişlik, cam tavan) kaydedilir; çizimi kabuk_<tip> modeli yapar */
function shell(parts, len, skin, { windows, winW = CAR.winW, glassRoof = false }) {
  void parts;
  void skin;
  shellSpec = { len, hw: HW, windows: [...windows], winW, glassRoof, ends: [] };
}

/** Kabuk model parçaları (iskelet): skin.body / skin.trim kaplama rengini alır, gerisi modeldeki renkle gelir */
function shellParts(car, skin) {
  if (!shellSpec) return null;
  return modelParts(`kabuk_${shellKey(car.type, shellSpec)}`, { body: skin.body, trim: skin.trim }, { p: [0, F, 0] });
}

function windowsFor(len, spacing = 2.1, margin = 1.2) {
  const n = Math.max(1, Math.floor((len - margin * 2) / spacing) + 1);
  const span = (n - 1) * spacing;
  return Array.from({ length: n }, (_, i) => -span / 2 + i * spacing);
}

function glassPanes(group, len, windows, winW, car) {
  const panes = [];
  for (const side of [-1, 1]) {
    for (const wz of windows) {
      const g = new THREE.Mesh(new THREE.PlaneGeometry(winW, CAR.winTop - CAR.winSill), glass());
      g.rotation.y = Math.PI / 2;
      g.position.set(side * (HW + 0.02), F + (CAR.winSill + CAR.winTop) / 2, wz);
      g.userData.shell = true; // uzaktayken de çizilir (bkz. buildCar)
      g.userData.procedural = 'cam'; // cam düzlemi (saydam, açılıp kırılabilir): kodda kalır
      group.add(g);
      const pane = { mesh: g, side, z: wz, open: 0, broken: false, car, id: `${car.id}:${side}:${wz.toFixed(1)}` };
      interactable(g, { kind: 'window', pane });
      panes.push(pane);
    }
  }
  return panes;
}

function lamps(group, len, start = 1.6) {
  const list = [];
  for (let z = -len / 2 + start; z < len / 2 - 0.5; z += 2.8) {
    const lit = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd890).multiplyScalar(2.2) });
    // Blender lambası: cam kısmı (lamba_cam) her LOD seviyesinde bu lambanın materyalini alır, açıp kapatılabilir.
    // Model lambanın kendi konumunda durur: LOD mesafesi lambaya göre ölçülür.
    const model = bakeModel('tavan_lambasi', [new THREE.Matrix4()], { distances: [8, 20] });
    let bulb = null;
    if (model) {
      model.position.set(0, F + H, z);
      const glassParts = [];
      model.traverse((o) => o.isMesh && o.name === 'lamba_cam' && glassParts.push(o));
      bulb = glassParts[0] || null;
      for (const o of glassParts) o.material = lit;
      group.add(model);
    }
    if (!bulb) {
      // Model yok: oyun mantığı (lamba sayısı, açma/kapama, tıklama) için görünmez yer tutucu
      bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 4), lit);
      lit.visible = false;
      bulb.position.set(0, F + H - 0.2, z);
      group.add(bulb);
    }
    const lamp = { mesh: bulb, on: true };
    interactable(bulb, { kind: 'lamp', lamp });
    list.push(lamp);
  }
  return list;
}

/** Sinyal panosu (makas bilgisi) — ortak canvas dokusu */
export function createSignalTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return { canvas: c, ctx: c.getContext('2d'), texture: t };
}

// ---- Blender model yardımcıları (kabin / kazan dairesi / ortak donanım). Model yoksa (testler) görsel çizilmez; mantığın
// ihtiyaç duyduğu nesneler (pivot grupları, tıklama kutuları, renk değişen yuvalar) görünmez yer tutucu olarak kalır.
/** Modeli (LOD'lu olabilir) tek kopya olarak döndürür; model yoksa boş grup */
function modelObj(name) {
  return bakeModel(name, [new THREE.Matrix4()]) || new THREE.Group();
}
/** Modelin tek bir materyal yuvasını (ör. 'topuz_renk') kodun yönettiği, rengi değişebilir materyalle değiştirir */
function tintSlot(obj, slot, material) {
  obj.traverse((o) => {
    if (o.isMesh && o.name === slot) o.material = material;
  });
  return obj;
}
/** Tek materyalli modelden, kendi (renk değiştirilebilir) materyali olan mesh. Model yoksa görünmez yer tutucu. */
function slotMesh(name, slot, material) {
  const geo = modelGeometries(name)?.[slot];
  material.visible = !!geo;
  return new THREE.Mesh(geo || new THREE.BoxGeometry(0.01, 0.01, 0.01), material);
}
/** Görünmez tıklama kutusu */
function hitBox(w, h, d, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
  m.position.set(x, y, z);
  return m;
}

function signalBoard(group, tex, z, faceDir = 1) {
  const frame = modelObj('sinyal_panosu'); // pirinç çerçeve + arkalık (Blender)
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.575), new THREE.MeshBasicMaterial({ map: tex.texture, toneMapped: false }));
  screen.position.z = 0.03;
  screen.userData.procedural = 'yazı dokusu (canvas)';
  const g = new THREE.Group();
  g.add(frame, screen);
  g.position.set(0, F + 2.6, z);
  if (faceDir < 0) g.rotation.y = Math.PI;
  group.add(g);
  return g;
}

/**
 * Yolcu bavulları: farklı tasarımlar. Taban orijinde (y=0), yaklaşık 0.5 × 0.32 × 0.32 m.
 * @param {string} kind 'leather' | 'trunk' | 'carpet' | 'hatbox' | 'case'
 * @param {number} color ana renk
 */
export const LUGGAGE_KINDS = ['leather', 'case', 'trolley', 'fabric', 'aluminium'];
export const LUGGAGE_COLORS = {
  leather: [0x7a4a2a, 0x5a3420, 0x8a5a30],
  case: [0x3a8a8a, 0xc85a3a, 0x4a4a6a, 0xd8c8a0],
  trolley: [0x2a4a7a, 0x8a2a3a, 0x2a6a5a, 0x3a3a44],
  fabric: [0x4a5a3a, 0x5a4a6a, 0x6a4a3a, 0x3a4a6a],
  aluminium: [0xc8ccd4],
};

/**
 * Valiz modelleri (yan yatmamış, tutacağı üstte duran valiz; taban y=0, boy x ekseni boyunca).
 * leather: kayışlı klasik deri · case: etiketli eski sert valiz · trolley: tekerlekli kabin valizi
 * fabric: önü cepli kumaş valiz · aluminium: oluklu metal valiz
 */
const LUGGAGE_MODELS = { leather: 'bavul_deri', case: 'bavul_sert', trolley: 'bavul_tekerlekli', fabric: 'bavul_kumas', aluminium: 'bavul_aluminyum' };
export function buildLuggageModel(kind = 'leather', color = 0x7a4a2a) {
  const c = new THREE.Color(color);
  // Blender modelindeki 'govde' (ana renk), 'koyu' (gövde*0.6) ve 'acik' (gövdeye %25 beyaz) yuvaları valiz rengine göre boyanır
  return modelProp(LUGGAGE_MODELS[kind] || LUGGAGE_MODELS.leather, {
    govde: color,
    koyu: c.clone().multiplyScalar(0.6).getHex(),
    acik: c.clone().lerp(new THREE.Color(0xffffff), 0.25).getHex(),
    alu: color,
  });
}

/**
 * Yolcuların kaybettiği eşyalar: her biri ayrıntılı küçük bir model. Taban y=0 (yerde durur).
 * id: glasses | umbrella | teddy | hat | watch | notebook
 */
const LOST_MODELS = { glasses: 'kayip_gozluk', umbrella: 'kayip_semsiye', teddy: 'kayip_ayi', hat: 'kayip_sapka', watch: 'kayip_saat', notebook: 'kayip_defter' };
export function buildLostItemModel(id) {
  const g = modelProp(LOST_MODELS[id] || LOST_MODELS.notebook);
  if (id === 'glasses' || id === 'watch') g.scale.setScalar(1.3); // küçük eşyalar yerde seçilebilsin
  return g;
}

let lostHitGeo = null;
/** Küçük eşyalara bakmayı kolaylaştıran görünmez kutu */
export function lostItemHitbox() {
  lostHitGeo ??= new THREE.BoxGeometry(0.42, 0.34, 0.42);
  const m = new THREE.Mesh(lostHitGeo, new THREE.MeshBasicMaterial({ visible: false }));
  m.position.y = 0.15;
  return m;
}

/** İlk yardım çantası (Blender 'ilkyardim_cantasi'): 0.12 x 0.3 x 0.42, kırmızı haç +x yüzünde, tutamak üstte */
export function buildMedkitModel() {
  const g = new THREE.Group();
  g.add(modelObj('ilkyardim_cantasi'));
  return g;
}

/** Levye: kırmızı boyalı çelik çubuk, bir ucu kıvrık çatallı (sıkışan kapılar için) */
export function buildCrowbarModel() {
  const g = new THREE.Group();
  g.add(modelObj('levye')); // Blender: orijin çubuğun ortası, çatal ucu +y
  return g;
}

/** Adisyon (bilet) koçanı: krem kağıt deste, kırmızı başlık, tel spiral ve kalem */
export function buildTicketPadModel() {
  const g = new THREE.Group();
  g.add(modelObj('bilet_kocani')); // Blender: kâğıt deste, kırmızı başlık, tel spiral, kalem
  return g;
}

/**
 * Elde tutulan kömür küreği (sap +z'de, ağız -z yönünde, kepçe yüzü yukarı).
 * coal=true: kepçede kömür yığını ve için için yanan birkaç kor.
 */
export function buildShovelModel({ coal = false } = {}) {
  const g = new THREE.Group();
  g.add(modelObj('kurek')); // Blender: ahşap sap + D tutamak + çelik kepçe (orijin eski kürekle aynı)
  if (coal) g.add(modelObj('kurek_komur')); // Blender: kepçedeki kömür yığını ve kor
  return g;
}

/**
 * Gerçekçi el tipi yangın söndürücü (taban orijinde, yukarı +y, hortum ağzı -z yönünde).
 * Dönen grubun userData.tip'i: püskürtme ağzının tam ucu (Object3D).
 */
export function buildExtinguisherModel() {
  const g = new THREE.Group();
  g.add(modelObj('sondurucu')); // Blender: boyalı gövde, etiket + alev, vana, sap, tetik, manometre, hortum, huni
  const tip = new THREE.Object3D();
  tip.position.set(0, 0.45, -0.325);
  g.add(tip);
  g.userData.tip = tip;
  return g;
}

/** Duvara monte söndürücü standı: arka plaka, kelepçe, taban kabı ve alev işaretli tabela (Blender). Söndürücü yalnızca buradan alınır/buraya asılır. */
function extinguisher(group, x, z, car) {
  const stand = new THREE.Group();
  const bracket = modelObj('sondurucu_standi');
  const item = buildExtinguisherModel();
  stand.add(bracket, item);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.85, 0.3), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.4;
  stand.add(hit);
  stand.scale.setScalar(1.15);
  stand.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
  stand.position.set(x, F + 0.55, z);
  stand.userData.item = item;
  stand.userData.empty = false;
  group.add(stand);
  interactable(stand, { kind: 'extinguisher', car });
  return stand;
}

function pullCord(group, z, car) {
  const L = H - 2.05; // tavan yüksekliği ne olursa olsun tutamak ~2 m'de (uzanılabilir); 'imdat_ipi' modeli H=3.2 (L=1.15) için kurulu
  const cord = new THREE.Group();
  cord.add(modelObj('imdat_ipi'), hitBox(0.16, L + 0.25, 0.16, 0, -L / 2 - 0.08, 0)); // Blender: tavan flanşı, bükümlü ip, kırmızı top
  cord.position.set(0.9, F + H - 0.05, z);
  group.add(cord);
  interactable(cord, { kind: 'cord', car });
  return cord;
}

// ------------------------------------------------------------------ vagon türleri

function buildCab(car, skin, tex) {
  const group = new THREE.Group();
  const parts = [];
  const len = car.len;
  const windows = [0.4];
  shell(parts, len, skin, { windows, winW: 1.8 });
  endWall(parts, -len / 2, false, skin, true); // ön cam
  endWall(parts, len / 2, true, skin);
  // burun (dış): cab-forward lokomotif ön çıkıntısı
  // Blender modeli: orijin kabin ön duvarı dış yüzü, zemin seviyesi (dış model: shell bayrağı, uzaktayken de çizilir)
  const noseModel = bakeModel('lokomotif_burnu', [new THREE.Matrix4()]);
  if (noseModel) {
    noseModel.position.set(0, F, 0); // model kabin merkezine göre kurulu (ön duvar Blender Y=3 = −len/2)
    noseModel.userData.shell = true;
    group.add(noseModel);
  }
  // Blender modelleri. Modellerin orijini: kabin ön duvarının zemin ortası / koltuk tabanı.
  const z0 = -len / 2;
  const addModel = (name, x, y, z) => {
    const m = bakeModel(name, [new THREE.Matrix4()]);
    if (!m) return false;
    m.position.set(x, y, z);
    group.add(m);
    return true;
  };
  addModel('kabin_konsolu', 0, F, z0); // kontrol konsolu
  addModel('makinist_koltugu', -0.75, F, z0 + 2.3);
  addModel('kabin_ici', 0, F, z0); // ön cam çerçevesi, tavan kirişleri, borular, vanalar, saat, fener
  group.add(kit.mesh(parts));
  // koltuk: oturulabilir (görünmez tıklama kutusu)
  const seatHit = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.9, 0.7), new THREE.MeshBasicMaterial({ visible: false }));
  seatHit.position.set(-0.75, F + 0.75, -len / 2 + 2.35);
  group.add(seatHit);
  interactable(seatHit, { kind: 'cabSeat', u: 2.32, v: -0.75 });
  car.blockers.push({ u0: 0, u1: 1.05, v0: -2, v1: 2 }); // konsol
  car.blockers.push({ u0: 2.0, u1: 2.65, v0: -1.1, v1: -0.4 }); // koltuk

  // Ön cam
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, 1.5), glass());
  ws.position.set(0, F + 1.75, -len / 2 - 0.02);
  ws.userData.procedural = 'şeffaf cam düzlemi (ortak cam materyali)';
  group.add(ws);

  // Makas kolları: Sol / Düz / Sağ
  const levers = {};
  const labels = { L: '←', S: '↑', R: '→' };
  const colors = { L: 0x5fe8ff, S: 0xffd36b, R: 0xff9ad8 };
  [['L', -0.55], ['S', 0], ['R', 0.55]].forEach(([dir, x]) => {
    const g = new THREE.Group();
    // Blender: taban (makas_kolu_govde), sap (orijin dönme noktası) ve topuz (yön rengine boyanan 'topuz_renk' yuvası)
    const base = modelObj('makas_kolu_govde');
    const stick = modelObj('makas_kolu_sap');
    const knob = tintSlot(modelObj('makas_kolu_topuz'), 'topuz_renk', new THREE.MeshBasicMaterial({ color: new THREE.Color(colors[dir]).multiplyScalar(1.4) }));
    knob.position.y = 0.62;
    const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.12), new THREE.MeshBasicMaterial({ map: kit.textTexture(labels[dir], { w: 256, h: 80, font: 'bold 72px Nunito, "Segoe UI Symbol", sans-serif', color: '#fff8ee', bg: '#2a1c14' }) }));
    lbl.position.set(0, -0.036, 0.24); // panelin üstünde, kolun önünde yatık ok
    lbl.rotation.x = -Math.PI / 2;
    lbl.userData.procedural = 'yön oku yazı dokusu (canvas)';
    g.add(base, stick, knob, lbl, hitBox(0.34, 0.8, 0.34, 0, 0.3, 0));
    g.position.set(x, F + 1.104, -len / 2 + 0.748); // eğik panelin üstüne oturur
    g.rotation.x = -0.18;
    g.scale.setScalar(0.7); // daha zarif makas kolları
    g.userData.stick = stick;
    g.userData.knob = knob;
    group.add(g);
    interactable(g, { kind: 'lever', dir: dir === 'S' ? null : dir });
    levers[dir] = g;
  });
  // GAZ KOLU (regülatör): konsolun üstünde, fren ile makas kollarının arasında; 4 kademe 0 / ¼ / ½ / tam.
  // Kolun yayında bakılan yere tık: en yakın kademeye. Kol arka (0) ile ön (tam) arasında yatar.
  const thr = new THREE.Group();
  const THR_A = [0.55, 0.18, -0.19, -0.56]; // kademe başına kol eğimi (rad); 0 = oyuncuya yatık
  const THR_L = 0.56; // kol boyu
  thr.add(modelObj('gaz_kolu_govde')); // Blender: plaka, ray, mafsal, kademe çizgileri ve kademe düğmelerinin koyu şeridi
  const tPivot = modelObj('gaz_kolu_sap'); // Blender: orijin dönme noktası; sap + mavi top (pivot.rotation.x ile döner)
  thr.add(tPivot);
  // Kademe düğmeleri: kolun önünde soldan sağa (0 → tam), kendi ayrı tıklama kutularıyla (her biri ayrı seçilir; kol tıklanmaz)
  const tDots = THR_A.map((a, i) => {
    const d = slotMesh('gaz_kolu_dugme', 'dugme_renk', new THREE.MeshBasicMaterial({ color: 0x5a4a30 })); // rengi kademeye göre değişir
    d.position.set(-0.06 + i * 0.14, 0.075, 0.14);
    thr.add(d);
    interactable(d, { kind: 'throttle', level: i });
    return d;
  });
  thr.position.set(0.82, F + 1.04, -len / 2 + 0.72); // makas kollarının önünde, eğik panelin üstünde
  thr.rotation.x = -0.18; // konsolun (yumuşak) eğik üst paneliyle aynı eğim
  thr.userData.pivot = tPivot;
  thr.userData.dots = tDots;
  thr.userData.angles = THR_A;
  tPivot.rotation.x = THR_A[2]; // varsayılan ½
  group.add(thr);
  // DURAK ŞALTERİ: kabin solunda, makinist koltuğunun hemen arkasında; turkuaz (peron) temalı, frenden ayrışır
  const stopLever = new THREE.Group();
  const SLz = -len / 2 + 3.05; // koltuğun yanında-arkasında: oturunca önü kapatmaz
  const pedestal = modelObj('durak_salteri_govde'); // Blender: demir gövde, uyarı şeritleri, turkuaz pano, yarıklı kapak
  // peron simgesi (ışıklı) + lamba bilezikleri (Blender)
  const slIcon = modelObj('durak_salteri_simge');
  // konum lambaları: yeşil = hazır/duruyor, kırmızı = hareket (Blender lamba küresi; rengi kodda değişir)
  const slGreen = slotMesh('durak_salteri_lamba', 'lamba_renk', new THREE.MeshBasicMaterial({ color: 0x1f6b3a }));
  const slRed = slotMesh('durak_salteri_lamba', 'lamba_renk', new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
  slGreen.position.set(-0.05, 0.47, 0.17);
  slRed.position.set(0.05, 0.47, 0.17);
  const slArm = new THREE.Group();
  slArm.add(modelObj('durak_salteri_kol')); // Blender: orijin dönme noktası (y=0.94); sap + turkuaz tokmak
  slArm.position.y = 0.94;
  stopLever.add(pedestal, slIcon, slGreen, slRed, slArm, hitBox(0.4, 1.7, 0.4, 0, 0.85, 0));
  stopLever.position.set(-1.0, F, SLz);
  stopLever.rotation.y = Math.PI / 2; // oyuncuya (koridora) dönük
  stopLever.userData.arm = slArm;
  stopLever.userData.lamps = { green: slGreen, red: slRed };
  group.add(stopLever);
  interactable(stopLever, { kind: 'stopSwitch' });
  car.blockers.push({ u0: SLz + len / 2 - 0.2, u1: SLz + len / 2 + 0.2, v0: -1.4, v1: -0.82 });
  // Düdük ipi (kabin)
  const cord = pullCord(group, -len / 2 + 1.6, car);
  cord.position.x = 1.05;
  // Pano ve göstergeler
  const board = signalBoard(group, tex, -len / 2 + 1.0, 1);
  board.position.set(-0.6, F + 2.72, -len / 2 + 0.38); // ön camın üstünde, duvardan içeride (yarı genişlik ≈0.53)
  board.rotation.set(-0.2, 0.18, 0);
  board.scale.setScalar(0.85);
  const gauge = createGauge();
  // basınç göstergesi: konsolun üstünde kısa bir direğe oturtulmuş, oyuncuya dönük
  gauge.group.position.set(-0.95, F + 1.5, -len / 2 + 0.92);
  gauge.group.rotation.x = -0.12;
  group.add(gauge.group);
  const gaugePole = modelObj('gosterge_ayagi'); // Blender: koyu taban + pirinç direk (orijin taban merkezi)
  gaugePole.position.set(-0.95, F + 1.0, -len / 2 + 0.9);
  group.add(gaugePole);
  extinguisher(group, HW - 0.12, len / 2 - 0.6, car);
  // MASKE KOLİSİ: sağ duvara yaslı ahşap koli, içinde istiflenmiş açık mavi maskeler (Okyanus maske görevi)
  const mCrate = new THREE.Group();
  mCrate.add(modelObj('maske_kolisi')); // Blender: tahta koli (iç taban 0.30), pirinç köşe bağları, turkuaz şerit, ip tutaçlar
  const maskStack = modelObj('maske_destesi'); // Blender: istiflenmiş maske paketleri (kolinin içinde, y 0.31..0.44)
  const mCrateHit = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.74), new THREE.MeshBasicMaterial({ visible: false }));
  mCrateHit.position.y = 0.3;
  mCrate.add(maskStack, mCrateHit);
  mCrate.position.set(HW - 0.34, F, len / 2 - 1.4); // yangın söndürücünün yanında
  mCrate.userData.item = maskStack;
  mCrate.userData.empty = false;
  group.add(mCrate);
  interactable(mCrate, { kind: 'maskCrate' });
  car.blockers.push({ u0: len - 1.75, u1: len - 1.05, v0: HW - 0.66, v1: 1.4 }); // maske kolisi
  // İlk yardım çantası: sol duvarda, arka kapıya yakın
  // ADİSYON STANDI: makas kollarının hemen arkasında, sağ duvarda ahşap tutucu; içinde bilet koçanı
  const padStand = new THREE.Group();
  padStand.add(modelObj('adisyon_standi')); // Blender: ahşap taban, eğik sırt, ön dudak, pirinç etiket, duvar desteği
  const pad = buildTicketPadModel();
  pad.position.set(0, 0.12, -0.02);
  pad.rotation.x = -0.25;
  const padHit = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.26), new THREE.MeshBasicMaterial({ visible: false }));
  padHit.position.y = 0.12;
  padStand.add(pad, padHit);
  padStand.position.set(HW - 0.14, F + 1.2, -len / 2 + 2.0); // sağ duvarda raf: kollara birkaç adım
  padStand.rotation.y = -Math.PI / 2; // koridora dönük
  padStand.userData.item = pad;
  padStand.userData.empty = false;
  group.add(padStand);
  interactable(padStand, { kind: 'ticketPad' });
  // İLK YARDIM STANDI: sol duvarda yeşil çerçeveli askı; çanta yalnızca buradan alınır/buraya asılır
  const medStand = new THREE.Group();
  const medBracket = modelObj('ilkyardim_panosu'); // Blender: yeşil pano, + tabela, alt raf, kancalar
  const medkit = buildMedkitModel(); // Blender: beyaz çanta, kırmızı haç, tutamak
  medkit.position.set(0.07, -0.03, 0);
  const medHit = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.55, 0.6), new THREE.MeshBasicMaterial({ visible: false }));
  medHit.position.x = 0.08;
  medStand.add(medBracket, medkit, medHit);
  medStand.position.set(-HW + 0.01, F + 1.45, len / 2 - 0.9);
  medStand.userData.item = medkit;
  medStand.userData.empty = false;
  group.add(medStand);
  interactable(medStand, { kind: 'medkit' });
  cabDecor(group, len);
  const panes = glassPanes(group, len, windows, 1.8, car);
  const lampList = lamps(group, len, 4.4); // öndeki tavan lambası yok: konsol üstünde fener var
  return { group, levers, throttle: thr, stopLever, panes, lamps: lampList, gauges: [gauge], seats: [] };
}

/** Kabin zemin halısı (Blender 'kabin_hali') + tek sıcak ışık. Konsol, koltuk, pano, borular, saat, fener vb. 'kabin_konsolu' / 'kabin_ici' / 'makinist_koltugu' modellerindedir. */
function cabDecor(group, len) {
  const z0 = -len / 2;
  const rug = modelObj('kabin_hali'); // Blender: krem kenarlı kırmızı halı, madalyon, saçak (orijin: halının zemin ortası)
  rug.position.set(-0.1, F, z0 + 2.3);
  group.add(rug);
  // tek sıcak ışık: konsol ve cam üstünü hafif amber aydınlatır
  const warm = new THREE.PointLight(0xffb866, 0.9, 4.5, 1.8);
  warm.position.set(0.15, F + 2.7, z0 + 0.9);
  group.add(warm);
}

/** Basınç göstergesi (ibre) */
function createGauge(faceModel = 'gosterge_basinc') {
  const g = new THREE.Group();
  const face = modelObj(faceModel); // Blender: bilezik, kadran, skala çizgileri, kırmızı yay (su göstergesinde yok)
  const needle = modelObj('gosterge_ibre'); // Blender: orijin dönme merkezi; z ekseni etrafında döner
  g.add(face, needle);
  return {
    group: g,
    set(v) {
      needle.rotation.z = Math.PI * 0.75 - v * Math.PI * 1.5;
    },
  };
}

function buildBoiler(car, skin, tex) {
  const group = new THREE.Group();
  const parts = [];
  const len = car.len;
  const windows = [1.6];
  shell(parts, len, skin, { windows });
  endWall(parts, -len / 2, true, skin);
  endWall(parts, len / 2, true, skin);
  // Yerleşim: kazan ve kömür deposu sol duvara yaslı, tahtalar sağ duvarda.
  // Ortada kapıdan kapıya en az ~0.75 m'lik kesintisiz bir koridor kalır.
  const BX = -0.86; // kazan ekseni
  const BR = 0.39; // kazan yarıçapı
  const bz0 = -len / 2 + 0.15; // kazan ön ucu vagon sonu duvarına dayalı (boşluk yok)
  const bz1 = len / 2 - 2.75;
  // Blender modelleri (orijin: vagonun zemin merkezi / nesnenin taban merkezi); yüklenemezse prosedürel yedek
  const addModel = (name, x, z) => {
    const m = bakeModel(name, [new THREE.Matrix4()]);
    if (!m) return false;
    m.position.set(x, F, z);
    group.add(m);
    return true;
  };
  { // çatı üstü baca/dom/valf (dış model; shell bayrağı: uzaktayken de çizilir). Orijin: baca borusunun tavandan çıktığı nokta
    const roofModel = bakeModel('kazan_catisi', [new THREE.Matrix4()]);
    if (roofModel) {
      roofModel.position.set(BX, F, bz0 + 0.6);
      roofModel.userData.shell = true;
      group.add(roofModel);
    }
  }
  addModel('kazan_dairesi_ici', 0, 0); // tavan kirişleri, buhar borusu, zemin plakası, raf
  addModel('kazan', 0, 0); // bakır kazan, ateş kutusu ağzı, beşikler, baca, gösterge yuvaları
  // kömür deposu: sol arka köşe, ateş kutusunun hemen arkasında
  const cz = len / 2 - 0.75;
  addModel('komurluk', -0.9, cz);
  // kömür yığını: ayrı model (stok azaldıkça küçülür, bitince kaybolur; bkz. TrainInterior.setFuel). Blender: orijin yığının tabanı
  const coalPile = modelObj('komur_yigini');
  coalPile.position.set(-0.9, F + 0.8, cz);
  // tahta yığını: sağ duvara dayalı
  addModel('tahta_yigini', 1.12, -len / 2 + 2.6);
  group.add(kit.mesh(parts));
  group.add(coalPile);
  car.blockers.push({ u0: 0, u1: bz1 + len / 2 + 0.32, v0: -1.4, v1: BX + BR + 0.04 }); // kazan + ateş kutusu
  car.blockers.push({ u0: cz + len / 2 - 0.45, u1: cz + len / 2 + 0.45, v0: -1.4, v1: -0.5 }); // kömür
  car.blockers.push({ u0: 1.85, u1: 3.35, v0: 0.98, v1: 1.4 }); // tahtalar (levyenin altında)

  const door = new THREE.Group();
  // kapak menteşeden (sol kenar) açılır: pivot grubunun içinde kapak yarı genişlik kadar kaydırılmış
  const doorMesh = modelObj('ates_kapagi'); // Blender: orijin menteşe ekseni; kapak +x'e 0.5 m, tutamak +z'de
  const doorPivot = new THREE.Group();
  doorPivot.position.x = -0.25;
  doorPivot.add(doorMesh);
  const glowFire = modelObj('ates_isigi'); // Blender: ışıklı alevler + kor (orijin ağız merkezi; setPressure ölçekler)
  glowFire.position.z = -0.03;
  door.add(glowFire, doorPivot, hitBox(0.55, 0.46, 0.2, 0, 0, 0.02));
  door.position.set(BX, F + 0.75, bz1 + 0.32);
  group.add(door);
  interactable(door, { kind: 'firebox' });
  const coal = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.9), new THREE.MeshBasicMaterial({ visible: false }));
  coal.position.set(-0.9, F + 0.95, cz);
  group.add(coal);
  interactable(coal, { kind: 'coal' });
  const planks = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 1.5), new THREE.MeshBasicMaterial({ visible: false }));
  planks.position.set(1.1, F + 0.3, -len / 2 + 2.6);
  group.add(planks);
  interactable(planks, { kind: 'planks' });
  // LEVYE STANDI: sağ duvarda, tahtaların arkasında iki kancalı askı; sıkışan kapıları açmak için
  const barStand = new THREE.Group();
  barStand.add(modelObj('levye_standi')); // Blender: duvar tahtası, iki pirinç kanca, kırmızı etiket şeridi
  const bar = buildCrowbarModel();
  bar.rotation.set(Math.PI / 2, 0, 0); // yatay, kancalara oturur
  bar.position.set(-0.07, 0.0, 0.05);
  const barHit = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.5, 1.0), new THREE.MeshBasicMaterial({ visible: false }));
  barStand.add(bar, barHit);
  barStand.position.set(HW - 0.03, F + 1.25, -len / 2 + 2.6);
  barStand.userData.item = bar;
  barStand.userData.empty = false;
  group.add(barStand);
  interactable(barStand, { kind: 'crowbarStand' });
  // KÜREK STANDI: kömürün karşısında, sağ arka köşede. Kürek standa yaslanır:
  // sapı duvardaki U kelepçeye oturur, kepçesi yerdeki kenarlı tepsinin içinde durur.
  // (stand yereli: -z duvara doğru, duvar yüzeyi z = -0.22; kürek x = 0 düzleminde)
  const stand = new THREE.Group();
  const SY = 0.81; // kürek modelinin yüksekliği: kepçe ucu tepsiye değer
  const lean = -Math.PI / 2 + 0.55;
  // 'kurek_standi' modeli (Blender): duvar plakası + U kelepçe (sapın oturduğu nokta y≈0.853, z≈-0.026) + yer tepsisi; bu sabitlere göre kurulu
  stand.add(modelObj('kurek_standi'));
  // standdaki kürek: eldekiyle aynı model; kömürlü ve boş hâlleri
  const shovelOnStand = new THREE.Group();
  const standEmpty = buildShovelModel({ coal: false });
  const standFull = buildShovelModel({ coal: true });
  for (const m of [standEmpty, standFull]) {
    m.rotation.set(lean, Math.PI, 0, 'YXZ'); // sap duvara, kepçe yüzü yukarı-koridora (kömür görünür)
    m.position.set(0, SY, 0);
    shovelOnStand.add(m);
  }
  standFull.visible = false;
  shovelOnStand.userData.empty = standEmpty;
  shovelOnStand.userData.full = standFull;
  stand.add(shovelOnStand);
  stand.position.set(HW - 0.235, F, len / 2 - 0.55); // duvar plakası duvar yüzeyinden 2,5 cm önde (z-fighting olmaz) // kapıdan uzakta: geçerken ayağa takılmaz
  stand.rotation.y = -Math.PI / 2;
  stand.userData.shovel = shovelOnStand;
  // görünmez tıklama kutusu: kürek ve stand kolay hedeflensin
  const standHit = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, 0.85), new THREE.MeshBasicMaterial({ visible: false }));
  standHit.position.set(0, 0.5, 0.2);
  stand.add(standHit);
  group.add(stand);
  interactable(stand, { kind: 'shovelStand' });
  car.blockers.push({ u0: len - 0.8, u1: len - 0.3, v0: HW - 0.76, v1: 1.4 }); // yalnızca kürek ve tepsinin kapladığı yer
  // BORU STANDI: sağ duvarda, maske kolisi ile su deposu arasında; duvar askısında sarılı su borusu (kangal) asılı durur
  const bz = 0.4; // vagon yereli z (pencerenin solunda)
  const hoseStand = new THREE.Group();
  hoseStand.add(modelObj('boru_standi')); // Blender: duvar plakası, dökme demir askı, damlalık, damla levhası
  const coilOnStand = modelObj('boru_kangal'); // Blender: kangal (orijin eksen ortası, eksen duvara dik)
  coilOnStand.position.set(0, 1.12, -0.085);
  hoseStand.add(coilOnStand);
  const hoseHit = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.75, 0.4), new THREE.MeshBasicMaterial({ visible: false }));
  hoseHit.position.set(0, 1.05, -0.05);
  hoseStand.add(hoseHit);
  hoseStand.position.set(HW - 0.22, F, bz);
  hoseStand.rotation.y = -Math.PI / 2;
  hoseStand.userData.coil = coilOnStand;
  group.add(hoseStand);
  interactable(hoseStand, { kind: 'hoseStand' });
  car.blockers.push({ u0: len / 2 + bz - 0.25, u1: len / 2 + bz + 0.25, v0: HW - 0.36, v1: 1.4 });
  // SU ALMA AĞZI: iki yan duvarın dışında, arka uca yakın (peron çeşmesinin hizası). Borunun vagon ucu buraya takılır;
  // depoya giden boru duvarın içinden geçer. Dış donanım: shell (dışarıdan hep görünür, contents'e taşınmaz).
  const hoseInlets = [];
  const iz = len / 2 - 1.0;
  for (const side of [-1, 1]) {
    const inlet = new THREE.Group();
    inlet.add(modelObj('su_girisi')); // Blender: perçinli flanş, pirinç ağız (orijin duvar yüzeyi, ağız +x'te 0,14 m)
    const cap = modelObj('su_girisi_kapak'); // zincirli toz kapağı: boru takılınca gizlenir
    inlet.add(cap);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.45, 0.45), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0.16, 0, 0);
    inlet.add(hit);
    inlet.position.set(side * (OH + 0.026), F + 0.42, iz);
    inlet.rotation.y = side > 0 ? 0 : Math.PI;
    inlet.userData.shell = true;
    inlet.userData.cap = cap;
    group.add(inlet);
    interactable(inlet, { kind: 'hoseInlet', side });
    hoseInlets.push({ group: inlet, side, cap, mouth: new THREE.Vector3(0.14, 0, 0) }); // mouth: ağzın inlet yerelindeki noktası
  }
  // SU DEPOSU: boru standının yakınında; üstte kapaklı huni, yanda su seviye camı (bkz. TrainInterior.setFuel)
  const tz = -len / 2 + 0.5; // ön duvara yakın, arada az boşluk
  const tank = new THREE.Group();
  tank.add(modelObj('su_deposu'));
  const tankLevel = modelObj('su_seviye'); // Blender: seviye çubuğu (orijin alt orta; scale.y ile dolar), cam yuvasına oturur
  tankLevel.position.set(-0.29, 0.13, 0);
  tank.add(tankLevel);
  tank.position.set(HW - 0.3, F, tz);
  group.add(tank);
  car.blockers.push({ u0: len / 2 + tz - 0.3, u1: len / 2 + tz + 0.3, v0: HW - 0.62, v1: 1.4 });
  const gauge = createGauge();
  gauge.group.position.set(BX + BR + 0.02, F + 1.45, bz1 - 0.4);
  gauge.group.rotation.y = Math.PI / 2;
  gauge.group.scale.setScalar(1.6);
  group.add(gauge.group);
  // su seviye göstergesi: basınç göstergesinin yanında, mavi kadran (dolu = ibre sağda)
  const waterGauge = createGauge('gosterge_su'); // mavi kadran, kırmızı yay yok (Blender)
  waterGauge.group.position.set(BX + BR + 0.02, F + 1.45, bz1 - 1.05);
  waterGauge.group.rotation.y = Math.PI / 2;
  waterGauge.group.scale.setScalar(1.6);
  group.add(waterGauge.group);
  signalBoard(group, tex, -len / 2 + 0.08, 1);
  pullCord(group, 0.6, car);
  return { group, panes: glassPanes(group, len, windows, CAR.winW, car), lamps: lamps(group, len), gauges: [gauge], firebox: glowFire, fireDoor: doorPivot, fireMouth: door, waterGauge, waterTank: { level: tankLevel }, hoseStand, hoseInlets, coalPile, seats: [] };
}

function buildPassenger(car, skin, tex) {
  const group = new THREE.Group();
  const parts = [];
  const len = car.len;
  const windows = windowsFor(len, 2.1, 1.2);
  shell(parts, len, skin, { windows });
  endWall(parts, -len / 2, true, skin);
  endWall(parts, len / 2, true, skin);
  const seats = [];
  // her pencerenin önünde karşılıklı koltuk çiftleri — duvara yaslı, ortada geniş koridor
  const SXc = HW - 0.42; // koltuk merkezi
  const SW = 0.72; // koltuk genişliği
  const inner = SXc - SW / 2; // koltuğun koridora bakan kenarı
  // Blender modelleri varsa kopyalar materyal başına tek mesh'te toplanır
  const seatM = [];
  const tableM = [];
  const rackM = [];
  for (const wz of windows) {
    for (const side of [-1, 1]) {
      for (const dz of [-0.5, 0.5]) {
        const zc = wz + dz;
        const back = dz < 0 ? -1 : 1;
        seatM.push(placeAt(side * SXc, F, zc, back > 0 ? 0 : Math.PI)); // modelin arkalığı +z'de
        seats.push({ x: side * SXc, z: zc, facing: back > 0 ? Math.PI : 0, side, npc: null, car }); // arkalığa sırtını verir (figür +z'ye bakar)
        // oyuncu boş koltuğa oturabilsin: minderin üstünde görünmez tıklama kutusu
        const seatHit = new THREE.Mesh(new THREE.BoxGeometry(SW - 0.1, 0.4, 0.45), new THREE.MeshBasicMaterial({ visible: false }));
        seatHit.position.set(side * SXc, F + 0.7, zc);
        group.add(seatHit);
        interactable(seatHit, { kind: 'passengerSeat', seat: seats[seats.length - 1] });
      }
      // pencere masası ve bagaj rafı (modellerde duvar +x tarafında; sol duvar için 180° döner)
      const rot = side > 0 ? 0 : Math.PI;
      tableM.push(placeAt(side * (HW - 0.16), F + 0.77, wz, rot));
      rackM.push(placeAt(side * (HW - 0.225), F + 2.565, wz, rot));
    }
    car.blockers.push({ u0: wz + len / 2 - 0.8, u1: wz + len / 2 + 0.8, v0: inner - 0.02, v1: HW + 0.1 });
    car.blockers.push({ u0: wz + len / 2 - 0.8, u1: wz + len / 2 + 0.8, v0: -HW - 0.1, v1: -inner + 0.02 });
  }
  group.add(kit.mesh(parts));
  for (const [name, mats] of [['koltuk', seatM], ['pencere_masasi', tableM], ['bagaj_rafi', rackM]]) {
    const baked = bakeModel(name, mats);
    if (baked) group.add(baked);
  }
  signalBoard(group, tex, -len / 2 + 0.08, 1);
  extinguisher(group, HW - 0.12, -len / 2 + 0.45, car);
  pullCord(group, 0, car);
  const racks = windows.flatMap((wz) => [-1, 1].map((side) => ({ x: side * (HW - 0.3), y: F + 2.67, z: wz, used: false, car })));
  return { group, panes: glassPanes(group, len, windows, CAR.winW, car), lamps: lamps(group, len), seats, racks };
}

/**
 * Tava: koyu demir gövde, ahşap sap (+x yönünde). blobs: ocaktaki tavada pişen malzemeleri gösteren 3 yuvarlak parça
 * (userData.blobs), renkleri/görünürlüğü InteriorGame ayarlar.
 */
export function buildPanModel({ blobs = false } = {}) {
  const g = new THREE.Group();
  g.add(modelProp('tava'));
  if (blobs) {
    g.userData.blobs = [];
    for (let i = 0; i < 3; i++) {
      const b = modelProp('tava_parca', { govde: 0xffffff }); // rengi pişirme durumuna göre InteriorGame boyar (b.userData.mat)
      b.userData.mat = new THREE.Color(); // model yoksa renk yazılacak yer tutucu
      b.traverse((m) => {
        if (m.isMesh && m.name === 'govde') b.userData.mat = m.material.color;
      });
      const a = (i / 3) * Math.PI * 2 + 0.5;
      b.position.set(Math.cos(a) * 0.07, 0.065, Math.sin(a) * 0.07);
      b.rotation.y = i * 2.1;
      b.visible = false;
      g.add(b);
      g.userData.blobs.push(b);
    }
  }
  return g;
}

/** Malzeme dolabındaki / eldeki malzeme modeli (kap şekli + renk; tabanı y=0'da) */
const INGREDIENT_MODELS = { jar: 'malzeme_kavanoz', bottle: 'malzeme_sise', sack: 'malzeme_cuval', box: 'malzeme_kutu', basket: 'malzeme_sepet' };
export function buildIngredientModel(ing) {
  const c = ing.color;
  const dark = new THREE.Color(c).multiplyScalar(0.55).getHex();
  return modelProp(INGREDIENT_MODELS[ing.shape] || INGREDIENT_MODELS.basket, { govde: c, koyu: dark });
}

/**
 * Yemekli vagon: sağ duvarda 3 masa (her biri 2 koltuk), solda ön uçta mutfak (ocak + altında tava dolabı, tarif notu, malzeme dolabı),
 * ön duvarda sipariş panosu. Ortada ≥ 1,6 m'lik kesintisiz koridor kalır.
 * Masa koltukları view.diningSeats'tedir: sıradan yolcular buraya yerleşmez, yalnızca yemek siparişi verenler oturur.
 */
export const DINING_TABLE_Z = [-2.4, 0, 2.4];
function buildDining(car, skin, tex) {
  const group = new THREE.Group();
  const parts = [];
  const len = car.len;
  const windows = DINING_TABLE_Z;
  shell(parts, len, skin, { windows });
  endWall(parts, -len / 2, true, skin);
  endWall(parts, len / 2, true, skin);
  const SXc = HW - 0.42;
  const SW = 0.72;
  const inner = SXc - SW / 2;
  const tables = [];
  const diningSeats = [];
  // Blender modelleri (orijin: zemin); yüklenemezse prosedürel yedek
  const addDM = (name, x, z) => {
    const m = bakeModel(name, [new THREE.Matrix4()]);
    if (!m) return false;
    m.position.set(x, F, z);
    group.add(m);
    return true;
  };
  const tableM = []; // masa + iki karşılıklı koltuk (modelde koltuk sırtları dışa)
  DINING_TABLE_Z.forEach((tz, i) => {
    const pair = [];
    for (const dz of [-0.6, 0.6]) {
      const zc = tz + dz;
      const back = dz < 0 ? -1 : 1;
      const seat = { x: SXc, z: zc, facing: back > 0 ? Math.PI : 0, side: 1, npc: null, car, table: i, dining: true };
      pair.push(seat);
      diningSeats.push(seat);
      // oyuncu masa koltuğuna da oturabilsin (yolcu koltuklarıyla aynı tıklama kutusu)
      const seatHit = new THREE.Mesh(new THREE.BoxGeometry(SW - 0.1, 0.4, 0.45), new THREE.MeshBasicMaterial({ visible: false }));
      seatHit.position.set(SXc, F + 0.7, zc);
      group.add(seatHit);
      interactable(seatHit, { kind: 'passengerSeat', seat });
    }
    tableM.push(placeAt(SXc, F, tz)); // masa: ayaklı, örtülü (Blender)
    car.blockers.push({ u0: tz + len / 2 - 0.95, u1: tz + len / 2 + 0.95, v0: inner - 0.02, v1: HW + 0.1 });
    tables.push({ index: i, z: tz, x: SXc, seats: pair, car });
  });

  const bakedTables = bakeModel('yemek_takimi', tableM);
  if (bakedTables) group.add(bakedTables);
  addDM('yemekli_ici', 0, 0); // duvar apliği, perdeler, tavan kirişleri

  // MUTFAK (sol duvar, ön uç): altında kanatlı dolap olan ocak tezgâhı, duvarda tarif notu, yanında malzeme dolabı
  // Gövdeler Blender modelleridir (ön yüzler kanatlar için açık; kanatlar, tava, ocak gözü, not aşağıda kodda).
  const KX = -HW + 0.35;
  const stoveZ = -len / 2 + 0.95;
  const noteZ = stoveZ + 0.69;
  const cupZ = stoveZ + 1.5;
  const SHELF_Y = [0.07, 0.52, 0.97, 1.42];
  const buffetZ = len / 2 - 1.8;
  addDM('ocak_tezgahi', KX, stoveZ);

  // MALZEME DOLABI: boy dolabı, 4 raf, iki kanatlı ahşap kapak
  addDM('kiler_dolabi', KX, cupZ);
  car.blockers.push({ u0: 0.3, u1: cupZ + 0.5 + len / 2 + 0.05, v0: -HW - 0.1, v1: KX + 0.4 });
  // BÜFE TEZGÂHI (sol duvar, arka uç): çay (semaver) ve sandviç tabağı; stok Nuri'den alınır
  const teaZ = buffetZ - 0.32;
  const sandZ = buffetZ + 0.32;
  addDM('bufe_tezgahi', KX, buffetZ);
  car.blockers.push({ u0: buffetZ - 0.67 + len / 2, u1: buffetZ + 0.67 + len / 2, v0: -HW - 0.1, v1: KX + 0.4 });
  group.add(kit.mesh(parts));
  for (const [bz, kind] of [[teaZ, 'buffetTea'], [sandZ, 'buffetSandwich']]) {
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.58), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(KX, F + 1.15, bz);
    group.add(hit);
    interactable(hit, { kind, car });
  }

  const hitMat = () => new THREE.MeshBasicMaterial({ visible: false });
  /** Menteşe etrafında dönen tek kanat: dir=+1 kanat menteşeden +z'ye, -1 ise -z'ye uzanır. Açılırken rotation.y = dir·θ */
  const leaf = (model, dir, pos) => {
    const g = modelProp(model); // Blender kanadı: orijin = menteşe ekseni, ön yüz +x; dir=+1/-1 için ayrı model (_a/_b)
    g.position.set(...pos);
    group.add(g);
    return g;
  };
  /** Kapağın arkasındaki boşluk: yalnızca içeriden (BackSide) vurulur, böylece önündeki eşyalar önce seçilir */
  const innerHit = (size, pos) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ visible: false, side: THREE.BackSide }));
    m.position.set(...pos);
    m.visible = false;
    group.add(m);
    return m;
  };

  // ocak altı dolabı: iki kanat, içinde tek tava
  const cabLeaves = [leaf('dolap_kanadi_a', 1, [KX + 0.355, F + 0.47, stoveZ - 0.63]), leaf('dolap_kanadi_b', -1, [KX + 0.355, F + 0.47, stoveZ + 0.63])];
  cabLeaves[0].userData.dir = 1;
  cabLeaves[1].userData.dir = -1;
  const cabInner = innerHit([0.66, 0.8, 1.22], [KX + 0.02, F + 0.47, stoveZ]);
  const cabPan = buildPanModel();
  cabPan.position.set(KX - 0.1, F + 0.06, stoveZ);
  cabPan.visible = false;
  group.add(cabPan);
  for (const l of cabLeaves) interactable(l, { kind: 'stoveCabinet', car });
  interactable(cabInner, { kind: 'stoveCabinet', car });
  interactable(cabPan, { kind: 'pan', car });

  // ocak: parıldayan ızgara (ısıyla parlar), üstündeki tava, pişme çubuğu
  const hob = modelProp('ocak_gozu', { kor: 0x2a1410 }); // 'kor' yuvası klonlanmış materyal: ısıyla emissive parlar (hob.userData.glow)
  hob.userData.glow = new THREE.MeshStandardMaterial(); // model yoksa renk yazılacak yer tutucu
  hob.traverse((m) => {
    if (m.isMesh && m.name === 'kor') hob.userData.glow = m.material;
  });
  hob.position.set(KX, F + 0.95, stoveZ);
  group.add(hob);
  const pan = buildPanModel({ blobs: true });
  pan.position.set(KX - 0.04, F + 0.955, stoveZ);
  pan.visible = false;
  group.add(pan);
  const barCanvas = document.createElement('canvas');
  barCanvas.width = 128;
  barCanvas.height = 24;
  const barTex = new THREE.CanvasTexture(barCanvas);
  barTex.colorSpace = THREE.SRGBColorSpace;
  const bar = new THREE.Sprite(new THREE.SpriteMaterial({ map: barTex, transparent: true, depthWrite: false }));
  bar.scale.set(0.6, 0.11, 1);
  bar.position.set(KX + 0.1, F + 1.45, stoveZ);
  bar.visible = false;
  group.add(bar);
  const stoveHit = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.5, 1.0), hitMat());
  stoveHit.position.set(KX, F + 1.15, stoveZ);
  group.add(stoveHit);
  interactable(stoveHit, { kind: 'stove', car });

  // raptiyeli tarif notu (canvas dokusu; içeriği InteriorGame çizer)
  const noteCanvas = document.createElement('canvas');
  noteCanvas.width = 280;
  noteCanvas.height = 360;
  const noteTex = new THREE.CanvasTexture(noteCanvas);
  noteTex.colorSpace = THREE.SRGBColorSpace;
  const note = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.36), new THREE.MeshBasicMaterial({ map: noteTex }));
  note.position.set(-HW + 0.015, F + 1.55, noteZ);
  note.rotation.y = Math.PI / 2;
  note.userData.procedural = 'canvas yazı düzlemi (tarif notu)';
  group.add(note);
  const tack = modelProp('raptiye'); // başı oda içine (+x) bakar; orijin kâğıt yüzeyi
  tack.position.set(-HW + 0.016, F + 1.55 + 0.15, noteZ);
  group.add(tack);
  const noteHit = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.3), hitMat());
  noteHit.position.set(-HW + 0.04, F + 1.55, noteZ);
  group.add(noteHit);
  interactable(noteHit, { kind: 'recipeNote', car });

  // malzeme dolabı kapakları, içi ve malzemeleri (INGREDIENTS tablosundan)
  const pantryLeaves = [leaf('kiler_kanadi_a', 1, [KX + 0.36, F + 0.95, cupZ - 0.5]), leaf('kiler_kanadi_b', -1, [KX + 0.36, F + 0.95, cupZ + 0.5])];
  pantryLeaves[0].userData.dir = 1;
  pantryLeaves[1].userData.dir = -1;
  for (const l of pantryLeaves) interactable(l, { kind: 'pantryDoor', car });
  const pantryInner = innerHit([0.66, 1.84, 0.92], [KX + 0.02, F + 0.95, cupZ]);
  interactable(pantryInner, { kind: 'pantryShelf', car });
  const items = [];
  for (let sh = 1; sh <= 4; sh++) {
    const list = INGREDIENTS.filter((i) => i.shelf === sh);
    const n = list.length;
    const m = n > 4 ? Math.ceil(n / 2) + (n % 2 === 0 ? 1 : 0) : n; // ön sıradaki sayı
    const span = 0.84;
    const stepF = span / m;
    const front = list.slice(0, m);
    const back = list.slice(m);
    const place = (ing, z, x) => {
      const g = new THREE.Group();
      g.add(buildIngredientModel(ing));
      const hit = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.26, 0.17), hitMat());
      hit.position.y = 0.13;
      g.add(hit);
      g.position.set(x, F + SHELF_Y[sh - 1], z);
      g.rotation.y = ((items.length * 0.7) % 1) * 0.5 - 0.25; // hafif düzensiz dizilim
      g.visible = false;
      group.add(g);
      interactable(g, { kind: 'ingredient', id: ing.id, car });
      items.push({ id: ing.id, obj: g });
    };
    front.forEach((ing, k) => place(ing, cupZ - span / 2 + stepF * (k + 0.5), KX + 0.1));
    // arka sıra: ön sıradaki eşyaların aralarına (görüş ve tıklama için)
    const mids = front.slice(1).map((_, k) => cupZ - span / 2 + stepF * (k + 1));
    back.forEach((ing, j) => place(ing, mids[back.length > 1 ? Math.round((j * (mids.length - 1)) / (back.length - 1)) : Math.floor(mids.length / 2)], KX - 0.15));
  }

  const orderBoard = createSignalTexture();
  signalBoard(group, orderBoard, -len / 2 + 0.08, 1); // sipariş panosu (ön duvar)
  signalBoard(group, tex, len / 2 - 0.08, -1); // makas panosu (arka duvar)
  extinguisher(group, -HW + 0.12, len / 2 - 0.6, car);
  pullCord(group, 1.2, car);
  const kitchen = {
    stove: stoveHit,
    hob,
    pan,
    bar,
    barCanvas,
    barTex,
    x: KX,
    z: stoveZ,
    car,
    note: { canvas: noteCanvas, tex: noteTex, hit: noteHit },
    cab: { open: false, leaves: cabLeaves, inner: cabInner, pan: cabPan },
    pantry: { open: false, leaves: pantryLeaves, inner: pantryInner, items, taken: new Map() },
  };
  return { group, panes: glassPanes(group, len, windows, CAR.winW, car), lamps: lamps(group, len), seats: [], diningSeats, tables, kitchen, orderBoard };
}

function buildObservation(car, skin, tex) {
  const group = new THREE.Group();
  const parts = [];
  const len = car.len;
  const windows = windowsFor(len, 1.7, 1.0);
  shell(parts, len, skin, { windows, winW: 1.58, glassRoof: true });
  endWall(parts, -len / 2, true, skin);
  endWall(parts, len / 2, true, skin);
  // Kanepe, teleskop sehpası, masa ve harita sehpası Blender modelleridir (model yoksa çizilmez)
  const sofaM = [];
  const SX = -0.78;
  const SZ = windows.find((w) => w > 1.3 && w < 2.6) ?? 1.7;
  const tripodM = [placeAt(SX, F, SZ, 0)];
  const tableM = [placeAt(0.75, F, 1.4, 0)];
  const mapM = [placeAt(0.9, F, -3.7, 0)];
  // yan kanepeler (2 x 2.1 m, sırtı duvarda)
  for (const side of [-1, 1]) for (const zc of [-1.85, 0.25]) sofaM.push(placeAt(side * 1.0, F, zc, side > 0 ? 0 : Math.PI));
  group.add(kit.mesh(parts));
  for (const [name, mats] of [['gozlem_kanepe', sofaM], ['gozlem_teleskop_sehpasi', tripodM], ['gozlem_masa', tableM], ['gozlem_harita_sehpasi', mapM]]) {
    const baked = bakeModel(name, mats);
    if (baked) group.add(baked);
  }
  if (hasModel('gozlem_harita_sehpasi')) car.blockers.push({ u0: 0.3, u1: 1.3, v0: 0.56, v1: 1.3 });
  car.blockers.push({ u0: len / 2 - 0.8 - 2.1 + len / 2 - len / 2, u1: len / 2 - 0.8 + 2.1, v0: 0.72, v1: 1.4 });
  car.blockers.push({ u0: len / 2 - 0.8 - 2.1, u1: len / 2 - 0.8 + 2.1, v0: -1.4, v1: -0.72 });
  car.blockers.push({ u0: SZ + len / 2 - 0.3, u1: SZ + len / 2 + 0.3, v0: -1.4, v1: SX + 0.28 }); // teleskop
  car.blockers.push({ u0: len / 2 + 1.1, u1: len / 2 + 1.7, v0: 0.45, v1: 1.05 });
  // cam tavan
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, len), glass());
  roof.rotation.x = Math.PI / 2;
  roof.position.y = F + H + 0.4;
  roof.userData.procedural = 'cam';
  group.add(roof);
  // teleskop (etkileşimli tüp): gövdesi Blender modeli; tıklama için görünmez kutu
  const scope = new THREE.Group();
  const scopeBaked = bakeModel('gozlem_teleskop', [new THREE.Matrix4()]);
  const scopeHit = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 1.05), new THREE.MeshBasicMaterial({ visible: false }));
  scope.add(scopeHit);
  if (scopeBaked) scope.add(scopeBaked);
  // objektif (-z ucu) pencereye (-x) dönük, hafif aşağı eğik
  scope.position.set(SX, F + 1.2, SZ);
  scope.rotation.set(-0.15, Math.PI / 2, 0, 'YXZ');
  group.add(scope);
  interactable(scope, { kind: 'telescope', scope });
  // fotoğraf makinesi
  // fotoğraf makinesi masada durur; masa (görünmez kutu) her zaman hedeflenebilir: alınır ve geri konur
  const camSpot = new THREE.Group();
  const cam = makeCameraModel();
  cam.position.y = 0.07;
  const camHit = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 0.6), new THREE.MeshBasicMaterial({ visible: false }));
  camHit.position.y = 0.05;
  camSpot.add(cam, camHit);
  camSpot.position.set(0.75, F + 0.75, 1.4);
  camSpot.userData.item = cam;
  group.add(camSpot);
  interactable(camSpot, { kind: 'cameraPickup', home: cam });
  signalBoard(group, tex, -len / 2 + 0.08, 1);
  extinguisher(group, -HW + 0.12, len / 2 - 0.5, car);
  return { group, panes: glassPanes(group, len, windows, 1.58, car), lamps: lamps(group, len), seats: [], scope, cameraModel: cam };
}

/** Fotoğraf makinesi: Blender modeli (gozlem_kamera; orijin gövde merkezi, lens -z). Model yoksa boş grup (mantık yer tutucusu). */
export function makeCameraModel() {
  const g = new THREE.Group();
  const baked = bakeModel('gozlem_kamera', [new THREE.Matrix4()]);
  if (baked) g.add(baked);
  return g;
}

function buildCollection(car, skin, tex, ctx) {
  const group = new THREE.Group();
  const parts = [];
  const len = car.len;
  const windows = windowsFor(len, 2.4, 1.6);
  shell(parts, len, skin, { windows });
  endWall(parts, -len / 2, true, skin);
  // Son vagonsa arkası seyir camı; arkasına vagon eklendiyse kapılı uç duvar
  const rearDoor = !!car.rearDoor;
  endWall(parts, len / 2, rearDoor, skin, !rearDoor);
  const tx = rearDoor ? 0.62 : 0; // kapı varsa gramofon masası yana çekilir, koridor açık kalır
  const tw = rearDoor ? 0.55 : 0.9;
  // Vitrinler, aplikler, çerçeveler, etiketler, gramofon masası, maketler ve kupalar Blender modelleridir (model yoksa çizilmez)
  const vitrinN = Math.max(1, Math.round((len - 1.2) / 3.4));
  const vitrinM = [];
  const labelM = [];
  const sconceM = [];
  const frameM = [];
  const gramTableM = [placeAt(tx, F, len / 2 - 1.4, 0).multiply(new THREE.Matrix4().makeScale(tw / 0.9, 1, 1))];
  for (const side of [-1, 1]) {
    const rot = side > 0 ? 0 : Math.PI; // modellerde duvar +x tarafındadır
    for (let k = 0; k < vitrinN; k++) vitrinM.push(placeAt(side * 1.12, F, (k - (vitrinN - 1) / 2) * 3.4, rot));
    // aplikler pencere aralarındaki duvar sütunlarında; çerçeveler pencerelerin üstünde
    for (const z of [windows[0] - 1.2, ...windows.map((w) => w + 1.2)]) sconceM.push(placeAt(side * HW, F + 1.9, z, rot));
    for (const w of windows) frameM.push(placeAt(side * HW, F + 2.78, w, rot));
  }
  group.add(kit.mesh(parts));
  car.blockers.push({ u0: 0.6, u1: len - 0.6, v0: 0.95, v1: 1.4 });
  car.blockers.push({ u0: 0.6, u1: len - 0.6, v0: -1.4, v1: -0.95 });
  car.blockers.push({ u0: len - 1.75, u1: len - 1.05, v0: tx - tw / 2, v1: tx + tw / 2 });
  // arka cam (yalnızca son vagonken)
  if (!rearDoor) {
    const rear = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, 1.5), glass());
    rear.position.set(0, F + 1.75, len / 2 + 0.02);
    rear.userData.procedural = 'cam';
    group.add(rear);
  }
  // gramofon (etkileşimli): gövdesi Blender modeli (boru ağzı odaya, -z'ye bakar); tıklama için görünmez kutu
  const gram = new THREE.Group();
  const gramBaked = bakeModel('koleksiyon_gramofon', [placeAt(0, 0, 0, Math.PI)]);
  const gramHit = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.6), new THREE.MeshBasicMaterial({ visible: false }));
  gramHit.position.y = 0.3;
  gram.add(gramHit);
  if (gramBaked) gram.add(gramBaked);
  gram.position.set(tx, F + 0.8, len / 2 - 1.4);
  group.add(gram);
  interactable(gram, { kind: 'gramophone' });
  // tren maketleri (kilidi açılmış kaplamalar, aksi halde gri) — sol raf: koleksiyon_maket modeli kaplama renginde boyanır
  const unlocked = ctx.unlockedTrains || ['brass'];
  const skins = Object.values(TRAIN_SKINS);
  const maketOwned = [];
  const maketLocked = [];
  skins.forEach((s, i) => {
    const t = { p: [-1.12, F + 0.6, -len / 2 + 1.2 + i * 0.95] };
    if (unlocked.includes(s.id)) maketOwned.push(...(modelParts('koleksiyon_maket', { body: s.body, trim: s.trim, glow: s.glow }, t) || []));
    else maketLocked.push(...(modelParts('koleksiyon_maket', { body: 0x444444, trim: 0x555555, glow: 0x333333, dark: 0x333333 }, t) || []));
  });
  if (maketOwned.length) group.add(kit.mesh(maketOwned, { metal: true }));
  if (maketLocked.length) group.add(kit.mesh(maketLocked));
  // başarım kupaları — sağ raf: kazanılan altın kupa, kazanılmayan kilitli yuva (Blender modelleri)
  const n = Math.min(16, ctx.achievements || 0);
  const cupGot = [];
  const cupLocked = [];
  for (let i = 0; i < 16; i++) (i < n ? cupGot : cupLocked).push(placeAt(1.12, F + (i < 8 ? 0.6 : 1.2), -len / 2 + 1.0 + (i % 8) * 0.75, 0));
  // etiket plakaları: maketlerin ve kupaların önünde raf üzerinde
  skins.forEach((_, i) => labelM.push(placeAt(-1.02, F + 0.6, -len / 2 + 1.2 + i * 0.95, Math.PI)));
  for (let i = 0; i < 16; i++) labelM.push(placeAt(1.02, F + (i < 8 ? 0.6 : 1.2), -len / 2 + 1.0 + (i % 8) * 0.75, 0));
  for (const [name, mats] of [['koleksiyon_vitrin', vitrinM], ['koleksiyon_etiket', labelM], ['koleksiyon_aplik', sconceM], ['koleksiyon_cerceve', frameM], ['koleksiyon_gramofon_masasi', gramTableM], ['koleksiyon_kupa', cupGot], ['koleksiyon_kupa_kilitli', cupLocked]]) {
    const baked = mats.length ? bakeModel(name, mats) : null;
    if (baked) group.add(baked);
  }
  // vitrin camı (ince, yarı saydam): raf önünde, alt dolap üstünden korkuluğa kadar (vitrin modeli varsa)
  if (hasModel('koleksiyon_vitrin')) {
    for (const side of [-1, 1]) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(vitrinN * 3.4 - 0.1, 0.88), glass());
      pane.rotation.y = Math.PI / 2;
      pane.position.set(side * 0.968, F + 1.04, 0);
      pane.userData.procedural = 'cam';
      group.add(pane);
    }
  }
  signalBoard(group, tex, -len / 2 + 0.08, 1);
  extinguisher(group, -HW + 0.12, -len / 2 + 0.5, car);
  pullCord(group, -1, car);
  return { group, panes: glassPanes(group, len, windows, CAR.winW, car), lamps: lamps(group, len), seats: [] };
}

/** Körük: vagonun arka ucundan sonrakinin önüne — yanlarda dışa açılan camlı peron kapıları bulunur */
export function buildBellows(len) {
  const g = CAR.gap;
  const z = len / 2 + g / 2;
  const group = new THREE.Group();
  const dh = CAR.doorHalf;
  const sideX = dh + 0.04; // vagon geçiş yan hizası

  // Blender körük gövdesi (akordeon kubbe, önlük, kıvrımlı dikmeler, tavan/zemin plakası); model boşluğun ortasında durur.
  // Model yoksa hiçbir şey çizilmez (kapı kanatları ve yer tutucu mantık aynen kalır).
  const bellowsModel = bakeModel('koruk_govde', [new THREE.Matrix4()], { distances: [12, 26] });
  if (bellowsModel) {
    bellowsModel.position.set(0, 0, z);
    group.add(bellowsModel);
  }

  // Sağ ve sol yanlara dışa açılan çift kanatlı camlı kapılar (duvarlara çarpmaz, titreme yapmaz)
  const leafW = g / 2 - 0.11; // tek kanat genişliği (~0.54 m)
  const gy0 = F + 0.85;
  const gy1 = F + 1.98;
  const sideDoors = [];

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      // Menteşe pivotu: direğin hemen iç kenarı (kapalıyken merkeze doğru uzanır)
      const hingeZ = z + sz * leafW;
      const pivot = new THREE.Group();
      pivot.position.set(sx * sideX, 0, hingeZ);

      // Kanat menteşeden merkeze (-sz) yönünde uzanır
      const dir = -sz;
      const cz = dir * (leafW / 2);
      // Kanat: koruk_kapi_kanadi modeli (menteşe orijinde, +z yönünde 0.54 m uzanır); dir < 0 ise y ekseninde 180° çevrilir
      const leaf = new THREE.Group();
      const leafModel = bakeModel('koruk_kapi_kanadi', [new THREE.Matrix4().makeRotationY(dir > 0 ? 0 : Math.PI).setPosition(0, F, 0)], { distances: [1e6, 1e6] });
      if (leafModel) leaf.add(leafModel);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(leafW - 0.16, gy1 - gy0), glass());
      pane.rotation.y = Math.PI / 2;
      pane.position.set(0, (gy0 + gy1) / 2, cz);
      pane.userData.procedural = 'cam';
      leaf.add(pane);
      pivot.add(leaf);
      group.add(pivot);
      sideDoors.push({ pivot, sx, sz });
    }
  }

  group.userData.open = 0;
  group.userData.setSideDoors = (o) => {
    group.userData.open = o;
    for (const d of sideDoors) d.pivot.rotation.y = d.sx * d.sz * (-o * 1.45);
  };
  return group;
}

export { buildBoiler };

/** Vagonlar arası çift kanatlı kayar kapı (vagonun arka kapı boşluğunda).
 *  set(open01) kanatları iki yana, duvarın içine kaydırır. */
export function buildSlidingDoor(len) {
  const dh = CAR.doorHalf;
  const g = new THREE.Group();
  const leaves = [];
  for (const s of [-1, 1]) {
    // çerçeve: alt panel, üst kuşak, iki dikme; ortası cam (arka vagon görünür)
    const cx = s * dh / 2;
    const gy0 = F + 0.85;
    const gy1 = F + 2.0;
    // Kanat: kayar_kapi_kanadi modeli (kapı ortasındaki kenar orijinde, +x yönünde dh uzanır); sol kanat y ekseninde 180° çevrilir
    const leaf = new THREE.Group();
    const leafModel = bakeModel('kayar_kapi_kanadi', [new THREE.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI).setPosition(0, F, 0)], { distances: [1e6, 1e6] });
    if (leafModel) leaf.add(leafModel);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(dh - 0.16, gy1 - gy0), glass());
    pane.userData.procedural = 'cam';
    pane.position.set(cx, (gy0 + gy1) / 2, 0);
    leaf.add(pane);
    g.add(leaf);
    leaves.push({ mesh: leaf, s });
  }
  g.position.z = len / 2 + CAR.wall / 2 + 0.05; // kanat arka yüzü pirinç kasanın (duvar +2 cm) 5 mm önünde: kasa ile çakışmaz
  return {
    group: g,
    open: 0,
    locked: false,
    set(o) {
      this.open = o;
      for (const l of leaves) l.mesh.position.x = l.s * o * (dh + 0.02);
    },
  };
}

/**
 * Dış Blender modelleri: boji, tampon/koşum/basamak, pencere çerçeveleri, çatı donanımı.
 * Hepsi userData.shell = true ile view.group'ta kalır (uzak vagonlarda da çizilir; contents'e taşınmaz).
 * Model yüklenemediyse ilgili parça atlanır (boji için shell() prosedürel yedeği çizer).
 */
const ROOF_GEAR_SKIP = new Set(['cab', 'boiler', 'observation']);
function addExteriorModels(view, car) {
  const len = car.len;
  const z0 = -len / 2;
  const z1 = len / 2;
  const put = (obj) => {
    if (!obj) return;
    obj.userData.shell = true;
    view.group.add(obj);
  };
  const d = { distances: [10, 22] };
  put(bakeModel('boji', [placeAt(0, 0, z0 + 1.4), placeAt(0, 0, z1 - 1.4)], d));
  put(bakeModel('tampon_kosum', [placeAt(0, 0, z1, 0), placeAt(0, 0, z0, Math.PI)], d));
  if (hasModel('pencere_cercevesi') && view.panes?.length) {
    const q = new THREE.Quaternion();
    const mats = view.panes.map((pane) => {
      const w = pane.mesh.geometry?.parameters?.width || CAR.winW;
      q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, pane.side > 0 ? 0 : Math.PI);
      return new THREE.Matrix4().compose(
        // kabuk_<tip> dış kaplama yüzü TAM OH+0.025: çerçeve 3 mm dışarıda (taban yüzü kaplamayla aynı düzlemde titreşmesin)
        new THREE.Vector3(pane.side * (OH + 0.028), F + (CAR.winSill + CAR.winTop) / 2, pane.z),
        q,
        // 6 mm içe: pirinç dudak, kaplamanın pencere kenarı yüzünü örter
        new THREE.Vector3(1, (1.5 - 0.012) / 1.5, (w - 0.012) / 1.6),
      );
    });
    // Tek seviye (LOD yok): 560 üçgenlik çerçevede LOD geçişi kenarlarda atlama yapıyordu
    put(bakeModel('pencere_cercevesi', mats, { distances: [1e6, 1e6] }));
  }
  if (!ROOF_GEAR_SKIP.has(car.type)) {
    const n = len >= 9 ? 3 : 2;
    const zs = n === 3 ? [-len * 0.3, 0, len * 0.3] : [-len * 0.28, len * 0.28];
    const roofTop = F + H - 1.25 + roofR(); // kavisli çatının sırt çizgisi
    put(bakeModel('cati_donanimi', zs.map((z) => placeAt(0, roofTop - 0.02, z)), d));
  }
}

export function buildCar(car, skin, tex, ctx = {}) {
  HW = car.hw || CAR.halfWidth;
  OH = HW + (CAR.outerHalf - CAR.halfWidth);
  shellSpec = null;
  try {
    const view = buildCarInner(car, skin, tex, ctx);
    view.group.name = `car:${car.type}`; // trainAudit etiketi
    view.shellSpec = shellSpec; // kabuk modelinin parametreleri (car_params.json ile aynı olmalı)
    addExteriorModels(view, car);
    // Kabuk (zemin, duvar, tavan, çatı, camlar) grupta kalır; geri kalan her şey view.contents'e taşınır.
    // İçerideyken uzak vagonlarda yalnızca contents gizlenir: tren dışarıdan hep tam görünür.
    const contents = new THREE.Group();
    for (const child of [...view.group.children]) if (!child.userData.shell) contents.add(child);
    view.group.add(contents);
    // Kabuk: kabuk_<tip> Blender modeli, tek çizim çağrısı (vertex color; body/trim kaplama rengi). Model yoksa çizilmez.
    const sp = shellParts(car, skin);
    if (sp?.length) {
      const shellMesh = kit.mesh(sp);
      shellMesh.name = 'kabuk';
      shellMesh.userData.shell = true;
      view.group.add(shellMesh);
    }
    view.contents = contents;
    return view;
  } finally {
    shellSpec = null;
    HW = CAR.halfWidth;
    OH = CAR.outerHalf;
  }
}

function buildCarInner(car, skin, tex, ctx) {
  switch (car.type) {
    case 'cab':
      return buildCab(car, skin, tex);
    case 'boiler':
      return buildBoiler(car, skin, tex);
    case 'passenger':
      return buildPassenger(car, skin, tex);
    case 'dining':
      return buildDining(car, skin, tex);
    case 'observation':
      return buildObservation(car, skin, tex);
    case 'collection':
      return buildCollection(car, skin, tex, ctx);
    case 'vip':
      return buildVip(car, skin, tex);
    case 'post':
      return buildPost(car, skin, tex);
    case 'freight':
      return buildFreight(car, skin, tex);
    default:
      return buildPassenger(car, skin, tex);
  }
}

// ------------------------------------------------------------------ geç oyun vagonları (tasarım §12)
const VIP_SEAT = 0x5a1020; // bordo kadife
const GOLD = 0xe8c060;

/**
 * VIP vagonu: yolcu vagonunun kabuğu, ama 8 koltuk — her pencerenin önünde bordo kadife koltuk (aralarında altın şerit), bordo halı, altın taç arması.
 * Koltuklar `vip: true` taşır (bileti ×3).
 */
function buildVip(car, skin, tex) {
  const group = new THREE.Group();
  const parts = [];
  const len = car.len;
  const windows = windowsFor(len, 2.1, 1.2);
  shell(parts, len, skin, { windows });
  endWall(parts, -len / 2, true, skin);
  endWall(parts, len / 2, true, skin);
  const seats = [];
  const SXc = HW - 0.42;
  const inner = SXc - 0.4;
  // Halı, koltuklar, pencere masaları, bagaj rafları ve arma Blender modelleridir (model yoksa çizilmez)
  const carpetM = [placeAt(0, F, 0)];
  const seatM = [];
  const tableM = [];
  const rackM = [];
  for (const wz of windows) {
    for (const side of [-1, 1]) {
      // koltuk: yan duvara sırtını verir, koridora bakar
      seatM.push(placeAt(side * SXc, F, wz, side > 0 ? Math.PI / 2 : -Math.PI / 2)); // modelin arkalığı -Y (üç +z); duvara döner
      const seat = { x: side * SXc, z: wz, facing: side > 0 ? -Math.PI / 2 : Math.PI / 2, side, npc: null, car, vip: true };
      seats.push(seat);
      const seatHit = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 0.7), new THREE.MeshBasicMaterial({ visible: false }));
      seatHit.position.set(side * SXc, F + 0.7, wz);
      group.add(seatHit);
      interactable(seatHit, { kind: 'passengerSeat', seat });
      const wrot = side > 0 ? 0 : Math.PI; // pencere masası/bagaj rafı modellerinde duvar +x
      tableM.push(placeAt(side * (HW - 0.16), F + 0.77, wz, wrot));
      rackM.push(placeAt(side * (HW - 0.225), F + 2.565, wz, wrot));
      car.blockers.push({ u0: wz + len / 2 - 0.5, u1: wz + len / 2 + 0.5, v0: side > 0 ? inner - 0.02 : -HW - 0.1, v1: side > 0 ? HW + 0.1 : -inner + 0.02 });
    }
  }
  // arma: ön duvarda altın taç (kaide + üç sivri uç)
  const armaM = [placeAt(0, F + 2.75, -len / 2 + 0.09)]; // panonun yüzü +z'ye bakar
  group.add(kit.mesh(parts));
  for (const [name, mats] of [['vip_hali', carpetM], ['vip_koltuk', seatM], ['pencere_masasi', tableM], ['bagaj_rafi', rackM], ['vip_arma', armaM]]) {
    const baked = bakeModel(name, mats);
    if (baked) group.add(baked);
  }
  signalBoard(group, tex, -len / 2 + 0.08, 1);
  extinguisher(group, HW - 0.12, -len / 2 + 0.45, car);
  pullCord(group, 0, car);
  const racks = windows.flatMap((wz) => [-1, 1].map((side) => ({ x: side * (HW - 0.3), y: F + 2.67, z: wz, used: false, car })));
  return { group, panes: glassPanes(group, len, windows, CAR.winW, car), lamps: lamps(group, len), seats, racks };
}

/** Posta vagonu: iki yanda gözlü mektup rafları, uçlarda posta çuvalı yığınları, ortada tartı tezgâhı; koridor açık kalır. */
function buildPost(car, skin, tex) {
  const group = new THREE.Group();
  const parts = [];
  const len = car.len;
  const windows = windowsFor(len, 2.1, 1.2);
  shell(parts, len, skin, { windows });
  endWall(parts, -len / 2, true, skin);
  endWall(parts, len / 2, true, skin);
  // Mektup dolabı, tartı tezgâhı, çuvallar ve pano Blender modelleridir (model yoksa çizilmez)
  const dolapM = [];
  const tezgahM = [];
  const cuvalM = [];
  const panoM = [placeAt(0, F + 2.7, -len / 2 + 0.1)]; // panonun yüzü +z'ye bakar
  // sol: mektup gözleri (3 sıra pigeonhole), pencerelerin altında kalan alçak dolap
  const LX = -HW + 0.3;
  dolapM.push(placeAt(LX, F, 0)); // modelin önü +x, uzunluğu 5 m (len - 3)
  car.blockers.push({ u0: 1.5, u1: len - 1.5, v0: -HW - 0.1, v1: LX + 0.3 });
  // sağ: tartı tezgâhı + pirinç terazi, yanında zarf yığını
  const RX = HW - 0.35;
  const dz = 0.2;
  tezgahM.push(placeAt(RX, F, dz)); // modelin duvarı +x; terazi z-0.3, zarflar z+0.4
  car.blockers.push({ u0: len / 2 + dz - 0.8, u1: len / 2 + dz + 0.8, v0: RX - 0.35, v1: HW + 0.1 });
  // uçlarda çuvallar
  for (const [sz, sx] of [[-len / 2 + 0.7, HW - 0.4], [len / 2 - 0.7, HW - 0.4], [len / 2 - 0.7, -HW + 0.4]]) {
    for (let i = 0; i < 3; i++) {
      const ox = (i % 2) * 0.35 - 0.17;
      const oy = Math.floor(i / 2) * 0.42;
      cuvalM.push(placeAt(sx + (i === 1 ? 0.03 : 0), F + oy * 0.92, sz + ox, i * 1.9 + sz)); // yığın: iki tabanda, biri üstte
    }
    car.blockers.push({ u0: sz + len / 2 - 0.5, u1: sz + len / 2 + 0.5, v0: sx - 0.5, v1: sx + 0.5 });
  }
  group.add(kit.mesh(parts));
  for (const [name, mats] of [['posta_dolap', dolapM], ['posta_tezgah', tezgahM], ['posta_cuval', cuvalM], ['posta_pano', panoM]]) {
    const baked = bakeModel(name, mats);
    if (baked) group.add(baked);
  }
  signalBoard(group, tex, -len / 2 + 0.08, 1);
  extinguisher(group, -HW + 0.12, len / 2 - 0.45, car);
  return { group, panes: glassPanes(group, len, windows, CAR.winW, car), lamps: lamps(group, len), seats: [], racks: [] };
}

/** Yük vagonu: pencere yok (yalnızca üstte havalandırma şeridi), iki yanda sandık yığınları ve fıçılar, ortada geniş geçit; kapı hattı açık. */
function buildFreight(car, skin, tex) {
  const group = new THREE.Group();
  const parts = [];
  const len = car.len;
  shell(parts, len, skin, { windows: [] });
  endWall(parts, -len / 2, true, skin);
  endWall(parts, len / 2, true, skin);
  // Sandık, palet, fıçı, halat, raf, pano ve havalandırma Blender modelleridir (model yoksa çizilmez)
  const crateM = [];
  const paletM = [];
  const barrelM = [];
  const coilM = [];
  const shelfM = [];
  const bands = [-len / 2 + 1.4, -len / 2 + 2.9, len / 2 - 2.9, len / 2 - 1.4];
  bands.forEach((z, i) => {
    const side = i % 2 ? 1 : -1;
    const x = side * (HW - 0.5);
    const py = 0.14; // sandık paletin üstünde durur
    paletM.push(placeAt(x, F, z));
    crateM.push(placeAt(x, F + py, z));
    if (i < 2) crateM.push(placeAt(x, F + py + 0.7, z, 0.2).multiply(new THREE.Matrix4().makeScale(0.82, 0.71, 0.78))); // üstte küçük sandık
    car.blockers.push({ u0: z + len / 2 - 0.5, u1: z + len / 2 + 0.5, v0: side > 0 ? x - 0.45 : -HW - 0.1, v1: side > 0 ? HW + 0.1 : x + 0.45 });
  });
  // fıçılar: orta bölümde sağ duvar boyunca
  for (const z of [-0.5, 0.5]) {
    barrelM.push(placeAt(HW - 0.45, F, z, Math.PI)); // musluk koridora (-x) bakar
  }
  car.blockers.push({ u0: len / 2 - 1.0, u1: len / 2 + 1.0, v0: HW - 0.8, v1: HW + 0.1 });
  // halat bobini (+x duvar, ön uçta) ve duvar boyunca demir raflar
  const cz = -len / 2 + 0.55;
  coilM.push(placeAt(HW - 0.5, F, cz));
  if (hasModel('yuk_halat')) car.blockers.push({ u0: cz + len / 2 - 0.5, u1: cz + len / 2 + 0.5, v0: HW - 0.95, v1: HW + 0.1 });
  for (const [side, rz] of [[-1, -0.6], [1, 1.5]]) {
    shelfM.push(placeAt(side * (HW - 0.2), F, rz, side > 0 ? 0 : Math.PI)); // modelin duvarı +x
    if (hasModel('yuk_raf')) car.blockers.push({ u0: rz + len / 2 - 0.6, u1: rz + len / 2 + 0.6, v0: side > 0 ? HW - 0.45 : -HW - 0.1, v1: side > 0 ? HW + 0.1 : -HW + 0.45 });
  }
  const panoM = [placeAt(0, F + 2.7, -len / 2 + 0.1)]; // panonun yüzü +z'ye bakar
  const ventM = [placeAt(0, F + 2.65, 0).multiply(new THREE.Matrix4().makeScale((HW * 2 - 0.1) / 2.5, 1, 1))]; // tavan havalandırma şeridi
  group.add(kit.mesh(parts));
  for (const [name, mats] of [['yuk_sandik', crateM], ['yuk_palet', paletM], ['yuk_varil', barrelM], ['yuk_halat', coilM], ['yuk_raf', shelfM], ['yuk_pano', panoM], ['yuk_havalandirma', ventM]]) {
    const baked = bakeModel(name, mats);
    if (baked) group.add(baked);
  }
  signalBoard(group, tex, -len / 2 + 0.08, 1);
  extinguisher(group, -HW + 0.12, len / 2 - 0.45, car);
  return { group, panes: [], lamps: lamps(group, len), seats: [], racks: [] };
}

/**
 * Yükseltme ipuçları (yalnızca görsel; koltuk/NPC/etkileşim nesnelerine dokunmaz, ayrı bir grup olarak eklenir):
 * konfor: 1 koltuk minderlerine turkuaz kılıf, 2 + pirinç sırt başlığı, 3 + koridor halısı.
 * mutfak: 1 masa örtüsü, 2 + pirinç şamdan, 3 + altın yürüyücü ve tabak.
 */
export function applyCarUpgrades(view, up) {
  const old = view.group.getObjectByName('upgradeDecor');
  if (old) {
    view.group.remove(old);
    old.traverse((o) => {
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    });
  }
  const car = view.car;
  if (!car || !up) return;
  // Süsler Blender modelleridir: model adı -> yerleşim matrisleri (kopyalar materyal başına tek mesh'te birleşir)
  const list = new Map();
  const put = (name, m) => {
    if (!list.has(name)) list.set(name, []);
    list.get(name).push(m);
  };
  const hw = car.hw || CAR.halfWidth;
  if (car.type === 'passenger' && up.comfort > 0) {
    for (const s of view.seats || []) {
      const back = s.facing === Math.PI ? 1 : -1;
      put('yukselt_kilif', placeAt(s.x, F, s.z)); // kılıflı minder
      if (up.comfort >= 2) put('yukselt_baslik', placeAt(s.x, F, s.z + back * 0.25)); // pirinç başlık
    }
    if (up.comfort >= 3) put('yukselt_hali', placeAt(0, F, 0).multiply(new THREE.Matrix4().makeScale(1, 1, (car.len - 1.0) / 9.0))); // koridor halısı
    // pencere başına (bagaj rafları pencerelerin üstündedir): 4. seviye masa lambası, 5. seviye kadife perde
    for (const r of up.comfort >= 4 ? view.racks || [] : []) {
      const side = Math.sign(r.x);
      put('yukselt_lamba', placeAt(side * (hw - 0.2), F + 0.77, r.z + 0.1));
      if (up.comfort >= 5) put('yukselt_perde', placeAt(side * (hw - 0.07), F, r.z, side > 0 ? 0 : Math.PI)); // modelde duvar +x
    }
  } else if (car.type === 'dining' && up.kitchen > 0) {
    const x = hw - 0.42;
    for (const tz of DINING_TABLE_Z) {
      const fine = up.kitchen >= 4; // krem örtü, lacivert şerit, altın tabaklar
      put(fine ? 'yukselt_ortu_ince' : 'yukselt_ortu', placeAt(x, F + 0.742, tz)); // masa örtüsü (yüzeyi F+0.748)
      if (up.kitchen >= 2) put('yukselt_samdan', placeAt(x, F + 0.748, tz + 0.2));
      if (up.kitchen >= 3) put('yukselt_vazo', placeAt(x + 0.25, F + 0.748, tz - 0.05));
      if (fine) {
        put('yukselt_tabak', placeAt(x, F + 0.748, tz - 0.12)); // altın tabaklar
        put('yukselt_tabak', placeAt(x, F + 0.748, tz + 0.02).multiply(new THREE.Matrix4().makeScale(0.77, 0.77, 0.77)));
      }
      if (up.kitchen >= 5) put('yukselt_sarkit', placeAt(x, F + 3.15, tz)); // tavandan sarkan lamba
    }
  }
  if (!list.size) return;
  const decor = new THREE.Group();
  decor.name = 'upgradeDecor';
  for (const [name, mats] of list) {
    const baked = bakeModel(name, mats);
    if (baked) decor.add(baked);
  }
  view.group.add(decor);
}

export { brokenGlass, glass };
