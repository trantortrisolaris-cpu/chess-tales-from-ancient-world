/* Battle state: deployment, moves, duels, wounds, XP and victory. */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  let UID = 1;
  const COLS = [4, 3, 5, 2, 6, 1, 7, 0]; // centre-out, so kings end up central

  function nextUid() { return 'p' + (UID++); }

  function makePiece(spec) {
    const base = CAW.PIECES[spec.type];
    if (!base) throw new Error('Unknown piece type: ' + spec.type);
    const p = {
      uid: spec.uid || nextUid(),
      type: spec.type,
      side: spec.side,
      civ: spec.civ,
      level: Math.min(spec.level || 1, CAW.rules.MAX_LEVEL),
      xp: spec.xp || 0,
      items: (spec.items || []).slice(0, CAW.LIMITS.maxItemsPerPiece),
      buffAtk: 0,
      stunned: 0,   // turns it will lose
      weak: 0,      // turns at reduced ATK
      guard: false, // braced until its next turn
      valor: 0, ward: 0, robbed: false, dosed: false,
      cd: {},       // action cooldowns { actionId: turns }
      r: null,
      c: null,
      hp: 1
    };
    p.hp = CAW.rules.stats(p).maxHp;
    return p;
  }

  /* Two ranks: pawns screen the big pieces, the king sits near the centre. */
  function deploy(pieces, side, rows, cols) {
    rows = rows || 8;
    cols = cols || 8;
    const back = side === 'player' ? rows - 1 : 0;
    const front = side === 'player' ? rows - 2 : 1;
    const king = pieces.find(function (p) { return p.type === 'king'; });
    const rest = pieces.filter(function (p) { return p !== king; });
    const pawns = rest.filter(function (p) { return p.type === 'pawn'; });
    const bigs = rest.filter(function (p) { return p.type !== 'pawn'; })
      .sort(function (a, b) { return CAW.PIECES[b.type].cost - CAW.PIECES[a.type].cost; });

    // Centre-out column order, adapted to any width.
    const mid = Math.floor(cols / 2);
    const order = [];
    for (let offset = 0; offset < cols; offset++) {
      const left = mid - offset;
      const right = mid + offset;
      if (left >= 0 && order.indexOf(left) === -1) order.push(left);
      if (right < cols && right !== left && order.indexOf(right) === -1) order.push(right);
    }

    const backSlots = order.map(function (c) { return { r: back, c: c }; });
    const frontSlots = order.map(function (c) { return { r: front, c: c }; });
    let bi = 0, fi = 0;
    const out = [];

    if (king) out.push([king, backSlots[bi++]]);
    bigs.forEach(function (p) {
      if (bi < cols) out.push([p, backSlots[bi++]]);
      else if (fi < cols) out.push([p, frontSlots[fi++]]);
    });
    pawns.forEach(function (p) {
      if (fi < cols) out.push([p, frontSlots[fi++]]);
      else if (bi < cols) out.push([p, backSlots[bi++]]);
    });
    return out;
  }

  function create(opts) {
    opts = opts || {};
    const rows = opts.rows || 8;
    const cols = opts.cols || 8;
    const b = {
      board: CAW.board.create(rows, cols),
      pieces: [],
      log: [],
      turn: 'player',
      turnCount: 1,
      status: 'active',           // active | won | lost | draw
      playerCiv: opts.playerCiv,
      enemyCiv: opts.enemyCiv,
      stage: opts.stage || 0,
      province: opts.province || null,
      specials: {},
      graveyard: { player: [], enemy: [] },
      rows: rows,
      cols: cols,
      obstacles: opts.obstacles || [],
      terrain: opts.terrain || 'grass',      // visual theme of the field
      check: { player: false, enemy: false },
      endReason: null,                       // 'checkmate' | 'king' | 'annihilation' | 'turns'
      pendingPromotion: null,
      scenario: opts.scenario || null,
      purse: { player: opts.playerPurse || 0, enemy: opts.enemyPurse || 0 },
      loot: { player: { gold: 0, relics: [], n: 0 }, enemy: { gold: 0, relics: [], n: 0 } },
      potions: { player: Object.assign({}, opts.playerPotions || {}), enemy: Object.assign({}, opts.enemyPotions || {}) },
      potionUse: { player: 0, enemy: 0 },
      startRelics: [],
      difficulty: (CAW.difficulty ? CAW.difficulty(opts.difficulty).id : 'normal'),
      capital: !!opts.capital,
      commander: null                        // { side, civ, uses, used } at a capital
    };
    if (b.capital && CAW.COMMANDERS && CAW.COMMANDERS[b.enemyCiv]) {
      b.commander = { side: 'enemy', civ: b.enemyCiv, uses: CAW.difficulty(b.difficulty).commanderUses, used: 0 };
    }
    b.rand = CAW.rng.make(opts.seed == null ? 1 : opts.seed);
    // The battlefield: symmetric ground with its own movement costs (Movement & Terrain doc).
    b.terrainMap = opts.terrainMap ||
      CAW.terrain.generate(rows, cols, b.terrain, CAW.rng.make((opts.seed == null ? 1 : opts.seed) ^ 0x5bd1e995), b.obstacles);
    b.board.terrain = b.terrainMap;

    // Mark obstacle cells on the board.
    b.obstacles.forEach(function (o) {
      if (o.r >= 0 && o.r < rows && o.c >= 0 && o.c < cols) {
        b.board[o.r][o.c] = { obstacle: true, r: o.r, c: o.c };
      }
    });
    b.specials[b.playerCiv] = { used: false };
    b.specials[b.enemyCiv] = { used: false };

    const south = (opts.playerArmy || []).map(function (s) {
      return makePiece(Object.assign({}, s, { side: 'player', civ: b.playerCiv }));
    });
    const north = (opts.enemyArmy || []).map(function (s) {
      return makePiece(Object.assign({}, s, { side: 'enemy', civ: b.enemyCiv }));
    });

    if (opts.playerDeploy) {
      // Manual deployment: [{uid, r, c}, ...]
      const byUid = {};
      south.forEach(function (p) { byUid[p.uid] = p; });
      opts.playerDeploy.forEach(function (d) {
        const p = byUid[d.uid];
        if (p && p.r == null) CAW.board.put(b.board, p, d.r, d.c);
      });
      // Fallback: any not-yet-placed piece goes to the back rank.
      south.forEach(function (p) {
        if (p.r == null) {
          var placed = false;
          for (var c = 0; c < cols && !placed; c++) {
            if (!b.board[rows - 1][c]) { CAW.board.put(b.board, p, rows - 1, c); placed = true; }
          }
        }
      });
    } else {
      deploy(south, 'player', rows, cols).forEach(function (pair) { CAW.board.put(b.board, pair[0], pair[1].r, pair[1].c); });
    }
    if (opts.enemyDeploy) {
      const byUid = {};
      north.forEach(function (p) { byUid[p.uid] = p; });
      opts.enemyDeploy.forEach(function (d) {
        const p = byUid[d.uid];
        if (p && p.r == null && !b.board[d.r][d.c]) CAW.board.put(b.board, p, d.r, d.c);
      });
      north.forEach(function (p) {
        for (let c = 0; c < cols && p.r == null; c++) if (!b.board[0][c]) CAW.board.put(b.board, p, 0, c);
      });
    } else {
      deploy(north, 'enemy', rows, cols).forEach(function (pair) { CAW.board.put(b.board, pair[0], pair[1].r, pair[1].c); });
    }
    b.pieces = south.concat(north);
    south.forEach(function (p) { (p.items || []).forEach(function (id) { if (CAW.ITEMS[id] && CAW.ITEMS[id].kind === 'relic') b.startRelics.push({ id: id, uid: p.uid }); }); });
    refreshCheck(b);

    b.log.push({
      kind: 'info',
      text: CAW.t('{foe} holds the field. {me} marches to meet them.', { foe: CAW.CIVS[b.enemyCiv].name, me: CAW.CIVS[b.playerCiv].name })
    });
    if (b.commander) {
      b.log.push({ kind: 'ability', text: CAW.t('{king} commands the defence of the capital in person.', { king: CAW.CIVS[b.enemyCiv].king }) });
    }
    return b;
  }

  function checkStatus(b) {
    if (b.endReason === 'checkmate') return;           // a mate verdict stands
    const living = b.pieces.filter(function (p) { return p.hp > 0; });
    const pKing = living.some(function (p) { return p.side === 'player' && p.type === 'king'; });
    const eKing = living.some(function (p) { return p.side === 'enemy' && p.type === 'king'; });
    const pAny = living.some(function (p) { return p.side === 'player'; });
    const eAny = living.some(function (p) { return p.side === 'enemy'; });

    if (!pKing || !pAny) { b.status = 'lost'; b.endReason = pKing ? 'annihilation' : 'king'; return; }
    if (!eKing || !eAny) { b.status = 'won'; b.endReason = eKing ? 'annihilation' : 'king'; return; }
    if (b.turnCount > 120) { b.status = 'draw'; b.endReason = 'turns'; return; }
    b.status = 'active';
  }

  /* Who is in check right now (cheap, geometric). */
  function refreshCheck(b) {
    b.check = {
      player: CAW.check.inCheck(b.board, 'player').check,
      enemy: CAW.check.inCheck(b.board, 'enemy').check
    };
  }

  function destroy(b, piece, pos) {
    CAW.board.clear(b.board, piece);
    piece.hp = 0;
    b.graveyard[piece.side].push(piece);
    const notes = CAW.abilities.onDestroyed(b, piece, pos);
    notes.forEach(function (n) { b.log.push({ kind: 'ability', text: n }); });
  }

  function gainXp(b, piece, amount) {
    if (!piece || piece.hp <= 0 || !amount) return false;
    const bonus = CAW.rules.stats(piece).xpBonus;
    piece.xp += amount + bonus;
    const newLevel = CAW.rules.levelFor(piece.xp);
    if (newLevel > piece.level) {
      const oldMax = CAW.rules.stats(piece).maxHp;
      piece.level = newLevel;
      const newMax = CAW.rules.stats(piece).maxHp;
      piece.hp = Math.min(newMax, piece.hp + (newMax - oldMax));
      b.log.push({
        kind: 'level',
        text: CAW.t('{p} reaches level {n}!', { p: CAW.pieceName(piece.type, piece.civ), n: newLevel })
      });
      return true;
    }
    return false;
  }

  /* Raid: a surviving target may be robbed once; capped per battle (GDD 9, anti-abuse). */
  function pillage(b, atk, def, res) {
    const P = CAW.PILLAGE, L = b.loot[atk.side], foe = def.side;
    const an = CAW.pieceName(atk.type, atk.civ), dn = CAW.pieceName(def.type, def.civ);
    if (def.robbed) { b.log.push({ kind: 'info', text: CAW.t('{d} has nothing left to take.', { d: dn }) }); return; }
    if (L.n >= P.maxPerBattle) { b.log.push({ kind: 'info', text: CAW.t('{a} cannot carry any more plunder.', { a: an }) }); return; }
    const relic = (def.items || []).find(function (id) { return CAW.ITEMS[id] && CAW.ITEMS[id].kind === 'relic'; });
    if (relic) {
      def.items = def.items.filter(function (id) { return id !== relic; });
      def.robbed = true; L.n++;
      const hasRelic = (atk.items || []).some(function (id) { return CAW.ITEMS[id] && CAW.ITEMS[id].kind === 'relic'; });
      if (!hasRelic && (atk.items || []).length < CAW.LIMITS.maxItemsPerPiece) atk.items.push(relic); else L.relics.push(relic);
      res.pillaged = { relic: relic };
      b.log.push({ kind: 'steal', text: CAW.t('{a} tears away {item} from {d}!', { a: an, item: CAW.ITEMS[relic].name, d: dn }) });
      gainXp(b, atk, P.xp);
      return;
    }
    const room = P.battleCap - L.gold;
    const amount = Math.max(0, Math.min(b.purse[foe], P.goldBase + P.goldPerLevel * (atk.level || 1), room));
    def.robbed = true;
    if (amount <= 0) { b.log.push({ kind: 'info', text: CAW.t('{d} carries nothing worth taking.', { d: dn }) }); return; }
    b.purse[foe] -= amount; L.gold += amount; L.n++;
    res.pillaged = { gold: amount };
    b.log.push({ kind: 'steal', text: CAW.t('{a} snatches {n} gold from {d}!', { a: an, n: amount, d: dn }) });
    gainXp(b, atk, P.xp);
  }

  /* Potions: one dose per piece, two per side per battle, never while the King is in check. */
  const POTION_LIMITS = { perBattle: 2 };
  function tryPotion(b, piece, id) {
    const pot = CAW.POTIONS && CAW.POTIONS[id];
    if (!b || b.status !== 'active') return { ok: false, error: CAW.t('The battle is over.') };
    if (!pot) return { ok: false, error: CAW.t('Unknown potion.') };
    if (!piece || piece.hp <= 0) return { ok: false, error: CAW.t('That piece has fallen.') };
    if (piece.side !== b.turn) return { ok: false, error: CAW.t('It is not that army\'s turn.') };
    if (b.pendingPromotion) return { ok: false, error: CAW.t('Choose what the Pawn becomes first.') };
    if (!(b.potions[piece.side][id] > 0)) return { ok: false, error: CAW.t('No {potion} left.', { potion: pot.name }) };
    if (b.potionUse[piece.side] >= POTION_LIMITS.perBattle) return { ok: false, error: CAW.t('Only {n} potions per battle.', { n: POTION_LIMITS.perBattle }) };
    if (piece.dosed) return { ok: false, error: CAW.t('That piece has already been dosed this battle.') };
    if (CAW.check.inCheck(b.board, piece.side).check) return { ok: false, error: CAW.t('Answer the check first.') };
    const max = CAW.rules.stats(piece).maxHp;
    if (pot.heal && piece.hp >= max) return { ok: false, error: CAW.t('Already at full health.') };
    if (pot.heal) piece.hp = pot.heal === 'full' ? max : Math.min(max, piece.hp + pot.heal);
    if (pot.valor) piece.valor = Math.max(piece.valor || 0, pot.valor + 1);
    if (pot.ward) piece.ward = Math.max(piece.ward || 0, pot.ward + 1);
    b.potions[piece.side][id]--; b.potionUse[piece.side]++; piece.dosed = true;
    b.log.push({ kind: 'status', text: CAW.t('{p} drinks {potion}.', { p: CAW.pieceName(piece.type, piece.civ), potion: pot.name }) });
    const res = { ok: true, potion: id, duel: null, moved: false, from: { r: piece.r, c: piece.c }, to: { r: piece.r, c: piece.c } };
    b.lastAction = res;
    endTurn(b);
    return res;
  }

  function applyDuel(b, atk, def, d, res) {
    const an = CAW.pieceName(atk.type, atk.civ);
    const dn = CAW.pieceName(def.type, def.civ);
    const act = d.action || CAW.ACTIONS.strike;

    // The action goes on cooldown whether it lands or not.
    if (act.cd > 0) atk.cd[act.id] = act.cd + 1;

    if (d.hit) {
      def.hp -= d.damage;
      b.log.push({
        kind: 'duel',
        text: (act.id === 'strike'
          ? CAW.t(d.damage > 0 ? '{a} strikes {d} for {n}' : '{a} strikes {d} — no wound', { a: an, d: dn, n: d.damage })
          : CAW.t(d.damage > 0 ? '{a} uses {act} on {d} for {n}' : '{a} uses {act} on {d} — no wound', { a: an, d: dn, n: d.damage, act: act.name })) +
          (d.crit ? CAW.t(' — CRITICAL!') : '.')
      });

      if (def.hp <= 0) {
        const pos = { r: def.r, c: def.c };
        if (d.steal) {
          def.hp = 1;
          def.side = atk.side;
          def.civ = atk.civ;
          def.buffAtk = 0;
          def.stunned = 0; def.weak = 0; def.guard = false;
          res.steal = true;
          b.log.push({ kind: 'steal', text: CAW.t('{d} is charmed — it now fights for {civ}!', { d: dn, civ: CAW.CIVS[atk.civ].name }) });
        } else {
          destroy(b, def, pos);
          CAW.board.put(b.board, atk, pos.r, pos.c);
          res.captured = def;
          b.log.push({ kind: 'kill', text: CAW.t('{d} falls. {a} takes the square.', { d: dn, a: an }) });
          gainXp(b, atk, CAW.rules.xpValue(def));
        }
      } else {
        if (d.stun) {
          def.stunned = Math.max(def.stunned, d.stun);
          b.log.push({ kind: 'status', text: CAW.t('{d} is stunned — it will lose its next turn.', { d: dn }) });
        }
        if (d.weaken) {
          def.weak = Math.max(def.weak, d.weaken);
          b.log.push({ kind: 'status', text: CAW.t('{d} is shaken (-{p} ATK for {n} turns).', { d: dn, p: CAW.WEAK_PENALTY, n: d.weaken }) });
        }
        b.log.push({ kind: 'info', text: CAW.t('{d} holds — {n} HP remaining.', { d: dn, n: def.hp }) });
        if (act.pillage) pillage(b, atk, def, res);
      }
    } else {
      atk.hp -= d.counter;
      b.log.push({
        kind: 'miss',
        text: (act.id === 'strike'
          ? CAW.t('The assault of {a} is beaten back', { a: an })
          : CAW.t('{act} of {a} is beaten back', { a: an, act: act.name })) +
          (d.fumble ? CAW.t(' (natural 1)') : '') + ' — ' + CAW.tn(d.counter, '{n} wound taken.', '{n} wounds taken.')
      });
      if (atk.hp <= 0) {
        destroy(b, atk, { r: atk.r, c: atk.c });
        res.attackerDied = true;
        b.log.push({ kind: 'kill', text: CAW.t('{a} is cut down by the counter-blow.', { a: an }) });
      }
      gainXp(b, def, 1);
    }
    checkStatus(b);
  }

  const PROMOTIONS = ['queen', 'rook', 'bishop', 'knight'];

  /* A pawn that reaches the FAR rank is promoted. The player moves up the board (towards
   * row 0), the enemy down it (towards the last row). */
  function farRank(b, side) { return side === 'player' ? 0 : (b.rows || 8) - 1; }

  function reachedFarRank(b, piece) {
    return piece.type === 'pawn' && piece.r != null && piece.r === farRank(b, piece.side);
  }

  function promote(b, piece, to) {
    if (!reachedFarRank(b, piece)) return false;
    to = PROMOTIONS.indexOf(to) >= 0 ? to : 'queen';
    piece.type = to;
    const max = CAW.rules.stats(piece).maxHp;
    piece.hp = Math.min(max, piece.hp + 2);
    b.log.push({ kind: 'promote', text: CAW.t('A Pawn reaches the far rank and is promoted to {p}.', { p: CAW.PIECES[to].name }) });
    return true;
  }

  function hasAnyAction(b, side) {
    return CAW.check.allLegal(b, side).length > 0;
  }

  /* End-of-turn bookkeeping for the side that just acted, start-of-turn for the other. */
  function switchTurn(b) {
    const done = b.turn;
    b.pieces.forEach(function (p) {
      if (p.hp <= 0) return;
      if (p.side === done) {
        if (p.stunned > 0) p.stunned--;
        if (p.weak > 0) p.weak--;
        if (p.valor > 0) p.valor--;
        if (p.ward > 0) p.ward--;
        Object.keys(p.cd).forEach(function (k) { if (p.cd[k] > 0) p.cd[k]--; });
      }
    });
    b.turn = done === 'player' ? 'enemy' : 'player';
    if (b.turn === 'player') b.turnCount++;
    b.pieces.forEach(function (p) { if (p.side === b.turn) p.guard = false; });
  }

  /* Start of a side's turn: is it in check, can it answer, can it move at all? */
  function turnStart(b) {
    const side = b.turn;
    const st = CAW.check.inCheck(b.board, side);
    refreshCheck(b);
    const mobile = CAW.board.piecesOn(b.board, side).filter(function (p) { return p.stunned <= 0; });
    if (!mobile.length) return 'pass';                       // everyone is stunned
    if (CAW.check.allLegal(b, side).length === 0) {
      if (st.check) return 'mate';
      return 'pass';                                         // nothing legal: the turn passes
    }
    if (st.check) {
      b.log.push({ kind: 'check', text: CAW.t(side === 'player' ? 'Your King is in CHECK!' : 'The enemy King is in CHECK!') });
    }
    return 'play';
  }

  function endTurn(b) {
    if (b.status !== 'active') return;
    switchTurn(b);

    let guard = 0;
    while (b.status === 'active' && guard++ < 6) {
      const r = turnStart(b);
      if (r === 'play') break;
      if (r === 'mate') {
        const loser = b.turn;
        b.log.push({ kind: 'check', text: CAW.t(loser === 'player' ? 'CHECKMATE — your King has no escape.' : 'CHECKMATE — the enemy King has no escape.') });
        b.endReason = 'checkmate';
        b.status = loser === 'player' ? 'lost' : 'won';
        return;
      }
      b.log.push({
        kind: 'info',
        text: CAW.t(b.turn === 'player' ? 'Your host has no legal move — the turn passes.' : 'The enemy has no legal move — the turn passes.')
      });
      switchTurn(b);
    }
    checkStatus(b);
  }

  /* Actions a piece knows, with their live cooldown. */
  function availableActions(b, piece) {
    return CAW.ACTION_ORDER
      .filter(function (id) { return CAW.ACTIONS[id].types.indexOf(piece.type) >= 0; })
      .map(function (id) {
        const cd = (piece.cd && piece.cd[id]) || 0;
        return { action: CAW.ACTIONS[id], cd: cd, ready: cd === 0 };
      });
  }

  /* The single entry point for a move or an attack. Ends the turn on success. */
  function tryMove(b, piece, r, c, opts) {
    opts = opts || {};
    if (!b || b.status !== 'active') return { ok: false, error: CAW.t('The battle is over.') };
    if (!piece || piece.hp <= 0) return { ok: false, error: CAW.t('That piece has fallen.') };
    if (piece.side !== b.turn) return { ok: false, error: CAW.t('It is not that army\'s turn.') };

    if (b.pendingPromotion) return { ok: false, error: CAW.t('Choose what the Pawn becomes first.') };

    const legal = CAW.check.legalMoves(b, piece);
    const mv = legal.find(function (m) { return m.r === r && m.c === c; });
    if (!mv) {
      const own = CAW.check.inCheck(b.board, piece.side);
      if (own.check) return { ok: false, error: CAW.t('Your King is in check — move him, block the line, or strike down the attacker.') };
      const pseudo = CAW.board.movesFor(b.board, piece).some(function (m) { return m.r === r && m.c === c; });
      return { ok: false, error: CAW.t(pseudo ? 'That would expose your King.' : 'Illegal move.') };
    }

    const from = { r: piece.r, c: piece.c };
    const target = CAW.board.at(b.board, r, c);
    const actionId = opts.action || 'strike';
    if (target) {
      const known = availableActions(b, piece).find(function (a) { return a.action.id === actionId && a.action.kind === 'attack'; });
      if (!known) return { ok: false, error: CAW.t('This piece does not know that action.') };
      if (!known.ready) return { ok: false, error: CAW.tn(known.cd, '{act} is recovering ({n} turn).', '{act} is recovering ({n} turns).', { act: known.action.name }) };
    }
    const res = { ok: true, from: from, to: { r: r, c: c }, duel: null, moved: false, promoted: false };

    if (!target) {
      CAW.board.put(b.board, piece, r, c);
      res.moved = true;
      b.log.push({ kind: 'move', text: CAW.t('{p} advances.', { p: CAW.pieceName(piece.type, piece.civ) }) });
    } else {
      const d = CAW.rules.duel(b, piece, target, { steal: !!opts.steal, action: actionId });
      res.duel = d;
      applyDuel(b, piece, target, d, res);
    }

    // Promotion: after a move OR a capture that lands on the far rank.
    if (b.status === 'active' && piece.hp > 0 && reachedFarRank(b, piece)) {
      if (opts.promoteTo === 'ask' && (piece.side === 'player' || b.skirmish)) {
        b.pendingPromotion = piece;          // the UI asks; the turn ends in choosePromotion
        res.promotionPending = true;
        b.lastAction = res;
        return res;
      }
      res.promoted = promote(b, piece, opts.promoteTo);
    }

    b.lastAction = res;
    refreshCheck(b);
    if (b.status === 'active') endTurn(b);
    return res;
  }

  /* Guard: spend the whole turn bracing (+3 DEF until the piece's next turn). */
  function tryGuard(b, piece) {
    if (!b || b.status !== 'active') return { ok: false, error: CAW.t('The battle is over.') };
    if (!piece || piece.hp <= 0) return { ok: false, error: CAW.t('That piece has fallen.') };
    if (piece.side !== b.turn) return { ok: false, error: CAW.t('It is not that army\'s turn.') };
    if (piece.stunned > 0) return { ok: false, error: CAW.t('A stunned piece cannot act.') };
    if (b.pendingPromotion) return { ok: false, error: CAW.t('Choose what the Pawn becomes first.') };
    if (CAW.check.inCheck(b.board, piece.side).check) return { ok: false, error: CAW.t('You cannot guard while your King is in check.') };
    piece.guard = true;
    b.log.push({ kind: 'status', text: CAW.t('{p} braces behind its guard (+{n} DEF).', { p: CAW.pieceName(piece.type, piece.civ), n: CAW.GUARD_BONUS }) });
    const res = { ok: true, guarded: true, duel: null, moved: false, from: { r: piece.r, c: piece.c }, to: { r: piece.r, c: piece.c } };
    b.lastAction = res;
    endTurn(b);
    return res;
  }

  /* The player picked what the pending Pawn becomes; now the turn can end. */
  function choosePromotion(b, to) {
    const piece = b.pendingPromotion;
    if (!piece) return { ok: false, error: CAW.t('No promotion pending.') };
    b.pendingPromotion = null;
    promote(b, piece, to);
    b.lastAction.promoted = true;
    refreshCheck(b);
    if (b.status === 'active') endTurn(b);
    return { ok: true, piece: piece };
  }

  function useSpecial(b, side) {
    if (!b || b.status !== 'active') return { ok: false, error: CAW.t('The battle is over.') };
    if (b.turn !== side) return { ok: false, error: CAW.t('Not that army\'s turn.') };
    const out = CAW.abilities.useSpecial(b, side);
    if (out.ok) endTurn(b);
    return out;
  }

  /* An enemy commander's gambit (capital battles): spends the whole turn. */
  function useCommander(b, side) {
    if (!b || b.status !== 'active') return { ok: false, error: CAW.t('The battle is over.') };
    if (b.turn !== side) return { ok: false, error: CAW.t('Not that army\'s turn.') };
    if (b.pendingPromotion) return { ok: false, error: CAW.t('Choose what the Pawn becomes first.') };
    const out = CAW.commander.use(b, side);
    if (out.ok) {
      out.duel = null; out.moved = false;
      b.lastAction = out;
      refreshCheck(b);
      checkStatus(b);
      if (b.status === 'active') endTurn(b);
    }
    return out;
  }

  CAW.battle = {
    useCommander: useCommander,
    create: create,
    tryMove: tryMove,
    tryGuard: tryGuard,
    tryPotion: tryPotion,
    POTION_LIMITS: POTION_LIMITS,
    choosePromotion: choosePromotion,
    reachedFarRank: reachedFarRank,
    PROMOTIONS: PROMOTIONS,
    refreshCheck: refreshCheck,
    availableActions: availableActions,
    endTurn: endTurn,
    useSpecial: useSpecial,
    checkStatus: checkStatus,
    hasAnyAction: hasAnyAction,
    makePiece: makePiece
  };
})(typeof window !== 'undefined' ? window : globalThis);
