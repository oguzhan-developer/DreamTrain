// Oyun içi gösterge paneli (tren içi FPS). DOM yalnızca değer değiştiğinde güncellenir.
import { SWITCH_COLORS } from '../world/TrackManager.js';
import { SWITCH_TYPES } from '../config/difficultyConfig.js';
import { STATION_REWARDS } from '../gameplay/StationSystem.js';
import { keyLabel } from '../input/KeyboardInput.js';
import { BOILER } from '../config/gameConfig.js';
import { secondsToBrakePoint, STOP_GIFTS } from '../gameplay/StopSystem.js';
import { ROUTES, LEVER_ROUTE } from '../gameplay/RouteChoiceSystem.js';
import { ITEM_ICONS } from '../interior/itemIcons.js';

const $ = (id) => document.getElementById(id);

export class HUD {
  constructor(game) {
    this.game = game;
    this.root = $('hud');
    this.el = {
      lives: $('hud-lives'), passengers: $('hud-passengers'), prisms: $('hud-prisms'), score: $('hud-score'), mult: $('hud-combo-mult'), count: $('hud-combo-count'),
      bonus: $('hud-bonus'), speed: $('hud-speed'), arc: $('hud-speed-arc'), dist: $('hud-dist'), biome: $('hud-biome-small'), 
      whistle: $('hud-whistle'), sw: $('hud-switch'), swType: $('hud-switch-type'), swFill: $('hud-switch-fill'),
      arrowL: $('hud-arrow-l'), arrowS: $('hud-arrow-s'), arrowR: $('hud-arrow-r'), station: $('hud-station'),
      pFill: $('hud-pressure-fill'), pVal: $('hud-pressure-val'), where: $('hud-where'), brake: $('hud-brake'), stop: $('hud-stop'),
      tasks: $('hud-tasks'), prompt: $('prompt'), tut: $('tutorial'), stop: $('stop-panel'), cross: $('crosshair'), map: $('train-map'), lock: $('lock-hint'),
    };
    this.cache = {};
    this.stationRewards = null;
    this.mapOpen = false;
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
    game.bus.on('map:toggle', () => {
      this.mapOpen = !this.mapOpen;
      this.el.map.classList.toggle('hidden', !this.mapOpen);
    });
    // Yolculuk Defteri kartları (sağ alt): görev bitince kısa bir not
    this.el.journal = $('journal');
    this.el.held = $('held-hud');
    game.bus.on('journal', (e) => this._journalCard(e));
    game.bus.on('recipe:card', (e) => this._recipeCard(e.src));
    game.bus.on('recipe:cardClose', () => this._closeCard());
    game.bus.on('run:start', () => this.el.journal && (this.el.journal.innerHTML = ''));
    this.el.lock.addEventListener('click', () => game.fps.requestLock(game.renderer.domElement));
    // peron rozeti (sol üst): peron modunda kalkışa kalan süre; 20 sn altında kırmızı yanıp söner
    this.el.badge = document.createElement('div');
    this.el.badge.className = 'platform-badge hidden';
    this.root.appendChild(this.el.badge);
    // Yıldız Garı Seferi: perde + mühürler, Rüya Odağı çubuğu, sınav çubuğu, kavşak, iki el yuvası
    const mk = (cls, parent = this.root) => {
      const e = document.createElement('div');
      e.className = cls;
      parent.appendChild(e);
      return e;
    };
    this.el.act = mk('exp-act');
    this.el.focus = mk('exp-focus');
    this.el.focusFill = mk('exp-focus-fill', this.el.focus);
    this.el.trial = mk('exp-trial hidden');
    this.el.fork = mk('exp-fork hidden');
    this.el.hands = mk('exp-hands hidden');
  }

  /** Sefer göstergeleri: yalnızca değer değişince DOM'a yazılır */
  _updateExpedition() {
    const g = this.game;
    const x = g.exp?.hud();
    if (!x) return;
    const SEAL = { gonul: 'g', kesif: 'k', ustalik: 'u', bonus: 'b' };
    const actKey = `${x.roman}|${x.seals.join(',')}`;
    if (this.cache.act !== actKey) {
      this.cache.act = actKey;
      this.el.act.innerHTML = `<b>${x.roman}</b>` + x.seals.map((t) => `<i class="${t ? 'on ' + SEAL[t] : ''}"></i>`).join('');
    }
    const f = Math.round(x.focus * 100);
    const fk = `${f}|${x.focusActive}`;
    if (this.cache.focus !== fk) {
      this.cache.focus = fk;
      this.el.focusFill.style.width = `${f}%`;
      this.el.focus.classList.toggle('full', x.focus >= 1 && !x.focusActive);
      this.el.focus.classList.toggle('active', x.focusActive);
    }
    const tk = x.trial ? `${x.trial.icon}|${Math.round(x.trial.p * 100)}|${x.trial.resonance == null ? '' : Math.round(x.trial.resonance * 100)}` : '';
    if (this.cache.trial !== tk) {
      this.cache.trial = tk;
      this.el.trial.classList.toggle('hidden', !x.trial);
      if (x.trial) {
        const res = x.trial.resonance == null ? '' : `<div class="et-res"><span style="width:${Math.round(x.trial.resonance * 100)}%"></span></div>`;
        this.el.trial.innerHTML = `<b>${x.trial.icon}</b><div class="et-bar"><span style="width:${Math.round(x.trial.p * 100)}%"></span></div>${res}`;
      }
    }
    const fo = x.fork ? `open|${x.fork.choice || ''}` : '';
    if (this.cache.fork !== fo) {
      this.cache.fork = fo;
      this.el.fork.classList.toggle('hidden', !x.fork);
      if (x.fork) {
        this.el.fork.innerHTML = ['L', 'S', 'R']
          .map((d) => {
            const r = ROUTES[LEVER_ROUTE[d]];
            return `<div class="ef ${x.fork.choice === r.id ? 'on' : ''}" style="--c:${r.css}"><b>${r.icon}</b><span>${r.name}</span></div>`;
          })
          .join('');
      }
    }
    const ig = g.inside;
    const hk = x.slots > 1 ? `${ig.handIdx}|${ig.held?.type || ''}|${ig.heldAlt?.type || ''}` : '';
    if (this.cache.hands !== hk) {
      this.cache.hands = hk;
      this.el.hands.classList.toggle('hidden', x.slots < 2);
      if (x.slots > 1) {
        const a = ig.handIdx === 0 ? ig.held : ig.heldAlt;
        const b = ig.handIdx === 1 ? ig.held : ig.heldAlt;
        this.el.hands.innerHTML = [a, b].map((h, i) => `<div class="eh ${ig.handIdx === i ? 'on' : ''}"><small>${i + 1}</small>${h ? ITEM_ICONS[h.type] || '•' : ''}</div>`).join('');
      }
    }
  }

  /** Tarif notunu ekranda büyük göster: herhangi bir tık ya da nottan uzaklaşınca kapanır (InteriorGame) */
  _recipeCard(src) {
    this._closeCard();
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-1.5deg);z-index:50;pointer-events:none;filter:drop-shadow(0 12px 28px rgba(0,0,0,.55));';
    const img = document.createElement('img');
    img.src = src;
    img.alt = 'Tarif notu';
    img.style.cssText = 'display:block;height:min(72vh,560px);border-radius:6px;';
    el.appendChild(img);
    this.root.appendChild(el);
    this._card = el;
  }

  _closeCard() {
    clearTimeout(this._cardTimer);
    this._card?.remove();
    this._card = null;
  }

  _journalCard(e) {
    const box = this.el.journal;
    if (!box) return;
    const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
    const happy = this.game.run.happyPassengers || 0;
    const card = document.createElement('div');
    card.className = 'jcard';
    card.innerHTML = `<span class="ji">${e.icon}</span><div><div class="jt">${esc(e.text)}</div>${e.happy ? `<div class="jh">☺ Mutlu yolcu ${happy}</div>` : ''}</div>`;
    box.appendChild(card);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => card.classList.add('out'), 4200);
    setTimeout(() => card.remove(), 4800);
  }

  /** Sağ üst: sıradaki durak, şalter için kalan süre, fren ve kalkış geri sayımı */
  _updateStopPanel() {
    const g = this.game;
    const st = g.stops?.current();
    let html = '';
    let cls = '';
    if (st) {
      const rem = Math.max(0, st.d - g.trainD);
      const goers = g.inside.npcs.filter((n) => !n.ghost && n.destNo === st.no).length;
      const gift = (st.state !== 'stopped' && goers ? `<div class="sp-gift">🧳 Bu durakta inecek: <b>${goers} yolcu</b></div>` : '') + (st.gift && st.state !== 'stopped' ? `<div class="sp-gift">🎁 Bu durakta hediye: <b>${STOP_GIFTS[st.gift].name}</b></div>` : '');
      if (st.state === 'ahead') {
        const s = secondsToBrakePoint(rem, g.speed);
        cls = s < 6 ? 'urgent' : '';
        html = `<div class="sp-name">🚉 ${st.final ? st.name : `${st.name} Durağı`}</div><div class="sp-dist">${Math.round(rem)} m</div><div class="sp-act">Durmak için kabindeki <b>DURAK şalterini</b> çek</div><div class="sp-time">${Math.max(0, Math.ceil(s))} sn</div>${gift}`;
      } else if (st.state === 'armed') {
        cls = 'armed';
        html = `<div class="sp-name">🚉 ${st.final ? st.name : `${st.name} Durağı`}</div><div class="sp-act">Fren yapılıyor — durağa yanaşıyoruz</div><div class="sp-time">${Math.round(rem)} m</div>${gift}`;
      } else if (st.state === 'stopped') {
        cls = 'stopped';
        const ready = g.stops.ready(st);
        const left = g.stops.departLeft(st);
        const mm = (x) => `${Math.floor(Math.abs(x) / 60)}:${String(Math.floor(Math.abs(x) % 60)).padStart(2, '0')}`;
        const clock = st.first ? '<div class="sp-clock ok">Hazır olunca kalk</div>' : left >= 0 ? `<div class="sp-clock ${left > 10 ? 'ok' : 'soon'}">Kalkış saati: ${mm(left)}</div>` : `<div class="sp-clock late">Gecikme: ${mm(left)}</div>`;
        if (ready && left < 0 && !st.first) cls = 'stopped urgent';
        html = ready
          ? `<div class="sp-name">🚉 ${st.final ? st.name : `${st.name} Durağı`}</div><div class="sp-act">Yolcular bindi${st.kiosk ? ' · satıcı büfede' : ''}</div>${clock}<div class="sp-time small">Kalkmak için kabindeki DURAK şalterini kaldır</div>`
          : `<div class="sp-name">🚉 ${st.final ? st.name : `${st.name} Durağı`}</div><div class="sp-time small">Bekle</div>`;
      }
    }
    const key = `${cls}|${html}`;
    if (this.cache.stopPanel === key) return;
    this.cache.stopPanel = key;
    this.el.stop.innerHTML = html;
    this.el.stop.className = `stop-panel ${cls} ${html ? '' : 'hidden'}`;
  }

  show(v) {
    this.root.classList.toggle('hidden', !v);
    if (v) this.refreshKeys();
  }

  refreshKeys() {
    const b = this.game.input.bindings;
  }

  _set(key, el, value, prop = 'textContent') {
    if (this.cache[key] === value) return false;
    this.cache[key] = value;
    el[prop] = value;
    return true;
  }

  update(dt) {
    const g = this.game;
    const h = g.health;
    this._updateExpedition();
    // Tren bütünlüğü + kalkan
    const livesKey = `${h.lives}/${h.maxLives}/${h.shield}`;
    if (this.cache.lives !== livesKey) {
      const lost = this.cache.livesN !== undefined && h.lives < this.cache.livesN;
      let html = '';
      for (let i = 0; i < Math.max(3, h.lives); i++) html += `<span class="heart ${i < h.lives ? '' : 'empty'} ${lost && i === h.lives ? 'lost' : ''}">♥</span>`;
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
    const bm = g.scoring.bonusMultiplier;
    this._set('bonus', this.el.bonus, Math.abs(bm - 1) > 0.01 ? `Skor ×${+bm.toFixed(2)}` : '');
    const kmh = Math.round(g.speed * 3.6);
    if (this._set('speed', this.el.speed, String(kmh))) this.el.arc.style.strokeDashoffset = String(157 * (1 - Math.min(1, g.speed / 17)));
    this._set('dist', this.el.dist, String(Math.floor((g.distBase || 0) + g.trainD)));
    this._set('biome', this.el.biome, g.world.biomes.data(g.world.currentId)?.name || '');
    // Basınç
    const pr = g.inside.pressure / BOILER.max;
    const pw = `${Math.round(pr * 100)}%`;
    if (this._set('pw', this.el.pVal, pw)) {
      this.el.pFill.style.width = pw;
      this.el.pFill.parentElement.classList.toggle('low', g.inside.pressure < BOILER.lowThreshold);
    }
    const carNow = g.interior.layout.nearestCar(g.fps.pos.u);
    this._set('where', this.el.where, g.inside.platform.active ? 'Peron' : g.inside._carLabel(carNow));
    const pb = g.inside.platform.badge();
    if (this._set('badge', this.el.badge, pb ? pb.text : '')) this.el.badge.classList.toggle('hidden', !pb);
    if (this.cache.badgeUrgent !== !!pb?.urgent) this.el.badge.classList.toggle('urgent', (this.cache.badgeUrgent = !!pb?.urgent));
    if (this.cache.brake !== g.inside.brake) this.el.brake.classList.toggle('hidden', !(this.cache.brake = g.inside.brake));
    const stopping = g.inside.stopTimer > 0;
    if (this.cache.stop !== stopping) this.el.stop.classList.toggle('hidden', !(this.cache.stop = stopping));
    const wp = `${Math.round(g.whistle.progress * 100)}%`;
    if (this.cache.wp !== wp) {
      this.el.whistle.style.setProperty('--p', wp);
      this.cache.wp = wp;
    }
    // Etkileşim ipucu ve nişangâh
    const prompt = g.inside.prompt;
    if (this._set('prompt', this.el.prompt, prompt || '', 'textContent')) this.el.prompt.classList.toggle('show', !!prompt); // yalnızca nesnenin adı, kartsız
    if (this.cache.promptDim !== !!g.inside.promptDim) this.el.prompt.classList.toggle('dim', (this.cache.promptDim = !!g.inside.promptDim));
    const hov = !!g.inside.hover;
    if (this.cache.hov !== hov) this.el.cross.classList.toggle('hot', (this.cache.hov = hov));
    const lockHint = g.state.state === 'playing' && !g.fps.locked && !g.noAutoPause && !g.inside.cursorMode;
    if (this.cache.lockHint !== lockHint) this.el.lock.classList.toggle('hidden', !(this.cache.lockHint = lockHint));
    this._updateStopPanel();
    // İlk oyun ipucu
    const tv = g.tutorial?.view();
    const tkey = tv ? `${tv.done}|${tv.html}` : '';
    if (this.cache.tut !== tkey) {
      this.cache.tut = tkey;
      this.el.tut.innerHTML = tv ? tv.html : '';
      this.el.tut.classList.toggle('hidden', !tv);
      this.el.tut.classList.toggle('done', !!tv?.done);
    }
    const held = g.inside.heldLabel();
    if (this._set('held', this.el.held, held, 'textContent')) this.el.held.classList.toggle('hidden', !held);
    this._updateTasks(dt);
    this._updateSwitch();
    if (this.mapOpen) this._updateMap(dt);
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

  _updateTasks(dt) {
    this._taskT = (this._taskT || 0) - dt;
    if (this._taskT > 0) return;
    this._taskT = 0.25;
    const list = this.game.inside.taskList();
    const html = list
      .slice(0, 7)
      .map((t) => {
        const urgent = t.left !== null && t.left < 10;
        const time = t.left === null ? '' : `<b>${Math.ceil(t.left)} sn</b>`;
        return `<div class="task ${urgent ? 'urgent' : ''}"><span class="ti">${t.icon}</span><div><div class="tn">${t.name}</div><small>${t.where}</small></div>${time}</div>`;
      })
      .join('');
    this._set('tasks', this.el.tasks, html, 'innerHTML');
  }

  _updateMap(dt) {
    this._mapT = (this._mapT || 0) - dt;
    if (this._mapT > 0) return;
    this._mapT = 0.2;
    const g = this.game;
    const layout = g.interior.layout;
    const total = layout.length;
    const tasks = g.inside.taskList();
    const names = { cab: 'Kabin', boiler: 'Kazan', dining: 'Yemekli', passenger: 'Yolcu', observation: 'Gözlem', collection: 'Koleksiyon' };
    const ig = g.inside;
    const held = ig.held?.type;
    // vagon başına işaretler: görevler, seslenen yolcular, aranan eşyalar, ekipman standları
    const marks = new Map(layout.cars.map((c) => [c, { task: [], find: [], gear: [] }]));
    const add = (car, kind, html) => car && marks.get(car)?.[kind].push(html);
    for (const t of tasks) {
      const car = t.car || (t.type === 'boiler' ? layout.carOfType('boiler') : t.type === 'photo' || t.type === 'telescope' ? layout.carOfType('observation') : null);
      add(car, 'task', `<b title="${t.name}">${t.icon}</b>`);
    }
    for (const n of ig.npcs) if (n.request && !n.task?.data.accepted && !n.ghost) add(n.view.car, 'task', '<b class="call" title="Seslenen yolcu">❗</b>');
    if (ig.masks?.active) {
      // okyanus maske görevi: maskesiz yolcu bulunan vagonlar
      const cnt = new Map();
      for (const n of ig.masks.phase === 'collect' ? ig.masks.passengers().filter((p) => p.masked) : ig.masks.unmasked()) cnt.set(n.view.car, (cnt.get(n.view.car) || 0) + 1);
      for (const [c, k] of cnt) add(c, 'task', `<b title="${ig.masks.phase === 'collect' ? 'Maskesi toplanacak yolcu' : 'Maskesiz yolcu'}: ${k}">🎭</b>`);
    }
    for (const c of new Set(ig.npcs.filter((n) => n.ticketPending).map((n) => n.view.car))) add(c, 'find', '<b title="Bileti kesilmemiş yeni yolcu">🎫</b>');
    for (const n of ig.npcs) {
      const vc = ig.life?.visitingCar(n);
      if (vc) add(vc, 'find', `<b title="${n.name} gezinmede">🚶</b>`);
    }
    for (const it of ig.lostItems) if (!it.carried) add(it.view.car, 'find', '<b title="Kayıp eşyanın yeri">📍</b>');
    for (const su of ig.suitcases) if (!su.carried && su.owner?.request === 'bag' && su.owner.task?.data.accepted) add(su.rack.v.car, 'find', '<b title="Bavulun yeri">📍</b>');
    if (ig.gift) add(ig.gift.view.car, 'find', '<b title="Hediye sandığı">🎁</b>');
    for (const car of layout.cars) {
      const v = g.interior.viewOf(car);
      v?.group.traverse((o) => {
        const k = o.userData.interact?.kind;
        if (k === 'extinguisher') add(car, 'gear', `<b class="${o.userData.empty ? 'off' : ''}" title="Söndürücü standı">🧯</b>`);
        else if (k === 'medkit') add(car, 'gear', `<b class="${o.userData.empty ? 'off' : ''}" title="İlk yardım standı">✚</b>`);
        else if (k === 'crowbarStand') add(car, 'gear', `<b class="${o.userData.empty ? 'off' : ''}" title="Levye standı">🔧</b>`);
        else if (k === 'maskCrate') add(car, 'gear', `<b class="${o.userData.empty ? 'off' : ''}" title="Maske kolisi">😷</b>`);
        else if (k === 'ticketPad') add(car, 'gear', `<b class="${o.userData.empty ? 'off' : ''}" title="Adisyon standı">🧾</b>`);
        else if (k === 'shovelStand') add(car, 'gear', `<b class="${held === 'shovel' || held === 'shovelCoal' ? 'off' : ''}" title="Kürek standı">⛏</b>`);
      });
    }
    let html = '<div class="map-title">TREN HARİTASI <small>(baş → son)</small></div><div class="map-row">';
    for (const car of layout.cars) {
      const w = (car.len / total) * 100;
      const m = marks.get(car);
      const here = g.fps.pos.u >= car.uStart - 0.7 && g.fps.pos.u <= car.uEnd + 0.7;
      html += `<div class="map-car ${car.type} ${here ? 'here' : ''}" style="flex:${w}"><span>${names[car.type]}${car.index ? ' ' + car.index : ''}</span><i>${m.task.join('')}${m.find.join('')}</i><u>${m.gear.join('')}</u>${here ? '<em>▼ SEN</em>' : ''}</div>`;
    }
    html += '</div>';
    const heldName = { shovel: 'Kürek', shovelCoal: 'Kürek (kömürlü)', extinguisher: 'Söndürücü', medkit: 'İlk yardım çantası', ticketPad: 'Adisyon kağıdı', crowbar: 'Levye', tea: 'Çay', suitcase: 'Bavul', camera: 'Fotoğraf makinesi', plank: 'Tahta', lostItem: 'Kayıp eşya', blanket: 'Battaniye', mask: `Maske ×${ig.masks?.hand || 0}` }[held];
    html += `<div class="map-legend">❗ seslenen yolcu · 📍 aranan eşyanın yeri · 👤 kaçak yolcu · 🎭 maskesiz yolcu · 🧯✚🧾😷⛏ standlar (soluksa boş)${heldName ? ` · <b>Elinde: ${heldName}</b>` : ''}</div>`;
    const z = g.switches.activeZone();
    if (z && z.windowOpen) {
      const sec = (z.d - g.trainD) / Math.max(1, g.speed);
      const toCab = Math.max(0, g.fps.pos.u - 2.5) / 3.4;
      html += `<div class="map-hint">Sonraki makas: <b>${Math.ceil(sec)} sn</b> · Kabine yürüyerek ≈ ${Math.ceil(toCab)} sn</div>`;
    }
    this._set('map', this.el.map, html, 'innerHTML');
  }

  _updateSwitch() {
    const g = this.game;
    const z = g.switches.activeZone();
    const sw = this.el.sw;
    if (!z || !z.windowOpen) {
      if (this.cache.swOpen !== 'none') {
        sw.classList.remove('open', 'urgent');
        sw.classList.add('idle'); // makas yokken kart gizlenir
        for (const a of [this.el.arrowL, this.el.arrowS, this.el.arrowR]) a.className = '';
        this.el.swFill.style.width = '0%';
        this.cache.swOpen = 'none';
        this.cache.swType = null;
      }
      return;
    }
    const lane = g.path.laneAt(z.d);
    const dirs = z.dirs[lane] || [];
    const color = '#' + (SWITCH_COLORS[z.type] || 0x5fe8ff).toString(16).padStart(6, '0');
    sw.style.setProperty('--sw', color);
    sw.classList.remove('idle');
    sw.classList.add('open');
    const sec = (z.d - g.trainD) / Math.max(1, g.speed);
    sw.classList.toggle('urgent', sec < 8);
    const name = z.hidden && !z._track?.revealed ? 'Gizli Makas ?' : SWITCH_TYPES[z.type]?.label || 'Makas';
    const label = `${name} · ${Math.max(0, Math.ceil(sec))} sn`;
    if (this.cache.swType !== label) this.el.swType.textContent = this.cache.swType = label;
    this.cache.swOpen = z.id;
    let chosen = z.decision;
    if (z.type === 'flicker' && !z.locked && z.decision) chosen = g.switches.flickerBlade(z, g.gameTime);
    this.el.arrowL.className = chosen === 'L' ? 'chosen' : dirs.includes('L') ? 'avail' : '';
    this.el.arrowR.className = chosen === 'R' ? 'chosen' : dirs.includes('R') ? 'avail' : '';
    this.el.arrowS.className = !z.decision ? 'chosen' : 'avail';
    const wDist = z.windowTime * g.difficulty.windowScale() * g.speed;
    const p = Math.max(0, Math.min(1, 1 - (z.d - g.trainD) / Math.max(1, wDist)));
    this.el.swFill.style.width = `${Math.round(p * 100)}%`;
  }
}
