# Peron Gezintisi ve Peron Süslemesi — Ayrıntılı Tasarım

> Bu belge doğrudan bir uygulama ajanına verilecek prompt olarak yazılmıştır.
> Proje: Rüya Treni (Vite + Three.js 0.170, Vitest). Dal: `tren-ici`.
> Satır sonları korunmalı: `StopSystem.js`, `InteriorGame.js`, `Game.js`, `PassengerManager.js`, `HUD.js`, `hud.css` **CRLF**; `CarBuilder.js` ve yeni dosyalar **LF**.

---

## 0. Amaç (tek cümle)

Tren bir durakta dururken oyuncu vagon kapısından **perona inebilsin**, peronda gezinebilsin, yolcularla ve satıcıyla aynı alanı paylaşabilsin; ama **peronun sınırlarından dışarı çıkamasın** (raylara inemesin, istasyon binasının arkasına, peron uçlarındaki rampalardan aşağı ya da parmaklığın ötesine geçemesin). Peronlar da bu yakın bakışı kaldıracak kadar **ayrıntılı ve özenli** süslensin.

---

## 1. Mevcut durum (değiştirmeden önce okunmalı)

| Konu | Nerede | Bilinmesi gereken |
|---|---|---|
| Peron geometrisi | `src/gameplay/StopSystem.js` → `_sharedGeo()`, `_create()` | İki peron (sol `s=-1`, sağ `s=+1`). Kenar `STOP.platformX = 2.15`, genişlik `W = 4.2`, üst yüzey `H = 0.9`, boy `STOP.length = PLATFORM_LEN`. Arka sınırda tuğla duvar + demir parmaklık; sol perondaki istasyon binası önünde z∈[-10.2, 10.2], sağdaki büfe önünde z∈[13.4, 22.6] **parmaklık boşluğu** var. Uçlarda rampa + korkuluk. |
| Durak durumu | `StopSystem` `s.state`: `ahead → armed → stopped → gone/missed` | Oyuncu yalnızca `state === 'stopped'` iken inebilmeli. `boardTime` 6 sn, `departWindow` 90 sn. |
| Peron yolcuları | `stop.waiting`, `stop.walkers`, `_animate()` | Bekleyenler, trene yürüyenler, inenler (`adoptLeaver`). Kapı kilitleri `DoorLocks` / `WalkerQueue.js`. |
| Vagon kapıları | `InteriorGame._leaverDoor`, `_vendorDoors` | Yolcular **vagonlar arasındaki körük kapılarından** (`car.uEnd + CAR.gap/2`) iner/biner. Oyuncu da aynı kapıları kullanmalı. |
| Oyuncu hareketi | `InteriorGame` (yürüme, çarpışma, `_walkBegin/_walkEnd`), `Game.js` | Oyuncu şu an yalnızca tren içi koordinatlarda (vagon yerel `x`, `z` / `u`) hareket ediyor. |
| Satıcı | `InteriorGame` `vendor`, `StopSystem.addVendorWalker` | Peronda yürüyüp trene biniyor. |

Uygulamaya başlamadan önce oyuncunun tren içinde nasıl hareket ettiğini, çarpışmanın nasıl çözüldüğünü ve kameranın nasıl bağlandığını **oku ve kısa not al**; bu planın sözde-kodu ona uyarlanacaktır.

---

## 2. Oynanış tasarımı

### 2.1 İnme
1. Tren `stopped` durumundayken körük kapılarına (iki vagon arası geçiş) yaklaşınca etkileşim ipucu: **`E — Perona in`**. Hangi tarafa ineceği oyuncunun körükte durduğu **x yarısına** göre seçilir (x<0 → sol peron, x>0 → sağ peron). Ortadaysa bakış yönü belirler.
2. Etkileşimde kısa (~0,6 sn) bir **iniş geçişi**: kamera kapı eşiğinden basamaktan aşağı süzülür (tren zemini ile peron yüksekliği farkı yumuşak eğriyle), kapı sesi (`game.sfx.door`) çalar. Bu sırada girdi kilitli.
3. Oyuncu artık **peron modunda**: koordinatlar durak grubunun yerel uzayında (`stop.group`), dünya konumu `stop.group.position + yerel`.
4. Tren `stopped` değilken (yaklaşırken, kalkarken) ipucu çıkmaz; kapı kilitlidir. İpucu yerine soluk **`Tren hareket hâlinde`** yazısı gösterilebilir.

### 2.2 Binme
- Peronda herhangi bir körük kapısının önüne (~1,2 m) gelince **`E — Trene bin`**. Ters geçişle tren içinde o körüğe yerleşir.
- Kapı bir yolcu tarafından kilitliyse (`DoorLocks`) oyuncu **bekler**; ipucu `Yolcu iniyor…` olur. Oyuncu yolcuların içinden geçmez (tren içindeki bekleme kuralıyla aynı).

### 2.3 Kalkış güvenliği (en önemli kural)
- Oyuncu peronda iken **kalkış şalteri kabinde** olduğundan tren zaten kendiliğinden kalkmaz. Bu yüzden ek bir kural gerekmez; yine de:
  - Kalkış penceresi (`departLeft`) **20 sn'nin altına** inince HUD'da yanıp sönen uyarı: **`Kalkışa 20 sn — trene dön!`** ve kısa düdük sesi.
  - Pencere biterse mevcut `overstay` notu aynen işler (oyuncu peronda oyalanmanın bedelini zaten öder).
- Hata ayıklama ya da beklenmedik bir yoldan tren hareket ederse (`state` artık `stopped` değil) ve oyuncu hâlâ peron modundaysa: ekran kısa bir kararmayla oyuncuyu **en yakın körük kapısının içine ışınla**. Oyuncu asla peronda kalıp trenden kopmamalı.

### 2.4 Peronda yapılabilecekler (ilk sürüm, sade tut)
- Gezinmek, banklara oturmak (mevcut oturma etkileşimiyle aynı: `E` ile otur, tekrar `E` / hareket ile kalk).
- Bekleyen yolculara bakmak (yüz ifadeleri ve yürüme zaten çalışıyor). Diyalog **yok** (ileride eklenebilir); yalnızca üstlerinde isim/ikon balonu.
- Satıcı peronda iken onunla tezgâh menüsü açılabilir (mevcut `_openShop` akışı; mesafe hesabı peron koordinatına uyarlanır).
- Saat tablosuna bakınca bir sonraki durağın adı ve kalkışa kalan süre okunur.

### 2.5 Sınırlar — "peronun dışına çıkamayalım"
Peron modunda oyuncunun dolaşabileceği alan **yürünebilir dikdörtgenlerin birleşimi** olarak tanımlanır (yerel uzayda, iki peron ayrı):

```
taraf s ∈ {-1, +1}
iç kenar (raya bakan):   |x| ≥ STOP.platformX + 0.75     // sarı emniyet çizgisinin biraz gerisi, raya düşülmez
dış kenar (duvar):       |x| ≤ STOP.platformX + W - 0.35  // parmaklığın önü
boy:                     |z| ≤ STOP.length/2 - 0.6        // uç korkulukların önü, rampadan inilmez
```

- **Kapı cebi**: körük kapılarının önünde iç kenar sınırı yerel olarak `STOP.platformX + 0.2`'ye kadar açılır (genişlik ~1,4 m), yoksa oyuncu kapıya ulaşamaz. Kapı cebinin z'si trenin **o anki** konumundan hesaplanır (`-trainD + u - stop.group.position.z`, yolcuların `doorZ` hesabıyla aynı formül).
- **Bina ve büfe boşlukları**: parmaklıktaki açıklıklar görsel olarak açık kalsın ama **yürünemez**: oraya bina cephesi / büfe tezgâhı çarpışma kutusu konur (oyuncu kapıya kadar gelir, içeri giremez; kapı kapalı ve kilitli görünür).
- **Engeller**: banklar, saksılar, çöp kovaları, sütunlar, fener direkleri, bagaj arabası, saat tablosu ayağı birer **çarpışma kutusu** (eksen hizalı, yerel `x/z`). Oyuncu bunların içinden geçmez; yolcularla da tren içindeki itişme/kayma kuralıyla çakışmaz.
- Çarpışma çözümü: önce hareket vektörünü x ve z için **ayrı ayrı** uygula, her eksende yürünebilir alanın içinde ve hiçbir kutunun içinde değilse kabul et (duvara sürtünerek kayma doğal olur). Saf fonksiyon olarak yazılıp test edilecek (bkz. §5).
- Kenara gelindiğinde ek bir uyarı gerekmez; görsel sınır (sarı çizgi, parmaklık, korkuluk) zaten anlatır. Sarı çizgiye 0,3 m kala hafif bir **"tık" sesi** ve ekran kenarında çok hafif sarı parıltı (isteğe bağlı, düşük öncelik).

---

## 3. Peron süslemesi — "güzel, ayrıntılı ve kaliteli"

Genel ilke: **yakından bakılınca da güzel**. Şu an peron uzaktan, hareket eden trenden görülecek ölçekte yapılmış; oyuncu artık 1,7 m göz yüksekliğinden yürüyecek. Biyom havası korunacak: rüya gibi, sıcak, nostaljik (19. yy. sonu demiryolu istasyonu + masalsı dokunuşlar). Tüm yeni parçalar `kit`/`part`/`PRIM` ile, **paylaşılan geometriye birleştirilmiş** (performans: durak başına tek-iki mesh; tekrar eden parçalar için `InstancedMesh` serbest).

### 3.1 Zemin ve kenar
- **Döşeme**: düz derz çizgileri yerine gerçek **taş plaka deseni** — 0,8×0,6 m plakalar, her sıra yarım plaka kaydırılmış, plakalar arasında 1-2 mm yükseklik farkı ve hafif renk tonu değişimi (3-4 ton, deterministik rastgele).
- **Kenar taşı**: iri, yuvarlatılmış kenarlı taş blok; üstünde **kabartmalı sarı hissedilebilir yüzey** (küçük kubbe noktalar dizisi — instanced).
- Emniyet çizgisinin arkasında belirli aralıklarla zemine boyanmış **"Dikkat — Peron Kenarı"** yazısı (canvas texture, zemine yatık düzlem).
- Peron yüzünde (raya bakan dikey tuğla yüz) **kemerli havalandırma delikleri** ve taş kuşak.

### 3.2 Kanopi
- Dökme demir sütunlara **çiçek motifli başlık** (dört yaprak + halka) ve kaideye yuvarlak kalıp.
- Konsollarda **kıvrımlı demir dantel** (S-kıvrımlar: torus parçaları).
- Alt tavanda **ahşap lambri** şeritleri ve aralıklarla asılı **zincirli sarkıt fenerler** (sıcak ışık; mevcut `lampMat` ile, gerçek ışık kaynağı yerine emissive + birkaç `PointLight` en fazla 4 adet/durak).
- Çatı ucunda saçak dantelası zaten var: yanına **yağmur oluğu** ve aralıklarla **iniş borusu**.
- Kanopinin peron ucuna doğru bittiği yerde **camlı bölüm** (çerçeveli yarı saydam paneller, `depthWrite:false`).

### 3.3 Peron mobilyası (her 8 m'lik bölmeye dönüşümlü dağıt, simetrik ama tekdüze değil)
- **Bank**: dökme demir yan ayaklar (kıvrımlı), ahşap çıtalar (5 çıta, aralıklı), kolçak. Oturulabilir (§2.4).
- **Çiçek saksıları**: taş vazo + taşan çiçekler (biyom rengine göre: `biomeAt(d)` paletinden 2-3 renk), yanlarda sarmaşık.
- **Asma çiçek sepetleri**: kanopi sütunlarından zincirle sarkan, sarkık yapraklı.
- **Bagaj arabası**: tahta platform, demir tekerlekler, üstünde eski valizler ve bir kuş kafesi.
- **Saat tablosu (kalkış panosu)**: ahşap çerçeve, kayan harfli görünüm (canvas texture): sıradaki durak adı + "Rıhtım 1/2" + kalkışa kalan süre — **her saniye güncellenen** küçük texture (yalnızca oyuncu peronda ve 15 m yakınken güncelle).
- **Posta kutusu** (kırmızı, kubbeli), **su pınarı** (taş, pirinç musluk), **çöp kovası** (demir, kapaklı), **yolcu tartısı** (eski moda, kadranlı).
- **Bilet gişesi penceresi** (bina cephesinde): demir parmaklıklı küçük pencere, içinde sarı ışık, "Gişe" tabelası.
- **İstasyon kedisi**: bir bankın üstünde uyuyan kıvrık kedi (basit low-poly), arada kuyruğu sallanır. Her durakta değil, %40 olasılıkla.

### 3.4 Bina ve büfe
- İstasyon binası: pencerelerde **perdeler ve içten ışık** (emissive düzlem), kapı üstünde **yarım ay vitray** (renkli dilimler), cephede **duvar saati**, saçak altında **kırlangıç yuvaları**.
- Büfe: tente kenarlarında **dalgalı saçak**, tezgâhta gazete yığınları, şeker kavanozları, küçük bir **semaver** (buhar parçacığı isteğe bağlı).

### 3.5 Işık ve atmosfer
- Gece / alacakaranlık biyomlarında fenerler belirgin, gündüz biyomlarında sönük.
- Peron uçlarında **sinyal direği** (kırmızı/yeşil lamba): tren `stopped` iken kırmızı, kalkış izni (`dwell ≥ boardTime`) gelince yeşil.
- Hafif ortam sesi (oyuncu peronda iken): uzak kuş sesi / rüzgâr, istasyon anonsu "dıt-dıt-dıt" (mevcut sfx sistemine kısa bir giriş).

### 3.6 Performans bütçesi
- Durak başına ek üçgen: **≤ 60 bin** (ölçülüp not edilsin).
- Ek draw call: **≤ 12** (birleştirilmiş paylaşılan geometri + birkaç instanced mesh + texture'lı tabelalar).
- Aynı anda sahnede en fazla 2 durak olur; FPS'te gözle görülür düşüş olmamalı (geliştirici makinesinde 60 fps korunmalı).
- Ayrıntı yalnızca oyuncu yakındayken gerekiyorsa basit **LOD**: süs mobilyası grubu tren 120 m'den uzaktayken gizlenir.

---

## 4. Teknik tasarım

### 4.1 Yeni modül: `src/interior/PlatformWalk.js` (saf, LF)
```js
// Peron yürüme alanı: yürünebilir dikdörtgenler, engel kutuları, kapı cepleri.
export function buildPlatformArea({ platformX, width, length, gaps, obstacles }) -> area
export function doorPockets(area, doors /* [{z, side}] */) -> area   // kapı ceplerini ekler (her karede güncellenebilir)
export function moveOnPlatform(area, pos /* {x,z} */, delta /* {dx,dz} */, radius = 0.28) -> {x, z}
export function nearestDoor(area, pos, maxDist) -> {z, side} | null
export function inside(area, x, z, radius) -> boolean
```
- Tüm sayılar yerel durak uzayında. Three.js'e bağımlı **değil** → Vitest ile test edilir.
- Engel listesi `_sharedGeo()` içinde mobilya yerleştirilirken aynı döngüden üretilsin (görsel ile çarpışma asla ayrışmasın): her mobilya `{x0,x1,z0,z1}` kutusunu bir diziye de eklesin.

### 4.2 `InteriorGame` / `Game` tarafı
- Oyuncu durumuna `mode: 'train' | 'platform' | 'transition'` eklenir.
- `platform` modunda:
  - Kamera/oyuncu kökü `stop.group`'a göre konumlanır; tren içi çarpışma ve vagon geçişi kodları **çalışmaz**.
  - Hareket girdisi aynı (WASD + fare), sadece çarpışma `moveOnPlatform` ile çözülür.
  - Tren içi görev zamanlayıcıları **duraklatılmaz** (oyuncu trenden uzaktayken görevler beklemeye devam eder — bu bilinçli bir bedel).
  - Etkileşim ışını (`lookAt`) peron nesnelerini de kapsar: bank, saat tablosu, satıcı, kapı.
- Geçişler: `_enterPlatform(door, side)` ve `_enterTrain(door)` — ikisi de 0,6 sn, girdi kilitli, kamera eğrisi `smoothstep`.
- Güvenlik kancası: her karede `mode === 'platform' && stop.state !== 'stopped'` → `_enterTrain(nearestDoor)` (anında, kararmayla).

### 4.3 Yolcularla etkileşim
- Peron yolcularının yürüme engeli hesabına (`_platformOthers`, `blockerAhead`) **oyuncu da** bir engel olarak eklenir; böylece yolcular oyuncunun içinden geçmez, önündeyse bekler (tren içindeki "yalnızca öndeyse dur" kuralı aynen).
- Oyuncu kapı cebindeyken o kapının `DoorLocks` kilidini yolculara **kaptırmaz** ama kendisi de almaz; yolcu kapıya yöneldiğinde oyuncu 1 m yana itilmez — yolcu bekler. 4 sn'den uzun beklerse yolcu diğer kapıya yönelir (mevcut zaman aşımı mantığı).

### 4.4 HUD
- `E — Perona in` / `E — Trene bin` / `Yolcu iniyor…` ipuçları mevcut etkileşim ipucu sistemiyle.
- Peron modunda sol üstte küçük rozet: **🚉 Peron — kalkışa 0:47** (departLeft).
- 20 sn uyarısı: rozet kırmızıya döner ve yanıp söner.

---

## 5. Testler (Vitest)

`tests/interior/PlatformWalk.test.js`:
1. Raya doğru yürüyen oyuncu iç kenarda durur (`|x|` asla `platformX + 0.75 - radius`'tan küçük olmaz).
2. Kapı cebinde iç kenar `platformX + 0.2`'ye kadar iner; cep dışında inmez.
3. Peron ucunda `|z| ≤ length/2 - 0.6`.
4. Parmaklık boşluğundan (bina önü) dışarı çıkılamaz.
5. Engel kutusuna çapraz yürüyen oyuncu kutu yüzeyi boyunca kayar (x engellenir, z ilerler).
6. `nearestDoor` 1,2 m içinde en yakın kapıyı, dışında `null` döndürür.
7. Rastgele 1000 hareket dizisinde (sabit tohum) oyuncu hiçbir zaman alan dışına çıkmaz.

Mevcut 203 test geçmeye devam etmeli; `npm run build` temiz.

---

## 6. Doğrulama (kısa tut — uzun deneme yapma)

Tarayıcıda `__RT` ile **en fazla birkaç kontrol**:
- Durakta dur → körüğe git → `E` → perondasın (ekran görüntüsü).
- Raya doğru, peron ucuna doğru ve binaya doğru yürü → sınırda durduğunu gör (3 kısa adım, toplu tek çağrı).
- Trene bin → tren içindesin.
- Peron süsünün 2-3 ekran görüntüsü (gündüz + gece biyomu).
- Üçgen ve draw call sayısını `renderer.info` ile not et.

Yüzlerce noktadan tarama **yapılmayacak**. Bir şey üretilemezse kısa dene, kullanıcıya sor.

---

## 7. Teslim

- Her mantıklı adımdan sonra commit + push (`tren-ici` dalı). Commit mesajları Türkçe.
- Sıra önerisi: (1) `PlatformWalk.js` + testler → (2) inme/binme ve peron modu → (3) yolcu/satıcı etkileşimi ve HUD → (4) süsleme (zemin → kanopi → mobilya → bina/büfe → ışık) → (5) performans ölçümü.
- Bitince kullanıcıya: neyin çalıştığı, neyin oyunda denendiği / denenmediği, performans rakamları.

## 8. Kapsam dışı (bu sürümde yok)
- Peronda yolcularla diyalog, peron görevleri.
- İstasyon binasının içine girmek.
- Raylara inmek, karşı perona geçmek (alt geçit/üst geçit ileride düşünülebilir).
- Trenin dışından (peron üstünden) vagonlara camdan bakma etkileşimi.
