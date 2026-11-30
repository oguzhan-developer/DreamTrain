// Biyom yolcu hikâyeleri (B): orman, bahçe ve buz. Biçim: ../DialogueEngine.js başlığı.
export default [
  // ------------------------------------------------------------------ ORMAN RUHU
  {
    id: 'forestSpirit',
    name: 'Orman Ruhu',
    bio: 'Bin yıllık bir meşenin ruhu; ağaç kesilip rayların kalası olunca gidecek yeri kalmadı. Yalnız, içinde filizlenmemiş bir tohum taşıyor ve onu toprağa kavuşturmak istiyor.',
    mood: 'neutral',
    greetings: ['Ateşböcekleri sana selam söylüyor.', 'Kökler seni hatırlıyor, küçük yolcu.', 'Sessizlik de bir konuşmadır; yine de sağ ol.'],
    refuse: ['Yaprak kıpırdamıyor…', 'Rüzgâr bile susuyor şimdi.', 'Biraz köklerime çekileyim.'],
    nodes: {
      start: {
        say: 'Altındaki kalaslardan birkaçı benim dallarımdı, küçük yolcu. Yine de beni taşıyorsun.',
        face: 'neutral',
        options: [
          { text: 'Senin dalların mıydı? Nasıl yani?', to: 'wood' },
          { text: 'Sen kimsin, böyle parlayan?', to: 'who' },
          { text: 'Orman! Burası senin evin mi?', to: 'forestHome', if: { biome: 'forest' } },
          { text: 'İyi yolculuklar, ruh efendi.', to: 'bow' },
        ],
      },
      bow: { say: 'Nazik bir söz bile bir yaprak açtırır. Dumanım sana yol olsun.', face: 'happy', options: [{ text: 'Rica ederim.', to: 'bowEnd', effect: { happy: 0.1 } }, { text: 'Görüşürüz.' }] },
      bowEnd: { say: 'Kökler bu sözü yer altından ormana taşıyacak.', face: 'happy', end: true },
      wood: {
        say: 'Meşeydim. Bin yıl ayakta durdum. Bir kış baltalar geldi, bana “yol olacaksın” dediler.',
        face: 'sad',
        options: [
          { text: 'Çok üzgünüm, bu çok haksızlık.', to: 'sorry', effect: { happy: 0.2 } },
          { text: 'Yol olmak da bir iş sayılır.', to: 'rude', effect: { happy: -0.15, cooldown: 80 } },
        ],
      },
      rude: { say: 'Bin yılı bir “iş” sanan biri, bir yaprağın değerini bilmez.', face: 'angry', end: true },
      sorry: {
        say: 'Üzülme. Yol olmak da bir yere varmaktır. Ama içimde hiç filizlenmeyen bir tohum kaldı.',
        face: 'happy',
        options: [
          { text: 'O tohumu birlikte toprağa verelim.', to: 'seed', effect: { flag: 'seedPromise', happy: 0.1, resume: 'later' } },
          { text: 'Halkalarını anlatsana, bin yıl nasıl geçmiş?', to: 'rings' },
        ],
      },
      seed: { say: 'Ormanın en eski toprağına. Yeter ki aklında tut; ateşböcekleri yolu gösterir.', face: 'happy', end: true },
      rings: {
        say: 'Bin on iki halkam vardı. Her halka bir yağmur, bir kar, bir tanıdık kuş demekti.',
        face: 'neutral',
        options: [
          { text: 'Hangi kuşu hatırlıyorsun?', to: 'bird' },
          { text: 'Güzel bir ömürmüş.', to: 'calm', effect: { happy: 0.05 } },
        ],
      },
      calm: { say: 'Öyleydi. Güzel ömürler, hatırlanınca ikinci kez yaşanır.', face: 'happy', end: true },
      bird: {
        say: 'Alaca bir guguk. Her bahar aynı dalda öterdi. Baltalar gelince son kez öttü ve uçtu.',
        face: 'sad',
        options: [
          { text: 'Belki hâlâ ormandadır, seni arıyordur.', to: 'birdHope', effect: { happy: 0.15 } },
          { text: 'Kuşlar çabuk unutur.', to: 'birdRude', effect: { happy: -0.1 } },
        ],
      },
      birdHope: {
        say: 'Belki… Al bu ateşböceğini, yolda ışık versin. Ben ağaç olarak hiç hediye vermemiştim.',
        face: 'happy',
        end: true,
        effect: { prisms: 1, note: 'Orman Ruhu bir ateşböceği armağan etti; alaca gugukları arıyor', icon: '✨' },
      },
      birdRude: { say: 'Unutmuyorlar. Yalnızca sen hiç beklemeyi bilmiyorsun.', face: 'sad', end: true },
      who: {
        say: 'Ormanın hatırasıyım. Bir ağaç kesilince ruhu gidecek yer bulamazsa, ben olurum.',
        face: 'neutral',
        options: [
          { text: 'Yalnız mısın?', to: 'lonely' },
          { text: 'Seni neden herkes göremiyor?', to: 'unseen' },
        ],
      },
      unseen: { say: 'İnsanlar yüzlerini hep ileri tutar. Ben ise yukarıdan, yapraktan bakarım.', face: 'neutral', end: true },
      lonely: {
        say: 'Yüz ağaç var etrafımda ama kimse konuşmuyor. Sen konuştun, ışığım biraz daha yandı.',
        face: 'sad',
        options: [
          { text: 'Her geçişimde sana uğrarım.', to: 'lonelyYes', effect: { flag: 'visit', happy: 0.2, resume: 'later' } },
          { text: 'Ağaçlar bir şey demez ki.', to: 'lonelyNo', effect: { happy: -0.05 } },
        ],
      },
      lonelyYes: { say: 'Kökler bu sözü ezberledi. Bir ruha “yine gel” demek, ona bir dal armağan etmektir.', face: 'happy', end: true },
      lonelyNo: { say: 'Dinlemeyen kulak, sessizliği boşluk sanır.', face: 'sad', end: true },
      forestHome: {
        say: 'Evet! Burada kökler hâlâ birbiriyle konuşur. Duyuyor musun yer altındaki mırıltıyı?',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açayım, birlikte dinleyelim.', to: 'listen', if: { windowOpen: true }, effect: { happy: 0.15 } },
          { text: 'Pencere kapalı, ama yaprak kokusu geliyor sanki.', to: 'listenShut', if: { windowOpen: false } },
          { text: 'Duyamıyorum.', to: 'listenNo' },
        ],
      },
      listen: {
        say: 'İşte! Genç fidanlar “günaydın” diyor. Ben de bin yıl önce böyle mırıldanırdım.',
        face: 'happy',
        end: true,
        effect: { prisms: 1, note: 'Orman Ruhu, köklerin mırıltısını birlikte dinledi', icon: '🌲' },
      },
      listenShut: { say: 'Cam bile ormanı tutamaz. Koku içeri sızar, ruh gibi.', face: 'happy', end: true },
      listenNo: { say: 'Önemli değil. Bir gün durup yere kulak verirsin.', face: 'neutral', end: true },
      later: {
        say: 'Seninle konuştuktan sonra tohum kıpırdadı sanki. Orman geçidinde dur, toprağa bırakalım.',
        face: 'happy',
        options: [
          { text: 'Hemen bırakalım, ben hazırım.', to: 'laterPlant', effect: { happy: 0.15 } },
          { text: 'Ben unutmam, sen kararını ver.', to: 'laterWait' },
        ],
      },
      laterPlant: {
        say: 'Filiz verecek! Bin yıl sonra biri bu rayı geçerken altında benim torunumun gölgesi olacak.',
        face: 'happy',
        end: true,
        done: true,
        effect: { note: 'Orman Ruhu tohumunu toprağa bıraktı', icon: '🌱', prisms: 1 },
      },
      laterWait: { say: 'Bekleyen tohum bile büyür. Yeter ki toprak ve bir dost olsun.', face: 'neutral', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ PERİ
  {
    id: 'fairy',
    name: 'Peri',
    bio: 'Her sabah tomurcuklara üfleyip güneşi uyandıran peri; bir arı fırtınasında kanadı yırtıldı, yüksek uçamıyor. Hiç deniz görmedi ve görmeyi en çok istiyor.',
    mood: 'happy',
    greetings: ['Hihi! Seni toza buladım mı?', 'Dilek tozu cebinde mi hâlâ?', 'Tomurcuklar sana günaydın dedi!'],
    refuse: ['Hmph!', 'Şimdi küsüm, hihi değil.', 'Uçup gidiyorum… yok gidemiyorum, kıpırdama!'],
    nodes: {
      start: {
        say: 'Hihi! Dikkat et, asamın tozu döküldü; hapşırırsan bir dilek tutarsın!',
        face: 'happy',
        options: [
          { text: 'Dilek mi? Nasıl yani, anlat!', to: 'wish' },
          { text: 'Neden bu kadar telaşlısın?', to: 'late' },
          { text: 'Peri, dışarı bak! Deniz!', to: 'sea', if: { biome: 'ocean' } },
          { text: 'Ağaçlar çiçek açmış, senin işin mi?', to: 'forestMoment', if: { biome: ['forest', 'garden'] } },
        ],
      },
      wish: {
        say: 'Üç hapşırıkta bir dilek! Ama kural şu: yalnızca başkası için tutulursa gerçek olur.',
        face: 'neutral',
        options: [
          { text: 'O zaman benim için tut!', to: 'selfish', effect: { happy: -0.1 } },
          { text: 'Sen için tut bakalım, ne dilersin?', to: 'herWish', effect: { happy: 0.1 } },
        ],
      },
      selfish: { say: 'Olmaz ki! Bencil dilekler kuruyup düşer, hmph!', face: 'angry', end: true, effect: { cooldown: 60 } },
      herWish: {
        say: 'Ben mi? Kimse sormamıştı… Denizi görmek isterim. Hiç görmedim, hiç.',
        face: 'surprised',
        options: [
          { text: 'Okyanusa gelince pencereyi açarım, söz.', to: 'herWishEnd', effect: { flag: 'seaPromise', happy: 0.2, resume: 'later' } },
          { text: 'Deniz sadece büyük bir su birikintisi.', to: 'puddle', effect: { happy: -0.15 } },
        ],
      },
      herWishEnd: { say: 'Hihi! Sana kocaman bir tomurcuk ayırırım, söz de benden olsun!', face: 'happy', end: true },
      puddle: { say: 'Su birikintisi mi?! Tüm yıldızlar orada yıkanıyor, bilmiyor musun!', face: 'angry', end: true, effect: { cooldown: 60 } },
      late: {
        say: 'Yıldız Çiçeği bu gece son istasyonun bahçesinde açıyor! Ben yetişmezsem şafak gecikir!',
        face: 'scared',
        options: [
          { text: 'Şafağı sen mi açıyorsun?', to: 'dawn' },
          { text: 'Merak etme, tren yetişir.', to: 'reassure', effect: { happy: 0.15 } },
        ],
      },
      reassure: { say: 'Gerçekten mi? Hihi, içim bir tomurcuk gibi açıldı!', face: 'happy', end: true },
      dawn: {
        say: 'Her sabah! Bir tomurcuğa üflerim, tomurcuk güneşe “günaydın” der. Dünya böyle uyanır.',
        face: 'happy',
        options: [
          { text: 'Kanadındaki yırtık ne?', to: 'wing' },
          { text: 'Ne güzel bir iş!', to: 'dawnEnd', effect: { happy: 0.1 } },
        ],
      },
      dawnEnd: { say: 'Biliyorum! Ama kimse sabaha “teşekkür” etmiyor. Sen ettin, hihi!', face: 'happy', end: true },
      wing: {
        say: 'Bir arı fırtınasında yırtıldı. Artık yüksek uçamıyorum; bu yüzden tren tuttum.',
        face: 'sad',
        options: [
          { text: 'Ben seni son istasyona taşırım.', to: 'carry', effect: { flag: 'carry', happy: 0.2, resume: 'later' } },
          { text: 'Kanatlar bir gün iyileşir.', to: 'heal', effect: { happy: 0.05 } },
        ],
      },
      carry: { say: 'Sen bir peri dostusun! Tozdan bir yıldız bırakıyorum omzuna.', face: 'happy', end: true },
      heal: { say: 'İyileşirler ama biraz sabır ister. Sabır en zor büyü, hihi.', face: 'neutral', end: true },
      sea: {
        say: 'O mavi şey… hepsi su mu?! Kanatlarım titriyor, titriyorlar!',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açayım, kokusunu da al.', to: 'seaOpen', if: { windowOpen: true } },
          { text: 'Pencere kapalı ama bakmaya devam et.', to: 'seaShut', if: { windowOpen: false } },
        ],
      },
      seaOpen: {
        say: 'Tuz! Tuzun tadı! Al, dilek tozumun en parlak kısmı sana, çünkü sen benim ilk denizimsin!',
        face: 'happy',
        end: true,
        effect: { prisms: 2, happy: 0.2, note: 'Peri ilk kez denizi gördü ve ona dilek tozu verdi', icon: '🧚', resume: 'later' },
      },
      seaShut: { say: 'Cam arkasından bile güzel! Ama kokusunu bir gün alırım, hihi.', face: 'happy', end: true },
      forestMoment: {
        say: 'Evet, o tomurcuklar bendim! Hepsine tek tek “uyan” dedim. Biri dinlemedi, hâlâ uyuyor.',
        face: 'happy',
        options: [
          { text: 'Uyuyan çiçek sen olsan nasıl uyandırırdın?', to: 'sleepyFlower', effect: { happy: 0.1 } },
          { text: 'Uyuyanları rahat bırak.', to: 'leaveHim' },
        ],
      },
      sleepyFlower: { say: 'Gıdıklardım! Yaprağının ucundan, hihi… Çiçekler gıdıklanınca açar.', face: 'happy', end: true },
      leaveHim: { say: 'Haklısın, uykusu da dünyaya yetiyor.', face: 'sleepy', end: true },
      later: {
        say: 'Hihi! Son istasyon yaklaşıyor. Dilek tozundan bir tutam kaldı; sana ayırdım!',
        face: 'happy',
        options: [
          { text: 'Dilek tutayım mı yoksa?', to: 'laterWish', effect: { happy: 0.1 } },
          { text: 'Önce şafağı aç, dilek sonra.', to: 'laterDawn' },
        ],
      },
      laterWish: {
        say: 'Tut! Ama başkası için: sen kime tutuyorsun? … Aa, bana mı?! Hihi, dilek kabul edildi!',
        face: 'surprised',
        end: true,
        done: true,
        effect: { prisms: 1, note: 'Peri’ye dilek tuttun; şafak bu sabah erken doğdu', icon: '🌅' },
      },
      laterDawn: { say: 'Haklısın! Üfleyeceğim ve dünya gözlerini ovuşturacak. Uyanık ol!', face: 'happy', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ IŞIK BOYNUZLU GEYİK
  {
    id: 'lightDeer',
    name: 'Işık Boynuzlu Geyik',
    bio: 'Gecenin ortasında kaybolanlara boynuzlarının ışığıyla yol gösterir; bir kış gecesi küçük bir çocuğu bulamadı. Işığı korkunca sönüyor ve bunu kimseye söylemiyor.',
    mood: 'neutral',
    greetings: ['Işık seninle, yolcu.', 'Boynuzlarım gecenin yarısını aydınlattı bugün.', 'Yürü; yolu ben tutarım.'],
    refuse: ['…', 'Işığım dinleniyor.', 'Sessizlik de bir fener sayılır.'],
    nodes: {
      start: {
        say: 'Yürüyen birine yol gösteririm. Oturan birine ise… yalnızca eşlik ederim.',
        face: 'neutral',
        options: [
          { text: 'Boynuzların neden parlıyor?', to: 'antlers' },
          { text: 'Kimlere yol gösteriyorsun?', to: 'lost' },
          { text: 'Burası senin ormanın, değil mi?', to: 'forestMoment', if: { biome: 'forest' } },
          { text: 'Ne güzel bir hayvansın.', to: 'compliment' },
        ],
      },
      compliment: { say: 'Güzellik, bakanın gözündedir. Ama kabul ediyorum, minnetle.', face: 'happy', options: [{ text: 'Rica ederim.', to: 'complimentEnd', effect: { happy: 0.1 } }, { text: 'Görüşürüz.' }] },
      complimentEnd: { say: 'Boynuzumdaki ışık bir an daha parlak yandı, gördün mü?', face: 'happy', end: true },
      antlers: {
        say: 'Her dal bir fenerdir. Kaybolan her yolcunun feneri bana ödünç verilir, ben de taşırım.',
        face: 'neutral',
        options: [
          { text: 'Hiç yolcu kaybettin mi?', to: 'child' },
          { text: 'Yıldızlar da senin gibi parlıyor.', to: 'stars', if: { biome: 'cosmic' } },
          { text: 'Ağır olmalı o yük.', to: 'heavy', effect: { happy: 0.1 } },
        ],
      },
      heavy: { say: 'Taşıyan kimse, ağırlığı bilir. Anlayan biri olması hafifletir. Sağ ol.', face: 'happy', end: true },
      stars: {
        say: 'Yıldızlar benim boynuzlarımın büyük ağabeyleri. Gökyüzü de bir ormandır, kim bilir.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açayım, yıldızlar yakından görünsün.', to: 'starsOpen', if: { windowOpen: true } },
          { text: 'Ben de gökyüzünü severim.', to: 'starsEnd', effect: { happy: 0.1 } },
        ],
      },
      starsOpen: {
        say: 'Işıklarım onlarla konuşuyor. Al, şu parıltıyı: kaybolduğunda seni bulacak.',
        face: 'happy',
        end: true,
        effect: { prisms: 1, happy: 0.15, note: 'Işık Boynuzlu Geyik yıldız ışığından bir parıltı armağan etti', icon: '🦌' },
      },
      starsEnd: { say: 'O zaman hiç kaybolmazsın; kaybolanlar, ışığı sevmeyenlerdir.', face: 'happy', end: true },
      lost: {
        say: 'Gece ormanda yolunu şaşıranlara. Kimi bir fenerle çıkar, kimi bir umutla. İkisi de yeter.',
        face: 'neutral',
        options: [
          { text: 'Hiç bulamadığın biri oldu mu?', to: 'child' },
          { text: 'Peki sen hiç kaybolur musun?', to: 'selfLost' },
        ],
      },
      selfLost: { say: 'Kaybolmam; ama korkunca ışığım söner. Bunu pek kimse bilmez.', face: 'sad', options: [{ text: 'Seni korkutan ne?', to: 'child' }, { text: 'Sırrın bende emin ol.', to: 'secret', effect: { happy: 0.15 } }] },
      secret: { say: 'Emin olurum. Bir sırrı saklayan, yüreğine ışık koyar.', face: 'happy', end: true },
      child: {
        say: 'Bir kış gecesi, kırmızı atkılı küçük bir çocuk. Ben yetişemeden kar dolu rüzgâr her şeyi sildi.',
        face: 'sad',
        options: [
          { text: 'Senin suçun değildi. Bu yüzden buradasın.', to: 'forgive', effect: { happy: 0.2, flag: 'forgave', resume: 'later' } },
          { text: 'Daha dikkatli olmalıydın.', to: 'blame', effect: { happy: -0.2, cooldown: 90 } },
        ],
      },
      blame: { say: 'Biliyorum. Her gece bunu kendime söylüyorum. Başkasından duymak ise… ağır.', face: 'sad', end: true },
      forgive: { say: 'Belki… Belki de ışığım onu aramaya devam etmeli, vazgeçmek değil.', face: 'neutral', end: true },
      forestMoment: {
        say: 'Evet. Ağaçlar yaşlandıkça yollar daralır. Burada gece, gündüzden daha dürüsttür.',
        face: 'neutral',
        options: [
          { text: 'Gece orman ürkütücü değil mi?', to: 'night' },
          { text: 'Yolumu kaybetsem beni bulur musun?', to: 'findMe', effect: { happy: 0.1 } },
        ],
      },
      night: { say: 'Karanlık ürkütmez; yalnızlık ürkütür. Işık, yalnız olmadığını söyler.', face: 'happy', end: true },
      findMe: { say: 'Bulurum. Ama sen de bir ışık yak; yarı yolda buluşmak güzeldir.', face: 'happy', end: true },
      later: {
        say: 'Çocuğun atkısının kırmızı ipliğini ormanda buldum. Kayıp hep orada bekliyormuş.',
        face: 'surprised',
        options: [
          { text: 'Demek ki o da seni arıyordur.', to: 'laterHope', effect: { happy: 0.15 } },
          { text: 'Onu gömmek, artık huzur bulmak olur.', to: 'laterRest' },
        ],
      },
      laterHope: {
        say: 'Işığım bu gece iki kat parlayacak. Teşekkür ederim, ışık taşıyıcı dost.',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 1, note: 'Geyik, kaybolan çocuğun atkısını buldu ve aramaya devam edecek', icon: '🦌' },
      },
      laterRest: { say: 'Belki de haklısın. Kimi yolcular yalnızca anılmak ister.', face: 'sad', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ BAHÇE CÜCESİ
  {
    id: 'gnome',
    name: 'Bahçe Cücesi',
    bio: 'Bir malikânenin bahçıvanıydı; hanımefendi ölünce malikâne satıldı. Şapkasının altında onun sevdiği gülün çeliğini saklıyor ve onu yeni bir toprağa dikmek istiyor.',
    mood: 'angry',
    greetings: ['Ee? Domatesleri suladın mı?', 'Toprağa basarken ayağına dikkat!', 'Hâlâ buradasın demek, hım.'],
    refuse: ['Git başımdan, iş var!', 'Şimdi değil, kürek bekliyor.', 'Hım.'],
    nodes: {
      start: {
        say: 'Hım. Çizmelerine bak, çamurlu! Bir bahçıvan olsan senden daha temiz basardın.',
        face: 'angry',
        options: [
          { text: 'Sen bahçıvan mısın?', to: 'job' },
          { text: 'Kızgın görünüyorsun, bir şey mi oldu?', to: 'angry' },
          { text: 'Burası senin bahçen mi, çok bakımlı.', to: 'gardenPraise', if: { biome: 'garden' } },
          { text: 'Şapkan çok hoş.', to: 'hat' },
        ],
      },
      hat: {
        say: 'Şapkaya dokunma! İçinde… hiçbir şey yok, hiçbir şey, anladın mı?',
        face: 'scared',
        options: [
          { text: 'Tamam, dokunmam.', to: 'hatOk', effect: { happy: 0.1 } },
          { text: 'Merak ettim, bir bakayım.', to: 'hatRude', effect: { happy: -0.2, cooldown: 80 } },
        ],
      },
      hatOk: { say: 'Hım… sen iyi çocuksun. Belki bir gün söylerim. Belki.', face: 'neutral', end: true },
      hatRude: { say: 'Pislik! Elini şapkamdan çek! Konuşmuyorum seninle!', face: 'angry', end: true },
      job: {
        say: 'Kırk yıl. Gül bahçesine bakardım. Hanımefendi her sabah çıkar, “Yusuf, gül nasıl?” diye sorardı.',
        face: 'happy',
        options: [
          { text: 'Şimdi hanımefendi nerede?', to: 'lady' },
          { text: 'Kırk yıl bir bahçeye mi?', to: 'forty' },
        ],
      },
      forty: { say: 'Bir kez toprağa kök salan, kolay kolay ayrılmaz evlat. Tıpkı gül gibi.', face: 'neutral', end: true },
      lady: {
        say: 'Gitti. Malikâne satıldı, bahçeyi buldozerle düzlediler. Ben de bu şapkayla çıktım.',
        face: 'sad',
        options: [
          { text: 'Çok üzgünüm. Şapkada ne saklıyorsun?', to: 'rose', effect: { happy: 0.15 } },
          { text: 'Bahçe mahçe, hayat devam ediyor.', to: 'rude', effect: { happy: -0.15, cooldown: 70 } },
        ],
      },
      rude: { say: 'Hayat devam ediyor! Gül kökü bir kere sökülürse bir daha ağlamaz bile!', face: 'angry', end: true },
      rose: {
        say: 'Hanımın gülünün çeliği. Son çelik. Yeni bir toprak arıyorum; iyi toprak, iyi su, iyi güneş.',
        face: 'happy',
        options: [
          { text: 'Ben sana yardım ederim, toprağı bulalım.', to: 'help', effect: { flag: 'roseSecret', happy: 0.2, resume: 'later' } },
          { text: 'Çelik biraz solmuş gibi.', to: 'wilted', effect: { happy: -0.05 } },
        ],
      },
      help: { say: 'Hım. Hanımefendi de böyle derdi, “yardım ederim”… Neyse. Tamam, sana güveniyorum.', face: 'happy', end: true },
      wilted: { say: 'Solmadı, uyuyor! Çelik soğukta bile uyur, baharda açar. Bilmezsin sen.', face: 'angry', end: true },
      angry: {
        say: 'Kızgın değilim, sinirliyim. Fark var. Kızgınlık geçer, sinirlilik toprak gibi kalır.',
        face: 'angry',
        options: [
          { text: 'Sinirliliğin nereden geliyor?', to: 'job' },
          { text: 'Haklısın, bazen böyle olur.', to: 'understand', effect: { happy: 0.1 } },
        ],
      },
      understand: { say: 'Hım. Seni sevdim. Hâlâ çamurlu ama, hım, iyisin.', face: 'happy', end: true },
      gardenPraise: {
        say: 'Bakımlı ha? Fena değil. Ama şu domateslerin sırasını yanlış dikmişler, şunlara bak!',
        face: 'angry',
        options: [
          { text: 'Sen düzeltsen çok daha güzel olurdu.', to: 'gardenFix', effect: { happy: 0.15 } },
          { text: 'Ben bir şey fark etmedim.', to: 'gardenNone' },
        ],
      },
      gardenFix: {
        say: 'Düzeltirim! Burada bir çuval kompost var, sana bir avuç vereyim, bu bahçeden sayılır.',
        face: 'happy',
        end: true,
        effect: { prisms: 1, note: 'Bahçe Cücesi sana bir avuç kompost ve sevgi bıraktı', icon: '🌱' },
      },
      gardenNone: { say: 'Tabii fark etmezsin. Fark etmek, kırk yıl çalışmaktır.', face: 'neutral', end: true },
      later: {
        say: 'Hım. Düşündüm de: çeliği ilk uygun toprağa dikmek, hanımefendiye ihanet olur mu?',
        face: 'sad',
        options: [
          { text: 'Gül bir yerde bitince bahçe olur, ihanet değil.', to: 'laterPlant', effect: { happy: 0.2 } },
          { text: 'Bence bekle, en güzel toprağı bul.', to: 'laterWait' },
        ],
      },
      laterPlant: {
        say: 'Doğru! Gül bir bahçedir, bahçe bir hatıra. Tren inince ilk iş: çukur kazmak.',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 1, note: 'Bahçe Cücesi hanımefendinin gülünü yeni toprağa dikecek', icon: '🌹' },
      },
      laterWait: { say: 'Beklerim. Yıllarca bekledim zaten, bir çelik de beklesin.', face: 'neutral', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ UĞUR BÖCEĞİ
  {
    id: 'ladybug',
    name: 'Uğur Böceği',
    bio: 'Her beneğin bir iyiliğin ödülü olduğuna inanan küçük, kibar bir uğur böceği; sekizinci beneği bir yaprak bitini kurtarırken kayboldu. Onu bulmak için Yedi Benekli Çayır’a gidiyor.',
    mood: 'happy',
    greetings: ['Bir, iki, üç… beneklerim tam!', 'Şans yanında, kontrol ettim!', 'Bugün bir iyilik yaptın mı? Say ki sayayım.'],
    refuse: ['Şimdi sayıyorum, bölme lütfen.', 'Bir… iki… üç…', 'Kanatlarım kuruyor, sonra.'],
    nodes: {
      start: {
        say: 'Merhaba! Bir, iki, üç, dört, beş, altı, yedi… eyvah, yine yedi çıktı!',
        face: 'happy',
        options: [
          { text: 'Beneklerini mi sayıyorsun?', to: 'spots' },
          { text: 'Yedi mi olması gerekiyordu?', to: 'eight' },
          { text: 'Çiçeklerin arasından geçiyoruz, burası senin yerin mi?', to: 'gardenMoment', if: { biome: 'garden' } },
          { text: 'İyi şanslar küçük arkadaş.', to: 'luck' },
        ],
      },
      luck: { say: 'Şans dediğin, birine yardım etmektir; iyi şanslar sana da, yolcu!', face: 'happy', options: [{ text: 'Sağ ol.', to: 'luckEnd', effect: { happy: 0.1 } }, { text: 'Görüşürüz.' }] },
      luckEnd: { say: 'Bak, sağ olmak bile bir benek kazandırıyor. Say say, yirmi sekiz.', face: 'happy', end: true },
      spots: {
        say: 'Her benek bir iyilik. Birincisi bir tırtılın yoluna taş koymamamdı, ikincisi bir çiçeğe su taşımak…',
        face: 'happy',
        options: [
          { text: 'Sekizinci benek neydi?', to: 'eight' },
          { text: 'Beneklerle iyilik sayılır mı?', to: 'doubt' },
        ],
      },
      doubt: { say: 'Sayılır tabii! Bana gülmezsen, söylerim: sayılmayan iyilik zaten yok.', face: 'neutral', end: true },
      eight: {
        say: 'Sekizinciydi… bir yaprak bitini kuştan kurtardım. Ama bu sırada benek yapraktan düştü ve kayboldu.',
        face: 'sad',
        options: [
          { text: 'Çok güzel bir iyilikmiş, benek yine bulunur.', to: 'hope', effect: { happy: 0.2 } },
          { text: 'Yaprak biti zararlıdır ama.', to: 'pest', effect: { happy: -0.15, cooldown: 75 } },
        ],
      },
      pest: { say: 'O da bir canlı! Bir daha yarın ve aklında ben kalmışken… hıh!', face: 'angry', end: true },
      hope: {
        say: 'Sen öyle diyorsan… Yedi Benekli Çayır’da eski beneklerin bir araya geldiği söylenir.',
        face: 'happy',
        options: [
          { text: 'Seni çayıra götürürüm.', to: 'promise', effect: { flag: 'meadowPromise', happy: 0.15, resume: 'later' } },
          { text: 'Peki ya bulamazsan?', to: 'cantFind' },
        ],
      },
      promise: { say: 'Yedi, sekiz, dokuz… sana şans sayısı bile kattım! Teşekkürler!', face: 'happy', end: true },
      cantFind: {
        say: 'Bulamazsam yedi beneğim yeter. Ama sekizinci hep yerinde duran bir boşluk gibi.',
        face: 'sad',
        options: [
          { text: 'Boşluk bile bir şeyin hatırasıdır.', to: 'emptyOk', effect: { happy: 0.15 } },
          { text: 'Önemli değil, yedi çok iyi.' },
        ],
      },
      emptyOk: { say: 'Ah, ne güzel söyledin! Bu cümleyi bir yaprağa yazıp cebime koyacağım.', face: 'happy', end: true },
      gardenMoment: {
        say: 'Evet! Bu çiçeklerin yarısına su taşıdım. Şu pembe kasımpatı birinci benek, şu gül ikinci…',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açayım, çiçek kokuları gelsin.', to: 'gardenOpen', if: { windowOpen: true }, effect: { happy: 0.1 } },
          { text: 'Pencere kapalı ama gördüm, çok güzel.', to: 'gardenShut', if: { windowOpen: false } },
        ],
      },
      gardenOpen: {
        say: 'Gül kokusu! Bak, bir yaprak itti benek gibi bir şey… hayır, sadece çiçek tozu. Ama şanslıyız!',
        face: 'happy',
        end: true,
        effect: { prisms: 1, note: 'Uğur Böceği çiçek bahçesinde şans tozu topladı', icon: '🐞' },
      },
      gardenShut: { say: 'Cam bile çiçekleri saklayamıyor. Şans da öyle, hep sızar.', face: 'happy', end: true },
      later: {
        say: 'Çayıra geldik galiba! Gözlerim yanıyor… şu yeşil yaprakta kırmızı bir şey var!',
        face: 'surprised',
        options: [
          { text: 'Bakalım, belki sekizinci benektir!', to: 'laterFound', effect: { happy: 0.15 } },
          { text: 'Belki bir kızılcık tanesidir.', to: 'laterNot' },
        ],
      },
      laterFound: {
        say: 'Benek! Sekizinci benek! Uzun yıllardır bir yaprakta beni bekliyormuş. Yerine oturdu, tık!',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 2, note: 'Uğur Böceği kayıp sekizinci beneğini buldu', icon: '🐞' },
      },
      laterNot: { say: 'Haklı olabilirsin. Ama bir sonraki yaprağa bakarım; sayarım, vazgeçmem.', face: 'neutral', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ ÇİÇEK KORUYUCUSU
  {
    id: 'petalGuard',
    name: 'Çiçek Koruyucusu',
    bio: 'Çiçekler Kraliçesi’nin son nöbetçisi; kraliçenin Mavi Lale’si çalınınca yemin etti. Şimdi kraliçenin tohumunu yeni bir bahçeye ulaştırıyor, ama bahçenin yerini ona kimse söylemedi.',
    mood: 'neutral',
    greetings: ['Nöbetim sürüyor, yolcu.', 'Çiçekler selam eder, muhterem.', 'Kılıcım yaprak, yeminim taş.'],
    refuse: ['Nöbetteyim; konuşmam yasaktır.', 'Şu an görevdeyim.', 'Yeminim dilimi bağlıyor.'],
    nodes: {
      start: {
        say: 'Dur, muhterem yolcu! Ben Çiçek Koruyucusu’yum; bu yolculuk sıradan bir yolculuk değildir.',
        face: 'neutral',
        options: [
          { text: 'Neyi koruyorsun?', to: 'duty' },
          { text: 'Bahçeler ne kadar güzel, burayı mı koruyorsun?', to: 'gardenMoment', if: { biome: 'garden' } },
          { text: 'Kılıcın bir yaprak mı?', to: 'sword' },
          { text: 'Dinlen biraz, koruyucu.', to: 'rest' },
        ],
      },
      rest: {
        say: 'Nöbetçi dinlenmez, ama… çay kokusu iyi geliyor. Beni yargılama.',
        face: 'sleepy',
        options: [
          { text: 'Oturup biraz sohbet edelim.', to: 'duty', effect: { happy: 0.1 } },
          { text: 'Haklısın, nöbetin kutsal.' },
        ],
      },
      sword: {
        say: 'Yaprak değil, taç yaprağı. Bir çiçeğin canını incitmeden hakkı savunur.',
        face: 'happy',
        options: [
          { text: 'Ne kadar zarif, hiç savaştın mı?', to: 'duty' },
          { text: 'Yaprakla savaş mı olur!', to: 'swordRude', effect: { happy: -0.15, cooldown: 80 } },
        ],
      },
      swordRude: { say: 'Gülünç bulursun, çünkü kimseyi korumadın hiç. Sözlerin kılıcımdan keskin.', face: 'angry', end: true },
      duty: {
        say: 'Kraliçemiz Mavi Lale’yi, bir gece bir hırsız çaldı. Ben dışarıda uyudum. Bu benim utancım.',
        face: 'sad',
        options: [
          { text: 'Uyumak suç değil, yoruluyordun.', to: 'comfort', effect: { happy: 0.2 } },
          { text: 'Nöbetçi uyumaz; senin suçun.', to: 'blame', effect: { happy: -0.2, cooldown: 90 } },
        ],
      },
      blame: { say: 'Biliyorum. Yeminimle yaşıyorum bu utancı. Başkasından duymak, ikiye bölüyor beni.', face: 'sad', end: true },
      comfort: {
        say: 'Sözün balsam. Kraliçe son tohumu bana verdi: “Yeni bahçeyi sen bul” dedi. Yeri belli değil.',
        face: 'happy',
        options: [
          { text: 'Birlikte bakarız, tohumu görebilir miyim?', to: 'seed', effect: { flag: 'seedShown', happy: 0.1, resume: 'later' } },
          { text: 'Yer belli değilse nereye gidiyorsun?', to: 'where' },
        ],
      },
      seed: {
        say: 'İşte. Mavi bir tohum, bir yağmur damlası kadar. Kıymetini yalnızca yemin edenler bilir.',
        face: 'happy',
        end: true,
      },
      where: { say: 'Tren ışıldayan bir yöne gidiyor; tohum ısındıkça yer belli oluyor. Ona güveniyorum.', face: 'neutral', end: true },
      gardenMoment: {
        say: 'Bu bahçe güzeldir ama kraliçemizin bahçesi değil. Burada bile çiçekler, bir şey fısıldıyor.',
        face: 'neutral',
        options: [
          { text: 'Ne fısıldıyorlar?', to: 'whisper' },
          { text: 'Pencereyi açayım, kokularını duy.', to: 'whisperOpen', if: { windowOpen: true } },
        ],
      },
      whisper: { say: '“Tohum yaklaşıyor” diyorlar. Muhterem yolcu, belki de aradığımız toprak çok uzakta değil.', face: 'surprised', end: true },
      whisperOpen: {
        say: 'Evet, bu koku… Kraliçemizin bahçesinin kokusuna benziyor! Al, bu yaprak sana nöbetçi payı.',
        face: 'surprised',
        end: true,
        effect: { prisms: 1, happy: 0.15, note: 'Çiçek Koruyucusu, kraliçesinin bahçesine benzer bir koku aldı', icon: '🌸' },
      },
      later: {
        say: 'Tohum ısındı, yolcu. Son istasyondaki serada filizlenmek istiyor. Sence yemin tutmak mı, yer bulmak mı önemli?',
        face: 'surprised',
        options: [
          { text: 'Yemin bir bahçeyi yeşertmekse, ikisi aynı şey.', to: 'laterPlant', effect: { happy: 0.2 } },
          { text: 'Yemin bırak, tohum kendi yerini seçsin.', to: 'laterFree' },
        ],
      },
      laterPlant: {
        say: 'Doğru! Nöbetim bitti değil, dönüştü: şimdi bahçeyi büyüteceğim. Kılıcım artık kürek.',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 1, note: 'Çiçek Koruyucusu kraliçenin tohumunu serada filizlendirecek', icon: '🌷' },
      },
      laterFree: { say: 'Hür tohum. Böyle bir fikir hiç aklıma gelmemişti… düşüneceğim.', face: 'neutral', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ BUZ KÂŞİFİ
  {
    id: 'iceExplorer',
    name: 'Buz Kâşifi',
    bio: 'Kutup keşfi seferlerinin eski lideri; zirveye yüz metre kala bir arkadaşını kurtarmak için geri döndü ve bunu kimseye anlatmadı. Şimdi buz mağarasını tek başına bitirmeye gidiyor.',
    mood: 'neutral',
    greetings: ['Buz sağlam, devam.', 'Pusulam kuzeyi gösteriyor, sen de ona güven.', 'Bir sonraki sefere kadar.'],
    refuse: ['Şimdi mola yok.', 'Rüzgâr var, sonra konuşuruz.', '…'],
    nodes: {
      start: {
        say: 'Kutup rüzgârını tanırım. Burası onun yumuşak hali; asıl sert olanı henüz sen görmedin.',
        face: 'neutral',
        options: [
          { text: 'Kâşif misin sen?', to: 'job' },
          { text: 'Buzlar yakınlaşıyor, tanıdık mı?', to: 'iceMoment', if: { biome: 'ice' } },
          { text: 'Nereye gidiyorsun?', to: 'where' },
          { text: 'Ne kadar soğuk, üşümüyor musun?', to: 'cold' },
        ],
      },
      cold: { say: 'Üşümek, canlı olduğunu hatırlamaktır. Sen de ısınmak istersen şu yün atkıyı al.', face: 'happy', options: [{ text: 'Teşekkürler.', to: 'coldEnd', effect: { happy: 0.1 } }, { text: 'Gerek yok.' }] },
      coldEnd: { say: 'Bir kâşif dostunu ısıtmadan geçmez. Sefer yoldaşına yün, kural.', face: 'happy', end: true },
      job: {
        say: 'Yirmi yıl. Üç kutup seferi, iki fırtına, bir kayıp. Hangisini dinlemek istersin?',
        face: 'neutral',
        options: [
          { text: 'Kaybı anlat.', to: 'loss' },
          { text: 'Fırtınaları anlat.', to: 'storm' },
        ],
      },
      storm: { say: 'Gözünü açık tutarsan fırtına bir resim olur; kapatırsan bir mezar. Ben hep açtım.', face: 'neutral', end: true },
      loss: {
        say: 'Mina. Zirveye yüz metre kala ayağı çatladı. Ben döndüm; zirve de, takımın sevgisi de kaldı.',
        face: 'sad',
        options: [
          { text: 'Onu kurtardın, doğru olanı yaptın.', to: 'right', effect: { happy: 0.2 } },
          { text: 'Zirve bir hayatı değer miydi?', to: 'valued', effect: { happy: 0.1 } },
          { text: 'Zirveyi bırakmak zayıflık.', to: 'weak', effect: { happy: -0.2, cooldown: 90 } },
        ],
      },
      weak: { say: 'Zayıf mı… Belki. Ama o zayıflığı bir kez daha seçerdim.', face: 'angry', end: true },
      valued: { say: 'Hiçbir zirve değil, evlat. Ama yine de zirveyi düşünmeden uyuyamıyorum.', face: 'sad', options: [{ text: 'Belki bir gün dönersin.', to: 'right', effect: { happy: 0.1 } }, { text: 'Geçmiş geçmişte kalır.' }] },
      right: {
        say: 'Sağ ol. Kimseye anlatmamıştım. Mina şimdi başka bir dağda çocuklara ders veriyor, haberi var.',
        face: 'happy',
        options: [
          { text: 'Mağarayı birlikte bitirelim mi?', to: 'cave', effect: { flag: 'cavePromise', resume: 'later' } },
          { text: 'Ona mektup yazmalısın.', to: 'letter', effect: { happy: 0.15, flag: 'letter', resume: 'later' } },
        ],
      },
      cave: { say: 'Mağara, sefer defterimin son sayfası. Elin lazım olursa, sana seslenirim.', face: 'neutral', end: true },
      letter: { say: 'Bir mektup… Yirmi yıldır yazılmamış bir mektup. Belki bu yolculukta yazarım.', face: 'happy', end: true },
      where: {
        say: 'Yarım kalan bir buz mağarasına. İçinde yirmi yıl önce bıraktığım bir işaret var.',
        face: 'neutral',
        options: [
          { text: 'Ne işaretiymiş o?', to: 'loss' },
          { text: 'Yirmi yıl önce mi? Buzlar çoktan değişmiştir.', to: 'changed' },
        ],
      },
      changed: { say: 'Evet. Ama kutupta bir iz, bazen buzdan daha uzun yaşar.', face: 'neutral', end: true },
      iceMoment: {
        say: 'Tanıdık! Bak şu kuzey ışıklarına… Tam böyle yeşil bir gecede Mina’yı kaybettim sanmıştım.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açayım, ışıkları iyi görelim.', to: 'auroraOpen', if: { windowOpen: true } },
          { text: 'Pencere kapalı; ama ışık kapalı camdan da görünür.', to: 'auroraShut', if: { windowOpen: false } },
        ],
      },
      auroraOpen: {
        say: 'Soğuk, ışık, sessizlik… eksik olan tek şey Mina. Al evlat, bu buz kristalini; sefer armağanı.',
        face: 'happy',
        end: true,
        effect: { prisms: 1, happy: 0.15, note: 'Buz Kâşifi kuzey ışıklarının altında Mina’yı andı', icon: '❄' },
      },
      auroraShut: { say: 'Evet, ışık camdan da geçer, anılar da. Teşekkür ederim.', face: 'neutral', end: true },
      later: {
        say: 'Mağaraya geldik galiba. Tek başıma gireyim mi, yoksa sen de gelir misin?',
        face: 'neutral',
        options: [
          { text: 'Ben de geliyorum, son sayfayı birlikte yazarız.', to: 'laterTogether', effect: { happy: 0.2 } },
          { text: 'Sen gir, ben dışarıda beklerim.', to: 'laterAlone' },
        ],
      },
      laterTogether: {
        say: 'İşaret yerinde! Yirmi yıl sonra buz bile yerinden oynamamış. Mina’ya bu haberi vereceğim.',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 2, note: 'Buz Kâşifi yirmi yıllık buz mağarası işaretini buldu', icon: '🧭' },
      },
      laterAlone: { say: 'Yine de iyi. Bazen birinin dışarıda beklemesi, içeri girmek kadar yürek ister.', face: 'neutral', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ KARDAN ADAM
  {
    id: 'snowman',
    name: 'Kardan Adam',
    bio: 'Bir köyde çocuklar tarafından yapıldı; çocuklar büyüyüp gitti ama o beklemeyi sürdürdü. Eriyeceğini biliyor ve ölmeden önce bir kez ilkbaharı görmek istiyor.',
    mood: 'happy',
    greetings: ['Burnumdaki havuç yerinde mi?', 'Ne güzel soğuk, değil mi?', 'Bir kartopu yapalım mı… sonra!'],
    refuse: ['Şimdi biraz kar yağsın, bekleyelim.', 'Üşüdüm… ya da ısındım?', 'Bi’ dakika, burnum düştü.'],
    nodes: {
      start: {
        say: 'Merhaba! Sen sıcak biri gibisin; yanına yaklaşırsam biraz eriyebilirim ama olsun!',
        face: 'happy',
        options: [
          { text: 'Seni kim yaptı?', to: 'made' },
          { text: 'Erimekten korkmuyor musun?', to: 'melt' },
          { text: 'Burası tam senlik, her yer kar!', to: 'iceMoment', if: { biome: 'ice' } },
          { text: 'Havucun çok komik.', to: 'carrot' },
        ],
      },
      carrot: {
        say: 'Komik mi?! Bu havuç köylü Zehra’nın bahçesinden, en uzun havuçtu!',
        face: 'surprised',
        options: [
          { text: 'Çok şık duruyor, aslında.', to: 'carrotOk', effect: { happy: 0.1 } },
          { text: 'Gerçekten komik, ha ha.', to: 'carrotRude', effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      carrotOk: { say: 'Biliyordum! Zehra bile “Üşümüş bir havuç gibisin” demişti, ne güzel söz.', face: 'happy', end: true },
      carrotRude: { say: 'Hıh! Seninle kartopu oynamayacağım, bir daha da.', face: 'angry', end: true },
      made: {
        say: 'Köydeki üç çocuk: Zehra, Kerem, Poyraz. Bir kış günü yaptılar; “bekle bizi” dediler.',
        face: 'happy',
        options: [
          { text: 'Sonra ne oldu?', to: 'grown' },
          { text: 'Hâlâ bekliyorsun demek.', to: 'waiting' },
        ],
      },
      grown: {
        say: 'Büyüdüler. Şehre gittiler. İlk bahar gelince eriyip suya karıştım sandım… ama kış tekrar geldi!',
        face: 'sad',
        options: [
          { text: 'Her kış yeniden mi doğuyorsun?', to: 'reborn' },
          { text: 'Seni unuttular galiba.', to: 'forgot', effect: { happy: -0.2, cooldown: 80 } },
        ],
      },
      forgot: { say: 'Unuttular mı…? Hayır. Bir kardan adam bilir: hatırlayan, bir gün geri gelir.', face: 'sad', end: true },
      reborn: { say: 'Sanırım. Hep aynı üç çocuğun gülüşüyle. Bu bir sır, kimseye söyleme.', face: 'happy', end: true },
      waiting: {
        say: 'Evet! Beklemek benim işim. Yalnız bir şey var: hiç ilkbaharı görmedim, hep eriyen kış oldum.',
        face: 'sad',
        options: [
          { text: 'Seni ilkbahara götürürüm, trenle.', to: 'spring', effect: { flag: 'springPromise', happy: 0.2, resume: 'later' } },
          { text: 'İlkbahar seni eritir, bence görme.', to: 'noSpring', effect: { happy: -0.05 } },
        ],
      },
      spring: { say: 'Gerçekten mi?! Ama… eriyebilirim. Ama olsun! Bir çiçek görebilsem yeter!', face: 'surprised', end: true },
      noSpring: { say: 'Belki. Ama görmeden erimek, görüp erimekten daha soğuk.', face: 'sad', end: true },
      melt: {
        say: 'Korkuyorum… ama biraz. Çünkü erirsem bir su olurum; su da bir bulut, bulut da yeniden kar.',
        face: 'neutral',
        options: [
          { text: 'Ne güzel bir düşünce, bu bir döngü.', to: 'cycle', effect: { happy: 0.15 } },
          { text: 'Volkan yakında, dikkat et!', to: 'volcano', if: { biome: 'volcano' } },
        ],
      },
      cycle: { say: 'Sen anlıyorsun! Ben de o kadar bilmezdim; kar tanesi bile kendi şeklini taşır.', face: 'happy', end: true },
      volcano: {
        say: 'Aaa! Ateş! Eriyorum, burnum kayıyor! Pencereyi kapat, kapat, lütfen!',
        face: 'scared',
        options: [
          { text: 'Kapattım, merak etme.', to: 'volcanoClosed', if: { windowOpen: false }, effect: { happy: 0.15 } },
          { text: 'Sana şemsiye vereyim, serinle.', to: 'volcanoUmbrella', effect: { happy: 0.1 } },
        ],
      },
      volcanoClosed: { say: 'Oh… serinledim! Sen benim koruyucu meleğimsin.', face: 'happy', end: true, effect: { note: 'Kardan Adam volkanın sıcağından korundu', icon: '☃' } },
      volcanoUmbrella: { say: 'Şemsiye! Ama o bir kar kalkanı değil… yine de güzel düşünce.', face: 'happy', end: true },
      iceMoment: {
        say: 'Evet! Evim gibi. Bak her tarafta kar, buz sarkıtları… Çocuklarla burada kayardık!',
        face: 'happy',
        options: [
          { text: 'Pencereyi açayım, kar taneleri içeri girsin.', to: 'snowOpen', if: { windowOpen: true } },
          { text: 'Pencere kapalı; kar yine görünüyor.', to: 'snowShut', if: { windowOpen: false } },
        ],
      },
      snowOpen: {
        say: 'Kar! Üzerime kar yağıyor! Böyle güzel bir günde, sana bir kartopu hediye etmeliyim!',
        face: 'happy',
        end: true,
        effect: { prisms: 1, happy: 0.15, note: 'Kardan Adam kar yağışının altında sana kartopu hediye etti', icon: '☃' },
      },
      snowShut: { say: 'Camdan bile görünüyor; kar, sevgiye benzer, dokunmadan da ısıtır.', face: 'happy', end: true },
      later: {
        say: 'Gördüm gördüm! Uzakta yeşil bir şey… ilkbahar bu mu? Burnum titriyor!',
        face: 'surprised',
        options: [
          { text: 'Evet, ilk çiçekler açıyor. Hadi bak.', to: 'laterSpring', effect: { happy: 0.2 } },
          { text: 'Henüz kış, yalnızca sera olabilir.', to: 'laterGreenhouse' },
        ],
      },
      laterSpring: {
        say: 'Çiçek! Gerçek bir çiçek! Eriyeceğim ama hiç üzülmüyorum. Zehra’ya bu çiçeği anlatmalıyım!',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 1, note: 'Kardan Adam hayatında ilk kez bir ilkbahar çiçeği gördü', icon: '🌼' },
      },
      laterGreenhouse: { say: 'Sera da olsa bir çiçek bu. Belki bir gün gerçeğini de görürüm.', face: 'neutral', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ KUTUP TİLKİSİ
  {
    id: 'arcticFox',
    name: 'Kutup Tilkisi',
    bio: 'Kurnaz, dalga geçmeyi seven bir tilki; yuvası bahar çözülmesinde çöktü, eşi bir daha dönmedi. Yavruları için parlak şeyler toplar ve güvenli yeni bir yuva arar.',
    mood: 'happy',
    greetings: ['Pazarlıklar bitmedi, unutma!', 'Parlayan bir şey gördün mü?', 'Kuyruğum soğuk ama dilim sıcak.'],
    refuse: ['Pazarlık kapandı.', 'Kuyruğumu çek de gideyim.', 'Cık.'],
    nodes: {
      start: {
        say: 'Heh! Bir yolcu, iki göz, bir de belli ki dolu cepler. Şu parlak düğmen ne öyle?',
        face: 'happy',
        options: [
          { text: 'Parlak şeyleri neden topluyorsun?', to: 'shiny' },
          { text: 'Pazarlık mı istiyorsun?', to: 'bargain' },
          { text: 'Buz diyarı çok güzel, burada mı yaşıyorsun?', to: 'iceMoment', if: { biome: 'ice' } },
          { text: 'Tüylerin çok yumuşak.', to: 'fur' },
        ],
      },
      fur: {
        say: 'Hıh, iltifatla işi çözeceğini sanma… ama yumuşaklık konusunda haklısın.',
        face: 'happy',
        options: [
          { text: 'Doğruyu söylüyorum, kürkün harika.', to: 'furOk', effect: { happy: 0.1 } },
          { text: 'Yumuşak kürk pahalıdır, değil mi?', to: 'furRude', effect: { happy: -0.2, cooldown: 90 } },
        ],
      },
      furOk: { say: 'Ho ho! Güzel söz bile bir parıltıdır. Cebime atıyorum!', face: 'happy', end: true },
      furRude: { say: 'Kürkümü satılık mı sandın? Bir kez daha bakma bana öyle!', face: 'angry', end: true },
      bargain: {
        say: 'Kuyruğumu sallamam bedavaya olmaz: bir sır karşılığında bir sır. Önce sen: neden yolculuktasın?',
        face: 'happy',
        options: [
          { text: 'Sadece manzara seyrediyorum.', to: 'dull' },
          { text: 'Biraz sıkıldım, yeni yerler arıyorum.', to: 'seek', effect: { happy: 0.1 } },
        ],
      },
      dull: { say: 'Sıkıcı sır. Bir sonraki sefere daha iyi bir tane hazırla.', face: 'neutral', end: true },
      seek: {
        say: 'İşte bu kıvam! Bende de öyle: yuvamı arıyorum. Baharda tüm tünel çöktü.',
        face: 'sad',
        options: [
          { text: 'Yavruların var mı?', to: 'kits' },
          { text: 'Başka bir tilki seni beklemiyor mu?', to: 'mate' },
        ],
      },
      mate: { say: 'Beklemiyor. Eşim çözülme gecesinde bir parıltının peşinden gitti, dönmedi.', face: 'sad', options: [{ text: 'Başın sağ olsun.', to: 'mateKind', effect: { happy: 0.2 } }, { text: 'Parıltıdan sorumlu o.', to: 'mateBlame', effect: { happy: -0.15, cooldown: 80 } }] },
      mateBlame: { say: 'Dilini tut, tanımadığın bir yürek için hüküm verme!', face: 'angry', end: true },
      mateKind: { say: 'Sağ ol. Parlak şeyleri o yüzden toplarım: biri dönerse beni parıltıdan bulsun.', face: 'sad', end: true, effect: { flag: 'mateSecret', resume: 'later' } },
      shiny: {
        say: 'Dört yavrum var; hepsi karanlıktan korkar. Her parlak taşı bir yıldız diye yuvaya götürürüm.',
        face: 'happy',
        options: [
          { text: 'Sana bir parlak taş armağan edeyim.', to: 'gift', effect: { flag: 'gifted', happy: 0.2, resume: 'later' } },
          { text: 'Yuvaları çöktü, şimdi nereye?', to: 'seek' },
        ],
      },
      gift: { say: 'Hohoo! Taşı kokladım: hoş kokuyor. Yavrularım sana “yıldız amca” diyecek!', face: 'happy', end: true, effect: { prisms: 1, note: 'Kutup Tilkisi parlak taş karşılığında kuyruğundan bir tüy bıraktı', icon: '🦊' } },
      kits: { say: 'Dört tane: Kar, Kırağı, Buzul ve Dilim. Dilim hepsinden konuşkan; ona rahmet olsun, anası gibi.', face: 'happy', end: true },
      iceMoment: {
        say: 'Evet, buraları herkesten iyi bilirim. Her kayanın bir yan kapısı, her buzun bir fısıltısı var.',
        face: 'happy',
        options: [
          { text: 'Pencereyi açayım, o fısıltıyı duyalım.', to: 'whisperOpen', if: { windowOpen: true } },
          { text: 'Pencere kapalı, sen anlat.', to: 'whisperShut', if: { windowOpen: false } },
          { text: 'Bana bir yuva fısıltısı söyle.', to: 'denWhisper', effect: { happy: 0.1 } },
        ],
      },
      whisperOpen: {
        say: 'Hmm, duyuyorum! Kuzeyde bir kar tepesinin altında sağlam bir kovuk varmış. Al, bu da yol parası.',
        face: 'surprised',
        end: true,
        effect: { prisms: 1, happy: 0.15, note: 'Kutup Tilkisi kuzeyde sağlam bir kar kovuğu duydu', icon: '🦊' },
      },
      whisperShut: { say: 'Cam olmasa seni de yanıma alırdım. Yine de: iyi kar yağıyor, değil mi?', face: 'happy', end: true },
      denWhisper: { say: 'Yuva dediğin kar ve karanlık değildir; içinde biri seni bekliyorsa yuvadır.', face: 'neutral', end: true },
      later: {
        say: 'Düşündüm: yeni yuvayı bulursam eşimin parıltısını giriş kapısına koyacağım. Ne dersin?',
        face: 'sad',
        options: [
          { text: 'Çok güzel olur, yol ışık versin.', to: 'laterLight', effect: { happy: 0.2 } },
          { text: 'Yuva yeter, parıltıya gerek yok.', to: 'laterPlain' },
        ],
      },
      laterLight: {
        say: 'Bak sen! Dilimi bağlıyorsun. Evet: hem kapı, hem hatıra, hem yıldız. Teşekkürler yolcu.',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 1, note: 'Kutup Tilkisi yeni yuvasının kapısına eşinin parıltısını koyacak', icon: '🦊' },
      },
      laterPlain: { say: 'Belki haklısın. Yine de bir köşede saklarım, kimse bilmez.', face: 'neutral', end: true, done: true },
    },
  },
];
