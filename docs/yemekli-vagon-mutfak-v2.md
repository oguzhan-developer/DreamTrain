# Yemekli Vagon — Mutfak Etkileşimi v2 (uygulanacak, eksiksiz)

Kararlar (kullanıcı): yalnızca **tava**; yanlış malzeme → **tava boşalır, baştan başlanır**; gerekli malzemede imleçte ✓ ipucu (varsayılan, açık).
v1'den değişmeyenler: ısı/kazan bağı, kıvam çubuğu ve eşikleri, yanma → yangın, servis tepsisi, dökülme, bahşiş, 480 sn bekleme, Rüya Aşçısı.

## 1. Vagon sırası
- Başlangıç: Kabin → Kazan → **Yolcu 1 → Yemekli** → (Gözlem/Koleksiyon varsa sonda).
- Her yeni yolcu vagonu yemekli vagonun **arkasına** (trenin sonuna, gözlem/koleksiyonun önüne) eklenir: Yolcu 1 → Yemekli → Yolcu 2 → Yolcu 3. Oyuncunun önündeki vagonların `uStart`'ı değişmez.
- Hasarla vagon kaybında yemekli vagon **asla** kaybolmaz; yolcu vagonu 1 de kaybolmaz (en az bir yolcu vagonu kalır). Kaybolan: en sondaki yolcu vagonu.
- Eski kayıt (yemekli yok / yanlış yerde): yemekli vagon Yolcu 1'in hemen arkasına konur.
- Yolcu doldurma (yeni binenler) Yolcu 1'den başlar; yemekli vagon yolcu koltuğu sayılmaz.

## 2. Ocak altı dolabı
- Ocağın altında iki kanatlı alçak dolap (tezgâh gövdesinin içi). Kanatlar dikey menteşeli, ~0.3 sn tween ile ~100° açılır.
- Etkileşim türü `stoveCabinet`: sol tık aç/kapat. Etiket: "Dolabı aç" / "Dolabı kapat".
- İçinde tek **tava** (koyu demir gövde, ahşap sap). Tür `pan`, etiket "Tava". Sadece dolap açıkken görünür/seçilebilir.
- Sol tık: tava ele (held `pan`), dolaptaki tava gizlenir. Elde başka şey varsa uyarı "Elin dolu — sağ tıkla geri koy".
- Tava eldeyken **ocağa sol tık**: tava ocağa oturur (ocak üstünde görünür model). Ocakta tava yokken malzeme konmaya çalışılırsa: "Önce ocağa tavayı koy".
- Tava eldeyken **ocak altı dolabına sağ tık** (dolap açıksa): tava dolaba geri döner.
- Ocaktaki boş tava: ocağa **sağ tık** → tava ele alınır (boşsa). Tavada malzeme varken sağ tık → tava boşaltılır (malzemeler çöpe; "Tava boşaltıldı"), tava ocakta kalır. Pişme başladıktan sonra sağ tık yok sayılır.

## 3. Malzeme dolabı
- Tezgâhın yanında boy dolabı, iki kanatlı ahşap kapak (camsız). Tür `pantryDoor`: sol tık aç/kapat (tween). Kapalıyken içindekiler gizli.
- 4 raf, toplam ~20 malzeme, sabit yerleşim (`INGREDIENTS` tablosundan üretilir):
  - Raf 1 (sıvılar): su, süt, krema, mürekkep, zeytinyağı
  - Raf 2 (kuru): pirinç, erişte, makarna, şeker, salep, un/hamur, lavaş
  - Raf 3 (taze): sebze, mantar, balık, yumurta, çiğ çiçek, hurma
  - Raf 4 (rüya): yıldız tozu, kum saati tozu, bulut özü
- Her malzeme küçük ve ayırt edilir model (kavanoz/şişe/çuval/kutu/sepet; rengi tablodan). Tür `ingredient`, `userData.interact.id`.
- İmleç etiketi: malzeme adı; aktif notun tarifinde varsa ve henüz tavada değilse ad + " ✓".
- Sol tık: malzeme ele (held `ingredient`). Rafta 4 sn sonra yeniden belirir (sonsuz stok). Elde bir şey varken: "Elin dolu — sağ tıkla geri koy". **Elde en fazla 1 eşya.**
- Sağ tık malzeme dolabına (kapak, raf veya malzeme; dolap açıkken): eldeki malzeme rafına döner (hemen görünür). Dolap kapalıysa: "Önce dolabı aç".
- Sağ tık yalnızca mutfak hedeflerinde bu anlamı taşır; diğer yerlerdeki sağ tık davranışı değişmez. Pointer Lock'ta `contextmenu` engellenir.

## 4. Raptiyeli tarif notu
- Tezgâh üstündeki duvarda, ocakla dolap arasında krem kâğıt (canvas doku, ~0.28×0.36 m), üstte pirinç raptiye (küçük kubbe).
- İçerik en eski aktif siparişten (önce `cooking`, yoksa en eski `ordered`):
  ```
  Masa 2 — Sıcak salep
  Kap: Tava
  ☐ Süt
  ☐ Salep
  ```
  Tavaya konan doğru malzeme ✔ olur. Sipariş yokken: "Sipariş yok".
- Tür `recipeNote`: imleç etiketi "Tarif notu"; sol tık → ekranda notu büyük gösteren kısa kart (HUD popup, 4 sn veya tekrar tıkla kapan).
- Not, malzeme konunca / sipariş değişince yeniden çizilir (her karede değil).

## 5. Pişirme kuralları
- Pişme: ocakta tava + tarifteki tüm malzemeler (sıra önemsiz) → pişme başlar.
- **Yanlış malzeme** tavaya konursa: tava hemen boşalır (konmuş doğru malzemeler de gider), uyarı "Yanlış malzeme! Tava boşaldı — baştan başla", geçersiz sesi, notun ✔'leri sıfırlanır. Sipariş `ordered` kalır.
- Aynı malzeme ikinci kez konmak istenirse: "Tavada zaten var" (boşaltma yok, el dolu kalır).
- Pişen yemek: ocağa sol tık → tabak (held `dish`), **tava ocakta boş kalır** (bir sonraki siparişte yeniden kullanılır).
- Yanma/yangın: tava ocakta kalır ve boşalır.

## 6. Tarifler (hepsi tava; kap adları malzemelerden çıkar)
| id | Yemek | Malzemeler | sn |
|---|---|---|---|
| clouds | Bulut pamuk şekeri | şeker, bulut özü | 25 |
| desert | Hurmalı pilav | pirinç, hurma, su | 40 |
| neon | Neon erişte | erişte, su, sebze | 35 |
| ocean | Balık tava | balık, zeytinyağı | 40 |
| cosmic | Yıldız tozlu krep | hamur, krema, yıldız tozu | 45 |
| forest | Mantar sote | mantar, zeytinyağı | 30 |
| ice | Sıcak salep | süt, salep | 35 |
| library | Mürekkepli makarna | makarna, mürekkep | 40 |
| volcano | Közde ekmek | hamur | 30 |
| garden | Çiçekli omlet | yumurta, çiçek | 30 |
| time | Zaman keki | hamur, şeker, kum saati tozu | 45 |
| origami | Kâğıt dürüm | lavaş, sebze | 30 |
| generic | Sebze sote | sebze, zeytinyağı | 35 |

## 7. Kayıt
Ocak/tava/held durumu kaydedilmez (v1 gibi); koşu yeniden başlarken tava dolaba döner.
