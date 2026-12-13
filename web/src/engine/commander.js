/* Commander gambits: at a civilization's capital its ruler fights in person and may, a limited
 * number of times per battle, spend the enemy turn on a signature action (data/commanders.js). */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  function foeOf(side) { return side === 'player' ? 'enemy' : 'player'; }
  function living(b, side) { return b.pieces.filter(function (p) { return p.side === side && p.hp > 0 && p.r != null; }); }
  function adjacent(a, c) { return Math.max(Math.abs(a.r - c.r), Math.abs(a.c - c.c)) === 1; }
  function name(p) { return CAW.pieceName(p.type, p.civ); }

  /* The commander leading `side`, if any (only the enemy at a capital has one). */
  function info(b, side) {
    side = side || 'enemy';
    const st = b && b.commander;
    if (!st || st.side !== side) return null;
    const civ = CAW.CIVS[st.civ];
    const data = CAW.COMMANDERS[st.civ];
    if (!civ || !data) return null;
    const kingAlive = living(b, side).some(function (p) { return p.type === 'king'; });
    const left = Math.max(0, st.uses - st.used);
    let reason = '';
    if (!kingAlive) reason = CAW.t('{king} has fallen', { king: civ.king });
    else if (!left) reason = CAW.t('Already unleashed');
    return {
      civId: st.civ, civ: civ, king: civ.king, title: civ.kingTitle,
      action: data.action, icon: data.icon, quote: data.quote, desc: data.desc,
      uses: st.uses, used: st.used, left: left,
      available: kingAlive && left > 0, reason: reason
    };
  }

  /* Heuristic: would the gambit actually change something right now? */
  function worthwhile(b, side) {
    const ci = info(b, side);
    if (!ci || !ci.available) return false;
    const mine = living(b, side), foes = living(b, foeOf(side));
    if (!foes.length) return false;
    switch (ci.civId) {
      case 'rome':
        // only when some Roman piece can strike this turn or next
        return mine.some(function (p) { return foes.some(function (f) { return CAW.board.chebyshev(p, f) <= 2; }); });
      case 'egypt':
        return foes.some(function (f) { return f.type !== 'king' && CAW.PIECES[f.type].cost >= 70; });
      case 'celts':
        return foes.some(function (f) { return mine.some(function (p) { return adjacent(p, f); }); });
      case 'macedon':
        return foes.some(function (f) { return mine.some(function (p) { return CAW.board.chebyshev(p, f) <= 2; }); });
      case 'persia':
        return !!CAW.board.freeBackSquare(b.board, side) && (b.turnCount >= 3 || b.graveyard[side].some(function (p) { return p.type === 'pawn'; }));
      case 'japan':
        return mine.some(function (p) { return p.stunned > 0 || p.weak > 0 || p.hp < CAW.rules.stats(p).maxHp; }) ||
          foes.some(function (f) { return mine.some(function (p) { return CAW.board.chebyshev(p, f) <= 2; }); });
    }
    return false;
  }

  const EFFECTS = {
    rome: function (b, side) {
      const mine = living(b, side);
      // Set during the commander's own turn: the counter ticks once as that turn ends,
      // leaving Valor for its next 2 turns.
      mine.forEach(function (p) { p.valor = Math.max(p.valor || 0, 3); });
      return CAW.tn(mine.length, '{n} Roman piece surges with Valor (+{b} ATK).', '{n} Roman pieces surge with Valor (+{b} ATK).', { b: CAW.VALOR_BONUS });
    },
    egypt: function (b, side) {
      const victim = living(b, foeOf(side)).filter(function (f) { return f.type !== 'king'; })
        .sort(function (a, c) { return CAW.PIECES[c.type].cost - CAW.PIECES[a.type].cost || c.hp - a.hp; })[0];
      if (!victim) return CAW.t('The asp finds no worthy prey.');
      const lost = Math.max(0, Math.min(2, victim.hp - 1));
      victim.hp -= lost;
      victim.stunned = Math.max(victim.stunned || 0, 1);
      victim.guard = false;
      return CAW.t('{p} is bitten by the asp: -{n} HP and stunned.', { p: name(victim), n: lost });
    },
    celts: function (b, side) {
      const mine = living(b, side);
      let hurt = 0, healed = 0;
      living(b, foeOf(side)).forEach(function (f) {
        if (f.hp > 1 && mine.some(function (p) { return adjacent(p, f); })) { f.hp -= 1; hurt++; }
      });
      mine.forEach(function (p) {
        const max = CAW.rules.stats(p).maxHp;
        if (p.hp < max) { p.hp += 1; healed++; }
      });
      return CAW.t('The chariots wound {hurt} of your pieces; {healed} Celtic pieces recover.', { hurt: hurt, healed: healed });
    },
    macedon: function (b, side) {
      const foes = living(b, foeOf(side));
      foes.forEach(function (f) { f.weak = Math.max(f.weak || 0, 2); f.guard = false; });
      const knights = living(b, side).filter(function (p) { return p.type === 'knight'; });
      knights.forEach(function (p) { p.valor = Math.max(p.valor || 0, 3); });
      return CAW.t('Your host reels (-{p} ATK).', { p: CAW.WEAK_PENALTY }) + (knights.length ? ' ' + CAW.tn(knights.length, '{n} Companion charges with Valor.', '{n} Companions charge with Valor.') : '');
    },
    persia: function (b, side) {
      const king = living(b, side).find(function (p) { return p.type === 'king'; });
      const lvl = Math.max(1, (king && king.level) || 1);
      let raised = 0;
      for (let i = 0; i < 2; i++) {
        const sq = CAW.board.freeBackSquare(b.board, side);
        if (!sq) break;
        const fallen = b.graveyard[side].filter(function (p) { return p.type === 'pawn'; });
        let pawn = fallen[fallen.length - 1];
        if (pawn) {
          b.graveyard[side] = b.graveyard[side].filter(function (p) { return p !== pawn; });
          pawn.side = side; pawn.stunned = 0; pawn.weak = 0; pawn.guard = false;
          pawn.hp = CAW.rules.stats(pawn).maxHp;
        } else {
          pawn = CAW.battle.makePiece({ type: 'pawn', side: side, civ: b[side + 'Civ'], level: Math.max(1, lvl - 1) });
          b.pieces.push(pawn);
        }
        CAW.board.put(b.board, pawn, sq.r, sq.c);
        raised++;
      }
      return raised ? CAW.tn(raised, '{n} Immortal takes the field.', '{n} Immortals take the field.') : CAW.t('There is no room for the Immortals.');
    },
    japan: function (b, side) {
      const mine = living(b, side);
      mine.forEach(function (p) { p.ward = Math.max(p.ward || 0, 3); p.stunned = 0; p.weak = 0; });
      return CAW.t('The host of Wa is shielded by the spirits (+{n} DEF).', { n: CAW.WARD_BONUS });
    }
  };

  /* Unleash the gambit. Does not end the turn by itself (CAW.battle.useCommander does). */
  function use(b, side) {
    side = side || 'enemy';
    const ci = info(b, side);
    if (!ci) return { ok: false, error: CAW.t('No commander leads this host.') };
    if (!ci.available) return { ok: false, error: ci.reason || CAW.t('Unavailable') };
    const fx = EFFECTS[ci.civId];
    if (!fx) return { ok: false, error: CAW.t('Nothing happens.') };
    b.commander.used++;
    const effect = fx(b, side);
    b.log.push({ kind: 'ability', text: CAW.t('{king} — {action}! {effect}', { king: ci.king, action: ci.action, effect: effect }) });
    return { ok: true, commander: true, civId: ci.civId, king: ci.king, title: ci.title, action: ci.action, icon: ci.icon, quote: ci.quote, effect: effect, text: ci.action + ': ' + effect };
  }

  CAW.commander = { info: info, worthwhile: worthwhile, use: use, EFFECTS: EFFECTS };
})(typeof window !== 'undefined' ? window : globalThis);
