// Biyom yolcu hikâyeleri (A): bulutlar, uzay, çöl. Biçim: ../DialogueEngine.js başlığı.
export default [
  // ------------------------------------------------------------------ BULUTLAR
  {
    id: 'balloonKid',
    name: 'Balonlu Çocuk',
    bio: 'Balon ustası dedesinin son balonu Pamuk’u taşıyor. Dedesi büyük balonuyla bulutların arasında kayboldu; çocuk yüksekten korktuğunu kimseye söylemiyor.',
    mood: 'happy',
    greetings: ['Pamuk bugün çok neşeli!', 'Bak, ipi hiç bırakmadım.', 'Dedem olsa sana bir balon yapardı.'],
    refuse: ['Konuşmak istemiyorum.', 'Pamuk da küstü.', 'Şimdi olmaz.'],
    nodes: {
      start: {
        say: 'Merhaba! Bu Pamuk. Benden büyük ama beni hiç bırakmıyor.',
        face: 'happy',
        options: [
          { text: 'Pamuk çok güzel bir balon. Kimin yaptığı?', to: 'made' },
          { text: 'Nereye gidiyorsun böyle?', to: 'where' },
          { text: 'Bulutların içindeyiz! Pencereden bak.', to: 'cloudLook', if: { biome: 'clouds' } },
          { text: 'Balonlar patlar, biliyor musun?', to: 'burst' },
        ],
      },
      made: {
        say: 'Dedem yaptı! O dünyanın en iyi balon ustasıydı. Bir de kocaman balonu vardı.',
        face: 'happy',
        options: [
          { text: 'Dedeni çok seviyorsun, değil mi?', to: 'grandpa', effect: { happy: 0.1 } },
          { text: 'Şimdi dedenin balonu nerede?', to: 'gone' },
        ],
      },
      grandpa: {
        say: 'Çok. Bir gün bulutlara çıktı, "birazdan dönerim" dedi. Hâlâ dönmedi.',
        face: 'sad',
        options: [
          { text: 'Seni bırakmaz, mutlaka döner.', to: 'hope', effect: { happy: 0.2 } },
          { text: 'Belki de çoktan dönmüştür, bilemezsin.', to: 'cheek', effect: { happy: -0.1 } },
        ],
      },
      hope: {
        say: 'Ben de öyle düşünüyorum! Onu bulutların üstünde aramaya gidiyorum.',
        face: 'happy',
        options: [
          { text: 'Dikkat et, yüksek yerler tehlikeli.', to: 'fear' },
          { text: 'Ben de gözlerim açık seni izlerim.', to: 'promiseKid', effect: { flag: 'trusted', resume: 'later', note: 'Balonlu Çocuk dedesini bulutlarda arıyor', icon: '🎈' } },
        ],
      },
      fear: {
        say: 'Şşş, sakın söyleme. Aslında yükseklerden korkarım. Ama Pamuk korkmaz, ben de korkmam.',
        face: 'scared',
        end: true,
        effect: { happy: 0.1, flag: 'fear', resume: 'later' },
      },
      promiseKid: { say: 'Söz mü? O zaman ben de sana bir sır vereceğim, ama sonra!', face: 'happy', end: true },
      cheek: { say: 'Sen hiçbir şey bilmiyorsun! Dedem söz verdi!', face: 'angry', end: true, effect: { cooldown: 75 } },
      gone: {
        say: 'Rüzgâr onu aldı. Ama ben ipini hiç bırakmayacağım; Pamuk onun balonu.',
        face: 'sad',
        options: [
          { text: 'Pamuk’a sarıl, o seni korur.', to: 'hug', effect: { happy: 0.15 } },
          { text: 'Belki Pamuk onu bulmanın yolunu bilir.', to: 'hope' },
        ],
      },
      hug: { say: 'Sarıldım! Sıcacık. Dedemin kokusu var.', face: 'happy', end: true },
      where: {
        say: 'Bulutların tepesine. Dedem orada "park etmiş" olmalı, balonlar yorulunca park eder.',
        face: 'neutral',
        options: [
          { text: 'Yalnız mı gidiyorsun?', to: 'alone' },
          { text: 'Park yeri bulutların üstünde mi?', to: 'parking' },
        ],
      },
      alone: {
        say: 'Yalnız değilim ki, Pamuk benimle. Ama biraz... evet. Yalnızım.',
        face: 'sad',
        options: [
          { text: 'İstersen yolculukta benimle konuşabilirsin.', to: 'friend', effect: { happy: 0.2, flag: 'trusted', resume: 'later' } },
          { text: 'Büyüyünce alışırsın.', to: 'cheek', effect: { happy: -0.1 } },
        ],
      },
      friend: { say: 'Gerçekten mi? O zaman sen benim ilk tren arkadaşım olursun!', face: 'happy', end: true },
      parking: { say: 'Evet! Büyük bir bulutun tepesi. Üstüne mavi bir bayrak dikmiştir, o kadar eminim.', face: 'happy', end: true },
      burst: {
        say: 'Pamuk patlamaz! Dedem özel yapıştırıcı kullandı. Ay, sen çok kötü bir şey söyledin.',
        face: 'angry',
        end: true,
        effect: { happy: -0.15, cooldown: 70 },
      },
      cloudLook: {
        say: 'Oooh, bulutlar! Şu büyüğün tepesinde mavi bir şey var mı? Dedemin bayrağı gibi!',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açıp daha yakından bakalım.', to: 'flagYes', if: { windowOpen: true }, effect: { flag: 'sawFlag' } },
          { text: 'Pencere kapalı, bir şey seçemedim.', to: 'flagNo', if: { windowOpen: false } },
          { text: 'Sadece mavi bir kuş olabilir.', to: 'flagBird', effect: { happy: -0.05 } },
        ],
      },
      flagYes: {
        say: 'Evet! Bayrak! Rüzgâr onu dalgalandırıyor. Al bunu, ilk arkadaşıma hediye.',
        face: 'happy',
        end: true,
        effect: { prisms: 1, happy: 0.2, note: 'Balonlu Çocuk bulutlarda dedesinin mavi bayrağını gördü', icon: '🚩', resume: 'later' },
      },
      flagNo: { say: 'Hmm. Ama içimden bir ses var diyor ki orada. Bir dahaki bulutta bakarız.', face: 'sad', end: true, effect: { resume: 'later' } },
      flagBird: { say: 'Kuşlar bayrak gibi dalgalanmaz. Ama neyse...', face: 'sad', end: true },
      later: {
        say: 'Düşündüm de... Pamuk’un ipini bırakırsam dedeme haber ulaşır mı? Yoksa onu da kaybeder miyim?',
        face: 'sad',
        options: [
          { text: 'Ona bir mektup bağla, ipi sen tut.', to: 'letter', effect: { happy: 0.15 } },
          { text: 'Pamuk’u hep yanında tut, o senin cesaretin.', to: 'keep', effect: { happy: 0.1 } },
        ],
      },
      letter: {
        say: 'Mektup! Güzel fikir. "Dedeciğim, ben buradayım, korkmuyorum." Yüksekten korkmuyorum yazarım, yalan sayılmaz.',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 1, note: 'Balonlu Çocuk dedesine balonla mektup gönderdi', icon: '✉️' },
      },
      keep: {
        say: 'Haklısın. Pamuk benimle kalacak, dedem de bir gün bizi bulur. Çünkü balonlar eve döner.',
        face: 'happy',
        end: true,
        done: true,
      },
    },
  },

  {
    id: 'pajama',
    name: 'Pijamalı Yolcu',
    bio: 'Ninni bestecisi; yıllardır rüya göremiyor. Pijamasıyla, ayısı Tüylü’yle uyku bulutlarında kayıp rüyasını arıyor. Aslında yarı uykuda yürüyen biri.',
    mood: 'sleepy',
    greetings: ['Hâaaah... günaydın mı, iyi geceler mi?', 'Tüylü seni sever.', 'Bir ninni daha mırıldanayım mı?'],
    refuse: ['Zzz...', 'Uykum var, sonra...', 'Hmm? Hayır, sonra.'],
    nodes: {
      start: {
        say: 'Hâaah... Pardon, burası bir yatak mı? Yok mu? Neyse, güzel bir yer.',
        face: 'sleepy',
        options: [
          { text: 'Pijamayla yolculuk mu ediyorsun?', to: 'pj' },
          { text: 'Ayın nedir, bu güzel ayıcığın?', to: 'bear' },
          { text: 'Bulutların üstünden geçiyoruz, uyku hâli güzel.', to: 'cloudPillow', if: { biome: 'clouds' } },
          { text: 'Uykulu birine çay ikram edebilir miyim?', to: 'teaOffer', if: { flag: 'tea' } },
        ],
      },
      pj: {
        say: 'Ben ninni besteciyim. Yıllardır bir tek rüya göremedim. Rüyamı arıyorum; pijama dediğin işçi kıyafeti.',
        face: 'sad',
        options: [
          { text: 'Rüya göremeyen bir ninni bestecisi mi?', to: 'dreamless' },
          { text: 'Belki rüyaların yeri bulutlardadır.', to: 'cloudsHint', effect: { happy: 0.05 } },
        ],
      },
      dreamless: {
        say: 'Garip, değil mi? Herkesin uykusuna ninni yazdım, kendiminki sessiz kaldı.',
        face: 'sad',
        options: [
          { text: 'Sana ben bir ninni mırıldanayım mı?', to: 'lull', effect: { happy: 0.2 } },
          { text: 'Gerçek müzisyen uykuyu bilmez zaten.', to: 'rude', effect: { happy: -0.15, cooldown: 80 } },
        ],
      },
      lull: {
        say: 'Hâaah... çok güzel. Gözlerim... sanırım bir şey geliyor. Bana sonra yine uğra, olur mu?',
        face: 'happy',
        end: true,
        effect: { flag: 'lullaby', resume: 'later', note: 'Pijamalı Yolcu ninniden sonra rüyaya yaklaştı', icon: '🌙' },
      },
      rude: { say: 'Anlıyorum... Tüylü, biz uyuyalım.', face: 'sad', end: true },
      cloudsHint: {
        say: 'Evet! Bulutların kıvrımında rüyalar saklanır derler. Bulut yastık, bulut battaniye...',
        face: 'sleepy',
        options: [
          { text: 'O zaman uyu, ben seni uyandırmam.', to: 'sleepOk', effect: { happy: 0.1, resume: 'later' } },
          { text: 'Rüya aramak için uyanık olmak gerekir.', to: 'awake' },
        ],
      },
      sleepOk: { say: 'Nazik yolcu... Rüyaya girersem sana bir ninni borçlu olurum.', face: 'sleepy', end: true },
      awake: { say: 'Hmm, belki de haklısın. Ama gözlerim kapanıyor...', face: 'sleepy', end: true },
      bear: {
        say: 'Tüylü. Küçükken annem dikti. Uykum kaçınca onu kucaklarım, rüyalar ondan geçip gelir.',
        face: 'happy',
        options: [
          { text: 'Annenin bir ninnisi var mıydı?', to: 'mother' },
          { text: 'Tüylü çok şanslı bir ayı.', to: 'lucky', effect: { happy: 0.1 } },
        ],
      },
      mother: {
        say: 'Vardı. Notasını kaybettim; yalnızca melodisinin yarısı aklımda. Bu yüzden yoldayım.',
        face: 'sad',
        options: [
          { text: 'Yarısını mırıldan, bulutlar tamamlar.', to: 'lull', effect: { happy: 0.1 } },
          { text: 'Yarım melodi, yarım ninni, yarım uyku.', to: 'rude' },
        ],
      },
      lucky: { say: 'Hâaah, ona söylerim. Sevinirse ponponu titrer.', face: 'happy', end: true },
      teaOffer: {
        say: 'Çay mı? Hayatım boyunca... mmm, sıcak, bal gibi. Kalbim ısındı.',
        face: 'happy',
        options: [
          { text: 'Tatlı rüyalar o zaman.', to: 'teaEnd', effect: { happy: 0.2 } },
          { text: 'Uyumadan önce şunu da anlat bakalım.', to: 'mother' },
        ],
      },
      teaEnd: { say: 'Tüylü ve ben seni hiç unutmayacağız. Çay uykunun en iyi kardeşi.', face: 'happy', end: true, effect: { flag: 'lullaby', resume: 'later' } },
      cloudPillow: {
        say: 'Ooo, bulut yastıkları... Yumuşacık. Burada uyusam rüyamı bulabilirim sanki.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi aç, bulut havasını solu.', to: 'cloudAir', if: { windowOpen: true }, effect: { flag: 'cloudAir' } },
          { text: 'Pencere kapalı ama hayal edebilirsin.', to: 'cloudImagine', if: { windowOpen: false } },
        ],
      },
      cloudAir: {
        say: 'Hâaaah... nefis. İşte, burnumda gökyüzü kokusu. Bir an dayan... Bir ninni uçtu geldi! Al şunu.',
        face: 'happy',
        end: true,
        effect: { prisms: 1, happy: 0.15, resume: 'later', note: 'Pijamalı Yolcu bulut havasında yarım ninnisini hatırladı', icon: '☁️' },
      },
      cloudImagine: { say: 'Hayal... hayal en iyi yastık. Sağ ol.', face: 'sleepy', end: true, effect: { resume: 'later' } },
      later: {
        say: 'Şunu duydun mu? Bir rüya gördüm! Küçücük, ama rüyaydı. Tüylü bir bulutu kucaklıyordu.',
        face: 'surprised',
        options: [
          { text: 'Ninninin geri kalanını yaz o zaman.', to: 'compose', effect: { happy: 0.15 } },
          { text: 'Rüyayı kimseye anlatma, kaybolur.', to: 'secret', effect: { happy: 0.1 } },
        ],
      },
      compose: {
        say: 'Yazarım. İsmi "Bulutta Uyuyan Ayı" olacak. Tüylü başlığı çok sevecek.',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 1, note: 'Pijamalı Yolcu yeni ninnisini besteledi', icon: '🎶' },
      },
      secret: { say: 'Sır olarak saklarım. Yalnızca sana ve Tüylü’ye anlattım. Hâaah... iyi geceler.', face: 'sleepy', end: true, done: true },
    },
  },

  {
    id: 'skyWanderer',
    name: 'Gökyüzü Gezgini',
    bio: 'Eski hava postası pilotu. Ortağının atkısını takıyor; teslim edemediği bir mektubu ve inmekten duyduğu korkuyu taşıyor.',
    mood: 'neutral',
    greetings: ['Rüzgâr yönünü bulur, biz de yolumuzu.', 'Atkı hâlâ uçuyor, görüyor musun?', 'Gökyüzü sana selam söyledi.'],
    refuse: ['Şimdi uçuş modundayım.', 'Sonra konuşuruz, pilot sır tutar.', '...'],
    nodes: {
      start: {
        say: 'Rüzgâr batıdan, bulutlar yirmi bin ayak. Güzel bir gün, tayfa.',
        face: 'neutral',
        options: [
          { text: 'Pilot musun sen?', to: 'pilot' },
          { text: 'Atkın çok uzun, kimin?', to: 'scarf' },
          { text: 'Bak, tam senin evinde, bulutların arasındayız.', to: 'home', if: { biome: 'clouds' } },
          { text: 'Gözlüğün alnında, uçmaktan vazgeçtin mi?', to: 'goggles' },
        ],
      },
      pilot: {
        say: 'Hava postası pilotuydum. Mektup, koli, bazen tek bir çiçek. Her şeyi bulutların üstünden teslim ederdik.',
        face: 'happy',
        options: [
          { text: 'Hiç teslim edemediğin bir şey oldu mu?', to: 'letter' },
          { text: 'Ne güzel bir meslekmiş!', to: 'proudPilot', effect: { happy: 0.1 } },
        ],
      },
      letter: {
        say: 'Bir mektup. Ortağım Nehir’in yazdığı. Son uçuşunda yanında taşıdı, ben zarfı hâlâ taşıyorum.',
        face: 'sad',
        options: [
          { text: 'Kime yazılmıştı mektup?', to: 'addressee' },
          { text: 'Belki açıp okumalısın.', to: 'open' },
        ],
      },
      addressee: {
        say: '"Güneşe en yakın bulut." Adres böyle yazıyor. Postacılık günleri bitti ama adres hâlâ yok.',
        face: 'sad',
        options: [
          { text: 'Birlikte o bulutu arayalım.', to: 'search', effect: { happy: 0.2, flag: 'search', resume: 'later', note: 'Gökyüzü Gezgini ortağının mektubunu teslim edecek', icon: '✉️' } },
          { text: 'Güneşe en yakın bulut diye bir şey yoktur.', to: 'rude', effect: { happy: -0.15, cooldown: 85 } },
        ],
      },
      search: { say: 'Kanat kanada uçacağız o zaman. Haritayı bana bırak, sen rüzgârı dinle.', face: 'happy', end: true },
      rude: { say: 'Gökyüzünde bilmediğin yerler vardır, tayfa. Saygı göster.', face: 'angry', end: true },
      open: {
        say: 'Açamam. Nehir bana değil, buluta yazdı. Postacı mektubu açmaz; bu da kural.',
        face: 'neutral',
        options: [
          { text: 'Kural kuraldır. Seni anlıyorum.', to: 'respect', effect: { happy: 0.15 } },
          { text: 'Kuralları bazen bozmak gerekir.', to: 'rude', effect: { happy: -0.1 } },
        ],
      },
      respect: { say: 'Anlayışına teşekkür ederim. Bir gün, doğru bulutu bulunca zarfı bırakırım.', face: 'happy', end: true, effect: { flag: 'search', resume: 'later' } },
      proudPilot: { say: 'Öyleydi. Şimdi yalnızca tren, ama içimdeki pervane dönmeyi bırakmadı.', face: 'happy', end: true },
      scarf: {
        say: 'Nehir’in. Bu atkıyla uçardı; rüzgâr onu görünce yön değiştirirdi hep.',
        face: 'sad',
        options: [
          { text: 'Nehir şimdi nerede?', to: 'where' },
          { text: 'Atkı sana çok yakışıyor.', to: 'suits', effect: { happy: 0.1 } },
        ],
      },
      where: { say: 'Bir fırtına bulutuna girdi, çıkmadı. Ben ineyim dedim, inemedim; yerde olmak bana gökyüzünden daha korkunç.', face: 'sad', end: true, effect: { flag: 'fear', resume: 'later' } },
      suits: { say: 'Sağ ol tayfa. Ona söylerim; kulakları kızarır, hep böyle olurdu.', face: 'happy', end: true },
      goggles: {
        say: 'Vazgeçmedim, dinlendiriyorum. Gözlük alında, kalp havada, ayaklar rayda.',
        face: 'neutral',
        options: [
          { text: 'Neden yere inemiyorsun?', to: 'where', effect: { happy: 0.05 } },
          { text: 'Güzel söz. Rayda uçmak da hoş.', to: 'railFly', effect: { happy: 0.1 } },
        ],
      },
      railFly: { say: 'Haklısın. Tren bir uçak; sadece kanadı ağır, o kadar.', face: 'happy', end: true },
      home: {
        say: 'Evim, evet! Bak, şu kümenin ucu güneşe en yakın olan olabilir mi? Nehir böyle bir bulut anlatırdı.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açalım, zarfı rüzgâra uzat.', to: 'homeOpen', if: { windowOpen: true }, effect: { flag: 'cloudSent' } },
          { text: 'Pencere kapalı, ama yine de bakalım.', to: 'homeClosed', if: { windowOpen: false } },
          { text: 'Bu bulut herhangi bir bulut gibi görünüyor.', to: 'homeNo', effect: { happy: -0.1 } },
        ],
      },
      homeOpen: {
        say: 'Rüzgâr zarfı titretti... Bir an gökyüzü sustu. Al bunu tayfa, Nehir’in son uçuş payı.',
        face: 'happy',
        end: true,
        effect: { prisms: 2, happy: 0.2, resume: 'later', note: 'Gökyüzü Gezgini mektubu rüzgâra uzattı', icon: '🪁' },
      },
      homeClosed: { say: 'Camın ardından bakınca bile yüreğim hafifledi. Yine bakarız.', face: 'neutral', end: true, effect: { resume: 'later' } },
      homeNo: { say: 'Hiçbir bulut sıradan değildir! Gökyüzü sana kızdı.', face: 'angry', end: true, effect: { cooldown: 60 } },
      later: {
        say: 'Bir karar verdim tayfa: mektubu bir sonraki durakta yeni bir bulutun altına bırakacağım ve ineceğim.',
        face: 'neutral',
        options: [
          { text: 'Cesur bir karar. Yanındayım.', to: 'land', effect: { happy: 0.2 } },
          { text: 'Mektubu yanında taşımak da bir teslimat.', to: 'carry', effect: { happy: 0.1 } },
        ],
      },
      land: {
        say: 'Yer beni korkutur ama onun için bir kez ineyim. Nehir gülümser, biliyorum.',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 1, note: 'Gökyüzü Gezgini mektubu bırakıp yere inmeye karar verdi', icon: '🛬' },
      },
      carry: { say: 'Haklısın. Nehir’in sesi cebimde yol arkadaşı, bırakmam.', face: 'happy', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ UZAY
  {
    id: 'spaceExplorer',
    name: 'Uzay Kâşifi',
    bio: 'Tek kişilik keşif gemisi Sabah ile on dört yıl yolculuk etti; Dünya’da zaman çok daha hızlı geçti. Kızının doğum gününe geç kaldı ve şimdi onu arıyor.',
    mood: 'neutral',
    greetings: ['Merkez, burası Kâşif. Her şey yolunda.', 'Yıldızlar bu gece dost.', 'Kask sende, kalp bende.'],
    refuse: ['Telsiz sessizlik modunda.', 'Mesaj alındı, yanıt sonra.', 'Kayıt dışı.'],
    nodes: {
      start: {
        say: 'Merkez, burası Kâşif. Dünya’ya yaklaşıyoruz, ya da Dünya bize. Hangisi?',
        face: 'neutral',
        options: [
          { text: 'Uzayda ne kadar kaldın?', to: 'time' },
          { text: 'Kask taktığına göre hâlâ uzaydasın.', to: 'helmet' },
          { text: 'Yıldızlar çok yakın, şu pencereden bak!', to: 'stars', if: { biome: 'cosmic' } },
          { text: 'Tek başına mı yolculuk ediyorsun?', to: 'alone' },
        ],
      },
      time: {
        say: 'Benim saatime göre üç yıl. Dünya’da on dört yıl geçmiş. Zaman bükülür, kâşif.',
        face: 'sad',
        options: [
          { text: 'Dönüşte seni kim bekliyor?', to: 'daughter' },
          { text: 'Üç yıl, bu ne kadar da kısa.', to: 'short', effect: { happy: -0.05 } },
        ],
      },
      daughter: {
        say: 'Kızım Mira. Ayrıldığımda dokuz yaşındaydı. Şimdi benden yaşça büyük gibi.',
        face: 'sad',
        options: [
          { text: 'Seni görünce çok sevinecektir.', to: 'comfort', effect: { happy: 0.2 } },
          { text: 'Beni merak etme dese bile gitmem diyebilirsin.', to: 'shy', effect: { happy: 0.05 } },
        ],
      },
      comfort: {
        say: 'Umarım. Ona hediyem var: bir yıldızdan yapılmış küçük taş. Doğum gününü on dört yıl geç kutlayacağım.',
        face: 'happy',
        options: [
          { text: 'O taşı bana gösterir misin?', to: 'stone' },
          { text: 'Geç olsun, güç olmasın.', to: 'lateOk', effect: { flag: 'miraGift', resume: 'later', note: 'Uzay Kâşifi kızı Mira için yıldız taşıyor', icon: '🪐' } },
        ],
      },
      stone: { say: 'Bak. Işık içine hapsolmuş gibi duruyor. Sakın düşürme, kâşif; bir yıldızın son nefesi.', face: 'happy', end: true, effect: { flag: 'miraGift', resume: 'later', happy: 0.1 } },
      lateOk: { say: 'Güzel söyledin. Bunu Mira’ya aktaracağım, kayda geçti.', face: 'happy', end: true },
      shy: { say: 'Hmm. Cesur sözler. Ama bir babanın cesareti, çoğu zaman kapıda tıkanır.', face: 'sad', end: true, effect: { flag: 'miraGift', resume: 'later' } },
      short: { say: 'Kısa mı?! Her gün, her yıldız, her gece bir kayıptı. Sen uzaya hiç çıkmadın belli ki.', face: 'angry', end: true, effect: { cooldown: 80 } },
      helmet: {
        say: 'Alışkanlık. Gemiden çıkınca bile kaskımı çıkarmak zor; içinde yalnızca kendi nefesim var.',
        face: 'neutral',
        options: [
          { text: 'Burada nefes alabilirsin, güvendesin.', to: 'breath', effect: { happy: 0.15 } },
          { text: 'Kask çok komik duruyor.', to: 'funny', effect: { happy: -0.1 } },
        ],
      },
      breath: { say: 'Hmm... tren havası. Çay kokusu, belki ekmek. Bir an için kaskı kaldırayım. Aah, güzel.', face: 'happy', end: true, effect: { flag: 'miraGift', resume: 'later' } },
      funny: { say: 'Komik mi?! Bu kask beni on dört yıl yaşattı!', face: 'angry', end: true },
      alone: {
        say: 'Gemim Sabah ile. Konuşabilen bir bilgisayarı vardı; her akşam "Günaydın Kâşif" derdi.',
        face: 'happy',
        options: [
          { text: 'Sabah nerede şimdi?', to: 'ship' },
          { text: 'Yalnızlık zor olmalı.', to: 'lonely', effect: { happy: 0.1 } },
        ],
      },
      ship: { say: 'Uzayda bıraktım; yakıtı bitti. Son sözü "Günaydın Kâşif, eve gidiyoruz" oldu.', face: 'sad', end: true, effect: { flag: 'miraGift', resume: 'later', note: 'Uzay Kâşifi gemisi Sabah’ı uzaya bıraktı', icon: '🚀' } },
      lonely: { say: 'Yalnızlığı yıldızlarla paylaştım; bazen onlar da bana cevap verirdi.', face: 'happy', end: true },
      stars: {
        say: 'Merkez, yıldız bölgesi! Şu mavi parlak yıldız... Sabah’ın rotasında olan o! Gözlerim yanılmıyor.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi aç, bir selam ver ona.', to: 'starsOpen', if: { windowOpen: true }, effect: { flag: 'sawStar' } },
          { text: 'Pencere kapalı; camdan el sallayalım.', to: 'starsClosed', if: { windowOpen: false } },
          { text: 'Sadece uzak bir yıldız, hepsi aynı.', to: 'starsNo', effect: { happy: -0.1 } },
        ],
      },
      starsOpen: {
        say: 'Merkez, selam alındı! Işıkla konuştuk. Sabah’ın yıldız tozundan bir kırıntı bıraktı sana.',
        face: 'happy',
        end: true,
        effect: { prisms: 2, happy: 0.2, resume: 'later', note: 'Uzay Kâşifi uzayda gemisi Sabah’ın yıldızına selam verdi', icon: '⭐' },
      },
      starsClosed: { say: 'Cam arkasından da olsa selam selamdır. Teşekkürler.', face: 'happy', end: true, effect: { resume: 'later' } },
      starsNo: { say: 'Hepsi aynı değil. Hepsinin bir hikâyesi var.', face: 'sad', end: true, effect: { cooldown: 60 } },
      later: {
        say: 'Mira’ya ne diyeceğim? "Geç kaldım" desem yeter mi, kâşif?',
        face: 'sad',
        options: [
          { text: 'Doğruyu söyle: "Her gün seni düşündüm."', to: 'truth', effect: { happy: 0.2 } },
          { text: 'Önce hediyeni ver, sözler sonra gelir.', to: 'gift', effect: { happy: 0.1 } },
        ],
      },
      truth: {
        say: 'Bunu deneyeceğim. Merkez, bu yolculuğun en uzun adımı bir kapı çalmak olacak.',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 1, note: 'Uzay Kâşifi kızına "her gün seni düşündüm" diyecek', icon: '💫' },
      },
      gift: { say: 'Güzel plan. Taş önce konuşur, ben ardından. İyi bir komuta zinciri.', face: 'happy', end: true, done: true },
    },
  },

  {
    id: 'moonRabbit',
    name: 'Ay Tavşanı',
    bio: 'Ay’da yıldız tozundan ninni özü dövüyordu. Ay uyurken sesinin bozulmaması için gerekli otu aramaya Dünya’ya indi; Ay’ı çok özlüyor.',
    mood: 'happy',
    greetings: ['Pıt pıt, gece gece.', 'Ay’a selam söyledim.', 'Havuç ışığı hâlâ sende mi?'],
    refuse: ['Pıt... bugün saklanıyorum.', 'Kulaklarım dinlemek istemiyor.', 'Sonra.'],
    nodes: {
      start: {
        say: 'Pıt pıt, merhaba! Ben Ay’dan geliyorum. Havuç ışığı biraz soğuk kaldı.',
        face: 'happy',
        options: [
          { text: 'Ay’da ne yapıyordun?', to: 'moonJob' },
          { text: 'Neden Dünya’ya indin?', to: 'why' },
          { text: 'Bak, uzay! Ay görünüyor mu?', to: 'seeMoon', if: { biome: 'cosmic' } },
          { text: 'Kulakların çok tatlı!', to: 'ears' },
        ],
      },
      moonJob: {
        say: 'Havanda yıldız tozu döverim; ondan ninni özü çıkar. Ay uyusun diye her gece pıt pıt pıt.',
        face: 'happy',
        options: [
          { text: 'Ay mı uyur?', to: 'moonSleep' },
          { text: 'Yorucu bir iş olmalı.', to: 'tired', effect: { happy: 0.1 } },
        ],
      },
      moonSleep: {
        say: 'Tabii. Ay da yorulur. Ama toz azaldı, ninni sesi çatladı; bu yüzden eksik otu arıyorum.',
        face: 'sad',
        options: [
          { text: 'Ben sana yardım edebilirim.', to: 'help', effect: { happy: 0.2, flag: 'help', resume: 'later', note: 'Ay Tavşanı Ay’ın ninni otunu arıyor', icon: '🐇' } },
          { text: 'Bu bir masal, değil mi?', to: 'tale', effect: { happy: -0.1 } },
        ],
      },
      help: { say: 'Pıt pıt pıt! Sevindim. Gece kokan bir ot... mor, ince, tüylü. Gördüğünde söyle.', face: 'happy', end: true },
      tale: { say: 'Masal mı? Burnum titriyor, kulaklarım düştü. Sen masal diyorsan masal.', face: 'sad', end: true, effect: { cooldown: 65 } },
      tired: { say: 'Biraz. Ama her pıt, bir çocuğun uykusuna iner; yoruldum desem ayıp olur.', face: 'happy', end: true },
      why: {
        say: 'Kayıp bir dostum var; Ay’dan Dünya’ya düşen küçük bir yıldız, adı Kıvılcım. Onu da arıyorum.',
        face: 'sad',
        options: [
          { text: 'Kıvılcım neye benzer?', to: 'spark' },
          { text: 'Düşen yıldızlar bir dilek bırakır.', to: 'wish', effect: { happy: 0.1 } },
        ],
      },
      spark: { say: 'Minik, sarı, hâlâ ışıldıyor. Gece gökyüzünde göz kırpar. Seni gördü mü bilmem ama aklımdan çıkmaz.', face: 'sad', end: true, effect: { flag: 'help', resume: 'later' } },
      wish: { say: 'Evet! Belki onu dileyen biri bulmuştur. Pıt pıt, umut iyi kulak olur.', face: 'happy', end: true, effect: { flag: 'help', resume: 'later' } },
      ears: {
        say: 'Teşekkür ederim! Uzun kulaklarım Ay’ın sesini yakalar. Dünya’da bile yankı duyar.',
        face: 'happy',
        options: [
          { text: 'Ay’ın sesi nasıl?', to: 'moonVoice' },
          { text: 'Kulakları çekebilir miyim?', to: 'pull', effect: { happy: -0.2, cooldown: 70 } },
        ],
      },
      moonVoice: { say: 'Pırıl pırıl bir hum... sonra susuyor, çünkü uykusu geldi. Bu sessizlik bende ağırlık yapıyor.', face: 'sad', end: true, effect: { flag: 'help', resume: 'later' } },
      pull: { say: 'Pıt! Hayır! Kulaklar çekilmez! Bak, kaçıyorum!', face: 'scared', end: true },
      seeMoon: {
        say: 'Pıt! Ay! Orada, gümüş yüzü, kraterlerinde benim havanım! Bana el sallıyor, görüyor musun?',
        face: 'surprised',
        options: [
          { text: 'Pencereyi aç, ona seslen.', to: 'moonCall', if: { windowOpen: true }, effect: { flag: 'sawMoon' } },
          { text: 'Pencere kapalı, ışığı yine de görebiliyorum.', to: 'moonGlass', if: { windowOpen: false } },
          { text: 'Ay taştır, el sallamaz.', to: 'moonStone', effect: { happy: -0.1 } },
        ],
      },
      moonCall: {
        say: 'Ay! Ay! Ninninı bulacağım! Işık geldi... Al sana, gümüş havan tozundan bir tutam.',
        face: 'happy',
        end: true,
        effect: { prisms: 2, happy: 0.2, resume: 'later', note: 'Ay Tavşanı Ay’a seslendi ve gümüş toz bıraktı', icon: '🌕' },
      },
      moonGlass: { say: 'Camdan da selam olur. Teşekkür ederim, pıt pıt.', face: 'happy', end: true, effect: { resume: 'later' } },
      moonStone: { say: 'Taş mı?! Ay benim evim! Pıt... Küstüm.', face: 'angry', end: true, effect: { cooldown: 60 } },
      later: {
        say: 'Pıt, düşündüm: ninni otunu bulamazsam, Ay’a kendi sesimi vereyim mi? Yalnızca bir ninni yeter.',
        face: 'neutral',
        options: [
          { text: 'Sen söyle, Ay dinler.', to: 'sing', effect: { happy: 0.2 } },
          { text: 'Ot bulunmadan dönmek mi? Biraz daha ara.', to: 'search' },
        ],
      },
      sing: {
        say: 'Pıt pıt, ninnimi söyleyeceğim! Ay uyuyunca bütün çocuklar tatlı rüya görür. Sağ ol.',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 1, note: 'Ay Tavşanı Ay’a kendi sesiyle ninni söyleyecek', icon: '🌙' },
      },
      search: { say: 'Haklısın, pes etmek tavşan işi değil. Dört ayağım var, dört yön bakar.', face: 'happy', end: true, done: true },
    },
  },

  {
    id: 'starCollector',
    name: 'Yıldız Toplayıcısı',
    bio: 'Düşen yıldızları ağıyla toplayıp kavanozlarda saklayan yaşlı kadın. Her yıldız birinin dileği; kendi dileğini hiç söylemedi.',
    mood: 'happy',
    greetings: ['Kavanozlar bu gece uslu.', 'Bir dilek daha topladım.', 'Gözün yıldızda olsun, canım.'],
    refuse: ['Şimdi ağı kontrol ediyorum.', 'Sonra, yavrum.', 'Sessiz ol, bir yıldız düşüyor.'],
    nodes: {
      start: {
        say: 'Ah, yeni bir yüz. Dikkat et canım, kavanozlarım kırılgan; her birinde bir dilek var.',
        face: 'happy',
        options: [
          { text: 'Kavanozlarda ne var?', to: 'jars' },
          { text: 'Bu ağ ne işe yarıyor?', to: 'net' },
          { text: 'Şu uzaktaki ışık da bir yıldız mı?', to: 'shootingStar', if: { biome: 'cosmic' } },
          { text: 'Hangi dileği topluyorsun?', to: 'wishes' },
        ],
      },
      jars: {
        say: 'Düşen yıldızlar. Biri bir çocuğun "kediciğim iyileşsin" dileği; biri yaşlı bir adamın "bir kere daha dans" dileği.',
        face: 'happy',
        options: [
          { text: 'Dilekleri sahiplerine geri veriyor musun?', to: 'return' },
          { text: 'Dilekler bir işe yarar mı ki?', to: 'doubt', effect: { happy: -0.1 } },
        ],
      },
      return: {
        say: 'Çoğuna ulaşıyorum. Kimini çocuklar buluyor, kimini rüzgâr taşıyor. İşim, düşenin yere çarpmasını önlemek.',
        face: 'happy',
        options: [
          { text: 'Senin kendi dileğin var mı?', to: 'mine' },
          { text: 'Ne güzel bir iş, sağ ol.', to: 'thanks', effect: { happy: 0.15 } },
        ],
      },
      mine: {
        say: 'Hı... Kırk yıldır tek bir kavanoz boş. Dileğimi söylersem yıldızı kaybedermiş gibi geliyor.',
        face: 'sad',
        options: [
          { text: 'Fısılda, sırrını saklarım.', to: 'whisper', effect: { happy: 0.2, flag: 'whisper', resume: 'later', note: 'Yıldız Toplayıcısı boş kavanozun sırrını paylaşmaya yaklaştı', icon: '🫙' } },
          { text: 'Söylenmeyen dilek gerçek olmaz.', to: 'rude', effect: { happy: -0.15, cooldown: 80 } },
        ],
      },
      whisper: { say: 'Henüz hazır değilim, canım. Ama bir gün. Sen iyi bir dinleyiciye benziyorsun.', face: 'happy', end: true },
      rude: { say: 'Gençler her şeyi bilir. Hep böyle... Hadi bakalım, sen kendi yoluna.', face: 'angry', end: true },
      thanks: { say: 'Çay gibi sıcak bir söz, teşekkür ederim. Kavanozlar da duydu, parlıyorlar bak.', face: 'happy', end: true, effect: { flag: 'whisper', resume: 'later' } },
      doubt: { say: 'İşe yaramaz mı?! Yaşlı kadının kırk yıllık emeğine hakaret, hem de bir yıldız kavanozunun önünde!', face: 'angry', end: true },
      net: {
        say: 'Örümceğin ipinden, ay ışığı ile ördüm. Yıldız düşünce ağa dolar; sıcak ve titrek bir ağırlık hissedersin.',
        face: 'happy',
        options: [
          { text: 'Ağı bir an tutabilir miyim?', to: 'hold', effect: { happy: 0.1 } },
          { text: 'Yıldızlar düşmeden önce ne yapar?', to: 'beforeFall' },
        ],
      },
      hold: { say: 'Dikkatli ol. Hafif tut; yıldızlar kaba ellerden hoşlanmaz. Evet, böyle! İyi gidiyorsun.', face: 'happy', end: true, effect: { flag: 'whisper', resume: 'later' } },
      beforeFall: { say: 'Gökte döner dururlar, bir dilek yeterince büyüyünce ağırlaşıp düşerler. Düşmeden önce şarkı söylerler.', face: 'surprised', end: true, effect: { flag: 'whisper', resume: 'later' } },
      wishes: {
        say: 'Hepsini! Ama en çok küçük dilekleri sevdim: "yarın hava güzel olsun", "ekmek sıcak gelsin".',
        face: 'happy',
        options: [
          { text: 'Ben de bir dilek bırakabilir miyim?', to: 'myWish', effect: { happy: 0.1 } },
          { text: 'Büyük dilekler daha iyi değil mi?', to: 'big' },
        ],
      },
      myWish: { say: 'Elbette! Fısılda onu bir kavanoza. Yıldız parlayınca bil ki duyuldu.', face: 'happy', end: true, effect: { flag: 'whisper', resume: 'later' } },
      big: { say: 'Büyük dilekler ağırdır, küçükler hafif; hafif olanlar gökyüzünde daha uzun yaşar.', face: 'neutral', end: true },
      shootingStar: {
        say: 'Bir yıldız düşüyor! Çabuk, ağı hazırla! Camdan baksan görürsün, kuyruğu altın renginde.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi aç, ağı dışarı uzat!', to: 'catch', if: { windowOpen: true }, effect: { flag: 'caught' } },
          { text: 'Pencere kapalı, yakalayamayız.', to: 'missed', if: { windowOpen: false } },
          { text: 'Düşen yıldız mı, ben göremedim.', to: 'blind', effect: { happy: -0.05 } },
        ],
      },
      catch: {
        say: 'Yakaladım! Sıcak, titrek... İçinde bir dilek var: "Anne, ben iyiyim." Bunu sana emanet ediyorum.',
        face: 'happy',
        end: true,
        effect: { prisms: 2, happy: 0.2, resume: 'later', note: 'Yıldız Toplayıcısı düşen bir yıldızı pencereden yakaladı', icon: '🌠' },
      },
      missed: { say: 'Eh, kaçırdık. Yıldızlar sabırlıdır, bir sonraki gelir.', face: 'sad', end: true, effect: { resume: 'later' } },
      blind: { say: 'Gözlerini ışığa alıştır, canım; yıldız seni bekler.', face: 'neutral', end: true },
      later: {
        say: 'Sana dileğimi söylemeye karar verdim: eşim yıldızdı, ben ağla onu yakalayamadım. Dilerim, bir yerde parlıyordur.',
        face: 'sad',
        options: [
          { text: 'Gökyüzünde seni izliyordur.', to: 'sky', effect: { happy: 0.2 } },
          { text: 'Boş kavanozu ona ayır, orada saklansın.', to: 'jar', effect: { happy: 0.15 } },
        ],
      },
      sky: {
        say: 'Haklı olabilirsin... Boş kavanozun kapağını açacağım; o geldiğinde yer olsun.',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 1, note: 'Yıldız Toplayıcısı boş kavanozu eşine ayırdı', icon: '🫙' },
      },
      jar: { say: 'Kavanoza ismini yazacağım. Sonra uykuya yatırırım, belki gelir.', face: 'happy', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ ÇÖL
  {
    id: 'caravanMerchant',
    name: 'Kervan Tüccarı',
    bio: 'Kervanını kum fırtınasında kaybetti; devesi Nohut ve gümüş bir lambadan başka bir şeyi kalmadı. Borcunu ödemek için kuyu bekçisinin torununu arıyor.',
    mood: 'happy',
    greetings: ['Pazarlık da bir sanattır, dostum.', 'Nohut selam etti.', 'Bir gün borç biter, ticaret kalır.'],
    refuse: ['Bugün satmıyorum.', 'Hesap kapalı, dostum.', 'Pazarlığa gelen yok, dükkân kapalı.'],
    nodes: {
      start: {
        say: 'Buyur dostum, buyur! Sana özel fiyatım var, hem de dünyanın en kuru ülkesinden!',
        face: 'happy',
        options: [
          { text: 'Ne satıyorsun?', to: 'wares' },
          { text: 'Kervanın nerede?', to: 'caravan' },
          { text: 'Çölde böyle bir yerde ticaret mi?', to: 'desertTalk', if: { biome: 'desert' } },
          { text: 'Gümüş lambaya benziyor bu, değil mi?', to: 'lamp' },
        ],
      },
      wares: {
        say: 'Baharat, kumaş, kuru incir... şimdi yalnızca bir lamba. Ama içinde dünyanın en büyük sırrı var!',
        face: 'happy',
        options: [
          { text: 'Sır mı? Anlat bakalım.', to: 'secret' },
          { text: 'Lamba kimin eseri?', to: 'lamp' },
        ],
      },
      secret: {
        say: 'Sır şu: bu lamba kuyu bekçisi Hasan Amca’nın. Ona borcum var, yıllardır ödeyemiyorum.',
        face: 'sad',
        options: [
          { text: 'Borcunu ödemene yardım edeyim.', to: 'helpDebt', effect: { happy: 0.2 } },
          { text: 'Borç ödenmeyince ne olur?', to: 'debtBad' },
        ],
      },
      helpDebt: {
        say: 'Cömertsin dostum. Ama para değil, torununu bulmak gerekiyor. Onda lambanın eşi var.',
        face: 'happy',
        end: true,
        effect: { flag: 'debt', resume: 'later', note: 'Kervan Tüccarı bekçi Hasan’ın torununu arıyor', icon: '🏺' },
      },
      debtBad: { say: 'Bir gün kuyu kurur, bir gün vicdan. Ben ikincisinden korkarım.', face: 'sad', end: true, effect: { flag: 'debt', resume: 'later' } },
      caravan: {
        say: 'Yutuldu dostum. Bir kum fırtınası geldi, kırk deve, bin çuval, yalnızca Nohut sağ kaldı.',
        face: 'sad',
        options: [
          { text: 'Nohut mu? Deve mi?', to: 'camel' },
          { text: 'Başın sağ olsun, kimse kaybolmadı umarım.', to: 'sympathy', effect: { happy: 0.15 } },
        ],
      },
      camel: { say: 'Evet! Nohut, kırk devenin en inatçısı. Hâlâ bana tükürür ama bırakmaz.', face: 'happy', end: true, effect: { flag: 'debt', resume: 'later' } },
      sympathy: { say: 'Sağ ol dostum. Adamlarım kurtuldu, yalnızca mallar gitti. Mallar gider, dostlar kalır.', face: 'happy', end: true, effect: { flag: 'debt', resume: 'later' } },
      lamp: {
        say: 'Bak sen! Gözün keskin. Ama hayır, içinden cin çıkmaz; yalnızca gaz yağı çıkar.',
        face: 'neutral',
        options: [
          { text: 'Kaç paraya satarsın?', to: 'price' },
          { text: 'Yalan söylüyorsun, içinde bir şey var.', to: 'accuse', effect: { happy: -0.15, cooldown: 70 } },
        ],
      },
      price: { say: 'Satılık değil dostum. Ama gözlerin dürüst; bakmana izin veririm.', face: 'happy', end: true },
      accuse: { say: 'Yalan mı?! Ben kırk yıl dürüst ticaret yaptım! Defol dükkânımdan!', face: 'angry', end: true },
      desertTalk: {
        say: 'Çölde olmayan ticaret, boş kese gibidir! Bak, kumda kervan izleri; benimki de buralardan geçti.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi aç, kervanın izlerini arayalım.', to: 'tracks', if: { windowOpen: true }, effect: { flag: 'tracks' } },
          { text: 'Pencere kapalı, ama izleri tahmin edebilirim.', to: 'tracksGuess', if: { windowOpen: false } },
          { text: 'Burada kervandan iz kalmaz, kum her şeyi örter.', to: 'tracksNo', effect: { happy: -0.1 } },
        ],
      },
      tracks: {
        say: 'Orada! Bir tas parçası, tam kervanımın! Al dostum, bu sana, benden küçük bir pay.',
        face: 'happy',
        end: true,
        effect: { prisms: 2, happy: 0.2, resume: 'later', note: 'Kervan Tüccarı çölde kendi kervanının izini buldu', icon: '🐪' },
      },
      tracksGuess: { say: 'Hmm, belki. Gözlerim yaşlandı ama inancım genç. Teşekkür ederim.', face: 'neutral', end: true, effect: { resume: 'later' } },
      tracksNo: { say: 'Haklı olabilirsin... ama bir tüccar umutla yaşar, dostum.', face: 'sad', end: true },
      later: {
        say: 'Dostum, kuyu bekçisinin torununu buldum sanki: bir kız, elinde eşi bir lamba. Ne yapayım, lambayı verip borcumu mu kapatayım?',
        face: 'surprised',
        options: [
          { text: 'Ver, borç ödenmiş olur, içini rahatlat.', to: 'give', effect: { happy: 0.2 } },
          { text: 'Önce onunla konuş, belki lambayı tutmak ister.', to: 'talk', effect: { happy: 0.1 } },
        ],
      },
      give: {
        say: 'Haklısın. Ticaret bazen bir şey bırakmaktır. Nohut’a bu gece fazladan incir!',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 1, note: 'Kervan Tüccarı lambayı bekçinin torununa teslim etti', icon: '🪔' },
      },
      talk: { say: 'Önce konuşmak, sonra pazarlık. Eski usul, ama kazanç gönülden gelir.', face: 'happy', end: true, done: true },
    },
  },

  {
    id: 'desertWanderer',
    name: 'Çöl Gezgini',
    bio: 'Haritacıydı; ninesinin şarkısındaki kayıp vahayı, korumak için kendi haritasından sildi. Şimdi adımlarını sayarak yolu hatırlamaya çalışıyor.',
    mood: 'neutral',
    greetings: ['Kum her şeyi söyler, dinleyen bulursa.', 'Adımlarım bin ikiyüz.', 'Su az, söz daha az.'],
    refuse: ['Sessizlik de bir yoldur.', 'Adım sayıyorum.', '...'],
    nodes: {
      start: {
        say: 'Kum sessiz konuşur, yolcu. Dinlemesini bilene her şeyi anlatır.',
        face: 'neutral',
        options: [
          { text: 'Nereye gidiyorsun?', to: 'dest' },
          { text: 'Başındaki sargı çok kalın, sıcak değil mi?', to: 'wrap' },
          { text: 'Şu çöl manzarasına bak, ne dersin?', to: 'sand', if: { biome: 'desert' } },
          { text: 'Haritacı mısın? Elinde bir pusula var.', to: 'cartographer' },
        ],
      },
      dest: {
        say: 'Bir vahaya. Ninem şarkıda anlatırdı: "Üç hurma, bir kuyu, bir gölge." Ben o gölgeyi aradım hep.',
        face: 'neutral',
        options: [
          { text: 'Vahayı hiç buldun mu?', to: 'found' },
          { text: 'Ninen şarkıyı sana nasıl öğretti?', to: 'song', effect: { happy: 0.1 } },
        ],
      },
      found: {
        say: 'Bulmuştum. Sonra haritamdan sildim. Çünkü haritaya yazılan yer, bir gün kalabalık olur.',
        face: 'sad',
        options: [
          { text: 'Vahayı korumak için mi sildin?', to: 'protect', effect: { happy: 0.15 } },
          { text: 'Haritacı haritayı silmez, bu saçmalık.', to: 'rude', effect: { happy: -0.15, cooldown: 85 } },
        ],
      },
      protect: {
        say: 'Evet. O yerde sessizlik yaşıyordu. Ama şimdi yolu unutmaya başladım; bu yüzden adımlarımı sayıyorum.',
        face: 'sad',
        options: [
          { text: 'Sayıyı bana söyle, ben de yazarım.', to: 'count', effect: { happy: 0.15, flag: 'steps', resume: 'later', note: 'Çöl Gezgini gizli vahanın adım sayısını paylaştı', icon: '🧭' } },
          { text: 'Yolu unutursan vaha da seni unutur.', to: 'forget' },
        ],
      },
      count: { say: 'Bin yüz kırk. Ama bunu yalnızca bir kez söylerim; sana güveniyorum, yolcu.', face: 'happy', end: true },
      forget: { say: 'Belki de. Ama bazı yerler unutulmak için vardır.', face: 'sad', end: true, effect: { flag: 'steps', resume: 'later' } },
      rude: { say: 'Sen kuma ait değilsin, yolcu. Git, kendi şehrine.', face: 'angry', end: true },
      song: {
        say: 'Ateşin başında, yarım ağızla; "üç hurma, bir kuyu" diye. Sonraki dizeyi hiç söylemedi. Merak ederim hep.',
        face: 'sad',
        end: true,
        effect: { flag: 'steps', resume: 'later' },
      },
      wrap: {
        say: 'Güneşi dışarıda, serinliği içeride tutar. Sıcaktan kaçamam ama onu kandırabilirim.',
        face: 'neutral',
        options: [
          { text: 'Çok akıllıca. Çölü iyi tanıyorsun.', to: 'knowDesert', effect: { happy: 0.1 } },
          { text: 'Yüzünü hiç göremiyoruz.', to: 'face' },
        ],
      },
      knowDesert: { say: 'Çöl beni tanır. Yirmi yıl yürüdüm, haritayla.', face: 'happy', end: true },
      face: { say: 'Bazı yüzler haritaya benzer; herkes bakınca yol bulmaya çalışır. Ben istemem.', face: 'sad', end: true },
      cartographer: {
        say: 'Evet. Pusula yön gösterir, ama dönmeyi öğretmez. Beni asıl yöneten şey, bir şarkıdı.',
        face: 'neutral',
        options: [
          { text: 'Hangi şarkı?', to: 'dest' },
          { text: 'Pusulayı bana da gösterir misin?', to: 'compass', effect: { happy: 0.1 } },
        ],
      },
      compass: { say: 'Bak. İğnesi hep güneye döner; çünkü ninemin kuyusu güneydeydi. Eski, hasarlı bir oyuncak bu.', face: 'happy', end: true, effect: { flag: 'steps', resume: 'later' } },
      sand: {
        say: 'Bak, kum dalgalanıyor. Rüzgârın yazdığı satırlar bunlar. Şurada bir kuyunun gölgesi mi var?',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açıp bakalım.', to: 'sandOpen', if: { windowOpen: true }, effect: { flag: 'sawOasis' } },
          { text: 'Pencere kapalı, ama ben de bir şey gördüm sanki.', to: 'sandGlass', if: { windowOpen: false } },
          { text: 'Serap bu, çölde kuyu yoktur.', to: 'mirage', effect: { happy: -0.1 } },
        ],
      },
      sandOpen: {
        say: 'Üç hurma... bir kuyu... bir gölge! Ya serap ya hakikat, ama içimdeki ses sustu. Al dostum, yol parası.',
        face: 'happy',
        end: true,
        effect: { prisms: 2, happy: 0.2, resume: 'later', note: 'Çöl Gezgini çölde şarkısındaki vahayı andıran bir yer gördü', icon: '🌴' },
      },
      sandGlass: { say: 'Gördün mü? O zaman yalnız değilim. Bu bile bana yeter.', face: 'happy', end: true, effect: { resume: 'later' } },
      mirage: { say: 'Serap da bir tür hakikattir, yolcu. Ama sen çöle çok yabancısın.', face: 'angry', end: true, effect: { cooldown: 60 } },
      later: {
        say: 'Ninemin şarkısının son dizesini hatırladım: "Gelen gider, kalan gölge olur." Beni ne yapmaya çağırıyor sence?',
        face: 'neutral',
        options: [
          { text: 'Gitmeyi, vahayı olduğu gibi bırakmayı.', to: 'leave', effect: { happy: 0.15 } },
          { text: 'Kalmayı, vahanın gölgesi olmayı.', to: 'stay', effect: { happy: 0.15 } },
        ],
      },
      leave: {
        say: 'Haklısın. Vaha gizli kalsın. Benim yolum başka, harita defterim boş ama yüreğim dolu.',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 1, note: 'Çöl Gezgini vahanın sırrını saklamaya karar verdi', icon: '🧭' },
      },
      stay: { say: 'Kalmak... evet, belki bir hurma ağacı dikerim. Gölge de benim olsun. Teşekkür ederim, yolcu.', face: 'happy', end: true, done: true },
    },
  },

  {
    id: 'djinn',
    name: 'Cin Silüeti',
    bio: 'Binlerce yıl bir lambada dilek yerine getirdi; lamba çalınıp kaybolunca özgür kaldı ama özgürlükten korkuyor. Kendi dileğini yerine getirecek kimse yok.',
    mood: 'neutral',
    greetings: ['Üç dilek hakkın değil, bir selam hakkın var.', 'Duman gibi hafifim bugün.', 'Dilek sahibi, selam sana.'],
    refuse: ['Şimdi dilek mesaisi dışındayım.', 'Duman dağılıyor...', 'Gölgemle baş başayım.'],
    nodes: {
      start: {
        say: 'Ah... bir insan! Üç bin yıldır kimse bana "merhaba" demedi. Hep "dilek".',
        face: 'surprised',
        options: [
          { text: 'Sen bir cin misin?', to: 'what' },
          { text: 'Merhaba! Nasılsın?', to: 'hello', effect: { happy: 0.15 } },
          { text: 'Çölde bir cinin evi gibi bir yerdeyiz.', to: 'desertTalk', if: { biome: 'desert' } },
          { text: 'Bana bir dilek hakkı verir misin?', to: 'wish' },
        ],
      },
      what: {
        say: 'Bir zamanlar. Şimdi bir silüet, bir duman ve biraz da yorgunluk. Lambam yok artık.',
        face: 'sad',
        options: [
          { text: 'Lambana ne oldu?', to: 'lamp' },
          { text: 'Yorgunluk mu? Cinler yorulur mu?', to: 'tired' },
        ],
      },
      lamp: {
        say: 'Bir tüccar aldı; sonra kum fırtınası... Lamba çöle gömüldü. Ben burada, kimsenin olmayan bir cin.',
        face: 'sad',
        options: [
          { text: 'Özgür olmak güzel değil mi?', to: 'free' },
          { text: 'Lambanı birlikte bulalım.', to: 'findLamp', effect: { happy: 0.2, flag: 'lampHunt', resume: 'later', note: 'Cin Silüeti kayıp lambasını arıyor', icon: '🪔' } },
        ],
      },
      free: {
        say: 'Özgürlük... bir kapı açmak, ama arkasında hiçbir şey olmaması gibi. İçim ürperiyor.',
        face: 'scared',
        options: [
          { text: 'O kapının ardında ne istediğine sen karar verirsin.', to: 'decide', effect: { happy: 0.2 } },
          { text: 'Dilek yerine getirmek kolaydı, değil mi?', to: 'easy' },
        ],
      },
      decide: { say: 'Ben karar vereyim mi? Hiç yapmadım. Ama deneyebilirim. Sana ilk adımı borçlu olurum.', face: 'happy', end: true, effect: { flag: 'lampHunt', resume: 'later' } },
      easy: { say: 'Kolaydı. Başkasının dileği, benim yükümdü. Kendi dileğimi söylediğimde dilim tutuluyor.', face: 'sad', end: true, effect: { flag: 'lampHunt', resume: 'later' } },
      findLamp: { say: 'İnsan dostluğu! Işık gibi bir şey. O zaman gel, kumun altında kokusunu ararız.', face: 'happy', end: true },
      tired: { say: 'Binlerce yıl "ne dilersin" demekten ağzım pas tuttu.', face: 'sleepy', end: true },
      hello: {
        say: 'İyiyim... sanırım iyiyim. Duman bugün hafif, gölge kısa. Sen nasılsın, kimsin?',
        face: 'happy',
        options: [
          { text: 'Ben bir yolcuyum, sana arkadaş olurum.', to: 'friend', effect: { happy: 0.15 } },
          { text: 'Nasıl bu kadar nazik bir cin olunur?', to: 'polite' },
        ],
      },
      friend: { say: 'Arkadaş... ne tuhaf bir sözcük; tatlı bir tadı var. Ben bunu saklarım.', face: 'happy', end: true, effect: { flag: 'lampHunt', resume: 'later' } },
      polite: { say: 'Üç bin yıl sabır dersi aldım. Ama içim hâlâ çıraklık yapıyor.', face: 'neutral', end: true, effect: { flag: 'lampHunt', resume: 'later' } },
      wish: {
        say: 'Dilek mi? Ah, işte yine bu. Bende yok artık, yalnızca duman var.',
        face: 'sad',
        options: [
          { text: 'Özür dilerim, kaba oldu.', to: 'sorry', effect: { happy: 0.1 } },
          { text: 'Cin dilek vermezse neye yarar?', to: 'rude', effect: { happy: -0.2, cooldown: 90 } },
        ],
      },
      sorry: { say: 'Dürüst bir özür, bin dilekten değerli. Teşekkür ederim.', face: 'happy', end: true, effect: { flag: 'lampHunt', resume: 'later' } },
      rude: { say: 'Neye yarar mı? Seni küle çevirmemeye. Git şimdi.', face: 'angry', end: true },
      desertTalk: {
        say: 'Kum benim eski dostum! Bak, rüzgâr kumu yelpazeliyor... orada gömülü bir ışık seziyorum, lambam olabilir!',
        face: 'surprised',
        options: [
          { text: 'Pencereyi aç, ışığa bakalım.', to: 'desertOpen', if: { windowOpen: true }, effect: { flag: 'sawLampGlow' } },
          { text: 'Pencere kapalı; duman olup dışarı süzülsen?', to: 'desertSmoke', if: { windowOpen: false } },
          { text: 'Güneş yansıması bu, lamba falan değil.', to: 'desertNo', effect: { happy: -0.1 } },
        ],
      },
      desertOpen: {
        say: 'Işık! Bir parıltı... Bu lamba değil, onun gölgesi belki. Ama kalbim hızlandı. Al bunu, bir cin hediyesi.',
        face: 'happy',
        end: true,
        effect: { prisms: 2, happy: 0.2, resume: 'later', note: 'Cin Silüeti çölde lambasının parıltısını gördü', icon: '✨' },
      },
      desertSmoke: { say: 'Duman olup süzülsem, sizi korkutmam. Teşekkür ederim, akıllı fikir.', face: 'happy', end: true, effect: { resume: 'later' } },
      desertNo: { say: 'Güneşin dili ışıktır, benim dilim duman. Biz birbirimizi anlarız.', face: 'angry', end: true, effect: { cooldown: 60 } },
      later: {
        say: 'Düşündüm... Kendi dileğim olabilir mi? "Bir kez bir çocuğun gülüşünü, dilek olmadan görmek" gibi.',
        face: 'happy',
        options: [
          { text: 'Yolculukta bir çocuğa gülücük gönder.', to: 'smile', effect: { happy: 0.2 } },
          { text: 'Lambasız yaşamayı dene, özgür kal.', to: 'freeLive', effect: { happy: 0.1 } },
        ],
      },
      smile: {
        say: 'Duman bir kuş şekli aldı. Minik bir çocuk güldü. İşte kendi dileğim! Sağ ol, yolcu.',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 1, note: 'Cin Silüeti kendi ilk dileğini gerçekleştirdi', icon: '🪔' },
      },
      freeLive: { say: 'Özgür kalmak... Belki de bir kapıdan geçmektir, ardında yeni bir kum değil, yeni bir ben vardır.', face: 'happy', end: true, done: true },
    },
  },
];
