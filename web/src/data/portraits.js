/* Hand-drawn portraits of the six generals (self-contained SVG, no downloads, work offline).
 * viewBox 0 0 200 260. Each portrait is a small illustration: backdrop, bust, face, regalia. */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  const INK = '#1a0f07';
  function P(d, fill, extra) { return '<path d="' + d + '" fill="' + (fill || 'none') + '"' + (extra ? ' ' + extra : '') + '/>'; }
  function S(d, stroke, w, extra) { return '<path d="' + d + '" fill="none" stroke="' + stroke + '" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round"' + (extra ? ' ' + extra : '') + '/>'; }
  function C(cx, cy, r, fill, extra) { return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + fill + '"' + (extra ? ' ' + extra : '') + '/>'; }
  function E(cx, cy, rx, ry, fill, extra) { return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '"' + (extra ? ' ' + extra : '') + '/>'; }

  function wrap(id, c1, c2, back, body) {
    return '<svg class="portrait-svg" viewBox="0 0 200 260" preserveAspectRatio="xMidYMin slice" xmlns="http://www.w3.org/2000/svg" role="img">' +
      '<defs>' +
        '<linearGradient id="pb-' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient>' +
        '<radialGradient id="pg-' + id + '" cx="50%" cy="38%" r="60%"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></radialGradient>' +
      '</defs>' +
      '<rect width="200" height="260" fill="url(#pb-' + id + ')"/>' + back + body +
      '<rect width="200" height="260" fill="url(#pg-' + id + ')"/>' +
      '<rect x="3" y="3" width="194" height="254" fill="none" stroke="#e3c06a" stroke-opacity=".7" stroke-width="2"/>' +
      '<rect x="8" y="8" width="184" height="244" fill="none" stroke="#e3c06a" stroke-opacity=".3" stroke-width="1"/>' +
    '</svg>';
  }

  /* Shared anatomy: neck, face, ears, eyes, nose, mouth. */
  function face(o) {
    const skin = o.skin, shade = o.shade;
    let s = P('M84 146 V196 Q100 208 116 196 V146Z', shade) +
      E(65, 108, 5, 9, skin) + E(135, 108, 5, 9, skin) +
      P('M66 100 C66 70 84 60 100 60 C116 60 134 70 134 100 C134 130 120 156 100 160 C80 156 66 130 66 100Z', skin) +
      P('M66 112 C70 138 84 156 100 160 C84 150 74 134 72 112Z', shade, 'opacity=".35"');
    const ey = o.eyeY || 106, col = o.iris || '#3a2a1a';
    [86, 114].forEach(function (x) {
      s += P('M' + (x - 8) + ' ' + ey + ' Q' + x + ' ' + (ey - 5) + ' ' + (x + 8) + ' ' + ey + ' Q' + x + ' ' + (ey + 4) + ' ' + (x - 8) + ' ' + ey + 'Z', '#f6eee0', 'stroke="' + INK + '" stroke-width="1"') +
        C(x, ey, 2.9, col) + C(x, ey, 1.2, '#0c0806') + C(x + 1, ey - 1, .8, '#fff');
    });
    const b = o.brow || 'M77 96 Q86 91 95 95';
    s += S(b, o.hair || INK, 3) + S('M123 96 Q114 91 105 95'.replace('M123 96 Q114 91 105 95', o.brow2 || 'M123 96 Q114 91 105 95'), o.hair || INK, 3);
    s += S('M100 108 L97 126 Q100 129 104 126', shade, 2) +
      S('M91 141 Q100 ' + (o.smile || 144) + ' 109 141', o.lip || '#8a3b30', 2.6);
    return s;
  }

  function leaves(cx, cy, rx, ry, a0, a1, n, fill, stroke) {
    let s = '';
    for (let i = 0; i < n; i++) {
      const t = a0 + (a1 - a0) * (i / (n - 1));
      const x = cx + rx * Math.cos(t), y = cy - ry * Math.sin(t);
      const rot = (-t * 180 / Math.PI) + 90 + (i % 2 ? 24 : -24);
      s += '<ellipse cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" rx="8" ry="3.4" fill="' + fill + '" stroke="' + stroke + '" stroke-width=".8" transform="rotate(' + rot.toFixed(0) + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')"/>';
    }
    return s;
  }

  const ART = {};

  /* ---------------------------------------------------------------- Rome — Julius Caesar */
  ART.rome = function () {
    const back = E(18, 130, 22, 140, '#7d2a1f', 'opacity=".55"') + E(182, 130, 22, 140, '#7d2a1f', 'opacity=".55"') +
      '<rect x="6" y="40" width="14" height="220" fill="#d7a35c" opacity=".35"/><rect x="180" y="40" width="14" height="220" fill="#d7a35c" opacity=".35"/>' +
      C(100, 95, 86, '#e8a15a', 'opacity=".18"');
    const body =
      P('M10 260 C12 214 50 192 100 196 C150 192 188 214 190 260Z', '#a8322a', 'stroke="' + INK + '" stroke-width="1.5"') +
      P('M62 200 L100 258 L138 200 Q100 214 62 200Z', '#efe6d0', 'stroke="' + INK + '" stroke-width="1"') +
      S('M76 214 L100 252 M124 214 L100 252 M88 208 L100 238', '#b9ad92', 1.2) +
      P('M40 212 Q52 232 54 260 H10 C12 232 24 216 40 212Z', '#8a2620') +
      C(146, 216, 7.5, '#e3c06a', 'stroke="' + INK + '" stroke-width="1.2"') + C(146, 216, 3, '#a8322a') +
      P('M150 210 Q176 218 186 250', 'none', 'stroke="#e3c06a" stroke-width="3"') +
      face({ skin: '#d9a883', shade: '#b98660', hair: '#4a3a2c', iris: '#4a3320', brow: 'M76 98 Q86 90 95 96', brow2: 'M124 98 Q114 90 105 96', smile: 142 }) +
      // age lines and sharp cheekbones
      S('M74 92 Q86 87 96 91 M126 92 Q114 87 104 91', '#b98660', 1.2) + S('M78 112 L72 114 M122 112 L128 114', '#b98660', 1.2) +
      S('M80 132 Q86 138 92 140 M120 132 Q114 138 108 140', '#b98660', 1.2) +
      // hair swept forward over the forehead
      P('M66 98 C64 66 82 54 100 54 C118 54 136 66 134 98 C128 82 120 76 112 76 C106 80 96 78 90 76 C80 78 72 86 66 98Z', '#6b5a48', 'stroke="' + INK + '" stroke-width="1"') +
      S('M78 70 Q92 62 104 66 M88 78 L100 72 M100 80 L114 74', '#4a3a2c', 1.5) +
      // laurel wreath
      leaves(100, 92, 37, 40, 3.0, 0.2, 11, '#8aab4a', '#35501a') +
      P('M62 98 Q52 108 56 122 Q60 110 66 104Z', '#e3c06a', 'stroke="' + INK + '" stroke-width=".8"') +
      P('M138 98 Q148 108 144 122 Q140 110 134 104Z', '#e3c06a', 'stroke="' + INK + '" stroke-width=".8"');
    return wrap('rome', '#3a0f0c', '#a8442f', back, body);
  };

  /* ---------------------------------------------------------------- Egypt — Cleopatra VII */
  ART.egypt = function () {
    const back = C(100, 84, 70, '#f0c860', 'opacity=".32"') + C(100, 84, 50, '#f6dc8a', 'opacity=".3"') +
      '<rect x="8" y="30" width="16" height="230" fill="#e3c06a" opacity=".3"/><rect x="176" y="30" width="16" height="230" fill="#e3c06a" opacity=".3"/>' +
      S('M12 60 H22 M12 90 H22 M12 120 H22 M178 60 H188 M178 90 H188 M178 120 H188', '#2f6f8f', 2, 'opacity=".5"');
    const body =
      // wig (behind the face)
      P('M60 104 C54 56 78 40 100 40 C122 40 146 56 140 104 L144 176 L120 178 L122 112 L78 112 L80 178 L56 176Z', '#14111a', 'stroke="' + INK + '" stroke-width="1.5"') +
      S('M66 70 L62 170 M74 60 L72 172 M126 60 L128 172 M134 70 L138 170', '#2c2636', 1.2) +
      P('M10 260 C14 216 50 196 100 198 C150 196 186 216 190 260Z', '#f1ead6', 'stroke="' + INK + '" stroke-width="1.5"') +
      S('M60 212 L56 260 M84 218 L80 260 M116 218 L120 260 M140 212 L144 260', '#cfc6ac', 1.4) +
      face({ skin: '#c98f62', shade: '#a8714a', hair: '#14111a', iris: '#2d6a4f', brow: 'M76 96 Q86 91 96 95', brow2: 'M124 96 Q114 91 104 95', lip: '#a8322a', smile: 145 }) +
      // kohl liner
      S('M78 106 L68 101 M122 106 L132 101 M80 109 Q86 112 92 109 M120 109 Q114 112 108 109', INK, 2.4) +
      P('M92 140 Q100 138 108 140 Q100 148 92 140Z', '#a8322a') +
      // gold diadem with uraeus
      P('M64 84 Q100 66 136 84 L136 92 Q100 74 64 92Z', '#e3c06a', 'stroke="' + INK + '" stroke-width="1.2"') +
      P('M100 56 C94 58 94 68 98 72 L100 84 L102 72 C106 68 106 58 100 56Z', '#e3c06a', 'stroke="' + INK + '" stroke-width="1"') + C(98, 61, 1.3, '#a8322a') +
      C(76, 84, 2.4, '#2f9fb0') + C(124, 84, 2.4, '#2f9fb0') +
      // usekh collar
      P('M44 198 Q100 262 156 198 L146 196 Q100 244 54 196Z', '#e3c06a', 'stroke="' + INK + '" stroke-width="1"') +
      P('M54 196 Q100 244 146 196 L138 196 Q100 232 62 196Z', '#2f9fb0') +
      P('M62 196 Q100 232 138 196 L130 196 Q100 222 70 196Z', '#a8322a') +
      S('M52 200 Q100 254 148 200', '#c9922c', 1.2) +
      C(64, 226, 2.2, '#e3c06a') + C(100, 246, 2.6, '#e3c06a') + C(136, 226, 2.2, '#e3c06a') +
      C(76, 120, 1.2, '#e3c06a') ;
    return wrap('egypt', '#0e3640', '#c9922c', back, body);
  };

  /* ---------------------------------------------------------------- Celts — Boudica */
  ART.celts = function () {
    let trees = '';
    [14, 44, 156, 186].forEach(function (x, i) { trees += '<rect x="' + (x - 6) + '" y="' + (20 + i * 8) + '" width="12" height="240" fill="#0e1f14" opacity=".7"/>'; });
    const back = C(100, 70, 60, '#c8d94a', 'opacity=".14"') + trees +
      P('M0 190 Q40 150 80 176 Q120 140 200 180 V260 H0Z', '#1d3d27', 'opacity=".6"');
    let strands = '';
    for (let i = 0; i < 9; i++) strands += S('M' + (58 - i * 2) + ' ' + (110 + i * 6) + ' Q' + (46 - i * 3) + ' ' + (170 + i * 4) + ' ' + (38 - i * 3) + ' ' + (236)); 
    const body =
      // streaming red hair behind
      P('M60 98 C34 104 30 170 22 236 L74 244 L80 140Z', '#b9441f', 'stroke="' + INK + '" stroke-width="1.4"') +
      P('M140 98 C166 104 170 170 178 236 L126 244 L120 140Z', '#b9441f', 'stroke="' + INK + '" stroke-width="1.4"') +
      S('M52 120 Q44 170 36 230 M62 124 Q56 180 50 236 M148 120 Q156 170 164 230 M138 124 Q144 180 150 236', '#e0713a', 2) +
      // cloak with tartan
      P('M8 260 C12 214 50 194 100 198 C150 194 188 214 192 260Z', '#2f6b3f', 'stroke="' + INK + '" stroke-width="1.5"') +
      '<g opacity=".55">' + S('M30 214 V260 M52 204 V260 M74 200 V260 M126 200 V260 M148 204 V260 M170 214 V260', '#c8d94a', 2) + S('M10 228 H190 M10 246 H190', '#8a2a2a', 2.4) + '</g>' +
      P('M74 196 Q100 214 126 196 L120 260 H80Z', '#d9c8a0', 'stroke="' + INK + '" stroke-width="1"') +
      face({ skin: '#e5b99c', shade: '#c4937a', hair: '#7a2a14', iris: '#3b6ea5', brow: 'M75 92 Q86 94 96 98', brow2: 'M125 92 Q114 94 104 98', lip: '#9a3a30', smile: 141 }) +
      // woad war-paint
      S('M72 114 L84 120 M72 122 L84 128 M72 130 L82 135', '#2d5fa8', 2.6) + S('M128 114 L116 120 M128 122 L116 128 M128 130 L118 135', '#2d5fa8', 2.6) +
      S('M100 70 Q94 76 100 82 Q106 76 100 70', '#2d5fa8', 2.2) +
      // fringe of wild hair
      P('M66 98 C62 66 80 54 100 54 C120 54 138 66 134 98 C130 82 122 70 108 72 C100 78 92 70 84 74 C74 78 70 88 66 98Z', '#b9441f', 'stroke="' + INK + '" stroke-width="1"') +
      S('M80 66 Q94 58 110 64 M92 72 L100 62 M112 70 L122 66', '#e0713a', 2) +
      // gold torc
      S('M74 184 Q100 212 126 184', '#e3c06a', 7) + S('M74 184 Q100 212 126 184', '#a87a28', 2, 'stroke-dasharray="3 4"') +
      C(74, 184, 5, '#e3c06a', 'stroke="' + INK + '" stroke-width="1"') + C(126, 184, 5, '#e3c06a', 'stroke="' + INK + '" stroke-width="1"');
    return wrap('celts', '#0c2016', '#2f7d4f', back, body);
  };

  /* ---------------------------------------------------------------- Macedon — Alexander */
  ART.macedon = function () {
    const star = '<g transform="translate(100 96)" opacity=".2" fill="#d9c86a">' +
      [0, 45, 90, 135, 180, 225, 270, 315].map(function (a) { return '<path d="M-5 0 L0 -86 L5 0Z" transform="rotate(' + a + ')"/>'; }).join('') + '<circle r="22"/></g>';
    const back = star + '<rect x="10" y="150" width="180" height="110" fill="#1b1340" opacity=".4"/>';
    const body =
      // wavy hair behind
      P('M60 104 C54 60 76 44 100 44 C124 44 146 60 140 104 C146 124 138 140 130 146 L128 108 L72 108 L70 146 C62 140 54 124 60 104Z', '#a97b36', 'stroke="' + INK + '" stroke-width="1.4"') +
      // purple chlamys + bronze cuirass
      P('M8 260 C12 214 50 194 100 198 C150 194 188 214 192 260Z', '#6a2a8a', 'stroke="' + INK + '" stroke-width="1.5"') +
      P('M56 204 Q100 226 144 204 L150 260 H50Z', '#d9b050', 'stroke="' + INK + '" stroke-width="1.4"') +
      S('M62 222 Q100 242 138 222 M58 238 Q100 258 142 238', '#a07a24', 2) +
      '<g transform="translate(100 232) scale(.34)" fill="#7b3a8f">' + [0, 45, 90, 135].map(function (a) { return '<path d="M-6 0 L0 -40 L6 0Z M-6 0 L0 40 L6 0Z" transform="rotate(' + a + ')"/>'; }).join('') + '</g>' +
      C(44, 214, 8, '#e3c06a', 'stroke="' + INK + '" stroke-width="1.2"') + C(44, 214, 3, '#6a2a8a') +
      face({ skin: '#e0b08a', shade: '#bd8d66', hair: '#8a6228', iris: '#6a8fa8', eyeY: 104, brow: 'M76 94 Q86 88 96 93', brow2: 'M124 94 Q114 88 104 93', smile: 143 }) +
      S('M70 106 Q72 130 84 148', '#bd8d66', 1.2) +
      // tousled hair swept up (anastole)
      P('M66 98 C60 62 82 46 100 46 C118 46 140 62 134 98 C130 84 124 72 114 70 C108 66 102 74 98 66 C92 76 86 68 80 74 C72 78 68 88 66 98Z', '#b88a3e', 'stroke="' + INK + '" stroke-width="1"') +
      S('M74 78 Q80 62 94 58 M96 62 Q108 54 120 62 M110 70 Q124 68 128 82', '#8a6228', 1.8) +
      // white diadem with ribbons
      P('M64 80 Q100 62 136 80 L136 86 Q100 68 64 86Z', '#f4efe0', 'stroke="' + INK + '" stroke-width="1"') +
      P('M62 84 Q44 96 40 124 Q54 106 66 96Z', '#f4efe0', 'stroke="' + INK + '" stroke-width="1"') +
      P('M138 84 Q156 96 160 124 Q146 106 134 96Z', '#f4efe0', 'stroke="' + INK + '" stroke-width="1"');
    return wrap('macedon', '#1b1340', '#5b4bb7', back, body);
  };

  /* ---------------------------------------------------------------- Persia — Cyrus the Great */
  ART.persia = function () {
    let cols = '';
    [16, 184].forEach(function (x) { cols += '<rect x="' + (x - 9) + '" y="20" width="18" height="240" fill="#e0b34a" opacity=".22"/>' + S('M' + (x - 4) + ' 30 V260 M' + (x + 4) + ' 30 V260', '#e0b34a', 1, 'opacity=".4"'); });
    const wing = S('M100 40 Q60 30 24 56 M100 40 Q140 30 176 56 M100 40 Q70 44 40 72 M100 40 Q130 44 160 72', '#e0b34a', 2, 'opacity=".35"');
    const back = cols + wing + C(100, 40, 8, '#e0b34a', 'opacity=".35"');
    let curls = '';
    for (let i = 0; i < 7; i++) { const y = 138 + i * 8; curls += S('M' + (76 + (i % 2) * 6) + ' ' + y + ' q6 -6 10 0 q6 6 10 0 q6 -6 10 0 q6 6 10 0', '#3a3342', 1.4); }
    const body =
      P('M10 260 C14 216 50 196 100 198 C150 196 186 216 190 260Z', '#5a2a78', 'stroke="' + INK + '" stroke-width="1.5"') +
      P('M52 204 Q100 226 148 204 L150 214 Q100 236 50 214Z', '#e0b34a', 'stroke="' + INK + '" stroke-width="1"') +
      S('M30 232 H170 M24 246 H176', '#e0b34a', 3) + S('M40 222 L44 260 M70 228 L72 260 M130 228 L128 260 M160 222 L156 260', '#8a4aa8', 2) +
      face({ skin: '#c79a74', shade: '#a47a58', hair: '#1c1620', iris: '#2a1c10', brow: 'M75 96 Q86 90 96 95', brow2: 'M125 96 Q114 90 104 95', lip: '#7a3028', smile: 140 }) +
      // full curled beard
      P('M66 118 C62 172 82 194 100 196 C118 194 138 172 134 118 C128 142 116 150 100 150 C84 150 72 142 66 118Z', '#1c1620', 'stroke="' + INK + '" stroke-width="1"') + curls +
      P('M82 134 Q100 128 118 134 Q108 142 100 138 Q92 142 82 134Z', '#1c1620') +
      // earrings
      C(64, 120, 3.4, '#e0b34a') + C(136, 120, 3.4, '#e0b34a') +
      // tall fluted crown with merlons
      P('M72 76 L76 26 H84 V34 H92 V26 H108 V34 H116 V26 H124 L128 76 Q100 66 72 76Z', '#e0b34a', 'stroke="' + INK + '" stroke-width="1.4"') +
      S('M84 36 L82 72 M96 34 V70 M104 34 V70 M116 36 L118 72', '#a87a28', 1.4) +
      P('M70 74 Q100 62 130 74 V82 Q100 70 70 82Z', '#7a3f8f', 'stroke="' + INK + '" stroke-width="1"') + C(100, 70, 3.6, '#c8402f', 'stroke="' + INK + '" stroke-width=".8"');
    return wrap('persia', '#1f0d2a', '#7a3f8f', back, body);
  };

  /* ---------------------------------------------------------------- Japan — Himiko */
  ART.japan = function () {
    const back = C(100, 100, 62, '#c0281e', 'opacity=".55"') +
      '<rect x="22" y="62" width="156" height="9" fill="#14090c" opacity=".85"/><rect x="30" y="80" width="140" height="6" fill="#14090c" opacity=".7"/>' +
      '<rect x="40" y="62" width="9" height="200" fill="#14090c" opacity=".7"/><rect x="151" y="62" width="9" height="200" fill="#14090c" opacity=".7"/>';
    const bead = function (x, y, r) { return '<path d="M' + x + ' ' + y + ' q' + (-5 * r) + ' ' + (1 * r) + ' ' + (-3 * r) + ' ' + (7 * r) + ' q' + (3 * r) + ' ' + (3 * r) + ' ' + (5 * r) + ' ' + (-1 * r) + ' q' + (-1 * r) + ' ' + (-3 * r) + ' ' + (-2 * r) + ' ' + (-6 * r) + 'z" fill="#5fae8a" stroke="' + INK + '" stroke-width=".8"/>'; };
    const body =
      // long black hair behind
      P('M60 100 C50 130 52 200 58 244 L82 244 L80 120Z', '#0f0c12', 'stroke="' + INK + '" stroke-width="1"') +
      P('M140 100 C150 130 148 200 142 244 L118 244 L120 120Z', '#0f0c12', 'stroke="' + INK + '" stroke-width="1"') +
      // white robe with red crossed collar
      P('M8 260 C12 214 50 196 100 198 C150 196 188 214 192 260Z', '#f3efe6', 'stroke="' + INK + '" stroke-width="1.5"') +
      P('M62 200 L100 258 L84 200Z', '#b03a5b', 'stroke="' + INK + '" stroke-width="1"') +
      P('M138 200 L100 258 L116 200Z', '#b03a5b', 'stroke="' + INK + '" stroke-width="1"') +
      S('M30 226 Q60 238 80 256 M170 226 Q140 238 120 256', '#d8d0bf', 1.6) +
      // magatama necklace
      S('M68 190 Q100 214 132 190', '#d8d0bf', 1.4) + bead(78, 194, 1.3) + bead(92, 203, 1.4) + bead(106, 205, 1.6) + bead(120, 200, 1.4) + bead(130, 192, 1.2) +
      face({ skin: '#f1d7c3', shade: '#d3ae95', hair: '#0f0c12', iris: '#241a14', brow: 'M78 97 Q86 94 94 97', brow2: 'M122 97 Q114 94 106 97', lip: '#c0281e', smile: 143 }) +
      // narrow almond eyes (liner) and red mark
      S('M78 107 L72 105 M122 107 L128 105', INK, 2) + C(100, 80, 3, '#c0281e') +
      P('M93 140 Q100 138 107 140 Q100 146 93 140Z', '#c0281e') +
      // hair: centre parting, side loops (mizura) and top bun
      P('M64 102 C58 64 80 52 100 52 C120 52 142 64 136 102 C132 86 122 78 100 76 C78 78 68 86 64 102Z', '#0f0c12', 'stroke="' + INK + '" stroke-width="1"') +
      S('M100 56 V78', '#3a3340', 1.4) +
      E(58, 126, 11, 30, '#0f0c12', 'stroke="' + INK + '" stroke-width="1"') + E(142, 126, 11, 30, '#0f0c12', 'stroke="' + INK + '" stroke-width="1"') +
      S('M58 100 Q52 126 58 152 M142 100 Q148 126 142 152', '#3a3340', 1.4) +
      C(100, 46, 15, '#0f0c12', 'stroke="' + INK + '" stroke-width="1"') + S('M90 42 Q100 36 110 42', '#3a3340', 1.4) +
      S('M72 40 L128 52', '#e3c06a', 3) + C(72, 40, 3.4, '#c0281e') + C(128, 52, 3.4, '#5fae8a') + C(50, 100, 3, '#e3c06a') + C(150, 100, 3, '#e3c06a');
    return wrap('japan', '#2a0a16', '#b03a5b', back, body);
  };

  CAW.portraits = {};
  Object.keys(ART).forEach(function (id) { CAW.portraits[id] = ART[id](); });
  CAW.portrait = function (id) { return CAW.portraits[id] || ''; };
})(typeof window !== 'undefined' ? window : globalThis);
