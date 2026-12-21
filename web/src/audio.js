/* Soundtrack and sound effects — synthesised live with Web Audio, no audio files.
 *
 * Instruments are modelled rather than beeped: plucked strings use Karplus-Strong (a real
 * string simulation: lyre, oud, harp, santur, koto), the lead is a breathy flute with
 * vibrato, the bed is a detuned string ensemble, and the percussion is frame drums and
 * shakers. Each civilization has its own mode and instruments. The music is a pure, seeded
 * event generator (CAW.music.bar) so it can also be rendered offline for tests.          */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  /* ---------------------------------------------------------------- score */
  const MODES = {
    rome:    { root: 146.83, scale: [0, 2, 3, 5, 7, 9, 10], name: 'Dorian' },
    egypt:   { root: 164.81, scale: [0, 1, 4, 5, 7, 8, 10], name: 'Phrygian dominant' },
    celts:   { root: 130.81, scale: [0, 2, 3, 5, 7, 8, 10], name: 'Aeolian' },
    macedon: { root: 146.83, scale: [0, 2, 4, 5, 7, 9, 10], name: 'Mixolydian' },
    persia:  { root: 155.56, scale: [0, 1, 4, 5, 7, 8, 11], name: 'Double harmonic' },
    japan:   { root: 174.61, scale: [0, 2, 3, 7, 8], name: 'Hirajoshi' }
  };
  /* Instrument colour per civilization: the plucked string and the lead voice. */
  const BAND = {
    rome:    { pluck: 'lyre',   lead: 'horn',   leadOct: 0 },
    egypt:   { pluck: 'oud',    lead: 'ney',    leadOct: 0 },
    celts:   { pluck: 'harp',   lead: 'whistle', leadOct: 1 },
    macedon: { pluck: 'lyre',   lead: 'flute',  leadOct: 0 },
    persia:  { pluck: 'santur', lead: 'ney',    leadOct: 0 },
    japan:   { pluck: 'koto',   lead: 'shaku',  leadOct: 0 }
  };
  const MOODS = {
    camp:    { bpm: 64, drums: 0,   arp: 0.5,  pad: 1,   wind: 1,   oct: 0,  lead: 1 },
    battle:  { bpm: 100, drums: 1,  arp: 1,    pad: 0.75, wind: 0.2, oct: 0, lead: 0.8 },
    victory: { bpm: 88, drums: 0.6, arp: 0.9,  pad: 1,   wind: 0,   oct: 1,  lead: 1 },
    defeat:  { bpm: 50, drums: 0.3, arp: 0.3,  pad: 1,   wind: 1,   oct: -1, lead: 0.6 }
  };

  function degreeFreq(mode, deg, oct) {
    const n = mode.scale.length;
    const o = Math.floor(deg / n), i = ((deg % n) + n) % n;
    return mode.root * Math.pow(2, (mode.scale[i] + 12 * (o + (oct || 0))) / 12);
  }

  /* Rhythm cells (in beats) the melody is built from. */
  const CELLS = [[1.5, 0.5, 2], [1, 1, 2], [0.5, 0.5, 1, 2], [2, 1, 1], [1, 0.5, 0.5, 2], [3, 1], [1, 1, 1, 1], [1.5, 0.5, 1, 1]];

  /* A phrase is four bars: A, A' (on the next chord), B, A'' (resolving home). */
  function phraseMotif(civId, phrase, seed) {
    const rand = CAW.rng.make((seed || 1) * 31337 + phrase * 7349 + civId.charCodeAt(0) * 13);
    const a = CELLS[Math.floor(rand() * CELLS.length)], bcell = CELLS[Math.floor(rand() * CELLS.length)];
    const contour = function (len) {
      const out = [0]; let d = 0;
      for (let i = 1; i < len; i++) { const s = [-2, -1, -1, 1, 1, 2, 0][Math.floor(rand() * 7)]; d = Math.max(-3, Math.min(4, d + s)); out.push(d); }
      return out;
    };
    return { a: a, ca: contour(a.length), b: bcell, cb: contour(bcell.length), start: 7 + Math.floor(rand() * 3) };
  }

  /* One bar (4 beats) of events, relative to the bar start, in seconds. Deterministic. */
  function bar(civId, moodId, barIndex, seed) {
    const mode = MODES[civId] || MODES.rome, mood = MOODS[moodId] || MOODS.camp, band = BAND[civId] || BAND.rome;
    const rand = CAW.rng.make((seed || 1) * 7919 + barIndex * 104729 + civId.length * 31);
    const beat = 60 / mood.bpm, len = beat * 4, ev = [];
    const prog = [0, 3, 4, 0, 5, 3, 4, 0];
    const rootDeg = prog[barIndex % prog.length];
    const phrase = Math.floor(barIndex / 4), pos = barIndex % 4;
    const n = mode.scale.length, third = n === 5 ? 1 : 2, fifth = n === 5 ? 2 : 4;

    // String ensemble: an open voicing of the chord, and a low drone on the root.
    [rootDeg, rootDeg + third, rootDeg + fifth].forEach(function (d, i) {
      ev.push({ t: i * 0.03, dur: len * 1.02, f: degreeFreq(mode, d, -1 + mood.oct), type: 'pad', g: 0.05 * mood.pad });
    });
    ev.push({ t: 0, dur: len, f: degreeFreq(mode, rootDeg, -2 + mood.oct), type: 'drone', g: 0.07 * mood.pad });

    // Plucked arpeggio: a rolling figure over the chord, eighth notes.
    const fig = [0, fifth, n, n + third, n + fifth, n + third, n, fifth];
    for (let i = 0; i < 8; i++) {
      if (rand() > mood.arp && i % 2) continue;
      if (moodId === 'camp' && i % 2 && rand() < 0.5) continue;
      const acc = i % 4 === 0 ? 1 : 0.7;
      ev.push({ t: i * beat / 2 + rand() * 0.012, dur: beat * 2.5, f: degreeFreq(mode, rootDeg + fig[i], -1 + mood.oct), type: 'pluck', inst: band.pluck, g: 0.17 * acc });
    }

    // Lead melody: motivic, it rests every third phrase so the music breathes.
    const leadOn = mood.lead && (moodId !== 'camp' || phrase % 3 !== 2) && (moodId !== 'battle' || phrase % 2 === 0 || pos >= 2);
    if (leadOn) {
      const m = phraseMotif(civId, phrase, seed);
      const cell = pos === 2 ? m.b : m.a, cont = pos === 2 ? m.cb : m.ca;
      const shift = pos === 1 ? rootDeg : (pos === 2 ? third : 0);
      let t = 0;
      cell.forEach(function (d, i) {
        let deg = m.start + shift + cont[i];
        if (pos === 3 && i === cell.length - 1) deg = n + rootDeg;           // phrase resolves to a chord tone
        ev.push({ t: t * beat, dur: d * beat * 0.95, f: degreeFreq(mode, deg, band.leadOct + mood.oct), type: 'lead', inst: band.lead, g: 0.075 * mood.lead });
        t += d;
      });
    }

    if (moodId === 'victory' && pos === 0) {
      [0, third, fifth, n].forEach(function (d, i) { ev.push({ t: i * beat * 0.5, dur: beat * 3, f: degreeFreq(mode, rootDeg + d, 1), type: 'bell', g: 0.07 }); });
    }

    // Percussion: frame drums, a high hand drum and a shaker.
    if (mood.drums) {
      for (let i = 0; i < 8; i++) {
        const onBeat = i % 2 === 0;
        if (i === 0 || (moodId === 'battle' && (i === 4 || (i === 5 && pos % 2) || (i === 7 && rand() < 0.4)))) {
          ev.push({ t: i * beat / 2, dur: 0.6, f: 58, type: 'drum', g: 0.32 * mood.drums * (i === 0 ? 1 : 0.8) });
        } else if (moodId === 'battle' && !onBeat && rand() < 0.75) {
          ev.push({ t: i * beat / 2, dur: 0.12, f: 240, type: 'tok', g: 0.08 * mood.drums });
        }
        if (moodId === 'battle') ev.push({ t: i * beat / 2, dur: 0.06, type: 'shaker', g: onBeat ? 0.028 : 0.045 });
      }
      if (moodId === 'battle' && pos === 3) [0, 1, 2].forEach(function (k) { ev.push({ t: beat * 3 + k * beat / 3, dur: 0.15, f: 260 - k * 20, type: 'tok', g: 0.09 }); });
    }
    if (mood.wind > 0.3) ev.push({ t: 0, dur: len, f: 400 + rand() * 600, type: 'wind', g: 0.02 * mood.wind });
    return { events: ev, len: len };
  }
  CAW.music = { bar: bar, MODES: MODES, MOODS: MOODS, BAND: BAND, degreeFreq: degreeFreq };

  /* ---------------------------------------------------------------- voices */
  function lcg(seed) { let s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  /* Sample data is computed once per sample rate and reused by every context: the music is
   * rendered offline in many small contexts, and recomputing it each time would stall the UI. */
  const DATA = {};
  function cached(key, make) { return DATA[key] || (DATA[key] = make()); }
  function toBuffer(ctx, chans) {
    const buf = ctx.createBuffer(chans.length, chans[0].length, ctx.sampleRate);
    chans.forEach(function (d, ch) { if (buf.copyToChannel) buf.copyToChannel(d, ch); else buf.getChannelData(ch).set(d); });
    return buf;
  }
  function noiseBuffer(ctx, secs) {
    const sr = ctx.sampleRate;
    return toBuffer(ctx, cached('noise' + sr + ':' + secs, function () {
      const d = new Float32Array(Math.max(1, Math.floor(sr * secs))), r = lcg(12345);
      for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
      return [d];
    }));
  }
  function reverbIR(ctx, secs) {
    const sr = ctx.sampleRate;
    return toBuffer(ctx, cached('ir' + sr + ':' + secs, function () {
      const n = Math.floor(sr * secs), out = [];
      for (let ch = 0; ch < 2; ch++) {
        const d = new Float32Array(n), r = lcg(777 + ch * 99);
        for (let i = 0; i < n; i++) d[i] = (r() * 2 - 1) * Math.pow(1 - i / n, 2.6) * (i < 400 ? i / 400 : 1);
        out.push(d);
      }
      return out;
    }));
  }
  function env(g, t, a, peak, d, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + Math.max(0.05, d) + (rel || 0));
  }

  /* Karplus-Strong plucked string, rendered once per pitch and cached on the context. */
  const STRINGS = {
    lyre:   { bright: 0.55, decay: 0.9965, secs: 2.2, lp: 3800 },
    oud:    { bright: 0.35, decay: 0.994,  secs: 1.8, lp: 2200 },
    harp:   { bright: 0.7,  decay: 0.9975, secs: 2.6, lp: 5200 },
    santur: { bright: 0.85, decay: 0.997,  secs: 2.2, lp: 6000, double: true },
    koto:   { bright: 0.75, decay: 0.9955, secs: 2.0, lp: 4800 }
  };
  function ksBuffer(ctx, f, inst) {
    const cache = ctx.__ks || (ctx.__ks = {});
    const key = inst + Math.round(f * 4);
    if (cache[key]) return cache[key];
    const s = STRINGS[inst] || STRINGS.lyre, sr = ctx.sampleRate;
    const N = Math.max(2, Math.round(sr / f));
    const d = cached('ks' + sr + key, function () {
      const len = Math.floor(sr * s.secs), d = new Float32Array(len), r = lcg(N * 97 + inst.length);
      let prev = 0;
      for (let i = 0; i < N && i < len; i++) { prev += s.bright * ((r() * 2 - 1) - prev); d[i] = prev; }
      // A pluck near the bridge: subtract a delayed copy (comb) for a less "noisy" attack.
      const pick = Math.max(1, Math.floor(N * 0.13));
      for (let i = N - 1; i >= pick; i--) d[i] -= d[i - pick] * 0.6;
      for (let i = N; i < len; i++) d[i] = s.decay * 0.5 * (d[i - N] + (i - N - 1 >= 0 ? d[i - N - 1] : 0));
      let peak = 0;
      for (let i = 0; i < Math.min(len, N * 4); i++) peak = Math.max(peak, Math.abs(d[i]));
      if (peak > 0) for (let i = 0; i < len; i++) d[i] /= peak;
      return d;
    });
    return (cache[key] = { buf: toBuffer(ctx, [d]), rate: f / (sr / N) });
  }

  function osc(ctx, type, f, t, stop, det) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (det) o.detune.value = det;
    o.start(t); o.stop(stop);
    return o;
  }

  function play(ctx, out, rev, ev, when, noise) {
    const t = when + ev.t;
    const send = function (node, wet) { node.connect(out); if (rev && wet !== 0) { const w = ctx.createGain(); w.gain.value = wet == null ? 1 : wet; node.connect(w); w.connect(rev); } };

    if (ev.type === 'pad') {
      // String ensemble: four detuned saws, softened, with a slow swell.
      const g = ctx.createGain(), lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(700, t); lp.frequency.linearRampToValueAtTime(1300, t + ev.dur * 0.5); lp.Q.value = 0.3;
      [-14, -5, 5, 14].forEach(function (det) { osc(ctx, 'sawtooth', ev.f, t, t + ev.dur + 1.6, det).connect(lp); });
      lp.connect(g); send(g, 1.2);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(ev.g, t + Math.min(1.2, ev.dur * 0.4));
      g.gain.linearRampToValueAtTime(ev.g * 0.8, t + ev.dur * 0.85);
      g.gain.exponentialRampToValueAtTime(0.0001, t + ev.dur + 1.4);
    } else if (ev.type === 'drone') {
      const g = ctx.createGain(), lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 380;
      osc(ctx, 'triangle', ev.f, t, t + ev.dur + 1.2).connect(lp);
      osc(ctx, 'sine', ev.f / 2, t, t + ev.dur + 1.2).connect(lp);
      lp.connect(g); send(g, 0.4);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(ev.g, t + 0.6); g.gain.setValueAtTime(ev.g, t + ev.dur * 0.8);
      g.gain.exponentialRampToValueAtTime(0.0001, t + ev.dur + 1);
    } else if (ev.type === 'pluck') {
      const s = STRINGS[ev.inst] || STRINGS.lyre, ks = ksBuffer(ctx, ev.f, ev.inst || 'lyre');
      const g = ctx.createGain(), lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = s.lp;
      lp.connect(g); send(g, 0.9);
      g.gain.setValueAtTime(ev.g, t);
      g.gain.setValueAtTime(ev.g, t + ev.dur);
      g.gain.exponentialRampToValueAtTime(0.0001, t + ev.dur + 0.3);
      const strike = function (at, gain, rate) {
        const src = ctx.createBufferSource(); src.buffer = ks.buf; src.playbackRate.value = ks.rate * (rate || 1);
        const sg = ctx.createGain(); sg.gain.value = gain; src.connect(sg); sg.connect(lp);
        src.start(at); src.stop(t + ev.dur + 0.35);
      };
      strike(t, 1);
      if (s.double) strike(t + 0.045, 0.55, 1.003);    // the santur's hammer bounces
    } else if (ev.type === 'lead') {
      // Breathy flute family (ney, whistle, shakuhachi) or a soft horn for Rome.
      const horn = ev.inst === 'horn';
      const breath = { ney: 0.35, whistle: 0.12, shaku: 0.55, flute: 0.2, horn: 0 }[ev.inst] || 0.2;
      const g = ctx.createGain(), lp = ctx.createBiquadFilter(), stop = t + ev.dur + 0.5;
      lp.type = 'lowpass'; lp.frequency.value = horn ? 1400 : 3200;
      const o1 = osc(ctx, horn ? 'sawtooth' : 'sine', ev.f, t, stop);
      const o2 = osc(ctx, horn ? 'sawtooth' : 'triangle', ev.f * (horn ? 1 : 2), t, stop, horn ? 7 : 0);
      const g2 = ctx.createGain(); g2.gain.value = horn ? 0.5 : 0.12;
      o1.connect(lp); o2.connect(g2); g2.connect(lp);
      // Delayed vibrato, and the shakuhachi's scoop up into the note.
      const lfo = osc(ctx, 'sine', 5.2, t, stop), lg = ctx.createGain();
      lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(ev.f * 0.006, t + Math.min(0.6, ev.dur * 0.6));
      lfo.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency);
      if (ev.inst === 'shaku') { o1.frequency.setValueAtTime(ev.f * 0.94, t); o1.frequency.exponentialRampToValueAtTime(ev.f, t + 0.12); }
      if (horn) { lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(1500, t + 0.12); lp.frequency.linearRampToValueAtTime(1000, t + ev.dur); }
      lp.connect(g); send(g, 1.1);
      const a = horn ? 0.07 : 0.09;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(ev.g, t + a);
      g.gain.linearRampToValueAtTime(ev.g * 0.85, t + Math.max(a + 0.01, ev.dur * 0.8));
      g.gain.exponentialRampToValueAtTime(0.0001, t + ev.dur + 0.25);
      if (breath && noise) {
        const n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), ng = ctx.createGain();
        n.buffer = noise; n.loop = true; bp.type = 'bandpass'; bp.frequency.value = ev.f * 2; bp.Q.value = 2.5;
        n.connect(bp); bp.connect(ng); send(ng, 0.6);
        ng.gain.setValueAtTime(0.0001, t); ng.gain.linearRampToValueAtTime(ev.g * breath, t + 0.05);
        ng.gain.linearRampToValueAtTime(ev.g * breath * 0.35, t + 0.25);
        ng.gain.exponentialRampToValueAtTime(0.0001, t + ev.dur + 0.2);
        n.start(t); n.stop(stop);
      }
    } else if (ev.type === 'bell') {
      // FM bell: a modulator at a non-integer ratio gives the metallic shimmer.
      const g = ctx.createGain(), car = osc(ctx, 'sine', ev.f, t, t + ev.dur + 0.5), mod = osc(ctx, 'sine', ev.f * 3.5, t, t + ev.dur + 0.5), mg = ctx.createGain();
      mg.gain.setValueAtTime(ev.f * 2.5, t); mg.gain.exponentialRampToValueAtTime(ev.f * 0.1, t + ev.dur);
      mod.connect(mg); mg.connect(car.frequency); car.connect(g); send(g, 1.3);
      env(g, t, 0.003, ev.g, ev.dur, 0.3);
    } else if (ev.type === 'drum') {
      // Frame drum / taiko: a pitched body that falls, plus the skin.
      const g = ctx.createGain(), o = osc(ctx, 'sine', ev.f * 2, t, t + ev.dur + 0.3);
      o.frequency.exponentialRampToValueAtTime(ev.f, t + 0.09);
      o.connect(g); send(g, 0.5);
      env(g, t, 0.003, ev.g, ev.dur * 0.7, 0.15);
      if (noise) {
        const n = ctx.createBufferSource(), ng = ctx.createGain(), lp = ctx.createBiquadFilter();
        n.buffer = noise; lp.type = 'lowpass'; lp.frequency.value = 900; n.connect(lp); lp.connect(ng); send(ng, 0.4);
        env(ng, t, 0.002, ev.g * 0.5, 0.06, 0.05); n.start(t, 0.3, 0.25);
      }
    } else if (ev.type === 'tok') {
      const g = ctx.createGain(), o = osc(ctx, 'sine', ev.f * 1.6, t, t + 0.3), bp = ctx.createBiquadFilter();
      o.frequency.exponentialRampToValueAtTime(ev.f, t + 0.03);
      bp.type = 'bandpass'; bp.frequency.value = ev.f * 2; bp.Q.value = 1;
      o.connect(bp); bp.connect(g); send(g, 0.6);
      env(g, t, 0.002, ev.g, ev.dur, 0.05);
    } else if (ev.type === 'shaker' && noise) {
      const n = ctx.createBufferSource(), g = ctx.createGain(), hp = ctx.createBiquadFilter();
      n.buffer = noise; hp.type = 'highpass'; hp.frequency.value = 6000; n.connect(hp); hp.connect(g); send(g, 0.3);
      env(g, t, 0.012, ev.g, ev.dur, 0.02); n.start(t, 0.7, 0.2);
    } else if (ev.type === 'wind' && noise) {
      const n = ctx.createBufferSource(), g = ctx.createGain(), bp = ctx.createBiquadFilter();
      n.buffer = noise; n.loop = true; bp.type = 'bandpass'; bp.frequency.setValueAtTime(ev.f, t); bp.frequency.linearRampToValueAtTime(ev.f * 1.4, t + ev.dur); bp.Q.value = 0.8;
      n.connect(bp); bp.connect(g); send(g);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(ev.g, t + ev.dur * 0.5); g.gain.linearRampToValueAtTime(0.0001, t + ev.dur + 0.4);
      n.start(t); n.stop(t + ev.dur + 0.6);
    } else if (ev.type === 'tone') {
      const g = ctx.createGain(), o = osc(ctx, ev.wave || 'sine', ev.f, t, t + ev.dur + 0.3);
      if (ev.to) o.frequency.exponentialRampToValueAtTime(ev.to, t + ev.dur);
      o.connect(g); send(g);
      env(g, t, 0.004, ev.g, ev.dur * 0.7, 0.1);
    } else if (ev.type === 'hit' && noise) {
      const n = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      n.buffer = noise; f.type = ev.hp ? 'highpass' : 'lowpass'; f.frequency.value = ev.hp || ev.lp || 1800;
      n.connect(f); f.connect(g); send(g);
      env(g, t, 0.002, ev.g, ev.dur, 0.05); n.start(t, (ev.off || 0), Math.min(ev.dur + 0.1, 0.9));
    } else if (ev.type === 'swish' && noise) {
      // A blade or a shaft cutting the air: a band of noise sweeping in pitch.
      const n = ctx.createBufferSource(), g = ctx.createGain(), bp = ctx.createBiquadFilter();
      n.buffer = noise; bp.type = 'bandpass'; bp.Q.value = ev.q || 2;
      bp.frequency.setValueAtTime(ev.f, t); bp.frequency.exponentialRampToValueAtTime(ev.to || ev.f * 3, t + ev.dur);
      n.connect(bp); bp.connect(g); send(g, 0.5);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(ev.g, t + ev.dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + ev.dur + 0.05);
      n.start(t, 0.1, ev.dur + 0.1);
    } else if (ev.type === 'clang') {
      // Struck metal: inharmonic partials that ring out, plus a bright click.
      const ratios = [1, 2.32, 3.86, 5.41, 6.93, 8.12];
      ratios.forEach(function (rt, i) {
        const g = ctx.createGain(), o = osc(ctx, 'sine', ev.f * rt, t, t + ev.dur + 0.2);
        o.connect(g); send(g, 1.2);
        env(g, t, 0.001, ev.g / (1 + i * 0.7), ev.dur / (1 + i * 0.5), 0.05);
      });
      if (noise) {
        const n = ctx.createBufferSource(), ng = ctx.createGain(), hp = ctx.createBiquadFilter();
        n.buffer = noise; hp.type = 'highpass'; hp.frequency.value = 3500; n.connect(hp); hp.connect(ng); send(ng, 0.6);
        env(ng, t, 0.001, ev.g * 1.4, 0.02, 0.02); n.start(t, 0.5, 0.08);
      }
    } else if (ev.type === 'thud') {
      // Body blow / a falling piece: low pitch drop with a muffled crunch.
      const g = ctx.createGain(), o = osc(ctx, 'sine', ev.f, t, t + ev.dur + 0.3);
      o.frequency.exponentialRampToValueAtTime(ev.f * 0.45, t + ev.dur * 0.6);
      o.connect(g); send(g, 0.4);
      env(g, t, 0.002, ev.g, ev.dur * 0.6, 0.1);
      if (noise) {
        const n = ctx.createBufferSource(), ng = ctx.createGain(), lp = ctx.createBiquadFilter();
        n.buffer = noise; lp.type = 'lowpass'; lp.frequency.value = ev.lp || 600; n.connect(lp); lp.connect(ng); send(ng, 0.3);
        env(ng, t, 0.002, ev.g * 0.7, ev.dur * 0.4, 0.05); n.start(t, 1.1, ev.dur + 0.2);
      }
    } else if (ev.type === 'tick' && noise) {
      // A die knocking on wood.
      const n = ctx.createBufferSource(), g = ctx.createGain(), bp = ctx.createBiquadFilter();
      n.buffer = noise; bp.type = 'bandpass'; bp.frequency.value = ev.f || 2600; bp.Q.value = 4;
      n.connect(bp); bp.connect(g); send(g, 0.3);
      env(g, t, 0.001, ev.g, 0.025, 0.01); n.start(t, (ev.off || 0) % 1.5, 0.06);
    }
  }

  /* Sound effects as small event lists (shared with the offline renderer). */
  function seq(list) { return list; }
  const DICE_ROLL = [0, 0.06, 0.11, 0.19, 0.26, 0.31, 0.4, 0.47, 0.55].map(function (t, i) {
    return { t: t, type: 'tick', f: 2200 + (i * 433) % 1500, g: 0.16 - i * 0.008, off: i * 0.13 };
  });
  const SFX = {
    click:   [{ t: 0, dur: 0.04, f: 1800, type: 'tick', g: 0.12 }],
    move:    [{ t: 0, dur: 0.16, f: 180, type: 'thud', g: 0.25, lp: 400 }, { t: 0.02, dur: 0.05, f: 1400, type: 'tick', g: 0.08 }],
    swing:   [{ t: 0, dur: 0.22, f: 500, to: 2600, type: 'swish', g: 0.32 }],
    heavy:   [{ t: 0, dur: 0.34, f: 260, to: 1500, type: 'swish', g: 0.38, q: 1.4 }],
    thrust:  [{ t: 0, dur: 0.14, f: 1200, to: 4200, type: 'swish', g: 0.3, q: 3 }],
    charge:  [0, 0.11, 0.3, 0.41, 0.6].map(function (t, i) { return { t: t, dur: 0.12, f: 120 + (i % 2) * 25, type: 'thud', g: 0.24 + i * 0.03, lp: 500 }; })
               .concat([{ t: 0.55, dur: 0.28, f: 400, to: 2200, type: 'swish', g: 0.3 }]),
    bash:    [{ t: 0, dur: 0.2, f: 300, to: 900, type: 'swish', g: 0.25, q: 1 }],
    dice:    DICE_ROLL,
    hit:     [{ t: 0, dur: 0.35, f: 690, type: 'clang', g: 0.2 }, { t: 0, dur: 0.22, f: 150, type: 'thud', g: 0.45 }],
    blunt:   [{ t: 0, dur: 0.3, f: 120, type: 'thud', g: 0.6, lp: 900 }, { t: 0, dur: 0.2, f: 380, type: 'clang', g: 0.08 }],
    miss:    [{ t: 0, dur: 0.6, f: 980, type: 'clang', g: 0.22 }, { t: 0.04, dur: 0.12, f: 3000, to: 1200, type: 'swish', g: 0.12 }],
    whiff:   [{ t: 0, dur: 0.3, f: 2000, to: 500, type: 'swish', g: 0.2, q: 1.2 }, { t: 0.25, dur: 0.18, f: 160, type: 'thud', g: 0.2 }],
    crit:    [{ t: 0, dur: 0.6, f: 520, type: 'clang', g: 0.28 }, { t: 0, dur: 0.4, f: 110, type: 'thud', g: 0.7, lp: 1000 },
              { t: 0.06, dur: 1.4, f: 1046, type: 'bell', g: 0.07 }, { t: 0.12, dur: 1.4, f: 1568, type: 'bell', g: 0.05 }],
    kill:    [{ t: 0, dur: 0.5, f: 90, type: 'thud', g: 0.6, lp: 700 }, { t: 0.18, dur: 0.35, f: 70, type: 'thud', g: 0.4, lp: 300 },
              { t: 0.1, dur: 0.6, f: 320, to: 120, type: 'swish', g: 0.12, q: 0.8 }],
    check:   [{ t: 0, dur: 0.9, f: 392, type: 'bell', g: 0.1 }, { t: 0.2, dur: 1.1, f: 294, type: 'bell', g: 0.1 }],
    promote: [523, 659, 784, 1047].map(function (f, i) { return { t: i * 0.1, dur: 1.1, f: f, type: 'bell', g: 0.07 }; }),
    potion:  [{ t: 0, dur: 0.5, f: 300, to: 900, type: 'tone', g: 0.1 }, { t: 0.1, dur: 0.4, f: 420, to: 1100, type: 'tone', g: 0.07 }, { t: 0.2, dur: 1, f: 1320, type: 'bell', g: 0.04 }],
    steal:   [{ t: 0, dur: 0.6, f: 1760, type: 'bell', g: 0.06 }, { t: 0.08, dur: 0.6, f: 2349, type: 'bell', g: 0.06 }, { t: 0.16, dur: 0.8, f: 2093, type: 'bell', g: 0.05 }],
    levelup: [392, 523, 659, 784].map(function (f, i) { return { t: i * 0.08, dur: 0.9, f: f, type: 'bell', g: 0.06 }; }),
    coin:    [{ t: 0, dur: 0.5, f: 1975, type: 'bell', g: 0.05 }, { t: 0.06, dur: 0.6, f: 2637, type: 'bell', g: 0.04 }]
  };
  seq(SFX);

  /* The whoosh that opens each kind of attack. */
  const WIND_UP = { strike: 'swing', power: 'heavy', precise: 'swing', pierce: 'thrust', charge: 'charge', bash: 'bash', disorient: 'bash', raid: 'charge' };

  /* ---------------------------------------------------------------- engine */
  /* The soundtrack is NOT synthesised live. Live synthesis means hundreds of oscillators,
   * filters and convolver sends running on the real-time audio thread, which a phone cannot
   * keep up with: the music stutters. Instead the score is rendered ahead of time, a couple
   * of bars at a time, in an OfflineAudioContext (off the real-time thread, faster than
   * real time), and the finished buffers are queued back to back. Each chunk carries its own
   * ringing tail, so consecutive chunks overlap and sum exactly like a continuous rendering. */
  const CHUNK_BARS = 2;        // bars per rendered chunk
  const TAIL = 3.2;            // seconds of release + reverb rendered past each chunk
  const AHEAD = 9;             // keep this many seconds of music queued
  const MUSIC_RATE = 32000;    // the score has nothing above ~12 kHz; a lower rate renders faster

  /* Offline: the musical mix (dry + reverb) of a few bars, without the master compressor. */
  function renderChunk(civ, mood, startBar, nBars, seed, sr) {
    const OAC = global.OfflineAudioContext || global.webkitOfflineAudioContext;
    let len = 0;
    const bars = [];
    for (let i = 0; i < nBars; i++) { const b = bar(civ, mood, startBar + i, seed); bars.push({ at: len, b: b }); len += b.len; }
    const ctx = new OAC(2, Math.ceil((len + TAIL) * sr), sr);
    const out = ctx.createGain(), rev = ctx.createGain(), conv = ctx.createConvolver();
    conv.buffer = reverbIR(ctx, 2.8); rev.gain.value = 0.35; rev.connect(conv); conv.connect(ctx.destination); out.connect(ctx.destination);
    const noise = noiseBuffer(ctx, 2);
    bars.forEach(function (x) { x.b.events.forEach(function (e) { play(ctx, out, rev, e, x.at, noise); }); });
    const done = ctx.startRendering();
    // Old WebKit returns undefined and fires oncomplete instead.
    const p = done && done.then ? done : new Promise(function (res) { ctx.oncomplete = function (ev) { res(ev.renderedBuffer); }; });
    return p.then(function (buf) { return { buf: buf, len: len }; });
  }

  const KEY = 'caw_audio_v1';
  const A = {
    ctx: null, master: null, rev: null, noise: null,
    muted: false, vol: 0.5, mood: null, civ: 'rome', seed: 1,
    barIndex: 0, nextTime: 0, timer: null, unlocked: false,
    sessId: 0, inflight: -1, sources: [],

    load: function () {
      try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { A.muted = !!s.muted; A.vol = s.vol == null ? 0.5 : s.vol; } } catch (e) { /* ignore */ }
    },
    persist: function () { try { localStorage.setItem(KEY, JSON.stringify({ muted: A.muted, vol: A.vol })); } catch (e) { /* ignore */ } },

    /* Live graph: master -> high shelf -> compressor -> speakers. The live reverb is only for
     * the sound effects (the music brings its own), so it is kept short and cheap. */
    graph: function (ctx, irSecs) {
      const out = ctx.createGain(), comp = ctx.createDynamicsCompressor(), rev = ctx.createGain(), conv = ctx.createConvolver(), shelf = ctx.createBiquadFilter();
      conv.buffer = reverbIR(ctx, irSecs || 2.8); rev.gain.value = 0.35; rev.connect(conv); conv.connect(out);
      shelf.type = 'highshelf'; shelf.frequency.value = 7000; shelf.gain.value = -4;
      comp.threshold.value = -16; comp.ratio.value = 3;
      out.connect(shelf); shelf.connect(comp); comp.connect(ctx.destination);
      return { out: out, rev: rev };
    },

    unlock: function () {
      if (A.unlocked) { if (A.ctx && A.ctx.state === 'suspended' && !A.muted) A.ctx.resume(); return; }
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;
      try {
        // 'balanced' gives the audio thread a roomier buffer than 'interactive' on Android.
        try { A.ctx = new AC({ latencyHint: 'balanced' }); } catch (e) { A.ctx = new AC(); }
        const g = A.graph(A.ctx, 1.4); A.master = g.out; A.rev = g.rev;
        A.noise = noiseBuffer(A.ctx, 2);
        A.master.gain.value = A.muted ? 0 : A.vol;
        A.unlocked = true;
        if (A.mood) { A.nextTime = A.ctx.currentTime + 0.1; A.newSession(); A.start(); }
      } catch (e) { A.unlocked = false; }
    },

    setMuted: function (m) {
      A.muted = !!m; A.persist();
      if (A.master) A.master.gain.setTargetAtTime(A.muted ? 0 : A.vol, A.ctx.currentTime, 0.05);
      if (A.ctx) { if (A.muted) A.ctx.suspend(); else A.ctx.resume(); }
      if (!A.muted && A.mood && A.unlocked) A.start();
    },
    toggle: function () { A.setMuted(!A.muted); return A.muted; },

    setMood: function (mood, civ) {
      civ = civ || A.civ;
      const same = mood === A.mood && civ === A.civ;
      A.mood = mood; A.civ = civ;
      if (!A.unlocked || same) return;
      A.barIndex = 0; A.nextTime = A.ctx.currentTime + 0.1;
      A.seed = (A.seed * 16807) % 2147483647 || 1;     // a new tune each time the scene changes
      A.newSession();
      A.start();
    },

    /* Each mood gets its own bus; the previous one fades out so moods never overlap. Chunks
     * still being rendered for the old mood are thrown away when they arrive. */
    newSession: function () {
      const old = A.sess, ctx = A.ctx, now = ctx.currentTime, oldSources = A.sources;
      A.sessId++; A.sources = [];
      if (old) {
        old.out.gain.cancelScheduledValues(now);
        old.out.gain.setValueAtTime(old.out.gain.value, now);
        old.out.gain.linearRampToValueAtTime(0.0001, now + 0.8);
        setTimeout(function () {
          oldSources.forEach(function (s) { try { s.stop(); } catch (e) { /* ignore */ } });
          try { old.out.disconnect(); } catch (e) { /* ignore */ }
        }, 1100);
      }
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, now); out.gain.linearRampToValueAtTime(1, now + 0.6);
      out.connect(A.master);
      A.sess = { out: out };
    },

    start: function () {
      if (!A.unlocked || A.muted) return;
      if (A.ctx.state === 'suspended') A.ctx.resume();
      if (A.timer) clearInterval(A.timer);
      A.pump(); A.timer = setInterval(A.pump, 700);
    },
    pause: function () { if (A.timer) { clearInterval(A.timer); A.timer = null; } if (A.ctx && A.ctx.state === 'running') A.ctx.suspend(); },
    resume: function () { if (A.unlocked && !A.muted) { A.ctx.resume(); A.start(); } },

    /* Keep AHEAD seconds of music queued: render the next chunk if we are short of it. */
    pump: function () {
      if (!A.ctx || !A.mood || A.muted || A.inflight === A.sessId) return;
      if (A.nextTime > A.ctx.currentTime + AHEAD) return;
      // one-shot moods (victory/defeat) play 8 bars and then drop back to ambience
      if ((A.mood === 'victory' || A.mood === 'defeat') && A.barIndex >= 8) { A.mood = 'camp'; A.barIndex = 0; }
      const id = A.sessId, civ = A.civ, mood = A.mood, startBar = A.barIndex, seed = A.seed;
      // The first chunk of a scene is a single bar, so the new music starts sooner.
      let n = startBar === 0 ? 1 : CHUNK_BARS;
      if (mood === 'victory' || mood === 'defeat') n = Math.min(n, 8 - startBar);
      A.inflight = id;
      A.barIndex += n;
      renderChunk(civ, mood, startBar, n, seed, Math.min(MUSIC_RATE, A.ctx.sampleRate)).then(function (r) {
        if (A.inflight === id) A.inflight = -1;
        if (id !== A.sessId || !A.sess) return;             // the scene changed meanwhile
        const now = A.ctx.currentTime;
        // Never start a chunk in the past (that would cut its first notes): if rendering fell
        // behind, the music simply resumes a moment later.
        if (A.nextTime < now + 0.05) A.nextTime = now + 0.05;
        const src = A.ctx.createBufferSource();
        src.buffer = r.buf; src.connect(A.sess.out); src.start(A.nextTime);
        A.sources.push(src);
        src.onended = function () { const i = A.sources.indexOf(src); if (i >= 0) A.sources.splice(i, 1); try { src.disconnect(); } catch (e) { /* ignore */ } };
        A.nextTime += r.len;
        A.pump();
      }, function () { if (A.inflight === id) A.inflight = -1; });
    },

    /* Duck the music briefly so an effect cuts through. */
    duck: function (t, depth, hold) {
      if (!A.sess) return;
      const g = A.sess.out.gain;
      g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(depth, t + 0.05); g.setValueAtTime(depth, t + (hold || 0.6)); g.linearRampToValueAtTime(1, t + (hold || 0.6) + 0.8);
    },

    sfx: function (name, delay) {
      if (!A.unlocked || A.muted || !SFX[name]) return;
      const t = A.ctx.currentTime + 0.01 + (delay || 0);
      if (name !== 'click' && name !== 'tick') A.duck(t, 0.5, 0.4);
      SFX[name].forEach(function (e) { play(A.ctx, A.master, A.rev, e, t, A.noise); });
    },

    /* A whole duel, timed to the dice animation: wind-up, the roll, then the outcome
     * (steel on steel, a parry, a crit, a body falling). `reveal` is when the dice settle. */
    attack: function (d, reveal) {
      if (!A.unlocked || A.muted || !d) return;
      reveal = reveal == null ? 0.6 : reveal;
      const act = (d.action && d.action.id) || 'strike';
      A.duck(A.ctx.currentTime, 0.35, reveal + 0.9);
      A.sfx(WIND_UP[act] || 'swing', 0);
      A.sfx('dice', 0.05);
      let out;
      if (d.steal) out = 'steal';
      else if (d.crit) out = 'crit';
      else if (d.hit) out = (act === 'bash' || act === 'disorient' || d.damage === 0) ? 'blunt' : 'hit';
      else out = d.fumble ? 'whiff' : 'miss';
      A.sfx(out, reveal);
      if (d.hit && !d.steal && d.defender && d.defender.hp <= 0) A.sfx('kill', reveal + 0.22);
      else if (!d.hit && d.attacker && d.attacker.hp <= 0) A.sfx('kill', reveal + 0.3);
    },

    /* Offline rendering for tests: returns a Float32Array of mono samples. */
    renderOffline: function (opts) {
      const sr = 22050, secs = opts.seconds || 8;
      const ctx = new (global.OfflineAudioContext || global.webkitOfflineAudioContext)(1, sr * secs, sr);
      const g = A.graph(ctx), noise = noiseBuffer(ctx, 2);
      if (opts.sfx) { SFX[opts.sfx].forEach(function (e) { play(ctx, g.out, g.rev, e, 0.05, noise); }); }
      else {
        let t = 0.05, i = 0;
        while (t < secs) { const b = bar(opts.civ, opts.mood, i++, opts.seed || 1); b.events.forEach(function (e) { play(ctx, g.out, g.rev, e, t, noise); }); t += b.len; }
      }
      return ctx.startRendering().then(function (buf) { return buf.getChannelData(0); });
    },
    SFX_NAMES: Object.keys(SFX),
    WIND_UP: WIND_UP
  };
  CAW.audio = A;
})(typeof window !== 'undefined' ? window : globalThis);
