// Yumuşak dönüş yardımcıları: figürlerin yönü anında değil, en kısa yoldan ve sınırlı hızla değişir.

/** Açıyı [-π, π] aralığına sarar */
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Figür y=0 iken +z'ye bakar; yerel (dx, dz) yönüne bakan y açısı */
export const faceAngle = (dx, dz) => Math.atan2(dx, dz);

export const TURN_RATE = 7; // en yüksek dönüş hızı (rad/sn)
const TURN_EASE = 10; // hedefe yaklaşırken yavaşlama sertliği (1/sn)

/**
 * `obj.rotation.y` değerini `target` açısına doğru yumuşakça çevirir.
 * En kısa yönü seçer (±π sarma), kare başına en fazla `rate * dt` döner ve hedefe yaklaştıkça yavaşlar.
 * Dönüş sonrası kalan açı farkını (mutlak, rad) döndürür.
 */
export function turnToward(obj, target, dt, rate = TURN_RATE) {
  const diff = wrapAngle(target - obj.rotation.y);
  if (Math.abs(diff) < 1e-4) {
    obj.rotation.y = target;
    return 0;
  }
  const want = diff * (1 - Math.exp(-TURN_EASE * dt));
  const max = rate * dt;
  const step = Math.max(-max, Math.min(max, want));
  obj.rotation.y += step;
  return Math.abs(diff - step);
}

/** Dönüş sürerken yürüme hızı çarpanı: küçük açıda tam hız, büyük açıda yavaşlar (yerinde durup dönme yok) */
export const turnGait = (off) => (off < 0.25 ? 1 : Math.max(0.35, 1 - off / 2));
