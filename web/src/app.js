/* UI and flow for Chess: A Tale of the Ancient World. */
(function () {
  'use strict';
  const CAW = window.CAW;
  const T = CAW.t, TN = CAW.tn;
  const screenEl = document.getElementById('screen');
  const modalEl = document.getElementById('modal-root');
  const toastEl = document.getElementById('toast');
  const SAVE_KEY = 'caw_campaign_v2';

  const S = {
    view: 'title',
    pick: 'rome',
    diffPick: 'normal',
    afterCommander: null, // continues the enemy turn once the commander's gambit has been read
    camp: null,
    battle: null,
    deploy: null,    // { rows, cols, obstacles, terrain, pieces: [{uid,type}], placements: {uid:{r,c}}, selected: uid }
    selected: null,
    moves: [],
    steal: false,
    selProv: null,   // province selected on the world map
    inspect: null,   // an enemy piece being inspected in battle
    reliefSeen: false,
    mapFull: false,  // true = whole-world overview, false = camera on the explored frontier
    menu: null,      // open action menu: { uid, r, c }
    busy: false,
    resultShown: false,
    mp: null,          // skirmish (multiplayer) state, see viewMpSetup
    enemyAttack: null  // { from: {r,c}, to: {r,c} } — flecha indicativa del ataque enemigo
  };

  /* ---------------------------------------------------------------- helpers */
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch];
    });
  }
  const FILES = 'abcdefgh';

  let toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2400);
  }

  function save() {
    if (!S.camp) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(S.camp)); } catch (e) { /* private mode */ }
  }
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      let c = JSON.parse(raw);
      if (!c || !c.civId || !Array.isArray(c.roster) || !c.owner || !Array.isArray(c.armory)) return null;
      c = CAW.campaign.migrate(c);
      if (!c) return null;
      return c;
    } catch (e) { return null; }
  }

  function modal(html) {
    modalEl.innerHTML = '<div class="modal-backdrop"><div class="modal-card">' + html + '</div></div>';
  }
  function closeModal() { modalEl.innerHTML = ''; }

  /* ------------------------------------------------------------ top bar */
  function updateTopbar() {
    const el = document.getElementById('topbar');
    if (S.view === 'battle' && S.battle) {
      const b = S.battle;
      el.innerHTML =
        '<div class="brand">' + T('A Tale of the Ancient World') + '</div>' +
        '<div class="top-right"><span class="chip">' + T('Turn {n}', { n: b.turnCount }) + '</span></div>';
    } else if (S.view === 'map' && S.camp) {
      const mine = CAW.CIVS[S.camp.civId];
      el.innerHTML =
        '<div class="brand">' + T('A Tale of the Ancient World') + '</div>' +
        '<div class="top-right"><span class="chip">' + mine.name + '</span>' +
        '<span class="chip diff-chip" title="' + T('Difficulty') + '">' + CAW.campaign.diff(S.camp).icon + ' ' + CAW.campaign.diff(S.camp).name + '</span>' +
        '<span class="purse"><span class="coin"></span>' + S.camp.gold + '</span></div>';
    } else {
      el.innerHTML = '';
    }
  }

  /* ------------------------------------------------------------ title */
  function viewTitle() {
    const hasSave = !!loadSave();
    return '<div class="title-screen">' +
      '<div class="ornament">&#10022;</div>' +
      '<p class="kicker">' + T('A Chess Tale') + '</p>' +
      '<h1 class="title-xl">' + T('The Ancient World') + '</h1>' +
      '<p class="lede">' + T('Build a host. Roll the die. March across the ancient world.') + '</p>' +
      '<div class="btn-row">' +
        '<button class="btn" data-act="new">' + T('New Campaign') + '</button>' +
        '<button class="btn" data-act="mp">⚔ ' + T('Multiplayer') + '</button>' +
        (hasSave ? '<button class="btn ghost" data-act="continue">' + T('Continue') + '</button>' : '') +
        '<button class="btn ghost" data-act="help">' + T('Rules') + '</button>' +
        '<button class="btn ghost" data-act="lang">' + langLabel() + '</button>' +
      '</div>' +
      '<div class="title-foot">' + T('Wounds, relics and dice duels — chess with a blade in its teeth') + '</div>' +
    '</div>';
  }

  /* ------------------------------------------------------------ language */
  function langLabel() {
    const l = CAW.LANGS.find(function (x) { return x.id === CAW.i18n.lang; }) || CAW.LANGS[0];
    return '🌐 ' + l.name;
  }
  function showLanguages() {
    const opts = CAW.LANGS.map(function (l) {
      return '<button class="lang-opt' + (l.id === CAW.i18n.lang ? ' selected' : '') + '" data-act="set-lang" data-lang="' + l.id + '">' +
        '<span class="lang-flag">' + l.flag + '</span><span>' + l.name + '</span></button>';
    }).join('');
    modal('<h3>🌐 ' + T('Language') + '</h3><div class="lang-grid">' + opts + '</div>' +
      '<button class="btn ghost wide" data-act="close">' + T('Close') + '</button>');
  }

  /* ------------------------------------------------------------ civ select */
  function viewCivs() {
    const cards = CAW.CIV_ORDER.map(function (id) {
      const c = CAW.CIVS[id];
      const sel = S.pick === id ? ' selected' : '';
      return '<button class="civ-card' + sel + '" data-act="pick" data-civ="' + id + '" ' +
        'style="--civ:' + c.color + '">' +
        '<span class="civ-glyph">' + ico('king', id, 'player') + '</span>' +
        '<span class="civ-name">' + c.name + '</span>' +
        '<span class="civ-epithet">' + c.epithet + '</span>' +
        '<div class="civ-portrait" role="img" aria-label="' + esc(c.king) + '">' + CAW.portrait(id) + '</div>' +
        '<span class="civ-king">' + esc(c.king) + ' · <i>' + esc(c.kingTitle) + '</i></span>' +
        '<span class="civ-ability">' + c.ability + '</span>' +
        '<span class="civ-desc">' + c.abilityDesc + '</span>' +
        '<span class="civ-motto">“' + c.motto + '”</span>' +
      '</button>';
    }).join('');

    return '<div class="page-head">' +
        '<p class="kicker">' + T('Step One') + '</p>' +
        '<h2>' + T('Choose your civilization') + '</h2>' +
        '<p class="sub">' + T('Your King is fixed. Everything else is bought with gold.') + '</p>' +
      '</div>' +
      '<div class="civ-grid">' + cards + '</div>' +
      '<div class="sticky-actions">' +
        '<button class="btn" data-act="march">' + T('March as {civ}', { civ: CAW.CIVS[S.pick].name }) + '</button>' +
        '<button class="btn ghost" data-act="to-title">' + T('Back') + '</button>' +
      '</div>';
  }

  /* ------------------------------------------------------------ difficulty select */
  function diffStats(d) {
    const pct = function (m) { const v = Math.round((m - 1) * 100); return (v > 0 ? '+' : '') + v + '%'; };
    const rows = [
      [T('Starting gold'), d.startGold],
      [T('Enemy garrisons'), d.budget === 1 ? T('Standard') : pct(d.budget)],
      [T('Enemy veterancy'), d.enemyLevel ? T('{n} level', { n: (d.enemyLevel > 0 ? '+' : '') + d.enemyLevel }) : T('Standard')],
      [T('Enemy combat'), d.enemyAtk || d.enemyDef ? '+' + d.enemyAtk + ' ATK / +' + d.enemyDef + ' DEF' : T('Standard')],
      [T('Conquest spoils'), d.reward === 1 ? T('Standard') : pct(d.reward)],
      [T('Commander gambits'), T('{n} per battle', { n: d.commanderUses })]
    ];
    return '<dl class="diff-stats">' + rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>';
  }

  function viewDifficulty() {
    const cards = CAW.DIFFICULTY_ORDER.map(function (id) {
      const d = CAW.DIFFICULTIES[id];
      const sel = S.diffPick === id ? ' selected' : '';
      return '<button class="diff-card diff-' + id + sel + '" data-act="pick-diff" data-diff="' + id + '">' +
        '<span class="diff-icon">' + d.icon + '</span>' +
        '<span class="diff-name">' + d.name + '</span>' +
        '<span class="diff-desc">' + esc(d.desc) + '</span>' +
        diffStats(d) +
      '</button>';
    }).join('');
    return '<div class="page-head">' +
        '<p class="kicker">' + T('Step Two') + '</p>' +
        '<h2>' + T('Choose your difficulty') + '</h2>' +
        '<p class="sub">' + T('How fiercely will the ancient world resist {civ}? It is fixed for the whole campaign.', { civ: esc(CAW.CIVS[S.pick].name) }) + '</p>' +
      '</div>' +
      '<div class="diff-grid">' + cards + '</div>' +
      '<div class="sticky-actions">' +
        '<button class="btn" data-act="begin-campaign">' + T('Begin as {d}', { d: CAW.DIFFICULTIES[S.diffPick].name }) + '</button>' +
        '<button class="btn ghost" data-act="to-civs">' + T('Back') + '</button>' +
      '</div>';
  }

  /* ------------------------------------------------------------ map */
  const TERRAIN_NAME = { grass: 'Open plains', desert: 'Desert', forest: 'Forest', hills: 'Hills' };
  function terrainName(id) { return T(TERRAIN_NAME[id] || 'Plains'); }

  function mapSvg(camp) {
    const Wd = CAW.WORLD, win = Wd.win, C = CAW.campaign;
    const my = CAW.CIVS[camp.civId];
    const vis = {};
    Wd.provinces.forEach(function (p) { vis[p.id] = C.visibility(camp, p.id); });

    // Camera: frame the explored lands (or the whole world on request).
    // Phones get a taller, nearly square window and larger tap targets.
    const narrow = window.innerWidth < 720;
    const boxW = narrow ? Math.max(280, window.innerWidth - 24) : Math.min(1280, window.innerWidth - 80);
    const ratio = narrow ? 0.95 : win.height / win.width;
    let vb = { x: 0, y: 0, w: win.width, h: win.height };
    const seen = Wd.provinces.filter(function (p) { return vis[p.id] !== 'hidden'; });
    if (S.mapFull) {
      vb = narrow ? { x: 0, y: 0, w: win.width, h: win.height } : vb;     // the whole world, letterboxed on phones
    } else if (seen.length) {
      const xs = seen.map(function (p) { return p.x; }), ys = seen.map(function (p) { return p.y; });
      const minx = Math.min.apply(null, xs), maxx = Math.max.apply(null, xs);
      const miny = Math.min.apply(null, ys), maxy = Math.max.apply(null, ys);
      const padX = narrow ? 110 : 320, padY = narrow ? 120 : 190;
      let w = Math.max(narrow ? 300 : 460, (maxx - minx) + padX);
      if (w * ratio < (maxy - miny) + padY) w = ((maxy - miny) + padY) / ratio;
      const h = w * ratio;
      vb = { w: w, h: h, x: (minx + maxx) / 2 - w / 2, y: (miny + maxy) / 2 - h / 2 };
    }
    if (S.mapFull && narrow) { vb.h = vb.w * ratio; vb.y = (win.height - vb.h) / 2; }
    // marker scale: keep labels ~12.5px (phone) / 14px (desktop) whatever the zoom
    const ps = boxW / vb.w;
    const k = Math.max(0.3, (narrow ? 12.5 : 14) / (15 * ps));
    const f = function (n) { return +(n * k).toFixed(1); };

    const holes = Wd.provinces.filter(function (p) { return vis[p.id] !== 'hidden'; }).map(function (p) {
      return '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + (vis[p.id] === 'owned' ? 82 : 60) + '"></circle>';
    }).join('');

    const washes = Wd.regions.map(function (r) {
      return r.e.map(function (e) {
        return '<ellipse class="wash ' + r.kind + '" cx="' + e.x + '" cy="' + e.y + '" rx="' + e.rx + '" ry="' + e.ry + '"></ellipse>';
      }).join('');
    }).join('');

    const peaks = Wd.mountains.map(function (chain) {
      return chain.map(function (m) {
        return 'M' + (m.x - 4.5) + ',' + (m.y + 3) + 'L' + m.x + ',' + (m.y - 4.5) + 'L' + (m.x + 4.5) + ',' + (m.y + 3);
      }).join('');
    }).join('');

    const seaLabels = Wd.seas.map(function (t) {
      return '<text class="sea-label" x="' + t.x + '" y="' + t.y + '">' + esc(t.t) + '</text>';
    }).join('');

    const roads = Wd.edges.filter(function (e) {
      return vis[e[0]] !== 'hidden' && vis[e[1]] !== 'hidden';
    }).map(function (e) {
      const a = Wd.byId[e[0]], b = Wd.byId[e[1]];
      const mine = vis[e[0]] === 'owned' && vis[e[1]] === 'owned';
      return '<line class="road' + (mine ? ' mine' : '') + '" x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '"></line>';
    }).join('');

    const nodes = Wd.provinces.filter(function (p) { return vis[p.id] !== 'hidden'; }).map(function (p) {
      const v = vis[p.id];
      const owner = CAW.CIVS[camp.owner[p.id]];
      const atk = v === 'sighted' || v === 'scouted';
      const color = v === 'owned' ? my.color : (v === 'scouted' ? owner.color : '#3a3326');
      const mark = v === 'sighted' ? '?' : (p.capital ? '♚' : (v === 'owned' ? '✓' : '⚔'));
      const side = p.lbl || 's';
      const lx = side === 'e' ? p.x + f(27) : (side === 'w' ? p.x - f(27) : p.x);
      const ly = side === 'n' ? p.y - f(19) : (side === 's' ? p.y + f(30) : p.y + f(5));
      const anchor = side === 'e' ? 'start' : (side === 'w' ? 'end' : 'middle');
      const sub = v === 'scouted' ? '<text class="psub" x="' + lx + '" y="' + (ly + f(13)) + '" text-anchor="' + anchor + '" style="font-size:' + f(11) + 'px">' + owner.name + '</text>' : '';
      return '<g class="prov ' + v + (atk ? ' atk' : '') + (S.selProv === p.id ? ' sel' : '') + '" data-act="prov" data-id="' + p.id + '" style="--civ:' + color + '">' +
        '<circle class="hit" cx="' + p.x + '" cy="' + p.y + '" r="' + f(30) + '"></circle>' +
        '<circle class="ring" cx="' + p.x + '" cy="' + p.y + '" r="' + f(21) + '"></circle>' +
        '<circle class="core" cx="' + p.x + '" cy="' + p.y + '" r="' + f(p.capital ? 14 : 11) + '"></circle>' +
        '<text class="mark" x="' + p.x + '" y="' + (p.y + 0.5) + '" style="font-size:' + f(v === 'sighted' ? 17 : 14) + 'px">' + mark + '</text>' +
        '<text class="plabel" x="' + lx + '" y="' + ly + '" text-anchor="' + anchor + '" style="font-size:' + f(15) + 'px;stroke-width:' + f(4) + 'px">' + esc(p.name) + '</text>' + sub +
      '</g>';
    }).join('');

    return '<svg class="worldmap" style="aspect-ratio:' + (vb.w / vb.h).toFixed(3) + '" viewBox="' + vb.x.toFixed(1) + ' ' + vb.y.toFixed(1) + ' ' + vb.w.toFixed(1) + ' ' + vb.h.toFixed(1) + '" preserveAspectRatio="xMidYMid meet" aria-label="' + T('Map of the ancient world') + '">' +
      '<defs>' +
        '<linearGradient id="sea2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#21495a"/><stop offset="1" stop-color="#0b1b25"/></linearGradient>' +
        '<linearGradient id="land2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a9a6e"/><stop offset="1" stop-color="#5f5c3e"/></linearGradient>' +
        '<clipPath id="landclip"><path clip-rule="evenodd" d="' + Wd.landPath + '"/></clipPath>' +
        '<filter id="fogblur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="26"/></filter>' +
        '<filter id="clouds" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.009 0.018" numOctaves="3" seed="7"/>' +
          '<feColorMatrix type="matrix" values="0 0 0 0 .6  0 0 0 0 .66  0 0 0 0 .72  1.1 0 0 0 -.3"/></filter>' +
        '<mask id="fogmask" maskUnits="userSpaceOnUse" x="-600" y="-600" width="' + (win.width + 1200) + '" height="' + (win.height + 1200) + '"><rect x="-600" y="-600" width="' + (win.width + 1200) + '" height="' + (win.height + 1200) + '" fill="#fff"/><g fill="#000" filter="url(#fogblur)">' + holes + '</g></mask>' +
      '</defs>' +
      '<rect x="-600" y="-600" width="' + (win.width + 1200) + '" height="' + (win.height + 1200) + '" fill="url(#sea2)"></rect>' +
      '<path class="land" fill-rule="evenodd" d="' + Wd.landPath + '" fill="url(#land2)"></path>' +
      '<path class="land isle" d="' + Wd.islandPath + '" fill="url(#land2)"></path>' +
      '<g clip-path="url(#landclip)">' + washes + '</g>' +
      '<path class="peaks" d="' + peaks + '"></path>' +
      Wd.rivers.map(function (d) { return '<path class="river" d="' + d + '"></path>'; }).join('') +
      seaLabels +
      roads +
      '<rect class="fog" x="-600" y="-600" width="' + (win.width + 1200) + '" height="' + (win.height + 1200) + '" mask="url(#fogmask)"></rect>' +
      '<rect class="fog-clouds" x="-600" y="-600" width="' + (win.width + 1200) + '" height="' + (win.height + 1200) + '" filter="url(#clouds)" mask="url(#fogmask)"></rect>' +
      nodes +
    '</svg>';
  }

  /* A piece drawn in its civilization's own style. */
  /* Who is at the controls on this device: the player in the campaign; online, the side this
   * device plays (the host holds the south, 'player'; the guest the north, 'enemy'). */
  function ctl(b) { return S.mp ? (S.mp.me ? 'enemy' : 'player') : 'player'; }
  function mpName(i) {
    const civ = S.mp.p && S.mp.p[i] ? S.mp.p[i].civId : S.mp.setup.civ[i];
    return T(i === S.mp.me ? 'You' : 'Your rival') + ' · ' + CAW.CIVS[civ].name;
  }

  function ico(type, civId, side) { return CAW.pieceIcon(type, civId, side || 'player'); }

  function itemChips(ids) {
    if (!ids || !ids.length) return '<span class="no-items">' + T('no gear or relics') + '</span>';
    return ids.map(function (id) {
      const it = CAW.ITEMS[id];
      if (!it) return esc(id);
      return '<span class="item-chip ' + it.kind + '" title="' + esc(it.desc) + '">' + (it.kind === 'relic' ? '✦ ' : '') + esc(it.name) + '</span>';
    }).join('');
  }

  function fmtDuration(ms) {
    const t = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
    return (h ? h + 'h ' : '') + (h || m ? String(m).padStart(h ? 2 : 1, '0') + 'm ' : '') + String(sec).padStart(2, '0') + 's';
  }

  /* Tribute from the homeland after a defeat: a real-time wait of 1-2 hours. */
  function reliefCard(camp) {
    const st = CAW.campaign.reliefStatus(camp);
    if (!st.pending) return '';
    if (st.ready) {
      return '<div class="relief-card ready">' +
        '<div><b>' + T('Tribute has arrived') + '</b><span>' + T('Your homeland sends <b>{n} gold</b> to rebuild the host.', { n: st.amount }) + '</span></div>' +
        '<button class="btn" data-act="collect-relief">' + T('Collect {n} gold', { n: st.amount }) + '</button></div>';
    }
    return '<div class="relief-card">' +
      '<div><b>' + T('Tribute from home') + '</b><span>' + T('+{n} gold arrive in {time}', { n: st.amount, time: '<em data-relief-clock>' + fmtDuration(st.msLeft) + '</em>' }) + '</span></div>' +
      '<div class="relief-bar"><i data-relief-bar style="width:' + Math.round(st.progress * 100) + '%"></i></div></div>';
  }

  function tickRelief() {
    if (!S.camp || S.view !== 'map') return;
    const st = CAW.campaign.reliefStatus(S.camp);
    if (!st.pending) return;
    if (st.ready) {
      if (!S.reliefSeen) { S.reliefSeen = true; toast(T('Your homeland\'s tribute has arrived!')); }
      if (document.querySelector('[data-relief-clock]')) render();
      return;
    }
    const clock = document.querySelector('[data-relief-clock]');
    if (clock) clock.textContent = fmtDuration(st.msLeft);
    const bar = document.querySelector('[data-relief-bar]');
    if (bar) bar.style.width = Math.round(st.progress * 100) + '%';
  }

  function rosterRow(r) {
    const base = CAW.PIECES[r.type];
    const s = CAW.rules.stats(r);
    const items = itemChips(r.items);
    return '<div class="roster-row">' +
      '<span class="roster-glyph">' + ico(r.type, S.camp.civId, 'player') + '</span>' +
      '<div class="roster-meta">' +
        '<div><b>' + CAW.pieceName(r.type, S.camp.civId) + '</b><span class="lv-chip">' + T('Lv') + ' ' + r.level + '</span></div>' +
        '<div class="roster-stats">ATK ' + s.atk + ' · DEF ' + s.def + ' · DMG ' + s.dmg + ' · HP ' + s.maxHp + '</div>' +
        '<div class="roster-items">' + items + '</div>' +
      '</div>' +
      '<div class="roster-actions">' +
        '<button class="mini" data-act="relic" data-uid="' + r.uid + '" title="' + T('Quartermaster: gear and relics') + '">&#10022;</button>' +
        (r.type !== 'king' ? '<button class="mini danger" data-act="dismiss" data-uid="' + r.uid + '" title="' + T('Dismiss') + '">&#215;</button>' : '') +
      '</div>' +
    '</div>';
  }

  function shopButtons(camp) {
    let out = '';
    const missingKing = !camp.roster.some(function (r) { return r.type === 'king'; });
    if (missingKing) {
      out += '<button class="shop-item" data-act="hire" data-type="king">' +
        '<span class="glyph">' + ico('king', S.camp.civId) + '</span>' +
        '<span class="shop-meta"><b>' + CAW.pieceName('king', S.camp.civId) + '</b><small>' + T('free · restore your line') + '</small></span>' +
        '<span class="plus">+</span></button>';
    }
    out += CAW.PIECE_ORDER.filter(function (t) { return t !== 'king'; }).map(function (t) {
      const p = CAW.PIECES[t];
      const dis = camp.gold < p.cost ? ' disabled' : '';
      return '<button class="shop-item" data-act="hire" data-type="' + t + '"' + dis + '>' +
        '<span class="glyph">' + ico(t, camp.civId) + '</span>' +
        '<span class="shop-meta"><b>' + CAW.pieceName(t, camp.civId) + '</b><small>' + T('{n} gold', { n: p.cost }) + ' · ' + p.hp + ' HP</small></span>' +
        '<span class="plus">+</span></button>';
    }).join('');
    return out;
  }

  function armoryPanel(camp) {
    return '<h4 class="shop-title">' + T('Armory') + ' <small>(' + T('spoils only') + ')</small></h4>' +
      (camp.armory.length
        ? '<div class="armory">' + camp.armory.map(function (id) {
            return '<span class="item-chip relic" title="' + esc(CAW.ITEMS[id].desc) + '">✦ ' + esc(CAW.ITEMS[id].name) + '</span>';
          }).join('') + '</div>'
        : '<p class="hint">' + T('Empty. Relics cannot be bought — plunder them from enemies.') + '</p>');
  }

  function glyphCounts(army, civId) {
    const counts = CAW.campaign.garrisonSummary(army);
    return CAW.PIECE_ORDER.filter(function (t) { return counts[t]; }).map(function (t) {
      return '<span class="gc"><i>' + ico(t, civId, 'enemy') + '</i>×' + counts[t] + '</span>';
    }).join('');
  }

  function relicNote(army) {
    const rel = CAW.campaign.garrisonRelics(army);
    if (!rel.length) return '<p class="hint relic-note none">' + T('No famous relics are carried here.') + '</p>';
    return '<p class="hint relic-note">✦ ' + T('Relics to plunder:') + ' ' + rel.map(function (x) {
      return '<b>' + esc(CAW.ITEMS[x.id].name) + '</b> <span>(' + CAW.PIECES[x.type].name + ')</span>';
    }).join(', ') + '</p>';
  }

  function provCard(camp) {
    const C = CAW.campaign;
    const id = S.selProv;
    if (!id) {
      return '<div class="prov-card empty"><h4>' + T('The Frontier') + '</h4>' +
        '<p>' + T('Tap a bordering land. Provinces beside your realm are <b>sighted</b>, but you will not know who holds them — or how strongly — until you scout.') + '</p></div>';
    }
    const p = CAW.WORLD.byId[id];
    const v = C.visibility(camp, id);
    const terrain = terrainName(p.terrain);
    if (v === 'owned') {
      return '<div class="prov-card"><div class="prov-title"><h4>' + esc(p.name) + '</h4><span class="chip">' + T('Yours') + '</span></div>' +
        '<p class="hint">' + terrain + (p.capital ? ' · ' + T('your capital') : '') + '. ' + T('Under your banner.') + '</p></div>';
    }
    if (v === 'hidden') {
      return '<div class="prov-card empty"><h4>' + T('Unknown land') + '</h4><p>' + T('Hidden in the fog.') + '</p></div>';
    }
    const reward = C.reward(camp, id);
    if (v === 'sighted') {
      return '<div class="prov-card"><div class="prov-title"><h4>' + esc(p.name) + '</h4><span class="chip unknown">' + T('Unknown force') + '</span></div>' +
        '<p class="hint">' + terrain + '. ' + T('Campfires on the horizon — you cannot tell whose, or how many.') + '</p>' +
        '<div class="prov-actions">' +
          '<button class="btn small" data-act="scout" data-id="' + id + '"' + (camp.gold < C.SCOUT_COST ? ' disabled' : '') + '>' + T('Send scouts') + ' · ' + C.SCOUT_COST + 'g</button>' +
          '<button class="btn ghost small" data-act="fight" data-id="' + id + '">' + T('March blind') + '</button>' +
        '</div></div>';
    }
    const civ = CAW.CIVS[camp.owner[id]];
    const army = C.garrison(camp, id);
    const ratio = C.provinceBudget(camp, id) / Math.max(1, C.armyValue(camp));
    const odds = T(ratio < 0.7 ? 'Weakly held' : (ratio < 1 ? 'An even match' : (ratio < 1.4 ? 'Strongly held' : 'Overwhelming')));
    const lvl = army[0].level || 1;
    return '<div class="prov-card"><div class="prov-title"><h4>' + esc(p.name) + '</h4>' +
        '<span class="chip" style="border-color:' + civ.color + '">' + civ.name + '</span></div>' +
      '<p class="hint">' + terrain + ' · ' + civ.king + (p.capital ? ' · <b>' + T('capital') + '</b>' : '') +
        (camp.defeated.indexOf(civ.id) >= 0 ? ' · ' + T('leaderless') : '') + '</p>' +
      '<div class="garrison">' + glyphCounts(army, civ.id) + '<span class="odds">' + odds + (lvl > 1 ? ' · ' + T('veterans Lv {n}', { n: lvl }) : '') + '</span></div>' +
      relicNote(army) +
      (p.capital && camp.defeated.indexOf(civ.id) < 0 && CAW.COMMANDERS[civ.id]
        ? '<p class="hint commander-note">' + CAW.COMMANDERS[civ.id].icon + ' ' + T('{king} defends in person:', { king: esc(civ.king) }) + ' <b>' + esc(CAW.COMMANDERS[civ.id].action) + '</b></p>' : '') +
      '<p class="hint">' + T('Spoils:') + ' <b>' + T('+{n} gold', { n: reward }) + '</b>' + (p.capital ? ' · ' + T('the civilization falls') : '') + '</p>' +
      '<div class="prov-actions"><button class="btn wide" data-act="fight" data-id="' + id + '">' + T('March on {prov}', { prov: esc(p.name) }) + '</button></div></div>';
  }

  function viewMap() {
    const camp = S.camp;
    const C = CAW.campaign;
    const my = CAW.CIVS[camp.civId];
    const rivals = CAW.CIV_ORDER.length - 1;

    return '<div class="page-head">' +
        '<p class="kicker">' + my.name + ' · ' + my.king + '</p>' +
        '<h2>' + T('The March of {civ}', { civ: my.name }) + '</h2>' +
        '<p class="sub"><b>' + my.ability + '</b> — ' + my.abilityDesc + '</p>' +
      '</div>' +
      '<div class="map-stack">' +
        '<section class="map-wrap">' +
          '<div class="map-stats"><span>' + T('Provinces') + ' <b>' + C.ownedCount(camp) + '/' + CAW.WORLD.provinces.length + '</b></span>' +
            '<span>' + T('Rival capitals') + ' <b>' + camp.defeated.length + '/' + rivals + '</b></span>' +
            '<button class="mapbtn" data-act="codex">📜 ' + T('Chronicle') + '</button><button class="mapbtn" data-act="map-zoom">' + (S.mapFull ? '⌖ ' + T('Frontier') : '🌍 ' + T('Overview')) + '</button>' +
            '<button class="mapbtn" data-act="lang">' + langLabel() + '</button></div>' +
          mapSvg(camp) +
          '<div class="prov-pop">' + provCard(camp) + '</div>' +
          '<div class="map-legend">' +
            '<span><i class="dot home"></i>' + T('Your realm') + '</span>' +
            '<span><i class="dot sighted"></i>' + T('Sighted (?)') + '</span>' +
            '<span><i class="dot next"></i>' + T('Scouted foe') + '</span>' +
            '<span><i class="dot fog"></i>' + T('Fog of war') + '</span>' +
          '</div>' +
        '</section>' +
        '<aside class="panel camp-panel">' +
          reliefCard(camp) +
          '<div class="camp-col">' +
            '<div class="panel-head"><h3>' + T('War Camp') + '</h3>' +
              '<span class="purse"><span class="coin"></span>' + camp.gold + '</span></div>' +
            '<p class="hint">' + T('{n}/{max} pieces · host worth {gold} gold', { n: camp.roster.length, max: CAW.LIMITS.maxPieces, gold: C.armyValue(camp) }) + '</p>' +
            '<div class="roster">' + camp.roster.map(rosterRow).join('') + '</div>' +
          '</div>' +
          '<div class="camp-col">' +
            '<h4 class="shop-title">' + T('Recruit') + '</h4>' +
            '<div class="shop-grid">' + shopButtons(camp) + '</div>' +
            armoryPanel(camp) +
            supplySection(camp) +
          '</div>' +
        '</aside>' +
      '</div>';
  }

  function supplySection(camp) {
    const C = CAW.campaign;
    const html = CAW.POTION_ORDER.map(function (id) {
      const pot = CAW.POTIONS[id];
      const have = camp.potions[id] || 0;
      const can = camp.gold >= pot.cost && have < CAW.POTION_CAP.perType && C.potionCount(camp) < CAW.POTION_CAP.total;
      return '<button class="supply-btn' + (can ? '' : ' disabled') + '" data-act="buy-potion" data-id="' + id + '"' + (can ? '' : ' disabled') + '>' +
        '<span class="supply-name">' + pot.icon + ' ' + pot.name + ' <span class="supply-hp">(' + T('carry {n}/{max}', { n: have, max: CAW.POTION_CAP.perType }) + ')</span></span>' +
        '<span class="supply-item">' + pot.cost + 'g · ' + esc(pot.desc) + '</span></button>';
    }).join('');
    return '<h4 class="shop-title">' + T('Apothecary') + '</h4>' +
      '<p class="hint">' + T('Potions are drunk in battle as a turn action: 2 per battle, one dose per piece, never while your King is in check. Unused potions return to camp.') + '</p>' +
      '<div class="supply-grid">' + html + '</div>';
  }

  /* ------------------------------------------------------------ chronicle */
  function histBlock(id, full) {
    const h = CAW.HISTORY[id];
    if (!h) return '';
    return '<div class="hist-block"><p class="hist-year">' + esc(h.year) + '</p><h3>' + esc(h.title) + '</h3>' +
      '<p>' + esc(h.ctx) + '</p>' +
      (full ? '<h5>' + T('What happened') + '</h5><p>' + esc(h.hist) + '</p><h5>' + T('Legacy') + '</h5><p>' + esc(h.legacy) + '</p>' : '') +
      '</div>';
  }

  function commanderBrief(id) {
    const p = CAW.WORLD.byId[id];
    const civId = S.camp && S.camp.owner[id];
    if (!p || !p.capital || !civId || S.camp.defeated.indexOf(civId) >= 0) return '';
    const cm = CAW.COMMANDERS[civId], civ = CAW.CIVS[civId];
    if (!cm) return '';
    const uses = CAW.campaign.diff(S.camp).commanderUses;
    return '<div class="commander-brief" style="--civ:' + civ.color + '">' +
      '<div class="cb-portrait" role="img" aria-label="' + esc(civ.king) + '">' + CAW.portrait(civId) + '</div>' +
      '<div><p class="hist-label">' + T('The ruler takes the field') + '</p>' +
      '<b>' + esc(civ.king) + ', ' + esc(civ.kingTitle) + '</b>' +
      '<p>' + cm.icon + ' <b>' + esc(cm.action) + '</b> (' + T('{n}× per battle', { n: uses }) + ') — ' + esc(cm.desc) + '</p></div></div>';
  }

  function showBriefing(id) {
    const h = CAW.HISTORY[id];
    if (!h) return;
    modal('<div class="brief-modal">' + histBlock(id, false) +
      commanderBrief(id) +
      '<div class="twist-card"><b>' + T('On the field') + ' — ' + esc(h.twist.name) + '</b><p>' + esc(h.twist.desc) + '</p></div>' +
      '<p class="hint">' + T('Reality did not bind the outcome: it is yours to write.') + '</p>' +
      '<button class="btn wide" data-act="close">' + T('To the deployment') + '</button></div>');
  }

  function showCodex() {
    const camp = S.camp;
    const list = CAW.WORLD.provinces.map(function (p) {
      const h = CAW.HISTORY[p.id];
      const open = camp.codex && camp.codex[p.id];
      return '<button class="codex-row' + (open ? '' : ' locked') + '" data-act="codex-open" data-id="' + p.id + '"' + (open ? '' : ' disabled') + '>' +
        '<span>' + (open ? esc(h.title) : '??? ' + esc(p.name)) + '</span><small>' + (open ? esc(h.year) : T('Fight here to unlock')) + '</small></button>';
    }).join('');
    const n = Object.keys(camp.codex || {}).length;
    modal('<div class="codex-modal"><h3>' + T('Chronicle of the Ancient World') + '</h3><p class="hint">' + T('{n}/{max} episodes recorded.', { n: n, max: CAW.WORLD.provinces.length }) + '</p>' +
      '<div class="codex-list">' + list + '</div><button class="btn wide" data-act="close">' + T('Close') + '</button></div>');
  }

  /* ------------------------------------------------------------ deployment view */
  function viewDeploy() {
    const d = S.deploy;
    if (!d) return '';
    const enemy = CAW.CIVS[d.enemyCiv];
    const rows = d.rows, cols = d.cols;
    const zoneStart = Math.floor(rows / 2);
    const placedCount = Object.keys(d.placements).length;

    const grid = {};
    Object.keys(d.placements).forEach(function (uid) {
      var pos = d.placements[uid];
      grid[pos.r + ',' + pos.c] = uid;
    });

    const rosterHtml = d.pieces.map(function (p) {
      const placed = !!d.placements[p.uid];
      const base = CAW.PIECES[p.type];
      const sel = d.selected === p.uid ? ' selected' : '';
      const pos = d.placements[p.uid];
      return '<div class="deploy-row' + sel + '" data-act="deploy-piece" data-uid="' + p.uid + '" ' +
        'style="--pc:' + (CAW.CIVS[d.civ].color2) + '">' +
        '<span class="deploy-glyph">' + ico(p.type, d.civ, d.side) + '</span>' +
        '<span class="deploy-name">' + CAW.pieceName(p.type, d.civ) + '</span>' +
        (placed ? '<span class="deploy-at">' + T('at') + ' ' + String.fromCharCode(97 + pos.c) + (rows - pos.r) + '</span>' : '<span class="deploy-at">—</span>') +
        '</div>';
    }).join('');

    let squares = '';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const blocked = d.obstacles.some(function (o) { return o.r === r && o.c === c; });
        const uid = grid[r + ',' + c];
        const inZone = r >= zoneStart;
        const cls = ['deploy-sq', (r + c) % 2 ? 'dark' : 'light'];
        if (blocked) cls.push('blocked');
        if (inZone) cls.push('zone');
        if (uid) cls.push('occupied');
        if (d.selected === uid) cls.push('sel');
        const tid = d.terrainMap && d.terrainMap[r] ? d.terrainMap[r][c] : 'plain';
        const piece = uid ? d.pieces.find(function (p) { return p.uid === uid; }) : null;
        squares += '<button class="' + cls.join(' ') + '" data-act="sq" data-r="' + r + '" data-c="' + c + '" ' +
          (blocked ? 'disabled' : '') + '>' +
          (tid !== 'plain' ? '<span class="terr t-' + tid + '"></span>' : '') +
          (blocked ? '<span class="deploy-obstacle">╳</span>' : '') +
          (uid ? '<span class="deploy-piece" style="--pc:' + CAW.CIVS[d.civ].color2 + '">' + ico(piece.type, d.civ, d.side) + '</span>' : '') +
          '</button>';
      }
    }

    const canEngage = placedCount === d.pieces.length && d.pieces.some(function (p) { return p.type === 'king' && d.placements[p.uid]; });

    return '<div class="page-head">' +
      '<p class="kicker">' + T('Deployment') + '</p>' +
      '<h2>' + T('Draw up the host') + '</h2>' +
      '<p class="sub">' + T('Place your units in your half of the field.') + ' ' + T('Terrain:') + ' <b>' + terrainName(d.terrain) + '</b> · ' + T('Opponent:') + ' <b>' + esc(enemy.name) + '</b></p>' +
    '</div>' +
    '<div class="deploy-wrap">' +
      '<aside class="deploy-panel">' +
        '<h4>' + T('Your roster') + ' <span class="deploy-count">' + placedCount + '/' + d.pieces.length + '</span></h4>' +
        '<div class="deploy-roster">' + rosterHtml + '</div>' +
        '<div class="deploy-actions">' +
          '<button class="btn" data-act="deploy-auto">' + T('Auto-deploy') + '</button>' +
          '<button class="btn ghost" data-act="' + (d.mp ? 'mp-leave' : 'to-map') + '">' + T('Cancel') + '</button>' +
        '</div>' +
        '<div class="deploy-hint">' + T('Tap a unit, then tap an empty square in your half to place it. Tap a placed unit to move it.') + '</div>' +
      '</aside>' +
      '<section class="deploy-board-col">' +
        '<div class="battle-head">' +
          '<span>' + esc(d.provName === enemy.name ? enemy.name : d.provName + ' · ' + enemy.name) + '</span>' +
          '<span class="turn-banner">' + (d.mp ? esc(mpName(d.player)) : T('Your deployment')) + '</span>' +
          '<span>' + rows + '×' + cols + '</span>' +
        '</div>' +
        '<div class="board deploy-board" style="--rows:' + rows + ';--cols:' + cols + '">' + squares + '</div>' +
        (canEngage
          ? '<button class="btn wide" data-act="engage">' + T('Engage the enemy') + '</button>'
          : '<button class="btn wide" disabled>' + T('Place every unit to engage') + '</button>') +
      '</section>' +
    '</div>';
  }

  /* ------------------------------------------------------------ battle */
  function armyRows(list) {
    return list.map(function (p) {
      const st = CAW.rules.stats(p);
      return '<div class="army-row' + (p.hp <= 0 ? ' dead' : '') + '">' +
        '<span class="g">' + ico(p.type, p.civ, p.side) + '</span>' +
        '<span class="n">' + CAW.pieceName(p.type, p.civ) + (p.level > 1 ? ' · L' + p.level : '') + '</span>' +
        '<span class="hp">' + Math.max(0, p.hp) + '/' + st.maxHp + '</span>' +
      '</div>';
    }).join('');
  }

  function pips(hp, max) {
    let out = '<span class="pips">';
    for (let i = 0; i < Math.min(max, 9); i++) {
      out += '<i class="' + (i < hp ? 'on' : '') + '"></i>';
    }
    return out + '</span>';
  }

  function boardHtml(b) {
    const rows = b.rows || 8;
    const cols = b.cols || 8;
    const terrain = b.terrain || 'grass';
    // who is in check, and by whom
    const chk = { kings: {}, checkers: {} };
    ['player', 'enemy'].forEach(function (side) {
      if (!b.check || !b.check[side]) return;
      const st = CAW.check.inCheck(b.board, side);
      if (st.king) chk.kings[st.king.uid] = true;
      st.attackers.forEach(function (a) { chk.checkers[a.uid] = true; });
    });
    const selP = S.selected;
    const selCls = selP ? CAW.PIECES[selP.type].cls : null;
    const selStep = selP ? !!CAW.PIECES[selP.type].step : false;
    const selMov = selP ? CAW.rules.stats(selP).mov : 0;
    // Online, the guest sees the field from the north: the board is drawn turned around.
    const flip = !!(S.mp && S.mp.me === 1), fs = flip ? -1 : 1;
    let html = '<div class="board terrain-' + terrain + '" style="--rows:' + rows + ';--cols:' + cols + '">';
    for (let vr = 0; vr < rows; vr++) {
      for (let vc = 0; vc < cols; vc++) {
        const r = flip ? rows - 1 - vr : vr, c = flip ? cols - 1 - vc : vc;
        const p = b.board[r][c];
        const cls = ['sq', (r + c) % 2 ? 'dark' : 'light'];
        if (p && p.obstacle) cls.push('blocked');
        if (S.selected && p === S.selected) cls.push('sel');
        if (S.menu && S.menu.r === r && S.menu.c === c) cls.push('target');
        if (p && !p.obstacle && chk.kings[p.uid]) cls.push('incheck');
        if (p && !p.obstacle && chk.checkers[p.uid]) cls.push('checker');
        const mv = S.moves.find(function (m) { return m.r === r && m.c === c; });
        if (mv) cls.push(mv.capture ? 'cap' : 'mov');

        html += '<button class="' + cls.join(' ') + '" data-act="sq" data-r="' + r + '" data-c="' + c + '"' + (p && p.obstacle ? ' disabled' : '') + '>';
        const tid = CAW.terrain.at(b.board, r, c);
        if (tid !== 'plain') html += '<span class="terr t-' + tid + '"></span>';
        if (selCls && tid !== 'plain') {
          // what this ground costs the selected piece to ENTER
          let cost = CAW.terrain.cost(b.board, selCls, r, c);
          if (selP.type === 'knight') cost = Math.max(2, cost);
          const shut = cost === Infinity || (!selStep && cost > selMov);
          html += '<span class="tcost' + (shut ? ' blocked' : '') + '" title="' + T('Cost to enter') + '">' + (cost === Infinity ? '✕' : '×' + cost) + '</span>';
        }
        if (mv && !mv.capture) html += '<span class="mcost" title="' + T('MOV spent to get here') + '">' + mv.cost + '</span>';
        if (vr === rows - 1) html += '<span class="coord file">' + FILES[c] + '</span>';
        if (vc === 0) html += '<span class="coord rank">' + (rows - r) + '</span>';
        if (p && p.obstacle) {
          html += '<span class="sq-obstacle">╳</span>';
        } else if (p) {
          const civ = CAW.CIVS[p.civ] || CAW.CIVS[b.playerCiv];
          const st = CAW.rules.stats(p);
          const color = p.side === 'player' ? civ.color2 : civ.color;
          let arrive = '';
          const la = b.lastAction;
          if (la && la.moved && la.to && la.from && la.to.r === r && la.to.c === c && !(la.from.r === r && la.from.c === c)) {
            const key = b.log.length + ':' + r + ':' + c;
            if (S.arrivedKey !== key) {
              S.arrivedKey = key;
              arrive = ' arrive" data-ax="1" style="--dx:' + (la.from.c - c) * 100 * fs + '%;--dy:' + (la.from.r - r) * 100 * fs + '%;--pc:' + color;
            }
          }
          html += '<span class="piece ' + p.side + ' ' + p.type + (arrive || '" style="--pc:' + color) + ';--bob:' + ((r * 3 + c * 5) % 7) * 0.31 + 's">' +
            ico(p.type, p.civ, p.side) + '</span>';
          html += pips(p.hp, st.maxHp);
          if (p.level > 1) html += '<span class="lvl">' + p.level + '</span>';
          if (p.buffAtk) html += '<span class="buff">+' + p.buffAtk + '</span>';
          if (p.stunned > 0) html += '<span class="badge stun" title="' + T('Stunned') + '">zz</span>';
          else if (p.guard) html += '<span class="badge guard" title="' + T('Guarding') + '">⛨</span>';
          if (p.weak > 0) html += '<span class="badge weak" title="' + T('Shaken') + '">▼</span>';
          if (p.valor > 0) html += '<span class="badge valor" title="' + T('Valor') + ': +2 ATK">🔥</span>';
          if (p.ward > 0) html += '<span class="badge ward" title="' + T('Stoneskin') + ': +2 DEF">◈</span>';
        }
        html += '</button>';
      }
    }

    // Flecha indicativa del ataque enemigo (se muestra 1-2 segundos)
    if (S.enemyAttack) {
      var a = S.enemyAttack.from, c2 = S.enemyAttack.to;
      var px = function (cc) { return Math.round((((flip ? cols - 1 - cc : cc) + 0.5) / cols) * 1000) / 10; };
      var py = function (rr) { return Math.round((((flip ? rows - 1 - rr : rr) + 0.5) / rows) * 1000) / 10; };
      var x1 = px(a.c), y1 = py(a.r), x2 = px(c2.c), y2 = py(c2.r);
      html += '<svg class="attack-arrow" viewBox="0 0 100 100" preserveAspectRatio="none">' +
        '<defs><marker id="enemy-arrowhead" markerWidth="8" markerHeight="6" refX="0" refY="3" orient="auto">' +
        '<polygon fill="#f2d795" points="0 0, 8 3, 0 6" /></marker></defs>' +
        '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" ' +
        'stroke="#f2d795" stroke-width="2" stroke-linecap="round" marker-end="url(#enemy-arrowhead)" />' +
        '<circle cx="' + x1 + '" cy="' + y1 + '" />' +
        '<circle cx="' + x2 + '" cy="' + y2 + '" class="end" />' +
        '</svg>';
    }

    return html + '</div>';
  }

  /* "Forest · cost 2 · +1 DEF" for the ground under a piece. */
  function terrainNote(b, p) {
    const t = CAW.terrain.info(b.board, p.r, p.c);
    const bits = [t.name];
    if (t.def) bits.push('+' + t.def + ' DEF');
    if (t.atk) bits.push(t.atk + ' ATK');
    return bits.join(' · ');
  }

  /* Legend of the grounds on this field; with a piece selected, shows what each costs it. */
  function terrainLegend(b) {
    const seen = {};
    for (let r = 0; r < b.rows; r++) for (let c = 0; c < b.cols; c++) seen[CAW.terrain.at(b.board, r, c)] = true;
    const cls = S.selected ? CAW.PIECES[S.selected.type].cls : null;
    const items = CAW.TERRAIN_ORDER.filter(function (id) { return id !== 'plain' && seen[id]; }).map(function (id) {
      const t = CAW.TERRAIN[id];
      let tail = t.def ? '+' + t.def + ' DEF' : (t.atk ? t.atk + ' ATK' : '');
      if (cls) {
        const cost = t.costs[cls];
        tail = (cost === Infinity ? T('blocked') : T('cost {n}', { n: cost })) + (tail ? ' · ' + tail : '');
      }
      return '<span class="tl"><i class="terr t-' + id + '"></i>' + t.name + ' <small>' + tail + '</small></span>';
    }).join('');
    const key = cls ? '<span class="tl key"><i class="kb">×2</i> ' + T('cost to enter') + ' · <i class="kb dot">3</i> ' + T('MOV spent to reach') + '</span>' : '';
    return items ? '<div class="terr-legend">' + items + key + '</div>' : '';
  }

  /* ATK / DEF with every modifier that applies right now (ground, passives, guard, shaken). */
  function effStats(b, p) {
    const st = CAW.rules.stats(p);
    const ab = CAW.abilities.statBonus(b, p);
    const t = CAW.terrain.info(b.board, p.r, p.c);
    const atk = [], def = [];
    if (ab.atk) atk.push({ v: ab.atk, why: T('Passive') });
    if (ab.def) def.push({ v: ab.def, why: T('Passive') });
    if (t.atk) atk.push({ v: t.atk, why: t.name });
    if (t.def) def.push({ v: t.def, why: t.name });
    if (p.guard) def.push({ v: CAW.GUARD_BONUS, why: T('Guard') });
    if (p.weak > 0) atk.push({ v: -CAW.WEAK_PENALTY, why: T('Shaken') });
    if (p.valor > 0) atk.push({ v: CAW.VALOR_BONUS, why: T('Valor') });
    if (p.ward > 0) def.push({ v: CAW.WARD_BONUS, why: T('Stoneskin') });
    const sc = b.scenario;
    if (sc && sc[p.side]) {
      if (sc[p.side].atk && b.turnCount <= (sc[p.side].until || 99)) atk.push({ v: sc[p.side].atk, why: sc.name });
      if (sc[p.side].def && b.turnCount <= (sc[p.side].until || 99)) def.push({ v: sc[p.side].def, why: sc.name });
    }
    const df = CAW.difficulty(b.difficulty);
    if (p.side === 'enemy' && df.enemyAtk) atk.push({ v: df.enemyAtk, why: df.name });
    if (p.side === 'enemy' && df.enemyDef) def.push({ v: df.enemyDef, why: df.name });
    const sum = function (l) { return l.reduce(function (n, m) { return n + m.v; }, 0); };
    return { st: st, atk: st.atk + sum(atk), def: st.def + sum(def), atkMods: atk, defMods: def, terrain: t };
  }

  function modChip(label, total, mods) {
    const net = mods.reduce(function (n, m) { return n + m.v; }, 0);
    const why = mods.map(function (m) { return (m.v > 0 ? '+' : '') + m.v + ' ' + esc(m.why); }).join(' ');
    return '<span class="stat mod' + (net > 0 ? ' up' : (net < 0 ? ' down' : '')) + '">' + label + ' ' + total +
      (mods.length ? '<i>' + why + '</i>' : '') + '</span>';
  }

  /* One line on the ground under a piece and what every ground costs it to enter. */
  function groundLine(b, p, e) {
    const cls = CAW.PIECES[p.type].cls;
    const t = e.terrain;
    const here = t.def || t.atk
      ? '<b>' + t.name + '</b> (' + [t.def ? (t.def > 0 ? '+' : '') + t.def + ' DEF' : '', t.atk ? t.atk + ' ATK' : ''].filter(Boolean).join(', ') + ')'
      : '<b>' + t.name + '</b>';
    const seen = {};
    for (let r = 0; r < b.rows; r++) for (let c = 0; c < b.cols; c++) seen[CAW.terrain.at(b.board, r, c)] = true;
    const costs = CAW.TERRAIN_ORDER.filter(function (id) { return id !== 'plain' && seen[id]; }).map(function (id) {
      let cost = CAW.TERRAIN[id].costs[cls];
      if (p.type === 'knight') cost = Math.max(2, cost);
      return CAW.TERRAIN[id].name + ' ' + (cost === Infinity ? '<u>✕</u>' : '×' + cost);
    }).join(' · ');
    return '<span class="sel-terrain">' + T('Standing on') + ' ' + here + (costs ? ' &nbsp;|&nbsp; ' + T('Cost to enter') + ' (' + CAW.MOVE_CLASSES[cls] + ', MOV ' + e.st.mov + '): ' + costs : '') + '</span>';
  }

  function pieceBar(b, p, enemy) {
    const e = effStats(b, p);
    const st = e.st;
    const items = p.items.length
      ? p.items.map(function (id) { return CAW.ITEMS[id] ? (CAW.ITEMS[id].kind === 'relic' ? '✦ ' : '') + CAW.ITEMS[id].name : id; }).join(', ')
      : T('no gear');
    const nextXp = p.level >= CAW.rules.MAX_LEVEL ? null : CAW.rules.LEVEL_XP[p.level];
    return '<div class="sel-bar' + (enemy ? ' inspect' : '') + '">' +
      '<span class="g">' + ico(p.type, p.civ, p.side) + '</span>' +
      '<b>' + (enemy ? T('Enemy {p}', { p: CAW.pieceName(p.type, p.civ) }) : CAW.pieceName(p.type, p.civ)) + (p.level > 1 ? ' · ' + T('Lv') + ' ' + p.level : '') + '</b>' +
      '<span class="stat">HP ' + p.hp + '/' + st.maxHp + '</span>' +
      modChip('ATK', e.atk, e.atkMods) +
      modChip('DEF', e.def, e.defMods) +
      '<span class="stat">DMG ' + st.dmg + '</span>' +
      '<span class="stat" title="' + T('Movement points: spent per square, by terrain') + '">MOV ' + st.mov + '</span>' +
      '<span class="stat">XP ' + p.xp + (nextXp == null ? ' · MAX' : '/' + nextXp) + '</span>' +
      '<span class="spacer"></span>' +
      '<span class="stat" style="opacity:.55">' + esc(items) + '</span>' +
      (!enemy && CAW.abilities.canSteal(b, p)
        ? '<button class="steal-toggle' + (S.steal ? ' on' : '') + '" data-act="steal">' + T('Steal') + '</button>'
        : '') +
      (enemy ? (p.stunned > 0 ? '<span class="stat warn">' + T('Stunned') + '</span>' : '') :
        (p.stunned > 0
          ? '<span class="stat warn">' + T('Stunned — cannot act') + '</span>'
          : (b.check && b.check[p.side])
            ? '<span class="stat warn">' + T(S.moves.length ? 'In check — answer the threat' : 'This piece cannot help the King') + '</span>'
            : '<button class="guard-btn" data-act="guard" title="' + esc(CAW.ACTIONS.guard.desc) + '">⛨ ' + esc(CAW.ACTIONS.guard.name) + '</button>')) +
      (!enemy ? potionButtons(b, p) : '') +
      groundLine(b, p, e) +
    '</div>';
  }

  function potionButtons(b, p) {
    if (p.side !== b.turn || b.turn !== ctl(b) || p.stunned > 0 || p.dosed) return '';
    if (b.potionUse[p.side] >= CAW.battle.POTION_LIMITS.perBattle) return '';
    const max = CAW.rules.stats(p).maxHp;
    return CAW.POTION_ORDER.filter(function (id) { return b.potions[p.side][id] > 0; }).map(function (id) {
      const pot = CAW.POTIONS[id];
      const useless = pot.heal && p.hp >= max;
      return '<button class="potion-btn" data-act="potion" data-id="' + id + '"' + (useless ? ' disabled' : '') + ' title="' + esc(pot.desc) + '">' +
        pot.icon + ' ' + pot.name + ' ×' + b.potions[p.side][id] + '</button>';
    }).join('');
  }

  function selBar(b) {
    if (S.selected) return pieceBar(b, S.selected, false);
    const e = S.inspect;
    if (e && e.hp > 0 && e.r != null && b.board[e.r][e.c] === e) return pieceBar(b, e, true);
    return '<div class="sel-bar"><span class="stat">' + T('Tap one of your pieces to see its moves — or an enemy to inspect it.') + '</span></div>';
  }

  function actionMenu(b) {
    const m = S.menu;
    const atk = b.pieces.find(function (q) { return q.uid === m.uid; });
    const def = b.board[m.r][m.c];
    if (!atk || !def) return '';
    const ds = CAW.rules.stats(def);
    const buttons = CAW.battle.availableActions(b, atk).filter(function (a) { return a.action.kind === 'attack'; }).map(function (a) {
      const pv = CAW.rules.preview(b, atk, def, a.action.id);
      const pct = Math.round(pv.pHit * 100);
      const fx = [];
      if (a.action.pillage) fx.push(T('steals if it hits'));
      if (pv.stun) fx.push(T('stuns'));
      if (pv.weaken) fx.push(T('shakes'));
      if (pv.counter > 1) fx.push(T('miss = -{n} HP', { n: pv.counter }));
      const dmgTxt = pv.dmg > 0 ? T('{n} dmg', { n: pv.dmg }) : T('no wounds');
      return '<button class="am-btn' + (a.ready ? '' : ' cooling') + '" data-act="do-action" data-action="' + a.action.id + '"' + (a.ready ? '' : ' disabled') + '>' +
        '<span class="am-icon">' + a.action.icon + '</span>' +
        '<span class="am-name">' + a.action.name + '</span>' +
        '<span class="am-nums">' + (a.ready ? '<b>' + pct + '%</b> · ' + dmgTxt : TN(a.cd, 'ready in {n} turn', 'ready in {n} turns')) + '</span>' +
        '<span class="am-desc">' + esc(a.action.desc) + (a.ready && fx.length ? ' <em>(' + fx.join(', ') + ')</em>' : '') + '</span>' +
      '</button>';
    }).join('');
    return '<div class="action-menu">' +
      '<div class="am-head"><span><b>' + CAW.pieceName(atk.type, atk.civ) + '</b> ▸ <b>' + CAW.pieceName(def.type, def.civ) + '</b>' +
        ' <span class="stat">HP ' + def.hp + '/' + ds.maxHp + ' · DEF ' + (ds.def + CAW.abilities.statBonus(b, def).def + (def.guard ? CAW.GUARD_BONUS : 0)) + (def.guard ? ' (' + T('guarding') + ')' : '') + '</span></span>' +
        '<button class="mini" data-act="cancel-menu" title="' + T('Cancel') + '">&#215;</button></div>' +
      '<div class="am-grid">' + buttons + '</div></div>';
  }

  function scenarioBanner(b) {
    const t = b.province && CAW.campaign.twist(b.province);
    const h = b.province && CAW.HISTORY[b.province];
    const lp = b.loot.player;
    const bits = [];
    if (h) bits.push('<span class="sc-name" title="' + esc(t.desc) + '">⚑ ' + esc(h.title) + ' · ' + esc(h.year) + '</span>');
    if (t) bits.push('<span class="sc-twist">' + esc(t.name) + ': ' + esc(t.desc) + '</span>');
    if (lp.gold || lp.relics.length) bits.push('<span class="sc-loot">' + T('Loot:') + ' ' + lp.gold + 'g' + (lp.relics.length ? ' +' + TN(lp.relics.length, '{n} relic', '{n} relics') : '') + '</span>');
    if (!b.skirmish) bits.push('<span class="sc-pot">' + T('Potions') + ' ' + b.potionUse.player + '/' + CAW.battle.POTION_LIMITS.perBattle + '</span>');
    return bits.length ? '<div class="scenario-banner">' + bits.join('') + '</div>' : '';
  }

  function viewBattle() {
    const b = S.battle;
    const pc = CAW.CIVS[b.playerCiv];
    const ec = CAW.CIVS[b.enemyCiv];
    const sp = CAW.abilities.specialInfo(b, ctl(b));
    // Online, each device lists its own host first (the guest plays the northern side).
    const mine = ctl(b), theirs = mine === 'player' ? 'enemy' : 'player';
    const playerPieces = b.pieces.filter(function (p) { return p.side === mine; });
    const enemyPieces = b.pieces.filter(function (p) { return p.side === theirs; });

    const ability = '<div class="ability-card">' +
      '<h4>' + (S.mp ? esc(CAW.CIVS[mine === 'player' ? b.playerCiv : b.enemyCiv].name) + ' · ' : '') + sp.name + '</h4>' +
      '<p>' + sp.desc + '</p>' +
      (sp.kind === 'active'
        ? '<button class="btn small" data-act="special"' + (sp.available && b.turn === mine ? '' : ' disabled') + '>' +
            (sp.used ? T('Spent') : (sp.available ? T('Invoke') : esc(sp.reason || T('Unavailable')))) +
          '</button>'
        : '<span class="chip">' + T('Passive') + '</span>') +
    '</div>';

    const ci = CAW.commander.info(b, 'enemy');
    const commander = ci ? '<div class="ability-card commander-card" style="--civ:' + ci.civ.color + '">' +
      '<h4>' + ci.icon + ' ' + esc(ci.king) + '</h4>' +
      '<p><b>' + esc(ci.action) + '</b> — ' + esc(ci.desc) + '</p>' +
      '<span class="chip">' + (ci.available ? TN(ci.left, '{n} gambit left', '{n} gambits left') : esc(ci.reason)) + '</span>' +
    '</div>' : '';

    const logItems = b.log.slice(-16).slice().reverse().map(function (l) {
      return '<div class="log-line ' + l.kind + '">' + esc(l.text) + '</div>';
    }).join('');

    return '<div class="battle-wrap">' +
      '<aside class="panel army-panel">' +
        '<h4>' + (S.mp ? esc(mpName(S.mp.me)) : T('Your host') + ' · ' + pc.name) + '</h4>' +
        '<div class="army-list">' + armyRows(playerPieces) + '</div>' +
      '</aside>' +
      '<section class="board-col">' +
        '<div class="battle-head">' +
          '<span>' + (S.mp ? esc(CAW.CIVS[theirs === 'player' ? b.playerCiv : b.enemyCiv].name) : ec.name) + '</span>' +
          '<span class="turn-banner' + (b.turn !== mine ? ' enemy' : '') + (b.check && b.check[b.turn] ? ' incheck' : '') + '">' +
            (S.mp
              ? (b.check && b.check[b.turn]
                ? (b.turn === mine ? '♚ ' + T('CHECK — save your King') : T('Enemy King in check'))
                : T(b.turn === mine ? 'Your move' : 'Your rival is thinking…'))
              : (b.check && b.check[b.turn]
                ? (b.turn === 'player' ? '♚ ' + T('CHECK — save your King') : T('Enemy King in check'))
                : T(b.turn === 'player' ? 'Your move' : 'Enemy moves'))) + '</span>' +
          '<span>' + T('Turn {n}', { n: b.turnCount }) + '</span>' +
        '</div>' +
        scenarioBanner(b) +
        boardHtml(b) +
        (S.menu ? actionMenu(b) : selBar(b) + terrainLegend(b)) +
      '</section>' +
      '<aside class="panel side-panel">' +
        '<div>' +
          '<h4>' + (S.mp ? esc(mpName(1 - S.mp.me)) : T('Enemy host') + ' · ' + ec.name) + '</h4>' +
          '<div class="army-list">' + armyRows(enemyPieces) + '</div>' +
        '</div>' +
        commander +
        ability +
        '<div>' +
          '<h4>' + T('Chronicle') + '</h4>' +
          '<div class="log">' + logItems + '</div>' +
        '</div>' +
      '</aside>' +
    '</div>';
  }

  /* ------------------------------------------------------------ duel modal */
  function sideColor(p) {
    const civ = CAW.CIVS[p.civ];
    return p.side === 'player' ? civ.color2 : civ.color;
  }

  function showDuel(d, done) {
    if (CAW.audio) CAW.audio.attack(d, 0.62);
    const a = d.attacker, def = d.defender;
    const aS = CAW.rules.stats(a), dS = CAW.rules.stats(def);
    const act = d.action || CAW.ACTIONS.strike;
    const atkShown = d.aScore - d.aRoll - CAW.rules.DICE.initiative;
    const defShown = d.dScore - d.dRoll;
    const verdict = T(d.steal ? 'CHARMED' : (d.hit ? (d.crit ? 'CRITICAL HIT' : 'HIT') : (d.fumble ? 'FUMBLE' : 'REPELLED')));
    const detail = d.steal
      ? T('{p} joins your banner', { p: CAW.pieceName(def.type, def.civ) })
      : (d.hit
          ? (d.damage > 0 ? T('{p} takes {n} damage', { p: CAW.pieceName(def.type, def.civ), n: d.damage }) : T('No wound'))
            + (d.stun ? ' · ' + T('stunned') : '') + (d.weaken ? ' · ' + T('shaken') : '')
          : TN(d.counter, '{p} takes {n} wound', '{p} takes {n} wounds', { p: CAW.pieceName(a.type, a.civ) }));
    const mods = [].concat(d.aMods ? d.aMods.notes : [], d.dMods ? d.dMods.notes : [], d.notes || []).join(' · ');

    modalEl.innerHTML = '<div class="modal-backdrop"><div class="duel-card ' + (d.hit ? 'good' : 'bad') + '">' +
      '<div class="duel-side">' +
        '<div class="duel-glyph" style="color:' + sideColor(a) + '">' + ico(a.type, a.civ, a.side) + '</div>' +
        '<div class="duel-name">' + CAW.pieceName(a.type, a.civ) + '</div>' +
        '<div class="duel-stats">ATK ' + (atkShown >= 0 ? '+' : '') + atkShown + ' · DMG ' + aS.dmg + '</div>' +
        '<div class="die roll" id="die-a" data-final="' + d.aRoll + '" data-faces="' + d.aFaces.join('+') + '">?</div>' +
        '<div class="duel-score">' + d.aScore + '</div>' +
      '</div>' +
      '<div class="duel-mid">' +
        '<div class="act-name">' + act.icon + ' ' + act.name + '</div>' +
        '<div class="verdict">' + verdict + '</div>' +
        '<div class="vs">' + T('versus') + '</div>' +
        '<div class="detail">' + detail + '</div>' +
        (mods ? '<div class="detail" style="opacity:.6">' + esc(mods) + '</div>' : '') +
      '</div>' +
      '<div class="duel-side">' +
        '<div class="duel-glyph" style="color:' + sideColor(def) + '">' + ico(def.type, def.civ, def.side) + '</div>' +
        '<div class="duel-name">' + CAW.pieceName(def.type, def.civ) + '</div>' +
        '<div class="duel-stats">DEF ' + defShown + ' · HP ' + Math.max(0, def.hp) + '/' + dS.maxHp + '</div>' +
        '<div class="die roll" id="die-d" data-final="' + d.dRoll + '" data-faces="' + d.dFaces.join('+') + '">?</div>' +
        '<div class="duel-score">' + d.dScore + '</div>' +
      '</div>' +
    '</div></div>';

    let closed = false;
    const finish = function () {
      if (closed) return;
      closed = true;
      closeModal();
      if (done) done();
    };
    const backdrop = modalEl.querySelector('.modal-backdrop');
    if (backdrop) backdrop.addEventListener('click', finish);
    setTimeout(finish, 1900);

    // Animate the dice roll before settling on the real value.
    (function () {
      [document.getElementById('die-a'), document.getElementById('die-d')].forEach(function (el) {
        if (!el) return;
        var finalV = +el.getAttribute('data-final');
        var ticks = 0;
        var timer = setInterval(function () {
          ticks++;
          el.textContent = 2 + Math.floor(Math.random() * 11);
          if (ticks >= 10) {
            clearInterval(timer);
            el.innerHTML = finalV + '<small>' + el.getAttribute('data-faces') + '</small>';
            el.classList.add('rolled');
          }
        }, 60);
      });
    })();
  }

  /* ------------------------------------------------------------ victory loot */
  function showVictoryLoot(res, before, onClose) {
    const camp = S.camp;
    const afterMap = {};
    camp.roster.forEach(function (r) { afterMap[r.uid] = r; });

    // Level ups and XP gained
    const levelUps = [];
    let totalXp = 0;
    before.forEach(function (b) {
      const a = afterMap[b.uid];
      if (!a) return;
      const xpGained = a.xp - b.xp;
      totalXp += xpGained;
      if (a.level > b.level) {
        levelUps.push({ name: CAW.pieceName(a.type, a.civ), level: a.level, type: a.type });
      }
    });

    const rosterHtml = camp.roster.map(function (r) {
      const base = CAW.PIECES[r.type];
      const st = CAW.rules.stats(r);
      const beforeR = before.find(function (b) { return b.uid === r.uid; });
      const xpGained = beforeR ? r.xp - beforeR.xp : 0;
      const leveled = beforeR && r.level > beforeR.level;
      return '<div class="loot-piece">' +
        '<span class="loot-glyph">' + ico(r.type, camp.civId) + '</span>' +
        '<span class="loot-name">' + CAW.pieceName(r.type, camp.civId) + (leveled ? ' <span class="loot-levelup">' + T('Lv') + ' ' + r.level + '!</span>' : '') + '</span>' +
        '<span class="loot-xp">+' + xpGained + ' XP</span>' +
        '</div>';
    }).join('');

    const plunder = res.plunder || [];
    const itemsHtml = plunder.length
      ? plunder.map(function (x) {
          const it = CAW.ITEMS[x.id];
          return '<span class="loot-item relic">✦ ' + esc(it.name) + ' <small>(' + esc(it.desc) + ') — ' + T('taken from their {p}', { p: CAW.PIECES[x.type].name }) + '</small></span>';
        }).join('')
      : '<span class="loot-item">' + T('The enemy carried no relics.') + '</span>';
    const lostHtml = (res.lostRelics || []).length
      ? '<h4>' + T('Lost with the fallen') + '</h4><div class="loot-items">' + res.lostRelics.map(function (x) {
          return '<span class="loot-item lost">' + esc(CAW.ITEMS[x.id].name) + ' <small>— ' + T('fell with your {p}', { p: CAW.PIECES[x.type].name }) + '</small></span>';
        }).join('') + '</div>'
      : '';

    modal('<div class="loot-modal">' +
      '<div class="loot-hero"><h2>' + T('Victory — Spoils of War') + '</h2></div>' +
      '<div class="loot-grid">' +
        '<div class="loot-stat"><b>+' + res.reward + '</b><span>' + T('Gold') + '</span></div>' +
        '<div class="loot-stat"><b>+' + totalXp + '</b><span>' + T('XP total') + '</span></div>' +
        '<div class="loot-stat"><b>' + levelUps.length + '</b><span>' + T('Level ups') + '</span></div>' +
      '</div>' +
      '<h4>' + T('Your host') + '</h4>' +
      '<div class="loot-roster">' + rosterHtml + '</div>' +
      ((res.stolenGold || res.stashRelics.length || res.robbedGold)
        ? '<h4>' + T('Raids') + '</h4><div class="loot-items"><span class="loot-item">' + T('Gold snatched:') + ' <b>' + res.stolenGold + '</b>' + (res.robbedGold ? ' · ' + T('stolen from you:') + ' ' + res.robbedGold : '') +
          (res.stashRelics.length ? ' · ' + T('relics carried home:') + ' ' + res.stashRelics.length : '') + '</span></div>' : '') +
      '<h4>' + T('Relics plundered') + '</h4>' +
      '<div class="loot-items">' + itemsHtml + '</div>' + lostHtml +
      (plunder.length ? '<p class="hint">' + T('Equip them at the quartermaster (✦) in your war camp.') + '</p>' : '') +
      '<button class="btn wide" data-act="loot-continue">' + T('Continue') + '</button>' +
    '</div>');
    S.lootOnClose = onClose;
  }

  /* ------------------------------------------------------------ result modal */
  function showResult(res) {
    if (res.won) {
      const civ = CAW.CIVS[res.enemyCiv];
      const mate = res.endReason === 'checkmate';
      const provName = esc(CAW.WORLD.byId[res.provId] ? CAW.WORLD.byId[res.provId].name : res.provName);
      const line = (mate ? T('Checkmate!') + ' ' : '') + (res.civDefeated
        ? T('{civ} has lost its capital. {king} yields — the remaining lands of {civ} are leaderless.', { civ: civ.name, king: civ.king })
        : T('{prov} is yours. New roads open through the fog.', { prov: provName }));
      modal(histBlock(res.provId, true).replace('<div class="hist-block">', '<div class="hist-block epilogue"><p class="hist-label">' + T('Epilogue — what history says') + '</p>') +
        '<div class="result-hero"><div class="sigil" style="color:' + civ.color + '">⚔</div>' +
        '<h3>' + (res.civDefeated ? T('{civ} falls', { civ: civ.name }) : T('{prov} conquered', { prov: provName })) + '</h3>' +
        '<p class="sub">' + line + '</p></div>' +
        '<div class="result-grid">' +
          '<div class="result-stat"><b>+' + res.reward + '</b><span>' + T('Gold') + '</span></div>' +
          '<div class="result-stat"><b>' + res.survivors + '</b><span>' + T('Survivors') + '</span></div>' +
          '<div class="result-stat"><b>' + CAW.campaign.ownedCount(S.camp) + '/' + CAW.WORLD.provinces.length + '</b><span>' + T('Provinces') + '</span></div>' +
        '</div>' +
        '<button class="btn wide" data-act="to-map">' + T('Return to camp') + '</button>');
      return;
    }
    modal('<div class="result-hero"><div class="sigil" style="color:#b3392c">☠</div>' +
      '<h3>' + T(res.draw ? 'Deadlock' : (res.endReason === 'checkmate' ? 'Checkmated' : 'Defeat')) + '</h3>' +
      '<p class="sub">' + T(res.draw ? 'Neither host can break the other. The war grinds on.' : (res.endReason === 'checkmate' ? 'Your King had no escape. What remains of your host limps home.' : 'The field is lost. What remains of your host limps home.')) + '</p>' +
        (res.relief ? '<p class="relief-note">' + T('Your homeland will send <b>{n} gold</b> in about <b>{time}</b> of real time. Come back then.', { n: res.relief.amount,
          time: Math.floor(res.relief.waitMin / 60) + 'h ' + String(res.relief.waitMin % 60).padStart(2, '0') + 'm' }) + '</p>' : '') + '</div>' +
      '<div class="result-grid"><div class="result-stat"><b>' + res.survivors + '</b><span>' + T('Survivors') + '</span></div></div>' +
      '<p class="sub">' + T('Survivors keep their experience. Replace the fallen and march again.') + '</p>' +
      '<button class="btn wide" data-act="to-map">' + T('Return to camp') + '</button>');
  }

  /* ------------------------------------------------------------ total victory */
  /* Every rival capital has fallen: freeze a snapshot of the campaign (the save is already
   * gone) and leave the battle for a full victory screen. */
  function showTotalVictory(res) {
    const camp = S.camp;
    S.victory = {
      civId: camp.civId,
      difficulty: camp.difficulty,
      battles: camp.battles,
      gold: camp.gold,
      owned: CAW.campaign.ownedCount(camp),
      total: CAW.WORLD.provinces.length,
      relics: camp.armory.length + camp.roster.reduce(function (n, r) { return n + CAW.campaign.itemsOfKind(r, 'relic').length; }, 0),
      defeated: camp.defeated.slice(),
      lastCiv: res.enemyCiv,
      roster: camp.roster.map(function (r) { return { type: r.type, level: r.level, xp: r.xp }; })
    };
    S.battle = null;
    S.selected = null; S.moves = []; S.menu = null; S.inspect = null;
    closeModal();
    S.view = 'victory';
    render();
    window.scrollTo(0, 0);
  }

  function viewVictory() {
    const v = S.victory;
    if (!v) return viewTitle();
    const civ = CAW.CIVS[v.civId];
    const diff = CAW.difficulty(v.difficulty);
    const fallen = v.defeated.map(function (id) {
      const c = CAW.CIVS[id];
      return '<div class="fallen-ruler" style="--civ:' + c.color + '">' +
        '<div class="fallen-portrait" role="img" aria-label="' + esc(c.king) + '">' + CAW.portrait(id) + '</div>' +
        '<b>' + esc(c.king) + '</b><span>' + c.name + '</span></div>';
    }).join('');
    const veterans = v.roster.slice().sort(function (a, b) { return b.level - a.level || b.xp - a.xp; }).map(function (r) {
      return '<div class="loot-piece">' +
        '<span class="loot-glyph">' + ico(r.type, v.civId) + '</span>' +
        '<span class="loot-name">' + CAW.pieceName(r.type, v.civId) + '</span>' +
        '<span class="loot-xp">' + T('Lv') + ' ' + r.level + '</span></div>';
    }).join('');
    return '<div class="victory-screen" style="--civ:' + civ.color + '">' +
      '<div class="ornament">&#10022;&#10022;&#10022;</div>' +
      '<p class="kicker">' + T('Total Victory') + '</p>' +
      '<h1 class="title-xl">' + T('Master of the World') + '</h1>' +
      '<div class="victory-portrait" role="img" aria-label="' + esc(civ.king) + '">' + CAW.portrait(v.civId) + '</div>' +
      '<p class="lede">' + T('{king} of {civ} rules the ancient world.', { king: esc(civ.king), civ: civ.name }) + '</p>' +
      '<p class="sub">' + T('Every host has bent the knee. Your name will outlive stone.') + '</p>' +
      '<div class="result-grid">' +
        '<div class="result-stat"><b>' + v.battles + '</b><span>' + T('Battles') + '</span></div>' +
        '<div class="result-stat"><b>' + v.owned + '/' + v.total + '</b><span>' + T('Provinces') + '</span></div>' +
        '<div class="result-stat"><b>' + v.gold + '</b><span>' + T('Gold') + '</span></div>' +
        '<div class="result-stat"><b>' + v.relics + '</b><span>' + T('Relics') + '</span></div>' +
        '<div class="result-stat"><b>' + diff.icon + '</b><span>' + diff.name + '</span></div>' +
      '</div>' +
      '<h4 class="victory-head">' + T('The fallen rulers') + '</h4>' +
      '<div class="fallen-grid">' + fallen + '</div>' +
      (veterans ? '<h4 class="victory-head">' + T('Your veterans') + '</h4><div class="loot-roster victory-roster">' + veterans + '</div>' : '') +
      '<div class="btn-row"><button class="btn" data-act="to-title">' + T('Begin a new tale') + '</button></div>' +
    '</div>';
  }

  /* ------------------------------------------------------------ flow */
  /* ------------------------------------------------------------ civilization lore */
  function showCivLore(civId) {
    const c = CAW.CIVS[civId];
    if (!c) return;
    modal('<div class="lore-modal">' +
      '<div class="lore-portrait" role="img" aria-label="' + esc(c.king) + '">' + CAW.portrait(civId) + '</div>' +
      '<div class="lore-content">' +
        '<h2>' + c.name + '</h2>' +
        '<p class="lore-epithet">' + c.epithet + '</p>' +
        '<p class="lore-leader"><b>' + esc(c.king) + '</b> · ' + esc(c.kingTitle) + '</p>' +
        '<p class="lore-text">' + esc(c.lore) + '</p>' +
        '<p class="lore-motto">“' + c.motto + '”</p>' +
      '</div>' +
      '<button class="btn wide" data-act="accept-lore">' + T('Lead {civ}', { civ: c.name }) + '</button>' +
    '</div>');
  }

  /* ------------------------------------------------------------ deployment */
  function startDeploy(id) {
    id = id || S.selProv;
    if (!id || !CAW.campaign.canAttack(S.camp, id)) { toast(T('Choose a bordering province first.')); return; }
    if (!S.camp.roster.some(function (r) { return r.type === 'king'; })) {
      toast(T('Recruit a King before you march.'));
      return;
    }
    const cfg = CAW.campaign.battleConfig(S.camp, id);
    S.deploy = {
      provId: id,
      provName: cfg.prov.name,
      enemyCiv: cfg.enemyCiv,
      rows: cfg.rows,
      cols: cfg.cols,
      obstacles: cfg.obstacles,
      terrain: cfg.terrain,
      terrainMap: CAW.campaign.terrainFor(S.camp, id),
      civ: S.camp.civId, side: 'player',
      enemyName: CAW.CIVS[cfg.enemyCiv].name,
      pieces: S.camp.roster.map(function (r) { return { uid: r.uid, type: r.type }; }),
      placements: {},
      selected: null
    };
    S.view = 'deploy';
    render();
    showBriefing(id);
  }

  function autoDeploy() {
    const d = S.deploy;
    if (!d) return;
    const rows = d.rows, cols = d.cols;
    const mid = Math.floor(cols / 2);
    const order = [];
    for (let offset = 0; offset < cols; offset++) {
      const left = mid - offset, right = mid + offset;
      if (left >= 0 && order.indexOf(left) === -1) order.push(left);
      if (right < cols && right !== left && order.indexOf(right) === -1) order.push(right);
    }
    const obstacleSet = {};
    d.obstacles.forEach(function (o) { obstacleSet[o.r + ',' + o.c] = true; });
    const back = rows - 1, front = rows - 2;
    const zoneStart = Math.floor(rows / 2);
    const candidates = [];
    for (let r = back; r >= zoneStart; r--) {
      for (let i = 0; i < cols; i++) {
        const c = order[i];
        if (!obstacleSet[r + ',' + c]) candidates.push({ r: r, c: c });
      }
    }
    d.placements = {};
    let ci = 0;
    d.pieces.forEach(function (p) {
      while (ci < candidates.length && d.placements[p.uid]) ci++;
      if (ci < candidates.length) {
        d.placements[p.uid] = candidates[ci];
        ci++;
      }
    });
    d.selected = null;
    render();
  }

  function confirmDeploy() {
    const d = S.deploy;
    if (!d) return;
    const placedUuids = Object.keys(d.placements);
    if (placedUuids.length !== d.pieces.length) { toast(T('Place every unit before engaging.')); return; }
    if (!d.pieces.some(function (p) { return p.type === 'king' && d.placements[p.uid]; })) { toast(T('Your King must be deployed.')); return; }
    if (d.mp) { mpConfirmDeploy(d); return; }

    const camp = S.camp;
    const playerDeploy = placedUuids.map(function (uid) {
      var pos = d.placements[uid];
      return { uid: uid, r: pos.r, c: pos.c };
    });
    const b = CAW.campaign.startBattle(camp, d.provId, playerDeploy);
    if (!b) { toast(T('That province can no longer be attacked.')); S.deploy = null; S.view = 'map'; render(); return; }
    S.battle = b;
    S.deploy = null;
    S.view = 'battle';
    S.selected = null;
    S.moves = [];
    S.menu = null;
    S.steal = false;
    S.busy = false;
    S.resultShown = false;
    render();
  }

  function handleDeploySquare(r, c) {
    const d = S.deploy;
    if (!d) return;
    const rows = d.rows, cols = d.cols;
    const zoneStart = Math.floor(rows / 2);
    if (r < zoneStart || r >= rows || c < 0 || c >= cols) return;
    if (d.obstacles.some(function (o) { return o.r === r && o.c === c; })) return;

    const occupiedUid = Object.keys(d.placements).find(function (uid) {
      var pos = d.placements[uid];
      return pos.r === r && pos.c === c;
    });

    if (d.selected) {
      const pos = d.placements[d.selected];
      if (pos && pos.r === r && pos.c === c) { d.selected = null; render(); return; }
      if (occupiedUid) { d.selected = occupiedUid; render(); return; }
      d.placements[d.selected] = { r: r, c: c };
      d.selected = null;
      render();
      return;
    }

    if (occupiedUid) { d.selected = occupiedUid; render(); return; }

    const selUid = d.selected;
    const selPiece = d.pieces.find(function (p) { return p.uid === selUid; });
    if (selPiece && !d.placements[selUid]) {
      d.placements[selUid] = { r: r, c: c };
      d.selected = null;
      render();
      return;
    }
  }

  function selectDeployPiece(uid) {
    const d = S.deploy;
    if (!d) return;
    d.selected = uid;
    render();
  }

  function handleSquare(r, c) {
    const b = S.battle;
    if (!b || b.status !== 'active' || S.busy) return;
    if (b.turn !== ctl(b)) return;
    if (S.menu) S.menu = null;

    const piece = b.board[r][c];

    if (S.selected) {
      const mv = S.moves.find(function (m) { return m.r === r && m.c === c; });
      if (mv && mv.capture) {
        // Attacks open the command menu: choose how to fight.
        S.menu = { uid: S.selected.uid, r: r, c: c };
        render();
        return;
      }
      if (mv) { doPlayerMove(S.selected, r, c, 'strike'); return; }
      if (piece && piece.side === b.turn && piece === S.selected) {
        S.selected = null; S.moves = []; S.steal = false; render(); return;
      }
    }

    if (piece && piece.side === b.turn && piece.hp > 0) {
      S.inspect = null;
      S.selected = piece;
      S.moves = CAW.check.legalMoves(b, piece);
      if (!S.moves.length && b.check && b.check[piece.side]) toast(T('That piece cannot answer the check.'));
      S.steal = false;
      render();
      return;
    }

    // Tapping an enemy piece (not attackable) inspects it: its stats, with the ground under it.
    if (piece && !piece.obstacle && piece.side !== b.turn && piece.hp > 0) {
      S.inspect = piece;
      S.selected = null; S.moves = []; S.steal = false;
      render();
      return;
    }
    S.inspect = null;
    S.selected = null;
    S.moves = [];
    S.steal = false;
    render();
  }

  function doPlayerMove(piece, r, c, action) {
    const b = S.battle;
    S.busy = true;
    S.menu = null;
    S.inspect = null;
    const uid = piece.uid, steal = !!S.steal;
    const res = CAW.battle.tryMove(b, piece, r, c, { steal: steal, action: action || 'strike', promoteTo: 'ask' });
    if (res.ok) mpSendAct({ k: 'move', u: uid, r: r, c: c, a: action || 'strike', s: steal });
    S.selected = null;
    S.moves = [];
    S.steal = false;
    render();

    if (!res.ok) {
      toast(res.error || T('Illegal move.'));
      S.busy = false;
      render();
      return;
    }

    if (CAW.audio) { if (res.pillaged) CAW.audio.sfx('steal'); else if (!res.duel) CAW.audio.sfx('move'); }
    const next = res.promotionPending ? askPromotion : afterPlayerAction;
    if (res.duel) {
      showDuel(res.duel, next);
    } else {
      setTimeout(next, 220);
    }
  }

  /* A Pawn reached the far rank: the player chooses its new rank (chess). */
  function askPromotion() {
    const b = S.battle;
    const pawn = b && b.pendingPromotion;
    if (!pawn) { afterPlayerAction(); return; }
    S.busy = true;
    render();
    const opts = CAW.battle.PROMOTIONS.map(function (t) {
      const st = CAW.rules.stats({ type: t, level: pawn.level, items: pawn.items });
      return '<button class="promo-opt" data-act="promote" data-type="' + t + '">' +
        '<span class="pg">' + ico(t, pawn.civ, pawn.side) + '</span>' +
        '<b>' + CAW.pieceName(t, pawn.civ) + '</b>' +
        '<small>HP ' + st.maxHp + ' · ATK ' + st.atk + ' · DEF ' + st.def + ' · MOV ' + st.mov + '</small></button>';
    }).join('');
    modalEl.innerHTML = '<div class="modal-backdrop"><div class="modal promo-modal">' +
      '<h3>' + T('Promotion') + '</h3><p class="hint">' + T('Your Pawn reached the far rank. What does it become?') + '</p>' +
      '<div class="promo-grid">' + opts + '</div></div></div>';
  }

  function doGuard() {
    const b = S.battle;
    if (!b || !S.selected || S.busy || b.turn !== ctl(b)) return;
    S.busy = true;
    const uid = S.selected.uid;
    const res = CAW.battle.tryGuard(b, S.selected);
    if (res.ok) mpSendAct({ k: 'guard', u: uid });
    S.selected = null; S.moves = []; S.menu = null; S.steal = false;
    if (!res.ok) { toast(res.error); S.busy = false; render(); return; }
    render();
    setTimeout(afterPlayerAction, 320);
  }

  function doPotion(id) {
    const b = S.battle;
    if (!b || !S.selected || S.busy || b.turn !== ctl(b)) return;
    const uid = S.selected.uid;
    const res = CAW.battle.tryPotion(b, S.selected, id);
    if (!res.ok) { toast(res.error); return; }
    mpSendAct({ k: 'potion', u: uid, id: id });
    if (CAW.audio) CAW.audio.sfx('potion');
    S.selected = null; S.moves = []; S.menu = null; S.steal = false; S.busy = true;
    render();
    setTimeout(afterPlayerAction, 320);
  }

  function afterPlayerAction() {
    maybeAi();
  }

  function maybeAi() {
    const b = S.battle;
    if (!b) return;
    if (b.status !== 'active') { finishBattle(); return; }
    if (CAW.audio && b.check && b.check[b.turn] && S.checkSfx !== b.log.length) { S.checkSfx = b.log.length; CAW.audio.sfx('check'); }
    if (b.turn === 'enemy' && !S.mp) {
      S.busy = true;
      render();
      setTimeout(aiTurn, 520);
    } else {
      S.busy = false;
      render();
      if (S.mp) mpPump();
    }
  }

  /* The enemy ruler steps forward: a short, dramatic card before the battle goes on. */
  function showCommander(res, done) {
    const civ = CAW.CIVS[res.civId];
    if (CAW.audio) CAW.audio.sfx('crit');
    S.afterCommander = done;
    modal('<div class="commander-modal" style="--civ:' + civ.color + '">' +
      '<div class="cm-portrait" role="img" aria-label="' + esc(res.king) + '">' + CAW.portrait(res.civId) + '</div>' +
      '<p class="kicker">' + esc(res.title) + ' · ' + esc(civ.name) + '</p>' +
      '<h3>' + esc(res.king) + '</h3>' +
      '<p class="cm-action">' + res.icon + ' ' + esc(res.action) + '</p>' +
      '<p class="cm-quote">“' + esc(res.quote) + '”</p>' +
      '<p class="cm-effect">' + esc(res.effect) + '</p>' +
      '<button class="btn wide" data-act="commander-ok">' + T('Hold the line') + '</button>' +
    '</div>');
  }
  function commanderDone() {
    const cb = S.afterCommander;
    S.afterCommander = null;
    closeModal();
    if (cb) cb();
  }

  function aiTurn() {
    const b = S.battle;
    if (!b || b.status !== 'active' || b.turn !== 'enemy') { maybeAi(); return; }
    const res = CAW.ai.takeTurn(b);
    if (CAW.audio && res && res.ok && !res.duel) CAW.audio.sfx(res.potion ? 'potion' : 'move');
    if (CAW.audio && res && res.pillaged) CAW.audio.sfx('steal');
    // Si la IA no pudo mover (sin actos o movimiento ilegal), pasar el turno.
    if (!res || !res.ok) {
      if (b.status === 'active') CAW.battle.endTurn(b);
      S.enemyAttack = null;
      render();
      setTimeout(maybeAi, 300);
      return;
    }
    if (res.commander) {
      S.enemyAttack = null;
      render();
      showCommander(res, maybeAi);
      return;
    }
    // Marcar el ataque enemigo para dibujar la flecha indicativa
    if (res.duel && res.from != null && res.to != null) {
      S.enemyAttack = { from: res.from, to: res.to };
    } else {
      S.enemyAttack = null;
    }
    render();
    if (res.duel) {
      // Pequeña pausa para que el jugador vea la flecha antes del duelo
      setTimeout(function () {
        showDuel(res.duel, function () {
          S.enemyAttack = null;
          maybeAi();
        });
      }, 800);
    } else {
      setTimeout(maybeAi, 380);
    }
  }

  function finishBattle() {
    if (!S.battle || S.resultShown) return;
    S.resultShown = true;
    if (S.mp) { showMpResult(); return; }
    const before = S.camp ? S.camp.roster.map(function (r) {
      return { uid: r.uid, level: r.level, xp: r.xp };
    }) : [];
    const res = CAW.campaign.resolve(S.camp, S.battle);
    if (CAW.audio) CAW.audio.setMood(res.won ? 'victory' : 'defeat', audioCiv());
    if (res.won && res.campaignComplete) {
      try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
    } else {
      save();
    }
    if (res.won && res.campaignComplete) {
      showVictoryLoot(res, before, function () { showTotalVictory(res); });
    } else if (res.won) {
      showVictoryLoot(res, before, function () { showResult(res); });
    } else {
      showResult(res);
    }
  }

  /* ------------------------------------------------------------ actions */
  function openRelic(uid) {
    const camp = S.camp;
    const r = camp.roster.find(function (x) { return x.uid === uid; });
    if (!r) return;
    const base = CAW.PIECES[r.type];
    const C = CAW.campaign;
    const hasGear = C.itemsOfKind(r, 'gear').length >= CAW.LIMITS.maxGear;
    const carried = C.itemsOfKind(r, 'relic');

    const relics = camp.armory.length
      ? camp.armory.map(function (id) {
          const it = CAW.ITEMS[id];
          return '<button class="relic-opt relic" data-act="equip-relic" data-uid="' + uid + '" data-item="' + id + '">' +
            '<b>✦ ' + esc(it.name) + '</b><span>' + esc(it.desc) + '</span><i>' + T('Equip') + '</i></button>';
        }).join('')
      : '<p class="hint">' + T('Your armory is empty. Relics are never sold — they are taken from enemies who carry them. Scout a province to see what its defenders hold.') + '</p>';

    const gear = CAW.GEAR_ORDER.map(function (id) {
      const it = CAW.ITEMS[id];
      const fits = !it.only || it.only.indexOf(r.type) >= 0;
      const can = camp.gold >= it.cost && !hasGear && fits;
      return '<button class="relic-opt" data-act="buy-item" data-uid="' + uid + '" data-item="' + id + '"' + (can ? '' : ' disabled') + '>' +
        '<b>' + esc(it.name) + '</b><span>' + esc(fits ? it.desc : T('does not suit a {p}', { p: base.name })) + '</span><i>' + it.cost + 'g</i></button>';
    }).join('');

    modal('<h3>' + T('Quartermaster') + '</h3>' +
      '<p class="hint">' + CAW.pieceName(r.type, camp.civId) + ' · ' + T('Lv') + ' ' + r.level + ' — ' + T('carries') + ' ' + itemChips(r.items) + '</p>' +
      (carried.length ? '<button class="btn ghost small" data-act="unequip-relic" data-uid="' + uid + '">' + T('Stow relic in armory') + '</button>' : '') +
      '<h4 class="shop-title">' + T('Relics from your armory') + ' <small>(' + T('free — spoils of war') + ')</small></h4>' +
      '<div class="relic-grid">' + relics + '</div>' +
      '<h4 class="shop-title">' + T('Weapons and gear') + ' <small>(' + T(hasGear ? 'already carrying gear' : 'one per piece') + ')</small></h4>' +
      '<div class="relic-grid">' + gear + '</div>' +
      '<button class="btn ghost wide" data-act="close">' + T('Close') + '</button>');
  }

  function showHelp() {
    modal('<h3>' + T('How the war is fought') + '</h3>' +
      '<p>' + T('<b>It is chess — until steel meets steel.</b> Pieces keep their chess geometry (no castling, no en passant). A Pawn that reaches the far rank is promoted: you choose its new rank.') + '</p>' +
      '<p>' + T('<b>Movement points (MOV).</b> Each piece has MOV: every square costs points by terrain, so a Queen no longer crosses the board in one go. <b>Forest, hills, mountains and marsh</b> cost more (cavalry and heavy foot hate them) and some are impassable. Slow ground also protects: forest and hills give +1 DEF, mountains +2. Select a piece to see each square\'s cost and the ground\'s effect. Levels 3 and 8 add MOV; Light Boots add +1.') + '</p>' +
      '<p>' + T('<b>Check and checkmate.</b> If an enemy piece could strike your King next turn, you are in <b>check</b>: you must move the King, block the line, or strike down the attacker with a blow that can kill it. A piece may never leave your King exposed (pins). No legal answer is <b>checkmate</b> — you lose at once. The same goes for the enemy.') + '</p>' +
      '<p>' + T('<b>Choose how to fight.</b> Select a piece, then tap an enemy: a command menu offers every attack it knows, with exact hit chance and damage. Powerful moves go on cooldown. <b>Guard</b> spends your turn for +3 DEF (not while in check).') + '</p>' +
      '<p>' + T('<b>Less luck, more skill.</b> Both sides roll <b>2d6</b> (a bell curve). The attacker adds ATK + 2, the defender adds DEF (plus ground); higher wins, ties go to the defender. Double six is a critical (double damage); double one always fails. Damage is fixed — only the hit is rolled.') + '</p>' +
      '<p>' + T('<b>Wounds and statuses.</b> A hit deals DMG in wounds. A miss costs the attacker wounds. <b>Stunned</b> pieces lose a turn; <b>shaken</b> pieces fight at -2 ATK.') + '</p>' +
      '<p>' + T('<b>The world is fogged.</b> Provinces beside your realm are <i>sighted</i> — you see the land, not the foe. Pay scouts to learn who holds it, or march blind. Take a rival\'s capital to topple it; take them all to rule the world.') + '</p>' +
      '<p>' + T('<b>Gear and relics.</b> Gold buys plain weapons and gear: modest bonuses, some with a trade-off or only for certain pieces, one per piece. <b>Relics</b> are powerful and never sold: enemy leaders carry them, and you take them when you win — but a relic dies with its bearer.') + '</p>' +
      '<p>' + T('<b>Experience.</b> Felling a piece grants its worth in XP. At 4, 10 and 18 XP a piece reaches levels 2, 3 and 4.') + '</p>' +
      '<p>' + T('<b>Difficulty.</b> Chosen when a campaign begins: <i>Recruit</i>, <i>Legionary</i>, <i>Centurion</i> or <i>Imperator</i>. It sets your starting gold, the size and veterancy of enemy garrisons, the spoils of conquest, how sharply the enemy plays and how often its rulers strike.') + '</p>' +
      '<p>' + T('<b>Rulers at their capitals.</b> March on a capital and its ruler — Caesar, Cleopatra, Boudica, Alexander, Cyrus or Himiko — defends it in person, spending an enemy turn on a signature gambit once per battle (twice on Imperator). Slay or mate the ruler and the gambit dies with them.') + '</p>' +
      '<p>' + T('<b>Victory.</b> Checkmate the enemy King, slay him, or leave the enemy with no pieces.') + '</p>' +
      '<button class="btn wide" data-act="close">' + T('Understood') + '</button>');
  }

  function onClick(ev) {
    const t = ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!t) return;
    const act = t.getAttribute('data-act');
    if (act === 'sound') { CAW.audio.unlock(); CAW.audio.toggle(); updateSoundBtn(); return; }
    if (CAW.audio && act !== 'sq' && act !== 'do-action') CAW.audio.sfx('click');
    if (mpClick(act, t)) return;

    if (act === 'sq') {
      if (S.view === 'deploy') { handleDeploySquare(+t.getAttribute('data-r'), +t.getAttribute('data-c')); return; }
      handleSquare(+t.getAttribute('data-r'), +t.getAttribute('data-c'));
      return;
    }
    if (act === 'new') { S.view = 'civs'; render(); return; }
    if (act === 'pick') { S.pick = t.getAttribute('data-civ'); render(); return; }
    if (act === 'to-title') {
      S.camp = null; S.battle = null; S.victory = null; S.view = 'title'; closeModal(); render(); return;
    }
    if (act === 'march') {
      showCivLore(S.pick);
      return;
    }
    if (act === 'accept-lore') {
      S.view = 'difficulty';
      closeModal();
      render();
      return;
    }
    if (act === 'pick-diff') { S.diffPick = t.getAttribute('data-diff'); render(); return; }
    if (act === 'to-civs') { S.view = 'civs'; render(); return; }
    if (act === 'begin-campaign') {
      S.camp = CAW.campaign.create(S.pick, null, S.diffPick);
      S.view = 'map';
      save();
      render();
      return;
    }
    if (act === 'commander-ok') { commanderDone(); return; }
    if (act === 'continue') {
      const c = loadSave();
      if (!c) { toast(T('No saved campaign found.')); return; }
      S.camp = c;
      S.view = 'map';
      render();
      return;
    }
    if (act === 'help') { showHelp(); return; }
    if (act === 'lang') { showLanguages(); return; }
    if (act === 'set-lang') { CAW.i18n.set(t.getAttribute('data-lang'), true); closeModal(); render(); return; }
    if (act === 'close') { closeModal(); return; }
    if (act === 'loot-continue') {
      closeModal();
      var cb = S.lootOnClose;
      S.lootOnClose = null;
      if (cb) cb();
      return;
    }

    if (act === 'hire') {
      const r = CAW.campaign.hire(S.camp, t.getAttribute('data-type'));
      if (!r.ok) toast(r.error);
      else { save(); render(); }
      return;
    }
    if (act === 'relic') { openRelic(t.getAttribute('data-uid')); return; }
    if (act === 'buy-item') {
      const r = CAW.campaign.buyItem(S.camp, t.getAttribute('data-uid'), t.getAttribute('data-item'));
      if (!r.ok) { toast(r.error); return; }
      closeModal(); save(); render(); toast(T('Gear bought and equipped.'));
      return;
    }
    if (act === 'equip-relic') {
      const r = CAW.campaign.equipRelic(S.camp, t.getAttribute('data-uid'), t.getAttribute('data-item'));
      if (!r.ok) { toast(r.error); return; }
      closeModal(); save(); render(); toast(T(r.swapped ? 'Relics swapped.' : 'Relic equipped.'));
      return;
    }
    if (act === 'unequip-relic') {
      const r = CAW.campaign.unequipRelic(S.camp, t.getAttribute('data-uid'));
      if (!r.ok) { toast(r.error); return; }
      closeModal(); save(); render();
      return;
    }
    if (act === 'dismiss') {
      const uid = t.getAttribute('data-uid');
      const row = S.camp.roster.find(function (x) { return x.uid === uid; });
      if (row && !window.confirm(T('Dismiss this {p}?', { p: CAW.pieceName(row.type, S.camp.civId) }))) return;
      const r = CAW.campaign.dismiss(S.camp, uid);
      if (!r.ok) toast(r.error); else { save(); render(); }
      return;
    }
    if (act === 'collect-relief') {
      const r = CAW.campaign.collectRelief(S.camp);
      if (!r.ok) { toast(r.error); return; }
      S.reliefSeen = false;
      save(); render(); toast(T('+{n} gold from home.', { n: r.amount }));
      return;
    }
    if (act === 'promote') {
      const r = CAW.battle.choosePromotion(S.battle, t.getAttribute('data-type'));
      if (r.ok) { mpSendAct({ k: 'promote', t: t.getAttribute('data-type') }); closeModal(); render(); afterPlayerAction(); }
      return;
    }
    if (act === 'map-zoom') { S.mapFull = !S.mapFull; render(); return; }
    if (act === 'prov') { S.selProv = t.getAttribute('data-id'); render(); return; }
    if (act === 'scout') {
      const r = CAW.campaign.scout(S.camp, t.getAttribute('data-id'));
      if (!r.ok) { toast(r.error); return; }
      save(); render(); toast(T('Scouts return with word of the enemy.'));
      return;
    }
    if (act === 'fight') { startDeploy(t.getAttribute('data-id')); return; }
    if (act === 'do-action') {
      if (!S.menu || !S.selected) return;
      doPlayerMove(S.selected, S.menu.r, S.menu.c, t.getAttribute('data-action'));
      return;
    }
    if (act === 'cancel-menu') { S.menu = null; render(); return; }
    if (act === 'guard') { doGuard(); return; }
    if (act === 'potion') { doPotion(t.getAttribute('data-id')); return; }
    if (act === 'buy-potion') {
      const r = CAW.campaign.buyPotion(S.camp, t.getAttribute('data-id'));
      if (!r.ok) toast(r.error); else save();
      render(); return;
    }
    if (act === 'codex') { showCodex(); return; }
    if (act === 'codex-open') {
      const id = t.getAttribute('data-id');
      modal('<div class="brief-modal">' + histBlock(id, true) + '<div class="twist-card"><b>' + esc(CAW.HISTORY[id].twist.name) + '</b><p>' + esc(CAW.HISTORY[id].twist.desc) + '</p></div>' +
        '<button class="btn wide" data-act="codex">' + T('Back to the Chronicle') + '</button></div>');
      return;
    }
    if (act === 'deploy-auto') { autoDeploy(); render(); return; }
    if (act === 'engage') { confirmDeploy(); return; }

    if (act === 'steal') { S.steal = !S.steal; render(); return; }
    if (act === 'special') {
      const b = S.battle;
      if (!b) return;
      if (b.turn !== ctl(b) || S.busy) return;
      const r = CAW.battle.useSpecial(b, ctl(b));
      if (!r.ok) { toast(r.error); return; }
      mpSendAct({ k: 'special' });
      toast(r.text);
      render();
      if (b.status !== 'active') { finishBattle(); return; }
      S.busy = true;
      render();
      setTimeout(maybeAi, 600);
      return;
    }
    if (act === 'to-map') {
      S.battle = null;
      S.deploy = null;
      S.menu = null;
      S.selProv = null;
      S.resultShown = false;
      S.view = 'map';
      closeModal();
      render();
      return;
    }
    if (act === 'deploy-piece') { selectDeployPiece(t.getAttribute('data-uid')); return; }
  }

  /* ------------------------------------------------------------ multiplayer (online skirmish) */
  /* Two players, two devices. The host opens a room and shares its code; the rival joins with
   * it. The host picks the battlefield and the gold budget, each player picks a civilization,
   * raises an army and deploys on their own phone, and then the battle is played in lockstep:
   * the engine is deterministic for a given seed, so each device only sends what its player
   * did and both apply the same moves (with a state checksum to catch any divergence).
   * The host holds the south ('player') and moves first; the guest the north ('enemy'). */
  function mpFresh(role) {
    const host = role === 'h';
    return {
      role: role, me: host ? 0 : 1, room: null, code: null, conn: 'connecting', peer: false, joined: false,
      stage: 'lobby',                 // lobby | army | deploy | wait | battle
      setup: { civ: ['rome', 'celts'], budget: CAW.skirmish.DEFAULT_BUDGET, field: 'grass' },
      p: [null, null], deploys: [], seed: 0, field: 'grass', terrainMap: null,
      inbox: [], applying: false, desync: false, left: false, rematch: false
    };
  }
  function mpInit() { closeModal(); mpClose(); S.mp = null; S.view = 'mp-lobby'; S.mpCode = S.mpCode || ''; }

  function mpClose() {
    if (S.mp && S.mp.room) { if (!S.mp.left) S.mp.room.send({ t: 'bye' }); S.mp.room.close(); S.mp.room = null; }
  }
  function mpSend(m) { if (S.mp && S.mp.room) S.mp.room.send(m); }

  function mpHost() {
    const mp = S.mp = mpFresh('h');
    mp.room = CAW.net.host(mpEvent);
    S.view = 'mp-setup';
    render();
  }
  function mpJoin(code) {
    code = CAW.net.cleanCode(code);
    if (!CAW.net.validCode(code)) { toast(T('Type the {n}-character code your rival sees.', { n: CAW.net.CODE_LEN })); return; }
    S.mpCode = code;
    const mp = S.mp = mpFresh('g');
    mp.code = code;
    mp.room = CAW.net.join(code, mpEvent);
    mp.room.send({ t: 'join', v: 1 });
    S.view = 'mp-setup';
    render();
  }

  /* Everything the network says arrives here. */
  function mpEvent(e) {
    const mp = S.mp;
    if (!mp) return;
    if (e.type === 'status') { mp.conn = e.status; if (e.status === 'failed') toast(T('Could not reach the game server. Check your connection.')); mpRefresh(); return; }
    if (e.type === 'code') { mp.code = e.code; mpRefresh(); return; }
    if (e.type === 'peer') { mp.peer = e.present; mpRefresh(); return; }
    if (e.type === 'msg') { mp.inbox.push(e.msg); mpPump(); }
  }
  /* Re-draw only where it is safe: never over an open dialog or mid-animation. */
  function mpRefresh() {
    netBadge();
    if (!S.mp) return;
    if (S.view === 'mp-setup' || S.view === 'mp-wait') { if (!modalEl.innerHTML.trim()) render(); }
  }

  /* Messages are handled one at a time; a rival's move waits until our own animation is over. */
  function mpPump() {
    const mp = S.mp;
    if (!mp || mp.applying) return;
    while (S.mp === mp && mp.inbox.length && !mp.applying) {
      const m = mp.inbox[0];
      if (m.t === 'act' && (S.busy || !S.battle || S.view !== 'battle')) return;
      mp.inbox.shift();
      mpHandle(m);
    }
  }

  function mpHandle(m) {
    const mp = S.mp, host = mp.role === 'h';
    if (m.t === 'bye') { mp.left = true; mpRivalLeft(); return; }
    if (host && m.t === 'join') {
      mp.joined = true;
      if (mp.setup.civ[1] === mp.setup.civ[0]) mp.setup.civ[1] = CAW.CIV_ORDER.find(function (id) { return id !== mp.setup.civ[0]; });
      mpSendSetup();
      toast(T('Your rival has joined.'));
      mpRefresh();
      return;
    }
    if (host && m.t === 'civ') {
      if (mp.stage === 'lobby' && CAW.CIVS[m.civ] && m.civ !== mp.setup.civ[0]) mp.setup.civ[1] = m.civ;
      mpSendSetup();                                    // the host's word is final
      mpRefresh();
      return;
    }
    if (!host && m.t === 'setup') {
      mp.joined = true;
      mp.setup = { civ: m.civ.slice(), budget: m.budget, field: m.field };
      mpRefresh();
      return;
    }
    if (m.t === 'start') {                              // (guest) the host raised the armies
      mp.setup = { civ: m.civ.slice(), budget: m.budget, field: m.field };
      mpBegin(m.seed);
      return;
    }
    if (m.t === 'army') { mp.p[1 - mp.me] = { civId: m.civ, roster: m.roster, gold: 0, budget: mp.setup.budget }; mpMaybeBattle(); return; }
    if (m.t === 'deploy') { mp.deploys[1 - mp.me] = m.list; mpMaybeBattle(); return; }
    if (m.t === 'act') { mpApplyRemote(m); return; }
    if (m.t === 'rematch') { mpRematch(m.seed); return; }
    if (m.t === 'lobby') { mpToLobby(); return; }
  }

  function mpSendSetup() {
    const st = S.mp.setup;
    mpSend({ t: 'setup', civ: st.civ.slice(), budget: st.budget, field: st.field });
  }

  /* Both devices: the same seed gives the same ground and the same dice. */
  function mpBegin(seed) {
    const mp = S.mp, K = CAW.skirmish, st = mp.setup;
    mp.room.lock();
    mp.seed = seed; mp.field = st.field; mp.terrainMap = K.terrainMap(st.field, seed);
    mp.p = [null, null]; mp.deploys = [];
    mp.p[mp.me] = K.army(st.civ[mp.me], st.budget);
    mp.stage = 'army';
    closeModal();
    S.view = 'mp-army';
    render();
  }

  function mpToLobby() {
    const mp = S.mp;
    mp.stage = 'lobby'; mp.p = [null, null]; mp.deploys = []; mp.inbox = []; mp.rematch = false;
    S.battle = null; S.deploy = null; S.resultShown = false;
    closeModal();
    S.view = 'mp-setup';
    render();
  }

  function mpMaybeBattle() {
    const mp = S.mp;
    if (mp.p[0] && mp.p[1] && mp.deploys[0] && mp.deploys[1] && mp.stage === 'wait') mpStartBattle();
    else mpRefresh();
  }

  function viewMpLobby() {
    return '<div class="page-head">' +
      '<p class="kicker">' + T('Skirmish') + '</p>' +
      '<h2>' + T('Online battle') + '</h2>' +
      '<p class="sub">' + T('Play against a friend who also has the game, each on their own phone. One of you creates the game and shares its code; the other joins with that code.') + '</p>' +
    '</div>' +
    '<div class="mp-lobby">' +
      '<section class="mp-col">' +
        '<h3>' + T('Create a game') + '</h3>' +
        '<p class="mp-ability">' + T('You choose the battlefield and the gold, and you move first.') + '</p>' +
        '<button class="btn wide" data-act="mp-host">' + T('Create a game') + '</button>' +
      '</section>' +
      '<section class="mp-col">' +
        '<h3>' + T('Join a game') + '</h3>' +
        '<p class="mp-ability">' + T('Type the code your rival sees on their screen.') + '</p>' +
        '<input id="mp-code" class="mp-code-input" maxlength="' + CAW.net.CODE_LEN + '" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC23" value="' + esc(S.mpCode || '') + '">' +
        '<button class="btn wide" data-act="mp-join">' + T('Join') + '</button>' +
      '</section>' +
    '</div>' +
    '<div class="btn-row center"><button class="btn ghost" data-act="mp-quit">' + T('Back') + '</button></div>';
  }

  function connLine() {
    const mp = S.mp;
    if (mp.conn === 'failed') return '<span class="net-dot off"></span>' + T('Could not reach the game server. Check your connection.');
    if (mp.conn !== 'online') return '<span class="net-dot wait"></span>' + T('Connecting…');
    if (!mp.joined) return '<span class="net-dot wait"></span>' + T(mp.role === 'h' ? 'Waiting for your rival to join…' : 'Looking for the game…');
    if (!mp.peer) return '<span class="net-dot off"></span>' + T('Your rival is offline — waiting…');
    return '<span class="net-dot on"></span>' + T('Your rival is connected.');
  }

  function viewMpSetup() {
    const mp = S.mp, st = mp.setup, host = mp.role === 'h';
    const col = function (i) {
      const mine = i === mp.me;
      const civs = CAW.CIV_ORDER.map(function (id) {
        const taken = st.civ[1 - i] === id, on = st.civ[i] === id;
        const can = (mine && (host || mp.joined) && !taken);
        return '<button class="mp-civ' + (on ? ' on' : '') + '" data-act="mp-civ" data-civ="' + id + '"' + (can ? '' : ' disabled') +
          ' style="--civ:' + CAW.CIVS[id].color + '"><span class="mp-civ-ico">' + ico('king', id, i ? 'enemy' : 'player') + '</span><b>' + esc(CAW.CIVS[id].name) + '</b></button>';
      }).join('');
      const c = CAW.CIVS[st.civ[i]];
      const show = mine || mp.joined;
      return '<div class="mp-col' + (mine ? ' mine' : '') + '">' +
        '<h3>' + T(mine ? 'You' : 'Your rival') + ' <small>' + T(i ? 'north' : 'south') + '</small></h3>' +
        (show ? '<div class="mp-civs">' + civs + '</div>' + '<p class="mp-ability"><b>' + esc(c.ability) + '</b> — ' + esc(c.abilityDesc) + '</p>'
              : '<p class="mp-ability">' + T('Waiting for your rival to join…') + '</p>') +
      '</div>';
    };
    const budgets = CAW.skirmish.BUDGETS.map(function (v) {
      return '<button class="mp-chip' + (st.budget === v ? ' on' : '') + '" data-act="mp-budget" data-v="' + v + '"' + (host ? '' : ' disabled') + '>' + v + 'g</button>';
    }).join('');
    const fields = CAW.skirmish.FIELDS.map(function (f) {
      return '<button class="mp-chip' + (st.field === f ? ' on' : '') + '" data-act="mp-field" data-v="' + f + '"' + (host ? '' : ' disabled') + '>' + terrainName(f) + '</button>';
    }).join('');
    const code = mp.code
      ? '<div class="mp-code"><span>' + T('Game code') + '</span><b>' + esc(mp.code) + '</b>' +
          (host ? '<button class="btn small" data-act="mp-share">' + T('Share') + '</button>' : '') + '</div>'
      : '<div class="mp-code"><span>' + T('Game code') + '</span><b>· · ·</b></div>';
    const ready = host && mp.joined && mp.peer && st.civ[0] !== st.civ[1];
    return '<div class="page-head">' +
      '<p class="kicker">' + T('Skirmish') + '</p>' +
      '<h2>' + T('Online battle') + '</h2>' +
      code +
      '<p class="sub mp-conn">' + connLine() + '</p>' +
    '</div>' +
    '<div class="mp-setup">' + col(mp.me) + '<div class="mp-vs">' + T('versus') + '</div>' + col(1 - mp.me) + '</div>' +
    '<div class="mp-field"><h4>' + T('Gold budget') + (host ? '' : ' <small>(' + T('the host decides') + ')</small>') + '</h4><div class="mp-chips">' + budgets + '</div>' +
      '<h4>' + T('Battlefield') + '</h4><div class="mp-chips">' + fields + '</div></div>' +
    '<div class="btn-row center">' +
      (host
        ? '<button class="btn" data-act="mp-start"' + (ready ? '' : ' disabled') + '>' + T('Raise the armies') + '</button>'
        : '<button class="btn" disabled>' + T('Waiting for the host to begin…') + '</button>') +
      '<button class="btn ghost" data-act="mp-leave">' + T('Leave') + '</button>' +
    '</div>';
  }

  function mpStats(e) {
    const st = CAW.rules.stats(e);
    return 'HP ' + st.maxHp + ' · ATK ' + st.atk + ' · DEF ' + st.def + ' · DMG ' + st.dmg + ' · MOV ' + st.mov;
  }

  function viewMpArmy() {
    const i = S.mp.me, army = S.mp.p[i], civ = CAW.CIVS[army.civId], side = i ? 'enemy' : 'player';
    const K = CAW.skirmish;
    const rows = army.roster.map(function (e) {
      const lc = K.levelCost(e);
      return '<div class="roster-row mp-row">' +
        '<span class="roster-glyph">' + ico(e.type, army.civId, side) + '</span>' +
        '<div class="roster-meta"><div><b>' + esc(CAW.pieceName(e.type, army.civId)) + '</b><span class="lv-chip">' + T('Lv') + ' ' + e.level + '</span></div>' +
          '<div class="roster-stats">' + mpStats(e) + '</div>' +
          '<div class="roster-items">' + (e.items.length ? itemChips(e.items) : '<span class="hint">' + T('no gear') + '</span>') + '</div></div>' +
        '<div class="roster-actions mp-acts">' +
          (lc == null ? '<span class="chip">MAX</span>'
            : '<button class="mp-lvl" data-act="mp-lvl" data-uid="' + e.uid + '"' + (army.gold < lc ? ' disabled' : '') + ' title="' + T('Raise a level') + '">▲ ' + T('Lv') + ' ' + (e.level + 1) + ' · ' + lc + 'g</button>') +
          '<button class="mini" data-act="mp-gear" data-uid="' + e.uid + '" title="' + T('Weapons and gear') + '">✦</button>' +
          (e.type !== 'king' ? '<button class="mini danger" data-act="mp-remove" data-uid="' + e.uid + '" title="' + T('Dismiss') + '">×</button>' : '') +
        '</div>' +
      '</div>';
    }).join('');
    const shop = CAW.PIECE_ORDER.filter(function (t) { return t !== 'king'; }).map(function (t) {
      const base = CAW.PIECES[t];
      return '<button class="shop-item" data-act="mp-hire" data-type="' + t + '"' + (army.gold < base.cost ? ' disabled' : '') + '>' +
        '<span class="glyph">' + ico(t, army.civId, side) + '</span>' +
        '<span class="shop-meta"><b>' + esc(CAW.pieceName(t, army.civId)) + '</b><small>' + base.cost + 'g · ' + base.hp + ' HP</small></span><span class="plus">+</span></button>';
    }).join('');
    return '<div class="page-head">' +
      '<p class="kicker">' + esc(mpName(i)) + '</p>' +
      '<h2>' + T('Raise your army') + '</h2>' +
      '<p class="sub">' + T('In a skirmish, gold also buys experience: raise any piece a level, up to level {n}.', { n: CAW.rules.MAX_LEVEL }) + '</p>' +
    '</div>' +
    '<div class="mp-army">' +
      '<section class="panel">' +
        '<div class="panel-head"><h3>' + T('Your host') + '</h3><span class="gold-pill">' + T('{n} of {max} gold left', { n: army.gold, max: army.budget }) + '</span></div>' +
        '<p class="hint">' + T('{n}/{max} pieces', { n: army.roster.length, max: CAW.LIMITS.maxPieces }) + '</p>' +
        '<div class="roster">' + rows + '</div>' +
      '</section>' +
      '<section class="panel">' +
        '<div class="panel-head"><h3>' + T('Recruit') + '</h3></div><div class="shop-grid">' + shop + '</div>' +
        '<p class="mp-ability"><b>' + esc(civ.ability) + '</b> — ' + esc(civ.abilityDesc) + '</p>' +
      '</section>' +
    '</div>' +
    '<div class="btn-row center">' +
      '<button class="btn" data-act="mp-ready">' + T('Army ready') + '</button>' +
      '<button class="btn ghost" data-act="mp-leave">' + T('Leave') + '</button>' +
    '</div>';
  }

  function mpGear(uid) {
    const army = S.mp.p[S.mp.me], e = army.roster.find(function (x) { return x.uid === uid; });
    if (!e) return;
    const has = CAW.campaign.itemsOfKind(e, 'gear').length >= CAW.LIMITS.maxGear;
    const gear = CAW.GEAR_ORDER.map(function (id) {
      const it = CAW.ITEMS[id], fits = !it.only || it.only.indexOf(e.type) >= 0;
      const can = army.gold >= it.cost && !has && fits;
      return '<button class="relic-opt" data-act="mp-buy-item" data-uid="' + uid + '" data-item="' + id + '"' + (can ? '' : ' disabled') + '>' +
        '<b>' + esc(it.name) + '</b><span>' + esc(fits ? it.desc : T('does not suit a {p}', { p: CAW.PIECES[e.type].name })) + '</span><i>' + it.cost + 'g</i></button>';
    }).join('');
    modal('<h3>' + T('Quartermaster') + '</h3>' +
      '<p class="hint">' + esc(CAW.pieceName(e.type, army.civId)) + ' · ' + T('Lv') + ' ' + e.level + ' — ' + T('carries') + ' ' + itemChips(e.items) + ' · ' + T('{n} of {max} gold left', { n: army.gold, max: army.budget }) + '</p>' +
      '<h4 class="shop-title">' + T('Weapons and gear') + ' <small>(' + T(has ? 'already carrying gear' : 'one per piece') + ')</small></h4>' +
      '<div class="relic-grid">' + gear + '</div>' +
      '<button class="btn ghost wide" data-act="close">' + T('Close') + '</button>');
  }

  function viewMpWait() {
    const mp = S.mp, civ = mp.setup.civ[1 - mp.me];
    return '<div class="title-screen mp-pass">' +
      '<div class="mp-pass-ico">' + ico('king', civ, mp.me ? 'player' : 'enemy') + '</div>' +
      '<p class="kicker">' + esc(mpName(1 - mp.me)) + '</p>' +
      '<h2>' + T('Your host stands ready') + '</h2>' +
      '<p class="lede">' + T('Waiting for your rival to finish their army and deployment…') + '</p>' +
      '<p class="sub mp-conn">' + connLine() + '</p>' +
      '<div class="btn-row center"><button class="btn ghost" data-act="mp-leave">' + T('Leave') + '</button></div>' +
    '</div>';
  }

  function rot(m) { return m.slice().reverse().map(function (row) { return row.slice().reverse(); }); }

  function mpDeploy() {
    const mp = S.mp, i = mp.me, army = mp.p[i], foeCiv = mp.setup.civ[1 - i];
    mp.stage = 'deploy';
    S.deploy = {
      mp: true, player: i, civ: army.civId, side: i ? 'enemy' : 'player',
      provId: null, provName: CAW.CIVS[foeCiv].name, enemyCiv: foeCiv,
      rows: 8, cols: 8, obstacles: [], terrain: mp.field,
      terrainMap: i ? rot(mp.terrainMap) : mp.terrainMap,     // each player sees the field from their own side
      pieces: army.roster.map(function (r) { return { uid: r.uid, type: r.type }; }),
      placements: {}, selected: null
    };
    S.view = 'deploy';
    render();
  }

  function mpConfirmDeploy(d) {
    const mp = S.mp;
    const list = Object.keys(d.placements).map(function (uid) {
      const pos = d.placements[uid];
      return d.player ? { uid: uid, r: d.rows - 1 - pos.r, c: d.cols - 1 - pos.c } : { uid: uid, r: pos.r, c: pos.c };
    });
    mp.deploys[mp.me] = list;
    mpSend({ t: 'deploy', list: list });
    S.deploy = null;
    mp.stage = 'wait';
    S.view = 'mp-wait';
    mpMaybeBattle();
    if (S.view === 'mp-wait') render();
  }

  function mpStartBattle() {
    const mp = S.mp;
    mp.stage = 'battle'; mp.desync = false;
    S.battle = CAW.skirmish.battle({ p: mp.p, deploys: mp.deploys, field: mp.field, terrainMap: mp.terrainMap, seed: mp.seed });
    S.view = 'battle';
    S.selected = null; S.moves = []; S.menu = null; S.steal = false; S.busy = false; S.resultShown = false; S.inspect = null; S.enemyAttack = null;
    closeModal();
    render();
    toast(T(mp.me === 0 ? 'The battle begins: you move first.' : 'The battle begins: your rival moves first.'));
    mpPump();
  }

  /* A fingerprint of the battle, to make sure both devices see the same thing. */
  function mpHash(b) {
    let s = b.turn + b.status + b.turnCount;
    b.pieces.forEach(function (p) { s += '|' + p.uid + p.type + p.r + ',' + p.c + ':' + p.hp + '.' + p.stunned + p.weak + (p.guard ? 'g' : ''); });
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return h;
  }
  function mpSendAct(a) {
    if (!S.mp || !S.battle) return;
    a.t = 'act'; a.h = mpHash(S.battle);
    mpSend(a);
  }
  function mpCheckHash(m) {
    if (m.h != null && m.h !== mpHash(S.battle) && !S.mp.desync) {
      S.mp.desync = true;
      toast(T('The two boards no longer match. Start a rematch to resynchronise.'));
    }
  }

  /* The rival's move, played out here just like the computer's turn in the campaign. */
  function mpApplyRemote(m) {
    const b = S.battle, mp = S.mp;
    if (!b || b.status !== 'active') return;
    const foe = ctl(b) === 'player' ? 'enemy' : 'player';
    const piece = m.u ? b.pieces.find(function (p) { return p.uid === m.u && p.hp > 0; }) : null;
    let res;
    if (m.k === 'move') res = CAW.battle.tryMove(b, piece, m.r, m.c, { steal: !!m.s, action: m.a || 'strike', promoteTo: 'ask' });
    else if (m.k === 'promote') res = CAW.battle.choosePromotion(b, m.t);
    else if (m.k === 'guard') res = CAW.battle.tryGuard(b, piece);
    else if (m.k === 'potion') res = CAW.battle.tryPotion(b, piece, m.id);
    else if (m.k === 'special') { res = CAW.battle.useSpecial(b, foe); if (res && res.ok && res.text) toast(res.text); }
    if (!res || !res.ok) { mp.desync = true; toast(T('The two boards no longer match. Start a rematch to resynchronise.')); return; }
    mpCheckHash(m);
    if (CAW.audio) {
      if (m.k === 'potion') CAW.audio.sfx('potion');
      else if (res.pillaged) CAW.audio.sfx('steal');
      else if (m.k === 'move' && !res.duel) CAW.audio.sfx('move');
    }
    S.selected = null; S.moves = []; S.menu = null;
    mp.applying = true; S.busy = true;
    const done = function () { S.enemyAttack = null; mp.applying = false; maybeAi(); };
    if (res.duel && res.from && res.to) {
      S.enemyAttack = { from: res.from, to: res.to };
      render();
      setTimeout(function () { showDuel(res.duel, done); }, 700);
    } else {
      S.enemyAttack = null;
      render();
      setTimeout(done, 350);
    }
  }

  function mpRivalLeft() {
    if (!S.mp) return;
    const inBattle = S.view === 'battle' && S.battle && S.battle.status === 'active';
    modal('<div class="mp-result">' +
      '<p class="kicker">' + T('Skirmish') + '</p>' +
      '<h2>' + T('Your rival has left the game.') + '</h2>' +
      (inBattle ? '<p class="lede">' + T('The field is yours.') + '</p>' : '') +
      '<div class="btn-row center"><button class="btn" data-act="mp-quit">' + T('Main menu') + '</button></div></div>');
  }

  function mpRematch(seed) {
    const mp = S.mp;
    closeModal();
    S.battle = null; mp.deploys = []; mp.seed = seed; mp.inbox = mp.inbox.filter(function (x) { return x.t !== 'act'; });
    mp.terrainMap = CAW.skirmish.terrainMap(mp.field, seed);
    S.resultShown = false;
    mpDeploy();
  }

  function showMpResult() {
    const b = S.battle, mp = S.mp, host = mp.role === 'h';
    const w = b.status === 'won' ? 0 : (b.status === 'lost' ? 1 : -1);
    if (CAW.audio) CAW.audio.setMood(w === mp.me ? 'victory' : 'defeat', mp.setup.civ[mp.me]);
    const why = { checkmate: T('Checkmate!'), king: T('{king} has fallen', { king: CAW.pieceName('king', w ? b.playerCiv : b.enemyCiv) }), annihilation: T('Not a piece of the rival host is left standing.'), turns: T('Neither host can break the other. The war grinds on.') }[b.endReason] || '';
    modal('<div class="mp-result">' +
      (w >= 0 ? '<div class="mp-pass-ico">' + ico('king', mp.p[w].civId, w ? 'enemy' : 'player') + '</div>' : '') +
      '<p class="kicker">' + T('Skirmish') + ' · ' + T('Turn {n}', { n: b.turnCount }) + '</p>' +
      '<h2>' + (w < 0 ? T('Deadlock') : T(w === mp.me ? 'Victory!' : 'Defeat')) + '</h2>' +
      '<p class="lede">' + esc(why) + '</p>' +
      '<div class="btn-row center">' +
        (host
          ? '<button class="btn" data-act="mp-rematch">' + T('Rematch') + '</button>' +
            '<button class="btn ghost" data-act="mp-new">' + T('New skirmish') + '</button>'
          : '<p class="hint">' + T('The host can offer a rematch.') + '</p>') +
        '<button class="btn ghost" data-act="mp-quit">' + T('Main menu') + '</button>' +
      '</div></div>');
  }

  function mpShare() {
    const code = S.mp && S.mp.code;
    if (!code) return;
    const text = T('Join my battle in A Tale of the Ancient World: Multiplayer → Join a game → code {code}', { code: code });
    try {
      const share = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
      if (share) { share.share({ text: text }).catch(function () {}); return; }
    } catch (e) { /* ignore */ }
    if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast(T('Code copied.')); }, function () {});
  }

  /* Returns true when the click was a multiplayer action. */
  function mpClick(act, t) {
    if (act.indexOf('mp-') !== 0 && act !== 'mp') return false;
    const K = CAW.skirmish, mp = S.mp;
    const army = mp && mp.p ? mp.p[mp.me] : null;
    const uid = t.getAttribute('data-uid');
    const after = function (r, sfx) { if (!r.ok) toast(r.error); else if (CAW.audio && sfx) CAW.audio.sfx(sfx); render(); };
    if (act === 'mp') { mpInit(); render(); return true; }
    if (act === 'mp-quit') { mpClose(); S.mp = null; S.battle = null; S.deploy = null; closeModal(); S.view = 'title'; render(); netBadge(); return true; }
    if (act === 'mp-leave') {
      if (!window.confirm(T('Leave this online game?'))) return true;
      mpClose(); S.mp = null; S.battle = null; S.deploy = null; closeModal(); S.view = 'mp-lobby'; render(); netBadge(); return true;
    }
    if (act === 'mp-host') { mpHost(); return true; }
    if (act === 'mp-join') { const el = document.getElementById('mp-code'); mpJoin(el ? el.value : ''); return true; }
    if (act === 'mp-share') { mpShare(); return true; }
    if (!mp) return true;
    const host = mp.role === 'h';
    if (act === 'mp-civ') {
      const civ = t.getAttribute('data-civ');
      if (mp.stage !== 'lobby' || civ === mp.setup.civ[1 - mp.me]) return true;
      mp.setup.civ[mp.me] = civ;
      if (host) mpSendSetup(); else mpSend({ t: 'civ', civ: civ });
      render(); return true;
    }
    if (act === 'mp-budget') { if (host) { mp.setup.budget = +t.getAttribute('data-v'); mpSendSetup(); render(); } return true; }
    if (act === 'mp-field') { if (host) { mp.setup.field = t.getAttribute('data-v'); mpSendSetup(); render(); } return true; }
    if (act === 'mp-start') {
      if (!host || !mp.joined || mp.setup.civ[0] === mp.setup.civ[1]) return true;
      const seed = (Date.now() % 1000000) + 1, st = mp.setup;
      mpSend({ t: 'start', seed: seed, civ: st.civ.slice(), budget: st.budget, field: st.field });
      mpBegin(seed);
      return true;
    }
    if (act === 'mp-hire') { after(K.hire(army, t.getAttribute('data-type')), 'coin'); return true; }
    if (act === 'mp-lvl') { after(K.levelUp(army, uid), 'levelup'); return true; }
    if (act === 'mp-remove') { after(K.remove(army, uid)); return true; }
    if (act === 'mp-gear') { mpGear(uid); return true; }
    if (act === 'mp-buy-item') { const r = K.buyItem(army, uid, t.getAttribute('data-item')); if (!r.ok) { toast(r.error); return true; } if (CAW.audio) CAW.audio.sfx('coin'); closeModal(); render(); return true; }
    if (act === 'mp-ready') {
      mpSend({ t: 'army', civ: army.civId, roster: army.roster.map(K.spec) });
      mpDeploy();
      return true;
    }
    if (act === 'mp-rematch') { if (host) { const seed = mp.seed + 1; mpSend({ t: 'rematch', seed: seed }); mpRematch(seed); } return true; }
    if (act === 'mp-new') { if (host) { mpSend({ t: 'lobby' }); mpToLobby(); mpSendSetup(); } return true; }
    return false;
  }

  /* A small, always-visible light: is the rival still there? */
  function netBadge() {
    let el = document.getElementById('net-badge');
    const mp = S.mp, show = mp && mp.stage !== 'lobby' && (S.view === 'battle' || S.view === 'deploy' || S.view === 'mp-army');
    if (!show) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'net-badge'; document.body.appendChild(el); }
    const up = mp.conn === 'online', ok = up && mp.peer;
    el.className = ok ? 'on' : 'off';
    el.innerHTML = '<span class="net-dot ' + (ok ? 'on' : (up ? 'off' : 'wait')) + '"></span>' +
      esc(T(ok ? 'Rival online' : (up ? 'Rival offline' : 'Reconnecting…')));
  }

  /* ------------------------------------------------------------ render */
  function audioCiv() { return (S.battle && S.view === 'battle' ? S.battle.playerCiv : (S.camp && S.camp.civId) || (S.victory && S.victory.civId)) || S.pick || 'rome'; }
  function updateSoundBtn() {
    let el = document.getElementById('snd-btn');
    if (!el) { el = document.createElement('button'); el.id = 'snd-btn'; el.setAttribute('data-act', 'sound'); document.body.appendChild(el); }
    el.textContent = CAW.audio && CAW.audio.muted ? '🔇' : '🔊';
    el.title = CAW.audio && CAW.audio.muted ? 'Music off' : 'Music on';
  }
  function render() {
    document.documentElement.style.setProperty('--chosen-label', JSON.stringify(T('Chosen').toUpperCase()));
    document.documentElement.lang = CAW.i18n.lang;
    if (CAW.audio) {
      if (S.moodView !== S.view) { S.moodView = S.view; CAW.audio.setMood(S.view === 'battle' ? 'battle' : (S.view === 'victory' ? 'victory' : 'camp'), audioCiv()); }
      updateSoundBtn();
    }
    updateTopbar();
    if (S.view === 'title') screenEl.innerHTML = viewTitle();
    else if (S.view === 'civs') screenEl.innerHTML = viewCivs();
    else if (S.view === 'difficulty') screenEl.innerHTML = viewDifficulty();
    else if (S.view === 'map') screenEl.innerHTML = viewMap();
    else if (S.view === 'deploy') screenEl.innerHTML = viewDeploy();
    else if (S.view === 'battle') screenEl.innerHTML = viewBattle();
    else if (S.view === 'victory') screenEl.innerHTML = viewVictory();
    else if (S.view === 'mp-setup') screenEl.innerHTML = viewMpSetup();
    else if (S.view === 'mp-army') screenEl.innerHTML = viewMpArmy();
    else if (S.view === 'mp-lobby') screenEl.innerHTML = viewMpLobby();
    else if (S.view === 'mp-wait') screenEl.innerHTML = viewMpWait();
    netBadge();
  }

  document.addEventListener('click', onClick);
  if (CAW.audio) {
    CAW.audio.load();
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
      document.addEventListener(ev, function () { CAW.audio.unlock(); }, { once: true, capture: true });
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden) CAW.audio.pause(); else CAW.audio.resume(); });
    window.addEventListener('pagehide', function () { CAW.audio.pause(); });
  }
  setInterval(tickRelief, 1000);

  /* Android (Capacitor): the hardware Back button works like a game's Back button — it closes
   * what is open, steps back one screen, and only quits after a deliberate double press. */
  let backArmedAt = 0;
  function onAndroidBack() {
    if (document.querySelector('.promo-modal')) return;                    // a promotion must be chosen
    if (document.querySelector('.commander-modal')) { commanderDone(); return; }   // the enemy turn must go on
    if (modalEl.innerHTML.trim()) { closeModal(); return; }
    if (S.menu) { S.menu = null; render(); return; }
    if (S.selected) { S.selected = null; S.moves = []; S.steal = false; render(); return; }
    if (S.inspect) { S.inspect = null; render(); return; }
    if (S.view === 'civs') { S.view = 'title'; render(); return; }
    if (S.view === 'difficulty') { S.view = 'civs'; render(); return; }
    if (S.view === 'deploy' && !S.mp) { S.deploy = null; S.view = 'map'; render(); return; }
    if (S.view === 'mp-lobby') { S.view = 'title'; render(); return; }
    if (S.mp && (S.view === 'deploy' || S.view === 'mp-setup' || S.view === 'mp-army' || S.view === 'mp-wait')) {
      mpClick('mp-leave', document.body); return;
    }
    if (S.view === 'victory') { S.camp = null; S.victory = null; S.view = 'title'; render(); return; }
    const now = Date.now();
    if (now - backArmedAt < 2000) {
      try { window.Capacitor.Plugins.App.exitApp(); } catch (e) { /* ignore */ }
      return;
    }
    backArmedAt = now;
    toast(T(S.view === 'battle' ? 'Press Back again to quit — this battle will be lost.' : 'Press Back again to quit.'));
  }
  try {
    const cap = window.Capacitor;
    if (cap && cap.Plugins && cap.Plugins.App) cap.Plugins.App.addListener('backButton', onAndroidBack);
  } catch (e) { /* not running inside the Android shell */ }
  let resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { if (S.view === 'map') render(); }, 150);
  });

  CAW.i18n.set(CAW.i18n.detect());

  // Debug handle: handy from the console and for preview/screenshot pages.
  window.CAW_UI = { state: S, showDuel: showDuel, showCommander: showCommander, openRelic: openRelic, showLanguages: showLanguages, render: render, finishBattle: finishBattle };

  render();
})();
