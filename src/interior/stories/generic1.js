// Genel yolcu hikâyeleri (1): traveler, dreamer, reader, wanderer, grandma, businessman, painter. Biçim: ../DialogueEngine.js başlığı.
export default [
  // ------------------------------------------------------------------ Rüya Yolcusu (Defne)
  {
    id: "traveler",
    name: "Rüya Yolcusu",
    bio: "Defne, İzmirli bir harita çizeri. Demiryolu haritacısı dedesinin 1962'de çizdiği haritanın sonunda başka hiçbir yerde olmayan bir durak var: Rüya İstasyonu. Onu arıyor.",
    mood: "neutral",
    greetings: ["Haritamda artık sizin de bir yeriniz var kaptan.", "Durak tabelalarına hâlâ bakıyorum, siz de bakın olur mu?", "Dedem bu trene binse bayılırdı."],
    refuse: ["Şimdi haritaya çalışıyorum kaptan.", "Biraz sonra konuşalım mı?", "Pencereden gözümü ayırmak istemiyorum."],
    nodes: {
      start: {
        say: "Kaptan, bu hat hangi duraklardan geçiyor? Haritamda olmayan bir istasyonu arıyorum da.",
        face: "neutral",
        options: [
          { text: "Hangi istasyonu arıyorsunuz?", to: "station" },
          { text: "Elinizdeki harita epey eskiye benziyor.", to: "map" },
          { text: "Şu bulutların arasında bir peron var gibi, görüyor musunuz?", to: "cloudsSeen", if: { biome: "clouds" } },
          { text: "Haritada olmayan yer yoktur, boşuna aramayın.", to: "dismiss", effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      station: {
        say: "Rüya İstasyonu. Dedem 1962'de bu hattı çizmiş, en sona da bu adı yazmış. Başka hiçbir haritada yok.",
        face: "neutral",
        options: [
          { text: "Dedeniz demiryolcu muydu?", to: "grandpa" },
          { text: "Belki dedeniz o adı uydurmuştur.", to: "doubt", effect: { happy: -0.05 } },
        ],
      },
      grandpa: {
        say: "Devlet Demiryolları'nda haritacıydı. Emekli olunca bu haritayı bana verdi: \"Bir gün sen bulursun\" dedi.",
        face: "sad",
        options: [
          { text: "Bulursanız ilk ona mı haber vereceksiniz?", to: "lost" },
          { text: "Ben de gözümü açık tutarım, söz.", to: "promise", effect: { happy: 0.2, flag: "promised", note: "Rüya Yolcusu Defne, dedesinin haritasındaki Rüya İstasyonu'nu arıyor", icon: "🗺️", resume: "later" } },
        ],
      },
      lost: {
        say: "Keşke verebilsem. Geçen kış kaybettik onu. Bu yolculuk biraz da onun yerine.",
        face: "sad",
        options: [
          { text: "Başınız sağ olsun. Bu trende yalnız değilsiniz.", to: "promise2", effect: { happy: 0.25, flag: "promised", note: "Rüya Yolcusu Defne, dedesinin haritasındaki Rüya İstasyonu'nu arıyor", icon: "🗺️", resume: "later" } },
          { text: "Geçmişte kalanı bırakmak lazım bazen.", to: "hurt", effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      promise: { say: "Sağ olun kaptan. Bir durakta tabela görürseniz bana seslenin, olur mu?", face: "happy", end: true },
      promise2: { say: "Bunu duymak iyi geldi. Durak tabelalarına birlikte bakarız o zaman.", face: "happy", end: true },
      hurt: { say: "Belki. Ama ben henüz hazır değilim. İzin verirseniz biraz pencereden bakayım.", face: "sad", end: true },
      doubt: {
        say: "Uydurmuş olabilir, evet. Ama dedem bir çizgiyi bile boşuna çekmezdi.",
        face: "neutral",
        options: [
          { text: "Haritaya bir bakabilir miyim?", to: "map" },
          { text: "Haklısınız, ona güvenmek lazım.", to: "promise", effect: { happy: 0.15, flag: "promised", note: "Rüya Yolcusu Defne, dedesinin haritasındaki Rüya İstasyonu'nu arıyor", icon: "🗺️", resume: "later" } },
        ],
      },
      map: {
        say: "Bakın, ray çizgisi son duraktan sonra da devam ediyor. Kenarına kurşun kalemle \"bulutların ardında\" yazmış.",
        face: "surprised",
        options: [
          { text: "Bulutların ardı… Bu hat bulutlardan da geçiyor.", to: "promise", effect: { happy: 0.2, flag: "promised", note: "Rüya Yolcusu Defne, dedesinin haritasındaki Rüya İstasyonu'nu arıyor", icon: "🗺️", resume: "later" } },
          { text: "Kurşun kalem silinir, pek güvenmeyin.", to: "dismissMap", effect: { happy: -0.1 } },
        ],
      },
      dismissMap: { say: "Silinmesin diye on yıldır bu dosyada saklıyorum zaten.", face: "neutral", end: true },
      dismiss: { say: "Haritacı torunuyum kaptan, haritada olmayan yerleri iyi bilirim. Neyse, iyi yolculuklar.", face: "angry", end: true },
      cloudsSeen: {
        say: "Nerede? … Evet! Yarısı sise gömülmüş bir tabela. Harfler tıpkı dedemin el yazısı!",
        face: "surprised",
        options: [
          { text: "Hemen bir fotoğrafını çekin.", to: "photo", effect: { happy: 0.2, prisms: 2, flag: "foundSign", note: "Defne bulutların arasında Rüya İstasyonu tabelasını gördü", icon: "☁️", resume: "later" } },
          { text: "Belki sadece bir gölgedir.", to: "shadow", effect: { happy: -0.05 } },
        ],
      },
      photo: { say: "Çektim! Bulanık ama orada. Şu iki prizma sizin kaptan; dedem olsa o da teşekkür ederdi.", face: "happy", end: true },
      shadow: { say: "Gölge de olsa bir işaret. Bu kadarı bile bana yeter.", face: "neutral", end: true },
      later: {
        say: "Kaptan! Haritanın arkasında bir not daha varmış. Sizinle konuştuktan sonra fark ettim.",
        face: "happy",
        options: [
          { text: "Tabelayı gördük ya, sırada ne var?", to: "laterSign", if: { flag: "foundSign" } },
          { text: "Notta ne yazıyor?", to: "laterNote", if: { notFlag: "foundSign" } },
          { text: "Şimdi işim var, sonra konuşalım.", effect: { resume: "later" } },
        ],
      },
      laterSign: {
        say: "Son durağı mürekkeple yazdım. Dedemin yarım bıraktığı haritayı ben tamamladım.",
        face: "happy",
        end: true,
        done: true,
        effect: { happy: 0.2, prisms: 1, note: "Defne dedesinin haritasını tamamladı", icon: "🗺️" },
      },
      laterNote: {
        say: "\"Yolcusu iyi kalpliyse istasyon kendini gösterir.\" Galiba siz de onlardansınız kaptan.",
        face: "happy",
        end: true,
        done: true,
        effect: { happy: 0.15, note: "Defne dedesinin haritasındaki son notu okudu", icon: "📜" },
      },
    },
  },

  // ------------------------------------------------------------------ Uykucu (Selim)
  {
    id: "dreamer",
    name: "Uykucu",
    bio: "Selim, Bursa'da yirmi yıl gece fırıncılığı yaptı ve geceleri uyumayı unuttu. Yalnızca Rüya Treni'nin sallantısında uyuyabiliyor; bir kez gün doğumunu uyanık görmek istiyor.",
    mood: "sleepy",
    greetings: ["Günaydın kaptan, ya da iyi geceler, hangisiyse.", "Dün gece yine rüya gördüm, sayenizde.", "Simit borcum duruyor, unutmadım."],
    refuse: ["Hımm… birazdan kaptan…", "Uyku bastırdı, sonra konuşalım.", "Zzz…"],
    nodes: {
      start: {
        say: "Hı? Kusura bakmayın kaptan, gözüm dalmış. Bu trenin sallantısı beşik gibi.",
        face: "sleepy",
        options: [
          { text: "Sorun değil, rahatınıza bakın. Yorgun musunuz?", to: "tired" },
          { text: "Pijamayla mı yolculuk ediyorsunuz?", to: "pajama" },
          { text: "Pencereye bakın, yıldızlar çok yakın.", to: "stars", if: { biome: "cosmic" } },
          { text: "Uyanık durun, birazdan bilet kontrolü var.", to: "strict", effect: { happy: -0.1, cooldown: 45 } },
        ],
      },
      tired: {
        say: "Yirmi yıl gece fırınında çalıştım. Herkes uyurken hamur yoğurdum; şimdi gece gözüme uyku girmiyor.",
        face: "sad",
        options: [
          { text: "Yirmi yıl mı! Hangi fırındaydınız?", to: "bakery" },
          { text: "Buna bir doktor çare bulamadı mı?", to: "doctor" },
        ],
      },
      bakery: {
        say: "Bursa'da, Tophane'de. Sabah ezanından önce ilk simit benim elimden çıkardı. Kokusu hâlâ burnumda.",
        face: "happy",
        options: [
          { text: "Sizin simitlerinizi tatmak isterdim.", to: "simit", effect: { happy: 0.2, flag: "simit", note: "Uykucu Selim yirmi yıl Bursa'da gece fırıncılığı yapmış", icon: "🥯", resume: "later" } },
          { text: "Gece çalışmak sağlığa zararlı, iyi ki bırakmışsınız.", to: "retire" },
        ],
      },
      simit: { say: "Ah, keşke cebimde olsaydı. Bir dahakine söz. Şimdi izin verirseniz biraz kestireyim.", face: "happy", end: true },
      retire: { say: "Ben fırını bıraktım ama gece beni bırakmadı. Neyse, bu tren iyi geliyor. İyi geceler kaptan.", face: "sleepy", end: true },
      doctor: {
        say: "Gittim, ilaç verdiler. Uyuttu ama rüya göstermedi. Ben rüyalı uykuyu özledim.",
        face: "sad",
        options: [
          { text: "Bu trende rüya bol, belki burada bulursunuz.", to: "hope", effect: { happy: 0.2, flag: "hope", note: "Selim Rüya Treni'nde rüyalı bir uyku arıyor", icon: "😴", resume: "later" } },
          { text: "Rüya görmeseniz de uyuyorsunuz ya, dert etmeyin.", to: "cold", effect: { happy: -0.1, cooldown: 60 } },
        ],
      },
      hope: { say: "Haklısınız. Dün gece burada üç yıl sonra ilk kez rüya gördüm: fırının önüne kar yağıyordu.", face: "happy", end: true },
      cold: { say: "Siz de herkes gibi konuştunuz. Peki, ben gözlerimi kapatayım.", face: "sad", end: true },
      pajama: {
        say: "Rahat olsun diye. Nasılsa nereye otursam uyuyorum, takım elbise boşuna kırışıyor.",
        face: "happy",
        options: [
          { text: "Mantıklı. Şapkanız da çok yakışmış.", to: "hat" },
          { text: "Yine de trende biraz özen gösterseniz…", to: "strict2", effect: { happy: -0.1 } },
        ],
      },
      hat: {
        say: "Annem örmüştü. \"Başın sıcak olursa rüyan tatlı olur\" derdi. Kırk yıldır bu şapkayla uyuyorum.",
        face: "happy",
        options: [
          { text: "Anneniz haklı. Peki neden bu kadar yorgunsunuz?", to: "tired" },
          { text: "Size bir battaniye getireyim mi?", to: "blanketOffer", effect: { happy: 0.15 } },
        ],
      },
      blanketOffer: { say: "Çok naziksiniz. Ama şu yastık bana yeter, siz başkalarına bakın.", face: "happy", end: true },
      strict: { say: "Bilet cebimde kaptan, uyurken de alabilirsiniz. Lütfen bağırmayın…", face: "angry", end: true },
      strict2: { say: "Pijama da bir kıyafettir. Neyse, sizi anlıyorum.", face: "neutral", end: true },
      stars: {
        say: "Hıı… Doğru. Fırından çıkınca gökyüzü böyle olurdu ama ben hep yorgunluktan bakamazdım.",
        face: "surprised",
        options: [
          { text: "Şimdi bakın, acele yok.", to: "starsWatch", effect: { happy: 0.25, prisms: 1, flag: "stars", note: "Selim yıldızları ilk kez uyanıkken izledi", icon: "✨", resume: "later" } },
          { text: "Yine de uyumayın, bilet kontrolü var.", to: "strict", effect: { happy: -0.1 } },
        ],
      },
      starsWatch: { say: "Bir yıldız kaydı! Yıllar sonra ilk dileğimi tuttum. Size de bir prizma, paylaşalım.", face: "happy", end: true },
      later: {
        say: "Kaptan, dün gece bir şey oldu: uyudum, rüya gördüm ve güneş doğarken uyanıktım.",
        face: "happy",
        options: [
          { text: "Ne güzel! Güneş nasıldı?", to: "sunrise" },
          { text: "Demek bu tren gerçekten iyi geliyor.", to: "sunrise2" },
        ],
      },
      sunrise: {
        say: "Fırın ateşi gibi turuncuydu. Yirmi yıl sırtımı döndüğüm şeymiş meğer. Teşekkür ederim.",
        face: "happy",
        end: true,
        done: true,
        effect: { happy: 0.2, prisms: 1, note: "Selim yıllar sonra gün doğumunu uyanık izledi", icon: "🌅" },
      },
      sunrise2: {
        say: "Tren de iyi geliyor, siz de. Sağ olun kaptan. Şimdi gönül rahatlığıyla bir şekerleme yapabilirim.",
        face: "happy",
        end: true,
        done: true,
        effect: { happy: 0.15, note: "Selim nihayet huzurla uyuyabiliyor", icon: "😴" },
      },
    },
  },

  // ------------------------------------------------------------------ Kitap Kurdu (Kemal Bey)
  {
    id: "reader",
    name: "Kitap Kurdu",
    bio: "Kemal Bey, Eskişehir'de otuz beş yıl edebiyat öğretmenliği yaptı. 1991'de öğrencisi Aylin'e ödünç verdiği roman son yaprağı yırtık geri döndü; sonunu hiç okumadı, Aylin'i de bir daha görmedi.",
    mood: "neutral",
    greetings: ["Son sayfayı yazmaya başladım kaptan.", "Okuma lambası artık yanıyor, sağ olun.", "İyi bir kitap gibi, iyi bir yolculuk da yavaş biter."],
    refuse: ["Bir paragrafım kaldı, sonra konuşalım.", "Şu an kitabın içindeyim kaptan.", "Az sonra, lütfen."],
    nodes: {
      start: {
        say: "Pardon kaptan, bu vagonda okuma lambası yanmıyor mu? Tam son bölüme geldim de.",
        face: "neutral",
        options: [
          { text: "Lambayı hemen kontrol ederim. Ne okuyorsunuz?", to: "book" },
          { text: "Gözlükle bile bu ışıkta okuyorsunuz, maşallah.", to: "glasses" },
          { text: "Pencereye bakın, dışarısı baştan sona kütüphane.", to: "library", if: { biome: "library" } },
          { text: "Trende kitap okumak mide bulandırır, bırakın bence.", to: "rude", effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      book: {
        say: "\"Saatleri Ayarlama Enstitüsü.\" Otuz yıldır son sayfasını arıyorum, çünkü benim kitabımda o sayfa yok.",
        face: "sad",
        options: [
          { text: "Son sayfa nasıl kayboldu?", to: "lost" },
          { text: "Sonunu başka bir baskıdan okumadınız mı?", to: "edition" },
        ],
      },
      lost: {
        say: "1991'de öğrencim Aylin'e ödünç verdim. Kitap geri geldi ama son yaprağı yırtılmıştı. Aylin de bir daha okula gelmedi.",
        face: "sad",
        options: [
          { text: "Aylin'e ne oldu, biliyor musunuz?", to: "aylin" },
          { text: "Belki o yaprağı size bir şey anlatmak için yırttı.", to: "clue" },
        ],
      },
      aylin: {
        say: "Ailesi Almanya'ya taşınmış dediler. Hep merak ettim: Kitabı sevdi mi, o yaprağı neden aldı?",
        face: "sad",
        options: [
          { text: "Belki bir gün bu trende karşılaşırsınız.", to: "hopeA", effect: { happy: 0.2, flag: "hope", note: "Kitap Kurdu Kemal Bey, eski öğrencisi Aylin'i ve kitabın son sayfasını arıyor", icon: "📖", resume: "later" } },
          { text: "Otuz yıl geçmiş, artık unutun bence.", to: "forget", effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      hopeA: { say: "Rüya Treni bu, değil mi? Burada her şey olabilir. Sağ olun kaptan, umudumu tazelediniz.", face: "happy", end: true },
      forget: { say: "Bir öğretmen öğrencisini unutmaz kaptan. Ama haklı olabilirsiniz, yoruldum.", face: "sad", end: true },
      clue: {
        say: "Hiç böyle düşünmemiştim… Arka kapakta kurşun kalemle bir harf var: A. Demek bir şey söylemek istemiş.",
        face: "surprised",
        options: [
          { text: "Harfin yanında başka bir iz var mı?", to: "mark", effect: { happy: 0.15, flag: "clue", note: "Kemal Bey kitabın arka kapağında Aylin'in bıraktığı bir iz buldu", icon: "🔎", resume: "later" } },
          { text: "Bence bu harfe fazla anlam yüklüyorsunuz.", to: "forget", effect: { happy: -0.1 } },
        ],
      },
      mark: { say: "Bir de küçücük bir çizim var: tren rayları. Kaptan, galiba bu kitap beni bu trene getirmek içinmiş.", face: "surprised", end: true },
      edition: {
        say: "Okudum tabii, nasıl bittiğini biliyorum. Ama benim kitabımın sonu başka; o son Aylin'de kaldı.",
        face: "neutral",
        options: [
          { text: "Aylin kim?", to: "lost" },
          { text: "Anlıyorum, bazı kitaplar insana özeldir.", to: "lost" },
        ],
      },
      glasses: {
        say: "Kırk yıl tahtaya, defterlere eğildim, gözlerim yarı yarıya gitti. Ama kitaba eğilmekten vazgeçmem.",
        face: "happy",
        options: [
          { text: "Ne öğretiyordunuz?", to: "teacher" },
          { text: "Lambayı açayım, gözünüz yorulmasın.", to: "lamp", effect: { happy: 0.15 } },
        ],
      },
      teacher: {
        say: "Edebiyat. Eskişehir'de otuz beş yıl. En sevdiğim öğrencim Aylin'di; kitabımın son sayfası da onda kaldı.",
        face: "neutral",
        options: [
          { text: "Son sayfa mı? Anlatın.", to: "lost" },
          { text: "Öğrencileriniz şanslıymış.", to: "lamp", effect: { happy: 0.15 } },
        ],
      },
      lamp: { say: "Teşekkür ederim. Işıkta harfler daha bir uslu duruyor.", face: "happy", end: true },
      library: {
        say: "Aman Allah'ım… Bu kadar kitap! Kaptan, belki şu raflardan birinde o son sayfa duruyordur!",
        face: "surprised",
        options: [
          { text: "Pencereden rafları birlikte tarayalım.", to: "libSearch", effect: { happy: 0.2, prisms: 1, flag: "clue", note: "Kemal Bey kütüphane biyomunda rafları taradı", icon: "📚", resume: "later" } },
          { text: "Tren durmaz ama, boşuna heyecanlanmayın.", to: "libNo", effect: { happy: -0.1 } },
        ],
      },
      libSearch: { say: "Şurada, mavi ciltli! Bizim baskının aynısı, sırtında \"A.\" yazıyor gibi. Bu prizma uğurunuz olsun.", face: "happy", end: true },
      libNo: { say: "Haklısınız, heyecanlanmamak lazım. Ama insan yine de bakıyor.", face: "neutral", end: true },
      rude: { say: "Elli yıldır trende okurum, midem alışkın. Siz işinize bakın lütfen.", face: "angry", end: true },
      later: {
        say: "Kaptan, dün gece rüyamda Aylin'i gördüm. Bana yırtık sayfayı uzattı, üstünde tek bir cümle vardı.",
        face: "surprised",
        options: [
          { text: "Ne yazıyordu?", to: "laterRead" },
          { text: "Belki sadece bir rüyaydı.", to: "laterDream" },
        ],
      },
      laterRead: {
        say: "\"Hocam, sonunu siz yazın.\" Otuz yıl bekledim; meğer sonu bana bırakmış. Artık yazabilirim.",
        face: "happy",
        end: true,
        done: true,
        effect: { happy: 0.2, prisms: 1, note: "Kemal Bey kitabın sonunu kendisi yazmaya karar verdi", icon: "✍️" },
      },
      laterDream: {
        say: "Bu trende rüyayla gerçek arasında pek fark kalmadı kaptan. Ben buna inanmayı seçiyorum.",
        face: "happy",
        end: true,
        done: true,
        effect: { happy: 0.1, note: "Kemal Bey, Aylin'in rüyadaki mesajına inanıyor", icon: "📖" },
      },
    },
  },

  // ------------------------------------------------------------------ Gezgin (Ali Rıza)
  {
    id: "wanderer",
    name: "Gezgin",
    bio: "Ali Rıza, Kayserili bir çoban. Küçük kardeşi Hasan'la Kızılırmak'ın denize döküldüğü yeri birlikte göreceklerine söz vermişlerdi. Hasan öldü; sözünü tutmak için mataraya ırmak suyu doldurup yola düştü.",
    mood: "happy",
    greetings: ["Hasan'ın suyu yerini buldu, içim rahat.", "Ayaklarım dinlendi kaptan, sağ olun.", "Yol uzun ama yoldaş iyi."],
    refuse: ["Biraz soluklanayım kaptan.", "Dua ediyorum, sonra konuşalım.", "Şimdi değil evladım."],
    nodes: {
      start: {
        say: "Selamünaleyküm kaptan. Yürümekten ayaklarım şişti, bu tren Allah'ın bir lütfu oldu.",
        face: "happy",
        options: [
          { text: "Aleykümselam. Nereden yürüyorsunuz?", to: "walk" },
          { text: "Mataranız ağır görünüyor, içinde ne var?", to: "flask" },
          { text: "Dışarısı çöl, suyunuz yetiyor mu?", to: "desert", if: { biome: "desert" } },
          { text: "Pabuçlarınız çamur içinde, vagonu kirletmeyin.", to: "rude", effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      walk: {
        say: "Kayseri'den. Kızılırmak'ın kıyısını takip ediyorum; denize döküldüğü yere kadar gideceğim.",
        face: "neutral",
        options: [
          { text: "Neden yürüyerek? Çok uzun bir yol bu.", to: "why" },
          { text: "Bafra'ya kadar mı? Oranın deltası çok güzeldir.", to: "delta" },
        ],
      },
      why: {
        say: "Küçük kardeşim Hasan'la söz vermiştik: Irmağın denize kavuştuğu yeri birlikte görecektik. Hasan geçen bahar öldü.",
        face: "sad",
        options: [
          { text: "Allah rahmet eylesin. Sözü onun için tutuyorsunuz.", to: "vow", effect: { happy: 0.2, flag: "vow", note: "Gezgin Ali Rıza, kardeşi Hasan'a verdiği sözü tutmak için denize yürüyor", icon: "🌊", resume: "later" } },
          { text: "Ölmüş birine verilen söz bağlamaz ki.", to: "harsh", effect: { happy: -0.2, cooldown: 75 } },
        ],
      },
      vow: { say: "Evet. Matarama ırmağın ilk suyunu doldurdum; Hasan'ın payı. Denize ben dökeceğim.", face: "sad", end: true },
      harsh: { say: "Bağlar kaptan. Söz, ölüye de diriye de borçtur. Bunu bilmeyen yolu da bilmez.", face: "angry", end: true },
      delta: {
        say: "Hasan da hep \"Bafra'da kuşlar gökyüzünü kapatırmış\" derdi. Hiç göremedi ama.",
        face: "sad",
        options: [
          { text: "Hasan kim?", to: "why" },
          { text: "Siz onun yerine de görürsünüz.", to: "vow", effect: { happy: 0.2, flag: "vow", note: "Gezgin Ali Rıza, kardeşi Hasan'a verdiği sözü tutmak için denize yürüyor", icon: "🌊", resume: "later" } },
        ],
      },
      flask: {
        say: "Kızılırmak'ın suyu. Doğduğu yerden, Kızıldağ'dan doldurdum. Denize kavuşturacağım.",
        face: "neutral",
        options: [
          { text: "Neden ırmağın suyunu taşıyorsunuz?", to: "why" },
          { text: "Su ağırdır, yarısını döküp hafifleyin.", to: "spill", effect: { happy: -0.1 } },
        ],
      },
      spill: { say: "Bu su hafif kaptan, ama yükü ağır. Bir damlasını bile dökmem.", face: "neutral", end: true },
      desert: {
        say: "Yetiyor da bu sıcakta insanın içi kuruyor. Matarama dokunmam, o başkasının hakkı.",
        face: "neutral",
        options: [
          { text: "Size bir bardak su getireyim, matara kalsın.", to: "water", effect: { happy: 0.25, prisms: 1, flag: "water", note: "Ali Rıza'ya çölde su ikram edildi", icon: "💧", resume: "later" } },
          { text: "Kimin hakkı peki?", to: "why" },
        ],
      },
      water: { say: "Allah razı olsun evladım. Şu prizmayı yolda bir çobandan almıştım, sende dursun.", face: "happy", end: true },
      rude: { say: "Toprağın çamuru kir sayılmaz kaptan. Ama haklısınız, silkeleyeyim.", face: "angry", end: true },
      later: {
        say: "Kaptan, tren denize yaklaşıyor mu? Rüyamda Hasan \"Acele etme ağabey\" dedi.",
        face: "neutral",
        options: [
          { text: "Pencereye bakın, deniz tam karşımızda!", to: "laterSea", if: { biome: "ocean" } },
          { text: "Henüz değil ama yakında, söz veriyorum.", to: "laterWait", effect: { resume: "later" } },
        ],
      },
      laterSea: {
        say: "Deniz… Hasan, görüyor musun? Pencereyi aralayıp suyu döktüm. Söz yerini buldu.",
        face: "happy",
        end: true,
        done: true,
        effect: { happy: 0.3, prisms: 2, note: "Ali Rıza mataradaki ırmak suyunu denize döktü", icon: "🌊" },
      },
      laterWait: { say: "Acele etmiyorum. Kırk gün yürüdüm, birkaç durak daha beklerim. Hasan da öyle diyor.", face: "neutral", end: true },
    },
  },

  // ------------------------------------------------------------------ Örgücü Nine (Hatice Nine)
  {
    id: "grandma",
    name: "Örgücü Nine",
    bio: "Hatice Nine, Rizeli. Hamburg'da okuyan torunu Emre'yi üç yıldır göremedi; her gün özlemi kadar uzayan bir atkı örüyor, her sırasına da bir dua işliyor.",
    mood: "happy",
    greetings: ["Gel bakayım, üşüdün mü yavrum?", "Emre aradı, atkıyı çok sevmiş!", "Şu ilmeği tutar mısın evladım?"],
    refuse: ["Sayıyorum evladım, şaşırtma beni.", "Az sonra, şu sırayı bitireyim.", "Şimdi olmaz yavrum."],
    nodes: {
      start: {
        say: "Gel evladım, gel şöyle otur. Şu yumağı tutar mısın, ilmek kaçıyor.",
        face: "happy",
        options: [
          { text: "Tabii nineciğim. Ne örüyorsunuz?", to: "scarf" },
          { text: "Şişleri trende kullanmak tehlikeli değil mi?", to: "needles" },
          { text: "Dışarısı buz gibi, örgünün tam zamanı.", to: "ice", if: { biome: "ice" } },
          { text: "Görevdeyim nine, yumak tutamam.", to: "busy", effect: { happy: -0.1, cooldown: 45 } },
        ],
      },
      scarf: {
        say: "Torunum Emre'ye atkı. Hamburg'da okuyor, telefonda \"Babaanne, burası çok soğuk\" dedi.",
        face: "happy",
        options: [
          { text: "Ne güzel. Emre'yi en son ne zaman gördünüz?", to: "emre" },
          { text: "Atkı epey uzamış ama, bitmiyor mu?", to: "long" },
        ],
      },
      emre: {
        say: "Üç yıl oldu. Bayramda gelecekti, gelemedi. Ben de her gün bir karış örüyorum, özlemim kadar uzasın.",
        face: "sad",
        options: [
          { text: "Bitince ben postaya veririm, söz.", to: "post", effect: { happy: 0.25, flag: "post", note: "Örgücü Nine Hatice, Hamburg'daki torunu Emre'ye atkı örüyor", icon: "🧶", resume: "later" } },
          { text: "Gençler artık atkı takmıyor ama nine.", to: "young", effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      post: { say: "Sen ne iyi evlatsın. Al şu fındığı, Rize'den getirdim. Atkı bitince seni çağırırım.", face: "happy", end: true },
      young: { say: "Takmasın, dolabında dursun. Babaannesinin kokusu sinsin, o bana yeter.", face: "sad", end: true },
      long: {
        say: "Uzadı, çünkü sökmeye kıyamıyorum. Her sırasının içinde bir dua var.",
        face: "neutral",
        options: [
          { text: "Hangi duaları ördünüz?", to: "prayers" },
          { text: "Söküp baştan örseniz daha düzgün olur.", to: "unravel", effect: { happy: -0.1 } },
        ],
      },
      prayers: {
        say: "Sağlık, uğurlu yol, bir de kısmet. Emre otuzuna girdi, hâlâ bekâr. Aman ona söyleme!",
        face: "happy",
        options: [
          { text: "Söz, aramızda kalacak.", to: "secret", effect: { happy: 0.2, flag: "secret", note: "Hatice Nine'nin sırrı: atkının her sırası Emre için bir dua", icon: "🧶", resume: "later" } },
          { text: "Emre'yi en son ne zaman gördünüz?", to: "emre" },
        ],
      },
      secret: { say: "Sen sır tutarsın, yüzünden belli. Şu ilmeği de tut… tamam, kaçmadı.", face: "happy", end: true },
      unravel: { say: "Sökmek kolay evladım, örmek zor. Sen işine bak, ben ilmeğime.", face: "angry", end: true },
      needles: {
        say: "Elli yıldır örüyorum, şiş elimden kaçmaz. Senin dümen elinden kaçmasın yeter.",
        face: "happy",
        options: [
          { text: "Haklısınız. Ne örüyorsunuz peki?", to: "scarf" },
          { text: "Yine de dikkatli olun lütfen.", to: "careful", effect: { happy: 0.05 } },
        ],
      },
      careful: { say: "Olurum, olurum. Annen de böyle titiz miydi senin?", face: "happy", end: true },
      ice: {
        say: "Bak sen! Soğuk gelince örgü de hızlanıyor. Al şu yün eldivenleri, ellerin buz kesmesin.",
        face: "happy",
        options: [
          { text: "Çok teşekkür ederim nine, sıcacıklar.", to: "gloves", effect: { happy: 0.2, prisms: 1, flag: "gloves", note: "Hatice Nine buz biyomunda kaptana eldiven verdi", icon: "🧤", resume: "later" } },
          { text: "Gerek yok, eldivenim var.", to: "declined", effect: { happy: -0.05 } },
        ],
      },
      gloves: { say: "Giy de göreyim. Hah şöyle! Emre için örmüştüm, ama o gelene kadar sen giy.", face: "happy", end: true },
      declined: { say: "Peki evladım, inat etmeyelim. Çantamda dursunlar o zaman.", face: "neutral", end: true },
      busy: { say: "Peki peki, koş işine. Ama yorulursan bu koltuk senin.", face: "neutral", end: true },
      later: {
        say: "Evladım! Atkı bitti, hem de tam Emre'nin boyu kadar. Postaya verme sözün duruyor mu?",
        face: "happy",
        options: [
          { text: "Duruyor nine, ilk durakta postaya veriyorum.", to: "laterPost" },
          { text: "Belki Emre'ye kendiniz götürürsünüz?", to: "laterGo" },
        ],
      },
      laterPost: {
        say: "Sağ ol yavrum. İçine bir de not koydum: \"Kaptanın eli değdi, uğurludur.\"",
        face: "happy",
        end: true,
        done: true,
        effect: { happy: 0.2, prisms: 2, note: "Hatice Nine'nin atkısı Hamburg'a postalanacak", icon: "📦" },
      },
      laterGo: {
        say: "Kendim mi? … Hamburg trenine binerim dersin? Belki binerim. İçim kıpır kıpır oldu.",
        face: "surprised",
        end: true,
        done: true,
        effect: { happy: 0.25, note: "Hatice Nine torununu görmeye gitmeyi düşünüyor", icon: "🧳" },
      },
    },
  },

  // ------------------------------------------------------------------ Telaşlı Memur (Nazım Bey)
  {
    id: "businessman",
    name: "Telaşlı Memur",
    bio: "Nazım Bey, Ankara'da otuz bir yıl tapu memurluğu yaptı ve bir gün bile geç kalmadı. Dün emekli oldu. Çantasında, 1998'deki okul gösterisini kaçırdığı kızı Zeynep'e yazıp hiç göndermediği bir mektup var.",
    mood: "surprised",
    greetings: ["Saatime bakmıyorum artık kaptan, inanır mısınız?", "Pazar kahvaltısına ne götürsem dersiniz?", "İyi günler. Bugün hiç acelem yok."],
    refuse: ["Bir dakika kaptan, hesap yapıyorum.", "Şimdi değil, lütfen.", "Kafam karışık, sonra konuşalım."],
    nodes: {
      start: {
        say: "Kaptan, saat kaç? Saatim durdu galiba. Geç kalıyorum!",
        face: "surprised",
        options: [
          { text: "Sakin olun. Nereye yetişmeniz gerekiyor?", to: "where" },
          { text: "Çantanız tıka basa dolu, iş mi götürüyorsunuz?", to: "briefcase" },
          { text: "Bakın, dışarıda yüzlerce saat var.", to: "time", if: { biome: "time" } },
          { text: "Koridorda koşturmayın, yolcuları rahatsız ediyorsunuz.", to: "rude", effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      where: {
        say: "Bilmiyorum, mesele de bu. Dün emekli oldum. Otuz bir yıl tapu dairesinde bir gün bile geç kalmadım.",
        face: "neutral",
        options: [
          { text: "Tebrikler! Peki şimdi neden telaşlısınız?", to: "habit" },
          { text: "Otuz bir yıl mı? Hiç izin almadınız mı?", to: "leave" },
        ],
      },
      habit: {
        say: "Alışkanlık. Saat dokuzu gösterince elim ayağım titriyor, yetişmem gereken bir yer varmış gibi.",
        face: "sad",
        options: [
          { text: "Belki artık yetişmeniz gereken yer başkadır.", to: "leave" },
          { text: "Kendinize bir uğraş bulun, geçer.", to: "hobby", effect: { happy: -0.05 } },
        ],
      },
      hobby: { say: "Uğraş… Pul biriktirmeyi denedim, damga basmak gibi geldi. Belki başka bir şey bulurum.", face: "neutral", end: true },
      leave: {
        say: "Hiç almadım. Kızım Zeynep'in okul gösterisi 1998'deydi; ben dosya yetiştiriyordum. Hâlâ aklımdan çıkmaz.",
        face: "sad",
        options: [
          { text: "Zeynep'e bunu hiç söylediniz mi?", to: "zeynep" },
          { text: "Herkes işini yapıyordu, kendinizi suçlamayın.", to: "excuse" },
        ],
      },
      zeynep: {
        say: "Söyleyemedim. Çantamda ona yazdığım bir mektup var, yirmi yıldır taşıyorum.",
        face: "sad",
        options: [
          { text: "Belki göndermenin zamanı gelmiştir.", to: "send", effect: { happy: 0.2, flag: "letter", note: "Telaşlı Memur Nazım Bey, kızı Zeynep'e yirmi yıllık bir mektup taşıyor", icon: "✉️", resume: "later" } },
          { text: "Yirmi yıl sonra mektup tuhaf kaçar.", to: "tooLate", effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      send: { say: "Belki de… Bu sefer geç kalmamak lazım, değil mi kaptan? İlk durakta pulunu alırım.", face: "neutral", end: true },
      tooLate: { say: "Tuhaf kaçar, haklısınız. O yüzden yirmi yıldır çantada duruyor zaten.", face: "sad", end: true },
      excuse: {
        say: "Herkes işini yapıyordu, evet. Ama Zeynep sahnede gözleriyle beni aradı, ben yoktum.",
        face: "sad",
        options: [
          { text: "Bunu ona anlatabilirsiniz.", to: "zeynep" },
          { text: "Geçmişi değiştiremeyiz.", to: "tooLate" },
        ],
      },
      briefcase: {
        say: "Damgalar, mühür, kırk tane ataç. Emekli oldum ama bırakamadım işte. Bir de… bir mektup.",
        face: "neutral",
        options: [
          { text: "Mektup kime yazılmış?", to: "zeynep" },
          { text: "Damga mı? Bana da bir tane basar mısınız?", to: "stamp", effect: { happy: 0.15, prisms: 1, note: "Nazım Bey kaptanın defterine \"Onaylanmıştır\" damgası bastı", icon: "📮" } },
        ],
      },
      stamp: { say: "\"Onaylanmıştır!\" İşte. Otuz bir yılın en keyifli damgası bu oldu kaptan.", face: "happy", end: true },
      time: {
        say: "Ne kadar çok saat… Hepsi başka bir vakti gösteriyor. Demek ki hiçbir yere geç kalmış değilim.",
        face: "surprised",
        options: [
          { text: "Aynen öyle. Biraz oturup dinlenin.", to: "timeRest", effect: { happy: 0.25, prisms: 1, flag: "calm", note: "Nazım Bey saatler biyomunda telaşını bıraktı", icon: "🕰️", resume: "later" } },
          { text: "Yine de saatinizi ayarlayın, belli olmaz.", to: "timeSet", effect: { happy: -0.05 } },
        ],
      },
      timeRest: { say: "Oturuyorum. Bakın, ilk kez saate bakmadan oturuyorum. Şu prizma sizin kaptan.", face: "happy", end: true },
      timeSet: { say: "Ayarladım… Ama içim yine de daraldı.", face: "sad", end: true },
      rude: { say: "Özür dilerim. Otuz bir yıldır koşuyorum, durmayı bilmiyorum.", face: "sad", end: true },
      later: {
        say: "Kaptan, size bir şey söylemem lazım. Dün gece Zeynep'i aradım.",
        face: "surprised",
        options: [
          { text: "Ne dedi?", to: "laterCall" },
          { text: "Mektubu da gönderdiniz mi?", to: "laterLetter" },
        ],
      },
      laterCall: {
        say: "\"Baba, sesin ne kadar sakin\" dedi. Pazar günü kahvaltıya çağırdı. Bu sefer erkenden gideceğim.",
        face: "happy",
        end: true,
        done: true,
        effect: { happy: 0.25, prisms: 1, note: "Nazım Bey, kızı Zeynep'le pazar kahvaltısında buluşacak", icon: "☕" },
      },
      laterLetter: {
        say: "Gönderdim. Pulunu kendim yapıştırdım, damgayı postacı bastı. Hayatımda ilk kez başkasının damgası.",
        face: "happy",
        end: true,
        done: true,
        effect: { happy: 0.2, note: "Nazım Bey yirmi yıllık mektubu postaladı", icon: "✉️" },
      },
    },
  },

  // ------------------------------------------------------------------ Bereli Ressam (Cemal)
  {
    id: "painter",
    name: "Bereli Ressam",
    bio: "Cemal, 1974'te Paris'te resim okurken eşi Leyla'yla tanıştı. Leyla'yı beş yıl önce kaybetti; o günden beri mavi boya tüpünü açamıyor. Onun göz rengini bulup portresini yapmak istiyor.",
    mood: "happy",
    greetings: ["Bonjour kaptan! Bugün ışık çok güzel.", "Portre ilerliyor, gözler artık gülüyor.", "Size bir eskiz borcum var, unutmadım."],
    refuse: ["Bir fırça darbesi kaldı kaptan.", "Işık kaçmasın, sonra konuşalım.", "Şimdi değil, ilham geldi."],
    nodes: {
      start: {
        say: "Kaptan, şu pencereden vuran ışığı görüyor musunuz? Treni bir dakika durdurabilir miyiz? Şaka, şaka.",
        face: "happy",
        options: [
          { text: "Ne çiziyorsunuz?", to: "painting" },
          { text: "Paletinizde hiç mavi yok, dikkatimi çekti.", to: "blue" },
          { text: "Dışarısı çiçek bahçesi, renkler tam size göre.", to: "garden", if: { biome: "garden" } },
          { text: "Boyalar koltuğa bulaşmasın lütfen.", to: "rude", effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      painting: {
        say: "Yolculuğu. Her durakta bir eskiz. Ama asıl çizmek istediğim şeyi kırk yıldır çizemedim.",
        face: "neutral",
        options: [
          { text: "Neyi çizemiyorsunuz?", to: "eyes" },
          { text: "Kırk yıl çok uzun. Neden olmadı?", to: "eyes" },
        ],
      },
      eyes: {
        say: "Karım Leyla'nın göz rengini. Ne mavi ne yeşil. 1974'te Paris'te tanıştık; hiçbir boya tüpünde o renk yok.",
        face: "sad",
        options: [
          { text: "Leyla Hanım şimdi nerede?", to: "leyla" },
          { text: "Belki renkleri karıştırarak bulursunuz.", to: "mix" },
        ],
      },
      leyla: {
        say: "Beş yıl önce kaybettim. O günden beri paletimde mavi yok, başka renklerle avunuyorum.",
        face: "sad",
        options: [
          { text: "Başınız sağ olsun. Onu anlatmak ister misiniz?", to: "tell", effect: { happy: 0.2, flag: "told", note: "Bereli Ressam Cemal, eşi Leyla'nın göz rengini resmetmeye çalışıyor", icon: "🎨", resume: "later" } },
          { text: "Bence artık başka şeyler çizin.", to: "moveOn", effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      tell: { say: "Gülünce gözleri koyulaşırdı, kızınca açılırdı. Sabah denizi gibiydi. Anlatmak iyi geldi, sağ olun.", face: "happy", end: true },
      moveOn: { say: "Başka şeyler çiziyorum zaten. Ama fırça hep aynı yere dönüyor.", face: "sad", end: true },
      mix: {
        say: "Denedim. Yüzlerce karışım. Ya çok soğuk oluyor ya çok sıcak. O renk sanki insanın içinden geçiyordu.",
        face: "neutral",
        options: [
          { text: "Belki rüyalarda vardır; burası Rüya Treni.", to: "dreamColor", effect: { happy: 0.2, flag: "search", note: "Cemal, Leyla'nın göz rengini rüyalarda arayacak", icon: "🎨", resume: "later" } },
          { text: "Belki öyle bir renk yoktur.", to: "noColor", effect: { happy: -0.1 } },
        ],
      },
      dreamColor: { say: "Hah! İşte bunu hiç düşünmemiştim. O zaman pencereden gözümü ayırmayacağım.", face: "surprised", end: true },
      noColor: { say: "Vardı. Ben gördüm. Ama belki bir ömürde ancak bir kere görülür.", face: "sad", end: true },
      blue: {
        say: "Dikkatli gözleriniz var kaptan. Mavi tüpümü beş yıl önce kapattım, bir daha açamadım.",
        face: "sad",
        options: [
          { text: "Neden kapattınız?", to: "leyla" },
          { text: "Mavisiz de çok güzel çiziyorsunuz.", to: "compliment", effect: { happy: 0.15 } },
        ],
      },
      compliment: { say: "Eksik bir resim de güzel olabilir, haklısınız. Sağ olun.", face: "happy", end: true },
      garden: {
        say: "Şu çiçeğe bakın! Ne mavi ne yeşil… Kaptan, bu o renk! Leyla'nın rengi!",
        face: "surprised",
        options: [
          { text: "Pencere açık, bir yaprak koparabilirsiniz.", to: "petal", if: { windowOpen: true }, effect: { happy: 0.3, prisms: 2, flag: "found", note: "Cemal bahçe biyomunda Leyla'nın göz rengini buldu", icon: "🌸", resume: "later" } },
          { text: "Hemen çizin, aklınızdan çıkmadan!", to: "sketch", effect: { happy: 0.2, flag: "found", note: "Cemal bahçe biyomunda Leyla'nın göz rengini buldu", icon: "🌸", resume: "later" } },
        ],
      },
      petal: { say: "Yaprağı paletime koydum, ezip boya yapacağım. Al, iki prizma; bu sevinç paylaşılmalı.", face: "happy", end: true },
      sketch: { say: "Çiziyorum, çiziyorum… Yakaladım! Elim titriyor kaptan, kırk yıl sonra.", face: "happy", end: true },
      rude: { say: "Ressamın lekesi imzasıdır kaptan. Ama peki, dikkat ederim.", face: "angry", end: true },
      later: {
        say: "Kaptan! Mavi tüpü açtım. Leyla'nın portresini yapıyorum. Bakmak ister misiniz?",
        face: "happy",
        options: [
          { text: "Çok isterim.", to: "laterSee" },
          { text: "Kendinizi zorlamayın, acele yok.", to: "laterSlow" },
        ],
      },
      laterSee: {
        say: "Gözler tamam. Ben bakınca gülüyor, siz bakınca merak ediyor. Bu resmi trene hediye ediyorum.",
        face: "happy",
        end: true,
        done: true,
        effect: { happy: 0.25, prisms: 1, note: "Cemal Leyla'nın portresini tamamlayıp trene hediye etti", icon: "🖼️" },
      },
      laterSlow: {
        say: "Acele yok, evet. Kırk yıl bekledim, birkaç fırça darbesi daha bekleyebilirim. Sağ olun.",
        face: "happy",
        end: true,
        done: true,
        effect: { happy: 0.15, note: "Cemal mavi boyasını yeniden açtı", icon: "🎨" },
      },
    },
  },
];
