// MUSIC DIRECTOR — biyoma göre müzik seçimi (Shuffle Bag), tekrar önleme, crossfade ve dinamik katmanlar.
import { TRACKS, ENCOUNTER_MUSIC } from './MusicLibrary.js';
import { TrackPlayer } from './Sequencer.js';
import { ShuffleBag } from './ShuffleBag.js';
import { getBiomeData } from '../config/biomeConfig.js';

const LOOKAHEAD = 0.18;

export class MusicDirector {
  constructor(audio, rng, bus = null) {
    this.audio = audio;
    this.rng = rng;
    this.bus = bus;
    this.bags = new Map();
    this.players = []; // { player, gain, id, fadingOut }
    this.current = null;
    this.history = [];
    this.intensity = 0.3;
    this.danger = 0;
    this.override = null; // karşılaşma müziği
    this.baseTrack = null;
    this.paused = false;
  }

  /** Biyomun parça havuzu */
  poolFor(biomeId) {
    const data = getBiomeData(biomeId);
    return (data?.music || []).filter((id) => TRACKS[id]);
  }

  /** Bir sonraki parçayı seç (saf mantık; testlerde de kullanılır). */
  pickForBiome(biomeId) {
    if (!this.bags.has(biomeId)) this.bags.set(biomeId, new ShuffleBag(this.poolFor(biomeId), this.rng));
    const last = this.history[this.history.length - 1] || null;
    return this.bags.get(biomeId).nextExcept(last);
  }

  playForBiome(biomeId, fade = 4.5) {
    const id = this.pickForBiome(biomeId);
    if (!id) return null;
    this.baseTrack = id;
    if (!this.override) this.play(id, fade);
    return id;
  }

  /** Belirli parçayı crossfade ile başlat. */
  play(id, fade = 4) {
    const track = TRACKS[id];
    if (!track) return;
    this.history.push(id);
    if (this.history.length > 30) this.history.shift();
    this.bus?.emit('music:track', { id, name: track.name });
    if (!this.audio.ready) {
      this.current = { id, pending: true };
      return;
    }
    const ctx = this.audio.ctx;
    const t = ctx.currentTime + 0.05;
    for (const p of this.players) {
      if (p.fadingOut) continue;
      p.fadingOut = true;
      p.gain.gain.cancelScheduledValues(t);
      p.gain.gain.setValueAtTime(p.gain.gain.value, t);
      p.gain.gain.linearRampToValueAtTime(0.0001, t + fade);
      p.player.stop(t + fade);
      p.endAt = t + fade + 3;
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(track.gain ?? 0.9, t + fade);
    gain.connect(this.audio.musicBus);
    const player = new TrackPlayer(this.audio, track, gain);
    player.start(t + 0.02);
    const entry = { player, gain, id, fadingOut: false };
    this.players.push(entry);
    this.current = entry;
    this._applyLayers(0.1);
  }

  /** Karşılaşma müziği (biyom müziğini geçici olarak değiştirir). */
  playEncounter(encounterId) {
    const id = ENCOUNTER_MUSIC[encounterId];
    if (!id) return;
    this.override = id;
    this.play(id, 2.5);
  }

  endEncounter() {
    if (!this.override) return;
    this.override = null;
    if (this.baseTrack) this.play(this.baseTrack, 3.5);
  }

  playMenu() {
    this.override = null;
    this.play('menu', 2.5);
  }

  playGameOver() {
    this.override = null;
    this.play('gameover', 1.5);
  }

  stopAll(fade = 1.5) {
    if (!this.audio.ready) return;
    const t = this.audio.ctx.currentTime;
    for (const p of this.players) {
      p.fadingOut = true;
      p.gain.gain.cancelScheduledValues(t);
      p.gain.gain.setValueAtTime(p.gain.gain.value, t);
      p.gain.gain.linearRampToValueAtTime(0.0001, t + fade);
      p.player.stop(t + fade);
      p.endAt = t + fade + 2;
    }
    this.current = null;
  }

  /** intensity: combo/olay yoğunluğu 0..1, danger: tehlike 0..1 */
  setIntensity(intensity, danger = this.danger) {
    const changed = Math.abs(intensity - this.intensity) > 0.04 || Math.abs(danger - this.danger) > 0.04;
    this.intensity = intensity;
    this.danger = danger;
    if (changed) this._applyLayers(1.2);
  }

  _applyLayers(tc) {
    const c = this.current;
    if (!c || !c.player || !this.audio.ready) return;
    const i = this.intensity;
    const dg = this.danger;
    const gains = [1, 0.55 + 0.45 * Math.max(i, dg), 0.75 + 0.25 * i, Math.max(0, Math.min(1, (i - 0.25) * 1.6 + dg * 0.6))];
    c.player.setLayerGains(gains, this.audio.ctx.currentTime, tc);
  }

  update() {
    if (!this.audio.ready) return;
    if (this.current && this.current.pending) {
      const id = this.current.id;
      this.current = null;
      this.history.pop();
      this.play(id, 2);
    }
    const now = this.audio.ctx.currentTime;
    for (let i = this.players.length - 1; i >= 0; i--) {
      const p = this.players[i];
      p.player.schedule(now + LOOKAHEAD);
      if (p.fadingOut && now > p.endAt) {
        p.player.dispose();
        try {
          p.gain.disconnect();
        } catch {
          /* yok */
        }
        this.players.splice(i, 1);
      }
    }
  }
}
