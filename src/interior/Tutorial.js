// İlk oyun ipuçları: oyuncu bir adımı bir kez yapınca o ipucu bir daha hiç gösterilmez (kayıtta tutulur).
// Temel adımlar sırayla gösterilir; durumla ilgili adımlar (when) yalnızca o durum oluşunca ve öncelikli gösterilir.

export const TUTORIAL_STEPS = [
  { id: 'walk', text: '<b>W A S D</b> ile yürü, fareyle etrafına bak' },
  { id: 'lever', text: 'Makas yaklaşınca kabindeki <b>SOL / DÜZ / SAĞ</b> kollarından birini çek' },
  { id: 'coal', text: '<b>Kazan dairesinde</b> standdan küreği al, küreğe kömür doldur ve kazan kapağına at' },
  { id: 'talk', text: 'Başında <b>❗</b> olan bir yolcuyla konuş' },
  {
    id: 'stopArm',
    when: 'stopSoon',
    priority: true,
    text: 'Bir <b>Rüya Durağı</b> yaklaşıyor! Sağ üstteki süre bitmeden kabindeki kırmızı <b>DURAK şalterini</b> çek. Çekmezsen durak kaçar, peronda bekleyenler binemez.',
  },
  {
    id: 'focus',
    when: 'focusReady',
    priority: true,
    text: '<b>Rüya Odağı dolu!</b> Boşluk: zaman yavaşlar, sen hızlanırsın — uzaktaki makasa ya da yangına yetiş.',
  },
  {
    id: 'stopDepart',
    when: 'stopReady',
    priority: true,
    text: 'Yolcular indi ve bindi. Kalkmak için kabindeki <b>DURAK şalterini kaldır</b> — sen kaldırmadan tren duraktan çıkmaz.',
  },
];

export class Tutorial {
  /** @param {object} save SaveSystem; save.data.tutorial = { stepId: true } */
  constructor(save) {
    this.save = save;
    this.flash = 0; // tamamlanınca kısa "✓" gösterimi
    this.flashText = '';
    this.ctx = {};
  }

  get done() {
    this.save.data.tutorial ||= {};
    return this.save.data.tutorial;
  }

  /** Şu an gösterilecek adım (yoksa null). ctx: { stopSoon, stopReady, ... } */
  current(ctx = this.ctx) {
    const open = (s) => !this.done[s.id] && (!s.when || ctx[s.when]);
    return TUTORIAL_STEPS.find((s) => s.priority && open(s)) || TUTORIAL_STEPS.find((s) => !s.priority && open(s)) || null;
  }

  /** Oyuncu bir şey yaptı: ilgili adım tamamlanır ve kalıcı olarak kaydedilir. */
  complete(id) {
    if (this.done[id] || !TUTORIAL_STEPS.some((s) => s.id === id)) return false;
    const step = this.current();
    this.done[id] = true;
    this.save.save();
    if (step && step.id === id) {
      this.flash = 1.6;
      this.flashText = step.text;
    }
    return true;
  }

  update(dt, ctx) {
    if (ctx) this.ctx = ctx;
    if (this.flash > 0) this.flash -= dt;
  }

  /** HUD için: { html, done } ya da null */
  view() {
    if (this.flash > 0) return { html: `✓ ${this.flashText}`, done: true };
    const s = this.current();
    if (!s) return null;
    if (s.when) return { html: `<small>İpucu · Durak</small> ${s.text}`, done: false };
    const basics = TUTORIAL_STEPS.filter((x) => !x.when);
    return { html: `<small>İpucu ${basics.indexOf(s) + 1}/${basics.length}</small> ${s.text}`, done: false };
  }
}
