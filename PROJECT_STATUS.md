# RÜYA TRENİ 3.0 — Proje Durumu

> **3.0 (dal: `tren-ici`)**: Oyun artık tamamen tren içinde, birinci şahıs geçiyor. 2.1 sürümü `master` dalında `82bacd1` commit'inde korunuyor.

## 3.0 Tren İçi Mimari

| Modül | Sorumluluk |
|---|---|
| `interior/TrainLayout.js` | Saf mantık: vagon sırası, tren koordinatı (u, v), yürünebilir alan, kapılar, engeller, vagon ekleme/çıkarma, oyuncu kurtarma |
| `interior/CarBuilder.js` | Vagon iç modelleri (kabin, kazan, yolcu, gözlem, koleksiyon), camlar, lambalar, etkileşimli nesneler |
| `interior/TrainInterior.js` | Vagonları her karede tren yoluna oturtma, tren → dünya dönüşümü, kollar/göstergeler/lambalar/camlar, sinyal panosu çizimi |
| `player/FirstPersonController.js` | Pointer Lock, yürüme/koşma/eğilme, çarpışma, kamera (vagon dönüşü × bakış) |
| `interior/InteriorGame.js` | Etkileşim, eşyalar, kabin kontrolleri, kazan, NPC'ler, görevler, durak duruşu, hasar etkileri |

Dış dünya sistemleri (biyomlar, makas, engel, Director, müzik) değişmeden çalışır; tren içi oyun bunlara olaylarla bağlanır.

### 3.0 test sonuçları (27.11.2026)
- `npm test`: 105/105 geçti (yeni: TrainLayout 5 test, makas kolu testi).
- `npm run build`: başarılı.
- **Tarayıcı (Vite dev, `__RT` ile):**
  - Kabinde SOL kolu çekildi, tren 1. şeritten 0. şeride geçti.
  - Etkileşimlerin hepsi gerçek ışın hedeflemesiyle tetiklendi; konsol hatası yok:
    - Kazan basıncı %20 → %47.
    - Yangın söndürüldü, kırık pencere tahtayla kapatıldı.
    - Bavul sahibine teslim edildi, pencere kristali yakalandı.
    - Hayaletler düdükle belirdi, fotoğraf görevi tamamlandı.
    - Gramofon, fren, durakta duruş ve binme, vagon ekleme/kaybetme çalıştı.
  - Otopilotla 5 dakikalık koşu hatasız tamamlandı: vagon sayısı 2'den 4'e çıktı; ihmal edilen kazan treni ~4 m/s'ye yavaşlattı.
  - Tren içi görünümde 60 FPS'e yakın (panel önde), ~97 draw call.
- **Bilinen:**
  - Koleksiyon vagonunda gramofon masası arka bölümü kapatıyor; arka lambaya uzanılabiliyor ama arkaya yürünemiyor.
  - Görsel kontrol yalnızca kabin, yolcu, gözlem ve kazan vagonları için ekran görüntüsüyle yapıldı.
  - Gerçek fare ve klavyeyle uzun bir oyun testi henüz yapılmadı (otomasyon Pointer Lock kullanamıyor).

---

# RÜYA TRENİ 2.1 — Proje Durumu (önceki sürüm)

> Bu dosya projenin **gerçek** durumunu yansıtır. Her geliştirme aşamasının sonunda güncellenir.

## Mimari Özeti

Teknoloji: JavaScript ES Modules · Three.js 0.170 · Web Audio API · Vite 6 · Vitest 3.

### Koordinat sistemi
- Tren `-Z` yönünde ilerler. Mantıksal ilerleme `d` (metre) ve dünya konumu `z = -d`.
- Üç şerit: `x = (lane - 1) * 4` → `-4, 0, 4`.
- Dinamik engellerin bütün oynanış hareketleri **duvar saatine değil trenin kalan mesafesine** (`rem = obstacle.d - train.d`) bağlıdır. Böylece Rüya Odağı yavaşlaması, hız tüneli veya FPS dalgalanması adaleti bozmaz: trenin engele ulaştığı anda engelin durumu, üretim anında belirlenmiştir.

### Katmanlar ve sorumluluklar

| Katman | Dosyalar | Sorumluluk |
|---|---|---|
| `core/` | Game, GameLoop, GameState, EventBus, Random, ObjectPool, AssetManager | Oyun yaşam döngüsü, sabit zaman adımlı döngü, olay veri yolu, seed'li RNG, nesne havuzu, ortak geometri/materyal önbelleği |
| `config/` | gameConfig, biomeConfig, difficultyConfig | Sabitler, biyom sıraları, zorluk tablosu |
| `rendering/` | Renderer, Camera, PostProcessing, Lighting, ParticleSystem, Sky | WebGL, uyarlanabilir çözünürlük, takip kamerası, bloom + son işlem, GPU ortam parçacıkları + CPU patlama parçacıkları, gökyüzü kubbesi |
| `world/` | WorldManager, ChunkManager, TrackManager, EnvironmentManager, BiomeManager, Ground, DreamGate | 90 m'lik chunk slotları, ray çizimi (instanced), makas çaprazları, zemin shader'ı (iki biyom arası sınır karışımı), biyom planı, Rüya Kapısı |
| `biomes/` | BiomeBase + 12 biyom + MicroBiomes | Prosedürel prop'lar (vertex-color birleştirilmiş, instanced), uzak katman, animasyonlu canlılar, biyom gösterisi, biyoma özel engel ve yolcu görünümleri |
| `train/` | Train, Locomotive, WagonManager, TrainAnimation, TrainSkins | Prosedürel lokomotif, vagonlar (yol geçmişini takip eder), animasyonlar, kozmetik kaplamalar |
| `gameplay/` | TrackPath, PatternGenerator, SwitchSystem, ObstacleManager, ObstacleFactory, PassengerManager, CollectibleManager, ScoringSystem, HealthSystem, DreamFocus, WhistleSystem, RiskRewardSystem, StationSystem | Saf mantık + görsel yöneticiler |
| `director/` | DreamDirector, DifficultyDirector, EventDirector, EncounterDirector, encounters/* | Mesafe ekseninde olay planlama, nadirlik, cooldown, çakışma kontrolü, performansa göre uyarlama |
| `audio/` | AudioManager, MusicDirector, MusicLibrary, Sequencer, Instruments, SoundEffects, AmbientSounds, ShuffleBag | Web Audio grafiği, prosedürel besteler, shuffle bag, crossfade, dinamik katmanlar |
| `ui/` | UIController, MainMenu, HUD, PauseMenu, SettingsMenu, GameOverScreen, CollectionMenu | DOM tabanlı arayüz |
| `systems/` | SaveSystem, AchievementSystem, DebugSystem, PerformanceMonitor | Kalıcı kayıt, başarımlar, F3 paneli, FPS ölçümü |

### Bağımlılık yönü (döngüsel bağımlılık yok)
`config` ← `core` ← (`rendering`, `audio`, `systems`, `input`) ← `world`/`biomes`/`train`/`gameplay` ← `director` ← `core/Game` ← `ui` ← `main`.
Saf mantık modülleri (`TrackPath`, `SwitchSystem`, `PatternGenerator`, `ScoringSystem`, `HealthSystem`, `DreamFocus`, `ShuffleBag`, `SaveSystem`, `DreamDirector` seçim mantığı) Three.js'e bağımlı değildir ve Node üzerinde birim testleri koşar.

### İçerik üretimi
- Görsel chunk ufku: 6 × 90 m önde.
- Oynanış içerik ufku: `max(230 m, hız × 8.5 s)` — hız arttıkça spawn mesafesi artar.
- Desen üreticisi “beat” tabanlıdır: makas bölgesi → çapraz ray → engel satırı. Her engel satırı için, trenin olabileceği **her** şeritten erişilebilir boş bir şerit bulunduğu doğrulanır (adalet testi `tests/gameplay/patternFairness.test.js`).

## Geliştirme Aşamaları

| # | Aşama | Durum |
|---|---|---|
| 1 | Proje iskeleti ve çalışan çekirdek | Tamamlandı |
| 2 | Çekirdek oynanış | Tamamlandı |
| 3 | Tren ve görsel kalite | Tamamlandı |
| 4 | Temel oyun mekanikleri | Tamamlandı |
| 5 | Biyom sistemi (12 ana + 6 mikro + 4 gizli) | Tamamlandı |
| 6 | Dream Director | Tamamlandı |
| 7 | Music Director ve ses | Tamamlandı |
| 8 | Biyom geçişleri ve sinematikler | Tamamlandı |
| 9 | Menüler ve koleksiyon | Tamamlandı |
| 10 | Optimizasyon ve son testler | Tamamlandı (gözlemler aşağıda) |

## Son Test Sonuçları (27.11.2026)

**Otomatik testler.** `npm test` → 99/99 geçti:
- Makas sistemi (tampon, coyote, gecikmeli, titrek, zincir, mükemmel).
- Desen adaleti: 5 aşama × 12 biyom × 12 seed ve bütün içerik olayları.
- Engel davranışları ve çarpışma; skor, combo, can, Rüya Odağı.
- Biyom planı ve döngü; biyom modülleri duman testi (22 biyom).
- Dream Director: tekrar önleme, cooldown, nadirlik, biyom uyumu, çakışma, performans.
- Müzik kütüphanesi: her biyomda ≥2 parça, parçalar birbirinden farklı, art arda aynı parça yok.
- Kayıt sistemi: bozuk veri ve erişilemeyen depolama.

**Derleme.** `npm run build` başarılı.

**Tarayıcı testleri** (Vite dev sunucusu, `window.__RT` ile):
- Ana menü canlı arka planla açılıyor; konsol hatası yok.
- Otopilotla 180 saniyelik koşu: 6 biyom ve mikro biyom görüldü, 15 farklı olay tetiklendi, her geçişte müzik değişti, kaçınılmaz çarpışma olmadı.
- Otopilot kapalıyken çarpışma → can kaybı, vagon kopması, combo sıfırlama → ölüm → "UYANDIN" ekranı ve istatistikler → rekor localStorage'a kaydedildi → Tekrar Dene → Ana Menü akışı çalıştı.
- 21 olay ve karşılaşmanın tamamı zorlanarak tetiklendi; 22 biyoma (gizli dünyalar dahil) ışınlanıldı. Hiçbir hata oluşmadı.
- 20 km'lik koşu sonrasında 120 saniye daha simülasyon: geometri/doku/shader sayısı sabit, heap 171 → 178 MB.

**Performans** (bu makine, Orta kalite, panel önde):
- 60 FPS (16,7 ms/kare), 72–103 draw call, 270–540 bin üçgen.
- Simülasyon maliyeti (render hariç): 30 FPS adımlarla ≈ 4,2 ms/adım.

## Bilinen Sınırlamalar ve Gözlemler
- Bütün biyomlar ilk ziyaretlerinde inşa edilip bellekte tutulur (toplam ~1100 geometri). Bellek kararlı, ama çok düşük bellekli cihazlarda ilk ziyaret sırasında kısa takılmalar olabilir.
- Uzun koşularda dünya koordinatları büyür (20 km'de float hassasiyeti ≈ 2 mm); görsel sorun gözlenmedi, orijin kaydırma yapılmadı.
- Görünmeyen sekmede tarayıcı kareleri kısıtlar; oyun `visibilitychange` ile duraklar.
- Otomatik tarayıcı testi (Playwright) kurulmadı; uçtan uca testler `window.__RT` API'si ile elle koşturuldu.
- Görsel denge (sis yoğunluğu, bloom) yalnızca birkaç biyomda ekran görüntüsüyle kontrol edildi (Bulut, Neon, Volkan, Orman, Kozmik); diğer biyomlar oyun içinde gözden geçirilmeli.
- Mükemmel makas sayacı otopilot testlerinde 0 kaldı (otopilot erken karar verir); gerçek oyuncu girişinde birim testleriyle doğrulandı.

## Sonraki Adımlar
- Bütün biyomlarda görsel ince ayar (sis/bloom/exposure).
- Playwright ile uçtan uca duman testi.
- Biyom görsellerinin kullanılmadığında bellekten atılması (LRU).

## Teknik Riskler
- **Prosedürel müzik kalitesi:** Rastgele frekans yerine akor ilerlemesi + motif tabanlı melodi üretimi; her parça sabit seed ile kendine özgü.
- **Draw call sayısı:** Prop'lar vertex-color ile tek geometriye birleştirilir ve InstancedMesh ile çizilir; biyom başına ~4–8 çizim çağrısı.
- **Makas geometrisi:** Tren ile ray aynı eğri fonksiyonunu (`TrackPath.crossoverX`) kullanır, bu yüzden tren rayı birebir takip eder.
- **Biyom geçişinde pop-in:** Yeni biyom prop'ları shader tabanlı `uRevealZ` ile kapının ötesinde gizlenir, geçişte dalga şeklinde açılır.
- **Gizli geçit:** Plan önceden üretildiği için gizli biyoma girişte beyaz “warp” flaşı altında ileri chunk'lar yeniden üretilir.
