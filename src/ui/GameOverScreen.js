// "UYANDIN" — koşu sonu istatistikleri.
import { EVENT_BY_ID } from '../director/EventCatalog.js';

const $ = (id) => document.getElementById(id);

export class GameOverScreen {
  render({ run, record, achievements }) {
    const fmt = (n) => Number(n).toLocaleString('tr-TR');
    const t = Math.round(run.time);
    const events = [...new Set([...run.encounters, ...run.specialEvents])].map((id) => EVENT_BY_ID[id]?.name || id);
    const rows = [
      ['Toplam skor', fmt(run.score)],
      ['Kat edilen mesafe', `${fmt(Math.floor(run.distance))} m`],
      ['Toplanan yolcu', fmt(run.passengers)],
      ['En yüksek combo', fmt(run.maxCombo)],
      ['Geçilen biyom', fmt(run.biomesPassed)],
      ['Mükemmel makas', fmt(run.perfectSwitches)],
      ['Tamamlanan görev', fmt(run.tasksDone || 0)],
      ['Kaçırılan görev', fmt(run.tasksFailed || 0)],
      ['Kıl payı geçiş', fmt(run.nearMisses)],
      ['Özel olaylar', fmt(events.length)],
      ['Toplam oyun süresi', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`],
    ];
    $('go-stats').innerHTML = rows.map(([a, b]) => `<div>${a}</div><div>${b}</div>`).join('') + (events.length ? `<div class="sep"></div><div style="grid-column:1/-1;font-size:13px;opacity:.8">${events.slice(0, 8).join(' · ')}</div>` : '');
    $('go-record').classList.toggle('hidden', !record);
    $('go-ach').textContent = achievements.length ? `Yeni başarım: ${achievements.map((a) => a.name).join(', ')}` : '';
  }
}
