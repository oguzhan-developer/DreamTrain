// Oyun içi gösterge paneli (tren içi FPS). DOM yalnızca değer değiştiğinde güncellenir.
import { SWITCH_COLORS } from '../world/TrackManager.js';
import { SWITCH_TYPES } from '../config/difficultyConfig.js';
import { STATION_REWARDS } from '../gameplay/StationSystem.js';
import { keyLabel } from '../input/KeyboardInput.js';
import { BOILER, PLAYER } from '../config/gameConfig.js';
import { NOTCH_LABELS, NOTCH_SPEED } from '../business/TrainPhysics.js';
import { WATER } from '../business/OperatingCosts.js';
import { routeOf } from '../business/Routes.js';
import { secondsToBrakePoint, STOP_GIFTS } from '../gameplay/StopSystem.js';

const $ = (id) => document.getElementById(id);

export class HUD {
  constructor(game) {
    this.game = game;
    this.root = $('hud');
    this.el = {
      lives: $('hud-lives'), passengers: $('hud-passengers'), rep: $('hud-rep'), route: $('hud-route'), prisms: $('hud-prisms'), pending: $('hud-pending'), pendingBox: $('hud-pending-box'), score: $('hud-score'), mult: $('hud-combo-mult'), count: $('hud-combo-count'),
      bonus: $('hud-bonus'), speed: $('hud-speed'), arc: $('hud-speed-arc'), dist: $('hud-dist'), biome: $('hud-biome-small'), 
      whistle: $('hud-whistle'), sw: $('hud-switch'), swType: $('hud-switch-type'), swFill: $('hud-switch-fill'),
      arrowL: $('hud-arrow-l'), arrowS: $('hud-arrow-s'), arrowR: $('hud-arrow-r'), station: $('hud-station'),
      pFill: $('hud-pressure-fill'), pVal: $('hud-pressure-val'), wFill: $('hud-water-fill'), wVal: $('hud-water-val'), tPips: $('hud-tpips'), tVal: $('hud-throttle-val'), coal: $('hud-coal'), next: $('hud-next'), nextDist: $('hud-next-dist'), nextEta: $('hud-next-eta'), where: $('hud-where'), brake: $('hud-brake'), stop: $('hud-stop'),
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
        html = `<div class="sp-name">🚉 ${st.name} Durağı</div><div class="sp-dist">${Math.round(rem)} m</div><div class="sp-act">Durmak için kabindeki <b>DURAK şalterini</b> çek</div><div class="sp-time">${Math.max(0, Math.ceil(s))} sn</div>${gift}`;
      } else if (st.state === 'armed') {
        cls = 'armed';
        html = `<div class="sp-name">🚉 ${st.name} Durağı</div><div class="sp-act">Fren yapılıyor — durağa yanaşıyoruz</div><div class="sp-time">${Math.round(rem)} m</div>${gift}`;
      } else if (st.state === 'stopped') {
        cls = 'stopped';
        const ready = g.stops.ready(st);
        const left = g.stops.departLeft(st);
        const mm = (x) => `${Math.floor(Math.abs(x) / 60)}:${String(Math.floor(Math.abs(x) % 60)).padStart(2, '0')}`;
        const clock = st.first ? '<div class="sp-clock ok">Hazır olunca kalk</div>' : left >= 0 ? `<div class="sp-clock ${left > 10 ? 'ok' : 'soon'}">Kalkış saati: ${mm(left)}</div>` : `<div class="sp-clock late">Gecikme: ${mm(left)}</div>`;
        if (ready && left < 0 && !st.first) cls = 'stopped urgent';
        html = ready
          ? `<div class="sp-name">🚉 ${st.name} Durağı</div><div class="sp-act">Yolcular bindi${st.kiosk ? ' · satıcı büfede' : ''}</div>${clock}<div class="sp-time small">Kalkmak için kabindeki DURAK şalterini kaldır</div>`
          : `<div class="sp-name">🚉 ${st.name} Durağı</div><div class="sp-time small">Bekle</div>`;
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
    // Kalkan (kalpler yok: işletme modunda can bitmez, hasar onarım gideridir)
    const livesKey = `${h.shield}`;
    if (this.cache.lives !== livesKey) {
      let html = '';
      for (let i = 0; i < h.shield; i++) html += '<span class="shield">⬢</span>';
      this.el.lives.innerHTML = html;
      this.el.lives.style.display = h.shield ? '' : 'none';
      this.cache.lives = livesKey;
    }
    // Yolcu / kapasite: kapasite = yolcu vagonlarındaki gerçek koltuk sayısı, yolcu = oturan (binmekte olanlar dâhil)
    let seatsN = 0;
    let usedN = 0;
    for (const car of g.interior.layout.passengerCars) {
      for (const s of g.interior.viewOf(car)?.seats || []) {
        seatsN++;
        if (s.npc && !s.npc.ghost) usedN++;
      }
    }
    this._set('pass', this.el.passengers, `${usedN}/${seatsN}`);
    this._set('rep', this.el.rep, String(Math.floor(g.biz.reputation)));
    this._set('route', this.el.route, `${routeOf(g.biz.route).name} ${g.biz.routeLeg}/${routeOf(g.biz.route).stops}${g.biz.contracts.length ? ` · 📮 ${g.biz.contracts.length}` : ''}`);
    this._set('prisms', this.el.prisms, String(Math.floor(g.biz.balance))); // bakiye: tek para kaynağı
    const coupon = Math.floor(g.biz.collectible); // Nuri'de tahsil edilecek koçan tutarı
    if (this._set('pending', this.el.pending, String(coupon)) && this.el.pendingBox) this.el.pendingBox.classList.toggle('hidden', coupon <= 0);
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
    if (this._set('speed', this.el.speed, String(kmh))) this.el.arc.style.strokeDashoffset = String(157 * (1 - Math.min(1, g.speed / 14)));
    this._set('dist', this.el.dist, String(Math.floor((g.distBase || 0) + g.trainD)));
    this._set('biome', this.el.biome, g.world.biomes.data(g.world.currentId)?.name || '');
    // Basınç
    const pr = g.inside.pressure / BOILER.max;
    const pw = `${Math.round(pr * 100)}%`;
    if (this._set('pw', this.el.pVal, pw)) {
      this.el.pFill.style.width = pw;
      this.el.pFill.parentElement.classList.toggle('low', g.inside.pressure < BOILER.lowThreshold);
    }
    // Su, gaz kolu, kömür stoğu (ikon + sayı), sıradaki durak: mesafe ve tahmini varış
    const wt = Math.round(g.inside.water);
    if (this._set('ww', this.el.wVal, String(wt))) {
      this.el.wFill.style.width = `${Math.round((g.inside.water / WATER.max) * 100)}%`;
      this.el.wFill.parentElement.classList.toggle('low', g.inside.water < 15);
    }
    const th = g.autopilot ? NOTCH_LABELS.length - 1 : g.inside.throttle;
    if (this._set('thr', this.el.tVal, `${NOTCH_LABELS[th]} · ${Math.round(NOTCH_SPEED[th] * 3.6)}`)) [...this.el.tPips.children].forEach((p, i) => p.classList.toggle('on', i <= th && th > 0));
    if (this.el.coal) this._set('coal', this.el.coal, String(g.inside.coal));
    // koşu dayanıklılığı: koştukça azalan, dinlenince dolan çizgi (doluyken soluk)
    const stEl = (this._stEl ??= document.getElementById('hud-stamina'));
    if (stEl) {
      const k = Math.max(0, Math.min(1, (g.fps.stamina ?? PLAYER.stamina) / PLAYER.stamina));
      const w = `${(k * 100).toFixed(1)}%`;
      if (this.cache.stam !== w) {
        this.cache.stam = w;
        (this._stFill ??= document.getElementById('hud-stamina-fill')).style.width = w;
        stEl.classList.toggle('full', k >= 0.999);
        stEl.classList.toggle('low', k < 0.25);
      }
    }
    const ns = g.stops?.stops.find((s) => s.state === 'ahead' || s.state === 'armed');
    let nxt = '';
    let eta = '';
    if (ns) {
      const rem = Math.max(0, ns.d - g.trainD);
      nxt = rem >= 1000 ? `${(rem / 1000).toFixed(1)} km` : `${Math.round(rem / 10) * 10} m`;
      if (g.speed > 0.8) {
        const sec = Math.round(rem / g.speed);
        eta = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
      } else eta = '—';
    }
    if (this._set('nxt', this.el.nextDist, nxt)) this.el.next.classList.toggle('hidden', !nxt);
    this._set('eta', this.el.nextEta, eta);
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
    const names = { cab: 'Kabin', boiler: 'Kazan', dining: 'Yemekli', passenger: 'Yolcu', observation: 'Gözlem', collection: 'Koleksiyon', vip: 'VIP', post: 'Posta', freight: 'Yük' };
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
        else if (k === 'bucketStand') add(car, 'gear', `<b class="${held === 'bucket' || held === 'bucketFull' ? 'off' : ''}" title="Bidon standı">🪣</b>`);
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
