# Değişiklik Günlüğü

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
