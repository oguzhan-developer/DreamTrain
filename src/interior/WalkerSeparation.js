// Yürüyen yolcuların birbirinin içinden geçmemesi için tek bir ayırma kuralı.
// Koridorda karşılaşan iki yolcudan sıralaması düşük olan yoluna devam eder; diğeri koltuk tarafındaki kenara çekilir,
// gerekirse (gövdeler çok yaklaşırsa) o kare ilerlemeyi durdurup bekler. Uzun beklemede roller değişir (kilitlenme koruması).

export const SEP = {
  lane: 0.45, // aynı şeritte sayılma: |Δv| bundan küçükse
  look: 1.6, // bu boyuna mesafeden itibaren kenara çekilmeye başlar
  stall: 0.55, // şeritteyken bu mesafenin altında yürüyüş durur
  hard: 0.46, // gövde teması: iki yolcu da durur
  side: 0.5, // kenar şeridi (|v|)
  rate: 6, // kenara çekilme / dönüş yumuşaklığı (1/sn)
  deadlock: 2, // bu kadar sn bekleyen, öncelik alıp ilerler
  swapFor: 3.5, // rol değişiminin süresi
};

/**
 * @param {Array<{key:any, rank:number, u:number, v:number, pu:number, pv:number, side:number, st:object}>} ws
 *   u,v: bu karedeki (kaymasız) konum; pu,pv: önceki kare; side: koltuk tarafı (+1/-1); st: kalıcı durum nesnesi
 * Her w.st için `off` (yan kayma) ve `hold` (bu kare ilerleme geri alınsın) güncellenir.
 */
export function separate(ws, dt) {
  for (const w of ws) {
    const s = w.st;
    s.off ??= 0;
    s.holdT ??= 0;
    s.swap = Math.max(0, (s.swap || 0) - dt);
    s.want = 0;
    s.hold = false;
    s.conflict = false;
  }
  const rank = (w) => w.rank - (w.st.swap > 0 ? 1000 : 0);
  for (let i = 0; i < ws.length; i++) {
    for (let j = i + 1; j < ws.length; j++) {
      const A = ws[i];
      const B = ws[j];
      const du = B.u - A.u;
      if (Math.abs(du) > SEP.look || Math.abs(B.v - A.v) > SEP.lane) continue;
      const [Y, P] = rank(A) > rank(B) ? [A, B] : [B, A];
      Y.st.conflict = true;
      Y.st.want = (Y.side || 1) * SEP.side - Y.v;
      const lim = Y.maxOff ?? SEP.side; // kapı/körük yakınında yana çekilme alanı dar
      Y.st.want = Math.max(-lim, Math.min(lim, Y.st.want));
      const ve = (w) => w.v + w.st.off;
      const dist = Math.hypot(B.u - A.u, ve(B) - ve(A));
      const closing = (P.u - Y.u) * (Y.u - Y.pu) > 0 || (Y.u - P.u) * (P.u - P.pu) > 0;
      if (dist < SEP.hard) {
        // gövde teması: yol veren durur, öncelikli geçer (ikisi birden durunca kapıda kilitleniyorlardı)
        Y.st.hold = true;
      } else if (dist < SEP.stall && Math.abs(ve(B) - ve(A)) < SEP.lane && closing) {
        Y.st.hold = true;
      }
      if (Y.st.hold) {
        Y.st.holdT += dt;
        if (Y.st.holdT > SEP.deadlock) {
          Y.st.swap = SEP.swapFor; // bekleyen önceliği alır, diğeri kenara çekilir
          Y.st.holdT = 0;
        }
      }
    }
  }
  for (const w of ws) {
    const s = w.st;
    if (!s.hold) s.holdT = Math.max(0, s.holdT - dt);
    const target = s.conflict ? s.want : 0;
    s.off += (target - s.off) * Math.min(1, dt * SEP.rate);
    const lim = w.maxOff ?? SEP.side;
    s.off = Math.max(-lim, Math.min(lim, s.off));
  }
}
