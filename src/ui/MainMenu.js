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
      ['Trenin içindesin', `Bütün yolculuk trenin içinde geçer. ${k('forward')} ${k('left')} ${k('back')} ${k('right')} ile yürü, fareyle bak, ${k('run')} koş, ${k('crouch')} eğil. Vagonlar arasında kapılardan geç. ${k('map')} ile tren haritasını aç.`],
      ['Makas kararı', 'Yaklaşan makas her vagondaki <b>sinyal panosunda</b> ve üstteki göstergede geri sayımla görünür. Panodaki ⚠ işaretleri hangi şeritte tehlike, ◆ işaretleri hangisinde ödül olduğunu söyler. Kabine koş ve <b>SOL / DÜZ / SAĞ</b> kollarından birini çek. Kol çekilmezse tren düz gider.'],
      ['Makas türleri', 'Tek · Çift · Zincir (art arda) · Titrek (kol yönü yakalayınca kilitlenir) · Gecikmeli (en az 3 sn önce çek) · Hızlı (geç duyurulur) · Gizli (son anda belirir). Son 4 saniyede doğru karar <b>MÜKEMMEL</b> sayılır.'],
      ['Kazan ve fren', `Kazan dairesindeki kömürden küreğe kömür al (${k('interact')}), kazan kapağına at. Basınç düşerse tren yavaşlar. Kabindeki <b>fren</b> treni yavaşlatıp zaman kazandırır ama skor ×0.7 olur.`],
      ['Yolcular ve görevler', `Doğru şeritteki yolcular trene biner ve koltuklara oturur. Zamanla <b>bilet</b> ister ya da <b>bavulunu</b> (başka bir vagondaki rafta) bulmanı ister. Görevleri tamamlamak combo'yu ×5'e kadar çıkarır; hasar combo'yu sıfırlar. Her 5 yolcuda bir yeni vagon eklenir.`],
      ['Hasar', `Engele çarpınca tren sarsılır: bir vagonda <b>yangın</b> çıkar (duvardaki söndürücüyü al, sol tıkı basılı tutarak sık) ya da <b>pencere kırılır</b> (kazan dairesindeki tahtayla kapat). ${k('drop')} elindekini bırakır.`],
      ['Düdük ve Rüya Odağı', `Kabin ve vagonlardaki <b>düdük ipi</b> hayalet yolcuları belirginleştirir, yaratıkları kaçırır, gizli portalları açar. ${k('focus')}: Rüya Odağı — dünya yavaşlar, sen hızlanırsın, ödüller trene çekilir, bir çarpışmaya karşı kalkan.`],
      ['Gözlem ve koleksiyon', 'Gözlem vagonunda <b>teleskopla</b> gizli portalları bul, <b>fotoğraf makinesiyle</b> dev canlıları pencereden çek. Koleksiyon vagonunda tren maketlerin, kupaların ve <b>gramofon</b> var.'],
      ['Olaylar', `Kristal yağmurunda pencereyi açıp kristali yakala; karanlık geçitte lambaları yak; hayalet trende düdük çal ve hayaletlerle konuş; Rüya Durağı'nda tren durur, yolcular biner.`],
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
