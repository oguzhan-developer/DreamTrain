// Geliştirme ağacı (saf mantık; Three.js ve DOM yok). Tasarım: docs/gelistirme-agaci.md.
// Tab menüsünün "Geliştirmeler" sekmesi bu veriyi çizer. Her sekme (kategori) birden çok bağımsız daldan oluşur:
// solda çok çocuklu bir merkez, ortada ayrık ikinci bir küme, sağda küçük bir dal ve iki dalı birleştiren bir zirve dairesi.
// Kural: kökler (req boş) her zaman açılabilir; diğerleri için req'teki dairelerden BİRİ açılmış olmalı
// (all: true olan zirve dairelerinde HEPSİ). Bedel ◆ ile ödenir (yatırım: sefer defterine yazılmaz, bkz. Business.unlockNode).
// Kayıt: business.tree = [açılan daire kimlikleri]. Etkiler treeEffects() ile toplanır; boş ağaçta hepsi 0 (oyun dengesi değişmez).

/** Etki anahtarları: varsayılan 0. Yüzde (%) olanlar çarpan olarak 1 + v ile uygulanır; diğerleri doğrudan eklenir. */
export const FX_INFO = {
  coalDrain: { icon: '♨️', label: 'Kömür tüketimi', unit: '%' },
  idleDrain: { icon: '💤', label: 'Durakta beklerken kömür tüketimi', unit: '%' },
  shovel: { icon: '🪨', label: 'Kürek başına basınç', unit: '%' },
  water: { icon: '💧', label: 'Su tüketimi', unit: '%' },
  hoseFlow: { icon: '🚿', label: 'Su borusunun akışı', unit: '%' },
  hoseLen: { icon: '➰', label: 'Su borusunun uzunluğu', unit: 'm' },
  topSpeed: { icon: '🚄', label: 'Tam gaz hızı', unit: 'm/s' },
  fare: { icon: '🎫', label: 'Bilet ücreti', unit: '%' },
  lateRate: { icon: '⏱️', label: 'Geç inen yolcudan alınan ücret', unit: '%' },
  happyStart: { icon: '😊', label: 'Yolcunun biniş memnuniyeti', unit: '%' },
  care: { icon: '☕', label: 'İkram ve bakımın moral etkisi', unit: '%' },
  tip: { icon: '🪙', label: 'Memnun yolcunun bahşişi', unit: '◆' },
  repGain: { icon: '⭐', label: 'Kazanılan itibar', unit: '%' },
  repLoss: { icon: '🛡️', label: 'Kaybedilen itibar', unit: '%' },
  demand: { icon: '👥', label: 'Durakta bekleyen yolcu', unit: '%' },
  shop: { icon: '🏷️', label: "Nuri'nin tezgâh fiyatları", unit: '%' },
  priceStep: { icon: '📈', label: 'Tekrar alışta fiyat artışı', unit: '%' },
  coalSack: { icon: '⛏', label: 'Kömür çuvalı fiyatı', unit: '%' },
  sackExtra: { icon: '🎒', label: 'Çuvaldan çıkan kömür', unit: 'kürek' },
  buffetPack: { icon: '📦', label: 'Büfe paketi fiyatı', unit: '%' },
  buffetSale: { icon: '🥪', label: 'Büfe satış geliri', unit: '%' },
  foodSale: { icon: '🍲', label: 'Yemek satış geliri', unit: '%' },
  snack: { icon: '🍪', label: 'Yolcunun atıştırmalık isteme arası', unit: '%' },
  booth: { icon: '🏛️', label: 'Gişe ödemesi', unit: '%' },
  contract: { icon: '📮', label: 'Posta sözleşmesi ödülü', unit: '%' },
  cargo: { icon: '🚚', label: 'Posta ve yük vagonu geliri', unit: '%' },
  maint: { icon: '🔧', label: 'Bakım gideri', unit: '%' },
  repair: { icon: '🛠️', label: 'Onarım gideri', unit: '%' },
  workshop: { icon: '⚒️', label: 'Atölye yükseltme fiyatları', unit: '%' },
  wages: { icon: '💼', label: 'Personel maaşları', unit: '%' },
  stoker: { icon: '🔥', label: 'Ateşçinin iki kürek arası', unit: '%' },
  helpers: { icon: '⏩', label: 'Kondüktör ve garsonun iş arası', unit: '%' },
  invest: { icon: '🪑', label: 'Bekleme salonu fiyatı', unit: '%' },
  wagonPrice: { icon: '🚃', label: 'Vagon fiyatları', unit: '%' },
  walk: { icon: '👟', label: 'Yürüme hızı', unit: '%' },
  run: { icon: '🏃', label: 'Koşma hızı', unit: '%' },
  stamina: { icon: '🫁', label: 'Koşu dayanıklılığı', unit: '%' },
  teaServe: { icon: '🫖', label: "Nuri'nin bir çayıyla ikram edilen yolcu", unit: 'yolcu' },
  blanketServe: { icon: '🧺', label: "Nuri'nin bir battaniye alışıyla ısınan yolcu", unit: 'yolcu' },
  medkit: { icon: '💊', label: 'Yedek ilk yardım alışı', unit: 'adet' },
  roll: { icon: '🧾', label: 'Rulo başına bilet', unit: 'bilet' },
  gift: { icon: '🎁', label: 'Durak hediyesi olasılığı', unit: '%' },
};

export const FX_KEYS = Object.keys(FX_INFO);

/** Sekmeler: dallar (branch) kök dairelerin üstünde başlık olarak yazar */
export const TREE_CATS = [
  { id: 'loco', icon: '♨️', name: 'Lokomotif', branches: { fire: 'Ateşleme', water: 'Su ve depo', speed: 'Hız' } },
  { id: 'pax', icon: '🎫', name: 'Yolcular', branches: { ticket: 'Bilet', care: 'Misafirperverlik', demand: 'Talep' } },
  { id: 'trade', icon: '🛒', name: 'Ticaret', branches: { haggle: 'Pazarlık', buffet: 'Büfe', post: 'Gişe ve posta' } },
  { id: 'crew', icon: '🔧', name: 'İşletme', branches: { maint: 'Bakım', crew: 'Ekip', invest: 'Yatırım' } },
  { id: 'capt', icon: '🧭', name: 'Kaptan', branches: { body: 'Kondisyon', gear: 'Ekipman', luck: 'Şans' } },
];

/** Izgara: x 0–7 (sütun), y 0–4 (satır); arayüz yüzdeye çevirir */
const N = (id, cat, branch, icon, name, x, y, cost, fx, req = [], desc = '', all = false) => ({ id, cat, branch, icon, name, x, y, cost, fx, req, all, desc });

export const TREE_NODES = [
  // ------------------------------------------------------------------ ♨️ Lokomotif
  N('loco_fire1', 'loco', 'fire', '🔥', 'Verimli ateşleme', 0, 2, 30, { coalDrain: -0.04 }, [], 'Ateş kutusuna hava daha düzgün dağılır; aynı kömürle daha uzun yol gidersin.'),
  N('loco_fire2', 'loco', 'fire', '🧱', 'Ateş tuğlası', 1, 1, 120, { coalDrain: -0.05 }, ['loco_fire1'], 'Ocak duvarları ısıyı içeride tutar, kazan daha geç soğur.'),
  N('loco_fire3', 'loco', 'fire', '🌡️', 'Kızgın buhar', 2, 1, 380, { coalDrain: -0.06 }, ['loco_fire2'], 'Buhar ikinci kez ısıtılır; her kürekten daha çok güç çıkar.'),
  N('loco_idle', 'loco', 'fire', '💤', 'Kısık ateş', 1, 2, 140, { idleDrain: -0.35 }, ['loco_fire1'], 'Durakta beklerken ateş kısılır; peronda geçen süre kazanı daha az boşaltır.'),
  N('loco_shovel1', 'loco', 'fire', '🪨', 'Geniş kürek', 1, 3, 100, { shovel: 0.1 }, ['loco_fire1'], 'Daha büyük ağızlı kürek: her atışta kazan basıncı daha çok yükselir.'),
  N('loco_shovel2', 'loco', 'fire', '💪', 'Kömür ustası', 2, 3, 320, { shovel: 0.15 }, ['loco_shovel1'], 'Kömürü ateşin en sıcak yerine atmayı öğrenirsin.'),
  N('loco_water1', 'loco', 'water', '💧', 'Yoğuşturucu', 4, 2, 40, { water: -0.08 }, [], 'Çıkan buharın bir kısmı yeniden suya döner, depo daha geç boşalır.'),
  N('loco_water2', 'loco', 'water', '♻️', 'Buhar geri kazanımı', 5, 1, 240, { water: -0.12 }, ['loco_water1'], 'Kapalı devre boru hattı: kazan suyu çok daha uzun yeter.'),
  // loco_bunker kimliği eski kayıtlar için korunur: eskiden "Geniş kömürlük"tü (+10 kürek), ama bir durak arası ≈ 4 kürek yandığı ve Nuri her durakta olduğu için 40 kürek hiç dolmuyordu
  // loco_bunker / loco_bucket kimlikleri eski kayıtlar için korunur (eskiden pınar borusu kendiliğinden dolumu ve geniş bidon)
  N('loco_bunker', 'loco', 'water', '➰', 'Uzun boru', 5, 2, 160, { hoseLen: 6 }, ['loco_water1'], 'Su borusuna ek parça: musluktan daha uzağa uzanır, pınar kazan dairesinden uzakta kalsa da yetişir.'),
  N('loco_bucket', 'loco', 'water', '🚿', 'Geniş boru', 5, 3, 90, { hoseFlow: 0.4 }, ['loco_water1'], 'Daha geniş su borusu: vana açıkken depo daha hızlı dolar.'),
  N('loco_speed1', 'loco', 'speed', '🛢️', 'Yağlı yataklar', 7, 1, 60, { topSpeed: 0.4 }, [], 'Tekerlek yatakları kayar gibi döner; tam gazda tren biraz daha hızlı gider.'),
  N('loco_speed2', 'loco', 'speed', '⚙️', 'Hafif biyel', 7, 3, 300, { topSpeed: 0.6 }, ['loco_speed1'], 'Daha hafif biyel kolları: pistonlar daha hızlı döner, seferler kısalır.'),
  N('loco_master', 'loco', 'peak', '🚂', 'Buhar ustası', 3.5, 0, 1400, { coalDrain: -0.06, water: -0.06 }, ['loco_fire3', 'loco_water2'], 'Ateşleme ile su hattının ustalığı birleşir: kazan hem kömürü hem suyu daha az harcar.', true),

  // ------------------------------------------------------------------ 🎫 Yolcular
  N('pax_fare1', 'pax', 'ticket', '🎫', 'Bilet tarifesi', 0, 2, 35, { fare: 0.03 }, [], 'Tarife yeniden düzenlenir; kestiğin her bilet biraz daha değerli.'),
  N('pax_fare2', 'pax', 'ticket', '🎟️', 'Sınıf etiketi', 1, 1, 160, { fare: 0.04 }, ['pax_fare1'], 'Koltuklara sınıf etiketi asılır; yolcular rahatlığın bedelini öder.'),
  N('pax_fare3', 'pax', 'ticket', '💼', 'Kurumsal anlaşma', 2, 1, 520, { fare: 0.05 }, ['pax_fare2'], 'Şirketler çalışanlarını senin treninle gönderir.'),
  N('pax_late', 'pax', 'ticket', '⏱️', 'Gecikme uzlaşması', 1, 3, 140, { lateRate: 0.4 }, ['pax_fare1'], 'Durağı kaçırınca bir sonraki durakta inen yolcu ücretin daha büyük kısmını öder.'),
  N('pax_smile', 'pax', 'care', '😊', 'Güler yüz', 4, 2, 30, { happyStart: 0.05 }, [], 'Kapıda karşılanan yolcular trene daha keyifli biner.'),
  N('pax_care', 'pax', 'care', '☕', 'Sıcak ikram', 5, 1, 110, { care: 0.3 }, ['pax_smile'], 'Çay, battaniye ve atıştırmalık yolcunun moralini daha çok yükseltir.'),
  N('pax_rep1', 'pax', 'care', '⭐', 'İyi şöhret', 5, 2, 200, { repGain: 0.2 }, ['pax_smile'], 'Adın iyiye çıkar; kazandığın her itibar daha çok sayılır.'),
  N('pax_rep2', 'pax', 'care', '🛡️', 'Hoşgörü', 6, 2, 360, { repLoss: -0.25 }, ['pax_rep1'], 'Kaçan durak ya da kızgın yolcu itibarını daha az düşürür.'),
  N('pax_tip', 'pax', 'care', '🪙', 'Cömert yolcular', 5, 3, 260, { tip: 1 }, ['pax_smile'], 'Yardım ettiğin yolcular inerken daha cömert davranır.'),
  N('pax_ad1', 'pax', 'demand', '📣', 'Afiş kampanyası', 7, 0, 80, { demand: 0.08 }, [], 'Duvarlara Rüya Treni afişleri asılır; perona daha çok yolcu gelir.'),
  N('pax_ad2', 'pax', 'demand', '📰', 'Gazete ilanı', 7, 2, 420, { demand: 0.12 }, ['pax_ad1'], 'Sabah gazetelerinde tam sayfa ilan: duraklar kalabalıklaşır.'),
  N('pax_ad3', 'pax', 'demand', '📻', 'Radyo reklamı', 7, 4, 900, { demand: 0.1 }, ['pax_ad2'], 'Akşam radyosunda treninin şarkısı çalar.'),
  N('pax_star', 'pax', 'peak', '👑', 'Yılın treni', 3.5, 0, 1600, { fare: 0.05, repGain: 0.1 }, ['pax_fare3', 'pax_care'], 'Bilet düzeni ve misafirperverlik birleşir: hem bilet değerlenir hem ünün yayılır.', true),

  // ------------------------------------------------------------------ 🛒 Ticaret
  N('trade_haggle1', 'trade', 'haggle', '🤝', 'Pazarlık', 0, 2, 20, { shop: -0.03 }, [], "Nuri'yle pazarlık etmeyi öğrenirsin; tezgâhtaki her ürün ucuzlar."),
  N('trade_haggle2', 'trade', 'haggle', '🧮', 'Sadık müşteri', 1, 1, 90, { shop: -0.03 }, ['trade_haggle1'], 'Nuri seni tanır, sana özel fiyat yazar.'),
  N('trade_step', 'trade', 'haggle', '📉', 'Sabit fiyat', 2, 1, 200, { priceStep: -0.5 }, ['trade_haggle2'], 'Aynı ürünü aynı durakta tekrar alınca fiyat daha yavaş artar.'),
  N('trade_coal1', 'trade', 'haggle', '⛏', 'Kömür toptancısı', 1, 3, 110, { coalSack: -0.2 }, ['trade_haggle1'], 'Kömürü toptancıdan alırsın; çuval ucuzlar.'),
  N('trade_coal2', 'trade', 'haggle', '🎒', 'Dolu çuval', 2, 3, 260, { sackExtra: 2 }, ['trade_coal1'], 'Nuri çuvalı ağzına kadar doldurur.'),
  N('trade_buf1', 'trade', 'buffet', '📦', 'Toptan büfe', 4, 2, 60, { buffetPack: -0.15 }, [], 'Yemekli vagonun çay ve sandviç paketleri daha ucuza gelir.'),
  N('trade_buf2', 'trade', 'buffet', '🥪', 'Taze ürün', 5, 1, 180, { buffetSale: 0.1 }, ['trade_buf1'], 'Taze ürün daha iyi satar; büfeden her satış daha çok kazandırır.'),
  N('trade_snack', 'trade', 'buffet', '🍪', 'Vitrin dolabı', 5, 2, 150, { snack: -0.25 }, ['trade_buf1'], 'Büfe vitrini göz önünde; yolcular daha sık atıştırmalık ister.'),
  N('trade_chef', 'trade', 'buffet', '👨‍🍳', 'Şef tarifi', 5, 3, 300, { foodSale: 0.1 }, ['trade_buf1'], 'Mutfakta pişirdiğin yemekler daha yüksek fiyata satılır.'),
  N('trade_booth', 'trade', 'post', '🏛️', 'Gişe dostluğu', 7, 0, 70, { booth: 0.03 }, [], 'Gişe memurlarıyla aran iyi; koçanları teslim edince daha çok ödeme alırsın.'),
  N('trade_post', 'trade', 'post', '📮', 'Posta acentesi', 7, 2, 240, { contract: 0.15 }, ['trade_booth'], 'Posta sözleşmelerinin ödülü artar.'),
  N('trade_cargo', 'trade', 'post', '🚚', 'Navlun pazarlığı', 7, 4, 450, { cargo: 0.2 }, ['trade_post'], 'Posta ve yük vagonunun her varışta getirdiği gelir artar.'),
  N('trade_guild', 'trade', 'peak', '💰', 'Ticaret loncası', 3.5, 0, 1200, { shop: -0.04, buffetSale: 0.05 }, ['trade_step', 'trade_buf2'], 'Tezgâh ve büfe ustalığı birleşir: hem alırken hem satarken kazanırsın.', true),

  // ------------------------------------------------------------------ 🔧 İşletme
  N('crew_maint1', 'crew', 'maint', '🔧', 'Düzenli bakım', 0, 2, 40, { maint: -0.08 }, [], 'Küçük arızalar büyümeden giderilir; her varıştaki bakım gideri düşer.'),
  N('crew_maint2', 'crew', 'maint', '🔩', 'Yedek parça', 1, 1, 180, { maint: -0.1 }, ['crew_maint1'], 'Parçalar stoktan gelir, bakım daha ucuza çıkar.'),
  N('crew_workshop', 'crew', 'maint', '⚒️', 'Usta atölyesi', 2, 1, 700, { workshop: -0.1 }, ['crew_maint2'], "Nuri'nin Atölye yükseltmeleri (konfor, mutfak, kazan verimi, silindir) ucuzlar."),
  N('crew_repair1', 'crew', 'maint', '🛠️', 'Onarım kiti', 1, 3, 150, { repair: -0.2 }, ['crew_maint1'], 'Çarpma ve yangından sonraki onarım daha ucuza çıkar.'),
  N('crew_repair2', 'crew', 'maint', '🧰', 'Sağlam gövde', 2, 3, 420, { repair: -0.25 }, ['crew_repair1'], 'Güçlendirilmiş gövde hasarda daha az onarım ister.'),
  N('crew_union', 'crew', 'crew', '📋', 'Sendika anlaşması', 4, 2, 90, { wages: -0.1 }, [], 'Personelle uzun vadeli anlaşma: her varışta ödenen maaş düşer.'),
  N('crew_team', 'crew', 'crew', '🤝', 'Ekip ruhu', 5, 1, 380, { wages: -0.15 }, ['crew_union'], 'Ekip seni sever; daha az maaşa da gönülden çalışır.'),
  N('crew_shift', 'crew', 'crew', '⏩', 'Vardiya düzeni', 5, 2, 260, { helpers: -0.25 }, ['crew_union'], 'Kondüktör ve garson vagonlarda daha sık tur atar; bilet ve atıştırmalık işleri hızlanır.'),
  N('crew_stoker', 'crew', 'crew', '🔥', 'Çevik ateşçi', 5, 3, 220, { stoker: -0.25 }, ['crew_union'], 'Ateşçin basınç düşünce daha sık kürek atar.'),
  N('crew_invest1', 'crew', 'invest', '🏗️', 'Müteahhit indirimi', 7, 1, 160, { invest: -0.1 }, [], 'Duraklara yaptırdığın bekleme salonları ucuzlar.'),
  N('crew_invest2', 'crew', 'invest', '🚃', 'Vagon kampanyası', 7, 3, 400, { wagonPrice: -0.05 }, ['crew_invest1'], "Nuri'nin deposundaki vagonlar ucuzlar."),
  N('crew_holding', 'crew', 'peak', '🏆', 'Demiryolu holdingi', 3.5, 0, 1500, { maint: -0.1, wages: -0.1 }, ['crew_workshop', 'crew_team'], 'Atölye ile ekip tek çatı altında: hem bakım hem maaş gideri düşer.', true),

  // ------------------------------------------------------------------ 🧭 Kaptan
  N('capt_walk1', 'capt', 'body', '👟', 'Hafif adım', 0, 2, 25, { walk: 0.06 }, [], 'Vagonlar arasında daha çabuk yürürsün.'),
  N('capt_run1', 'capt', 'body', '🏃', 'Koşucu', 1, 1, 100, { run: 0.08 }, ['capt_walk1'], 'Koşarken daha hızlısın; acil işe daha çabuk yetişirsin.'),
  N('capt_run2', 'capt', 'body', '🦵', 'Maratoncu', 2, 1, 300, { run: 0.08, walk: 0.04 }, ['capt_run1'], 'Uzun koridorlar artık kısa gelir.'),
  N('capt_walk2', 'capt', 'body', '🥾', 'Rahat ayakkabı', 1, 3, 120, { walk: 0.06 }, ['capt_walk1'], 'Yumuşak tabanlı ayakkabılar: yürüyüşün hızlanır.'),
  N('capt_stamina', 'capt', 'body', '🫁', 'Derin nefes', 2, 3, 220, { stamina: 0.3 }, ['capt_walk2'], 'Nefesin daha geç tükenir; daha uzun süre koşabilirsin.'),
  // capt_ext1 / capt_ext2 kimlikleri eski kayıtlar bozulmasın diye korunur (eskiden söndürücü daireleriydi; söndürücü hiç bitmediği için işe yaramıyordu)
  N('capt_ext1', 'capt', 'gear', '🫖', 'Termos', 4, 2, 35, { teaServe: 1 }, [], "Nuri'den aldığın çay termosa konur: bir yerine iki yolcuya ikram edersin."),
  N('capt_ext2', 'capt', 'gear', '🧺', 'Battaniye bohçası', 5, 1, 140, { blanketServe: 1 }, ['capt_ext1'], "Nuri'nin battaniyesi bohçayla gelir: bir alışta iki yolcuyu ısıtırsın."),
  N('capt_medkit', 'capt', 'gear', '💊', 'Çifte ecza', 5, 2, 120, { medkit: 1 }, ['capt_ext1'], "Nuri'den aldığın yedek ilk yardımla bir hasta daha iyileştirirsin."),
  N('capt_roll', 'capt', 'gear', '🧾', 'Kalın rulo', 5, 3, 90, { roll: 2 }, ['capt_ext1'], 'Yedek adisyon rulosuyla kabine dönmeden daha çok bilet kesersin.'),
  N('capt_luck1', 'capt', 'luck', '🍀', 'Şanslı durak', 7, 1, 80, { gift: 0.15 }, [], 'Duraklarda hediye sandığı bulma ihtimalin artar.'),
  N('capt_luck2', 'capt', 'luck', '🎁', 'Hediye avcısı', 7, 3, 300, { gift: 0.2 }, ['capt_luck1'], 'Görevliler hediye sandığını daha sık bırakır.'),
  N('capt_legend', 'capt', 'peak', '🧭', 'Efsane kaptan', 3.5, 0, 1000, { run: 0.06, medkit: 1 }, ['capt_run2', 'capt_ext2'], 'Kondisyon ve ekipman ustalığı birleşir: hasta yolcuya koşarak yetişir, yedek ilk yardımla bir hasta daha iyileştirirsin.', true),
];

export const TREE = Object.fromEntries(TREE_NODES.map((n) => [n.id, n]));

/** Bir sekmenin daireleri (veri sırasıyla) */
export const nodesOf = (cat) => TREE_NODES.filter((n) => n.cat === cat);

/** Kökler: önkoşulu olmayan daireler */
export const isRoot = (n) => !n.req.length;

/** Önkoşul karşılanıyor mu? (all: hepsi, değilse biri) */
export function reqMet(node, owned) {
  if (!node) return false;
  if (!node.req.length) return true;
  const has = (id) => owned.includes(id);
  return node.all ? node.req.every(has) : node.req.some(has);
}

/**
 * Açılabilir mi? reason: 'unknown' | 'owned' | 'locked' | 'balance'; cost: bedel (◆)
 * owned: açılmış kimlikler; balance: bakiye
 */
export function canUnlock(id, owned = [], balance = 0) {
  const n = TREE[id];
  if (!n) return { ok: false, reason: 'unknown' };
  if (owned.includes(id)) return { ok: false, reason: 'owned', cost: n.cost };
  if (!reqMet(n, owned)) return { ok: false, reason: 'locked', cost: n.cost };
  if (!(balance >= n.cost)) return { ok: false, reason: 'balance', cost: n.cost };
  return { ok: true, reason: null, cost: n.cost };
}

/** Arayüz durumu: 'owned' (açık) | 'open' (açılabilir) | 'poor' (sırası geldi, ◆ yetmiyor) | 'locked' (önce bağlı daire) */
export function nodeState(id, owned = [], balance = 0) {
  const r = canUnlock(id, owned, balance);
  if (r.ok) return 'open';
  return r.reason === 'owned' ? 'owned' : r.reason === 'balance' ? 'poor' : 'locked';
}

/** Kayıttaki listeyi güvenli biçime getirir: bilinmeyen/yinelenen kimlikler ve önkoşulu karşılanmayanlar atılır (veri sırasıyla) */
export function sanitizeTree(list) {
  if (!Array.isArray(list)) return [];
  const want = new Set(list.filter((x) => typeof x === 'string' && TREE[x]));
  const out = [];
  let grew = true;
  while (grew) {
    grew = false;
    for (const n of TREE_NODES) {
      if (!want.has(n.id) || out.includes(n.id) || !reqMet(n, out)) continue;
      out.push(n.id);
      grew = true;
    }
  }
  return TREE_NODES.map((n) => n.id).filter((id) => out.includes(id));
}

/** Boş etki nesnesi (bütün anahtarlar 0) */
export function emptyEffects() {
  const fx = {};
  for (const k of FX_KEYS) fx[k] = 0;
  return fx;
}

/** Açılmış dairelerin toplam etkisi; bütün anahtarlar her zaman vardır (boş ağaçta hepsi 0) */
export function treeEffects(owned = []) {
  const fx = emptyEffects();
  for (const id of owned) {
    const n = TREE[id];
    if (!n) continue;
    for (const [k, v] of Object.entries(n.fx)) if (k in fx) fx[k] = Math.round((fx[k] + v) * 10000) / 10000;
  }
  return fx;
}

/** Yüzde etkisinin çarpanı: 1 + v, alttan sınırlı (indirimler fiyatı/tüketimi sıfıra indiremez) */
export function fxMul(fx, key, min = 0.1) {
  const v = fx?.[key];
  return Math.max(min, 1 + (Number.isFinite(v) ? v : 0));
}

/** Toplanan değer (ek birimli etkiler: kürek, m/s, ◆, adet, bilet) */
export function fxAdd(fx, key) {
  const v = fx?.[key];
  return Number.isFinite(v) ? v : 0;
}

/** Etki metni: "−%4", "+0,4 m/s", "+10 kürek", "+1 ◆" */
export function fxText(key, v) {
  const info = FX_INFO[key];
  const sign = v < 0 ? '−' : '+';
  const num = (x) => String(Math.round(x * 100) / 100).replace('.', ',');
  if (!info || info.unit === '%') return `${sign}%${num(Math.abs(v) * 100)}`;
  return `${sign}${num(Math.abs(v))} ${info.unit}`;
}

/** Ağacın toplam bedeli (◆) */
export const treeTotalCost = () => TREE_NODES.reduce((s, n) => s + n.cost, 0);
