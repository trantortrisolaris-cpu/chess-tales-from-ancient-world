/* Piece art: every civilization dresses the six chess pieces in its own regalia.
 * A piece = pedestal + silhouette + civ emblem + civ headgear/crest, all inline SVG (64x64).
 * Add a civilization by adding one entry to KIT — nothing else in the game needs to change. */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});
  const INK = '#1a0f07';

  function path(d, fill, sw) { return '<path d="' + d + '" fill="' + fill + '" stroke="' + INK + '" stroke-opacity=".78" stroke-width="' + ((sw == null ? 1.3 : sw) * 0.8).toFixed(2) + '" stroke-linejoin="round"/>'; }
  function line(d, stroke, w) { return '<path d="' + d + '" fill="none" stroke="' + stroke + '" stroke-width="' + (w || 1.6) + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function circ(cx, cy, r, fill) { return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + fill + '" stroke="' + INK + '" stroke-opacity=".78" stroke-width=".8"/>'; }

  /* Turned (lathe) silhouettes, like a carved Staunton piece: a profile of [y, half-width]
   * pairs from the collar down to the foot, smoothed and mirrored. */
  function smooth(pts) {
    let d = '';
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ' C' + c1[0].toFixed(2) + ' ' + c1[1].toFixed(2) + ' ' + c2[0].toFixed(2) + ' ' + c2[1].toFixed(2) + ' ' + p2[0].toFixed(2) + ' ' + p2[1].toFixed(2);
    }
    return d;
  }
  function lathe(prof) {
    const right = prof.map(function (q) { return [32 + q[1], q[0]]; });
    const left = prof.slice().reverse().map(function (q) { return [32 - q[1], q[0]]; });
    return 'M' + left[left.length - 1][0] + ' ' + left[left.length - 1][1] + ' L' + right[0][0] + ' ' + right[0][1] + smooth(right) +
      ' L' + left[0][0] + ' ' + left[0][1] + smooth(left) + 'Z';
  }
  function widthAt(prof, y) {
    for (let i = 0; i < prof.length - 1; i++) {
      const a = prof[i], b = prof[i + 1];
      if (y >= a[0] && y <= b[0]) return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]);
    }
    return prof[prof.length - 1][1];
  }
  const PROFILE = {
    pawn:   [[30, 6], [31.4, 4.2], [35, 4.7], [39, 6.6], [43, 9.4], [46, 11.6], [49, 12.6]],
    bishop: [[29.6, 5.4], [31.2, 3.8], [36, 4.5], [40, 6.6], [44, 9.6], [49, 12.6]],
    rook:   [[25, 10.6], [27.4, 9.2], [33, 8.5], [40, 9.2], [44, 10.8], [47, 12.4], [49, 13]],
    queen:  [[28, 7], [30.2, 4.9], [35, 5.5], [40, 7.8], [44, 10.6], [47, 13], [49, 13.6]],
    king:   [[28, 7.4], [30.2, 5.3], [35, 5.9], [40, 8.2], [44, 11], [47, 13.4], [49, 14]],
    knight: [[42, 9.4], [45, 11.8], [47.5, 13], [49, 13.4]]
  };
  const COLLAR = { pawn: [30.4, 7.3], bishop: [30.2, 6.6], rook: [25.6, 11.6], queen: [28.8, 8.4], king: [28.8, 8.8] };
  const KNIGHT = 'M19 45 C18.5 40 20.5 35 24.5 31.5 C22.5 28 22.4 23.5 25 19.8 L24 12.6 L29.2 16.6 C31.4 15.6 34.4 15.8 36.6 16.8 ' +
    'C42.4 19.2 47 25 48 31 C48.4 33.4 47.2 35.4 45 35.4 C42.8 35.4 41.2 33.6 38.8 33.2 C36.8 33 35.8 34.8 37 36.8 C39.6 40 42.6 42.6 44.6 45Z';

  const BODY = {
    pawn: lathe(PROFILE.pawn), rook: lathe(PROFILE.rook), bishop: lathe(PROFILE.bishop),
    queen: lathe(PROFILE.queen), king: lathe(PROFILE.king), knight: KNIGHT
  };
  const HEAD = { pawn: [32, 23, 7], bishop: [32, 23, 6], queen: [32, 22, 6], king: [32, 22, 6.4] };
  const EMBLEM_AT = { pawn: [32, 42], rook: [32, 40], bishop: [32, 42], knight: [33, 43], queen: [32, 41], king: [32, 41] };

  /* Colours: m = piece, a = accent (the other civ colour), k = civ metal. */
  const KIT = {
    /* ------------------------------------------------ Rome: steel, red plumes, laurel */
    rome: {
      metal: '#c9ced3',
      emblem: function (x, y, k) { return line('M' + (x - 6) + ' ' + (y - 3) + ' L' + x + ' ' + (y + 2) + ' L' + (x + 6) + ' ' + (y - 3), k, 2) + line('M' + (x - 6) + ' ' + (y + 2) + ' L' + x + ' ' + (y + 7) + ' L' + (x + 6) + ' ' + (y + 2), k, 2); },
      top: {
        pawn:   function (m, a, k) { return path('M24 24 C24 14 40 14 40 24 V28 H24Z', k) + path('M27 17 C29 8 37 8 38 17 L35 16 C34 12 31 12 29 16Z', a) + line('M26 26 V30 M38 26 V30', INK, 1.2); },
        rook:   function (m, a, k) { return path('M20 26 V16 H25 V20 H29 V16 H35 V20 H39 V16 H44 V26Z', m) + path('M28 26 V21 Q32 18 36 21 V26Z', INK, 0); },
        bishop: function (m, a, k) { return path('M25 30 C26 20 29 14 32 10 C35 14 38 20 39 30Z', a) + path('M25 30 H39 V27 H25Z', k); },
        knight: function (m, a, k) { return path('M23 22 C18 14 23 7 31 9 L29 18Z', a) + line('M25 17 L29 11', k, 1.2); },
        queen:  function (m, a, k) { return wreath('#8aab4a', 0) + circ(32, 12.5, 2, a); },
        king:   function (m, a, k) { return wreath('#8aab4a', 0) + path('M29 13 L32 5 L35 13Z', '#e3c06a') + circ(32, 15, 2.2, a); }
      }
    },
    /* ------------------------------------------------ Egypt: nemes, uraeus, pschent */
    egypt: {
      metal: '#e6c15a',
      emblem: function (x, y, k) { return path('M' + (x - 6) + ' ' + y + ' Q' + x + ' ' + (y - 6) + ' ' + (x + 6) + ' ' + y + ' Q' + x + ' ' + (y + 6) + ' ' + (x - 6) + ' ' + y + 'Z', k, 1) + '<circle cx="' + x + '" cy="' + y + '" r="2" fill="' + INK + '"/>' + line('M' + x + ' ' + (y + 3) + ' V' + (y + 7), k, 1.6); },
      top: {
        pawn:   function (m, a, k) { return path('M23 33 L25 20 C27 14 37 14 39 20 L41 33 L37 28 V22 H27 V28Z', a) + line('M26 20 H38', k, 1.6) + circ(32, 17, 1.6, k); },
        rook:   function (m, a, k) { return path('M22 26 L24 19 H40 L42 26Z', m) + path('M20 19 H44 V15 Q32 11 20 15Z', k); },
        bishop: function (m, a, k) { return path('M28 29 C28 20 30 12 32 7 C34 12 36 20 36 29Z', '#efe7cf') + line('M27 21 Q23 14 27 8 M37 21 Q41 14 37 8', a, 1.8); },
        knight: function (m, a, k) { return circ(30, 13, 3.6, '#d8503f') + line('M25 22 Q22 12 27 9', k, 1.8) + path('M26 17 Q30 20 34 17 L32 21Z', k, 0.8); },
        queen:  function (m, a, k) { return line('M25 19 C21 13 24 9 28 11', k, 2) + line('M39 19 C43 13 40 9 36 11', k, 2) + circ(32, 12.5, 3.6, '#d8503f') + path('M30 17 Q32 12 34 17 Q32 21 30 17Z', k, .8); },
        king:   function (m, a, k) { return path('M29 21 L30 6 Q32 3 34 6 L35 21Z', '#efe7cf') + path('M26 24 L28 17 H36 L38 24Z', '#c8402f') + circ(32, 15, 1.6, k); }
      }
    },
    /* ------------------------------------------------ Celts: bronze, torcs, spiked palisades, antlers */
    celts: {
      metal: '#c98b3b',
      emblem: function (x, y, k) { return '<circle cx="' + x + '" cy="' + y + '" r="5.4" fill="none" stroke="' + k + '" stroke-width="1.8"/>' + line('M' + x + ' ' + y + ' q-3 -1 -2 -4 M' + x + ' ' + y + ' q3 -1 4 2 M' + x + ' ' + y + ' q-1 3 -4 3', k, 1.4); },
      top: {
        pawn:   function (m, a, k) { return path('M24 24 C24 15 40 15 40 24Z', k) + circ(32, 14, 2, a) + line('M24 24 L22 33 M40 24 L42 33', a, 2.4); },
        rook:   function (m, a, k) { return path('M21 26 V19 L24 12 L27 19 L30 12 L33 19 L36 12 L39 19 L42 12 L43 26Z', m); },
        bishop: function (m, a, k) { return path('M24 31 C22 19 29 11 32 11 C35 11 42 19 40 31Z', a) + line('M37 14 Q46 14 44 23 Q42 18 37 18', k, 2.2); },
        knight: function (m, a, k) { return path('M23 21 C19 13 24 7 30 10 L28 18Z', a) + line('M30 12 L27 5 M30 12 L35 6 M30 12 L37 11', k, 1.6); },
        queen:  function (m, a, k) { return line('M25 17 Q32 13 39 17', k, 2.6) + circ(25, 18, 1.8, k) + circ(39, 18, 1.8, k) + line('M25 20 C21 29 22 38 24 44 M39 20 C43 29 42 38 40 44', a, 3); },
        king:   function (m, a, k) { return path('M25 24 C25 14 39 14 39 24Z', k) + path('M26 18 C20 16 16 10 14 5 C18 7 24 9 28 13Z', a) + path('M38 18 C44 16 48 10 50 5 C46 7 40 9 36 13Z', a); }
      }
    },
    /* ------------------------------------------------ Macedon: horsehair plumes, sun diadems, petasos */
    macedon: {
      metal: '#e0c46a',
      emblem: function (x, y, k) { return '<g transform="translate(' + x + ' ' + y + ')" fill="' + k + '" stroke="' + INK + '" stroke-width=".6">' + [0, 45, 90, 135].map(function (r) { return '<path d="M-1.6 0 L0 -7 L1.6 0Z M-1.6 0 L0 7 L1.6 0Z" transform="rotate(' + r + ')"/>'; }).join('') + '<circle r="2"/></g>'; },
      top: {
        pawn:   function (m, a, k) { return path('M24 25 C23 15 39 14 40 24 L37 25 V28 H27 V25Z', k) + path('M30 15 C33 8 40 10 41 14 C37 13 34 14 33 16Z', a); },
        rook:   function (m, a, k) { return path('M20 26 V15 H26 V19 H30 V15 H34 V19 H38 V15 H44 V26Z', m) + line('M32 15 V6', k, 1.4) + path('M32 6 L41 9 L32 12Z', a, .8); },
        bishop: function (m, a, k) { return path('M18 27 Q32 21 46 27 Q32 30 18 27Z', k) + path('M26 26 C26 16 38 16 38 26Z', a); },
        knight: function (m, a, k) { return path('M22 22 C19 10 28 4 37 8 L30 18Z', a) + line('M24 14 L30 11', k, 1.2); },
        queen:  function (m, a, k) { return path('M25 18 H39 V20 H25Z', k) + line('M26 18 V12 M29 18 V10 M32 18 V9 M35 18 V10 M38 18 V12', k, 1.8); },
        king:   function (m, a, k) { return path('M25 25 C25 14 39 14 39 25Z', k) + path('M31 15 C28 4 40 2 42 10 C38 8 35 11 34 15Z', a) + line('M25 20 H39', INK, 1); }
      }
    },
    /* ------------------------------------------------ Persia: fluted tiaras, stepped merlons, magi */
    persia: {
      metal: '#e0b34a',
      emblem: function (x, y, k) { return circ(x, y, 2.6, k) + path('M' + (x - 3) + ' ' + y + ' Q' + (x - 9) + ' ' + (y - 4) + ' ' + (x - 13) + ' ' + y + ' Q' + (x - 9) + ' ' + (y - 1) + ' ' + (x - 3) + ' ' + (y + 2) + 'Z', k, .8) + path('M' + (x + 3) + ' ' + y + ' Q' + (x + 9) + ' ' + (y - 4) + ' ' + (x + 13) + ' ' + y + ' Q' + (x + 9) + ' ' + (y - 1) + ' ' + (x + 3) + ' ' + (y + 2) + 'Z', k, .8); },
      top: {
        pawn:   function (m, a, k) { return path('M24 26 C23 14 36 13 38 18 L40 24 V28 H24Z', a) + line('M24 26 H40', k, 2); },
        rook:   function (m, a, k) { return path('M20 26 V20 H24 V16 H28 V20 H36 V16 H40 V20 H44 V26Z', m); },
        bishop: function (m, a, k) { return path('M25 30 C26 18 30 9 32 5 C34 9 38 18 39 30Z', a) + path('M25 30 H39 V27 H25Z', k); },
        knight: function (m, a, k) { return path('M25 20 C21 12 27 6 33 9 L29 18Z', a) + circ(24, 22, 2.2, k) + line('M24 22 V27', k, 1.4); },
        queen:  function (m, a, k) { return path('M25 20 L26 12 H29 L30 16 L32 11 L34 16 L35 12 H38 L39 20Z', k); },
        king:   function (m, a, k) { return path('M25 22 V10 H28 V13 H30 V8 H34 V13 H36 V10 H39 V22Z', k) + line('M30 14 V21 M34 14 V21', INK, 1) + circ(32, 18, 1.5, a); }
      }
    },
    /* ------------------------------------------------ Japan: jingasa, tenshu roofs, kabuto crescents */
    japan: {
      metal: '#4b525d',
      emblem: function (x, y, k) { return circ(x, y, 5, k) + '<circle cx="' + x + '" cy="' + y + '" r="2.2" fill="#f0e6d2"/>'; },
      top: {
        pawn:   function (m, a, k) { return path('M18 26 L32 10 L46 26Z', k) + line('M22 26 L26 31 M42 26 L38 31', a, 1.4); },
        rook:   function (m, a, k) { return path('M15 26 Q32 19 49 26 L46 21 Q32 15 18 21Z', k) + path('M22 21 Q32 12 42 21 L40 16 Q32 9 24 16Z', a); },
        bishop: function (m, a, k) { return path('M25 29 C24 16 36 12 40 14 C39 20 39 24 39 29Z', a) + path('M25 29 H39 V26 H25Z', k); },
        knight: function (m, a, k) { return path('M24 20 Q28 6 37 12 Q31 11 29 20Z', k) + circ(27, 16, 1.8, a); },
        queen:  function (m, a, k) { return circ(32, 14, 4.6, m) + line('M26 14 L17 10 M38 14 L47 10', k, 1.6) + circ(17, 10, 1.6, a) + circ(47, 10, 1.6, a); },
        king:   function (m, a, k) { return path('M25 25 C25 15 39 15 39 25Z', k) + path('M26 17 Q22 6 30 4 Q26 9 29 16Z', a) + path('M38 17 Q42 6 34 4 Q38 9 35 16Z', a) + circ(32, 17, 1.8, '#e3c06a'); }
      }
    }
  };


  /* ---- colour helpers (shading) ---- */
  function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function shade(h, f) { // f > 0 lightens, f < 0 darkens
    const c = hex2rgb(h).map(function (v) { return Math.max(0, Math.min(255, Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f)))); });
    return '#' + c.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
  }
  const poly = function (pts, fill, sw) { return path('M' + pts.map(function (q) { return q.join(' '); }).join(' L') + 'Z', fill, sw); };

  /* Civ-specific titles for the six chess pieces. */
  CAW.PIECE_NAMES = {
    rome:    { pawn: 'Legionary',   knight: 'Eques',        bishop: 'Augur',   rook: 'Castra Tower',  queen: 'Legate',            king: 'Imperator' },
    egypt:   { pawn: 'Spearman',    knight: 'Charioteer',   bishop: 'Priest',  rook: 'Temple Pylon',  queen: 'Sekhmet\'s Champion', king: 'Pharaoh' },
    celts:   { pawn: 'Warrior',     knight: 'Horse-lord',   bishop: 'Druid',   rook: 'Hillfort Tower', queen: 'Shieldmaiden',      king: 'Chieftain' },
    macedon: { pawn: 'Phalangite',  knight: 'Companion',    bishop: 'Seer',    rook: 'Helepolis',     queen: 'Olympias',          king: 'Basileus' },
    persia:  { pawn: 'Immortal',    knight: 'Cataphract',   bishop: 'Magus',   rook: 'Gate Tower',    queen: 'Artemisia',         king: 'Great King' },
    japan:   { pawn: 'Ashigaru',    knight: 'Mounted Bushi', bishop: 'Miko',   rook: 'Yagura',        queen: 'Tomoe Gozen',       king: 'Shogun' }
  };
  CAW.pieceName = function (type, civId) {
    const n = CAW.PIECE_NAMES[civId];
    return (n && n[type]) || (CAW.PIECES[type] || {}).name || type;
  };

  /* Pedestal per civilization: the stone each culture would stand its heroes on. */
  const PLINTH = {
    rome:    function (m, a, k) { return path('M10 59 H54 V54 H10Z', shade(a, -0.1), 1.4) + path('M14 54 H50 V49 H14Z', m, 1.2) + line('M18 51.5 H46', k, .8) + line('M22 56.5 H42', shade(a, .35), .8); },
    egypt:   function (m, a, k) { return path('M8 59 H56 V55 H8Z', shade(a, -0.1), 1.4) + path('M12 55 H52 V52 H12Z', a, 1) + path('M16 52 H48 V49 H16Z', m, 1.2) + '<g fill="' + k + '" opacity=".8">' + [18, 24, 30, 36, 42].map(function (x) { return '<rect x="' + x + '" y="56.2" width="2.4" height="1.6"/>'; }).join('') + '</g>'; },
    celts:   function (m, a, k) { return path('M10 59 Q32 62 54 59 L52 54 H12Z', shade(a, -0.15), 1.4) + path('M15 54 H49 V49 H15Z', m, 1.2) + line('M16 56.5 q4 -3 8 0 t8 0 t8 0 t8 0', k, 1); },
    macedon: function (m, a, k) { return path('M10 59 H54 V54 H10Z', a, 1.4) + path('M14 54 H50 V49 H14Z', m, 1.2) + '<circle cx="32" cy="56.5" r="1.8" fill="' + k + '"/>' + line('M16 56.5 H26 M38 56.5 H48', k, 1); },
    persia:  function (m, a, k) { return path('M10 59 H54 V54 H10Z', shade(a, -0.2), 1.4) + path('M14 54 H50 V49 H14Z', m, 1.2) + '<g fill="' + k + '">' + [16, 22, 28, 34, 40, 46].map(function (x) { return '<path d="M' + x + ' 57.5 l2 -2.4 l2 2.4Z"/>'; }).join('') + '</g>'; },
    japan:   function (m, a, k) { return path('M11 59 H53 V54 H11Z', shade(a, -0.25), 1.4) + path('M15 54 H49 V49 H15Z', m, 1.2) + line('M13 56.6 H51', shade(m, .4), 1) + '<circle cx="32" cy="51.6" r="1.4" fill="' + k + '"/>'; }
  };

  /* Civ + piece "gear": the weapon, shield, robe or engine that makes each figure unique.
   * Drawn on top of the body, under the headgear. */
  const GEAR = {
    rome: {
      pawn:   function (m, a, k) { return line('M44 46 V14', '#8a6a3b', 1.6) + path('M44 14 L42.4 19 H45.6Z', '#cfd4da', .8) + path('M20 24 H31 V47 H20Z', '#a9332a', 1.3) + path('M20 24 H31 V27 H20Z', k, .7) + circ(25.5, 35.5, 2.2, k) + line('M25.5 27 V45', k, .9); },
      knight: function (m, a, k) { return path('M20 40 L28 36 L31 44 L22 47Z', '#a9332a', 1) + line('M20 40 L28 36', k, 1); },
      bishop: function (m, a, k) { return path('M22 49 C25 40 27 34 28 31 H36 C37 34 39 40 42 49Z', '#f3efe2', 1.2) + path('M28 31 L36 42 L38 31Z', '#7b2a8a', .9) + line('M46 48 V24 Q46 20 43 21', '#8a6a3b', 1.6); },
      rook:   function (m, a, k) { return '<g stroke="' + INK + '" stroke-width=".6" fill="none">' + line('M22 32 H42 M21.5 38 H42.5 M21 44 H43', shade(m, -.35), .9) + line('M28 26 V32 M36 32 V38 M29 38 V44 M37 44 V49', shade(m, -.35), .9) + '</g>' + path('M28 49 V41 Q32 36 36 41 V49Z', INK, 0) + path('M31.4 26 H32.6 V32 H31.4Z', k, .4); },
      queen:  function (m, a, k) { return path('M21 49 L26 30 L32 36 L38 30 L43 49Z', '#a9332a', 1.2) + line('M26 30 L32 36 L38 30', k, 1.4) + line('M45 49 V27', '#8a6a3b', 1.6) + path('M45 27 L43.4 31 H46.6Z', k, .6); },
      king:   function (m, a, k) { return path('M18 49 L22 30 L32 38 L42 30 L46 49Z', '#7b2a8a', 1.2) + line('M22 30 L32 38 L42 30', k, 1.6) + circ(32, 38.5, 1.6, k) + line('M19 47 H45', k, 1); }
    },
    egypt: {
      pawn:   function (m, a, k) { return line('M44 46 V13', '#8a6a3b', 1.6) + path('M44 13 L42.4 18 H45.6Z', k, .8) + path('M19 24 Q25 21 31 24 V44 Q25 49 19 44Z', '#c8402f', 1.3) + line('M25 25 V45', k, 1) + circ(25, 34, 2, k); },
      knight: function (m, a, k) { return '<g>' + '<circle cx="23" cy="45" r="7" fill="none" stroke="' + INK + '" stroke-width="3"/><circle cx="23" cy="45" r="7" fill="none" stroke="' + k + '" stroke-width="1.6"/><circle cx="23" cy="45" r="1.6" fill="' + INK + '"/>' + line('M23 38 V52 M16 45 H30 M18 40 L28 50 M28 40 L18 50', k, .8) + '</g>' + path('M20 38 H46 V42 H20Z', a, 1); },
      bishop: function (m, a, k) { return path('M22 49 C24 41 27 35 28 31 H36 C37 35 40 41 42 49Z', '#f3ead0', 1.2) + path('M28 31 H36 V35 H28Z', k, .8) + path('M25 36 H39 L38 40 H26Z', k, .8) + line('M45 49 V25', '#8a6a3b', 1.6) + path('M45 25 q-4 -2 -3 -6 q4 1 3 6Z', k, .6); },
      rook:   function (m, a, k) { return path('M19 49 L23 22 H41 L45 49Z', shade(m, .05), 1.3) + path('M23 22 H41 V26 H23Z', k, .8) + '<g fill="' + INK + '" opacity=".7">' + [27, 31, 35].map(function (x) { return '<rect x="' + x + '" y="31" width="2" height="2"/><rect x="' + x + '" y="37" width="2" height="2"/>'; }).join('') + '</g>' + path('M29 49 V42 H35 V49Z', INK, 0) + path('M20 22 H44 L42 18 H22Z', k, 1); },
      queen:  function (m, a, k) { return path('M19 49 L25 29 H39 L45 49Z', '#f3ead0', 1.2) + path('M25 29 H39 L36 36 H28Z', k, 1) + line('M46 49 V30', k, 1.6) + path('M46 30 L44 34 H48Z', '#c8402f', .6) + line('M18 49 L12 36', k, 2) ; },
      king:   function (m, a, k) { return path('M20 49 L24 29 H40 L44 49Z', '#f3ead0', 1.2) + path('M24 29 H40 V34 H24Z', k, 1) + line('M30 34 V49 M34 34 V49', shade(m, -.3), .9) + line('M14 30 L24 33 M50 30 L40 33', k, 2.2) + line('M32 35 V45', '#2a4a8a', 1.6); }
    },
    celts: {
      pawn:   function (m, a, k) { return path('M18 26 Q25 22 31 26 Q33 36 31 46 Q25 50 18 46 Q16 36 18 26Z', a, 1.3) + line('M24.5 25 V47 M19 33 H30 M19 39 H30', k, 1) + circ(24.5, 36, 2.2, k) + line('M44 47 V22', '#7a4a2a', 1.8) + path('M44 22 L42 28 H46Z', '#cfd4da', .6) + line('M38 20 L46 38', '#cfd4da', 1.6); },
      knight: function (m, a, k) { return path('M20 37 L34 34 L32 42 L22 45Z', a, 1) + line('M22 38 L33 36 M22 41 L32 39', k, 1) + line('M46 48 L40 24', '#cfd4da', 1.4); },
      bishop: function (m, a, k) { return path('M21 49 C23 40 26 34 28 30 H36 C38 34 41 40 43 49Z', '#6e8b4a', 1.2) + line('M26 36 L38 44 M38 36 L26 44', '#9fc27a', 1) + path('M28 30 L32 38 L36 30', '#cfe0b0', .8) + line('M47 49 V24', '#7a4a2a', 1.8) + path('M47 24 q-5 -2 -4 -7 q5 1 4 7Z', '#d8d8c0', .6); },
      rook:   function (m, a, k) { return '<g>' + [22, 26.5, 31, 35.5, 40].map(function (x) { return path('M' + x + ' 49 V24 L' + (x + 2.2) + ' 19 L' + (x + 4.4) + ' 24 V49Z', shade('#8a5a2e', (x % 3) * .08), .9); }).join('') + '</g>' + line('M21 33 H43 M21 41 H43', '#4b2d17', 1.4) + path('M29 49 V42 Q32 38 35 42 V49Z', INK, 0); },
      queen:  function (m, a, k) { return path('M18 24 Q18 42 26 48 Q34 42 34 24 Q26 20 18 24Z', shade(a, -.1), 1.3) + circ(26, 33, 4, k) + line('M44 49 V22', '#7a4a2a', 1.8) + path('M44 22 L42 28 H46Z', '#cfd4da', .6); },
      king:   function (m, a, k) { return path('M19 49 L23 32 Q32 38 41 32 L45 49Z', '#7a2a1a', 1.2) + line('M23 32 Q32 38 41 32', k, 2) + circ(23, 32, 1.8, k) + circ(41, 32, 1.8, k) + line('M24 44 H40', k, 1); }
    },
    macedon: {
      pawn:   function (m, a, k) { return line('M46 52 L40 2', '#8a6a3b', 1.4) + path('M40 2 L38.6 8 H41.6Z', '#cfd4da', .6) + '<circle cx="25" cy="38" r="9" fill="' + shade(k, -.1) + '" stroke="' + INK + '" stroke-width="1.3"/>' + '<circle cx="25" cy="38" r="5" fill="none" stroke="' + a + '" stroke-width="1.2"/>' + '<circle cx="25" cy="38" r="2" fill="' + a + '"/>'; },
      knight: function (m, a, k) { return path('M20 38 L33 35 L32 43 L22 46Z', '#7b2a8a', 1) + line('M46 50 L41 22', '#8a6a3b', 1.4); },
      bishop: function (m, a, k) { return path('M21 49 C23 40 26 34 28 30 H36 C38 34 41 40 43 49Z', '#e9dec2', 1.2) + path('M28 30 L36 44 L38 30', '#4a6aa8', .8) + circ(32, 38, 2, k) + line('M46 49 V26', '#8a6a3b', 1.6); },
      rook:   function (m, a, k) { return path('M18 49 L22 22 H42 L46 49Z', shade('#a7824a', 0), 1.3) + '<g stroke="' + INK + '" stroke-width=".7" fill="none">' + line('M22 30 H42 M21 38 H43 M20 44 H44', '#5a3d1a', 1) + line('M22 22 L42 49 M42 22 L22 49', '#5a3d1a', .9) + '</g>' + '<circle cx="23" cy="50" r="4.2" fill="#6a4a22" stroke="' + INK + '" stroke-width="1"/><circle cx="41" cy="50" r="4.2" fill="#6a4a22" stroke="' + INK + '" stroke-width="1"/>' + path('M26 22 H38 V27 H26Z', k, .8); },
      queen:  function (m, a, k) { return path('M20 49 L25 29 H39 L44 49Z', '#7b2a8a', 1.2) + line('M25 29 L32 40 L39 29', k, 1.4) + path('M44 49 V30', k, 1.2) + line('M45 49 L51 33', '#8a6a3b', 1.4) + '<path d="M18 36 q-4 4 -2 10 q5 -2 6 -8" fill="#3c8a52" stroke="' + INK + '" stroke-width=".8"/>'; },
      king:   function (m, a, k) { return path('M17 49 L22 29 H42 L47 49Z', '#7b2a8a', 1.2) + path('M22 29 H42 V33 H22Z', k, 1) + path('M32 33 L28 41 H36Z', k, .8) + line('M18 47 H46', k, 1) ; }
    },
    persia: {
      pawn:   function (m, a, k) { return line('M45 50 V12', '#8a6a3b', 1.5) + path('M45 12 L43.4 18 H46.6Z', '#cfd4da', .6) + path('M18 28 H32 V46 Q25 50 18 46Z', '#c9a24a', 1.3) + '<g stroke="' + INK + '" stroke-width=".5">' + line('M18 33 H32 M18 38 H32 M18 43 H32 M22 28 V47 M27 28 V47', '#8a6a24', .8) + '</g>'; },
      knight: function (m, a, k) { return path('M20 36 L34 33 L33 43 L22 46Z', '#3a5aa0', 1) + '<g stroke="' + INK + '" stroke-width=".5">' + line('M22 38 L33 36 M22 41 L33 39', k, .9) + '</g>' + line('M46 50 L38 12', '#8a6a3b', 1.4); },
      bishop: function (m, a, k) { return path('M21 49 C23 40 26 34 28 30 H36 C38 34 41 40 43 49Z', '#f3efe2', 1.2) + path('M28 30 H36 V34 H28Z', k, .8) + line('M32 34 V49', '#3a5aa0', 1.2) + path('M45 28 q4 -5 0 -10 q-4 5 0 10Z', '#e6742a', .8) + line('M45 28 V49', '#8a6a3b', 1.4); },
      rook:   function (m, a, k) { return path('M19 49 V24 H45 V49Z', '#d8b46a', 1.3) + '<g fill="#2a5aa0" stroke="' + INK + '" stroke-width=".6">' + [22, 28, 34, 40].map(function (x) { return '<rect x="' + x + '" y="26" width="3.4" height="5"/>'; }).join('') + '</g>' + path('M25 49 V38 Q32 30 39 38 V49Z', INK, 0) + line('M25 38 Q32 30 39 38', k, 1.6) + path('M19 24 L22 19 H26 V24Z M38 24 V19 H42 L45 24Z', '#d8b46a', 1) ; },
      queen:  function (m, a, k) { return path('M20 49 L25 29 H39 L44 49Z', '#2a5aa0', 1.2) + line('M25 29 L32 42 L39 29', k, 1.4) + line('M46 49 V28', k, 1.5) + '<path d="M46 28 q6 -6 0 -12 q-6 6 0 12Z" fill="#cfd4da" stroke="' + INK + '" stroke-width=".7"/>' + line('M17 40 q-6 -5 -2 -12', '#cfd4da', 1.4); },
      king:   function (m, a, k) { return path('M17 49 L22 29 H42 L47 49Z', '#7b2a8a', 1.2) + '<g stroke="' + INK + '" stroke-width=".5">' + line('M22 36 H42 M20 42 H44', k, 1.2) + '</g>' + path('M30 29 H34 V35 H30Z', k, .8) + line('M46 38 H52 M49 34 V42', k, 1.2); }
    },
    japan: {
      pawn:   function (m, a, k) { return line('M46 52 L42 4', '#7a5a3a', 1.4) + path('M42 4 L40.6 11 H43.6Z', '#cfd4da', .6) + path('M20 28 H44 V47 H20Z', shade(m, -.2), 1.2) + '<g stroke="' + INK + '" stroke-width=".7">' + line('M20 33 H44 M20 38 H44 M20 43 H44', k, 1.2) + line('M26 28 V47 M32 28 V47 M38 28 V47', INK, .7) + '</g>'; },
      knight: function (m, a, k) { return path('M20 38 L34 34 L33 44 L22 47Z', '#a9332a', 1) + '<g>' + line('M22 39 L33 36 M22 42 L32 40', k, 1) + '</g>' + line('M46 50 L36 12', '#cfd4da', 1.4); },
      bishop: function (m, a, k) { return path('M21 49 C23 40 26 33 28 30 H36 C38 33 41 40 43 49Z', '#f7f2e8', 1.2) + path('M21 49 L24 41 H40 L43 49Z', '#c8302a', 1) + line('M46 49 V26', '#8a6a3b', 1.5) + '<g fill="#f7f2e8" stroke="' + INK + '" stroke-width=".6"><path d="M46 28 l-3 2 l3 2Z M46 33 l-3 2 l3 2Z"/></g>'; },
      rook:   function (m, a, k) { return path('M20 49 L22 25 H42 L44 49Z', '#6a4a2a', 1.3) + '<g stroke="' + INK + '" stroke-width=".6">' + line('M22 32 H42 M21 40 H43', '#e9dec2', 1.4) + line('M27 25 V49 M32 25 V49 M37 25 V49', '#3a2a16', .8) + '</g>' + path('M14 25 Q32 17 50 25 L47 21 Q32 13 17 21Z', '#3a4a5a', 1.2) + path('M29 49 V42 H35 V49Z', INK, 0); },
      queen:  function (m, a, k) { return path('M20 49 L25 29 H39 L44 49Z', '#a9332a', 1.2) + '<g stroke="' + INK + '" stroke-width=".6">' + line('M25 36 H39 M23 42 H41', k, 1.2) + '</g>' + line('M47 49 L40 14', '#cfd4da', 1.6) + line('M18 49 L14 34', '#cfd4da', 1.2); },
      king:   function (m, a, k) { return path('M17 49 L22 29 H42 L47 49Z', '#2a2a3a', 1.2) + path('M22 29 H42 V34 H22Z', '#a9332a', 1) + '<circle cx="32" cy="41" r="3" fill="#f0e6d2" stroke="' + INK + '" stroke-width=".8"/>' + '<circle cx="32" cy="41" r="1.2" fill="#c8302a"/>' + line('M48 48 L52 40', k, 1.4); }
    }
  };

  function wreath(leaf) {
    let s = line('M24 21 Q32 11 40 21', '#e3c06a', 1.2);
    [[25, 19], [27, 15], [30, 13], [34, 13], [37, 15], [39, 19]].forEach(function (p) {
      s += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="2.8" ry="1.7" fill="' + leaf + '" stroke="' + INK + '" stroke-width=".6"/>';
    });
    return s;
  }

  /* Returns an <svg> string for a piece. side: 'player' | 'enemy'.
   * The figure is drawn flat, then lit as one sculpture: a cylindrical key light from the
   * upper left, a specular streak, a cool shadow side and ambient occlusion at the foot. */
  CAW.pieceSvg = function (type, civId, side) {
    const civ = CAW.CIVS[civId], kit = KIT[civId];
    if (!civ || !kit || !BODY[type]) return (CAW.PIECES[type] || {}).glyph || '';
    const player = side !== 'enemy';
    const m = player ? civ.color2 : civ.color;
    const a = player ? civ.color : civ.color2;
    const k = kit.metal;
    const e = EMBLEM_AT[type];
    const id = civId + (player ? 'p' : 'e') + type;
    const gid = 'g' + id, kid = 'k' + id, fid = 'f' + id, mid = 'm' + id;
    let s = '<svg class="pic piece-' + type + ' civ-' + civId + '" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs>' +
        '<linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + shade(m, .16) + '"/><stop offset="1" stop-color="' + shade(m, -.12) + '"/></linearGradient>' +
        '<linearGradient id="' + kid + '" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + shade(k, -.35) + '"/><stop offset=".3" stop-color="' + shade(k, .55) + '"/><stop offset=".55" stop-color="' + k + '"/><stop offset="1" stop-color="' + shade(k, -.5) + '"/></linearGradient>' +
        '<linearGradient id="lh' + id + '" gradientUnits="userSpaceOnUse" x1="12" y1="0" x2="52" y2="0">' +
          '<stop offset="0" stop-color="#fff" stop-opacity=".06"/><stop offset=".3" stop-color="#fff" stop-opacity=".26"/><stop offset=".42" stop-color="#fff" stop-opacity=".1"/>' +
          '<stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset=".85" stop-color="#0b1030" stop-opacity=".22"/><stop offset="1" stop-color="#0b1030" stop-opacity=".36"/></linearGradient>' +
        '<linearGradient id="lv' + id + '" gradientUnits="userSpaceOnUse" x1="0" y1="4" x2="0" y2="50">' +
          '<stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset=".85" stop-color="#000" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>' +
        '<radialGradient id="sh' + id + '"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>' +
        '<mask id="' + mid + '" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64" style="mask-type:alpha"><use href="#' + fid + '"/></mask>' +
      '</defs>' +
      '<ellipse cx="32" cy="59.5" rx="27" ry="4" fill="url(#sh' + id + ')"/>' +
      (PLINTH[civId] ? PLINTH[civId](m, a, k) : path('M12 59 H52 V53 H12Z', a, 1.4) + path('M16 53 H48 V49 H16Z', m, 1.2)) +
      '<path d="M11 49.4 H53" stroke="#fff" stroke-opacity=".28" stroke-width=".8"/>' +
      '<g id="' + fid + '" class="fig">' +
      (type === 'knight' ? path(lathe(PROFILE.knight), 'url(#' + gid + ')', 1.3) : '') +
      path(BODY[type], 'url(#' + gid + ')', 1.4);
    if (type === 'knight') {
      s += line('M26.5 20.5 C29 24 29.5 28 27.5 32', shade(m, -.35), 1.1) + line('M24.6 21 C22.6 25 22.8 29 25.2 32.4', shade(m, -.3), .9) +
        '<ellipse cx="38.6" cy="22.6" rx="1.5" ry="1.1" fill="' + INK + '"/>' + '<circle cx="45.4" cy="31.2" r=".8" fill="' + INK + '"/>';
    }
    if (HEAD[type]) s += '<circle cx="' + HEAD[type][0] + '" cy="' + HEAD[type][1] + '" r="' + HEAD[type][2] + '" fill="url(#' + gid + ')" stroke="' + INK + '" stroke-opacity=".78" stroke-width="1.05"/>';
    const foot = PROFILE[type];
    if (foot) {
      const w = widthAt(foot, 46.4) + 0.9;
      s += '<rect x="' + (32 - w).toFixed(2) + '" y="45.4" width="' + (2 * w).toFixed(2) + '" height="2.1" rx="1.05" fill="url(#' + kid + ')" stroke="' + INK + '" stroke-opacity=".6" stroke-width=".6"/>';
    }
    if (COLLAR[type]) {
      const c = COLLAR[type];
      s += '<rect x="' + (32 - c[1]) + '" y="' + (c[0] - 1.2) + '" width="' + (2 * c[1]) + '" height="2.4" rx="1.2" fill="url(#' + kid + ')" stroke="' + INK + '" stroke-opacity=".6" stroke-width=".6"/>';
    }
    s += kit.emblem(e[0], e[1], k);
    if (GEAR[civId] && GEAR[civId][type]) s += GEAR[civId][type](m, a, k);
    s += kit.top[type](m, a, k);
    s += '</g>' +
      '<rect width="64" height="64" fill="url(#lh' + id + ')" mask="url(#' + mid + ')"/>' +
      '<rect width="64" height="64" fill="url(#lv' + id + ')" mask="url(#' + mid + ')"/>';
    return s + '</svg>';
  };

  /* Tiny helper for lists and buttons. */
  CAW.pieceIcon = function (type, civId, side) { return CAW.pieceSvg(type, civId, side); };
})(typeof window !== 'undefined' ? window : globalThis);
