// Arayüz denetleyicisi: ekran geçişleri, buton eylemleri, açılır yazılar, bantlar ve bildirimler.
import { STATE } from '../core/GameState.js';
import { RARITY } from '../director/EventCatalog.js';
import { HUD } from './HUD.js';
import { MainMenu } from './MainMenu.js';
import { SettingsMenu } from './SettingsMenu.js';
import { CollectionMenu } from './CollectionMenu.js';
import { GameOverScreen } from './GameOverScreen.js';
import { PauseMenu } from './PauseMenu.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['menu-main', 'menu-howto', 'menu-collection', 'menu-stats', 'menu-settings', 'menu-pause', 'menu-gameover'];

export class UIController {
  constructor(game) {
    this.game = game;
    game.ui = this;
    this.hud = new HUD(game);
    this.main = new MainMenu(game);
    this.settings = new SettingsMenu(game, this);
    this.collection = new CollectionMenu(game);
    this.gameover = new GameOverScreen();
    this.pauseMenu = new PauseMenu(game);
    this.stack = [];
    this.current = null;
    this.popupCount = 0;
    this.fpsEl = null;

    document.querySelectorAll('[data-action]').forEach((b) => {
      b.addEventListener('click', () => this.action(b.dataset.action));
      b.addEventListener('mouseenter', () => game.sfx.ui({ kind: 'hover' }));
    });
    // İlk etkileşimde sesi aç
    const unlock = () => game.unlockAudio();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    window.addEventListener('keydown', (e) => {
      // menülerde ok tuşlarıyla düğmeler arasında gezinme
      if ((e.code === 'ArrowDown' || e.code === 'ArrowUp') && this.current && !game.input.capture) {
        const btns = [...document.querySelectorAll(`#${this.current} button:not(.hidden)`)].filter((b) => b.offsetParent);
        if (btns.length) {
          const i = btns.indexOf(document.activeElement);
          const n = e.code === 'ArrowDown' ? (i + 1) % btns.length : (i - 1 + btns.length) % btns.length;
          btns[i < 0 ? 0 : n].focus();
          e.preventDefault();
        }
      }
      if (e.code === 'Enter' && this.current === 'menu-main' && !game.input.capture && document.activeElement?.tagName !== 'BUTTON') this.action('start');
      if (e.code === 'Escape' && this.stack.length && !game.input.capture && ['menu-howto', 'menu-collection', 'menu-stats', 'menu-settings'].includes(this.current)) this.action('back');
    });

    const bus = game.bus;
    bus.on('state:change', ({ next }) => this.onState(next));
    bus.on('popup', (p) => this.popup(p.text, p.kind));
    bus.on('banner', (b) => this.banner(b));
    bus.on('biome:banner', (b) => this.biomeBanner(b));
    bus.on('achievement', ({ def }) => this.toast('BAŞARIM', def.name));
    bus.on('unlock', ({ kind, item }) => this.toast(kind === 'train' ? 'YENİ TREN' : 'YENİ DÜDÜK', item.name));
    bus.on('run:end', (e) => {
      this.gameover.render(e);
      setTimeout(() => {
        if (game.state.is(STATE.GAMEOVER)) this.show('menu-gameover');
      }, 400);
    });
    bus.on('health:change', ({ healed }) => {
      if (healed) this.popup('+1 Can', 'gold');
    });
    this.refreshFps();
  }

  show(id, push = false) {
    if (push && this.current) this.stack.push(this.current);
    if (!push) this.stack.length = 0;
    for (const s of SCREENS) $(s).classList.toggle('visible', s === id);
    this.current = id;
    const first = id && document.querySelector(`#${id} button`);
    if (first) setTimeout(() => first.focus({ preventScroll: true }), 30);
  }

  onState(next) {
    const playing = next === STATE.PLAYING;
    this.hud.show(playing || next === STATE.PAUSED);
    if (next === STATE.MENU) {
      this.main.refresh();
      this.show('menu-main');
    } else if (playing) {
      this.show(null);
    } else if (next === STATE.PAUSED) {
      this.show('menu-pause');
    }
  }

  action(a) {
    const g = this.game;
    g.unlockAudio();
    g.sfx.ui({ kind: a === 'back' ? 'back' : 'click' });
    switch (a) {
      case 'start':
      case 'restart':
        this.show(null);
        g.startRun();
        break;
      case 'continue':
        this.show(null);
        g.continueRun();
        break;
      case 'resume':
        g.resume();
        break;
      case 'menu':
        g.toMenu();
        break;
      case 'howto':
        this.main.renderHowto();
        this.show('menu-howto', true);
        break;
      case 'collection':
        this.collection.render();
        this.show('menu-collection', true);
        break;
      case 'stats':
        this.main.renderStats();
        this.show('menu-stats', true);
        break;
      case 'settings':
        this.settings.render();
        this.show('menu-settings', true);
        break;
      case 'reset-keys':
        this.settings.resetKeys();
        break;
      case 'reset-progress':
        if (window.confirm('Bütün ilerleme (skorlar, koleksiyon, başarımlar) silinecek. Emin misin?')) {
          g.save.reset();
          g.biz.load(g.save.data.business); // işletme bellekteki eski hâli bırakır
          g.applySettings();
          this.toast('KAYIT', 'İlerleme sıfırlandı');
        }
        break;
      case 'back': {
        const prev = this.stack.pop() || (g.state.is(STATE.PAUSED) ? 'menu-pause' : 'menu-main');
        if (prev === 'menu-main') this.main.refresh();
        this.show(prev, false);
        if (prev === 'menu-pause') this.stack.length = 0;
        this.hud.refreshKeys();
        break;
      }
      default:
        break;
    }
  }

  popup(text, kind = 'small') {
    const root = $('popups');
    const el = document.createElement('div');
    el.className = `popup ${kind}`;
    el.textContent = text;
    el.style.top = `${(this.popupCount++ % 4) * 30}px`;
    root.appendChild(el);
    setTimeout(() => el.remove(), 1150);
  }

  banner({ text, rarity = 'common', hint = '' }) {
    if (this.game.attract) return;
    const el = $('banner');
    el.className = `banner r-${rarity}`;
    el.innerHTML = `<div class="b-rarity">${RARITY[rarity]?.label?.toUpperCase() || ''}</div><div class="b-name">${text}</div>${hint ? `<div class="b-hint">${hint}</div>` : ''}`;
    void el.offsetWidth;
    el.classList.add('show');
  }

  biomeBanner({ name, subtitle, loop }) {
    if (this.game.attract) return;
    const el = $('biome-banner');
    el.querySelector('.bb-name').textContent = name;
    el.querySelector('.bb-sub').textContent = loop > 0 ? `${subtitle} · ${loop + 1}. döngü` : subtitle;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }

  toast(title, text) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<b>${title}</b><span>${text}</span>`;
    $('toasts').appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  refreshFps() {
    const show = this.game.save.data.settings.showFps;
    if (show && !this.fpsEl) {
      this.fpsEl = document.createElement('div');
      this.fpsEl.style.cssText = 'position:fixed;right:8px;bottom:4px;font:12px Consolas,monospace;opacity:.7;z-index:80;pointer-events:none';
      document.body.appendChild(this.fpsEl);
    } else if (!show && this.fpsEl) {
      this.fpsEl.remove();
      this.fpsEl = null;
    }
  }

  update(dt) {
    const st = this.game.state.state;
    if (st === STATE.PLAYING || st === STATE.PAUSED) this.hud.update(dt);
    if (this.fpsEl) {
      this._ft = (this._ft || 0) + dt;
      if (this._ft > 0.5) {
        this._ft = 0;
        this.fpsEl.textContent = `${Math.round(this.game.perf.fps)} FPS`;
      }
    }
  }
}
