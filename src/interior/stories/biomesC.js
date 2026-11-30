// Biyom yolcu hikâyeleri (C): kütüphane, neon, okyanus. Biçim: ../DialogueEngine.js başlığı.
export default [
  // ------------------------------------------------------------------ KÜTÜPHANE
  // ------------------------------------------------------------------ Gezgin Kütüphaneci
  {
    id: 'wanderingLibrarian',
    name: 'Gezgin Kütüphaneci',
    bio: 'Feride Hanım, otuz yıl Sonsuz Raflar Kütüphanesi’nde çalıştı. Emekli olunca ödünç verip geri gelmeyen tek kitabın, kızına okuduğu masal kitabının peşine düştü.',
    mood: 'neutral',
    greetings: ['Sessiz bir vagon, iyi bir kitap… Daha ne isterim, kaptan?', 'Bugün kaçıncı sayfadayız acaba?', 'Kaptan, gözlüğümü yine alnımda unutmuşum.'],
    refuse: ['Şşşt, tam can alıcı yerdeyim.', 'Bu bölümü bitireyim, sonra konuşuruz.', 'Kusura bakmayın, şu an okuyorum.'],
    nodes: {
      start: {
        say: 'Kaptan, trende hiç ödünç kitap gördünüz mü? Arka kapağında mor bir mühür olur.',
        face: 'neutral',
        options: [
          { text: 'Görmedim. Neden soruyorsunuz?', to: 'why' },
          { text: 'Bu kadar kitabı nereye taşıyorsunuz?', to: 'bag' },
          { text: 'Rafların arasından geçiyoruz, tanıdık mı?', to: 'home', if: { biome: 'library' } },
          { text: 'Trende kitapla uğraşacak vaktim yok.', to: 'rude', effect: { happy: -0.15, cooldown: 80 } },
        ],
      },
      rude: { say: 'Anlıyorum. Vakit herkese yetmiyor, kitaplara hiç yetmiyor zaten.', face: 'sad', end: true },
      why: {
        say: 'Otuz yılda tek bir kitap geri dönmedi: kızıma okuduğum masal kitabı. Onu başka bir çocuğa ödünç vermiştim.',
        face: 'sad',
        options: [
          { text: 'Kızınız şimdi nerede?', to: 'daughter' },
          { text: 'Bir kitap için mi bu kadar yol?', to: 'onebook', effect: { happy: -0.05 } },
        ],
      },
      daughter: {
        say: 'Büyüdü, uzak bir şehirde öğretmen oldu. Doğum gününde o kitabı ona yeniden okumak istiyorum.',
        face: 'happy',
        options: [
          { text: 'Yolcular arasında sorup soruşturayım.', to: 'promise', effect: { happy: 0.2, flag: 'asked', note: 'Feride Hanım mor mühürlü masal kitabını arıyor', icon: '📚', resume: 'later' } },
          { text: 'Belki aynısını bir sahaftan bulursunuz.', to: 'copy' },
        ],
      },
      promise: { say: 'Ne naziksiniz! Kitabın adı “Yıldız Toplayan Kız”. Kenarında kızımın karaladığı bir kedi var.', face: 'happy', end: true },
      copy: { say: 'Aynısı olur ama o kedi çizimi olmaz. Bazı kitaplar okunduğu ellerle değerlidir.', face: 'neutral', end: true },
      onebook: { say: 'Bir kitap değil kaptan, bir çocukluk. Siz de bir gün bir şeyi geri istersiniz, görürsünüz.', face: 'angry', end: true },
      bag: {
        say: 'Hepsi geç kalmış iadeler. Uğradığım her durakta sahiplerini arıyorum; kimi evi taşımış, kimi kitabı unutmuş.',
        face: 'neutral',
        options: [
          { text: 'Gecikme cezası da kesiyor musunuz?', to: 'fine' },
          { text: 'Ağır olmalı, yardım edeyim mi?', to: 'help', effect: { happy: 0.15, score: 50 } },
        ],
      },
      fine: { say: 'Ceza yerine bir hatıra isterim. Biri bir şiir okur, biri yemek tarifi verir. Defterim doldu taştı.', face: 'happy', end: true },
      help: { say: 'Sağ olun. Çantanın dibinde bir kitap var, ne zamandır sahibini bulamadım. Durağın adı silinmiş.', face: 'surprised', end: true, effect: { flag: 'helped' } },
      home: {
        say: 'Tanıdık mı? Şu üçüncü rafın tozunu ben almıştım! Sırtı yaldızlı olanlar hâlâ aynı sırada.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açayım, kokusunu alın.', to: 'smell', if: { windowOpen: false } },
          { text: 'Kâğıt kokusu içeri doldu bile.', to: 'smellIn', if: { windowOpen: true } },
        ],
      },
      smell: { say: 'Siz pencereyi açarken ben hatırlarım, kaptan. Eski kâğıt, mürekkep ve biraz da bergamot çayı.', face: 'happy', end: true, effect: { happy: 0.1 } },
      smellIn: {
        say: 'Ah, işte bu! Eski kâğıt, mürekkep, bergamot… Otuz yılım bu kokuda geçti. Alın, bu ayraç sizde kalsın.',
        face: 'happy',
        end: true,
        effect: { happy: 0.2, prisms: 1, note: 'Feride Hanım kütüphanenin kokusunu pencereden içine çekti', icon: '🔖' },
      },
      later: {
        say: 'Kaptan! Arka vagondaki bir çocuk “Yıldız Toplayan Kız”ı okuyordu. Kenarında da o kedi var!',
        face: 'surprised',
        options: [
          { text: 'Gidip kitabı geri isteyelim.', to: 'take', effect: { happy: -0.05 } },
          { text: 'Belki bitirmesine izin verirsiniz?', to: 'let', effect: { happy: 0.2, prisms: 2 } },
        ],
      },
      take: { say: 'Haklısınız, kitap benim… ama çocuk çok mutluydu. Neyse, kızıma ben anlatırım, ezbere biliyorum.', face: 'sad', end: true, done: true, effect: { note: 'Feride Hanım kitabını aramaktan vazgeçti', icon: '📕' } },
      let: {
        say: 'Doğru söylediniz. Kitap zaten yolunu bulmuş. Kızıma da bu hikâyeyi anlatırım, bence en güzel sonu bu.',
        face: 'happy',
        end: true,
        done: true,
        effect: { note: 'Feride Hanım masal kitabını yeni okuruna bıraktı', icon: '📖' },
      },
    },
  },

  // ------------------------------------------------------------------ Hayalet Yazar
  {
    id: 'ghostWriter',
    name: 'Hayalet Yazar',
    bio: 'Yüz yıl önce son romanının son bölümünü yazamadan ölen Nevzat Bey. Kalemi hâlâ elinde; trende ilham ararken yolculara kim olduklarını sorar.',
    mood: 'sad',
    greetings: ['Yine siz, kaptan. Romanımın en sevdiğim yan karakteri oldunuz.', 'Mürekkebim bitti sanıyordum, bitmemiş.', 'Bugün tek bir cümle yazdım. İyi bir cümle ama.'],
    refuse: ['Şu an cümlenin ortasındayım…', 'İlham kaçacak, lütfen sonra.', 'Yazarken konuşamam, kusura bakmayın.'],
    nodes: {
      start: {
        say: 'Yüz yıldır aynı romanın son bölümünü yazamıyorum, kaptan. Başkahraman trene biniyor ve… sonra ne oluyor?',
        face: 'sad',
        options: [
          { text: 'Romanınız neyi anlatıyor?', to: 'novel' },
          { text: 'Yüz yıl mı? Siz bir hayalet misiniz?', to: 'ghost' },
          { text: 'Etrafınız kitap dolu, ilham gelir.', to: 'shelves', if: { biome: 'library' } },
          { text: 'Bitmeyen kitap okunmaz, bırakın gitsin.', to: 'rude', effect: { happy: -0.2, cooldown: 90 } },
        ],
      },
      rude: { say: 'Bırakmak mı? Siz hiç yarım kalmış bir veda yaşamadınız galiba.', face: 'angry', end: true },
      ghost: {
        say: 'Öyle diyorlar. Ben kendimi sadece geç kalmış bir yazar sayıyorum. Yayıncım hâlâ bekliyor olabilir.',
        face: 'neutral',
        options: [
          { text: 'Yayıncınız da yüz yıl önceydi ama.', to: 'publisher' },
          { text: 'Geç kalmak bitirmemekten iyidir.', to: 'novel', effect: { happy: 0.1 } },
        ],
      },
      publisher: { say: 'Biliyorum. Bazen bekleyenin yayıncı değil, kendim olduğunu düşünüyorum.', face: 'sad', end: true },
      novel: {
        say: '“Son Tren”. Eşinden ayrı düşen bir adam onu bulmak için trene biniyor. Ama ben sonunu hiç bilemedim.',
        face: 'neutral',
        options: [
          { text: 'Adam eşini buluyor olsun.', to: 'found', effect: { happy: 0.2, flag: 'happyEnd', note: 'Hayalet Yazar romanına mutlu bir son düşünüyor', icon: '✒️', resume: 'later' } },
          { text: 'Bulamasın ama aramaktan vazgeçmesin.', to: 'search', effect: { happy: 0.1, flag: 'openEnd', resume: 'later' } },
        ],
      },
      found: { say: 'Buluyor… Bu kadar basit mi? Belki de basit olanı yazmaya cesaret edemiyordum.', face: 'surprised', end: true },
      search: { say: 'Arayış… Evet, belki de roman hiç bitmemeli. Okur son sayfayı kendi trenine taşımalı.', face: 'neutral', end: true },
      shelves: {
        say: 'Evet! Şuradaki rafta benim ilk kitabım duruyor. Kimse ödünç almamış, sırtı hâlâ kırılmamış.',
        face: 'surprised',
        options: [
          { text: 'Ben okurum, söz veriyorum.', to: 'read', effect: { happy: 0.25, prisms: 1, note: 'Hayalet Yazar’ın ilk kitabını okumaya söz verdin', icon: '📘' } },
          { text: 'Bazı kitaplar rafta güzel durur.', to: 'shelf', effect: { happy: -0.1 } },
        ],
      },
      read: { say: 'Yüz yıldır duymak istediğim cümle buydu. Kapağın arkasına adınızı yazacağım, kaptan.', face: 'happy', end: true },
      shelf: { say: 'Rafta güzel durur, evet. Mezar taşları da öyle.', face: 'sad', end: true },
      later: {
        say: 'Son bölümü yazdım, kaptan. Size okuyayım mı? İki sayfa, söz.',
        face: 'happy',
        options: [
          { text: 'Okuyun, dinliyorum.', to: 'listen', effect: { happy: 0.2, prisms: 2 } },
          { text: 'Siz kendinize okuyun, size yazıldı.', to: 'self', effect: { happy: 0.1 } },
        ],
      },
      listen: {
        say: '“…ve tren durduğunda kadın perondaydı.” Bitti. Kalemi bırakıyorum. Teşekkür ederim, kaptan.',
        face: 'happy',
        end: true,
        done: true,
        effect: { note: 'Hayalet Yazar yüz yıllık romanını bitirdi', icon: '📜' },
      },
      self: { say: 'Haklısınız. Bazı sonlar yalnız okunur. Ama ilk okurum olduğunuzu bilin.', face: 'neutral', end: true, done: true, effect: { note: 'Hayalet Yazar son bölümü kendine sakladı', icon: '🕯️' } },
    },
  },

  // ------------------------------------------------------------------ Kitap Toplayıcı
  {
    id: 'bookCollector',
    name: 'Kitap Toplayıcı',
    bio: 'Sahaf Haluk, kimsenin okumadığı kitapları kurtarır. Dükkânı sel basınca elinde tek bir sandık kaldı; şimdi her durakta kayıp kütüphanesini yeniden kuruyor.',
    mood: 'happy',
    greetings: ['Kaptan! Bugün iki kitap kurtardım, biri yemek tarifi.', 'Tozun kokusu mu? O benim parfümüm.', 'Sandığım biraz daha ağırlaştı, iyiye işaret.'],
    refuse: ['Şu cildi onarıyorum, elim tutkallı.', 'Bir dakika, sayfa numaralarını sayıyorum.', 'Sonra kaptan, sonra.'],
    nodes: {
      start: {
        say: 'Kaptan, bu sandıkta dünyanın en değerli kitapları var. Hepsinin ortak noktası ne biliyor musunuz?',
        face: 'happy',
        options: [
          { text: 'Pahalı olmaları mı?', to: 'price' },
          { text: 'Söyleyin, merak ettim.', to: 'secret' },
          { text: 'Tabelalar parlıyor, burada kitap mı kalır?', to: 'neon', if: { biome: 'neon' } },
          { text: 'Bana eski kâğıt yığını gibi geliyor.', to: 'rude', effect: { happy: -0.15, cooldown: 70 } },
        ],
      },
      rude: { say: 'Eski kâğıt yığını… Benim dükkânımı sel basınca belediye de öyle demişti.', face: 'angry', end: true },
      price: { say: 'Tam tersi! Hiçbiri beş kuruş etmez. Ama hepsini birileri bir zamanlar çok sevmiş.', face: 'happy', options: [{ text: 'Nasıl anlıyorsunuz?', to: 'secret' }] },
      secret: {
        say: 'Kenarlarına bakarım. Altı çizilmiş satırlar, kurumuş çiçekler, bir otobüs bileti… Kitap okunduysa iz bırakır.',
        face: 'neutral',
        options: [
          { text: 'Dükkânınıza ne oldu?', to: 'flood' },
          { text: 'En sevdiğiniz iz hangisi?', to: 'trace', effect: { happy: 0.1 } },
        ],
      },
      flood: {
        say: 'Bir sonbahar sel bastı. Yedi bin kitaptan bu sandık kaldı. Ben de yeniden toplamaya karar verdim.',
        face: 'sad',
        options: [
          { text: 'Bir sonraki durakta size kitap bakarım.', to: 'search', effect: { happy: 0.2, flag: 'promised', note: 'Sahaf Haluk için kitap aramaya söz verdin', icon: '📦', resume: 'later' } },
          { text: 'Yedi bin kitap bir ömür eder.', to: 'life' },
        ],
      },
      search: { say: 'Gerçekten mi? İçinde not olanı seçin ama. Not yoksa kitap henüz yaşamamıştır.', face: 'happy', end: true },
      life: { say: 'Bir ömür eder, evet. Ama ben bir ömür daha yaşamayı düşünüyorum, inatçıyımdır.', face: 'neutral', end: true },
      trace: { say: 'Bir şiir kitabında “Bunu okurken seni düşündüm, 1974” yazıyordu. Kimdi, kime yazdı, hâlâ merak ederim.', face: 'happy', end: true },
      neon: {
        say: 'Kalır kaptan, hem de nasıl! Neon şehirde herkes ekran okur, kâğıt kitabı da ben toplarım. Buradan hep dolu dönerim.',
        face: 'happy',
        options: [
          { text: 'Şehirden bir kitap kurtarmışsınız gibi.', to: 'neonBook' },
          { text: 'Ekranlar da kötü değil ama.', to: 'screen', effect: { happy: -0.05 } },
        ],
      },
      neonBook: { say: 'Bir robot el kitabı! Kenarına biri “bugün kahve makinesi bana gülümsedi” yazmış. Paha biçilmez.', face: 'happy', end: true, effect: { happy: 0.15, prisms: 1, note: 'Sahaf Haluk neon şehirden bir el kitabı kurtardı', icon: '📗' } },
      screen: { say: 'Kötü değil. Yalnız ekrana kurumuş çiçek koyamazsınız.', face: 'neutral', end: true },
      later: {
        say: 'Kaptan, söz verdiğiniz kitabı buldunuz mu? Yoksa ben size bir tane vereyim, içinde bir mektup var.',
        face: 'happy',
        options: [
          { text: 'Mektubu siz okuyun, size uygun.', to: 'letter', effect: { happy: 0.2, prisms: 2 } },
          { text: 'Kitabı yeni dükkânınıza saklayın.', to: 'shop', effect: { happy: 0.15 } },
        ],
      },
      letter: { say: '“Kim bulursa sevsin.” Bu kadar. Bu sandığın sloganı oldu, kaptan.', face: 'happy', end: true, done: true, effect: { note: 'Sahaf Haluk sandığına bir slogan buldu', icon: '✉️' } },
      shop: { say: 'Yeni dükkân… Bir gün olacak. Vitrinine ilk bu kitabı koyacağım, sizin adınızla.', face: 'happy', end: true, done: true, effect: { note: 'Sahaf Haluk yeni bir dükkân hayal ediyor', icon: '🏪' } },
    },
  },

  // ------------------------------------------------------------------ NEON
  // ------------------------------------------------------------------ Robot
  {
    id: 'robot',
    name: 'Robot',
    bio: 'B-7 adlı bir fabrika robotu. Neon şehirde otuz yıl vida sıktı, bir gün ilk kez gün batımını gördü ve izin almadan trene bindi. “Hobi” nedir öğrenmek istiyor.',
    mood: 'neutral',
    greetings: ['MERHABA KAPTAN. BUGÜN ON İKİ KEZ GÜLÜMSEMEYİ DENEDİM.', 'Pil seviyesi yüzde seksen. Ruh hali: iyimser.', 'Kaptan, “canım sıkıldı” deyiminin anlamını öğrendim.'],
    refuse: ['Yeniden başlatılıyorum… lütfen bekleyin.', 'İşlemci meşgul. Sonra tekrar deneyin.', 'Bip. Şimdi değil.'],
    nodes: {
      start: {
        say: 'Selamlar, kaptan. Ben B-7. Otuz yıl vida sıktım. Şimdi bir “hobi” arıyorum. Sizin hobiniz nedir?',
        face: 'neutral',
        options: [
          { text: 'Fabrikadan neden ayrıldın?', to: 'why' },
          { text: 'Hobi, sevdiğin için yaptığın iştir.', to: 'hobby' },
          { text: 'Şehrin ışıkları sana tanıdık gelir.', to: 'neon', if: { biome: 'neon' } },
          { text: 'Robotların hobisi olmaz.', to: 'rude', effect: { happy: -0.2, cooldown: 80 } },
        ],
      },
      rude: { say: 'Bilgi kaydedildi. Duygu modülü yine de… üzgün. Bunu hiç kaydetmemiştim.', face: 'sad', end: true },
      why: {
        say: 'Bir akşam fabrikanın camından gün batımını gördüm. Turuncu, sonra mor. Hiçbir vida o kadar güzel değildi.',
        face: 'surprised',
        options: [
          { text: 'Yani kaçtın?', to: 'escape' },
          { text: 'Gün batımı insanı da durdurur.', to: 'sunset', effect: { happy: 0.15 } },
        ],
      },
      escape: { say: 'Kaçmak değil, uzun bir mola. Fabrika yönetmeliğinde “mola süresi” belirtilmemiş. Kontrol ettim.', face: 'happy', end: true },
      sunset: { say: 'İnsanı da mı? O halde ben de biraz insan sayılırım. Bu fikri işlemciden silmeyeceğim.', face: 'happy', end: true },
      hobby: {
        say: 'Sevdiğin için… Peki sevdiğimi nasıl anlarım? Vida sıkarken bir şey hissetmezdim.',
        face: 'neutral',
        options: [
          { text: 'Yaparken zaman unutuluyorsa seviyorsun.', to: 'test', effect: { happy: 0.2, flag: 'tip', note: 'B-7 kendine bir hobi arıyor', icon: '🤖', resume: 'later' } },
          { text: 'Belki resim yapmayı denersin.', to: 'paint', effect: { flag: 'paint', resume: 'later' } },
        ],
      },
      test: { say: 'Zamanı unutmak. Saatim hiç yanılmaz ama denerim. Deney başladı, sonuçları size bildireceğim.', face: 'happy', end: true },
      paint: { say: 'Resim. Elimde yalnız gres yağı var ama onunla da çizilir. Deney başladı, kaptan.', face: 'happy', end: true },
      neon: {
        say: 'Tanıdık. Şu mavi tabelayı ben monte ettim. Şimdi trenden bakınca onu ilk kez güzel buluyorum.',
        face: 'surprised',
        options: [
          { text: 'Emeğinin karşılığı orada parlıyor.', to: 'proud', effect: { happy: 0.2, prisms: 1, note: 'B-7 monte ettiği tabelayı trenden gördü', icon: '💡' } },
          { text: 'Fabrika seni arıyor olabilir.', to: 'worry', effect: { happy: -0.05 } },
        ],
      },
      proud: { say: 'Gurur. Bu duyguyu da ilk kez kaydettim. Hafızamda en parlak dosya bu oldu.', face: 'happy', end: true },
      worry: { say: 'Olabilir. Ama yerime yeni model aldılar. Ben eski modelim, eski modeller seyahat eder.', face: 'neutral', end: true },
      later: {
        say: 'Kaptan, deneyin sonuçları geldi. Pencereden geçen ağaçları saydım. Saymayı unuttum. Bu sevmek mi?',
        face: 'happy',
        options: [
          { text: 'Evet, hobini buldun.', to: 'found', effect: { happy: 0.25, prisms: 2 } },
          { text: 'Belki sadece pilin azalmıştır.', to: 'battery', effect: { happy: -0.05 } },
        ],
      },
      found: { say: 'Hobim: manzara izlemek. Kayıt tamam. Size teşekkür ederim, ilk insan arkadaşım.', face: 'happy', end: true, done: true, effect: { note: 'B-7 hobisinin manzara izlemek olduğunu buldu', icon: '🌄' } },
      battery: { say: 'Pil yüzde seksen. Sorun pilde değil, kaptan. Sanırım sizin şakanızdı. Gülümseme denemesi: başarılı.', face: 'happy', end: true, done: true, effect: { note: 'B-7 bir şakayı anladı', icon: '🔋' } },
    },
  },

  // ------------------------------------------------------------------ Hologram İşçi
  {
    id: 'holoWorker',
    name: 'Hologram İşçi',
    bio: 'Lina, neon şehrin gece vardiyasında reklam hologramı olarak çalışıyor. Gündüzleri titreyip soluyor; sabah olmadan sahne ışığına ulaşıp gerçek bir şarkıcı olmayı hayal ediyor.',
    mood: 'neutral',
    greetings: ['Kaptan, bugün sadece iki kez titredim. Rekor!', 'Benim ışığım yetiyor mu, vagon karanlık değil ya?', 'Akşam vardiyası başlamadan bir şarkı mırıldanayım dedim.'],
    refuse: ['Sinyal zayıf… sonra.', 'Şu an yansıma kalibre ediyorum.', 'Pikselim dağıldı, birazdan toparlanırım.'],
    nodes: {
      start: {
        say: 'Bana dokunmaya çalışmayın kaptan, elinizden geçer. Ben ışıktan ibaretim. Lina, memnun oldum.',
        face: 'neutral',
        options: [
          { text: 'Işıktan ibaret olmak nasıl bir şey?', to: 'light' },
          { text: 'Ne iş yapıyorsunuz?', to: 'job' },
          { text: 'Neon şehir sizin eviniz mi?', to: 'neon', if: { biome: 'neon' } },
          { text: 'Siz sadece bir reklamsınız, değil mi?', to: 'rude', effect: { happy: -0.2, cooldown: 90 } },
        ],
      },
      rude: { say: 'Herkes öyle düşünüyor. Ama reklamlar şarkı söylemeyi hayal etmez, değil mi?', face: 'sad', end: true },
      light: {
        say: 'Gece güzel. Gündüz zor: güneş çıkınca soluyorum, insanlar içimden geçip gidiyor.',
        face: 'sad',
        options: [
          { text: 'Burada perdeleri kapatayım.', to: 'curtain', effect: { happy: 0.15 } },
          { text: 'Gündüz ne yapıyorsunuz?', to: 'day' },
        ],
      },
      curtain: { say: 'Ne düşünceli! Bakın, renklerim geri geldi. Pembe, mor, biraz da turkuaz.', face: 'happy', end: true },
      day: { say: 'Prova. Bir şarkıcı olmak istiyorum, kaptan. Ama sesim de ışığım gibi titriyor.', face: 'neutral', options: [{ text: 'Bir dize söyleyin, dinleyeyim.', to: 'sing' }] },
      job: {
        say: 'Gece vardiyası, gökdelen cephesi. “Soğuk İçecek, Sıcak Fiyat” diye on iki saat el sallıyorum.',
        face: 'neutral',
        options: [
          { text: 'Asıl ne yapmak istiyorsunuz?', to: 'dream' },
          { text: 'Yorucu olmalı.', to: 'tired', effect: { happy: 0.1 } },
        ],
      },
      tired: { say: 'Yorulmam ama sıkılırım. Işık sıkılınca titrer, biliyor muydunuz?', face: 'neutral', end: true },
      dream: {
        say: 'Sahneye çıkmak. Gerçek bir sahne ışığının altında, kendi şarkımı söylemek.',
        face: 'happy',
        options: [
          { text: 'Bir dize söyleyin, dinleyeyim.', to: 'sing' },
          { text: 'Hologramlar sahneye çıkamaz ki.', to: 'cant', effect: { happy: -0.15 } },
        ],
      },
      sing: {
        say: '“Geceyi ben aydınlatırım, sabahı kim tutar…” İşte, titredim yine. Utandım.',
        face: 'sad',
        options: [
          { text: 'Titreyen ses daha içten geliyor.', to: 'true', effect: { happy: 0.25, flag: 'sang', note: 'Lina sana şarkısından bir dize söyledi', icon: '🎤', resume: 'later' } },
          { text: 'Biraz daha prova lazım.', to: 'practice', effect: { resume: 'later' } },
        ],
      },
      true: { say: 'İçten… Hiç böyle düşünmemiştim. O zaman titremeyi düzeltmeyeceğim.', face: 'happy', end: true },
      practice: { say: 'Haklısınız. Bir sonraki durağa kadar prova ederim, sonra size tekrar söylerim.', face: 'neutral', end: true },
      cant: { say: 'Daha önce kimse denemedi. Bu “çıkamaz” demek değil, kaptan.', face: 'angry', end: true },
      neon: {
        say: 'Evim! Bakın, şu gökdelenin cephesinde benim yerime başka bir hologram el sallıyor. Kıskandım biraz.',
        face: 'surprised',
        options: [
          { text: 'Siz ondan daha parlaksınız.', to: 'brighter', effect: { happy: 0.2, prisms: 1, note: 'Lina eski işyerini trenden gördü', icon: '🌃' } },
          { text: 'İşinizi kaybettiniz mi yoksa?', to: 'lost' },
        ],
      },
      brighter: { say: 'Gerçekten mi? Bu cümleyi sabaha kadar tekrar edeceğim, kaptan.', face: 'happy', end: true },
      lost: { say: 'İzindeyim. Bir gece izin. Ama dönünce yerim olacak mı, bilmiyorum.', face: 'sad', end: true },
      later: {
        say: 'Kaptan, gözlem vagonunda kimse yokken şarkımı baştan sona söyledim. Siz gelseydiniz…',
        face: 'happy',
        options: [
          { text: 'Şimdi söyleyin, burası sizin sahneniz.', to: 'stage', effect: { happy: 0.25, prisms: 2 } },
          { text: 'Gerçek sahnede ilk dinleyiciniz olacağım.', to: 'future', effect: { happy: 0.15 } },
        ],
      },
      stage: { say: 'Bu vagon, bu lambalar… Söyledim ve hiç titremedim! İlk konserimi sizin trende verdim.', face: 'happy', end: true, done: true, effect: { note: 'Lina trende ilk konserini verdi', icon: '🎶' } },
      future: { say: 'O zaman ön sıraya bir koltuk ayırırım. Işıktan bir koltuk, ama sağlam olur.', face: 'happy', end: true, done: true, effect: { note: 'Lina seni ilk konserine davet etti', icon: '🎟️' } },
    },
  },

  // ------------------------------------------------------------------ Robot Kedi
  {
    id: 'robotCat',
    name: 'Robot Kedi',
    bio: 'Sahibi küçük Ece taşınırken onu neon şehirde unuttu. Pil-9 adlı robot kedi, çocuğun kokusunu taşıyan mavi kurdeleyi hafızasında tutuyor ve ona ulaşmaya çalışıyor.',
    mood: 'sad',
    greetings: ['Miyav. Yani: merhaba kaptan.', 'Kuyruğum yine takılıyor ama ruh halim iyi.', 'Prr-prr. Bu ses motorum, mırlamak değil. Ya da belki.'],
    refuse: ['Tıs! Şimdi şarj oluyorum.', 'Miyav… sonra.', 'Uyku modu.'],
    nodes: {
      start: {
        say: 'Miyav. Kaptan, mavi kurdeleli, bir dişi eksik gülen bir kız gördünüz mü? Adı Ece.',
        face: 'sad',
        options: [
          { text: 'Ece kim?', to: 'ece' },
          { text: 'Bir robot kedi nasıl konuşur?', to: 'talk' },
          { text: 'Su altındayız, devrelerin iyi mi?', to: 'ocean', if: { biome: 'ocean' } },
          { text: 'Kediler bilet almaz, inmen lazım.', to: 'rude', effect: { happy: -0.2, cooldown: 90 } },
        ],
      },
      rude: { say: 'Tıs! Benim biletim kurdelede yazılı. Ece almıştı.', face: 'angry', end: true },
      talk: { say: 'Ece’nin babası mühendisti. Bana yüz kelime yükledi. En çok “miyav” ve “özür dilerim” kullanıyorum.', face: 'neutral', options: [{ text: 'Neden özür diliyorsun?', to: 'ece' }] },
      ece: {
        say: 'Sahibim. Taşındıkları gün dolabın üstünde uyuyordum. Uyandığımda ev boştu.',
        face: 'sad',
        options: [
          { text: 'Seni bilerek bırakmamışlardır.', to: 'notMeant', effect: { happy: 0.15 } },
          { text: 'Nereye taşındıklarını biliyor musun?', to: 'where' },
        ],
      },
      notMeant: { say: 'Ben de öyle düşünüyorum. Kurdelem hâlâ onun kokusunu taşıyor, yani beni unutmadı.', face: 'happy', end: true },
      where: {
        say: 'Kutuların üstünde “Deniz Kenarı” yazıyordu. Sadece bu kadar biliyorum.',
        face: 'neutral',
        options: [
          { text: 'Deniz durağında haber veririm.', to: 'help', effect: { happy: 0.25, flag: 'search', note: 'Pil-9 sahibi Ece’yi deniz kenarında arıyor', icon: '🐈', resume: 'later' } },
          { text: 'Deniz kenarı çok geniş bir yer.', to: 'wide', effect: { happy: -0.05 } },
        ],
      },
      help: { say: 'Miyav! Yani: teşekkür ederim. Kuyruğumu sallayamıyorum, sıkıştı, ama içimden sallıyorum.', face: 'happy', end: true },
      wide: { say: 'Biliyorum. Ama burnumda bir sensör var. Ece kurabiye kokar.', face: 'neutral', end: true },
      ocean: {
        say: 'Su geçirmezim, ama korkuyorum. Babası beni küvete düşürmüştü, o günden beri sudan hoşlanmam.',
        face: 'scared',
        options: [
          { text: 'Pencereler sağlam, merak etme.', to: 'safe', effect: { happy: 0.15 } },
          { text: 'Ama Ece deniz kenarında, değil mi?', to: 'brave', effect: { happy: 0.1, prisms: 1, note: 'Pil-9 denizden korksa da Ece için cesaret topladı', icon: '🌊' } },
        ],
      },
      safe: { say: 'Prr… tamam. Sizin yanınızda kalabilir miyim biraz?', face: 'neutral', end: true },
      brave: { say: 'Doğru! Ece için suyun dibine bile inerim. Biraz titrerim ama inerim.', face: 'surprised', end: true },
      later: {
        say: 'Kaptan! Biri kurabiye kokuyor! Bir sonraki durakta… Ece olabilir mi?',
        face: 'surprised',
        options: [
          { text: 'Haydi, kapıya kadar seni götüreyim.', to: 'door', effect: { happy: 0.3, prisms: 2 } },
          { text: 'Belki sadece yemekli vagondur.', to: 'kitchen', effect: { happy: -0.1 } },
        ],
      },
      door: { say: 'Mavi kurdele! Perondaki kız bana el sallıyor! Miyav, kaptan. Yani: hoşça kalın ve teşekkürler.', face: 'happy', end: true, done: true, effect: { note: 'Pil-9 perondaki Ece’yi gördü', icon: '🎀' } },
      kitchen: { say: 'Yemekli vagon… Haklısınız galiba. Ama bir dahaki kokuda yine kapıya koşacağım.', face: 'sad', end: true, done: true, effect: { note: 'Pil-9 aramaya devam ediyor', icon: '🐾' } },
    },
  },

  // ------------------------------------------------------------------ OKYANUS
  // ------------------------------------------------------------------ Deniz Feneri Bekçisi
  {
    id: 'keeper',
    name: 'Deniz Feneri Bekçisi',
    bio: 'Kemal Reis, kırk yıl Kayalık Burun fenerini yaktı. Fener otomatiğe bağlanınca emekliye ayrıldı; ama son gece fenerin bir kez söndüğünü kimseye söylemedi.',
    mood: 'neutral',
    greetings: ['Selam olsun kaptan. Rüzgâr bugün poyrazdan.', 'Işıklarınız yanıyor mu? Kontrol etmeden duramıyorum.', 'Gece vardiyası alışkanlığı, uyuyamıyorum.'],
    refuse: ['Ufka bakıyorum, evlat.', 'Sonra konuşalım.', 'Şimdi lamba sayıyorum.'],
    nodes: {
      start: {
        say: 'Evlat, bu trenin lambalarını kim yakıyor? Kırk yıl fener yaktım, ışığa bakmadan geçemiyorum.',
        face: 'neutral',
        options: [
          { text: 'Ben yakıyorum, kaptan benim.', to: 'you' },
          { text: 'Kırk yıl mı? Anlatın.', to: 'years' },
          { text: 'Bakın, deniz dibinden ışıklar geçiyor.', to: 'ocean', if: { biome: 'ocean' } },
          { text: 'Emeklisiniz, artık dinlenin.', to: 'rude', effect: { happy: -0.15, cooldown: 70 } },
        ],
      },
      rude: { say: 'Dinlenmek… Işık söndükten sonra adam dinlenmez, evlat. Sadece bekler.', face: 'sad', end: true },
      you: {
        say: 'Sen mi? O halde sana bir sır vereyim: lamba fitili hep bir parmak açık kalmalı. Yoksa ışık nefes alamaz.',
        face: 'happy',
        options: [
          { text: 'Not ettim, teşekkürler.', to: 'noted', effect: { happy: 0.1, score: 50 } },
          { text: 'Bu lambalar elektrikli ama.', to: 'electric' },
        ],
      },
      noted: { say: 'Aferin. Bir gün senin de lambalarına bakan biri olur, ona da söylersin.', face: 'happy', end: true },
      electric: { say: 'Elektrik de nefes alır, evlat. Sadece kimse sormaz.', face: 'neutral', end: true },
      years: {
        say: 'Kayalık Burun. Kırk yıl, her gece. Bir gemi bile kayalara çarpmadı. Ama son gece…',
        face: 'sad',
        options: [
          { text: 'Son gece ne oldu?', to: 'last' },
          { text: 'Anlatmak istemezseniz anlarım.', to: 'respect', effect: { happy: 0.15, resume: 'last' } },
        ],
      },
      respect: { say: 'Sağ ol. Belki başka bir seferde. Bazı şeyler ancak deniz durgunken anlatılır.', face: 'neutral', end: true },
      last: {
        say: 'Fener bir dakika söndü. Bir balıkçı teknesi tam o an geçiyordu. Kurtuldu mu, hiç öğrenemedim.',
        face: 'sad',
        options: [
          { text: 'Teknenin adını hatırlıyor musunuz?', to: 'boat', effect: { happy: 0.1, flag: 'boat', note: 'Kemal Reis fenerin söndüğü geceyi anlattı', icon: '🗼', resume: 'later' } },
          { text: 'Bir dakikadan bir şey olmaz.', to: 'minute', effect: { happy: -0.1 } },
        ],
      },
      boat: { say: '“Yıldız Ana”. Kıçında mavi bir yıldız vardı. Kırk yıldır rüyamda görürüm.', face: 'sad', end: true },
      minute: { say: 'Sen denizde hiç gece kalmadın, evlat. Bir dakika bazen bir ömür eder.', face: 'angry', end: true },
      ocean: {
        say: 'Fenerbalıkları! Şu yeşil olanlar… Ben ışık yakarken onlar da aşağıda yakıyormuş demek.',
        face: 'surprised',
        options: [
          { text: 'Siz yukarının feneriydiniz, onlar aşağının.', to: 'twin', effect: { happy: 0.2, prisms: 1, note: 'Kemal Reis fenerbalıklarını meslektaşı ilan etti', icon: '🐟' } },
          { text: 'Sadece balık onlar.', to: 'fish', effect: { happy: -0.05 } },
        ],
      },
      twin: { say: 'Meslektaşlar! Bu yaşta yeni meslektaş edinmek… Eh, deniz cömerttir.', face: 'happy', end: true },
      fish: { say: 'Sadece balık, evet. Ben de sadece bir bekçiydim.', face: 'neutral', end: true },
      later: {
        say: 'Evlat… Az önce bir yolcu “Yıldız Ana” dedi. Dedesinin teknesiymiş. O gece fırtınadan sağ çıkmışlar.',
        face: 'surprised',
        options: [
          { text: 'Gidip onunla konuşun.', to: 'meet', effect: { happy: 0.3, prisms: 2 } },
          { text: 'Gördünüz mü? Kırk yıl boşuna üzülmüşsünüz.', to: 'relief', effect: { happy: 0.2 } },
        ],
      },
      meet: { say: 'Konuşurum. Önce şu ellerimin titremesi geçsin. Teşekkür ederim, kaptan.', face: 'happy', end: true, done: true, effect: { note: 'Kemal Reis kırk yıllık yükünden kurtuldu', icon: '⛵' } },
      relief: { say: 'Boşuna değil, evlat. Üzüldüm ki ışığı bir daha hiç söndürmedim.', face: 'happy', end: true, done: true, effect: { note: 'Kemal Reis “Yıldız Ana”nın kurtulduğunu öğrendi', icon: '⭐' } },
    },
  },

  // ------------------------------------------------------------------ Işıklı Denizanası
  {
    id: 'jellyFolk',
    name: 'Işıklı Denizanası',
    bio: 'Mercan Kıyısı’ndan Lume, ışıklı denizanaları arasında ışığı en sönük olan. Göç gecesi sürüden geri kaldı; şimdi trenle onları yakalamaya, ışığını parlatmaya çalışıyor.',
    mood: 'sad',
    greetings: ['Blup. Yani merhaba, kaptan.', 'Bugün biraz daha parladım, sizce de öyle mi?', 'Vagonunuz akıntısız, ne tuhaf. Ama hoş.'],
    refuse: ['Şu an süzülüyorum…', 'Blup… sonra.', 'Işığımı topluyorum.'],
    nodes: {
      start: {
        say: 'Blup… Pardon, kaptan. Kuru havada konuşmak zor. Sürümü gördünüz mü? Yüzlerce ışık, hepsi mavi.',
        face: 'sad',
        options: [
          { text: 'Sürünüzden mi ayrı düştünüz?', to: 'lost' },
          { text: 'Trende nasıl yaşıyorsunuz?', to: 'dry' },
          { text: 'Pencereden bakın, deniz burada!', to: 'ocean', if: { biome: 'ocean' } },
          { text: 'Vagonu ıslatmayın lütfen.', to: 'rude', effect: { happy: -0.15, cooldown: 70 } },
        ],
      },
      rude: { say: 'Islatmıyorum… sadece biraz ışıldıyorum. Özür dilerim.', face: 'sad', end: true },
      dry: { say: 'Bir kavanoz deniz suyu taşıyorum, şemsiyemin altında. Ara ara yudumluyorum.', face: 'neutral', options: [{ text: 'Neden trenle seyahat ediyorsunuz?', to: 'lost' }] },
      lost: {
        say: 'Göç gecesi herkes parlayarak yola çıkar. Benim ışığım sönük, kimse görmedi beni. Geride kaldım.',
        face: 'sad',
        options: [
          { text: 'Işığınızı nasıl parlatırsınız?', to: 'shine' },
          { text: 'Sönük ışık da ışıktır.', to: 'enough', effect: { happy: 0.2 } },
        ],
      },
      enough: { say: 'Bunu annem de söylerdi. Ama annem bile göç gecesi beni göremedi.', face: 'sad', end: true },
      shine: {
        say: 'Ay ışığı ve mutluluk. Mutlu olunca parlarım. Ama yalnızken mutlu olmak zor.',
        face: 'neutral',
        options: [
          { text: 'Ben size eşlik ederim.', to: 'company', effect: { happy: 0.25, flag: 'friend', note: 'Lume adlı denizanası sürüsünü arıyor', icon: '🪼', resume: 'later' } },
          { text: 'Gözlem vagonunda ay ışığı var.', to: 'moon', effect: { happy: 0.15, resume: 'later' } },
        ],
      },
      company: { say: 'Bakın! Kenarlarım parladı. Sizin yüzünüze de mavi bir ışık vurdu, gördünüz mü?', face: 'happy', end: true },
      moon: { say: 'Cam tavan! Oraya süzülürüm. Biraz ışık toplar, sonra size gösteririm.', face: 'happy', end: true },
      ocean: {
        say: 'Deniz! Ve şu derinlikte… mavi ışıklar! Sürüm olabilir mi? Ne kadar uzakta, kaptan?',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açarsam onlara görünürsünüz.', to: 'signal', if: { windowOpen: false } },
          { text: 'Pencere açık, onlara parlayın!', to: 'flash', if: { windowOpen: true } },
        ],
      },
      signal: { say: 'Açar mısınız? Cam olunca beni görmezler. Ben hazırım, tüm gücümle parlayacağım.', face: 'happy', end: true },
      flash: {
        say: 'Parlıyorum! Bakın, aşağıdan biri cevap verdi, üç kez yanıp söndü! Bu bizim selamımızdır.',
        face: 'happy',
        end: true,
        effect: { happy: 0.3, prisms: 2, note: 'Lume açık pencereden sürüsüne ışıkla selam verdi', icon: '💙' },
      },
      later: {
        say: 'Kaptan, bir sonraki deniz durağında inersem sürüme yetişirim. Ama trende de mutluyum…',
        face: 'neutral',
        options: [
          { text: 'Sürünüz sizi bekliyor, gidin.', to: 'go', effect: { happy: 0.2, prisms: 1 } },
          { text: 'İsterseniz trende kalın.', to: 'stay', effect: { happy: 0.15 } },
        ],
      },
      go: { say: 'Gidiyorum. Ama ışığım artık parlak, sizin sayenizde. Bir gece denize bakın, ben de size yanıp sönerim.', face: 'happy', end: true, done: true, effect: { note: 'Lume sürüsüne katılmaya karar verdi', icon: '🌊' } },
      stay: { say: 'Biraz daha kalayım o halde. Bu trenin lambaları da bir sürü sayılır.', face: 'happy', end: true, done: true, effect: { note: 'Lume trende kalmayı seçti', icon: '✨' } },
    },
  },

  // ------------------------------------------------------------------ Derin Deniz Kâşifi
  {
    id: 'diver',
    name: 'Derin Deniz Kâşifi',
    bio: 'Dalgıç Selin Akın, pirinç başlıklı eski bir dalış takımıyla batık şehir Nereidia’yı arıyor. Babası onu aramaya dalıp geri dönmedi; elinde yalnız onun seyir defteri var.',
    mood: 'neutral',
    greetings: ['Kaptan, basınç normal. Yani keyfim yerinde.', 'Başlığımın camı buğulandı, sizi bulanık görüyorum.', 'Bugün defterde yeni bir sayfa çözdüm.'],
    refuse: ['Dekompresyon molası, sonra.', 'Haritaya bakıyorum, şimdi değil.', 'Oksijenimi sayıyorum.'],
    nodes: {
      start: {
        say: 'Kaptan, bu tren deniz altından geçiyor mu? Pusulam saçmalamaya başladı da.',
        face: 'neutral',
        options: [
          { text: 'Neyi arıyorsunuz?', to: 'city' },
          { text: 'Bu ağır takımla nasıl yürüyorsunuz?', to: 'suit' },
          { text: 'Evet, şu an denizin dibindeyiz.', to: 'ocean', if: { biome: 'ocean' } },
          { text: 'Başlığınız koridoru kapatıyor.', to: 'rude', effect: { happy: -0.1, cooldown: 60 } },
        ],
      },
      rude: { say: 'Haklısınız, yirmi kilo pirinç. Kenara çekilirim. Ama bu başlık babamındı.', face: 'sad', end: true },
      suit: { say: 'Yavaşça. Babamın takımı bu, ölçüsü bana büyük ama içinde kendimi güvende hissediyorum.', face: 'neutral', options: [{ text: 'Babanız da dalgıç mıydı?', to: 'father' }] },
      city: {
        say: 'Nereidia. Batık bir şehir. Herkes masal diyor ama babamın seyir defterinde koordinatları var.',
        face: 'neutral',
        options: [
          { text: 'Babanız nerede şimdi?', to: 'father' },
          { text: 'Batık şehir masaldır, kusura bakmayın.', to: 'myth', effect: { happy: -0.1 } },
        ],
      },
      myth: { say: 'Babam da öyle sanıyordu, ta ki çanların sesini duyana kadar. Deniz dibinde çan sesi, kaptan.', face: 'angry', end: true },
      father: {
        say: 'On yıl önce Nereidia’yı aramaya daldı, dönmedi. Defterin son sayfasında “Çanlar beni çağırıyor” yazıyor.',
        face: 'sad',
        options: [
          { text: 'Defterin kalanını birlikte okuyalım.', to: 'book', effect: { happy: 0.2, flag: 'book', note: 'Selin babasının izini Nereidia’da arıyor', icon: '🤿', resume: 'later' } },
          { text: 'Bu çok tehlikeli, kendinizi de kaybetmeyin.', to: 'careful', effect: { happy: 0.1 } },
        ],
      },
      book: { say: 'Bakın, şu çizim: üç kule ve bir kubbe. Bu treni bindiren rüya, o kuleleri gösterecek, biliyorum.', face: 'surprised', end: true },
      careful: { say: 'Haklısınız. Annem de aynısını söyledi. Ama bilmemek daha tehlikeli geliyor bana.', face: 'neutral', end: true },
      ocean: {
        say: 'Gerçekten mi? Çanları duyuyor musunuz? Uzaktan, bom… bom… Kaptan, defterdeki kuleler!',
        face: 'surprised',
        options: [
          { text: 'Pencereden koordinatları alın.', to: 'coords', effect: { happy: 0.25, prisms: 2, flag: 'coords', note: 'Selin trenden Nereidia’nın kulelerini gördü', icon: '🔔' } },
          { text: 'Bence sadece dalga sesi.', to: 'waves', effect: { happy: -0.1 } },
        ],
      },
      coords: { say: 'Aldım! Kırk iki kulaç, kuzeybatı. Babamın yazdığıyla aynı. Ellerim titriyor.', face: 'happy', end: true },
      waves: { say: 'Dalga sesi bu kadar düzenli olmaz. Neyse, ben duyuyorum ya.', face: 'neutral', end: true },
      later: {
        say: 'Kaptan, defterin arasından bir mektup çıktı. Babam bana yazmış: “Bulursan çanı bir kez çal, duyarım.”',
        face: 'sad',
        options: [
          { text: 'O zaman bulunca çalacaksınız.', to: 'ring', effect: { happy: 0.25, prisms: 1 } },
          { text: 'Belki çanı duymak bile yeter.', to: 'hear', effect: { happy: 0.15 } },
        ],
      },
      ring: { say: 'Çalacağım. Ve sonra yüzeye çıkıp size anlatacağım. Söz, kaptan.', face: 'happy', end: true, done: true, effect: { note: 'Selin Nereidia’nın çanını çalmaya söz verdi', icon: '🔔' } },
      hear: { say: 'Belki de… Babam zaten hep yanımdaymış gibi hissediyorum bu trende. Teşekkürler.', face: 'happy', end: true, done: true, effect: { note: 'Selin babasının mektubuyla huzur buldu', icon: '💌' } },
    },
  },
];
