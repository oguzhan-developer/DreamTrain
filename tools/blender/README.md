# Blender model hattı

Modeller Python betiğiyle Blender'da (5.3, arka planda) üretilir ve GLB olarak oyuna girer.

```
npm run model -- fener            # tools/blender/models/fener.py
npm run model -- --all            # hepsi
npm run model -- fener --no-preview
```

- Çıktı: `public/models/<ad>.glb` ve önizleme `tools/blender/previews/<ad>.png`
- Önizlemeyi ekran kartı çizer (EEVEE). `MODEL_PREVIEW=cycles` işlemciyle, daha doğru ışıkla çizer (yavaş; Cycles Intel UHD'yi desteklemez).
- Köşe rengini döngü içinde tek tek yazma: `_corner_data` ile oku, `_write_colors` ile topluca yaz (yoksa dakikalar sürer).
- Yardımcılar `dtmodel.py`: `mat`, `box`, `cyl`, `sphere`, `torus`, `lathe` (profil döndürme),
  `array_around`, `join`, `finish`. Birim metre, Z yukarı.
- Varsayılan kalite: 48 kenarlı silindirler, 3 segmentli pah, 35°'ye göre yumuşak gölgeleme.
- Oyunda: manifest'teki tüm modeller açılışta `preloadModels()` ile yüklenir. Kullanım (eşzamanlı):
  `import { bakeModel, hasModel } from '../core/AssetManager.js'` →
  `const o = bakeModel('koltuk', [matris1, matris2, ...])` — kopyalar materyal başına tek mesh'te birleşir;
  LOD'u olan model `THREE.LOD` döner (mesafe: `LOD_DISTANCES`, kalite ayarının `lodScale`'i ile çarpılır).
  `hasModel(ad)` false ise prosedürel yedeği kullanın.
- Blender başka yerdeyse `BLENDER_PATH` ortam değişkenini verin.

## Bütçe, LOD, sıkıştırma, manifest

- **Üçgen bütçesi:** `finish(budget=5000)` — LOD0 üçgeni bütçeyi aşarsa `[model] UYARI: <ad> bütçeyi aşıyor (<tris> > <budget>)`
  yazılır; `build.mjs` sonda sarı özet uyarı verir (çıkış kodu yine 0). Bütçeler: koltuk 5000, tavan_lambasi 3500,
  bagaj_rafi 4500, pencere_masasi 3200, fener 10000.
- **Otomatik LOD:** `finish(lods=True)` (varsayılan) LOD0'a ek olarak `<ad>.lod1.glb` (~%45 üçgen) ve `<ad>.lod2.glb`
  (~%15) üretir (nesne başına Decimate/COLLAPSE). 40 üçgenden küçük nesneler decimate edilmez; LOD2'de bbox köşegeni
  modelin %3'ünden küçük parçalar (vida, düğme) silinir. Küçük nesnesi çok olan modellerde (koltuk) oran hedefin üstünde
  kalabilir. Materyal adları, orijin, ölçü ve yön LOD'larda aynıdır. Önizleme yalnızca LOD0'dan çizilir.
  Kapatmak için `finish(lods=False)`.
- **Sıkıştırma:** `build.mjs` her GLB'yi `gltfpack -c -noq -km -kn` ile meshopt sıkıştırır (`-noq`: vertex konumları
  nicemlenmez; `-km`: materyal adları korunur). Materyal adları öncesi/sonrası karşılaştırılır, değişirse sıkıştırma atlanır.
  gltfpack kurulu değilse ya da başarısız olursa uyarı verilir, ham GLB kalır. (Windows'ta gltfpack çıkışta bazen libuv
  assertion'ı verir; dosya tam yazıldıysa kabul edilir.) Oyunda `MeshoptDecoder` gerekir.
- **Manifest:** her çalışmadan sonra `public/models/manifest.json` yeniden üretilir:
  `{ "<ad>": { "lods": 0-2, "tris": [lod0, lod1, lod2] } }`. Tek model derlenince diğerlerinin tris değeri korunur.

## Kabin / kazan / ortak donanım modelleri

`models/<ad>.py` dosyaları ince sarmalayıcıdır; asıl kod paylaşılan modüllerdedir (models/ dışında):
`kabin_yardim.py` (three koordinatlı yardımcılar: `begin`, `box_`, `surface`, `blob`, `xz_extrude3`, `flame_pts` …),
`kabin_kontrol.py` (makas/gaz/durak kolları, göstergeler, sinyal panosu), `kazan_parcalar.py` (halı, kömür yığını, ateş kapağı/ışığı, su seviyesi),
`donanim_parcalar.py` (kürek, bidon, levye, bilet koçanı, söndürücü + stand, imdat ipi, maske kolisi, ilk yardım, stand modelleri).
Hareketli parçaların (kol sapı, ibre, ateş kapağı, durak kolu) orijini dönme eksenindedir; renk değiştiren yuvalar
(`topuz_renk`, `dugme_renk`, `lamba_renk`) kodda `tintSlot` / `slotMesh` ile kendi materyaline bağlanır.

## Peron dekoru modelleri (dekor_*)

`peron_dekor.py` (three koordinatlı; `models/dekor_<ad>.py` sarmalayıcıları): bank, vazo, çöp kovası, bagaj arabası, sefer tablosu, posta kutusu, pınar, tartı,
zemin plakası, kenar taşı, kuşak/kaide silmeleri, havalandırma, kolon süsü, asma sepet, lambri, oluk, iniş borusu, asma fener, ampul, cam bölme, sinyal direği/lens/hale,
bina (pencere ışığı, perde, vitray, gişe, saat, yuva) ve büfe (tente, gazete, kavanoz, semaver, tabela). Hepsi sağ peron (x>0) çerçevesindedir (raya bakan yüz -x);
sol peronda kodda Y'de π döndürülür. Uzun profil parçaları (kuşak, kaide, oluk, lambri, kenar taşı) z'de 1 m'dir ve kodda boyuna ölçeklenir.
Oyunda `PlatformDecor.js` → `modelParts('dekor_<ad>', renkler, {p, r, s})`; model yoksa parça atlanır.

## Zümrüt Orman biyomu (orman_*)

`orman_parcalar.py` (`models/orman_<ad>.py` sarmalayıcıları): dev sekoya (`agac`, LOD'lu), ladin, ray üstü ağaç kemeri,
kılıç eğreltisi, biyolüminesan mantar öbeği, devrik kütük, yosunlu kaya ve uzak uçurum. Hepsi tek palet (`PAL`);
yosun, yüzey normaline ve gürültüye göre ayrı materyal yuvasına boyanır. Orijin zeminde, dipler 0'ın altına iner.
Oyunda `src/biomes/forest/index.js` → `modelGeo(ad, {lod, mul})`: yuvalar `COL` renkleriyle tek geometriye birleşir ve
InstancedMesh ile çoğaltılır (sekoya: yakın LOD0, orta LOD1, uzak LOD2). Kemer koridorda (|x| < 8,5) y ≥ 9'da kalır.

## Çöl Mirajı biyomu (col_*)

`col_ortak.py` (ortak palet `PAL`, `M`), `col_yapi.py` (kırık papirüs sütunu, dikilitaş, yarı gömülü tapınak, ray üstü anıtsal kapı,
gömülü firavun başı) ve `col_doga.py` (birim hilal kumul, kızıl kumtaşı kaya, hurmalı vaha; uzak: piramitler, antik şehir, kum sırtları);
`models/col_<ad>.py` sarmalayıcıları. Ön yüz Blender -Y (oyunda +Z). Kapı: koridorda (|x| < 8,5) z < 10 boş, lento alt yüzü ≥ 10,9.
`col_kumul` birim modeldir (x, y ∈ [-0,5; 0,5], z 0→1); oyunda örnek başına ölçeklenir.
Oyunda `src/biomes/desert/index.js` → `modelGeo` (ortak `src/biomes/modelGeo.js`): yuvalar `COL` renkleriyle tek geometriye birleşir;
`isik` / `alev` yuvaları 1'in üstüne çarpılıp kendiliğinden ışır. Nesneler `groundHeight` (Ground.js) ile dalgalı kum zeminine oturur.

## Kristal Buzul biyomu (buz_*)

`buz_ortak.py` (ortak palet `PAL`, `M`), `buz_yapi.py` (buzdağı — LOD'lu, serak kuleleri, ray üstü doğal buz kemeri, donmuş şelaleli
kayalık) ve `buz_doga.py` (ışıyan kristal öbeği, kar yığını, kar yüklü ladin; uzak: dağ sırası, donmuş kale); `models/buz_<ad>.py`
sarmalayıcıları. Ön yüz Blender -Y (oyunda +Z). Kemer: |x| < 9 içinde z < 10,5 boş (betik denetler).
`buz_kale` / `buz_zirve` önizlemesi için `BUZ_GROUND=1 BUZ_SCALE=0.05 npm run model -- buz_kale`, ardından tam ölçü için
`npm run model -- buz_kale --no-preview`. Önizleme uzaklığı modül değişkeni `dtmodel.PREVIEW_DIST` ile değişir.
Oyunda `src/biomes/ice/index.js` → `modelGeo` + `groundHeight`; zemin deseni `G.GLACIER` (Ground.js, k == 14).

## Dev Bahçe biyomu (bahce_*)

`bahce_ortak.py` (ortak palet `PAL`, yüzey üreticisi `B`: köşeyle birlikte rengi de yazar), `bahce_bitki.py` (papatya, lale, gelincik,
karahindiba, çançiçeği, çim, yonca, mantar; `_uzak` betikleri aynı bitkiyi az bölmeyle kurar) ve `bahce_esya.py` (ray üstü çiçekli dal
kemeri, devrik saksı, sulama kabı, kürek, çakıl, salyangoz, kelebek, arı; uzak: çit, kır evi, çiçek tarlası). Ölçek: 1 cm ≈ 2 m.
Kemer: |x| < 8,8 içinde z < 9,9 boş (betik denetler). Köşe rengi yalnız koyultur; paletteki renk o yüzeyin en açık hâlidir.
Oyunda `src/biomes/garden/index.js`: `gardenMat` karşıdan gelen güneşi yapraktan geçirir, `cig` yuvasını su damlası gibi gölgeler;
kelebeğin kanat çırpışı |x| ile gölgelendiricidedir. Zemin deseni `G.GARDEN` (Ground.js, k == 21).

## Zaman Vadisi biyomu (zaman_*)

`zaman_ortak.py` (palet `PAL`, yuva adıyla çalışan `Mesh`: taş örgü `masonry`, dişli `gear`, özel normalli yaprak `leaf`; hızlı `tint`/`bake`),
`zaman_agac.py` (akçaağaç a/b, huş, çalı; `_orta` ve `_uzak` sürümler aynı iskeletten daha az ve iri yaprakla üretilir, decimate kullanılmaz),
`zaman_yapi.py` (ray üstü dişli köprü, saat kulesi, su değirmeni, çark harabesi, gömülü cep saati, güneş saati meydanı) ve
`zaman_doga.py` (duvar, yaprak yığını, kaya, ot, yaprak, kaz; uzak: ormanlı tepe, dev saat kadranı). Ön yüz Blender -Y (oyunda +Z).
Dönen parçalar (`zaman_cark*`, `zaman_akrep`, `zaman_yelkovan`, `zaman_degirmen_cark`) ayrı modeldir; yerleri `src/biomes/time/index.js`
`MACHINES` tablosundadır, gövdeyle tek geometride birleşip gölgelendiricide döner. Köprü: |x| < 8,5 içinde z < 10,4 boş (betik denetler).
Zemin deseni `G.VALLEY` (Ground.js, k == 22).

## Neon Şehir biyomu (neon_*)

`neon_ortak.py` (palet `PAL`, ağ toplayıcı `Kit`, cephe parçaları: pencere, balkon, klima, tente, vitrin, yazısız tabela, çatı), `neon_bina.py`
(cadde sırası: apartman, tuğla han, çarşı kulesi, ofis, mağaza, lokanta; arka sıra: blok, cam kule, konut kulesi), `neon_sokak.py` (lamba, telli direk,
araba, kamyonet, ağaç, köşe seti, bordür, ray çiti, yaya; rayın üstünden: yaya köprüsü, viyadük + metro), `neon_uzak.py` (ufuk).
Ön yüz Blender -Y ve y = 0 düzleminde, gövde +Y; kaldırım z = 0. Üst geçitlerin altı koridorda ≥ 10 m.
- Pencere yuvaları `p_ev`, `p_ofis`, `p_dukkan`, `p_ekran` renk değil **(kimlik, u, v)** taşır (`Kit.pane`); odanın içini, perdeyi, rafları ve ışığın
  açık olup olmadığını oyunda `cityMaterial` (src/biomes/neon/index.js) örnek başına hesaplar. Bu yuvalara `tint` / gölge uygulanmaz, LOD üretilmez.
- Gölge `neon_ortak.bake` ile pişer: köşesi başka parçanın içinde kalan geniş duvarlar kararmaz.
- Sokak lambaları sabit ızgaradadır (|x| = 15,5; 30 m'de bir, 15 m kaydırılmış): duvar ışığı (`streetLight`), zemindeki ışık havuzu ve yansıma
  (Ground.js desen 16, `G.STREET`) aynı ızgarayı kullanır. Izgara değişirse üçü birlikte değişmeli.
- Caddenin planı (parseller, üst geçit) chunk başına bir kez `plan(c)` ile kurulur; bütün türler onu okur.

## Biyomu oyunda görmek ve ölçmek

```
npm run biyom -- forest                 # ölçüm + standart kareler (.biyom/ klasörüne)
npm run biyom -- forest --no-bench --shot d=140,y=5,yaw=25
npm run biyom -- forest ice --no-shots  # yalnız ölçüm
```

Görünmeyen Chrome açar, tren ve durağı gizleyip biyomu dışarıdan çizer. Oyun içinden: `__RT.shot(id, {...})`, `__RT.bench(id)`.
