// requestAnimationFrame tabanlı döngü. Oynanış mantığı sabit zaman adımıyla (fixed step) güncellenir,
// görsel güncellemeler ise değişken delta ile yapılır. Böylece FPS değişse de tren hızı ve çarpışmalar aynı kalır.
import { GAME } from '../config/gameConfig.js';

export class GameLoop {
  constructor({ fixedUpdate, update, render }) {
    this.fixedUpdate = fixedUpdate;
    this.update = update;
    this.render = render;
    this.running = false;
    this.accumulator = 0;
    this.last = 0;
    this.frame = this.frame.bind(this);
    this.rafId = 0;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.accumulator = 0;
    this.rafId = requestAnimationFrame(this.frame);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  frame(now) {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.frame);
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > GAME.maxFrameDelta) dt = GAME.maxFrameDelta;
    if (dt < 0) dt = 0;

    this.accumulator += dt;
    const step = GAME.fixedStep;
    let steps = 0;
    while (this.accumulator >= step && steps < 16) {
      this.fixedUpdate(step);
      this.accumulator -= step;
      steps++;
    }
    if (steps >= 16) this.accumulator = 0;
    const alpha = this.accumulator / step;
    this.update(dt, alpha);
    this.render(dt);
  }
}
