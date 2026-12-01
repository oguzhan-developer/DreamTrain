# Peron Büfesi ve Satıcı — Ayrıntılı Tasarım

> Uygulama ajanına verilecek prompt. Proje: Rüya Treni (Vite + Three.js 0.170, Vitest), dal `tren-ici`.
> Satır sonları korunmalı: `StopSystem.js`, `InteriorGame.js`, `Game.js`, `HUD.js`, `styles/hud.css` **CRLF**; `PlatformMode.js`, `PlatformWalk.js`, `vendorItems.js`, `CarBuilder.js` ve yeni dosyalar **LF**. Python ile düzenlerken `PYTHONUTF8=1`, `newline=''`.

## 0. Amaç

Seyyar Satıcı Nuri artık trene **binmez**. Her durakta, sağ perondaki **gazete büfesinin içinde** durur. Büfenin önünde **açık bir servis camı** vardır; oyuncu perona inip camın önüne gelir, satıcıya tıklayıp (E / sol tık) menüden ürün seçer ve satın alır. **Fiyatlar menüde yazmaz**: büfenin duvarındaki **fiyat tabelasında** yazar; oyuncu fiyatı oradan okur.

## 1. Mevcut durum (önce oku)

| Konu | Nerede |
|---|---|
| Satıcının trene gelişi | `InteriorGame._spawnVendor(stop)` (stopArrive içinde çağrılır, ~2070), `_updateVendorMove`, `_removeVendor`, `_vendorDoors`, `vendor`/`vendorMove` alanları; `StopSystem.addVendorWalker`, `waiting` içindeki `vendor: true` kayıtları |
| Tezgâh menüsü | `InteriorGame._openShop/_closeShop/_vendorDist`, `_shopFar`, `picked`, `data-buy`; satırda `<span class="cp">${o.price} ◆</span>` ve `Satın al · ${o.price} ◆` |
| Ürünler ve fiyat | `src/interior/vendorItems.js`: `VENDOR_ITEMS`, `vendorPrice(item, bought)` — aynı ziyarette her alışta fiyat artar |
| Peron modu | `src/interior/PlatformMode.js` (etkileşim, ipuçları, `_tags`, `interact`), `PlatformWalk.js` (alan, engeller) |
| Büfe geometrisi | `StopSystem._sharedGeo()` → "gazete büfesi" bloğu: sağ peron (`s=+1`), `kx = px+W+1.3`, ön yüz `face = px+W`, z ≈ 13.4…22.6 (parmaklık boşluğu), tam boy cam `C.glass`, tezgâh, tente, gazeteler |
| Satıcıya bağlı diğer yerler | `HUD.js`, `Game.js`, `MaskSystem.js`, `PassengerLife.js`, `MainMenu.js`, `Tutorial.js` — `vendor` aramasıyla tek tek kontrol et |

## 2. Oynanış

1. Tren bir durakta durunca (`state === 'stopped'`) satıcı büfenin içinde, servis camının arkasında durur. Tren durakta değilken (yaklaşırken) de görünür olabilir ama etkileşim yalnızca oyuncu **peron modundayken** mümkündür.
2. Oyuncu camın önüne (≤ 1,6 m) gelip satıcıya bakınca ipucu: **`E — Satıcı Nuri`**. Satıcının üstündeki ad balonu kalır.
3. E / sol tık → mevcut tezgâh menüsü (imleç modu) açılır, **fiyatsız**:
   - Satır: ikon + ürün adı. Fiyat sütunu yok, "poor" (gri) işareti yok.
   - Ürüne ilk tıklama: açıklama görünür (mevcut `picked` akışı).
   - Düğme: **`Satın al`** (fiyat yazmaz).
   - Prizma yetmiyorsa satın alma reddedilir; satıcı balonu: **"Ona prizman yetmiyor, tabelaya bir bak."** ve menü açık kalır.
   - Başarılı alışta satıcının `thanks` cümlesi, prizma düşer, **tabela güncellenir** (fiyat artışı), menü açık kalır.
   - Menünün altında küçük, soluk not: *"Fiyatlar duvardaki tabelada."*
4. Kapatma: Q, sağ tık, uzaklaşma (mevcut `_shopFar` mantığı, peron koordinatıyla).
5. Fiyat sayacı (`bought`) **durak başına** sıfırlanır (her durak yeni ziyaret).
6. Trende satıcı yok: `_spawnVendor` çağrısı, satıcının peronda trene yürümesi (`addVendorWalker`), vagondaki satıcı tezgâhı/hitbox'u ve trenden inişi **kaldırılır**. Ölü kod bırakma; satıcıya bağlı başka sistemler (ör. öğretici ipucu, HUD "satıcı geldi" mesajı) yeni duruma uyarlanır: mesaj **"Satıcı Nuri büfede — perona inip alışveriş yapabilirsin"** olur.

## 3. Büfe tasarımı

- **Servis camı (açık pencere)**: büfe ön yüzünün ortasında (z ≈ 17.2…18.8, yaklaşık 1,6 m genişlik) cam **yok**; açıklık. Altında dışa taşan ahşap **servis tezgâhı** (pirinç kenarlı), üstünde kayar cam kanadın **yukarı kaldırılmış** hâli (açık olduğu anlaşılsın) ve küçük **"AÇIK"** tabelası (canvas, yeşil). Açıklığın iki yanındaki camlar yerinde kalır.
- **İç mekân** (camdan ve açıklıktan görünür): arka duvarda raflar, raflarda ürünleri çağrıştıran küçük nesneler (kömür çuvalı, çay bardakları, katlı battaniye, fener, tahta, yangın tüpü, ilk yardım kutusu, kâğıt rulosu, maske kolisi — basit low-poly), içte sıcak ışık (emissive tavan lambası), zemin.
- **Satıcı figürü**: Nuri'nin mevcut görünümü (`buildPassengerFigure('vip', ...)` ile seçilen bakış — tutarlı olsun diye sabit bir `lookId` seç), tezgâhın arkasında ayakta, perona dönük. Hafif boşta hareket: ara ara başını çevirir, çay bardağını kaldırır gibi kol hareketi (yürüme uzuvları zaten var; basit sinüs dönüşleri yeterli). Yüz ifadesi: alışta `happy` 2 sn, yetersiz prizmada `surprised` 1,5 sn.
- **Fiyat tabelası**: büfenin dış yüzünde, servis camının **sol yanında** duvara asılı kara tahta görünümlü pano (~1,2 × 1,4 m, ahşap çerçeve, iki vida). Canvas texture: başlık **"Nuri'nin Büfesi"**, altında her ürün için satır: ikon · ad · ……… · `fiyat ◆`. Tebeşir yazı tipi hissi (beyaz/krem, hafif pürüzlü). Fiyat değişince yalnızca bu canvas yeniden çizilir (`needsUpdate`). Okunaklılık: peron yürüme alanından (≈2 m) rahat okunmalı → canvas en az 512×640, büyük punto.
- Büfenin yürüme alanı engeli (`obs`) değişmez; oyuncu açıklıktan içeri **giremez**.

## 4. Teknik

- `StopSystem`: büfe geometrisini güncelle (cam açıklığı, tezgâh, iç raflar). Durak başına: satıcı figürü + fiyat tabelası mesh'i (durağa özel canvas), `stop.kiosk = { vendor, board, bought: {}, redraw() }`.
- `PlatformMode`: etkileşim hedeflerine satıcıyı ekle (mevcut perondaki satıcı etkileşimi yerine); `_openShop` peronda büfe satıcısıyla açılsın. Mesafe hesabı peron yerel koordinatından.
- `InteriorGame`: menü HTML'inden fiyatı kaldır (`cp` span ve düğmedeki fiyat), yetersiz prizma yolunu ekle, alış sonrası `stop.kiosk.redraw()`. Trendeki satıcı kodunu kaldır.
- `vendorItems.js`: değişmez (fiyat mantığı aynı); tabela `vendorPrice(item, bought)` ile çizer.
- Performans: büfe ekleri durak başına ≤ 8 bin üçgen, ≤ 4 ek çizim çağrısı.

## 5. Testler

- `vendorItems` için: alıştan sonra fiyat artar, yeni durakta sıfırlanır (sayaç durak nesnesinde).
- Fiyat tabelası satır üretimi saf fonksiyon (`priceBoardLines(items, bought)` → `[{icon, name, price}]`) olarak yazılıp test edilsin.
- Mevcut 211 test geçmeli; `npm run build` temiz.

## 6. Doğrulama (kısa)

En fazla ~8 tarayıcı çağrısı: durakta perona in → büfe camının önüne git → ekran görüntüsü (tabela okunuyor mu, satıcı görünüyor mu) → E → menüde fiyat yok → bir ürün al → tabelada fiyat arttı mı → trende satıcı yok. Uzun tarama yok.

## 7. Teslim

Adım adım commit + push (Türkçe mesaj, sonunda `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`). Rapor: yapılanlar (hash'lerle), tarayıcıda denenen/denenmeyen, üçgen/çağrı sayısı, bilinen sorunlar.
