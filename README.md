# RÜYA TRENİ 3.0 — Trenin İçinde

Rüya dünyaları arasında yolculuk eden bir trenin **içinde** geçen, birinci şahıs (FPS) tarayıcı oyunu.
Vagonlar arasında koş, yaklaşan makas için kabine yetiş ve kolu çek, kazanı besle, yolcuların biletlerini kontrol et,
yangınları söndür, pencereden kristal yakala ve dev canlıların fotoğrafını çek — dışarıda 12 rüya dünyası akıp giderken.

## Çalıştırma

Gereksinim: Node.js 18+ (Node 24 ile test edildi), WebGL destekli masaüstü tarayıcı.

```powershell
npm install
```

```powershell
npm run dev
```

Tarayıcıda `http://localhost:5173` adresini aç.

| Komut | Açıklama |
|---|---|
| `npm run dev` | Geliştirme sunucusu (Vite) |
| `npm run build` | Üretim derlemesi → `dist/` |
| `npm run preview` | Derlemeyi yerelde sun |
| `npm test` | Birim testleri (Vitest, 99 test) |

## Kontroller

| Girdi | İşlev |
|---|---|
| Fare | Bakış (oyun başlayınca fare kilitlenir) |
| W / A / S / D (veya oklar) | Yürü |
| Shift | Koş (nefes çubuğu sınırlı) |
| C | Eğil |
| E veya Sol tık | Etkileşim (kol, kapı, eşya, yolcu, pencere) |
| Sol tık (basılı) | Yangın söndürücüyü sık |
| Q | Elindekini bırak |
| Tab | Tren haritası |
| Boşluk | Rüya Odağı |
| P / Esc | Duraklat (Esc fare kilidini de bırakır) |
| M | Ses aç/kapat |
| F3 | Debug paneli |

Bütün tuşlar, fare hassasiyeti ve Y ekseni **Ayarlar** menüsünden değiştirilebilir.

## Tren içi oynanış (3.0)

- **Tren:** Kabin (önde, ön camdan yol görünür) → Kazan dairesi → 2–5 yolcu vagonu → Gözlem vagonu (cam tavan) → Koleksiyon vagonu. Vagonlar körüklü kapılarla bağlı; tren şerit değiştirirken iç mekân onunla birlikte yalpalar.
- **Makas:** Yaklaşan makas her vagondaki sinyal panosunda ve üst göstergede geri sayımla duyurulur (~25–32 sn önce). Panoda her şerit için ⚠ tehlike / ◆ ödül işaretleri var. Kabindeki **SOL / DÜZ / SAĞ** kollarından biri çekilir; kol çekilmezse tren düz gider. Gecikmeli, titrek, hızlı ve gizli makaslar kol kullanımını değiştirir.
- **Tempo:** Tren 9 m/s'de başlar, en fazla 16 m/s'ye çıkar; biyomlar 2–2,5 dakika sürer.
- **Kazan ve fren:** Basınç sürekli düşer; kömür deposundan küreğe kömür alıp kazan kapağına atmak gerekir. Düşük basınç treni yavaşlatır. Fren zaman kazandırır ama skor ×0,7.
- **Görevler:** Bilet kontrolü, bagaj teslimi (bavul başka vagonun rafında), yangın söndürme, kırık pencereyi tahtayla kapatma, karanlık geçitte lambaları yakma, hayalet yolcularla konuşma, pencereyi açıp kristal yakalama, özel olayların fotoğrafını çekme, teleskopla gizli portal bulma, gramofonla parça değiştirme.
- **Hasar:** Engele çarpınca tren sarsılır, oyuncu sendeler; bir vagonda yangın çıkar ya da pencere kırılır. Söndürülmeyen yangın tekrar hasar verir. Bütünlük çok düşerse son yolcu vagonu "rüyada kaybolur".
- **Rüya Durağı:** Özel istasyonda tren yavaşlayıp durur, yolcular biner; ödülü, durağa vardığında trenin bulunduğu şerit belirler.

## Oyunun içeriği

- **Makas sistemi:** Tek, Çift, Zincir, Titrek, Gecikmeli, Hızlı ve Gizli makaslar. Çapraz raylar trenle aynı eğriyi kullanır, ışınlanma yoktur. Giriş tamponu, coyote süresi ve mükemmel zamanlama bonusu vardır.
- **Engeller:** Sabit, şerit değiştiren, zamanlı, düşen, takip eden, kesen, karşıdan gelen ve yanılsama (serap) davranışları. Bütün dinamik hareketler trenin kalan mesafesine bağlıdır. Bu yüzden Rüya Odağı yavaşlaması ya da hız tüneli adaleti bozmaz. Desen üreticisi her engel satırının kaçınılabilir olduğunu garanti eder ve bu testle doğrulanır.
- **Mekanikler:**
  - Yolcu türleri: normal, biyoma özel, VIP, nadir, gizemli, hayalet.
  - Combo ×1–×5.
  - Her 5 yolcuda bir vagon (en fazla 6). Hasar alınca son vagon kopar.
  - Düdük: hayalet yolcuları ortaya çıkarır, yaratıkları kaçırır, gizli portalları açar, özel yolcuları çağırır.
  - Rüya Odağı: zaman yavaşlar, skor ×2, yakındaki her şey trene çekilir, kalkan oluşur.
  - Kristaller: odak, altın, kalp, prizma.
  - Riskli ve güvenli rotalar, özel istasyonlar.
- **12 ana biyom:** Bulut Ovası, Çöl Mirajı, Neon Şehir, Gece Okyanusu, Kozmik Boşluk, Zümrüt Orman, Kristal Buzul, Uçan Kütüphane, Volkanik Cam Dünyası, Dev Bahçe, Zaman Vadisi, Origami Krallığı. Her birinin kendine ait paleti, zemini, prop'ları, uzak katmanı, canlıları, parçacıkları, engelleri, yolcuları, büyük gösterisi, müzikleri ve ambiyansı vardır.
- **3 mikro ve gizli dünya:** 2 mikro-biyom ve gizli geçitle girilen 1 gizli dünya (Dev Saatin İçi).
- **Dream Director:** Olayları ağırlıklı nadirlikle seçer (Yaygın, Nadir, Çok Nadir, Efsanevi). Cooldown ve tekrar önleme uygular, biyom uyumuna bakar, çakışmaları engeller ve son 20 saniyelik oyuncu performansına göre içerik seçer.
  - 7 atmosferik olay.
  - 8 oynanış olayı.
  - 5 özel karşılaşma: Gökyüzü Balinası, Hayalet Lokomotif, Leviathan, Mekanik Ejderha, Kozmik Kapı.
- **Music Director:** 43 özgün, prosedürel besteli parça; ana biyomların her birinde en az 2 parça var. Shuffle Bag ile tekrar önlenir, parçalar crossfade ile geçer. Dinamik katmanlar combo, tehlike ve odak durumuna tepki verir. Web Audio ile sentezlenmiş 25 enstrüman, ses efektleri ve biyom ambiyansları vardır.
- **Rüya Kapısı:** Her biyom için ayrı tasarlanmış bir portal. Geçişte zemin kapıdan itibaren değişir, yeni prop'lar dalga gibi belirir, gökyüzü/sis/ışık yumuşakça değişir, müzik filtre süpürmesiyle crossfade olur ve biyom adı ekranda görünür.
- **Koleksiyon:** 6 kozmetik tren, 5 düdük sesi, 16 başarım ve Rüya Atlası. Kayıtlar `localStorage`'da tutulur ve her erişim `try/catch` ile korunur.
- **Grafik:**
  - ACES tone mapping, bloom, üstel sis.
  - Vinyet, film grain, kromatik sapma, radyal hız bulanıklığı.
  - Kalite seviyeleri: Düşük, Orta, Yüksek, Otomatik. Uyarlanabilir çözünürlük.

## Proje yapısı

```
src/
  config/     sabitler, biyom verisi, zorluk tablosu
  core/       Game (orkestratör), GameLoop, EventBus, Random, ObjectPool, AssetManager
  rendering/  Renderer, Camera, Sky, Lighting, PostProcessing, ParticleSystem
  world/      WorldManager, BiomePlan, BiomeManager, ChunkManager, TrackManager, Ground, DreamGate
  biomes/     BiomeBase, kit, 12 ana biyom klasörü, MicroBiomes
  train/      Train, Locomotive, WagonManager, TrainAnimation, TrainSkins
  gameplay/   TrackPath, SwitchSystem, PatternGenerator, Obstacle*, Passenger*, Collectible*, ...
  director/   DreamDirector, DifficultyDirector, EventDirector, EncounterDirector, EventCatalog, encounters/
  audio/      AudioManager, MusicDirector, MusicLibrary, Sequencer, Instruments, SoundEffects, AmbientSounds, ShuffleBag
  ui/         UIController, HUD, MainMenu, SettingsMenu, PauseMenu, GameOverScreen, CollectionMenu
  input/      KeyboardInput
  systems/    SaveSystem, AchievementSystem, DebugSystem, PerformanceMonitor
styles/       main, menu, hud, animations
tests/        gameplay, systems, world, audio
```

Mimari ayrıntıları ve güncel durum `PROJECT_STATUS.md` dosyasındadır.

## Debug ve otomasyon

`F3` paneli şunları gösterir: FPS, draw call, üçgen sayısı, biyom, zorluk aşaması, Director durumu ve planlanan olaylar. Panelden biyoma ışınlanabilir, olay tetikleyebilir, ölümsüz modu ya da otopilotu açabilirsin.

Konsolda `window.__RT` arayüzü vardır:

| Komut | İşlev |
|---|---|
| `__RT.state()` | Oyunun anlık durumu |
| `__RT.start()` | Koşuyu başlat |
| `__RT.warp('neon')` | Biyoma ışınlan |
| `__RT.event('skyWhale')` | Olay tetikle |
| `__RT.autopilot()` | Otopilotu aç |
| `__RT.god()` | Ölümsüz modu aç |
| `__RT.step(30)` | Simülasyonu 30 saniye hızlı ileri sar |
| `__RT.perf()` | Performans ölçümleri |
