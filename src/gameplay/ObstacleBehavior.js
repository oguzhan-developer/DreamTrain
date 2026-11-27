// Engel davranışlarının saf hesaplaması. Bütün oynanış hareketleri trenin KALAN MESAFESİNE (rem) bağlıdır,
// böylece hız değişimleri (Rüya Odağı, hız tüneli) varıştaki durumu değiştirmez → adil ve deterministik.
import { laneX, GAME } from '../config/gameConfig.js';

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

export function centerX(lanes) {
  if (lanes.length === 1) return laneX(lanes[0]);
  return (laneX(lanes[0]) + laneX(lanes[lanes.length - 1])) / 2;
}

export function halfWidth(spec) {
  return spec.lanes.length >= 2 ? 3.3 + (spec.lanes.length - 2) * 2 : 1.25;
}

/** laneShift anahtar kareleri boyunca yanal konum. keys: rem azalan sırada. */
export function laneShiftX(keys, rem) {
  if (rem >= keys[0].rem) return laneX(keys[0].lane);
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    if (rem >= b.rem) {
      // aralığın son %60'ında hareket et
      const t = (a.rem - rem) / (a.rem - b.rem);
      return laneX(a.lane) + (laneX(b.lane) - laneX(a.lane)) * smooth((t - 0.4) / 0.6);
    }
  }
  return laneX(keys[keys.length - 1].lane);
}

/**
 * Engel durumunu hesapla.
 * @param {object} o  engel kaydı (spec + runtime)
 * @param {number} trainD
 * @param {number} playerLane  trenin şu anki mantıksal şeridi (takip eden engeller için)
 * @param {number} dt  takip yumuşatması için
 */
export function obstacleState(o, trainD, playerLane = 1, dt = 0) {
  const p = o.params || {};
  const rem = o.d - trainD;
  const rt = (o.rt ||= { x: centerX(o.lanes), lockedLane: -1 });
  const st = o.state || (o.state = { x: 0, y: 0, d: o.d, active: true, visible: true, marker: false, open: 0, phase: 0, locked: false });
  st.d = o.d;
  st.y = 0;
  st.visible = true;
  st.marker = false;
  st.active = true;
  st.locked = false;
  st.x = centerX(o.lanes);

  switch (o.behavior) {
    case 'laneShift':
      st.x = laneShiftX(p.keys, rem);
      st.locked = rem <= p.lockRem;
      break;
    case 'timed': {
      if (rem <= p.lockRem) {
        st.active = p.activeAtArrival;
        st.locked = true;
        st.phase = 0;
      } else {
        const ph = (((rem / p.cycle + p.phase) % 1) + 1) % 1;
        st.phase = ph;
        st.active = ph < p.duty;
      }
      // görsel kapanma oranı yumuşak
      const target = st.active ? 1 : 0;
      rt.open = rt.open === undefined ? target : rt.open + (target - rt.open) * Math.min(1, dt * 8);
      st.open = rt.open;
      break;
    }
    case 'falling': {
      st.marker = rem <= p.markerRem;
      if (rem > p.fallStart) {
        st.y = p.height;
        st.visible = rem <= p.markerRem;
        st.active = false;
      } else if (rem > p.fallEnd) {
        const t = (p.fallStart - rem) / (p.fallStart - p.fallEnd);
        st.y = p.height * (1 - t * t);
        st.active = false;
      } else {
        st.y = 0;
        st.active = true;
      }
      break;
    }
    case 'crossing':
      st.x = centerX(o.lanes) - p.dirSign * rem * p.rate;
      break;
    case 'tracking': {
      if (rem > p.lockRem) {
        const target = laneX(playerLane);
        rt.x += (target - rt.x) * Math.min(1, dt * 2.2);
        rt.lockedLane = -1;
      } else {
        if (rt.lockedLane < 0) {
          // en yakın şeride kilitlen
          rt.lockedLane = Math.max(0, Math.min(2, Math.round(rt.x / 4) + 1));
          o.lanes = [rt.lockedLane];
          o.lane = rt.lockedLane;
        }
        const target = laneX(rt.lockedLane);
        rt.x += (target - rt.x) * Math.min(1, dt * 6);
        st.locked = true;
      }
      st.x = rem <= p.lockRem && Math.abs(rt.x - laneX(rt.lockedLane)) < 0.05 ? laneX(rt.lockedLane) : rt.x;
      break;
    }
    case 'oncoming':
      st.d = o.d + Math.max(0, rem) * p.k;
      break;
    case 'illusion':
      st.active = false;
      break;
    default:
      break;
  }
  return st;
}

/** Ön tampon engelin derinlik aralığına girdiğinde çarpışma testi. */
export function hitTest(st, o, trainX, halfW = GAME.trainHalfWidth) {
  if (!st.active || o.dissolved || o.scared) return false;
  if (o.behavior === 'tracking' && st.locked) return Math.abs(trainX - laneX(o.lanes[0])) < halfWidth(o) + halfW;
  return Math.abs(trainX - st.x) < halfWidth(o) + halfW;
}

/** Kıl payı: çarpışmadan geçerken yanal boşluk eşik altındaysa. */
export function nearMissTest(st, o, trainX, halfW = GAME.trainHalfWidth) {
  if (o.behavior === 'illusion') return false;
  const gap = Math.abs(trainX - st.x) - (halfWidth(o) + halfW);
  return gap >= 0 && gap < GAME.nearMissMargin;
}
