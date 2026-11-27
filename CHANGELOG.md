# Değişiklik Günlüğü

## 3.0.0 — Trenin İçinde (`tren-ici` dalı)

### Eklendi
- **Birinci şahıs oyun:** Pointer Lock ile fare bakışı; yürüme, koşma (nefes), eğilme; kafa sallanması, tren sarsıntısı ve çarpışmada sendeleme.
- **Prosedürel tren iç mekânı:** Önde kabinli (cab-forward) lokomotif, kazan dairesi, yolcu vagonları (koltuklar, bagaj rafları, masalar), cam tavanlı gözlem vagonu, koleksiyon vagonu (tren maketleri, başarım kupaları, gramofon), vagonlar arası körükler, açılabilen/kırılabilen camlar, tavan lambaları.
- **Etkileşim sistemi:** Nişangâh ve ipucu, elde taşınan eşyalar (kürek, tahta, söndürücü, bavul, fotoğraf makinesi).
- **Kabin kontrolleri:** SOL / DÜZ / SAĞ makas kolları (`SwitchSystem.setLever`), düdük ipi, fren kolu, basınç göstergesi; bütün vagonlarda canlı sinyal panosu.
- **Kazan basıncı mekaniği** ve hıza etkisi.
- **Tren içi görevler:** bilet, bagaj, yangın, kırık pencere, lamba, hayalet yolcu, pencere kristali, fotoğraf, teleskop, gramofon.
- **Rüya Durağı'nda gerçek duruş:** Fren eğrisiyle yanaşma, 6 sn bekleme, yolcuların binmesi.
- **Hasar etkileri:** Yangın veya kırık pencere, son yolcu vagonunun kaybolması.
- **HUD:** Görev listesi (konum ve süre), basınç çubuğu, fren/durak bayrakları, Tab ile tren haritası (oyuncu konumu, görevler, kabine yürüme süresi).
- **Ayarlar ve başarımlar:** Fare hassasiyeti ve Y ekseni ters çevirme ayarları; "Usta Kondüktör" ve "Rüya Fotoğrafçısı" başarımları.
- **Test ve debug:** `TrainLayout` birim testleri (yürünebilir alan, kapılar, vagon ekleme/çıkarma, kurtarma); `__RT.lookAt()` ve `__RT.step()` debug yardımcıları.

### Değişti
- **Tempo yavaşlatıldı:** Hız 9–16 m/s, makas duyurusu ~32 sn, desen tepki aralıkları 26→16 sn, biyomlar 16–19 chunk.
- **Kontroller:** A/D artık yürüme tuşu. Makas kabindeki kollardan, düdük iplerden kullanılıyor.
- **Vagonlar:** Her 5 yolcuda bir iç mekâna yeni bir yolcu vagonu ekleniyor.
- **Menü:** Ana menü dış kameralı canlı sahneyi korudu; oyun başlayınca kamera tren içine geçiyor.
- **Olay sıklığı:** Dream Director'ın beat başına olay olasılığı yavaş tempoya göre artırıldı.

### Düzeltildi
- **Etkileşim ışını:** Kamera güncellemesinden sonra hesaplanıyor; hareket eden trende titreme yok.
- **Açılış:** `requestAnimationFrame`'e bağlı değil; arka plandaki sekmede takılmıyor.

## 2.1.0 — İlk tam sürüm

### Eklendi
- **Proje altyapısı:** Vite + Three.js 0.170 modüler mimarisi, sabit zaman adımlı oyun döngüsü, EventBus, seed'li RNG, nesne havuzları.
- **Ray ve makaslar:** Üç şeritli ray sistemi, 90 m'lik chunk geri dönüşümü, instanced raylar. Gerçek çapraz ray geometrisi ve yükselme animasyonu.
- **Makas türleri:** 7 makas türü, giriş tamponu, coyote süresi, mükemmel zamanlama.
- **Desen üreticisi:** Adalet garantili, hızla büyüyen spawn mesafesi.
- **Engeller ve çarpışma:** 8 engel davranışı, 30'dan fazla engel görseli, çarpışma, kıl payı, çarpışma sonrası rahatlama.
- **Oynanış mekanikleri:**
  - 6 yolcu türü, combo ×1–×5, vagon sistemi (koparak ayrılan vagon animasyonu).
  - Düdük ve oynanış etkileri, Rüya Odağı (yavaşlama, mıknatıs, kalkan, ×2 skor).
  - Kristaller, Rüya Zinciri, halkalar, riskli/güvenli rotalar, özel istasyonlar, gizli portallar.
- **Tren:** Prosedürel lokomotif (animasyonlu tekerlekler ve biyeller), buhar ve kıvılcım parçacıkları, hasar/odak/geçiş animasyonları, 6 kozmetik kaplama.
- **Biyomlar:** 12 ana biyom, 6 mikro-biyom, 4 gizli dünya. Her biri kendi prop'larına, uzak katmanına, canlılarına, gösterisine, yolcularına ve engellerine sahip.
- **Görsel:**
  - Shader tabanlı tek zemin; iki biyom arasında kapı sınırında karışır.
  - Gökyüzü kubbesi: yıldızlar, bulut tülleri, aurora.
  - Rüya Kapısı: biyoma göre 14 farklı stil; yeni prop'lar dalga şeklinde açılır.
  - Son işlem: bloom, vinyet, grain, kromatik sapma, hız bulanıklığı, odak tonu, flaş.
  - Kamera: dinamik FOV, roll, sarsıntı, sinematik odak ve geçiş hareketi.
- **Dream Director:** Mesafe ekseninde olay planlama, nadirlik, cooldown, tekrar önleme, biyom uyumu, çakışma kontrolü, performansa göre uyarlama. 20 olay ve 5 set-piece karşılaşma.
- **Zorluk Direktörü:** 5 aşama, performans ve döngüye göre ayarlama, sonsuz döngü.
- **Ses:**
  - 25 sentez enstrümanı, motif tabanlı besteci, 43 özgün parça.
  - Music Director: Shuffle Bag, crossfade, dinamik katmanlar, karşılaşma müzikleri.
  - Biyom ambiyansları, makas türüne özgü sesler, hıza bağlı motor sesi.
- **Arayüz:** Canlı arka planlı ana menü, Nasıl Oynanır, Koleksiyon (trenler, düdükler, başarımlar, Rüya Atlası), İstatistikler, Ayarlar (ses, kalite, tuş atama), HUD, duraklatma, "UYANDIN" ekranı.
- **Sistemler:** localStorage kaydı (hataya dayanıklı), 16 başarım, kilit açma, F3 debug paneli, `window.__RT` otomasyon API'si, FPS ölçümü ve uyarlanabilir çözünürlük.
- **Testler:** 99 birim testi.
