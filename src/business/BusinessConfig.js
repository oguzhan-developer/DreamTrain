// İşletme ekonomisinin tüm sayıları tek yerde (saf veri; Three.js yok).
// Kaynak tasarım: docs/isletme-tasarim.md. Sayılar tests/business/economySim.test.js ile ayarlanır.

export const BUSINESS = {
  startBalance: 25, // ◆
  startReputation: 10, // / 100
  // Bilet sınıfı fiyatı: ◆ / durak (Standart Faz 6'da itibar 25'te açılır)
  fare: { economy: 2, standard: 3 },
  standardAt: 25, // bu itibardan itibaren biletlerin yarısı Standart sınıf
  lateRate: 0.5, // durak kaçınca bir sonraki durakta inen yolcudan tahsil edilen oran
  settledIdsMax: 500, // kalıcı tahsil edilmiş bilet kimlikleri (devam kaydıyla çift ödemeyi engeller)
  firstWagonPrice: 90, // ilk ek yolcu vagonu (tasarım §5)
  startCars: ['passenger'], // başlangıç dizilimi (kabin + kazan hep önde; onlar listede yazmaz)

  // Durakta bekleyen yolcu sayısı: yolcu vagonu başına 2–5, tavan ×(0,8 + itibar/100) ile ölçeklenir, en fazla `cap` (bkz. PassengerDemand.js)
  demand: { perCar: { min: 2, max: 4 }, capFrac: 0.4 },

  // Hasar gideri (◆): çarpma ve yangın hasarı can götürmez, onarım gideri olarak bakiyeden düşer
  repair: { crash: 3, fire: 2 },

  // Gelir/gider kategorileri (sefer defteri satırları)
  incomeCats: ['tickets', 'tips', 'food', 'contract', 'other'],
  expenseCats: ['fuel', 'water', 'supplies', 'maintenance', 'repair', 'staff', 'refund'],

  // Faz 3'te işlenecek gider değerleri (simülasyon beklenen değer olarak kullanır)
  costs: { coalSack: 5, waterFill: 2, maintLoco: 1, maintWagon: 0.5 },

  // Yemekli vagon: elle hazırlanan yemeğin satış ücreti (◆) ve malzeme maliyeti (bkz. FoodSales.js)
  food: { sale: { min: 8, max: 12 }, cost: { min: 2, max: 4 } },
  // Büfe: Nuri'den paket alınır (pack adet), yolcuya verilince satış ücreti ödenir
  buffet: { pack: 5, price: { tea: 5, sandwich: 10 }, sale: { tea: 5, sandwich: 8 }, max: 99, askEvery: [90, 180], waitSec: 100, maxActive: 2 },

  // Posta sözleşmeleri (bkz. Contracts.js): durakta 2 teklif, ödül = base + perStop·k ◆ (k = hedefe durak sayısı)
  contracts: { offers: 2, maxActive: 2, maxHops: 3, reputation: 15, base: 3, perStop: 2 },

  // Atölye yükseltmeleri (bkz. Upgrades.js, tasarım §12): 5 seviye. İlk seviye ilk seferlerde alınabilir (2–3 seferin kârı),
  // son seviyeler geç oyunun para yutağıdır. prices: seviye bedeli (◆; konfor bedeli yolcu vagonu sayısıyla çarpılır).
  // Etki dizileri birikimlidir: i. eleman = (i+1). seviyedeki toplam etki (bekleme salonunun `boost` dizisi gibi).
  upgrades: {
    maxLevel: 5,
    comfort: { prices: [30, 90, 240, 520, 820], fare: [0.05, 0.1, 0.16, 0.23, 0.3], happy: [0.03, 0.06, 0.09, 0.12, 0.15] }, // bilet ücreti, yolcunun biniş memnuniyeti
    kitchen: { prices: [45, 160, 450, 1150, 1750], food: [0.08, 0.17, 0.26, 0.35, 0.45] }, // yemek / büfe satışı
    boiler: { prices: [40, 180, 600, 1500, 2300], drain: [0.08, 0.15, 0.22, 0.29, 0.36] }, // kazan tüketimindeki azalma (ilk seviye de hissedilsin)
    cylinder: { prices: [50, 200, 650, 1700, 2600], topSpeed: [1, 1.9, 2.8, 3.6, 4.5] }, // tam gaz hedef hızına eklenen m/s (ilk seviye hız göstergesinde +3,6 km/sa)
  },
  // İstasyon yatırımı (yalnızca bulunulan durak, durak adına göre): bekleme salonu seviye 1–4 = o durakta bekleyen yolcu +%10 / +%25 / +%40 / +%60
  stations: { count: 12, lounge: { prices: [50, 200, 450, 850], boost: [0.1, 0.25, 0.4, 0.6] } },
  // Yeni pahalı vagonlar: VIP (az koltuk, ücret ×3; boşken yolcuların `pref` oranı VIP koltuğu seçer), posta (sözleşme yuvası +2, ödül ×1,5, varışta sabit gelir), yük (varışta 'other' geliri)
  vip: { fare: 3, seats: 8, pref: 0.3 },
  post: { slots: 2, rewardMul: 1.5, perArrival: 3 },
  freight: { perArrival: 6 },

  // Ekonomi modeli (src/business/EconomyModel.js) için: yolculuk uzunluğu (1–3 durak) ve bahşiş olasılığı
  sim: {
    maxRide: 3,
    tipChance: 0.25, // yolcunun memnun inip 1 ◆ bahşiş bırakma olasılığı
  },
};

export const FARE_CLASSES = Object.keys(BUSINESS.fare);

/** Kayıt ölçeği sürümü: 2 = 5 seviyeli atölye + 4 seviyeli bekleme salonu. Eski kayıtlar (3 / 2 seviye) yüklenirken bir kez çevrilir (Business.sanitizeBusiness). */
export const ECON_V = 2;

export function emptyLedger() {
  const l = { income: {}, expense: {} };
  for (const c of BUSINESS.incomeCats) l.income[c] = 0;
  for (const c of BUSINESS.expenseCats) l.expense[c] = 0;
  return l;
}

export function defaultStats() {
  // invested/carsBought: vagon satın alımları (yatırım; sefer defterine yazılmaz, sefer kârını bozmaz)
  return { tripsSettled: 0, ticketsSettled: 0, lateTickets: 0, voidTickets: 0, missedRevenue: 0, invested: 0, carsBought: 0, upgradesBought: 0 };
}

/** Kayıttaki `business` bloğunun varsayılanı */
export function defaultBusiness() {
  return {
    balance: BUSINESS.startBalance,
    reputation: BUSINESS.startReputation,
    stats: defaultStats(),
    lastTrip: null,
    buffet: { tea: 0, sandwich: 0 }, // büfe stoğu (yemekli vagon)
    cars: BUSINESS.startCars.slice(), // kalıcı tren dizilimi (kabin + kazan hariç, önden arkaya)
    ledger: emptyLedger(),
    tripNo: 0, // yapılan hesaplaşma sayısı
    ticketSeq: 0, // bilet kimliği sayacı (yolculuklar arası tekil)
    settledIds: [],
    staff: { stoker: false, conductor: false, waiter: false, technician: false },
    contracts: [],
    upgrades: { comfort: 0, kitchen: 0, boiler: 0, cylinder: 0 }, // vagon / lokomotif yükseltme seviyeleri (0–5)
    stations: {}, // durak adı → { lounge: 0–4 }
    tree: [], // geliştirme ağacında açılmış daireler (bkz. SkillTree.js)
    // econV burada YOK: SaveSystem kayıtları varsayılanın üstüne birleştirir; varsayılanda olsaydı eski kayıtlar da yeni ölçekte sanılırdı.
    // sanitizeBusiness çıktısı ve Business.toSave her zaman econV: ECON_V yazar.
  };
}
