// "UYANDIN" — koşu sonu: puan yerine Yolculuk Defteri özeti.
import { EVENT_BY_ID } from '../director/EventCatalog.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

/** Koşudan tek cümlelik hikâye özeti */
export function journeyStory(run) {
  const fmt = (n) => Number(n).toLocaleString('tr-TR');
  const parts = [];
  const happy = run.happyPassengers || 0;
  parts.push(`${fmt(Math.floor(run.distance))} m yol aldın`);
  if (run.biomesPassed > 0) parts.push(`${fmt(run.biomesPassed + 1)} rüya diyarı gördün`);
  if (run.passengers > 0) parts.push(`${fmt(run.passengers)} yolcu trene bindi`);
  if (happy > 0) parts.push(`${fmt(happy)} yolcuya yardım ettin`);
  const last = parts.pop();
  return `Bu yolculukta ${parts.length ? `${parts.join(', ')} ve ${last}` : last}.`;
}

export class GameOverScreen {
  render({ run, achievements }) {
    const fmt = (n) => Number(n).toLocaleString('tr-TR');
    const t = Math.round(run.time);
    const events = [...new Set([...run.encounters, ...run.specialEvents])].map((id) => EVENT_BY_ID[id]?.name || id);
    $('go-story').textContent = journeyStory(run);
    const rows = [
      ['Kat edilen mesafe', `${fmt(Math.floor(run.distance))} m`],
      ['Trene binen yolcu', fmt(run.passengers)],
      ['Yardım edilen yolcu', fmt(run.happyPassengers || 0)],
      ['Geçilen biyom', fmt(run.biomesPassed)],
      ['Tamamlanan görev', fmt(run.tasksDone || 0)],
      ['Kaçırılan görev', fmt(run.tasksFailed || 0)],
      ['Mükemmel makas', fmt(run.perfectSwitches)],
      ['Yapılan durak', fmt(run.stopsMade || 0)],
      ['Kaçırılan durak', fmt(run.stopsMissed || 0)],
      ['Kızgın inen yolcu', fmt(run.angryLeft || 0)],
      ['Yolculuk süresi', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`],
    ];
    $('go-stats').innerHTML = rows.map(([a, b]) => `<div>${a}</div><div>${b}</div>`).join('') + (events.length ? `<div class="sep"></div><div style="grid-column:1/-1;font-size:13px;opacity:.8">Gördüğün olaylar: ${events.slice(0, 8).map(esc).join(' · ')}</div>` : '');
    // Defterden son notlar
    const notes = (run.journal || []).slice(-6).reverse();
    $('go-journal').innerHTML = notes.length
      ? `<h3>📖 Yolculuk Defteri</h3>${notes.map((e) => `<div class="gj"><span>${e.icon}</span> ${esc(e.text)} <small>${Math.floor(e.t / 60)}:${String(Math.floor(e.t % 60)).padStart(2, '0')}</small></div>`).join('')}`
      : '';
    $('go-record').classList.add('hidden'); // puan gösterilmediği için rekor rozeti de yok
    $('go-ach').textContent = achievements.length ? `Yeni başarım: ${achievements.map((a) => a.name).join(', ')}` : '';
  }
}
