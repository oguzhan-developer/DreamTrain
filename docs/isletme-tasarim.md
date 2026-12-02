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
| Durakta bekleyen yolcu | yolcu vagonu başına 2–4 × (0,9 + itibar/200) × rota talebi; tavan = toplam koltuğun %40'ı (`PassengerDemand`, vagon sayısı Game'den bağlanır) |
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
| Yolcu Vagonu | 90 ◆ | 1,5 | 16 koltuk | — (en fazla 5) |
| Yemekli Vagon | 260 ◆ | 4 | 3 masa | 1 yolcu vagonu |
| Gözlem Vagonu | 700 ◆ | 4 | turist ücreti +%30 | itibar 30 |
| Koleksiyon Vagonu | 250 ◆ | 2 | koleksiyon | itibar 20 |

Satın alma: Nuri'nin menüsünde **Vagon Deposu** sekmesi → kart (fiyat, kapasite, bakım) → Satın al → `Game.unlockCar(type)` ile trenin sonuna fiziksel eklenir, `business.cars` kaydedilir. Durakta satın alınır.

## 6. Yemekli vagon (Faz 5)

- Satın alınınca açılır. Sipariş bekleme 480 sn → 150 sn; zaman aşımı yalnızca bahşişi siler.
- **Hızlı servis:** büfeden "hazır paket" stok (çay 1 ◆ maliyet → 5 ◆ satış, sandviç 2 → 8). Yolcuya tıklayıp ver.
- **Elle hazırlama:** mevcut tarif akışı; malzeme maliyeti tarif başına 2–4 ◆, satış 8–12 ◆ + kalite bahşişi.

## 7. Rotalar (Faz 6)

Kalkıştan önce Nuri'nin tabelasından rota seçilir; rota sonraki durakların sayısını, aralığını, talebini ve ücret çarpanını belirler.

| Rota | Durak | Aralık | Talep | Ücret | Risk | Kilit |
|---|---|---|---|---|---|---|
| Kısa Hat | 3 | 800 m | ×1 | ×1 | düşük (güvenli, düşük kazanç) | — |
| Uzun Hat | 4 | 700 m | ×1,05 | ×1,1 | orta (engel ×1,5) | 2 yolcu vagonu |
| Manzara Hattı | 3 | 780 m | ×0,8 | ×1,5 | düşük | gözlem vagonu |
| Fırtına Geçidi | 4 | 700 m | ×1,2 | ×1,4 | yüksek (engel ×3) | itibar 35 |

Her rota, açıldığı aşamada Kısa Hat'tan dakika başına daha kârlıdır (orta oyuncu: uzun ×1,3, manzara ×1,2, fırtına ×1,6). Zayıf oyuncuda fırtına, çarpma onarımları yüzünden kârsız olabilir.

## 8. İtibar (Faz 6–7)

Zamanında kalkış +0,23, yolcu memnun iner +0,02, kızgın iner −0,25, durak kaçırma −2, hasar −1, hat tamamlama +0,5 (posta teslimi +0,1, kaçırma −1). Yolcu sayısı vagonla büyüdüğü için yolcu başına olaylar küçük tutulur; itibar esas olarak sefer sayısıyla ilerler. İtibar talebi (`×(0,8 + itibar/100)`) ve kilitleri etkiler.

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

Model: `src/business/EconomyModel.js` (saf, seed'li; gerçek modüllerin fonksiyonlarını çağırır). Test: `tests/business/economySim.test.js` (hedefler orada assert edilir). Sefer = seçili rotanın tüm durakları; oyuncu her seferden sonra Nuri'de para yettikçe sırasıyla 2. yolcu vagonu → yemekli → gözlem → koleksiyon → 3.–5. yolcu vagonu alır (itibar kilidi olanı atlar), kilit açılınca dakika başına en kârlı rotaya geçer, personeli (kilit açık ve kârlıysa) alır. Oyuncu tipleri (varsayımlar `PLAYERS` içinde): **zayıf** p=0,6 (bilet kesme), seferde ~1 çarpma, yemek yok; **orta** p=0,85, yemek/büfe kısmen; **iyi** p=0,95, yemek + büfe. Sayılar 40 kariyerin ortancasıdır.

**Hedefler (orta oyuncu)** — sonuç

| Hedef | Beklenen | Sonuç |
|---|---|---|
| İlk kısa sefer net kâr | +12…+25 ◆ | +15,5 ◆ (iyi +20,5, zayıf +7,5) |
| 2. yolcu vagonu | 3–5. sefer | 5. (iyi 4., zayıf ~20.) |
| Yemekli vagon | 8–14. sefer | 9. (iyi 7.) |
| Yemekli sonrası net gelir artışı | ≥ %40 (iyi) | iyi ×1,56, orta ×1,42 |
| Tüm vagonlar + tüm rotalar | 25–45 sefer, ≤ 4 saat | 26. sefer, ≈ 3,5 saat (iyi 14. sefer, ≈ 1,5 saat) |
| Giderler / brüt gelir | %35–55 | ilk 5 sefer ≈ %40, 5–15. sefer ≈ %27, sonra ≈ %15 (**tutmuyor**, aşağıya bkz.) |
| Personel maaşı / brüt gelir (kilit anı) | ≤ %12 | ≤ %10 |
| Teknisyen, 3 yolcu vagonunda | amorti | evet |

**Sefer → bakiye / toplam vagon** (ortanca)

| Sefer | 1 | 2 | 3 | 4 | 5 | 8 | 10 | 12 | 15 | 20 | 25 | 30 | 40 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Zayıf | 33 ◆ / 1 | 37 / 1 | 39 / 1 | 44 / 1 | 45 / 1 | 53 / 1 | 59 / 1 | 59 / 1 | 65 / 1 | 79 / 2 | 85 / 2 | 175 / 2 | 1188 / 6 |
| Orta | 41 / 1 | 57 / 1 | 69 / 1 | 81 / 1 | 62 / 2 | 181 / 2 | 68 / 4 | 155 / 6 | 982 / 7 | 2305 / 7 | 4065 / 8 | 6879 / 8 | 13520 / 8 |
| İyi | 46 / 1 | 67 / 1 | 80 / 1 | 79 / 2 | 94 / 2 | 89 / 3 | 78 / 6 | 456 / 7 | 1473 / 8 | 4800 / 8 | 8359 / 8 | 11955 / 8 | 19226 / 8 |

Kilometre taşları (sefer): orta — yemekli 9, koleksiyon 14, gözlem 22, tümü 26; ateşçi 9, kondüktör 18, garson 9, teknisyen 14. İyi — yemekli 7, koleksiyon 9, gözlem 13, tümü 14. Zayıf — 2. vagon ~20, yemekli ~31; itibarı düşük kaldığı için gözlem/koleksiyon/Fırtına açılmaz ama kilitlenmez.

**Sefer süresi** (mesafe ÷ ortalama hız + durak bekleme; orta 9 m/s, durak ≈ 35 sn): ilk kısa sefer ≈ 6 dk (zayıf 8, iyi 5); ilk 25 seferin ortalaması orta oyuncuda ≈ 8,3 dk. "Hepsi açık" orta oyuncuda ≈ 3,5 saat.

**Notlar**
- Talep vagonla ölçeklendiği için gelir vagon sayısıyla büyür; vagon sayısı arttıkça brüt gelir bakım giderinden hızlı artar, bu yüzden gider oranı geç aşamada %15'e iner (bakım sabit kaldığı için). %35–55'i tüm kariyerde tutturmak ilk vagonu cezalandıracağı için yalnızca ilk aşamada (≈ %40) sağlanır; bakiye geç aşamada birikir.
- "Hepsi açık" süresini asıl belirleyen itibar kilitleridir (gözlem 30, fırtına 35); itibar olayları bu yüzden sefer başına küçük tutulur.
- Bedava kömür/su kuralı (§3) sayesinde bakiye 0'da, kömür/su 0'da başlayan oyuncu da ilerler (testte doğrulanır).
