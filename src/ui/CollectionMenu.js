// Koleksiyon: kozmetik trenler, düdük sesleri, başarımlar ve Rüya Atlası (keşfedilen biyomlar/olaylar).
import { TRAIN_SKINS, WHISTLES } from '../train/TrainSkins.js';
import { ACHIEVEMENTS } from '../systems/AchievementSystem.js';
import { BIOMES, MICRO_BIOMES } from '../config/biomeConfig.js';
import { EVENTS, RARITY } from '../director/EventCatalog.js';

const $ = (id) => document.getElementById(id);
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

export class CollectionMenu {
  constructor(game) {
    this.game = game;
    this.tab = 'trains';
    $('collection-tabs').addEventListener('click', (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      this.tab = t.dataset.tab;
      game.sfx.ui({ kind: 'click' });
      this.render();
    });
    $('collection-content').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-select]');
      if (!b) return;
      const [kind, id] = b.dataset.select.split(':');
      const sel = game.save.data.selected;
      if (kind === 'train') sel.train = id;
      else {
        sel.whistle = id;
        game.sfx.whistleType = id;
        game.unlockAudio();
        game.sfx.whistle();
      }
      game.applySettings();
      game.save.save();
      this.render();
    });
  }

  render() {
    for (const b of $('collection-tabs').children) b.classList.toggle('active', b.dataset.tab === this.tab);
    const d = this.game.save.data;
    let html = '';
    if (this.tab === 'trains') {
      html = Object.values(TRAIN_SKINS).map((s) => {
        const owned = d.unlocked.trains.includes(s.id);
        const selected = d.selected.train === s.id;
        return `<div class="card ${owned ? '' : 'locked'} ${selected ? 'selected' : ''}"><div class="swatch" style="background:linear-gradient(90deg,${hex(s.body)},${hex(s.trim)},${hex(s.glow)})"></div><h4>${s.name}</h4><p>${s.desc}</p>${owned ? `<button data-select="train:${s.id}">${selected ? 'Seçili' : 'Seç'}</button>` : `<div class="lock">🔒 ${s.unlock.text}</div>`}</div>`;
      }).join('');
    } else if (this.tab === 'whistles') {
      html = Object.values(WHISTLES).map((w) => {
        const owned = d.unlocked.whistles.includes(w.id);
        const selected = d.selected.whistle === w.id;
        return `<div class="card ${owned ? '' : 'locked'} ${selected ? 'selected' : ''}"><h4>♪ ${w.name}</h4><p>${w.desc}</p>${owned ? `<button data-select="whistle:${w.id}">${selected ? 'Seçili · Dinle' : 'Seç ve dinle'}</button>` : `<div class="lock">🔒 ${w.unlock.text}</div>`}</div>`;
      }).join('');
    } else if (this.tab === 'achievements') {
      html = ACHIEVEMENTS.map((a) => {
        const done = !!d.achievements[a.id];
        return `<div class="card ${done ? 'selected' : 'locked'}"><h4>${done ? '★' : '☆'} ${a.name}</h4><p>${a.desc}</p></div>`;
      }).join('');
    } else {
      const biomes = [...Object.values(BIOMES), ...Object.values(MICRO_BIOMES)].map((b) => {
        const seen = d.biomesSeen.includes(b.id) || d.secretsFound.includes(b.id);
        const type = b.secret ? 'Gizli dünya' : b.micro ? 'Mikro dünya' : 'Ana biyom';
        return `<div class="card ${seen ? '' : 'locked'}"><div class="swatch" style="background:linear-gradient(180deg,${hex(b.palette.skyTop)},${hex(b.palette.skyHorizon)},${hex(b.ground.colorA)})"></div><h4>${seen ? b.name : '???'}</h4><p>${type}</p></div>`;
      });
      const events = EVENTS.map((e) => {
        const seen = d.eventsSeen.includes(e.id);
        return `<div class="card ${seen ? '' : 'locked'}"><h4>${seen ? e.name : '???'}</h4><p>${RARITY[e.rarity].label} · ${{ atmospheric: 'Atmosferik', gameplay: 'Oynanış', encounter: 'Karşılaşma' }[e.category]}</p></div>`;
      });
      html = biomes.join('') + events.join('');
    }
    $('collection-content').innerHTML = html;
  }
}
