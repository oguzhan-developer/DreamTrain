# Peron zıplatıcısı: karşı perona animasyonlu geçiş

## Amaç

Durakta peronda gezerken oyuncu trenin etrafından dolaşmadan karşı perona geçebilsin.
- Peronun giriş bölümüne, gişeye ve Nuri'nin büfesine yakın bir yere, **iki peronda da karşılıklı birer zıplatıcı** konur.
- Oyuncu zıplatıcının üstüne gelir, **karşı perona bakar** ve **Boşluk** tuşuna basar.
- Trenin üstünden yay çizerek, **ışınlanır gibi zıplayarak** karşıdaki zıplatıcının üstüne iner.

## Uygulama notu (uygulandı)

Kod: `src/gameplay/JumpPad.js` (mantık + görsel), `PlatformMode.jump()`, `FirstPersonController.hop()`, testler `tests/gameplay/jumpPad.test.js`. Prompttan farklar:
- Yer: z = 6, x = ±3,8 (z = 4 kolon/konsol hizasıydı). Gişeden ≈11,6 m, büfe camından ≈11 m.
- Yay: peron çatısı (alt yüzü ≈4,5 m, saçak x ≈ 1,9) trenin tavanından (≈5,05 m) alçakta ve trenin üstüne uzanıyor; trenin üstünden görünür bir yay çizilemez. Bu yüzden tren zıplatıcıların arasındaki rayı kapatıyorsa (uzun tren) zıplanmaz: iki zıplatıcı da kırmızıya döner, oklar akmayı keser, basınca zıplatıcı yana sarsılır (ekrana yazı yok). Yol açıkken oyuncu saçağın altında ≈1,6 m yükselip rayların üstünden karşıya iner; ekran hiç örtülmez (ilk sürümdeki beyaz parıltı kullanıcı isteğiyle kaldırıldı).
- Ses: yalnız kalkışta yay sesi; iniş sessiz (zıplatıcı parlar, parçacıklar yükselir).
- Zıplama mevcut inme/binme geçişinin (`fps.trans`) üstüne kurulu: hareket kilidi, duraklatma, geçişte E'nin tüketilmesi ve tren kalkarsa kurtarma hazır gelir.
- Boşluk menüde ya da odaklı düğmede `preventDefault` edilmez (düğmeler Boşluk'la basılmaya devam eder).

## Mevcut yapı (okumadan başlama)

- **Peron modu:** `src/interior/PlatformMode.js`.
  - Oyuncu peronda iken `fps.platform = { stop, area, pos: {x, z} }` olur. Koordinatlar durak grubunun yerel uzayındadır: x < 0 sol peron, x > 0 sağ peron, tren x = 0 ekseninde.
  - İpuçları `_platformHint` / `_trainHint` biçimindedir (`E — Trene bin`).
  - Bakış kontrolü: `-Math.sin(fps.yaw)` ile `LOOK_MIN = 0.6`.
- **Kamera ve hareket:** `src/player/FirstPersonController.js`.
  - `enterPlatform(stop, x, z)` ve `trans` (inme/binme geçişi, smoothstep).
  - Peronda yürüme: `moveOnPlatform(area, …)` (`PlatformWalk.js`, `PLATFORM_H = 0.9`).
- **Peron geometrisi:** `src/gameplay/StopSystem.js` › `_sharedGeo()`.
  - `STOP.platformX = 2.15` (peron kenarı), `PLATFORM_W = 4.2`, sarı güvenlik çizgisi `px + 0.62`.
  - Lambalar `px + 0.9`; kolonlar `px + W − 0.7`; saçak `px − 0.25`, y ≈ 4.58–4.9.
  - Engeller `obs` listesinde, yürünebilir alan `buildPlatformArea`.
  - Girişler (arka duvar açıklıkları) `gaps`: sol `z ∈ [−10.2, 10.2]`, sağ `z ∈ [13.4, 22.6]`.
- **Gişe:** sol peron binasında, `BOOTH.z = −5.65` (`src/gameplay/TicketBooth.js`, `src/business/BoothRate.js`).
- **Nuri'nin büfesi:** sağ peronda, `KIOSK.z = 18`, servis camı z 17.2–18.8 (`src/gameplay/Kiosk.js`).
- **Tuşlar:** `src/config/gameConfig.js` › `DEFAULT_KEYS` ve `ACTION_LABELS`.
  - Boşluk (`Space`) şu an hiçbir eyleme bağlı değil; `KeyboardInput.js` yalnızca `preventDefault` yapıyor.
  - Ayarlar menüsü `ACTION_LABELS`'tan tuş satırlarını kendisi üretir.
- **Diğer:**
  - Sesler: `src/audio/SoundEffects.js` (`whoosh`, `sparkle`, `chime`, `footstep`).
  - Parçacıklar: `game.particles.glow.emit(...)` (dünya koordinatı).

## İstenen davranış

1. **Yer.** Zıplatıcılar iki perondaki **aynı z'de, karşı karşıya** durur.
   - Gişe (z −5.65) ile büfe (z 18) arasında, giriş açıklıklarına yakın bir z seç (öneri: z ≈ 6–10). Lamba, bank, kolon, tabela, büfe ve gişe engelleriyle çakışmayan noktayı `obs` ile doğrula.
   - x ≈ ±(px + 1.4…1.6): sarı çizginin gerisinde, peronun ortasına yakın.
   - Bütün duraklarda ve en uzun trende de aynı yerde olsun; peron ortak geometrisi her durakta aynı.
2. **Görünüş (rüya teması, pirinç + gece mavisi).**
   - Yere gömülü yuvarlak bir yaylı platform, yaklaşık 1,1 m çap. Pirinç çerçeve, ortada yumuşak parlayan halka.
   - Karşı perona bakan 2–3 küçük ok/şerit işareti; yere çizilmiş, metin yok.
   - Halka yavaşça döner ya da nabız gibi atar. Oyuncu üstündeyken ve karşıya bakarken parlaklık artar.
   - Kaplama birleştirilmiş ortak geometriye gömülmesin: animasyonlu parçalar ayrı mesh olsun (kiosk/gişe gibi durak başına oluşturulur, durak silinince atılır).
   - Öneri: yeni modül `src/gameplay/JumpPad.js` › `createJumpPads({ group, decor, px, W, H })`. Dönüş: `{ pads: [{ side, x, z, r }], tick(dt, glow), dispose }`.
3. **Tetikleme koşulları.** Hepsi aynı anda sağlanmalı:
   - Durak `stopped`, oyuncu peron modunda.
   - Geçişte değil, oturmuyor, diyalog/Nuri/gişe/Tab menüsü açık değil.
   - Oyuncu bir zıplatıcının yarıçapı içinde.
   - Bakış karşı perona dönük: `-Math.sin(yaw) * -Math.sign(pos.x) ≥ LOOK_MIN`, yani perondaki "trene bak" koşulunun aynısı.
4. **Tuş.** `DEFAULT_KEYS` içine `jump: ['Space']`, `ACTION_LABELS` içine `jump: 'Karşı perona zıpla'` eklenir.
   - `Game.onAction` içinde `jump` → `inside.platform.jump()`.
   - Tren içinde ya da koşullar tutmazken Boşluk hiçbir şey yapmaz.
5. **İpucu.** Koşullar tutunca mevcut ipucu satırında `Boşluk — Karşı perona zıpla` görünür (tuş etiketi `keyLabel` ile, yeniden atanmış tuşa uysun). Başka yazı ekleme: oyuncunun zaten gördüğünü anlatan metin olmasın.
6. **Zıplama animasyonu.** Yaklaşık 1,0–1,2 sn.
   - Kısa bir çömelme (≈0,12 sn, göz yüksekliği hafif iner).
   - Ardından parabol yay: başlangıç ve bitiş zıplatıcı merkezleri; yatayda pürüzsüz, dikeyde `4·h·k·(1−k)` tepe.
   - Tepe yüksekliği trenin dış tavanını aşmalı. Tavan yüksekliğini `CarBuilder`'dan ölç; saçak (y ≈ 4.58–4.9, x ≈ ±1.9) ve peron çatısının içinden kamera geçmesin.
   - Kesişme önlenemiyorsa tepe anında çok kısa (≈0,12 sn) beyaz-mavi bir "rüya parıltısı" ekran geçişi yap: ışınlanma hissi ve kırpılmayı gizler.
   - Sırada hafif FOV artışı, yürüme salınımı kapalı, hareket girdisi kilitli.
   - Bakış: oyuncu fareyle bakabilir ya da bakış yay boyunca karşıya sabitlenir; hangisi daha az mide bulandırıyorsa onu seç ve gerekçesini yaz.
   - İniş: karşı zıplatıcının merkezine yakın, `moveOnPlatform` alanı içinde. Küçük bir yaylanma (göz ≈0,1 m iner, geri çıkar), ayak sesi.
   - Bakış yönü korunur: oyuncu yeni peronun arka duvarına dönük iner.
7. **Ses ve efekt.**
   - Kalkışta yay "boing" sesi (yoksa `SoundEffects`'e kısa bir sentez ekle) + `whoosh`.
   - Yay boyunca arkada birkaç parlak parçacık izi; inişte `sparkle` ve yerde küçük bir halka dalgası.
   - Zıplatıcı ışığı kalkışta parlar.
8. **Güvenlik ve kenar durumlar.**
   - Zıplama sürerken durak `stopped` olmaktan çıkarsa ya da oyuncu trene alınırsa zıplama iptal olur ve mevcut "trene dön" yolu çalışır; takılı durum kalmaz.
   - İniş noktasında yolcu ya da peron yerlisi varsa oyuncu yine iner. Figür kısa süre yana çekilir ya da iniş noktası en yakın boş noktaya kayar; oyuncu engel içine gömülmez.
   - Bekleyen yolcular, kuyruklar ve peron yerlileri zıplatıcının üstünde durmasın. Yerleşim ve kuyruk planı zıplatıcı alanını "durma yok" bölgesi saysın; yürüyerek üstünden geçebilirler.
   - Art arda basılınca ikinci zıplama ancak iniş bitince ve ≈0,6 sn bekleme sonrası olur.
   - Zıplama sırasında E/sol tık/Tab etkisiz; Esc duraklatırsa animasyon devam etmez, devam edince kaldığı yerden sürer.
   - Kalkış sırasında oyuncu peronda kalamaz; bu durumu zaten `PlatformMode` yönetir, değiştirme.
9. **İlk oyun ve rehber.** "Nasıl oynanır" (`MainMenu.js`) metnine peron paragrafının sonuna kısa bir cümle ekle: Boşluk ile karşı perona zıplanır.

## Test (saf mantık, `tests/` altında)

Zıplama durumunu ve geometriyi saf fonksiyonlara ayır (ör. `JumpPad.js` içinde `padSpots`, `canJump`, `jumpArc`) ve şunları test et:
- **Yerleşim:** iki zıplatıcı aynı z'de, x işaretleri zıt; hiçbir `obs` engeliyle, gişe/büfe kutusuyla, giriş açıklığının dışıyla çakışmaz; yürünebilir alanın içindedir.
- **`canJump`:**
  - Pozitif durum: zıplatıcı üstünde, karşıya bakıyor, durakta.
  - Negatif durumlar ayrı ayrı: zıplatıcı dışı, yanlış yöne bakış, durak kalkmış, oturuyor, diyalog açık, menü açık, geçişte, bekleme süresi dolmamış.
- **`jumpArc`:** k = 0'da başlangıç, k = 1'de bitiş; tepe ortada ve tren tavanından yüksek; yatay ilerleme tekdüze artar.
- **Kenar durum:** zıplama sırasında durak durumu değişince iptal edilir, oyuncu takılı kalmaz.
- **Kayıt:** `npx vitest run` tamamı geçmeli; `npx vite build` hatasız.

## Doğrulama (tarayıcı)

1. `preview_start` ile `dream-train`'i aç; `__RT.start()` ile bir durakta başla. `fps.enterPlatform` ya da E ile perona in.
2. Zıplatıcıya yürü, karşıya bak, ipucunun göründüğünü ve Boşluk ile karşı perona geçildiğini doğrula.
3. Ekran görüntüleri: kalkış, tepe, iniş.
4. Konsolda hata olmadığını kontrol et.
5. Ters yöne bakarken ve zıplatıcı dışındayken Boşluk'un bir şey yapmadığını doğrula.

## Proje kuralları

- Arayüz metinleri Türkçe ve kısa; aynı bilgiyi iki yerde yazma.
- Satır sonları dosya başına korunur. `StopSystem.js`, `Game.js`, `gameConfig.js`, `KeyboardInput.js`, `MainMenu.js` ve `index.html` CRLF; `FirstPersonController.js` ve `hud.css` karışık. `sed -i` kullanma; düzenlemeyi satır sonunu koruyarak yap.
- İş bitince commit at, ardından `git push -q origin tren-ici` ve `git push -q origin tren-ici:master`. Commit iletisi Türkçe olsun.
