// Nadir yolcu hikâyeleri: starCat, dreamFox, moonOwl, mystery, ghost. Biçim: ../DialogueEngine.js başlığı.
export default [
  // ------------------------------------------------------------------ Yıldız Kedisi
  {
    id: 'starCat',
    name: 'Yıldız Kedisi',
    bio: 'Gökyüzündeki bir takımyıldızın kuyruk yıldızıydı; bir gece aşağı atlayıp kediye dönüştü. Yerini boş bırakan yıldızı geri asmak için Kozmik Durak’a gidiyor.',
    mood: 'neutral',
    greetings: ['Mırr. Yine sen. Kabul, sıcak bir elin var.', 'Bu gece gökyüzüne baktım; boşluk hâlâ orada.', 'Kaptan, minderin en yumuşak köşesi benim. Bilginize.'],
    refuse: ['Şu an yalanıyorum. Sonra.', 'Kuyruğum sana küs.', 'Mırr… hayır.'],
    nodes: {
      start: {
        say: 'Bana öyle bakma, kaptan. Evet, kuyruğum parlıyor. Hayır, lamba değilim.',
        face: 'neutral',
        options: [
          { text: 'Peki neden parlıyor?', to: 'origin' },
          { text: 'Biletiniz var mı, efendim?', to: 'ticket' },
          { text: 'Pencereden yıldızlara bakıyorsun, tanıdık var mı?', to: 'cosmic', if: { biome: 'cosmic' } },
          { text: 'Kediler trene alınmıyor normalde.', to: 'rude', effect: { happy: -0.2, cooldown: 90 } },
        ],
      },
      rude: { say: 'Normalde kediler konuşmaz da. Bu trende normal diye bir şey yok, kaptan.', face: 'angry', end: true },
      ticket: {
        say: 'Bilet mi? Kondüktörünüz bir avuç yıldız tozuna razı oldu. Sanırım o kondüktör sizdiniz, unuttunuz mu?',
        face: 'happy',
        options: [
          { text: 'Hatırlamıyorum ama inanıyorum.', to: 'origin', effect: { happy: 0.1 } },
          { text: 'Yıldız tozu bilet yerine geçmez.', to: 'pay', effect: { happy: -0.05 } },
        ],
      },
      pay: { say: 'Haklısınız. Alın, bir prizma. Ama bilin ki üç yüz yıl önce bu yolun bedeli bir dilekti.', face: 'neutral', end: true, effect: { prisms: 1 } },
      origin: {
        say: 'Ben Avcı takımyıldızının kuyruğundaki küçük yıldızdım. Bir gece yere düşen bir kızın dileğini duyup peşinden atladım.',
        face: 'sad',
        options: [
          { text: 'Ne dilemişti o kız?', to: 'wish' },
          { text: 'Yerin boş kaldı mı yani?', to: 'gap' },
        ],
      },
      wish: {
        say: '“Annem yalnız uyumasın” dedi. Ben de her gece annesinin ayak ucunda uyudum, ta ki kadın yaşlanıp göçene dek.',
        face: 'sad',
        options: [
          { text: 'Çok güzel bir iş yapmışsın.', to: 'proud', effect: { happy: 0.25, flag: 'kind', note: 'Yıldız Kedisi bir dileği gerçekleştirmiş', icon: '⭐', resume: 'back' } },
          { text: 'Yıldızlar dilek tutmaz, saçmalık bu.', to: 'hurt', effect: { happy: -0.2, cooldown: 80 } },
        ],
      },
      proud: { say: 'Bunu biri söylesin diye bekliyordum galiba. Mırr. Şimdi sıra kendi yerime dönmekte.', face: 'happy', end: true },
      hurt: { say: 'Tutmaz mı? Peki kaptan. Sizin dileğinizi duymazdan gelirim o zaman.', face: 'angry', end: true },
      gap: {
        say: 'Boş. Avcı’nın kuyruğu kırk yıldır eksik duruyor. Kozmik Durak’ta biri beni yeniden asacakmış, öyle duydum.',
        face: 'neutral',
        options: [
          { text: 'Gidince seni özleyecekler burada.', to: 'proud', effect: { happy: 0.2, resume: 'back' } },
          { text: 'Kedi olarak kalsan daha iyi değil mi?', to: 'doubt' },
        ],
      },
      doubt: { say: 'Bazen ben de öyle düşünüyorum. Süt, güneş, kucak… Yıldızken bunların hiçbirini bilmezdim.', face: 'sad', end: true, effect: { flag: 'doubt', resume: 'back' } },
      cosmic: {
        say: 'Var. Şuradaki Avcı’yı görüyor musun? Kuyruğunun ucu boş. Orası benim evim.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açayım mı, ışığın ulaşsın?', to: 'signal', if: { windowOpen: false } },
          { text: 'Pencere açık, hadi seslen onlara.', to: 'signal', if: { windowOpen: true } },
        ],
      },
      signal: { say: 'Kuyruğumu üç kez salladım; bak, Avcı göz kırptı! Al bu tozu, kondüktör payı.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 2, note: 'Yıldız Kedisi takımyıldızına işaret verdi', icon: '🌌', resume: 'back' } },
      back: {
        say: 'Düşündüm, kaptan. Yıldız olunca kimse beni kucağına almayacak. Yine de gitmeli miyim?',
        face: 'sad',
        options: [
          { text: 'Git. Gökyüzü de birine sıcaklık verir.', to: 'go', effect: { happy: 0.15 } },
          { text: 'Kal. Burada seni seven biri var.', to: 'stay', effect: { happy: 0.15 } },
        ],
      },
      go: { say: 'Haklısın. Geceleri pencereye bak, kuyruk ucunda göz kırpan ben olacağım.', face: 'happy', end: true, done: true, effect: { note: 'Yıldız Kedisi gökyüzündeki yerine dönmeye karar verdi', icon: '🌠' } },
      stay: { say: 'Öyleyse Avcı biraz daha beklesin. Bu minder benim artık. Mırr.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Yıldız Kedisi trende kalmaya karar verdi', icon: '🐈' } },
    },
  },

  // ------------------------------------------------------------------ Rüya Tilkisi
  {
    id: 'dreamFox',
    name: 'Rüya Tilkisi',
    bio: 'Uyuyanların unuttuğu rüyaları toplayan bir tilki. Çantasında sahibine dönemeyen bir rüya var: küçük bir çocuğun uçmayı öğrendiği rüya.',
    mood: 'happy',
    greetings: ['Tilki selamı, kaptan: bir göz kırpması, bir kuyruk sallaması.', 'Çantam hâlâ rüya kokuyor, sezdin mi?', 'Bugün kimse rüyasını düşürmedi, şaşırtıcı.'],
    refuse: ['Şşt, birinin rüyasını dinliyorum.', 'Tilkiler bazen susar.', 'Sonra, kaptan.'],
    nodes: {
      start: {
        say: 'Kaptan, koridorda bir rüya düşürmüş olabilir misiniz? Hafif bir şey, lavanta kokuyordu.',
        face: 'happy',
        options: [
          { text: 'Rüya düşürülür mü?', to: 'how' },
          { text: 'Çantanda ne taşıyorsun?', to: 'bag' },
          { text: 'Ormana bakıyorsun, burası senin yurdun mu?', to: 'forest', if: { biome: 'forest' } },
          { text: 'Tilkiye güvenilmez derler.', to: 'sly', effect: { happy: -0.15, cooldown: 70 } },
        ],
      },
      sly: { say: 'Derler, derler. Oysa ben bugüne dek hiç kimsenin rüyasını çalmadım; yalnızca düşeni topladım.', face: 'angry', end: true },
      how: {
        say: 'İnsanlar sabah uyanınca rüyalarının çoğunu yatağın kenarına düşürür. Ben de toplayıp sahibine geri götürürüm.',
        face: 'neutral',
        options: [
          { text: 'Hepsini geri götürebiliyor musun?', to: 'lost' },
          { text: 'Benim rüyalarımı da topladın mı?', to: 'mine', effect: { happy: 0.1 } },
        ],
      },
      mine: { say: 'Bir tane. Denizin üstünde bir trenle gidiyordunuz. Gördüğünüz gibi, rüya biraz gerçek oldu.', face: 'happy', end: true, effect: { flag: 'yourDream' } },
      bag: {
        say: 'Tek bir rüya kaldı. Uçmayı öğrenen bir çocuğun rüyası. Sahibini bulamadım, adresi silinmiş.',
        face: 'sad',
        options: [
          { text: 'Sahibi kim olabilir?', to: 'lost' },
          { text: 'Bana göster, belki tanırım.', to: 'show' },
        ],
      },
      lost: {
        say: 'Çocuk büyümüş. Büyüyenlerin rüya adresi değişir. Şimdi bu trende, kırk yaşında bir yolcu olarak oturuyor olabilir.',
        face: 'sad',
        options: [
          { text: 'Vagonları birlikte dolaşalım, bulalım.', to: 'search', effect: { happy: 0.2, flag: 'search', note: 'Rüya Tilkisi kayıp bir rüyanın sahibini arıyor', icon: '🦊', resume: 'found' } },
          { text: 'Bırak, büyükler uçmayı unutmalı.', to: 'cold', effect: { happy: -0.2 } },
        ],
      },
      cold: { say: 'Unutsunlar mı? O zaman neden hâlâ yükseklikten korkarken aşağı bakmak isterler, kaptan?', face: 'sad', end: true },
      show: { say: 'İşte, avucumda: bir çatı, rüzgâr ve kahkaha. Tanıdın mı? Hayır… Peki, aramaya devam.', face: 'neutral', end: true, effect: { resume: 'found' } },
      search: { say: 'Harika! Siz biletleri keserken ben de yolcuların uykusunu koklarım. Bir dahakine haber veririm.', face: 'happy', end: true },
      forest: {
        say: 'Evet! Şu meşelerin altında doğdum. Annem derdi ki orman, kimsenin göremediği rüyaları saklar.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açayım, ormanın kokusu gelsin.', to: 'smell', if: { windowOpen: false } },
          { text: 'Pencere açık, derin bir nefes al.', to: 'smell', if: { windowOpen: true } },
        ],
      },
      smell: { say: 'Islak yaprak, reçine, biraz da annemin kürkü… Teşekkürler kaptan, bu bir rüyadan bile güzel.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Rüya Tilkisi doğduğu ormanı kokladı', icon: '🌲' } },
      found: {
        say: 'Kaptan! Rüyanın sahibini buldum: siz. Çocukken bir çatıdan uçmayı denemişsiniz, hatırlıyor musunuz?',
        face: 'surprised',
        options: [
          { text: 'Evet… Kolumu kırmıştım.', to: 'return', effect: { happy: 0.2 } },
          { text: 'Hayır, o ben olamam.', to: 'keep' },
        ],
      },
      return: { say: 'Al öyleyse, geri veriyorum. Bu gece uçacaksınız, ama bu sefer düşmeden.', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'Rüya Tilkisi kayıp rüyayı kaptana geri verdi', icon: '🪶' } },
      keep: { say: 'Peki. Ben saklarım; belki bir gün hatırlarsınız. Rüyalar sabırlıdır.', face: 'neutral', end: true, done: true, effect: { note: 'Rüya Tilkisi rüyayı saklamaya devam ediyor', icon: '🦊' } },
    },
  },

  // ------------------------------------------------------------------ Ay Baykuşu
  {
    id: 'moonOwl',
    name: 'Ay Baykuşu',
    bio: 'Ay’ın evrelerini sayan yaşlı bir baykuş. Kayıtlarına göre bu gece bir dolunay eksik; kaybolan dolunayı bulmak için trenle doğuya gidiyor.',
    mood: 'neutral',
    greetings: ['Huu. İyi akşamlar, kaptan. Akşam olmasa bile.', 'Kayıtlarımda sizin için bir satır açtım.', 'Ay bugün yüzde kırk iki dolu. Takip ediyorum.'],
    refuse: ['Huu… hesap yapıyorum.', 'Gündüz konuşmam, kural.', 'Sonra, genç adam.'],
    nodes: {
      start: {
        say: 'Huu. Kaptan, saatiniz kaç? Benimkiler Ay’a göre ayarlı, sizinkiler bir şeyleri kaçırıyor gibi.',
        face: 'neutral',
        options: [
          { text: 'Neyi kaçırıyoruz?', to: 'missing' },
          { text: 'Ne yazıyorsun o defterde?', to: 'ledger' },
          { text: 'Gökyüzü aynı anda hem gece hem gündüz, fark ettin mi?', to: 'time', if: { biome: 'time' } },
          { text: 'Baykuşlar uğursuz sayılır.', to: 'omen', effect: { happy: -0.2, cooldown: 90 } },
        ],
      },
      omen: { say: 'Uğursuz olan baykuş değil, kaptan; karanlıkta göremediğiniz şeylerdir. Biz sadece onları görürüz.', face: 'angry', end: true },
      ledger: {
        say: 'Üç yüz on iki yıllık Ay kaydı. Her dolunay, her hilal. Tek bir sayfa eksik: geçen ayın dolunayı.',
        face: 'neutral',
        options: [
          { text: 'Dolunay nasıl kaybolur?', to: 'missing' },
          { text: 'Belki bulutların arkasındaydı.', to: 'clouds' },
        ],
      },
      clouds: { say: 'Bulut Ay’ı örter, silmez. Ben ona baktığım gece gökyüzünde yalnızca yuvarlak bir boşluk vardı.', face: 'sad', end: true, effect: { resume: 'missing' } },
      missing: {
        say: 'Geçen ay dolunay doğmadı. Gelgit şaşırdı, kurtlar sustu. Biri Ay’ı bir kavanoza koymuş olmalı.',
        face: 'surprised',
        options: [
          { text: 'Kim böyle bir şey yapar?', to: 'thief' },
          { text: 'Bulmana yardım ederim.', to: 'help', effect: { happy: 0.2, flag: 'help', note: 'Ay Baykuşu kaybolan dolunayı arıyor', icon: '🌕', resume: 'clue' } },
        ],
      },
      thief: {
        say: 'Yalnız biri, kaptan. Karanlıktan korkan birisi. Ay’ı yastığının altına koyup uyuyan biri.',
        face: 'sad',
        options: [
          { text: 'O zaman onu kızdırmadan geri almalıyız.', to: 'help', effect: { happy: 0.2, resume: 'clue' } },
          { text: 'Bulursak cezalandırırız.', to: 'harsh', effect: { happy: -0.1 } },
        ],
      },
      harsh: { say: 'Huu… Korkuyu ceza iyileştirmez. Ben yine de ararım, sizinle ya da sizsiz.', face: 'sad', end: true },
      help: { say: 'Güzel. Baykuşlar teşekkür etmez ama kaydeder. Adınızı deftere yazdım.', face: 'happy', end: true },
      time: {
        say: 'Ettim. Burada Ay ile Güneş aynı saatte doğuyor. Kayıt tutmanın kâbusu, ama ne güzel bir kâbus.',
        face: 'surprised',
        options: [
          { text: 'Dolunayı bu karmaşada görebilir misin?', to: 'timeMoon' },
          { text: 'Bu manzara için defterine bir sayfa aç.', to: 'timePage', effect: { happy: 0.15 } },
        ],
      },
      timeMoon: { say: 'Görüyorum! Ufkun ucunda soluk bir daire. Kaybolan dolunay buraya, zamanın arasına sıkışmış.', face: 'surprised', end: true, effect: { prisms: 2, flag: 'seenMoon', note: 'Ay Baykuşu kayıp dolunayı Zaman ülkesinde gördü', icon: '🌕', resume: 'clue' } },
      timePage: { say: 'Açtım. Başlık: “Ay ile Güneş’in el sıkıştığı gün.” Altına da sizin adınızı yazdım.', face: 'happy', end: true, effect: { note: 'Ay Baykuşu Zaman ülkesini deftere işledi', icon: '📖' } },
      clue: {
        say: 'Huu. İz buldum, kaptan: arka vagonda bir çocuk yastığına sarılmış uyuyor, yastıktan gümüş bir ışık sızıyor.',
        face: 'surprised',
        options: [
          { text: 'Uyandırmadan Ay’ı geri alalım.', to: 'gentle', effect: { happy: 0.2 } },
          { text: 'Bırak, bu gece onunla kalsın.', to: 'leave', effect: { happy: 0.1 } },
        ],
      },
      gentle: { say: 'Yastığın altına bir fener koydum, Ay’ı aldım. Çocuk karanlıkta kalmayacak, Ay da göğe dönecek.', face: 'happy', end: true, done: true, effect: { prisms: 2, score: 150, note: 'Ay Baykuşu dolunayı yerine taşıdı', icon: '🦉' } },
      leave: { say: 'Bir gecelik bir eksiklik kayıtlara geçer, bir çocuğun korkusu geçmez. Haklısınız. Yarın alırım.', face: 'happy', end: true, done: true, effect: { note: 'Ay Baykuşu dolunayı bir gece daha çocuğa bıraktı', icon: '🌙' } },
    },
  },

  // ------------------------------------------------------------------ Gizemli Yolcu
  {
    id: 'mystery',
    name: 'Gizemli Yolcu',
    bio: 'Yüzünü kukuletasının gölgesinde saklayan bu yolcu, aslında yıllar önce bu treni yapan ustanın torunu. Dedesinin bıraktığı bir anahtarın neyi açtığını arıyor.',
    mood: 'neutral',
    greetings: ['…Kaptan. Anahtar hâlâ cebimde.', 'Bu tren beni tanıyor gibi; kapılar önümde kendiliğinden açılıyor.', 'Gölgede kalmak alışkanlık, kusura bakmayın.'],
    refuse: ['…', 'Şimdi değil.', 'Bazı sorular beklemeli.'],
    nodes: {
      start: {
        say: '…Bu trenin vidalarını sayıyordum. Dört bin yüz on iki. Biri eksik.',
        face: 'neutral',
        options: [
          { text: 'Neden vida sayıyorsunuz?', to: 'why' },
          { text: 'Yüzünüzü görebilir miyim?', to: 'face' },
          { text: 'Neon ışıkları kukuletanızı aydınlatıyor.', to: 'neon', if: { biome: 'neon' } },
          { text: 'Şüpheli davranıyorsunuz, biletinizi görmeliyim.', to: 'suspect', effect: { happy: -0.15, cooldown: 80 } },
        ],
      },
      suspect: { say: 'Bileti olmayan tek yolcu benim, haklısınız. Bu trenin ilk bileti dedemindi; ben onun mirasıyım.', face: 'angry', end: true },
      face: {
        say: 'Göreceğiniz yüz dedeme çok benziyor. Bu trende onu tanıyan biri olursa korkarım ağlar.',
        face: 'sad',
        options: [
          { text: 'Deden kimdi?', to: 'grandpa' },
          { text: 'Tamam, saklı kalsın.', to: 'respect', effect: { happy: 0.15 } },
        ],
      },
      respect: { say: 'Teşekkür ederim. Herkes merak eder, siz ilk saygı duyan oldunuz. Bu, kayda değer.', face: 'happy', end: true, effect: { resume: 'grandpa' } },
      why: {
        say: 'Dedem Usta Halil bu treni elleriyle yaptı. Ölmeden önce bana bir anahtar verdi ve “Eksik vidayı bul” dedi.',
        face: 'neutral',
        options: [
          { text: 'Anahtar neyi açıyor?', to: 'key' },
          { text: 'Usta Halil’i anlatın biraz.', to: 'grandpa' },
        ],
      },
      grandpa: {
        say: 'Sessiz, sabırlı bir adamdı. Her vagona gizli bir şey bıraktığını söylerdi: bir not, bir oyuncak, bir dua.',
        face: 'sad',
        options: [
          { text: 'Birlikte arayalım.', to: 'search', effect: { happy: 0.2, flag: 'search', note: 'Gizemli Yolcu dedesinin trende bıraktıklarını arıyor', icon: '🗝️', resume: 'secret' } },
          { text: 'Bunlar hikâye, trende gizli bölme yok.', to: 'deny', effect: { happy: -0.15 } },
        ],
      },
      deny: { say: 'Siz bu trende kaç yıldır çalışıyorsunuz? Ben ise dedemin nefesini her rayın sesinde duyuyorum.', face: 'angry', end: true },
      key: {
        say: 'Bilmiyorum. Pirinçten, ucu yıldız biçiminde. Kabin panelinde buna uyan bir yuva gördüm sanki.',
        face: 'surprised',
        options: [
          { text: 'Bir dahaki durakta kabine bakalım.', to: 'search', effect: { happy: 0.2, resume: 'secret' } },
          { text: 'Kabine yolcu giremez, üzgünüm.', to: 'rules', effect: { happy: -0.05 } },
        ],
      },
      rules: { say: 'Kural kuraldır. Ama dedem derdi ki kuralları da makine gibi zamanla gevşetmek gerekir.', face: 'neutral', end: true, effect: { resume: 'secret' } },
      search: { say: 'İyi. Siz vagonları bilirsiniz, ben de dedemin el yazısını. Bulduğumda size ilk ben söylerim.', face: 'happy', end: true },
      neon: {
        say: 'Neonun rengi dedemin atölyesini hatırlatıyor; kaynak ışığı da böyle maviydi. Gece yarısına kadar çalışırdı.',
        face: 'sad',
        options: [
          { text: 'Onu özlüyorsunuz.', to: 'miss', effect: { happy: 0.15 } },
          { text: 'Işığı söndüreyim mi, rahatsız oluyorsanız?', to: 'miss', effect: { happy: 0.05 } },
        ],
      },
      miss: { say: 'Özlüyorum. Kukuletayı da bu yüzden çıkarmıyorum; ağladığımı görmeyin diye.', face: 'sad', end: true, effect: { note: 'Gizemli Yolcu dedesini anlattı', icon: '🌃', resume: 'secret' } },
      secret: {
        say: 'Buldum, kaptan. Kabin panelinin arkasında bir zarf: “Treni seven kondüktöre” yazıyor. Size ait.',
        face: 'surprised',
        options: [
          { text: 'Siz açın, sizin dedenizin.', to: 'open', effect: { happy: 0.2 } },
          { text: 'Ben açarım, teşekkürler.', to: 'mine', effect: { happy: 0.1 } },
        ],
      },
      open: { say: '“Bu treni benden sonra seven kim olursa, o benim torunumdur.” Kaptan… demek ki ikimiz kardeşiz.', face: 'happy', end: true, done: true, effect: { prisms: 3, note: 'Usta Halil’in mektubu okundu', icon: '✉️' } },
      mine: { say: 'İçinden eksik vida çıktı, bir de not: “Sıkı tut.” Dedem hep böyle derdi. Kukuletayı indiriyorum artık.', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'Gizemli Yolcu kukuletasını indirdi', icon: '🔩' } },
    },
  },

  // ------------------------------------------------------------------ Hayalet Yolcu
  {
    id: 'ghost',
    name: 'Hayalet Yolcu',
    bio: 'Elli yıl önce bu hatta çalışmış bir şefin hayaleti. Son seferinde bir yolcuya söz verdiği mektubu teslim edemedi; o sözü tutmadan istasyondan ayrılamıyor.',
    mood: 'sad',
    greetings: ['İyi seferler, meslektaş… soğuk bir rüzgârdan ibaretim, ürkme.', 'Raylar hâlâ aynı şarkıyı söylüyor.', 'Bu vagonun lambası benim zamanımda da titrerdi.'],
    refuse: ['…Uzaklara bakıyorum.', 'Hayaletler de yorulur.', 'Biraz sonra, meslektaş.'],
    nodes: {
      start: {
        say: 'Ah, yeni şef sizsiniz. Ben Şef Nurettin. Elli yıl önce bu kompartımanda kaldım, hiç inemedim.',
        face: 'sad',
        options: [
          { text: 'Neden inemediniz?', to: 'why' },
          { text: 'Bu hattı nasıl hatırlıyorsunuz?', to: 'old' },
          { text: 'Buz gibi bir yer, siz de üşüyor musunuz?', to: 'ice', if: { biome: 'ice' } },
          { text: 'Hayalete bilet kesilmez, inin lütfen.', to: 'cold', effect: { happy: -0.2, cooldown: 100 } },
        ],
      },
      cold: { say: 'İnebilseydim çoktan inerdim, evlat. Kapıdan her geçişimde yine buraya dönüyorum.', face: 'angry', end: true },
      old: {
        say: 'Buharın kokusu, çay bardaklarının şıngırtısı, ikinci mevki kavgaları… Ve bir kız: Leyla.',
        face: 'happy',
        options: [
          { text: 'Leyla kimdi?', to: 'leyla' },
          { text: 'Neden inemediğinizi söylemediniz.', to: 'why' },
        ],
      },
      why: {
        say: 'Son seferimde bir yolcu, Leyla, bana bir mektup verdi. “Ankara’da annemin evine bırak” dedi. Tren kaza yaptı.',
        face: 'sad',
        options: [
          { text: 'Mektup hâlâ sizde mi?', to: 'letter' },
          { text: 'Başınız sağ olsun, şef.', to: 'condole', effect: { happy: 0.2 } },
        ],
      },
      leyla: {
        say: 'Kara saçlı, gülerken elini ağzına götüren bir öğretmen. Annesine bir haber yollamak istemişti.',
        face: 'sad',
        options: [
          { text: 'Haberi teslim edebildiniz mi?', to: 'letter' },
          { text: 'Ona âşıktınız, değil mi?', to: 'love' },
        ],
      },
      love: { say: 'Elli yıldır bu soruyu kendime soruyorum. Galiba evet. Ama kimseye söylemedim; size ilk defa.', face: 'sad', end: true, effect: { happy: 0.1, flag: 'love', resume: 'letter' } },
      condole: { say: 'Sağ olun. Hayaletlere başsağlığı dileyen pek olmaz. İçim biraz ısındı.', face: 'happy', end: true, effect: { resume: 'letter' } },
      letter: {
        say: 'Cebimde. Ama sararmış zarfa dokunamıyorum; elim içinden geçiyor. Benim yerime siz teslim eder miydiniz?',
        face: 'sad',
        options: [
          { text: 'Söz veriyorum, teslim edeceğim.', to: 'promise', effect: { happy: 0.3, flag: 'promise', note: 'Şef Nurettin’in elli yıllık mektubu emanet alındı', icon: '✉️', resume: 'peace' } },
          { text: 'Elli yıl geçti, kime teslim edeyim?', to: 'doubt' },
        ],
      },
      doubt: { say: 'Haklısınız, annesi çoktan ölmüştür. Belki torunları… Bilmiyorum. Düşünün, ben buradayım.', face: 'sad', end: true, effect: { resume: 'letter' } },
      promise: { say: 'Bir şef bir şefe söz verirse o söz rayla taşınır. Teşekkür ederim, meslektaş.', face: 'happy', end: true },
      ice: {
        say: 'Üşümem artık. Ama bu beyazlık kaza gecesini hatırlatıyor: kar, sis ve bir düdük sesi.',
        face: 'scared',
        options: [
          { text: 'O gece ne oldu?', to: 'night' },
          { text: 'Burası güvenli, ben dikkat ediyorum.', to: 'safe', effect: { happy: 0.2 } },
        ],
      },
      night: { say: 'Makas donmuştu, tren yanlış hatta geçti. Kimse ölmedi, bir tek ben. Garip, değil mi?', face: 'sad', end: true, effect: { flag: 'night', resume: 'letter' } },
      safe: { say: 'Biliyorum. Makasları sizin gibi dikkatle tutan bir şef görmek içimi rahatlatıyor.', face: 'happy', end: true, effect: { prisms: 1, resume: 'letter' } },
      peace: {
        say: 'Şef, bir rüyada Leyla’yı gördüm. Mektubu okumuş. Gülüyordu, elini yine ağzına götürmüştü.',
        face: 'happy',
        options: [
          { text: 'Artık dinlenebilirsiniz, şef.', to: 'rest', effect: { happy: 0.2 } },
          { text: 'Gitmeden önce bir sefer daha yapın bizimle.', to: 'ride', effect: { happy: 0.1 } },
        ],
      },
      rest: { say: 'Son istasyonda ineceğim. Düdüğü benim için bir kez uzun çalın, olur mu? Elveda, meslektaş.', face: 'happy', end: true, done: true, effect: { prisms: 3, note: 'Şef Nurettin elli yıl sonra huzura kavuştu', icon: '🕊️' } },
      ride: { say: 'Bir sefer daha! Çay bardaklarının sesini bir daha duymak isterim. Sonra giderim, söz.', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'Şef Nurettin son bir sefer için trende kaldı', icon: '👻' } },
    },
  },
];
