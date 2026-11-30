# Yolcu Hikâyeleri, Diyalog Ağacı ve Yüz İfadeleri + Tempo Yavaşlatma

## A. Tempo yavaşlatma
Oyun ~%35 daha sakin akmalı.
- **Görev temposu** (`TASK_PACE`, InteriorGame.js): `gapStart 40→60`, `gapEnd 30→45`, `rampSec 600→900`, `maxEnd 2` aynı. Kaçak yolcu ve tren içi olay (yangın, kırık cam, lamba, hayalet…) başlatıcılarının aralıkları da ×1.4.
- **Makas**: makas bölgeleri/desen beat'leri arası mesafe ×1.35 (PatternGenerator / DifficultyDirector / difficultyConfig'de ilgili aralık). Makas duyurusu (~32 sn) değişmez; desen adalet testleri geçmeli.
- **Dream Director** olay olasılığı ×0.75.
- Hız aralığı (9–16 m/s) değişmez. Değerler tek yerde, yorumlu sabitlerle.

## B. Yolcu hikâyeleri
Her karakter görünümü (`PassengerManager.js` GENERIC_LOOKS ve her biyomun kendi yolcu görünümleri; `look.id` ile) kendi **hikâye kartına** sahip olur. Yeni saf veri modülü: `src/interior/stories/` (görünüm başına bir kayıt; büyükse birkaç dosyaya bölünür). Hikâye yoksa genel yedek hikâye havuzu kullanılır, ama **her mevcut görünüm için özel hikâye yazılmalı**.

Hikâye kaydı:
```js
{
  id: 'knitting-granny',            // look.id ile eşleşir
  name: 'Örgücü Nine',              // görünüm adı (yoksa look.name)
  bio: 'Torununa kazak örüyor; 40 yıl tren garında makasçıydı.', // kısa, HUD'da değil, yazar notu
  mood: 'happy',                    // başlangıç ifadesi
  nodes: { start: {...}, ... }      // diyalog ağacı
}
```

Her hikâyede: **en az 3 konuşma katmanı**, **en az 2 farklı son**, karakterin **geçmişi** (meslek, kayıp, umut, sır, nereye neden gittiği), **trende yaşadığı bir an** (biyoma/olaya yorum), ve oyuncu seçimine göre değişen **somut sonuç**. Ton: sıcak, hafif masalsı, Türkçe; replikler kısa (≤ 140 karakter), karakterin konuşma tarzı tutarlı (denizci argo, bilgin süslü, çocuk basit…).

Örnek (Yaşlı Denizci):
- start (😐 nötr): "Bu raylar bana dalgaları hatırlatıyor, evlat." → [Denizi özlüyor musun?] [Hangi gemideydin?] [Kolay gelsin, kaptanınız burada.]
- "Özlüyor musun" → (😢 üzgün) "Kırk yıl. Son seferde tayfamdan birini kaybettim, adı Rıza'ydı." → [Başın sağ olsun] → (🙂) teşekkür, *memnuniyet +0.2*, sır açılır / [Eski hikâyeler bunlar] → (😠) "Sen ne bilirsin!" *memnuniyet −0.15*, karakter bir süre konuşmaz (90 sn).
- Okyanus biyomunda özel dal: "Bak! Rıza'nın feneri!" (😲 şaşkın) → oyuncu pencereyi açarsa *+2 prizma bahşiş*, deftere not.

## C. Diyalog mekanizması
- Yolcuya E (etkileşim) → **istek/görev yoksa veya görev konuşması bittikten sonra** hikâye diyaloğu açılır. Görevli yolcuda ilk satır görev isteği olmaya devam eder; görev seçenekleri ile birlikte "Sohbet et" seçeneği de çıkar.
- Diyalog kartı mevcut `openDialog` kartını kullanır ama **2–4 seçenek** destekler: **fare imleciyle tıklanır** (satıcı tezgâhındaki gibi Pointer Lock bırakılır, oyun duraklamaz), ayrıca 1–4 rakam tuşları; Q / uzaklaşma (≥2.5 m) kapatır. Seçenek etiketleri oyuncunun söylediği cümlelerdir.
- Düğüm yapısı:
  ```js
  start: { say: '…', face: 'sad', options: [ { text: '…', to: 'n2', effect: { happy: +0.2, prisms: 1, note: '…', flag: 'xyz', cooldown: 90 } } ], end?: true }
  ```
  `effect`: memnuniyet değişimi, prizma/bahşiş, puan, deftere not, kalıcı bayrak (`npc.flags`, aynı koşuda), sonraki sohbetlerin `start` yerine başka düğümden başlaması (`resume`), konuşmayı belirli süre reddetme (`cooldown`), basit koşullar (`if: { biome: 'ocean' }`, `if: { flag }`, `if: { happyMin }`, `if: { held: 'tea' }`).
- Aynı karakterle ikinci konuşma: bayraklara göre devam eder (hikâye ilerler); tüm dallar bitince kısa "selamlaşma" replikleri havuzu.
- Mevcut akışlar bozulmaz: görev kabul/ret, çay/battaniye ikramı, uyandırma, bilet, yemek siparişi, hayaletler, satıcı.
- Kayıt: `npc.flags`/ilerleme `packState`'e eklenir (resume'de korunur).

## D. Yüz ifadeleri
- Figürlere (buildNpcFigure) basit yüz eklenir/genişletilir: iki göz, iki kaş, ağız (düşük poligon, vertex-color ya da küçük mesh'ler).
- İfadeler: `neutral`, `happy`, `sad`, `angry`, `surprised`, `scared`, `sleepy`. Kaş açısı/yüksekliği, ağız şekli (gülümseme, aşağı kıvrık, açık "O", düz çizgi), göz ölçeği ile.
- `figure.userData.setFace(name, secs?)`; ~0.2 sn yumuşak geçiş; süre bitince `neutral`'a döner. Göz kırpma (3–6 sn'de bir).
- Diyalog düğümündeki `face` ifadeyi tetikler; ayrıca mevcut olaylar: kızgın (😠 baloncuk) → angry, çay/yemek tam kıvam → happy, uyandırma → angry/sleepy, yangın/çarpışma → scared/surprised, görev zaman aşımı → sad/angry.
- Diyalog kartındaki portre rozetine de ifade emojisi yansır.
- Performans: yüz parçaları figür başına ≤ 6 mesh ya da tek birleşik mesh + morph yerine basit transform; uzaktaki (>8 m) yüzler güncellenmez.

## E. Test ve kabul
- Saf diyalog motoru (`src/interior/DialogueEngine.js`, Three.js'siz): düğüm geçişi, koşullar, efektler, resume, cooldown — birim testleri.
- Hikâye verisi doğrulama testi: her görünümün hikâyesi var, her `to` geçerli düğüm, her hikâyede ≥2 son ve ≥3 katman, her replik ≤140 karakter, `face` geçerli.
- `npx vitest run` + `npm run build` geçmeli.
