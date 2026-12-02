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
| Durakta bekleyen yolcu | 3–6 (itibar ve vagon kapasitesiyle artar) |
| Yolcu yolculuk uzunluğu | 1–3 durak |

## 3. Giderler (Faz 3)

| Gider | Değer |
|---|---|
| Kömür | Kömür deposu stoğu (kürek sayısı). Çuval = 10 kürek, 5 ◆ (Nuri). Stok biterse kazan beslenemez |
| Kazan tüketimi | `drainPerSec × (1 + 0,18 × (vagon sayısı − 1)) × gaz kademesi çarpanı` |
| Su | Kazan suyu 0–100; her durakta peron su vincinden doldurma 2 ◆; su < 15 ise basınç artmaz |
| Bakım | Her varışta vagon başına 0,5 ◆ (lokomotif 1 ◆) |
| Onarım | Çarpma 6 ◆, söndürülen yangın 3 ◆, kırık cam 2 ◆ |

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
| Yolcu Vagonu | 90 ◆ | 0,5 | 16 koltuk | — (en fazla 5) |
| Yemekli Vagon | 220 ◆ | 1 | 3 masa | 1 yolcu vagonu |
| Gözlem Vagonu | 160 ◆ | 0,7 | turist ücreti +%30 | itibar 30 |
| Koleksiyon Vagonu | 120 ◆ | 0,3 | koleksiyon | itibar 20 |

Satın alma: Nuri'nin menüsünde **Vagon Deposu** sekmesi → kart (fiyat, kapasite, bakım) → Satın al → `Game.unlockCar(type)` ile trenin sonuna fiziksel eklenir, `business.cars` kaydedilir. Durakta satın alınır.

## 6. Yemekli vagon (Faz 5)

- Satın alınınca açılır. Sipariş bekleme 480 sn → 150 sn; zaman aşımı yalnızca bahşişi siler.
- **Hızlı servis:** büfeden "hazır paket" stok (çay 1 ◆ maliyet → 3 ◆ satış, sandviç 2 → 5). Yolcuya tıklayıp ver.
- **Elle hazırlama:** mevcut tarif akışı; malzeme maliyeti tarif başına 2–4 ◆, satış 8–12 ◆ + kalite bahşişi.

## 7. Rotalar (Faz 6)

Kalkıştan önce Nuri'nin tabelasından rota seçilir; rota sonraki durakların sayısını, aralığını, talebini ve ücret çarpanını belirler.

| Rota | Durak | Aralık | Talep | Ücret | Risk | Kilit |
|---|---|---|---|---|---|---|
| Kısa Hat | 3 | 1000 m | ×1 | ×1 | düşük | — |
| Uzun Hat | 5 | 1500 m | ×1,2 | ×1,25 | orta | 2 yolcu vagonu |
| Manzara Hattı | 4 | 1300 m | ×0,9 | ×1,6 | düşük | gözlem vagonu |
| Fırtına Geçidi | 4 | 1400 m | ×1,4 | ×1,5 | yüksek (engel ×3) | itibar 40 |

## 8. İtibar (Faz 6–7)

Zamanında kalkış +1, yolcu memnun iner +0,5, kızgın iner −1, durak kaçırma −2, hasar −1. İtibar talebi (`×(0,8 + itibar/100)`) ve kilitleri etkiler.

## 9. Kayıt

`SAVE_VERSION` 3; `business = { balance, reputation, cars, stats, lastTrip, ledger }`. Eski kayıt: `business` yoksa varsayılan oluşturulur (eski vagonlar taşınmaz, herkes küçük trenle başlar). Devam kaydına `tickets` ve sefer defteri eklenir.

## 10. Sözleşmeler ve personel (Faz 7)

Nuri'nin menüsünde iki yeni grup: **Sözleşme** ve **Personel**. Sayılar `BusinessConfig.contracts` ve `Staff.js` içindedir.

| Öğe | Kural | Değer |
|---|---|---|
| 📮 Posta sözleşmesi | Durakta 2 teklif (durak no'suna göre sabit), hedef k = 1–3 durak ileri | ödül 6 + 4·k ◆ |
| Kilit / sınır | itibar ≥ 15; en fazla 2 aktif | `business.contracts` |
| Teslim | hedef durağa varış | ödül ('Sözleşme' geliri) + itibar +1 |
| Kaçırma | hedef durak kaçarsa | itibar −1, gelir yok |
| 🔥 Ateşçi | itibar 15, 1,5 ◆/varış | basınç < %35 iken ~6 sn'de bir kürek (stoktan) |
| 🎫 Kondüktör | itibar 25, 2 ◆/varış | bileti kesilmemiş yolcuya ~20 sn'de bir bilet |
| 🍽 Garson | yemekli vagon, 1,5 ◆/varış | atıştırmalık isteyene ~25 sn'de bir büfe stoğundan satış |
| 🔧 Teknisyen | itibar 20, 1 ◆/varış | bakım −%40, onarım −%30 |

Maaş her varışta bakımla birlikte sessizce düşer (defter satırı 'Personel'); bakiye yetmezse o personel ayrılır. Yeni yolculukta açık sözleşmeler düşer (durak numaraları sıfırlanır). Kayıt: `business.staff`, `business.contracts`.
