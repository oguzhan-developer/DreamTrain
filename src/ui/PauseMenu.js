// Duraklatma menüsü: Devam, Yeniden Başla, Ayarlar, Ana Menü. Davranışlar UIController'daki eylemlere bağlıdır.
export class PauseMenu {
  constructor(game) {
    this.game = game;
  }

  /** Duraklatmada ilk butona odaklan (klavyeyle gezinme). */
  focusFirst() {
    document.querySelector('#menu-pause button')?.focus();
  }
}
