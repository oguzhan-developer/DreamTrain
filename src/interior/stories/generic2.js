// Genel yolcu hikâyeleri (2): sailor, chef, scientist, musician, teddyKid, traveler2, grandpa. Biçim: ../DialogueEngine.js başlığı.
export default [
  // ------------------------------------------------------------------ Yaşlı Denizci
  {
    id: 'sailor',
    name: 'Yaşlı Denizci',
    bio: 'Halil Reis, kırk yıl Mavi Martı adlı teknenin dümenindeydi. 1987 fırtınasında genç tayfası Rıza denize düştü; o geceden beri Rıza\'nın babasının feneri gözünün önünden gitmiyor.',
    mood: 'neutral',
    greetings: ['Selam olsun kaptan. Bugün raylar sakin, deniz gibi.', 'Pipomu yaktım, hikâyem bitti ama sohbetin bitmesin.', 'Rüzgâr arkamızda kaptan, iyi gidiyoruz.'],
    refuse: ['Şimdi değil evlat, dalgaları sayıyorum.', 'Biraz yalnız kalayım, eski günler çöktü üstüme.', 'Sonra konuşalım kaptan.'],
    nodes: {
      start: {
        say: 'Bu vagonun sallanışı tıpkı Mavi Martı\'nın güvertesi. Kırk yıl o teknenin dümenini tuttum, kaptan.',
        face: 'neutral',
        options: [
          { text: 'Denizi özlüyor musunuz?', to: 'miss' },
          { text: 'Mavi Martı nasıl bir tekneydi?', to: 'boat' },
          { text: 'Pencereye bakın Reis, deniz uçsuz bucaksız!', to: 'sea', if: { biome: 'ocean' } },
          { text: 'Kolay gelsin Reis, iyi yolculuklar.' },
        ],
      },
      boat: {
        say: 'On iki metrelik ahşap bir balıkçı teknesi. Rahmetli babam yaptırmıştı, Sinop\'ta. Pruvasına martı resmi çizmiştim.',
        face: 'happy',
        options: [
          { text: 'Şimdi nerede o tekne?', to: 'boatNow' },
          { text: 'Kendi çizdiğiniz bir martı ha, ne güzel.', to: 'gull', effect: { happy: 0.1 } },
        ],
      },
      gull: { say: 'Pek benzemezdi aslında, tayfalar ona tavuk derdi. Ama ben martı dedim mi martıdır, o kadar.', face: 'happy', end: true },
      boatNow: {
        say: 'Limanda çürüyor. 1987 fırtınasından sonra bir daha denize açamadım onu. Bir tayfamı kaybettim o gece.',
        face: 'sad',
        options: [
          { text: 'Anlatmak ister misiniz?', to: 'storm' },
          { text: 'Üzerinize gitmeyeyim, kusura bakmayın.', to: 'gentle', effect: { happy: 0.1 } },
        ],
      },
      gentle: { say: 'Yok, sen incelik ettin. Belki bir gün anlatırım. Hikâyeler de tekne gibidir, havası olunca açılır.', face: 'neutral', end: true, effect: { resume: 'miss' } },
      miss: {
        say: 'Özlemek ne kelime. Ama denize her baktığımda Rıza aklıma gelir. Yirmi yaşındaydı, ilk seferiydi.',
        face: 'sad',
        options: [
          { text: 'Rıza\'ya ne oldu?', to: 'storm' },
          { text: 'Geçmiş geçmişte kaldı Reis, boş verin.', to: 'rude', effect: { happy: -0.15, cooldown: 90 } },
        ],
      },
      rude: { say: 'Sen kırk yıl denize çıkmadın ki bilesin. Hadi git işine bak, kaptan.', face: 'angry', end: true },
      storm: {
        say: 'Ağı toplarken dev bir dalga vurdu, Rıza denize düştü. Babası fener bekçisiydi. Işığı sabaha kadar yaktı ama oğlu dönmedi.',
        face: 'sad',
        options: [
          { text: 'Başınız sağ olsun. Sizin suçunuz değildi.', to: 'comfort', effect: { happy: 0.2, flag: 'toldStory', note: 'Halil Reis, 1987 fırtınasında kaybettiği tayfası Rıza\'yı anlattı', icon: '⚓', resume: 'later' } },
          { text: 'Neden bu trene bindiniz peki?', to: 'why' },
        ],
      },
      comfort: { say: 'Kırk yıldır bunu kendime söyleyemedim. Senden duymak iyi geldi evlat. Sağ ol.', face: 'happy', end: true },
      why: {
        say: 'Derler ki bu tren, kaybettiklerimizi rüyada gösterirmiş. Rıza\'ya bir özür borçluyum. Belki bir istasyonda karşıma çıkar.',
        face: 'neutral',
        options: [
          { text: 'Umarım çıkar. Kimin kimi göreceği bilinmez.', to: 'hope', effect: { happy: 0.15, flag: 'toldStory', resume: 'later' } },
          { text: 'Bunlar masal, Reis. Ölen dönmez.', to: 'harsh', effect: { happy: -0.1 } },
        ],
      },
      hope: { say: 'Umut denizcinin son yelkenidir. Onu da sen şişirdin kaptan.', face: 'happy', end: true },
      harsh: { say: 'Biliyorum evlat, biliyorum. Ama bilmek ayrı, kabullenmek ayrı.', face: 'sad', end: true },
      sea: {
        say: 'Deniz! Hem de ne deniz… Bak, ufukta bir ışık yanıp sönüyor. Fener bu, yemin ederim Rıza\'nın babasının feneri!',
        face: 'surprised',
        options: [
          { text: 'Pencere açık, rüzgârı içeri alın.', to: 'seaOpen', if: { windowOpen: true } },
          { text: 'Camı açayım da iyice görün.', to: 'seaShut', if: { windowOpen: false } },
          { text: 'Gözünüz yanılıyor olabilir.', to: 'seaDoubt' },
        ],
      },
      seaOpen: {
        say: 'Tuz kokusu… Fener üç kere yandı, tıpkı eski işaretimiz gibi. Al, bu iki kristali cebimde saklıyordum, senin olsun.',
        face: 'happy',
        end: true,
        effect: { happy: 0.25, prisms: 2, flag: 'lighthouse', note: 'Halil Reis ufukta Rıza\'nın babasının fenerini gördü', icon: '🗼' },
      },
      seaShut: { say: 'Aç bakalım o camı. Tuz kokusu olmadan fener fener sayılmaz.', face: 'neutral', end: true },
      seaDoubt: { say: 'Olabilir. Yaşlı gözler gördüğünü değil, görmek istediğini görür. Yine de bakmaya devam edeceğim.', face: 'sad', end: true },
      later: {
        say: 'Gece rüyamda Rıza\'yı gördüm kaptan. Gülüyordu. Bana bir şey söyledi ama uyanınca unuttum.',
        face: 'surprised',
        options: [
          { text: 'Belki "Seni affettim" dedi.', to: 'forgiven', effect: { happy: 0.25 } },
          { text: 'Mavi Martı\'yı yeniden denize indirin diyordur.', to: 'relaunch', effect: { happy: 0.2 } },
        ],
      },
      forgiven: { say: 'Affetti… Evet, galiba öyle dedi. Göğsümdeki çapa kalktı sanki. Bu yolculuk boşa değilmiş.', face: 'happy', end: true, done: true, effect: { note: 'Halil Reis, Rıza\'nın onu affettiğine inandı', icon: '🕊️' } },
      relaunch: { say: 'İndiririm ya! Döner dönmez boyarım, pruvaya yeni bir martı çizerim. Bu sefer gerçekten martıya benzeyecek.', face: 'happy', end: true, done: true, effect: { note: 'Halil Reis, Mavi Martı\'yı yeniden denize indirmeye karar verdi', icon: '⛵' } },
    },
  },

  // ------------------------------------------------------------------ Gezgin Aşçı
  {
    id: 'chef',
    name: 'Gezgin Aşçı',
    bio: 'Gaziantepli Usta Nihat, otuz yıl lokantasında annesinin tarifleriyle çalıştı. Annesinin meşhur yuvalamasının bir malzemesini bilmiyor; o sırrı rüyalarda arıyor.',
    mood: 'happy',
    greetings: ['Afiyet olsun kaptan, karnın tok mu?', 'Yemekli vagonun ocağı iyi yanıyor, ellerine sağlık.', 'Bugün menüde ne var diye soracaktım, sen söyle.'],
    refuse: ['Kafamda tarif dönüyor, sonra konuşalım.', 'Şimdi tadımlık bir şey düşünüyorum, kusura bakma.', 'Az sonra kaptan, az sonra.'],
    nodes: {
      start: {
        say: 'Kaptan! Mutfakta tavayı gördüm, iyi bakılmış. Bir aşçı tavasından belli olur derler.',
        face: 'happy',
        options: [
          { text: 'Siz de aşçı mısınız?', to: 'who' },
          { text: 'Ne pişirmeyi seversiniz?', to: 'dish' },
          { text: 'Volkan ısısıyla közde ekmek pişer mi?', to: 'volcano', if: { biome: 'volcano' } },
          { text: 'Afiyet olsun, usta.' },
        ],
      },
      who: {
        say: 'Gaziantep\'te otuz yıl "Nihat Usta\'nın Yeri"ni işlettim. Tariflerin hepsi rahmetli annemindi, birini hariç.',
        face: 'neutral',
        options: [
          { text: 'Hangisi hariç?', to: 'secret' },
          { text: 'Otuz yıl az değil, emeğinize sağlık.', to: 'praise', effect: { happy: 0.1 } },
        ],
      },
      praise: { say: 'Sağ ol. Ama emek tek başına yetmiyor, bazen bir tutam bilgi eksik kalıyor.', face: 'neutral', end: true, effect: { resume: 'secret' } },
      dish: {
        say: 'Yuvalama! Küçücük köfteler, yoğurtlu sıcak çorba. Annemin elinden çıkanı kimse yapamadı. Ben bile.',
        face: 'sad',
        options: [
          { text: 'Neden siz bile yapamadınız?', to: 'secret' },
          { text: 'Ustaysanız bir dahaki sefere tutturursunuz.', to: 'brush', effect: { happy: -0.05 } },
        ],
      },
      brush: { say: 'Otuz yıldır deniyorum oğlum. Tutturamadım işte.', face: 'sad', end: true },
      secret: {
        say: 'Annem tarifin sonunda bir şey eklerdi, hep arkasını dönerek. "Sırrı söylersem tadı kaçar" derdi. Sormaya utandım.',
        face: 'sad',
        options: [
          { text: 'Tahmin ettiğiniz bir şey var mı?', to: 'guess' },
          { text: 'Belki bu trende o tadı bulursunuz.', to: 'train', effect: { happy: 0.15 } },
        ],
      },
      guess: {
        say: 'Nane, sumak, pul biber… hepsini denedim. Belki hiç malzeme değildi. Belki sadece sabırdı.',
        face: 'neutral',
        options: [
          { text: 'Belki çorbayı karıştırırken söylediği türküydü.', to: 'song', effect: { happy: 0.25, flag: 'songIdea', note: 'Nihat Usta, annesinin yuvalama sırrının bir türkü olabileceğini düşündü', icon: '🍲', resume: 'later' } },
          { text: 'Bence kuru nane. Herkes onu unutur.', to: 'mint', effect: { happy: 0.05 } },
        ],
      },
      song: { say: 'Türkü… "Ayva çiçek açmış" derdi hep, ocak başında. Vallahi aklıma hiç gelmemişti. Deneyeceğim!', face: 'surprised', end: true },
      mint: { say: 'Onu da denedim, yetmedi. Ama sağ ol, düşündüğün için.', face: 'neutral', end: true },
      train: {
        say: 'Derler ki rüyada insan unuttuğu tatları yeniden duyarmış. Ben de o yüzden bindim. Annemin mutfağına bir kere daha girmek için.',
        face: 'neutral',
        options: [
          { text: 'Girdiğinizde kapıyı açık bırakın, ben de tadarım.', to: 'joke', effect: { happy: 0.2, resume: 'later', flag: 'joked' } },
          { text: 'Rüyada yemek yenmez ki usta.', to: 'dry', effect: { happy: -0.1 } },
        ],
      },
      joke: { say: 'Ha ha! Sana en büyük kaseyi ayırırım kaptan, söz.', face: 'happy', end: true },
      dry: { say: 'Yenmez ama hatırlanır. Hatırlanan tat da bazen karın doyurur.', face: 'neutral', end: true },
      volcano: {
        say: 'Pişer de ne güzel pişer! Lav taşının üstünde ekmek kabarır, kabuğu çıtır çıtır olur. Burnuma kokusu geliyor bile.',
        face: 'happy',
        options: [
          { text: 'Pencereyi açtım, kokuyu içeri alalım.', to: 'volOpen', if: { windowOpen: true } },
          { text: 'Camı açmayalım, kül girer.', to: 'volShut', if: { windowOpen: false } },
        ],
      },
      volOpen: { say: 'Oh, duman kokusu! Annem de tandırda böyle pişirirdi. Al, bu prizma tandırın hatırına.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Nihat Usta volkan kokusunda annesinin tandırını hatırladı', icon: '🌋' } },
      volShut: { say: 'Haklısın, kül ekmeğe yakışır, vagona yakışmaz.', face: 'neutral', end: true },
      later: {
        say: 'Kaptan, dün gece rüyamda annemin mutfağındaydım. Yine arkasını döndü ama bu sefer sesini duydum.',
        face: 'surprised',
        options: [
          { text: 'Ne diyordu?', to: 'heard' },
          { text: 'Yüzünü görebildiniz mi?', to: 'face' },
        ],
      },
      heard: { say: '"Acele etme oğlum, aş beklemeyi sever." Sır buymuş meğer: kısık ateş ve sabır. Otuz yıldır hep acele etmişim.', face: 'happy', end: true, done: true, effect: { happy: 0.2, note: 'Nihat Usta annesinin sırrını çözdü: kısık ateş ve sabır', icon: '👩‍🍳' } },
      face: { say: 'Gördüm. Gülümsüyordu, elinde kepçe. Sırrı söylemedi ama artık gerek yok. Onu tekrar görmek yetti.', face: 'happy', end: true, done: true, effect: { happy: 0.15, note: 'Nihat Usta rüyasında annesini gördü', icon: '💛' } },
    },
  },

  // ------------------------------------------------------------------ Dalgın Bilgin
  {
    id: 'scientist',
    name: 'Dalgın Bilgin',
    bio: 'Profesör Feyza Ateşoğlu, rüyaların bir kokusu olup olmadığını araştırıyor. Elindeki şişede "ilk rüya" diye etiketlediği bir buhar var; doğrulamak için trene bindi.',
    mood: 'surprised',
    greetings: ['Ah kaptan! Ölçümlerim çok umut verici.', 'Şişe bugün biraz daha parlak, fark ettiniz mi?', 'Bir hipotezim daha var ama önce kahve lazım.'],
    refuse: ['Şşş, ölçüm alıyorum.', 'Hesabım yarıda kalırsa her şeye baştan başlarım.', 'Birkaç dakika sonra lütfen.'],
    nodes: {
      start: {
        say: 'Kaptan! Bir saniye kıpırdamayın… Evet! Bu vagonda rüya yoğunluğu yüzde on iki arttı. Muhteşem.',
        face: 'surprised',
        options: [
          { text: 'Rüya yoğunluğu mu? O ne demek?', to: 'what' },
          { text: 'Elinizdeki şişede ne var?', to: 'bottle' },
          { text: 'Kütüphanedeyiz, kitaplar size yardım eder mi?', to: 'library', if: { biome: 'library' } },
          { text: 'Çalışmanızı bölmeyeyim, hocam.' },
        ],
      },
      what: {
        say: 'Rüyaların kokusu vardır, bunu kanıtlamaya çalışıyorum. Çocukluk rüyaları tarçın, kâbuslar islik kokar. Bilim çevreleri gülüyor tabii.',
        face: 'neutral',
        options: [
          { text: 'Ben gülmüyorum. Nasıl ölçüyorsunuz?', to: 'measure', effect: { happy: 0.15 } },
          { text: 'Açıkçası ben de biraz güldüm.', to: 'laugh', effect: { happy: -0.1 } },
        ],
      },
      laugh: { say: 'Galile\'ye de gülmüşlerdi. Ama ben ondan daha az ünlüyüm, o yüzden biraz daha incindim.', face: 'sad', end: true },
      measure: {
        say: 'Gözlüğümün camına özel bir jel sürdüm. Rüya buharı değince renk değiştiriyor. Şu an hafif mor, yani biri tatlı bir rüya görüyor.',
        face: 'happy',
        options: [
          { text: 'Kim görüyor peki?', to: 'who' },
          { text: 'Şişedeki buhar da rüya mı?', to: 'bottle' },
        ],
      },
      who: { say: 'Arka koltuktaki yolcu, horlamasından anlaşılıyor. Bilim bazen basit gözleme dayanır, kaptan.', face: 'happy', end: true },
      bottle: {
        say: 'Bu benim en değerli örneğim. Etiketinde "ilk rüya" yazıyor. Yedi yaşında gördüğüm rüyayı uyanınca bu şişeye üflemiştim.',
        face: 'neutral',
        options: [
          { text: 'Bir rüya şişeye nasıl girer ki?', to: 'how' },
          { text: 'Ne rüyasıydı?', to: 'dream' },
        ],
      },
      how: { say: 'Bilmiyorum. İşte bütün hayatım bu soruyu cevaplamakla geçti. Belki bu tren cevabı biliyordur.', face: 'neutral', end: true, effect: { resume: 'dream' } },
      dream: {
        say: 'Babamla bir deniz fenerinin tepesinde yıldız sayıyorduk. Babam ben sekiz yaşındayken gitti. Şişe kokusunu hâlâ saklıyor, ben hatırlamıyorum.',
        face: 'sad',
        options: [
          { text: 'Şişeyi açıp koklasanız ya?', to: 'open' },
          { text: 'Bazı şeyleri kapalı saklamak daha iyi.', to: 'keep', effect: { happy: 0.1 } },
        ],
      },
      open: {
        say: 'Açarsam buhar uçar gider. Bir kerelik bir şey bu. Doğru anı bekliyorum, ama ne zaman doğru an olduğunu bilmiyorum.',
        face: 'scared',
        options: [
          { text: 'Doğru an geldiğinde bunu hissedeceksiniz.', to: 'feel', effect: { happy: 0.2, flag: 'bottleTalk', note: 'Profesör Feyza, "ilk rüya" şişesini açmak için doğru anı bekliyor', icon: '🧪', resume: 'later' } },
          { text: 'Bilim insanı korkmaz, açın gitsin!', to: 'push', effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      feel: { say: 'His bilimsel bir ölçü değil kaptan. Ama haklı olabilirsiniz. Düşüneceğim.', face: 'neutral', end: true },
      push: { say: 'Korkmak bilimin ta kendisidir! Korkmayan deney yapmaz, çiğner geçer. Lütfen beni yalnız bırakın.', face: 'angry', end: true },
      keep: { say: 'Siz de mi öyle düşünüyorsunuz? Herkes açmamı söylüyor. Teşekkür ederim, rahatladım.', face: 'happy', end: true, effect: { resume: 'later', flag: 'bottleTalk' } },
      library: {
        say: 'Kütüphane! Rüya kokusu üzerine yazılmış tek bir kitap var, "Uykunun Kimyası". Bu raflardan birinde olmalı!',
        face: 'surprised',
        options: [
          { text: 'Pencereden raflar görünüyor, bakın!', to: 'libOpen', if: { windowOpen: true } },
          { text: 'Camlar kapalı, göremezsiniz.', to: 'libShut', if: { windowOpen: false } },
        ],
      },
      libOpen: { say: 'Gördüm! Mor ciltli, üçüncü raf! Adını not ettim. Bu yolculuk şimdiden değdi kaptan. Alın, emeğinizin karşılığı.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Profesör Feyza, "Uykunun Kimyası" kitabını raflarda gördü', icon: '📚' } },
      libShut: { say: 'O zaman hafızamdaki kataloğa güveneceğim. Ama açarsanız çok sevinirim.', face: 'neutral', end: true },
      later: {
        say: 'Kaptan, kararımı verdim. Şişeyi bu trende, babamın sevdiği yıldızların altında açacağım. Ama yanımda biri olsun istiyorum.',
        face: 'neutral',
        options: [
          { text: 'Ben buradayım. Hadi açın.', to: 'opened', effect: { happy: 0.3, prisms: 1 } },
          { text: 'Bu sizin anınız, yalnız yaşamalısınız.', to: 'alone', effect: { happy: 0.1 } },
        ],
      },
      opened: { say: 'Tarçın… ve tuz. Babamın kazağının kokusu bu! Hatırladım, kaptan. Her şeyi hatırladım. Hipotezim doğruymuş.', face: 'happy', end: true, done: true, effect: { note: 'Profesör Feyza şişeyi açtı ve babasını hatırladı', icon: '✨' } },
      alone: { say: 'Haklısınız. Gece herkes uyuduğunda açarım. Sonra size sonucu anlatırım, söz.', face: 'happy', end: true, done: true, effect: { note: 'Profesör Feyza şişeyi gece açmaya karar verdi', icon: '🌙' } },
    },
  },

  // ------------------------------------------------------------------ Gezgin Müzisyen
  {
    id: 'musician',
    name: 'Gezgin Müzisyen',
    bio: 'Kerem, İzmir sokaklarında gitar çalarak büyüdü. Yıllar önce kaybettiği ikiz kardeşi Kaan\'la yarım bıraktıkları bir şarkı var; son dizeyi trende bulmayı umuyor.',
    mood: 'happy',
    greetings: ['Kaptan! Rayların ritmine bir şarkı uydurdum, dinle.', 'Tıkır tıkır, dörtlük ritim. Bu tren müzik biliyor.', 'Selam kaptan, akordum yerinde, keyfim de.'],
    refuse: ['Şu an bir akor arıyorum, kaçırmayayım.', 'Kafamda bir melodi var, sonra konuşalım.', 'Biraz sessizlik lazım bana.'],
    nodes: {
      start: {
        say: 'Kaptan, duyuyor musun? Tekerlekler tak-tak-tak-tum çalıyor. Bu trenin kendine ait bir ritmi var.',
        face: 'happy',
        options: [
          { text: 'Sırtındaki gitarla neler çalarsın?', to: 'guitar' },
          { text: 'Nereye gidiyorsun böyle?', to: 'where' },
          { text: 'Neon ışıklarının bir sesi var gibi, değil mi?', to: 'neon', if: { biome: 'neon' } },
          { text: 'Ritmine kolay gelsin.' },
        ],
      },
      guitar: {
        say: 'Ne istersen. Ama en çok bir şarkı çalarım, adı "Kordon". İkiz kardeşim Kaan\'la yazmıştık. Son dizesi eksik.',
        face: 'neutral',
        options: [
          { text: 'Neden eksik kaldı?', to: 'kaan' },
          { text: 'Bir parçasını çalsana.', to: 'play', effect: { happy: 0.1 } },
        ],
      },
      play: {
        say: '"Kordonda akşam, martılar uyur / Ben sana bir söz verdim, sen de…" İşte orada bitiyor. Gerisini Kaan yazacaktı.',
        face: 'sad',
        options: [
          { text: 'Kaan\'a ne oldu?', to: 'kaan' },
          { text: 'Gerisini sen yazsana.', to: 'self', effect: { happy: -0.05 } },
        ],
      },
      self: { say: 'Denedim. Ama benim yazdıklarım hep yanlış geliyor. Bu şarkının yarısı onun sesiyle yazılmalı.', face: 'sad', end: true, effect: { resume: 'kaan' } },
      where: {
        say: 'Bilmiyorum ki. Bilet alırken gişedeki görevli "nereye" diye sormadı, ben de söylemedim. Tren bilir herhalde.',
        face: 'neutral',
        options: [
          { text: 'Bir şey arıyor gibisin.', to: 'kaan' },
          { text: 'Rotasız yolculuk da güzeldir.', to: 'noRoute', effect: { happy: 0.1 } },
        ],
      },
      noRoute: { say: 'Haklısın. Rotasız yolculuk, notasız doğaçlama gibidir. Bazen en güzel parça öyle çıkar.', face: 'happy', end: true },
      kaan: {
        say: 'Beş yıl önce bir konserden dönerken kaza geçirdik. Ben kurtuldum, o kurtulamadı. Gitarı da onundu aslında.',
        face: 'sad',
        options: [
          { text: 'Çok üzgünüm, Kerem.', to: 'sorry', effect: { happy: 0.15 } },
          { text: 'O hâlde şarkıyı bitirmek senin borcun.', to: 'duty' },
        ],
      },
      sorry: {
        say: 'Sağ ol. Bazen rüyamda onu sahnede görüyorum, son dizeyi söylemek üzere. Tam o an uyanıyorum. O yüzden bu trene bindim.',
        face: 'sad',
        options: [
          { text: 'Belki bu sefer uyanmazsın.', to: 'maybe', effect: { happy: 0.2, flag: 'kaanTold', note: 'Kerem, ikizi Kaan\'la yarım bıraktığı şarkının son dizesini arıyor', icon: '🎸', resume: 'later' } },
          { text: 'Rüyalar insanı bazen daha çok yorar.', to: 'tired' },
        ],
      },
      maybe: { say: 'Belki. Sen bunu söyleyince içimde bir tel gerildi, iyi anlamda. Teşekkür ederim, kaptan.', face: 'happy', end: true },
      tired: { say: 'Yorar ama vazgeçemiyorum. Yarım şarkı insanın içinde susmuyor.', face: 'neutral', end: true },
      duty: { say: 'Borç mu? Hiç öyle düşünmedim. Kaan "Şarkı borç olunca bozulur" derdi. Sen onu tanısaydın böyle demezdin.', face: 'angry', end: true, effect: { happy: -0.1, cooldown: 60 } },
      neon: {
        say: 'Var ya! Vızıldıyorlar, hepsi ayrı bir notada. Şu pembe tabela fa diyez, ondan eminim. Kaan da neonları severdi.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açtım, iyice dinle.', to: 'neonOpen', if: { windowOpen: true } },
          { text: 'Camdan da duyuluyor mu?', to: 'neonShut', if: { windowOpen: false } },
        ],
      },
      neonOpen: { say: 'Duydum! Bütün şehir tek bir akor çalıyor. Bunu şarkıya koyacağım. Al, bu prizma ilk bahşişin.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Kerem neon şehrin akorunu duydu', icon: '🎶' } },
      neonShut: { say: 'Hafif hafif. Cam kalın, müzik ince. Açarsan daha iyi duyarım.', face: 'neutral', end: true },
      later: {
        say: 'Kaptan! Dün gece rüyamda Kaan şarkıyı bitirdi. Uyandığımda son dize dilimin ucundaydı ama iki ihtimal arasında kaldım.',
        face: 'surprised',
        options: [
          { text: '"Sen de beni hiç unutma" olabilir mi?', to: 'endA', effect: { happy: 0.25 } },
          { text: '"Sen de bana şarkı ol" olabilir mi?', to: 'endB', effect: { happy: 0.25 } },
        ],
      },
      endA: { say: '"Ben sana bir söz verdim, sen de beni hiç unutma." Bu o. Tüylerim diken diken oldu. Şarkı bitti kaptan.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Kerem, "Kordon" şarkısını tamamladı', icon: '🎵' } },
      endB: { say: '"Ben sana bir söz verdim, sen de bana şarkı ol." Kaan böyle derdi. Şarkı tamamlandı, sana ithaf ediyorum.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Kerem, "Kordon" şarkısını tamamlayıp kaptana ithaf etti', icon: '🎵' } },
    },
  },

  // ------------------------------------------------------------------ Ayıcıklı Çocuk
  {
    id: 'teddyKid',
    name: 'Ayıcıklı Çocuk',
    bio: 'Sekiz yaşındaki Defne, oyuncak ayısı Pamuk\'la büyükannesinin evine gidiyor. Ailesi taşınırken eski evinin bahçesine bir hazine gömdüğünü kimseye söylemedi.',
    mood: 'happy',
    greetings: ['Kaptan amca! Pamuk sana el sallıyor.', 'Bugün hiç ağlamadım, Pamuk da ağlamadı.', 'Tren çok hızlı gidiyor, bayılıyorum!'],
    refuse: ['Pamuk uyuyor, sessiz ol!', 'Şimdi oyun oynuyorum.', 'Sonra gel, tamam mı?'],
    nodes: {
      start: {
        say: 'Kaptan! Bak, bu Pamuk. Benim ayım. Biletini ben aldım, cebimde duruyor. Sen de onun biletini kontrol edecek misin?',
        face: 'happy',
        options: [
          { text: 'Tabii, Pamuk Bey, biletinizi alayım.', to: 'ticket', effect: { happy: 0.15 } },
          { text: 'Tek başına mı yolculuk ediyorsun?', to: 'alone' },
          { text: 'Bulutlar pamuk şekeri gibi, değil mi?', to: 'clouds', if: { biome: 'clouds' } },
          { text: 'Güzel ayıymış, iyi yolculuklar.' },
        ],
      },
      ticket: {
        say: 'Al! Kendim yazdım: "Pamuk, birinci sınıf." Bir yıldız da çizdim, VIP olsun diye.',
        face: 'happy',
        options: [
          { text: 'Mükemmel, zımbalıyorum: tık!', to: 'punch', effect: { happy: 0.1 } },
          { text: 'Ayılar trende bilet almaz ki.', to: 'noBear', effect: { happy: -0.15, cooldown: 45 } },
        ],
      },
      punch: { say: 'Yaşasın! Pamuk resmen yolcu oldu. Annemlere anlatacağım, inanmayacaklar.', face: 'happy', end: true, effect: { resume: 'alone' } },
      noBear: { say: 'Alır! Pamuk benim en iyi arkadaşım. Sen hiçbir şey bilmiyorsun.', face: 'angry', end: true },
      alone: {
        say: 'Hayır, annem yan vagonda uyuyor. Büyükanneme gidiyoruz. Eski evimizden taşındık, o yüzden.',
        face: 'neutral',
        options: [
          { text: 'Eski evini özlüyor musun?', to: 'oldHome' },
          { text: 'Büyükannen seni bekliyordur.', to: 'granny', effect: { happy: 0.1 } },
        ],
      },
      granny: { say: 'Evet! Bana kurabiye yapacak, hem de ay şeklinde. Pamuk da yiyecek. Yani, yer gibi yapacak.', face: 'happy', end: true },
      oldHome: {
        say: 'Çok. Bahçede bir dut ağacı vardı. Aslında… bir sır söyleyeyim mi? Ama kimseye söylemezsin, söz mü?',
        face: 'neutral',
        options: [
          { text: 'Söz, kimseye söylemem.', to: 'secret', effect: { happy: 0.15 } },
          { text: 'Annene söylemem gerekebilir.', to: 'mom', effect: { happy: -0.1 } },
        ],
      },
      mom: { say: 'O zaman söylemiyorum. Büyükler sırları hep annelere söyler.', face: 'sad', end: true },
      secret: {
        say: 'Dut ağacının altına bir kutu gömdüm. İçinde Pamuk\'un kardeşi var, Kömür. Ona yer kalmadı bavulda. Şimdi tek başına orada.',
        face: 'sad',
        options: [
          { text: 'Kömür seni orada sabırla bekliyordur.', to: 'wait', effect: { happy: 0.2, flag: 'komur', note: 'Defne, ayısı Kömür\'ü eski evinin bahçesine gömdüğünü anlattı', icon: '🧸', resume: 'later' } },
          { text: 'Annene söylesen geri dönüp alırsınız.', to: 'tell' },
        ],
      },
      wait: { say: 'Gerçekten mi? Ayılar sabırlı olur, değil mi? Kış uykusuna yatmış gibi düşünürüm o zaman.', face: 'happy', end: true },
      tell: { say: 'Kızar diye korkuyorum. Ama… belki kızmaz. Düşüneceğim. Pamuk da düşünecek.', face: 'scared', end: true, effect: { resume: 'later', flag: 'komur' } },
      clouds: {
        say: 'Evet! Şuradakini yemek istiyorum. Pamuk o küçüğü istiyor, ayı şeklinde olanı. Görüyor musun?',
        face: 'surprised',
        options: [
          { text: 'Pencere açık, uzanıp bir parça kopar!', to: 'cloudOpen', if: { windowOpen: true } },
          { text: 'Camı açalım mı?', to: 'cloudShut', if: { windowOpen: false } },
        ],
      },
      cloudOpen: { say: 'Yakaladım! Hiç tadı yokmuş ama çok soğuk! Bak, avucumda bir yıldız tozu kaldı, sana veriyorum.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Defne pencereden bulut yakaladı', icon: '☁️' } },
      cloudShut: { say: 'Açalım! Ama annem pencereden kafanı çıkarma der. Sadece elimi çıkaracağım.', face: 'happy', end: true },
      later: {
        say: 'Kaptan amca! Anneme Kömür\'ü söyledim. Kızmadı! Ama dönüşte almaya gidecekmişiz, o zamana kadar üşür mü?',
        face: 'neutral',
        options: [
          { text: 'Üşümez, kutu onu korur.', to: 'safe', effect: { happy: 0.2 } },
          { text: 'Pamuk\'a ona mektup yazdıralım.', to: 'letter', effect: { happy: 0.25 } },
        ],
      },
      safe: { say: 'Tamam. Kutuya pamuk koymuştum zaten, yatak gibi. Kömür rahat uyuyordur.', face: 'happy', end: true, done: true, effect: { note: 'Defne, Kömür\'ü almaya geri döneceklerini öğrendi', icon: '🧸' } },
      letter: { say: 'Harika fikir! "Sevgili Kömür, dönüyoruz, ağlama." Pamuk imzaladı, yani pati bastı. Al, bunu sen postalarsın.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Defne ve Pamuk, Kömür\'e mektup yazdı', icon: '✉️' } },
    },
  },

  // ------------------------------------------------------------------ Fotoğrafçı Turist
  {
    id: 'traveler2',
    name: 'Fotoğrafçı Turist',
    bio: 'Hollandalı fotoğrafçı Lotte, Türkçeyi İstanbul\'da yaşadığı on yılda öğrendi. Dünyanın yüz bir harikasını çekmeye söz verdi; sonuncusu için "uyanıkken görülmeyen bir yer" gerekiyor.',
    mood: 'happy',
    greetings: ['Gülümse kaptan! Tamam, çektim.', 'Bugün kırk iki kare çektim, hepsi güzel.', 'Merhaba kaptan, filmim bitmeden bir poz daha!'],
    refuse: ['Şu ışığı kaçırmamam lazım, bir dakika.', 'Objektifimi temizliyorum, sonra konuşalım.', 'Az sonra kaptan, ışık değişiyor.'],
    nodes: {
      start: {
        say: 'Kaptan, şu pencereden gelen ışığa bak! Altın saat derler buna. Bir kare çekebilir miyim seni?',
        face: 'happy',
        options: [
          { text: 'Çek tabii, ama makyajım yok.', to: 'photo', effect: { happy: 0.1 } },
          { text: 'Neden bu kadar çok fotoğraf çekiyorsun?', to: 'why' },
          { text: 'Origami şehri tam sana göre, kâğıt evlere bak!', to: 'origami', if: { biome: 'origami' } },
          { text: 'Teşekkürler, belki sonra.' },
        ],
      },
      photo: {
        say: 'Makyaja gerek yok, ışık her şeyi halleder. Tamam, çektim! Sen yüz birinci harika değilsin ama bu yolculuğun en iyi portresi oldu.',
        face: 'happy',
        options: [
          { text: 'Yüz birinci harika mı?', to: 'why' },
          { text: 'Bir kopyasını isterim.', to: 'copy', effect: { happy: 0.1 } },
        ],
      },
      copy: { say: 'Banyo edince sana gönderirim. Adresini bilet kontrol kartının arkasına yazarsın, olur mu?', face: 'happy', end: true },
      why: {
        say: 'On yaşındayken babaanneme söz verdim: dünyanın yüz bir harikasını çekecektim. Yüzü tamam. Bir tane kaldı.',
        face: 'neutral',
        options: [
          { text: 'Sonuncusu ne olacak?', to: 'last' },
          { text: 'Babaannen fotoğrafları gördü mü?', to: 'oma' },
        ],
      },
      oma: {
        say: 'Doksanıncıyı gördü, sonra vefat etti. "Son kareyi bana göster" demişti. Hâlâ ona göstermek için çekiyorum, saçma mı?',
        face: 'sad',
        options: [
          { text: 'Hiç de saçma değil. Bir söz bu.', to: 'promise', effect: { happy: 0.2 } },
          { text: 'Biraz saçma, artık göremez ki.', to: 'cruel', effect: { happy: -0.2, cooldown: 90 } },
        ],
      },
      cruel: { say: 'Biliyorum, göremez. Bunu bana hatırlatmana gerek yoktu.', face: 'angry', end: true },
      promise: { say: 'Teşekkür ederim. Sözler insandan uzun yaşar, babaannem öyle derdi.', face: 'happy', end: true, effect: { resume: 'last' } },
      last: {
        say: 'Babaannemin şartı şu: "Uyanıkken görülmeyen bir yer." Ancak rüyada görülebilecek bir yer yani. Bu trene o yüzden bindim.',
        face: 'neutral',
        options: [
          { text: 'Bu trende her pencere öyle bir yer.', to: 'every', effect: { happy: 0.2, flag: 'lastQuest', note: 'Lotte, yüz birinci harika olarak bir rüya manzarası arıyor', icon: '📷', resume: 'later' } },
          { text: 'Rüyanın fotoğrafı çekilir mi ki?', to: 'doubt' },
        ],
      },
      every: { say: 'Haklısın. Ama hangisi? Yüz birinci harika olması için kalbimin "tık" demesi lazım. Henüz demedi.', face: 'neutral', end: true },
      doubt: { say: 'Bilmiyorum. Banyo edince belki boş çıkar. Ama denemezsem asla öğrenemem.', face: 'neutral', end: true, effect: { resume: 'later', flag: 'lastQuest' } },
      origami: {
        say: 'Aman Tanrım! Kâğıttan bir şehir, katlanmış kuleler! Ellerim titriyor. Babaannem kâğıttan kuğu yapardı bana.',
        face: 'surprised',
        options: [
          { text: 'Pencere açık, objektifi dışarı uzat.', to: 'oriOpen', if: { windowOpen: true } },
          { text: 'Cam yansıtır, önce açalım.', to: 'oriShut', if: { windowOpen: false } },
        ],
      },
      oriOpen: { say: 'Tık! Kalbim de tık dedi! Bu oldu galiba, yüz birinci harika. Al kaptan, bu prizma şansımı getirdin diye.', face: 'happy', end: true, effect: { happy: 0.25, prisms: 1, flag: 'origamiShot', note: 'Lotte origami şehrini fotoğrafladı', icon: '🏯' } },
      oriShut: { say: 'Haklısın, cam yansıması fotoğrafın düşmanıdır. Açar mısın lütfen?', face: 'neutral', end: true },
      later: {
        say: 'Kaptan! Filmi banyo ettim. Rüya karesi boş çıkmadı ama ne çıktı, bil bakalım?',
        face: 'surprised',
        options: [
          { text: 'Babaannen mi?', to: 'oma2', effect: { happy: 0.25 } },
          { text: 'Pencerede ben mi varım?', to: 'me', effect: { happy: 0.2 } },
        ],
      },
      oma2: { say: 'Evet! Bulanık, ama o. Elinde bir kâğıt kuğu vardı. Yüz birinci harika buydu demek. Söz yerini buldu.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Lotte\'nin rüya karesinde babaannesi çıktı', icon: '🦢' } },
      me: { say: 'Evet, sen! Şapkan, düdüğün, gülümsemen. Rüya trenini yöneten kaptan. Yüz birinci harika sensin galiba.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Lotte yüz birinci harika olarak kaptanı fotoğrafladı', icon: '🖼️' } },
    },
  },

  // ------------------------------------------------------------------ Bastonlu Dede
  {
    id: 'grandpa',
    name: 'Bastonlu Dede',
    bio: 'Emekli istasyon şefi Rahmi Bey, 1962\'de bu hattın ilk seferinde makas bekçisiydi. Cep saati o günden beri 6.40\'ı gösteriyor; eşi Saadet\'le tanıştığı dakika.',
    mood: 'neutral',
    greetings: ['Hayırlı yolculuklar evladım. Saat hâlâ 6.40.', 'Makaslar iyi işliyor, tebrik ederim.', 'Gençlik başka, şeflik başka evladım.'],
    refuse: ['Biraz kestireyim evladım.', 'Şimdi saatime bakıyorum.', 'Sonra gel, dizlerim ağrıyor.'],
    nodes: {
      start: {
        say: 'Hah, kaptan geldi. Gel otur şöyle evladım. Ben bu hattın ilk seferinde makas bekçisiydim, biliyor musun?',
        face: 'neutral',
        options: [
          { text: 'Gerçekten mi? Ne zamandı?', to: 'first' },
          { text: 'Cep saatiniz durmuş galiba.', to: 'watch' },
          { text: 'Zaman biyomundayız, saatler tersine dönüyor!', to: 'time', if: { biome: 'time' } },
          { text: 'Saygılar efendim, iyi yolculuklar.' },
        ],
      },
      first: {
        say: '1962, Eylül ayı. Lokomotif kara dumanlı bir canavardı. Ben on dokuz yaşındaydım, elimde fener, makasın başında bekliyordum.',
        face: 'happy',
        options: [
          { text: 'Zor bir iş miydi?', to: 'hard' },
          { text: 'O gün başka ne oldu?', to: 'saadet' },
        ],
      },
      hard: {
        say: 'Zordu. Bir makası yanlış çevirirsen iki tren burun buruna gelir. Ben kırk yılda bir kere bile hata yapmadım.',
        face: 'neutral',
        options: [
          { text: 'Ben de yeni öğreniyorum, bir öğüdünüz var mı?', to: 'advice', effect: { happy: 0.15 } },
          { text: 'Şimdi otomatik, artık gerek yok.', to: 'modern', effect: { happy: -0.1 } },
        ],
      },
      advice: { say: 'Acele etme. Kolu çevirmeden önce sinyale bir kere daha bak. Bir kere daha bakmak kimseyi geç bırakmaz, evladım.', face: 'happy', end: true, effect: { score: 100 } },
      modern: { say: 'Otomatik, otomatik… Makine de yanılır evladım. Sen yine de bir kere daha bak.', face: 'angry', end: true },
      watch: {
        say: 'Durmadı, ben durdurdum. 6.40\'ta. Rahmetli Saadet\'le o dakika tanıştık, aynı perondaydık.',
        face: 'sad',
        options: [
          { text: 'Nasıl tanıştınız?', to: 'saadet' },
          { text: 'Saati tamir ettireyim mi size?', to: 'fix', effect: { happy: -0.1 } },
        ],
      },
      fix: { say: 'Yok, yok! Bu saat bozuk değil, sadece bekliyor. Sen anlamazsın evladım.', face: 'angry', end: true },
      saadet: {
        say: 'İlk sefer günü, peronda şapkası rüzgârla uçtu. Ben makası bırakıp şapkayı yakaladım. Amirim az kalsın beni kovuyordu.',
        face: 'happy',
        options: [
          { text: 'Ama değmiş, değil mi?', to: 'worth', effect: { happy: 0.2, flag: 'saadetTold', note: 'Rahmi Bey, Saadet Hanım\'la peronda nasıl tanıştığını anlattı', icon: '🎩', resume: 'later' } },
          { text: 'Makası bırakmak tehlikeliymiş.', to: 'danger' },
        ],
      },
      worth: { say: 'Kırk sekiz yıl evli kaldık. Değmez mi? Ben hayatımda bir hata yaptım, o da en güzel hatamdı.', face: 'happy', end: true },
      danger: { say: 'Tehlikeliydi. Neyse ki tren beş dakika geç kaldı. Kader treni de rötar yaptırdı galiba.', face: 'happy', end: true, effect: { resume: 'later', flag: 'saadetTold' } },
      time: {
        say: 'Ne diyorsun evladım! Bak, cep saatim kımıldıyor… 6.39… 6.40! Yelkovan ilk defa yerinden oynadı!',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açtım, zaman içeri akıyor.', to: 'timeOpen', if: { windowOpen: true } },
          { text: 'Cam kapalı, belki ondandır.', to: 'timeShut', if: { windowOpen: false } },
        ],
      },
      timeOpen: { say: 'Peronun kokusu, kömür dumanı… Saadet\'in parfümü! Kaptan, sağ ol. Al şu prizmayı, bir dakikalığına 1962\'ye döndüm.', face: 'happy', end: true, effect: { happy: 0.25, prisms: 1, note: 'Rahmi Bey zaman biyomunda 1962\'yi hissetti', icon: '⏳' } },
      timeShut: { say: 'Belki. Açsan, kim bilir, o peronu bir daha görürüm.', face: 'neutral', end: true },
      later: {
        say: 'Evladım, düşündüm de… Saati yeniden kursam mı? 6.40\'ta takılı kalmak Saadet\'in istediği şey olmazdı belki.',
        face: 'neutral',
        options: [
          { text: 'Kurun. Zaman ilerlesin, anılar kalır.', to: 'wind', effect: { happy: 0.2 } },
          { text: 'Kurmayın. O dakika sizin.', to: 'keep', effect: { happy: 0.15 } },
        ],
      },
      wind: { say: 'Tık, tık… Çalışıyor. Saadet de "Rahmi, yürü artık" derdi. Yürüyorum işte, bastonumla.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Rahmi Bey cep saatini kırk yıl sonra yeniden kurdu', icon: '🕰️' } },
      keep: { say: 'Haklısın. Bazı dakikalar ömür boyu sürer. Bu saat de o dakikanın bekçisi, tıpkı benim makas bekçiliğim gibi.', face: 'happy', end: true, done: true, effect: { note: 'Rahmi Bey cep saatini 6.40\'ta bırakmaya karar verdi', icon: '⌚' } },
    },
  },
];
