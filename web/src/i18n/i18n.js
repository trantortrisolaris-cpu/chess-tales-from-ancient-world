/* Languages. English is written in the code itself; every other language is a locale file
 * (src/i18n/xx.js) with two parts:
 *   ui   — { 'English text with {placeholders}': 'translation' } for CAW.t()
 *   data — overlays for the game data (civs, pieces, items, history...), same shape as the data.
 * A missing translation simply falls back to English. Load this file before any other. */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});
  const STORE_KEY = 'caw_lang';

  CAW.LANGS = [
    { id: 'en', name: 'English',   flag: '🇬🇧' },
    { id: 'es', name: 'Español',   flag: '🇪🇸' },
    { id: 'fr', name: 'Français',  flag: '🇫🇷' },
    { id: 'de', name: 'Deutsch',   flag: '🇩🇪' },
    { id: 'it', name: 'Italiano',  flag: '🇮🇹' },
    { id: 'pt', name: 'Português', flag: '🇵🇹' }
  ];
  CAW.LOCALES = CAW.LOCALES || {};

  let current = 'en';

  function fmt(s, v) {
    if (!v) return s;
    return s.replace(/\{(\w+)\}/g, function (m, k) { return v[k] != null ? v[k] : m; });
  }

  /* Translate an English string; {name} placeholders are filled from `vars`. */
  CAW.t = function (s, vars) {
    const L = CAW.LOCALES[current];
    const tr = L && L.ui && L.ui[s];
    return fmt(tr || s, vars);
  };
  /* Singular / plural: CAW.tn(n, '{n} wound', '{n} wounds'). */
  CAW.tn = function (n, one, many, vars) {
    return CAW.t(n === 1 ? one : many, Object.assign({ n: n }, vars || {}));
  };

  /* ---------------------------------------------------------- data overlays */
  const saved = [];          // [object, key, englishValue] — to switch back
  function restore() {
    for (let i = saved.length - 1; i >= 0; i--) saved[i][0][saved[i][1]] = saved[i][2];
    saved.length = 0;
  }
  function put(obj, key, value) { saved.push([obj, key, obj[key]]); obj[key] = value; }
  function overlay(obj, ov) {
    if (!obj || !ov) return;
    Object.keys(ov).forEach(function (k) {
      const v = ov[k];
      if (!(k in obj)) return;
      if (v && typeof v === 'object') overlay(obj[k], v);
      else if (typeof v === 'string') put(obj, k, v);
    });
  }
  function roots() {
    return {
      civs: CAW.CIVS, pieces: CAW.PIECES, pieceNames: CAW.PIECE_NAMES, items: CAW.ITEMS,
      potions: CAW.POTIONS, actions: CAW.ACTIONS, terrain: CAW.TERRAIN, moveClasses: CAW.MOVE_CLASSES,
      history: CAW.HISTORY, commanders: CAW.COMMANDERS, difficulty: CAW.DIFFICULTIES,
      provinces: CAW.WORLD && CAW.WORLD.byId
    };
  }
  function applyData(data) {
    const r = roots();
    Object.keys(data || {}).forEach(function (k) {
      if (k === 'seas') return;
      overlay(r[k], data[k]);
    });
    // sea labels are keyed by their English name
    if (data && data.seas && CAW.WORLD) {
      CAW.WORLD.seas.forEach(function (s) { if (data.seas[s.t]) put(s, 't', data.seas[s.t]); });
    }
  }

  function supported(id) { return CAW.LANGS.some(function (l) { return l.id === id; }); }

  CAW.i18n = {
    get lang() { return current; },
    supported: supported,
    /* Saved choice, else the device language, else English. */
    detect: function () {
      let id = null;
      try { id = global.localStorage && global.localStorage.getItem(STORE_KEY); } catch (e) { /* private mode */ }
      if (supported(id)) return id;
      const nav = global.navigator && (global.navigator.language || '');
      const two = String(nav).slice(0, 2).toLowerCase();
      return supported(two) ? two : 'en';
    },
    set: function (id, persist) {
      if (!supported(id)) id = 'en';
      restore();
      current = id;
      if (id !== 'en' && CAW.LOCALES[id]) applyData(CAW.LOCALES[id].data);
      if (CAW.describeItems) CAW.describeItems();
      if (global.document && global.document.documentElement) global.document.documentElement.lang = id;
      if (persist) { try { global.localStorage.setItem(STORE_KEY, id); } catch (e) { /* private mode */ } }
      return id;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
