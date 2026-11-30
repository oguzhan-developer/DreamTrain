// Genel yolcu hikâyeleri (1): traveler, dreamer, reader, wanderer, grandma, businessman, painter. Biçim: ../DialogueEngine.js başlığı.
export default [
  // ------------------------------------------------------------------ Rüya Yolcusu
  {
    id: 'traveler',
    name: 'Rüya Yolcusu',
    bio: 'Haritacı babasından boş bir defter ve bir pusula miras aldı; pusulanın iğnesi çocukluk rüyasındaki mavi kapılı evi gösteriyor. O evi arıyor.',
    mood: 'happy',
    greetings: ['Yol bizi yine buluşturdu, yoldaş.', 'Defterime seni de çizdim, fark ettin mi?', 'Pusula bu tarafı gösteriyor, doğru gidiyoruz.'],
    refuse: ['Şimdi yola bakıyorum.', 'Biraz yalnız yürüyeyim.', '…'],
    nodes: {
      start: {
        say: 'Haritam boş ama yolum dolu. Sen nereye gidiyorsun, yoldaş?',
        face: 'happy',
        options: [
          { text: 'Boş harita mı? Nasıl yani?', to: 'map' },
          { text: 'Sırt çantanda neler var?', to: 'pack' },
          { text: 'Pencereye bak, kumlar uzanıyor!', to: 'desert', if: { biome: 'desert' } },
          { text: 'İyi yolculuklar, yoldaş.' },
        ],
      },
      map: {
        say: 'Babam haritacıydı. Ölünce bana boş bir defter ve bir pusula bıraktı. İğnesi hep rüyamdaki evi gösteriyor.',
        face: 'sad',
        options: [
          { text: 'Başın sağ olsun.', to: 'condole', effect: { happy: 0.15 } },
          { text: 'Rüyandaki ev nasıl bir yer?', to: 'house' },
        ],
      },
      house: {
        say: 'Mavi kapılı, bacasından yıldız tüten bir ev. Çocukken her gece oradan uyanırdım.',
        face: 'happy',
        options: [
          { text: 'Belki gerçekten vardır.', to: 'hope', effect: { happy: 0.2, flag: 'believed', note: 'Rüya Yolcusu mavi kapılı rüya evini arıyor', icon: '🧭', resume: 'later' } },
          { text: 'Rüyalar sadece rüyadır.', to: 'cold', effect: { happy: -0.15, cooldown: 75 } },
        ],
      },
      hope: { say: 'Biri bunu söylesin diye yıllardır bekliyordum. Pusula bir an titredi, sen de gördün mü?', face: 'surprised', end: true },
      cold: { say: 'Öyle mi… Peki. Ben yine de yürürüm.', face: 'sad', end: true },
      condole: {
        say: 'Sağ ol. Yolda insanın en çok iyi bir söze ihtiyacı olur.',
        face: 'happy',
        options: [
          { text: 'Pusulayı bana da göster.', to: 'compass' },
          { text: 'Defterini çizmeye başla artık.', to: 'draw', effect: { happy: 0.1 } },
        ],
      },
      compass: { say: 'İşte, bak! İğne titriyor, şu pencereye doğru dönüyor. Ev bir yerlerde, hem de yakın.', face: 'surprised', end: true, effect: { flag: 'compassShown' } },
      draw: { say: 'Haklısın. Boş sayfa korkutur ama ilk çizgiyi çekince yol kendiliğinden gelir.', face: 'happy', end: true },
      pack: {
        say: 'Uyku matı, bir kavanoz fıstık ezmesi, bir de babamın kurşun kalemi. Gerisi hafiflik.',
        face: 'happy',
        options: [
          { text: 'Kurşun kalem mi?', to: 'pencil' },
          { text: 'Hafif yolcu en uzağa gider.', to: 'light', effect: { happy: 0.1 } },
        ],
      },
      pencil: {
        say: 'Haritacının kalemi. Gittiğim her yeri defterime çizerim ki kaybolmayayım.',
        face: 'neutral',
        options: [
          { text: 'Bana da bir yer çiz.', to: 'drawMe', effect: { happy: 0.2, flag: 'drawn', note: 'Rüya Yolcusu defterine bir köşe çizdi', icon: '✏️', resume: 'later' } },
          { text: 'Çizmek yerine yürüsen daha iyi.', to: 'pencilNo', effect: { happy: -0.1 } },
        ],
      },
      drawMe: { say: 'Şu pencerenin köşesini çizdim, gölgen de düştü sayfaya. Artık sen de haritadasın.', face: 'happy', end: true },
      pencilNo: { say: 'Yürümek de çizmek de aynı şey, yoldaş. İkisi de iz bırakır.', face: 'neutral', end: true },
      light: { say: 'Babam da öyle derdi. Ama bir de rüya taşıyorum, o hiç ağır gelmez.', face: 'happy', end: true },
      desert: {
        say: 'Çöl! Babam derdi ki: kum haritanın en dürüst yeridir, hiç yalan söylemez.',
        face: 'surprised',
        options: [
          { text: 'Pencere açık, kum tepelerini çiz.', to: 'desertOpen', if: { windowOpen: true } },
          { text: 'Pencere kapalı, sıcak içeri girmesin.', to: 'desertShut', if: { windowOpen: false } },
        ],
      },
      desertOpen: { say: 'Tepeler dalga dalga! Çizdim. Al, defterimin kenarından bir yıldız tozu, şans getirir.', face: 'happy', end: true, effect: { happy: 0.15, prisms: 1, note: 'Rüya Yolcusu çöl tepelerini deftere çizdi', icon: '🏜️' } },
      desertShut: { say: 'Cam arkasından da olur. Kum cama değmese de içimize değer.', face: 'neutral', end: true, effect: { happy: 0.05 } },
      later: {
        say: 'Defterimde tek bir sayfa kaldı. Rüya evinin kapısını çizeceğim; hangi maviye boyayayım?',
        face: 'neutral',
        options: [
          { text: 'Gökyüzü mavisine.', to: 'laterSky', effect: { happy: 0.1 } },
          { text: 'Yıldızlı gece mavisine.', to: 'laterNight', effect: { happy: 0.1 } },
        ],
      },
      laterSky: { say: 'Gökyüzü mavisi… gündüz de gece de tanır beni. Kapı çizildi, ev de bir gün bulunur.', face: 'happy', end: true, done: true, effect: { note: 'Rüya Yolcusu rüya evinin kapısını gökyüzü mavisine boyadı', icon: '🚪' } },
      laterNight: { say: 'Yıldızlı mavi! Öyle olsun. Gece gelince kapı kendiliğinden parlar, yolu kaçırmam.', face: 'happy', end: true, done: true, effect: { note: 'Rüya Yolcusu rüya evinin kapısını gece mavisine boyadı', icon: '🌌' } },
    },
  },

  // ------------------------------------------------------------------ Uykucu
  {
    id: 'dreamer',
    name: 'Uykucu',
    bio: 'Annesinin söylediği ninninin sözlerini unuttu; rüyada ezgi hep nakaratta kopuyor. Bu yüzden uyuyarak yolculuk eder, ninniyi tamamlamayı umar.',
    mood: 'sleepy',
    greetings: ['Mmh… günaydın mı, iyi geceler mi?', 'Dün rüyamda sen de vardın, galiba.', 'Yastığım seni hatırlıyor…'],
    refuse: ['Zzz…', 'Uykuyu bölme lütfen…', 'Mmh… sonra.'],
    nodes: {
      start: {
        say: 'Hm? Ah… uyumuyordum. Sadece gözlerim dinleniyordu…',
        face: 'sleepy',
        options: [
          { text: 'Yastığa neden sarılıyorsun?', to: 'pillow' },
          { text: 'Rüya mı görüyordun?', to: 'dream' },
          { text: 'Bulutlar yumuşacık görünüyor.', to: 'clouds', if: { biome: 'clouds' } },
          { text: 'Uyan artık, yolcu uyumaz!', to: 'grumpy', effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      grumpy: { say: 'Of… tam ezgiyi yakalamıştım, kaçtı gitti.', face: 'angry', end: true },
      pillow: {
        say: 'İçinde bir ninni var… annemin ninnisi. Sözlerini unuttum ama yastık hatırlıyor sanki.',
        face: 'sad',
        options: [
          { text: 'Birlikte hatırlayalım mı?', to: 'hum' },
          { text: 'Yastığın içi sadece tüy dolu.', to: 'dull', effect: { happy: -0.1 } },
        ],
      },
      dull: { say: 'Tüy dolu mu… olabilir. Ama tüyler de bir zamanlar bir kuşun şarkısıydı.', face: 'sleepy', end: true },
      dream: {
        say: 'Hep aynı rüya: bir kuş, bir kapı, bir ezgi… sonra tam nakaratta yarım kalır.',
        face: 'sad',
        options: [
          { text: 'Nakarat nasıldı?', to: 'hum' },
          { text: 'Belki yarım kalması gerekiyordur.', to: 'half', effect: { happy: 0.05 } },
          { text: 'Battaniyen sıcak mı?', to: 'blanketTalk', if: { flag: 'blanket' } },
        ],
      },
      half: { say: 'Belki… ama yarım kalan ezgi gibi yarım kalan sarılma da kalır insanda.', face: 'sad', end: true },
      blanketTalk: {
        say: 'Battaniye… annem de böyle örterdi. Sıcaklık, sesi de çağırıyor sanki…',
        face: 'happy',
        options: [{ text: 'Şimdi nakaratı dene.', to: 'hum', effect: { happy: 0.2, note: 'Uykucu örtülünce annesinin ninnisini hatırlamaya yaklaştı', icon: '🛏️' } }],
      },
      hum: {
        say: 'Lu… lu… la… la-la… işte burada kayboluyor. Sen devam etsen?',
        face: 'sleepy',
        options: [
          { text: 'Lu lu, uyu yavrum, ay doğdu…', to: 'sing', effect: { happy: 0.25, flag: 'sang', note: 'Uykucu annesinin yarım kalan ninnisini hatırlamaya çalışıyor', icon: '🌙', resume: 'later' } },
          { text: 'Ben ninni bilmem.', to: 'noSing', effect: { happy: -0.05 } },
        ],
      },
      sing: { say: 'Ay doğdu! Evet… ay doğdu. Sağ ol, bu gece başım rahat yastığa değecek.', face: 'happy', end: true },
      noSing: { say: 'Olsun… ben bulurum bir gün. Rüyada yol uzun ama bitmez.', face: 'sleepy', end: true },
      clouds: {
        say: 'Bulutlar! Şunun üstünde uyusam, ninni belki tamamlanır… Duyuyor musun bir şey?',
        face: 'happy',
        options: [
          { text: 'Pencere açık, birlikte dinleyelim.', to: 'cloudOpen', if: { windowOpen: true } },
          { text: 'Pencere kapalı ama sen mırıldan.', to: 'cloudShut', if: { windowOpen: false } },
        ],
      },
      cloudOpen: { say: 'Rüzgâr da mırıldanıyor… Bu da yıldız tozu, bulutlardan kalma. Sana armağan.', face: 'happy', end: true, effect: { happy: 0.15, prisms: 1, note: 'Uykucu bulutların üstünde ninninin ilk dizesini duydu', icon: '☁️', resume: 'later' } },
      cloudShut: { say: 'Mırıldanırım… Bulutlar cama değse de ezgi içeri sızar.', face: 'sleepy', end: true, effect: { happy: 0.05 } },
      later: {
        say: 'Uyanırken bir şey hatırladım: ninninin son dizesi “uyu da büyü, yol senin” idi… Bunu kime yazsam?',
        face: 'surprised',
        options: [
          { text: 'Bana yaz, ben saklarım.', to: 'laterGive', effect: { happy: 0.1 } },
          { text: 'Yastığının içine yaz.', to: 'laterPillow', effect: { happy: 0.15 } },
        ],
      },
      laterGive: { say: 'Al, yarım uykumun en güzel parçası. Bir gün söyle bana da, hatırlarım.', face: 'happy', end: true, done: true, effect: { note: 'Uykucu ninninin son dizesini bana emanet etti', icon: '🎶' } },
      laterPillow: { say: 'Yastığa mı? Doğru! Uyudukça annem söyler, ben de yastığa kulak veririm…', face: 'sleepy', end: true, done: true, effect: { note: 'Uykucu ninniyi yastığına yazdı', icon: '🌙' } },
    },
  },

  // ------------------------------------------------------------------ Kitap Kurdu
  {
    id: 'reader',
    name: 'Kitap Kurdu',
    bio: 'Sel basan köy kütüphanesinin son kütüphanecisi; elindeki Kırmızı Defter’in son sayfasını kendi yırttı çünkü kahraman ölüyordu. Cebinde taşıyor.',
    mood: 'neutral',
    greetings: ['Bir cümlenin ortasındayım, ama seni dinlerim.', 'Sayfa kıvırma, ama selam her zaman kıvrılmaz.', 'Okumak yalnız gözlerle olmuyor, biliyor musun?'],
    refuse: ['Şşş… okuyorum.', 'Sayfa bitmeden olmaz.', 'Sonra, bölüm sonunda.'],
    nodes: {
      start: {
        say: 'Şşş… tam bir cümlenin ortasındaydım. Ama sorabilirsin, kitap beklemeyi bilir.',
        face: 'neutral',
        options: [
          { text: 'Hangi kitabı okuyorsun?', to: 'book' },
          { text: 'Gözlüğünü hiç çıkarmaz mısın?', to: 'glasses' },
          { text: 'Raflar, kitaplar… burası kütüphane!', to: 'lib', if: { biome: 'library' } },
          { text: 'Rahatsız ettim, kusura bakma.', to: 'polite', effect: { happy: 0.05 } },
        ],
      },
      polite: { say: 'Hiç değil. Nezaket de güzel bir türdür, ona da raf ayırırım.', face: 'happy', end: true },
      book: {
        say: 'Kırmızı Defter. Yazarı belirsiz, son sayfası eksik. Yirmi yıldır bir sonu arıyorum.',
        face: 'sad',
        options: [
          { text: 'Son sayfa nereye gitti?', to: 'page' },
          { text: 'Sonunu sen uydursan?', to: 'invent' },
        ],
      },
      invent: { say: 'Sonu uydurmak mı? Edebiyatta bu hırsızlık sayılmaz belki, ama yama kokar.', face: 'surprised', end: true },
      page: {
        say: 'Sana bir sır vereyim: onu ben yırttım. Son sayfada kahraman ölüyordu, dayanamadım.',
        face: 'scared',
        options: [
          { text: 'Yırtmak, onu yaşattı belki.', to: 'understand', effect: { happy: 0.1 } },
          { text: 'Yazara saygısızlık bu.', to: 'harsh', effect: { happy: -0.15, cooldown: 80 } },
        ],
      },
      harsh: { say: 'Saygısızlık… Herkesin okuduğu kadar hakkı var, sandım. Haklı olabilirsin ama bu söyleniş değil.', face: 'angry', end: true },
      understand: {
        say: 'Bazen bir sonu geciktirmek, kahramanı yaşatmak gibi gelir. Ama yarım yaşam…',
        face: 'sad',
        options: [
          { text: 'Sayfa şimdi nerede?', to: 'pocket', effect: { flag: 'pageHint' } },
          { text: 'Birlikte okuyalım, ben yanındayım.', to: 'together', effect: { happy: 0.1 } },
        ],
      },
      pocket: {
        say: 'Cebimde. Dört kat katlı, korkuyla. Dönüşte okurum belki. Bir şahit olur musun?',
        face: 'scared',
        options: [
          { text: 'Olurum, ikinci sohbette okuruz.', to: 'witness', effect: { happy: 0.2, flag: 'witness', note: 'Kitap Kurdu eksik sayfayı okumak için cesaret toplayacak', icon: '📖', resume: 'later' } },
          { text: 'Sen bilirsin.', to: 'shrug' },
        ],
      },
      witness: { say: 'Tamam. Bir şahit bin kitap eder. Yalnız yakında, ha? Cesaret de sayfa gibi yırtılır.', face: 'happy', end: true },
      shrug: { say: 'Haklısın, bu benim hikâyem. Ama kıyısında biri dursaydı güzel olurdu.', face: 'sad', end: true },
      together: { say: 'Bir kitabı iki kişi okuyunca cümleler daha kısa gelir, bilir misin? Sağ ol.', face: 'happy', end: true, effect: { flag: 'witness', resume: 'later' } },
      glasses: {
        say: 'Çıkarırsam harfler sudan çıkmış balık gibi kayar. Bu çerçeve dedemin; gözlük miras, okumak da.',
        face: 'happy',
        options: [
          { text: 'Dedenin kitapları sende mi?', to: 'granddad' },
          { text: 'Okumaya ne zaman başladın?', to: 'early' },
        ],
      },
      granddad: {
        say: 'Hepsi köyün kütüphanesindeydi. Sel geldi, raflar suya gitti. Yalnız bu kitap kurtuldu.',
        face: 'sad',
        options: [
          { text: 'Çok üzgünüm.', to: 'floodSorry', effect: { happy: 0.15 } },
          { text: 'Sular çekilir, kitaplar yazılır.', to: 'floodHope', effect: { happy: 0.15 } },
        ],
      },
      floodSorry: { say: 'İçten bir cümle, tam yerinde. Okumak da dinlemek gibidir, sen iyi dinleyicisin.', face: 'happy', end: true },
      floodHope: { say: 'Yazılır, doğru. Belki bir gün yeni rafları ben dizerim, kapıya da senin adını asarım.', face: 'happy', end: true },
      early: { say: 'Beş yaşında, dedemin dizinde. İlk okuduğum kelime “su” idi; sonra çok suyla işim oldu.', face: 'neutral', end: true },
      lib: {
        say: 'Raflar! Mürekkep ve zaman kokusu… Belki Kırmızı Defter’in sonu burada bir yerdedir!',
        face: 'surprised',
        options: [
          { text: 'Birlikte arayalım.', to: 'libSearch', effect: { flag: 'searched' } },
          { text: 'Kütüphanede sessiz olmak gerek.', to: 'libQuiet', effect: { happy: 0.05 } },
        ],
      },
      libQuiet: { say: 'Haklısın! Sessizlik de bir okuma biçimidir. Fısıltıyla devam ederiz.', face: 'happy', end: true },
      libSearch: {
        say: 'Bakalım… “K” rafı… ah, yalnızca bir bilmece kitabı. Ama bak, kenarına biri not düşmüş!',
        face: 'surprised',
        options: [{ text: 'Ne yazıyor?', to: 'libNote' }],
      },
      libNote: {
        say: '“Son, başlangıçtır.” Hm… belki cebimdeki sayfayı okuma vaktidir. Al, bulduğumuz bu parıltı senin.',
        face: 'happy',
        end: true,
        effect: { happy: 0.15, prisms: 1, note: 'Kitap Kurdu kütüphanede “Son, başlangıçtır” notunu buldu', icon: '📚', resume: 'later' },
      },
      later: {
        say: 'Sayfayı çıkardım… elim titriyor. Sen yüksek sesle okur musun? Ben gözlerimi kapatacağım.',
        face: 'scared',
        options: [
          { text: 'Okurum.', to: 'laterRead', effect: { happy: 0.2 } },
          { text: 'Sen oku, cesaretin var.', to: 'laterSelf', effect: { happy: 0.1 } },
        ],
      },
      laterRead: { say: 'Kahraman ölmüyor ki! Yalnızca eve dönüyor… Yirmi yıl boşuna korkmuşum.', face: 'happy', end: true, done: true, effect: { note: 'Kitap Kurdu Kırmızı Defter’in son sayfasını birlikte okudu', icon: '📕' } },
      laterSelf: { say: '“Ve kahraman sabaha kadar yaşadı.” Sonu böyleymiş. Bir yere yazarım, kendi yüreğime.', face: 'happy', end: true, done: true, effect: { note: 'Kitap Kurdu son sayfayı kendi okudu', icon: '📕' } },
    },
  },

  // ------------------------------------------------------------------ Gezgin
  {
    id: 'wanderer',
    name: 'Gezgin',
    bio: 'Köyünün çeşmesi kuruyunca dağıldı; yüz pınardan birer yudum toplayıp matarasını doldurmaya ve kuru çeşmeyi yeniden akıtmaya çıktı.',
    mood: 'neutral',
    greetings: ['Yol sana da uğur getirsin, dostum.', 'Matarada senin için bir yudum ayırdım.', 'Su bilir, yol yürekten çıkar.'],
    refuse: ['Yol uzun, söz kısa.', 'Şimdi susmak vakti, dostum.', '…'],
    nodes: {
      start: {
        say: 'Her pınardan bir yudum alırım, her yoldan bir öğüt. Hangisi lazım sana, dostum?',
        face: 'neutral',
        options: [
          { text: 'Matarada ne var?', to: 'canteen' },
          { text: 'Şapkan çok hoş, nereden?', to: 'hat' },
          { text: 'Orman başladı, hava serinledi!', to: 'forest', if: { biome: 'forest' } },
          { text: 'Yolun açık olsun, gezgin.' },
        ],
      },
      canteen: {
        say: 'Yüz pınardan birer yudum. En dipte köyümün çeşmesinden kalan son damla duruyor.',
        face: 'sad',
        options: [
          { text: 'Köyün çeşmesine ne oldu?', to: 'village' },
          { text: 'Son damlayı içsene, susamışsındır.', to: 'drink', effect: { happy: -0.1 } },
        ],
      },
      drink: { say: 'Son damla içilmez, dostum; o, evin sözü. Boşa gitmesin diye taşıyorum.', face: 'angry', end: true },
      village: {
        say: 'Bir yaz kurudu. Çocuklar sustu, kuşlar gitti, herkes dağıldı. Ben dönmek için yürüyorum.',
        face: 'sad',
        options: [
          { text: 'Bu yüzden mi yürüyorsun?', to: 'why' },
          { text: 'Çeşmeyi yeniden akıtabiliriz.', to: 'revive' },
        ],
      },
      why: {
        say: 'Evet. Matara dolunca döneceğim, kuru çeşmeye bir bir akıtacağım. Belki toprak hatırlar.',
        face: 'neutral',
        options: [
          { text: 'Dolması için sana yardım ederim.', to: 'help', effect: { happy: 0.2, flag: 'helper', note: 'Gezgin kuru köy çeşmesini yeniden akıtmak için pınar suyu topluyor', icon: '💧', resume: 'later' } },
          { text: 'Su toprağı kandırmaz, boşuna.', to: 'cold', effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      help: { say: 'Yardımı ilk kez bir yabancı önerdi. Sular da aynı böyle birleşir: bir damla, bir damla daha.', face: 'happy', end: true },
      cold: { say: 'Toprak da böyle derdi, ama bir damla düşünce unuttuğunu hatırlar. Yolun açık olsun.', face: 'sad', end: true },
      revive: {
        say: 'Gençsin, inanıyorsun. Yağmur duasını bilir misin? Bir kere söylemek bile yeter.',
        face: 'surprised',
        options: [
          { text: 'Birlikte yağmuru çağırırız.', to: 'prayer', effect: { happy: 0.15, flag: 'helper', resume: 'later' } },
          { text: 'Çeşme tamir ister, dua değil.', to: 'cold', effect: { happy: -0.1, cooldown: 60 } },
        ],
      },
      prayer: { say: 'Bulut gelmeden önce bile yüreğe bir ıslaklık düşer. Hadi, ağızdan ağıza söyleyelim.', face: 'happy', end: true },
      hat: {
        say: 'Bir kayıkçıdan. Güneşi de yağmuru da tutar. O da bir gezgindi, hiç dönmedi.',
        face: 'happy',
        options: [
          { text: 'Dönmeyen kayıkçı mı?', to: 'ferry' },
          { text: 'Güzel bir armağan.', to: 'gift', effect: { happy: 0.1 } },
        ],
      },
      gift: { say: 'Öyle. Hediye eden yok olunca, hediye yola çıkar. Bu şapka bana öğretti.', face: 'happy', end: true },
      ferry: {
        say: 'Bir sabah kayığı boş buldum. Nehre karışmıştı belki. Şapkası kıyıda, bana bırakılmıştı.',
        face: 'sad',
        options: [
          { text: 'Ne güzel bir miras.', to: 'legacy', effect: { happy: 0.1 } },
          { text: 'Sen de nehre karışır mısın?', to: 'river', effect: { happy: -0.05 } },
        ],
      },
      legacy: { say: 'Evet, ağır taşımam. Şapkanın bir ucu hep gökte kalır, öğüdü de o.', face: 'happy', end: true },
      river: { say: 'Hayır dostum. Ben pınarım; akarım ama dönerim.', face: 'neutral', end: true },
      forest: {
        say: 'Orman suyu saklar. Ağaç kökleri çeşmeye ait bir şarkı bilir; dinle, yakında düşecek.',
        face: 'surprised',
        options: [
          { text: 'Pencere açık, damlayı yakala.', to: 'forestOpen', if: { windowOpen: true } },
          { text: 'Pencere kapalı, ama seninleyim.', to: 'forestShut', if: { windowOpen: false } },
        ],
      },
      forestOpen: { say: 'Bir damla! Yaprak ucundan, tam matara ağzına… ormanın armağanı, sana da bir ucu.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, flag: 'forestDrop', note: 'Gezgin ormandan matarasına bir damla pınar suyu aldı', icon: '🍃', resume: 'later' } },
      forestShut: { say: 'Olsun dostum, yürekle de duyulur. Ormanın şarkısı camdan geçmese de içe işler.', face: 'neutral', end: true, effect: { happy: 0.05, resume: 'later' } },
      later: {
        say: 'Matara dolu sayılır. Ama bir şey eksik: köyün çeşmesine bu suyu akıtırken yanımda biri olsun isterim.',
        face: 'neutral',
        options: [
          { text: 'Ben gelirim, tren inince.', to: 'laterWith', effect: { happy: 0.2 } },
          { text: 'Ormanın damlası seni bekler.', to: 'laterDrop', if: { flag: 'forestDrop' }, effect: { happy: 0.1 } },
          { text: 'Sen git, ben yolu kollarım.', to: 'laterAlone', effect: { happy: 0.1 } },
        ],
      },
      laterWith: { say: 'O halde çeşme yalnız kalmaz. İlk yudum senin olsun, dostum.', face: 'happy', end: true, done: true, effect: { note: 'Gezgin köy çeşmesine su akıtmaya birlikte gidecek', icon: '⛲' } },
      laterDrop: { say: 'Orman damlası en çok susamış toprağı sever. Böyle bir şans taşımaktan utanmam.', face: 'happy', end: true, done: true, effect: { note: 'Gezgin ormandan aldığı damlayı çeşmeye götürecek', icon: '💧' } },
      laterAlone: { say: 'Yola göz kulak ol, olur. Ben dönünce çeşme ağlar, sen de gülersin.', face: 'neutral', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ Örgücü Nine
  {
    id: 'grandma',
    name: 'Örgücü Nine',
    bio: 'Kırk yıl makasçılık yaptı; kocası Hasan makas başında üşüyüp kaybolunca işi devraldı. Torunu Elif’in okul kazağını Hasan’ın söktüğü atkısından örüyor.',
    mood: 'happy',
    greetings: ['Gel yavrum, ilmeklerim sende sayılır.', 'Elif’in kazağı bitince sana da bir şey örerim.', 'Şişler durmasın, tren de durmasın!'],
    refuse: ['Şu ilmeği kaçırdım yavrum, sonra.', 'Şimdi sayıyorum, sus kuzum.', '…'],
    nodes: {
      start: {
        say: 'Gel yavrum, gel. Şişler durmasın ama kulağım sende.',
        face: 'happy',
        options: [
          { text: 'Ne örüyorsunuz, nine?', to: 'knit' },
          { text: 'Ellerin çok hünerli, nine.', to: 'hands', effect: { happy: 0.05 } },
          { text: 'Dışarısı buz kesti, üşüyor musun?', to: 'ice', if: { biome: 'ice' } },
          { text: 'İyi yolculuklar, nine.' },
        ],
      },
      knit: {
        say: 'Torunum Elif’e kazak, okula başlıyor. Yünü bak, kırmızı; en güzeli o.',
        face: 'happy',
        options: [
          { text: 'Güzel yün, nereden aldınız?', to: 'yarn' },
          { text: 'Kolları uzun olsun, büyüsün.', to: 'sleeves', effect: { happy: 0.1 } },
        ],
      },
      sleeves: { say: 'Hay aklına sağlık! Kollar bol olsun da çocuk içinde büyüsün, kazak onunla gelsin.', face: 'happy', end: true },
      yarn: {
        say: 'Yünün alası kocam Hasan’ın atkısı. Söktüm, yumak ettim. Elif bilmez, sen de söyleme.',
        face: 'sad',
        options: [
          { text: 'Hasan Amca nerede?', to: 'hasan', effect: { flag: 'hasanTold' } },
          { text: 'Atkı yazık olmuş.', to: 'wasteful', effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      wasteful: { say: 'Yazık mı?! Atkı sarılır, örgü sarar; sen sarmayı bilmiyorsun yavrum.', face: 'angry', end: true },
      hasan: {
        say: 'Hat işçisiydi. Bir kış gecesi makas başında üşüdü, gitti. Ben de onun yerine makasçı oldum.',
        face: 'sad',
        options: [
          { text: 'Makasçı mıydınız?', to: 'switch' },
          { text: 'Çok üzüldüm nine.', to: 'comfort', effect: { happy: 0.2 } },
        ],
      },
      comfort: { say: 'Sağ ol yavrum. Acıyı birine yumak gibi uzatınca hafifler; ucu ellerinde kalır.', face: 'happy', end: true },
      hands: {
        say: 'Kırk yıl makas kolu çevirdim kuzum, şişler yanında kuş tüyü. El aynı el.',
        face: 'happy',
        options: [
          { text: 'Kırk yıl mı? Makasçı mıydınız?', to: 'switch' },
          { text: 'Şişleri çevirmek kolay mı?', to: 'easy' },
        ],
      },
      easy: { say: 'Kolay mı? Bir ilmek kaçırırsan bir kazak boyu söker. Makasta da aynı: bir kol, bir tren.', face: 'neutral', end: true },
      switch: {
        say: 'Kırk yıl. Her trenin yolunu ben seçtim, kuzum. Bu trende yolu başkası seçiyor, değil mi?',
        face: 'happy',
        options: [
          { text: 'Ben seçiyorum nine, makaslar bende.', to: 'trust', effect: { happy: 0.2, note: 'Örgücü Nine torununa kazak örüyor; makaslara güveniyor', icon: '🧶', resume: 'later' } },
          { text: 'Hiç yanlış çevirdiniz mi?', to: 'mistake' },
        ],
      },
      trust: { say: 'Öyle de gül gibi çevir. Makas kolu nazik tutulur; ama gerekirse bir çocuk için sert de çevrilir.', face: 'happy', end: true },
      mistake: {
        say: 'Bir kez, kar gecesinde, kasten. Ray üstünde bir kızak vardı; treni başka yola verdim. Kızaktaki çocuk Elif’in babası.',
        face: 'scared',
        end: true,
        effect: { happy: 0.1, note: 'Örgücü Nine bir kar gecesi makası çevirip Elif’in babasını kurtarmış', icon: '🚂', resume: 'later' },
      },
      ice: {
        say: 'Buz! Elif’in kazağı bitmeden donarsam ayıp olur. Sıcak bir çay iyi gelirdi…',
        face: 'surprised',
        options: [
          { text: 'Çayınız sıcak mı?', to: 'iceTea', if: { flag: 'tea' } },
          { text: 'Pencereyi kapatayım, üşümeyin.', to: 'iceClose', if: { windowOpen: true } },
          { text: 'Üşüsen de yün sıcak tutar.', to: 'iceMeh' },
        ],
      },
      iceTea: { say: 'Sıcak çay, aman yavrum! Kazağın yarısı bu çaydan oldu say. Al şu yün parçasını, sana da bir uç düştü.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Örgücü Nine çayla ısındı, torununa kazak örmeye devam ediyor', icon: '🧶', resume: 'later' } },
      iceClose: { say: 'Sağ ol kuzum, pencereyi kapayan soğuğu da dindirir. Eline sağlık, Elif sana selam söyler.', face: 'happy', end: true, effect: { happy: 0.1, resume: 'later' } },
      iceMeh: { say: 'Yün sıcak tutar ama sözler de tutar yavrum. Neyse, ilmeğim bölünmesin.', face: 'neutral', end: true, effect: { resume: 'later' } },
      later: {
        say: 'Kazak bitti! Yalnız bir kolu kısa kaldı, yün de bitti… Ne yapsam yavrum?',
        face: 'sad',
        options: [
          { text: 'Hasan’ın atkısının ucunu ekleyin.', to: 'laterAdd', if: { flag: 'hasanTold' }, effect: { happy: 0.2 } },
          { text: 'Kısa kol, Elif büyüyünce uzar.', to: 'laterGrow', effect: { happy: 0.1 } },
          { text: 'Bol olsun, kol bir yerinde kalsın.', to: 'laterKeep', effect: { happy: 0.05 } },
        ],
      },
      laterAdd: { say: 'Ucu duruyor ya! Hasan, kolun içinde kalacak. Elif farkına varmadan hep ısınır.', face: 'happy', end: true, done: true, effect: { note: 'Örgücü Nine kazağın kolunu Hasan’ın atkı ucuyla tamamladı', icon: '🧶' } },
      laterGrow: { say: 'Büyür tabii! Kolu uzatmayı sonra bilirim. Kısa kol da bir gün şiir olur.', face: 'happy', end: true, done: true },
      laterKeep: { say: 'Hm, haklı bir kısa kol var. İlmek bilir, kazak bir gün tamamlanır.', face: 'neutral', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ Telaşlı Memur
  {
    id: 'businessman',
    name: 'Telaşlı Memur',
    bio: 'Yirmi yıldır tutanak tutan bir memur; evrak çantasında on bir yıldır vermeye cesaret edemediği istifa dilekçesi var. Aslında keman çalmak istiyordu.',
    mood: 'scared',
    greetings: ['Pardon, saate baktım ama saat bana baktı!', 'Hâlâ geç kalmadım sanırım… sanırım.', 'Kemanım hâlâ dolapta, ama kapaktan ses geliyor.'],
    refuse: ['Vaktim yok, vaktim yok!', 'Şimdi olmaz, tutanak!', 'Toplantıya geç kalıyorum!'],
    nodes: {
      start: {
        say: 'Pardon, vaktim yok! Yani var ama azalıyor. Hızlı olalım, mesele nedir?',
        face: 'scared',
        options: [
          { text: 'Nereye yetişiyorsunuz?', to: 'where' },
          { text: 'Bu kadar telaş niye?', to: 'rush' },
          { text: 'Bakın, saatler eriyor!', to: 'time', if: { biome: 'time' } },
          { text: 'Çantanız çok önemli görünüyor.', to: 'case' },
        ],
      },
      where: {
        say: 'Genel Müdürlüğe! Dosya teslimi, beş dakika sonra. Üç saattir beş dakikam kalmış.',
        face: 'scared',
        options: [
          { text: 'Dosyayı görebilir miyim?', to: 'file' },
          { text: 'Nefes alın, trende kimse geç kalmaz.', to: 'breathe', effect: { happy: 0.1 } },
        ],
      },
      breathe: { say: 'Nefes… alıyorum. Bak, saat de nefes alıyor. İnanılmaz, tutanak tutmuyorum bile.', face: 'happy', end: true },
      rush: {
        say: 'Telaş mı? Meslek hastalığı! Elli yaşındayım, hiç yürümedim, hep koştum.',
        face: 'sad',
        options: [
          { text: 'Hiç mi dinlenmedin?', to: 'rest' },
          { text: 'Hız sağlığa zararlı.', to: 'health', effect: { happy: 0.05 } },
        ],
      },
      health: { say: 'Doktor da öyle der. Dinlenince düşünmek gelir, düşünce de dilekçeye dönüşür.', face: 'sad', end: true },
      rest: { say: 'Dinlenince aklıma bir şey geliyor, o yüzden koşuyorum. Bir dilekçe…', face: 'scared', options: [{ text: 'Hangi dilekçe?', to: 'file' }] },
      case: {
        say: 'Evrak çantası: mühürlü, kilitli, yastıklı… içinde yalnızca tek bir kâğıt var.',
        face: 'neutral',
        options: [
          { text: 'Ne yazıyor o kâğıtta?', to: 'file' },
          { text: 'Sır tutarım, söylemeseniz de olur.', to: 'keep', effect: { happy: 0.1 } },
        ],
      },
      keep: { say: 'Tutanak tutmuyorum, söz: bu söyleşi kayda geçmeyecek. Hay Allah, nasıl rahatladım!', face: 'happy', end: true },
      file: {
        say: 'Dosya değil aslında… (fısıltıyla) bu bir istifa dilekçesi. On bir yıldır çantada, hiç veremedim.',
        face: 'sad',
        options: [
          { text: 'Neden istifa edecektiniz?', to: 'violin' },
          { text: 'Verin ya da vermeyin, size kalmış.', to: 'indiff', effect: { happy: -0.1 } },
        ],
      },
      indiff: { say: 'Evet, tabii, bana kalmış… Sanki bir sınıf hocası kâğıdı geri çevirmiş gibi hissettim.', face: 'sad', end: true },
      violin: {
        say: 'Kemanım! Dolapta, kılıfında, on yıldan fazla. Çocukken konservatuvar hayal ederdim; tutanak tuttum, nota değil.',
        face: 'sad',
        options: [
          { text: 'Şimdi çalın, trende de olur!', to: 'play', effect: { happy: 0.2, flag: 'nudged', note: 'Telaşlı Memur keman çalmak için istifa etmeyi düşünüyor', icon: '🎻', resume: 'later' } },
          { text: 'Yaşınız geçti artık.', to: 'rude', effect: { happy: -0.2, cooldown: 90 } },
        ],
      },
      play: { say: 'Şimdi mi? Trende mi? Hayır… evet… peki! Ama yalnızca akort edeceğim, bir kere.', face: 'surprised', end: true },
      rude: { say: 'Yaş mı geçti? Hatırlatma ki ben de bunu her gün saatimle sayıyorum!', face: 'angry', end: true },
      time: {
        say: 'Saatler eriyor! Takvim yaprakları uçuşuyor… Tuhaf, zaman benim için ilk kez yavaş.',
        face: 'surprised',
        options: [
          { text: 'Bu sizi rahatlatmıyor mu?', to: 'timeCalm' },
          { text: 'Eriyen saatle randevu kaçmaz mı?', to: 'timeFun', effect: { happy: 0.05 } },
        ],
      },
      timeFun: { say: 'Ha ha! Randevu zamandan büyük; zaman erirse o da büyük, değil mi? Memurlukta öğrenmedim bunu.', face: 'happy', end: true },
      timeCalm: {
        say: 'Rahatlatıyor… hatta saatimi çıkarmak istiyorum. Kolum hafifledi sanki.',
        face: 'happy',
        options: [
          { text: 'Saatinizi bana emanet edin.', to: 'timeGift', effect: { happy: 0.2, prisms: 1, flag: 'watchGiven', note: 'Telaşlı Memur saatini çıkarıp ilk kez acele etmedi', icon: '⌚', resume: 'later' } },
          { text: 'Takın kalsın, düzen lazım.', to: 'timeKeep' },
        ],
      },
      timeGift: { say: 'Emanet! Zaman senin elinde daha tatlı akar. Tamam, bırak da biraz yürüyeyim.', face: 'happy', end: true },
      timeKeep: { say: 'Düzen… düzen iyi şey. Ama bir an olsun düzensizliğin tadına baktım.', face: 'neutral', end: true, effect: { resume: 'later' } },
      later: {
        say: 'Genel Müdürlüğe varmak üzereyiz. Dilekçeyi verirsem keman çalarım; vermezsem… ne olurum?',
        face: 'scared',
        options: [
          { text: 'Dilekçeyi verin, keman bekliyor.', to: 'laterGive', effect: { happy: 0.2 } },
          { text: 'Önce kemanı çalın, sonra karar verin.', to: 'laterPlay', effect: { happy: 0.2 } },
        ],
      },
      laterGive: { say: 'Veriyorum! Elim titriyor ama imzayı attım. Yirmi yıl sonra ilk kez acele etmiyorum.', face: 'happy', end: true, done: true, effect: { note: 'Telaşlı Memur dilekçesini verdi, kemana dönüyor', icon: '🎻' } },
      laterPlay: { say: 'Önce nota… sonra tutanak. Karar da müzikle gelir belki. Sağ ol, ilk akord senin hakkın.', face: 'happy', end: true, done: true, effect: { note: 'Telaşlı Memur önce keman çalıp sonra karar verecek', icon: '🎶' } },
    },
  },

  // ------------------------------------------------------------------ Bereli Ressam
  {
    id: 'painter',
    name: 'Bereli Ressam',
    bio: 'Sokak ressamı; renk körlüğü ilerliyor, kırmızı ile yeşili ayıramıyor ve tüplerin üstüne adlarını yazarak bunu saklıyor. Son tablosunda şafağı resmetmek istiyor.',
    mood: 'happy',
    greetings: ['Ah, tuvalimin sevgili izleyicisi!', 'Bugün şafak biraz daha pembeydi, hissettim.', 'Bereyi yana yatırdım; ilham o yandan gelir.'],
    refuse: ['Şimdi fırçam ilhamda, sonra.', 'Tuval bekliyor, dostum.', '…'],
    nodes: {
      start: {
        say: 'Ah, bir seyirci! Boya kokusunu aldın mı? Hayat dediğin bir tüp kırmızı, bir tutam cesaret.',
        face: 'happy',
        options: [
          { text: 'Ne resmediyorsun?', to: 'canvas' },
          { text: 'Paletin çok renkli!', to: 'palette' },
          { text: 'Dışarıdaki renklere baksana!', to: 'colors', if: { biome: ['neon', 'garden'] } },
          { text: 'Seni rahatsız etmeyeyim, usta.' },
        ],
      },
      canvas: {
        say: 'Şafağı. Hep şafağı. Gün ışığı değil; o ince, utangaç pembeyi. Bir türlü yakalayamıyorum.',
        face: 'sad',
        options: [
          { text: 'Neden yakalayamıyorsun?', to: 'secret' },
          { text: 'Fotoğraf çekmek daha kolay olmaz mı?', to: 'photo', effect: { happy: -0.1 } },
        ],
      },
      photo: { say: 'Fotoğraf rengi çalar, ruhu geride bırakır. Fırça ise rengi kalbinden geçirir, dostum.', face: 'angry', end: true },
      palette: {
        say: 'Her rengin adını bir tüpün üstüne kendi elimle yazdım. Okurum, yani bilirim… yani… (öksürür)',
        face: 'scared',
        options: [
          { text: 'Neden yazdın adlarını?', to: 'secret' },
          { text: 'Boyaları nasıl seçiyorsun?', to: 'pick' },
        ],
      },
      pick: { say: 'Önce hissederim, sonra tüpe bakarım. Hislerim şaşmaz; gözlerim… hâlâ pazarlık yapıyor.', face: 'neutral', end: true },
      secret: {
        say: 'Sana söyleyeyim: renkleri artık karıştırıyorum. Kırmızı ile yeşil kardeş gibi. Doktor adını koydu.',
        face: 'sad',
        options: [
          { text: 'Bu bir ayıp değil.', to: 'comfort', effect: { happy: 0.2, flag: 'told' } },
          { text: 'Ressam renk göremez mi olur?', to: 'harsh', effect: { happy: -0.15, cooldown: 80 } },
        ],
      },
      harsh: { say: 'Olur mu, olmaz mı… Ben ne olduğumu anlamaya çalışıyorum. Sorma bana, lütfen.', face: 'angry', end: true },
      comfort: {
        say: 'Sağ ol. Eskiden şafağa bakardım, şimdi şafağı hissediyorum. Belki tuvale hislerimi sürmeliyim.',
        face: 'happy',
        options: [
          { text: 'Gözler görmese de eller bilir.', to: 'hands', effect: { happy: 0.15, note: 'Bereli Ressam renk körlüğüne rağmen şafağı resmedecek', icon: '🎨', resume: 'later' } },
          { text: 'Renkleri ben söylerim, gözün olurum.', to: 'describe', effect: { happy: 0.2, flag: 'colorEyes', note: 'Bereli Ressam’a renk söylemek için söz verildi', icon: '🎨', resume: 'later' } },
        ],
      },
      hands: { say: 'Eller bilir… doğru! Gözler yalan söyler ama el hatırlar. Şu bereyi şans say, dostum.', face: 'happy', end: true },
      describe: { say: 'Gözlerim olur musun? Bir dostun sesi en güzel paletim olur. Tüplerin adını da sana okurum.', face: 'happy', end: true },
      colors: {
        say: 'Renkler! Yanıyor adeta. Bu ışığa bir tuval yetmez; ama bakmak bile içimi ısıtıyor.',
        face: 'surprised',
        options: [
          { text: 'Pencere açık, onları koklasana!', to: 'colorsOpen', if: { windowOpen: true } },
          { text: 'Pencere kapalı, camdan seyredelim.', to: 'colorsShut', if: { windowOpen: false } },
        ],
      },
      colorsOpen: { say: 'Renklerin sesi var, duydum! Al bu parıltıyı, tuvale karışırsa şans getirir.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Bereli Ressam pencereden renklerin sesini dinledi', icon: '🖌️', resume: 'later' } },
      colorsShut: { say: 'Cam bir perde gibi, ama ışık perdeyi geçer. Bunu da bir tabloya sığdıracağım.', face: 'happy', end: true, effect: { happy: 0.05, resume: 'later' } },
      later: {
        say: 'Tuval bitmek üzere; son fırça darbesi kaldı ama hangi renk? Gözüm değil, sen karar ver.',
        face: 'neutral',
        options: [
          { text: 'Kızıla çalan bir pembe.', to: 'laterPink', effect: { happy: 0.1 } },
          { text: 'Altın sarısı bir ışık.', to: 'laterGold', effect: { happy: 0.1 } },
          { text: 'Kendi hissettiğin renk.', to: 'laterOwn', if: { flag: 'told' }, effect: { happy: 0.2 } },
        ],
      },
      laterPink: { say: 'Pembe! Utangaç şafağın ta kendisi. Sürdüm, tuval kızardı bile.', face: 'happy', end: true, done: true, effect: { note: 'Bereli Ressam şafak tablosunu pembeyle tamamladı', icon: '🎨' } },
      laterGold: { say: 'Altın sarısı… güneş uyanıyor! Evet, şafağın işi bitti, günün işi başlasın.', face: 'happy', end: true, done: true, effect: { note: 'Bereli Ressam şafak tablosunu altın sarısıyla tamamladı', icon: '🎨' } },
      laterOwn: { say: 'Kendi rengimi mi? Adı yok ki… Bir dokunuş sürdüm, adını sen koy. Tablo senin de.', face: 'happy', end: true, done: true, effect: { note: 'Bereli Ressam son darbeyi kendi rengiyle vurdu', icon: '🖼️' } },
    },
  },
];
