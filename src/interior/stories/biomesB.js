// Biyom yolcu hikâyeleri (B): orman, bahçe ve buz. Biçim: ../DialogueEngine.js başlığı.
export default [
  // ------------------------------------------------------------------ ORMAN RUHU
  {
    id: 'forestSpirit',
    name: 'Orman Ruhu',
    bio: 'Yaşlı Kızılçam Ormanı’nın ruhu. Ormanın kalbi sayılan Ana Meşe bir yıldırımla yarıldı; ruh, ağacı iyileştirecek yağmur tohumunu aramak için ilk kez ormanından ayrıldı.',
    mood: 'neutral',
    greetings: ['Raylar da bir zamanlar ağaçtı, biliyor musun? Onları selamlıyorum.', 'Yine sen. Adımlarında reçine kokusu var, kaptan.', 'Ormanım uzakta ama kökleri burada da hissediyorum.'],
    refuse: ['Şu an rüzgârı dinliyorum.', 'Sessizlik de bir cevaptır, kaptan.', 'Yaprak dökümü gibi… biraz bekle.'],
    nodes: {
      start: {
        say: 'Bu demir kutunun içinde ağaç yok ama tahtalar hâlâ fısıldıyor. Beni duyabiliyor musun, kaptan?',
        face: 'neutral',
        options: [
          { text: 'Duyuyorum. Ormanından neden ayrıldın?', to: 'why' },
          { text: 'Tahtalar mı fısıldıyor? Ne diyorlar?', to: 'planks' },
          { text: 'Bak, dışarısı orman! Evine mi döndük?', to: 'home', if: { biome: 'forest' } },
          { text: 'Fısıltı falan yok, tren gıcırdıyor sadece.', to: 'rude', effect: { happy: -0.15, cooldown: 80 } },
        ],
      },
      rude: { say: 'Gıcırtı da bir dildir, ama dinlemeyi bilene. Neyse… seni yormayayım.', face: 'sad', end: true },
      planks: {
        say: 'Kesildikleri dağın adını söylüyorlar. Bir de makinistin kahvesini hep vagon tabanına döktüğünü.',
        face: 'happy',
        options: [
          { text: 'Ha, o kahve lekeleri ondanmış! Gülmekten öldüm.', to: 'laugh', effect: { happy: 0.15 } },
          { text: 'Peki sen kimsin, nereden geliyorsun?', to: 'why' },
        ],
      },
      laugh: { say: 'Ağaçlar dedikodudan hoşlanır. Ama asıl derdimi sorsan, onu da anlatırım bir gün.', face: 'happy', end: true, effect: { resume: 'why' } },
      why: {
        say: 'Ormanımın kalbi olan Ana Meşe’ye yıldırım düştü. Gövdesi ikiye yarıldı, yaprakları her gün biraz daha soluyor.',
        face: 'sad',
        options: [
          { text: 'Çok üzüldüm. Onu kurtarmanın bir yolu var mı?', to: 'seed', effect: { happy: 0.1 } },
          { text: 'Yaşlı ağaçlar zaten bir gün devrilir.', to: 'harsh', effect: { happy: -0.2, cooldown: 90 } },
        ],
      },
      harsh: { say: 'Devrilir, evet. Ama ben onun gölgesinde doğdum. Sen anneni de böyle mi uğurlarsın?', face: 'angry', end: true },
      seed: {
        say: 'Rüyaların bir yerinde yağmur tohumu yetişirmiş. Yarığa ekersen, yağmur yalnız o ağacın üstüne yağar.',
        face: 'neutral',
        options: [
          { text: 'Duraklarda gözüm açık olur, sana haber veririm.', to: 'promise', effect: { happy: 0.2, flag: 'promised', note: 'Orman Ruhu, Ana Meşe için yağmur tohumu arıyor', icon: '🌳', resume: 'later' } },
          { text: 'Bulursan bana da bir tane ayırır mısın?', to: 'share', effect: { happy: 0.05 } },
        ],
      },
      promise: { say: 'Bir insanın sözü bir meşe palamudu kadar küçük ama ondan koca ağaç çıkar. Teşekkür ederim.', face: 'happy', end: true },
      share: { say: 'Bir tohum yalnızca bir yarayı iyileştirir. Yine de istersen, ilk filizi sana gösteririm.', face: 'neutral', end: true, effect: { resume: 'later' } },
      home: {
        say: 'Hayır… bu benim ormanım değil, ama akrabam sayılır. Pencereyi açarsan ağaçlara selam verebilirim.',
        face: 'surprised',
        options: [
          { text: 'Açık zaten, buyur selamını ver.', to: 'greetTrees', if: { windowOpen: true } },
          { text: 'Pencere kapalı ama camdan da duyarlar belki.', to: 'glass', if: { windowOpen: false } },
        ],
      },
      greetTrees: { say: 'Duydular! Bak, dallar eğildi. Sana da bir reçine damlası yolladılar, şans getirir.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Orman Ruhu, yol kenarındaki ağaçlarla selamlaştı', icon: '🍃' } },
      glass: { say: 'Cam soğuk bir duvar. Ağaçlar el salladı sanki ama emin olamadım.', face: 'sad', end: true, effect: { resume: 'why' } },
      later: {
        say: 'Kaptan, dün gece rüyamda Ana Meşe’yi gördüm; yarığından minicik bir filiz çıkmıştı. Sence bu bir işaret mi?',
        face: 'surprised',
        options: [
          { text: 'Bence bir işaret. Tohumu bulmana az kaldı.', to: 'endHope', effect: { happy: 0.2 } },
          { text: 'Belki de ağaç kendi kendini iyileştiriyordur.', to: 'endHeal', effect: { happy: 0.15 } },
        ],
      },
      endHope: { say: 'O zaman bir sonraki durakta ineceğim. Bu yaprağı sakla, ormanım seni hep tanısın.', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'Orman Ruhu, yaprağını hatıra olarak bıraktı', icon: '🍂' } },
      endHeal: { say: 'Haklı olabilirsin. Belki benim görevim aramak değil, beklemekti. İçim hafifledi.', face: 'happy', end: true, done: true, effect: { note: 'Orman Ruhu, Ana Meşe’nin kendi kendine iyileşeceğine inandı', icon: '🌱' } },
    },
  },

  // ------------------------------------------------------------------ PERİ
  {
    id: 'fairy',
    name: 'Peri',
    bio: 'Ay Çiçeği Vadisi’nin perisi Lavinya. Kanatlarından biri bir baykuş pençesiyle yırtıldı; artık uçamadığı için yolculuğu trenle yapıyor ve yırtığı dikecek örümcek terzisi Madam Ağ’ı arıyor.',
    mood: 'sad',
    greetings: ['Kaptan! Kanadım bugün biraz daha iyi, bak, kıpırdıyor.', 'Seni görünce içim ışıldıyor, gerçekten.', 'Yine mi sen? İyi ki sensin.'],
    refuse: ['Şimdi olmaz, kanadımı dinlendiriyorum.', 'Biraz yalnız kalayım, lütfen.', 'Sonra konuşalım mı?'],
    nodes: {
      start: {
        say: 'Bir peri trende, tuhaf değil mi? Normalde bu yolu kanatlarımla iki saatte uçardım.',
        face: 'sad',
        options: [
          { text: 'Kanadına ne oldu?', to: 'wing' },
          { text: 'Tren de fena sayılmaz, hem çay da var.', to: 'tea', effect: { happy: 0.1 } },
          { text: 'Bahçeden geçiyoruz, çiçeklerin kokusu geliyor!', to: 'garden', if: { biome: ['garden', 'forest'] } },
          { text: 'Periler masallarda olur, sen de kimsin?', to: 'doubt', effect: { happy: -0.15, cooldown: 70 } },
        ],
      },
      doubt: { say: 'Masallar da birinin gerçeğinden doğar. Ama tamam, beni görmemeyi seçebilirsin.', face: 'angry', end: true },
      tea: {
        say: 'Çay mı? Biz yaban gülü suyunu yüksükle içeriz. Sizin bardaklarınız bana küvet gibi gelir.',
        face: 'happy',
        options: [
          { text: 'O zaman sana bir yüksük bulayım.', to: 'thimble', effect: { happy: 0.15 } },
          { text: 'Neden uçmuyorsun peki?', to: 'wing' },
        ],
      },
      thimble: { say: 'Ne incesin! Gerçi bir yüksük çayla üç gün uyanık kalırım, dikkat etmek lazım.', face: 'happy', end: true, effect: { resume: 'wing' } },
      wing: {
        say: 'Bir baykuş beni gece güvesi sandı. Kurtuldum ama kanadımın zarı yırtıldı. Artık rüzgâr içinden kaçıp gidiyor.',
        face: 'sad',
        options: [
          { text: 'Geçmiş olsun. Tamir edebilecek biri yok mu?', to: 'tailor' },
          { text: 'Belki bantla yapıştırabiliriz?', to: 'tape', effect: { happy: -0.05 } },
        ],
      },
      tape: { say: 'Bant mı? Kanadım yapışır, sonra ömür boyu yapışık kalırım. Teklifin için yine de sağ ol.', face: 'surprised', end: true, effect: { resume: 'wing' } },
      tailor: {
        say: 'Madam Ağ diye bir örümcek terzi var. Ay ışığından iplik eğirir. Ama hangi durakta oturduğunu kimse bilmiyor.',
        face: 'neutral',
        options: [
          { text: 'Duraklarda yolculara sorarım, merak etme.', to: 'ask', effect: { happy: 0.2, flag: 'helping', note: 'Peri Lavinya, örümcek terzi Madam Ağ’ı arıyor', icon: '🧚', resume: 'later' } },
          { text: 'Örümcekten korkmuyor musun?', to: 'spider' },
        ],
      },
      spider: { say: 'Biraz korkuyorum, itiraf edeyim. Ama uçamamak, korkudan çok daha ağır geliyor.', face: 'scared', end: true, effect: { resume: 'later' } },
      ask: { say: 'Gerçekten mi? Ne kadar iyi bir kaptansın. Al, bu çiçek tozu sana bir gün işe yarar.', face: 'happy', end: true, effect: { prisms: 1 } },
      garden: {
        say: 'Ah, hanımeli! Annem hep hanımelinin içinde uyurdu. Kokusu beni çocukluğuma götürdü.',
        face: 'happy',
        options: [
          { text: 'Pencereyi açtım, doya doya kokla.', to: 'smell', if: { windowOpen: true } },
          { text: 'Annen hâlâ vadide mi?', to: 'mother' },
        ],
      },
      smell: { say: 'İşte bu! Kanadım bile ürperdi. Belki iyileşmenin ilk adımı güzel bir koku almaktır.', face: 'happy', end: true, effect: { happy: 0.2, note: 'Peri, açık pencereden hanımeli kokladı', icon: '🌸' } },
      mother: { say: 'Evet, vadide beni bekliyor. Kanadımı diktirmeden dönersem çok üzülür, o yüzden acele etmiyorum.', face: 'sad', end: true, effect: { resume: 'wing' } },
      later: {
        say: 'Kaptan! Bir yolcu Madam Ağ’ın Çiy Durağı’nda yaşadığını söyledi. Orada inmeli miyim, yoksa korkuyor muyum?',
        face: 'surprised',
        options: [
          { text: 'İn. Korksan da git, kanadın ona değer.', to: 'endBrave', effect: { happy: 0.2 } },
          { text: 'İstersen seninle kapıya kadar gelirim.', to: 'endTogether', effect: { happy: 0.25 } },
        ],
      },
      endBrave: { say: 'Haklısın. Korku kanat değil, beni yere bağlamamalı. Uçabildiğim ilk gün trenin üstünden geçeceğim!', face: 'happy', end: true, done: true, effect: { note: 'Peri Lavinya, Madam Ağ’a gitmeye karar verdi', icon: '🕸️' } },
      endTogether: { say: 'Bunu gerçekten yapar mısın? Şimdiden yarı yarıya iyileştim galiba. Teşekkürler, kaptan.', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'Peri Lavinya’ya durakta eşlik etme sözü verildi', icon: '🧚' } },
    },
  },

  // ------------------------------------------------------------------ IŞIK BOYNUZLU GEYİK
  {
    id: 'lightDeer',
    name: 'Işık Boynuzlu Geyik',
    bio: 'Boynuzları geceleri yanan ve kaybolanlara yol gösteren kadim geyik Nurşen. Son zamanlarda ışığı zayıfladı; ışığını tazelemek için kuzey ışıklarının doğduğu yere, buzullara gidiyor.',
    mood: 'neutral',
    greetings: ['Işığım bugün biraz daha parlak, fark ettin mi?', 'Selam, yolcuların yol göstericisi.', 'Karanlık vagonlarda bana ihtiyacın olursa seslen.'],
    refuse: ['Gözlerimi dinlendiriyorum, kaptan.', 'Biraz sonra, ışığım toplanıyor.', 'Şimdi değil.'],
    nodes: {
      start: {
        say: 'Boynuzlarıma bakıyorsun. Herkes bakar. Merak etme, yakmazlar; sadece yol gösterirler.',
        face: 'neutral',
        options: [
          { text: 'Neden ışıkları sönük görünüyor?', to: 'fading' },
          { text: 'Kime yol gösterdin bugüne kadar?', to: 'guided' },
          { text: 'Dışarısı buz gibi, kuzeye yaklaştık!', to: 'north', if: { biome: 'ice' } },
          { text: 'Vagonda bu kadar yer kaplamasan iyi olurdu.', to: 'rude', effect: { happy: -0.15, cooldown: 70 } },
        ],
      },
      rude: { say: 'Haklısın, boynuzlarım biraz geniş. Kenara çekilirim ama bunu daha nazik söyleyebilirdin.', face: 'sad', end: true },
      guided: {
        say: 'Kaybolan çocuklara, yolunu şaşırmış avcılara, bir keresinde de sisli bir gecede bütün bir kervana.',
        face: 'happy',
        options: [
          { text: 'Avcılara mı? Seni avlamaya çalışmadılar mı?', to: 'hunter' },
          { text: 'En çok hangisi aklında kaldı?', to: 'child' },
        ],
      },
      hunter: { say: 'Biri çalıştı. Ona da yolu gösterdim. Ertesi yıl tüfeğini kırıp ormana bir fidan dikti.', face: 'happy', end: true, effect: { happy: 0.1, resume: 'fading' } },
      child: { say: 'Defne adında bir kız. Bana elma uzatmıştı, ben de onu evine götürdüm. Şimdi büyümüştür.', face: 'happy', end: true, effect: { happy: 0.1, resume: 'fading' } },
      fading: {
        say: 'Işığım her gece biraz azalıyor. Yaşlılık mı, yorgunluk mu bilmiyorum. Kuzey ışıklarına dokunursam tazelenirmiş.',
        face: 'sad',
        options: [
          { text: 'Seni o kadar uzağa götürebiliriz.', to: 'promise', effect: { happy: 0.2, flag: 'north', note: 'Işık Boynuzlu Geyik, kuzey ışıklarına ulaşmak istiyor', icon: '🦌', resume: 'later' } },
          { text: 'Ya ışığın tamamen sönerse ne olur?', to: 'fear' },
        ],
      },
      fear: { say: 'O zaman sıradan bir geyik olurum. Belki fena olmaz… ama kaybolanlar beni bekliyor.', face: 'sad', end: true, effect: { resume: 'fading' } },
      promise: { say: 'Bu tren kuzeye de gidiyor mu? Ne güzel. O zaman yolculuğun sonuna kadar buradayım.', face: 'happy', end: true },
      north: {
        say: 'Soğuk burnuma geldi. Gökyüzünde yeşil bir kıpırtı var… Pencereyi açabilir misin?',
        face: 'surprised',
        options: [
          { text: 'Açık, başını uzat da ışığa dokun.', to: 'aurora', if: { windowOpen: true } },
          { text: 'Kapalı, ama hemen açarım.', to: 'wait', if: { windowOpen: false } },
        ],
      },
      aurora: { say: 'Hissediyorum! Boynuzlarım ısınıyor. Al, bu ışık kıvılcımı karanlık bir vagonda işine yarar.', face: 'happy', end: true, effect: { happy: 0.25, prisms: 2, flag: 'aurora', note: 'Işık Boynuzlu Geyik açık pencereden kuzey ışığına dokundu', icon: '✨' } },
      wait: { say: 'Acele etme, ışık kaçmaz. Ama ben çok heyecanlandım, onu söyleyeyim.', face: 'happy', end: true, effect: { resume: 'fading' } },
      later: {
        say: 'Kaptan, bir yolcu gece vagonda kayboldu, ben de ona yolu gösterdim. Işığım azalmış ama hâlâ işe yarıyor.',
        face: 'happy',
        options: [
          { text: 'Belki ışığın bitmiyordur, sadece doğru yeri arıyordur.', to: 'endWise', effect: { happy: 0.2 } },
          { text: 'Kuzeye vardığımızda seni ilk ben uyandıracağım.', to: 'endPromise', effect: { happy: 0.2 } },
        ],
      },
      endWise: { say: 'Doğru yer… belki de bu trendir. Kaybolanlar burada da var. Belki burada kalmalıyım.', face: 'happy', end: true, done: true, effect: { note: 'Işık Boynuzlu Geyik trende yol gösterici olmaya karar verdi', icon: '🦌' } },
      endPromise: { say: 'Sözün boynuzumdaki en parlak ışık oldu. Teşekkür ederim, kaptan.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Işık Boynuzlu Geyik’e kuzeyde uyandırma sözü verildi', icon: '🌌' } },
    },
  },

  // ------------------------------------------------------------------ BAHÇE CÜCESİ
  {
    id: 'gnome',
    name: 'Bahçe Cücesi',
    bio: 'Gülsüm Hanım’ın bahçesini otuz yıl bekleyen taş cüce Fikret. Gülsüm Hanım ölünce yeni ev sahipleri onu çöpe attı; Fikret de hayatında ilk kez yürüyüp dünyayı görmeye karar verdi.',
    mood: 'neutral',
    greetings: ['Hah, kaptan! Bugün tek bir salyangoz bile görmedim, ne rahat.', 'Otuz yıl kıpırdamadım, şimdi bu sallantı bana iyi geliyor.', 'Sakalım hâlâ çiy kokuyor, fark ettin mi?'],
    refuse: ['Şşt, biraz poz veriyorum.', 'Taş gibi durmak bazen iyidir.', 'Sonra, sonra.'],
    nodes: {
      start: {
        say: 'Otuz yıl aynı gül fidanının dibinde durdum. Şimdi bak, trendeyim! Kim inanırdı?',
        face: 'happy',
        options: [
          { text: 'Otuz yıl mı? Neden ayrıldın oradan?', to: 'left' },
          { text: 'O bahçede neler gördün?', to: 'saw' },
          { text: 'Dışarısı bahçe dolu, tanıdık bir yer var mı?', to: 'familiar', if: { biome: 'garden' } },
          { text: 'Sen bir süs eşyası değil misin?', to: 'rude', effect: { happy: -0.2, cooldown: 90 } },
        ],
      },
      rude: { say: 'Yeni ev sahipleri de öyle demişti. Sonra beni çöpe attılar. Senden beklemezdim.', face: 'angry', end: true },
      saw: {
        say: 'Her şeyi! Gülsüm Hanım’ın torunlarının ilk adımlarını, kedinin yaptığı her yaramazlığı, bir de saklanan bir mektubu.',
        face: 'happy',
        options: [
          { text: 'Saklanan bir mektup mu? Anlat!', to: 'letter' },
          { text: 'Gülsüm Hanım kimdi?', to: 'left' },
        ],
      },
      letter: {
        say: 'Gülsüm Hanım gençken bir mektup yazdı, hiç göndermedi. Benim ayaklarımın altına gömdü. Hâlâ orada.',
        face: 'neutral',
        options: [
          { text: 'Kime yazmıştı acaba?', to: 'whom' },
          { text: 'Bunu kimseye söylememelisin.', to: 'secret', effect: { happy: 0.1, flag: 'secret' } },
        ],
      },
      whom: { say: 'Zarfın üstünde “Rıfat’a” yazıyordu. Belki bir gün bulur, okurum diye gizlice yanımda getirdim.', face: 'surprised', end: true, effect: { flag: 'letter', resume: 'later', note: 'Bahçe Cücesi Fikret, Gülsüm Hanım’ın gönderilmemiş mektubunu taşıyor', icon: '✉️' } },
      secret: { say: 'Haklısın, sırlar toprakta güzel kalır. Ama bir tanesini sana söyledim bile, değil mi?', face: 'happy', end: true, effect: { resume: 'later' } },
      left: {
        say: 'Gülsüm Hanım bahçenin sahibiydi. Vefat edince yeni gelenler beni çöpe koydu. Ben de ilk kez yürüdüm.',
        face: 'sad',
        options: [
          { text: 'Çok üzücü. İyi ki yola çıkmışsın.', to: 'glad', effect: { happy: 0.2 } },
          { text: 'Taş bir cüce nasıl yürür ki?', to: 'walk' },
        ],
      },
      glad: { say: 'Bunu duymak güzel. Gülsüm Hanım da derdi ki, “Fikret, bir gün sen de gezmelisin.”', face: 'happy', end: true, effect: { resume: 'later' } },
      walk: { say: 'Çok yavaş, kaptan. İstasyona varmam üç gün sürdü. Ama yolda bir kaplumbağayla dost oldum.', face: 'happy', end: true, effect: { happy: 0.1, resume: 'later' } },
      familiar: {
        say: 'Şu gül fidanları! Gülsüm Hanım’ın bahçesindekilerin aynısı. Pencere açık mı? Bir yaprak koparmak isterim.',
        face: 'surprised',
        options: [
          { text: 'Açık, uzan ama dikkat et.', to: 'leaf', if: { windowOpen: true } },
          { text: 'Kapalı, ama hatıran sende kalsın.', to: 'memory', if: { windowOpen: false } },
        ],
      },
      leaf: { say: 'Aldım! Kokusu tıpkı onunki gibi. Teşekkürler kaptan, sana da bir çakıl taşı, uğurludur.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Bahçe Cücesi pencereden bir gül yaprağı kopardı', icon: '🌹' } },
      memory: { say: 'Haklısın. Bazı şeyleri koparmamak, bakıp geçmek daha iyidir.', face: 'neutral', end: true, effect: { resume: 'later' } },
      later: {
        say: 'Kaptan, karar veremiyorum. Mektubu açıp okumalı mıyım, yoksa Rıfat’ı bulmaya mı çalışmalıyım?',
        face: 'neutral',
        options: [
          { text: 'Açma. Mektup Rıfat’ındır, onu bulmaya çalış.', to: 'endSeek', effect: { happy: 0.15 } },
          { text: 'Belki Gülsüm Hanım bunu sana bırakmıştır. Oku.', to: 'endRead', effect: { happy: 0.1 } },
        ],
      },
      endSeek: { say: 'Haklısın. Otuz yıl bekledim, biraz daha beklerim. Rüya Treni’nde kim bilir, belki Rıfat da yolculuk ediyordur.', face: 'happy', end: true, done: true, effect: { note: 'Fikret, mektubu sahibi Rıfat’a ulaştırmaya karar verdi', icon: '✉️' } },
      endRead: { say: '“Sevgili Rıfat, bahçemde senin için bir gül diktim…” Ah, o gül fidanı onun içinmiş. Teşekkürler kaptan.', face: 'sad', end: true, done: true, effect: { prisms: 1, note: 'Fikret, Gülsüm Hanım’ın gülünün sırrını öğrendi', icon: '🌹' } },
    },
  },

  // ------------------------------------------------------------------ UĞUR BÖCEĞİ
  {
    id: 'ladybug',
    name: 'Uğur Böceği',
    bio: 'Sırtında yedi nokta taşıyan Nokta Hanım. Her noktası birine verilmiş bir uğur; yedinci noktası sararmaya başladı, o uğuru verdiği çocuğun başı dertte sanıyor ve onu bulmaya gidiyor.',
    mood: 'happy',
    greetings: ['Selam kaptan! Bugün şanslı günündesin, ben söylüyorum.', 'Elini uzatma, üstüne konarsam şans getiririm ama gıdıklanırsın!', 'Noktalarım bugün parlak, iyi bir işaret.'],
    refuse: ['Kanatlarımı kuruluyorum, biraz sonra.', 'Şimdi uğurlarımı sayıyorum, sayı karışır.', 'Hmm, sonra.'],
    nodes: {
      start: {
        say: 'Merhaba kaptan! Sırtımdaki noktaları saydın mı? Yedi tane. Her biri birine verdiğim bir uğur.',
        face: 'happy',
        options: [
          { text: 'Kimlere uğur verdin?', to: 'whom' },
          { text: 'Yedinci nokta neden soluk görünüyor?', to: 'pale' },
          { text: 'Dışarısı çiçek dolu, sana göre bir yer!', to: 'flowers', if: { biome: ['garden', 'forest'] } },
          { text: 'Böcek mi? Vagonda böcek istemem.', to: 'rude', effect: { happy: -0.2, cooldown: 80 } },
        ],
      },
      rude: { say: 'Ben sıradan bir böcek değilim, uğur böceğiyim! Ama peki, sana uğur yok bugün.', face: 'angry', end: true },
      whom: {
        say: 'Bir çiftçiye yağmur, bir gelin kıza güzel hava, bir balıkçıya bereket… Yedinciyi de minik Ali’ye verdim.',
        face: 'happy',
        options: [
          { text: 'Ali kim?', to: 'ali' },
          { text: 'Bana da bir uğur verir misin?', to: 'me' },
        ],
      },
      me: { say: 'Uğurum az kaldı ama sana minicik bir tane veririm. Al bakalım, cebine koy.', face: 'happy', end: true, effect: { prisms: 1, happy: 0.1, resume: 'pale' } },
      ali: { say: 'Bahçede beni avucuna alıp “Uç uç böceğim” diye şarkı söyleyen çocuk. En güzel şarkıydı o.', face: 'happy', end: true, effect: { resume: 'pale' } },
      pale: {
        say: 'Yedinci noktam soluyor. Bu, Ali’nin uğuru tükeniyor demek. Başına bir şey mi geldi, bilmiyorum.',
        face: 'sad',
        options: [
          { text: 'Onu bulmana yardım ederim.', to: 'help', effect: { happy: 0.2, flag: 'helping', note: 'Uğur Böceği, uğurunu verdiği çocuğu arıyor', icon: '🐞', resume: 'later' } },
          { text: 'Belki sadece büyümüştür, uğura ihtiyacı kalmamıştır.', to: 'grown' },
        ],
      },
      grown: { say: 'Büyümek… Hiç düşünmemiştim. Belki de öyledir. Ama yine de emin olmak isterim.', face: 'surprised', end: true, effect: { resume: 'later' } },
      help: { say: 'Gerçekten mi? Sen iyi bir insansın, kaptan. Noktalarım biraz parladı, bak!', face: 'happy', end: true },
      flowers: {
        say: 'Papatyalar! Kanatlarım kıpır kıpır. Pencere açık mı? Bir tura çıkıp hemen dönerim.',
        face: 'surprised',
        options: [
          { text: 'Açık. Git ama treni kaçırma.', to: 'fly', if: { windowOpen: true } },
          { text: 'Kapalı, dışarısı tehlikeli olabilir.', to: 'stay', if: { windowOpen: false } },
        ],
      },
      fly: { say: 'Döndüm! Bir arıyla tanıştım, sana selam söyledi. Bu da ondan bir damla bal kristali.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Uğur Böceği açık pencereden kısa bir çiçek turu attı', icon: '🌼' } },
      stay: { say: 'Haklısın, bir de trenden düşersem kim beni bulur? Camdan bakmak da güzel.', face: 'neutral', end: true, effect: { resume: 'pale' } },
      later: {
        say: 'Kaptan, haberi aldım! Ali artık on yaşında, sınavı varmış ve çok korkuyormuş. Uğurum işe yarar mı?',
        face: 'surprised',
        options: [
          { text: 'Uğur değil, ona cesaret ver.', to: 'endCourage', effect: { happy: 0.15 } },
          { text: 'Son noktanı ona ver, sana yenisi çıkar.', to: 'endGive', effect: { happy: 0.2 } },
        ],
      },
      endCourage: { say: 'Cesaret… Bunu yazıp penceresine bırakacağım: “Uğur sende zaten var.” Teşekkürler kaptan!', face: 'happy', end: true, done: true, effect: { note: 'Uğur Böceği, Ali’ye cesaret mektubu bırakacak', icon: '🐞' } },
      endGive: { say: 'Haklısın, uğur paylaştıkça çoğalır. Sırtımda yeni bir nokta beliriyor bile, gördün mü?', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'Uğur Böceği son uğurunu Ali’ye verdi', icon: '🍀' } },
    },
  },

  // ------------------------------------------------------------------ ÇİÇEK KORUYUCUSU
  {
    id: 'petalGuard',
    name: 'Çiçek Koruyucusu',
    bio: 'Gül Bahçesi’nin yemin etmiş bekçisi Şahin. Yıllardır bahçeye zarar veren gizemli “gece hırsızını” kovaladı; sonunda hırsızın aç bir tavşan yavrusu olduğunu öğrendi ve ne yapacağını bilemiyor.',
    mood: 'neutral',
    greetings: ['Kaptan, iyi nöbetler.', 'Bugün kimse çiçeklerime dokunmadı, ne güzel.', 'Kalkanım hazır, yolculuğumuz güvende.'],
    refuse: ['Nöbetteyim, sonra konuşalım.', 'Dikkatim dağılmasın.', 'Şimdi değil, kaptan.'],
    nodes: {
      start: {
        say: 'Kaptan, kalkanıma bakma. Ben savaşçı değilim, bekçiyim. Bir bahçeyi koruyorum, yani koruyordum.',
        face: 'neutral',
        options: [
          { text: 'Koruyordun mu? Ne oldu?', to: 'what' },
          { text: 'Bir bahçeyi neden korumak gerekir ki?', to: 'why' },
          { text: 'Bak, dışarıda gül bahçesi var!', to: 'roses', if: { biome: 'garden' } },
          { text: 'Çiçek için kalkan taşımak biraz komik değil mi?', to: 'rude', effect: { happy: -0.15, cooldown: 70 } },
        ],
      },
      rude: { say: 'Komik bulabilirsin. Ama bir gül kökünü korumak, bir kale kapısını korumak kadar ciddidir.', face: 'angry', end: true },
      why: {
        say: 'O bahçedeki güller, kraliçenin ilk gülünün torunları. Bir tanesi bile ölse, bir hikâye silinir.',
        face: 'neutral',
        options: [
          { text: 'Bu çok anlamlı bir görev.', to: 'what', effect: { happy: 0.15 } },
          { text: 'Kraliçenin gülü mü? Anlat.', to: 'queen' },
        ],
      },
      queen: { say: 'Kraliçe Nergis, ilk gülünü bir askere vermiş, savaştan dönsün diye. Asker döndü. Gül hâlâ yaşıyor.', face: 'happy', end: true, effect: { happy: 0.1, resume: 'what' } },
      what: {
        say: 'Her gece bir gül kökü kemiriliyordu. Sonunda hırsızı yakaladım: bir tavşan yavrusu. Aç ve yapayalnız.',
        face: 'sad',
        options: [
          { text: 'Ona ne yaptın?', to: 'did' },
          { text: 'Hırsız hırsızdır, bahçeden kovmalısın.', to: 'harsh', effect: { happy: -0.1 } },
        ],
      },
      harsh: { say: 'Yönetmeliğimde de öyle yazıyor. Ama gözlerine bakınca kovamadım. Sen olsan yapabilir miydin?', face: 'sad', end: true, effect: { resume: 'later' } },
      did: {
        say: 'Hiçbir şey. Onu bahçede bıraktım, kendime de karar vermek için zaman verdim. Bu yolculuk o zaman.',
        face: 'neutral',
        options: [
          { text: 'Onu besleyip bahçeye bekçi yapabilirsin.', to: 'idea', effect: { happy: 0.2, flag: 'idea', note: 'Çiçek Koruyucusu Şahin, tavşan yavrusunu ne yapacağını düşünüyor', icon: '🐇', resume: 'later' } },
          { text: 'Zor bir karar, acele etme.', to: 'patience', effect: { happy: 0.1, resume: 'later' } },
        ],
      },
      idea: { say: 'Bir tavşan bekçi mi? Ha! Gülünç ama… belki de değil. Bunu düşüneceğim, kaptan.', face: 'surprised', end: true },
      patience: { say: 'Haklısın. Güller sabırla açar. Ben de kararımı sabırla vereceğim.', face: 'neutral', end: true },
      roses: {
        say: 'Kırmızı güller! Benim bahçemdekilerin akrabaları. Pencereyi aç, onlara selam vermeliyim.',
        face: 'surprised',
        options: [
          { text: 'Açık zaten, selamını ver.', to: 'salute', if: { windowOpen: true } },
          { text: 'Kapalı, camdan selam ver.', to: 'glass', if: { windowOpen: false } },
        ],
      },
      salute: { say: 'Selam size, kardeşlerim! Bak kaptan, rüzgârda bize doğru eğildiler. Bu iyi bir işaret.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Çiçek Koruyucusu yol kenarındaki gülleri selamladı', icon: '🌹' } },
      glass: { say: 'Cam arkasından selam yine de selamdır. Güller anlar.', face: 'neutral', end: true, effect: { resume: 'what' } },
      later: {
        say: 'Kaptan, kararımı verdim sanırım. Ama son kez danışayım: tavşanı ne yapmalıyım?',
        face: 'neutral',
        options: [
          { text: 'Onu yanına al, bahçenin ikinci bekçisi olsun.', to: 'endKeep', effect: { happy: 0.2 } },
          { text: 'Ona bahçenin dışında kendi tarlasını aç.', to: 'endField', effect: { happy: 0.15 } },
        ],
      },
      endKeep: { say: 'Öyle yapacağım. Ona minik bir kalkan da yaptıracağım. Gülleri artık birlikte koruyacağız.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Şahin, tavşan yavrusunu bahçe bekçisi yapacak', icon: '🐇' } },
      endField: { say: 'Bahçenin yanına bir havuç tarlası. Herkes doyar, güller de rahat eder. Ne güzel fikir!', face: 'happy', end: true, done: true, effect: { note: 'Şahin, tavşan için ayrı bir havuç tarlası açacak', icon: '🥕' } },
    },
  },

  // ------------------------------------------------------------------ BUZ KÂŞİFİ
  {
    id: 'iceExplorer',
    name: 'Buz Kâşifi',
    bio: 'Kutup araştırmacısı Dr. Aylin Karataş. Yirmi yıl önce buzulda kaybolan ağabeyi Murat’ın son mesajını çözmeye çalışıyor; mesajdaki koordinatlar haritada olmayan bir yeri gösteriyor.',
    mood: 'neutral',
    greetings: ['Kaptan, termometreniz kaç derece gösteriyor? Alışkanlık işte.', 'Merhaba. Bugün notlarımı yine baştan okudum.', 'Selam. Vagonunuz bir buz istasyonundan sıcak, onu söyleyeyim.'],
    refuse: ['Hesap yapıyorum, kusura bakmayın.', 'Biraz sonra, lütfen.', 'Şu an harita üzerindeyim.'],
    nodes: {
      start: {
        say: 'İyi günler, kaptan. Bu tren beni kuzeye götürecek mi? Haritamda olmayan bir yere gitmem gerek.',
        face: 'neutral',
        options: [
          { text: 'Haritada olmayan bir yer mi? Nasıl yani?', to: 'place' },
          { text: 'Kuzeyde ne arıyorsunuz?', to: 'brother' },
          { text: 'Dışarısı buzul, tam aradığınız yer olabilir!', to: 'ice', if: { biome: 'ice' } },
          { text: 'Bu tren haritayla değil rüyayla gidiyor, boş verin.', to: 'rude', effect: { happy: -0.1, cooldown: 60 } },
        ],
      },
      rude: { say: 'Bilim insanına “boş ver” demek, kâşife “oturduğun yerde kal” demek gibidir. Neyse, teşekkürler.', face: 'angry', end: true },
      place: {
        say: 'Ağabeyim Murat’ın son telsiz mesajında bir koordinat vardı. O noktada sadece okyanus olması gerekiyor. Ama yok.',
        face: 'neutral',
        options: [
          { text: 'Ağabeyiniz ne oldu?', to: 'brother' },
          { text: 'Belki koordinat yanlış yazılmıştır.', to: 'wrong' },
        ],
      },
      wrong: { say: 'Yirmi yıl bunu düşündüm. Ama Murat hiçbir rakamı yanlış yazmazdı. Sizi tanımıyor, haklısınız.', face: 'sad', end: true, effect: { resume: 'brother' } },
      brother: {
        say: 'Yirmi yıl önce buzulda kayboldu. Son mesajı: “Aylin, ışığı buldum. Rüyada olduğunu sanma.”',
        face: 'sad',
        options: [
          { text: 'Belki bu trende onun izini bulursunuz.', to: 'hope', effect: { happy: 0.2, flag: 'hope', note: 'Dr. Aylin, ağabeyinin son mesajındaki ışığı arıyor', icon: '🧭', resume: 'later' } },
          { text: 'Yirmi yıl çok uzun. Artık vazgeçmeniz gerekmez mi?', to: 'giveUp', effect: { happy: -0.1 } },
        ],
      },
      giveUp: { say: 'Herkes bunu söylüyor. Ama ben bilim insanıyım. Kanıt görmeden hiçbir şeye karar vermem.', face: 'angry', end: true, effect: { resume: 'brother', cooldown: 60 } },
      hope: { say: 'Ben de öyle düşünüyorum. Rüya Treni… ironik değil mi? “Rüyada olduğunu sanma” demişti.', face: 'surprised', end: true },
      ice: {
        say: 'Bu yer… fotoğraflardaki yere benziyor. Pencereyi açın lütfen, hava ölçümü almam gerekiyor.',
        face: 'surprised',
        options: [
          { text: 'Açık, buyurun ölçün.', to: 'measure', if: { windowOpen: true } },
          { text: 'Kapalı, ama hemen açarım.', to: 'later2', if: { windowOpen: false } },
        ],
      },
      measure: { say: 'Eksi kırk iki ve havada ışık parçacıkları var! Murat’ın mesajındaki gibi. Bu kristali alın, teşekkürüm olsun.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 2, flag: 'measured', note: 'Dr. Aylin buzulda ışık parçacıkları ölçtü', icon: '❄️' } },
      later2: { say: 'Pencere açılınca bana seslenin. Bu fırsatı kaçıramam.', face: 'neutral', end: true, effect: { resume: 'brother' } },
      later: {
        say: 'Kaptan, gece rüyamda Murat’ı gördüm. Bir buz mağarasındaydı, bana gülümsüyordu. Bu bir veri mi, bir dilek mi?',
        face: 'sad',
        options: [
          { text: 'Belki ikisi birden. Aramaya devam edin.', to: 'endSearch', effect: { happy: 0.2 } },
          { text: 'Belki size huzur bulduğunu söylüyordur.', to: 'endPeace', effect: { happy: 0.15 } },
        ],
      },
      endSearch: { say: 'Haklısınız. Bir bilim insanı hem veriyi hem dileği not alır. Defterime iki satır daha ekliyorum.', face: 'happy', end: true, done: true, effect: { note: 'Dr. Aylin, ağabeyini aramayı sürdürecek', icon: '📓' } },
      endPeace: { say: 'Yirmi yıldır ilk kez bunu düşünüyorum. Belki artık onu aramak değil, hatırlamak zamanı.', face: 'sad', end: true, done: true, effect: { prisms: 1, note: 'Dr. Aylin, ağabeyinin anısıyla barıştı', icon: '🕯️' } },
    },
  },

  // ------------------------------------------------------------------ KARDAN ADAM
  {
    id: 'snowman',
    name: 'Kardan Adam',
    bio: 'Üç kardeşin bir kış sabahı yaptığı Kartopu Efendi. Bahar gelmeden önce yaz denizini görmek istiyor; erimeden oraya varmak için trende soğuk vagonları kolluyor.',
    mood: 'happy',
    greetings: ['Brrr, ne güzel bir serinlik! Kaptan, kaloriferi kısmışsınız, değil mi?', 'Burnum havuç, kokusunu almıyorum ama sizi tanıdım.', 'Bugün hiç erimedim, bu iyi haber.'],
    refuse: ['Şimdi konuşursam buharlaşırım, biraz sonra.', 'Biraz serinleyeyim.', 'Brrr… sonra.'],
    nodes: {
      start: {
        say: 'Merhaba kaptan! Benim adım Kartopu Efendi. Rica etsem kaloriferden biraz uzak bir koltuk bulabilir miyiz?',
        face: 'happy',
        options: [
          { text: 'Bir kardan adam trende ne arıyor?', to: 'why' },
          { text: 'Seni kim yaptı?', to: 'made' },
          { text: 'Dışarısı kar dolu, ne mutlu sana!', to: 'snow', if: { biome: 'ice' } },
          { text: 'Erirsen vagonu su basar, dikkat et.', to: 'rude', effect: { happy: -0.1, cooldown: 60 } },
        ],
      },
      rude: { say: 'Biliyorum, herkes bana bir su birikintisi gözüyle bakıyor. Ama ben hâlâ buradayım.', face: 'sad', end: true },
      made: {
        say: 'Üç kardeş: Elif, Deniz ve küçük Kaan. Kaan bana düğmelerini verdi, montunun eksik kaldığını annesi fark etmedi bile.',
        face: 'happy',
        options: [
          { text: 'Ha ha, Kaan bir kahraman!', to: 'hero', effect: { happy: 0.1 } },
          { text: 'Onları özlüyor musun?', to: 'miss' },
        ],
      },
      hero: { say: 'Öyle. Onlara bir gün denizi gördüğümü anlatmak istiyorum. Bu yüzden buradayım.', face: 'happy', end: true, effect: { resume: 'why' } },
      miss: { say: 'Her gün. Ama kardan adamlar kalıcı değildir, bunu bilerek doğarız. O yüzden acele ediyorum.', face: 'sad', end: true, effect: { resume: 'why' } },
      why: {
        say: 'Denizi görmek istiyorum. Kardeşler yazın deniz kenarına gidiyor, hep oradan bahsediyorlar. Ama yaz bana göre değil.',
        face: 'neutral',
        options: [
          { text: 'Seni soğuk vagonda tutarız, belki yetişirsin.', to: 'promise', effect: { happy: 0.2, flag: 'promise', note: 'Kartopu Efendi erimeden denizi görmek istiyor', icon: '⛄', resume: 'later' } },
          { text: 'Erimekten korkmuyor musun?', to: 'fear' },
        ],
      },
      fear: { say: 'Korkuyorum. Ama erimek, bir sonraki kış yağan kar olmak demek. Belki tekrar dönerim.', face: 'sad', end: true, effect: { resume: 'later' } },
      promise: { say: 'Ah, kaptan! Bu en güzel hediye. Havuç burnum bile pembeleşti sanırım.', face: 'happy', end: true },
      snow: {
        say: 'Kar! Pencere açık mı? Biraz kar alırsam hem serinlerim hem de göbeğimi yamalarım.',
        face: 'surprised',
        options: [
          { text: 'Açık, kollarını uzat.', to: 'patch', if: { windowOpen: true } },
          { text: 'Kapalı, ama sana bir kova kar getiririm.', to: 'bucket', if: { windowOpen: false }, effect: { happy: 0.1 } },
        ],
      },
      patch: { say: 'Oh be! Göbeğim tamir oldu. Al, bu donmuş damla senin. Kristal gibi parlıyor.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Kartopu Efendi açık pencereden kar alıp kendini yamadı', icon: '❄️' } },
      bucket: { say: 'Ne kadar ince düşüncelisiniz! Kova kardan ben de bir minik kardan adam yaparım belki.', face: 'happy', end: true, effect: { resume: 'why' } },
      later: {
        say: 'Kaptan, biri bana denizin çok sıcak olduğunu söyledi. Oraya varınca eriyeceğim. Yine de gitmeli miyim?',
        face: 'sad',
        options: [
          { text: 'Git. Bir anlık bakış bile ömre bedel.', to: 'endGo', effect: { happy: 0.2 } },
          { text: 'Belki kışın deniz kenarına gidersin, o zaman erimezsin.', to: 'endWinter', effect: { happy: 0.2 } },
        ],
      },
      endGo: { say: 'Haklısın. Denizi gördüğüm an, bütün kış bekleyişime değecek. Eriyip dalgalara karışırım.', face: 'happy', end: true, done: true, effect: { note: 'Kartopu Efendi denizi görmek için yola devam edecek', icon: '🌊' } },
      endWinter: { say: 'Kışın deniz! Hiç düşünmemiştim. Kardeşlere de söyleyeyim, belki gelecek yıl hep birlikte gideriz.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Kartopu Efendi kış denizini görmeye karar verdi', icon: '⛄' } },
    },
  },

  // ------------------------------------------------------------------ KUTUP TİLKİSİ
  {
    id: 'arcticFox',
    name: 'Kutup Tilkisi',
    bio: 'Beyaz kürklü ve hazırcevap Ayaz. Kuzeyin en usta tuzak açıcısıdır; ama bir avcının kapanına yakalanan annesini kurtaramadığı için kendini affedemiyor ve güneye kaçıyor.',
    mood: 'neutral',
    greetings: ['Kaptan! Bugün de kimsenin cebinden bir şey almadım, söz.', 'Kuyruğum bugün kabarık, keyfim yerinde.', 'Selam, beyaz kürkün en iyi dostu.'],
    refuse: ['Şşt, kulaklarım bir şey duydu.', 'Şimdi kuyruğumu yalıyorum.', 'Sonra kaptan, sonra.'],
    nodes: {
      start: {
        say: 'Gözlerin kürküme takıldı, biliyorum. Herkes ilk önce kürke, sonra cebine bakar. Endişelenme, hırsız değilim.',
        face: 'neutral',
        options: [
          { text: 'Neden kuzeyden ayrıldın?', to: 'left' },
          { text: 'Tilkiler hep kurnaz derler, doğru mu?', to: 'clever' },
          { text: 'Dışarısı buz, eve mi dönüyorsun?', to: 'ice', if: { biome: 'ice' } },
          { text: 'Tilkiye güven olmaz, gözüm üstünde.', to: 'rude', effect: { happy: -0.15, cooldown: 70 } },
        ],
      },
      rude: { say: 'Herkes böyle der. Belki de o yüzden yalnızım. Neyse, gözün üstümde olsun bakalım.', face: 'angry', end: true },
      clever: {
        say: 'Kurnaz değil, dikkatli. Kuzeyde yüz tuzak açtım, hiçbiri beni yakalayamadı. Ama bir tanesi annemi yakaladı.',
        face: 'sad',
        options: [
          { text: 'Çok üzüldüm. Ne oldu?', to: 'mother' },
          { text: 'O yüzden mi kaçıyorsun?', to: 'left' },
        ],
      },
      left: {
        say: 'Annem bir kapana yakalandı. Ben açmaya çalıştım ama yetişemedim. O günden beri kuzeyden kaçıyorum.',
        face: 'sad',
        options: [
          { text: 'Senin suçun değildi.', to: 'notFault', effect: { happy: 0.2 } },
          { text: 'Belki annen hâlâ yaşıyordur?', to: 'alive' },
        ],
      },
      mother: { say: 'Bir avcının kapanı. Açmaya çalıştım, pençelerim kanadı. Avcı geldi, kaçmak zorunda kaldım.', face: 'sad', end: true, effect: { resume: 'left' } },
      notFault: {
        say: 'Bunu herkes söylüyor ama kimse orada değildi. Sen olsaydın ne yapardın?',
        face: 'sad',
        options: [
          { text: 'Ben de kaçardım. Hayatta kalmak suç değil.', to: 'survive', effect: { happy: 0.2, flag: 'forgiven', note: 'Kutup Tilkisi Ayaz, annesini kurtaramadığı için kendini suçluyor', icon: '🦊', resume: 'later' } },
          { text: 'Bilmiyorum, belki ben de takılıp kalırdım.', to: 'honest', effect: { happy: 0.1, resume: 'later' } },
        ],
      },
      survive: { say: 'Hayatta kalmak suç değil… Bunu bir yere yazmalıyım. Teşekkürler kaptan.', face: 'surprised', end: true },
      honest: { say: 'Dürüstsün. Bunu takdir ediyorum. Herkes bana bir şey söylemek için yalan söylüyor.', face: 'neutral', end: true },
      alive: { say: 'Bir avcı onu götürdü. Yaşıyor olabilir mi? Bilmiyorum. Bilmemek daha mı kolay, onu da bilmiyorum.', face: 'surprised', end: true, effect: { resume: 'later' } },
      ice: {
        say: 'Buz! Kokusu tanıdık. Pencere açık mı? Rüzgârda annemin kokusu var mı diye bakmak istiyorum.',
        face: 'surprised',
        options: [
          { text: 'Açık, kokla.', to: 'smell', if: { windowOpen: true } },
          { text: 'Kapalı, ama hazır olunca açarım.', to: 'wait', if: { windowOpen: false } },
        ],
      },
      smell: { say: 'Bir koku var… çam reçinesi ve süt. Annemin kokusu! Yaşıyor olabilir. Bu kristali sana veriyorum.', face: 'happy', end: true, effect: { happy: 0.25, prisms: 2, flag: 'scent', note: 'Kutup Tilkisi pencereden annesinin kokusunu aldı', icon: '🦊' } },
      wait: { say: 'Hazır değilim galiba. Belki bir dahaki kuzey geçişinde.', face: 'sad', end: true, effect: { resume: 'left' } },
      later: {
        say: 'Kaptan, kaçmaktan yoruldum. Kuzeye dönüp annemi aramalı mıyım, yoksa güneyde yeni bir hayat mı kurmalıyım?',
        face: 'neutral',
        options: [
          { text: 'Dön. Bilmemek seni hep peşinden kovalar.', to: 'endReturn', effect: { happy: 0.2 } },
          { text: 'Güneyde kal ama anneni hiç unutma.', to: 'endStay', effect: { happy: 0.15 } },
        ],
      },
      endReturn: { say: 'Haklısın. Bir sonraki kuzey durağında ineceğim. Yüz tuzak açtım, bir tanesi daha zor olmaz.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Ayaz, annesini aramak için kuzeye dönecek', icon: '❄️' } },
      endStay: { say: 'Yeni bir hayat… Belki bir tilki yuvası, belki birkaç arkadaş. Annem de böyle isterdi.', face: 'happy', end: true, done: true, effect: { note: 'Ayaz, güneyde yeni bir hayat kurmaya karar verdi', icon: '🦊' } },
    },
  },
];
