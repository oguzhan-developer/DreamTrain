// İlk oyun ipuçları: oyuncu bir adımı bir kez yapınca o ipucu bir daha hiç gösterilmez (kayıtta tutulur).
// Adımlar sırayla gösterilir; tamamlananlar atlanır.

export const TUTORIAL_STEPS = [
  { id: 'walk', text: '<b>W A S D</b> ile yürü, fareyle etrafına bak' },
  { id: 'lever', text: 'Makas yaklaşınca kabindeki <b>SOL / DÜZ / SAĞ</b> kollarından birini çek' },
  { id: 'coal', text: '<b>Kazan dairesinde</b> küreğe kömür al ve kazan kapağına at' },
  { id: 'talk', text: 'Başında <b>❗</b> olan bir yolcuyla konuş' },
];

export class Tutorial {
  /** @param {object} save SaveSystem; save.data.tutorial = { stepId: true } */
  constructor(save) {
    this.save = save;
    this.flash = 0; // tamamlanınca kısa "✓" gösterimi
    this.flashText = '';
  }

  get done() {
    this.save.data.tutorial ||= {};
    return this.save.data.tutorial;
  }

  /** Şu an gösterilecek adım (hepsi bittiyse null) */
  current() {
    return TUTORIAL_STEPS.find((s) => !this.done[s.id]) || null;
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

  update(dt) {
    if (this.flash > 0) this.flash -= dt;
  }

  /** HUD için: { html, done } ya da null */
  view() {
    if (this.flash > 0) return { html: `✓ ${this.flashText}`, done: true };
    const s = this.current();
    if (!s) return null;
    const i = TUTORIAL_STEPS.indexOf(s) + 1;
    return { html: `<small>İpucu ${i}/${TUTORIAL_STEPS.length}</small> ${s.text}`, done: false };
  }
}
