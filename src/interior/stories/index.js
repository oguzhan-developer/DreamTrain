// Yolcu hikâyeleri: görünüm kimliği (look.id) → hikâye kaydı. Biçim ve kurallar için ../DialogueEngine.js.
import generic1 from './generic1.js';
import generic2 from './generic2.js';
import rare from './rare.js';
import biomesA from './biomesA.js';
import biomesB from './biomesB.js';
import biomesC from './biomesC.js';
import biomesD from './biomesD.js';
import fallback from './fallback.js';

export const STORY_LIST = [...generic1, ...generic2, ...rare, ...biomesA, ...biomesB, ...biomesC, ...biomesD];
export const STORIES = Object.fromEntries(STORY_LIST.map((s) => [s.id, s]));
/** Özel hikâyesi olmayan (ileride eklenecek) görünümler için genel yedek havuzu */
export const FALLBACK_STORIES = fallback;

/** Görünüm kimliğine göre hikâye; yoksa kimlikten türetilen yedek */
export function storyFor(lookId, name = '') {
  const s = STORIES[lookId];
  if (s) return s;
  if (!FALLBACK_STORIES.length) return null;
  let h = 0;
  for (const c of String(lookId)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { ...FALLBACK_STORIES[h % FALLBACK_STORIES.length], id: lookId, name: name || FALLBACK_STORIES[h % FALLBACK_STORIES.length].name };
}
