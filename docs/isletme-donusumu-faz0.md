# Tren İşletmeciliği Dönüşümü — Faz 0: Mimari Analiz ve Dönüşüm Planı

> Kaynak: `ruya_treni_tren_isletmeciligi_donusum_promptu.md` (kullanıcı, 2026-12-02).
> Durum: `tren-ici` dalı, commit `3a3fce5` (Yıldız Garı Seferi dahil). Bu fazda **kod değiştirilmedi**.
> Önceki prompt `ruya_treni_oyun_mekanigi_ve_gelistirme_promptu.md` diskte bulunamadı (Downloads ve kullanıcı klasörü tarandı); okunmadı.
> `docs/oyun-tanitim-promptu.md` okundu; aşağıdaki bilgiler gerçek koddan doğrulandı.

---

## 1. Mevcut oyunun kısa özeti

- **Tür:** Tren içinde birinci şahıs koşturmaca/yönetim. Tempoyu belirleyen üç şey: 3 şeritli makas/engel refleksi (`SwitchSystem`, `PatternGenerator`, `difficultyConfig` STAGES `obstacleChance` 0,55→0,9), sürekli görev akışı (`InteriorGame` görevleri, `TASK_PACE`), can/skor/combo döngüsü (`HealthSystem`, `ScoringSystem`, oyun sonu ekranı).
- **Hız:** Oyuncunun gaz kolu yok. `Game.speedTarget()` = `difficulty.speed` × `inside.speedFactor()` (kazan basıncı 0,4–1,0 ve fren ×0,5) × sefer/rota çarpanı; durak şalteri çekilince `StopSystem.speedLimit()` fren eğrisi devreye girer.
- **Duraklar:** 1100–1500 m arayla, şalterle durulur, yolcu iner/biner (`stopArrive`/`stopDepart`), 90 sn kalkış penceresi, durakta devam kaydı.
- **Para (Prizma ◆):** `GameState.run.prisms` — **yalnızca o yolculuğa ait**, her yeni yolculukta sıfırlanır. Kalıcı kayıtta sadece toplam istatistik (`totals.prisms`) var. Kaynaklar: bahşiş, görev ödülü, hikâye sonu, kristal, hediye. Harcama: Nuri'nin büfesi (sarf malzemesi) ve Atölye (sefer yükseltmeleri, tamir).
- **Tren:** Oyun sırasında görünen tren **iç mekân modelidir** (`TrainInterior` + `CarBuilder`; `outerSkin` dış kaplamayı da çizer, perondan bu görülür). Dış `Train` (Locomotive + WagonManager) yalnızca menü arka planında görünür (`Game.js:433 train.setVisible(attract)`).
- **Vagon dizilimi:** `TrainLayout` (saf): kabin → kazan → yolcu 1 → yemekli → yolcu 2…5 → gözlem → koleksiyon. Vagonlar otomatik açılır.
- **Yıldız Garı Seferi** (son 5 commit): 3 perde, mühürler, Kader Kavşağı, yükseltme/yadigâr, makas ağırlıklı Rüya Sınavları, lokomotif sınıfları — `ExpeditionBridge` üzerinden oyuna bağlı.

## 2. Eski tasarım ile yeni vizyon arasındaki temel farklar

| Konu | Şimdi | Yeni vizyon |
|---|---|---|
| Ana etkinlik | Refleks makas + görev yağmuru | Sakin sürüş, sefer planlama, yatırım |
| Para | Yolculuk başına sıfırlanan bahşiş puanı | Kalıcı işletme bütçesi (gelir/gider/kâr) |
| Gelir | Bahşiş, görev ödülü | Bilet geliri (ana), yemek, posta/kargo |
| Gider | Yok (yalnızca büfe sarfı) | Kömür, su, bakım, malzeme, onarım |
| Vagonlar | Zaman ve doluluğa göre kendiliğinden | Para biriktirip satın alma |
| Başlangıç | Kabin + kazan + yolcu + yemekli | Lokomotif (kabin+kazan) + tek yolcu vagonu |
| Makas | Engelden kaçma | Rota/istasyon seçimi |
| Başarısızlık | Can biter → oyun biter | Telafi edilebilir kayıp, iflas yok |
| İlerleme | Skor, rekor, sefer perdesi | Vagon, rota, itibar, işletme seviyesi |

## 3. Sistem kararları

### 3.1 Korunacak (olduğu gibi)

| Sistem | Dosya | Neden |
|---|---|---|
| FPS kontrol, etkileşim | `FirstPersonController`, `InteriorGame` etkileşim çekirdeği | Makinist/işletmeci hissinin temeli |
| İç/dış vagon modelleri | `CarBuilder`, `TrainInterior` | Satın alınan vagon fiziksel olarak buradan gelir |
| Dünya, biyomlar, müzik | `world/`, `biomes/`, `audio/` | Rota ağının görsel karşılığı |
| Peron, büfe, Nuri, peron sakinleri | `StopSystem` görsel kısmı, `Kiosk`, `PlatformLocals`, `PlatformWalk` | İstasyon = ekonomi merkezi |
| Diyalog motoru ve 55 hikâye | `DialogueEngine`, `stories/` | Memnuniyet/itibar ile bağlanacak |
| Mutfak tarifleri | `KitchenSystem` | Yemekli vagon gelir motoru |

### 3.2 Dönüştürülecek

| Sistem | Bugünkü | Dönüşüm |
|---|---|---|
| `run.prisms` | Yolculuk başına | Kalıcı `business.balance` (kayıtta); yolculuk içinde bekleyen gelir ayrı tutulur |
| Bilet turu (`ticketTour`, `ticketChecked/Pending`) | Görev, süre sınırlı | Bilet kaydı oluşturma/kontrol; manifestoya işler. Süre cezası kalkar |
| `destNo` / `destName` | Yolcunun ineceği durak | Biletin varış istasyonu (zaten var — doğrudan kullanılır) |
| `stopArrive` iniş/biniş | Koltuk kadar biner | Kapasite + bilet + talep sistemi; yer yoksa yeni vagon **açılmaz** |
| Kazan (`BOILER`, `pressure`, `speedFactor`) | Basınç hızı keser | Basınç + su + kömür stoğu; tüketim ağırlığa bağlı |
| Durak şalteri + `speedLimit` | Tek şalter | Gaz kolu + fren + durak yaklaşımı; şalter "otomatik yanaşma" yardımı olarak kalabilir |
| Nuri büfesi + Atölye sekmesi | Sarf malzemesi / sefer yükseltmesi | Hesaplaşma (manifesto teslimi), tedarik, vagon kataloğu, bakım |
| Kader Kavşağı (`RouteChoiceSystem`) | Huzur/Keşif/Kâbus çarpanları | Rota seçimi: kısa/uzun/turistik/ticari/zorlu |
| Yemek siparişi | 480 sn bekleme, görev | Hızlı servis (stoktan) + elle hazırlama (daha kârlı) |
| `SaveSystem` / `ResumeState` | v2 kayıt, durakta devam | `SAVE_VERSION` 3 + `business` bloğu + migration |

### 3.3 İkincil hale getirilecek (silinmez, ayar/bayrakla kısılır)

| Sistem | Yöntem |
|---|---|
| Şerit değiştirme engelleri | `obstacleChance` çok düşük; engel = nadir "hat arızası" olayı |
| Makas refleks bölgeleri | Yalnızca rota kavşaklarında; mükemmel zamanlama ödülü kalkar |
| Görev temposu (`TASK_PACE`, `PACED`) | Aralıklar uzar, eşzamanlı yolcu görevi en fazla 1 |
| Yangın, kırık cam, kaçak yolcu, sıkışan kapı | Nadir acil durum; zararı onarım gideri olarak yazılır |
| Can/oyun sonu | Bkz. §7 karar 2 |
| Skor, combo, kristal | HUD'dan kalkar; istatistik olarak kalabilir |
| `StationSystem` (şeritli ödül kapıları) | Devre dışı |

### 3.4 Kaldırılacak/değiştirilecek otomatik açılımlar (§19.12)

- `Game._wagonProgress()` — koltukların %90'ı dolunca yolcu vagonu açılır.
- `InteriorGame.stopArrive` içindeki `while (free < waiting && g.unlockCar('passenger'))` döngüsü.
- `Game._checkUnlocks()` — gözlem (2 dk / 1. kapı) ve koleksiyon (5 dk / 2. kapı) zamanlayıcıları.
- `InteriorGame.addPassenger` (`:495`) — yolcu vagonu yoksa ilk yolcu açar.
- `TrainLayout.build` / `buildTypes` — yemekli vagonu **her zaman** ekler; `buildTypes` kayıtta olmasa bile geri koyar. Başlangıçta yemekli vagon olmaması için değişmeli (Faz 2).

### 3.5 Ertelenecek

Personel (`StaffSystem`), posta/yük sözleşmeleri (`ContractSystem`), VIP vagon, serbest vagon sıralama, vagon satma — Faz 7.

## 4. Ekonomi ve bilet muhasebesi akışı

Tek kural: **bir bilet ücreti tek bir kez, tek bir yerde kesin gelire döner.**

```
bilet kesildi ──► Bilet{id, yolcu, kalkış, varış, sınıf, ücret, sefer, durum: 'issued'}
                  ekonomi: pending += ücret        (bakiye değişmez)
kontrol edildi ─► durum: 'checked' (manifestoya işlendi)
yolcu indi ─────► varış == durak  → durum: 'completed'  (tahsil edilebilir)
                  yanlış durak / kaçırılan durak → 'completed' + gecikme indirimi
                  yolcu inmeden kaybolduysa / iade → 'refunded', pending -= ücret
Nuri'ye teslim ─► completed biletler → durum: 'settled', balance += ücret, pending -= ücret
                  settled bilet tekrar teslim edilemez (id kümesi)
```

- Kaçak yolcu: bilet yok → gelir yok; yakalanırsa trende bilet düzenlenir (ceza ücretli bilet).
- Sefer sonu tablosu: bilet geliri, yemek geliri, diğer, yakıt/su, malzeme, bakım/onarım, iade/ceza, **net kâr**. Giderler harcandığı anda bakiyeden düşer ve seferin defterine yazılır; gelirler Nuri'de kesinleşir.
- Duraklatma: ekonomi zaman tabanlı değil, olay tabanlı. Duraklatılmış oyunda tüketim `fixedUpdate` dışında ilerlemez.
- Para birimi: Prizma (◆) adı korunur, kalıcı bütçeye dönüşür.

**Yeni saf modüller (Faz 1'de):** `EconomySystem` (bakiye, bekleyen gelir, sefer defteri) ve `TicketSystem` (bilet yaşam döngüsü, çift tahsil engeli). Bunlar `src/business/` altında, Three.js'siz, Vitest testli olur. `RouteSystem`, `WagonCatalog`, `OperatingCostSystem` sonraki fazlarda, ihtiyaç doğunca.

## 5. Tren/vagon sisteminin mimariye bağlanması

- **Tek tren sistemi:** `TrainLayout` (saf) + `TrainInterior`/`CarBuilder` (model). `Game.unlockCar(type)` vagonu fiziksel olarak ekleyip oyuncu konumunu kaydırıyor — satın alma bu yolu kullanır. Dış `WagonManager`'a dokunulmaz (oyunda görünmüyor).
- **Yeni:** `WagonCatalog` (saf): tür, fiyat, bakım gideri, ağırlık, kapasite, kilit koşulu. `TrainLayout` türleri üzerinden kapasite/ağırlık hesaplanır.
- **Kapasite:** gerçek koltuk sayısından (`viewOf(car).seats`), katalogdan değil — tutarsızlık olmaz.
- **Kayıt:** satın alınan vagon dizisi kalıcı `business.cars` içinde; `ResumeState.cars` zaten tür dizisi tutuyor.
- **Fizik:** ağırlık → ivme ve yakıt tüketimi çarpanı (`speedTarget` ve `BOILER.drainPerSec`).

## 6. Fazlı uygulama planı

| Faz | Kapsam | Ana dosyalar | Kabul |
|---|---|---|---|
| 1 | Kalıcı bakiye, `EconomySystem`, `TicketSystem`, sefer defteri, Nuri'de hesaplaşma, sefer sonu tablosu, kayıt v3 | yeni `src/business/*`, `SaveSystem`, `InteriorGame` (Nuri), `HUD` | Çift tahsil yok, tamamlanmayan tahsil edilemez, iade tutarlı, kayıt sonrası korunur |
| 2 | Başlangıç: kabin+kazan+1 yolcu; otomatik açılımlar kapalı; bilet kesme = bilet kaydı; talep ve kapasite | `TrainLayout`, `Game`, `InteriorGame.stopArrive`, yeni `PassengerDemandSystem` | Kapasite aşılmaz, bilet↔yolcu eşleşir |
| 3 | Gaz kolu, fren, su/kömür stoğu, ağırlık etkisi; engel/makas ikincil | `Game.speedTarget`, `InteriorGame` kazan, `CarBuilder` kabin kolu, `difficultyConfig` | Kontrollü kalkış/duruş, vagon sayısı tüketimi değiştirir |
| 4 | Vagon kataloğu, satın alma, fiziksel ekleme (önce 2. yolcu vagonu) | yeni `WagonCatalog`, `Game.unlockCar`, Nuri/Atölye menüsü | Satın alınan vagon perondan görünür, kayıtta kalır |
| 5 | Yemekli vagon satın alınır; hızlı servis + elle hazırlama; stok | `KitchenSystem`, `InteriorGame` mutfak | Satış geliri ve malzeme gideri doğru |
| 6 | Rota seçimi (kısa/uzun/turistik/ticari/zorlu), istasyon fiyat farkları, bakım | `RouteChoiceSystem` dönüşümü, `StopSystem` | Rota tercihi kâr/gideri anlamlı değiştirir |
| 7 | İtibar, sözleşmeler, VIP/gözlem hizmeti, personel | yeni modüller | Temel döngü dengelendikten sonra |

## 7. Riskler, bilinmeyenler, açık kararlar

**Kullanıcı kararı gerekenler:**
1. **Yıldız Garı Seferi** (mühür, sınav, yadigâr, sınıf) bu vizyonun ikincil hale getirdiği makas/combo üzerine kurulu. Seçenekler: (a) ayrı mod olarak menüde kalsın, (b) bayrakla kapatılsın, (c) Atölye/yükseltme kısmı işletme ekonomisine katılsın, gerisi kapansın.
2. **Ölüm/iflas:** Can bitince ne olur? Öneri: oyun sonu kalkar; hasar = onarım gideri + itibar kaybı; bakiye negatife düşmez, en kötü durumda "kurtarma seferi" (borçsuz kısa sefer).
3. **Yedek noktası:** `yedek-2026-12-02` Yıldız Garı'ndan önce. Faz 1 öncesi `3a3fce5` için ikinci bir yedek etiketi.

**Teknik riskler:**
- `InteriorGame.js` ≈4100 satır; ekonomi bağlantıları bu dosyaya dağılır. Yeni mantık `src/business/` saf modüllerinde, `InteriorGame` yalnızca olay çağırır (Expedition köprüsündeki gibi).
- Yemekli vagon `TrainLayout`'ta zorunlu; kaldırılınca `CarBuilder`, `PassengerLife` (yemekli vagona gitme), mutfak görevleri, `KitchenSystem` bağlantıları kontrol edilmeli.
- Eski kayıtlar: v2 kayıtta yemekli vagonlu ve 5 vagonlu trenler var. Migration: eski oyuncuya vagonları "hediye" olarak bırakmak mı, sıfırlamak mı? (Öneri: bırak, bakiyeyi `totals.prisms`'ten küçük bir başlangıçla ver.)
- Durak adları `STOP_NAMES` döngüsel ve biyomdan bağımsız; rota ağı için istasyon↔biyom eşlemesi yeni veri gerektirir (gerçekte olmayan istasyon tanımlanmayacak, mevcut ad listesi kullanılacak).
- Makas sistemi PatternGenerator ile iç içe; "rota makası" için ayrı bir az-sıklıklı bölge türü gerekebilir.
- Duraklar arası süre: ~1300 m / 9–16 m/s ≈ 1,5–2,5 dk. İlk seferin 10–15 dk hedefi için ilk rota birkaç durak sürmeli.

## 8. İlk 60 dakika pacing tablosu (hipotez — Faz 1 simülasyonuyla ayarlanacak)

| Dakika | Tanıtılan | Oyuncu kazancı | Sonraki hedef |
|---|---|---|---|
| 0–3 | Kabin, gaz kolu, kazan basıncı, kalkış | — | İlk durağa varmak |
| 3–8 | Durakta biniş, bilet kesme (tek yolcu vagonu) | Bekleyen gelir görünür | Yolcuları varışa götürmek |
| 8–15 | Varış, iniş, Nuri'ye manifesto teslimi, sefer tablosu | İlk net kâr | İkinci yolcu vagonu fiyatı |
| 15–25 | Kömür/su alımı, ikinci sefer | Birikim | Vagon parası |
| 25–35 | 2. yolcu vagonu satın alma (perondan görünür) | Kapasite ×2 | Daha uzun rota |
| 35–45 | Rota seçimi (kısa/uzun) | Daha yüksek bilet geliri | Yemekli vagon |
| 45–60 | Standart bilet, memnuniyet/itibar | İtibar artışı | Yemekli vagon (büyük yatırım) |
