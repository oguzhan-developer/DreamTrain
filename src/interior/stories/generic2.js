// Genel yolcu hikâyeleri (2): sailor ve arkadaşları. Biçim: ../DialogueEngine.js başlığı.
export default [
  {
    id: 'sailor',
    name: 'Yaşlı Denizci',
    bio: 'Kırk yıl açık denizde çalıştı; son seferinde tayfası Rıza fırtınada kayboldu. Şimdi onun feneri ışık versin diye bir deniz feneri arıyor.',
    mood: 'neutral',
    greetings: ['Rüzgâr arkamızda, evlat.', 'Dümen sende kaptan, ben pipomla yetinirim.', 'Rıza olsa şimdi şarkı söylerdi.'],
    refuse: ['…', 'Şimdi değil.', 'Bırak da denizle başbaşa kalayım.'],
    nodes: {
      start: {
        say: 'Bu raylar bana dalgaları hatırlatıyor, evlat.',
        face: 'neutral',
        options: [
          { text: 'Denizi özlüyor musun?', to: 'miss' },
          { text: 'Hangi gemideydin?', to: 'ship' },
          { text: 'Okyanus! Bak, pencereden dalgalar görünüyor.', to: 'oceanLook', if: { biome: 'ocean' } },
          { text: 'Kolay gelsin, kaptanınız burada.', to: 'salute' },
        ],
      },
      miss: {
        say: 'Kırk yıl. Son seferde tayfamdan birini kaybettim, adı Rıza’ydı.',
        face: 'sad',
        options: [
          { text: 'Başın sağ olsun.', to: 'thanks', effect: { happy: 0.2 } },
          { text: 'Eski hikâyeler bunlar.', to: 'rude', effect: { happy: -0.15, cooldown: 90 } },
        ],
      },
      thanks: {
        say: 'Sağ ol evlat. Rıza’nın feneri diye bir şey vardı; ona yeniden ışık yakmak isterim.',
        face: 'happy',
        options: [
          { text: 'O feneri birlikte bulalım.', to: 'promise', effect: { flag: 'promised', resume: 'later' } },
          { text: 'Rıza seni görse gurur duyardı.', to: 'proud', effect: { happy: 0.1, note: 'Yaşlı Denizci kayıp tayfası Rıza’yı anlattı', icon: '⚓', resume: 'later' } },
        ],
      },
      promise: { say: 'Bir kaptan sözü verdi mi tutar. Gözün denizde olsun, evlat.', face: 'happy', end: true },
      proud: { say: 'Yüreğime su serptin. Pipoma bir tütün daha dolduracağım.', face: 'happy', end: true },
      rude: { say: 'Sen ne bilirsin!', face: 'angry', end: true },
      ship: {
        say: 'Çelik Martı. Üç direkli, kırık burunlu bir yük gemisi. Hâlâ rüyalarımda yüzer.',
        face: 'happy',
        options: [
          { text: 'Burnu neden kırıktı?', to: 'bow' },
          { text: 'Rüyalarda yüzmek güzel şey.', to: 'dream' },
        ],
      },
      bow: { say: 'Bir fırtınada bir feneri kurtarmak için kayalara girdik. Rıza dümendeydi.', face: 'sad', options: [{ text: 'Rıza kimdi?', to: 'miss' }, { text: 'Cesur adamlarmış.', to: 'brave', effect: { happy: 0.1 } }] },
      brave: { say: 'Hepsi cesurdu. Ama en cesuru, korkusunu şarkıyla kandıran Rıza’ydı.', face: 'sad', end: true },
      dream: { say: 'Öyle. Burada uyuyunca bile tuz kokusu gelir burnuma.', face: 'happy', end: true },
      salute: { say: 'Ha ha! Kaptanlar kaptanı… Tren de bir gemi sayılır, ray da dalga.', face: 'happy', options: [{ text: 'Selam duruyorum.', to: 'salute2', effect: { happy: 0.1 } }, { text: 'İyi yolculuklar.' }] },
      salute2: { say: 'Selam alındı. Gemide ilk kural: dümeni asla korkak tutmaz.', face: 'neutral', end: true },
      oceanLook: {
        say: 'Bak! Rıza’nın feneri! Şu uzaktaki ışık… gözlerim beni yanıltmıyor değil mi?',
        face: 'surprised',
        options: [
          { text: 'Bakalım, yakından göreyim.', to: 'oceanOpen', effect: { flag: 'sawLight' } },
          { text: 'Sadece bir deniz anası olabilir.', to: 'oceanNo', effect: { happy: -0.1 } },
        ],
      },
      oceanOpen: {
        say: 'Tuz kokusu… ışık da, dalga da! Al şunu evlat, bu tayfa payından, kimseye söyleme.',
        face: 'happy',
        options: [
          { text: 'Bahşişi geri çevirmem, sağ ol.', to: 'oceanTip', if: { windowOpen: true }, effect: { prisms: 2, note: 'Denizci, okyanusta Rıza’nın fenerini gördü', icon: '🏮', resume: 'later' } },
          { text: 'Pencere kapalı galiba, ışığı göremedik.', to: 'oceanMiss', if: { windowOpen: false }, effect: { happy: -0.05 } },
        ],
      },
      oceanTip: { say: 'Rıza orada bir yerde, biliyorum. Tren de olsan, kaptan da olsan sağ ol.', face: 'happy', end: true },
      oceanMiss: { say: 'Hmm… belki de gözüm kandı. Neyse, deniz hep orada.', face: 'sad', end: true },
      oceanNo: { say: 'Deniz anası, ha! Hiç mi fener ışığı görmedin sen?', face: 'angry', end: true, effect: { cooldown: 60 } },
      later: {
        say: 'Bir şey düşündüm evlat: bir gün fener bekçisi olursam, her gece Rıza’ya bir ışık yakarım.',
        face: 'neutral',
        options: [
          { text: 'Bence çok güzel olur.', to: 'laterEnd', effect: { happy: 0.15 } },
          { text: 'Deniz fenerleri artık otomatik.', to: 'laterSad' },
        ],
      },
      laterEnd: { say: 'O zaman iş tamam. Tren inince ilk işim fener kapısını çalmak.', face: 'happy', end: true, done: true, effect: { note: 'Yaşlı Denizci fener bekçisi olmaya karar verdi', icon: '⚓' } },
      laterSad: { say: 'Bilirim… ama ışık yakmak bir makinenin işi değil, bir yüreğin işi.', face: 'sad', end: true, done: true },
    },
  },
  // ------------------------------------------------------------------ Gezgin Aşçı
  {
    id: 'chef',
    name: 'Gezgin Aşçı',
    bio: 'Annesinin yarım kalan çorba tarifini tamamlamaya çalışan gezgin aşçı. Üç yıldır tat alamıyor ama kimseye söylemiyor; hayali bir istasyonda sekiz masalık lokanta açmak.',
    mood: 'happy',
    greetings: ['Bugün menüde sabır var, evladım.', 'Burnum yine bir şey kokladı… yok, yok, sensin.', 'Mutfak kapısı sana hep açık, he!'],
    refuse: ['Kapağı açma, çorba demleniyor!', 'Şimdi karışma, kıvamı kaçırırım.', 'Mutfakta sessizlik, lütfen.'],
    nodes: {
      start: {
        say: 'Ah, burnuma bir koku değdi… hayır, sadece hava! Kimse bu havaya tuz koymamış, evladım.',
        face: 'happy',
        options: [
          { text: 'Ne pişiriyorsun, usta?', to: 'cook' },
          { text: 'Şapkan çok yüksek!', to: 'hat' },
          { text: 'Aman, bahçe! Otların kokusu geliyor.', to: 'garden', if: { biome: 'garden' } },
          { text: 'Hepsini tadına bakarak mı yapıyorsun?', to: 'taste' },
        ],
      },
      cook: {
        say: 'Bir çorba. Ama tarifin yalnız yarısını biliyorum; öbür yarısı annemle birlikte göçüp gitti.',
        face: 'sad',
        options: [
          { text: 'Eksik yarısı neydi?', to: 'missing' },
          { text: 'Tarifi sen tamamlarsın, usta.', to: 'encourage', effect: { happy: 0.1 } },
        ],
      },
      encourage: { say: 'Güzel söyledin. Mutfakta umut mayaya benzer: koymazsan hamur kabarmaz.', face: 'happy', end: true },
      missing: {
        say: 'Bir tutam bir şey… adını bile unuttum. Zaten tadını da bilmem; çünkü dilim artık hiç tat almıyor.',
        face: 'sad',
        options: [
          { text: 'Tat almıyor musun? Ne zamandan beri?', to: 'secret' },
          { text: 'Sana çay getirmiştim, ısıtsın biraz.', to: 'teaTalk', if: { flag: 'tea' } },
        ],
      },
      teaTalk: { say: 'Çay mı? Sıcağı bile yüreğime vurdu. Annem de çayı bardağın kıyısından içerdi. Sağ ol.', face: 'happy', end: true, effect: { happy: 0.15 } },
      secret: {
        say: 'Üç yıl. Kokuyla, elle, hatırayla pişiriyorum. Kimse bilmez; sen de bir yere söyleme.',
        face: 'sad',
        options: [
          { text: 'Sırrın bende, usta.', to: 'keep', effect: { happy: 0.2, flag: 'secretKept', note: 'Gezgin Aşçı tat alamadığını sır olarak anlattı', icon: '🍲', resume: 'later' } },
          { text: 'Tat almayan aşçı mı olur?', to: 'rude', effect: { happy: -0.2, cooldown: 80 } },
        ],
      },
      keep: { say: 'Ağzın sıkı çıktın. Bir gün sana kaşık kaşık çorba yapacağım, göreceksin.', face: 'happy', end: true },
      rude: { say: 'Olur, evladım, hem de nasıl olur! Ama bunu sen anlamazsın.', face: 'angry', end: true },
      hat: {
        say: 'Aşçı şapkası! Kat sayısı kıdemi gösterir. Benimki yüz yirmi kat; yirmisi hayal.',
        face: 'happy',
        options: [
          { text: 'Hayal mi? Anlat bakalım.', to: 'dreams' },
          { text: 'Rüzgâr alsa uçar gider.', to: 'laugh' },
        ],
      },
      laugh: { say: 'Ha ha! Uçsun! Altından bir güvercin çıkar, çorbaya güvenir.', face: 'happy', end: true },
      dreams: {
        say: 'Bir istasyonda küçük bir lokanta: sekiz masa, tek çorba, kapı hep açık. İşte hayalim bu.',
        face: 'happy',
        options: [
          { text: 'Ben ilk müşterinizim.', to: 'firstGuest', effect: { happy: 0.15, flag: 'firstGuest', resume: 'later' } },
          { text: 'Sekiz masa az değil mi?', to: 'tables' },
        ],
      },
      firstGuest: { say: 'Söz mü? Peki! İlk tabak benden, sen yersin, ben de yüzünden tadı okurum.', face: 'happy', end: true },
      tables: { say: 'Az mı! Her masaya bir hikâye sığar, evladım. Sekiz masa, sekiz hikâye eder.', face: 'neutral', end: true },
      taste: {
        say: 'Tadına mı? Şey… Bazen de dolaşırım. Başka bir şey sormak ister misin?',
        face: 'scared',
        options: [
          { text: 'Bir şey saklıyorsun galiba.', to: 'secret' },
          { text: 'Haydi, bir tarif ver bana.', to: 'recipe' },
        ],
      },
      recipe: { say: 'Soğanı kıyarken ağla, tuzu atarken sev, pişirirken sakın acele etme. Gerisi kendiliğinden.', face: 'happy', end: true, effect: { happy: 0.1 } },
      garden: {
        say: 'Fesleğen! Kekik! Nane! Aç şu pencereyi evladım, kokuyu içeri alalım.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açtım, kokla.', to: 'gardenOpen', if: { windowOpen: true } },
          { text: 'Pencere kapalı, açayım mı?', to: 'gardenClosed', if: { windowOpen: false } },
        ],
      },
      gardenOpen: {
        say: 'Dilim duymasa da burnum ağlıyor… Al şunu, bahçeden hatıra; bu kokuyu çorbama katarım.',
        face: 'happy',
        end: true,
        effect: { prisms: 1, flag: 'herb', note: 'Aşçı bahçe otlarının kokusuyla gözleri doldu', icon: '🌿', resume: 'later' },
      },
      gardenClosed: { say: 'Ah, cam kapalı… Neyse, kokuyu hatırlarım. Hatıra da bir baharat sayılır.', face: 'sad', end: true },
      later: {
        say: 'Evladım, düşündüm: tuzum, şekerim eksik olsa da sabrım var. Eksik tutam belki kendisi gelir.',
        face: 'neutral',
        done: true,
        options: [
          { text: 'İstasyonda bir masa bana ayır.', to: 'laterA', effect: { happy: 0.15 } },
          { text: 'Sabır da bir baharat, usta.', to: 'laterB' },
        ],
      },
      laterA: { say: 'Masa senin! İlk çorba parasız; tadına sen bakarsın, ben de yüzünden okurum.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Gezgin Aşçı istasyon lokantasında bir masa ayırdı', icon: '🍲' } },
      laterB: { say: 'Bu lafı defterime yazarım: sabır, bir tutam. Çorbanın sırrı belki de budur.', face: 'happy', end: true, done: true },
    },
  },
  // ------------------------------------------------------------------ Dalgın Bilgin
  {
    id: 'scientist',
    name: 'Dalgın Bilgin',
    bio: 'Kayıp eşi Nesrin’in kahkahasını şişeye hapsetmeye çalışan dalgın bilgin. Formülün son damlası yıldız tozu; gideceği yeri de unuttu, biletinde yalnızca Kaynak yazıyor.',
    mood: 'surprised',
    greetings: ['Hipotez: yine karşılaştık. Kanıt: yüzün tanıdık.', 'Şişem tamam, ben… neredeydim?', 'Bilimin kapısı açık, anahtarı bir yerde.'],
    refuse: ['Şu an kritik bir deney, genç dostum.', 'Hımm… sonra, sonra.', 'Düşünüyorum, rahatsız etme.'],
    nodes: {
      start: {
        say: 'Pardon, genç dostum! Bir saniye… ben neredeydim? Hah, trende! Hipotezim: bir yere gidiyorum.',
        face: 'surprised',
        options: [
          { text: 'Elindeki yeşil şişe ne?', to: 'bottle' },
          { text: 'Nereye gittiğini hatırlamıyor musun?', to: 'forgot' },
          { text: 'Uzay! Pencerede yıldızlar uçuşuyor.', to: 'cosmic', if: { biome: 'cosmic' } },
          { text: 'Alnındaki gözlük ne işe yarıyor?', to: 'glasses' },
        ],
      },
      bottle: {
        say: 'Hatırlama özü! Üç damlayla bir sabah boyu her şey aklında kalır. Yalnız bir damlası eksik.',
        face: 'happy',
        options: [
          { text: 'Hangi damlası eksik?', to: 'drop' },
          { text: 'Bir yudum alsana bakalım.', to: 'sip' },
        ],
      },
      sip: { say: 'Aman, sakın! Son damla da giderse Nesrin’in kahkahası da gider… Ah, bunu söylemeyecektim.', face: 'scared', end: true },
      drop: {
        say: 'Yıldız tozu, genç dostum. Nesrin gökbilimciydi; kahkahası hep yıldız tozu kokardı. Onu şişeliyorum.',
        face: 'sad',
        options: [
          { text: 'Çok güzel bir amaç.', to: 'aim', effect: { happy: 0.2 } },
          { text: 'Bilim duygu tanımaz ki.', to: 'rude', effect: { happy: -0.2, cooldown: 80 } },
        ],
      },
      rude: { say: 'Tanımaz mı? Hımm! Nesrin tanırdı. Müsaadenizle, notlarıma dönüyorum.', face: 'angry', end: true },
      aim: {
        say: 'Teşekkür ederim. Aslında yalnız ben unutmuyorum; dünya da unutuyor. Ben de şişeliyorum, o kadar.',
        face: 'happy',
        options: [
          { text: 'Birlikte yıldız tozu arayalım.', to: 'promise', effect: { flag: 'stardust', happy: 0.15, resume: 'later' } },
          { text: 'Hafızan zaten kalbinde.', to: 'heart', effect: { happy: 0.1, note: 'Dalgın Bilgin eşi Nesrin’in kahkahasını şişeliyor', icon: '🧪', resume: 'later' } },
        ],
      },
      promise: { say: 'Harika! Yıldız tozu avcıları: iki kişilik bilimsel keşif ekibi. Defterime yazıyorum… defter nerede?', face: 'happy', end: true },
      heart: { say: 'Kalbimde mi? Hımm… Orası ilginç bir laboratuvar; ışıkları hâlâ yanık.', face: 'sad', end: true },
      forgot: {
        say: 'Hımm… cebimde bir bilet var; üzerinde yalnız Kaynak yazıyor. Yazı benim, ama anlamı yok.',
        face: 'neutral',
        options: [
          { text: 'Kaynak bir yer midir?', to: 'source' },
          { text: 'Belki bileti birine yazmışsındır.', to: 'ticket' },
        ],
      },
      ticket: { say: 'Cebimde bir not daha: ‘Unutursan trene bin.’ Kendi yazım! Yani zaten doğru yerdeyim.', face: 'happy', end: true },
      source: {
        say: 'Belki bir su kaynağı, belki bilgi kaynağı… ya da Nesrin’in doğduğu köy! Adı neydi, adı…',
        face: 'surprised',
        options: [
          { text: 'Köyde ne vardı?', to: 'village', effect: { happy: 0.1 } },
          { text: 'Acele etme, yavaş yavaş hatırla.', to: 'slow' },
        ],
      },
      slow: { say: 'Haklısın! Hafıza bir kedi gibi: çağırırsan gelmez, görmezden gelince kucağına atlar.', face: 'happy', end: true },
      village: {
        say: 'Kaynakköy! Çınar, çeşme, bir de taştan köprü. Evet, evet! Nesrin orada gök izlerdi.',
        face: 'happy',
        end: true,
        effect: { flag: 'village', happy: 0.2, note: 'Dalgın Bilgin Kaynakköy’ü hatırladı', icon: '🔭', resume: 'later' },
      },
      glasses: {
        say: 'Hangi gözlük? Şu mu? Ha, alnımdaki! Aramıştım onu, ama bu çifti zaten takıyorum. İkisi de var!',
        face: 'surprised',
        options: [
          { text: 'Hep böyle dalgın mısın?', to: 'absent' },
          { text: 'Alnındakini gözüne indireyim mi?', to: 'glassesHelp', effect: { happy: 0.1 } },
        ],
      },
      absent: { say: 'Dalgın değilim; yalnızca düşüncelerim benden hızlı yürür. Ben de arkalarından koşarım.', face: 'happy', end: true },
      glassesHelp: { say: 'Aaa! Dünya net! Berrak! Demek ki bana yalnız yardımcı biri gerekmiş.', face: 'happy', end: true },
      cosmic: {
        say: 'Bak! Yıldız tozları! Pencereyi aç, şişeyi tut: bir damla yeter, bir damla!',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açtım, doldur şişeni.', to: 'cosmicOpen', if: { windowOpen: true } },
          { text: 'Camlar kapalı, açayım mı?', to: 'cosmicClosed', if: { windowOpen: false } },
        ],
      },
      cosmicOpen: {
        say: 'Doldu! Üçüncü damla tamam! Hatta bir tutam fazlası; kâşif payı, sana.',
        face: 'happy',
        end: true,
        effect: { prisms: 2, flag: 'stardust', happy: 0.15, note: 'Bilgin uzayda yıldız tozunu şişeledi', icon: '✨', resume: 'later' },
      },
      cosmicClosed: { say: 'Ah, camlar… Neyse, toz yine gelir. Bilim sabır ister; ben de unutmayı denerim.', face: 'sad', end: true },
      later: {
        say: 'Genç dostum! Sizi tanıyorum! Yok, tanımıyorum, ama yüzünüz iyi hatırlatıyor. Şişeyi sanırım tamamladım.',
        face: 'surprised',
        done: true,
        options: [
          { text: 'Kahkahayı duyabilir miyiz?', to: 'laughEnd', if: { flag: 'stardust' } },
          { text: 'Şişeyi açma, yanında taşı.', to: 'keepEnd', effect: { happy: 0.15 } },
        ],
      },
      laughEnd: { say: 'Tıpa açıldı… Nesrin’in kahkahası! Yıldız kokuyor! Sağ ol, genç dostum.', face: 'happy', end: true, done: true, effect: { prisms: 1, happy: 0.2, note: 'Dalgın Bilgin Nesrin’in kahkahasını yeniden duydu', icon: '🧪' } },
      keepEnd: { say: 'Bu da bir bilimsel yöntem: açmadan bilmek. Unutursam bile şişe hatırlar.', face: 'happy', end: true, done: true },
    },
  },
  // ------------------------------------------------------------------ Gezgin Müzisyen
  {
    id: 'musician',
    name: 'Gezgin Müzisyen',
    bio: 'Ustası Kör Hasan’ın yarım bıraktığı ‘Rüzgârın Altıncı Teli’ şarkısını bitirmeye çalışıyor. Okuma bilmez, bütün şarkıları kulaktan öğrenmiştir; bunu kimseye söylemez.',
    mood: 'happy',
    greetings: ['Selam can, ritim seninle.', 'Altıncı tel bir yerde titriyor, duyuyor musun?', 'Gitar uyudu ama ben mırıldanıyorum.'],
    refuse: ['Şimdi sessizlik zamanı, can.', 'Tellerim dinleniyor.', 'Başka bir şarkıya bakalım, can.'],
    nodes: {
      start: {
        say: 'Selam can. Rayların ritmi dört dörtlük ama motor yedi sekizlik çalıyor, duydun mu?',
        face: 'happy',
        options: [
          { text: 'Bana bir şey çalar mısın?', to: 'play' },
          { text: 'Gitarın çok güzel.', to: 'guitar' },
          { text: 'Neon ışıkların uğultusunu duyuyor musun?', to: 'neon', if: { biome: 'neon' } },
          { text: 'Biraz sessiz olsan?', to: 'shush', effect: { happy: -0.15, cooldown: 70 } },
        ],
      },
      shush: { say: 'Sessizlik, en ağır notadır can. Peki, çalmam öyleyse.', face: 'sad', end: true },
      play: {
        say: 'Çalarım can, ama şarkı yarım: ‘Rüzgârın Altıncı Teli’. Ustam bitirmeden göçüp gitti.',
        face: 'sad',
        options: [
          { text: 'Ustan kimdi?', to: 'master' },
          { text: 'Neden yarım kaldı?', to: 'why' },
        ],
      },
      master: {
        say: 'Kör Hasan. Gözü yoktu, ama ağaçların yaşını kulağıyla bilirdi. Beni sokaktan topladı.',
        face: 'sad',
        options: [
          { text: 'Çok şanslıymışsın.', to: 'lucky', effect: { happy: 0.15 } },
          { text: 'Şarkıyı birlikte bitirelim.', to: 'together' },
        ],
      },
      lucky: {
        say: 'Hem de ne şans! Okuma bilmem ben, her şarkıyı kulaktan aldım. Utanırdım, ama ustam utandırmazdı.',
        face: 'neutral',
        options: [
          { text: 'Okuma bilmemek ayıp değil.', to: 'fine', effect: { happy: 0.2, flag: 'secretKept', note: 'Müzisyen okuma bilmediğini sır olarak anlattı', icon: '🎸', resume: 'later' } },
          { text: 'Notasız çalgıcı mı olur?', to: 'rude', effect: { happy: -0.15, cooldown: 80 } },
        ],
      },
      fine: { say: 'Sağ ol can. Notayı kâğıda değil, rüzgâra yazdık biz. Her sabah yeniden okuruz.', face: 'happy', end: true },
      rude: { say: 'Kâğıt da kulak da bir şeye yarar, can. Ama bu konuşma bitti.', face: 'angry', end: true },
      together: {
        say: 'Hay hay! Dizeleri ben çalarım, sen duyguyu seç. Hangisi: hasret mi, umut mu?',
        face: 'happy',
        options: [
          { text: 'Umut olsun.', to: 'hope', effect: { happy: 0.15, flag: 'hope', resume: 'later' } },
          { text: 'Hasret daha güzel.', to: 'longing', effect: { happy: 0.1, flag: 'longing', resume: 'later' } },
        ],
      },
      hope: { say: 'Umut! Ustam da böyle isterdi. Do’dan başlayıp gökyüzüne çıkan bir ezgi…', face: 'happy', end: true },
      longing: { say: 'Hasret… O zaman minörde başlarız, ağır ağır; dinleyenin gözü dolsun.', face: 'sad', end: true },
      why: {
        say: 'Altıncı tel koptu, o gün ustam da… Telsiz çalarım şimdi; ama şarkı ağlar can.',
        face: 'sad',
        options: [
          { text: 'Yeni bir tel takılır.', to: 'newString' },
          { text: 'Çok üzgünüm.', to: 'sorry', effect: { happy: 0.1 } },
        ],
      },
      newString: { say: 'Tel takılır can, ama nota ruhu takılmaz. O ruh yolda aranır; ben de yoldayım.', face: 'neutral', end: true },
      sorry: { say: 'Sağ ol can. Acı da bir akord: iyi dinlersen, tatlıya çözülür.', face: 'happy', end: true },
      guitar: {
        say: 'Adı Sevda. Sırtımda taşımaktan omzum çukurlaştı, ama bırakmam; o beni bırakmadı çünkü.',
        face: 'happy',
        options: [
          { text: 'Hiç satmayı düşünmedin mi?', to: 'sell' },
          { text: 'Çalarken ağlar mı?', to: 'cry' },
        ],
      },
      sell: { say: 'Bir kez, açlıktan. Tezgâhta fiyatını söylediler, ben gitarı alıp kaçtım! Hâlâ yüzüm kızarır.', face: 'happy', end: true },
      cry: { say: 'Yağmurda ağlar can; tahtası şişer, sesi uzar gider. Bilmeyen sanır ki şarkı.', face: 'sad', end: true },
      neon: {
        say: 'Duydun mu? Işıklar vızıldıyor: si bemol! Aç şu pencereyi, şehir kendi şarkısını söylesin.',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açtım, dinle.', to: 'neonOpen', if: { windowOpen: true } },
          { text: 'Pencere kapalı, ses duyulmuyor.', to: 'neonClosed', if: { windowOpen: false } },
        ],
      },
      neonOpen: {
        say: 'Bir bas çizgisi, bir de tren düdüğü… İşte köprü! Şarkının köprüsü buymuş, can!',
        face: 'happy',
        end: true,
        effect: { prisms: 1, flag: 'bridge', happy: 0.15, note: 'Müzisyen şarkısının köprüsünü neon şehirde buldu', icon: '🎶', resume: 'later' },
      },
      neonClosed: { say: 'Cam kalın can. Şehri kulakla çalmak da bir iş; ama sağ ol yine de.', face: 'neutral', end: true },
      later: {
        say: 'Can, geldin! Şarkıyı sabaha karşı yeniden mırıldandım. Altıncı tel olmasa da bitiyor galiba.',
        face: 'happy',
        done: true,
        options: [
          { text: 'Bana da çal, dinleyeyim.', to: 'playFinal', effect: { happy: 0.15 } },
          { text: 'Şarkının adı ne olacak?', to: 'title' },
        ],
      },
      playFinal: { say: 'Dinle: işte böyle… Tamam! Şarkı bitti. Ustam bir yerlerden dinliyordur.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Gezgin Müzisyen şarkısını bitirdi', icon: '🎸' } },
      title: { say: 'Önce ‘Altıncı Tel’ diyecektim; şimdi ‘Kör Hasan’a Selam’ olsun. Kulak kulağa dolaşır.', face: 'happy', end: true, done: true },
    },
  },
  // ------------------------------------------------------------------ Ayıcıklı Çocuk
  {
    id: 'teddyKid',
    name: 'Ayıcıklı Çocuk',
    bio: 'Annesi gece vardiyasında hemşire, babası uzakta çalışıyor; yedi yaşında yalnız ninesine gidiyor. Ayısı Pofuduk’un karnında babasının mektubunu saklıyor ama harfleri okuyamıyor.',
    mood: 'neutral',
    greetings: ['Pofuduk sana el sallıyor.', 'Bak, bulut gibi bir sürü şey gördüm!', 'Yine sen! Ayım seni sevdi.'],
    refuse: ['Pofuduk uyuyor, sus.', 'Konuşmak istemiyorum.', 'Git.'],
    nodes: {
      start: {
        say: 'Merhaba. Ben konuşmuyorum, ayım konuşuyor. Ayım diyor ki: sen iyi birisin.',
        face: 'neutral',
        options: [
          { text: 'Ayının adı ne?', to: 'name' },
          { text: 'Nereye gidiyorsun?', to: 'where' },
          { text: 'Bak, bulutlar! Pamuk gibi.', to: 'clouds', if: { biome: 'clouds' } },
          { text: 'Ayın biraz eski görünüyor.', to: 'rude', effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      rude: { say: 'Eski değil, sevilmiş! Pofuduk üzüldü. Git.', face: 'sad', end: true },
      name: {
        say: 'Pofuduk. Kulağını nine dikti; ipi mavi. Bir kulağı hep dinler, ötekisi uyur.',
        face: 'happy',
        options: [
          { text: 'Neden bir kulağı hep dinliyor?', to: 'ear' },
          { text: 'Pofuduk’a merhaba derim.', to: 'hello', effect: { happy: 0.1 } },
          { text: 'Battaniyen ayına da yeter mi?', to: 'blanketTalk', if: { flag: 'blanket' } },
        ],
      },
      hello: { say: 'Pofuduk dedi ki: merhaba merhaba! Sana ayı öpücüğü verecek ama utanıyor.', face: 'happy', end: true },
      blanketTalk: { say: 'Sıcacık! Ayımın kulakları ısındı. İki kulağı da uyudu şimdi. Teşekkür ederiz.', face: 'happy', end: true, effect: { happy: 0.15 } },
      ear: {
        say: 'Babam uzakta, geceleri uyuyup uyumadığını bilmiyorum. Biri hep nöbet tutmalı.',
        face: 'sad',
        options: [
          { text: 'Baban nerede çalışıyor?', to: 'dad' },
          { text: 'Pofuduk çok iyi bir nöbetçi.', to: 'guard', effect: { happy: 0.1 } },
        ],
      },
      guard: { say: 'Evet! Ama bazen ben de nöbet tutuyorum. Ayım yorulmasın diye.', face: 'happy', end: true },
      dad: {
        say: 'Uzakta diyorlar. Mektup yazıyor; son mektup ayımın karnında. Okuyamıyorum, harfler benden kaçıyor.',
        face: 'sad',
        options: [
          { text: 'Mektubu birlikte açalım mı?', to: 'letter' },
          { text: 'Mektup senin sırrın, saklı kalsın.', to: 'keep', effect: { happy: 0.2, flag: 'secretKept', note: 'Ayıcıklı Çocuk babasının mektubunu ayısında saklıyor', icon: '💌', resume: 'later' } },
        ],
      },
      letter: {
        say: 'Tamam ama yırtma! Okuyamam ki… Yalnız resim var: bir ev, bir ağaç ve beni çizmiş. Gülüyorum.',
        face: 'happy',
        end: true,
        effect: { happy: 0.15, flag: 'letter', note: 'Çocuğun mektubunda ev, ağaç ve kendi resmi var', icon: '💌', resume: 'later' },
      },
      keep: { say: 'Biliyordum, sen iyi birisin. Ayım da öyle dedi. Sır bizde kalır.', face: 'happy', end: true },
      where: {
        say: 'Nineme! Son istasyonda. Orada kediler var, bir de portakal ağacı. Ağaç evin içinde!',
        face: 'happy',
        options: [
          { text: 'Evin içinde ağaç mı?', to: 'tree' },
          { text: 'Yalnız mı gidiyorsun?', to: 'alone' },
        ],
      },
      tree: { say: 'Evet! Nine duvarı delmiş. Her yıl bir portakal veriyor; ben çekirdeğini toprağa ekiyorum.', face: 'happy', end: true },
      alone: {
        say: 'Yalnız değilim ki, Pofuduk var. Annem hemşire; gece çalışıyor. Bileti kondüktöre verdi.',
        face: 'sad',
        options: [
          { text: 'Ben de buradayım, korkma.', to: 'brave', effect: { happy: 0.2 } },
          { text: 'Büyük çocuk olmuşsun.', to: 'big', effect: { happy: 0.1 } },
        ],
      },
      brave: { say: 'Korkmuyorum, bak. Biraz uykum var ama korkmuyorum. Pofuduk da korkmuyor.', face: 'sleepy', end: true },
      big: { say: 'Büyüğüm! Ama bazen ayıyı sıkı tutarım. Büyükler de tutuyor mu?', face: 'happy', end: true },
      clouds: {
        say: 'Bak, bulut! Ayım diyor ki içine atlayalım. Yalnız pencere kapalı, açar mısın?',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açtım, elini uzat.', to: 'cloudOpen', if: { windowOpen: true } },
          { text: 'Pencere kapalı, cama dokun.', to: 'cloudClosed', if: { windowOpen: false } },
        ],
      },
      cloudOpen: {
        say: 'Elim ıslandı! Pofuduk’un burnuna da bulut kondu, bak kardan adam! Kumbaradan sana bahşiş.',
        face: 'happy',
        end: true,
        effect: { prisms: 1, happy: 0.15, note: 'Ayıcıklı Çocuk bulutlara dokundu', icon: '☁️', resume: 'later' },
      },
      cloudClosed: { say: 'Olsun, burnumu cama dayarım. Soğuk ama güzel. Pofuduk da öyle yapıyor.', face: 'happy', end: true },
      later: {
        say: 'Yine sen! Pofuduk mektubu karnından kendi çıkardı. Ben de bir harf buldum: ‘S’ gibi, yılan gibi.',
        face: 'happy',
        done: true,
        options: [
          { text: 'Harika, okumayı öğreniyorsun!', to: 'proud', effect: { happy: 0.2 } },
          { text: 'Babana cevap yazalım mı?', to: 'reply' },
        ],
      },
      proud: { say: 'Öğreniyorum! Sonra babama okuyacağım: ‘Seni seviyorum’ yazıyor sanırım!', face: 'happy', end: true, done: true },
      reply: { say: 'Yazarım! Resim çizerim: tren, bulut, Pofuduk. Sen de imzala, olur mu?', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Ayıcıklı Çocuk babasına resimli cevap yazıyor', icon: '💌' } },
    },
  },
  // ------------------------------------------------------------------ Fotoğrafçı Turist
  {
    id: 'traveler2',
    name: 'Fotoğrafçı Turist',
    bio: 'Emekli banka memuru; hiç gezmemişti. Ablası Lale’nin yarım bıraktığı ‘Dünyanın On İki Işığı’ serisini aynı sırayla çekiyor; çiçekli gömlek ablasının hediyesi.',
    mood: 'happy',
    greetings: ['Kadrajda kal, güzel ışık var!', 'On ikinci ışığı hâlâ arıyorum.', 'Klik! Bu kare albüme girdi.'],
    refuse: ['Şimdi ışığı kaçırıyorum, sonra.', 'Objektif kapalı, sohbet de.', 'Biraz yalnız kalsam, olur mu?'],
    nodes: {
      start: {
        say: 'Dur dur, kıpırdama! Şu ışık… harika! Tamam, çektim. Merhaba, fotoğrafçıyım; yani turistim.',
        face: 'happy',
        options: [
          { text: 'Neler çekiyorsun?', to: 'shoot' },
          { text: 'Gömleğin çok renkli!', to: 'shirt' },
          { text: 'Buzların ışığı nasıl?', to: 'ice', if: { biome: 'ice' } },
          { text: 'Beni de çeker misin?', to: 'portrait' },
        ],
      },
      shoot: {
        say: 'On iki ışık: tan, öğle, hüzün, buz… Hepsini aynı sırayla çekiyorum. Listeyi bir başkası hazırlamıştı.',
        face: 'neutral',
        options: [
          { text: 'Liste kimin?', to: 'sister' },
          { text: 'Kaçını çektin şimdiye kadar?', to: 'count' },
        ],
      },
      sister: {
        say: 'Ablam Lale. Üçüncü ışıkta, bir dağ geçidinde yazıyı yarım bırakmış. Sonra bir daha dönmedi.',
        face: 'sad',
        options: [
          { text: 'Başın sağ olsun.', to: 'condole', effect: { happy: 0.2 } },
          { text: 'Onun yerine sen bitirirsin.', to: 'finish', effect: { happy: 0.1 } },
        ],
      },
      condole: {
        say: 'Sağ ol. Bu gömleği o aldı: ‘Bir kere olsun renkli ol’ demişti. Ben otuz yıl gri giydim.',
        face: 'sad',
        options: [
          { text: 'Çok yakışıyor sana.', to: 'shirtOk', effect: { happy: 0.15, flag: 'secretKept', note: 'Fotoğrafçı, ablası Lale’nin hediye gömleğini giyiyor', icon: '📷', resume: 'later' } },
          { text: 'Bence hâlâ seninle geziyor.', to: 'near', effect: { happy: 0.15, resume: 'later' } },
        ],
      },
      shirtOk: { say: 'Yakışıyor mu gerçekten? Bir de şapkaya papatya taktım; yarısı onun fikriydi.', face: 'happy', end: true },
      near: { say: 'Öyle mi diyorsun? Her kareyi çekerken yanıma oturuyor gibi… kalbim ışıldıyor.', face: 'happy', end: true },
      finish: { say: 'Bitireceğim! Yalnız on ikinci ışığı hâlâ bilmiyorum; Lale yazmamış, hep sır tutardı.', face: 'neutral', end: true },
      count: {
        say: 'Dört. Dördü de bulanık çıktı! Ellerim titriyor, ışık ise hiç beklemiyor.',
        face: 'sad',
        options: [
          { text: 'Nefesini tutup çek.', to: 'breath', effect: { happy: 0.1 } },
          { text: 'Telefonla çeksene.', to: 'phone' },
          { text: 'Bulanık çekeceksen hiç çekme.', to: 'rude', effect: { happy: -0.15, cooldown: 70 } },
        ],
      },
      breath: { say: 'Nefes ver, tut, tık! Evet, bu kareyi sana ithaf ediyorum, kondüktör efendi!', face: 'happy', end: true },
      phone: { say: 'Telefonla mı! Kutsal ışığı ahizeye… şaka şaka, neden olmasın? Yine de film kokusunu severim.', face: 'happy', end: true },
      rude: { say: 'Çekmeden bilinmez, derdi ablam. Sen onu hiç tanımadın; bu yüzden anlamazsın.', face: 'angry', end: true },
      shirt: {
        say: 'Papatyalar, yıldızlar, her şey! Kim giyerse o gün zırhlanır, kimse kötü laf edemez.',
        face: 'happy',
        options: [
          { text: 'Zırhlı turist, hoş geldin!', to: 'armor', effect: { happy: 0.1 } },
          { text: 'Kim hediye etmiş?', to: 'sister' },
        ],
      },
      armor: { say: 'Ha ha! Zırhlı turist: şapka siperlik, kamera mızrak. Beni bu trende kimse alt edemez.', face: 'happy', end: true },
      ice: {
        say: 'Mavi saat! Buzun içinden geçen ışık… kırılıyor! On iki ışıktan biri bu! Cam, cam!',
        face: 'surprised',
        options: [
          { text: 'Pencereyi açtım, çek!', to: 'iceOpen', if: { windowOpen: true } },
          { text: 'Pencere kapalı, cama yansıyor.', to: 'iceClosed', if: { windowOpen: false } },
        ],
      },
      iceOpen: {
        say: 'Klik! Bir ışık daha! Lale, görüyor musun? Al, şu kareden sana da bir baskı ayıracağım.',
        face: 'happy',
        end: true,
        effect: { prisms: 2, flag: 'light', happy: 0.15, note: 'Fotoğrafçı buzun mavi ışığını çekti', icon: '📷', resume: 'later' },
      },
      iceClosed: { say: 'Camdan yansıma da bir kare ama ışık içeriden ağlıyor. Yine de çektim; bakarız.', face: 'sad', end: true },
      portrait: {
        say: 'Elbette! Şapkayı eğ… gülümse… yok, gülme, doğal dur… klik! Sen çok fotojeniksin.',
        face: 'happy',
        options: [
          { text: 'Resmi bana gösterir misin?', to: 'show' },
          { text: 'Sakın yayma, olur mu?', to: 'private' },
        ],
      },
      show: { say: 'Film makinesi bu, dostum! Banyo etmeden göremezsin; sabır sanatıdır bu, tıpkı ışık gibi.', face: 'happy', end: true },
      private: { say: 'Hiç merak etme. Bu kare yalnızca benim albümümde, ablamın yanında kalır.', face: 'happy', end: true, effect: { happy: 0.1 } },
      later: {
        say: 'Hey, sen! Albüm neredeyse tamam: on bir ışık duvarda. Yalnız on ikincisi eksik, bana yardım eder misin?',
        face: 'happy',
        done: true,
        options: [
          { text: 'Dostluk ışığı olsun, bizimki.', to: 'friend', effect: { happy: 0.2 } },
          { text: 'Tren ışığı olsun, böylesi nadir.', to: 'trainLight' },
        ],
      },
      friend: { say: 'Dostluk ışığı! Lale de gülerdi. Hadi, kadraja gir; bu kare sonsuza.', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Fotoğrafçı on ikinci ışığı seçti: dostluk', icon: '📷' } },
      trainLight: { say: 'Tren ışığı… vagonun içinde, camdan sızan. Olur! Ablam hep ‘en güzel ışık yoldadır’ derdi.', face: 'happy', end: true, done: true },
    },
  },
  // ------------------------------------------------------------------ Bastonlu Dede
  {
    id: 'grandpa',
    name: 'Bastonlu Dede',
    bio: 'Otuz sekiz yıl istasyon şefliği yaptı; istasyon kapanınca her pazar bileti olmadan trene biniyor. Cep saati karısı Hatice gittiği gün dörtte durdu.',
    mood: 'neutral',
    greetings: ['Yol temiz, evladım.', 'Tak tak tak… peron hâlâ benim.', 'Mendil cebimde, saat yüreğimde.'],
    refuse: ['Şimdi düdük zamanı değil.', 'Bırak da ben dinleyeyim, evladım.', 'Yarın, yarın konuşuruz.'],
    nodes: {
      start: {
        say: 'Hoş geldin evladım. Tren dediğin saat gibi işler; ya zamanında gelir, ya hiç gelmez.',
        face: 'neutral',
        options: [
          { text: 'Cep saatiniz çok güzel.', to: 'watch' },
          { text: 'Bastonunuz da şık.', to: 'cane' },
          { text: 'Dede, saatler uçuşuyor pencerede!', to: 'time', if: { biome: 'time' } },
          { text: 'Nereye gidiyorsunuz?', to: 'where' },
        ],
      },
      watch: {
        say: 'Saat dörtte durdu evladım; Hatice’m gittiği gün. Düzeltmedim, o saat bana ait.',
        face: 'sad',
        options: [
          { text: 'Hatice Hanım kimdi?', to: 'hatice' },
          { text: 'Tamir ettirelim mi?', to: 'fix' },
        ],
      },
      fix: { say: 'Saatçi Mehmed de aynısını dedi: ‘Çark kırık değil dede, sen kırıksın.’ Kovdum dükkândan.', face: 'neutral', end: true },
      hatice: {
        say: 'Karım. Perondan mendil sallayışını görünce evlenmeye karar verdim. Kırk yıl o mendil sallandı.',
        face: 'happy',
        options: [
          { text: 'Ne güzel bir aşk.', to: 'love', effect: { happy: 0.2 } },
          { text: 'Mendil hâlâ sizde mi?', to: 'hanky' },
        ],
      },
      love: {
        say: 'Gönül yoksulu değilim ben evladım. Bir gün saat yürür mü dersin?',
        face: 'happy',
        options: [
          { text: 'Yürür dede, yürür.', to: 'watchHope', effect: { happy: 0.15, flag: 'watchHope', note: 'Bastonlu Dede’nin saati karısı gittiği günden beri durmuş', icon: '⌚', resume: 'later' } },
          { text: 'Saat durdu ama zaman geçti.', to: 'timePassed' },
        ],
      },
      watchHope: { say: 'Yürür demen yeter, evladım. İnsana bazen yalnız biri ‘olur’ dese kâfi.', face: 'happy', end: true },
      timePassed: { say: 'Haklısın… zaman ağlamadan geçmez. Ama ben pazar pazar trene biniyorum, o da bir teselli.', face: 'sad', end: true, effect: { resume: 'later' } },
      hanky: { say: 'Sol yakada, ütülü. Yeri hep dolu: her sabah ellerimle katlarım.', face: 'happy', end: true },
      cane: {
        say: 'Çamdan. Dedemden kaldı; ucundaki altın, şeflere yakışır. Rayın çeliğine vurdum yıllarca.',
        face: 'neutral',
        options: [
          { text: 'Rayda vurmak mı?', to: 'tap' },
          { text: 'Hiç yorulmadı mı bu baston?', to: 'tired' },
        ],
      },
      tap: { say: 'Tak, tak, tak: ‘yol temiz’. Her şefin kendi vuruşu vardır. Seninki de olsun, evladım.', face: 'happy', end: true, effect: { happy: 0.1 } },
      tired: { say: 'Yorulmaz; yorulan bacaktır. Baston yalnızca dosttur, evladım.', face: 'happy', end: true },
      where: {
        say: 'Hiçbir yere. Her pazar bu hatta biner, son istasyona gider, dönerim.',
        face: 'neutral',
        options: [
          { text: 'Neden böyle yapıyorsunuz?', to: 'why' },
          { text: 'Biletiniz var mı?', to: 'ticket' },
        ],
      },
      ticket: { say: 'Bilet mi? (cebinden eski bir bilet çıkarır) Otuz sekiz yıllık. Hat benim, evladım.', face: 'happy', end: true },
      why: {
        say: 'Eski istasyonum kapandı. Düdük sesi duymadan uyuyamıyorum; dinlemeye çıkıyorum.',
        face: 'sad',
        options: [
          { text: 'Düdüğü ben çalayım mı?', to: 'whistle', effect: { happy: 0.2 } },
          { text: 'Boşuna bu iş, dede.', to: 'rude', effect: { happy: -0.15, cooldown: 80 } },
        ],
      },
      rude: { say: 'Boşuna mı? Genç adam, bazı şeyler biletle ölçülmez. Konuşmamız bitti.', face: 'angry', end: true },
      whistle: {
        say: 'Çal evladım, çal… Yüreğim ‘yol açık’ dedi şimdi. Sağ ol; yıllardır kimse sormadı.',
        face: 'happy',
        end: true,
        effect: { flag: 'whistled', note: 'Bastonlu Dede eski istasyonunun düdüğünü özlüyor', icon: '🚂', resume: 'later' },
      },
      time: {
        say: 'Eyvah! Saatler! Duvardakiler, havadakiler… Dinle evladım, tik tak! Benimki de yürüyor mu?',
        face: 'surprised',
        options: [
          { text: 'Cebinize bakın, dede.', to: 'timeLook', effect: { happy: 0.2 } },
          { text: 'Sadece duvar saatleri bunlar.', to: 'timeNo' },
        ],
      },
      timeLook: {
        say: 'Tik… tik… Dört on dokuz! Saatim yürüdü, evladım; Hatice’m geri geldi gibi. Al bunu, sana.',
        face: 'happy',
        end: true,
        effect: { prisms: 2, flag: 'tick', note: 'Bastonlu Dede’nin saati zamanın içinde yeniden yürüdü', icon: '⌚', resume: 'later' },
      },
      timeNo: { say: 'Hı hı… belki sadece duvar saatleri. Ama ben bir tik duymuştum, evladım.', face: 'sad', end: true },
      later: {
        say: 'Evladım, bir fikir: yarın eski istasyonu geziye açıyorlar. Gelsen… ilk zili ben çalacağım.',
        face: 'happy',
        done: true,
        options: [
          { text: 'Gelirim dede, söz.', to: 'come', effect: { happy: 0.2 } },
          { text: 'Saatinizi kurmayı unutmayın.', to: 'wind', if: { flag: ['watchHope'] } },
          { text: 'Zil çalmak size yakışır.', to: 'wind' },
        ],
      },
      come: { say: 'Sevindim. Peronda sol yakadaki mendili sallayacağım; sen de gel de bir göz at, olur mu?', face: 'happy', end: true, done: true, effect: { prisms: 1, note: 'Bastonlu Dede eski istasyonda ilk zili çalacak', icon: '🔔' } },
      wind: { say: 'Kurarım, kurarım… ama o saat ancak yüreğimden çalışır. Yol temiz, evladım.', face: 'happy', end: true, done: true },
    },
  },
];
