// Ana menü, "Nasıl Oynanır" ve "İstatistikler" ekranları.
import { keyLabel } from '../input/KeyboardInput.js';
import { MAIN_BIOME_IDS } from '../config/biomeConfig.js';

const $ = (id) => document.getElementById(id);

export class MainMenu {
  constructor(game) {
    this.game = game;
  }

  refresh() {
    $('menu-highscore').textContent = this.game.save.data.highScore.toLocaleString('tr-TR');
  }

  renderHowto() {
    const b = this.game.input.bindings;
    const k = (a) => b[a].map((c) => `<kbd>${keyLabel(c)}</kbd>`).join(' / ');
    const cards = [
      ['Makaslar', `Tren kendiliğinden ilerler. Yalnızca <b>makas bölgelerinde</b> şerit değiştirebilirsin. Raydaki parlayan oklar ve üstteki gösterge yaklaşan makası gösterir. ${k('left')} sola, ${k('right')} sağa.`],
      ['Makas türleri', 'Tek (tek yön) · Çift (iki yön) · Zincir (art arda) · Titrek (bıçak yanıp söner, karar bıçak o yönü gösterince kilitlenir) · Gecikmeli (mekanizma geç açılır, erken karar ver) · Hızlı (kısa pencere) · Gizli (zemindeki işaretleri izle).'],
      ['Mükemmel zamanlama', 'Kararı makasa çok yakınken vermek <b>MÜKEMMEL</b> sayılır: ekstra puan ve Rüya Odağı enerjisi. Erken basılan tuşlar kısa süre tamponda tutulur; makastan hemen sonra basmak da kabul edilir.'],
      ['Yolcular ve combo', 'Peron disklerindeki yolculardan doğru şeritte geçerek onları al. Arka arkaya toplamak combo çarpanını ×5\'e kadar çıkarır; hasar combo\'yu sıfırlar. Her 5 yolcuda bir vagon eklenir.'],
      ['Düdük', `${k('whistle')} — hayalet yolcuları görünür yapar, rüya yaratıklarını kaçırır, yakındaki özel yolcuları çağırır ve gizli portalları açar. Bekleme süresi 1,2 saniye.`],
      ['Rüya Odağı', `Çubuk dolunca ${k('focus')}: 4 saniye zaman yavaşlar, skor ×2, yolcular ve kristaller trene çekilir ve bir çarpışmayı engelleyen kalkan oluşur.`],
      ['Kristaller', 'Mavi: Odak enerjisi · Altın: özel puan · Kırmızı: ekstra can · Prizma: kozmetik kilitleri açar.'],
      ['Rotalar ve istasyonlar', 'Riskli rota daha çok engel ama daha çok ödül sunar. Rüya İstasyonlarında varmadan önce şeridini seçerek ödülünü belirle.'],
      ['Diğer', `${k('pause')} duraklat · ${k('mute')} ses · ${k('debug')} debug paneli. Tuşlar Ayarlar'dan değiştirilebilir.`],
    ];
    $('howto-content').innerHTML = cards.map(([h, p]) => `<div class="howto-card"><h3>${h}</h3><p>${p}</p></div>`).join('');
  }

  renderStats() {
    const s = this.game.save.data;
    const t = s.totals;
    const fmt = (n) => Number(n).toLocaleString('tr-TR');
    const mins = Math.floor(t.playTime / 60);
    const rows = [
      ['En yüksek skor', fmt(s.highScore)],
      ['Toplam yolculuk', fmt(s.runs)],
      ['Toplam oyun süresi', `${mins} dk ${t.playTime % 60} sn`],
      ['sep'],
      ['Toplam mesafe', `${fmt(t.distance)} m`],
      ['Taşınan yolcu', fmt(t.passengers)],
      ['Toplanan kristal', fmt(t.crystals)],
      ['Prizma kristal', fmt(t.prisms)],
      ['Mükemmel makas', fmt(t.perfectSwitches)],
      ['Kıl payı geçiş', fmt(t.nearMisses)],
      ['Özel karşılaşma', fmt(t.encounters)],
      ['sep'],
      ['En uzun mesafe', `${fmt(s.best.distance)} m`],
      ['En yüksek combo', fmt(s.best.combo)],
      ['Tek koşuda en çok biyom', fmt(s.best.biomes)],
      ['Keşfedilen biyom', `${s.biomesSeen.filter((b) => MAIN_BIOME_IDS.includes(b)).length} / ${MAIN_BIOME_IDS.length}`],
      ['Gizli dünya', fmt(s.secretsFound.length)],
      ['Başarım', `${Object.keys(s.achievements).length}`],
    ];
    $('stats-content').innerHTML = rows.map((r) => (r[0] === 'sep' ? '<div class="sep"></div>' : `<div>${r[0]}</div><div>${r[1]}</div>`)).join('');
  }
}
