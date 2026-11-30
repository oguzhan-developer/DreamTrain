// Nadir yolcu hikâyeleri: starCat, dreamFox, moonOwl, mystery, ghost. Biçim: ../DialogueEngine.js başlığı.
export default [
  // ------------------------------------------------------------------ Yıldız Kedisi
  {
    id: 'starCat',
    name: 'Yıldız Kedisi',
    bio: 'Gece gökyüzünden dökülmüş, yıldız tozlu bir kedi. Dalgın bir geceyi bekçilik ederken en küçük yıldızı Pırıl rayların arasına düştü; şafaktan önce onu gökyüzüne geri taşımak istiyor.',
    mood: 'sleepy',
    greetings: ['Mırr… yıldızlar bu gece parlak.', 'Pırıl’ı hâlâ arıyorum, ama acelem yok.', 'Kuyruğumu okşayabilirsin, bu gece izin var.'],
    refuse: ['Mırr… uykum var.', 'Şimdi değil, tüylerim diken diken.', '…'],
    nodes: {
      start: {
        say: 'Mırr… Sen de mi yıldız topluyorsun? Burası bu gece benim koltuğum, ama yer var.',
        face: 'sleepy',
        options: [
          { text: 'Üzerindeki ışıklar gerçek yıldız mı?', to: 'dust' },
          { text: 'Gökten düşmüş gibisin. Nereye gidiyorsun?', to: 'where' },
          { text: 'Uzay! Dışarıdaki yıldızlar sanki senin akrabaların.', to: 'cosmicLook', if: { biome: 'cosmic' } },
          { text: 'Kuyruğunu çekersem ne olur?', to: 'tail' },
        ],
      },
      dust: {
        say: 'Gerçek tabii. Her biri bir geceden artakalan. Bir tanesi eksik, o yüzden sırtım soğuk.',
        face: 'sad',
        options: [
          { text: 'Eksik olan hangisi?', to: 'piril' },
          { text: 'Yıldız dediğin yenisi çıkar.', to: 'cold', effect: { happy: -0.15 } },
        ],
      },
      piril: {
        say: 'Pırıl. En küçüğümüz. Rayların arasına düştü, ben bakarken uyuyakaldım. Utanıyorum, mırr.',
        face: 'sad',
        options: [
          { text: 'Uyumak suç değil. Birlikte ararız.', to: 'together', effect: { happy: 0.2, flag: 'helpPiril' } },
          { text: 'Dalgın bir bekçiymişsin.', to: 'ashamed', effect: { happy: -0.1 } },
        ],
      },
      together: {
        say: 'Bir insan bana ilk kez “birlikte” dedi. Pırıl’ın sesi şafakta kısılır; şafağa kadar bulmalıyız.',
        face: 'happy',
        options: [
          { text: 'Pencereyi açık tutarım, ışığını ararsın.', to: 'window', effect: { resume: 'later', note: 'Yıldız Kedisi kayıp yıldızı Pırıl’ı arıyor', icon: '⭐' } },
          { text: 'Ona bir ninni mırıldanalım mı?', to: 'lullaby', effect: { happy: 0.1, resume: 'later' } },
        ],
      },
      window: { say: 'Sağ ol. Gözlerim fener gibi, bulursam ilk sana söylerim. Mırr.', face: 'happy', end: true },
      lullaby: { say: 'Ninni… Pırıl en çok “yıldız yıldız yan” ninnisini severdi. Belki duyar da kendini belli eder.', face: 'happy', end: true },
      ashamed: { say: 'Haklısın. Ama bunu bana söyleme, yıldızlar duyar, hepsi küser.', face: 'sad', end: true },
      cold: { say: 'Yıldız diye bir şey yenilenmez. Tüylerimi diken diken ettin, git başka koltuğa.', face: 'angry', end: true, effect: { cooldown: 70 } },
      where: {
        say: 'Gökyüzünden değil, gökyüzüne gidiyorum. Bir yıldızı taşıyorum… yani taşımam gerekiyordu.',
        face: 'neutral',
        options: [
          { text: 'Taşıyamadın mı?', to: 'piril' },
          { text: 'Ben de bir yıldızı taşırdım.', to: 'carry', effect: { happy: 0.1 } },
        ],
      },
      carry: { say: 'Mırr… güzel söyledin. Hoşuma gitti. Tüylerim biraz yumuşadı bile.', face: 'happy', end: true },
      tail: {
        say: 'Kuyruğum bir takımyıldızı. Çekersen gökte bir yer ışığı söner, bir yerde bir balıkçı yolunu şaşırır.',
        face: 'surprised',
        options: [
          { text: 'Özür dilerim, dokunmayacağım.', to: 'tailSorry', effect: { happy: 0.1 } },
          { text: 'Masal anlatma, kedi.', to: 'cold', effect: { happy: -0.1 } },
        ],
      },
      tailSorry: { say: 'İyi. Okşamak serbest, çekmek yasak. Mırr, kural bu.', face: 'happy', end: true },
      cosmicLook: {
        say: 'Mırr! Şu parlayan kümeyi görüyor musun? Benim sürüm orada. Yine de en çok Pırıl’ı özlüyorum.',
        face: 'surprised',
        options: [
          { text: 'Sürüne selam gönder. Pencereyi açıyorum.', to: 'cosmicOpen', if: { windowOpen: true } },
          { text: 'Pencere kapalı, ama selamını ilettim sayalım.', to: 'cosmicClosed', if: { windowOpen: false } },
        ],
      },
      cosmicOpen: {
        say: 'Mırr, mırr! Duydular, bana göz kırptılar. Al bu yıldız tozunu, sana şans getirir.',
        face: 'happy',
        end: true,
        effect: { prisms: 1, happy: 0.15, note: 'Yıldız Kedisi sürüsüyle selamlaştı', icon: '🌟', flag: 'sawHerKind' },
      },
      cosmicClosed: { say: 'Cam arada olsa da yıldızlar duyar. Teşekkür ederim.', face: 'happy', end: true, effect: { happy: 0.05 } },
      later: {
        say: 'Pırıl’ı buldum! Ray taşının arasında, uyuyordu. Ama dönmek istemiyor, “yerde yıldız olmak güzel” diyor.',
        face: 'surprised',
        options: [
          { text: 'Ona gökyüzünü anlat, seçim onun olsun.', to: 'choice', effect: { happy: 0.15 } },
          { text: 'Zorla götürmelisin, yeri orası.', to: 'force', effect: { happy: -0.05 } },
        ],
      },
      choice: {
        say: 'Anlattım. Pırıl kuyruğuma sarıldı: bir gün yine döküleceğim, o zaman yerde buluşuruz diyor. Mırr.',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 2, note: 'Yıldız Kedisi Pırıl’ı buldu', icon: '⭐' },
      },
      force: { say: 'Belki… ama kalbi yerdeyken gökte parlamaz. Yine de teşekkür ederim.', face: 'sad', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ Rüya Tilkisi
  {
    id: 'dreamFox',
    name: 'Rüya Tilkisi',
    bio: 'Uyuyanların rüyalarını ödünç alıp sabaha geri bırakan kurnaz bir tilki. Bir keresinde küçük bir kızın rüyasını geri vermeyi unuttu; şimdi o kızı bulup borcunu ödemek istiyor.',
    mood: 'happy',
    greetings: ['Bir bilmece: bende olup sende olmayan nedir? Cevap yok, sır.', 'Kuyruğuma bakma, rüyalar kaçar.', 'Sabaha dek uyanık kal, ödünç rüya veririm.'],
    refuse: ['Hmm, konu değiştirelim.', 'Bu soru bana ağır geldi.', 'Kuyruğumu topluyorum, sonra konuşuruz.'],
    nodes: {
      start: {
        say: 'Fısfıs! Bir bilmece: kimsenin eli yetişmez ama herkes her gece ona gider. Bil bakalım?',
        face: 'happy',
        options: [
          { text: 'Rüya mı?', to: 'dream' },
          { text: 'Kuyruğun neden parlıyor?', to: 'tail' },
          { text: 'Bilmece sevmem, doğrusunu söyle.', to: 'blunt' },
          { text: 'Bu kütüphane rüya kokuyor, değil mi?', to: 'libLook', if: { biome: 'library' } },
        ],
      },
      dream: {
        say: 'Aferin! Ben rüya taşırım. Uyuyanların rüyasını ödünç alır, sabaha geri bırakırım. Kimse fark etmez.',
        face: 'happy',
        options: [
          { text: 'Hiç geri vermediğin oldu mu?', to: 'guilt' },
          { text: 'Bana da bir rüya ödünç verir misin?', to: 'lend' },
        ],
      },
      guilt: {
        say: 'Oldu… Bir kızın uçan balina rüyasını. Çok güzeldi, kuyruğuma dolandı, bırakmak istemedim. Utanıyorum.',
        face: 'sad',
        options: [
          { text: 'Hâlâ geri verebilirsin. Bulalım onu.', to: 'repay', effect: { happy: 0.2, flag: 'repay' } },
          { text: 'Hırsızlık bu.', to: 'thief', effect: { happy: -0.15, cooldown: 80 } },
        ],
      },
      repay: {
        say: 'Doğru, hâlâ bende duruyor, parlıyor bile. Kız artık büyümüştür ama rüya büyümez.',
        face: 'happy',
        options: [
          { text: 'Büyüyenler de rüyaya ihtiyaç duyar.', to: 'grownups', effect: { happy: 0.1, resume: 'later', note: 'Rüya Tilkisi kızın uçan balina rüyasını geri verecek', icon: '🦊' } },
          { text: 'Bir iz bırak, ben de bakarım.', to: 'trail', effect: { resume: 'later' } },
        ],
      },
      grownups: { say: 'Bunu bir tilkiye söylemek ne cesaret! Kuyruğum alkışlıyor, görmüyor musun?', face: 'happy', end: true },
      trail: { say: 'Parlak bir toz bıraktım. Gören olursa “tilki selam söylüyor” desin.', face: 'happy', end: true },
      thief: { say: 'Hırsız mı? Ben bir rüya borçlusuyum! Neyse, sen kaba bir yolcusun.', face: 'angry', end: true },
      lend: {
        say: 'Hmm, ödünç… Karşılığında ne verirsin? Bir sır, bir şarkı ya da bir gülümseme?',
        face: 'happy',
        options: [
          { text: 'Gülümsüyorum işte.', to: 'smile', effect: { happy: 0.15 } },
          { text: 'Sırrım yok, ama şarkım var.', to: 'song', effect: { happy: 0.1 } },
        ],
      },
      smile: {
        say: 'Kabul! Sana minik bir rüya veriyorum: bulutların üstünde çay içiyorsun. Sabaha dek senindir.',
        face: 'happy',
        end: true,
        effect: { prisms: 1, note: 'Rüya Tilkisi bulut üstünde çay içme rüyası verdi', icon: '☁️' },
      },
      song: { say: 'Şarkı! Rüyalar şarkıyı sever, kuyruğumda yer açtım. Haydi başla.', face: 'surprised', end: true },
      tail: {
        say: 'Kuyruğum rüya fenerim. Sönerse, uyuyanın rüyası da söner. O yüzden bakma, kıskanırım.',
        face: 'neutral',
        options: [
          { text: 'Kıskanma, sadece hayranım.', to: 'smile', effect: { happy: 0.1 } },
          { text: 'Gözümü alıyor, kapatsana.', to: 'thief', effect: { happy: -0.1 } },
        ],
      },
      blunt: {
        say: 'Doğrusu mu? Sıkıcı olur. Ama sıkı dur: ben bir rüya taşıyıcısıyım, işte bu kadar.',
        face: 'neutral',
        options: [
          { text: 'Bir daha dene, bilmeceyi sevebilirim.', to: 'start', effect: { happy: 0.05 } },
          { text: 'Tamam, iyi yolculuklar.' },
        ],
      },
      libLook: {
        say: 'Fısfıs, sezgin kuvvetli! Raflardaki her kitap bir rüyanın tohumu. Yazılmamış olanı en çok severim.',
        face: 'surprised',
        options: [
          { text: 'Bir kitap seç, bana rüyasını anlat.', to: 'libStory', effect: { happy: 0.15 } },
          { text: 'Raftan rüya çalma, yasak.', to: 'libNo', effect: { happy: -0.05 } },
        ],
      },
      libStory: {
        say: 'Şu kırmızı kapak: bir saat ustası zamanı ters sardı, çocukluğuna döndü. Rüyalar böyle, kuyruğum doldu.',
        face: 'happy',
        end: true,
        effect: { prisms: 1, flag: 'libTale', note: 'Rüya Tilkisi kütüphanede kitap rüyası anlattı', icon: '📚' },
      },
      libNo: { say: 'Çalmak mı? Ödünç alırım derim ben. Çok titizsin.', face: 'sad', end: true },
      later: {
        say: 'Kızı buldum sandım! Aslında artık bir öğretmen. Rüyasını geri verdim, balina odasında yüzüyor şimdi.',
        face: 'happy',
        options: [
          { text: 'Sence seni affetti mi?', to: 'forgive', effect: { happy: 0.1 } },
          { text: 'Rüya hırsızı, bir daha yapma.', to: 'warn' },
        ],
      },
      forgive: {
        say: 'Güldü, “ben bunu hep hatırlıyordum zaten” dedi. Kuyruğum hafifledi, sabaha dek uyuyacağım!',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 2, note: 'Rüya Tilkisi borcunu ödedi', icon: '🦊' },
      },
      warn: { say: 'Hiç yapmam. Söz tilki sözü… yani yarı yarıya söz. Neyse, şaka! Tam söz.', face: 'happy', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ Ay Baykuşu
  {
    id: 'moonOwl',
    name: 'Ay Baykuşu',
    bio: 'Ay’ın takvimini tutan ciddi bir baykuş. Hilal ninnisinin son kıtasını unuttu; Ay her gece ninni olmadan uyuyamıyor. Ninniyi bulmak için gece trenleriyle dolaşıyor.',
    mood: 'neutral',
    greetings: ['Hû. Takvime göre bu saat sakin geçer.', 'Ay’a selamını ilettim; o da seni selamladı.', 'Ninninin son kıtası yine aklımda dolanıyor, hû.'],
    refuse: ['Hû. Konuşma saatim bitti.', 'Sessizlik de bir ninnidir, yolcu.', '…'],
    nodes: {
      start: {
        say: 'Hû. Merhaba, yolcu. Ay’ın takvimine göre bu duraklar eşleşiyor; ama bir kıta eksik.',
        face: 'neutral',
        options: [
          { text: 'Ay’ın takvimi mi? Anlat bakalım.', to: 'calendar' },
          { text: 'Neden bu kadar kederlisin?', to: 'sad' },
          { text: 'Bulutların arasındayız. Ay’ı görüyor musun?', to: 'cloudLook', if: { biome: 'clouds' } },
          { text: 'Baykuşlar gündüz uyumaz mıydı?', to: 'sleepy' },
        ],
      },
      calendar: {
        say: 'Her hilalin bir adı, her yarım ayın bir sözü var. Ben o sözleri defterime yazar, Ay’a okurum.',
        face: 'neutral',
        options: [
          { text: 'Bu geceki sözün ne?', to: 'word' },
          { text: 'Ay’a da mı ninni söylersin?', to: 'lullaby' },
        ],
      },
      word: {
        say: 'Bu gece: “Dökülen ışık geri toplanmaz, paylaşılır.” Hû. Sence doğru mu?',
        face: 'happy',
        options: [
          { text: 'Çok doğru, ışık bölündükçe çoğalır.', to: 'agree', effect: { happy: 0.2 } },
          { text: 'Işık bölünmez, kapı kapatırsan söner.', to: 'dispute', effect: { happy: -0.05 } },
        ],
      },
      agree: {
        say: 'Hû! Bunu deftere yazıyorum: “Yolcunun sözü.” Sana minnettarım. Takvimimde bir sayfa açtın.',
        face: 'happy',
        end: true,
        effect: { note: 'Ay Baykuşu söylediğin sözü defterine yazdı', icon: '🌙', resume: 'later' },
      },
      dispute: { say: 'Tartışmaya açığım ama yorgunum. Düşünmeye bırakıyorum, yolcu.', face: 'sleepy', end: true },
      lullaby: {
        say: 'Söylerdim. Hilal ninnisi üç kıtalık; son kıtayı unuttum. Ay uyuyamıyor, ben de uyuyamıyorum.',
        face: 'sad',
        options: [
          { text: 'İlk iki kıtayı mırıldan, belki hatırlarsın.', to: 'hum', effect: { happy: 0.15, flag: 'hummed' } },
          { text: 'Ay bir gece uyumasa ne olur?', to: 'rudeAsk', effect: { happy: -0.15, cooldown: 60 } },
        ],
      },
      hum: {
        say: 'Hû… “Bir ışık düştü, bir gölge uyudu…” Hatırlıyorum! Son kıta nehir kıyısında geçiyordu.',
        face: 'surprised',
        options: [
          { text: 'Nehir mi? Tren boyunca nehirlere bakarız.', to: 'river', effect: { resume: 'later', note: 'Ay Baykuşu ninninin son kıtasını arıyor', icon: '🎵' } },
          { text: 'Not alayım, unutma diye.', to: 'note', effect: { happy: 0.1, resume: 'later' } },
        ],
      },
      river: { say: 'Hû! Nehirler akar, ninniler de akar. Gözün nehirde olsun, bulursak ikimize de huzur.', face: 'happy', end: true },
      note: { say: 'Yaz: “nehir kıyısı.” Defterim dolu ama bu satıra hep yer var.', face: 'happy', end: true },
      rudeAsk: { say: 'Ne olur mu! Gelgitler şaşar, denizciler yolunu kaybeder. Düşünmeden soruyorsun!', face: 'angry', end: true },
      sad: {
        say: 'Ay her gece bana sorar: “Ninnim nerede?” Ben de yüzümü gizlerim. Utanç tüylerimi soldurdu.',
        face: 'sad',
        options: [
          { text: 'Ninnini birlikte bulalım.', to: 'lullaby', effect: { happy: 0.1 } },
          { text: 'Baykuş olarak daha çok çalışmalısın.', to: 'rudeAsk' },
        ],
      },
      sleepy: {
        say: 'Hû, ben Ay Baykuşu’yum. Gündüz uyurum, evet. Ama ninniyi unutunca uyku da gözümden kaçtı.',
        face: 'sleepy',
        options: [
          { text: 'Hangi ninniyi?', to: 'lullaby' },
          { text: 'Uyku sana iyi gelirdi. İyi geceler.' },
        ],
      },
      cloudLook: {
        say: 'Hû! Bulutların ardında Ay şimdi gözünü kırpıyor. Işığı sütlü, belli ki bugün hafif keyifli.',
        face: 'surprised',
        options: [
          { text: 'Ay’a bir mesaj ileteyim mi?', to: 'cloudMsg', effect: { happy: 0.1 } },
          { text: 'Sadece bir bulut, baykuş.', to: 'cloudNo', effect: { happy: -0.1 } },
        ],
      },
      cloudMsg: {
        say: 'Söyle: “Ninni yolda.” Ay gülümsedi, gördün mü? Al, onun gümüş tozundan bir tutam.',
        face: 'happy',
        end: true,
        effect: { prisms: 1, flag: 'moonMsg', note: 'Ay Baykuşu Ay’a haber gönderdi', icon: '🌙' },
      },
      cloudNo: { say: 'Bir bulut! Hû. Gökyüzünün dilini bilmeyenler en kolay kayıp olur.', face: 'sad', end: true },
      later: {
        say: 'Hû! Son kıtayı hatırladım. “Ve ışık yeniden doğdu, kimse yalnız kalmadı.” Ay’a söyleyeceğim.',
        face: 'happy',
        options: [
          { text: 'Ay uyuyunca bana da haber ver.', to: 'asleep', effect: { happy: 0.15 } },
          { text: 'Ninni biraz basit olmuş.', to: 'simple', effect: { happy: -0.1 } },
        ],
      },
      asleep: {
        say: 'Haber vereceğim. Ay şimdi derin uykuda; kıyıdaki sular sakinleşecek. Sen de iyi uykular, yolcu.',
        face: 'sleepy',
        end: true,
        done: true,
        effect: { prisms: 2, note: 'Ay Baykuşu ninninin son kıtasını buldu', icon: '🌙' },
      },
      simple: { say: 'En basit sözler en uzun yaşar. Ama anlaşılan sen bunu henüz bilmiyorsun.', face: 'neutral', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ Gizemli Yolcu
  {
    id: 'mystery',
    name: 'Gizemli Yolcu',
    bio: 'Pelerinli, başında yanan bir soru işareti olan yolcu. Aslında trenin hiç sorulmamış sorusu: kimse “Bu tren nereye gidiyor?” diye sormadı. Cevabı yolcudan duymak istiyor.',
    mood: 'neutral',
    greetings: ['…Cevap hâlâ gelmedi.', 'Işık yanıyor. Soru da.', 'Sormamak da bir cevaptır.'],
    refuse: ['…', 'Sus.', 'Bu soruya cevabım yok.'],
    nodes: {
      start: {
        say: 'Soru… ışık… yol. Hangisi önce gelir?',
        face: 'neutral',
        options: [
          { text: 'Kimsin sen?', to: 'who' },
          { text: 'Soru işareti neden yanıyor?', to: 'mark' },
          { text: 'Neon ışıkları senin işaretine benziyor.', to: 'neonLook', if: { biome: 'neon' } },
          { text: 'Hiçbir şey sormayacağım.', to: 'silence' },
        ],
      },
      who: {
        say: 'Kimse… ama kimse bilmeden de var olunur. Sen soru musun, cevap mı?',
        face: 'neutral',
        options: [
          { text: 'Soruyum, çünkü seni merak ediyorum.', to: 'curious', effect: { happy: 0.15 } },
          { text: 'Cevabım, ama seni anlamıyorum.', to: 'answer' },
        ],
      },
      curious: {
        say: 'Merak… beni çağıran tek anahtar. Söyle, bu tren nereye gidiyor?',
        face: 'surprised',
        options: [
          { text: 'Rüyaların bittiği yere.', to: 'dreams', effect: { happy: 0.1, flag: 'dreamsEnd', resume: 'later' } },
          { text: 'Bilmiyorum, ama yolculuk güzel.', to: 'unknown', effect: { happy: 0.2, resume: 'later', note: 'Gizemli Yolcu “tren nereye gidiyor” diye sordu', icon: '❓' } },
          { text: 'Sana ne, pelerinli.', to: 'rude', effect: { happy: -0.2, cooldown: 90 } },
        ],
      },
      dreams: { say: 'Rüyaların bittiği yer… Orası da bir duraktır belki. Bunu yazarım… hayır, yaşarım.', face: 'happy', end: true },
      unknown: { say: 'Bilmemek… güzel cevap. İlk kez biri bilmediğini söyledi. Soru işaretim titredi.', face: 'happy', end: true },
      rude: { say: 'Anlaşıldı. Soru kapandı. Gölgeme dön, yolcu.', face: 'angry', end: true },
      answer: {
        say: 'Cevaplar soruları arar, sorular cevapları. Biz ikimiz de arayanız… belki.',
        face: 'neutral',
        options: [
          { text: 'Neyi arıyorsun?', to: 'search' },
          { text: 'Bilmece konuşmuyorum.', to: 'rude', effect: { happy: -0.1 } },
        ],
      },
      search: {
        say: 'Bir sesi. “Bu tren nereye gidiyor?” diyen bir sesi. Kimse sormadı… henüz.',
        face: 'sad',
        options: [
          { text: 'Ben soruyorum: bu tren nereye gidiyor?', to: 'asked', effect: { happy: 0.2, flag: 'asked', resume: 'later' } },
          { text: 'Sormak gerekli mi?', to: 'must' },
        ],
      },
      asked: { say: 'Sordun. Duydum. İçim sızladı, ışık değişti. Cevabı sonra konuşuruz.', face: 'surprised', end: true },
      must: { say: 'Sormak, var olmaktır. Sorulmayan soru gölge olur. Ben o gölgeyim.', face: 'sad', end: true },
      mark: {
        say: 'Soru işareti… üzerimde yanıyor çünkü cevabını bilmiyorum. Bilseydim nokta olurdu.',
        face: 'neutral',
        options: [
          { text: 'Nokta da güzeldir, ama işaret daha ilginç.', to: 'curious', effect: { happy: 0.1 } },
          { text: 'Söndürsene.', to: 'rude', effect: { happy: -0.1 } },
        ],
      },
      silence: {
        say: 'Sessizlik… bu da bir soru sayılır. Neden hiçbir şey sormuyorsun?',
        face: 'surprised',
        options: [
          { text: 'Bazen cevaplar sormadan gelir.', to: 'curious', effect: { happy: 0.1 } },
          { text: 'Çünkü cevabını bilmiyorum.', to: 'unknown', effect: { happy: 0.15 } },
        ],
      },
      neonLook: {
        say: 'Işıklar… hepsi soru işareti gibi kıvrılıyor. Biri beni çağırıyor, ama kim?',
        face: 'surprised',
        options: [
          { text: 'Belki şehir sana selam veriyor.', to: 'neonHello', effect: { happy: 0.15 } },
          { text: 'Sadece reklam levhaları.', to: 'neonAd', effect: { happy: -0.05 } },
        ],
      },
      neonHello: {
        say: 'Şehir bana selam… Bunu bir yolcu söyledi, deftere yazılır. Al, ışıktan bir parça.',
        face: 'happy',
        end: true,
        effect: { prisms: 1, flag: 'neonHello', note: 'Gizemli Yolcu neon şehirde kendini yalnız hissetmedi', icon: '💡' },
      },
      neonAd: { say: 'Reklam… yani cevaplar satılıyor. Hiç satın aldın mı? Ben aldım, yarısı boştu.', face: 'sad', end: true },
      later: {
        say: 'Bir şey söyleyeceğim: soru işaretim titriyor, belki cevap yaklaşıyor. Hazır mısın?',
        face: 'surprised',
        options: [
          { text: 'Hazırım, söyle.', to: 'reveal', effect: { happy: 0.1 } },
          { text: 'Şimdi olmaz, çok yoruldum.', to: 'tired' },
        ],
      },
      reveal: {
        say: 'Ben bu trenin sorulmamış sorusuyum. Sen sordun, artık nokta olabilirim. Gün doğarken beni unut.',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 2, note: 'Gizemli Yolcu sorusuna cevap buldu ve huzura erdi', icon: '❓' },
      },
      tired: { say: 'Yorgunluk… o da bir cevap. Bırakırım. Işık sönmez, bekler.', face: 'sleepy', end: true, done: true },
    },
  },

  // ------------------------------------------------------------------ Hayalet Yolcu
  {
    id: 'ghost',
    name: 'Hayalet Yolcu',
    bio: 'Nane yeşili, sevimli bir hayalet; eski bir istasyon bekçisiydi. Birine verecek mektubu vardı ama kime verdiğini unuttu; hatırlayana kadar trenlerde dolaşıyor.',
    mood: 'happy',
    greetings: ['Uuu… sen yine mi geldin? Hatırlamadım ama sevindim!', 'Mektup cebimde, cebim de yok, hihi.', 'Bu sefer unutmadım: sen iyi bir yolcusun.'],
    refuse: ['Uuu… şu an görünmezim.', 'Duvarın içinden geçiyorum, sonra gelirim.', '…'],
    nodes: {
      start: {
        say: 'Uuu! Merhaba! Ben… şey… adım neydi? Önemli değil, bir şeyi unuttum, yardım eder misin?',
        face: 'surprised',
        options: [
          { text: 'Neyi unuttun?', to: 'forgot' },
          { text: 'Hayalet mi bu? Sakin ol, korkmadım.', to: 'calm' },
          { text: 'Ormandan geçiyoruz, belki orada hatırlarsın.', to: 'forestLook', if: { biome: ['forest', 'garden'] } },
          { text: 'Bana ne, hayalet!', to: 'rude', effect: { happy: -0.15 } },
        ],
      },
      forgot: {
        say: 'Bir mektup verecektim. Kime? Nereye? Cebimde, ama cebim yok. Hihi, saçmaladım.',
        face: 'sad',
        options: [
          { text: 'Mektupta ne yazıyordu?', to: 'letter' },
          { text: 'Neden hatırlamıyorsun?', to: 'why' },
        ],
      },
      letter: {
        say: 'Sanırım “Seni seviyorum, bekle beni” yazıyordu. Ama kime? Tren hep geç kalıyordu, hep…',
        face: 'sad',
        options: [
          { text: 'Belki biri hâlâ bekliyor. Bulalım onu.', to: 'help', effect: { happy: 0.2, flag: 'helpGhost' } },
          { text: 'Çok eskidir, unut gitsin.', to: 'rude2', effect: { happy: -0.15, cooldown: 70 } },
        ],
      },
      help: {
        say: 'Uuu… sen çok iyisin. İstasyonda bekçiydim; kapıyı hep kapatıp giderdim, belki sen anımsarsın.',
        face: 'happy',
        options: [
          { text: 'Gözümü açık tutarım, istasyonları sayarım.', to: 'stations', effect: { resume: 'later', note: 'Hayalet Yolcu unuttuğu mektubun sahibini arıyor', icon: '✉️' } },
          { text: 'Bir hayalet postacısı olmak güzelmiş.', to: 'postman', effect: { happy: 0.1, resume: 'later' } },
        ],
      },
      stations: { say: 'Say, say… ben sayamam, parmağım yok! Hihi. Ama gözlerin benim gözüm olsun.', face: 'happy', end: true },
      postman: { say: 'Hayalet postacı! Bu adı alıyorum. Uuu, kendimi önemli hissettim.', face: 'happy', end: true },
      rude2: { say: 'Eski mi? Aşk eskimez ki! Uuu… küstüm, duvardan geçiyorum.', face: 'angry', end: true },
      why: {
        say: 'Hayaletler biraz unutkandır. Hafifiz, düşünceler de uçuşur. Bazen kendi adımı bile kaçırırım.',
        face: 'neutral',
        options: [
          { text: 'Adını birlikte bulalım. Belki Nane?', to: 'name', effect: { happy: 0.1 } },
          { text: 'Mektubu önce hatırla.', to: 'letter' },
        ],
      },
      name: { say: 'Nane! Hihi, rengime uyuyor. Ama bence adım daha uzundu. Yine de Nane olurum.', face: 'happy', end: true },
      calm: {
        say: 'Korkmadın mı? Uuu, çoğu kişi çığlık atar. Sen kibar birisin, mektubumu tutar mısın?',
        face: 'happy',
        options: [
          { text: 'Tabii, ver bakalım.', to: 'hold', effect: { happy: 0.1 } },
          { text: 'Ellerim dolu, sonra bakarım.', to: 'later2' },
        ],
      },
      hold: { say: 'İşte, tut! Hay aksi, elim içinden geçti. Hihi. Boş ver, düşünmek yeter.', face: 'surprised', end: true },
      later2: { say: 'Tamam, tamam. Mektup bekler, ben de beklerim. Uuu, bekleme yeteneğim yüksek.', face: 'neutral', end: true },
      rude: { say: 'Uuu… ben sadece bir şey sormuştum. Duvarın içine çekilir sessizce üzülürüm.', face: 'sad', end: true, effect: { cooldown: 60 } },
      forestLook: {
        say: 'Uuu! Ağaçlar… burası bir yerlere benziyor! Eski istasyonun bahçesinde de böyle ağaçlar vardı.',
        face: 'surprised',
        options: [
          { text: 'Hangi ağacı hatırlıyorsun?', to: 'tree', effect: { happy: 0.1 } },
          { text: 'Pencereyi açayım, hava alırsın.', to: 'forestOpen', if: { windowOpen: true } },
        ],
      },
      tree: {
        say: 'Bir ıhlamur! Altında bekleyen biri vardı… eli sarı bir mektup tutuyordu. Mektup ona gelecekti!',
        face: 'surprised',
        end: true,
        effect: { flag: 'lindenMemory', resume: 'later', note: 'Hayalet Yolcu bir ıhlamur ağacını hatırladı', icon: '🌳' },
      },
      forestOpen: {
        say: 'Rüzgâr! İçimden geçiyor, hihi gıdıklıyor. Al, ormanın bir hatırasını getirdim.',
        face: 'happy',
        end: true,
        effect: { prisms: 1, happy: 0.1, flag: 'lindenMemory', resume: 'later' },
      },
      later: {
        say: 'Uuu! Hatırladım! Mektup, istasyonun ıhlamurlu bahçesinde bekleyen Hatice’yeydi. Elimle vermek istiyorum.',
        face: 'surprised',
        options: [
          { text: 'Beraber verelim, bir sonraki durakta in.', to: 'deliver', effect: { happy: 0.15 } },
          { text: 'Hatice belki çoktan gitmiştir.', to: 'gone', effect: { happy: -0.05 } },
        ],
      },
      deliver: {
        say: 'Verdim! Hatice mektubu okudu, güldü. Artık unutkan bir hayalet değilim, yani biraz öyleyim. Teşekkürler!',
        face: 'happy',
        end: true,
        done: true,
        effect: { prisms: 2, note: 'Hayalet Yolcu mektubu Hatice’ye teslim etti', icon: '✉️' },
      },
      gone: { say: 'Gitmişse… bahçeyi bile selamlarım. Ağaç dinler, ağaç unutmaz. Uuu.', face: 'sad', end: true, done: true },
    },
  },
];
