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
| Tüm vagonlar + tüm rotalar | 25–45 sefer, ≤ 4 saat | 24. sefer (testteki 30 kariyerde 25.), ≈ 3,4 saat (iyi 14. sefer, ≈ 1,5 saat); ucuz ilk atölye seviyeleri bir sefer öne çekti |
| Giderler / brüt gelir | %35–55 | ilk 5 sefer ≈ %40, 5–15. sefer ≈ %27, sonra ≈ %15 (**tutmuyor**, aşağıya bkz.) |
| Personel maaşı / brüt gelir (kilit anı) | ≤ %12 | ≤ %10 |
| Teknisyen, 3 yolcu vagonunda | amorti | evet |

**Sefer → bakiye / toplam vagon** (ortanca)

| Sefer | 1 | 2 | 3 | 4 | 5 | 8 | 10 | 12 | 15 | 20 | 25 | 30 | 40 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Zayıf | 33 ◆ / 1 | 37 / 1 | 39 / 1 | 44 / 1 | 45 / 1 | 53 / 1 | 59 / 1 | 59 / 1 | 65 / 1 | 79 / 2 | 85 / 2 | 175 / 2 | 969 / 6 |
| Orta | 41 / 1 | 57 / 1 | 69 / 1 | 81 / 1 | 62 / 2 | 181 / 2 | 68 / 4 | 155 / 6 | 733 / 7 | 752 / 7 | 384 / 8 | 711 / 8 | 1153 / 9 |
| İyi | 46 / 1 | 67 / 1 | 80 / 1 | 79 / 2 | 94 / 2 | 89 / 3 | 78 / 6 | 421 / 7 | 119 / 8 | 1657 / 8 | 684 / 9 | 351 / 9 | 735 / 10 |

15. seferden sonraki sütunlar §12 yatırımlarını da içerir (model, eski vagon sırasında yalnız itibar kilidi kalınca ucuz ilk atölye seviyelerini almaya başlar); 50. / 60. seferde orta oyuncu 586 / 6890, iyi 5709 / 26978 (iyi oyuncu hedeflerini 48. seferde bitirir, bakiye ondan sonra birikir). Toplam vagon sayısı VIP / posta / yük vagonlarını da sayar.

Kilometre taşları (sefer): orta — yemekli 9, koleksiyon 14, gözlem 22, tümü 24; ateşçi 9, kondüktör 18, garson 9, teknisyen 14. İyi — yemekli 7, koleksiyon 9, gözlem 13, tümü 14. Zayıf — 2. vagon ~20, yemekli ~31; itibarı düşük kaldığı için gözlem/koleksiyon/Fırtına açılmaz ama kilitlenmez.

**Sefer süresi** (mesafe ÷ ortalama hız + durak bekleme; orta 9 m/s, durak ≈ 35 sn): ilk kısa sefer ≈ 6 dk (zayıf 8, iyi 5); ilk 25 seferin ortalaması orta oyuncuda ≈ 8,3 dk. "Hepsi açık" orta oyuncuda ≈ 3,5 saat.

**Notlar**
- Talep vagonla ölçeklendiği için gelir vagon sayısıyla büyür; vagon sayısı arttıkça brüt gelir bakım giderinden hızlı artar, bu yüzden gider oranı geç aşamada %15'e iner (bakım sabit kaldığı için). %35–55'i tüm kariyerde tutturmak ilk vagonu cezalandıracağı için yalnızca ilk aşamada (≈ %40) sağlanır; bakiye geç aşamada birikir.
- "Hepsi açık" süresini asıl belirleyen itibar kilitleridir (gözlem 30, fırtına 35); itibar olayları bu yüzden sefer başına küçük tutulur.
- Geç oyunda para birikmesi §12'deki yatırımlarla giderilir: orta oyuncunun 30. seferdeki bakiyesi 6879 ◆'dan ~710 ◆'a iner.
- Bedava kömür/su kuralı (§3) sayesinde bakiye 0'da, kömür/su 0'da başlayan oyuncu da ilerler (testte doğrulanır).

## 12. Geç oyun yatırımları

Paranın oyun boyunca harcanacağı yer: vagon/lokomotif yükseltmeleri, istasyon yatırımları ve üç pahalı vagon. Hepsi Nuri'nin menüsünde (sekmeler: Tezgâh | Hat | Depo | Personel | İstasyon; büfe paketleri tezgâhtadır). Sayılar `BusinessConfig.js` (`upgrades`, `stations`, `vip`, `post`, `freight`) ve `WagonCatalog.js` içindedir; mantık `Upgrades.js`'dedir. Satın alma YATIRIM'dır (bakiyeden düşer, sefer defterine yazılmaz; `stats.invested`, `stats.upgradesBought`). Kayıt: `business.upgrades = { comfort, kitchen, boiler, cylinder }` (0–5), `business.stations = { 'Durak Adı': { lounge: 1–4 } }`, `business.econV = 2`. Eski ölçekteki kayıtlar (atölye 3, salon 2 seviye) yüklenirken etkisi azalmadan çevrilir: 1 → 2, 2 → 4, 3 → 5.

**Kademeli merdiven.** İlk seviye 30–50 ◆: ilk kısa sefer ≈ 15 ◆ kâr bıraktığı için 2–3 seferde alınır ve 90 ◆'lık 2. yolcu vagonunun önüne geçmez (etkisi küçük ama hissedilir: +%5 bilet, −%8 kömür, +1 m/s gibi). Her seviye bir öncekinin ≈ 2,5–4 katı; son iki seviye eski en pahalı iki seviyeyle aynı fiyatta, böylece geç oyunun para yutağı korunur. 5. seviyenin toplam etkisi eski 3. seviyeyle aynıdır. Etki dizileri birikimlidir (bekleme salonunun `boost` dizisi gibi).

| Hedef | Seviye / bedel (◆) | Etki | Kilit |
|---|---|---|---|
| 🛋️ Konfor (yolcu vagonları) | 30 / 90 / 240 / 520 / 820 × yolcu vagonu sayısı (5 vagonda 150 / 450 / 1200 / 2600 / 4100) | bilet ücreti +%5 / 10 / 16 / 23 / 30, yolcu başlangıç memnuniyeti +0,03 / seviye | yolcu vagonu |
| 🍳 Mutfak (yemekli vagon) | 45 / 160 / 450 / 1150 / 1750 | yemek ve büfe satışı +%8 / 17 / 26 / 35 / 45 | yemekli vagon |
| ♨️ Kazan verimi (lokomotif) | 40 / 180 / 600 / 1500 / 2300 | kazan tüketimi −%8 / 15 / 22 / 29 / 36 | — |
| ⚙️ Silindir (lokomotif) | 50 / 200 / 650 / 1700 / 2600 | tam gaz hedef hızı +1 / 1,9 / 2,8 / 3,6 / 4,5 m/s (sefer kısalır) | — |
| 🪑 Bekleme salonu (durak başına) | 50 / 200 / 450 / 850 (12 durak için 18 600) | o durakta bekleyen yolcu +%10 / 25 / 40 / 60, tavan aynı oranda esner | durakta alınır, bir sonraki durağa kurulur |
| 👑 VIP vagonu | 5600, bakım 8 | 8 koltuk, VIP koltuğundaki yolcunun bileti ×3; boş VIP koltuğu varsa yolcuların %30'u oraya oturur | itibar ≥ 50 |
| 📮 Posta vagonu | 2600, bakım 3 | sözleşme yuvası +2 (4), ödül ×1,5, her varışta 3 ◆ posta geliri ('Sözleşme') | — |
| 📦 Yük vagonu | 2200, bakım 3 | her varışta 6 ◆ ('Diğer'); ağırlık: kazan tüketimi +%30 | — |

Toplam ≈ 50 900 ◆ (konfor 5 vagonda). En fazla birer VIP / posta / yük vagonu. Yeni vagonlar trenin sonuna eklenir; peron uzunluğu en uzun trene (tüm vagonlar) göre hesaplanır.

**Görsel ipuçları** (seviyeyi yazı değil nesnenin kendisi gösterir). Konfor: 1 koltuk minderine kılıf, 2 pirinç koltuk başlığı, 3 koridor halısı, 4 pencere masalarında yeşil abajurlu lamba, 5 kadife perde ve pirinç perde çubuğu. Mutfak: 1 masa örtüsü, 2 pirinç şamdan, 3 çiçekli cam vazo, 4 krem örtü ve altın tabaklar, 5 masaların üstünde tavandan sarkan pirinç lamba. Bekleme salonu: peronda kulübe; 2 ikinci bank ve fener, 3 cam rüzgârlık ve çiçekli saksılar, 4 alınlık, çatı topuzu, ikinci fener ve bordo minderler. Yeni vagonlar: VIP bordo-altın döşeme ve halı, posta mektup rafları ve çuvallar, yük sandık ve fıçılar.

**Model (EconomyModel).** `simulateTrip` yeni etkileri uygular (VIP için eşlenmiş yolcu seçimi, posta için ek teklif kabulü, silindirin tam gaz payı `MODEL.topThrottleShare` = 0,5). `simulateCareer` kilit açılınca eski sırayı (2. yolcu → yemekli → gözlem → koleksiyon → ek yolcular) bozmadan bekler; eski sıra bitince (ya da yalnızca itibar kilidi kalınca; kilitli vagonun bedeli ayrılır) her sefer sonunda adayları (vagonlar, yükseltmeler, bir sonraki salon seviyesi) eşlenmiş örneklerle ölçülen **dakika başına ek net / bedel** oranına göre sıralar ve en iyisini alır; yetmiyorsa geri dönüşü en iyinin %60'ından fazla olan, alınabilen ilkini alır. Testler: `tests/business/lateGame.test.js`.

**Sonuç (orta oyuncu, 40 kariyer ortancası)**

| Sefer | 25 | 30 | 35 | 40 | 45 | 50 | 55 | 60 |
|---|---|---|---|---|---|---|---|---|
| Bakiye (◆) | 384 | 711 | 1239 | 1153 | 740 | 586 | 819 | 6890 |
| Geç oyun hedeflerinin tamamlanan payı | %9 | %17 | %23 | %38 | %56 | %73 | %93 | %100 |
| Sefer net kârı (◆) | 781 | 874 | 1026 | 1485 | 1600 | 1908 | 1961 | 2028 |

İlk alımlar (orta, sefer): mutfak 1 ve silindir 1 → 15, konfor 1 → 16, bekleme salonu 1 → 18, kazan verimi 1 → 27, VIP → 37; tüm hedefler 55. seferde biter (iyi oyuncuda 48.).

**İlk seviyenin geri dönüşü** (orta oyuncu, kısa hat, 300 eşlenmiş sefer; silindir için dakika başına net × sefer süresi): 2. yolcu vagonu (90 ◆) 4,6 seferde kendini öder. Mutfak 1 (yemekli dönemi) ≈ 12 sefer, konfor 1 ≈ 24 sefer. Kazan verimi ve silindirin parası küçük trende az çıkar (kömür gideri ve sefer süresi küçük); ilk seviyeleri bu yüzden para değil hissedilir kolaylık verir (−%8 kürek, hız göstergesinde +3,6 km/sa), değerleri ağır trende ve uzun hatta büyür (silindir 1, 8 vagonla Uzun Hat'ta ≈ 4 seferde kendini öder). Model atölyeyi ancak eski vagon sırası bitince ya da yalnız itibar kilidi kalınca alır; gerçek oyuncu ucuz ilk seviyeleri ilk seferlerde de alabilir — model bu erken alımı ölçmez. Hedefler: 30. seferde bakiye ≤ 1500 ◆; 25–50. seferlerde her zaman alınacak hedef kalır; 60. seferde her şey tamamlanmış ya da tamamlanmaya yakındır. Zayıf oyuncu bu aşamaya gelmez (itibar kilitleri), erken hedefler (ilk sefer, 2. vagon, yemekli) değişmedi.
