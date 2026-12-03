// Bekleyen peron yolcularının hafif "idle" hareketleri (saf mantık, Three.js'e bağımlı değil).
// Figür = buildPassengerFigure gövdesi: obj.rotation {x,y,z}, obj.userData.limbs = [{ obj, kind:'leg'|'arm', side }].
// Hareketler her karede mevcut yürüyüş salınımının ÜSTÜNE eklenir (updateWalk uzuvları her kare mutlak yazar); yeni nesne üretilmez.

/** Oturuşta bacaklar öne doğru bu kadar kalkar (rad); kalça pivotundan döner */
export const SIT_LEG = -1.25;
/** Oturan kalça yüksekliği (peron zeminine göre): bank minderi 0,47 + uyluk kalınlığı */
export const SIT_HIP = 0.54;

const smooth = (e) => e * e * (3 - 2 * e);
/** Başta yumuşak giriş, sonda yumuşak çıkış (0..1) */
const env = (u) => smooth(u < 0.2 ? u / 0.2 : u > 0.8 ? (1 - u) / 0.2 : 1);

export const IDLE_KINDS = ['watch', 'look', 'shift', 'nod'];
export const SIT_KINDS = ['watch', 'look', 'swing'];

/** Figürde bacak varsa oturtulabilir; kalça yüksekliğini (obj yerel) döndürür, yoksa null */
export function hipHeight(obj) {
  const legs = obj.userData.limbs?.filter((l) => l.kind === 'leg');
  return legs && legs.length ? legs[0].obj.position.y : null;
}

/** Oturan figürün holder y'si (blend: 0 ayakta .. 1 oturuyor) */
export function sitY(standY, hip, scale, blend) {
  const seated = standY + SIT_HIP - hip * scale;
  return standY + (seated - standY) * smooth(blend);
}

/** Oturma karışımı bacaklara yansır (updateWalk'tan SONRA çağrılır) */
export function applySitLegs(obj, blend) {
  const limbs = obj.userData.limbs;
  if (!limbs || blend <= 0) return;
  const a = SIT_LEG * smooth(blend);
  for (const l of limbs) if (l.kind === 'leg') l.obj.rotation.x += a;
}

export function newIdle(rng = Math.random) {
  return { t: 1 + rng() * 5, kind: null, k: 0, dur: 1, sgn: 1, arm: null, act: 1, px: 0, pz: 0, dirty: false };
}

function startKind(I, obj, seated, rng) {
  const kinds = seated ? SIT_KINDS : IDLE_KINDS;
  I.kind = kinds[Math.floor(rng() * kinds.length)];
  I.k = 0;
  I.sgn = rng() < 0.5 ? -1 : 1;
  I.dur = I.kind === 'watch' ? 2.6 + rng() * 1.2 : I.kind === 'look' ? 3.2 + rng() * 1.6 : I.kind === 'nod' ? 1.6 + rng() * 0.8 : 2.4 + rng() * 1.2;
  I.arm = null;
  if (I.kind === 'watch') {
    const arms = obj.userData.limbs?.filter((l) => l.kind === 'arm');
    if (!arms || !arms.length) I.kind = 'look';
    else I.arm = arms[Math.floor(rng() * arms.length)].obj;
  }
}

/**
 * Bir bekleyenin idle karesi. obj: figür gövdesi, (x,z): holder konumu (yürüyorsa hareket yok sayılır), baseX: gövde eğimi tabanı
 * (kaçırılan durakta boyun bükük). Yürüyen/kuyrukta kayan yolcuda etkisi yumuşakça söner.
 */
export function tickIdle(I, obj, dt, x, z, seated, baseX = 0, rng = Math.random) {
  const mv = Math.abs(x - I.px) + Math.abs(z - I.pz) > 1e-4;
  I.px = x;
  I.pz = z;
  I.act += ((mv ? 0 : 1) - I.act) * Math.min(1, dt * 6);
  if (I.kind) {
    if ((I.k += dt) >= I.dur) {
      I.kind = null;
      I.t = 2.5 + rng() * 6;
    }
  } else if (!mv && (I.t -= dt) <= 0) startKind(I, obj, seated, rng);
  if (!I.kind) {
    if (I.dirty) {
      obj.rotation.y = 0;
      obj.rotation.x = baseX;
      I.dirty = false;
    }
    return;
  }
  const u = I.k / I.dur;
  const e = env(u) * I.act;
  I.dirty = true;
  const wave = Math.sin(u * Math.PI * 2);
  let lean = 0;
  let yaw = 0;
  switch (I.kind) {
    case 'watch':
      I.arm.rotation.x += -1.75 * e; // kol öne-yukarı: saatine bakar
      lean = 0.1 * e;
      yaw = I.sgn * 0.18 * e;
      break;
    case 'look':
      yaw = I.sgn * 0.8 * wave * e; // etrafına bakınır
      break;
    case 'nod':
      lean = 0.13 * Math.sin(u * Math.PI) * e * (1 + 0.25 * wave); // başını eğer
      break;
    case 'shift':
      obj.rotation.z += 0.07 * wave * e; // ağırlık verir
      for (const l of obj.userData.limbs || []) if (l.kind === 'leg') l.obj.rotation.x += 0.09 * wave * e * l.side;
      break;
    case 'swing':
      for (const l of obj.userData.limbs || []) if (l.kind === 'leg') l.obj.rotation.x += 0.12 * wave * e * l.side; // oturan bacak sallar
      break;
    default:
      break;
  }
  obj.rotation.x = baseX + lean;
  obj.rotation.y = yaw;
}
