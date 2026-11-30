# Yemekli Vagon — Uygulama Planı

> **Güncelleme (v2):** Vagon sırası, ocak/tava, malzeme dolabı, tarif notu ve tarifler [yemekli-vagon-mutfak-v2.md](yemekli-vagon-mutfak-v2.md) ile değişti ve bu belgenin ilgili bölümlerinin (1. akışta 1-6. adımlardaki malzeme/dolap/ocak anlatımı, 2. tarif tablosu, TrainLayout sırası) yerine geçer: sıra Kabin → Kazan → Yolcu 1 → **Yemekli** → sonraki yolcu vagonları → Gözlem/Koleksiyon; tek kap **tava**; yanlış malzeme tavayı boşaltır; ısı/kıvam, yangın, servis, bahşiş ve 480 sn bekleme v1 ile aynıdır.

## 1. Oyuncunun gözünden akış

1. **Koşu başlar.** Tren sırası: Kabin → Kazan → **Yemekli** → (sonradan eklenen yolcu vagonları) → Gözlem/Koleksiyon. Yemekli vagon sakindir: üç boş masa, ocak sönük, pano "Sipariş yok".
2. **Yolcu acıkır.** `taskPace` sırası geldiğinde (PACED listesinde) bir yolcunun isteği `meal` olabilir. Yolcu diğer görevler gibi seslenir (`CALL_TIME` = 100 sn içinde yanına gidilmeli). Görev listesinde 🍲 "Siparişi hazırla — 3. vagon".
3. **Konuşma.** Diyalog: "Kaptan, yemekli vagonda bir şeyler var mı? Karnım zil çalıyor." Düğmeler: **Buyurun, masanız hazır** / **Şu an olmaz**. Reddedilirse memnuniyet hafif düşer (diğer reddedilen isteklerle aynı).
4. **Kabul.** Yolcu kalkar, `PassengerLife` yürüyüşüyle yemekli vagona gider, boş masaya oturur. Sipariş masada belirlenir ve panoya yazılır: "🍲 Masa 2 · Sıcak salep · 8:00". Başında 🍽️ baloncuğu belirir.
   - **Uzun bekleme (kullanıcı isteği):** kabulden sonra süre **480 sn**. 360. sn'de ⌛ baloncuğu ve "Kaptan, yemek ne âlemde?" sesi. Süre dolarsa: memnuniyet −0.25, 😠, "Bu kadar beklenmez!" ve koltuğuna döner, deftere not.
   - Bu süre boyunca yolcuyla konuşmak onu koltuğuna ışınlamaz; sadece siparişi tekrar söyler.
5. **Malzeme.** Oyuncu dolaba bakar → ipucu "Malzeme al: Cezve (1/3)". Her etkileşim tarifin sıradaki eksik malzemesini **ele** verir (tek el kuralı; elde başka eşya varsa "Önce elindekini bırak"). Ocağa bakıp E → malzeme ocağa konur, ocak üstünde küçük model belirir.
6. **Pişirme.** Tüm malzemeler konunca pişme başlar. Ocak ısısı kazan basıncından gelir:
   - basınç < %40 → ısı 0, ipucu "Ocak soğuk — kazanı besle!", pano satırı mavi.
   - ısı = (basınç − 0.4) / 0.6. Kıvam += dt × ısı / pişmeSüresi.
   - Ocak üstünde pişme çubuğu (sprite): gri → yeşil bölge (0.85–1.15) → sarı → kırmızı. Cızırtı sesi ısıyla yükselir; ocak parıltısı ısıyla artar.
   - Kıvam > 1.4 → duman; > 1.7 → yemekli vagonda **yangın görevi** başlar (mevcut fire sistemi), yemek kül olur.
7. **Servis.** Ocağa E → tabak tepsiyle ele gelir (kalite kaydedilir, ocak boşalır). Tepsiyi taşırken koşarken tren sarsılırsa (`fps.stagger` tetiklenince ve hız > yürüme+0.4) %40 dökülür: "Tepsi döküldü!", yeniden pişirilmeli (malzemeler tekrar alınır).
8. **Teslim.** Masadaki yolcuya E:
   - Tam kıvam: "Muhteşem! Ellerinize sağlık kaptan!" memnuniyet +0.3, bahşiş 3 × 1.5.
   - İdare eder: memnuniyet +0.15, bahşiş 3.
   - Çiğ/yanık: "Bu yenmez ki…" memnuniyet −0.15, bahşiş yok.
   - Biyom yemeğiyse bahşiş ×1.5 ek. Bahşiş prizma olarak (mevcut ekonomi) eklenir. Tabak sesi, deftere not. Yolcu yemeği bitirince (~20 sn) koltuğuna döner.
9. **Başarım.** "Rüya Aşçısı": 12 ana biyomun her birinin yemeği en az bir kez tam kıvam. İlerleme kayıtta `perfectDishes`.

## 2. Tarifler (KitchenSystem.RECIPES)

| Biyom | Yemek | Malzemeler | Süre (sn) |
|---|---|---|---|
| clouds | Bulut pamuk şekeri | kase, şeker | 25 |
| desert | Hurmalı pilav | tencere, pirinç, hurma | 40 |
| neon | Neon erişte | tencere, su, erişte | 35 |
| ocean | Balık çorbası | tencere, su, balık | 40 |
| cosmic | Yıldız tozlu tatlı | kase, krema, yıldız tozu | 45 |
| forest | Mantar sote | tava, mantar | 30 |
| ice | Sıcak salep | cezve, süt, salep | 35 |
| library | Mürekkepli makarna | tencere, makarna, mürekkep | 40 |
| volcano | Közde ekmek | tepsi, hamur | 30 |
| garden | Çiçekli omlet | tava, yumurta, çiçek | 30 |
| time | Zaman keki | kalıp, hamur, kum saati tozu | 45 |
| origami | Kâğıt dürüm | tava, lavaş, sebze | 30 |
| (genel) | Sebze çorbası | tencere, su, sebze | 35 |

Sipariş: %70 mevcut biyomun yemeği, %30 genel (mikro/gizli biyomlarda hep genel).

## 3. Sayısal değerler

`MEAL_WAIT 480`, `MEAL_WARN 360`, `MEAL_EAT 20`, `MAX_DINERS 3`, `HEAT_MIN_PRESSURE 0.4`, kıvam eşikleri `raw<0.85 ≤perfect≤1.15 <ok≤1.4 <burnt`, `FIRE_AT 1.7`, `SPILL_CHANCE 0.4`, `TIP_BASE 3`, `TIP_PERFECT 1.5`, `TIP_BIOME 1.5`.

## 4. Kod değişiklikleri

- **`src/interior/KitchenSystem.js` (yeni, saf):** `RECIPES`, `FALLBACK`, `heatFrom(pressure)`, `class Stove { add(ing), ready, update(dt, pressure) → {fire?}, take() → {recipeId, grade} }`, `grade(d)`, `tipFor(grade, isBiome)`, `pickRecipe(biomeId, rng)`.
- **`TrainLayout.js`:** `CAR_TYPES.dining {len:10, hw:1.6}`; başlangıç ve eski kayıt sırası; mevcut sıra testleri güncellenir.
- **`CarBuilder.js` → `buildDining`:** sağ duvarda 3 masa + 2'şer koltuk (engel kutuları), solda tezgâh/ocak/dolap, ön duvarda sipariş panosu (canvas doku). Masa koltukları `view.diningSeats`, sıradan yolcu koltuklarına karışmaz.
- **`PassengerLife.js`:** `dine` eylemi (`_walk` ile masaya, oturma, `endAct` ile dönüş); `wake()` yemekteyken ışınlamaz.
- **`InteriorGame.js`:** `TASK_INFO.meal`, `PACED`'e `meal`; istek/diyalog, dolap/ocak/masa etkileşimleri, tepsi taşıma ve dökülme, pano çizimi, bekleme süresi, `_carLabel` için 'Yemekli vagon', `packState` uyumu.
- **`HUD.js`:** harita adı 'Yemekli'. **`SoundEffects.js`:** `sizzle(level)`, `plateClink()`. **`SaveSystem`/`AchievementSystem`:** `perfectDishes`, "Rüya Aşçısı". **`DebugSystem`:** `__RT.forceTask(id)`.
- **Testler:** `tests/interior/kitchenSystem.test.js` (ısı, eşikler, yangın, bahşiş, tarif seçimi), yerleşim testleri (yemekli vagon sırası, koridor geçişi).
