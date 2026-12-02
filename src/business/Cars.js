// Kalıcı tren dizilimi kuralları (saf mantık): business.cars = kabin + kazan hariç, önden arkaya vagon türleri.

export const MAX_PASSENGER_CARS = 5; // TrainLayout.MAX_PASSENGER_CARS ile aynı (testle doğrulanır)
export const OWNABLE_CARS = ['passenger', 'dining', 'observation', 'collection', 'vip', 'post', 'freight'];

/** Verilen vagon listesini güvenli biçime getirir: yalnızca bilinen türler, özel vagonlar birer tane, en fazla 5 yolcu, en az 1 yolcu vagonu. */
export function sanitizeCars(cars) {
  const out = [];
  let passengers = 0;
  if (Array.isArray(cars)) {
    for (const t of cars) {
      if (!OWNABLE_CARS.includes(t)) continue;
      if (t === 'passenger') {
        if (passengers >= MAX_PASSENGER_CARS) continue;
        passengers++;
      } else if (out.includes(t)) continue;
      out.push(t);
    }
  }
  if (!passengers) out.unshift('passenger');
  return out;
}
