# RÜYA TRENİ — Oyun Tanıtım Promptu (AI ajanları için)

> Bu belge, projeye yeni katılan bir yapay zekâ ajanına oyunu **her yönüyle** tanıtmak için yazılmıştır.
> Kod üzerinde çalışmadan önce baştan sona oku. Belge 2026-12-01 itibarıyla `tren-ici` dalının durumunu anlatır;
> ayrıntı sorusunda **kod belgeden üstündür** — bir dosya/fonksiyon adı geçiyorsa önce var olduğunu doğrula.

---

## 1. Tek paragrafta oyun

**Rüya Treni**, rüya dünyaları arasında yol alan bir buharlı trenin **içinde** geçen, birinci şahıs (FPS), tarayıcıda çalışan 3D bir yönetim/koşturmaca oyunudur. Oyuncu trenin kaptanıdır: vagonlar arasında koşar, kabindeki makas kollarıyla treni engellerden uzak şeride yönlendirir, kazana kömür atar, yolcuların biletini keser, isteklerini karşılar, yangın söndürür, kırık camı tahtayla kapatır, yemekli vagonda yemek pişirir, yolcularla seçenekli diyaloglar kurar ve duraklarda perona inip büfeden alışveriş yapar. Dışarıda 12 ana biyom (Bulut Ovası, Çöl Mirajı, Neon Şehir…) Rüya Kapıları'ndan geçilerek değişir. Ton: sıcak, masalsı, nostaljik (19. yy demiryolu + rüya); şiddet yok.

---

## 2. Teknik yığın ve çalışma

| Konu | Değer |
|---|---|
| Dil / modül | Saf JavaScript (ES modules), framework yok |
| 3D | **Three.js 0.170** (WebGL), tüm modeller **prosedürel** (kod ile primitif birleştirme; dış model/texture dosyası yok, yazılar canvas texture) |
| Ses | Web Audio ile sentez: prosedürel müzik (Sequencer, 25 enstrüman, 43 parça), SFX, ambiyans — ses dosyası yok |
| Derleme | **Vite 6** — `npm run dev` (5173), `npm run build` |
| Test | **Vitest 3** — `npx vitest run` (≈222 test; saf mantık modülleri) |
| Yazı tipleri | Cinzel (başlık), Nunito (arayüz) |
| Kayıt | `localStorage` (try/catch korumalı): rekorlar, koleksiyon, ayarlar, **durakta devam kaydı** |
| Debug | `window.__RT`: `start()`, `state()`, `warp(id)`, `event(id)`, `god()`, `autopilot()`, `step(sn)`, `perf()`, `noAutoPause()`, `lookAt(kind, filter)`, `forceTask(type)`, `game` (tüm oyun nesnesi; `game.inside` = InteriorGame). F3 debug paneli. |
| Dil | Tüm oyun metinleri, yorumlar, commit mesajları **Türkçe** |

---

## 3. Klasör yapısı (önemli dosyalar)

```
src/
  main.js                  giriş
  core/        Game.js (orkestratör: durumlar, döngü, duraklar, hasar, kayıt), GameLoop, EventBus, GameState, Random, ObjectPool, AssetManager (part/merge/PRIM)
  config/      gameConfig.js (hız, şerit, chunk, skor, can), difficultyConfig.js (STAGES, PACING), biomeConfig.js (12 ana + mikro/gizli biyom verisi)
  world/       WorldManager, BiomePlan, BiomeManager, ChunkManager (90 m chunk; 6 ileri, 2 geri), TrackManager (raylar + ufka uzanan uzak ray), Ground (shader zemin), DreamGate
  biomes/      BiomeBase, kit.js (prosedürel model kiti, personParts), 12 biyom klasörü (her biri: prop'lar, canlılar, biyom yolcuları), MicroBiomes
  train/       Dışarıdan görünen tren (Locomotive, WagonManager, TrainSkins)
  gameplay/    TrackPath, SwitchSystem, PatternGenerator, Obstacle*, Collectible*, HealthSystem, ScoringSystem, WhistleSystem,
               PassengerManager (yolcu figürleri, yüz ifadeleri, yürüme uzuvları), StopSystem (duraklar/peron), PlatformDecor, PlatformLocals (peron sakinleri), Kiosk (büfe + fiyat tabelası)
  interior/    InteriorGame.js (≈4000 satır: tren içi oynanışın kalbi — görevler, yolcular, eşyalar, mutfak, diyalog, satıcı menüsü),
               TrainLayout (saf: vagon dizilimi, u/v koordinatları), TrainInterior + CarBuilder (iç mekân modelleri),
               PassengerLife (yolcuların koridorda gezinmesi, yemekli vagona gitmesi), KitchenSystem (saf: tarifler, ocak),
               DialogueEngine (saf: hikâye motoru) + stories/ (55 karakter + 3 yedek hikâye), MaskSystem (okyanus maske görevi),
               PlatformMode + PlatformWalk (perona inme/binme, peron çarpışması), WalkerQueue/WalkerSeparation (kapı kilitleri, yürüyen kuyruğu), Tutorial, vendorItems
  director/    DreamDirector (olay seçimi), DifficultyDirector, EventDirector, EncounterDirector (dev karşılaşmalar)
  audio/       MusicDirector, MusicLibrary, Sequencer, Instruments, SoundEffects, AmbientSounds
  ui/          HUD.js, UIController, MainMenu, SettingsMenu, PauseMenu, GameOverScreen, CollectionMenu
  player/      FirstPersonController (fare kilidi, yürüme/koşma/eğilme, oturma, peron modu)
  systems/     SaveSystem, AchievementSystem, DebugSystem, PerformanceMonitor
styles/        main, menu, hud, animations (.css)
docs/          özellik tasarım belgeleri (yemekli vagon, mutfak v2, yolcu hikâyeleri, peron gezintisi, peron büfesi)
tests/         audio, gameplay, interior, systems, world
```

**Koordinat sistemi (tren içi):** `u` = trenin önünden geriye metre, `v` = yanal (sağ +). Dünyada tren `-z` yönünde ilerler; `trainD` kat edilen mesafedir (dünya z ≈ `-trainD`). Durak/peron nesneleri `stop.group` yerel uzayındadır.

---

## 4. Kontroller

| Girdi | İşlev |
|---|---|
| Fare | Bakış (Pointer Lock) |
| W A S D / oklar | Yürü · **Shift** koş (nefes sınırlı) · **C** eğil |
| **E** veya **sol tık** | Etkileşim (kol, kapı, eşya, yolcu, pencere, ocak, dolap, bank, satıcı) |
| Sol tık basılı | Yangın söndürücüyü sık |
| **Sağ tık** | Elindekini yerine geri koy / not kartını kapat |
| **Q** | Elindekini bırak · açık menü/diyalogdan çık |
| Tab | Tren haritası · Boşluk: Rüya Odağı · P/Esc: duraklat · M: ses |

Menü/diyalog açıkken "imleç modu": Pointer Lock bırakılır, fare ile tıklanır, oyun otomatik duraklamaz.

---

## 5. Tren

Sıra (önden arkaya): **Makinist Kabini** → **Kazan Dairesi** → **Yolcu Vagonu 1** → **Yemekli Vagon** → Yolcu Vagonu 2…5 → **Gözlem Vagonu** → **Koleksiyon Vagonu**.

- Vagonlar körüklü geçitlerle bağlı; vagonlar arası kayar kapılar oyuncu yaklaşınca açılır. Körüklerin **yan kapıları** (perona açılan) yalnızca biri inip binerken açılır.
- Başlangıçta kabin, kazan, 1 yolcu vagonu ve yemekli vagon vardır. **Gözlem** 1. biyom kapısında (ya da 2 dk), **koleksiyon** 2. kapıda (ya da 5 dk) açılır. Yolcu koltuklarının %90'ı dolunca yeni yolcu vagonu eklenir (en fazla 5).
- **Kabin:** ön camdan yol görünür; **SOL / DÜZ / SAĞ** makas kolları, **durak şalteri**, düdük ipi, makas sinyal panosu, adisyon kağıdı standı, ilk yardım çantası standı.
- **Kazan dairesi:** kazan (basınç göstergesi), kömür deposu, kürek standı, levye standı, maske kolisi.
- **Yolcu vagonu:** karşılıklı koltuk çiftleri, pencereler (açılır), bagaj rafları, söndürücü standları, sinyal panosu.
- **Yemekli vagon:** sağda 3 masa (yolcular oturur, oyuncu da oturabilir), solda mutfak: ocak, ocak altı dolabı (kapaklı; içinde tava), kiler dolabı (kapaklı, raflarda malzemeler), tezgâha iğnelenmiş tarif notu.
- **Gözlem vagonu:** cam tavan, teleskop, fotoğraf makinesi masası, gramofon. **Koleksiyon vagonu:** toplanan eşyalar.
- Tren şerit değiştirirken iç mekân yalpalar; hasar alınca oyuncu sendeler.

---

## 6. Dış dünya, hız, makaslar ve engeller

- **3 şerit** (genişlik 4 m). Tren 9 m/s başlar, zamanla 16 m/s'ye yaklaşır. Düşük kazan basıncı treni yavaşlatır.
- **Makaslar:** yaklaşan makas ~24–32 sn önce sinyal panolarında ve HUD'da duyurulur; panoda şerit başına ⚠ tehlike / ◆ ödül. Oyuncu kabine koşup kolu çeker; çekmezse tren düz gider. Türler: tek, çift, zincir, titrek (kol yanıp söner), gecikmeli, hızlı, gizli (teleskopla bulunur). Giriş tamponu, coyote süresi, mükemmel zamanlama bonusu var.
- **Engeller** yanlış şeritte kalınca trene çarpar → hasar: oyuncu sendeler, bir vagonda **yangın** çıkar veya **pencere kırılır**. Desen üreticisi her engel satırının kaçınılabilir olduğunu garanti eder (testli).
- **Biyomlar:** 12 ana biyom her biri ~2–2,5 dk; Rüya Kapısı'ndan geçince zemin, gökyüzü, sis, prop'lar, canlılar, müzik değişir. Ayrıca 6 mikro biyom ve gizli portallarla girilen 4 gizli dünya.
- **Dream Director:** atmosferik ve oynanış olaylarını, dev karşılaşmaları (Gökyüzü Balinası, Hayalet Lokomotif, Leviathan, Mekanik Ejderha, Kozmik Kapı) nadirlik ağırlıklı seçer.
- **Raylar** ileride ufka kadar uzanıp siste kaybolur; başlangıç durağında peronun gerisine kadar ray vardır.

---

## 7. Can, hasar, skor, ekonomi

- **Can:** 3 kalp (en fazla 5). Çarpma ve söndürülmeyen yangın can götürür; can bitince yolculuk biter (oyun sonu ekranı, rekor, başarımlar).
- **Skor:** mesafe + görevler + yolcular + kristaller + mükemmel makas; combo ×1–×5 (hasar sıfırlar).
- **Prizma (◆):** oyun içi para. Bahşişler, hikâye sonları, görev ödülleri ile kazanılır; **büfede** harcanır.
- **Seyir defteri:** önemli olaylar (kaçan durak, gecikme, görevler) deftere not düşülür.

---

## 8. Görevler (tren içi işler)

HUD'da görev listesi (ikon, ad, süre). Tempo: yolcu görevleri arası 60 sn → 15 dk'da 45 sn'ye iner; aynı anda en fazla 1 → 2 yolcu görevi (`TASK_PACE`, `PACING` çarpanları).

| Görev | Ne yapılır |
|---|---|
| ♨ Kazanı besle | Kömür deposundan küreğe kömür al, kazan kapağına at. Basınç sürekli düşer. |
| ⇄ Makas kararı | Kabinde doğru kolu çek. |
| 🎫 Bilet / bilet turu | Kabindeki adisyon kağıdını al, yolculara tek tek bilet kes (yeni binenler biletini elinde tutar). |
| 🧳 Bagaj teslimi | Bavul başka vagonun rafında; bulup sahibine götür. |
| 🔍 Kayıp eşya | Trende kaybolan eşyayı bulup sahibine ver. |
| 💊 Hasta yolcu | İlk yardım çantasını kabinden al, hasta yolcuya uygula (battaniye de iyileştirir). |
| 🪟 Pencere iste / kırık pencere | Yolcu için pencereyi aç; kırık camı kazan dairesindeki tahtayla kapat. |
| 🔥 Yangın | Duvardaki söndürücüyü al, sol tık basılı tutup sık; gaz sınırlı, standa as. |
| 🚪 Sıkışan kapı | Ağır hasarda vagon kapısı sıkışır; kazan dairesindeki levyeyle zorla aç. |
| 👤 Kaçak yolcu | Biletsiz gölgeyi vagonlar arasında kovala, yakala. |
| 💡 Lambalar / 👻 hayaletler / ◆ kristal / 📷 fotoğraf / 🔭 teleskop | Biyom ve olaylara bağlı özel görevler (karanlık geçitte lambalar, düdükle beliren hayalet yolcular, pencereden kristal yakalama, dev canlı fotoğrafı, gizli portalı teleskopla bulma). |
| 🎭 Maskeler | Okyanus biyomu öncesi tüm yolculara maske tak, sonra topla, koliye doldur. |
| 🍲 Yemek siparişi | Bkz. §10. Sipariş kabul edilince yolcu masada **480 sn** bekler (diğer görevlerden çok uzun). |

**Eşya kuralı:** Oyuncu aynı anda **tek eşya** taşır. Sağ tık eşyayı yerine geri koyar. Eşyaların standları vardır (kürek, levye, söndürücü, ilk yardım, adisyon).

---

## 9. Yolcular

- **Figürler:** prosedürel; her biyomun kendi yolcu görünümleri + genel tipler (iş insanı, büyükanne, aşçı, saatçi, balonlu çocuk, pijamalı yolcu…). Oturuş/ayakta pozları; **yürürken bacak ve kollar sallanır**, gövde seker. Yüz: gözler, kaşlar, ağız — ifadeler: neutral, happy, sad, angry, surprised, scared, sleepy (göz kırpma, yumuşak geçiş). Bacaksız/hayvan figürler (ruh, geyik, tilki, kardan adam, cin, denizanası) yalnızca seker.
- **Yaşam (PassengerLife):** koltukta oturur, uyur (💤), koridorda gezinir, yemekli vagona gidip masaya oturur. Yürüyen yolcu önündeki oyuncuyu bekler (arkadan yaklaşınca durmaz).
- **İstek akışı:** yolcunun üstünde balon (🎫 🧳 🔍 💊 🪟 🍽️). Oyuncu yolcuyla konuşup kabul eder → süre başlar; geç kalırsa yolcu kızar (😠), mutluluğu düşer. Mutluluk yüz ifadesine ve bahşişe yansır.
- **Varış durağı:** her yolcunun ineceği durak vardır; o durakta iner (işi yarımsa bir sonrakinde). Durak kaçarsa inemeyen yolcular kızar.
- **Hikâyeler ve diyaloglar** (DialogueEngine + `stories/`): 55 karakterin her birinin dallanan bir hikâyesi var (biyoma özel ve genel karakterler, nadir karakterler; 3 yedek). Yolcuya tıklayınca diyalog kartı açılır: karakter cümlesi (yazı efektiyle), 2–4 seçenek; seçimler yolcunun mutluluğunu, prizmayı, bayrakları, yüz ifadesini değiştirir; hikâye birkaç katmanlı ve en az 2 sonlu, bazı seçenekler biyoma ya da duruma (pencere açık mı, elinde ne var) bağlı. Kalite kuralı: akıcı, edebi B2–C1 Türkçe, karakterlerin sesi ayrışır, seçenekler bir öncekine anlamlı cevap verir.

---

## 10. Yemekli vagon ve mutfak

- Yolcu masaya oturur, sipariş verir (tarif adı). Oyuncu kabul ederse **480 sn** süre başlar (360 sn'de ⌛).
- Akış: ocak altı dolabının kapağını aç → **tavayı** al → ocağa koy → kiler dolabını aç → raflardan **tarifteki malzemeleri sırayla** tavaya koy (malzemenin üstüne gelince adı görünür; tarif notu tezgâhta, tıklanınca büyür) → ocak ısısıyla pişir (kıvam: çiğ / tam kıvam / iyi / yanık; fazla beklerse **yangın**) → tepsiyi masadaki yolcuya götür → yolcu yer, bahşiş verir. Taşırken tepsi dökülebilir (%40 olasılık belirli durumlarda).
- **Yanlış malzeme** tavayı boşaltır, tarif baştan başlar. Ocak ısısı kazan basıncına bağlıdır (basınç düşükse ısı yok).
- 12 tarif (biyom temalı): Bulut pamuk şekeri, Hurmalı pilav, Neon erişte, Balık tava, Yıldız tozlu krep, Mantar sote, Sıcak salep, Mürekkepli makarna, Közde ekmek, Çiçekli omlet, Zaman keki, Kâğıt dürüm. Malzemeler 4 rafta (su, süt, krema, pirinç, şeker, sebze, balık, yıldız tozu…).
- Masada en fazla 3 yemek yiyen.

---

## 11. Duraklar ve peron

- Duraklar ~1100–1500 m arayla; ~520 m önce **"Sıradaki durak"** duyurusu. Tren kendiliğinden durmaz: oyuncu frenleme noktasından önce kabindeki **durak şalterini** çekmelidir, yoksa **durak kaçar** (deftere not, inemeyen yolcular kızar).
- Durunca: inecek yolcular körük kapılarından iner, peronda bekleyenler kuyruk ve kapı kilidi sistemiyle sırayla biner (birbirlerinin ve oyuncunun içinden geçmezler). En az 6 sn sonra kalkış mümkündür; **90 sn'lik kalkış penceresi** içinde şalter kaldırılırsa zamanında sayılır, aşılırsa gecikme notu.
- Yolculuk **bir durakta başlar**. Her durağa varışta **devam kaydı** alınır ("Yolculuğa devam et").
- **Peron gezintisi:** tren dururken körük kapısında **E — Perona in**. Peronda serbestçe yürünür ama raylara, peron uçlarından aşağı, parmaklığın ötesine çıkılamaz (PlatformWalk alanı + engel kutuları). **E — Trene bin** ile dönülür. Kalkışa 20 sn kala rozet kırmızıya döner; tren bir şekilde hareket ederse oyuncu kararmayla en yakın kapıya ışınlanır.
- **Peron görünümü:** havada süzülen ada gibi (altında sivrilen kaya kütlesi, sarkan kökler, çevrede süzülen kayalar); taş plaka zemin, kabartmalı sarı kenar şeridi, dökme demir sütunlu kanopi, fenerler, banklar, saksılar, bagaj arabası, kalkış panosu (bakınca sıradaki durak), posta kutusu, pınar, tartı, sinyal lambası (kalkış izni gelince yeşil), istasyon binası (sol peron; gişe, vitray, saat), büfe (sağ peron), bazen bankta uyuyan kedi.
- **Peron sakinleri:** trene binmeyen, başka tren bekleyen 4–7 kişi; bir kısmı bankta oturur, bir kısmı gezinir. Oyuncu banktaki boş koltuğa (yanlarına) oturabilir.
- **Büfe ve satıcı Nuri:** satıcı trene binmez; sağ perondaki büfenin içindedir. Açık servis camından erişilir (**E — Satıcı Nuri**). Menü fiyatsızdır (ürün kartları ızgarası, seçince açıklama + **Satın al**, sağ üstte **X**); **fiyatlar büfe duvarındaki kara tahta tabelada** yazar. Aynı durakta aynı ürün her alınışta pahalanır (tabela anında güncellenir), yeni durakta sıfırlanır. Ürünler: kömür çuvalı, yedek ilk yardım, çay, battaniye, adisyon rulosu, fener, maske kolisi; yemekli vagon varsa büfe paketleri (çay / sandviç ×5) de tezgâhtadır. Trende bedava olan ya da hiç bitmeyen şey satılmaz (tahta kazan dairesindeki yığından alınır, söndürücü elden bırakınca kendiliğinden dolar). Prizma yetmezse Nuri şaşırır.

---

## 12. Arayüz (HUD) ve ses

- HUD: sol üstte yolculuk (kalpler, yolcu sayısı, prizma), sağ üstte sıradaki durak/makas paneli ve görev kartları, sol altta kazan ve hız göstergesi, ortada hedef etiketi ve etkileşim ipucu ("E — …"), peron rozeti, popup bildirimleri, diyalog/satıcı kartı, Tab ile tren haritası.
- **Metin felsefesi (kesin kural):** Oyuncunun zaten gördüğü, animasyondan anladığı ya da kendi keşfedeceği şeyi **yazıyla anlatma**. Açıklama notu, "önce şunu yap", "standına as", "sağ tıkla geri koy", durum duyuruları gibi yazılar **eklenmez**. Yalnızca tehlike/görev uyarıları, yolcu konuşmaları, ödül bildirimleri ve kısa etkileşim ipuçları ("E — Perona in") kalır.
- Ses tamamen sentez: biyoma göre müzik (crossfade, dinamik katmanlar), anons "dıt-dıt", kapı, düdük, kazan, yangın, mutfak sesleri.

---

## 13. Geliştirme kuralları (bu projede çalışan ajanlar için)

1. **Satır sonlarını koru:** dosya başına CRLF/LF karışık. CRLF olanlar (ör.): `InteriorGame.js`, `Game.js`, `StopSystem.js`, `PassengerManager.js`, `PassengerLife.js`, `HUD.js`, `hud.css`. LF olanlar: `CarBuilder.js`, `KitchenSystem.js`, `PlatformMode.js`, `PlatformWalk.js`, `PlatformDecor.js`, hikâye dosyaları, yeni dosyalar. Kontrol: `tr -cd '\r' < dosya | wc -c`. Python ile düzenlerken `PYTHONUTF8=1` ve `open(..., newline='')`.
2. **Saf mantığı ayır ve test et:** oynanış kuralı içeren yeni kod mümkünse Three.js'ten bağımsız saf modülde (ör. KitchenSystem, DialogueEngine, PlatformWalk, WalkerQueue) ve Vitest testiyle.
3. Her değişiklikten sonra `npx vitest run` ve `npm run build` temiz olmalı; sonra **commit + push** (Türkçe commit mesajı). Dal: `tren-ici`.
4. **Doğrulama kısa olsun:** tarayıcıda `__RT` ile birkaç hedefli kontrol + gerekirse 1–2 ekran görüntüsü. Yüzlerce noktadan tarama/deneme yapma; hata üretilemiyorsa kullanıcıya adım sor.
5. Performans: prosedürel parçalar `kit.merge` ile birleştirilip paylaşılan geometri yapılır; tekrar eden nesnelerde `InstancedMesh`; uzak nesneler LOD ile gizlenir. Durak başına üçgen ve draw call bütçesine dikkat.
6. Görsel üslup: sıcak, masalsı, low-poly ama ayrıntılı; altın/pirinç (#d9a441), krem, bordo, koyu mor arayüz. Yazılar Türkçe ve imla açısından doğru (ç, ğ, ı, ö, ş, ü).
7. Yeni metin eklemeden önce §12'deki metin felsefesini uygula.
8. Bir özelliği büyük ölçüde değiştirmeden önce `docs/` altındaki ilgili tasarım belgesini oku; yeni büyük özellik için önce benzer bir tasarım belgesi yaz.

---

## 14. Bilinen sınırlar / açık konular

- Büfe yalnızca sağ peronda (satıcı hep sağda).
- Perondaki yolcularla konuşma yok; yalnızca yanlarına oturulabilir.
- Fenerler gerçek ışık değil (emissive), shader yeniden derlemesini önlemek için.
- Uzak raylar makas kavşaklarını göstermez (düz uzantı).
- README.md'nin bazı kısımları (test sayısı, 2.x dış görünüm anlatımı) eskidir; güncel bilgi bu belgede ve kodda.
