// Ana menü, "Nasıl Oynanır" ve "İstatistikler" ekranları.
import { keyLabel } from '../input/KeyboardInput.js';
import { MAIN_BIOME_IDS } from '../config/biomeConfig.js';
import { TRAIN_CLASSES, CLASS_ORDER, normalizeMeta, unlockLabel } from '../gameplay/TrainClassConfig.js';

const $ = (id) => document.getElementById(id);

export class MainMenu {
  constructor(game) {
    this.game = game;
  }

  refresh() {
    const d = this.game.save.data;
    $('menu-highscore').textContent = d.highScore.toLocaleString('tr-TR');
    $('menu-best-dist').textContent = `${(d.best.distance || 0).toLocaleString('tr-TR')} m`;
    $('menu-best-helped').textContent = `${d.best.helped || 0} yolcu`;
    // durakta kaydedilmiş yolculuk varsa "devam et" düğmesi
    const r = this.game.save.data.resume;
    const btn = $('btn-continue');
    if (btn) {
      btn.classList.toggle('hidden', !r);
      if (r) btn.innerHTML = `Yolculuğa devam et<small style="display:block;font-size:12px;opacity:.75;font-weight:600">${r.stopName} Durağı · ${Math.floor(r.dist).toLocaleString('tr-TR')} m</small>`;
      $('btn-start').textContent = r ? 'Yeni yolculuk' : 'Başla';
    }
    this._renderClasses();
  }

  /** Lokomotif seçici: açık sınıflar seçilebilir, kilitliler açılım koşuluyla soluk durur */
  _renderClasses() {
    const g = this.game;
    const d = g.save.data;
    d.meta = normalizeMeta(d.meta);
    const m = d.meta;
    let box = $('class-picker');
    if (!box) {
      const anchor = $('btn-start')?.parentElement;
      if (!anchor) return;
      box = document.createElement('div');
      box.id = 'class-picker';
      box.className = 'class-picker';
      anchor.parentElement.insertBefore(box, anchor.nextSibling);
      box.addEventListener('click', (e) => {
        const b = e.target.closest('[data-class]');
        if (!b || b.classList.contains('locked')) return;
        g.save.data.meta.selectedClass = b.dataset.class;
        g.save.save();
        g.sfx?.ui?.({ kind: 'click' });
        this._renderClasses();
      });
    }
    box.innerHTML = CLASS_ORDER.map((id) => {
      const c = TRAIN_CLASSES[id];
      const open = m.classes.includes(id);
      return `<button data-class="${id}" class="cp ${open ? '' : 'locked'} ${m.selectedClass === id ? 'on' : ''}"><b>${open ? c.icon : '🔒'}</b><span>${c.name}</span>${open ? '' : `<small>${unlockLabel(id)}</small>`}</button>`;
    }).join('');
  }

  renderHowto() {
    const b = this.game.input.bindings;
    const k = (a) => b[a].map((c) => `<kbd>${keyLabel(c)}</kbd>`).join(' / ');
    const cards = [
      ['Trenin içindesin', `Bütün yolculuk trenin içinde geçer. ${k('forward')} ${k('left')} ${k('back')} ${k('right')} ile yürü, fareyle bak, ${k('run')} koş, ${k('crouch')} eğil. Vagonlar arasında kapılardan geç. ${k('map')} ile tren haritasını aç.`],
      ['Makas kararı', 'Yaklaşan makas her vagondaki <b>sinyal panosunda</b> ve üstteki göstergede geri sayımla görünür. Panodaki ⚠ işaretleri hangi şeritte tehlike, ◆ işaretleri hangisinde kristal/prizma olduğunu söyler. Kabine koş ve <b>SOL / DÜZ / SAĞ</b> kollarından birini çek. Kol çekilmezse tren düz gider.'],
      ['Makas türleri', 'Tek · Çift · Zincir (art arda) · Titrek (kol yönü yakalayınca kilitlenir) · Gecikmeli (en az 3 sn önce çek) · Hızlı (geç duyurulur) · Gizli (son anda belirir). Son 4 saniyede doğru karar <b>MÜKEMMEL</b> sayılır.'],
      ['Kazan ve fren', `Kazan dairesindeki standdan <b>küreği al</b>, kömüre tıklayıp küreği doldur (${k('interact')}), kazan kapağına at; kürek elindeyken istediğin kadar tekrarla. İşin bitince küreği standına geri bırak (kürek yalnızca standa bırakılır). Basınç düşerse tren yavaşlar. Kabindeki <b>fren</b> treni yavaşlatıp düşünmeye zaman kazandırır.`],
      ['Vagonlar', 'Yolculuk yalnızca kabin ve kazan dairesiyle başlar. İlk yolcu binince yolcu vagonu, ilerledikçe <b>gözlem</b> (teleskop, fotoğraf makinesi) ve <b>koleksiyon</b> vagonları açılır; her 5 yolcuda bir yeni yolcu vagonu eklenir. Vagonlar arası kapılar yaklaşınca kendiliğinden açılır.'],
      ['Yolcularla konuşmak', `Bir yolcunun başında <b>❗</b> belirince sana sesleniyordur. Yanına git, ${k('interact')} ile konuş. Konuşma kutusunda ${k('interact')} ile kabul et, ${k('drop')} ile "sonra bakarım" de. Görevin süresi kabul ettiğin anda başlar. Görevi olmayan yolcularla da sohbet edebilirsin. Yolcular boş zamanlarında pencereden bakar, uyuklar, karşılıklı sohbet eder, koridorda gezinir; uyuyan yolcuyu konuşarak uyandırırsın.`],
      ['Yolcu görevleri', '<b>Bilet turu</b>: bir durakta binen bütün yeni yolcular için tek görev açılır; kabindeki standdan <b>adisyon kağıdını</b> al, başında 🎫 olan her yolcunun biletini kes, sonra kağıdı standına geri koy · başka vagondaki rafta duran <b>bavulu</b> getirmek · parlayan <b>kayıp eşyayı</b> bulup sahibine vermek · <b>hasta yolcuya</b> kabindeki standından ilk yardım çantasını alıp götürmek (sonra standına geri as) · bunalan yolcu için <b>pencereyi açmak</b>. Her yolcu bileti ve bavulu için birer kez ister.'],
      ['Rüya Durakları', 'Yolculuk bir durakta başlar: ilk yolcular binince kabindeki DURAK şalterini kaldırıp yola çık. Yol boyunca peronlu duraklar var. Sağ üstte sıradaki durak ve <b>şalteri çekmek için kalan süre</b> görünür. Süre bitmeden kabindeki mavi <b>DURAK şalterini</b> çekersen tren yavaşlayıp perona yanaşır; çekmezsen durak kaçar ve peronda bekleyenler kalır. Durağa varınca yolculuk <b>otomatik kaydedilir</b>; oyunu kapatsan da ana menüden "Yolculuğa devam et" ile o duraktan sürdürebilirsin. Tren durakta <b>sen şalteri kaldırana kadar bekler</b>; yolcular inip binince şalteri kaldır ve yola devam et. Durakta yolcuların bir kısmı iner (yardım ettiklerin teşekkür edip ◆ bırakır), bekleyenler biner. <b>Satıcı Nuri</b> sağ perondaki büfesinde bekler (perona in, servis camının önüne gel, E): prizmayla kömür, ilk yardım malzemesi ya da <b>çay</b> alabilirsin (fiyatlar büfenin duvar tabelasında yazar; çayı bir yolcuya ikram et: gönlü olur, kızgınlığı geçer). Her yolcunun <b>ineceği bir durak</b> vardır (sohbet edince söyler, sağ üstteki panel o durakta kaç kişinin ineceğini gösterir). O durağı kaçırırsan yolcu kızar, bir sonraki durakta şikâyet ederek iner ve bahşiş bırakmaz. Yolcular <b>yalnızca duraklardan</b> biner; trende boş koltuk yoksa (ve yeni vagon açılamıyorsa) peronda kalırlar. Bazı duraklarda görevli trene bir <b>🎁 hediye sandığı</b> bırakır (sağ üstteki panelde yazar); kalkmadan önce aç, yoksa durakta kalır.'],
      ['Kaçak yolcu', 'Ara sıra bir yolcu vagonunda gözleri parlayan <b>biletsiz bir gölge</b> belirir. Yakalamaya çalışınca bir iki kez başka vagona kaçar; peşini bırakma.'],
      ['Hasar', `Engele çarpınca tren sarsılır: bir vagonda <b>yangın</b> çıkar (duvardaki standından söndürücüyü al, sol tıkı basılı tutup alevlere doğru sık, işin bitince boş bir söndürücü standına as) ya da <b>pencere kırılır</b> (kazan dairesindeki tahtayla kapat). Son canında çarpışırsan bir vagonda <b>büyük yangın</b> çıkar ve bir kapı <b>sıkışır</b>: kazan dairesindeki <b>levyeyle</b> kapıyı aç (levye yalnızca standına asılır). ${k('drop')} elindekini bırakır; kürek, söndürücü ve ilk yardım çantası ise yalnızca kendi standlarına bakıp etkileşimle geri konur.`],
      ['Düdük', 'Kabin ve vagonlardaki <b>düdük ipini</b> çekmek hayalet yolcuları belirginleştirir, yaratıkları kaçırır, gizli portalları açar.'],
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
