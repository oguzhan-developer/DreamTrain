// Yedek yolcu hikâyeleri: kendi hikâyesi olmayan yolcular için. Biçim: ../DialogueEngine.js başlığı.
export default [
  // ------------------------------------------------------------------ fallback-a: Postacı
  {
    id: 'fallback-a',
    name: 'Yolcu',
    bio: 'Otuz yıllık bir postacı. Emekliliğinden önceki son işi, otuz yıldır adresi bulunamayan bir mektubu sahibine ulaştırmak.',
    mood: 'neutral',
    greetings: ['Selam kaptan. Çanta hâlâ ağır, mektup hâlâ içinde.', 'Otuz yıl sokak arşınladım; şimdi raylar beni taşıyor.', 'Her durakta bir adres soruyorum, belki tutar.'],
    refuse: ['Şimdi biraz dinleneyim, kaptan.', 'Mesai bitti, kusura bakmayın.', '…'],
    nodes: {
      start: {
        say: 'Otuz yıl postacılık yaptım, kaptan. Bu son yolculuğum; emeklilikten önce tek bir işim kaldı.',
        face: 'neutral',
        options: [
          { text: 'Ne işi?', to: 'job' },
          { text: 'Emekliliğiniz hayırlı olsun.', to: 'retire', effect: { happy: 0.1 } },
          { text: 'Kâğıttan şehirler geçiyoruz, size iş çıkar burada.', to: 'origami', if: { biome: 'origami' } },
          { text: 'Ben de çantanızı yer kaplıyor diyecektim.', to: 'rude', effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      rude: { say: 'Otuz yılın yükü bu çanta, kaptan. Birazcık yer kaplaması hakkı.', face: 'angry', end: true },
      retire: {
        say: 'Sağ olun. Ama içim rahat değil; çantamda otuz yıldır teslim edemediğim bir mektup var.',
        face: 'sad',
        options: [
          { text: 'Neden teslim edemediniz?', to: 'job' },
          { text: 'Otuz yıl sonra kimse beklemez onu.', to: 'cold', effect: { happy: -0.1 } },
        ],
      },
      cold: { say: 'Bekleyen olmasa bile söz sözdür. Postacı mektubu yolda bırakmaz.', face: 'sad', end: true, effect: { resume: 'job' } },
      job: {
        say: 'Zarfın üstünde yalnızca “Değirmen Sokağı, mavi panjurlu ev, Selma’ya” yazıyor. O sokak çoktan yıkılmış.',
        face: 'sad',
        options: [
          { text: 'Belki Selma başka yere taşınmıştır.', to: 'moved' },
          { text: 'Zarfın arkasında gönderen yazıyor mu?', to: 'sender' },
        ],
      },
      sender: { say: 'Yalnızca bir baş harf: “K.” Ve bir koku… Hâlâ hafifçe karanfil kokuyor, inanır mısınız?', face: 'surprised', end: true, effect: { flag: 'clue', resume: 'job' } },
      moved: {
        say: 'Ben de öyle düşündüm. Bu trende her durakta yaşlı bir Selma Hanım soruyorum. Yardım eder misiniz?',
        face: 'neutral',
        options: [
          { text: 'Tabii, yolcu listesine bakarım.', to: 'help', effect: { happy: 0.2, note: 'Postacı, Selma adlı birine mektup ulaştırmak istiyor', icon: '✉️', resume: 'found' } },
          { text: 'Yolcu bilgisi veremem, kural bu.', to: 'rule', effect: { happy: -0.05 } },
        ],
      },
      rule: { say: 'Anlıyorum. Postacılar da gizli bilgiyi sever; ben de kimseye adres vermezdim.', face: 'neutral', end: true, effect: { resume: 'found' } },
      help: { say: 'Bin yaşayın. Otuz yıldır ilk kez biri bu mektubu bana yük değil, emanet gibi gösterdi.', face: 'happy', end: true },
      origami: {
        say: 'Ha! Sokaklar katlanmış zarflara benziyor. Postacı için cennet ya da kâbus, karar veremedim.',
        face: 'surprised',
        options: [
          { text: 'Mektubunuzu da katlayıp kuş yapalım, uçsun.', to: 'bird', effect: { happy: 0.15 } },
          { text: 'Cennet bence, her yer adres dolu.', to: 'heaven' },
        ],
      },
      bird: { say: 'Asla! Mektup katlanmaz, kaptan. Ama fikriniz hoşuma gitti; alın, şu pul sizin olsun.', face: 'happy', end: true, effect: { prisms: 1, note: 'Postacı bir koleksiyon pulu hediye etti', icon: '📮' } },
      heaven: { say: 'Haklısınız. Bir gün emekli olunca buraya taşınır, kâğıttan bir posta kutusu açarım.', face: 'happy', end: true },
      found: {
        say: 'Kaptan, arka vagonda karanfil kokan, yaşlı bir hanım var. Adı Selma. Elim titriyor, siz mi verseniz?',
        face: 'surprised',
        options: [
          { text: 'Hayır, bu sizin işiniz. Siz verin.', to: 'deliver', effect: { happy: 0.2 } },
          { text: 'Birlikte gidelim.', to: 'together', effect: { happy: 0.2 } },
        ],
      },
      deliver: { say: 'Verdim. Okudu ve ağladı: mektubu kırk yıl önce ölen kocası yazmış. Görevim bitti, kaptan.', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'Postacı otuz yıllık mektubu teslim etti', icon: '📬' } },
      together: { say: 'Sağ olun. Kapıyı siz açtınız, mektubu ben verdim. Selma Hanım ikimize de çay ısmarlayacakmış.', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'Mektup birlikte teslim edildi', icon: '📬' } },
    },
  },

  // ------------------------------------------------------------------ fallback-b: Rüyasını Yazan
  {
    id: 'fallback-b',
    name: 'Yolcu',
    bio: 'Hayatı boyunca kâtiplik yapmış, şimdi bir roman yazmaya karar vermiş biri. Romanın sonunu bilmiyor; Rüya Treni’nde bulacağına inanıyor.',
    mood: 'neutral',
    greetings: ['Kaptan, bugün iki sayfa yazdım. Biri işe yarar.', 'Sizi romanda bir yan karakter yaptım, kızmazsınız umarım.', 'Kalemim hâlâ son cümleyi arıyor.'],
    refuse: ['Şu an bir cümlenin ortasındayım.', 'İlham kaçarsa sizi suçlarım, kaptan.', '…'],
    nodes: {
      start: {
        say: 'Otuz yıl başkalarının dilekçelerini yazdım. Şimdi kendi romanımı yazıyorum ama sonunu bilmiyorum.',
        face: 'neutral',
        options: [
          { text: 'Roman neyi anlatıyor?', to: 'plot' },
          { text: 'Neden bu trende yazıyorsunuz?', to: 'why' },
          { text: 'Kütüphanelerin içinden geçiyoruz, ilham gelir.', to: 'library', if: { biome: 'library' } },
          { text: 'Herkes bir roman yazmaya çalışıyor zaten.', to: 'mock', effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      mock: { say: 'Çalışıyor, evet. Ama bitiren azdır. Ben bitireceğim; siz de okuyunca şaşıracaksınız.', face: 'angry', end: true },
      why: {
        say: 'Derler ki Rüya Treni’nde herkes yarım kalan bir işini tamamlar. Benim yarım kalanım bu son bölüm.',
        face: 'neutral',
        options: [
          { text: 'Romanı anlatın, belki yardım ederim.', to: 'plot' },
          { text: 'Umarım bulursunuz.', to: 'wish', effect: { happy: 0.1 } },
        ],
      },
      wish: { say: 'Sağ olun. Bulursam ilk okuyan siz olursunuz, söz veriyorum.', face: 'happy', end: true, effect: { resume: 'ending' } },
      plot: {
        say: 'Bir kâtip her gün başkalarının mektuplarını yazar. Bir gün kendi adına gelen, kendi el yazısıyla bir mektup bulur.',
        face: 'surprised',
        options: [
          { text: 'Mektupta ne yazıyor?', to: 'letter' },
          { text: 'Bu siz misiniz?', to: 'you' },
        ],
      },
      you: { say: 'Belki. Yazarlar kendilerini saklamayı sever ama hep bir yerden yakalanırlar.', face: 'happy', end: true, effect: { flag: 'self', resume: 'ending' } },
      letter: {
        say: 'Bilmiyorum, işte sorun bu! Kâtip zarfı açacak ve… orada kalem duruyor. Sizce ne yazmalı?',
        face: 'sad',
        options: [
          { text: '“Artık kendin için yaz.”', to: 'answer', effect: { happy: 0.25, flag: 'answer', note: 'Kâtibin romanına bir son önerildi', icon: '✍️', resume: 'ending' } },
          { text: 'Bence mektup boş olsun.', to: 'empty', effect: { happy: 0.1, resume: 'ending' } },
        ],
      },
      answer: { say: '“Artık kendin için yaz…” Kaptan, otuz yıldır bu cümleyi bekliyormuşum. Hemen not ediyorum.', face: 'surprised', end: true },
      empty: { say: 'Boş bir mektup… Cesur bir son. Okur doldursun, öyle mi? Üzerinde düşüneceğim.', face: 'neutral', end: true },
      library: {
        say: 'Bütün bu raflar! Her kitabın bir sonu var; bir tanesinden ödünç alsam kimse fark etmez, değil mi?',
        face: 'surprised',
        options: [
          { text: 'Etmez, ama sizin sonunuz olmaz o.', to: 'own', effect: { happy: 0.15 } },
          { text: 'Pencereyi açayım, bir sayfa uçarak gelsin.', to: 'page', if: { windowOpen: false } },
        ],
      },
      own: { say: 'Haklısınız. Başkasının sonu, başkasının hayatıdır. Ben kendiminkini bulmalıyım.', face: 'happy', end: true, effect: { resume: 'ending' } },
      page: { say: 'Bakın! Bir sayfa dizime kondu: “Son, başlangıçtı.” Şans bu, kaptan. Alın şunu, teşekkür hediyesi.', face: 'surprised', end: true, effect: { prisms: 1, note: 'Kütüphaneden uçan bir sayfa yolcunun dizine kondu', icon: '📜' } },
      ending: {
        say: 'Kaptan, romanı bitirdim. Son cümleyi okumamı ister misiniz?',
        face: 'happy',
        options: [
          { text: 'Elbette, dinliyorum.', to: 'read', effect: { happy: 0.2 } },
          { text: 'Basılınca okurum, sürpriz bozulmasın.', to: 'wait', effect: { happy: 0.1 } },
        ],
      },
      read: { say: '“Kâtip treni durdurdu, indi ve ilk kez kendi adını imzaladı.” Beğendiniz mi? Sizin sayenizde.', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'Kâtibin romanı tamamlandı', icon: '📕' } },
      wait: { say: 'Öyle olsun. İlk baskının ilk sayfasına adınızı yazacağım: “Sonu bulmama yardım eden kondüktöre.”', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Kâtip romanını kaptana ithaf edecek', icon: '📕' } },
    },
  },

  // ------------------------------------------------------------------ fallback-c: Bahçıvan
  {
    id: 'fallback-c',
    name: 'Yolcu',
    bio: 'Kasabasında kırk yıl boyunca bir kayısı bahçesine bakmış bir bahçıvan. Kuruyan ağaçlarına çare olacak tohumu aramak için yolda.',
    mood: 'happy',
    greetings: ['Kaptan, cebimde hâlâ toprak var, kusura bakmayın.', 'Bugün yağmur kokusu aldım, iyiye işaret.', 'Kayısılarım beni bekliyor, ben de onları.'],
    refuse: ['Şimdi biraz pencereden tarlalara bakayım.', 'Sonra konuşalım kaptan.', '…'],
    nodes: {
      start: {
        say: 'Kaptan, ellerime bakmayın; kırk yıllık toprak, sabunla çıkmıyor. Bahçıvanım ben.',
        face: 'happy',
        options: [
          { text: 'Ne yetiştiriyorsunuz?', to: 'garden' },
          { text: 'Bu yolculuk nereye?', to: 'why' },
          { text: 'Dışarısı çiçek dolu, sizin cennetiniz.', to: 'flowers', if: { biome: 'garden' } },
          { text: 'Koltukları kirletmeyin lütfen.', to: 'dirt', effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      dirt: { say: 'Toprak kir değildir, kaptan. Yediğiniz her ekmeğin anasıdır. Ama peki, dikkat ederim.', face: 'angry', end: true },
      garden: {
        say: 'Kayısı. Kırk yıldır aynı bahçe. Ama iki yıldır ağaçlar kuruyor; kökleri yoruldu sanki.',
        face: 'sad',
        options: [
          { text: 'Sebebini biliyor musunuz?', to: 'why' },
          { text: 'Yeni fidan dikin, olur biter.', to: 'replace', effect: { happy: -0.1 } },
        ],
      },
      replace: { say: 'O ağaçları babam dikti, kaptan. Yenisini dikmek kolay, eskisini yaşatmak hüner.', face: 'sad', end: true, effect: { resume: 'why' } },
      why: {
        say: 'Dedemin anlattığı bir tohum var: “Uyuyan Kayısı.” Rüyalar ülkesinde yetişirmiş. Onu bulmaya gidiyorum.',
        face: 'neutral',
        options: [
          { text: 'Gerçekten var mı öyle bir tohum?', to: 'real' },
          { text: 'Bulursanız bana da bir dal ayırın.', to: 'share', effect: { happy: 0.15 } },
        ],
      },
      share: { say: 'Söz! İlk meyveyi size getiririm. Kayısının hası ağaçtan yenir ama trende de idare eder.', face: 'happy', end: true, effect: { flag: 'share', resume: 'seed' } },
      real: {
        say: 'Dedem ömrünü toprakla geçirdi, hiç yalan söylemezdi. Ben de inanıyorum. Siz inanır mısınız?',
        face: 'neutral',
        options: [
          { text: 'Bu trende her şeye inanıyorum.', to: 'believe', effect: { happy: 0.2, note: 'Bahçıvan efsanevi bir tohumu arıyor', icon: '🌱', resume: 'seed' } },
          { text: 'Pek sanmam ama şans dilerim.', to: 'doubt' },
        ],
      },
      believe: { say: 'İşte bu! İnanan iki kişi bir tohumu yeşertmeye yeter. Gözünüzü dışarıdan ayırmayın.', face: 'happy', end: true },
      doubt: { say: 'Dürüstsünüz, sağ olun. Toprak da öyledir; ne verirsen onu verir, fazlasını değil.', face: 'neutral', end: true, effect: { resume: 'seed' } },
      flowers: {
        say: 'Cennet mi? Kırk yıllık gözümle söylüyorum: bu çiçeklerin hiçbirini daha önce görmedim!',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açayım, bir tohum yakalarsınız.', to: 'catch', if: { windowOpen: false } },
          { text: 'Pencere açık, şansınızı deneyin.', to: 'catch', if: { windowOpen: true } },
        ],
      },
      catch: { say: 'Tuttum! Turuncu, minicik bir tohum… Kayısı kokuyor! Kaptan, bunu size borçluyum.', face: 'happy', end: true, effect: { happy: 0.25, prisms: 2, flag: 'gotSeed', note: 'Bahçıvan pencereden bir tohum yakaladı', icon: '🌼', resume: 'seed' } },
      seed: {
        say: 'Kaptan, avucuma bakın: Uyuyan Kayısı’nın tohumu. Dikmek için bir sonraki durakta ineceğim. Ne dersiniz?',
        face: 'happy',
        options: [
          { text: 'Hemen inin, bahçeniz bekliyor.', to: 'leave', effect: { happy: 0.15 } },
          { text: 'Bir saksıya dikin, yolda büyüsün.', to: 'pot', effect: { happy: 0.15 } },
        ],
      },
      leave: { say: 'Haklısınız. Kırk yıllık bahçemi yeniden yeşerteceğim. Kayısı mevsiminde bir sandık yollarım!', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'Bahçıvan tohumla birlikte evine dönüyor', icon: '🍑' } },
      pot: { say: 'Ne güzel fikir! Şu pencerenin önüne koyacağım; her istasyonda bir yaprak açacak. Su verirsiniz, değil mi?', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Trenin penceresinde bir kayısı fidanı büyüyor', icon: '🪴' } },
    },
  },
];
