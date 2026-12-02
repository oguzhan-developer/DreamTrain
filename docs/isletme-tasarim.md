# Rüya Treni İşletmesi — Uygulama Tasarımı

> Kaynak vizyon: `ruya_treni_tren_isletmeciligi_donusum_promptu.md`. Analiz: `docs/isletme-donusumu-faz0.md`.
> Bu belge fazlara bölünmüş **uygulanacak** tasarımdır; sayılar `src/business/BusinessConfig.js` içinde tek yerde durur
> ve Faz 1 ekonomi simülasyon testiyle ayarlanır. Kod belgeden üstündür.

## 0. Temel kararlar

- **Para:** Prizma (◆) adı korunur ama artık **kalıcı işletme bütçesidir** (`save.data.business.balance`). Yolculuklar arası sıfırlanmaz.
- **İşletme kalıcı, yolculuk geçici:** Ana menüde "Başla / Yolculuğa devam et" kalır. Bakiye, sahip olunan vagonlar, itibar, istatistik her yolculukta korunur. Tren dizilimi `business.cars`'tan kurulur.
- **Oyun sonu yok:** Can sistemi ve ölüm kalkar (Faz 3). Çarpma/yangın = onarım gideri + küçük itibar kaybı. Bakiye eksiye düşmez; yetmeyen gider borç değil "ertelenmiş bakım" olur (silinir, yalnızca deftere not).
- **Sefer:** Son hesaplaşmadan (Nuri) bir sonraki hesaplaşmaya kadarki dönem. Her durakta Nuri'ye gidilip hesaplaşılabilir; gidilmezse koçanlar birikir, sonraki durakta tahsil edilir (kayıp yok).
- **Metin felsefesi geçerli:** açıklama yazısı yok; tablo, sayı, ikon.

## 1. Bilet muhasebesi (Faz 1)

Bilet yaşam döngüsü (`TicketSystem`, saf):

| Durum | Ne zaman | Para etkisi |
|---|---|---|
| `issued` | Oyuncu yolcunun biletini adisyonla keser | `pending += ücret` (bakiye değişmez) |
| `completed` | Yolcu kendi varış durağında iner | tahsil edilebilir koçan |
| `late` | Durak kaçtığı için bir sonraki durakta iner | ücretin %50'si tahsil edilebilir, kalan `refund` satırına |
| `void` | Yolcu biletsiz iner / bilet kesilmeden iner | gelir yok (kaçırılan gelir istatistiği) |
| `settled` | Nuri'ye teslim edildi | `balance += tutar`, `pending -= ücret` |

- Bilet kimliği tekildir; `settled` bilet tekrar tahsil edilemez, `completed` olmayan bilet tahsil edilemez.
- Ücret bilet kesildiği anda sabitlenir: `ücret = sınıfFiyatı × durak sayısı (kalkış→varış)`.
- Bahşiş ve yemek ödemesi **anında** bakiyeye girer ve seferin defterine yazılır.
- Giderler harcandığı anda bakiyeden düşer, defterde kategoriyle durur.

**Sefer defteri satırları:** `tickets`, `tips`, `food`, `other` (gelir); `fuel`, `water`, `supplies`, `maintenance`, `repair`, `refund` (gider). Net = gelir − gider.

## 2. Başlangıç ve ilk ekonomi (Faz 1–2)

| Değer | Başlangıç |
|---|---|
| Bakiye | 25 ◆ |
| Tren | Kabin + Kazan + 1 Yolcu Vagonu (16 koltuk) |
| İtibar | 10 / 100 |
| Bilet sınıfları | Ekonomi 2 ◆/durak (Standart 3 ◆/durak itibar 25'te açılır) |
| Durakta bekleyen yolcu | 2–5 (itibarla artar; tavan 5; rota talep çarpanı uygulanır) |
| Yolcu yolculuk uzunluğu | 1–3 durak |

## 3. Giderler (Faz 3)

| Gider | Değer |
|---|---|
| Kömür | Kömür deposu stoğu (kürek sayısı). Çuval = 10 kürek, 5 ◆ (Nuri). Stok biterse kazan beslenemez. **Bedava çuval:** stok 0 ve bakiye 5 ◆'dan azsa Nuri durak başına bir çuval verir (kart 0 ◆, `fuel` gideri yazılmaz) |
| Kazan tüketimi | `drainPerSec × (1 + 0,18 × (vagon sayısı − 1)) × gaz kademesi çarpanı` |
| Su | Kazan suyu 0–100; peron su vincinden doldurma 2 ◆ (bakiye 2 ◆'dan azsa vinç bedava); su < 15 ise basınç artmaz |
| Bakım | Her varışta lokomotif 1 ◆ + vagonun bakım değeri (§5; yolcu vagonu 1 ◆) |
| Onarım | Çarpma 3 ◆, söndürülen yangın 2 ◆, kırık cam 2 ◆ |

## 4. Makinistlik (Faz 3)

- Kabinde **gaz kolu** (4 kademe: 0 / ¼ / ½ / tam → hedef hız 0 / 6 / 10 / 14 m/s); **fren** mevcut fren mantığıyla.
- Ağırlık: vagon başına ivme −%8, kazan tüketimi +%18.
- Durak şalteri kalır: çekiliyse tren durağa otomatik yanaşır (fren eğrisi `StopSystem.speedLimit`).
- Engel olasılığı 0,55–0,9 → **0,08** (nadir "hat arızası"); makas bölgeleri seyrek, mükemmel zamanlama ödülü yok.
- Görev temposu: yolcu görevleri arası en az 120 sn, eşzamanlı en fazla 1.
- Skor/combo HUD'dan kalkar; can yerine "hasar = onarım gideri".

## 5. Vagon kataloğu (Faz 4)

| Vagon | Fiyat | Bakım/varış | Kapasite | Kilit |
|---|---|---|---|---|
| Yolcu Vagonu | 90 ◆ | 1 | 16 koltuk | — (en fazla 5) |
| Yemekli Vagon | 260 ◆ | 2,5 | 3 masa | 1 yolcu vagonu |
| Gözlem Vagonu | 700 ◆ | 2 | turist ücreti +%30 | itibar 30 |
| Koleksiyon Vagonu | 600 ◆ | 1,25 | koleksiyon | itibar 20 |

Satın alma: Nuri'nin menüsünde **Vagon Deposu** sekmesi → kart (fiyat, kapasite, bakım) → Satın al → `Game.unlockCar(type)` ile trenin sonuna fiziksel eklenir, `business.cars` kaydedilir. Durakta satın alınır.

## 6. Yemekli vagon (Faz 5)

- Satın alınınca açılır. Sipariş bekleme 480 sn → 150 sn; zaman aşımı yalnızca bahşişi siler.
- **Hızlı servis:** büfeden "hazır paket" stok (çay 1 ◆ maliyet → 4 ◆ satış, sandviç 2 → 6). Yolcuya tıklayıp ver.
- **Elle hazırlama:** mevcut tarif akışı; malzeme maliyeti tarif başına 2–4 ◆, satış 8–12 ◆ + kalite bahşişi.

## 7. Rotalar (Faz 6)

Kalkıştan önce Nuri'nin tabelasından rota seçilir; rota sonraki durakların sayısını, aralığını, talebini ve ücret çarpanını belirler.

| Rota | Durak | Aralık | Talep | Ücret | Risk | Kilit |
|---|---|---|---|---|---|---|
| Kısa Hat | 3 | 1000 m | ×1 | ×1 | düşük | — |
| Uzun Hat | 5 | 1100 m | ×1 | ×1 | orta (engel ×1,5) | 2 yolcu vagonu |
| Manzara Hattı | 4 | 1000 m | ×0,9 | ×1,1 | düşük | gözlem vagonu |
| Fırtına Geçidi | 4 | 1100 m | ×1,2 | ×1,05 | yüksek (engel ×3) | itibar 40 |

Uzun/Manzara/Fırtına'nın kazancı çarpandan çok **durak sayısı** (uzun yolculuk = yüksek bilet) ve talepten gelir; ücret çarpanı kısa hattan düşük olamaz.

## 8. İtibar (Faz 6–7)

Zamanında kalkış +0,5, yolcu memnun iner +0,1, kızgın iner −1, durak kaçırma −2, hasar −1, hat tamamlama +1 (posta teslimi +1, kaçırma −1). İtibar talebi (`×(0,8 + itibar/100)`) ve kilitleri etkiler.

## 9. Kayıt

`SAVE_VERSION` 3; `business = { balance, reputation, cars, stats, lastTrip, ledger }`. Eski kayıt: `business` yoksa varsayılan oluşturulur (eski vagonlar taşınmaz, herkes küçük trenle başlar). Devam kaydına `tickets` ve sefer defteri eklenir.

## 10. Sözleşmeler ve personel (Faz 7)

Nuri'nin menüsünde iki yeni grup: **Sözleşme** ve **Personel**. Sayılar `BusinessConfig.contracts` ve `Staff.js` içindedir.

| Öğe | Kural | Değer |
|---|---|---|
| 📮 Posta sözleşmesi | Durakta 2 teklif (durak no'suna göre sabit), hedef k = 1–3 durak ileri | ödül 3 + 2·k ◆ |
| Kilit / sınır | itibar ≥ 15; en fazla 2 aktif | `business.contracts` |
| Teslim | hedef durağa varış | ödül ('Sözleşme' geliri) + itibar +1 |
| Kaçırma | hedef durak kaçarsa | itibar −1, gelir yok |
| 🔥 Ateşçi | itibar 15, 1 ◆/varış | basınç < %35 iken ~6 sn'de bir kürek (stoktan) |
| 🎫 Kondüktör | itibar 25, 1,5 ◆/varış | bileti kesilmemiş yolcuya ~20 sn'de bir bilet |
| 🍽 Garson | yemekli vagon, 1,5 ◆/varış | atıştırmalık isteyene ~25 sn'de bir büfe stoğundan satış |
| 🔧 Teknisyen | itibar 20, 1 ◆/varış | bakım −%40, onarım −%30 |

Maaş her varışta bakımla birlikte sessizce düşer (defter satırı 'Personel'); bakiye yetmezse o personel ayrılır. Yeni yolculukta açık sözleşmeler düşer (durak numaraları sıfırlanır). Kayıt: `business.staff`, `business.contracts`.

## 11. Denge raporu

Model: `src/business/EconomyModel.js` (saf, seed'li; gerçek modüllerin fonksiyonlarını çağırır). Test: `tests/business/economySim.test.js` (hedefler orada assert edilir). Sefer = seçili rotanın tüm durakları; oyuncu her seferden sonra Nuri'de para yettikçe sırasıyla 2. yolcu vagonu → yemekli → gözlem → koleksiyon → 3.–5. yolcu vagonu alır, kilit açılınca dakika başına en kârlı rotaya geçer, personeli (kilit açık ve kârlıysa) işe alır. Oyuncu tipleri (varsayımlar `PLAYERS` içinde): **zayıf** p=0,6 (bilet kesme), seferde ~1 çarpma, yemek yok; **orta** p=0,85, yemek/büfe kısmen; **iyi** p=0,95, yemek + büfe. Aşağıdaki sayılar 40 kariyerin ortancasıdır.

**Hedefler (orta oyuncu)** — sonuç

| Hedef | Beklenen | Sonuç |
|---|---|---|
| İlk kısa sefer net kâr | +12…+25 ◆ | +22 ◆ (iyi +26, zayıf +10) |
| 2. yolcu vagonu | 3–5. sefer | 4. (iyi 3., zayıf 11.) |
| Yemekli vagon | 8–14. sefer | 9. (iyi 8.) |
| Yemekli sonrası sefer net geliri (iyi) | ≥ %40 | ≈ %+48 |
| Tüm vagonlar + tüm rotalar | 25–45 sefer | 25. (iyi 22.) |
| Giderler / brüt gelir (ilk 30 sefer) | %35–55 | ≈ %40 (iyi %36) |
| Personel maaşı / brüt gelir (kilit anı) | ≤ %12 | ≤ %10 |
| Teknisyen, 3 yolcu vagonunda | amorti | evet (+2–3 ◆/sefer) |

**Sefer → bakiye / vagon sayısı** (ortanca; kabin+kazan hariç toplam vagon)

| Sefer | 1 | 2 | 3 | 4 | 5 | 8 | 10 | 12 | 15 | 20 | 25 | 30 | 40 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Zayıf | 35 ◆ / 1 | 39 / 1 | 49 / 1 | 54 / 1 | 59 / 1 | 68 / 1 | 52 / 2 | 66 / 2 | 58 / 2 | 68 / 2 | 78 / 2 | 101 / 2 | 139 / 2 |
| Orta | 47 / 1 | 72 / 1 | 69 / 1 | 36 / 2 | 70 / 2 | 209 / 2 | 105 / 3 | 297 / 3 | 567 / 3 | 364 / 4 | 75 / 8 | 480 / 8 | 1431 / 8 |
| İyi | 51 / 1 | 75 / 1 | 29 / 2 | 71 / 2 | 135 / 2 | 149 / 3 | 319 / 3 | 492 / 3 | 231 / 4 | 82 / 6 | 440 / 8 | 975 / 8 | 2084 / 8 |

Kilometre taşları (sefer sırası): orta — yemekli 9, gözlem 17, koleksiyon 23, tümü 25; ateşçi 4, teknisyen 5, kondüktör 7, garson 9. İyi — yemekli 8, gözlem 15, koleksiyon 20, tümü 22. Zayıf — 2. vagon 11; yemekli ~53 (itibarı ≈ 1'de kaldığı için gözlem/koleksiyon/Fırtına açılmaz, ama bakiye hiçbir zaman 0'a kilitlenmez; sefer başı net ≈ +5).

**Sefer süresi** (model: mesafe ÷ ortalama hız + durak bekleme; orta 9 m/s, durak ≈ 40 sn): ilk kısa sefer ≈ 7–8 dk (zayıf 9–10, iyi 6); ilk 25 seferin ortalaması orta oyuncuda ≈ 11 dk (uzun hat ≈ 16 dk, manzara ≈ 12 dk). "Hepsi açık" hedefine orta oyuncu ≈ 4,8 saatte (iyi ≈ 3,4 saatte) ulaşır — 2–4 saatlik hedefin biraz üstünde; kısaltmak için rota durak sayısı/aralığı azaltılabilir (kod değil config).

**Notlar**
- Bedava kömür/su kuralı (§3) sayesinde bakiye 0'da, kömür/su 0'da başlayan oyuncu da ilerler (testte doğrulanır).
- Yolcu vagonu 3–5 yalnızca koltuk kapasitesi ve rota kilidi verir (talep vagon sayısına bağlı değildir); gelir getirmeyen vagonlar bakım gideri olarak sürer.
- Gözlem/koleksiyon fiyatları (700/600 ◆) "tümü açık" süresini 25+ sefere çeken ana ayardır.
