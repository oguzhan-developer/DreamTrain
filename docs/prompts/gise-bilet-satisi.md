# Görev: Bilet koçanı tahsilatını Nuri'den alıp karşı perondaki Gişe Memuruna taşı (durağa göre değişken alış fiyatı)

Proje: Rüya Treni (Vite + Three.js + Vitest), dal `tren-ici`. Türkçe yorum/isim kuralına uy. Satır sonları: StopSystem.js, Game.js CRLF; InteriorGame.js, CarBuilder.js LF; PassengerManager.js karışık — Python ile `newline=''` kullanarak düzenle, `sed -i` kullanma. Bitince `npx vitest run` (397+ test) ve `npm run build` geçmeli.

## Kesin kurallar (kullanıcı tercihi)
- Gereksiz yazı/popup EKLEME. "Hesaplaşma tamam", "Bilet satıldı" gibi bildirim, banner, ipucu yazısı yok. Geri bildirim ses + görsel (memurun ifadesi/animasyonu) ile verilir. Bilgi tek yerde gösterilir.
- Oyuncuya zaten görünen bir bilgiyi ikinci kez yazma.

## Mevcut durum (okunacak yerler)
- `src/gameplay/Kiosk.js`: sağ perondaki büfe + satıcı Nuri (`createKiosk`, `vendor` nesnesi, `react(face, sn)`).
- `src/interior/InteriorGame.js`:
  - `_talkToVendor(v, sel, line)` (≈3008): Nuri menüsü. Sonda `🎫 Hesaplaşma` kartı (`html: this._tripTableHtml(...)`, `cta: 'Teslim et'`, `fn: _vendorSettle`). Kartlara `tab` etiketi verilir (`tagTab('hesap')`).
  - `_vendorSettle` (≈3327): `g.biz.settle()` → `persistBusiness()` → `sfx.chime()` → `journalNote`.
  - `_tripTableHtml(trip, open)`: sefer tablosu HTML'i.
- `src/business/Business.js`: `collectible`, `preview()`, `settle()`; `stations` (durak adı → { lounge }) kalıcı kayıtta.
- `src/business/EconomySystem.js`: `preview(tickets)` ve `settle(tickets, {voided})` → brüt/iade/net, `lastTrip`, `ledger`, `tripNo`.
- `src/business/TicketSystem.js`: `collectibles()`, `collectible(t)` (late → `fare*lateRate`), `markSettled`.
- `src/gameplay/PlatformDecor.js` ≈361: sol peron (x<0) istasyon binası cephesinde **gişe penceresi** (`face = -(px+W)`, z = -5.65, yükseklik H+1.55, sarı ışıklı cam, parmaklık, denizlik, "Gişe" tabelası).
- `src/gameplay/StopSystem.js`: `_addHitboxes` (görünmez etkileşim kutuları: `platformBench`, `platformBoard`, `platformWater`), `stop.kiosk = createKiosk(...)` (≈754), `_spawnLocals`, peron alanı `buildPlatformArea` (iki peron da yürünebilir: `rects` her iki taraf için).
- Etkileşim yönlendirmesi: `userData.interact.kind` → InteriorGame'de ilgili işleyici (Nuri için `vendor` akışını örnek al).

## İstenen davranış
1. **Nuri'den çıkar:** `_talkToVendor` menüsündeki `🎫 Hesaplaşma` kartını ve `_vendorSettle` çağrısını kaldır. Nuri yalnızca büfe/kömür/rota/personel/yükseltme satmaya devam eder. Nuri'nin konuşma satırlarında koçana atıf varsa temizle. `Business.js`/`OperatingCosts.js`/`EconomyModel.js` yorumlarındaki "Nuri'de tahsil" ifadelerini "Gişede" olarak güncelle.
2. **Gişe Memuru:** Sol perondaki gişe penceresinin arkasına (binanın içinde, camın arkası, perona dönük) sabit bir NPC koy. `Kiosk.js`'teki Nuri kurulumunu örnek al: yeni `src/gameplay/TicketBooth.js` → `createBooth({ group, px, W, H, z: -5.65 })`. Görünüm sabit ve hafif olsun (ör. üniformalı/kasketli `GENERIC_LOOKS` içinden biri, yüz ifadeli). Idle: ara sıra başını eğip defter yazar, saatine bakar (`PlatformIdle` hareketlerini kullanabilirsin). Oyuncu yaklaşınca başını ona çevirir.
   - Ad: "Gişe Memuru" (veya duraklara göre isim havuzu). Ses perdesi Nuri'den farklı.
   - Hitbox: `_addHitboxes` içinde `mk('platformBooth', { stop }, ...)` pencere önüne, denizlik hizasında.
   - Tüm duraklarda olsun (gişe her istasyonda var). Durak LOD'una (`_tickDecor`'daki `near`) uy; uzaktayken gizle.
3. **Gişe ekranı (etkileşim):** Mevcut kart/menü panelini kullanarak tek bir ekran aç (yeni bir UI sistemi yazma). İçerik:
   - Teslim edilecek bilet sayısı: tamamlanan ve geç kalan ayrı (ikon + sayı: 🎫 n · ⏱ m). İptal olanlar (✖) bilgi olarak.
   - **Bu gişenin bilet başına alış fiyatı** (durağa özel, ◆).
   - **Toplam ödeme**: memurun bize vereceği tutar (büyük, tek satır).
   - Geç biletlerin kesintisi ayrı satır olarak görünsün (mevcut `refund` mantığı).
   - Tek düğme: "Teslim et". Tahsil edilecek bilet yoksa düğme pasif, ekranda son sefer tablosu (`lastTrip`) görünür — ek açıklama yazısı yok.
   - Onaydan sonra: `sfx.chime()` + yazar kasa/para sesi, memur gülümser (`react('happy')`), ekran güncellenip yeni durumu gösterir. Popup yok. `journalNote` mevcutsa yalnızca günlüğe tek satır kalabilir (başka yerde tekrar gösterilmiyorsa).
4. **Durağa göre değişken alış fiyatı:**
   - Fiyat modeli: bilet zaten `fare` taşıyor (sınıf × rota × konfor × gözlem). Gişe bunu bir **durak çarpanı** ile alır: `ödeme = Σ collectible(t) × stationRate`. Çarpan aralığı önerisi 0,75–1,35.
   - Çarpan **deterministik** olsun: durak adı + sefer numarasından tohumlu (`hash(name) ^ tripNo`), böylece aynı durağa aynı seferde tekrar gelince değişmez, kaydet/yükle ile bozulmaz. Bir sonraki seferde (tripNo artınca) yeniden belirlenir.
   - Komşu duraklar arasında fark hissedilsin: ardışık iki durakta aynı banda (düşük/orta/yüksek) düşmesin.
   - Yüksek fiyatlı durağın gişesi görsel olarak belli olsun (yazı değil): pencere ışığı sıcaklığı/renk, memurun ifadesi, ya da peron sefer tablosundaki küçük ikon (↑/↓). Kullanıcı yazı istemediği için yalnızca ikon/renk.
   - Oyuncu kararı: biletleri burada teslim etmek ya da daha iyi fiyatlı durağı beklemek. Bu yüzden **sonraki durağın oranını önceden göstermek yok** (keşif hissi); ama oyuncu bir durağın oranını gördüyse sefer tablosunda o durak için hatırlansın (opsiyonel).
   - Geç bilet kesintisi (`lateRate`) oranla çarpılmadan önce uygulanır.
5. **Ekonomi bütünlüğü:**
   - `EconomySystem.settle(tickets, { voided, rate })`: `rate` parametresi ekle. `gross`, `refund` ve bakiye güncellemesi orana göre ölçeklensin. Oran farkı defterde ayrı satır olarak tutulsun (`income.boothBonus` ya da `expense.boothCut`) — `incomeCats`/gider kategorilerini ve `_tripTableHtml` satırlarını buna göre güncelle.
   - `preview()` da aynı `rate` ile hesaplasın; ekrandaki tutar ile teslimdeki tutar **kuruşu kuruşuna** aynı olmalı.
   - Çift ödeme koruması (`markSettled`, `settledIds`) aynen korunur. Devam kaydı (`packResume`/`loadResume`) bozulmamalı.
   - `EconomyModel.js` (denge simülasyonu) varsa ortalama oranı (≈1,0) kullanacak şekilde güncelle; denge testleri geçmeli.
   - Bakiye asla eksiye düşmez; oran < 1 olsa bile ödeme ≥ 0.
6. **Erişim/akış:**
   - Gişe karşı perondadır. Oyuncu trenden inip raylardan geçemez; karşı perona nasıl gidildiğini kontrol et (`buildPlatformArea` iki peronu da yürünebilir yapıyor mu, alt geçit/köprü var mı). Ulaşılamıyorsa: trenin sol kapılarından inilen tarafın gişe tarafı olduğundan emin ol ya da gişeyi trenin inilen tarafına göre koy. **Bunu doğrula, varsayma.**
   - İlk durak (`_startAtStop`, `st.first`) ve kayıttan devam edilen durak (`Game.js` ≈775) için de gişe çalışmalı.
   - Tren kalkarken ekran açıksa kapanmalı; kalkış şalteri ekran açıkken engellenmemeli.
   - Oyuncu ekran açıkken uzaklaşırsa ekran kapanır (Nuri'deki menzil davranışını kopyala).
7. **Eğitim/görev metinleri:** `tutorial`, görev (`quest`) ve diyalog dosyalarında "Nuri'ye koçan teslim et" geçen yerleri bul (`grep -rn "koçan\|Hesaplaşma\|Nuri" src`) ve gişeye yönlendir. Tutorial adımı varsa hedef işaretçisi gişeyi göstermeli.

## Testler (yeni/güncellenecek)
- `tests/business/`: `settle` ile `rate` (1,0 / 0,8 / 1,3), geç bilet kesintisi + oran, `preview` = `settle` tutarı, çift tahsil yok, bakiye ≥ 0.
- Oran üretici: deterministik (aynı ad+tripNo → aynı oran), aralık içinde, ardışık durakların bandı farklı.
- Nuri menüsünde artık `Hesaplaşma` kartı yok.
- Kayıt/yükleme: gişede teslimden sonra devam kaydı yüklenince aynı biletler tekrar ödenmez.
- Var olan tüm testler geçer; tutorial testleri güncellenir.

## Kabul kriterleri
- Nuri'de bilet teslimi yok; gişede var.
- Gişe ekranında: bilet sayıları, birim alış fiyatı, geç kesintisi, toplam ödeme; tek "Teslim et" düğmesi.
- Fiyat duraktan durağa belirgin değişir, aynı durakta tutarlıdır.
- Hiçbir yeni popup/banner/ipucu yazısı yok.
- `npx vitest run` ve `npm run build` temiz.
- Commit + `git push origin tren-ici` ve `git push origin tren-ici:master`.
