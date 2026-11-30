// Biyom yolcu hikâyeleri (D): origami, zaman ve volkan biyomlarının yolcuları. Biçim: ../DialogueEngine.js başlığı.
export default [
  // ------------------------------------------------------------------ ORİGAMİ
  // ------------------------------------------------------------------ Kâğıt Sanatçısı
  {
    id: 'paperArtist',
    name: 'Kâğıt Sanatçısı',
    bio: 'Selin, Kâğıt Vadisi’nde atölyesi olan bir origami ustası. Ustası Hoca Kenji ölmeden önce ona tek bir kat izi kalmış yarım bir turna bıraktı. Selin o turnayı nasıl bitireceğini çözemiyor.',
    mood: 'neutral',
    greetings: ['Kaptan! Bugün bir kurbağa katladım, zıplıyor da.', 'Kâğıdın kokusunu sever misiniz? Ben bayılırım.', 'Turnam hâlâ çantamda, rahat yolculuk ediyor.'],
    refuse: ['Şu an bir köşeyi hizalıyorum, kusura bakmayın.', 'Bir dakika… parmaklarım kat izini kaybetmesin.', 'Sonra konuşalım kaptan.'],
    nodes: {
      start: {
        say: 'Merhaba kaptan. Dizlerimdeki kâğıt kırıntılarına bakmayın; trende bile elim durmuyor.',
        face: 'neutral',
        options: [
          { text: 'Ne katlıyorsunuz?', to: 'crane' },
          { text: 'Bu kadar kâğıdı nereden buluyorsunuz?', to: 'paper' },
          { text: 'Dışarıdaki kâğıt dağlarını siz mi yaptınız?', to: 'valley', if: { biome: 'origami' } },
          { text: 'Kırıntıları yere dökmeyin lütfen.', to: 'rude', effect: { happy: -0.1 } },
        ],
      },
      rude: { say: 'Haklısınız, toplarım. Ama biraz kırıntı, emeğin işaretidir; siz de bunu bilirsiniz.', face: 'sad', end: true },
      paper: {
        say: 'Eski mektuplardan. İnsanlar okuyup attıkları mektupları bana getirir, ben de onlara kanat veririm.',
        face: 'happy',
        options: [
          { text: 'Mektupları okuyor musunuz?', to: 'letters' },
          { text: 'Ne güzel bir fikir.', to: 'nice', effect: { happy: 0.1 } },
        ],
      },
      letters: { say: 'Hiç okumam. Sırrı katların arasında saklı kalsın isterim. Kâğıt anlatmak isterse kendi anlatır.', face: 'neutral', end: true },
      nice: { say: 'Teşekkür ederim. Bir annenin oğluna yazdığı mektuptan bir güvercin yaptım geçen hafta; uçtu gitti.', face: 'happy', end: true },
      crane: {
        say: 'Turna. Ama bu benim değil, ustam Hoca Kenji’nin. Ölmeden önce yarım bıraktı, tek bir kat izi kaldı.',
        face: 'sad',
        options: [
          { text: 'Neden bitirmediniz?', to: 'why' },
          { text: 'Ustanız için başınız sağ olsun.', to: 'condole', effect: { happy: 0.15 } },
        ],
      },
      condole: {
        say: 'Sağ olun. Bana kâğıdı yırtmadan sabretmeyi o öğretti. Ama bu son katı nasıl yapacağımı söylemeden gitti.',
        face: 'sad',
        options: [
          { text: 'Belki bilerek size bıraktı.', to: 'meant', effect: { happy: 0.2, flag: 'meant', note: 'Selin, ustasının yarım turnasını bitirmeye karar verdi', icon: '🕊️', resume: 'later' } },
          { text: 'Bir kat yüzünden bu kadar dertlenmeyin.', to: 'dismiss', effect: { happy: -0.15, cooldown: 80 } },
        ],
      },
      why: {
        say: 'Yanlış katlarsam ustamın son işini bozarım diye korkuyorum. Kâğıt bir kez kırıştı mı, geri dönmez.',
        face: 'scared',
        options: [
          { text: 'Belki bilerek size bıraktı.', to: 'meant', effect: { happy: 0.2, flag: 'meant', note: 'Selin, ustasının yarım turnasını bitirmeye karar verdi', icon: '🕊️', resume: 'later' } },
          { text: 'O zaman hiç dokunmayın, öyle kalsın.', to: 'keep', effect: { happy: -0.05 } },
        ],
      },
      dismiss: { say: 'Bir kat… Sizin için öyle tabii. Ben biraz yalnız kalayım.', face: 'angry', end: true },
      keep: { say: 'Belki de haklısınız. Ama yarım bir turna hiç uçamaz, kaptan. Bunu da biliyorum.', face: 'sad', end: true },
      meant: { say: 'Bunu hiç düşünmemiştim. Son kat bir sınav olabilir… Bir sonraki durağa kadar cesaretimi toplayacağım.', face: 'surprised', end: true },
      valley: {
        say: 'Ben değil, keşke! Bu vadiyi yüz yıl önce bin usta birlikte katlamış. Şu tepedeki kule ustamın atölyesiydi.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açayım, daha iyi görün.', to: 'valleyOpen', if: { windowOpen: false } },
          { text: 'Pencere açık, rüzgârı hissediyor musunuz?', to: 'valleyWind', if: { windowOpen: true } },
        ],
      },
      valleyOpen: { say: 'Çok naziksiniz. Kulenin çatısı hâlâ ustamın katladığı gibi duruyor. İçim ısındı.', face: 'happy', end: true, effect: { happy: 0.15 } },
      valleyWind: { say: 'Hissediyorum. Kâğıt rüzgârı hışırdar, bilir misiniz? Bu ses bana çocukluğumu hatırlatıyor. Alın, bir yıldız katladım size.', face: 'happy', end: true, effect: { happy: 0.15, prisms: 1, note: 'Selin pencereden ustasının atölyesini gördü', icon: '🗻' } },
      later: {
        say: 'Kaptan, son katı yaptım! Ama turna kanat açınca kâğıdın içinde ustamın el yazısı çıktı. Ne yazıyor, okur musunuz?',
        face: 'surprised',
        options: [
          { text: 'Yüksek sesle okuyayım mı?', to: 'read', effect: { happy: 0.2 } },
          { text: 'Bu size yazılmış, siz okuyun.', to: 'self', effect: { happy: 0.15 } },
        ],
      },
      read: { say: '“Selin, artık usta sensin.” Demek biliyormuş… Turnayı uçuruyorum, gözlerinizi ayırmayın.', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'Selin’in yarım turnası tamamlandı ve uçtu', icon: '🕊️' } },
      self: { say: '“Selin, artık usta sensin.” Ağlıyor muyum? Galiba evet. Teşekkürler kaptan, iyi ki sordunuz.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Selin ustasının son notunu okudu', icon: '📜' } },
    },
  },

  // ------------------------------------------------------------------ Origami Tilki
  {
    id: 'origamiFox',
    name: 'Origami Tilki',
    bio: 'Kâğıttan katlanmış, kendi kendine canlanmış bir tilki. Adını Kıvrım koymuş. Bir gece yağmurda ıslandı ve kuyruğunun yarısı açıldı; o günden beri katlanmayı bilen birini arıyor.',
    mood: 'neutral',
    greetings: ['Kıvrım burada, hâlâ kuru ve dik!', 'Hışır hışır… selam kaptan.', 'Kuyruğumu kimseye göstermem, size gösterdim ama.'],
    refuse: ['Kulaklarımı katlıyorum, sonra gel.', 'Hışş… uyuyorum.', 'Şimdi olmaz kaptan.'],
    nodes: {
      start: {
        say: 'Hışır hışır… Korkmayın, ısırmam. Ben Kıvrım. Kâğıttan bir tilkiyim ama inadım gerçek.',
        face: 'neutral',
        options: [
          { text: 'Kuyruğuna ne oldu?', to: 'tail' },
          { text: 'Nasıl canlandın?', to: 'alive' },
          { text: 'Dışarıda senin gibi tilkiler koşuyor!', to: 'pack', if: { biome: 'origami' } },
          { text: 'Kâğıt tilki trende mi? Bilet nerede?', to: 'ticket', effect: { happy: -0.05 } },
        ],
      },
      ticket: { say: 'Bilet mi? Ben bir biletten katlandım kaptan. Tepeden tırnağa biletim zaten.', face: 'happy', end: true },
      alive: {
        say: 'Bir çocuk beni katladı, yatağının yanına koydu. Sabah olunca kalktım, pencereden atladım. Neden, bilmiyorum.',
        face: 'surprised',
        options: [
          { text: 'O çocuğu özlüyor musun?', to: 'kid' },
          { text: 'Belki rüyası seni canlandırdı.', to: 'dream', effect: { happy: 0.1 } },
        ],
      },
      kid: { say: 'Adı Deniz’di. Beni her gece dizinde gezdirirdi. Bir gün döneceğim, söz verdim.', face: 'sad', end: true },
      dream: { say: 'Rüya mı… Öyleyse bu tren beni ona geri götürebilir mi? Düşüneceğim bunu.', face: 'surprised', end: true },
      tail: {
        say: 'Yağmura yakalandım. Kuyruğumun katları açıldı, artık sarkıyor. Katlanmayı bilen biri olsa düzeltirdi.',
        face: 'sad',
        options: [
          { text: 'Trende bir kâğıt sanatçısı var.', to: 'artist', effect: { happy: 0.15, flag: 'artist' } },
          { text: 'Ben de deneyebilirim.', to: 'try' },
        ],
      },
      artist: {
        say: 'Gerçekten mi? Ama ya kuyruğumu baştan katlarsa ve ben ben olmazsam?',
        face: 'scared',
        options: [
          { text: 'Sen kuyruğundan ibaret değilsin.', to: 'brave', effect: { happy: 0.2, note: 'Kıvrım kuyruğunu onarmaya cesaret etti', icon: '🦊', resume: 'later' } },
          { text: 'Korkuyorsan böyle kal.', to: 'stay', effect: { happy: -0.1, cooldown: 60 } },
        ],
      },
      try: {
        say: 'Sizin elleriniz kalın ama sıcak. Hadi bakalım… Ay! Yanlış kat oldu, kulağım çift oldu!',
        face: 'surprised',
        options: [
          { text: 'Özür dilerim, düzelteyim.', to: 'fix', effect: { happy: 0.1 } },
          { text: 'İki kulak daha iyi duyar.', to: 'joke', effect: { happy: 0.05 } },
        ],
      },
      fix: { say: 'Tamam, eski haline döndü. Siz en iyisi treni sürün kaptan, kâğıdı ustalara bırakalım.', face: 'happy', end: true },
      joke: { say: 'Hah! Haklısınız, şimdi lokomotifin düdüğünü üç vagon öteden duyuyorum.', face: 'happy', end: true },
      brave: { say: 'Haklısınız. Tilki olmak inattır, katlar değil. Sanatçıyı bulacağım.', face: 'happy', end: true },
      stay: { say: 'Hıh. Korkmuyorum ki. Sadece… dikkatliyim.', face: 'angry', end: true },
      pack: {
        say: 'Kardeşlerim! Kâğıt tilkiler yalnızca dolunayda koşar. Bu gece dolunay demek. Pencereden seslenebilir miyim?',
        face: 'surprised',
        options: [
          { text: 'Pencere açık, seslen bakalım.', to: 'howl', if: { windowOpen: true } },
          { text: 'Önce pencereyi açayım.', to: 'wait', if: { windowOpen: false } },
        ],
      },
      howl: { say: 'Auuu… hışır! Cevap verdiler! Teşekkürler kaptan, al bu katlanmış yıldızı.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Kıvrım kâğıt tilki sürüsüne seslendi', icon: '🌕' } },
      wait: { say: 'Bekliyorum! Kulaklarımı dikiyorum, sesleri kaçırmak istemem.', face: 'neutral', end: true },
      later: {
        say: 'Kaptan, bakın! Kuyruğum yeniden kıvrıldı. Sanatçı abla üstüne bir de küçük yıldız katladı. Sizce yakışmış mı?',
        face: 'happy',
        options: [
          { text: 'Çok yakışmış, gerçek bir tilki gibisin.', to: 'proud', effect: { happy: 0.2 } },
          { text: 'Eskisi daha iyiydi.', to: 'meh', effect: { happy: -0.1 } },
        ],
      },
      proud: { say: 'Gerçek bir tilki! Bunu Deniz’e de anlatacağım. Hışır hışır, teşekkürler.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Kıvrım’ın kuyruğu onarıldı', icon: '🦊' } },
      meh: { say: 'Öyle mi düşünüyorsunuz? Neyse, ben beğendim. Kuyruk benim, karar da benim.', face: 'neutral', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ Kâğıt Robot
  {
    id: 'paperRobot',
    name: 'Kâğıt Robot',
    bio: 'Bir mühendislik öğrencisinin bitirme projesi olarak kartondan yapıldı: KR-7. Proje notu “yetersiz” geldi ve atıldı. Çöp kutusundan çıkıp yollara düştü; ne işe yaradığını kanıtlamak istiyor.',
    mood: 'neutral',
    greetings: ['KR-7 rapor veriyor: yolculuk normal.', 'Bugün iki kez su döküldü, iki kez kaçtım. Başarı oranı yüzde yüz.', 'Merhaba, kaptan birimi.'],
    refuse: ['Sistem güncelleniyor. Lütfen bekleyin.', 'Hata 404: sohbet modu kapalı.', 'Şarj oluyorum, sonra.'],
    nodes: {
      start: {
        say: 'Bip. Kimlik tespiti: kaptan. Ben KR-7. Kartondan yapıldım ama kalibrasyonum hassastır.',
        face: 'neutral',
        options: [
          { text: 'Seni kim yaptı?', to: 'maker' },
          { text: 'Ne işe yarıyorsun?', to: 'purpose' },
          { text: 'Dışarıdaki kâğıt kuleleri tanıyor musun?', to: 'towers', if: { biome: 'origami' } },
          { text: 'Yağmur yağarsa ne yaparsın?', to: 'rain' },
        ],
      },
      rain: { say: 'Panik protokolü devreye girer: koşarım ve şemsiye ararım. Bu konuyu açmayalım, lütfen.', face: 'scared', end: true },
      maker: {
        say: 'Elif adında bir öğrenci. Beni bitirme projesi olarak yaptı. Hoca “yetersiz” dedi, ben de çöpe atıldım.',
        face: 'sad',
        options: [
          { text: 'Yetersiz olan senin değil, notun.', to: 'kind', effect: { happy: 0.2 } },
          { text: 'Belki gerçekten eksiklerin vardı.', to: 'harsh', effect: { happy: -0.15, cooldown: 70 } },
        ],
      },
      harsh: { say: 'Analiz ediliyor… Bu cümle işlemcimi yordu. Bir süre sessiz kalacağım.', face: 'sad', end: true },
      kind: {
        say: 'Bu cümleyi belleğime kaydettim. Kalıcı olarak. Elif’e bir gün iyi bir haber götürmek istiyorum.',
        face: 'happy',
        options: [
          { text: 'Trende bana yardım eder misin?', to: 'help', effect: { flag: 'helper', note: 'KR-7 trende yardımcı olmayı teklif etti', icon: '🤖', resume: 'later' } },
          { text: 'Ne haberi götüreceksin?', to: 'news' },
        ],
      },
      news: { say: 'Yaptığı robotun bir trende işe yaradığını. Bunu duyarsa belki yine bir şeyler yapar.', face: 'neutral', end: true },
      purpose: {
        say: 'Orijinal görevim: masadaki kalemleri boyuna göre dizmek. Ama bunu artık kimse istemiyor.',
        face: 'sad',
        options: [
          { text: 'Trende bana yardım eder misin?', to: 'help', effect: { flag: 'helper', note: 'KR-7 trende yardımcı olmayı teklif etti', icon: '🤖', resume: 'later' } },
          { text: 'Kalemleri dizmek de önemli bir iş.', to: 'pens', effect: { happy: 0.1 } },
        ],
      },
      pens: { say: 'Teşekkür ederim. Kabinin kalemliğini dizdim, boydan boya. Gördünüz mü?', face: 'happy', end: true },
      help: { say: 'Kabul edildi! Görev: biletleri boyuna göre dizmek. Dur… biletlerin hepsi aynı boyda. Başka görev bulacağım.', face: 'surprised', end: true },
      towers: {
        say: 'Tanıyorum. O kulelerin her katı birbirine dayanıyor; tek kat çekilse hepsi yıkılır. Ben de öyleyim.',
        face: 'neutral',
        options: [
          { text: 'Hepimiz biraz öyleyiz.', to: 'all', effect: { happy: 0.15, prisms: 1, note: 'KR-7 kâğıt kuleleri seyretti', icon: '🗼' } },
          { text: 'O kuleler dayanıklı görünüyor.', to: 'strong' },
        ],
      },
      all: { say: 'Bu ilginç bir veri. İnsanlar da kartondan mı? Hayır… ama yıkılınca birbirine dayanıyorlar.', face: 'surprised', end: true },
      strong: { say: 'Dayanıklılar çünkü kimse onları çöpe atmadı. Neyse. İyi yolculuklar.', face: 'neutral', end: true },
      later: {
        say: 'Kaptan, rapor: üç yolcunun bavulunu taşıdım, bir çocuğu güldürdüm. Bunu Elif’e yazmalı mıyım?',
        face: 'happy',
        options: [
          { text: 'Mutlaka yaz, gurur duyacaktır.', to: 'write', effect: { happy: 0.2 } },
          { text: 'Önce biraz daha başarı topla.', to: 'more' },
        ],
      },
      write: { say: 'Mektup yazılıyor: “Sevgili Elif, ben yetersiz değilim.” Gönder tuşuna bastım. Teşekkürler kaptan.', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'KR-7 yapımcısı Elif’e mektup yazdı', icon: '✉️' } },
      more: { say: 'Mantıklı. Veri setimi genişleteceğim. Ama bir gün mutlaka yazacağım.', face: 'neutral', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ ZAMAN
  // ------------------------------------------------------------------ Saat Ustası
  {
    id: 'clockmaker',
    name: 'Saat Ustası',
    bio: 'Usta Hayri, Kapalıçarşı’da kırk yıl saat tamir etti. Karısı Nermin’in ölümünden sonra dükkândaki bütün saatler aynı dakikada durdu. Hayri o dakikayı yeniden yürütecek bir zemberek arıyor.',
    mood: 'neutral',
    greetings: ['Saatiniz kaç, kaptan? Bakayım, iki dakika ileri.', 'Tik tak… bugün güzel çalışıyorum.', 'Hoş geldiniz evladım.'],
    refuse: ['Bir zembereği kuruyorum, şimdi değil.', 'Saniyeleri sayıyorum, kaçırmayayım.', 'Sonra evladım, sonra.'],
    nodes: {
      start: {
        say: 'Kaptan, trenin saati üç dakika geri, haberiniz olsun. Kusura bakmayın, mesleki alışkanlık.',
        face: 'neutral',
        options: [
          { text: 'Siz saat ustası mısınız?', to: 'craft' },
          { text: 'Elinizdeki cep saati durmuş galiba.', to: 'stopped' },
          { text: 'Dışarıda saatler geriye dönüyor!', to: 'backwards', if: { biome: 'time' } },
          { text: 'Trenin saatine karışmayın.', to: 'rude', effect: { happy: -0.1 } },
        ],
      },
      rude: { say: 'Haklısınız, kaptan sizsiniz. Ama geç kalmak da size kalır.', face: 'neutral', end: true },
      craft: {
        say: 'Kırk yıl Kapalıçarşı’da çalıştım. Bir saatin sesinden neresinin bozuk olduğunu bilirim.',
        face: 'happy',
        options: [
          { text: 'Trenin sesi nasıl?', to: 'train' },
          { text: 'Neden dükkânı bıraktınız?', to: 'stopped' },
        ],
      },
      train: { say: 'Sağlıklı. Yalnız arka vagonun tekerleği biraz topallıyor. Durakta bir baktırın.', face: 'neutral', end: true },
      stopped: {
        say: 'Bu saat karım Nermin’indi. Öldüğü gece dükkândaki bütün saatler aynı dakikada durdu: üçü on geçe.',
        face: 'sad',
        options: [
          { text: 'Başınız sağ olsun, Hayri Usta.', to: 'condole', effect: { happy: 0.15 } },
          { text: 'Bu bir tesadüf olmalı.', to: 'chance', effect: { happy: -0.1 } },
        ],
      },
      chance: { say: 'Kırk saat, aynı dakika… Siz buna tesadüf mü diyorsunuz? Peki, öyle olsun.', face: 'angry', end: true, effect: { cooldown: 60 } },
      condole: {
        say: 'Sağ olun. O dakikayı yeniden yürütecek bir zemberek arıyorum. Derler ki zaman diyarında satılırmış.',
        face: 'sad',
        options: [
          { text: 'Bulursanız saati yine kurar mısınız?', to: 'wind', effect: { flag: 'search', note: 'Hayri Usta durmuş saati için zemberek arıyor', icon: '⏱️', resume: 'later' } },
          { text: 'Belki saatin durması daha iyidir.', to: 'letgo' },
        ],
      },
      wind: { say: 'Kuracağım. Saat yürüsün ki ben de yürüyeyim. Bir durakta inip çarşıya bakacağım.', face: 'neutral', end: true },
      letgo: { say: 'Bunu kimse söylememişti. Durmuş bir saat de doğru zamanı günde iki kez gösterir… Düşüneceğim.', face: 'surprised', end: true },
      backwards: {
        say: 'Görüyorum! Burada akrep yelkovanı kovalıyor. Bakın, şu kule saati tam üçü on geçeyi gösteriyor.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açayım, sesini duyun.', to: 'bell', if: { windowOpen: false } },
          { text: 'Çan sesi geliyor, dinleyin.', to: 'bellOpen', if: { windowOpen: true } },
        ],
      },
      bell: { say: 'Lütfen. Kulağım bu sesi yıllardır bekliyor.', face: 'neutral', end: true },
      bellOpen: { say: 'Bu ses… Nermin’in saatiyle aynı tonda çalıyor. Alın şu dişliyi, uğur getirir.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Hayri Usta zaman kulesinin çanını dinledi', icon: '🔔' } },
      later: {
        say: 'Kaptan! Çarşıdan bir zemberek buldum. Taktım, saat yürüyor. Ama şimdi ne yapacağımı bilemiyorum.',
        face: 'surprised',
        options: [
          { text: 'Dükkânınızı yeniden açın.', to: 'shop', effect: { happy: 0.2 } },
          { text: 'Saati bir torununuza verin.', to: 'gift', effect: { happy: 0.15 } },
        ],
      },
      shop: { say: 'Haklısınız. Nermin olsa “kepenkleri kaldır Hayri” derdi. Dönünce ilk işim bu olacak.', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'Hayri Usta dükkânını yeniden açmaya karar verdi', icon: '🕰️' } },
      gift: { say: 'Torunum Ece saatleri sever. Ona veririm, zaman onunla yürüsün. Sağ olun kaptan.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Hayri Usta Nermin’in saatini torununa verecek', icon: '⏱️' } },
    },
  },

  // ------------------------------------------------------------------ Zaman Gezgini
  {
    id: 'timeTraveler',
    name: 'Zaman Gezgini',
    bio: 'Doktor Leyla Aksoy, 2187 yılından gelen bir fizikçi. Kendi geleceğini değiştirmek için geçmişe döndü ama dönüş cihazı bozuldu. Kendi küçüklüğüne bir mektup bırakmak istiyor.',
    mood: 'neutral',
    greetings: ['Bugün 1 Aralık… ya da 3 Mart. Takvimim yine karıştı.', 'Kaptan, sizi yüz yıl sonra da hatırlayacaklar.', 'Cihaz hâlâ bozuk ama keyfim yerinde.'],
    refuse: ['Hesap yapıyorum, bir dakika.', 'Zaman çizelgemi düzeltiyorum, sonra konuşalım.', 'Şimdi değil, lütfen.'],
    nodes: {
      start: {
        say: 'Kaptan, size tuhaf bir soru soracağım: bugün hangi yıldayız? Cevap vermeden önce düşünün, önemli.',
        face: 'neutral',
        options: [
          { text: 'Neden soruyorsunuz?', to: 'why' },
          { text: 'Bileğinizdeki o cihaz ne?', to: 'device' },
          { text: 'Dışarıda zaman akmıyor gibi.', to: 'frozen', if: { biome: 'time' } },
          { text: 'Şaka mı yapıyorsunuz?', to: 'joke', effect: { happy: -0.05 } },
        ],
      },
      joke: { say: 'Keşke. Ama merak etmeyin, sizi rahatsız etmem. Sadece takvimime bakıyorum.', face: 'neutral', end: true },
      why: {
        say: 'Çünkü ben 2187’den geliyorum. Fizikçiyim. Geçmişe bir hatayı düzeltmeye geldim ama geri dönemiyorum.',
        face: 'sad',
        options: [
          { text: 'Hangi hatayı?', to: 'mistake' },
          { text: 'Buna inanmamı mı bekliyorsunuz?', to: 'doubt', effect: { happy: -0.1 } },
        ],
      },
      doubt: { say: 'Hayır, beklemiyorum. İnanmayan herkes gibi siz de haklısınız. Ama trenin saati üç dakika geri, bilmiş olun.', face: 'neutral', end: true },
      device: {
        say: 'Kronometre. Beni yıllar arasında taşıyordu. Son yolculukta kısa devre yaptı, şimdi yalnızca saat söylüyor.',
        face: 'sad',
        options: [
          { text: 'Tamir edilemez mi?', to: 'repair' },
          { text: 'Neden yolculuğa çıktınız?', to: 'mistake' },
        ],
      },
      repair: { say: 'Bir saat ustası gerekir ama 2187’nin saat ustası değil, bu çağın ustası. Trende biri var mı acaba?', face: 'surprised', end: true, effect: { flag: 'needsFix' } },
      mistake: {
        say: 'On iki yaşındayken fizik olimpiyatından çekildim, korktum. Bütün hayatım o korkuyla şekillendi.',
        face: 'sad',
        options: [
          { text: 'Ama yine de fizikçi olmuşsunuz.', to: 'became', effect: { happy: 0.15 } },
          { text: 'Küçüklüğünüze ne söylemek isterdiniz?', to: 'letter', effect: { happy: 0.2, flag: 'letter', note: 'Leyla küçüklüğüne bir mektup yazmak istiyor', icon: '✉️', resume: 'later' } },
        ],
      },
      became: { say: 'Evet, ama hep bir adım geriden. Belki de mesele hatayı silmek değil, onunla barışmak. Bunu ilk kez düşünüyorum.', face: 'surprised', end: true },
      letter: { say: '“Korkman normal, ama yine de dene.” Bu kadar. Bir sonraki durakta mektubu postaya vereceğim.', face: 'happy', end: true },
      frozen: {
        say: 'Doğru gözlem. Burada saniyeler katmanlar halinde duruyor. Şu kuşa bakın, aynı kanat çırpışında asılı kalmış.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açarsam ne olur?', to: 'openWin', if: { windowOpen: false } },
          { text: 'Pencere açık, sesler de duruyor mu?', to: 'silence', if: { windowOpen: true } },
        ],
      },
      openWin: { say: 'Kötü bir şey olmaz, merak etmeyin. Ama içeriye biraz durgun zaman girer; birkaç saniye herkes yavaşlar.', face: 'neutral', end: true },
      silence: { say: 'Dinleyin… Hiçbir şey. Bu, evrenin nefesini tuttuğu yer. Alın şu kristali, buradan bir hatıra.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Leyla durmuş zamanı pencereden dinledi', icon: '⌛' } },
      later: {
        say: 'Kaptan, mektubu gönderdim. Kronometre bir an titredi; sanırım geleceğim değişti. Korkmalı mıyım?',
        face: 'scared',
        options: [
          { text: 'Belki geleceğiniz artık daha cesur.', to: 'brave', effect: { happy: 0.2 } },
          { text: 'Bunu yapmamalıydınız.', to: 'regret', effect: { happy: -0.1 } },
        ],
      },
      brave: { say: 'Daha cesur bir Leyla… Hoşuma gitti. Hangi yılda olursam olayım, bu trenin bir gün sefere çıkacağını biliyorum.', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'Leyla’nın geleceği değişti', icon: '🌠' } },
      regret: { say: 'Belki. Ama pişman olacağım bir şeyi yapmak, hiçbir şey yapmamaktan iyidir. Bunu da küçük Leyla’ya yazmalıydım.', face: 'neutral', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ Eski Dönem Yolcusu
  {
    id: 'oldEraTraveler',
    name: 'Eski Dönem Yolcusu',
    bio: 'Muallim Rıfat Efendi, 1908’de Selanik’ten İstanbul’a giden bir trene bindi ve kendini rüya treninde buldu. Cebinde nişanlısı Fahriye Hanım’a yazdığı, bir türlü gönderemediği bir mektup var.',
    mood: 'neutral',
    greetings: ['Selâmünaleyküm efendim, afiyettesiniz inşallah.', 'Vapur gibi süzülüyor bu tren, maşallah.', 'Saatinizi tutuşunuz pek mükemmel, kaptan efendi.'],
    refuse: ['Müsaadenizle, biraz dalgınım.', 'Hele bir nefes alayım, sonra konuşuruz.', 'Şimdi lütfen, beni mazur görün.'],
    nodes: {
      start: {
        say: 'Efendim, affınıza sığınarak sorayım: bu katar Haydarpaşa’ya mı gidiyor? Biletimde Selanik yazıyor da.',
        face: 'surprised',
        options: [
          { text: 'Bu rüya treni, efendim.', to: 'dream' },
          { text: 'Biletiniz hangi yılın?', to: 'year' },
          { text: 'Şu saat kulelerine bakın, tanıdık mı?', to: 'clocks', if: { biome: 'time' } },
          { text: 'Haydarpaşa yok, başka durak yok.', to: 'blunt', effect: { happy: -0.1 } },
        ],
      },
      blunt: { say: 'Öyle mi… Pekâlâ. O halde beklerim, beklemek de bir yolculuktur.', face: 'sad', end: true },
      year: {
        say: 'Bin üç yüz yirmi dört. Yani bin dokuz yüz sekiz. Meşrutiyet ilan edildi, şehirde bayram var. Siz duymadınız mı?',
        face: 'happy',
        options: [
          { text: 'Ne iş yaparsınız, efendim?', to: 'job' },
          { text: 'Bu çok eski bir tarih.', to: 'old' },
        ],
      },
      old: { say: 'Eski mi? Bana dün gibi geliyor. Demek ki zaman, katarın vagonları gibi birbirine eklenmiş.', face: 'surprised', end: true },
      dream: {
        say: 'Rüya treni mi? Sübhanallah. O halde Fahriye’ye yazdığım mektubu belki burada gönderebilirim.',
        face: 'surprised',
        options: [
          { text: 'Fahriye Hanım kim?', to: 'fahriye' },
          { text: 'Mektubu bana verin, iletirim.', to: 'give', effect: { happy: 0.2, flag: 'letter', note: 'Rıfat Efendi mektubunu kaptana emanet etti', icon: '✉️', resume: 'later' } },
        ],
      },
      job: {
        say: 'Muallimim, efendim. Selanik’te çocuklara hesap ve hendese okutuyorum. İstanbul’a nişanlıma gidiyordum.',
        face: 'happy',
        options: [
          { text: 'Nişanlınız sizi bekliyor mu?', to: 'fahriye' },
          { text: 'Öğretmenlik güzel bir meslek.', to: 'teach', effect: { happy: 0.1 } },
        ],
      },
      teach: { say: 'Öyledir. Bir çocuğa harf öğretmek, ona yeni bir pencere açmak demektir. Lakin şimdi ben pencereye bakıyorum.', face: 'happy', end: true },
      fahriye: {
        say: 'Fahriye Hanım, Üsküdar’da oturur. Ona “geliyorum” diye mektup yazdım ama gönderemeden trene bindim.',
        face: 'sad',
        options: [
          { text: 'Mektubu bana verin, iletirim.', to: 'give', effect: { happy: 0.2, flag: 'letter', note: 'Rıfat Efendi mektubunu kaptana emanet etti', icon: '✉️', resume: 'later' } },
          { text: 'Belki mektuba gerek kalmadan varırsınız.', to: 'arrive' },
        ],
      },
      arrive: { say: 'İnşallah, efendim. Ama gönül, insanın kendinden önce varmasını ister.', face: 'neutral', end: true },
      give: { say: 'Allah razı olsun. Mektup lavanta kokar, Fahriye onu tanır. Muhafaza edin, rica ederim.', face: 'happy', end: true },
      clocks: {
        say: 'Bu kuleler… Selanik’teki Saat Kulesi’ne benziyor. Lakin akrepleri ters dönüyor. Ne garip bir diyar.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açayım, havasını alın.', to: 'air', if: { windowOpen: false } },
          { text: 'Pencere açık, rüzgârı hissediyor musunuz?', to: 'wind', if: { windowOpen: true } },
        ],
      },
      air: { say: 'Lütfen. Uzun zamandır dışarı bakmadım, efendim.', face: 'neutral', end: true },
      wind: { say: 'Hissediyorum. Bu rüzgâr Selanik rıhtımının kokusunu getirdi. Şu eski mecidiyeyi kabul buyurun.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Rıfat Efendi saat kulelerinde memleketini gördü', icon: '🕌' } },
      later: {
        say: 'Kaptan efendi, mektubumu ilettiniz mi? Dün gece rüyamda Fahriye’yi gördüm, elinde lavanta kokulu bir zarf vardı.',
        face: 'surprised',
        options: [
          { text: 'İlettim, sizi bekliyor.', to: 'waits', effect: { happy: 0.25 } },
          { text: 'Henüz fırsat olmadı.', to: 'notyet', effect: { happy: -0.05 } },
        ],
      },
      waits: { say: 'Elhamdülillah. O halde hangi yılda inersem ineyim, bir yerde buluşacağız. Hakkınızı helal edin, kaptan efendi.', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'Rıfat Efendi’nin mektubu Fahriye Hanım’a ulaştı', icon: '💌' } },
      notyet: { say: 'Zararı yok. Yüz yıl beklemiş bir mektup bir durak daha bekler. Yeter ki kaybolmasın.', face: 'neutral', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ VOLKAN
  // ------------------------------------------------------------------ Maden İşçisi
  {
    id: 'miner',
    name: 'Maden İşçisi',
    bio: 'Kemal, Zonguldak’ta yirmi iki yıl kömür madeninde çalıştı. Bir göçükte arkadaşı Cemil’i kurtaramadı. Şimdi volkan diyarında Cemil’in hep anlattığı “yanmayan kömür”ü arıyor.',
    mood: 'neutral',
    greetings: ['Selam reis, kazan nasıl, kömür yetiyor mu?', 'Ellerim hâlâ kömür kokuyor, kusura bakma.', 'Kolay gelsin kaptan.'],
    refuse: ['Biraz dinleneyim reis.', 'Kafamda bir şeyler dönüyor, sonra konuşalım.', 'Şimdi değil kaptan.'],
    nodes: {
      start: {
        say: 'Kolay gelsin reis. Kazanınızı gördüm; kömürü iyi atıyorsunuz ama biraz fazla küreklemişsiniz.',
        face: 'neutral',
        options: [
          { text: 'Madenci misiniz?', to: 'mine' },
          { text: 'Bana kömür atmayı öğretir misiniz?', to: 'teach' },
          { text: 'Dışarıda lav akıyor, korkmuyor musunuz?', to: 'lava', if: { biome: 'volcano' } },
          { text: 'Kazana karışmayın lütfen.', to: 'rude', effect: { happy: -0.1 } },
        ],
      },
      rude: { say: 'Tamam reis, tamam. Ama kazan bağırırsa beni çağırırsın.', face: 'neutral', end: true },
      teach: {
        say: 'Kömürü yığma, serp. Ateş nefes almalı. Kürek ağzını hafif yukarı tut, bileğin yorulmasın.',
        face: 'happy',
        options: [
          { text: 'Sağ olun, deneyeceğim.', to: 'thanks', effect: { happy: 0.1 } },
          { text: 'Bunu nerede öğrendiniz?', to: 'mine' },
        ],
      },
      thanks: { say: 'Ne demek. Ateşe saygı duyan, ateşten zarar görmez. Babam böyle derdi.', face: 'happy', end: true },
      mine: {
        say: 'Zonguldak’ta yirmi iki yıl yer altındaydım. Güneşi az gördüm ama arkadaşlığı çok gördüm.',
        face: 'neutral',
        options: [
          { text: 'Neden bıraktınız?', to: 'collapse' },
          { text: 'Zor bir iş olmalı.', to: 'hard', effect: { happy: 0.05 } },
        ],
      },
      hard: { say: 'Zordu. Ama ekmeğini taştan çıkarmak insanı sağlamlaştırır. Biz öyle bildik.', face: 'neutral', end: true },
      collapse: {
        say: 'Bir göçük oldu. Cemil’i çıkaramadım. Son sözü “yanmayan kömürü bul, Kemal” oldu. Hep anlatırdı onu.',
        face: 'sad',
        options: [
          { text: 'Başınız sağ olsun.', to: 'condole', effect: { happy: 0.15 } },
          { text: 'Yanmayan kömür diye bir şey yok ki.', to: 'nonsense', effect: { happy: -0.15, cooldown: 75 } },
        ],
      },
      nonsense: { say: 'Bilmiyorum reis, bilmiyorum. Ama bir arkadaşın son sözü saçma olamaz.', face: 'angry', end: true },
      condole: {
        say: 'Sağ ol. Cemil derdi ki volkanın kalbinde öyle bir taş var, ısıtır ama kül olmaz. Onu arıyorum.',
        face: 'sad',
        options: [
          { text: 'Bulursanız ne yapacaksınız?', to: 'plan', effect: { flag: 'search', note: 'Kemal, Cemil’in yanmayan kömürünü arıyor', icon: '⛏️', resume: 'later' } },
          { text: 'Belki Cemil bir şeyi anlatmak istedi.', to: 'meaning' },
        ],
      },
      plan: { say: 'Mezarına koyacağım. “Buldum Cemil” diyeceğim. Bir sonraki durakta volkana ineceğim.', face: 'neutral', end: true },
      meaning: { say: 'Ne gibi? … Belki de arkadaşlıktı yanmayan kömür. Ama yine de bakacağım, söz verdim.', face: 'surprised', end: true },
      lava: {
        say: 'Korkmuyorum reis. Ateşin içinde büyüdüm. Şu turuncu damarlara bak, kömür damarı gibi kıvrılıyor.',
        face: 'happy',
        options: [
          { text: 'Pencereyi açayım, sıcağı hissedin.', to: 'heat', if: { windowOpen: false } },
          { text: 'Pencere açık, sıcak geliyor mu?', to: 'heatOpen', if: { windowOpen: true } },
        ],
      },
      heat: { say: 'Aç bakalım. Ama çok kalma, yüzün kızarır.', face: 'neutral', end: true },
      heatOpen: { say: 'Geliyor! Maden ağzındaki ilk sabah gibi. Al şu taş parçasını, volkanın hatırası olsun.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Kemal lav damarlarını seyretti', icon: '🌋' } },
      later: {
        say: 'Reis, buldum! Avucumda sıcak sıcak duruyor ama yanmıyor. Cemil haklıymış. Şimdi ne yapsam?',
        face: 'surprised',
        options: [
          { text: 'Cemil’in mezarına götürün.', to: 'grave', effect: { happy: 0.2 } },
          { text: 'Kazanımıza katalım, Cemil de yolculuk etsin.', to: 'boiler', effect: { happy: 0.15 } },
        ],
      },
      grave: { say: 'Öyle yapacağım. “Buldum Cemil, sözümü tuttum.” Sağ ol reis, yüreğim hafifledi.', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'Kemal yanmayan kömürü buldu', icon: '⛏️' } },
      boiler: { say: 'Bu güzel fikir. Cemil hep tren sürmek isterdi. Taşı kazana koyduk, ateş hiç sönmeyecek.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Yanmayan kömür kazana kondu', icon: '🔥' } },
    },
  },

  // ------------------------------------------------------------------ Ateş Koruyucusu
  {
    id: 'fireGuardian',
    name: 'Ateş Koruyucusu',
    bio: 'Ateşbaz Nar, volkan köyünün ocak bekçisi. Binlerce yıldır yanan Ana Ocak bir gece sönmeye yüz tuttu. Nar, ocağı yeniden harlayacak bir kıvılcım bulmak için köyünden ilk kez ayrıldı.',
    mood: 'neutral',
    greetings: ['Ateşin harlı olsun, kaptan.', 'Kazanının sesi bana köyümü hatırlatıyor.', 'Sıcaklık bugün tam kıvamında.'],
    refuse: ['Ateşe bakıyorum, bölme lütfen.', 'Sessizce dua ediyorum, sonra.', 'Şimdi olmaz.'],
    nodes: {
      start: {
        say: 'Selam sana, demir atın kaptanı. Kazanının ateşi saf yanıyor; seni ateş seviyor demek.',
        face: 'neutral',
        options: [
          { text: 'Siz kimsiniz?', to: 'who' },
          { text: 'Ateş beni neden sevsin?', to: 'love' },
          { text: 'Dışarısı sizin köyünüz mü?', to: 'home', if: { biome: 'volcano' } },
          { text: 'Fazla sıcak yapıyorsunuz, biraz uzak durun.', to: 'rude', effect: { happy: -0.1 } },
        ],
      },
      rude: { say: 'Haklısın, insan teni ateşe alışkın değil. Bir adım geri çekiliyorum.', face: 'neutral', end: true },
      love: { say: 'Ateşi besleyen ama boğmayan kişiyi sever. Kazanına bakışından anladım, sen sabırlısın.', face: 'happy', end: true, effect: { happy: 0.05 } },
      who: {
        say: 'Adım Nar. Köyümüzün Ana Ocağı’nı beklerim. O ocak bin yıldır hiç sönmedi, ta ki geçen kışa kadar.',
        face: 'sad',
        options: [
          { text: 'Ne oldu geçen kış?', to: 'winter' },
          { text: 'Bin yıl mı? Siz kaç yaşındasınız?', to: 'age' },
        ],
      },
      age: { say: 'Ben otuz yaşındayım. Ama bekçiler ocağı birbirine devreder; bin yıl, yüz bekçinin ömrü eder.', face: 'neutral', end: true },
      winter: {
        say: 'Bir buz rüzgârı esti, ocak titredi. Közü hâlâ yanıyor ama alevi yok. Yeni bir kıvılcım gerek.',
        face: 'sad',
        options: [
          { text: 'Kazanımızdan bir kıvılcım alın.', to: 'spark', effect: { happy: 0.25, flag: 'spark', note: 'Nar kazandan bir kıvılcım aldı', icon: '🔥', resume: 'later' } },
          { text: 'Kıvılcım nerede bulunur?', to: 'where' },
        ],
      },
      where: {
        say: 'Saf yüreklerin ateşinde. Bir demirci örsü, bir anka tüyü ya da cömert birinin ocağı.',
        face: 'neutral',
        options: [
          { text: 'Kazanımızdan bir kıvılcım alın.', to: 'spark', effect: { happy: 0.25, flag: 'spark', note: 'Nar kazandan bir kıvılcım aldı', icon: '🔥', resume: 'later' } },
          { text: 'Bu bana masal gibi geldi.', to: 'tale', effect: { happy: -0.1, cooldown: 60 } },
        ],
      },
      tale: { say: 'Masallar da ateş gibidir; inanana ısı verir, inanmayanı yakmaz. Sen bilirsin.', face: 'neutral', end: true },
      spark: { say: 'Bu büyük bir cömertlik. Kıvılcımı bu taş fenere koydum. Köyüme gidip ocağı harlayacağım.', face: 'happy', end: true },
      home: {
        say: 'Evet! Şu yamaçtaki dumanı görüyor musun? Orası Ana Ocak. Duman ince, demek ki hâlâ bekliyor.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açayım, seslenin.', to: 'call', if: { windowOpen: false } },
          { text: 'Pencere açık, köyünüze bir dilek gönderin.', to: 'wish', if: { windowOpen: true } },
        ],
      },
      call: { say: 'Aç lütfen. Köyümün kokusunu bir kez daha almak istiyorum.', face: 'neutral', end: true },
      wish: { say: 'Dilek gitti, rüzgâr taşıyor. Al bu kor taşını, cebinde ısıtır.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Nar köyüne dilek gönderdi', icon: '🌋' } },
      later: {
        say: 'Kaptan, köyden haber geldi: Ana Ocak yeniden harlandı! Senin kıvılcımın. Halkım sana bir ad vermek istiyor.',
        face: 'happy',
        options: [
          { text: 'Ne ad vermişler?', to: 'name', effect: { happy: 0.2 } },
          { text: 'Ad gerekmez, ocak yansın yeter.', to: 'humble', effect: { happy: 0.15 } },
        ],
      },
      name: { say: '“Kıvılcım Taşıyan.” Köyümüzde artık her yıl bu gece senin için bir meşale yakılacak.', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'Nar’ın köyü kaptana “Kıvılcım Taşıyan” adını verdi', icon: '🔥' } },
      humble: { say: 'Gerçek bir bekçi gibi konuştun. Ocak yanıyor, sen de yolunu aydınlat kaptan.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Ana Ocak yeniden yanıyor', icon: '🔥' } },
    },
  },

  // ------------------------------------------------------------------ Anka Kuşu
  {
    id: 'phoenix',
    name: 'Anka Kuşu',
    bio: 'Kaf Dağı’ndan gelen genç bir anka. Her beş yüz yılda küllerinden doğar ama bu doğumunda annesinin şarkısını hatırlamıyor. Şarkısız bir anka bir sonraki doğumunda uyanamazmış.',
    mood: 'neutral',
    greetings: ['Kanatlarım ısındı, keyfim yerinde.', 'Selam kaptan, yolun parlak olsun.', 'Bir nota hatırladım bugün, sadece bir tane.'],
    refuse: ['Tüylerimi düzeltiyorum, biraz bekle.', 'Ses çıkarmadan dinlenmeliyim.', 'Şimdi değil, kaptan.'],
    nodes: {
      start: {
        say: 'Tüylerimden kıvılcım dökülürse korkma kaptan. Yakmam, sadece parlarım. Ben bir ankayım.',
        face: 'neutral',
        options: [
          { text: 'Gerçek bir anka mı? Nereden geliyorsun?', to: 'kaf' },
          { text: 'Neden bu kadar sessizsin?', to: 'song' },
          { text: 'Dışarıda alevler yükseliyor!', to: 'flames', if: { biome: 'volcano' } },
          { text: 'Vagonda kıvılcım istemem.', to: 'rude', effect: { happy: -0.1 } },
        ],
      },
      rude: { say: 'Anlıyorum. Kanatlarımı topluyorum. Ama ateş bazen düşman değil, dosttur.', face: 'sad', end: true },
      kaf: {
        say: 'Kaf Dağı’ndan. Annem orada beş yüz yıl yaşadı, sonra küllerinden ben doğdum. Bu benim ilk yolculuğum.',
        face: 'happy',
        options: [
          { text: 'Annen nerede şimdi?', to: 'mother' },
          { text: 'Neden yolculuğa çıktın?', to: 'song' },
        ],
      },
      mother: { say: 'Annem benim içimde. Ankalar ölmez, birbirine dönüşür. Ama onun sesi bende yok.', face: 'sad', end: true },
      song: {
        say: 'Her anka doğarken annesinin şarkısını hatırlar. Ben hatırlamadım. Şarkısız anka bir daha uyanamazmış.',
        face: 'sad',
        options: [
          { text: 'Şarkıyı birlikte arayalım.', to: 'search', effect: { happy: 0.2, flag: 'search', note: 'Anka annesinin şarkısını arıyor', icon: '🎶', resume: 'later' } },
          { text: 'Belki kendi şarkını yazmalısın.', to: 'own', effect: { happy: 0.1 } },
        ],
      },
      own: { say: 'Kendi şarkım mı? Hiçbir anka bunu denemedi. Ama hiçbir anka trende de yolculuk etmedi.', face: 'surprised', end: true },
      search: {
        say: 'Gerçekten mi? Annem derdi ki şarkı en çok ateşle suyun buluştuğu yerde duyulur.',
        face: 'surprised',
        options: [
          { text: 'Kazanımız ateşle suyu buluşturuyor.', to: 'boiler', effect: { happy: 0.15 } },
          { text: 'Okyanus diyarında aramayı dene.', to: 'ocean' },
        ],
      },
      boiler: { say: 'Buhar! Ateşle su… Bir sonraki durakta kazanın yanında dinleyeceğim.', face: 'happy', end: true },
      ocean: { say: 'Okyanus mu? Tüylerim ıslanır ama… şarkı için her şeye değer.', face: 'scared', end: true },
      flames: {
        say: 'Alevler! Bu ses… Alevlerin çıtırtısında bir ezgi var. Pencereyi açar mısın kaptan?',
        face: 'surprised',
        options: [
          { text: 'Açıyorum, dinle.', to: 'listen', if: { windowOpen: false } },
          { text: 'Pencere açık, dinle bakalım.', to: 'listenOpen', if: { windowOpen: true } },
        ],
      },
      listen: { say: 'Lütfen çabuk! Ezgi kaçmasın.', face: 'scared', end: true },
      listenOpen: { say: 'İşte! İlk üç nota… Annemin sesi! Al bu tüyü kaptan, sönmez, hep sıcak kalır.', face: 'happy', end: true, effect: { happy: 0.25, prisms: 1, note: 'Anka alevlerde annesinin ezgisini duydu', icon: '🪶' } },
      later: {
        say: 'Kaptan, dinle! Şarkının tamamını hatırladım. Kazanın buharında duydum. Sana söyleyeyim mi?',
        face: 'happy',
        options: [
          { text: 'Söyle, dinliyorum.', to: 'sing', effect: { happy: 0.2 } },
          { text: 'Onu yalnızca kendin için sakla.', to: 'keep', effect: { happy: 0.1 } },
        ],
      },
      sing: { say: 'La… laa… Bütün vagon ışıdı, gördün mü? Artık beş yüz yıl sonra yine uyanacağım.', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'Anka annesinin şarkısını trende söyledi', icon: '🔥' } },
      keep: { say: 'Haklısın, bazı şarkılar yalnızca bir kez söylenir. Ama sana bir nota armağan: her duyduğunda ısınacaksın.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Anka şarkısını hatırladı', icon: '🎶' } },
    },
  },
];
