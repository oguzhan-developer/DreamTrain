// Yedek yolcu hikâyeleri: kendi hikâyesi olmayan yolcular için. Biçim: ../DialogueEngine.js başlığı.
export default [
  // ------------------------------------------------------------------ fallback-a: Postacı
  {
    id: 'fallback-a',
    name: 'Yolcu',
    bio: 'Emekli olmak üzere olan bir postacı. Otuz yıldır adresini bulamadığı tek bir mektubu çantasında taşıyor; sonunda sahibini bulmaya karar verdi.',
    mood: 'neutral',
    greetings: ['Çanta hafif, yürek ağır… neyse, selam.', 'Postacı her yerde posta görür, değil mi?', 'Mektup hâlâ çantamda, sabırlıyım.'],
    refuse: ['Şimdi vaktim yok.', 'Mesai bitti.', '…'],
    nodes: {
      start: {
        say: 'Ayaklarım otuz yıldır sokak sokak gezdi, şimdi bu koltuk bana tahtırevan gibi geliyor.',
        face: 'happy',
        options: [
          { text: 'Postacı mısın? Ne taşıyorsun?', to: 'bag' },
          { text: 'Nereye gidiyorsun?', to: 'where' },
          { text: 'Çölde posta taşımak zor olurdu, değil mi?', to: 'desertLook', if: { biome: 'desert' } },
          { text: 'Çantana dokunsam?', to: 'touch' },
        ],
      },
      bag: {
        say: 'Çantam boş sayılır. Yalnızca bir mektup kaldı: adresi silinmiş, zarfı sararmış. Otuz yıldır bende.',
        face: 'sad',
        options: [
          { text: 'Zarfta ne yazıyor?', to: 'envelope' },
          { text: 'Atsana artık, otuz yıl olmuş.', to: 'rude', effect: { happy: -0.15, cooldown: 80 } },
        ],
      },
      envelope: {
        say: 'Yalnızca bir isim okunuyor: “Sevim.” Soyadı, sokak, hepsi silinmiş. Ama ben kimseyi geri çevirmem.',
        face: 'neutral',
        options: [
          { text: 'Sevim’i birlikte bulalım.', to: 'search', effect: { happy: 0.2, flag: 'sevim', resume: 'later', note: 'Postacı otuz yıldır sahibini arayan mektubu taşıyor', icon: '✉️' } },
          { text: 'Belki Sevim çoktan taşınmıştır.', to: 'moved', effect: { happy: 0.05, resume: 'later' } },
        ],
      },
      search: { say: 'Bir postacı yalnız olmaz derler, doğru. Gözün sokak levhalarında olsun, evlat.', face: 'happy', end: true },
      moved: { say: 'Taşınmışsa da bulurum. Posta kendi adresini bulur, yeter ki yürümekten vazgeçilmesin.', face: 'neutral', end: true },
      rude: { say: 'Her mektubun bir sahibi var, bunu bilmeyen postacı olamaz. Bırak beni.', face: 'angry', end: true },
      where: {
        say: 'Kuzeydeki küçük istasyona. Orada eski bir posta kutusu var, belki mektup oraya aittir.',
        face: 'neutral',
        options: [
          { text: 'Posta kutusu orada mı duruyor?', to: 'box' },
          { text: 'Ben de eskiden mektup beklerdim.', to: 'wait', effect: { happy: 0.1 } },
        ],
      },
      box: { say: 'Kırmızı boyası solmuş, ağzı paslı. Ama içine yazılan her söz hâlâ ulaşır, inan bana.', face: 'happy', end: true },
      wait: { say: 'Beklemek en zorudur. Mektup gelmese de beklemek insanı güzelleştirir, evlat.', face: 'happy', end: true },
      touch: {
        say: 'Çantaya el sürülmez! Ama… bir bakış serbest. İçinde sadece bir zarf var, bir de tebeşir.',
        face: 'surprised',
        options: [
          { text: 'Tebeşir ne için?', to: 'chalk' },
          { text: 'Özür dilerim, merak ettim.', to: 'sorry', effect: { happy: 0.1 } },
        ],
      },
      chalk: { say: 'Sokağa ok çizerim, “bu yöne” demek için. Çocuklar sevince sevinir, hopscotch oynarlar.', face: 'happy', end: true },
      sorry: { say: 'Önemli değil. Merak iyidir, postacıyı da merak eder yolcu.', face: 'happy', end: true },
      desertLook: {
        say: 'Çölde mi? Develer taşırdı postayı bir zamanlar. Şimdi sadece kum… bir de rüzgâr.',
        face: 'surprised',
        options: [
          { text: 'Rüzgâra mektup bırakılır mı?', to: 'windLetter', effect: { happy: 0.15 } },
          { text: 'Kum zarfı da yutar, tuhaf iş.', to: 'sand' },
        ],
      },
      windLetter: {
        say: 'Hah! Güzel fikir. Bir keresinde rüzgâra mektup bıraktım, bir yıl sonra cevap geldi. Aynı rüzgâr.',
        face: 'happy',
        end: true,
        effect: { prisms: 1, note: 'Postacı rüzgâra mektup bırakma hikâyesini anlattı', icon: '💨' },
      },
      sand: { say: 'Evet. Ama postacı kuma da güvenir; sonunda her şey bir yere varır.', face: 'neutral', end: true },
      later: {
        say: 'Evlat, dün gece rüyamda Sevim’i gördüm: elinde papatya, kapıda bekliyordu. Bu bir işaret mi?',
        face: 'surprised',
        options: [
          { text: 'Kesinlikle, mektubu teslim et.', to: 'deliver', effect: { happy: 0.15 } },
          { text: 'Rüyalara güvenme, postacı.', to: 'doubt', effect: { happy: -0.05 } },
        ],
      },
      deliver: {
        say: 'Tamam, bir sonraki durakta iniyorum. Otuz yıllık yükü bırakacağım. Çanta hafifleyince uçarım belki.',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 2, note: 'Postacı mektubu Sevim’e teslim etmeye karar verdi', icon: '✉️' },
      },
      doubt: { say: 'Haklısın, rüya posta değil. Ama bir postacı gibi, rüyayı da bir yere teslim etmem gerek.', face: 'neutral', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ fallback-b: Öğrenci
  {
    id: 'fallback-b',
    name: 'Misafir',
    bio: 'Astronom olmayı hayal eden bir üniversite öğrencisi. Geçen yıl bir sınavdan kalıp kimseye söylemedi; şimdi gizlice yeniden sınava girmek için şehre dönüyor.',
    mood: 'neutral',
    greetings: ['Ders çalışmayı bıraktım, yıldızlara bakıyorum.', 'Sınav yarın, ama tren iyi geldi.', 'Bu sefer geçeceğime inanıyorum, galiba.'],
    refuse: ['Şu an stresliyim.', 'Notlarımı karıştırıyorum.', '…'],
    nodes: {
      start: {
        say: 'Yarın bir sınavım var. Hâlâ yetişemedim, ama yine de heyecanlıyım. Tuhaf, değil mi?',
        face: 'scared',
        options: [
          { text: 'Hangi sınav?', to: 'exam' },
          { text: 'Heyecan iyi bir şey, rahat ol.', to: 'calm' },
          { text: 'Buzların üstündeki kar tanelerini sayabilirsin.', to: 'iceLook', if: { biome: 'ice' } },
          { text: 'Çalışmana bak, rahatsız etmeyeyim.' },
        ],
      },
      exam: {
        say: 'Astronomi. Geçen yıl kaldım; ailem bilmiyor, bursum da bir şans daha tanıdı. Bu sefer olmalı.',
        face: 'sad',
        options: [
          { text: 'Neden astronomi?', to: 'why' },
          { text: 'Ailene söylemelisin.', to: 'family' },
        ],
      },
      why: {
        say: 'Çocukken babam bana bir teleskop aldı. Satürn’ün halkalarını görünce ağladım. Hâlâ aynı heyecanı arıyorum.',
        face: 'happy',
        options: [
          { text: 'O halde bu sefer geçersin.', to: 'pass', effect: { happy: 0.2, flag: 'believed', resume: 'later', note: 'Öğrenci astronom olmak için yeniden sınava giriyor', icon: '🔭' } },
          { text: 'Teleskop pahalı bir oyuncak.', to: 'rude', effect: { happy: -0.15, cooldown: 70 } },
        ],
      },
      pass: { say: 'Sana inanıyorum. Hiç kimse bana bu kadar rahat “geçersin” dememişti. Notlarıma daha sıkı sarılıyorum.', face: 'happy', end: true },
      family: {
        say: 'Biliyorum, söylemeliyim. Ama başaramazsam hayal kırıklığı olur. Önce sınavı vereyim, sonra söylerim.',
        face: 'sad',
        options: [
          { text: 'Aile seni her hâlinle sever.', to: 'love', effect: { happy: 0.15, resume: 'later' } },
          { text: 'Doğru karar, önce sonuç.', to: 'agree', effect: { resume: 'later' } },
        ],
      },
      love: { say: 'Belki haklısındır. İçimde bir düğüm vardı, biraz gevşedi. Sağ ol.', face: 'happy', end: true },
      agree: { say: 'Evet, sonuç gelince hep birlikte gülerim. Ya da hep birlikte ağlarım, hah.', face: 'neutral', end: true },
      rude: { say: 'Oyuncak mı? Hayalim o benim! Seninle konuşmayacağım.', face: 'angry', end: true },
      calm: {
        say: 'Sağ ol. Her sınavda nefes alırım; dört say içeri, dört say dışarı. Sen de dene.',
        face: 'happy',
        options: [
          { text: 'Deniyorum: bir, iki, üç, dört.', to: 'breath', effect: { happy: 0.1 } },
          { text: 'Nefes mefes, çalış sen.', to: 'rude', effect: { happy: -0.1 } },
        ],
      },
      breath: { say: 'Güzel, rahatladım. Yıldızlar da böyle: ışıklar nefes alıp verir gibi. Hadi, yarına.', face: 'happy', end: true },
      iceLook: {
        say: 'Vay! Buz kristalleri… kar tanesinin altı kollu olması da astronomiyle aynı: simetri her yerde.',
        face: 'surprised',
        options: [
          { text: 'Bana bir kar tanesi çiz.', to: 'draw', effect: { happy: 0.15 } },
          { text: 'Sadece soğuk, yıldız yok.', to: 'cold', effect: { happy: -0.05 } },
        ],
      },
      draw: {
        say: 'Al, defterimin köşesine. Altı kol, her biri başka bir şarkı. Sınavda yardımcı olur belki.',
        face: 'happy',
        end: true,
        effect: { prisms: 1, flag: 'snowflake', note: 'Öğrenci defterine bir kar tanesi çizdi', icon: '❄️' },
      },
      cold: { say: 'Yıldız her yerde… sadece bakmayı bilmek gerek. Yine de soğuktu, haklısın.', face: 'neutral', end: true },
      later: {
        say: 'Sınav bitti! Cevaplarımı kontrol ettim; neredeyse hepsini yaptım. Ama bir soruda takıldım: Satürn’ün kaç uydusu var?',
        face: 'surprised',
        options: [
          { text: 'Yüzün üzerinde, ama sen yine de sor.', to: 'result', effect: { happy: 0.15 } },
          { text: 'Bilmem, ben ders çalışmam.', to: 'unknown' },
        ],
      },
      result: {
        say: 'Doğru bildim! Sonucu bekliyorum ama içim rahat. Teşekkürler, bu tren bana şans getirdi.',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 2, note: 'Öğrenci sınavı verdi ve astronom olma yolunda ilerledi', icon: '🔭' },
      },
      unknown: { say: 'Önemli değil, ben ararım. Sorularla yaşamak da bir ders.', face: 'neutral', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ fallback-c: Hemşire
  {
    id: 'fallback-c',
    name: 'Yabancı',
    bio: 'Gece vardiyasından çıkmış yorgun bir hemşire. Annesinin ev sobasını yeniden yakmaya gidiyor; yıllardır ihmal ettiği eve dönmek en büyük korkusu.',
    mood: 'sleepy',
    greetings: ['Gözlerim kapanıyor ama kalbim hafif.', 'Anneme selam götürüyorum, güzel selam.', 'Bu tren iyi geldi bana.'],
    refuse: ['Dinlenmem lazım.', 'Başım ağrıyor.', '…'],
    nodes: {
      start: {
        say: 'Yirmi dört saattir ayaktayım; gözlerim açık, aklım kapalı. Kusura bakma.',
        face: 'sleepy',
        options: [
          { text: 'Doktor musun?', to: 'nurse' },
          { text: 'Yorgun görünüyorsun. Çay ister misin?', to: 'tea' },
          { text: 'Bahçeler çok güzel, biraz bak.', to: 'gardenLook', if: { biome: 'garden' } },
          { text: 'Rahatsız etmeyeyim, dinlen.' },
        ],
      },
      nurse: {
        say: 'Hemşire. Gece servisinde çocukları uyuturum. Bir çocuk “iyi geceler” derse yorgunluğum geçer.',
        face: 'happy',
        options: [
          { text: 'Çok zor bir iş olmalı.', to: 'hard', effect: { happy: 0.1 } },
          { text: 'Nereye gidiyorsun böyle?', to: 'home' },
        ],
      },
      hard: {
        say: 'Zor ama değerli. Bazen bir çocuğun elini tutmak en güçlü ilaç. Yine de içim eve çekiyor.',
        face: 'sad',
        options: [
          { text: 'Evine gitmek için fırsat bu.', to: 'home' },
          { text: 'İyi para kazanıyorsundur herhalde.', to: 'rude', effect: { happy: -0.15, cooldown: 80 } },
        ],
      },
      home: {
        say: 'Köye, annemin evine. Sekiz yıldır gidemedim; sobası sönmüştür, kapısı kilitli. Korkuyorum biraz.',
        face: 'sad',
        options: [
          { text: 'Sobayı birlikte yakarsınız, bence özlemiştir.', to: 'stove', effect: { happy: 0.2, flag: 'stove', resume: 'later', note: 'Hemşire annesinin evine dönüyor', icon: '🏠' } },
          { text: 'Gitmemekte haklısın, uzak yol.', to: 'avoid', effect: { happy: -0.05, resume: 'later' } },
        ],
      },
      stove: { say: 'Bunu hiç düşünmedim: “beraber yakmak.” İçimden bir ağırlık kalktı. Teşekkür ederim.', face: 'happy', end: true },
      avoid: { say: 'Uzak yol… evet. Ama bazı yollar yürünmezse yürek ağırlaşır. Düşüneceğim.', face: 'sad', end: true },
      rude: { say: 'Para mı? Sen hiç gece nöbeti tutmadın galiba. Sessizlik daha iyi.', face: 'angry', end: true },
      tea: {
        say: 'Çay mı? Allah razı olsun. Elim titriyor, ama içince dünya yeniden düzelir.',
        face: 'happy',
        options: [
          { text: 'Şekeri ben karıştırırım.', to: 'sugar', effect: { happy: 0.15 } },
          { text: 'Çay yok aslında, sormuştum sadece.', to: 'notea', effect: { happy: -0.1 } },
        ],
      },
      sugar: { say: 'İki şeker, hafif demli… tam hemşire çayı. Mutlu ettin beni.', face: 'happy', end: true, effect: { note: 'Hemşire çay ikramından çok memnun kaldı', icon: '🍵' } },
      notea: { say: 'Hmm… çay beklentisi bile ısıtır insanı. Yine de ince bir şaka oldu.', face: 'sad', end: true },
      gardenLook: {
        say: 'Çiçekler… hastanede bir çocuk papatya çizmişti, hâlâ çekmecemde. Bahçeler iyileştirir.',
        face: 'happy',
        options: [
          { text: 'Pencereyi açayım, kokusunu al.', to: 'gardenOpen', if: { windowOpen: true } },
          { text: 'O çizimi bana göster.', to: 'drawing', effect: { happy: 0.1 } },
        ],
      },
      gardenOpen: {
        say: 'Ah, çiçek kokusu! Gözlerim yaşardı, güzel yaş. Al, çantamdan şu papatya tohumunu.',
        face: 'happy',
        end: true,
        effect: { prisms: 1, happy: 0.15, flag: 'seed', note: 'Hemşire bahçe kokusunda dinlendi', icon: '🌼' },
      },
      drawing: { say: 'İşte: mavi papatya, turuncu güneş. “Hemşire teyzem için” yazıyor. Her bakışımda gülerim.', face: 'happy', end: true },
      later: {
        say: 'Köye vardım, sobayı yaktım. Annem kapıda ağladı; bir bardak çayla her şey çözüldü. İyi ki seninle konuştum.',
        face: 'happy',
        options: [
          { text: 'Annenle bir daha bu kadar ara verme.', to: 'promise', effect: { happy: 0.15 } },
          { text: 'Çay iyi gelmiştir, tabii.', to: 'tea2' },
        ],
      },
      promise: {
        say: 'Söz veriyorum, her ay geleceğim. Bu tren artık benim köy trenim. Hoşça kal, dostum.',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 2, note: 'Hemşire annesine her ay gelmeye söz verdi', icon: '🏠' },
      },
      tea2: { say: 'Çay her derdin ilacı. Hastane de, ev de aynı; kapı açılsın, yeter.', face: 'sleepy', end: true, done: true },
    },
  },
];
