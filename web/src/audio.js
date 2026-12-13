/* Ambient soundtrack and sound effects — synthesised live with Web Audio, no audio files.
 * Each civilization has its own mode and instrument colour. The music is a pure, seeded
 * event generator (CAW.music.bar) so it can also be rendered offline for tests.        */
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
  const MOODS = {
    camp:    { bpm: 58, drums: 0,   pluck: 0.55, pad: 1,   wind: 1, oct: 0 },
    battle:  { bpm: 96, drums: 1,   pluck: 0.8,  pad: 0.8, wind: 0.2, oct: 0 },
    victory: { bpm: 84, drums: 0.5, pluck: 1,    pad: 1,   wind: 0, oct: 1 },
    defeat:  { bpm: 48, drums: 0.3, pluck: 0.25, pad: 1,   wind: 1, oct: -1 }
  };

  function degreeFreq(mode, deg, oct) {
    const n = mode.scale.length;
    const o = Math.floor(deg / n), i = ((deg % n) + n) % n;
    return mode.root * Math.pow(2, (mode.scale[i] + 12 * (o + (oct || 0))) / 12);
  }

  /* One bar (4 beats) of events, relative to the bar start, in seconds. Deterministic. */
  function bar(civId, moodId, barIndex, seed) {
    const mode = MODES[civId] || MODES.rome, mood = MOODS[moodId] || MOODS.camp;
    const rand = CAW.rng.make((seed || 1) * 7919 + barIndex * 104729 + civId.length * 31);
    const beat = 60 / mood.bpm, len = beat * 4, ev = [];
    // harmony walks the scale: i - bVII/IV - v - i, depending on the bar
    const prog = [0, 3, 4, 0, 5, 3, 4, 2];
    const rootDeg = prog[barIndex % prog.length];
    const chord = [rootDeg, rootDeg + 2, rootDeg + 4];
    chord.forEach(function (d, i) {
      ev.push({ t: i * 0.04, dur: len * 1.05, f: degreeFreq(mode, d, -1 + mood.oct), type: 'pad', g: 0.085 * mood.pad });
    });
    if (mode.scale.length === 5) ev.push({ t: 0, dur: len, f: degreeFreq(mode, rootDeg, -2 + mood.oct), type: 'pad', g: 0.06 * mood.pad });
    // melody: pentatonic-ish plucks
    const steps = moodId === 'battle' ? 8 : 4;
    let deg = rootDeg + 7;
    for (let i = 0; i < steps; i++) {
      if (rand() > mood.pluck) continue;
      deg += Math.floor(rand() * 5) - 2;
      deg = Math.max(rootDeg + 2, Math.min(rootDeg + 11, deg));
      ev.push({ t: i * len / steps + (rand() * 0.03), dur: beat * 1.4, f: degreeFreq(mode, deg, mood.oct), type: 'pluck', g: 0.09, civ: civId });
    }
    if (moodId === 'victory' && barIndex % 2 === 0) {
      [0, 2, 4, 7].forEach(function (d, i) { ev.push({ t: i * beat * 0.5, dur: beat, f: degreeFreq(mode, rootDeg + d, 1), type: 'pluck', g: 0.1, civ: civId }); });
    }
    if (mood.drums) {
      for (let i = 0; i < 4; i++) {
        if (i === 0 || (moodId === 'battle' && (i === 2 || rand() < 0.4))) ev.push({ t: i * beat, dur: 0.4, f: 62 + rand() * 6, type: 'drum', g: 0.28 * mood.drums });
      }
      if (moodId === 'battle') ev.push({ t: beat * 3.5, dur: 0.2, f: 90, type: 'drum', g: 0.14 });
    }
    if (mood.wind > 0.3) ev.push({ t: 0, dur: len, f: 400 + rand() * 600, type: 'wind', g: 0.028 * mood.wind });
    return { events: ev, len: len };
  }
  CAW.music = { bar: bar, MODES: MODES, MOODS: MOODS, degreeFreq: degreeFreq };

  /* ---------------------------------------------------------------- voices */
  function noiseBuffer(ctx, secs) {
    const buf = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * secs)), ctx.sampleRate);
    const d = buf.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = (s / 4294967296) * 2 - 1; }
    return buf;
  }
  function reverbIR(ctx, secs) {
    const n = Math.floor(ctx.sampleRate * secs), buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch); let s = 777 + ch * 99;
      for (let i = 0; i < n; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = ((s / 4294967296) * 2 - 1) * Math.pow(1 - i / n, 2.4); }
    }
    return buf;
  }
  function env(g, t, a, peak, d, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + Math.max(0.05, d) + (rel || 0));
  }

  function play(ctx, out, rev, ev, when, noise) {
    const t = when + ev.t;
    if (ev.type === 'pad') {
      const g = ctx.createGain(), lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 900;
      [-6, 5].forEach(function (det) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = ev.f; o.detune.value = det;
        o.connect(lp); o.start(t); o.stop(t + ev.dur + 1.5);
      });
      lp.connect(g); g.connect(out); g.connect(rev);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(ev.g, t + ev.dur * 0.35);
      g.gain.linearRampToValueAtTime(ev.g * 0.7, t + ev.dur * 0.8);
      g.gain.exponentialRampToValueAtTime(0.0001, t + ev.dur + 1.2);
    } else if (ev.type === 'pluck') {
      const g = ctx.createGain(), o = ctx.createOscillator(), lp = ctx.createBiquadFilter();
      // instrument colour per civilization
      const col = { rome: ['triangle', 2400], egypt: ['sawtooth', 1800], celts: ['triangle', 3200], macedon: ['square', 1500], persia: ['sawtooth', 2600], japan: ['triangle', 4200] }[ev.civ] || ['triangle', 2400];
      o.type = col[0]; o.frequency.value = ev.f;
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(col[1], t); lp.frequency.exponentialRampToValueAtTime(500, t + ev.dur);
      o.connect(lp); lp.connect(g); g.connect(out); g.connect(rev);
      env(g, t, 0.006, ev.g, ev.dur * 0.8, 0.2);
      o.start(t); o.stop(t + ev.dur + 0.5);
    } else if (ev.type === 'drum') {
      const g = ctx.createGain(), o = ctx.createOscillator();
      o.type = 'sine'; o.frequency.setValueAtTime(ev.f * 2.2, t); o.frequency.exponentialRampToValueAtTime(ev.f, t + 0.12);
      o.connect(g); g.connect(out); g.connect(rev);
      env(g, t, 0.004, ev.g, ev.dur * 0.6, 0.1);
      o.start(t); o.stop(t + ev.dur + 0.3);
      const n = ctx.createBufferSource(), ng = ctx.createGain(), bp = ctx.createBiquadFilter();
      n.buffer = noise; bp.type = 'bandpass'; bp.frequency.value = 400; n.connect(bp); bp.connect(ng); ng.connect(out);
      env(ng, t, 0.002, ev.g * 0.35, 0.05, 0.05); n.start(t, 0, 0.2);
    } else if (ev.type === 'wind') {
      const n = ctx.createBufferSource(), g = ctx.createGain(), bp = ctx.createBiquadFilter();
      n.buffer = noise; n.loop = true; bp.type = 'bandpass'; bp.frequency.value = ev.f; bp.Q.value = 0.8;
      n.connect(bp); bp.connect(g); g.connect(out); g.connect(rev);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(ev.g, t + ev.dur * 0.5); g.gain.linearRampToValueAtTime(0.0001, t + ev.dur + 0.4);
      n.start(t); n.stop(t + ev.dur + 0.6);
    } else if (ev.type === 'tone') {
      const g = ctx.createGain(), o = ctx.createOscillator();
      o.type = ev.wave || 'triangle'; o.frequency.setValueAtTime(ev.f, t);
      if (ev.to) o.frequency.exponentialRampToValueAtTime(ev.to, t + ev.dur);
      o.connect(g); g.connect(out); g.connect(rev);
      env(g, t, 0.004, ev.g, ev.dur * 0.7, 0.1); o.start(t); o.stop(t + ev.dur + 0.3);
    } else if (ev.type === 'hit') {
      const n = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      n.buffer = noise; f.type = ev.hp ? 'highpass' : 'lowpass'; f.frequency.value = ev.hp || 1800;
      n.connect(f); f.connect(g); g.connect(out); g.connect(rev);
      env(g, t, 0.002, ev.g, ev.dur, 0.05); n.start(t, 0, Math.min(ev.dur + 0.1, 0.9));
    }
  }

  /* Sound effects as tiny event lists (shared with the offline renderer). */
  const SFX = {
    click:   [{ t: 0, dur: 0.05, f: 1100, type: 'tone', wave: 'square', g: 0.05 }],
    move:    [{ t: 0, dur: 0.12, f: 140, to: 90, type: 'tone', wave: 'sine', g: 0.22 }, { t: 0, dur: 0.08, type: 'hit', g: 0.1 }],
    hit:     [{ t: 0, dur: 0.16, type: 'hit', g: 0.35 }, { t: 0, dur: 0.2, f: 120, to: 55, type: 'tone', wave: 'sine', g: 0.4 }],
    miss:    [{ t: 0, dur: 0.22, type: 'hit', hp: 2500, g: 0.12 }],
    crit:    [{ t: 0, dur: 0.18, type: 'hit', g: 0.4 }, { t: 0, dur: 0.3, f: 100, to: 45, type: 'tone', wave: 'sine', g: 0.5 }, { t: 0.05, dur: 0.6, f: 1568, type: 'tone', wave: 'triangle', g: 0.07 }],
    kill:    [{ t: 0, dur: 0.2, type: 'hit', g: 0.4 }, { t: 0, dur: 0.5, f: 90, to: 40, type: 'tone', wave: 'sine', g: 0.5 }],
    check:   [{ t: 0, dur: 0.25, f: 440, type: 'tone', wave: 'square', g: 0.07 }, { t: 0.22, dur: 0.4, f: 330, type: 'tone', wave: 'square', g: 0.07 }],
    promote: [523, 659, 784, 1047].map(function (f, i) { return { t: i * 0.09, dur: 0.35, f: f, type: 'tone', wave: 'triangle', g: 0.12 }; }),
    potion:  [{ t: 0, dur: 0.5, f: 300, to: 900, type: 'tone', wave: 'sine', g: 0.12 }, { t: 0.1, dur: 0.4, f: 420, to: 1100, type: 'tone', wave: 'sine', g: 0.08 }],
    steal:   [{ t: 0, dur: 0.1, f: 1760, type: 'tone', wave: 'triangle', g: 0.1 }, { t: 0.08, dur: 0.12, f: 2349, type: 'tone', wave: 'triangle', g: 0.1 }, { t: 0.16, dur: 0.3, f: 2093, type: 'tone', wave: 'triangle', g: 0.08 }]
  };

  /* ---------------------------------------------------------------- engine */
  const KEY = 'caw_audio_v1';
  const A = {
    ctx: null, master: null, rev: null, noise: null,
    muted: false, vol: 0.5, mood: null, civ: 'rome', seed: 1,
    barIndex: 0, nextTime: 0, timer: null, unlocked: false,

    load: function () {
      try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { A.muted = !!s.muted; A.vol = s.vol == null ? 0.5 : s.vol; } } catch (e) { /* ignore */ }
    },
    persist: function () { try { localStorage.setItem(KEY, JSON.stringify({ muted: A.muted, vol: A.vol })); } catch (e) { /* ignore */ } },

    graph: function (ctx) {
      const out = ctx.createGain(), comp = ctx.createDynamicsCompressor(), rev = ctx.createGain(), conv = ctx.createConvolver();
      conv.buffer = reverbIR(ctx, 2.4); rev.gain.value = 0.5; rev.connect(conv); conv.connect(out);
      out.connect(comp); comp.connect(ctx.destination);
      return { out: out, rev: rev };
    },

    unlock: function () {
      if (A.unlocked) { if (A.ctx && A.ctx.state === 'suspended' && !A.muted) A.ctx.resume(); return; }
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;
      try {
        A.ctx = new AC();
        const g = A.graph(A.ctx); A.master = g.out; A.rev = g.rev;
        A.noise = noiseBuffer(A.ctx, 2);
        A.master.gain.value = A.muted ? 0 : A.vol;
        A.unlocked = true;
        if (A.mood) { A.newSession(); A.start(); }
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
      A.barIndex = 0; A.nextTime = A.ctx.currentTime + 0.3;
      A.newSession();
      A.start();
    },

    /* Each mood gets its own bus; the previous one fades out so moods never overlap. */
    newSession: function () {
      const old = A.sess, ctx = A.ctx, now = ctx.currentTime;
      if (old) {
        old.out.gain.cancelScheduledValues(now);
        old.out.gain.setValueAtTime(old.out.gain.value, now);
        old.out.gain.linearRampToValueAtTime(0.0001, now + 0.6);
        setTimeout(function () { try { old.out.disconnect(); old.rev.disconnect(); } catch (e) { /* ignore */ } }, 900);
      }
      const out = ctx.createGain(), rev = ctx.createGain();
      out.gain.setValueAtTime(0.0001, now); out.gain.linearRampToValueAtTime(1, now + 0.5);
      out.connect(A.master); rev.connect(A.rev);
      A.sess = { out: out, rev: rev };
    },

    start: function () {
      if (!A.unlocked || A.muted) return;
      if (A.ctx.state === 'suspended') A.ctx.resume();
      if (A.timer) clearInterval(A.timer);
      if (A.nextTime < A.ctx.currentTime) A.nextTime = A.ctx.currentTime + 0.1;
      A.pump(); A.timer = setInterval(A.pump, 500);
    },
    pause: function () { if (A.timer) { clearInterval(A.timer); A.timer = null; } if (A.ctx && A.ctx.state === 'running') A.ctx.suspend(); },
    resume: function () { if (A.unlocked && !A.muted) { A.ctx.resume(); A.start(); } },

    pump: function () {
      if (!A.ctx || !A.mood || A.muted) return;
      while (A.nextTime < A.ctx.currentTime + 2.5) {
        // one-shot moods (victory/defeat) play 8 bars and then drop back to ambience
        const b = bar(A.civ, A.mood, A.barIndex, A.seed);
        if (!A.sess) A.newSession();
        b.events.forEach(function (e) { play(A.ctx, A.sess.out, A.sess.rev, e, A.nextTime, A.noise); });
        A.nextTime += b.len; A.barIndex++;
        if ((A.mood === 'victory' || A.mood === 'defeat') && A.barIndex >= 8) { A.mood = 'camp'; A.barIndex = 0; }
      }
    },

    sfx: function (name) {
      if (!A.unlocked || A.muted || !SFX[name]) return;
      const t = A.ctx.currentTime + 0.01;
      if (A.sess && name !== 'click') { const g = A.sess.out.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.45, t + 0.04); g.linearRampToValueAtTime(1, t + 0.9); }
      SFX[name].forEach(function (e) { play(A.ctx, A.master, A.rev, e, t, A.noise); });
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
    SFX_NAMES: Object.keys(SFX)
  };
  CAW.audio = A;
})(typeof window !== 'undefined' ? window : globalThis);
