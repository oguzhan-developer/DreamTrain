# Geliştirme ağacı

Oyuncunun treni ve kendini adım adım geliştirdiği bütünleşik sistem. Veri ve kurallar: `src/business/SkillTree.js`; arayüz: `src/ui/GameMenu.js`; testler: `tests/business/skillTree.test.js`.

## İstek (detaylandırılmış)

- **Tab** tuşu sekmeli bir menü açar. **1. sekme Harita** (eski tren haritası buraya taşındı, ayrı bir harita kutusu yok), **2. sekme Geliştirmeler**.
- Geliştirmeler sekmesinin içinde konu başlıklı alt sekmeler var: ♨️ Lokomotif, 🎫 Yolcular, 🛒 Ticaret, 🔧 İşletme, 🧭 Kaptan.
- Her alt sekme birbirine çizgiyle bağlı dairelerden oluşur. Bir daire, bağlı olduğu daire açılmadan açılamaz (hop hop ilerleme).
- Her sekmede birden çok yol vardır:
  - solda çok çocuklu bir **merkez kök** (bir daireye 3 daire bağlı),
  - ortada **ayrık ikinci bir küme** (kendi kökü ve komşuları),
  - sağda küçük **üçüncü bir dal**,
  - üstte iki dalın ucunu birlikte isteyen bir **zirve dairesi**.
- Oyuncu hangi yoldan gideceğini seçer; sekmeler ve dallar birbirinden bağımsızdır.
- Her daire tek ve somut bir etki verir. Etkiler oyundaki gerçek sayıları değiştirir: kömür tüketimi, Nuri'nin fiyatları, bilet ücreti, bakım gideri, yürüme hızı vb.

## Kurallar

- **Bedel:** ◆ prizma (işletme bakiyesi). Ayrı bir puan birimi yok. Açılış bir yatırımdır: bakiyeden düşer, sefer defterine yazılmaz (`Business.unlockNode` → `purchase`).
- **Önkoşul:** kök dairenin önkoşulu yoktur. Diğerlerinde bağlı dairelerden biri açılmış olmalıdır. Zirve dairesi (`all: true`) iki dalın ucunun ikisini de ister.
- **Kayıt:** `business.tree = [açılan daire kimlikleri]`. Yüklemede bilinmeyen kimlikler ve önkoşulu kopuk daireler atılır.
- **Etkiler:** `treeEffects()` açılan dairelerin etkilerini toplar.
  - `%` birimli etkiler `1 + toplam` çarpanı olarak uygulanır; indirimlerin alt sınırı ×0,1'dir.
  - Diğerleri (kürek, m/s, ◆, adet, bilet) doğrudan eklenir.
  - Ağaç boşken bütün etkiler 0'dır, yani oyun dengesi ve ekonomi simülasyonu değişmez.
- **Nuri'nin Atölye yükseltmeleri** (konfor, mutfak, kazan verimi, silindir) aynen durur. Ağaçtaki benzer daireler onların üstüne çarpılır. 🔧 İşletme › Usta atölyesi, Atölye fiyatlarını da düşürür.
- **Menü:** oyun durmaz (Nuri'nin tezgâhı gibi), imleç serbest kalır.
  - Tab ya da Esc kapatır.
  - Nuri ya da bir yolcuyla konuşurken menü açılmaz.
  - Açık dairesi olan alt sekmede yeşil nokta yanar.
- **Daire durumları:**
  - altın: açıldı
  - mavi ve parlayan: şimdi açılabilir
  - mavi çerçeveli ve kırmızı fiyatlı: sırası geldi ama ◆ yetmiyor
  - gri ve kilitli: önce bağlı daire açılmalı
- **Ayrıntı paneli:**
  - dairenin ne işe yaradığını anlatan bir cümle
  - emojili etki satırı (aynı türden başka daireler açıksa yanında toplamı)
  - kilit nedeni ya da "Aç · bedel" düğmesi

## Daireler

Toplam: **63 daire, 18 555 ◆**.

### ♨️ Lokomotif (13 daire, 3380 ◆)

Dallar: Ateşleme · Su ve depo · Hız · Zirve

| Daire | Dal | Bedel (◆) | Etki | Önkoşul |
|---|---|---|---|---|
| 🔥 Verimli ateşleme | Ateşleme | 30 | Kömür tüketimi −%4 | — (kök) |
| 🧱 Ateş tuğlası | Ateşleme | 120 | Kömür tüketimi −%5 | Verimli ateşleme |
| 🌡️ Kızgın buhar | Ateşleme | 380 | Kömür tüketimi −%6 | Ateş tuğlası |
| 💤 Kısık ateş | Ateşleme | 140 | Durakta beklerken kömür tüketimi −%35 | Verimli ateşleme |
| 🪨 Geniş kürek | Ateşleme | 100 | Kürek başına basınç +%10 | Verimli ateşleme |
| 💪 Kömür ustası | Ateşleme | 320 | Kürek başına basınç +%15 | Geniş kürek |
| 💧 Yoğuşturucu | Su ve depo | 40 | Su tüketimi −%8 | — (kök) |
| ♻️ Buhar geri kazanımı | Su ve depo | 240 | Su tüketimi −%12 | Yoğuşturucu |
| 🚰 Pınar borusu | Su ve depo | 160 | Durakta kazana kendiliğinden dolan su +0,3 su/sn | Yoğuşturucu |
| 🪣 Geniş bidon | Su ve depo | 90 | Bidonun taşıdığı su +%40 | Yoğuşturucu |
| 🛢️ Yağlı yataklar | Hız | 60 | Tam gaz hızı +0,4 m/s | — (kök) |
| ⚙️ Hafif biyel | Hız | 300 | Tam gaz hızı +0,6 m/s | Yağlı yataklar |
| 🚂 Buhar ustası | Zirve | 1400 | Kömür tüketimi −%6; Su tüketimi −%6 | Kızgın buhar **ve** Buhar geri kazanımı |

### 🎫 Yolcular (13 daire, 4815 ◆)

Dallar: Bilet · Misafirperverlik · Talep · Zirve

| Daire | Dal | Bedel (◆) | Etki | Önkoşul |
|---|---|---|---|---|
| 🎫 Bilet tarifesi | Bilet | 35 | Bilet ücreti +%3 | — (kök) |
| 🎟️ Sınıf etiketi | Bilet | 160 | Bilet ücreti +%4 | Bilet tarifesi |
| 💼 Kurumsal anlaşma | Bilet | 520 | Bilet ücreti +%5 | Sınıf etiketi |
| ⏱️ Gecikme uzlaşması | Bilet | 140 | Geç inen yolcudan alınan ücret +%40 | Bilet tarifesi |
| 😊 Güler yüz | Misafirperverlik | 30 | Yolcunun biniş memnuniyeti +%5 | — (kök) |
| ☕ Sıcak ikram | Misafirperverlik | 110 | İkram ve bakımın moral etkisi +%30 | Güler yüz |
| ⭐ İyi şöhret | Misafirperverlik | 200 | Kazanılan itibar +%20 | Güler yüz |
| 🛡️ Hoşgörü | Misafirperverlik | 360 | Kaybedilen itibar −%25 | İyi şöhret |
| 🪙 Cömert yolcular | Misafirperverlik | 260 | Memnun yolcunun bahşişi +1 ◆ | Güler yüz |
| 📣 Afiş kampanyası | Talep | 80 | Durakta bekleyen yolcu +%8 | — (kök) |
| 📰 Gazete ilanı | Talep | 420 | Durakta bekleyen yolcu +%12 | Afiş kampanyası |
| 📻 Radyo reklamı | Talep | 900 | Durakta bekleyen yolcu +%10 | Gazete ilanı |
| 👑 Yılın treni | Zirve | 1600 | Bilet ücreti +%5; Kazanılan itibar +%10 | Kurumsal anlaşma **ve** Sıcak ikram |

### 🛒 Ticaret (13 daire, 3330 ◆)

Dallar: Pazarlık · Büfe · Gişe ve posta · Zirve

| Daire | Dal | Bedel (◆) | Etki | Önkoşul |
|---|---|---|---|---|
| 🤝 Pazarlık | Pazarlık | 20 | Nuri'nin tezgâh fiyatları −%3 | — (kök) |
| 🧮 Sadık müşteri | Pazarlık | 90 | Nuri'nin tezgâh fiyatları −%3 | Pazarlık |
| 📉 Sabit fiyat | Pazarlık | 200 | Tekrar alışta fiyat artışı −%50 | Sadık müşteri |
| ⛏ Kömür toptancısı | Pazarlık | 110 | Kömür çuvalı fiyatı −%20 | Pazarlık |
| 🎒 Dolu çuval | Pazarlık | 260 | Çuvaldan çıkan kömür +2 kürek | Kömür toptancısı |
| 📦 Toptan büfe | Büfe | 60 | Büfe paketi fiyatı −%15 | — (kök) |
| 🥪 Taze ürün | Büfe | 180 | Büfe satış geliri +%10 | Toptan büfe |
| 🍪 Vitrin dolabı | Büfe | 150 | Yolcunun atıştırmalık isteme arası −%25 | Toptan büfe |
| 👨‍🍳 Şef tarifi | Büfe | 300 | Yemek satış geliri +%10 | Toptan büfe |
| 🏛️ Gişe dostluğu | Gişe ve posta | 70 | Gişe ödemesi +%3 | — (kök) |
| 📮 Posta acentesi | Gişe ve posta | 240 | Posta sözleşmesi ödülü +%15 | Gişe dostluğu |
| 🚚 Navlun pazarlığı | Gişe ve posta | 450 | Posta ve yük vagonu geliri +%20 | Posta acentesi |
| 💰 Ticaret loncası | Zirve | 1200 | Nuri'nin tezgâh fiyatları −%4; Büfe satış geliri +%5 | Sabit fiyat **ve** Taze ürün |

### 🔧 İşletme (12 daire, 4500 ◆)

Dallar: Bakım · Ekip · Yatırım · Zirve

| Daire | Dal | Bedel (◆) | Etki | Önkoşul |
|---|---|---|---|---|
| 🔧 Düzenli bakım | Bakım | 40 | Bakım gideri −%8 | — (kök) |
| 🔩 Yedek parça | Bakım | 180 | Bakım gideri −%10 | Düzenli bakım |
| ⚒️ Usta atölyesi | Bakım | 700 | Atölye yükseltme fiyatları −%10 | Yedek parça |
| 🛠️ Onarım kiti | Bakım | 150 | Onarım gideri −%20 | Düzenli bakım |
| 🧰 Sağlam gövde | Bakım | 420 | Onarım gideri −%25 | Onarım kiti |
| 📋 Sendika anlaşması | Ekip | 90 | Personel maaşları −%10 | — (kök) |
| 🤝 Ekip ruhu | Ekip | 380 | Personel maaşları −%15 | Sendika anlaşması |
| ⏩ Vardiya düzeni | Ekip | 260 | Kondüktör ve garsonun iş arası −%25 | Sendika anlaşması |
| 🔥 Çevik ateşçi | Ekip | 220 | Ateşçinin iki kürek arası −%25 | Sendika anlaşması |
| 🏗️ Müteahhit indirimi | Yatırım | 160 | Bekleme salonu fiyatı −%10 | — (kök) |
| 🚃 Vagon kampanyası | Yatırım | 400 | Vagon fiyatları −%5 | Müteahhit indirimi |
| 🏆 Demiryolu holdingi | Zirve | 1500 | Bakım gideri −%10; Personel maaşları −%10 | Usta atölyesi **ve** Ekip ruhu |

### 🧭 Kaptan (12 daire, 2530 ◆)

Dallar: Kondisyon · Ekipman · Şans · Zirve

| Daire | Dal | Bedel (◆) | Etki | Önkoşul |
|---|---|---|---|---|
| 👟 Hafif adım | Kondisyon | 25 | Yürüme hızı +%6 | — (kök) |
| 🏃 Koşucu | Kondisyon | 100 | Koşma hızı +%8 | Hafif adım |
| 🦵 Maratoncu | Kondisyon | 300 | Koşma hızı +%8; Yürüme hızı +%4 | Koşucu |
| 🥾 Rahat ayakkabı | Kondisyon | 120 | Yürüme hızı +%6 | Hafif adım |
| 🫁 Derin nefes | Kondisyon | 220 | Koşu dayanıklılığı +%30 | Rahat ayakkabı |
| 🫖 Termos | Ekipman | 35 | Nuri'nin bir çayıyla ikram edilen yolcu +1 | — (kök) |
| 🧺 Battaniye bohçası | Ekipman | 140 | Nuri'nin bir battaniye alışıyla ısınan yolcu +1 | Termos |
| 💊 Çifte ecza | Ekipman | 120 | Yedek ilk yardım alışı +1 adet | Termos |
| 🧾 Kalın rulo | Ekipman | 90 | Rulo başına bilet +2 bilet | Termos |
| 🍀 Şanslı durak | Şans | 80 | Durak hediyesi olasılığı +%15 | — (kök) |
| 🎁 Hediye avcısı | Şans | 300 | Durak hediyesi olasılığı +%20 | Şanslı durak |
| 🧭 Efsane kaptan | Zirve | 1000 | Koşma hızı +%6; Yedek ilk yardım alışı +1 adet | Maratoncu **ve** Battaniye bohçası |

> Ekipman dalı eskiden söndürücüyü büyütüp hızlı dolduruyordu (Büyük tüp, Hızlı dolum). Söndürücü hiç bitmediği için (15 sn gaz, bir yangın ≈ 1,4 sn'de söner, en çok 3 yangın, elden bırakınca kendiliğinden dolar) bu daireler işe yaramıyordu; aynı kimlikler (`capt_ext1`, `capt_ext2`) Nuri'den alınan çay ve battaniyenin birden çok yolcuya yetmesine dönüştü, böylece eski kayıtlar bozulmaz. Aynı nedenle Lokomotif'teki Geniş kömürlük (+10 kürek) de Pınar borusu oldu (`loco_bunker`): 40 küreklik depo hiç dolmuyordu, çünkü bir durak arası ≈ 4 kürek yanar ve Nuri her durakta sabit fiyatla çuval satar.
