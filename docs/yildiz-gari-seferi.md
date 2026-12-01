# Yıldız Garı Seferi — Tasarım Belgesi

> Rüya Treni'ne ana amaç (zafer), rota stratejisi, kalıcı sefer ekonomisi, sinerjiler, perde sonu doruk noktaları ve meta-ilerleme ekler.
> Kural: tüm oyun kuralları Three.js'ten bağımsız saf modüllerde, Vitest ile test edilir; oyun motoru yalnızca bu modüllerin döndürdüğü
> çarpanları ve efekt listelerini uygular. Metin felsefesi: kısa etiket + ikon + dünya içi (diegetic) göstergeler; öğretici paragraf yok.

## 1. Sefer modeli (`src/gameplay/ExpeditionSystem.js`)

```
Expedition {
  mode: 'campaign' | 'endless'
  act: 0 | 1 | 2                 // Uyanış Hattı, Yankı Hattı, Kozmik Hat
  state: TRAVELING | TRIAL_APPROACHING | TRIAL_ACTIVE | ACT_COMPLETE | VICTORY
  actStartD, actDist             // perde başlangıç mesafesi, perde içinde kat edilen
  seals: { gonul, kesif, ustalik } // bu perdede kazanılan mühür sayıları (toplam = sealCount)
  bonusSeals                     // Kâbus Hattı'ndan gelen bonus ilerleme
  trialRetryAt                   // başarısız sınavdan sonra yeniden deneme mesafesi
  history: [{ act, route, trialPassed, seals }]
  stats: { startTime, routes: [], relics: [] }
}
```

| Perde | Ad | Mesafe eşiği | Sınav |
|---|---|---|---|
| I | Uyanış Hattı | 4200 m | `nightmare_fog` (60 sn) |
| II | Yankı Hattı | 4800 m | `storm_leviathan` (70 sn) |
| III | Kozmik Hat | 5400 m | `cosmic_finale` (75 sn) |

**Mühürler:** `sealsRequired = 3`. Kategori ayrımı yok: perdede **herhangi 3 mühür** yeter (aynı kategoriden üç de olur); HUD'da kategori renkleri gösterilir (gönül = gül, keşif = turkuaz, ustalık = altın).

- `gonul`: Mühür Yolcusunun hikâyesini tamamlamak ya da onun isteğini tam memnuniyetle bitirmek.
- `kesif`: dev canlı fotoğrafı ya da teleskopla gizli portal.
- `ustalik`: hasarsız durak arası geçiş, ardışık 3 mükemmel makas ya da perdede 2 tam kıvam servis (sayaçlar modülün içinde tutulur).

**Durum makinesi**

```
TRAVELING --(sealCount ≥ 3  ||  actDist ≥ eşik)--> TRIAL_APPROACHING (400 m yaklaşma)
TRIAL_APPROACHING --(400 m)--> TRIAL_ACTIVE (TrialSystem çalışır)
TRIAL_ACTIVE --(başarılı)--> ACT_COMPLETE --(ödül alındı / 3 sn)--> sonraki perde TRAVELING
TRIAL_ACTIVE --(başarısız)--> TRAVELING (aynı perde, 1200 m sonra yeniden yaklaşma)
3. perde ACT_COMPLETE --> VICTORY (Yıldızlar Garı'na yanaşma)
VICTORY --(Sonsuz Gece)--> mode = 'endless', act sabit 2, sınavlar 6000 m'de bir döngüde
```

Durak devam kaydında `expedition.serialize()` saklanır; eski kayıtlarda alan yoksa varsayılan sefer başlar.

## 2. Kader Kavşağı (`src/gameplay/RouteChoiceSystem.js`)

Her **durakta** (tren dururken) bir kavşak açılır; kabindeki **SOL / DÜZ / SAĞ** kolları o sırada rota seçer (durakta makas olmadığı için çakışma yoktur). Renkler kol topuzlarıyla aynı aile: **Mavi = Huzur (SOL)**, **Altın = Keşif (DÜZ)**, **Kızıl = Kâbus (SAĞ)** — eşleme sabittir (tutarlılık). Seçim yapılmazsa **Keşif**. Seçilen rota sıradaki durağa kadar geçerlidir. Debug `triggerFork()` yolda da 25 sn'lik bir seçim penceresi açar (aktif makas yoksa kollar rotaya gider).

| Çarpan | Huzur (`calm`) | Keşif (`discovery`) | Kâbus (`nightmare`) |
|---|---|---|---|
| Engel yoğunluğu | 0.65 | 1.00 | 1.45 |
| Zincir/titrek makas ağırlığı | 0.7 | 1.0 | 1.45 |
| Hız | 0.90 | 1.00 | 1.15 |
| Yangın / sıkışan kapı riski | 0.5 | 1.0 | 1.5 |
| Hikâye / yemek ağırlığı | 1.4 | 1.0 | 1.0 |
| Prizma | 0.90 | 1.35 | 2.00 |
| Dev karşılaşma / gizli portal | 1.0 | 1.8 | 1.2 |
| Durak bonusu | +1 kalp onarımı (Nuri'de Tamir 15 ◆) | Atölyede +1 seçenek (4) | Altın Yadigâr + 1 bonus mühür |

Deterministik: kavşak kimliği ve Kâbus ödülü `Random(seed ^ forkNo)` ile üretilir.

## 3. Nuri Atölyesi — Tren Yükseltmeleri (`TRAIN_UPGRADES`)

Sefer boyunca kalıcı; her durakta atölyede 3 rastgele (Keşif sonrası 4) stok. Bir kez alınır.

| id | Ad | ◆ | Etki |
|---|---|---|---|
| `belt_sling` | Kemer Askısı | 25 | 2 eşya taşıma, tepsi dökülmez |
| `pressure_valve` | Pirinç Basınç Valfi | 30 | Basınç düşüşü ×0.60, ocak en az 0.45 ısı |
| `steam_boots` | Buhar Çizmeleri | 20 | Koşu ×1.20, nefes yenilenmesi ×2, kapı algılama ×1.6 |
| `cabin_telegraph` | Kabin Telgrafı | 35 | Vagon sinyal panolarından makas (45 sn soğuma) |
| `copper_pan` | Bakır Ocak Tavası | 25 | Tam kıvam penceresi ×1.6, yanma eşiği ×2, yemek bahşişi ×1.5 |
| `super_extinguisher` | Süper Söndürücü | 20 | Söndürme ×2, durakta gaz %100 |
| `gold_gramophone` | Altın Gramofon İğnesi | 30 | Gramofon çalarken görev süreleri ×0.65 akar, mutluluk pasif artar |

Denge: ortalama durakta 25–45 ◆ kazanılır; ilk iki durakta 1 yükseltme, Keşif/Kâbus ile 2'ye çıkar.

## 4. Yadigârlar (`RELICS`) ve sinerji kancaları

Koleksiyon vagonunda pirinç kaidelerde sergilenir. Kazanım: Mühür Yolcusu (gönül mührüyle birlikte 3'ten 1 seçim), sınav başarısı (3'ten 1), Kâbus Hattı sonu (Altın Yadigâr = rastgele, sahip olunmayan).

Motor olayları `evaluateTrigger(event, payload, ctx)` ile değerlendirir ve efekt listesi döndürür:

| Olay | Yadigâr | Efekt |
|---|---|---|
| `switch:perfect` | `watchmaker_gear` | `ADD_PRESSURE 0.25` |
| `dish:served{grade:'perfect'}` | `chef_star_spice` | `INFINITE_STAMINA 20`, `ADD_COMBO 1` |
| `task:done{type:'sick'|'windowReq'|'window'}` | `warm_scarf` | `EXTEND_TASKS 15` |
| `task:done{type:'fire'|'window'}` | `firefighter_badge` | `ADD_PRISMS 10`, `COMBO_SHIELD 1` |
| `ticket:punched` | `ghost_puncher` | `SWITCH_EARLY 12` |
| `photo:encounter` | `whale_feather` | `ADD_LIFE 1` (tamsa `ADD_PRISMS 30`) |
| `stop:arrive` / `shop:firstBuy` / `stop:depart` | `teapot_charm` | `SHOP_DISCOUNT 0.4` (ilk alış), `DEPART_WINDOW 30` |
| `story:end{happy}` | `dream_jar` | `ADD_FOCUS 0.5`, `ADD_PRISMS 20` |
| `whistle` | `brass_whistle_reed` | `ADD_PATIENCE 12` (40 sn bekleme) |
| `route:complete{route:'nightmare'}` | `compass_prism` | `ADD_PRISMS 25`, `UPGRADE_COUPON 0.5` |

Soğuma süreleri modül içinde tutulur (`tick(dt)`), böylece `brass_whistle_reed` 40 sn kuralı da testlidir.

## 5. Rüya Sınavları (`src/gameplay/TrialSystem.js`)

Zaman çizelgesi saf: `update(dt, state)` o karede tetiklenecek olayları döndürür. Başarı koşulları `state` ile değerlendirilir.

**Sınav 1 — `nightmare_fog` (60 sn):** 0 sn `FOG_ON(mor)`, `DIM_LIGHTS`; 6 sn `SPAWN_GHOSTS 2`; 8/22/36 sn `SPAWN_SWITCH`; 60 sn `TRIAL_COMPLETE`. Hedef: can kaybetmeden bitir + ≥2 makası doğru geç.

**Sınav 2 — `storm_leviathan` (70 sn):** 0 sn `STORM_ON`, `PRESSURE_DRAIN 1.8`; 8 sn `BREAK_WINDOW`; 14 ve 42 sn `SPAWN_SWITCH(double)`; 30 sn `SPAWN_ENCOUNTER leviathan` (fotoğraf = bonus Altın Yadigâr); 70 sn `TRIAL_COMPLETE`. Hedef: hayatta kal + kazan basıncı hiç sıfırlanmasın.

**Sınav 3 — `cosmic_finale` (75 sn):** 0 sn `SPEED 17`, `RESONANCE_ON`; 8/22/38/52 sn `SPAWN_SWITCH(fast|flicker)`; 18 sn `TRIGGER_FIRE`; 34 sn `JAM_DOOR`; rezonans basınç ≥ %55 iken saniyede %2.2 dolar; %100 olunca `GATE_OPEN`; 75 sn `TRIAL_COMPLETE`. Hedef: rezonans %100.

Koreografi motor tarafı: sınav başlarken ilerideki içerik temizlenir, desen üretimi ve durak planı sınav boyunca durur; makaslar ~14 sn ileriye kurulur ve trenin şeridini kapatan tek engel satırıyla gelir (kaçınılabilir). Tren makas bölgesini hasarsız geçerse 'doğru geçiş' sayılır. Son makas bitişten en az 20 sn önce kurulur. Yangın/kapı mevcut görev akışına bağlanır. Sınav sırasında HUD'da yalnızca ince bir gerilim çubuğu ve sınav ikonu.

## 6. Lokomotif sınıfları (`src/gameplay/TrainClassConfig.js`)

```
{ id, name, unlock: { type: 'default'|'act'|'victory'|'relics', value }, lives, startUpgrades: [], startRelics: 'random1'|[],
  mods: { dishPrisms, boilerDrain, perfectSwitch, openCars: [] } }
```

| id | Ad | Açılım | Özellik |
|---|---|---|---|
| `classic` | Klasik Buharlı | açık | 3 kalp, dengeli |
| `banquet` | Ziyafet Ekspresi | 1. perde geçilince | `copper_pan` açık, yemek prizması ×1.75, kazan tüketimi ×1.15 |
| `express` | Sürat Postası | 1 sefer zaferi | `steam_boots` açık, mükemmel makas ×2, 2 kalp |
| `explorer` | Kâşif Kervanı | 5 farklı yadigâr (toplam) | gözlem + koleksiyon baştan, 1 rastgele başlangıç yadigârı |

Kalıcı kayıt: `save.data.meta = { classes: ['classic'], selectedClass, actsCleared, victories, relicsSeen: [] }` (geriye uyumlu varsayılan).

## 7. Diegetic göstergeler ve HUD

- Kabin: konsolda 3 pirinç **mühür yuvası** (kazanılınca altın yanar), kol sırasının üstünde 3 **rota lambası** (kavşak açıkken yanıp söner, seçilen sabit yanar).
- Koleksiyon vagonu: 10 pirinç kaide; yadigâr kazanıldıkça prosedürel obje belirir; bakınca ad + kısa etki etiketi.
- HUD: yolculuk şeridinde `I · ●●○` perde göstergesi; Rüya Odağı ince altın çubuk; 2 slotlu el göstergesi (yalnızca Kemer Askısı varken); kavşakta makas panelinde `Huzur / Keşif / Kâbus`; yadigâr seçim kartı (imleç modu).

## 8. Rüya Odağı (Boşluk)

Şarj 0–1: mükemmel makas +0.15, görev +0.1, mutlu hikâye sonu +0.2 (dream_jar ile +0.5). Doluyken Boşluk: 6 sn `worldTimeScale = 0.5` (oyuncu tam hız), aktif görev hedefleri altın parıltı.

## 9. Yıldızlar Garı ve zafer

3. sınav başarılı → sıradaki durak yerine **Yıldızlar Garı** (altın fenerler, yıldız tozu, kutlama). Tren otomatik yanaşır, yolcular mutlu ifade. Zafer ekranı: süre, hatlar, yadigârlar, açılan sınıf; **Sonsuz Gece'ye Devam Et** / **Yeni Sefer**.
