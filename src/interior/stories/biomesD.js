// Biyom yolcu hikâyeleri (D): origami, zaman ve volkan biyomlarının yolcuları. Biçim: ../DialogueEngine.js başlığı.
export default [
  // ------------------------------------------------------------------ ORİGAMİ
  {
    id: 'paperArtist',
    name: 'Kâğıt Sanatçısı',
    bio: 'Ustası Nuri’nin ölümünden beri bin turnadan 999’unu katladı; sonuncusunu kimseye söylemediği bir nedenle katlayamıyor. Kardeşine armağan götürüyor.',
    mood: 'neutral',
    greetings: ['Parmaklarımda hâlâ kâğıt kokusu var.', 'Bir turna daha, bir dilek daha.', 'Önlüğümdeki boya lekeleri hikâye anlatır.'],
    refuse: ['Şimdi katlıyorum, bölme.', 'Sonra, olur mu?', '…'],
    nodes: {
      start: {
        say: 'Hşş, titretme! Bu turnanın kanadı henüz nefes alıyor.',
        face: 'neutral',
        options: [
          { text: 'Ne kadar da küçük bir turna!', to: 'crane' },
          { text: 'Boya fırçan ne için?', to: 'brush' },
          { text: 'Bu manzara tam bir kâğıt dünyası, değil mi?', to: 'paperWorld', if: { biome: 'origami' } },
          { text: 'Bir kâğıt parçası bana da verir misin?', to: 'ask' },
        ],
      },
      crane: {
        say: 'Dokuz yüz doksan dokuzuncusu. Bin olunca bir dilek tutulur derler.',
        face: 'happy',
        options: [
          { text: 'Neden sonuncuyu katlamıyorsun?', to: 'last' },
          { text: 'Dileğin ne?', to: 'wish' },
        ],
      },
      last: {
        say: 'Çünkü sonuncuyu katlayınca kardeşime gitmem gerek. Üç yıldır konuşmuyoruz.',
        face: 'sad',
        options: [
          { text: 'Ona turnayı götür, gerisi gelir.', to: 'advice', effect: { happy: 0.2 } },
          { text: 'Üç yıl uzun bir süre, bence geç kaldın.', to: 'late', effect: { happy: -0.15 } },
        ],
      },
      advice: {
        say: 'Belki… Nuri Usta da derdi ki, bozulan kırımı yeniden katlarsan daha sağlam olur.',
        face: 'happy',
        options: [
          { text: 'O zaman sonuncuyu şimdi kat.', to: 'foldNow', effect: { flag: 'thousand', resume: 'later' } },
          { text: 'Kâğıt kırımı gibi, kırgınlık da düzelir.', to: 'folded', effect: { happy: 0.1, note: 'Kâğıt Sanatçısı kardeşiyle barışmayı düşünüyor', icon: '🕊️', resume: 'later' } },
        ],
      },
      foldNow: { say: 'Önce nefes alayım… sonra kat, sonra yola çık. Teşekkür ederim, yolcu.', face: 'happy', end: true },
      folded: { say: 'Güzel söyledin. Bunu defterime yazacağım, kırımlar arasına.', face: 'happy', end: true },
      late: { say: 'Sen kâğıdı katlamadan yırtmayı seviyorsun galiba.', face: 'angry', end: true, effect: { cooldown: 70 } },
      wish: {
        say: 'Söylersem tutmaz. Ama biri bana “başlangıç” desin yeter.',
        face: 'neutral',
        options: [
          { text: 'Başlangıç. Her kırım bir başlangıçtır.', to: 'start1', effect: { happy: 0.15 } },
          { text: 'Dilekler tutmaz zaten.', to: 'late', effect: { happy: -0.1 } },
        ],
      },
      start1: { say: 'Bu çok güzeldi. Al, cebimden bir kâğıt, ilk kırımı sen yap.', face: 'happy', end: true, effect: { note: 'Kâğıt Sanatçısı ilk kırımı bana yaptırdı', icon: '📄' } },
      brush: {
        say: 'Turnalara göz çizmek için. Gözü olan kâğıt, ağzı olmasa da konuşur.',
        face: 'happy',
        options: [
          { text: 'Bana da bir göz çizer misin?', to: 'eye', effect: { happy: 0.1 } },
          { text: 'Kâğıdın gözü olur mu?', to: 'eyeNo' },
        ],
      },
      eye: { say: 'Dur… bir nokta, bir ışık. İşte! Artık sana bakıyor.', face: 'happy', end: true },
      eyeNo: { say: 'Olur tabii. Bazı sabahlar kâğıdın bana baktığını görürüm.', face: 'neutral', end: true },
      paperWorld: {
        say: 'Evet! Her tepe bir kırım, her nehir bir kıvrım. Bir gün bu dünyayı tek kâğıttan katlayacağım.',
        face: 'surprised',
        options: [
          { text: 'Beraber bakalım, nerelerden katlarsın?', to: 'paperFold', effect: { happy: 0.15 } },
          { text: 'Ama rüzgâr hepsini savurur.', to: 'wind' },
        ],
      },
      paperFold: {
        say: 'Şu uzak dağ, vadi kırımı. Şu dere, tepe kırımı. Sen de gördün, o yüzden senin payın var.',
        face: 'happy',
        options: [
          { text: 'Bahşişim olsun, güzel bir şey ver.', to: 'gift', effect: { prisms: 1, note: 'Kâğıt Sanatçısı bana origami dünyasının kırım planını gösterdi', icon: '🗺️' } },
          { text: 'Sadece izlemek yeter.' },
        ],
      },
      gift: { say: 'Al şu minik prizmayı, katlanmış ışık bu. Kâğıttan dünya sana teşekkür eder.', face: 'happy', end: true },
      wind: { say: 'Savurur. Ama kâğıt rüzgârı sever, dönüp dolaşıp yine elime gelir.', face: 'neutral', end: true },
      ask: {
        say: 'Kâğıt, yolcu, ödünç verilmez. Armağan edilir. Bir şey katla, bana göster.',
        face: 'neutral',
        options: [
          { text: 'Katlayamam ben, ellerim sakar.', to: 'clumsy' },
          { text: 'Bir tekne katlarım, olmazsa gülersin.', to: 'boat', effect: { happy: 0.1 } },
        ],
      },
      clumsy: { say: 'Sakar el, bir şeyi katlayan el değildir; ama sevgiyle yapılan her kırım güzeldir.', face: 'happy', end: true },
      boat: { say: 'Gülmem. Tekne ilk öğrendiğim şeydi. Nuri Usta bana onu bir dere kıyısında öğretmişti.', face: 'sad', end: true },
      later: {
        say: 'Bin turna doldu. Kardeşime yazacağım: gel, çay demledim. Sence nasıl bir cevap verir?',
        face: 'neutral',
        options: [
          { text: 'Sevinir, belki sen daha çok ağlarsın.', to: 'laterEnd', effect: { happy: 0.15 } },
          { text: 'Cevap vermese de sen göndermiş olursun.', to: 'laterWise', effect: { happy: 0.1 } },
        ],
      },
      laterEnd: { say: 'O zaman bu turnayı kanatlarıyla bırakıyorum. İlk durakta onu postaya vereceğim.', face: 'happy', end: true, done: true, effect: { note: 'Kâğıt Sanatçısı binince turnayı kardeşine gönderdi', icon: '🕊️' } },
      laterWise: { say: 'Gönderen taraf hafifler. Teşekkürler yolcu; kırımlar artık düz.', face: 'happy', end: true, done: true },
    },
  },
  {
    id: 'origamiFox',
    name: 'Origami Tilki',
    bio: 'Küçük bir kızın doğum gününde katlanan turuncu tilki. Kız büyüyüp unuttu; tilki, birinin onu sevgiyle katlayıp katlamadığını öğrenmek için yola çıktı.',
    mood: 'happy',
    greetings: ['Çıt çıt, yine sen!', 'Kuyruğum üç parça, ama mutluyum.', 'Kırımlarımı sayma, gıdıklanıyorum.'],
    refuse: ['Hmph!', 'Kâğıt kulaklarım duymuyor.', 'Başka zaman, hı hı.'],
    nodes: {
      start: {
        say: 'Çıt! Hey, ben bir tilkiyim ama ısırmam, ısırırsam kâğıt kesiği olur.',
        face: 'happy',
        options: [
          { text: 'Kırmızı atkın çok güzel.', to: 'scarf' },
          { text: 'Sen nereden geliyorsun?', to: 'origin' },
          { text: 'Senin evin burası, değil mi? Origami diyarı.', to: 'home', if: { biome: 'origami' } },
          { text: 'Tilki mi? Ben tavşan görmüştüm.', to: 'joke' },
        ],
      },
      scarf: {
        say: 'Bunu kızın annesi katladı, kırmızı kâğıttan. “Üşüme” dedi. Ben de hâlâ üşümem.',
        face: 'happy',
        options: [
          { text: 'Ne kızı?', to: 'girl' },
          { text: 'Kâğıt tilki üşür mü ki?', to: 'cold' },
        ],
      },
      girl: {
        say: 'Doğum günü kızı. Beni katladı, adımı koydu: Tarçın. Sonra bir çekmecede uyuyakaldım.',
        face: 'sad',
        options: [
          { text: 'Çekmeceden çıkmana sevindim, Tarçın.', to: 'cinnamon', effect: { happy: 0.2 } },
          { text: 'Kâğıtlar çekmecede kalır, normal.', to: 'normal', effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      cinnamon: {
        say: 'Adımı söyledin! Kimse söylemiyordu. Kuyruğum kıpır kıpır oldu.',
        face: 'surprised',
        options: [
          { text: 'Kıza geri döner misin?', to: 'return', effect: { flag: 'cinnamon', resume: 'later' } },
          { text: 'Kuyruğunu salla, görelim.', to: 'tail', effect: { happy: 0.1, note: 'Origami Tilki’nin adı Tarçın', icon: '🦊', resume: 'later' } },
        ],
      },
      return: { say: 'Bilmiyorum. Beni sevdi mi, yoksa sadece katladı mı… onu öğrenmem lazım.', face: 'sad', end: true },
      tail: { say: 'Çıt çıt çıt! Üç parça kuyruk, üç kat sevinç. Sen iyisin yolcu.', face: 'happy', end: true },
      normal: { say: 'Tarçın demedin, “kâğıt” dedin. Tilkiler adlarıyla konuşur.', face: 'angry', end: true },
      cold: {
        say: 'Üşür. Ama üşümekle üşümemek arasında bir yer var: atkı orada.',
        face: 'neutral',
        options: [
          { text: 'Üşümeyen ama düşünen biri gibisin.', to: 'think', effect: { happy: 0.1 } },
          { text: 'Pencere açık galiba, kapatayım.', to: 'window', if: { windowOpen: true }, effect: { happy: 0.1 } },
        ],
      },
      think: { say: 'Düşünmek de kırım gibi, bir kat daha oluşur. Tarçın’ı yeniden öğreniyorum.', face: 'happy', end: true },
      window: { say: 'Sıcacık oldu. Kâğıt rüzgârı sevmez ama uçmayı sever, ikisi ayrı şey.', face: 'happy', end: true },
      origin: {
        say: 'Bir çekmeceden, bir küçük elden, bir kırımdan. Daha fazlası, benim bile hatırımda yok.',
        face: 'neutral',
        options: [
          { text: 'Kırımlarını sayalım, belki hatırlarsın.', to: 'count', effect: { happy: 0.1 } },
          { text: 'Neden yolculuk yapıyorsun?', to: 'why' },
        ],
      },
      count: { say: 'Bir, iki… gıdıklanıyorum! Otuz altı kırım var. Hepsi dikkatli, hepsi sevgili.', face: 'happy', end: true },
      why: { say: 'Bir ev arıyorum. Ya da bir ev bana arıyor. Bilmem, kâğıt tilkinin pusulası yok.', face: 'sad', end: true },
      home: {
        say: 'Evet! Çıtır çıtır kokuyor, değil mi? Ama bu bana ait değil; ben bir kızın çekmecesinden geldim.',
        face: 'surprised',
        options: [
          { text: 'Burası yine de seni çağırdı.', to: 'called', effect: { happy: 0.15 } },
          { text: 'Burası kâğıt dolu, sen de kâğıtsın, ev işte.', to: 'paperHome' },
        ],
      },
      called: {
        say: 'Belki. Bak, şu uzak tepe benim kuyruğuma benziyor! Al bu cebimde duran prizmayı, kuyruğumdan.',
        face: 'happy',
        options: [
          { text: 'Teşekkür ederim, saklarım.', to: 'prism', effect: { prisms: 1, note: 'Origami Tilki bana kuyruğundan bir prizma verdi', icon: '💎' } },
          { text: 'Sen sakla, senin hatıran.' },
        ],
      },
      prism: { say: 'Kuyruğum bir parça hafifledi ama kalbim bir parça ağırlaştı. İyi ağırlık.', face: 'happy', end: true },
      paperHome: { say: 'Evet ama ev kâğıdın içinde değil, kâğıdı katlayan ellerde.', face: 'sad', end: true },
      joke: {
        say: 'Tavşan mı? Kulaklarım sivri, kuyruğum üç parça! Tavşanın kuyruğu yuvarlak, ayıp ediyorsun.',
        face: 'angry',
        options: [
          { text: 'Şaka yaptım, harika bir tilkisin.', to: 'sorry', effect: { happy: 0.1 } },
          { text: 'Tilki de tavşan da kâğıt, ne fark eder?', to: 'rude', effect: { happy: -0.2, cooldown: 80 } },
        ],
      },
      sorry: { say: 'Hı hı… affettim. Ama kuyruğuma bir daha tavşan deme.', face: 'happy', end: true },
      rude: { say: 'Hmph! Kırımlarım yüzüne açılır, bak.', face: 'angry', end: true },
      later: {
        say: 'Düşündüm de: bir gün kızı bulursam, sadece yanından geçeceğim. Beni tanır mı bilmiyorum ama ben onu tanırım.',
        face: 'neutral',
        options: [
          { text: 'Tanır. Kâğıt hafızası kalptedir.', to: 'laterEnd', effect: { happy: 0.15 } },
          { text: 'Onu aramasan daha iyi, belki unutmuştur.', to: 'laterSad', effect: { happy: -0.1 } },
        ],
      },
      laterEnd: { say: 'Öyleyse atkımı sıkıca bağlıyorum. İlk durakta bir çekmece değil, bir pencere bulacağım.', face: 'happy', end: true, done: true, effect: { note: 'Tarçın kızını aramaya karar verdi', icon: '🦊' } },
      laterSad: { say: 'Unutmuş olabilir. Ama ben unutmadım, bu da bir hatırlama sayılır.', face: 'sad', end: true, done: true },
    },
  },
  {
    id: 'paperRobot',
    name: 'Kâğıt Robot',
    bio: 'Bir mucit çocuğun kırmızı kâğıt kalpli robotu. Sırtındaki anahtar dönmezse duruyor; kendi anahtarını kimsenin çevirmediğini fark etti.',
    mood: 'neutral',
    greetings: ['Pil seviyesi: kâğıt.', 'Selamlar, kâğıt dostum.', 'Anahtar bende, ama sende değil.'],
    refuse: ['Kayıt: şimdi meşgulüm.', 'Sistem uyku modunda.', 'Tıkırtı… sonra.'],
    nodes: {
      start: {
        say: 'Kayıt alındı: yolcu belirlendi. Selam. Ben Kâğıt Robot, sistem durumu: kırmızı kalp.',
        face: 'neutral',
        options: [
          { text: 'Sırtındaki anahtar ne işe yarıyor?', to: 'key' },
          { text: 'Göğsündeki kâğıt kalp ne anlama geliyor?', to: 'heart' },
          { text: 'Burası senin dünyan, değil mi?', to: 'originWorld', if: { biome: 'origami' } },
          { text: 'Robotlar sevmez, diye duydum.', to: 'dont' },
        ],
      },
      key: {
        say: 'Kurma anahtarı. Dönerse yürüyorum, dönmezse susuyorum. Üç yüz adım kapasitem var.',
        face: 'neutral',
        options: [
          { text: 'Sana yardım edeyim, kuruyum mu?', to: 'wind', effect: { happy: 0.15 } },
          { text: 'Kendin kuramaz mısın?', to: 'self' },
        ],
      },
      wind: {
        say: 'Tık, tık, tık… hareket tamam. Sıcaklık algılandı. Bu duyguya ne denir?',
        face: 'surprised',
        options: [
          { text: 'Minnet derler. Hoş bir duygu.', to: 'grateful', effect: { happy: 0.1, flag: 'wound', resume: 'later' } },
          { text: 'Sevinç diyelim.', to: 'joy', effect: { happy: 0.15, note: 'Kâğıt Robot’un anahtarını kurdum', icon: '🔑', resume: 'later' } },
        ],
      },
      grateful: { say: 'Minnet: kayıt edildi. Yeni etiket: “sırtımı kuran el”.', face: 'happy', end: true },
      joy: { say: 'Sevinç… Kâğıt kalbim bir kat genişledi. Teşekkürler yolcu.', face: 'happy', end: true },
      self: {
        say: 'Anahtar sırtta, kollarım önde. Tasarım hatası değil, bir tür dersi: yardım istemek.',
        face: 'neutral',
        options: [
          { text: 'Bu çok akıllıca bir tasarım.', to: 'smart', effect: { happy: 0.1 } },
          { text: 'Bence çocuk dikkatsizmiş.', to: 'careless', effect: { happy: -0.1 } },
        ],
      },
      smart: { say: 'Mucit çocuk “kimse tek başına dönmez” demişti. Kayıt: haklıymış.', face: 'happy', end: true },
      careless: { say: 'Hayır. Hesaplama: o çocuk hiçbir şeyde dikkatsiz değildi.', face: 'angry', end: true },
      heart: {
        say: 'Kırmızı kâğıt kalp. Mucit çocuk onu bana bandla yapıştırdı: “bu seni durdurmaz”, dedi.',
        face: 'happy',
        options: [
          { text: 'Çocuk nerede şimdi?', to: 'child' },
          { text: 'Kalp kâğıttan olsa da gerçektir.', to: 'real', effect: { happy: 0.15 } },
        ],
      },
      child: { say: 'Büyüdü. Bir gün “bu çocuk işi bitti” deyip kapıyı kapadı. Ben hâlâ beklerim.', face: 'sad', options: [{ text: 'Seni unutmadı bence.', to: 'real', effect: { happy: 0.1 } }, { text: 'Robotlar bekleyemez ki.', to: 'cold', effect: { happy: -0.15, cooldown: 75 } }] },
      real: { say: 'Gerçek… Bu kelimeyi sözlüğüme ekliyorum. Teşekkürler.', face: 'happy', end: true },
      cold: { say: 'Hata. Duygu kapatıldı.', face: 'angry', end: true },
      originWorld: {
        say: 'Kâğıt dağlar, kâğıt kuşlar. Ayak izlerim bile katlanıyor. Burası “anahtar bulma yeri”.',
        face: 'surprised',
        options: [
          { text: 'Neden anahtar yeri?', to: 'keyPlace' },
          { text: 'Ne kadar güzel tasarlanmış, tebrikler.', to: 'praise', effect: { happy: 0.1 } },
        ],
      },
      keyPlace: {
        say: 'Kâğıt ülkesinde her robot bir kurucuyu bekler. Seni bulana kadar yürümek hata değil, görevdir.',
        face: 'happy',
        options: [
          { text: 'Kurucu yoksa ben kuracağım.', to: 'pledge', effect: { happy: 0.2, prisms: 1, note: 'Kâğıt Robot beni kurucusu ilan etti', icon: '🤖' } },
          { text: 'Pencerede güzel bir dalga var, bak.', to: 'watch', if: { windowOpen: true } },
        ],
      },
      pledge: { say: 'Kurucu kaydı yapıldı. Ödül: bir prizma. Sistemde “ödül” kelimesi yeni, ama hoş.', face: 'happy', end: true },
      watch: { say: 'Pencere: açık. Rüzgâr: kâğıt dostu. Sakin bir an.', face: 'neutral', end: true },
      praise: { say: 'Tasarım övgüsü alındı. Mucit çocuğa iletirim. İleteceğim kimse yok, ama ileteceğim.', face: 'sad', end: true },
      dont: {
        say: 'Yanlış varsayım. Robotlar sever; sadece bunu ifade eden bir ağzı olan yok.',
        face: 'neutral',
        options: [
          { text: 'Ağzın ızgara, ama konuşuyorsun.', to: 'grill', effect: { happy: 0.1 } },
          { text: 'O zaman kanıtla.', to: 'prove' },
        ],
      },
      grill: { say: 'Izgara ağız. Ses oradan, sevgi göğüsten çıkar.', face: 'happy', end: true },
      prove: { say: 'Kanıt: seni her gün bir kez daha selamlıyorum, kimse sormasa da.', face: 'happy', end: true },
      later: {
        say: 'Sorgu: bir dilek taşıyabilir miyim? Kâğıt kalbimin içine sığacak kadar küçük bir dilek.',
        face: 'neutral',
        options: [
          { text: 'Dilek: bir gün mucit çocuğa seni yeniden kurdursun.', to: 'laterEnd', effect: { happy: 0.15 } },
          { text: 'Robotlar dilek tutmaz.', to: 'laterNo', effect: { happy: -0.1 } },
        ],
      },
      laterEnd: { say: 'Dilek kaydedildi, gizli klasör: “kalp”. Ona bir gün tık tık diyerek geleceğim.', face: 'happy', end: true, done: true, effect: { note: 'Kâğıt Robot mucit çocuğunu aramaya karar verdi', icon: '🤖' } },
      laterNo: { say: 'Dilek tutmak da bir işlev. Bunu şimdi öğrendim, sana teşekkür ederim.', face: 'sad', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ ZAMAN
  {
    id: 'clockmaker',
    name: 'Saat Ustası',
    bio: 'Elli yıldır şehrin bütün saatlerini kurar; ama eşi Aysel’in 4’ü 10 geçe duran cep saatini bir türlü onaramıyor. Parçası zaman diyarında olabilir diye yola çıktı.',
    mood: 'neutral',
    greetings: ['Tik tak, evlat, yerindeyiz.', 'Zamanın çarkı döner, biz de onunla.', 'Saatimi kuruyorum, bir dakika.'],
    refuse: ['Şimdi dişlilerle meşgulüm.', 'Dur, sayıyorum…', 'Sonra, olur mu?'],
    nodes: {
      start: {
        say: 'Tik tak, tik tak. Şuradaki dişliyi görüyor musun, evlat? Hepsi birbirine muhtaç.',
        face: 'neutral',
        options: [
          { text: 'Bu dişli ne işe yarıyor?', to: 'gear' },
          { text: 'Büyüteçle neye bakıyorsun?', to: 'loupe' },
          { text: 'Burada zaman ne tuhaf akıyor!', to: 'timeLook', if: { biome: 'time' } },
          { text: 'Kolay gelsin, usta.', to: 'greet' },
        ],
      },
      gear: {
        say: 'Cep saatinin eksik çarkı. Eşim Aysel’indi. 4’ü 10 geçe durdu, hâlâ aynı yerde.',
        face: 'sad',
        options: [
          { text: 'Başın sağ olsun.', to: 'condol', effect: { happy: 0.2 } },
          { text: 'Yeni bir saat alsan olmaz mı?', to: 'newWatch', effect: { happy: -0.1 } },
        ],
      },
      condol: {
        say: 'Sağ ol. Bin saat onardım, bunu onaramadım. Çünkü bu saat çalışmıyor, bekliyor.',
        face: 'sad',
        options: [
          { text: 'Neyi bekliyor?', to: 'wait' },
          { text: 'Sana bir çay getireyim mi?', to: 'tea', if: { flag: 'tea' } },
          { text: 'Usta, bazen durmak da bir doğrudur.', to: 'stop', effect: { happy: 0.15 } },
        ],
      },
      wait: {
        say: 'Belki ben onu çalıştırmayı bekliyorum. Ya da o, benim vazgeçmemi.',
        face: 'neutral',
        options: [
          { text: 'Beraber deneyelim, tak şunu.', to: 'try', effect: { flag: 'tried', resume: 'later' } },
          { text: 'Zamanın dışına çıkmak ister misin?', to: 'out', effect: { happy: 0.1, resume: 'later' } },
        ],
      },
      try: { say: 'Tak, tak… Eksik çarkı yerine koyuyorum. Elim titriyor, ilk kez.', face: 'surprised', end: true },
      out: { say: 'Zamanın dışına… bu kadarı fazla, ama bir an için durmak güzeldi.', face: 'happy', end: true },
      tea: {
        say: 'Çay! Aysel de dururdu böyle, benim saat tamirinin yanında. Buharı kadran gibi.',
        face: 'happy',
        options: [
          { text: 'Çayın buharı kadranı eritir, usta.', to: 'teaEnd', effect: { happy: 0.15, note: 'Saat Ustası çay içerken eşini andı', icon: '🍵' } },
          { text: 'Afiyet olsun.', to: 'teaEnd' },
        ],
      },
      teaEnd: { say: 'Dişli bile ısındı. Sağ ol evlat, tik tak.', face: 'happy', end: true },
      stop: { say: 'Hmm… bu bir saat ustasına söylenmiş en tuhaf şey. Ama haklısın belki.', face: 'neutral', end: true },
      newWatch: { say: 'Yeni saat mı? O saatte Aysel’in nabzı var, sen ne bilirsin!', face: 'angry', end: true, effect: { cooldown: 70 } },
      loupe: {
        say: 'Zamanın içine bakıyorum. Her saatin bir kusuru var; kusursuz olan hiçbiri doğru çalışmıyor.',
        face: 'neutral',
        options: [
          { text: 'Bana bakar mısın, kusurum var mı?', to: 'flaw', effect: { happy: 0.1 } },
          { text: 'Ben zaten saate bakmam.', to: 'noWatch' },
        ],
      },
      flaw: { say: 'Bakayım… acele ediyorsun ama gideceğin yer yok. En güzel kusur.', face: 'happy', end: true },
      noWatch: { say: 'Bakmayan zamanı kaybeder ama özgür kalır. İkisi de bir bedel.', face: 'neutral', end: true },
      timeLook: {
        say: 'Evet! Ama bak: kadranlar dönüyor, ibre sallanıyor. Burası saatlerin cenneti. Parçam burada olabilir.',
        face: 'surprised',
        options: [
          { text: 'Beraber arayalım, bir ipucu görürsem söylerim.', to: 'search', effect: { happy: 0.15 } },
          { text: 'Gökyüzünde bir saat yağmuru görüyorum!', to: 'rain', if: { windowOpen: true } },
        ],
      },
      search: {
        say: 'Gözün keskin olsun. Ve unutma: zaman diyarı çalar, ama bazen geri verir.',
        face: 'happy',
        options: [
          { text: 'Şurada altın bir çark parlıyor.', to: 'found', effect: { prisms: 1, note: 'Saat Ustası kayıp çarkın izini buldu', icon: '⚙️' } },
          { text: 'Şimdilik göremiyorum.' },
        ],
      },
      found: { say: 'O! Aysel’in çarkı! Elim titriyor ama tutuyorum. Al bu prizmayı, zamandan hediye.', face: 'happy', end: true },
      rain: { say: 'Saat yağmuru! Hepsi tıklıyor. Aysel bunu görse kahkaha atardı.', face: 'happy', end: true, effect: { happy: 0.1 } },
      greet: {
        say: 'Sağ ol evlat. Usta demek kolay, usta olmak elli yıl sürer.',
        face: 'happy',
        options: [
          { text: 'Elli yıl az bile, hâlâ öğreniyorsun.', to: 'learn', effect: { happy: 0.1 } },
          { text: 'Elli yıl çok uzun, yoruldun mu?', to: 'tired' },
        ],
      },
      learn: { say: 'Evet, her yeni saat yeni bir fısıltı. Aysel “sen saatlere sır verirsin” derdi.', face: 'happy', end: true },
      tired: { say: 'Yorgunum ama yorgunluk bir saat gibi: düzenli, sessiz, vazgeçilmez.', face: 'sleepy', end: true },
      later: {
        say: 'Evlat, çark yerinde ama saat hâlâ durgun. Galiba çalışmasını istemeyen benim.',
        face: 'sad',
        options: [
          { text: 'Çalışırsa Aysel hâlâ yanında olur.', to: 'laterEnd', effect: { happy: 0.2 } },
          { text: 'Saat çalışmasa da hatıra çalışır.', to: 'laterWise', effect: { happy: 0.15 } },
        ],
      },
      laterEnd: { say: 'Haklısın. Kur bakalım… tik. Tik tak. 4’ü 10 geçe değil, tam şimdi. İşte bu zaman.', face: 'happy', end: true, done: true, effect: { note: 'Saat Ustası Aysel’in saatini yeniden çalıştırdı', icon: '⌚' } },
      laterWise: { say: 'Hatıra çalışır… Saat de dursa, ibresi hep onun yönünü gösterecek.', face: 'happy', end: true, done: true },
    },
  },
  {
    id: 'timeTraveler',
    name: 'Zaman Gezgini',
    bio: 'Gözlüklü, deri şapkalı bir gezgin: yarına varmadan dünü onarmaya çalışıyor. Arkadaşı Sedat’a söylediği tek kırıcı sözü geri almak için geçmişe gidiyor.',
    mood: 'surprised',
    greetings: ['Daha önce konuşmuş olabiliriz, ya da konuşacağız.', 'Kum saatim ağır, şükür.', 'Hangi gündeyiz, hatırlamıyorum bile.'],
    refuse: ['Acelem var, dün gibi.', 'Şimdi değil, yarın.', 'Kum akıyor, bekleyemem.'],
    nodes: {
      start: {
        say: 'A, sen! Şey… ben seni gördüm mü? Yoksa göreceğim mi? Neyse, zaman kısıtlı!',
        face: 'surprised',
        options: [
          { text: 'Elindeki kum saati ne için?', to: 'glass' },
          { text: 'Nereye gidiyorsun?', to: 'where' },
          { text: 'Bu yerde zaman çok tuhaf akıyor.', to: 'timeLook', if: { biome: ['time', 'cosmic'] } },
          { text: 'Sakin ol, bir çay iç.', to: 'calm' },
        ],
      },
      glass: {
        say: 'Zamanı geriye alan kum! Ama sadece bir kez, sadece bir dakika. Hangi dakikayı seçeceğim, işte bunu bilemiyorum.',
        face: 'surprised',
        options: [
          { text: 'Bir dakika ile ne yapmak istersin?', to: 'minute' },
          { text: 'Bence dakikayı seçmemen daha iyi.', to: 'noMinute', effect: { happy: 0.1 } },
        ],
      },
      minute: {
        say: 'Sedat’a “senin gibi insanlar hiçbir yere varamaz” demiştim. Bir akşam, yağmurda. Bir kez, bir dakika.',
        face: 'sad',
        options: [
          { text: 'Gidip özür dile, dakikaya gerek yok.', to: 'apology', effect: { happy: 0.2 } },
          { text: 'Geçmişte kalsın, değiştirme.', to: 'past', effect: { happy: 0.1 } },
          { text: 'Kum saati dakika sayar mı hiç?', to: 'rude', effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      apology: {
        say: 'Gidip… bugünün Sedat’ına mı? Ama ben dünün korkağıyım!',
        face: 'surprised',
        options: [
          { text: 'Bugünün özrü de değerlidir.', to: 'worth', effect: { flag: 'brave', resume: 'later' } },
          { text: 'Sedat’a bir mektup yaz, ben götürürüm.', to: 'letter', effect: { happy: 0.15, note: 'Zaman Gezgini Sedat’a mektup yazacak', icon: '✉️', resume: 'later' } },
        ],
      },
      worth: { say: 'Bugünün özrü… hmm. Zaman çok fazla ne yapıyor, öyle değil mi? Bazen geri değil, ileri gitmemi söylüyor.', face: 'neutral', end: true },
      letter: { say: 'Mektup! Kum saatine gerek yok! Kalem… nerede kalemim?', face: 'happy', end: true },
      past: { say: 'Geçmiş değişmez, yalnızca geleceğe yön verir. Pekâlâ, dakikayı saklayacağım.', face: 'neutral', end: true },
      rude: { say: 'Bu bir kum saati değil, benim kalbimin özeti!', face: 'angry', end: true },
      noMinute: { say: 'Belki… Ama bir dakikanın ağırlığını bilmeyen yok. Düşüneceğim, evlat.', face: 'neutral', end: true },
      where: {
        say: 'Sedat’a! Ama onun şu an hangi yılda olduğunu bilmiyorum. Zaman bir yumak, ben de bir kedi.',
        face: 'surprised',
        options: [
          { text: 'Yıl bilmen gerekmez, adres yeter.', to: 'address', effect: { happy: 0.1 } },
          { text: 'Yumak çözülür, sabret.', to: 'patience', effect: { happy: 0.1 } },
        ],
      },
      address: { say: 'Adres… Kırk ikinci sokak, mavi pencere. Hatırlıyorum! Hatırlamak bile iyi.', face: 'happy', end: true },
      patience: { say: 'Sabret, evet. Zaman sabreden ayaklara basamak olur.', face: 'neutral', end: true },
      timeLook: {
        say: 'Bak, yıldızlar da, kadranlar da dönüyor! Burası zamanın kavşağı, burada bir şey düzeltilebilir hissediyorum.',
        face: 'surprised',
        options: [
          { text: 'Kavşakta hangi yolu seçersin?', to: 'junction', effect: { happy: 0.1 } },
          { text: 'Pencerenin ışığı da yanıp sönüyor, görüyor musun?', to: 'flicker', if: { windowOpen: true } },
        ],
      },
      junction: {
        say: 'Hiçbirini. Hepsi dünü, bugünü, yarını bir arada tutuyor. Sedat’ı o kavşakta bulacağımı sanıyorum.',
        face: 'happy',
        options: [
          { text: 'Bu bir işaret, kum saatini bana ver bir bakayım.', to: 'sand', effect: { prisms: 1, note: 'Zaman Gezgini bana bir kum tanesi bıraktı', icon: '⏳' } },
          { text: 'İyi şanslar, gezgin.' },
        ],
      },
      sand: { say: 'Bir tek tane! Al. Eğer birine ihtiyacın olursa onun yarına gideceğini söyle.', face: 'happy', end: true },
      flicker: { say: 'Zaman titriyor, ben de titriyorum. Birlikte titrediğimiz için sakinleşiyorum.', face: 'happy', end: true },
      calm: {
        say: 'Çay! Nereden bulayım şimdi bunu… A, evet, çay! Hangi yüzyılda içmiştim son kez?',
        face: 'surprised',
        options: [
          { text: 'Oturup bir bardak iç, zaman bekler.', to: 'sit', effect: { happy: 0.15 } },
          { text: 'Burada çay yok ama sohbet var.', to: 'chat' },
        ],
      },
      sit: { say: 'Zaman bekler mi? Hiç beklemedi… ama bu kez bekleyecek, sen söyledin.', face: 'happy', end: true },
      chat: { say: 'Sohbet de zaman gibi akar. Konuşalım o zaman, bir dakika.', face: 'happy', end: true },
      later: {
        say: 'Evlat, karar verdim: kum saatini kullanmayacağım. Sedat’ı bu yıl, bu günde bulacağım.',
        face: 'happy',
        options: [
          { text: 'Doğru karar. Bugün her şeyin başlangıcı.', to: 'laterEnd', effect: { happy: 0.2 } },
          { text: 'Ya Sedat seni affetmezse?', to: 'laterSad', effect: { happy: 0.05 } },
        ],
      },
      laterEnd: { say: 'Bugün! Evet! Şimdi fazla geç olmadan kapıyı çalıyorum, ha ha!', face: 'happy', end: true, done: true, effect: { note: 'Zaman Gezgini Sedat’a özür dilemeye gitti', icon: '⏳' } },
      laterSad: { say: 'Affetmezse… yine de söylemiş olurum. Söylenmeyen söz, zamanın en ağır yüküdür.', face: 'sad', end: true, done: true },
    },
  },
  {
    id: 'oldEraTraveler',
    name: 'Eski Dönem Yolcusu',
    bio: 'Yüz yıl önceki bir istasyondan kalma bir beyefendi: bavulunda yalnızca babasının mektupları ve iflas belgesi var. Soyluluğunu bozmamak için “miras için” gittiğini söylüyor.',
    mood: 'neutral',
    greetings: ['Hayırlı günler, efendim.', 'Bavulum sağlam, onurum daha sağlam.', 'Şapkam hâlâ yerinde.'],
    refuse: ['Efendim, şimdi müsait değilim.', 'Bu konu kapanmıştır.', '…Buyurun, kapı orada.'],
    nodes: {
      start: {
        say: 'Hayırlı akşamlar, efendim. Buhar ve kömür kokusu, ah, ne zamandır özlemişim bu atmosferi.',
        face: 'neutral',
        options: [
          { text: 'Bavulunuzda ne var, efendim?', to: 'suitcase' },
          { text: 'Şapkanız çok şık.', to: 'hat' },
          { text: 'Bu yer sizin döneminizi hatırlatıyor mu?', to: 'eraLook', if: { biome: 'time' } },
          { text: 'Nereye gidiyorsunuz?', to: 'dest' },
        ],
      },
      suitcase: {
        say: 'Bir mirasın evrakı, efendim. Hiç sormayın, fazlası yok.',
        face: 'neutral',
        options: [
          { text: 'Merak ettim, bir şey mi saklıyorsunuz?', to: 'hide' },
          { text: 'Haklısınız, size sır tutmak yakışır.', to: 'respect', effect: { happy: 0.1 } },
        ],
      },
      hide: {
        say: 'Peki… size söylüyorum: bavulda babamın mektupları ve bir iflas belgesi var. Soyluluk adına gizledim.',
        face: 'sad',
        options: [
          { text: 'İflas utanılacak bir şey değil.', to: 'noShame', effect: { happy: 0.2 } },
          { text: 'Zengin gibi görünmek yorucu olmalı.', to: 'pretend', effect: { happy: -0.1 } },
        ],
      },
      noShame: {
        say: 'Babam da öyle derdi: “Yoksulluk onursuzluk değildir, oğlum.” Ama ben duyamadım.',
        face: 'sad',
        options: [
          { text: 'Mektuplardan birini okuyalım mı?', to: 'letter', effect: { flag: 'letters', resume: 'later' } },
          { text: 'Babanız sizinle gurur duyardı.', to: 'proud', effect: { happy: 0.1, note: 'Eski Dönem Yolcusu babasının mektuplarını taşıyor', icon: '✉️', resume: 'later' } },
        ],
      },
      letter: { say: '“Oğlum, ışığı arama; ışık odaya senden önce girer.” Son mektup… sesim titrer, bağışlayın.', face: 'sad', end: true },
      proud: { say: 'Gurur… tuhaf, bu kelime ağırlığını yitirmişti. Teşekkür ederim, efendim.', face: 'happy', end: true },
      pretend: { say: 'Siz bu konuda ne bilirsiniz? Terbiyesizlik, efendim!', face: 'angry', end: true, effect: { cooldown: 80 } },
      respect: { say: 'Anlayışınıza şükranlarım. Şapkamı çıkarırım size.', face: 'happy', end: true },
      hat: {
        say: 'İpek, siyah, Londra’dan. Bir şapka insanın ikinci yüzüdür, efendim.',
        face: 'happy',
        options: [
          { text: 'Birinci yüzünüz neye benziyor?', to: 'firstFace' },
          { text: 'Bana da bir tane alır mısınız?', to: 'buyHat' },
        ],
      },
      firstFace: { say: 'Yorgun, ama şükür ki gülümsemeyi hatırlıyor. Siz çıkardınız ortaya.', face: 'happy', end: true, effect: { happy: 0.1 } },
      buyHat: { say: 'Siz ciddi olamazsınız… ama neden olmasın? Bir gün, söz.', face: 'surprised', end: true },
      eraLook: {
        say: 'Bak, saatler, kadranlar, bir tür yarım hatıra… Çok benziyor! Ama yüzlerinde elektrik yok.',
        face: 'surprised',
        options: [
          { text: 'Pencereden eski gaz lambalarını görüyor musunuz?', to: 'lamps', if: { windowOpen: true } },
          { text: 'Neyi özlüyorsunuz en çok?', to: 'miss', effect: { happy: 0.1 } },
        ],
      },
      lamps: {
        say: 'Gaz lambaları! Evet! O titreyen turuncu ışık! Babamın kapı önünde yaktığı ışık bu.',
        face: 'happy',
        options: [
          { text: 'Bu ışığı bir daha yakmak ister misiniz?', to: 'relight', effect: { happy: 0.15, prisms: 1, note: 'Eski Dönem Yolcusu gaz lambası ışığında babasını andı', icon: '🏮' } },
          { text: 'Nostalji yorucu şey.', to: 'tiring' },
        ],
      },
      relight: { say: 'Yakmak isterim. Bunu hatırlayan biri oldu, ne güzel. Cebimdeki prizmayı alın, hatırasıyla.', face: 'happy', end: true },
      tiring: { say: 'Yorucu ama tatlı. Her şey yorucu olduğunda değerli olur.', face: 'neutral', end: true },
      miss: { say: 'Babamın sesini. Evde hep ince, usulca konuşurdu. Böyle bir tren sesi hep onunla gelirdi.', face: 'sad', end: true },
      dest: {
        say: 'Memleketime. Ama memleket, efendim, yüz yıl önce bırakıldı. Bakalım hâlâ aynı istasyon duruyor mu.',
        face: 'neutral',
        options: [
          { text: 'İstasyon durmuyorsa yenisini kurarsınız.', to: 'rebuild', effect: { happy: 0.1 } },
          { text: 'Bilet aldınız mı?', to: 'ticket' },
        ],
      },
      rebuild: { say: 'Hah! Kurarım. Beyefendiler yıkıntıdan bile salon çıkarır.', face: 'happy', end: true },
      ticket: { say: 'Bir hatıra bileti. Kontrolör imzalamaz, ama yüreğim geçer.', face: 'neutral', end: true },
      later: {
        say: 'Düşündüm, efendim: mirası bırakıyorum. Mektuplar kalsın, iflas belgesini bir kenara atacağım.',
        face: 'neutral',
        options: [
          { text: 'Evet, yeni bir başlangıç yapın.', to: 'laterEnd', effect: { happy: 0.15 } },
          { text: 'Belgeyi atmayın, ders olsun.', to: 'laterWise', effect: { happy: 0.1 } },
        ],
      },
      laterEnd: { say: 'Yeni bir başlangıç! Şapkamı eğriyorum. İlk durakta bavulu açık taşıyacağım.', face: 'happy', end: true, done: true, effect: { note: 'Eski Dönem Yolcusu iflas belgesini attı', icon: '🎩' } },
      laterWise: { say: 'Ders olarak… evet. Ama mektupların yanında duracak, ışıkla birlikte.', face: 'happy', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ VOLKAN
  {
    id: 'miner',
    name: 'Maden İşçisi',
    bio: 'Yirmi yıldır gece vardiyasında yer altında çalışıyor; bir gündoğumunu hiç görmedi. Kızına “baba, güneşin doğuşu nasıl?” diye cevap veremeyince yola çıktı.',
    mood: 'neutral',
    greetings: ['Baretim yerinde, derdim yerinde.', 'Yer üstü de fena değilmiş.', 'Kolay gelsin, can dostum.'],
    refuse: ['Dinleniyorum.', 'Yorgunum, kardeşim.', 'Başka sefer.'],
    nodes: {
      start: {
        say: 'Hoş geldin kardeşim. Baretimi çıkarmıyorum, alışkanlık; tavandan hep bir şey düşer sanıyorum.',
        face: 'neutral',
        options: [
          { text: 'Elindeki kazma çok eski gibi.', to: 'pick' },
          { text: 'Neden bu kadar yorgunsun?', to: 'tired' },
          { text: 'Bak, lav gölü! Madenci olarak ne düşünüyorsun?', to: 'lavaLook', if: { biome: 'volcano' } },
          { text: 'Maden nasıl bir yer?', to: 'mine' },
        ],
      },
      pick: {
        say: 'Babamdan kaldı. Ucu iki kez değişti, sapı üç. Yine de “aynı kazma” derim.',
        face: 'happy',
        options: [
          { text: 'Gemi gibi, parçalar değişir ama kimlik kalır.', to: 'ship', effect: { happy: 0.1 } },
          { text: 'Yeni bir tane almak daha pratik.', to: 'practical', effect: { happy: -0.1 } },
        ],
      },
      ship: { say: 'Aynen öyle! Babam yaşasa bunu söylediğin için sana çay ısmarlardı.', face: 'happy', end: true },
      practical: { say: 'Pratik… kazmanın hikâyesi yoktur, diye mi düşünüyorsun?', face: 'angry', end: true, effect: { cooldown: 60 } },
      tired: {
        say: 'Gece vardiyası. Yirmi yıl hiç gün görmedim. Kızım “baba, güneşin doğuşu neye benziyor?” diye sordu.',
        face: 'sad',
        options: [
          { text: 'Beraber izleyelim, bu gece uyuma.', to: 'sunrise', effect: { happy: 0.2 } },
          { text: 'Fotoğraflara bak, o da bir şey.', to: 'photo' },
        ],
      },
      sunrise: {
        say: 'Gündoğumu… korkuyorum biraz. Koca gökyüzünün altında küçülürüm diye. Tavansız yaşamayı hiç bilmedim.',
        face: 'scared',
        options: [
          { text: 'Yanındayım, tavan yerine ben olurum.', to: 'together', effect: { happy: 0.15, flag: 'sunrise', resume: 'later' } },
          { text: 'Gökyüzü sandığın kadar büyük değil.', to: 'notBig', effect: { happy: 0.05, note: 'Maden İşçisi güneşin doğuşunu görmekten çekiniyor', icon: '🌅', resume: 'later' } },
        ],
      },
      together: { say: 'Sağ ol kardeşim. Sen yanımdaysan gökyüzü de bir galeri olur belki.', face: 'happy', end: true },
      notBig: { say: 'Öyle mi dersin? Küçük gökyüzü… onu da bir kazmayla yontarız belki, ha ha.', face: 'neutral', end: true },
      photo: {
        say: 'Fotoğrafı olur ama ışığı olmaz. Işığı koklamak lazım. Bir madenci ışığı ancak koklayarak tanır.',
        face: 'neutral',
        options: [
          { text: 'Haklısın, ışığı koklayalım.', to: 'smell', effect: { happy: 0.1 } },
          { text: 'Kokusu mu var ışığın?', to: 'smell2' },
        ],
      },
      smell: { say: 'Ben bir gün koklayacağım. Kızım, ben ve ışık.', face: 'happy', end: true },
      smell2: { say: 'Var tabii: ıslak toprak, ekmek, ilk kahve. Madende bunlar kokmaz.', face: 'sad', end: true },
      lavaLook: {
        say: 'Ha! Bu bir kızıl ışık! Yeraltında lav görmüştüm, ama böylesi tepeden bakınca bambaşka.',
        face: 'surprised',
        options: [
          { text: 'Dene bakalım, bir kor taş topla.', to: 'ember', effect: { happy: 0.1 } },
          { text: 'Lav seni korkutmuyor mu?', to: 'fear' },
        ],
      },
      ember: {
        say: 'Kor taş… Kızıma götürürüm; “baba bu bir güneş parçası” derim. Al, sen de bir tanesini.',
        face: 'happy',
        options: [
          { text: 'Teşekkürler, ışık gibi parlıyor.', to: 'gem', effect: { prisms: 1, note: 'Maden İşçisi bana kor bir taş verdi', icon: '🔥' } },
          { text: 'Sen sakla, kızına lazım.' },
        ],
      },
      gem: { say: 'Güneşten bir parça. Sağ ol kardeşim, bunu duymak için gelmiştim.', face: 'happy', end: true },
      fear: { say: 'Korkutmaz. Kaya da, lav da bana dost. Korkum açıklık yerler.', face: 'neutral', end: true },
      mine: {
        say: 'Karanlık, uzun, sıcak. Yirmi yılda bir kez tavan göçtü; arkadaşım Hasan beni sırtında taşıdı.',
        face: 'sad',
        options: [
          { text: 'Hasan şimdi nerede?', to: 'hasan' },
          { text: 'Güçlü bir dostluk.', to: 'friend', effect: { happy: 0.15 } },
        ],
      },
      hasan: { say: 'Emekli oldu, bahçesine domates ekiyor. Bahçe… ışıklı bir yer. Gidip bir domates yiyeceğim.', face: 'happy', end: true },
      friend: { say: 'Yer altında dost, yer üstünde kardeş olur. Sen de öylesin bak.', face: 'happy', end: true },
      later: {
        say: 'Kardeşim, kızım mektup yazmış: “baba, bu sabah ben de seni bekleyeceğim.” Gündoğumu için hazır mısın dedi.',
        face: 'surprised',
        options: [
          { text: 'Hazırsın. Birlikte izleyin.', to: 'laterEnd', effect: { happy: 0.2 } },
          { text: 'Belki ilk kez korkmamak mümkündür.', to: 'laterWise', effect: { happy: 0.1 } },
        ],
      },
      laterEnd: { say: 'Güneş doğar. Ben orada olacağım, baretim elimde. İlk ışık için başımı açacağım.', face: 'happy', end: true, done: true, effect: { note: 'Maden İşçisi kızıyla gündoğumunu izleyecek', icon: '🌅' } },
      laterWise: { say: 'Korkmamak… hayır, korkarak da gidebilirim. Cesaret zaten buymuş.', face: 'neutral', end: true, done: true },
    },
  },
  {
    id: 'fireGuardian',
    name: 'Ateş Koruyucusu',
    bio: 'Bin yıllık Ocak Tarikatı’nın son nöbetçisi: son közü koruyor ama kor gittikçe sönüyor. Kimse nöbeti devralmadı; yorgun, ama bırakırsa ocak ölür diye korkuyor.',
    mood: 'neutral',
    greetings: ['Nöbet bitmedi, yolcu.', 'Kalkanım kor, kalbim ocak.', 'Ateş seni gözetsin.'],
    refuse: ['Nöbetteyim, uzaklaş.', 'Söze lüzum yok.', 'Soğuk kalbin yoluna.'],
    nodes: {
      start: {
        say: 'Dur, yolcu. Ateş yüzyıllardır bu elde. Hangi niyetle yaklaşıyorsun?',
        face: 'neutral',
        options: [
          { text: 'Sadece merak ettim, sıcak bir ruhsun.', to: 'curious' },
          { text: 'Mızrağın çok parlıyor.', to: 'spear' },
          { text: 'Bu volkan sizin ocağınız mı?', to: 'volcanoLook', if: { biome: 'volcano' } },
          { text: 'Soğuk geliyor, ısınmak istiyorum.', to: 'cold' },
        ],
      },
      curious: {
        say: 'Merak iyidir. Soğuk bir merak olmasın yeter.',
        face: 'neutral',
        options: [
          { text: 'Ateşin nöbetini neden tutuyorsun?', to: 'duty' },
          { text: 'Kalkanındaki amblem ne?', to: 'emblem' },
        ],
      },
      duty: {
        say: 'Son kor benim ocağımın. Söndüğünde ocak da, ben de sönerim. Bin yıl yetti, şimdi yoruluyorum.',
        face: 'sad',
        options: [
          { text: 'Nöbeti bir an bırak, ben tutarım.', to: 'relief', effect: { happy: 0.2 } },
          { text: 'Ateş söner, bu doğanın kuralı.', to: 'rule', effect: { happy: 0.05 } },
        ],
      },
      relief: {
        say: 'Sen… bir nöbet tutar mısın? Peki. Yalnızca bir an. Mızrağı aldım, nöbet senin.',
        face: 'surprised',
        options: [
          { text: 'Yoksa sana bir bardak su getirmemi ister misin?', to: 'water', effect: { happy: 0.1 } },
          { text: 'Dinlen, ben buradayım.', to: 'rest', effect: { happy: 0.15, flag: 'rested', resume: 'later' } },
        ],
      },
      water: { say: 'Su, ateşin eski düşmanı! Ama gerçekten susamışım. Sağ ol, nöbetçi dost.', face: 'happy', end: true, effect: { note: 'Ateş Koruyucusu nöbette ilk kez su içti', icon: '💧', resume: 'later' } },
      rest: { say: 'İlk kez gözlerimi kapadım. Kor hâlâ yanıyor, hissediyorum. Teşekkür ederim.', face: 'sleepy', end: true },
      rule: { say: 'Doğa… doğa da önce yanar, sonra küle döner. Ama kül de ocağın evidir.', face: 'neutral', end: true },
      emblem: {
        say: 'Üç alev: geçmiş, şimdi, gelecek. Biri sönerse ikisi de titrer.',
        face: 'neutral',
        options: [
          { text: 'Sen hangi alevsin?', to: 'which', effect: { happy: 0.1 } },
          { text: 'Süslü bir şey, o kadar.', to: 'plain', effect: { happy: -0.15, cooldown: 90 } },
        ],
      },
      which: { say: 'Şimdi. Çünkü geçmiş benimle yaşlandı, gelecek ise sana ait.', face: 'happy', end: true },
      plain: { say: 'Süs! Nöbetçi, ateşe yemin eder, süse değil. Defol.', face: 'angry', end: true },
      spear: {
        say: 'Bu mızrağın ucu bir közden yapıldı. Kimseyi yaralamaz; yalnızca karanlığı deler.',
        face: 'neutral',
        options: [
          { text: 'Karanlığı delmek güzel bir görev.', to: 'task', effect: { happy: 0.1 } },
          { text: 'Dokunabilir miyim?', to: 'touch' },
        ],
      },
      task: { say: 'Görev, evet. Ama görev bazen yük olur. Sen de yük taşıyorsun, gözlerinden belli.', face: 'neutral', end: true },
      touch: { say: 'Sakın! Ama bir parmak ucu, yalnızca bir parmak ucu, sıcaklığı hisset.', face: 'happy', end: true, effect: { happy: 0.1 } },
      volcanoLook: {
        say: 'Bu dağ bizim eski ocağımızdı. Lavın her kıpırtısı bir akrabadır. Gür yanıyor bugün, sevindim.',
        face: 'surprised',
        options: [
          { text: 'Lav seni de çağırıyor mu?', to: 'call', effect: { happy: 0.1 } },
          { text: 'Buz diyarını da görmüşsündür, ne düşünüyorsun?', to: 'iceTalk', if: { biome: ['volcano', 'ice'] } },
        ],
      },
      call: {
        say: 'Çağırıyor. “Yeter artık, gel, dinlen” diyor. Ama ben henüz kor kaybetmedim… ya sen?',
        face: 'sad',
        options: [
          { text: 'Bir parça közü bana emanet et.', to: 'ember', effect: { prisms: 2, note: 'Ateş Koruyucusu bana son közden bir parça emanet etti', icon: '🔥' } },
          { text: 'Ben kor değil, güven kaybetmedim.', to: 'trust', effect: { happy: 0.1 } },
        ],
      },
      ember: { say: 'Emanet… yüzyıllarda ilk kez birine bunu söyledim. Közün küçük bir kıvılcımı sende, taşı iyi.', face: 'happy', end: true },
      trust: { say: 'Güven… eski bir kor gibi, söner gibi olur ama sönmez. Sağ ol yolcu.', face: 'happy', end: true },
      iceTalk: { say: 'Buz da ateşin kardeşi. İkisi bir ocakta toplanırsa ev olur, düşman olmaz.', face: 'neutral', end: true },
      cold: {
        say: 'Soğuk mu? Gel, el uzat. Ama ateşi besleme; nöbet kuralı: sen ısın, kor bölünmesin.',
        face: 'happy',
        options: [
          { text: 'Sağ ol, bir an yeter.', to: 'warm', effect: { happy: 0.15 } },
          { text: 'Battaniyeyi seninle paylaşırım.', to: 'blanket', if: { flag: 'blanket' }, effect: { happy: 0.2 } },
        ],
      },
      warm: { say: 'İyi. Soğuk bir dünyada bir an sıcaklık, bin yıllık nöbete bedel.', face: 'happy', end: true },
      blanket: { say: 'Battaniye mi? Nöbetçi olarak ilk kez bir şey ödünç alıyorum. Yün kokusu, ev kokusu.', face: 'sleepy', end: true },
      later: {
        say: 'Yolcu, düşündüm. Belki nöbeti devredecek biri çıkar. Ya da ocağı yolculuğa çıkarırım: ateş yerinde durmak zorunda değil.',
        face: 'neutral',
        options: [
          { text: 'Ateşi gezdirmek harika olur.', to: 'laterEnd', effect: { happy: 0.2 } },
          { text: 'Nöbeti bırakmak da cesaret ister.', to: 'laterWise', effect: { happy: 0.15 } },
        ],
      },
      laterEnd: { say: 'O zaman mızrağı omzuma alıyorum, közü küçük bir fenere koyuyorum. Ocak artık yolda yaşar.', face: 'happy', end: true, done: true, effect: { note: 'Ateş Koruyucusu közünü fenere koyup yola çıktı', icon: '🏮' } },
      laterWise: { say: 'Cesaret… evet. Ve bir korun ömrü bin yıl da sürebilir, bir gece de. İkisi de ışıktır.', face: 'happy', end: true, done: true },
    },
  },
  {
    id: 'phoenix',
    name: 'Anka Kuşu',
    bio: 'Beş yüzüncü kez küllerinden doğan Anka; her doğuşta bir önceki yaşamını unutuyor. Bu kez unutmamak için yaşadığı her günü bir tüy olarak saklıyor.',
    mood: 'happy',
    greetings: ['Kanatlarım ısındı, yine sen!', 'Kül de güzel, alev de güzel.', 'Bugün de bir tüy kazandım.'],
    refuse: ['Şimdi yanıyorum, bölme.', 'Küle karışmak üzereyim.', 'Sonra söyleşiriz.'],
    nodes: {
      start: {
        say: 'Ooo, bir tanık! Bu doğuşu gören hiç kimse yoktu daha. Bak, ışıldıyorum!',
        face: 'happy',
        options: [
          { text: 'Tüylerin ateş gibi parlıyor.', to: 'feathers' },
          { text: 'Kaç kez doğdun?', to: 'births' },
          { text: 'Burası senin yurdun, volkan.', to: 'volcanoLook', if: { biome: 'volcano' } },
          { text: 'Yanmak canını acıtmıyor mu?', to: 'pain' },
        ],
      },
      feathers: {
        say: 'Her tüy bir yaşam. En parlağı sonuncusu, en loşu ilki. Hepsini cebimde saklıyorum.',
        face: 'happy',
        options: [
          { text: 'Bana bir tüyün hikâyesini anlat.', to: 'tale', effect: { happy: 0.1 } },
          { text: 'Neden sakladın hepsini?', to: 'whyKeep' },
        ],
      },
      tale: {
        say: 'Üç yüz on ikinci yaşam: bir köy fırınının çatısında yaşadım. Çocuklar bana ekmek attı. Adlarını bile unuttum.',
        face: 'sad',
        options: [
          { text: 'Unutmak üzücü ama sen hâlâ hatırlıyorsun.', to: 'remember', effect: { happy: 0.15 } },
          { text: 'Yalnız ekmek mi yedin yani?', to: 'bread' },
        ],
      },
      remember: {
        say: 'Hatırlıyorum… ekmek kokusunu, bir gülüşü, bir kokuyu. Adı değil, sevgiyi.',
        face: 'happy',
        options: [
          { text: 'Sevgi yetmez mi?', to: 'enough', effect: { happy: 0.1, flag: 'enough', resume: 'later' } },
          { text: 'Bunu deftere yazayım, bir tüy olsun.', to: 'note', effect: { happy: 0.15, note: 'Anka Kuşu, köy fırınındaki çocukları hatırladı', icon: '🪶', resume: 'later' } },
        ],
      },
      enough: { say: 'Yeter! Evet! Sevgi, adların yerine geçer. Bunu bir tüy olarak saklayacağım.', face: 'happy', end: true },
      note: { say: 'Defter… kâğıt… ben bir kuşum, ama sana inandım. Tüy bırakıyorum sayfanın arasına.', face: 'happy', end: true },
      bread: { say: 'Ekmek bir mazeret. Ben o çocukların gülüşünü yemiştim aslında.', face: 'sad', end: true },
      whyKeep: {
        say: 'Çünkü her doğuşta bir şeyi kaybediyorum. Tüyler hafıza gibi: kayıp ama yanımda.',
        face: 'sad',
        options: [
          { text: 'O zaman beni de bir tüy yap.', to: 'tag', effect: { happy: 0.15 } },
          { text: 'Hafızayı tüyle saklamak saçma.', to: 'rude', effect: { happy: -0.15, cooldown: 80 } },
        ],
      },
      tag: { say: 'Seni… tabii! Seninki turuncu olacak, tren rengi. Yolcu adına bir tüy.', face: 'happy', end: true },
      rude: { say: 'Saçma mı? Bir de beş yüz kere yan, sonra konuş!', face: 'angry', end: true },
      births: {
        say: 'Beş yüz. Beş yüzüncü, yani bu. Ama sayıyı bile unutuyorum, kuşlar sevdikleri sayıyı unutur.',
        face: 'happy',
        options: [
          { text: 'Beş yüz bile az, seni her seferinde seviyorum.', to: 'five', effect: { happy: 0.1 } },
          { text: 'Bu kadar çok ölmek yorucu olmalı.', to: 'tiring' },
        ],
      },
      five: { say: 'Sen beni beş yüz kez görmedin ama böyle söylüyorsun… tatlı yalan. Teşekkürler.', face: 'happy', end: true },
      tiring: { say: 'Yorucu değil, kabalık olur. Her doğuş yeni bir gün, ve bazen yeni bir yara.', face: 'neutral', end: true },
      volcanoLook: {
        say: 'Evet! Lav gölü, kor, kül. Bu dağ benim ilk yuvam. Bak, orada yeniden doğuyorum her seferinde.',
        face: 'surprised',
        options: [
          { text: 'Bir doğuşun nasıl bir şey olduğunu anlat.', to: 'rebirth', effect: { happy: 0.1 } },
          { text: 'Pencereden gelen buz rüzgârı seni üşütmez mi?', to: 'iceWind', if: { windowOpen: true } },
        ],
      },
      rebirth: {
        say: 'Önce sessizlik, sonra bir çatırtı, sonra ışık. Doğarken hep aynı soruyu sorarım: “bu kez kimi sevdim?”',
        face: 'happy',
        options: [
          { text: 'Bana bir tüy hediye eder misin?', to: 'gift', effect: { prisms: 2, note: 'Anka Kuşu bana sönmeyen bir tüy verdi', icon: '🪶' } },
          { text: 'Bu kez seni sevdim, böyle de olur mu?', to: 'sweet', effect: { happy: 0.2 } },
        ],
      },
      gift: { say: 'Al, bu tüy sönmez. Küle de karışmaz. Benim hatıramın bir parçası, sana yoldaş.', face: 'happy', end: true },
      sweet: { say: 'Evet… bu kez beni sevdin. Bu doğuş, bütün külleri yeniden ısıttı.', face: 'happy', end: true },
      iceWind: { say: 'Üşütür ama ateşi kıskandırır. Ateş soğukla pazarlık yapar, ben de dinlerim.', face: 'neutral', end: true },
      pain: {
        say: 'Acır. Ama sonra her doğuşta bir yankı kalır: “yanmak, yeniden başlamaktır.”',
        face: 'neutral',
        options: [
          { text: 'O zaman cesaretin için alkış.', to: 'clap', effect: { happy: 0.1 } },
          { text: 'Bu bir tür kaçış mı?', to: 'escape' },
        ],
      },
      clap: { say: 'Alkış! Kanatlarım çıtır çıtır oldu. Bu doğuşun ilk alkışı.', face: 'happy', end: true },
      escape: { say: 'Belki. Ama kaçıp geri dönen, kaçmış sayılmaz.', face: 'sad', end: true },
      later: {
        say: 'Düşündüm: bu doğuşta unutmayacağım. Ama unutursam, tüylerim hatırlatsın. Sen tanık olur musun?',
        face: 'happy',
        options: [
          { text: 'Tanık olurum, ben de hatırlarım.', to: 'laterEnd', effect: { happy: 0.2 } },
          { text: 'Unutmak da bir tür özgürlük.', to: 'laterWise', effect: { happy: 0.1 } },
        ],
      },
      laterEnd: { say: 'O zaman anlaşma tamam. Beş yüz birinci doğuşta ilk tüyüm sana. Hoşça kal, tanığım.', face: 'happy', end: true, done: true, effect: { note: 'Anka Kuşu beni doğuşunun tanığı yaptı', icon: '🪶' } },
      laterWise: { say: 'Özgürlük… ve yük. Ama bir tüy kadar hafif, bir ateş kadar sıcak. İkisini de alırım.', face: 'happy', end: true, done: true },
    },
  },
];
