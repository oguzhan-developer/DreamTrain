// Okyanus biyomu maske görevi: yaklaşırken duyuru, kolideki maskeleri yolculara takma, süre bitince rahatsızlık.
// Akış: idle → (biyoma ~28 sn kala) announced → (hepsi maskeli) ready → (biyoma girilince) biome → (çıkınca maskeler çıkar) idle
import * as THREE from 'three';
import { buildMaskProp } from '../gameplay/PassengerManager.js';

export const MASK = {
  biome: 'ocean',
  announceSecs: 28, // biyoma bu kadar saniye kala duyuru
  crateStart: 10, // kolideki başlangıç maske sayısı
  crateRefill: 6, // satıcıdan alınan yeni koli
  handMax: 3, // elde en fazla
  flyT: 0.55, // maske yüze uzanma süresi
  totalT: 0.95, // takma animasyonu toplam süresi
  coughEvery: 5, // maskesiz yolcu öksürme aralığı (sn)
};

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();

export class MaskSystem {
  constructor(ig) {
    this.ig = ig;
    this.fly = []; // uçan maske animasyonları
    this.reset();
  }

  reset() {
    for (const f of this.fly || []) f.mesh.parent?.remove(f.mesh);
    this.fly = [];
    this.crate = MASK.crateStart;
    this.hand = 0;
    this.phase = 'idle';
    this.task = null;
    this.trouble = null;
    this.collectTask = null;
    this.entry = null;
    this.announcedFor = null;
    this.coughT = MASK.coughEvery;
    this._hudCount = null;
    this.syncCrate();
    this.refreshHud();
  }

  get active() {
    return this.phase !== 'idle';
  }

  /** Maske beklenen yolcular: hayalet ve inmekte olanlar hariç */
  passengers() {
    return this.ig.npcs.filter((n) => !n.ghost && !n.leaving);
  }

  unmasked() {
    return this.passengers().filter((n) => !n.masked);
  }

  // ---------------------------------------------------------------- koli ve el
  crateObjs() {
    const out = [];
    for (const v of this.ig.interior.allViews || []) {
      v?.group?.traverse((o) => {
        if (o.userData.interact?.kind === 'maskCrate') out.push(o);
      });
    }
    return out;
  }

  /** Koli doluluğu görünümü: boşalınca içindeki maskeler görünmez ve stand "boş" olur */
  syncCrate() {
    const vs = this.ig.interior.allViews;
    if (!vs || vs.some((v) => !v)) return; // iç mekân henüz kurulmadı (kurucu aşaması)
    const empty = this.crate <= 0;
    for (const o of this.crateObjs?.() || []) o.userData.empty = empty;
    this.ig._syncHomes?.();
  }

  takeFromCrate() {
    const ig = this.ig;
    const h = ig.held?.type;
    if (this.phase === 'collect' && this.hand > 0 && h === 'mask') return this.deposit();
    if (h && h !== 'mask') return;
    if (this.crate <= 0) {
      ig.popup('Maske kolisi boş — satıcıdan yeni koli al', 'hint');
      ig.game.sfx.invalid();
      return;
    }
    if (this.hand >= MASK.handMax) {
      ig.popup(`Elin dolu: en fazla ${MASK.handMax} maske taşınır`, 'hint');
      ig.game.sfx.invalid();
      return;
    }
    this.crate--;
    this.hand++;
    ig.setHeld('mask');
    this.syncCrate();
    this.refreshHud();
    ig.game.sfx.ui({ kind: 'click' });
  }

  /** Q: elindeki maskeler koliye geri konur */
  putBack() {
    this.crate += this.hand;
    this.hand = 0;
    this.ig.setHeld(null);
    this.ig.popup('Maskeleri koliye geri koydun', 'hint');
    this.syncCrate();
    this.refreshHud();
  }

  addCrate(n = MASK.crateRefill) {
    this.crate += n;
    this.syncCrate();
  }

  refreshHud() {
    const n = this.ig.held?.type === 'mask' ? this.hand : 0;
    if (n === this._hudCount) return;
    this._hudCount = n;
    const el = typeof document !== 'undefined' ? document.getElementById('maskCount') : null;
    if (!el) return;
    el.textContent = n ? `😷 ×${n}` : '';
    el.classList.toggle('hidden', !n);
  }

  // ---------------------------------------------------------------- takma
  /** Yolcuya bakıp E: maske elden yüze uzanır, yolcu başını hafif eğer, sonra baş çapasına maske geçer */
  apply(n) {
    const ig = this.ig;
    if (n.masked || n.maskAnim) {
      ig.popup(`${n.name} zaten maskeli`, 'hint');
      return;
    }
    if (this.hand <= 0) return;
    this.hand--;
    if (!this.hand) ig.setHeld(null);
    this.refreshHud();
    const mesh = buildMaskProp(0.12);
    ig.game.camera.getWorldPosition(_a);
    n.view.group.add(mesh);
    mesh.position.copy(n.view.group.worldToLocal(_a.add(new THREE.Vector3(0.25, -0.25, 0))));
    mesh.rotation.y = Math.PI; // yüzü yolcuya dönük
    n.maskAnim = { t: 0, mesh, from: mesh.position.clone() };
    ig.game.sfx.ui({ kind: 'click' });
  }

  _finishApply(n) {
    const ig = this.ig;
    n.maskAnim.mesh.parent?.remove(n.maskAnim.mesh);
    n.maskAnim = null;
    n.masked = true;
    n.figure.userData.setMask?.(true);
    n.figure.rotation.x = 0;
    n.happy = Math.min(1.2, (n.happy ?? 1) + 0.15);
    ig.game.sfx.chime();
    ig.game.sfx.voice({ pitch: n.voicePitch || 1, syllables: 3 });
    if (!n.request) ig.moodBubble(n, '✅', 6);
    const done = this.passengers().filter((p) => p.masked).length;
    ig.popup(`${n.name}: "${['Teşekkürler!', 'Sağ olun kaptan, çok iyi oldu.', 'Teşekkür ederim!'][done % 3]}"`, 'hint');
    this._check();
  }

  // ---------------------------------------------------------------- akış
  /** Biyoma girişe kalan (mesafe, sn) ve hedef segment */
  _nextOcean(d, speed) {
    const seg = this.ig.game.world.plan.segments.find((s) => s.id === MASK.biome && s.start > d);
    if (!seg) return null;
    return { seg, secs: (seg.start - d) / Math.max(1, speed) };
  }

  update(dt) {
    const ig = this.ig;
    const g = ig.game;
    this.refreshHud();
    this._animate(dt);
    if (g.attract) return;
    const d = g.trainD;
    const inOcean = g.world.plan.segmentAt(d).id === MASK.biome;
    if (this.phase === 'biome' && !inOcean) return this._exit();
    if (inOcean && this.phase !== 'biome') return this._enter();
    if (inOcean) {
      this._check();
      this._cough(dt);
      this._bubbles();
      return;
    }
    if (this.phase === 'collect') {
      this._check();
      this._bubbles();
      return;
    }
    if (this.phase === 'idle') {
      if (g.speed < 2 || !this.passengers().length) return;
      const nx = this._nextOcean(d, g.speed);
      if (nx && nx.seg.start !== this.announcedFor && nx.secs <= MASK.announceSecs) this._announce(nx);
      return;
    }
    // announced / ready: geri sayım (biyoma kalan süre) ve yolcu değişimi
    const secs = (this.entry - d) / Math.max(1, g.speed);
    if (this.task) this.task.left = g.speed < 2 ? this.task.left : secs;
    this._check();
    this._bubbles();
  }

  _announce(nx) {
    const ig = this.ig;
    this.phase = 'announced';
    this.entry = nx.seg.start;
    this.announcedFor = nx.seg.start;
    ig.popup('Okyanus biyomu geliyor! Tüm yolculara maske takın.', 'big');
    ig.journalNote('🎭', 'Okyanus biyomu geliyor: tüm yolculara maske takılacak', false);
    ig.game.sfx.announce?.({ words: 7 });
    this._openTask(nx.secs);
    const need = this.passengers().length;
    if (this.crate + this.hand < need) ig.popup('Kolide maske yetmeyebilir — satıcıdan yeni koli alınabilir', 'hint');
  }

  _openTask(secs) {
    this.task = this.ig.addTask('masks', {}, secs);
    this.task.duration = Math.max(secs, 1);
  }

  _closeTask(t) {
    if (!t) return;
    t.done = true;
    this.ig.tasks = this.ig.tasks.filter((x) => x !== t);
  }

  /** Tamamlanma ve yolcu sayısı değişimi (binen/inen) kontrolü */
  _check() {
    const ig = this.ig;
    const ps = this.passengers();
    const un = ps.filter((n) => !n.masked);
    if (this.phase === 'announced') {
      if (!ps.length) {
        this._closeTask(this.task);
        this.task = null;
        this.phase = 'idle';
      } else if (!un.length) {
        ig.completeTask(this.task, 500, { text: 'Tüm yolcular maskeli' });
        this.task = null;
        this.phase = 'ready';
        for (const n of ps) n.happy = Math.min(1.2, (n.happy ?? 1) + 0.1);
        ig.journalNote('🎭', 'Tüm yolcular maske taktı', true);
      }
    } else if (this.phase === 'ready' && un.length) {
      // yeni yolcu bindi: görev yeniden açılır
      this.phase = 'announced';
      this._openTask(Math.max(1, (this.entry - this.ig.game.trainD) / Math.max(1, this.ig.game.speed)));
    } else if (this.phase === 'collect') {
      // biyom geride: takılı maskeler toplanıp koliye geri dolar
      const worn = ps.filter((n) => n.masked).length;
      if (!worn && !this.hand) {
        ig.completeTask(this.collectTask, 300, { text: 'Maskeler koliye döndü' });
        this.collectTask = null;
        this.phase = 'idle';
        ig.journalNote('🎭', 'Maskeler toplandı, koli doldu', true);
        ig.popup('Tüm maskeler toplandı', 'hint');
      }
    } else if (this.phase === 'biome') {
      if (un.length && !this.trouble) this.trouble = ig.addTask('maskTrouble', {}, 9999);
      else if (!un.length && this.trouble) {
        ig.completeTask(this.trouble, 250, { text: 'Yolcular rahat nefes alıyor' });
        this.trouble = null;
        for (const n of ps) n.happy = Math.min(1.2, (n.happy ?? 1) + 0.1);
      }
    }
  }

  _enter() {
    const ig = this.ig;
    const un = this.unmasked();
    if (this.task) {
      ig.failTask(this.task, 'Okyanus biyomuna maskesiz girildi');
      this.task = null;
    }
    this._closeTask(this.collectTask);
    this.collectTask = null;
    const announced = this.phase === 'announced' || this.phase === 'ready';
    this.phase = 'biome';
    this.announcedFor = this.entry ?? this.announcedFor;
    if (un.length) {
      ig.popup('Maskesiz yolcular öksürüyor! Maske tak', 'warn');
      ig.journalNote('🤧', `${un.length} yolcu maskesiz okyanusa girdi`, false);
      if (announced) for (const n of un) n.happy = (n.happy ?? 1) - 0.3;
      for (const n of un) ig.moodBubble(n, '🤧', 5);
      ig.game.sfx.voice({ pitch: 0.9, syllables: 4 });
    } else {
      ig.popup('Herkes maskeli — okyanusta rahat nefes alıyorlar', 'hint');
    }
    this._check();
  }

  /** Biyomdan çıkınca "Maskeleri topla" görevi: takılı maskeler yolculardan alınıp koliye doldurulur */
  _exit() {
    const ig = this.ig;
    this._closeTask(this.trouble);
    this.trouble = null;
    const m = ig.npcs.some((n) => n.masked);
    for (const n of ig.npcs) {
      const map = n.bubble.material.map;
      if (!n.masked && !n.request && !n.ticketPending && !(n.moodT > 0) && n.bubble.visible && map === ig._bubble('🤧')) n.bubble.visible = false;
    }
    this.entry = null;
    if (m || this.hand) {
      this.phase = 'collect';
      this.collectTask = ig.addTask('maskCollect', {}, 9999);
      ig.popup('Okyanus geride kaldı — maskeleri topla ve koliye doldur', 'big');
      ig.journalNote('🎭', 'Okyanus geride kaldı: maskeler toplanacak', false);
    } else {
      this.phase = 'idle';
      ig.popup('Okyanus geride kaldı', 'hint');
    }
  }

  /** Maskeli yolcuya E: maskeyi al (elde en fazla 3); koliye E ile boşalt */
  collect(n) {
    const ig = this.ig;
    const h = ig.held?.type;
    if (!n.masked || (h && h !== 'mask')) return false;
    if (this.hand >= MASK.handMax) {
      ig.popup(`Elin dolu: önce maskeleri koliye bırak`, 'hint');
      ig.game.sfx.invalid();
      return true;
    }
    n.masked = false;
    n.figure.userData.setMask?.(false);
    if (n.bubble.material.map === ig._bubble('🎭') && !n.request && !n.ticketPending) n.bubble.visible = false;
    this.hand++;
    ig.setHeld('mask');
    this.refreshHud();
    ig.game.sfx.ui({ kind: 'click' });
    ig.popup(`${n.name}: "Buyurun, maskeniz."`, 'hint');
    this._check();
    return true;
  }

  /** Koli başında E: elindeki maskeleri koliye boşalt */
  deposit() {
    const ig = this.ig;
    this.crate += this.hand;
    this.hand = 0;
    ig.setHeld(null);
    this.syncCrate();
    this.refreshHud();
    ig.game.sfx.ui({ kind: 'back' });
    this._check();
  }

  /** Okyanusta maskesiz yolcular zaman zaman öksürür ve morali düşer */
  _cough(dt) {
    this.coughT -= dt;
    if (this.coughT > 0) return;
    this.coughT = MASK.coughEvery;
    const un = this.unmasked().filter((n) => n.holder.visible);
    if (!un.length) return;
    const n = un[Math.floor(Math.random() * un.length)];
    n.happy = (n.happy ?? 1) - 0.04;
    this.ig.moodBubble(n, '🤧', 3);
    this.ig.game.sfx.voice({ pitch: (n.voicePitch || 1) * 1.15, syllables: 2 });
  }

  /** Görev sürerken balonlar: maskeli ✅, okyanusta maskesiz 🤧 (yalnızca o yolcunun balonunda; isteği olanlar öncelikli) */
  _bubbles() {
    const ig = this.ig;
    for (const n of ig.npcs) {
      if (n.ghost || n.leaving || n.request || n.ticketPending || n.moodT > 0 || !n.holder.visible) continue;
      const icon = n.masked ? (this.phase === 'collect' ? '🎭' : '✅') : this.phase === 'biome' ? '🤧' : null;
      if (!icon) continue;
      if (n.bubble.material.map !== ig._bubble(icon)) {
        n.bubble.material.map = ig._bubble(icon);
        n.bubble.material.needsUpdate = true;
      }
      n.bubble.visible = true;
      n.bubble.position.y = 1.85 + Math.sin(n.phase * 2.5) * 0.04;
    }
  }

  /** Takma animasyonu: maske eğri bir yolla yüze uzanır; yolcu başını hafifçe öne eğer */
  _animate(dt) {
    for (const n of this.ig.npcs) {
      const a = n.maskAnim;
      if (!a) continue;
      a.t += dt;
      const k = Math.min(1, a.t / MASK.flyT);
      const e = k * k * (3 - 2 * k);
      const node = n.figure.userData.maskNode?.();
      if (node) {
        node.getWorldPosition(_b);
        n.view.group.worldToLocal(_b);
        _c.copy(a.from).lerp(_b, e);
        _c.y += Math.sin(k * Math.PI) * 0.12; // hafif kavis
        a.mesh.position.copy(_c);
        a.mesh.rotation.y = Math.PI * (1 - e) + n.holder.rotation.y * e;
      }
      // baş eğme: öne doğru yumuşak bir çan eğrisi
      const tilt = Math.sin(Math.min(1, a.t / MASK.totalT) * Math.PI) * 0.14;
      if (!n.act || n.act.phase === 'sit' || !n.act.scolded) n.figure.rotation.x = tilt;
      if (a.t >= MASK.flyT && !a.done) {
        a.done = true;
        n.figure.userData.setMask?.(true);
        a.mesh.visible = false;
      }
      if (a.t >= MASK.totalT) this._finishApply(n);
    }
  }

  // ---------------------------------------------------------------- kayıt (v2)
  pack() {
    return { crate: this.crate + this.hand, phase: this.phase === 'idle' ? 'idle' : this.phase, entry: this.entry, announcedFor: this.announcedFor };
  }

  unpack(s) {
    if (!s) return;
    this.crate = Math.max(0, s.crate ?? MASK.crateStart);
    this.hand = 0;
    this.announcedFor = s.announcedFor ?? null;
    this.entry = s.entry ?? null;
    this.phase = ['announced', 'ready', 'biome', 'collect'].includes(s.phase) ? s.phase : 'idle';
    if (this.phase === 'collect') this.collectTask = this.ig.addTask('maskCollect', {}, 9999);
    if (this.phase === 'announced' || this.phase === 'ready') {
      this.phase = 'announced'; // görev açılır; tüm yolcular maskeli ise _check 'ready'ye geçirir
      this._openTask(Math.max(1, (this.entry - this.ig.game.trainD) / Math.max(1, this.ig.game.speed || 1)));
    }
    this.syncCrate();
    this.refreshHud();
  }
}
