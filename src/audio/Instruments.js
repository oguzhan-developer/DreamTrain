// Web Audio ile sentezlenen enstrümanlar. Her fonksiyon tek bir notayı planlar ve kendi düğümlerini temizler.
// imza: (ctx, dest, time, midi, dur, vel, noise) — dur saniye, vel 0..1

export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function env(g, t, { a = 0.01, d = 0.2, s = 0.6, r = 0.3, peak = 1, dur = 0.5 }) {
  const p = g.gain;
  p.cancelScheduledValues(t);
  p.setValueAtTime(0.0001, t);
  p.linearRampToValueAtTime(peak, t + a);
  p.setTargetAtTime(peak * s, t + a, d / 3);
  const end = t + Math.max(dur, a + 0.01);
  p.setTargetAtTime(0.0001, end, r / 4);
  return end + r * 1.5;
}

function decay(g, t, peak, len, a = 0.004) {
  const p = g.gain;
  p.setValueAtTime(0.0001, t);
  p.linearRampToValueAtTime(peak, t + a);
  p.exponentialRampToValueAtTime(0.0001, t + a + len);
  return t + a + len + 0.05;
}

function osc(ctx, type, freq, t, stop, dest, detune = 0) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (detune) o.detune.setValueAtTime(detune, t);
  o.connect(dest);
  o.start(t);
  o.stop(stop);
  return o;
}

function gainNode(ctx, dest, v = 1) {
  const g = ctx.createGain();
  g.gain.value = v;
  g.connect(dest);
  return g;
}

function lowpass(ctx, dest, f, q = 0.7) {
  const b = ctx.createBiquadFilter();
  b.type = 'lowpass';
  b.frequency.value = f;
  b.Q.value = q;
  b.connect(dest);
  return b;
}

function noiseSrc(ctx, buf, t, stop, dest) {
  const s = ctx.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  s.loopStart = Math.random() * 1.5;
  s.connect(dest);
  s.start(t, Math.random() * 1.5);
  s.stop(stop);
  return s;
}

function vibrato(ctx, t, stop, targets, rate = 5.2, cents = 9, delay = 0.25) {
  const lfo = ctx.createOscillator();
  lfo.frequency.value = rate;
  const lg = ctx.createGain();
  lg.gain.setValueAtTime(0, t);
  lg.gain.linearRampToValueAtTime(cents, t + delay + 0.2);
  lfo.connect(lg);
  for (const o of targets) lg.connect(o.detune);
  lfo.start(t);
  lfo.stop(stop);
}

export const INSTRUMENTS = {
  piano(ctx, dest, t, m, dur, vel) {
    const f = mtof(m);
    const len = 1.2 + Math.max(0, 72 - m) * 0.06;
    const lp = lowpass(ctx, dest, 1400 + vel * 3200);
    lp.frequency.setTargetAtTime(700 + vel * 600, t + 0.05, 0.4);
    const g = gainNode(ctx, lp, 0);
    const end = decay(g, t, 0.32 * vel, Math.min(len, dur + 0.9));
    osc(ctx, 'triangle', f, t, end, g);
    const g2 = gainNode(ctx, g, 0.35);
    osc(ctx, 'sine', f * 2, t, end, g2, 3);
    const g3 = gainNode(ctx, g, 0.12);
    osc(ctx, 'sine', f * 3, t, end, g3, -4);
  },
  epiano(ctx, dest, t, m, dur, vel) {
    const f = mtof(m);
    const g = gainNode(ctx, dest, 0);
    const end = decay(g, t, 0.3 * vel, Math.min(2.2, dur + 1));
    const car = osc(ctx, 'sine', f, t, end, g);
    const mod = ctx.createOscillator();
    mod.frequency.value = f;
    const mg = ctx.createGain();
    mg.gain.setValueAtTime(f * 1.4 * vel, t);
    mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.8);
    mod.connect(mg).connect(car.frequency);
    mod.start(t);
    mod.stop(end);
  },
  harp(ctx, dest, t, m, dur, vel) {
    const f = mtof(m);
    const lp = lowpass(ctx, dest, 5000);
    lp.frequency.setTargetAtTime(1200, t + 0.02, 0.3);
    const g = gainNode(ctx, lp, 0);
    const end = decay(g, t, 0.3 * vel, 1.6, 0.002);
    osc(ctx, 'triangle', f, t, end, g);
    const g2 = gainNode(ctx, g, 0.25);
    osc(ctx, 'sine', f * 2, t, end, g2);
  },
  pluck(ctx, dest, t, m, dur, vel) {
    const f = mtof(m);
    const lp = lowpass(ctx, dest, 3200, 2);
    lp.frequency.setValueAtTime(3600, t);
    lp.frequency.exponentialRampToValueAtTime(380, t + 0.35);
    const g = gainNode(ctx, lp, 0);
    const end = decay(g, t, 0.22 * vel, 0.9, 0.002);
    osc(ctx, 'sawtooth', f, t, end, g);
    osc(ctx, 'square', f * 0.5, t, end, gainNode(ctx, g, 0.2));
  },
  pad(ctx, dest, t, m, dur, vel) {
    const f = mtof(m);
    const lp = lowpass(ctx, dest, 900 + vel * 700, 0.5);
    const g = gainNode(ctx, lp, 0);
    const end = env(g, t, { a: 0.7, d: 1, s: 0.85, r: 1.4, peak: 0.075 * vel, dur });
    osc(ctx, 'sawtooth', f, t, end, g, -8);
    osc(ctx, 'sawtooth', f, t, end, g, 8);
    osc(ctx, 'triangle', f / 2, t, end, gainNode(ctx, g, 0.7));
  },
  strings(ctx, dest, t, m, dur, vel) {
    const f = mtof(m);
    const lp = lowpass(ctx, dest, 2400);
    const g = gainNode(ctx, lp, 0);
    const end = env(g, t, { a: 0.28, d: 0.5, s: 0.9, r: 0.7, peak: 0.065 * vel, dur });
    const o = [osc(ctx, 'sawtooth', f, t, end, g, -6), osc(ctx, 'sawtooth', f, t, end, g, 5), osc(ctx, 'sawtooth', f * 2, t, end, gainNode(ctx, g, 0.25), 2)];
    vibrato(ctx, t, end, o, 5, 8, 0.3);
  },
  cello(ctx, dest, t, m, dur, vel) {
    const f = mtof(m);
    const lp = lowpass(ctx, dest, 1300, 1.2);
    const g = gainNode(ctx, lp, 0);
    const end = env(g, t, { a: 0.14, d: 0.4, s: 0.8, r: 0.5, peak: 0.13 * vel, dur });
    const o = [osc(ctx, 'sawtooth', f, t, end, g), osc(ctx, 'square', f, t, end, gainNode(ctx, g, 0.25), 4)];
    vibrato(ctx, t, end, o, 5.5, 12, 0.2);
  },
  choir(ctx, dest, t, m, dur, vel) {
    const f = mtof(m);
    const out = gainNode(ctx, dest, 0);
    const end = env(out, t, { a: 0.5, d: 0.6, s: 0.9, r: 1, peak: 0.12 * vel, dur });
    // formant filtreleri ("aa")
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.value = 730;
    f1.Q.value = 6;
    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.value = 1150;
    f2.Q.value = 8;
    f1.connect(out);
    f2.connect(out);
    const o = [osc(ctx, 'sawtooth', f, t, end, f1, -5), osc(ctx, 'sawtooth', f, t, end, f2, 6), osc(ctx, 'sawtooth', f, t, end, f1, 12)];
    vibrato(ctx, t, end, o, 4.6, 10, 0.3);
  },
  flute(ctx, dest, t, m, dur, vel, noise) {
    const f = mtof(m);
    const g = gainNode(ctx, dest, 0);
    const end = env(g, t, { a: 0.06, d: 0.2, s: 0.85, r: 0.25, peak: 0.16 * vel, dur });
    const o = [osc(ctx, 'sine', f, t, end, g), osc(ctx, 'triangle', f * 2, t, end, gainNode(ctx, g, 0.08))];
    vibrato(ctx, t, end, o, 5.6, 14, 0.18);
    if (noise) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f * 2;
      bp.Q.value = 2;
      const ng = gainNode(ctx, dest, 0);
      bp.connect(ng);
      decay(ng, t, 0.05 * vel, 0.18);
      noiseSrc(ctx, noise, t, t + 0.3, bp);
    }
  },
  bass(ctx, dest, t, m, dur, vel) {
    const f = mtof(m);
    const lp = lowpass(ctx, dest, 520);
    const g = gainNode(ctx, lp, 0);
    const end = env(g, t, { a: 0.01, d: 0.3, s: 0.6, r: 0.15, peak: 0.32 * vel, dur });
    osc(ctx, 'sine', f, t, end, g);
    osc(ctx, 'sawtooth', f, t, end, gainNode(ctx, g, 0.3));
  },
  synthBass(ctx, dest, t, m, dur, vel) {
    const f = mtof(m);
    const lp = lowpass(ctx, dest, 1800, 7);
    lp.frequency.setValueAtTime(2200, t);
    lp.frequency.exponentialRampToValueAtTime(180, t + 0.25);
    const g = gainNode(ctx, lp, 0);
    const end = env(g, t, { a: 0.005, d: 0.15, s: 0.5, r: 0.1, peak: 0.26 * vel, dur });
    osc(ctx, 'sawtooth', f, t, end, g);
    osc(ctx, 'square', f / 2, t, end, gainNode(ctx, g, 0.4));
  },
  arp(ctx, dest, t, m, dur, vel) {
    const f = mtof(m);
    const lp = lowpass(ctx, dest, 4000, 4);
    lp.frequency.setValueAtTime(5200, t);
    lp.frequency.exponentialRampToValueAtTime(700, t + 0.18);
    const g = gainNode(ctx, lp, 0);
    const end = decay(g, t, 0.13 * vel, Math.min(0.5, dur + 0.25), 0.002);
    osc(ctx, 'square', f, t, end, g);
    osc(ctx, 'sawtooth', f, t, end, g, 7);
  },
  lead(ctx, dest, t, m, dur, vel) {
    const f = mtof(m);
    const lp = lowpass(ctx, dest, 3200, 1.5);
    const g = gainNode(ctx, lp, 0);
    const end = env(g, t, { a: 0.02, d: 0.25, s: 0.7, r: 0.3, peak: 0.1 * vel, dur });
    const o = [osc(ctx, 'sawtooth', f, t, end, g, -7), osc(ctx, 'sawtooth', f, t, end, g, 7)];
    vibrato(ctx, t, end, o, 6, 12, 0.25);
  },
  bell(ctx, dest, t, m, dur, vel) {
    const f = mtof(m);
    const g = gainNode(ctx, dest, 0);
    const end = decay(g, t, 0.16 * vel, 2.6, 0.002);
    const car = osc(ctx, 'sine', f, t, end, g);
    const mod = ctx.createOscillator();
    mod.frequency.value = f * 3.5;
    const mg = ctx.createGain();
    mg.gain.setValueAtTime(f * 2.2, t);
    mg.gain.exponentialRampToValueAtTime(f * 0.02, t + 1.6);
    mod.connect(mg).connect(car.frequency);
    mod.start(t);
    mod.stop(end);
  },
  musicBox(ctx, dest, t, m, dur, vel) {
    const f = mtof(m);
    const g = gainNode(ctx, dest, 0);
    const end = decay(g, t, 0.16 * vel, 0.9, 0.001);
    osc(ctx, 'sine', f, t, end, g);
    osc(ctx, 'sine', f * 4.02, t, end, gainNode(ctx, g, 0.18));
    osc(ctx, 'sine', f * 2, t, end, gainNode(ctx, g, 0.3));
  },
  marimba(ctx, dest, t, m, dur, vel) {
    const f = mtof(m);
    const g = gainNode(ctx, dest, 0);
    const end = decay(g, t, 0.3 * vel, 0.55, 0.002);
    osc(ctx, 'sine', f, t, end, g);
    const g2 = gainNode(ctx, dest, 0);
    decay(g2, t, 0.12 * vel, 0.07, 0.001);
    osc(ctx, 'sine', f * 4, t, t + 0.12, g2);
  },
  toyPiano(ctx, dest, t, m, dur, vel) {
    const f = mtof(m);
    const g = gainNode(ctx, dest, 0);
    const end = decay(g, t, 0.12 * vel, 0.45, 0.001);
    osc(ctx, 'square', f, t, end, gainNode(ctx, g, 0.35));
    osc(ctx, 'sine', f * 3.01, t, end, gainNode(ctx, g, 0.5));
    osc(ctx, 'sine', f, t, end, g);
  },
  glass(ctx, dest, t, m, dur, vel) {
    const f = mtof(m);
    const g = gainNode(ctx, dest, 0);
    const end = decay(g, t, 0.13 * vel, 1.8, 0.003);
    osc(ctx, 'sine', f, t, end, g);
    osc(ctx, 'sine', f * 2.76, t, end, gainNode(ctx, g, 0.35));
    osc(ctx, 'sine', f * 5.4, t, end, gainNode(ctx, g, 0.12));
  },
  kalimba(ctx, dest, t, m, dur, vel) {
    const f = mtof(m);
    const g = gainNode(ctx, dest, 0);
    const end = decay(g, t, 0.22 * vel, 0.9, 0.001);
    osc(ctx, 'sine', f, t, end, g);
    const g2 = gainNode(ctx, dest, 0);
    decay(g2, t, 0.08 * vel, 0.12, 0.001);
    osc(ctx, 'sine', f * 5.4, t, t + 0.2, g2);
  },
  // ------------------------------------------------ vurmalılar (midi = ton ipucu)
  kick(ctx, dest, t, m, dur, vel) {
    const g = gainNode(ctx, dest, 0);
    const end = decay(g, t, 0.55 * vel, 0.42, 0.002);
    const o = osc(ctx, 'sine', 150, t, end, g);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
  },
  snare(ctx, dest, t, m, dur, vel, noise) {
    const g = gainNode(ctx, dest, 0);
    decay(g, t, 0.16 * vel, 0.12, 0.001);
    osc(ctx, 'triangle', 190, t, t + 0.2, g);
    if (noise) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'highpass';
      bp.frequency.value = 1500;
      const ng = gainNode(ctx, dest, 0);
      bp.connect(ng);
      decay(ng, t, 0.22 * vel, 0.16, 0.001);
      noiseSrc(ctx, noise, t, t + 0.25, bp);
    }
  },
  clap(ctx, dest, t, m, dur, vel, noise) {
    if (!noise) return;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 1.2;
    const ng = gainNode(ctx, dest, 0);
    bp.connect(ng);
    for (let i = 0; i < 3; i++) {
      ng.gain.setValueAtTime(0.22 * vel, t + i * 0.012);
      ng.gain.exponentialRampToValueAtTime(0.01, t + i * 0.012 + 0.01);
    }
    ng.gain.setValueAtTime(0.2 * vel, t + 0.036);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    noiseSrc(ctx, noise, t, t + 0.25, bp);
  },
  hat(ctx, dest, t, m, dur, vel, noise) {
    if (!noise) return;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7500;
    const ng = gainNode(ctx, dest, 0);
    hp.connect(ng);
    decay(ng, t, 0.09 * vel, dur > 0.2 ? 0.22 : 0.045, 0.001);
    noiseSrc(ctx, noise, t, t + 0.3, hp);
  },
  shaker(ctx, dest, t, m, dur, vel, noise) {
    if (!noise) return;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 5200;
    bp.Q.value = 1.5;
    const ng = gainNode(ctx, dest, 0);
    bp.connect(ng);
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.linearRampToValueAtTime(0.08 * vel, t + 0.03);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    noiseSrc(ctx, noise, t, t + 0.15, bp);
  },
  tom(ctx, dest, t, m, dur, vel) {
    const f = mtof(m || 50);
    const g = gainNode(ctx, dest, 0);
    const end = decay(g, t, 0.35 * vel, 0.35, 0.002);
    const o = osc(ctx, 'sine', f * 1.6, t, end, g);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.12);
  },
  tabla(ctx, dest, t, m, dur, vel, noise) {
    const f = mtof(m || 62);
    const g = gainNode(ctx, dest, 0);
    const end = decay(g, t, 0.25 * vel, 0.28, 0.001);
    const o = osc(ctx, 'sine', f * 1.15, t, end, g);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
    if (noise) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2500;
      const ng = gainNode(ctx, dest, 0);
      bp.connect(ng);
      decay(ng, t, 0.06 * vel, 0.02, 0.001);
      noiseSrc(ctx, noise, t, t + 0.05, bp);
    }
  },
  frameDrum(ctx, dest, t, m, dur, vel, noise) {
    const g = gainNode(ctx, dest, 0);
    const end = decay(g, t, 0.4 * vel, 0.45, 0.002);
    const o = osc(ctx, 'sine', 95, t, end, g);
    o.frequency.exponentialRampToValueAtTime(58, t + 0.2);
    if (noise) {
      const lp = lowpass(ctx, dest, 900);
      const ng = gainNode(ctx, lp, 0);
      decay(ng, t, 0.1 * vel, 0.12, 0.001);
      noiseSrc(ctx, noise, t, t + 0.2, ng);
    }
  },
  taiko(ctx, dest, t, m, dur, vel) {
    const g = gainNode(ctx, dest, 0);
    const end = decay(g, t, 0.6 * vel, 0.9, 0.003);
    const o = osc(ctx, 'sine', 80, t, end, g);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.4);
  },
  tick(ctx, dest, t, m, dur, vel) {
    const g = gainNode(ctx, dest, 0);
    decay(g, t, 0.08 * vel, 0.02, 0.0005);
    osc(ctx, 'square', m ? mtof(m) : 2600, t, t + 0.05, g);
  },
  rim(ctx, dest, t, m, dur, vel) {
    const g = gainNode(ctx, dest, 0);
    decay(g, t, 0.14 * vel, 0.04, 0.0005);
    osc(ctx, 'triangle', 820, t, t + 0.08, g);
  },
};

export const INSTRUMENT_NAMES = Object.keys(INSTRUMENTS);
