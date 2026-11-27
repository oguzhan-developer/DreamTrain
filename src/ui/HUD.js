// Oyun içi gösterge paneli. DOM yalnızca değer değiştiğinde güncellenir.
import { SWITCH_COLORS } from '../world/TrackManager.js';
import { SWITCH_TYPES } from '../config/difficultyConfig.js';
import { STATION_REWARDS } from '../gameplay/StationSystem.js';
import { keyLabel } from '../input/KeyboardInput.js';

const $ = (id) => document.getElementById(id);

export class HUD {
  constructor(game) {
    this.game = game;
    this.root = $('hud');
    this.el = {
      lives: $('hud-lives'), passengers: $('hud-passengers'), prisms: $('hud-prisms'), score: $('hud-score'), mult: $('hud-combo-mult'), count: $('hud-combo-count'),
      bonus: $('hud-bonus'), speed: $('hud-speed'), arc: $('hud-speed-arc'), dist: $('hud-dist'), biome: $('hud-biome-small'), focusFill: $('hud-focus-fill'),
      focusWrap: document.querySelector('.focus-wrap'), whistle: $('hud-whistle'), sw: $('hud-switch'), swType: $('hud-switch-type'), swFill: $('hud-switch-fill'),
      arrowL: $('hud-arrow-l'), arrowS: $('hud-arrow-s'), arrowR: $('hud-arrow-r'), station: $('hud-station'), focusKey: $('hud-focus-key'), whistleKey: $('hud-whistle-key'),
    };
    this.cache = {};
    this.stationRewards = null;
    game.bus.on('station:approach', ({ rewards, d }) => {
      this.stationRewards = rewards;
      this.stationD = d;
      this.el.station.innerHTML = rewards.map((r, i) => {
        const info = STATION_REWARDS[r];
        const c = '#' + info.color.toString(16).padStart(6, '0');
        return `<div class="opt" data-lane="${i}" style="--c:${c}"><b>${info.icon}</b><small>${['Sol', 'Orta', 'Sağ'][i]} şerit</small><div>${info.name}</div></div>`;
      }).join('');
      this.el.station.classList.remove('hidden');
    });
    game.bus.on('whistle', () => {
      this.el.whistle.classList.remove('blow');
      void this.el.whistle.offsetWidth;
      this.el.whistle.classList.add('blow');
    });
  }

  show(v) {
    this.root.classList.toggle('hidden', !v);
    if (v) this.refreshKeys();
  }

  refreshKeys() {
    const b = this.game.input.bindings;
    this.el.focusKey.textContent = `[${keyLabel(b.focus[0])}]`;
    this.el.whistleKey.textContent = keyLabel(b.whistle[0]);
  }

  _set(key, el, value, prop = 'textContent') {
    if (this.cache[key] === value) return false;
    this.cache[key] = value;
    el[prop] = value;
    return true;
  }

  update() {
    const g = this.game;
    const h = g.health;
    // Canlar + kalkan
    const livesKey = `${h.lives}/${h.maxLives}/${h.shield}`;
    if (this.cache.lives !== livesKey) {
      const lost = this.cache.livesN !== undefined && h.lives < this.cache.livesN;
      let html = '';
      for (let i = 0; i < Math.max(h.maxLives, h.lives); i++) {
        if (i >= h.lives && i >= 3 && i >= (this.cache.livesN || 0)) continue;
        html += `<span class="heart ${i < h.lives ? '' : 'empty'} ${lost && i === h.lives ? 'lost' : ''}">♥</span>`;
      }
      for (let i = 0; i < h.shield; i++) html += '<span class="shield">⬢</span>';
      this.el.lives.innerHTML = html;
      this.cache.lives = livesKey;
      this.cache.livesN = h.lives;
    }
    this._set('pass', this.el.passengers, String(g.run.passengers));
    this._set('prisms', this.el.prisms, String(g.run.prisms));
    if (this._set('score', this.el.score, g.scoring.score.toLocaleString('tr-TR'))) {
      this.el.score.classList.remove('bump');
      void this.el.score.offsetWidth;
      this.el.score.classList.add('bump');
    }
    const m = g.scoring.multiplier;
    if (this._set('mult', this.el.mult, `×${m}`)) this.el.mult.className = `t${m}`;
    this._set('count', this.el.count, `${g.scoring.combo} combo`);
    const bonus = g.scoring.bonusMultiplier > 1 ? `Bonus ×${+g.scoring.bonusMultiplier.toFixed(2)}` : '';
    this._set('bonus', this.el.bonus, bonus);
    const kmh = Math.round(g.speed * 3.6);
    if (this._set('speed', this.el.speed, String(kmh))) this.el.arc.style.strokeDashoffset = String(157 * (1 - Math.min(1, g.speed / 42)));
    this._set('dist', this.el.dist, String(Math.floor(g.trainD)));
    this._set('biome', this.el.biome, g.world.biomes.data(g.world.currentId)?.name || '');
    // Odak
    const f = g.focus;
    const fw = `${Math.round(f.progress * 100)}%`;
    if (this.cache.fw !== fw) {
      this.el.focusFill.style.width = fw;
      this.cache.fw = fw;
    }
    const fstate = f.active ? 'active' : f.ready ? 'ready' : '';
    if (this.cache.fstate !== fstate) {
      this.el.focusWrap.className = `focus-wrap ${fstate}`;
      this.cache.fstate = fstate;
    }
    const wp = `${Math.round(g.whistle.progress * 100)}%`;
    if (this.cache.wp !== wp) {
      this.el.whistle.style.setProperty('--p', wp);
      this.cache.wp = wp;
    }
    this._updateSwitch();
    // İstasyon paneli
    if (this.stationRewards) {
      const rem = this.stationD - g.trainD;
      if (rem < -5) {
        this.stationRewards = null;
        this.el.station.classList.add('hidden');
      } else {
        const lane = g.path.targetLane;
        if (this.cache.stLane !== lane) {
          this.cache.stLane = lane;
          for (const o of this.el.station.children) o.classList.toggle('cur', Number(o.dataset.lane) === lane);
        }
      }
    }
  }

  _updateSwitch() {
    const g = this.game;
    const z = g.switches.activeZone();
    const sw = this.el.sw;
    if (!z || z.d - g.trainD > z.windowTime * g.difficulty.windowScale() * g.speed * 1.8) {
      if (this.cache.swOpen !== 'none') {
        sw.classList.remove('open');
        this.el.swType.textContent = 'Makas bekleniyor';
        for (const a of [this.el.arrowL, this.el.arrowS, this.el.arrowR]) a.className = '';
        this.el.swFill.style.width = '0%';
        this.cache.swOpen = 'none';
      }
      return;
    }
    const lane = g.path.laneAt(z.d);
    const dirs = z.dirs[lane] || [];
    const color = '#' + (SWITCH_COLORS[z.type] || 0x5fe8ff).toString(16).padStart(6, '0');
    sw.style.setProperty('--sw', color);
    sw.classList.toggle('open', !!z.windowOpen);
    const label = z.hidden && !z._track?.revealed ? 'Gizli Makas ?' : SWITCH_TYPES[z.type]?.label || 'Makas';
    if (this.cache.swType !== label) this.el.swType.textContent = this.cache.swType = label;
    this.cache.swOpen = z.id;
    let chosen = z.decision;
    if (z.type === 'flicker' && !z.locked) chosen = z.decision || g.switches.flickerBlade(z, g.gameTime);
    this.el.arrowL.className = chosen === 'L' ? 'chosen' : dirs.includes('L') ? 'avail' : '';
    this.el.arrowR.className = chosen === 'R' ? 'chosen' : dirs.includes('R') ? 'avail' : '';
    this.el.arrowS.className = !z.decision ? 'avail' : '';
    const wDist = z.windowTime * g.difficulty.windowScale() * g.speed;
    const p = Math.max(0, Math.min(1, 1 - (z.d - g.trainD) / wDist));
    this.el.swFill.style.width = `${Math.round(p * 100)}%`;
  }
}
