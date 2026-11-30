// Biyom yolcu hikâyeleri (A): bulutlar, uzay, çöl. Biçim: ../DialogueEngine.js başlığı.
export default [
  // ------------------------------------------------------------------ BULUTLAR
  // ------------------------------------------------------------------ Balonlu Çocuk
  {
    id: 'balloonKid',
    name: 'Balonlu Çocuk',
    bio: 'Sekiz yaşındaki Defne, panayırda elinden kaçan kırmızı balonun peşinden trene bindi. Balonun ipine dedesinin son mektubunu bağlamıştı.',
    mood: 'happy',
    greetings: ['Kaptan amca! Balonumu gören oldu mu?', 'Bugün bulutları saydım, tam kırk iki tane!', 'Dedeme mektup yazdım, bu sefer sıkı bağladım.'],
    refuse: ['Şimdi pencereden bakıyorum, kaçırmamam lazım!', 'Sonra konuşalım mı? Bir bulut balona benziyordu…', 'Hı-hı… bir dakika.'],
    nodes: {
      start: {
        say: 'Kaptan amca, kırmızı bir balon gördünüz mü? İpinde bir zarf asılıydı.',
        face: 'surprised',
        options: [
          { text: 'Görmedim ama anlat, ne oldu?', to: 'lost' },
          { text: 'Elindeki bu yeşil balon kimin?', to: 'green' },
          { text: 'Bak, dışarısı baştan aşağı bulut!', to: 'clouds', if: { biome: 'clouds' } },
          { text: 'Trende balon kovalanmaz, otur yerine.', to: 'scold', effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      scold: { say: 'Tamam… Oturuyorum. Ama balonum yine de bir yerlerde.', face: 'sad', end: true },
      lost: {
        say: 'Panayırda elimden kaçtı. İpine dedeme yazdığım mektubu bağlamıştım. Annem "Dedenin adresi artık gökyüzü" demişti.',
        face: 'sad',
        options: [
          { text: 'Deden seni çok severdi, eminim.', to: 'grandpa', effect: { happy: 0.15 } },
          { text: 'Mektupta ne yazıyordu?', to: 'letter' },
        ],
      },
      grandpa: {
        say: 'Bana uçurtma yapmayı o öğretmişti. Rüzgârı arkana al, ipi bırakma, derdi. Ben bıraktım ama…',
        face: 'sad',
        options: [
          { text: 'Bazen bırakmak da göndermektir.', to: 'sent', effect: { happy: 0.2, flag: 'sent', note: 'Defne, kaçan balonunun dedesine ulaştığına inandı', icon: '🎈', resume: 'later' } },
          { text: 'Yenisini alırız, üzülme.', to: 'newOne', effect: { happy: -0.05 } },
        ],
      },
      sent: { say: 'Yani… mektup yerine ulaştı mı? O zaman ağlamıyorum. Dedem okurken gülümsüyordur.', face: 'happy', end: true },
      newOne: { say: 'Yenisi aynı olmaz ki. O balonu dedemle birlikte seçmiştik.', face: 'sad', end: true },
      letter: {
        say: 'Okulda resim yarışmasını kazandığımı yazmıştım. Bir de onu özlediğimi. Gerçi onu her mektupta yazıyorum.',
        face: 'neutral',
        options: [
          { text: 'Resminde ne çizmiştin?', to: 'drawing' },
          { text: 'Yeni bir mektup yazalım mı?', to: 'newLetter', effect: { happy: 0.15, flag: 'newLetter', note: 'Defne dedesine yeni bir mektup yazmaya başladı', icon: '✉️', resume: 'later' } },
        ],
      },
      drawing: { say: 'Bu treni! Ama o zaman bilmiyordum, uydurmuştum. Gerçeği daha güzelmiş.', face: 'happy', end: true, effect: { happy: 0.1 } },
      newLetter: { say: 'Evet! Bu sefer ipi üç kere düğümlerim. Siz de bir satır yazar mısınız? "Torununuza iyi bakıyoruz" diye.', face: 'happy', end: true },
      green: {
        say: 'Bunu yolda bir teyze verdi. Ama kırmızının yerini tutmuyor, ipi bile kısa.',
        face: 'neutral',
        options: [
          { text: 'İpine bir şey bağlamak ister misin?', to: 'letter' },
          { text: 'Yeşil de güzel bir renk aslında.', to: 'greenNice', effect: { happy: 0.05 } },
        ],
      },
      greenNice: { say: 'Dedemin gözleri yeşildi. Hiç öyle düşünmemiştim. Tamam, bunu da seveceğim.', face: 'happy', end: true },
      clouds: {
        say: 'Bunlar çok alçak! Balonum burada bir yere takılmıştır. Kırmızı bir şey görürseniz söyler misiniz?',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açtım, birlikte bakalım.', to: 'cloudsOpen', if: { windowOpen: true } },
          { text: 'Pencereyi açayım, sonra bakalım.', to: 'cloudsShut', if: { windowOpen: false } },
        ],
      },
      cloudsOpen: { say: 'Orada! Şu bulutun ucunda kırmızı bir nokta… Uçup gitti. Ama yukarı gidiyordu, değil mi? Doğru yere!', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, flag: 'saw', note: 'Defne bulutların arasında kırmızı balonunu gördü', icon: '🎈' } },
      cloudsShut: { say: 'Camdan pek görünmüyor. Açarsanız sıkı tutunurum, söz.', face: 'neutral', end: true },
      later: {
        say: 'Kaptan amca, sizce gökyüzünde postacı var mı? Mektuplar kime teslim ediliyor?',
        face: 'neutral',
        options: [
          { text: 'Rüzgâr dağıtıyor, hiç şaşmaz.', to: 'laterWind', effect: { happy: 0.15 } },
          { text: 'Belki de yıldızlar okuyordur.', to: 'laterStars', effect: { happy: 0.15 } },
        ],
      },
      laterWind: { say: 'Dedem de rüzgârı severdi. O zaman mektuplarım hep yerine gider. Sağ olun!', face: 'happy', end: true, done: true, effect: { note: 'Defne artık mektuplarının rüzgârla gittiğine inanıyor', icon: '🌬️' } },
      laterStars: { say: 'O zaman bu gece en parlak yıldıza el sallayacağım. Dedem anlar.', face: 'happy', end: true, done: true, effect: { note: 'Defne bu gece en parlak yıldıza el sallayacak', icon: '⭐' } },
    },
  },

  // ------------------------------------------------------------------ Pijamalı Yolcu
  {
    id: 'pajama',
    name: 'Pijamalı Yolcu',
    bio: 'Muhasebeci Selim Bey, uyurgezerken evinin arka bahçesinden bu trene binmiş. Gündüzleri hiç dinlenemeyen biri olarak burada ilk kez rahatlıyor.',
    mood: 'sleepy',
    greetings: ['İyi uykular… ya da günaydın, hangisiyse.', 'Terliklerimden biri hâlâ kayıp, kaptan.', 'Burada saati kimse sormuyor, ne güzel.'],
    refuse: ['Mmh… beş dakika daha.', 'Şu an bir rüyanın tam ortasındayım.', 'Sonra, kaptan, sonra…'],
    nodes: {
      start: {
        say: 'Affedersiniz, kaptan… Burası benim yatak odam değil, değil mi? Son hatırladığım şey kendi yastığımdı.',
        face: 'sleepy',
        options: [
          { text: 'Rüya Treni\'ne hoş geldiniz.', to: 'welcome' },
          { text: 'Pijamayla nasıl bindiniz buraya?', to: 'how' },
          { text: 'Bulutların üstündeyiz, uyanık mısınız?', to: 'clouds', if: { biome: 'clouds' } },
          { text: 'Biletiniz yoksa inmeniz gerekecek.', to: 'harsh', effect: { happy: -0.2, cooldown: 75 } },
        ],
      },
      harsh: { say: 'Biletim cüzdanımda, cüzdanım da komodinin üstünde. Kusura bakmayın, uyurken pek hazırlıklı olmuyor insan.', face: 'angry', end: true },
      welcome: {
        say: 'Rüya Treni mi? Annem çocukken anlatırdı. Uyuyamayanları alır, sabaha dinlenmiş bırakırmış.',
        face: 'surprised',
        options: [
          { text: 'Uzun zamandır uyuyamıyor musunuz?', to: 'insomnia' },
          { text: 'Anneniz doğru söylemiş.', to: 'mother', effect: { happy: 0.1 } },
        ],
      },
      how: {
        say: 'Uyurgezerim. Karım bahçe kapısını kilitler, ben anahtarı bulurum. Bu gece kapının ardında ray varmış.',
        face: 'neutral',
        options: [
          { text: 'Neden bu kadar huzursuzsunuz?', to: 'insomnia' },
          { text: 'Karınız merak etmesin, haber verelim.', to: 'wife', effect: { happy: 0.1 } },
        ],
      },
      insomnia: {
        say: 'Yirmi yıldır muhasebeciyim. Gece gözümü kapatsam rakamlar sayfa sayfa akar. Bir kuruş fark bulmadan uyuyamam.',
        face: 'sad',
        options: [
          { text: 'Bu trende hesap tutan yok, rahat olun.', to: 'relief', effect: { happy: 0.25, flag: 'relief', note: 'Selim Bey yıllar sonra rakamsız bir uyku çekti', icon: '😴', resume: 'later' } },
          { text: 'O fark bulununca rahatlar mısınız?', to: 'diff' },
        ],
      },
      relief: { say: 'Hesap yok mu? Hiç mi? O hâlde… şu battaniyeyi biraz çekeyim. Teşekkür ederim, kaptan.', face: 'sleepy', end: true },
      diff: { say: 'Hayır. Biri bulunur, öteki başlar. Galiba aradığım şey rakamlarda değil.', face: 'sad', end: true },
      mother: { say: 'Hep ondan duyduğum masallarla büyüdüm. Şimdi içindeyim, ne tuhaf. Bir çay içsem hiç fena olmazdı.', face: 'happy', end: true },
      wife: { say: 'Sabah uyanınca görür, yerimin soğuk olduğunu anlar. Not bırakabilir misiniz? "Selim iyi, trende" diye.', face: 'neutral', end: true, effect: { note: 'Selim Bey karısına "trende, iyiyim" diye not bıraktı', icon: '📝' } },
      clouds: {
        say: 'Bulutların üstünde mi? Rüyalarımda hep düşüyordum buradan. Ama şimdi tren beni taşıyor, düşmüyorum.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açtım, elinizi uzatın.', to: 'cloudsOpen', if: { windowOpen: true } },
          { text: 'Düşmezsiniz, güvendesiniz.', to: 'cloudsSafe', effect: { happy: 0.1 } },
        ],
      },
      cloudsOpen: { say: 'Islak… ve serin! Gerçekten buluta dokundum. Bunu kimse bana inanmaz. Alın, cebimden çıktı, sizde kalsın.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Selim Bey pencereden uzanıp bir buluta dokundu', icon: '☁️' } },
      cloudsSafe: { say: 'Güvende… Bu kelimeyi en son ne zaman duydum, hatırlamıyorum.', face: 'sleepy', end: true },
      later: {
        say: 'Kaptan, sabah olunca beni eve bırakacak mısınız? Açıkçası… ilk kez dönmek istemiyorum.',
        face: 'neutral',
        options: [
          { text: 'Döneceksiniz ama bu dinginliği alarak.', to: 'laterHome', effect: { happy: 0.2 } },
          { text: 'Bir sefer daha uyurgezerseniz buradayız.', to: 'laterBack', effect: { happy: 0.15 } },
        ],
      },
      laterHome: { say: 'Haklısınız. Bu sabah defterleri açmadan önce bir pencere açacağım. Söz.', face: 'happy', end: true, done: true, effect: { note: 'Selim Bey her sabah önce pencere açmaya söz verdi', icon: '🪟' } },
      laterBack: { say: 'O zaman bahçe kapısının anahtarını saklamayacağım. Karım kızacak ama değer.', face: 'happy', end: true, done: true, effect: { note: 'Selim Bey Rüya Treni\'ne yeniden binmeye niyetli', icon: '🗝️' } },
    },
  },

  // ------------------------------------------------------------------ Gökyüzü Gezgini
  {
    id: 'skyWanderer',
    name: 'Gökyüzü Gezgini',
    bio: 'Bulut ülkesinde rüzgârgülü bekçisi olan Lâl, rüzgârın yönünü değiştiren kayıp gümüş kanadı arıyor. Kanat olmadan yağmurlar yanlış yere yağıyor.',
    mood: 'neutral',
    greetings: ['Rüzgâr bugün doğudan esiyor, kaptan. İyiye işaret.', 'Kanadın izini sürmeye devam ediyorum.', 'Bulutlar seni sordu, selam söylediler.'],
    refuse: ['Şu an rüzgârı dinliyorum, sonra.', 'Bir esinti geçti, kaçırmayayım.', 'Bekle biraz kaptan.'],
    nodes: {
      start: {
        say: 'Kaptan, rüzgâr bu treni seviyor. Biliyor musun, hangi yöne gittiğinizi ben söyleyebilirim.',
        face: 'neutral',
        options: [
          { text: 'Rüzgârı okuyabiliyor musun?', to: 'read' },
          { text: 'Neden trendesin? Burası senin evin.', to: 'why', if: { biome: 'clouds' } },
          { text: 'Sırtındaki bu tek kanat ne?', to: 'wing' },
          { text: 'Yönü makaslar belirliyor, rüzgâr değil.', to: 'proud', effect: { happy: -0.1, cooldown: 45 } },
        ],
      },
      proud: { say: 'Makasları kim yağlar sanıyorsun? Neyse, sen bilirsin.', face: 'angry', end: true },
      read: {
        say: 'Rüzgârgülü bekçisiyim. Bulut ülkesinde kırk iki gülü kurarım; yağmurun nereye yağacağını onlar söyler.',
        face: 'happy',
        options: [
          { text: 'Peki şimdi neden yoldasın?', to: 'why' },
          { text: 'Yağmuru sen mi yağdırıyorsun?', to: 'rain' },
        ],
      },
      rain: { say: 'Ben yalnızca yolu gösteririm. Yağmur kendi karar verir, inatçıdır. Tıpkı senin kazanın gibi.', face: 'happy', end: true },
      why: {
        say: 'En büyük gülün gümüş kanadı koptu. O olmadan bulutlar yolunu şaşırıyor, yağmur çöle değil denize yağıyor.',
        face: 'sad',
        options: [
          { text: 'Kanadı nerede kaybettin?', to: 'where' },
          { text: 'Sırtındaki kanat o mu?', to: 'wing' },
        ],
      },
      wing: {
        say: 'Bu benim kendi kanadım, teki fırtınada yırtıldı. Gümüş kanadı ararken uçamıyorum, o yüzden trene bindim.',
        face: 'sad',
        options: [
          { text: 'Yardım edebileceğim bir şey var mı?', to: 'help', effect: { happy: 0.15 } },
          { text: 'Bir kanatla da yol alınır.', to: 'oneWing', effect: { happy: 0.1 } },
        ],
      },
      oneWing: { say: 'Yürümek yavaştır ama insan çok şey görür. Bu treni de yoksa hiç tanımazdım.', face: 'neutral', end: true },
      where: {
        say: 'Fırtına onu çöle doğru savurdu, kumlara gömülmüştür. Ama gümüş güneşte parlar; dikkatli bakan görür.',
        face: 'neutral',
        options: [
          { text: 'Çöle varınca gözümü dört açarım.', to: 'promise', effect: { happy: 0.2, flag: 'promise', note: 'Lâl\'e çölde gümüş kanadı aramaya söz verdin', icon: '🪶', resume: 'later' } },
          { text: 'Kumda bir kanat bulmak imkânsız.', to: 'hopeless', effect: { happy: -0.15 } },
        ],
      },
      help: {
        say: 'Trenin çölden geçtiğini duydum. Pencereden kumda parlayan bir şey görürsen bana haber ver, yeter.',
        face: 'happy',
        options: [
          { text: 'Söz, haber vereceğim.', to: 'promise', effect: { happy: 0.2, flag: 'promise', note: 'Lâl\'e çölde gümüş kanadı aramaya söz verdin', icon: '🪶', resume: 'later' } },
          { text: 'Söz veremem, işim çok.', to: 'busy', effect: { happy: -0.05 } },
        ],
      },
      promise: { say: 'Bulutlar sözünü duydu. Onlar unutmaz, ben de unutmam.', face: 'happy', end: true },
      hopeless: { say: 'İmkânsız mı? Bir trenin bulutların üstünden geçmesi de imkânsızdı.', face: 'angry', end: true },
      busy: { say: 'Anlıyorum. Kazan, makas, yolcular… Yine de bir ara pencereye bakarsın belki.', face: 'neutral', end: true },
      later: {
        say: 'Kaptan, kumda bir şey parladı mı? Rüzgâr dün gece bana bir şey fısıldadı ama tam anlayamadım.',
        face: 'neutral',
        options: [
          { text: 'Çöldeyiz, şimdi bakalım!', to: 'laterDesert', if: { biome: 'desert' } },
          { text: 'Henüz görmedim, ama bakıyorum.', to: 'laterWait' },
        ],
      },
      laterWait: { say: 'Sabırlıyım. Rüzgâr da öyle. Çöle varınca yine konuşuruz.', face: 'neutral', end: true, effect: { resume: 'later' } },
      laterDesert: {
        say: 'İşte! Şu tepenin yamacında, güneşi yansıtıyor… Bu o! Gümüş kanat!',
        face: 'surprised',
        options: [
          { text: 'Pencere açık, rüzgârı çağır!', to: 'laterFound', if: { windowOpen: true } },
          { text: 'Pencereyi açayım mı?', to: 'laterClosed', if: { windowOpen: false } },
        ],
      },
      laterFound: { say: 'Rüzgâr onu getirdi, avucumda! Kırk iki gül yine dönecek. Bu borcumu ödeyemem kaptan, ama şu tüyü al.', face: 'happy', end: true, done: true, effect: { happy: 0.3, prisms: 3, note: 'Lâl çölde kayıp gümüş kanadı buldu', icon: '🪶' } },
      laterClosed: { say: 'Evet, aç lütfen! Rüzgâr cama çarpıyor, içeri girmek istiyor.', face: 'surprised', end: true, effect: { resume: 'later' } },
    },
  },

  // ------------------------------------------------------------------ UZAY
  // ------------------------------------------------------------------ Uzay Kâşifi
  {
    id: 'spaceExplorer',
    name: 'Uzay Kâşifi',
    bio: 'Astronot Deniz Kaya, Ay\'da kırk gün kaldıktan sonra Dünya\'ya dönemedi; kapsülü bu trenin raylarına indi. Kızının doğum gününe yetişmeye çalışıyor.',
    mood: 'neutral',
    greetings: ['Kaptan, rotamız hâlâ doğru mu?', 'Telsizim bugün bir kez cızırdadı. Umut var.', 'Kızımın doğum günü yaklaşıyor, sayıyorum.'],
    refuse: ['Telsizi dinliyorum, bir dakika.', 'Hesap yapıyorum kaptan, sonra.', 'Şu an değil, lütfen.'],
    nodes: {
      start: {
        say: 'Kaptan, bu tren Dünya\'ya uğruyor mu? Kapsülüm raylarınıza indi, haritamda böyle bir yer yok.',
        face: 'neutral',
        options: [
          { text: 'Uzaydan mı geliyorsunuz gerçekten?', to: 'space' },
          { text: 'Neden bu kadar acelen var?', to: 'hurry' },
          { text: 'Dışarıya bakın, yıldızların arasındayız.', to: 'cosmic', if: { biome: 'cosmic' } },
          { text: 'Kask çıkarılmadan trende oturulmaz.', to: 'helmet', effect: { happy: -0.1, cooldown: 45 } },
        ],
      },
      helmet: { say: 'Haklısınız ama çıkarırsam basınç değişir. Kuralı biliyorum, sadece… pek uygun değil şu an.', face: 'angry', end: true },
      space: {
        say: 'Ay\'da kırk gün kaldım. Dönüş günü kapsül sapıttı, gözümü açtığımda bu trenin önündeydim.',
        face: 'surprised',
        options: [
          { text: 'Ay\'da ne yapıyordunuz?', to: 'moon' },
          { text: 'Ailenize haber verebildiniz mi?', to: 'hurry' },
        ],
      },
      moon: { say: 'Toprak örneği topladım, bir de kızım için Ay taşı. Gerçi şimdi cebimde yalnızca toz kaldı.', face: 'neutral', end: true },
      hurry: {
        say: 'Kızım Ece yedi yaşına giriyor. Ona "doğum gününde döneceğim" diye söz verdim. Bir astronot sözünden dönmez.',
        face: 'sad',
        options: [
          { text: 'Ona yetiştirmek için elimden geleni yaparım.', to: 'promise', effect: { happy: 0.2, flag: 'promise', note: 'Deniz Kaya\'ya kızının doğum gününe yetişeceğini söyledin', icon: '🎂', resume: 'later' } },
          { text: 'Yetişemezseniz sizi anlar mı?', to: 'doubt' },
        ],
      },
      promise: { say: 'Teşekkür ederim. Bu trende ilk kez yere ayak basmış gibi hissediyorum.', face: 'happy', end: true },
      doubt: {
        say: 'Anlar. Ama her yıl pastasındaki mumu benimle üflemek ister. Geçen yıl telsizden üflemiştik.',
        face: 'sad',
        options: [
          { text: 'Bu yıl da bir yolunu buluruz.', to: 'promise', effect: { happy: 0.2, flag: 'promise', note: 'Deniz Kaya\'ya kızının doğum gününe yetişeceğini söyledin', icon: '🎂', resume: 'later' } },
          { text: 'Bazı sözler tutulamaz, ne yazık ki.', to: 'harsh', effect: { happy: -0.2 } },
        ],
      },
      harsh: { say: 'Biliyorum. Ama bunu ona ben söylemek istemiyorum.', face: 'sad', end: true },
      cosmic: {
        say: 'Burası… Ay\'dan dönerken geçtiğim yer! Şu üç yıldız, kapsülün penceresinden de böyle görünüyordu.',
        face: 'surprised',
        options: [
          { text: 'Pencere açık, telsizi deneyin.', to: 'radio', if: { windowOpen: true } },
          { text: 'Eve yakın mıyız sizce?', to: 'close' },
        ],
      },
      radio: { say: 'Cızırtı… bir ses! "Baba?" dedi! Ece! Kısacık ama duydum. Kaptan, bu yıldızlar size şans getirsin.', face: 'happy', end: true, effect: { happy: 0.25, prisms: 2, flag: 'heard', note: 'Deniz Kaya telsizden kızının sesini duydu', icon: '📻' } },
      close: { say: 'Yıldızlara göre yarı yoldayız. Gerisini sizin raylarınıza emanet ediyorum.', face: 'neutral', end: true },
      later: {
        say: 'Kaptan, doğum günü bu gece. Dünya\'ya varamasak bile bir mum yakabilir miyim? Telsiz bazen çekiyor.',
        face: 'neutral',
        options: [
          { text: 'Tabii, birlikte kutlayalım.', to: 'laterCelebrate', effect: { happy: 0.25 } },
          { text: 'Ateş yasak ama fenerle yaparız.', to: 'laterLamp', effect: { happy: 0.2 } },
        ],
      },
      laterCelebrate: { say: 'İyi ki doğdun Ece! Duydun mu? Kaptan da söyledi. Bu yıl iki kişi üfledik.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Deniz Kaya kızının doğum gününü trende kutladı', icon: '🎂' } },
      laterLamp: { say: 'Fenerin ışığını üç kez söndürüp yakacağım, Ece bunu anlar. Bizim işaretimizdir.', face: 'happy', end: true, done: true, effect: { note: 'Deniz Kaya kızına fenerle doğum günü işareti yolladı', icon: '🔦' } },
    },
  },

  // ------------------------------------------------------------------ Ay Tavşanı
  {
    id: 'moonRabbit',
    name: 'Ay Tavşanı',
    bio: 'Ay\'da yüzyıllardır havanda pirinç döven tavşan, havanının tokmağını yeryüzüne düşürdü. Dolunay gecesine kadar bulamazsa Ay\'ın yüzündeki gölgesi silinecek.',
    mood: 'neutral',
    greetings: ['Pıt pıt… merhaba kaptan.', 'Kulaklarım rüzgârı dinliyor, tokmağı sezerim.', 'Bugün Ay biraz solgun, gördün mü?'],
    refuse: ['Şşş… kulağım bir şeye takıldı.', 'Şimdi düşünüyorum, sonra konuşalım.', 'Burnum kaşınıyor, pardon.'],
    nodes: {
      start: {
        say: 'Kaptan, çocuklar Ay\'a bakınca beni görür. Kulaklarım, havanım, tokmağım… Ama bu gece bakarlarsa tokmağı göremeyecekler.',
        face: 'sad',
        options: [
          { text: 'Tokmağına ne oldu?', to: 'lost' },
          { text: 'Ay\'da gerçekten pirinç mi dövüyorsun?', to: 'rice' },
          { text: 'Ay şu an pencerenin tam karşısında!', to: 'cosmic', if: { biome: 'cosmic' } },
          { text: 'Tavşanlar konuşmaz, bu bir rüya.', to: 'rude', effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      rude: { say: 'Rüyaysa ne olmuş? Rüyadakiler de üzülür kaptan.', face: 'angry', end: true },
      rice: {
        say: 'Pirinç değil, ışık döverim. Havanımda ezdiğim ışıktan ayın parlaklığı olur. Çok eski bir iştir.',
        face: 'happy',
        options: [
          { text: 'Tokmak olmadan ne olur?', to: 'lost' },
          { text: 'Bu işi sana kim verdi?', to: 'who' },
        ],
      },
      who: { say: 'Aç bir yolcuya kendimi ikram etmek istemiştim. O yolcu beni Ay\'a yerleştirdi. İyiliğin ödülü bazen bir iştir.', face: 'neutral', end: true },
      lost: {
        say: 'Geçen hafta kuyruklu yıldız geçerken kollarım titredi, tokmak yeryüzüne düştü. Bir yerde, bir bahçede yatıyor olmalı.',
        face: 'sad',
        options: [
          { text: 'Bahçeye vardığımızda birlikte ararız.', to: 'promise', effect: { happy: 0.2, flag: 'promise', note: 'Ay Tavşanı\'na bahçede tokmağı aramaya söz verdin', icon: '🐇', resume: 'later' } },
          { text: 'Yeni bir tokmak yapsan olmaz mı?', to: 'newOne' },
        ],
      },
      newOne: { say: 'O tokmak ayın ilk dalından oyuldu. Bir daha öyle dal yetişmez.', face: 'sad', end: true },
      promise: { say: 'Kulaklarımı dikiyorum, burnum da hazır. Sen de yolu açık tut, kaptan.', face: 'happy', end: true },
      cosmic: {
        say: 'Evim! Bak, yüzündeki gölgede bir boşluk var. İşte tokmağın durduğu yer orası.',
        face: 'sad',
        options: [
          { text: 'Pencere açık, sesini duyurabilirsin.', to: 'call', if: { windowOpen: true } },
          { text: 'Merak etme, tokmağı bulacağız.', to: 'promise', effect: { happy: 0.2, flag: 'promise', note: 'Ay Tavşanı\'na bahçede tokmağı aramaya söz verdin', icon: '🐇', resume: 'later' } },
        ],
      },
      call: { say: 'Ay\'a seslendim, gölgem bir an kıpırdadı. Beni bekliyor. Al, kürkümden düşen bu ışık senin.', face: 'happy', end: true, effect: { happy: 0.15, prisms: 1, note: 'Ay Tavşanı pencereden evine seslendi', icon: '🌕' } },
      later: {
        say: 'Kaptan, burnum bir şey koklıyor… Ay ışığı kokusu. Yakındayız galiba.',
        face: 'surprised',
        options: [
          { text: 'Bahçedeyiz, çiçeklerin arasına bak!', to: 'laterGarden', if: { biome: 'garden' } },
          { text: 'Henüz bahçeye varmadık.', to: 'laterWait' },
        ],
      },
      laterWait: { say: 'O zaman sabırla beklerim. Tavşanlar sabırlıdır, inanmazsın ama.', face: 'neutral', end: true, effect: { resume: 'later' } },
      laterGarden: { say: 'İşte, şu ay çiçeğinin dibinde! Tokmağım! Bu gece Ay tam olacak. Al, havanımın ilk ışığı senin.', face: 'happy', end: true, done: true, effect: { happy: 0.3, prisms: 3, note: 'Ay Tavşanı tokmağını bahçede buldu', icon: '🌕' } },
    },
  },

  // ------------------------------------------------------------------ Yıldız Toplayıcısı
  {
    id: 'starCollector',
    name: 'Yıldız Toplayıcısı',
    bio: 'İhtiyar Nur Hanım, gökten kayan yıldızları kavanozlara toplar; her kavanozda bir dilek saklıdır. Dilek sahiplerini bulup kavanozları teslim etmeye çalışıyor.',
    mood: 'happy',
    greetings: ['Kavanozlarım bugün çok parlak, bir şey kutluyorlar galiba.', 'Bir dilek daha sahibine kavuştu, kaptan.', 'Gözlerin parlıyor, dilek mi tuttun?'],
    refuse: ['Kavanozları sayıyorum, şaşırmayayım.', 'Biraz sonra, yavrum.', 'Şu an bir yıldız düşebilir, bakıyorum.'],
    nodes: {
      start: {
        say: 'Ah, kaptan! Bu kavanozlarda kayan yıldızlar var. Her biri birinin dileği. Sahiplerine götürüyorum.',
        face: 'happy',
        options: [
          { text: 'Dilekleri sahiplerine mi götürüyorsunuz?', to: 'wishes' },
          { text: 'Kavanozların biri sönük, neden?', to: 'dim' },
          { text: 'Yıldızlar şimdi tam önümüzde kayıyor!', to: 'cosmic', if: { biome: 'cosmic' } },
          { text: 'Kavanozlar koridoru kapatıyor, toplayın.', to: 'grump', effect: { happy: -0.1, cooldown: 45 } },
        ],
      },
      grump: { say: 'Toplarım, toplarım. Ama dikkat et, yıldızlar kırgınlığı hemen anlar.', face: 'angry', end: true },
      wishes: {
        say: 'Kayan yıldıza dilek tutan unutur, yıldız unutmaz. Ben de yıldızları toplayıp sahiplerine hatırlatırım.',
        face: 'happy',
        options: [
          { text: 'Bu trende sahibi olan var mı?', to: 'owner' },
          { text: 'Sizin de bir dileğiniz var mı?', to: 'herWish' },
        ],
      },
      owner: { say: 'Var! Şu mavi kavanoz bu vagondan birine ait. Ama kime, onu ancak dilek kendisi söyler.', face: 'surprised', end: true },
      herWish: {
        say: 'Gençken bir dilek tuttum: kardeşimi bir gün yeniden görmek. Kırk yıldır kavanozunu arıyorum, bir türlü bulamadım.',
        face: 'sad',
        options: [
          { text: 'Belki bu trende bir yerdedir.', to: 'hope', effect: { happy: 0.2, flag: 'hope', note: 'Nur Hanım kardeşinin dilek kavanozunu arıyor', icon: '🫙', resume: 'later' } },
          { text: 'Kırk yıl çok uzun, bırakın artık.', to: 'giveUp', effect: { happy: -0.2 } },
        ],
      },
      hope: { say: 'Senin ağzından çıkınca inanası geliyor insanın. Gözümü kavanozlardan ayırmayacağım.', face: 'happy', end: true },
      giveUp: { say: 'Bırakırsam kim hatırlayacak onu? Sen olsan bırakır mıydın?', face: 'sad', end: true },
      dim: {
        say: 'Bu dilek sahibine geç kaldı. Sahibi vazgeçince yıldız da söner. Üzücü ama böyle.',
        face: 'sad',
        options: [
          { text: 'Yeniden parlatmanın yolu yok mu?', to: 'relight' },
          { text: 'Sizin kardeşinizin dileği de böyle mi?', to: 'herWish' },
        ],
      },
      relight: { say: 'Biri o dileği yeniden tutarsa parlar. Bazen yabancı bir el de yeter. İstersen sen tut.', face: 'neutral', end: true, effect: { happy: 0.1 } },
      cosmic: {
        say: 'Bak! Şu kayan yıldızı gördün mü? Biri dilek tuttu az önce. Hemen kavanozu hazırlıyorum!',
        face: 'surprised',
        options: [
          { text: 'Pencere açık, uzanın!', to: 'catch', if: { windowOpen: true } },
          { text: 'Pencereyi açmam gerekiyor.', to: 'missed', if: { windowOpen: false } },
        ],
      },
      catch: { say: 'Yakaladım! Sıcacık. Bu dilek… bir çocuğun "babam eve dönsün" dileği. Hemen götüreceğim. Al, sana bir kırıntı.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 2, note: 'Nur Hanım pencereden kayan bir yıldız yakaladı', icon: '🌠' } },
      missed: { say: 'Kaçtı… Neyse, gökyüzü cömerttir, yenisi gelir.', face: 'neutral', end: true },
      later: {
        say: 'Kaptan! Dün gece bir kavanoz kendi kendine ısındı. İçinde iki kişinin dileği var gibi. Bakar mısın?',
        face: 'surprised',
        options: [
          { text: 'Kardeşinizin dileği olabilir mi?', to: 'laterSister', effect: { happy: 0.3 } },
          { text: 'Açmadan önce emin olalım.', to: 'laterWait' },
        ],
      },
      laterWait: { say: 'Haklısın, aceleye gelmez. Kırk yıl beklediysem bir gece daha beklerim.', face: 'neutral', end: true, effect: { resume: 'later' } },
      laterSister: { say: 'Onun yazısı… "Ablamı bir gün yeniden göreyim." O da beni dilemiş! Yıllar sonra kavuşacağız. Teşekkürler kaptan.', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'Nur Hanım kardeşiyle aynı dileği tuttuklarını öğrendi', icon: '💫' } },
    },
  },

  // ------------------------------------------------------------------ ÇÖL
  // ------------------------------------------------------------------ Kervan Tüccarı
  {
    id: 'caravanMerchant',
    name: 'Kervan Tüccarı',
    bio: 'Baharat tüccarı Halil Efendi, otuz yıl develerle çölü aştı. Kervanı kum fırtınasında dağıldı; son devesi Zümrüt\'ü bulana dek trenle yol alıyor.',
    mood: 'happy',
    greetings: ['Selamün aleyküm kaptan! Bugünkü fiyat: bir tebessüm.', 'Zümrüt\'ten haber var mı, ne dersin?', 'Tarçın kokusu alıyorsan benim çantamdandır.'],
    refuse: ['Hesap yapıyorum, sonra kaptan.', 'Pazarlık sonra, şimdi dinleniyorum.', 'Bir dakika, baharatları sayıyorum.'],
    nodes: {
      start: {
        say: 'Hoş geldin kaptan! Safran, tarçın, kakule… Ama korkma, satmıyorum. Bu trende ben de müşteriyim.',
        face: 'happy',
        options: [
          { text: 'Bir tüccar trende ne arıyor?', to: 'why' },
          { text: 'Çantada en kıymetli ne var?', to: 'precious' },
          { text: 'Dışarısı kum tepeleriyle dolu.', to: 'desert', if: { biome: 'desert' } },
          { text: 'Trende ticaret yasak, bilin.', to: 'rule', effect: { happy: -0.1, cooldown: 45 } },
        ],
      },
      rule: { say: 'Söyledim ya, satmıyorum. Ama bu sertlikle senden müşteri olmaz kaptan.', face: 'angry', end: true },
      why: {
        say: 'Kervanım kum fırtınasında dağıldı. Kırk devemden otuz dokuzunu buldum. Bir tek Zümrüt kayıp.',
        face: 'sad',
        options: [
          { text: 'Zümrüt\'ü neden bu kadar önemsiyorsun?', to: 'zumrut' },
          { text: 'Otuz dokuz deve az değil, şükret.', to: 'grateful', effect: { happy: -0.05 } },
        ],
      },
      grateful: { say: 'Şükrederim, ama sürüyü sayınca hep bir eksik çıkıyor. Bunu tüccar olmayan anlamaz.', face: 'neutral', end: true },
      zumrut: {
        say: 'Rahmetli babamın devesiydi. Yaşlıdır ama yolu benden iyi bilir. O olmadan kervan pusulasız kalır.',
        face: 'sad',
        options: [
          { text: 'Develer yolu bulur, o da seni bulur.', to: 'hope', effect: { happy: 0.2, flag: 'hope', note: 'Halil Efendi kayıp devesi Zümrüt\'ü arıyor', icon: '🐪', resume: 'later' } },
          { text: 'Nasıl tanırım onu?', to: 'describe' },
        ],
      },
      hope: { say: 'Allah ağzına sağlık. Bu sözü bir kavanoz kakuleye bile değişmem.', face: 'happy', end: true },
      describe: {
        say: 'Boynunda mavi boncuklu bir çan var, sol kulağı hafif kesik. Bir de ıslık çalınca diz çöker.',
        face: 'neutral',
        options: [
          { text: 'Çölde gözümü ondan ayırmam.', to: 'hope', effect: { happy: 0.2, flag: 'hope', note: 'Halil Efendi kayıp devesi Zümrüt\'ü arıyor', icon: '🐪', resume: 'later' } },
          { text: 'Islığı bana öğretir misin?', to: 'whistle', effect: { happy: 0.15, flag: 'whistle' } },
        ],
      },
      whistle: { say: 'Önce kısa, sonra uzun, sonra yine kısa. Babamın ıslığıydı. Şimdi sen de biliyorsun, bir emanet bu.', face: 'happy', end: true },
      precious: {
        say: 'Şu kesecikte bir avuç safran var. Annem düğününde bununla pilav pişirmiş. Satsam bir ev alırım, satmam.',
        face: 'happy',
        options: [
          { text: 'Neden satmazsın?', to: 'why' },
          { text: 'Pilavın tarifini verir misin?', to: 'recipe', effect: { happy: 0.1 } },
        ],
      },
      recipe: { say: 'Bir avuç sabır, iki avuç pirinç, bir tutam safran. Sabrı eksik koyan pilavı yakar, bunu unutma.', face: 'happy', end: true },
      desert: {
        say: 'İşte vatanım! Şu tepelerin ardında Kum Kuyusu var, kervanlar orada su içer. Zümrüt de oraya gider.',
        face: 'surprised',
        options: [
          { text: 'Pencere açık, ıslık çal!', to: 'call', if: { windowOpen: true } },
          { text: 'Pencereyi açıp bakalım mı?', to: 'closed', if: { windowOpen: false } },
        ],
      },
      call: { say: 'Islık çaldım… Uzaktan bir çan sesi! Duydun mu? Boncuklu çan! O yakında kaptan, yakında.', face: 'surprised', end: true, effect: { happy: 0.2, flag: 'heard', note: 'Halil Efendi çölde Zümrüt\'ün çan sesini duydu', icon: '🔔' } },
      closed: { say: 'Aç lütfen. Kum kokusu girsin, çan sesi de onunla girer belki.', face: 'neutral', end: true },
      later: {
        say: 'Kaptan, dün gece rüyamda Zümrüt\'ü gördüm, istasyonun yanında diz çökmüştü. Bir sonraki durak hangisi?',
        face: 'neutral',
        options: [
          { text: 'Çöl durağı. Islığı birlikte çalalım.', to: 'laterFound', if: { biome: 'desert' }, effect: { happy: 0.3 } },
          { text: 'Daha çöle varmadık, sabret.', to: 'laterWait' },
        ],
      },
      laterWait: { say: 'Sabır, pilavın da kervanın da sırrı. Bekliyorum.', face: 'neutral', end: true, effect: { resume: 'later' } },
      laterFound: { say: 'İşte! Diz çöktü, çanı çalıyor! Zümrüt! Kaptan, şu safranın yarısı senin. Annem de böyle isterdi.', face: 'happy', end: true, done: true, effect: { prisms: 3, note: 'Halil Efendi devesi Zümrüt\'e kavuştu', icon: '🐪' } },
    },
  },

  // ------------------------------------------------------------------ Çöl Gezgini
  {
    id: 'desertWanderer',
    name: 'Çöl Gezgini',
    bio: 'Arkeolog Leyla Demir, kumların altına gömülü bir şehrin haritasını taşıyor. Hocası ona haritayı bırakıp kayboldu; Leyla hem şehri hem hocasını arıyor.',
    mood: 'neutral',
    greetings: ['Kaptan, toz bezini unutmadım, söz.', 'Haritada bir işaret daha çözdüm.', 'Kum fırtınası bitince her şey yerli yerinde olur.'],
    refuse: ['Şu an haritayı okuyorum.', 'Biraz sonra, bir sembolü çözmek üzereyim.', 'Rahatsız etme lütfen, kaptan.'],
    nodes: {
      start: {
        say: 'Kaptan, biliyor musunuz, bu rayların altında üç bin yıllık bir şehir yatıyor olabilir. Elimdeki harita öyle söylüyor.',
        face: 'neutral',
        options: [
          { text: 'Bu harita kimden kaldı?', to: 'teacher' },
          { text: 'Hangi şehirden bahsediyorsunuz?', to: 'city' },
          { text: 'Dışarıda sadece kum var, şehir nerede?', to: 'desert', if: { biome: 'desert' } },
          { text: 'Rayların altını kazmak yasak.', to: 'rule', effect: { happy: -0.1, cooldown: 45 } },
        ],
      },
      rule: { say: 'Kazmıyorum ki! Sadece okuyorum. Bilim de yasak mı oldu bu trende?', face: 'angry', end: true },
      city: {
        say: 'Adı Seraph. Kitaplarda "kumların uyuttuğu şehir" diye geçer. Halkı bir gece şarkı söyleyerek kaybolmuş.',
        face: 'surprised',
        options: [
          { text: 'Şarkı söyleyerek mi?', to: 'song' },
          { text: 'Bunu nereden öğrendiniz?', to: 'teacher' },
        ],
      },
      song: { say: 'Kum taneleri rüzgârda bir melodi çıkarır, derler. Seraph halkı o melodiyle uyumuş. Ben buna "kumun ninnisi" diyorum.', face: 'neutral', end: true },
      teacher: {
        say: 'Hocam Profesör Arif\'ten. Kazıdan bir gece dönmedi. Çadırında yalnızca bu harita ve "Seraph\'ı bul" yazan bir not vardı.',
        face: 'sad',
        options: [
          { text: 'Hocanızı bulacağınıza inanıyorum.', to: 'hope', effect: { happy: 0.2, flag: 'hope', note: 'Leyla Hanım kayıp hocası Profesör Arif\'i arıyor', icon: '🗺️', resume: 'later' } },
          { text: 'Ya o şehre karışıp gittiyse?', to: 'fear' },
        ],
      },
      hope: { say: 'Teşekkürler. Herkes bana "vazgeç" diyor. İlk kez biri "bulursun" dedi.', face: 'happy', end: true },
      fear: {
        say: 'Ben de bundan korkuyorum. Notun altında silik bir satır daha var: "Şarkıyı duyarsan yürüme."',
        face: 'scared',
        options: [
          { text: 'O zaman yalnız aramayın.', to: 'hope', effect: { happy: 0.2, flag: 'hope', note: 'Leyla Hanım kayıp hocası Profesör Arif\'i arıyor', icon: '🗺️', resume: 'later' } },
          { text: 'Belki uyarıyı dinlemek gerek.', to: 'warn', effect: { happy: -0.05 } },
        ],
      },
      warn: { say: 'Belki. Ama bir bilim insanı kapalı kapıya bakıp geri dönemez. Kusura bakmayın.', face: 'neutral', end: true },
      desert: {
        say: 'Görünmüyor çünkü uyuyor. Ama şu üç kayalık… Haritadaki üçgen bu! Tam burası!',
        face: 'surprised',
        options: [
          { text: 'Pencere açık, sesi dinleyin.', to: 'listen', if: { windowOpen: true } },
          { text: 'Burayı haritaya işaretleyin.', to: 'mark', effect: { happy: 0.1 } },
        ],
      },
      listen: { say: 'Kum şarkı söylüyor… ama yürümüyorum, merak etmeyin. Bu ses hocamın kayıtlarındakiyle aynı. Kanıt bu!', face: 'surprised', end: true, effect: { happy: 0.2, prisms: 1, flag: 'heard', note: 'Leyla Hanım çölde kumun şarkısını kaydetti', icon: '🎶' } },
      mark: { say: 'İşaretledim. Bir sonraki seferimde buradan başlayacağım. Sağ olun kaptan.', face: 'happy', end: true },
      later: {
        say: 'Kaptan, dün gece haritanın arkasında yeni bir satır belirdi. Hocamın el yazısıyla: "Treni izle."',
        face: 'surprised',
        options: [
          { text: 'Belki bu trende bir ipucu vardır.', to: 'laterClue', effect: { happy: 0.2 } },
          { text: 'Hocanız size yol gösteriyor demek.', to: 'laterGuide', effect: { happy: 0.2 } },
        ],
      },
      laterClue: { say: 'Bagaj rafında eski bir pusula buldum, üstünde hocamın baş harfleri var. O bu trene binmiş! İzini buldum.', face: 'happy', end: true, done: true, effect: { prisms: 2, note: 'Leyla Hanım trende hocasının pusulasını buldu', icon: '🧭' } },
      laterGuide: { say: 'Öyle mi düşünüyorsunuz? O hâlde yalnız değilim. Seraph\'ı birlikte bulacağız, o ve ben.', face: 'happy', end: true, done: true, effect: { note: 'Leyla Hanım hocasının ona yol gösterdiğine inanıyor', icon: '🗺️' } },
    },
  },

  // ------------------------------------------------------------------ Cin Silüeti
  {
    id: 'djinn',
    name: 'Cin Silüeti',
    bio: 'Bin yıl bir lambanın içinde dilek yerine getiren cin, son sahibinin dileğiyle özgür kaldı. Ama özgürlüğün ne demek olduğunu bilmiyor; bunu trende öğrenmeye çalışıyor.',
    mood: 'neutral',
    greetings: ['Selam olsun, kaptan. Bugün bir dilek tutmadın, ne iyi.', 'Hâlâ özgürlüğün tadını arıyorum.', 'Dumanım bugün biraz daha hafif.'],
    refuse: ['Kendi düşüncelerimle meşgulüm, ne tuhaf.', 'Şu an hiçbir şey dilemeden duruyorum.', 'Sonra kaptan.'],
    nodes: {
      start: {
        say: 'Kaptan… Bin yıl lambada yaşadım, üç dilek verdim, üç dilek verdim… Şimdi kimse benden bir şey istemiyor. Garip.',
        face: 'neutral',
        options: [
          { text: 'Nasıl özgür kaldın?', to: 'free' },
          { text: 'Bir dilek tutsam yerine getirir misin?', to: 'wish' },
          { text: 'Çöl tam istediğin yer olmalı.', to: 'desert', if: { biome: 'desert' } },
          { text: 'Cinlerden pek hoşlanmam açıkçası.', to: 'rude', effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      rude: { say: 'Bin yıldır bunu duyarım. Kimse bir cinin ne hissettiğini sormaz.', face: 'angry', end: true },
      wish: {
        say: 'İstersen yaparım, alışkanlık. Ama artık kimsenin hizmetkârı değilim. Gerçekten istiyor musun?',
        face: 'neutral',
        options: [
          { text: 'Hayır. Senin dileğin ne?', to: 'ownWish', effect: { happy: 0.2 } },
          { text: 'Evet, bana hazine getir.', to: 'greed', effect: { happy: -0.15, cooldown: 45 } },
        ],
      },
      greed: { say: 'Yine hazine… Bin yıldır hep aynı dilek. Lambamı özlemedim ama sizi hiç anlamadım.', face: 'sad', end: true },
      free: {
        say: 'Son sahibim Aylin adında bir çocuktu. Üçüncü dileğini benim için tuttu: "Cin özgür olsun." O günden beri…',
        face: 'sad',
        options: [
          { text: 'O günden beri ne oldu?', to: 'lost' },
          { text: 'Aylin çok iyi bir çocukmuş.', to: 'aylin', effect: { happy: 0.15 } },
        ],
      },
      aylin: { say: 'Öyleydi. Şimdi büyümüştür. Bir gün ona teşekkür etmek istiyorum ama nasıl edilir, bilmiyorum.', face: 'neutral', end: true },
      lost: {
        say: 'Ne yapacağımı bilmiyorum. Bin yıl başkasının isteğini yaptım. Şimdi kendi isteğimi bulmam gerek.',
        face: 'sad',
        options: [
          { text: 'Senin dileğin ne peki?', to: 'ownWish' },
          { text: 'Acele etme, yol uzun.', to: 'patience', effect: { happy: 0.15 } },
        ],
      },
      patience: { say: 'Yol uzun… Lambada yol yoktu. Belki de özgürlük, yolun uzun olmasıdır.', face: 'happy', end: true },
      ownWish: {
        say: 'Bilmiyorum. Kimse bunu sormamıştı. Belki… bir gün yıldızları kendi gözlerimle, lambasız görmek.',
        face: 'surprised',
        options: [
          { text: 'Bu treni sonuna kadar izle, görürsün.', to: 'promise', effect: { happy: 0.25, flag: 'wish', note: 'Cin, kendi ilk dileğini buldu: yıldızları özgürce görmek', icon: '✨', resume: 'later' } },
          { text: 'Önce Aylin\'e teşekkür etmelisin.', to: 'aylin' },
        ],
      },
      promise: { say: 'Bir insanın vaadi… Bin yılda ilk kez biri bana bir şey vadetti. Bu sıcak bir duygu.', face: 'happy', end: true },
      desert: {
        say: 'Lambam bu kumlarda bulundu. Her tepe tanıdık ama hiçbiri yuva değil. Ne tuhaf, değil mi?',
        face: 'neutral',
        options: [
          { text: 'Pencere açık, rüzgâra karış biraz.', to: 'wind', if: { windowOpen: true } },
          { text: 'Yuva bir yer değil, bir duygu belki.', to: 'home', effect: { happy: 0.15 } },
        ],
      },
      wind: { say: 'Rüzgârla dans ettim, kimse emir vermedi. İşte bu! Özgürlük böyle bir şey olmalı. Al, bir avuç parıltı.', face: 'happy', end: true, effect: { happy: 0.25, prisms: 2, note: 'Cin çöl rüzgârında ilk kez özgürce dans etti', icon: '🌪️' } },
      home: { say: 'Bir duygu… O hâlde bu tren biraz yuva sayılır mı? Burada kimse benden dilek istemiyor.', face: 'happy', end: true },
      later: {
        say: 'Kaptan, yıldızları görmek istediğimi söylemiştim. Ne zaman göreceğim onları?',
        face: 'neutral',
        options: [
          { text: 'İşte, dışarı bak! Yıldızların içindeyiz.', to: 'laterStars', if: { biome: 'cosmic' } },
          { text: 'Az kaldı, sabret.', to: 'laterWait' },
        ],
      },
      laterWait: { say: 'Bin yıl bekledim, birkaç gece daha beklerim. Ama bu sefer kendi isteğimle.', face: 'neutral', end: true, effect: { resume: 'later' } },
      laterStars: { say: 'Bu kadar güzel olduğunu bilmiyordum. Lamba yok, emir yok… sadece ben ve yıldızlar. Teşekkürler kaptan.', face: 'happy', end: true, done: true, effect: { prisms: 3, note: 'Cin yıldızları ilk kez özgürce gördü', icon: '🌌' } },
    },
  },
];
