// F3 debug paneli ve tarayıcı otomasyonu için window.__RT arayüzü.
import { EVENTS } from '../director/EventCatalog.js';
import { BIOMES, MICRO_BIOMES } from '../config/biomeConfig.js';
import { STATE } from '../core/GameState.js';
import { offersFor } from '../business/Contracts.js';
import { WATER } from '../business/OperatingCosts.js';
import { MAX_LEVEL, LOUNGE_MAX } from '../business/Upgrades.js';

export class DebugSystem {
  constructor(game) {
    this.game = game;
    game.debug = this;
    this.el = document.getElementById('debug');
    this.visible = false;
    this.t = 0;
    this.info = document.createElement('div');
    this.controls = document.createElement('div');
    this.el.append(this.info, this.controls);
    const biomeOpts = [...Object.keys(BIOMES), ...Object.keys(MICRO_BIOMES)].map((b) => `<option>${b}</option>`).join('');
    const evOpts = EVENTS.map((e) => `<option value="${e.id}">${e.name}</option>`).join('');
    this.controls.innerHTML = `
      <div><select data-d="biome">${biomeOpts}</select><button data-d="warp">Biyoma git</button></div>
      <div><select data-d="event">${evOpts}</select><button data-d="force">Olayı tetikle</button></div>
      <div><button data-d="god">Ölümsüz</button><button data-d="life">+Can</button><button data-d="auto">Otopilot</button><button data-d="kill">Bitir</button></div>`;
    this.controls.addEventListener('click', (e) => {
      const d = e.target.dataset.d;
      if (!d) return;
      const sel = (n) => this.controls.querySelector(`[data-d="${n}"]`).value;
      if (d === 'warp') this.api.warp(sel('biome'));
      if (d === 'force') this.api.event(sel('event'));
      if (d === 'god') this.api.god(!game.health.godMode);
      if (d === 'life') game.health.heal(1);
      if (d === 'auto') game.autopilot = !game.autopilot;
      if (d === 'kill') this.api.kill();
      e.target.blur();
    });
    game.bus.on('debug:toggle', () => this.toggle());

    // Otomasyon API'si
    this.api = {
      game,
      state: () => ({
        state: game.state.state,
        trainD: Math.round(game.trainD),
        speed: +game.speed.toFixed(2),
        lane: game.path.lane,
        score: game.scoring.score,
        combo: game.scoring.combo,
        lives: game.health.lives,
        biome: game.world.currentId,
        biomesPassed: game.run.biomesPassed,
        passengers: game.run.passengers,
        wagons: game.train.wagons.count,
        fps: Math.round(game.perf.fps),
        music: game.music.history.slice(-5),
        events: [...game.run.specialEvents, ...game.run.encounters],
        obstacles: game.obstacles.count,
      }),
      start: () => game.startRun(),
      warp: (id) => (game.attract ? null : game.warpTo(id)),
      event: (id) => game.director.force(id),
      god: (v = true) => {
        game.godMode = v;
        game.health.godMode = v;
      },
      autopilot: (v = true) => (game.autopilot = v), // otopilot gazı tam açar (gaz kolu kademesi yok sayılır)
      /** Gaz kolu kademesi (0..3); argümansız çağrıda mevcut kademe */
      throttle: (n) => (n === undefined ? game.inside.throttle : game.inside.setThrottle(n)),
      /** Su bidonu durumu: kazan suyu, depo bidon kabul eder mi (dolu değil), eldeki eşya, bidon { at: 'stand'|'hand', full } */
      water: () => ({ level: +game.inside.water.toFixed(1), canFull: game.inside.water < WATER.fullAt, held: game.inside.held?.type ?? null, hose: { ...game.inside.hose, valve: !!game.inside.hose?.valve } }),
      /** İşletme özeti: bakiye, sefer defteri, yakıt/su/kömür (otomatik test için) */
      biz: () => ({
        balance: game.biz.balance,
        reputation: game.biz.reputation,
        route: game.biz.route,
        routeLeg: game.biz.routeLeg,
        staff: { ...game.biz.staff },
        contracts: game.biz.contracts.map((c) => ({ ...c })),
        cars: game.biz.cars.slice(),
        upgrades: { ...game.biz.upgrades },
        stations: JSON.parse(JSON.stringify(game.biz.stations)),
        ledger: structuredClone(game.biz.economy.ledger),
        pressure: +game.inside.pressure.toFixed(1),
        water: +game.inside.water.toFixed(1),
        coal: game.inside.coal,
        throttle: game.inside.throttle,
        wagons: game.wagonCount(),
      }),
      noAutoPause: (v = true) => (game.noAutoPause = v),
      resume: () => game.resume(),
      /** Oyuncuyu bir etkileşim nesnesinin önüne götür ve ona baktır (otomatik test için). */
      lookAt: (kind, filter = () => true) => {
        const objs = game.interior.interactables().filter((o) => o.userData.interact.kind === kind && filter(o.userData.interact) && o.visible);
        if (!objs.length) return false;
        const o = objs[0];
        let n = o;
        while (n && !n.userData.car) n = n.parent;
        const car = n?.userData.car;
        if (!car) return false;
        const lp = n.worldToLocal(o.getWorldPosition(new game.THREE.Vector3()));
        const u = lp.z + car.uCenter;
        // nesneye 1.1 m mesafede yürünebilir bir nokta bul
        const cands = [[u + 1.1, lp.x * 0.6], [u + 1.1, 0], [u - 1.1, lp.x * 0.6], [u - 1.1, 0], [u, lp.x > 0 ? lp.x - 0.9 : lp.x + 0.9], [u + 0.8, 0]];
        const c = cands.find(([cu, cv]) => game.interior.layout.walkable(cu, cv)) || [car.uCenter, 0];
        game.fps.pos.u = c[0];
        game.fps.pos.v = c[1];
        const eye = 1.05 + 1.65;
        const du = u - c[0];
        const dv = lp.x - c[1];
        const dy = lp.y - eye;
        game.fps.yaw = Math.atan2(-dv, -du);
        game.fps.pitch = Math.atan2(dy, Math.hypot(du, dv));
        return true;
      },
      /** Simülasyonu hızlı ileri sar (görünmeyen sekmede test için). */
      step: (seconds = 1, dt = 1 / 30) => {
        const n = Math.round(seconds / dt);
        for (let i = 0; i < n; i++) {
          for (let k = 0; k < 4; k++) game.fixedUpdate(dt / 4);
          game.update(dt);
        }
        game.render(dt);
        return game.trainD;
      },
      kill: () => {
        game.health.godMode = false;
        game.health.invulnerable = 0;
        game.health.shield = 0;
        while (!game.health.dead) {
          game.health.invulnerable = 0;
          game.health.hit('debug');
        }
        game.deadTimer = 0;
      },
      press: (action) => game.onAction(action),
      /** Test: itibarı ayarla (0–100'e sınırlanır) ve döndür; argümansız çağrıda yalnızca okur. Örn. __RT.rep(40) */
      rep: (n) => {
        if (n !== undefined) {
          game.biz.reputation = Math.min(100, Math.max(0, +n));
          game.persistBusiness();
        }
        return game.biz.reputation;
      },
      /** Test: rota seç (kurallar atlanır; ilerleme sıfırlanır). Örn. __RT.route('storm'); argümansız: seçili rota */
      route: (id) => {
        if (id !== undefined && game.biz.selectRoute(id, [], { force: true })) game.persistBusiness();
        return { route: game.biz.route, routeLeg: game.biz.routeLeg };
      },
      /** Test: personel işe al / çıkar (kurallar atlanır; kayıt yazılır). Örn. __RT.hire('stoker'); __RT.hire('stoker', false) */
      hire: (role, on = true) => {
        const ok = on ? game.biz.hire(role, [], { force: true }) : game.biz.fire(role);
        if (ok) game.persistBusiness();
        return { ...game.biz.staff };
      },
      /** Test: aktif posta sözleşmeleri */
      contracts: () => game.biz.contracts.map((c) => ({ ...c })),
      /** Test: mevcut durağın sözleşme teklifleri (durak yoksa boş liste) */
      offerContracts: () => {
        const st = game.inside.stopStation;
        return st ? offersFor(st.no) : [];
      },
      /** Test: vagon satın al (kurallar ve bakiye atlanır; kayıt yazılır). Örn. __RT.buyCar('dining') */
      buyCar: (type) => {
        const v = game.unlockCar(type);
        if (v) game.persistBusiness();
        return !!v;
      },
      /** Test: yükseltme seviyesi ayarla (kurallar ve bakiye atlanır; 0–5). Örn. __RT.upgrade('comfort', 2); argümansız: tüm seviyeler */
      upgrade: (id, level) => {
        if (id !== undefined && game.biz.upgrades[id] !== undefined) {
          game.biz.upgrades[id] = Math.max(0, Math.min(MAX_LEVEL, Math.floor(+level) || 0));
          game.interior.setUpgrades(game.biz.upgrades);
          game.persistBusiness();
        }
        return { ...game.biz.upgrades };
      },
      /** Test: durak bekleme salonu seviyesi (0–4; kurallar atlanır). Örn. __RT.invest('Ay Işığı', 2); argümansız: tüm istasyonlar */
      invest: (name, level) => {
        if (typeof name === 'string' && name) {
          const l = Math.max(0, Math.min(LOUNGE_MAX, Math.floor(+level) || 0));
          if (l) game.biz.stations[name] = { lounge: l };
          else delete game.biz.stations[name];
          game.persistBusiness();
        }
        return JSON.parse(JSON.stringify(game.biz.stations));
      },
      /** Test: gişede teslim edilecek n tamamlanmış koçan ekle (seferde inmiş yolcu biletleri). Gişe tutarını döndürür. Örn. __RT.tickets(40) */
      tickets: (n = 10) => {
        const no = game.stops?.made || 1;
        for (let i = 0; i < n; i++) {
          const t = game.biz.issueTicket({ name: `Test ${i + 1}`, fromNo: no - 1, toNo: no });
          game.biz.tickets.complete(t.id);
        }
        return game.biz.collectible;
      },
      /** Test: büfe stoğunu doldur (n adet çay + sandviç) ve stoğu döndür. Örn. __RT.buffet(5) */
      buffet: (n = 5) => {
        game.biz.buffet.tea += n;
        game.biz.buffet.sandwich += n;
        game.persistBusiness();
        return { ...game.biz.buffet };
      },
      /** Test (stres): mevcut (yoksa sıradaki) durağa n ek bekleyen yolcu koyar; durakta duruluyorsa boş koltuk kadarı hemen biner. Örn. __RT.crowd(12) */
      crowd: (n = 6) => {
        const st = game.inside.stopStation || game.stops.current();
        if (!st) return { added: 0 };
        const before = st.waiting.length;
        game.stops._spawnWaiting(st, Math.max(0, Math.floor(+n) || 0));
        if (game.inside.stopStation === st) game.inside._boardPlatform(st);
        return { stop: st.name, added: st.waiting.length - before, waiting: game.stops.waitingCount(st), freeSeats: game.inside.freeSeats() };
      },
      /** Test: kapı koordinatörü — kapı → { holder, queue, claimed }, yarım kalan biniş/iniş var mı */
      doors: () => {
        const st = game.inside.stopStation || game.stops.current();
        const label = (o) => o?.name || (o?.lookId ? `peron:${o.lookId}` : o?.uid) || 'jeton';
        return { busy: st ? game.stops.doorBusy(st) : false, doors: game.stops.locks.snapshot(label), boarding: game.inside.npcs.filter((x) => x.boardWalk || x.boarding).length, leaving: game.inside.npcs.filter((x) => x.leaving).length, phase: game.inside.doorPhase() };
      },
      /** Bir yolcuya hemen görev verdir (şimdilik: 'meal' = yemek siparişi). */
      forceTask: (type = 'meal') => game.inside.forceTask(type),
      /**
       * Trende Blender modelinden gelmeyen görünür mesh'leri listeler (hedef: boş liste).
       * İstisna: userData.procedural = '<neden>' taşıyanlar (cam, efekt vb.) ayrı listelenir; görünmez tıklama kutuları sayılmaz.
       */
      trainAudit: () => {
        const roots = [game.inside?.root || game.interior?.root, game.train?.loco?.group || game.train?.loco, game.train?.wagons?.group].filter((r) => r?.traverse);
        const missing = new Map();
        const allowed = new Map();
        for (const root of roots) {
          root.traverse((o) => {
            if (!o.isMesh || !o.visible || !o.geometry?.attributes?.position?.count) return;
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            if (mats.every((m) => !m || m.visible === false || (m.opacity === 0 && m.transparent))) return;
            if (o.userData.fromModel || o.geometry?.userData?.fromModel) return;
            let car = '';
            let named = o.name || '';
            let kind = o.userData.interact?.kind || '';
            for (let p = o.parent; p; p = p.parent) {
              if (!car && p.name?.startsWith('car:')) car = p.name.slice(4);
              if (!named && p.name && !p.name.startsWith('car:')) named = p.name;
              if (!kind && p.userData.interact?.kind) kind = p.userData.interact.kind;
            }
            const key = `${car || '-'} / ${kind ? `[${kind}] ` : ''}${named || '?'} (${o.geometry?.type || 'geo'}, ${o.geometry?.attributes?.position?.count || 0}v)`;
            if (kind === 'npc') return; // yolcular karakter: tren tasarımının parçası değil
            if (o.userData.procedural) allowed.set(`${o.userData.procedural}: ${key}`, (allowed.get(`${o.userData.procedural}: ${key}`) || 0) + 1);
            else missing.set(key, (missing.get(key) || 0) + 1);
          });
        }
        return { missing: Object.fromEntries(missing), allowed: Object.fromEntries(allowed) };
      },
      perf: () => ({ fps: Math.round(game.perf.fps), frameMs: +game.perf.frameMs.toFixed(2), worstMs: +game.perf.worstMs.toFixed(1), history: game.perf.history.slice(-30), ...game.renderer.info(), scale: game.renderer.scale, quality: game.qualityName }),
    };
    window.__RT = this.api;
  }

  toggle() {
    this.visible = !this.visible;
    this.el.classList.toggle('hidden', !this.visible);
  }

  update(dt) {
    if (!this.visible) return;
    this.t += dt;
    if (this.t < 0.25) return;
    this.t = 0;
    const g = this.game;
    const r = g.renderer.info();
    const d = g.difficulty.info();
    const seg = g.world.plan.segmentAt(g.trainD);
    this.info.textContent = [
      `FPS ${g.perf.fps.toFixed(0)}  (${g.perf.frameMs.toFixed(1)} ms, en kötü ${g.perf.worstMs.toFixed(0)} ms)`,
      `Draw ${r.calls}  Üçgen ${(r.triangles / 1000).toFixed(0)}k  Geo ${r.geometries}  Tex ${r.textures}`,
      `Kalite ${g.qualityName}  ölçek ${g.renderer.scale.toFixed(2)}`,
      `Durum ${g.state.state}${g.state.is(STATE.PLAYING) && g.autopilot ? ' (otopilot)' : ''}${g.health.godMode ? ' (ölümsüz)' : ''}`,
      `Mesafe ${g.trainD.toFixed(0)} m  Hız ${g.speed.toFixed(1)} m/s  Süre ${g.runTime.toFixed(1)} s`,
      `Biyom ${seg.id} [${seg.start}-${seg.end}]  döngü ${g.world.plan.loop}`,
      `Aşama ${d.stage}  tepki ${d.reaction}  engel ${d.obstacle}  pencere ${d.window}`,
      `Mod ${g.director.mood}  rahatlama ${g.director.relief > 0 ? 'evet' : 'hayır'}`,
      `Planlı: ${g.director.upcoming().map((u) => u.id).join(', ') || '-'}`,
      `Aktif karşılaşma: ${g.encounters.active?.id || '-'}`,
      `Engel ${g.obstacles.count}  Yolcu ${g.passengers.count}  Kristal ${g.collectibles.count}  Chunk ${g.world.chunks.activeCount}`,
      `Müzik: ${g.music.history.slice(-3).join(' → ')}`,
      '',
    ].join('\n');
  }
}
