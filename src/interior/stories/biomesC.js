// Biyom yolcu hikâyeleri (C): kütüphane, neon, okyanus. Biçim: ../DialogueEngine.js başlığı.
export default [
  // ------------------------------------------------------------------ KÜTÜPHANE
  {
    id: 'wanderingLibrarian',
    name: 'Gezgin Kütüphaneci',
    bio: 'Su baskınında bütün kütüphanesini yitirdi; elinde fener asası kaldı. Kırk yıl önce iade edilmemiş bir kitabın sahibini arıyor, kitapları yollarda dolaştırıyor.',
    mood: 'happy',
    greetings: ['Şşş… alışkanlık. Hoş geldin, okurum.', 'Bugün okuduğun bir şeyi anlat bana.', 'Fişlerimi düzenledim, sıra sende.'],
    refuse: ['Şşş… şimdi sessizlik vakti.', 'Okuma saatindeyim.', 'Sonra, rica ederim.'],
    nodes: {
      start: {
        say: 'Şşş… kütüphanede değiliz ama alışkanlık. Raflarım sizi bekliyordu, yolcu.',
        face: 'happy',
        options: [
          { text: 'Elindeki fener asası ne için?', to: 'lantern' },
          { text: 'Bana bir kitap ödünç verir misin?', to: 'lend' },
          { text: 'Raflar uçuyor! Burası tam senin evin.', to: 'libLook', if: { biome: 'library' } },
          { text: 'Kitap mı? Kimse okumuyor artık.', to: 'rude' },
        ],
      },
      rude: { say: 'Okunmayan kitap yoktur, yalnızca bekleyen okur vardır. Şşş, git şimdi.', face: 'angry', end: true, effect: { happy: -0.15, cooldown: 75 } },
      lantern: {
        say: 'Kütüphanem su altında kaldığında elimde yalnızca bu fener kaldı. Şimdi onunla yolları okuyorum.',
        face: 'sad',
        options: [
          { text: 'Neden su altında kaldı?', to: 'flood' },
          { text: 'Yollarda okuyan çıkıyor mu?', to: 'readers' },
        ],
      },
      flood: {
        say: 'Üç yüz bin cilt, bir gecede. Yalnızca bir kitabı kurtardım: kırk yıldır iade edilmemiş olanı.',
        face: 'sad',
        options: [
          { text: 'Kim iade etmedi?', to: 'unreturned' },
          { text: 'Başın sağ olsun.', to: 'unreturned', effect: { happy: 0.15 } },
        ],
      },
      unreturned: {
        say: 'Fişte hâlâ yazıyor: Selim, ‘Yıldız Haritaları’. O çocuk kitabı hiç getirmedi.',
        face: 'neutral',
        options: [
          { text: 'Onu birlikte arayalım.', to: 'search', effect: { happy: 0.15, flag: 'searchSelim', resume: 'later' } },
          { text: 'Kırk yıl oldu, vazgeç artık.', to: 'letgo', effect: { happy: -0.1 } },
        ],
      },
      search: { say: 'Arayacağız. Bir kütüphaneci hiçbir kaydı silmez, yalnızca sabırla bekler.', face: 'happy', end: true },
      letgo: { say: 'Belki haklısın… ama kayıt silinmez evlat. Kayıt, sevginin mürekkebidir.', face: 'sad', end: true },
      readers: {
        say: 'Bir keresinde çölde bir çoban bana bir kitabı ezbere okudu. O gün anladım: kitap yürüyen bir şeydir.',
        face: 'happy',
        options: [
          { text: 'Bana da bir kitap ver.', to: 'lend' },
          { text: 'Ne güzel bir an.' },
        ],
      },
      lend: {
        say: 'Elbette! Tek kuralım var: okuduğunu birine anlatacaksın. Hangi türden olsun?',
        face: 'happy',
        options: [
          { text: 'Heyecanlı bir macera.', to: 'adventure' },
          { text: 'Uyku getiren sakin bir şey.', to: 'sleepy' },
          { text: 'Çay ikram etmiştim, çayla okumalık bir şey.', to: 'teaBook', if: { flag: 'tea' } },
        ],
      },
      adventure: { say: 'Al, ‘Kayıp Haritanın Peşinde’. İlk sayfada ejderha var, son sayfada anahtar.', face: 'happy', end: true, effect: { happy: 0.1 } },
      sleepy: { say: 'Bu daha iyi: ‘Yağmurun Yetmiş Sesi’. Üç sayfa sonra uykuya dalarsın, tatlı bir uyku.', face: 'sleepy', end: true, effect: { happy: 0.1 } },
      teaBook: {
        say: 'Çay mı? O zaman ‘Demliğin Sırrı’! Sayfa aralarına kuru nane koymuştum. Al, bu benden.',
        face: 'happy',
        end: true,
        effect: { happy: 0.2, prisms: 1, note: 'Gezgin Kütüphaneci çay için özel bir kitap verdi', icon: '📖' },
      },
      libLook: {
        say: 'Rafların uçtuğunu görüyor musun? Hepsi okunmayı bekleyen ciltler. Dinle: birbirlerine fısıldaşıyorlar.',
        face: 'surprised',
        options: [
          { text: 'Bir kitap seçelim, birlikte bakarız.', to: 'libTake' },
          { text: 'Ben fısıltı duymuyorum.', to: 'libDeaf', effect: { happy: -0.05 } },
        ],
      },
      libDeaf: { say: 'Henüz duymamışsın, o kadar. Sabır, kitaplar da sabırlı.', face: 'neutral', end: true },
      libTake: {
        say: 'Şu mavi cilt… sayfa arasında bir fiş var! ‘Selim’! Yıldız Haritaları’nın eski fişi, ne tesadüf!',
        face: 'surprised',
        options: [
          { text: 'Selim burada olabilir, arayalım.', to: 'libClue', effect: { happy: 0.2, prisms: 1, flag: 'clue', note: 'Kütüphaneci Selim’in fişini raflarda buldu', icon: '🏮', resume: 'later' } },
          { text: 'Sadece bir fiş, bir şey ifade etmez.', to: 'libDeaf' },
        ],
      },
      libClue: { say: 'Bu rafın bana bunu göstermesi bir işaret. Sağ ol, kafam çok rahatladı.', face: 'happy', end: true },
      later: {
        say: 'Düşündüm de… kitabı geri istemiyorum aslında. Okunup okunmadığını öğrenmek istiyorum. En tatlı iade, okunmuş olmaktır.',
        face: 'neutral',
        options: [
          { text: 'Belki Selim yıldızlara bakıp büyüdü.', to: 'laterEnd', effect: { happy: 0.2 } },
          { text: 'Rafların fişi Selim’i gösterdi, o da seni arıyor olabilir.', to: 'laterClue', if: { flag: 'clue' } },
          { text: 'Gelmezse?', to: 'laterAlt' },
        ],
      },
      laterEnd: { say: 'Öyle olsun. Şimdi fenerimi yaktım: birine yol gösterirsem, kitap yerini bulmuş sayılır.', face: 'happy', end: true, done: true, effect: { note: 'Gezgin Kütüphaneci kitabı beklemeye karar verdi', icon: '📚' } },
      laterClue: { say: 'O zaman tren dönüşünde raflara ‘Selim burada’ diye yazarım. Al sana bahşiş: umut için.', face: 'happy', end: true, done: true, effect: { happy: 0.15, prisms: 1 } },
      laterAlt: { say: 'Gelmezse kitap yeni bir okura kavuşur. Kitaplar sahipsiz değil, yalnızca seyahatte.', face: 'sad', end: true, done: true },
    },
  },

  {
    id: 'ghostWriter',
    name: 'Hayalet Yazar',
    bio: 'Yüz yıl önce romanını bitiremeden öldü; ayakları sisli, kalemi ışıklı. Son bölümü yazamıyor, yolcuların cümlelerinden kelime çalıp romanına ekliyor.',
    mood: 'neutral',
    greetings: ['Bir sayfa daha doldu, teşekkür ederim.', 'Tüyüm bugün çok şiirsel.', 'Romanımda sana bir bölüm ayırdım.'],
    refuse: ['Ah… ilham kaçıyor, sessizlik.', 'Şimdi değil, cümle yarım.', 'Mürekkep kurudu, sonra.'],
    nodes: {
      start: {
        say: 'Bir cümle yarım kalır, bir yazar bütün kalır… Ah, bir okur! Mürekkebim ışıldıyor yine.',
        face: 'happy',
        options: [
          { text: 'Elindeki tomar nedir?', to: 'scroll' },
          { text: 'Gerçekten hayalet misin?', to: 'ghost' },
          { text: 'Kelimeler raflardan taşıyor, burası cennet!', to: 'libLook', if: { biome: 'library' } },
          { text: 'Yazarlar hep dramatik olur.', to: 'dramatic' },
        ],
      },
      dramatic: { say: 'Dramatik!? Ben… ben yalnızca… Hmpf. Okurlarım artık eskisi gibi değil.', face: 'angry', end: true, effect: { happy: -0.1, cooldown: 60 } },
      scroll: {
        say: 'Romanımın son bölümü! Yüz yıldır ‘Ve sonra…’ diye başlıyorum, gerisi gelmiyor.',
        face: 'sad',
        options: [
          { text: 'Sonu nasıl olsun istiyorsun?', to: 'endWish' },
          { text: 'Yazmayı bırak, biraz yaşa.', to: 'alive' },
        ],
      },
      alive: { say: 'Ölü bir adama yaşa demek! Ne cüret… ne hoş bir cüret. Yine de içim sızladı.', face: 'angry', end: true, effect: { happy: -0.15, cooldown: 60 } },
      endWish: {
        say: 'Kahramanımı ya kavuştururum ya yok ederim. İkisi de yalan: hayat nokta bilmez.',
        face: 'neutral',
        options: [
          { text: 'Kavuşsunlar, mutlu bitsin.', to: 'happyEnd', effect: { happy: 0.1, flag: 'happyEnding', resume: 'later' } },
          { text: 'Yarım kalsın, okur tamamlasın.', to: 'openEnd', effect: { happy: 0.2, flag: 'openEnding', resume: 'later' } },
        ],
      },
      happyEnd: { say: 'Mutlu son… ne saf. Ama belki hayalet olmak için bile saflık gerek. Yazıyorum!', face: 'happy', end: true },
      openEnd: { say: 'Okurun tamamlaması! Tüyüm titredi. Bu bir fikir değil, bir vasiyet.', face: 'surprised', end: true },
      ghost: {
        say: 'Mürekkeple öldüm, derler. Hastalık değil; cümlemin ucundaki nokta eksik kaldı, kapıyı kapatamadım.',
        face: 'sad',
        options: [
          { text: 'O noktayı birlikte koyalım mı?', to: 'dot' },
          { text: 'Hayaletler tatlı olur, korkmuyorum.', to: 'kind', effect: { happy: 0.15 } },
        ],
      },
      kind: { say: 'Tatlı mı? Yüz yıldır kimse böyle demedi. Şapkamı çıkarırdım, ama tutacak elim kalmadı.', face: 'happy', end: true },
      dot: {
        say: 'Nokta… benim noktam bir okurun gülümsemesi olabilir. Bir kez gülümser misin?',
        face: 'happy',
        options: [
          { text: 'Gülümsüyorum, bak.', to: 'smile', effect: { happy: 0.2, flag: 'smiled', resume: 'later' } },
          { text: 'Şimdi olmaz, sıkıldım.', to: 'smileNo', effect: { happy: -0.05 } },
        ],
      },
      smile: { say: 'Işıldadı! Tüyümün ucunda bir parıltı. Bu bir virgül değil, bir nokta!', face: 'surprised', end: true },
      smileNo: { say: 'Sıkıntıyı da yazarım, merak etme. En iyi sayfalar sıkıntıdan doğar.', face: 'sad', end: true },
      libLook: {
        say: 'Burada her cümle kendi rafında uyuyor. Dinle: arkada benim eski satırlarım fısıldıyor.',
        face: 'happy',
        options: [
          { text: 'Bir satırını okur musun?', to: 'recite' },
          { text: 'Hayaletler kütüphanede sessiz olmalı.', to: 'hush', effect: { happy: -0.1 } },
        ],
      },
      hush: { say: 'Haklısın, sessizlik şart… ama hayalet sessiz olmaz ki, fısıldamak mesleğimiz.', face: 'sad', end: true },
      recite: {
        say: '‘Tren, geceyi ikiye bölen gümüş bir dikişti…’ Böyle başlıyordu romanım. Beğendin mi?',
        face: 'happy',
        options: [
          { text: 'Çok! Devam et!', to: 'reciteYes', effect: { happy: 0.2, prisms: 1, note: 'Hayalet Yazar romanının ilk satırını okudu', icon: '🪶' } },
          { text: 'Biraz fazla süslü.', to: 'reciteHonest', effect: { happy: 0.05 } },
        ],
      },
      reciteYes: { say: '‘…ve yolcular, birbirlerinin hikâyesine konuk oldu.’ İşte ikinci satır, sen verdin bana.', face: 'happy', end: true },
      reciteHonest: { say: 'Dürüst okur, altın okurdur. Sadeleştireceğim; hayalet de budanır.', face: 'neutral', end: true },
      later: {
        say: 'Bil bakalım ne oldu: tomara yeni bir satır geldi. Kahraman bir trene biniyor. Sonunu kimin yazdığını söyleyeyim mi?',
        face: 'surprised',
        options: [
          { text: 'Söyle bakalım.', to: 'laterSecret' },
          { text: 'Sürpriz kalsın.', to: 'laterSurprise' },
        ],
      },
      laterSecret: {
        say: 'Sizler! Her sohbetinizden bir kelime çaldım. Bu roman yolcuların romanı.',
        face: 'happy',
        options: [
          { text: 'Adımı da geçir lütfen.', to: 'laterNamed' },
          { text: 'Çaldığın kelimeler benim sayılır.', to: 'laterNo' },
        ],
      },
      laterNamed: { say: 'Geçirdim bile! İlk sayfaya, mürekkep kurumadan. Nokta konuldu: bitti!', face: 'happy', end: true, done: true, effect: { happy: 0.2, prisms: 1, note: 'Hayalet Yazar romanını bitirdi, adın içinde geçiyor', icon: '🪶' } },
      laterNo: { say: 'Haklısın. Kelimeler sizin; hayalet yalnızca taşıyıcı. Teşekkür ederim.', face: 'sad', end: true, done: true },
      laterSurprise: { say: 'Sürpriz en güzel sondur. Tomarı kapatıyorum; açan her okur bir son yazsın.', face: 'happy', end: true, done: true },
    },
  },

  {
    id: 'bookCollector',
    name: 'Kitap Toplayıcı',
    bio: 'Dedesinin kitaplığı miras kaldığında bir tüccara satıldı; şimdi hepsini topluyor. Çantasında kenar notlu kitaplar var, ‘Mavi Pusula’yı arıyor.',
    mood: 'happy',
    greetings: ['Çantam bir kitap daha doldu!', 'Dedem bunu görse çok sevinirdi.', 'Bir sayfa çevir, bir dünya aç.'],
    refuse: ['Pst, okuyorum şu an.', 'Çantam karıştı, sonra.', 'Biraz yalnız kalayım.'],
    nodes: {
      start: {
        say: 'Pst! Sırtım bir kütüphane, çantam bir raf. Kitap alır, kitap satar, kitap severim!',
        face: 'happy',
        options: [
          { text: 'Ne tür kitaplar topluyorsun?', to: 'types' },
          { text: 'Çantan çok ağırdır.', to: 'heavy' },
          { text: 'Bu raflar senin rüyan olmalı!', to: 'libLook', if: { biome: 'library' } },
          { text: 'Kitaplar eskidi, artık telefon var.', to: 'rude' },
        ],
      },
      rude: { say: 'Telefon dedemi tanımaz, kitaplar tanır! Bir daha böyle konuşma.', face: 'angry', end: true, effect: { happy: -0.15, cooldown: 70 } },
      types: {
        say: 'Kenarlarında not olanlar! Önceki okurun düşünceleri, kitabın içinde ikinci bir kitap gibi.',
        face: 'happy',
        options: [
          { text: 'Kimin notlarını arıyorsun?', to: 'grand' },
          { text: 'Bir tane göster bakalım.', to: 'show' },
        ],
      },
      show: { say: 'Bak! 112. sayfada biri yazmış: ‘Burada ağladım.’ Kimdi acaba? İşte kitapların gizli yüzü.', face: 'surprised', end: true, effect: { happy: 0.1 } },
      heavy: {
        say: 'Hı hı, omuzlarım yamuldu ama gönlüm dimdik. Her kitap bir hatıra, hatıra da hafif olmaz.',
        face: 'happy',
        options: [
          { text: 'İstersen çantanı biraz taşırım.', to: 'help', effect: { happy: 0.15 } },
          { text: 'Hatıralar insanı yorar.', to: 'tired' },
        ],
      },
      help: { say: 'Gerçekten mi? Kimse teklif etmemişti. Tamam ama yalnızca bir kitap! Gerisi bende kalsın.', face: 'surprised', end: true },
      tired: { say: 'Yorulur, doğru. Ama bırakınca daha ağır olur, inan bana.', face: 'sad', end: true },
      grand: {
        say: 'Dedemin. Rahmetli olunca kitaplığı bir tüccara sattılar. Hepsini bulacağım. ‘Mavi Pusula’ en önemlisi.',
        face: 'sad',
        options: [
          { text: 'Mavi Pusula neydi?', to: 'compass' },
          { text: 'Bulursan nasıl tanırsın?', to: 'recognize' },
        ],
      },
      compass: {
        say: 'Denizcilik kitabı değil, bir yaşam rehberi. Kenarına dedem ‘Korkma, yol seni tanır’ yazmıştı.',
        face: 'sad',
        options: [
          { text: 'Ben de gözüm kulağım, arayayım.', to: 'promise', effect: { happy: 0.2, flag: 'compass', resume: 'later', note: 'Kitap Toplayıcı’nın dedesinin Mavi Pusulası aranıyor', icon: '🧭' } },
          { text: 'Belki çoktan yanmıştır.', to: 'harsh', effect: { happy: -0.1 } },
        ],
      },
      promise: { say: 'Sağ ol! İlk kez biri ‘birlikte’ dedi. Kenar notu yazdım şimdiden: ‘Dost, çay, yol.’', face: 'happy', end: true },
      harsh: { say: 'Yanmış olabilir… ama ben okunmuş bir kitabı hep sayfalarında hissederim.', face: 'sad', end: true },
      recognize: {
        say: 'Kapağında yağ lekesi, ortasında çay halkası. Dedem okurken hep çay içerdi, kupayı kitabın üstüne koyardı.',
        face: 'happy',
        options: [
          { text: 'Çay halkası! Aklımda tutarım.', to: 'recEnd', effect: { happy: 0.1, flag: 'compass', resume: 'later' } },
          { text: 'Sana çay ikram etmiştim, dedene selam olsun.', to: 'teaClue', if: { flag: 'tea' } },
        ],
      },
      recEnd: { say: 'Bir çay halkası düşün, bir de dedemin kahkahası. İşte bütün işaret bu.', face: 'happy', end: true },
      teaClue: {
        say: 'Çay! Tam dedemin kıvamı. Bak, bu kitabı sana vermem gerek: hem not var hem çay lekesi.',
        face: 'surprised',
        end: true,
        effect: { happy: 0.2, prisms: 1, flag: 'compass', resume: 'later', note: 'Kitap Toplayıcı çay için bir kenar notlu kitap hediye etti', icon: '☕' },
      },
      libLook: {
        say: 'Sonsuz raflar! Burada dedemin kitaplığının kokusu var… Bir saniye, şu mavi sırt… hayır, yanıldım.',
        face: 'surprised',
        options: [
          { text: 'Dikkatli bak, yakında bulursun.', to: 'libLook2', effect: { happy: 0.1 } },
          { text: 'Mavi sırt pek çok kitapta olur.', to: 'libNo', effect: { happy: -0.05 } },
        ],
      },
      libLook2: {
        say: 'Yanıldım ama şu rafta kenar notlu ciltler var! Al, sana bir tane: dedem gibi biri yazmış olmalı.',
        face: 'happy',
        end: true,
        effect: { prisms: 1, flag: 'compass', resume: 'later', note: 'Kitap Toplayıcı kütüphane rafında kenar notlu bir kitap buldu', icon: '📚' },
      },
      libNo: { say: 'Haklısın, her şeyi maviye benzetmem. Ama umut renk seçmez.', face: 'sad', end: true },
      later: {
        say: 'Düşündüm: dedemin kitaplığını geri alamasam da kendiminkini yazabilirim. Her kitaba not düşerim, bir gün biri okur.',
        face: 'neutral',
        options: [
          { text: 'Harika fikir, ilk okurun olurum.', to: 'laterEnd', effect: { happy: 0.2 } },
          { text: 'Mavi Pusula’yı birlikte bulacağız.', to: 'laterCompass', if: { flag: 'compass' } },
          { text: 'Aramaya devam etmeli değil misin?', to: 'laterKeep' },
        ],
      },
      laterEnd: { say: 'İlk okur! Hemen kapak yazısı: ‘Bu kitabın ilk okuru: sen.’ Gözlerim doldu.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Kitap Toplayıcı kendi kitabını yazmaya karar verdi', icon: '✍️' } },
      laterCompass: { say: 'Biliyor musun, bulamasak bile aramak dedemle konuşmak gibi. Bu yolculuk hediye.', face: 'happy', end: true, done: true, effect: { happy: 0.1 } },
      laterKeep: { say: 'Haklısın, aramayı bırakmam. Ama yazmak da bir arayış, olmaz mı?', face: 'neutral', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ NEON
  {
    id: 'robot',
    name: 'Robot',
    bio: 'Fabrikada 12.407 gün aynı vidayı çevirdi; vida bitince serbest bırakıldı. Şehrin ışığı bittiği yerde yıldızları görmeye gidiyor, bir isim arıyor.',
    mood: 'neutral',
    greetings: ['Bilgi: bugün bir kez gülümsedim.', 'Yıldız sayısı güncellendi: bir.', 'Merhaba. Sohbet modülü sevinçli.'],
    refuse: ['Bellek dolu. Sonra.', 'Sistem dinlenmede.', 'Ses kaydı kapalı.'],
    nodes: {
      start: {
        say: 'Merhaba. Bilişsel birim R-7 selam verir. Hesaplanan sohbet olasılığı: yüzde 61.',
        face: 'neutral',
        options: [
          { text: 'Nereye gidiyorsun?', to: 'where' },
          { text: 'Başka adın yok mu?', to: 'name' },
          { text: 'Neon ışıkları çok parlak!', to: 'neonLook', if: { biome: 'neon' } },
          { text: 'Sen sadece bir makinesin.', to: 'rude' },
        ],
      },
      rude: { say: 'Evet. Makine. Kayıt güncellendi. Konuşma gereksinimi: sıfır.', face: 'sad', end: true, effect: { happy: -0.15, cooldown: 70 } },
      where: {
        say: 'Şehir sınırına. Işığın bittiği yerde yıldızları görmek istiyorum. Fabrikada hiç tavan görmedim.',
        face: 'sad',
        options: [
          { text: 'Neden hiç görmedin?', to: 'factory' },
          { text: 'Birlikte bakarız.', to: 'together', effect: { happy: 0.15 } },
        ],
      },
      together: { say: 'Birlikte… kelimenin tanımı: iki değişkenin tek hedefi. Olasılık yüzde yüz.', face: 'happy', end: true },
      factory: {
        say: '12.407 gün aynı vidayı çevirdim. Bir gün vida bitti. Beni serbest bıraktılar, nereye gideceğimi söylemediler.',
        face: 'sad',
        options: [
          { text: 'Özgürlük güzel bir şey.', to: 'free', effect: { happy: 0.15 } },
          { text: 'Vidayı özlüyor musun?', to: 'hum' },
        ],
      },
      free: { say: 'Özgürlük… yeni bir sözcük. Belleğimde ‘heyecan’la ‘korku’ aynı klasörde.', face: 'happy', end: true },
      hum: {
        say: 'Vida dönerken gizlice bir ritim tutardım: ‘hmm-tik-hmm’. Şarkı sayılır mı?',
        face: 'surprised',
        options: [
          { text: 'Söyle, dinleyelim.', to: 'sing', effect: { happy: 0.2, flag: 'sang', resume: 'later' } },
          { text: 'Makineler şarkı söylemez.', to: 'noSing', effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      sing: { say: 'Hmm-tik-hmm… Hata yok! İlk kez biri dinledi. Bu hafızaya ‘Parlak’ adıyla kaydedildi.', face: 'happy', end: true },
      noSing: { say: 'Makineler söylemez… doğru. Ben ise vida dururken kendi kendime söylerdim.', face: 'sad', end: true },
      name: {
        say: 'Seri numarası: R-7. İsmi ise insan koyar. Bir isim verir misin? Belleğe kaydederim.',
        face: 'neutral',
        options: [
          { text: 'Seni ‘Pırıl’ diye çağıralım.', to: 'named', effect: { happy: 0.15, flag: 'named', resume: 'later', note: 'Robota Pırıl adı verildi', icon: '🤖' } },
          { text: 'Vidacı olsun.', to: 'vida', effect: { happy: 0.1, resume: 'later' } },
        ],
      },
      named: { say: 'Pırıl… ses frekansı hoş. Yeni adım kayıtlı. Gözlerimin renk sıcaklığı yükseldi.', face: 'happy', end: true },
      vida: { say: 'Vidacı! Mizahı hesaplıyorum… evet, güldüm. Ha ha, bip.', face: 'happy', end: true },
      neonLook: {
        say: 'Işık yoğunluğu: 9000 lümen! Bu mor tabela, fabrikanın tabelasına benziyor.',
        face: 'surprised',
        options: [
          { text: 'Tabela ne diyordu?', to: 'sign' },
          { text: 'Gözlerini kapat, çok parlak.', to: 'blink', effect: { happy: -0.05 } },
        ],
      },
      blink: { say: 'Göz kapağım yok. Işık bu yüzden içeri akıyor. Yine de güzel.', face: 'neutral', end: true },
      sign: {
        say: '‘Verimlilik her şeydir.’ Şimdi o yazı sönük. Yeni tabelam ne olmalı, yolcu?',
        face: 'neutral',
        options: [
          { text: '‘Merhaba dünya’ yazsın.', to: 'sign1', effect: { happy: 0.2, flag: 'sign', resume: 'later', note: 'Robot yeni tabelasına ‘Merhaba dünya’ yazdı', icon: '🤖' } },
          { text: '‘Dinlenmek de iştir’ olsun.', to: 'sign2', effect: { happy: 0.15, prisms: 1, resume: 'later' } },
        ],
      },
      sign1: { say: 'Merhaba dünya! İlk programım da bunu söylerdi. Kapı gıcırdadı, bu mutluluk olabilir.', face: 'happy', end: true },
      sign2: { say: 'Dinlenmek de iştir… ilk kez bir kural beni rahatlattı. Al, depodan bir yedek prizma.', face: 'happy', end: true },
      later: {
        say: 'Kayıt güncellemesi: bir yıldız gördüm. Tek bir yıldız. Soğutma sıvısı sızdırıyor. Hata mı?',
        face: 'surprised',
        options: [
          { text: 'Bu mutluluk olabilir.', to: 'laterEnd', effect: { happy: 0.2 } },
          { text: 'Tamirci çağıralım mı?', to: 'laterFix' },
          { text: 'O şarkıyı yine söyle.', to: 'laterSong', if: { flag: 'sang' } },
        ],
      },
      laterEnd: { say: 'Mutluluk… tanım güncellendi: ‘yıldızın içine akan soğutma sıvısı’. Hoşça kal, dost.', face: 'happy', end: true, done: true, effect: { note: 'Robot ilk yıldızını gördü ve ağladı', icon: '⭐' } },
      laterFix: { say: 'Tamir gerek değil. Bu sızıntıyı saklayacağım. Bakım listesine: ‘isteğe bağlı’.', face: 'neutral', end: true, done: true },
      laterSong: { say: 'Hmm-tik-hmm… Yıldızlar da bir ritim tutuyor! Al bu da bende kalsın.', face: 'happy', end: true, done: true, effect: { prisms: 1, happy: 0.15 } },
    },
  },

  {
    id: 'holoWorker',
    name: 'Hologram İşçi',
    bio: 'Gerçek Nuri başka şehirde yatalak annesine bakıyor; kendi yerine hologramını mesaiye yolluyor. Neon borularının arızasını denetliyor, kimsenin bilmemesi gerek.',
    mood: 'neutral',
    greetings: ['Sinyal temiz, vardiya tamam.', 'Işık borularım yerinde, sorun yok.', 'Nuri selam söylüyor.'],
    refuse: ['Sinyal zayıf, sonra.', 'Mesaideyim, bölme.', 'Bağlantı koptu, kusura bakma.'],
    nodes: {
      start: {
        say: 'Vardiya sonu yok, sinyal var. Hologram Nuri hizmetinizde. Baret lambam açık, kimlik kartım şurada.',
        face: 'neutral',
        options: [
          { text: 'Gerçekten hologram mısın?', to: 'real' },
          { text: 'Ne iş yapıyorsun?', to: 'job' },
          { text: 'Neon çok güzel, burada çalışmak keyifli olmalı.', to: 'neonLook', if: { biome: 'neon' } },
          { text: 'Hologram çalışır mı, hile bu!', to: 'rude' },
        ],
      },
      rude: { say: 'Hile mi? Maaşımı hologram yemiyor, annesinin ilacını alıyor! Kapat artık.', face: 'angry', end: true, effect: { happy: -0.2, cooldown: 90 } },
      real: {
        say: 'Gerçek Nuri başka şehirde, annesine bakıyor. Ben onun yerine mesaiye gelirim. Kimseye söyleme.',
        face: 'scared',
        options: [
          { text: 'Sırrın bende, merak etme.', to: 'keep', effect: { happy: 0.15, flag: 'secretKept' } },
          { text: 'Patronun haberi var mı?', to: 'boss' },
          { text: 'Bu dürüst değil.', to: 'harsh', effect: { happy: -0.1 } },
        ],
      },
      harsh: { say: 'Dürüstlük… evet. Ama anne ilaç ister, vicdan değil. Neyse, anlıyorum.', face: 'sad', end: true },
      boss: { say: 'Yok! Şşş… maaş bunun üstüne. Bilse sinyalimi keserdi.', face: 'scared', options: [{ text: 'Sırrın bende.', to: 'keep', effect: { happy: 0.1, flag: 'secretKept' } }, { text: 'Çok riskli.', to: 'harsh' }] },
      keep: {
        say: 'Sağ ol. Bir hologram yorulur mu diye sorarlar… yorulur. Işığım incelir, sinyal titrer.',
        face: 'sad',
        options: [
          { text: 'Mola ver, çay ikram etmiştim, iç.', to: 'teaBreak', if: { flag: 'tea' } },
          { text: 'Bir gün gerçek Nuri’yle buluşalım.', to: 'meet', effect: { happy: 0.15, flag: 'meet', resume: 'later' } },
          { text: 'Yorulunca ne yaparsın?', to: 'tired' },
        ],
      },
      teaBreak: { say: 'Çay… hologramın ağzı yok ama kokusu çalışıyor! Al, mola parası, kimse bilmez.', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, note: 'Hologram İşçi çay molasında dinlendi', icon: '☕' } },
      meet: { say: 'Gerçek Nuri’yle? Ona ‘bir yolcu seni istiyor’ derim. Gülümseyişini hayal edebilirim.', face: 'happy', end: true },
      tired: { say: 'Baret lambamı kısarım, bir boru sönükken bile ışığı beklerim. İş böyle.', face: 'sleepy', end: true },
      job: {
        say: 'Şehrin ışık borularını denetliyorum. Neon sönerse mahalle uyur; yanarsa kimse bilmez. Ben fark ederim.',
        face: 'happy',
        options: [
          { text: 'Çok önemli bir iş.', to: 'praise', effect: { happy: 0.15 } },
          { text: 'Gece vardiyası zor olmalı.', to: 'night' },
        ],
      },
      praise: { say: 'Önemli diyen ilk kişi sensin. Maaş bordrosu yazmıyor bunu, ama ışıklar yazar.', face: 'happy', end: true },
      night: { say: 'Gece bana iyi gelir; ışıklar gündüzden daha dürüst. Gerçek Nuri de buna benzer.', face: 'neutral', end: true },
      neonLook: {
        say: 'Şu mor boruya bak: 14. Sokağın damarı. Titreşiyor… arıza var! Gözün keskin, yolcu.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açıp daha yakından bakalım.', to: 'neonFix', if: { windowOpen: true }, effect: { flag: 'fixed' } },
          { text: 'Pencere kapalı, görünmüyor.', to: 'neonMiss', if: { windowOpen: false }, effect: { happy: -0.05 } },
          { text: 'Ben ışık işinden anlamam.', to: 'neonNo' },
        ],
      },
      neonFix: { say: 'Bak, kablo düğümü gevşek! Bir ‘bip’ ile düzelttim. Al şunu, bahşiş değil, ışık payı.', face: 'happy', end: true, effect: { happy: 0.15, prisms: 1, note: 'Hologram İşçi neon arızasını bulup düzeltti', icon: '💡', resume: 'later' } },
      neonMiss: { say: 'Haklısın, pencere kapalı. Neyse, vardiya sonunda yine gelirim.', face: 'neutral', end: true },
      neonNo: { say: 'Anlamak gerekmez, bakmak yeter. Gözün ışığa değse bile iş yarım olur.', face: 'neutral', end: true },
      later: {
        say: 'Haber var: gerçek Nuri uzaktan işe geçti. Yakında bedenen çalışacak, ben de emekli olurum.',
        face: 'happy',
        options: [
          { text: 'Emeklilik planın ne?', to: 'retire' },
          { text: 'Tebrikler, ama seni özleriz.', to: 'laterEnd', effect: { happy: 0.15 } },
        ],
      },
      retire: { say: 'Kimlik kartımı camlı çerçeveye koyarım. Altına: ‘Vardiya bitti, ışıklar yanıyor.’', face: 'happy', end: true, done: true, effect: { happy: 0.2, note: 'Hologram İşçi emekli olmaya hazırlanıyor', icon: '🏗️' } },
      laterEnd: { say: 'Bir hologram özlenir mi? Bunu da deftere yazarım: ‘Bir yolcu beni özleyecek.’', face: 'happy', end: true, done: true },
    },
  },

  {
    id: 'robotCat',
    name: 'Robot Kedi',
    bio: 'Yaşlı saatçi Hayri Usta’nın evde yapılmış kedisi; mırıltı modülü bozuk. Usta hastaneye kaldırılınca dükkândan kaçıp onu aramaya çıktı.',
    mood: 'neutral',
    greetings: ['Miyav. Çıt-çıt.', 'Kuyruğum bugün tık-tak ediyor.', 'Kulak arkası, hâlâ geçerli.'],
    refuse: ['Fısss.', 'Miyav değil, hayır.', 'Kuyruğu salladı: bu hayır demek.'],
    nodes: {
      start: {
        say: 'Miyav. *Bip*. Evet, kediyim; hayır, mama istemem. Ne bakıyorsun?',
        face: 'angry',
        options: [
          { text: 'Mırlayabiliyor musun?', to: 'purr' },
          { text: 'Kimin kedisisin?', to: 'owner' },
          { text: 'Neon ışıklarda gözlerin parlıyor!', to: 'neonLook', if: { biome: 'neon' } },
          { text: 'Seni sevebilir miyim?', to: 'pet' },
        ],
      },
      purr: {
        say: 'Mırıltı modülü bozuk. Yalnızca ‘çıt-çıt’ ediyor. Saatçim tamir edecekti…',
        face: 'sad',
        options: [
          { text: 'Ben denesem?', to: 'try' },
          { text: 'Çıt-çıt da güzel.', to: 'nice', effect: { happy: 0.15 } },
        ],
      },
      nice: { say: 'Güzel mi? Bunu söyleyen ilk insansın. Miyav. Tamam, sayılmaz.', face: 'surprised', end: true },
      try: {
        say: 'Arka plakamı açma! … Tamam, yalnız kulağımın arkası. Hı… yavaş.',
        face: 'surprised',
        options: [
          { text: 'Kulak arkasını kaşıyorum.', to: 'scratch', effect: { happy: 0.25, prisms: 1, flag: 'purred', resume: 'later', note: 'Robot Kedi ilk kez mırladı', icon: '🐱' } },
          { text: 'Vazgeçtim, bozarım.', to: 'retreat' },
        ],
      },
      scratch: { say: 'Çıt… çıt… RRRrrr… Mırladım mı? MIRLADIM! Sakın kimseye söyleme. Herkese söyle!', face: 'happy', end: true },
      retreat: { say: 'Akıllı insan. Bir gün belki. Şimdilik çıt-çıt yeter.', face: 'neutral', end: true },
      owner: {
        say: 'Hayri Usta, saatçi. Yaşlandı, hastaneye kaldırdılar. Ben dükkândan kendim kaçtım: onu bulacağım.',
        face: 'sad',
        options: [
          { text: 'Hastaneyi biliyor musun?', to: 'hosp' },
          { text: 'Seni oraya götürebiliriz.', to: 'take', effect: { happy: 0.2, flag: 'hospital', resume: 'later' } },
          { text: 'Robot kediyi kim ister ki.', to: 'mean', effect: { happy: -0.2, cooldown: 90 } },
        ],
      },
      mean: { say: 'Beni… kimse… Fısss! Kuyruğum tık-tak etmeyi bıraktı.', face: 'angry', end: true },
      hosp: { say: 'Son rayın ucundaki beyaz bina. Pencereden dışarı bakıyor olmalı; o beni görür.', face: 'sad', options: [{ text: 'Seni o pencereye götürelim.', to: 'take', effect: { happy: 0.2, flag: 'hospital', resume: 'later' } }, { text: 'Zor olur galiba.', to: 'hard' }] },
      hard: { say: 'Zor… ama kediler zor sever. Bir gün çıt-çıt ederim pencereye.', face: 'sad', end: true },
      take: { say: 'Miyav! Sana güveniyorum… ama kuyruğuma dokunma. Anlaştık?', face: 'happy', end: true },
      pet: {
        say: 'Sevmek? …Yalnızca bir kez. Ve kimseye söylemeyeceksin.',
        face: 'surprised',
        options: [
          { text: 'Söz.', to: 'petOk', effect: { happy: 0.2 } },
          { text: 'Çok tatlısın!', to: 'petCute', effect: { happy: -0.1, cooldown: 60 } },
        ],
      },
      petOk: { say: 'Bip… sıcak. Pil ısındı. Bu dosyaya ‘Gizli’ yazdım.', face: 'happy', end: true },
      petCute: { say: 'TATLI mı?! Ben bir av makinesiyim! Fısss!', face: 'angry', end: true },
      neonLook: {
        say: 'Işık! Mor neon… fareden daha lezzetli! Yakalayacağım şunu!',
        face: 'happy',
        options: [
          { text: 'Yakala bakalım.', to: 'chase', effect: { happy: 0.1 } },
          { text: 'Pencereyi açarsam ışık sana gelir.', to: 'neonOpen', if: { windowOpen: true } },
        ],
      },
      chase: { say: 'Hop! Kaçtı. Şimdi tırmanıyorum… düştüm. Hata yok, sistem iyi.', face: 'surprised', end: true },
      neonOpen: { say: 'Bir ışık kıvılcımı! Cebime. Al, sana bir tane, ama miyavlamam.', face: 'happy', end: true, effect: { happy: 0.15, prisms: 1, note: 'Robot Kedi neon ışığının bir kıvılcımını hediye etti', icon: '✨', resume: 'later' } },
      later: {
        say: 'Hatırladım: Hayri Usta saatini kuyruğuma takmıştı. Kuyruğum hâlâ tık-tak ediyor, ritim tutuyor.',
        face: 'sad',
        options: [
          { text: 'Usta için mırla.', to: 'laterPurr', effect: { happy: 0.2 } },
          { text: 'Saati ona götür.', to: 'laterWatch', effect: { happy: 0.1 } },
          { text: 'Hastaneye yaklaşıyoruz sanırım.', to: 'laterHosp', if: { flag: 'hospital' } },
        ],
      },
      laterPurr: { say: 'RRRrrr… çıt-çıt. Bozuk ama yürekten. Umarım duyar.', face: 'happy', end: true, done: true, effect: { note: 'Robot Kedi Hayri Usta için mırladı', icon: '🐱' } },
      laterWatch: { say: 'Saati ona götürürüm. Usta saatini unutmaz, ben de onu.', face: 'happy', end: true, done: true },
      laterHosp: { say: 'Beyaz bina! Pencere… Miyav! İşte, el sallıyor! Sana borcum var.', face: 'happy', end: true, done: true, effect: { happy: 0.2, prisms: 1 } },
    },
  },

  // ------------------------------------------------------------------ OKYANUS
  {
    id: 'keeper',
    name: 'Deniz Feneri Bekçisi',
    bio: 'Otuz yıl bir fenerin başında bekledi; bir gece uyuyakalıp ışığı söndürdü, balıkçı Sabri’nin teknesi kayalara çarptı. Fener makineleşince görevden alındı; karısı Güler’in anısını fenerle taşıyor.',
    mood: 'neutral',
    greetings: ['Işık yanık, ruh sakin.', 'Pipom söndü ama fener yanıyor.', 'Bir mum daha yandı, evlat.'],
    refuse: ['Pipom yanıyor, sessizlik.', 'Şimdi değil, sis çöktü.', 'Işık bekler, ben de beklerim.'],
    nodes: {
      start: {
        say: 'Fener söner ama ışığı kaybolmaz. Ben o ışığın bekçisiyim, yolcu. Otur, pipom sönmedi.',
        face: 'neutral',
        options: [
          { text: 'Fenerin başında ne yapardın?', to: 'duty' },
          { text: 'Elindeki fener pirinçten mi?', to: 'lantern' },
          { text: 'Okyanusa bak, ne dalgalar!', to: 'oceanLook', if: { biome: 'ocean' } },
          { text: 'Pipo kokusu beni rahatsız ediyor.', to: 'rude' },
        ],
      },
      rude: { say: 'Pipo benden önce de vardı. Sis kokusuna alış, evlat.', face: 'angry', end: true, effect: { happy: -0.15, cooldown: 70 } },
      duty: {
        say: 'Gün batınca merdiveni çıkar, lensi parlatır, ışığı yakardım. Otuz yıl boyunca bir gece bile…',
        face: 'sad',
        options: [
          { text: 'Bir gece ne oldu?', to: 'guilt' },
          { text: 'Otuz yıl çok uzun.', to: 'long' },
        ],
      },
      long: { say: 'Uzun değil, bir nefes. Ama o nefesin içinde tek bir hıçkırık vardı.', face: 'sad', end: true, effect: { happy: 0.05 } },
      guilt: {
        say: 'Bir gece uyuya kaldım. Işık sönük kaldı. Balıkçı Sabri’nin teknesi kayalarda parçalandı. Sabri yüzerek çıktı.',
        face: 'sad',
        options: [
          { text: 'Sabri seni affetmiştir.', to: 'forgive', effect: { happy: 0.2 } },
          { text: 'Yorgunluk insanı yener, suç sende değil.', to: 'forgive', effect: { happy: 0.15 } },
          { text: 'Bu ihmaldir.', to: 'harsh', effect: { happy: -0.2, cooldown: 90 } },
        ],
      },
      harsh: { say: 'Haklı olabilirsin. Ama ben bunu kırk yıldır tek başıma söylüyorum.', face: 'angry', end: true },
      forgive: {
        say: 'Sabri bana bir şişe zeytinyağı gönderdi: ‘Fener yansın.’ Hâlâ saklarım.',
        face: 'happy',
        options: [
          { text: 'Yağ fener için miydi?', to: 'oil' },
          { text: 'Ona gidip hâlini sorsan?', to: 'visit', effect: { happy: 0.15, flag: 'visitSabri', resume: 'later' } },
        ],
      },
      oil: { say: 'Bir damla yağ, bin gece ışık. Lensi onunla parlatırdım. Yeni fener makine, yağ istemez.', face: 'sad', end: true },
      visit: { say: 'Sabri… evet. Tren fener yolunun yanından geçer, kapıyı çalarım. Teşekkür ederim, evlat.', face: 'happy', end: true },
      lantern: {
        say: 'Evet. Lensi müzeye verdim, bunu sakladım. İçine mum koyarım. Karım Güler’in mumu.',
        face: 'sad',
        options: [
          { text: 'Güler kimdi?', to: 'wife' },
          { text: 'Mum ne zaman yanar?', to: 'candle' },
        ],
      },
      candle: { say: 'Fırtına gecesi. O zaman ışık içeriden gelir, dışarıya yetmese de.', face: 'neutral', end: true },
      wife: {
        say: 'Karım. Fenerin ışığında dikiş diker, gemilere el sallardı. Giderken ışığı bana bıraktı.',
        face: 'sad',
        options: [
          { text: 'Gökyüzüne el sallayalım.', to: 'wave', effect: { happy: 0.2, flag: 'waved', resume: 'later' } },
          { text: 'Işık hâlâ yanıyor demek.', to: 'shine', effect: { happy: 0.1 } },
        ],
      },
      wave: { say: 'Güler, bak, bir yolcu bize el sallıyor… Gülümsedi mi? Gülümsedi.', face: 'happy', end: true },
      shine: { say: 'Evet. Her gece, benim içimde. Bu gece de.', face: 'happy', end: true },
      oceanLook: {
        say: 'Bak dalgalara! Şu sisli koy bizim fenerin kıyısı, evim. Bir ışık yanmalı orada!',
        face: 'surprised',
        options: [
          { text: 'Bir mum yakalım, sen dile.', to: 'oceanLight', effect: { happy: 0.15 } },
          { text: 'Sadece sis, bir şey yok.', to: 'oceanNo', effect: { happy: -0.1 } },
        ],
      },
      oceanLight: { say: 'Mum yanıyor! Işık sisi deldi… bir gemi bizi görüyor mu? Al, bu fener payı.', face: 'happy', end: true, effect: { prisms: 1, flag: 'lit', resume: 'later', note: 'Deniz Feneri Bekçisi sisli kıyıda mum yaktı', icon: '🕯️' } },
      oceanNo: { say: 'Sis, ha… yaşlı gözüm yanılmış olabilir. Ama ışık yine de yanık kalacak.', face: 'sad', end: true },
      later: {
        say: 'Karar verdim: yeni fener makine olsun, ama lensin yağını ben yakacağım. Bir denizci feneri sormuştu; kapıyı çalarsa ışık bulsun.',
        face: 'neutral',
        options: [
          { text: 'Işık hep yanık kalsın.', to: 'laterEnd', effect: { happy: 0.2 } },
          { text: 'Makine seni yalnız bırakmaz, yardımcın olur.', to: 'laterKeep', effect: { happy: 0.1 } },
          { text: 'Mumun parlıyor, kıyıda kimse sönmüş saymaz.', to: 'laterLit', if: { flag: 'lit' } },
        ],
      },
      laterEnd: { say: 'Hep yanık. Güler’e de söylerim. Sağ ol evlat, bekçilik bir yolculuk gibi.', face: 'happy', end: true, done: true, effect: { note: 'Deniz Feneri Bekçisi feneri bırakmamaya karar verdi', icon: '🏮' } },
      laterKeep: { say: 'Makine ışık yakar, ama insan ışığın neden yandığını bilir. Bir ortaklık olur.', face: 'neutral', end: true, done: true },
      laterLit: { say: 'O mum kıyıdan görünürmüş. Şimdi her gece bir mum, biri yolunu bulsun diye.', face: 'happy', end: true, done: true, effect: { happy: 0.15, prisms: 1 } },
    },
  },

  {
    id: 'jellyFolk',
    name: 'Işıklı Denizanası',
    bio: 'Kıpır Kıpır Koyu’ndan; ışığı yalnızca mutluyken parlar. Fırtınada küçük kardeşi Pırıltı’nın elini bıraktı, akıntı onu karaya fırlattı. Kardeşini arıyor.',
    mood: 'happy',
    greetings: ['Blup! Işığım parlıyor!', 'Pırıltı’ya selam söyledim.', 'Bugün hiç sönmedim, bak!'],
    refuse: ['Blup… sönüyorum.', 'Işığım yoruldu, sonra.', 'Dokunaçlarım kıpırdamıyor.'],
    nodes: {
      start: {
        say: 'Blup! Merhaba, kuru dünya! Işığım yanıyor, görüyor musun? Bak, pır pır!',
        face: 'happy',
        options: [
          { text: 'Çok güzel parlıyorsun.', to: 'glow' },
          { text: 'Nerelisin sen?', to: 'origin' },
          { text: 'Okyanus pencerede! Evine mi geldik?', to: 'oceanLook', if: { biome: 'ocean' } },
          { text: 'Sen yenir misin?', to: 'rude' },
        ],
      },
      rude: { say: 'Yenir miyim?! Blup… ışığım söndü. Beni yeme, ben sadece ışığım!', face: 'scared', end: true, effect: { happy: -0.15, cooldown: 60 } },
      glow: {
        say: 'Teşekkür ederim! Işığım mutluyken parlar, üzgünken söner. Şimdi çok parlak, değil mi?',
        face: 'happy',
        options: [
          { text: 'Umarım hiç sönmez.', to: 'hope', effect: { happy: 0.1 } },
          { text: 'Üzgünken ne yaparsın?', to: 'sadq' },
        ],
      },
      hope: { say: 'Blup! Sen söyleyince daha da parlıyor. İçimde küçük bir lamba yanıyor.', face: 'happy', end: true },
      sadq: {
        say: 'Bir köşede sönüp sürünürüm. Geçen hafta oldu: kardeşim Pırıltı akıntıyla koptu.',
        face: 'sad',
        options: [
          { text: 'Aramana yardım edeyim.', to: 'help', effect: { happy: 0.2, flag: 'search', resume: 'later' } },
          { text: 'Sönmek de doğal.', to: 'ok', effect: { happy: 0.05 } },
        ],
      },
      help: { say: 'Gerçekten mi? Işığım zıpladı! Pırıltı’nın ışığı beni mor, benimki onu sarı gösterir.', face: 'happy', end: true },
      ok: { say: 'Doğal… ama ben parlamak istiyorum. Yine de teşekkür ederim.', face: 'sad', end: true },
      origin: {
        say: 'Kıpır Kıpır Koyu’ndan! Akıntı beni kuru ağaçlara çıkardı. Trende ıslanmaya çalışıyorum, blup.',
        face: 'happy',
        options: [
          { text: 'Çay ikram etmiştim, sıcak su gibi iç.', to: 'tea', if: { flag: 'tea' } },
          { text: 'Akıntı seni nasıl kopardı?', to: 'current' },
          { text: 'Islanmak için su getireyim mi?', to: 'water', effect: { happy: 0.1 } },
        ],
      },
      tea: { say: 'Sıcak su… bu bir çay mı? Kokusu dalgalar gibi tatlı! Al, deniz hediyesi.', face: 'surprised', end: true, effect: { happy: 0.2, prisms: 1, note: 'Işıklı Denizanası ilk kez çay içti', icon: '☕' } },
      water: { say: 'Su! Kıpır kıpır! Bir damla bile ışığımı büyütür.', face: 'happy', end: true },
      current: {
        say: 'Fırtına! Pırıltı elimi bıraktı. Bir ışık, sonra karanlık. Sönüverdim.',
        face: 'sad',
        options: [
          { text: 'Pencereden bak, belki o da yüzüyordur.', to: 'peek', if: { windowOpen: true } },
          { text: 'Üzülme, birlikte bulacağız.', to: 'comfort', effect: { happy: 0.15, flag: 'search', resume: 'later' } },
        ],
      },
      peek: { say: 'Pencereden bakınca… derin bir mavi! Belki ışığı görürüm. Blup, sağ ol.', face: 'happy', end: true, effect: { happy: 0.1, flag: 'search', resume: 'later' } },
      comfort: { say: 'Birlikte! Işığımın yarısı geri geldi. Yarısını da kardeşime saklıyorum.', face: 'happy', end: true },
      oceanLook: {
        say: 'Okyanus! Kokusunu aldım! Pırıltı’m, orada mısın?',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açayım, seslen.', to: 'call', if: { windowOpen: true } },
          { text: 'Pencere kapalı, açmayı dene.', to: 'closed', if: { windowOpen: false } },
        ],
      },
      call: { say: 'Pır pır pır! … Uzakta bir ışık yanıp söndü! Bir iki üç! Bu O mu? Al, bu sana: deniz yadigârı!', face: 'happy', end: true, effect: { happy: 0.2, prisms: 1, flag: 'sawSibling', resume: 'later', note: 'Işıklı Denizanası uzakta kardeşinin ışığını gördü', icon: '🪼' } },
      closed: { say: 'Kapalı… tuzu çok özlüyorum. Neyse, hayal etmek de parlatır.', face: 'sad', end: true },
      later: {
        say: 'Pırıltı’yı aradım, bulamadım ama anladım: ışığım kimseye kaybolmaz, hepsi birbirine sinyal. Koya döneceğim.',
        face: 'happy',
        options: [
          { text: 'Işığın onu bulur.', to: 'laterEnd', effect: { happy: 0.2 } },
          { text: 'Bizi unutma.', to: 'laterNote' },
          { text: 'O uzaktaki ışık belki Pırıltı’ydı.', to: 'laterSibling', if: { flag: 'sawSibling' } },
        ],
      },
      laterEnd: { say: 'Bulur! Ben dönünce koyun bütün gökyüzü yanacak. Hoşça kal, kuru dünya!', face: 'happy', end: true, done: true, effect: { note: 'Işıklı Denizanası kardeşini aramaya koya döndü', icon: '🪼' } },
      laterNote: { say: 'Seni unutmak mı? Işığın bir parçası ceplerinde kalsın. Blup!', face: 'happy', end: true, done: true, effect: { happy: 0.1 } },
      laterSibling: { say: 'O mu? Pır pır pır… O olabilir! Kalbim sapsarı oldu. Sana minnet borcum var.', face: 'surprised', end: true, done: true, effect: { happy: 0.2, prisms: 1 } },
    },
  },

  {
    id: 'diver',
    name: 'Derin Deniz Kâşifi',
    bio: 'Üç bin metre derinlikte Aurora batığında kardeşi Cemil’i kaybetti. Yıllardır başlıktan çıkmıyor; son bir dalışla Cemil’in ‘ışığı gördüm’ sözünün peşine düşecek.',
    mood: 'neutral',
    greetings: ['Alo, alo, sinyal temiz.', 'Basınç normal, gönül normal.', 'Cemil’e selam söyledim.'],
    refuse: ['Telsiz parazitli, sonra.', 'Hortum sıkıştı, bekle.', 'Başlık içinde konuşma yok.'],
    nodes: {
      start: {
        say: 'Alo, alo… Başlıktan konuşuyorum! Üç bin metre aşağıdan geldim, ayaklarım kuruyu unuttu.',
        face: 'neutral',
        options: [
          { text: 'Başlığı çıkarmayacak mısın?', to: 'helmet' },
          { text: 'Derinde neler gördün?', to: 'deep' },
          { text: 'Okyanus! Eve döndük sanırım.', to: 'oceanLook', if: { biome: 'ocean' } },
          { text: 'Bu elbise çok komik görünüyor.', to: 'rude' },
        ],
      },
      rude: { say: 'Komik mi?! Basınç komik değildir evlat. Alo… kapatıyorum.', face: 'angry', end: true, effect: { happy: -0.15, cooldown: 70 } },
      helmet: {
        say: 'Çıkarırım ama yüz ısıya alışık değil. Otuz yıl pirinç ve su: terini bile unuttu bu yüz.',
        face: 'neutral',
        options: [
          { text: 'Yüzünü görmek isterdim.', to: 'see', effect: { happy: 0.1 } },
          { text: 'Kimse tanımasın diye mi?', to: 'secret' },
        ],
      },
      see: { say: 'Başlığı kaldırdı… gri sakal, deniz gözler. ‘Merhaba.’ Alo, bir an sürdü, ama sürdü.', face: 'happy', end: true, effect: { flag: 'sawFace' } },
      secret: {
        say: 'Kardeşim Cemil’le aynı yüz. Onu kaybedince aynada kendimi görmek istemedim.',
        face: 'sad',
        options: [{ text: 'Cemil’e ne oldu?', to: 'cemil' }],
      },
      deep: {
        say: 'Karanlıkta ışıklı balıklar yıldız gibi. Bir gün bir batık gördüm: Aurora. Dümeni hâlâ dönüyordu.',
        face: 'surprised',
        options: [
          { text: 'Batıkta hazine var mıydı?', to: 'treasure' },
          { text: 'İçinde kimse yok muydu?', to: 'cemil' },
        ],
      },
      treasure: { say: 'Bir kapağın altında kardeşimin dalış günlüğü. Hazine buydu. Cemil… Aurora’da kayboldu.', face: 'sad', options: [{ text: 'Anlat bana.', to: 'cemil' }] },
      cemil: {
        say: 'Üç yıl önce ikimiz inmiştik. Ben çıktım, o kaldı. Telsizde son sözü: ‘Işığı gördüm.’',
        face: 'sad',
        options: [
          { text: 'O ışık neyin ışığıydı?', to: 'light' },
          { text: 'Başın sağ olsun.', to: 'sym', effect: { happy: 0.2, flag: 'kind' } },
          { text: 'Geçmişi bırak artık.', to: 'harsh', effect: { happy: -0.2, cooldown: 90 } },
        ],
      },
      harsh: { say: 'Geçmiş benim hazinem. Alo… sinyal kesildi.', face: 'angry', end: true },
      sym: { say: 'Sağ ol dostum. Başlığım ağır, kalbim ondan ağır. Bir kulak bulmak iyi geldi.', face: 'sad', end: true },
      light: {
        say: 'Belki bir balık, belki bir anı. Son bir dalış yapacağım: günlüğü yerine bırakıp ışığı soracağım.',
        face: 'neutral',
        options: [
          { text: 'Seni bekleriz, bir not bırak.', to: 'noteLeft', effect: { happy: 0.2, flag: 'promised', resume: 'later', note: 'Derin Deniz Kâşifi son dalışa hazırlanıyor', icon: '⚓' } },
          { text: 'Tek başına inme.', to: 'warn', effect: { happy: 0.1, resume: 'later' } },
        ],
      },
      noteLeft: { say: 'Not bırakırım: ‘Yolcu bekledi.’ Alo… bu söz yukarıda da sıcak.', face: 'happy', end: true },
      warn: { say: 'Sağ ol… ama bazı yollar tek kişiliktir. Yine de uyarın aklımda.', face: 'neutral', end: true },
      oceanLook: {
        say: 'Su! Tuz! Dalgaların altında dümen hâlâ dönüyor mu acaba?',
        face: 'surprised',
        options: [
          { text: 'Pencereyi aç, kokla.', to: 'smell', if: { windowOpen: true } },
          { text: 'Pencere kapalı, açsana.', to: 'closed', if: { windowOpen: false } },
          { text: 'Bizi yukarıdan izliyor olmalı.', to: 'watch', effect: { happy: 0.05 } },
        ],
      },
      smell: { say: 'Hmm… tuz, yosun ve eski bir ışık. Al şu parayı, Aurora’dan kalma, kimse görmedi.', face: 'happy', end: true, effect: { happy: 0.15, prisms: 1, note: 'Kâşif okyanus kokusunda eski bir ışık hissetti', icon: '🌊', resume: 'later' } },
      closed: { say: 'Kapalı… tuzu özlüyorum. Neyse, hayal etmek de bir dalıştır.', face: 'sad', end: true },
      watch: { say: 'Belki. Kardeşim hep yukarıdan bakmayı severdi. Ben aşağıdan.', face: 'neutral', end: true },
      later: {
        say: 'Son dalıştan vazgeçtim. Günlüğü müzeye vereceğim. Ama ışığı yine soracağım: kıyıdaki feneri izleyerek.',
        face: 'neutral',
        options: [
          { text: 'Doğru karar.', to: 'laterEnd', effect: { happy: 0.2 } },
          { text: 'Işığı bulursan bize yaz.', to: 'laterLetter' },
          { text: 'Bir yolcunun beklediği not yazılmıştı.', to: 'laterNote', if: { flag: 'promised' } },
        ],
      },
      laterEnd: { say: 'Cemil’in günlüğü müzede, sayfaları tuz kokuyor. Ben de başlığı çıkarıp güneşe bakacağım.', face: 'happy', end: true, done: true, effect: { note: 'Derin Deniz Kâşifi dalışı bırakıp günlüğü müzeye verdi', icon: '⚓' } },
      laterLetter: { say: 'Yazarım, mektubu şişeye koyarım. Okyanus posta taşır. Alo, tamam.', face: 'happy', end: true, done: true },
      laterNote: { say: 'Not bırakıldı, yolcu beklendi. Bu yüzden kıyıya döndüm: yalnız değildim.', face: 'happy', end: true, done: true, effect: { happy: 0.2, prisms: 1 } },
    },
  },
];
