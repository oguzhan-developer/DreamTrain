// Shuffle Bag — parçaları rastgele ama dengeli seçer; aynı öğe arka arkaya gelmez.
export class ShuffleBag {
  constructor(items, rng) {
    this.items = items.slice();
    this.rng = rng;
    this.bag = [];
    this.last = null;
  }

  refill() {
    this.bag = this.rng.shuffle(this.items);
    // Torbanın ilk elemanı bir önceki seçimle aynıysa sona at
    if (this.bag.length > 1 && this.bag[0] === this.last) this.bag.push(this.bag.shift());
  }

  next() {
    if (!this.items.length) return null;
    if (!this.bag.length) this.refill();
    const item = this.bag.shift();
    this.last = item;
    return item;
  }

  /** Belirli bir öğeyi hariç tutarak seç (ör. son çalınan parça başka bir torbadan geldiyse). */
  nextExcept(except) {
    if (this.items.length <= 1) return this.next();
    let item = this.next();
    let guard = 0;
    while (item === except && guard++ < 4) item = this.next();
    return item;
  }
}
