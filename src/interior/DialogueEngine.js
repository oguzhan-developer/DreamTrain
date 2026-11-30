// SAF DİYALOG MOTORU (Three.js / DOM yok): yolcu hikâye ağaçlarını yürütür.
// InteriorGame yalnızca bu motoru çağırır; ekranı, imleci ve oyun etkilerini (prizma, puan, defter) kendisi uygular.
//
// Hikâye kaydı:  { id, name, bio, mood, greetings: [..], refuse: [..], nodes: { start: {...}, ... } }
// Düğüm:         { say: 'replik' | ['replik', ...], face: 'sad', options: [Seçenek], end?: true, done?: true, effect?: Etki, if?: Koşul }
// Seçenek:       { text: 'oyuncunun cümlesi', to: 'düğüm', effect?: Etki, if?: Koşul }   (to yoksa konuşma kapanır)
// Etki:          { happy: ±n, prisms: n, score: n, note: 'deftere not', icon: '💬', flag: 'a' | ['a'], unflag, cooldown: sn, resume: 'düğüm' }
// Koşul (hepsi VE): { biome: 'ocean' | [..], notBiome, flag, notFlag, happyMin, happyMax, held: 'tea' | [..], windowOpen: true, seen: 'düğüm', notSeen }
//   - Oyunun kendi koyduğu otomatik bayraklar: 'tea' (çay ikram edildi), 'blanket' (battaniye), 'woken' (uyandırıldı)
// Düğümde done:true → hikâye bitti sayılır; sonraki konuşmalar "selamlaşma" havuzundan gelir (resume yoksa).
// Düğümde/seçenekte resume:'x' → sonraki konuşma start yerine x düğümünden başlar.

export const FACES = ['neutral', 'happy', 'sad', 'angry', 'surprised', 'scared', 'sleepy'];
export const FACE_EMOJI = { neutral: '😐', happy: '🙂', sad: '😢', angry: '😠', surprised: '😲', scared: '😨', sleepy: '😴' };

export const LIMITS = { line: 140, optionText: 70, maxOptions: 4 };

const asArr = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const pickFrom = (a, rng) => a[Math.min(a.length - 1, Math.floor(rng() * a.length))];

/** Boş hikâye ilerlemesi (yolcu başına) */
export function newState() {
  return { flags: {}, seen: {}, resume: null, cooldown: 0, done: false, talks: 0 };
}

/** Kayda yazılabilir (düz JSON) hâl */
export function packStory(s) {
  if (!s) return null;
  return { flags: Object.keys(s.flags).filter((k) => s.flags[k]), seen: Object.keys(s.seen), resume: s.resume, cooldown: Math.max(0, Math.round(s.cooldown)), done: !!s.done, talks: s.talks | 0 };
}

export function unpackStory(p) {
  const s = newState();
  if (!p) return s;
  for (const k of p.flags || []) s.flags[k] = true;
  for (const k of p.seen || []) s.seen[k] = true;
  s.resume = p.resume || null;
  s.cooldown = Math.max(0, +p.cooldown || 0);
  s.done = !!p.done;
  s.talks = p.talks | 0;
  return s;
}

/** Koşul sağlanıyor mu? ctx: { biome, held, happy, windowOpen } */
export function matches(cond, ctx = {}, state = newState()) {
  if (!cond) return true;
  if (cond.biome != null && !asArr(cond.biome).includes(ctx.biome)) return false;
  if (cond.notBiome != null && asArr(cond.notBiome).includes(ctx.biome)) return false;
  if (cond.flag != null && !asArr(cond.flag).every((f) => state.flags[f])) return false;
  if (cond.notFlag != null && asArr(cond.notFlag).some((f) => state.flags[f])) return false;
  if (cond.happyMin != null && (ctx.happy ?? 1) < cond.happyMin) return false;
  if (cond.happyMax != null && (ctx.happy ?? 1) > cond.happyMax) return false;
  if (cond.held != null && !asArr(cond.held).includes(ctx.held)) return false;
  if (cond.windowOpen != null && !!ctx.windowOpen !== !!cond.windowOpen) return false;
  if (cond.seen != null && !asArr(cond.seen).every((n) => state.seen[n])) return false;
  if (cond.notSeen != null && asArr(cond.notSeen).some((n) => state.seen[n])) return false;
  return true;
}

/** Etkiyi ilerlemeye işler; oyunun uygulayacağı sonucu döndürür */
export function applyEffect(state, eff) {
  const out = { happy: 0, prisms: 0, score: 0, note: null, icon: null, cooldown: 0 };
  if (!eff) return out;
  out.happy = eff.happy || 0;
  out.prisms = eff.prisms || 0;
  out.score = eff.score || 0;
  out.note = eff.note || null;
  out.icon = eff.icon || null;
  for (const f of asArr(eff.flag)) state.flags[f] = true;
  for (const f of asArr(eff.unflag)) delete state.flags[f];
  if (eff.resume) state.resume = eff.resume;
  if (eff.cooldown > 0) {
    state.cooldown = eff.cooldown;
    out.cooldown = eff.cooldown;
  }
  return out;
}

function mergeOutcome(a, b) {
  return { happy: a.happy + b.happy, prisms: a.prisms + b.prisms, score: a.score + b.score, note: [a.note, b.note].filter(Boolean).join(' · ') || null, icon: a.icon || b.icon, cooldown: Math.max(a.cooldown, b.cooldown) };
}

/** Düğümü açar: görünür seçenekleri süzer, görülenlere/etkiye/bitişe işler. Dönüş: görünüm. */
export function openNode(story, state, id, ctx = {}, rng = Math.random) {
  const node = story.nodes[id];
  if (!node) return null;
  state.seen[id] = true;
  if (state.resume === id) state.resume = null; // devam düğümüne gelindi: tüketilir (etki yeniden kurabilir)
  const outcome = applyEffect(state, node.effect);
  if (node.done) state.done = true;
  const options = (node.options || []).map((o, i) => ({ i, text: o.text })).filter((o) => matches(node.options[o.i].if, ctx, state));
  const say = Array.isArray(node.say) ? pickFrom(node.say, rng) : node.say;
  return { id, say, face: node.face || story.mood || 'neutral', options, end: !!node.end || options.length === 0, done: !!node.done, outcome };
}

/** Konuşma hangi düğümden başlar? */
export function startId(story, state) {
  return state.resume && story.nodes[state.resume] ? state.resume : 'start';
}

/** Hikâye tamamen anlatıldı mı (resume bekleyen yok)? */
export function isFinished(story, state) {
  return !!state.done && !(state.resume && story.nodes[state.resume]);
}

/** Konuşmayı başlat. Dönüş: { greeting: true, say, face } (hikâye bitmiş) ya da düğüm görünümü */
export function begin(story, state, ctx = {}, rng = Math.random) {
  state.talks++;
  if (isFinished(story, state)) {
    const g = story.greetings?.length ? pickFrom(story.greetings, rng) : '…';
    return { greeting: true, id: null, say: g, face: 'happy', options: [], end: true, done: false, outcome: applyEffect(state, null) };
  }
  return openNode(story, state, startId(story, state), ctx, rng);
}

/** Seçenek seçildi. Dönüş: { outcome, view|null } — view yoksa konuşma kapanır. Geçersizse null. */
export function choose(story, state, nodeId, optIndex, ctx = {}, rng = Math.random) {
  const node = story.nodes[nodeId];
  const opt = node?.options?.[optIndex];
  if (!opt || !matches(opt.if, ctx, state)) return null;
  let outcome = applyEffect(state, opt.effect);
  if (!opt.to) return { outcome, view: null };
  const view = openNode(story, state, opt.to, ctx, rng);
  if (!view) return { outcome, view: null };
  outcome = mergeOutcome(outcome, view.outcome);
  return { outcome, view };
}

/** Reddetme süresi (cooldown) azalt */
export function tickState(state, dt) {
  if (state.cooldown > 0) state.cooldown = Math.max(0, state.cooldown - dt);
}

export function refusalLine(story, rng = Math.random) {
  return pickFrom(story?.refuse?.length ? story.refuse : ['…', 'Şimdi konuşmak istemiyorum.', 'Beni rahat bırakın lütfen.'], rng);
}

// ------------------------------------------------------------------ doğrulama (test + geliştirme)
/**
 * Hikâye verisini denetler. Dönüş: sorun listesi (boşsa geçerli).
 * Kurallar: start var, her `to`/`resume` geçerli, erişilebilir ≥2 farklı son, ≥3 katman, done var, resume var,
 * en az bir biyom koşullu seçenek, replikler ≤140, seçenek metni ≤70, face geçerli, ≥3 selamlaşma.
 */
export function validateStory(story) {
  const P = [];
  const id = story?.id || '?';
  const err = (m) => P.push(`${id}: ${m}`);
  if (!story || typeof story !== 'object') return ['hikâye yok'];
  if (!story.id) err('id yok');
  if (!story.name) err('name yok');
  if (!story.bio || story.bio.length < 20) err('bio yok/kısa');
  if (story.mood && !FACES.includes(story.mood)) err(`mood geçersiz: ${story.mood}`);
  if (!Array.isArray(story.greetings) || story.greetings.length < 3) err('en az 3 selamlaşma (greetings) gerekli');
  for (const g of story.greetings || []) if (g.length > LIMITS.line) err(`selamlaşma çok uzun: ${g.slice(0, 20)}…`);
  for (const g of story.refuse || []) if (g.length > LIMITS.line) err(`refuse çok uzun: ${g.slice(0, 20)}…`);
  const nodes = story.nodes || {};
  if (!nodes.start) {
    err('start düğümü yok');
    return P;
  }
  let hasDone = false;
  let hasResume = false;
  let biomeOpt = false;
  const checkEff = (e, where) => {
    if (!e) return;
    if (e.resume) {
      hasResume = true;
      if (!nodes[e.resume]) err(`${where}: resume geçersiz '${e.resume}'`);
    }
    if (e.note && e.note.length > 120) err(`${where}: not çok uzun`);
  };
  const checkCond = (c, where) => {
    if (c?.biome != null) biomeOpt = true;
  };
  for (const [nid, n] of Object.entries(nodes)) {
    const where = `düğüm ${nid}`;
    const lines = Array.isArray(n.say) ? n.say : [n.say];
    if (!lines.length || lines.some((l) => typeof l !== 'string' || !l)) err(`${where}: say boş`);
    for (const l of lines) if (typeof l === 'string' && l.length > LIMITS.line) err(`${where}: replik ${l.length} karakter (>140)`);
    if (n.face && !FACES.includes(n.face)) err(`${where}: face geçersiz '${n.face}'`);
    if (n.done) hasDone = true;
    checkEff(n.effect, where);
    checkCond(n.if, where);
    const opts = n.options || [];
    if (opts.length > LIMITS.maxOptions) err(`${where}: ${opts.length} seçenek (>4)`);
    if (!n.end && !opts.length) err(`${where}: seçeneksiz ama end değil`);
    if (n.end && opts.length) err(`${where}: end ama seçenek var`);
    if (nid === 'start' && (opts.length < 2 || opts.length > 4)) err('start 2–4 seçenek içermeli');
    opts.forEach((o, i) => {
      const w = `${where} seçenek ${i + 1}`;
      if (!o.text) err(`${w}: text yok`);
      else if (o.text.length > LIMITS.optionText) err(`${w}: metin ${o.text.length} karakter (>70)`);
      if (o.to && !nodes[o.to]) err(`${w}: to geçersiz '${o.to}'`);
      checkEff(o.effect, w);
      checkCond(o.if, w);
    });
  }
  if (!hasDone) err('hiçbir düğümde done:true yok');
  if (!hasResume) err('hiçbir etkide resume yok (ikinci konuşma devam etmeli)');
  if (!biomeOpt) err("biyoma koşullu ('if: { biome }') en az bir seçenek/düğüm gerekli (trende yaşanan an)");
  // erişilebilirlik: koşulları yok sayarak (en geniş), resume hedefleri de kök sayılır
  const roots = ['start'];
  for (const n of Object.values(nodes)) {
    for (const e of [n.effect, ...(n.options || []).map((o) => o.effect)]) if (e?.resume && nodes[e.resume]) roots.push(e.resume);
  }
  const dist = new Map();
  const q = [];
  for (const r of new Set(roots)) {
    dist.set(r, r === 'start' ? 0 : 1);
    q.push(r);
  }
  while (q.length) {
    const cur = q.shift();
    for (const o of nodes[cur]?.options || []) if (o.to && nodes[o.to] && !dist.has(o.to)) {
      dist.set(o.to, dist.get(cur) + 1);
      q.push(o.to);
    }
  }
  for (const nid of Object.keys(nodes)) if (!dist.has(nid)) err(`erişilemeyen düğüm: ${nid}`);
  const ends = [...dist.keys()].filter((nid) => nodes[nid].end || !(nodes[nid].options || []).length);
  if (ends.length < 2) err(`en az 2 farklı son gerekli (bulunan ${ends.length})`);
  // katman: start'tan en uzak düğümün derinliği (start = katman 1)
  const fromStart = new Map([['start', 1]]);
  const qq = ['start'];
  while (qq.length) {
    const cur = qq.shift();
    for (const o of nodes[cur]?.options || []) if (o.to && nodes[o.to] && !fromStart.has(o.to)) {
      fromStart.set(o.to, fromStart.get(cur) + 1);
      qq.push(o.to);
    }
  }
  if (Math.max(...fromStart.values()) < 3) err('en az 3 konuşma katmanı gerekli');
  return P;
}
