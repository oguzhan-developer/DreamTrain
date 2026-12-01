// Yıldız Garı Seferi — sefer, perde ve mühür motoru (saf mantık, Three.js bağımsız).
// Bir sefer 3 perdedir; her perdenin sonunda Rüya Sınavı, 3. perdeden sonra Yıldızlar Garı (zafer).
// İlk zaferden sonra 'endless' (Sonsuz Gece) modunda sınavlar döngüde sürer.

export const EXP_STATE = {
  TRAVELING: 'TRAVELING',
  TRIAL_APPROACHING: 'TRIAL_APPROACHING',
  TRIAL_ACTIVE: 'TRIAL_ACTIVE',
  ACT_COMPLETE: 'ACT_COMPLETE',
  VICTORY: 'VICTORY',
};

export const SEAL_TYPES = ['gonul', 'kesif', 'ustalik'];
export const SEALS_REQUIRED = 3;
export const APPROACH_DIST = 400; // sınav duyurusundan başlangıcına (m)
export const RETRY_DIST = 1200; // başarısız sınavdan sonra yeniden deneme (m)
export const ACT_COMPLETE_TIME = 3; // ödül/geçiş anı (sn)
export const ENDLESS_TRIAL_EVERY = 6000; // Sonsuz Gece'de sınav aralığı (m)

export const ACTS = [
  { id: 'uyanis', name: 'Uyanış Hattı', roman: 'I', dist: 4200, trial: 'nightmare_fog' },
  { id: 'yanki', name: 'Yankı Hattı', roman: 'II', dist: 4800, trial: 'storm_leviathan' },
  { id: 'kozmik', name: 'Kozmik Hat', roman: 'III', dist: 5400, trial: 'cosmic_finale' },
];

const emptySeals = () => ({ gonul: 0, kesif: 0, ustalik: 0 });
const emptyCounters = () => ({ perfectStreak: 0, perfectDishes: 0, hitSinceStop: false });

export class ExpeditionSystem {
  constructor({ mode = 'campaign', startD = 0, startTime = 0 } = {}) {
    this.reset({ mode, startD, startTime });
  }

  reset({ mode = 'campaign', startD = 0, startTime = 0 } = {}) {
    this.mode = mode;
    this.act = 0;
    this.state = EXP_STATE.TRAVELING;
    this.actStartD = startD;
    this.actDist = 0;
    this.seals = emptySeals();
    this.bonusSeals = 0;
    this.trialRetryAt = null;
    this.approachLeft = 0;
    this.completeT = 0;
    this.lastTrialPassed = null;
    this.counters = emptyCounters();
    this.history = [];
    this.stats = { startTime, routes: [], relics: [], victoryTime: null };
    this.lastD = startD;
  }

  get actInfo() {
    return ACTS[Math.min(this.act, ACTS.length - 1)];
  }

  /** Bu perdede toplam mühür (bonus dahil, en fazla gerekli sayı kadar sayılır) */
  get sealCount() {
    return Math.min(SEALS_REQUIRED, this.seals.gonul + this.seals.kesif + this.seals.ustalik + this.bonusSeals);
  }

  /** HUD/kabin için sıralı mühür listesi: ['gonul','ustalik',null] gibi (bonus = 'bonus') */
  sealSlots() {
    const out = [];
    for (const t of SEAL_TYPES) for (let i = 0; i < this.seals[t]; i++) out.push(t);
    for (let i = 0; i < this.bonusSeals; i++) out.push('bonus');
    while (out.length < SEALS_REQUIRED) out.push(null);
    return out.slice(0, SEALS_REQUIRED);
  }

  get trialId() {
    return this.actInfo.trial;
  }

  /** Mühür ekle. Dönüş: eklendiyse true. Yalnızca yolculukta (sınav yaklaşırken de) mühür toplanır. */
  addSeal(type) {
    if (!SEAL_TYPES.includes(type) && type !== 'bonus') return false;
    if (this.state !== EXP_STATE.TRAVELING && this.state !== EXP_STATE.TRIAL_APPROACHING) return false;
    if (this.sealCount >= SEALS_REQUIRED) return false;
    if (type === 'bonus') this.bonusSeals++;
    else this.seals[type]++;
    return true;
  }

  // ------------------------------------------------------------------ ustalık sayaçları
  /** Oyun olaylarını besler; ustalık mührü kazanılırsa 'ustalik' döner */
  note(event, payload = {}) {
    const c = this.counters;
    switch (event) {
      case 'switch:perfect':
        c.perfectStreak++;
        if (c.perfectStreak >= 3) {
          c.perfectStreak = 0;
          return this.addSeal('ustalik') ? 'ustalik' : null;
        }
        return null;
      case 'switch:normal':
      case 'switch:fail':
        c.perfectStreak = 0;
        return null;
      case 'dish:served':
        if (payload.grade !== 'perfect') return null;
        c.perfectDishes++;
        if (c.perfectDishes >= 2) {
          c.perfectDishes = 0;
          return this.addSeal('ustalik') ? 'ustalik' : null;
        }
        return null;
      case 'hit':
        c.hitSinceStop = true;
        return null;
      case 'stop:arrive': {
        // durak arası hasarsız geçiş (ilk durak hariç: payload.first)
        const clean = !payload.first && !c.hitSinceStop;
        c.hitSinceStop = false;
        if (clean) return this.addSeal('ustalik') ? 'ustalik' : null;
        return null;
      }
      default:
        return null;
    }
  }

  // ------------------------------------------------------------------ zaman/mesafe
  /**
   * Her karede çağrılır. trainD: toplam mesafe. Dönüş: olay listesi
   * ('trial:approach' | 'trial:start' | 'act:next' | 'victory').
   */
  update(dt, trainD) {
    const events = [];
    const dd = Math.max(0, trainD - this.lastD);
    this.lastD = trainD;
    switch (this.state) {
      case EXP_STATE.TRAVELING: {
        this.actDist += dd;
        const need = this.mode === 'endless' ? ENDLESS_TRIAL_EVERY : this.actInfo.dist;
        const retryOk = this.trialRetryAt == null || this.actDist >= this.trialRetryAt;
        if (retryOk && (this.sealCount >= SEALS_REQUIRED || this.actDist >= need)) {
          this.state = EXP_STATE.TRIAL_APPROACHING;
          this.approachLeft = APPROACH_DIST;
          events.push({ type: 'trial:approach', trial: this.trialId, act: this.act });
        }
        break;
      }
      case EXP_STATE.TRIAL_APPROACHING:
        this.actDist += dd;
        this.approachLeft -= dd;
        if (this.approachLeft <= 0) {
          this.state = EXP_STATE.TRIAL_ACTIVE;
          events.push({ type: 'trial:start', trial: this.trialId, act: this.act });
        }
        break;
      case EXP_STATE.TRIAL_ACTIVE:
        this.actDist += dd;
        break;
      case EXP_STATE.ACT_COMPLETE:
        this.completeT -= dt;
        if (this.completeT <= 0) {
          if (this.mode === 'campaign' && this.act >= ACTS.length - 1) {
            this.state = EXP_STATE.VICTORY;
            events.push({ type: 'victory' });
          } else {
            this._nextAct(trainD);
            events.push({ type: 'act:next', act: this.act });
          }
        }
        break;
      default:
        break;
    }
    return events;
  }

  /** Sınav bitti. passed: hedef tuttu mu. Dönüş: 'act:complete' | 'trial:retry' */
  finishTrial(passed) {
    if (this.state !== EXP_STATE.TRIAL_ACTIVE) return null;
    this.lastTrialPassed = !!passed;
    if (!passed) {
      this.state = EXP_STATE.TRAVELING;
      this.trialRetryAt = this.actDist + RETRY_DIST;
      return 'trial:retry';
    }
    this.history.push({ act: this.act, trialPassed: true, seals: this.sealSlots() });
    this.state = EXP_STATE.ACT_COMPLETE;
    this.completeT = ACT_COMPLETE_TIME;
    return 'act:complete';
  }

  _nextAct(trainD) {
    if (this.mode === 'campaign') this.act = Math.min(ACTS.length - 1, this.act + 1);
    this.state = EXP_STATE.TRAVELING;
    this.actStartD = trainD;
    this.actDist = 0;
    this.seals = emptySeals();
    this.bonusSeals = 0;
    this.trialRetryAt = null;
    this.counters = emptyCounters();
  }

  /** Zaferden sonra Sonsuz Gece: son perde temasıyla sınavlar döngüde */
  startEndless(trainD) {
    this.mode = 'endless';
    this.act = ACTS.length - 1;
    this._nextAct(trainD);
  }

  /** Test/debug: anında zafer */
  forceVictory(now = 0) {
    this.act = ACTS.length - 1;
    this.state = EXP_STATE.VICTORY;
    this.stats.victoryTime = now;
  }

  /** Test/debug: sınavı hemen başlat (perde seçilebilir: 0..2) */
  forceTrial(act = this.act) {
    this.act = Math.max(0, Math.min(ACTS.length - 1, act));
    this.state = EXP_STATE.TRIAL_ACTIVE;
    return this.trialId;
  }

  recordRoute(route) {
    this.stats.routes.push(route);
  }

  recordRelic(id) {
    if (!this.stats.relics.includes(id)) this.stats.relics.push(id);
  }

  // ------------------------------------------------------------------ kayıt
  serialize() {
    return {
      v: 1,
      mode: this.mode,
      act: this.act,
      // sınav ortasında kaydedilmez (kayıt durakta alınır); güvenlik için yolculuğa döndür
      state: this.state === EXP_STATE.TRIAL_ACTIVE || this.state === EXP_STATE.TRIAL_APPROACHING ? EXP_STATE.TRAVELING : this.state,
      actDist: this.actDist,
      seals: { ...this.seals },
      bonusSeals: this.bonusSeals,
      trialRetryAt: this.trialRetryAt,
      counters: { ...this.counters },
      history: this.history.map((h) => ({ ...h, seals: h.seals.slice() })),
      stats: { ...this.stats, routes: this.stats.routes.slice(), relics: this.stats.relics.slice() },
    };
  }

  /** Kayıttan kur. Geçersiz/eksik kayıt varsayılan seferi başlatır. trainD: kaydın mesafesi */
  deserialize(d, trainD = 0) {
    this.reset({ startD: trainD });
    if (!d || typeof d !== 'object' || d.v !== 1) return this;
    this.mode = d.mode === 'endless' ? 'endless' : 'campaign';
    this.act = Math.max(0, Math.min(ACTS.length - 1, d.act | 0));
    this.state = Object.values(EXP_STATE).includes(d.state) ? d.state : EXP_STATE.TRAVELING;
    this.actDist = Number(d.actDist) || 0;
    this.actStartD = trainD - this.actDist;
    for (const t of SEAL_TYPES) this.seals[t] = Math.max(0, d.seals?.[t] | 0);
    this.bonusSeals = Math.max(0, d.bonusSeals | 0);
    this.trialRetryAt = d.trialRetryAt ?? null;
    this.counters = { ...emptyCounters(), ...(d.counters || {}) };
    this.history = Array.isArray(d.history) ? d.history : [];
    this.stats = { ...this.stats, ...(d.stats || {}) };
    this.lastD = trainD;
    return this;
  }
}
