// Satıcı Nuri'nin tezgâh rehberi (saf mantık; DOM yok): seçilen kart için Nuri'nin söylediği açıklama (`say`)
// ve ayrıntı panelindeki emojili bilgi satırları (`info`: [emoji, metin]). Açıklama "ne işe yarar"ı anlatır,
// satırlar yalnız sayıları ve durumu (fiyat, gider, kilit) gösterir — aynı bilgi iki yerde yazılmaz.

const num = (x) => String(x).replace('.', ',');
const pct = (x) => `%${Math.round(x * 100)}`;
const CAR_NAME = { passenger: 'yolcu vagonu', dining: 'yemekli vagon', observation: 'gözlem vagonu', collection: 'koleksiyon vagonu', vip: 'VIP vagonu', post: 'posta vagonu', freight: 'yük vagonu' };

// ------------------------------------------------------------------------------------------------ tezgâh
const WORD = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz', 'on', 'on bir', 'on iki', 'on üç', 'on dört'];
const word = (n) => WORD[n] ?? String(n);
const cap = (s) => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
const ITEM_SAY = {
  coal: (c) => `Kazan kömürle döner kaptan! Bir çuval depoya ${word(c.sack)} kürek kömür koyar; küreği alıp kazana atarsın.`,
  medkit: (c) => `Cebinde dursun: hasta yolcu çıkınca çantaya koşmadan oracıkta iyileştirirsin. ${c.medkits > 1 ? `${cap(word(c.medkits))} hastaya yeter.` : 'Tek kullanımlık.'}`,
  tea: (c) => `Taze demlendi! Somurtan ya da kızgın bir yolcuya ikram et, keyfi yerine gelir.${c.teas > 1 ? ` Termosunla ${word(c.teas)} yolcuya yeter.` : ''}`,
  blanket: (c) => `Kalın yün battaniye. Üşüyen ya da hasta yolcuya ver, çabucak toparlanır, gönlü olur.${c.blankets > 1 ? ` Bohçanda ${word(c.blankets)} tane gelir.` : ''}`,
  ticketRoll: (c) => `Yedek adisyon rulosu. Kabindeki standa dönmeden ${word(c.roll)} bilet daha kesersin.`,
  lantern: 'Karanlık yerlerde ve lambalar sönünce vagonlar daha aydınlık olur. Yolculuk bitene dek yanar.',
  maskCrate: 'Okyanusun altında yolcular maske ister. Bu koli kazan dairesindeki kutuya altı maske koyar.',
};

/** sack / roll / medkits / teas / blankets: geliştirme ağacına göre çuvaldaki kürek, ruloda bilet, yedek ilk yardım, çay ve battaniyenin yettiği yolcu */
export function itemGuide(it, { freeCoal = false, sack = 10, roll = 4, medkits = 1, teas = 1, blankets = 1 } = {}) {
  const s = ITEM_SAY[it.id];
  return {
    say: (typeof s === 'function' ? s({ sack, roll, medkits, teas, blankets }) : s) || it.effect,
    info: [freeCoal ? ['🎁', 'Kesen boş ve kömürün yok: bu çuval bedava!'] : ['🪧', 'Fiyatı büfenin tabelasında yazar']],
  };
}

// ------------------------------------------------------------------------------------------------ hat
const ROUTE_SAY = {
  short: 'Kısa Hat: üç duraklık sakin bir tur. Yolda pek engel çıkmaz; yeni kaptanlara en güvenlisi.',
  long: 'Uzun Hat: dört durak, biraz daha kalabalık ve bilet biraz daha pahalı. Ama yolda engel daha sık çıkar.',
  scenic: 'Manzara Hattı: turistler manzara için bol para öder ama yolcu azdır. Pencereden seyre doyulmaz!',
  storm: 'Fırtına Geçidi: hem kalabalık hem kârlı, ama yol engelle dolu; hasar riski yüksek. Yürek ister!',
};

function routeLockText(chk, rep) {
  if (chk.reason === 'reputation') return `İtibarın en az ${chk.need} olmalı (şu an ${Math.floor(rep)})`;
  if (chk.reason === 'requires') return `Trende ${chk.need.n > 1 ? `${chk.need.n} ` : ''}${CAR_NAME[chk.need.type] || chk.need.type} olmalı`;
  return 'Şu an seçilemez';
}

export function routeGuide(r, { chk, cur, atStop, reputation = 0 }) {
  const info = [
    ['🚉', `${r.stops} durak sürer`],
    ['🎫', r.fare > 1 ? `Bilet geliri ×${num(r.fare)}` : 'Bilet geliri normal'],
    ['👥', r.demand > 1 ? 'Durakta daha çok yolcu bekler' : r.demand < 1 ? 'Durakta daha az yolcu bekler' : 'Yolcu sayısı normal'],
    ['⚠️', r.obstacle >= 3 ? 'Yolda çok sık engel ve hasar' : r.obstacle > 1 ? 'Yolda arada bir engel' : 'Yol sakin'],
  ];
  if (cur) info.unshift(['✔', 'Şu an bu hattasın']);
  else if (!chk.ok) info.push(['🔒', routeLockText(chk, reputation)]);
  else if (!atStop) info.push(['🚉', 'Hat yalnız durakta değiştirilir']);
  else info.push(['ℹ️', 'Seçersen bir sonraki duraktan itibaren geçerli']);
  return { say: ROUTE_SAY[r.id] || r.name, info };
}

// ------------------------------------------------------------------------------------------------ depo: vagonlar
const WAGON_SAY = {
  passenger: 'Yolcu vagonu: on altı koltuk daha, yani her durakta daha çok yolcu ve bilet parası.',
  dining: 'Yemekli vagon: üç masa. Yolculara yemek pişirir, büfeden çay ve sandviç satarsın.',
  observation: 'Gözlem vagonu: turistler bayılır, bilet gelirine fazladan para katar. Manzara Hattı da açılır.',
  collection: 'Koleksiyon vagonu: tren maketlerin, kupaların ve gramofonun burada sergilenir.',
  vip: 'VIP vagonu: sekiz lüks koltuk. Orada oturan yolcu kat kat fazla bilet parası öder.',
  post: 'Posta vagonu: daha çok posta sözleşmesi alırsın, ödüller artar, her durakta da posta geliri gelir.',
  freight: 'Yük vagonu: her durakta yük parası getirir. Ama ağırdır, kazan daha çok kömür yakar.',
};

function wagonEffect(w, B) {
  switch (w.type) {
    case 'passenger':
      return ['🪑', `${w.seats} koltuk (en fazla ${w.max} vagon)`];
    case 'dining':
      return ['🍽', `${w.tables} yemek masası`];
    case 'observation':
      return ['📷', `Bilet geliri +${pct(w.touristBonus)}`];
    case 'collection':
      return ['🏆', 'Maketler, kupalar, gramofon'];
    case 'vip':
      return ['👑', `${w.seats} koltuk, bilet ×${num(B.vip.fare)}`];
    case 'post':
      return ['📮', `+${w.slots} sözleşme, ödül ×${num(B.post.rewardMul)}, her durakta +${B.post.perArrival} ◆`];
    case 'freight':
      return ['📦', `Her durakta +${B.freight.perArrival} ◆, kömür tüketimi +${pct(w.drainExtra)}`];
    default:
      return null;
  }
}

function wagonLockText(w, chk, biz) {
  switch (chk.reason) {
    case 'max':
      return w.max > 1 ? `En fazla ${w.max} tane alınır, hepsi trende` : 'Bundan trende zaten var';
    case 'requires':
      return `Önce ${Object.entries(w.requires).map(([t, n]) => `${n > 1 ? `${n} ` : ''}${CAR_NAME[t] || t}`).join(', ')} lazım`;
    case 'reputation':
      return `İtibarın en az ${w.reputation} olmalı (şu an ${Math.floor(biz.reputation ?? 0)})`;
    case 'balance':
      return `Prizman yetmiyor (${Math.floor(biz.balance ?? 0)} / ${w.price} ◆)`;
    default:
      return 'Şu an alınamaz';
  }
}

export function wagonGuide(w, { chk, biz, B }) {
  const info = [['◆', `${w.price} prizma`], wagonEffect(w, B), ['🔧', `Her durakta ${num(w.upkeep)} ◆ bakım gideri`]].filter(Boolean);
  if (!chk.ok) info.push(['🔒', wagonLockText(w, chk, biz)]);
  return { say: WAGON_SAY[w.type] || w.name, info };
}

// ------------------------------------------------------------------------------------------------ depo: atölye
const UPGRADE_SAY = {
  comfort: 'Konfor: koltuk kılıfı, pirinç başlık, halı, masa lambası, kadife perde… Yolcular daha memnun biner ve bilete daha çok verir.',
  kitchen: 'Mutfak: daha iyi tencere tava; masalara örtü, şamdan, çiçek, lamba… Yemek ve büfe satışından daha çok kazanırsın.',
  boiler: 'Kazan verimi: aynı kömürle daha uzun gidersin; kazana daha seyrek kürek atarsın.',
  cylinder: 'Silindir: lokomotif tam gazda daha hızlı gider, seferler kısalır.',
};

export function upgradeGuide(u, { lvl, max, chk, U, biz }) {
  // etki dizileri birikimli (BusinessConfig.upgrades): şimdiki toplam → bir sonraki seviyedeki toplam
  const [icon, label, arr, show] = {
    comfort: ['🎫', 'Bilet geliri', U.comfort.fare, (v) => `+${pct(v)}`],
    kitchen: ['🍲', 'Yemek/büfe satışı', U.kitchen.food, (v) => `+${pct(v)}`],
    boiler: ['♨️', 'Kömür tüketimi', U.boiler.drain, (v) => `−${pct(v)}`],
    cylinder: ['💨', 'En yüksek hız', U.cylinder.topSpeed, (v) => `+${num(v)} m/sn`],
  }[u.id];
  const at = (l) => (l > 0 ? arr[l - 1] : 0);
  const fmt = (l) => (l > 0 ? show(at(l)) : u.id === 'cylinder' ? '0 m/sn' : '%0');
  const eff = [icon, `${label} ${fmt(lvl)}${lvl < max ? ` → ${fmt(lvl + 1)}` : ''}`];
  const info = [['📶', `Seviye ${lvl} / ${max}`], eff];
  if (chk.price != null) info.push(['◆', `Sonraki seviye ${chk.price} prizma${u.perCar ? ' (yolcu vagonu sayısıyla artar)' : ''}`]);
  if (chk.reason === 'max') info.push(['🏁', 'En üst seviyede']);
  else if (chk.reason === 'requires') info.push(['🔒', `Önce ${CAR_NAME[chk.need] || chk.need} lazım`]);
  else if (chk.reason === 'balance') info.push(['🔒', `Prizman yetmiyor (${Math.floor(biz.balance ?? 0)} ◆)`]);
  return { say: UPGRADE_SAY[u.id] || u.name, info: info.filter(Boolean) };
}

// ------------------------------------------------------------------------------------------------ büfe paketi
export function buffetGuide(kind, { name, pack, price, stock, max, sale, balance }) {
  const info = [
    ['◆', `${price} prizma (${pack} adet)`],
    ['💰', `Tanesi yolcuya ${sale} ◆ satılır`],
    ['📦', `Büfede ${stock} adet var`],
  ];
  if (stock + pack > max) info.push(['🔒', 'Büfe dolu']);
  else if (balance < price) info.push(['🔒', 'Prizman yetmiyor']);
  return {
    say: `${pack}'li ${name.toLocaleLowerCase('tr')} paketi yemekli vagondaki büfeye konur. Yolcu isteyince sen ya da garson satarsınız.`,
    info,
  };
}

// ------------------------------------------------------------------------------------------------ posta sözleşmesi
export function contractGuide(o, { name, chk }) {
  const info = [
    ['📍', `${o.k} durak ileride: ${name}`],
    ['◆', `Teslimde ${o.reward} prizma`],
  ];
  if (chk.reason === 'taken') info.unshift(['✔', 'Bu mektuplar trende, yolda']);
  else if (chk.reason === 'reputation') info.push(['🔒', `İtibarın en az ${chk.need} olmalı`]);
  else if (chk.reason === 'full') info.push(['🔒', 'Elinde taşıyabileceğin kadar sözleşme var']);
  return { say: `Şu mektupları ${name} Durağı'na götürür müsün? Trene yüklerim, oraya varınca ödülünü alırsın.`, info };
}

// ------------------------------------------------------------------------------------------------ personel
const STAFF_SAY = {
  stoker: 'Ateşçi: basınç düşünce kazana kendisi kömür atar. Sen başka işlere bakarsın.',
  conductor: 'Kondüktör: bileti kesilmemiş yolcuların biletini senin yerine keser.',
  waiter: 'Garson: atıştırmalık isteyen yolculara büfeden çay ve sandviç satar.',
  technician: 'Teknisyen: vagonlara bakar; bakım ve onarım giderlerin azalır.',
};

export function staffGuide(s, { hired, chk, work, biz }) {
  const does = {
    stoker: ['🔥', `Basınç %${work.stoker.below} altına inince ~${work.stoker.every} sn'de bir kürek`],
    conductor: ['🎫', `~${work.conductor.every} sn'de bir yolcunun biletini keser`],
    waiter: ['🍽', `~${work.waiter.every} sn'de bir büfe satışı`],
    technician: ['🔧', `Bakım −${pct(1 - work.technician.maintMul)}, onarım −${pct(1 - work.technician.repairMul)}`],
  }[s.id];
  const info = [does, ['💰', `Her durakta ${num(s.wage)} ◆ maaş`]];
  if (hired) info.unshift(['✔', 'Trende çalışıyor']);
  else if (chk.reason === 'requires') info.push(['🔒', `Önce ${CAR_NAME[chk.need] || chk.need} lazım`]);
  else if (chk.reason === 'reputation') info.push(['🔒', `İtibarın en az ${chk.need} olmalı (şu an ${Math.floor(biz.reputation ?? 0)})`]);
  return { say: STAFF_SAY[s.id] || s.name, info: info.filter(Boolean) };
}

// ------------------------------------------------------------------------------------------------ istasyon
export function loungeGuide({ name, lvl, max, price, boost, chk, balance }) {
  if (!name) return { say: 'Bekleme salonunu bir durağa kurarız; önce bir durağa varalım.', info: [['🚉', 'Yalnız durakta yatırım yapılır']] };
  const info = [
    ['📶', `Seviye ${lvl} / ${max}`],
    ['👥', boost.map((b, i) => `${i + 1}. seviye +${pct(b)}`).join(' · ') + ' bekleyen yolcu'],
  ];
  if (price != null) info.push(['◆', `Sonraki seviye ${price} prizma`]);
  if (chk.reason === 'max') info.push(['🏁', 'En üst seviyede']);
  else if (chk.reason === 'balance') info.push(['🔒', `Prizman yetmiyor (${Math.floor(balance ?? 0)} ◆)`]);
  return { say: `${name} Durağı'na bekleme salonu kurarsak orada treni bekleyen yolcu artar, daha çok bilet satarsın.`, info };
}
