// Genel amaçlı nesne havuzu. create() yeni nesne üretir, reset() geri dönen nesneyi temizler.
export class ObjectPool {
  constructor(create, reset = null, initial = 0) {
    this.create = create;
    this.reset = reset;
    this.free = [];
    this.total = 0;
    for (let i = 0; i < initial; i++) this.free.push(this._make());
  }

  _make() {
    this.total++;
    return this.create();
  }

  acquire() {
    return this.free.length ? this.free.pop() : this._make();
  }

  release(obj) {
    if (this.reset) this.reset(obj);
    this.free.push(obj);
  }

  get available() {
    return this.free.length;
  }
}
