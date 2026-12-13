/* A greedy but sensible opponent: hunts value, avoids bad trades, advances. */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  /* After this move, does the human side have any legal answer left? (only called for checks) */
  function matesIfPlayed(b, piece, mv) {
    const fr = piece.r, fc = piece.c, target = b.board[mv.r][mv.c];
    b.board[fr][fc] = null; b.board[mv.r][mv.c] = piece; piece.r = mv.r; piece.c = mv.c;
    let mate = false;
    try { mate = CAW.check.allLegal(b, 'player').length === 0; }
    finally { b.board[mv.r][mv.c] = target; b.board[fr][fc] = piece; piece.r = fr; piece.c = fc; }
    return mate;
  }

  const AI = {
    takeTurn: function (b) {
      if (!b || b.status !== 'active' || b.turn !== 'enemy') return null;
      const diff = CAW.difficulty ? CAW.difficulty(b.difficulty) : { aiNoise: 2, aiSpecial: 0.4, commanderChance: 0.45 };
      const noise = function () { return b.rand() * diff.aiNoise; };
      const enemyInCheck = CAW.check.inCheck(b.board, 'enemy').check;

      // Capital battles: the commander unleashes a gambit when it would matter (never in check,
      // never on the very first turn, so the player sees the field before the storm).
      if (CAW.commander && b.commander && !enemyInCheck && b.turnCount >= 2 &&
          CAW.commander.worthwhile(b, 'enemy') && b.rand() < diff.commanderChance) {
        const r = CAW.battle.useCommander(b, 'enemy');
        if (r.ok) return r;
      }

      // Use an active ability now and then — but not a heal at full health.
      const sp = CAW.abilities.specialInfo(b, 'enemy');
      const wounded = b.pieces.some(function (p) {
        return p.side === 'enemy' && p.hp > 0 && p.hp < CAW.rules.stats(p).maxHp;
      });
      const worthUsing = sp.civId === 'persia' || wounded;
      if (sp.available && worthUsing && !enemyInCheck && b.rand() < diff.aiSpecial) {
        const r = CAW.battle.useSpecial(b, 'enemy');
        if (r.ok) return { special: true, duel: null, text: r.text };
      }

      // Potions: heal a wounded, valuable piece (never while in check; the engine enforces the limits).
      if (b.potionUse.enemy < CAW.battle.POTION_LIMITS.perBattle && !CAW.check.inCheck(b.board, 'enemy').check) {
        const sick = b.pieces.filter(function (p) {
          return p.side === 'enemy' && p.hp > 0 && !p.dosed && p.hp * 2 <= CAW.rules.stats(p).maxHp && CAW.PIECES[p.type].cost >= 70;
        }).sort(function (a, c) { return CAW.PIECES[c.type].cost - CAW.PIECES[a.type].cost; })[0];
        if (sick) {
          const id = ['restore', 'draught'].find(function (k) { return b.potions.enemy[k] > 0; });
          if (id) { const r = CAW.battle.tryPotion(b, sick, id); if (r.ok) return r; }
        }
      }

      const king = b.pieces.find(function (p) {
        return p.side === 'player' && p.type === 'king' && p.hp > 0;
      });

      const inCheck = CAW.check.inCheck(b.board, 'enemy').check;
      const acts = [];
      const foes = b.pieces.filter(function (q) { return q.side === 'player' && q.hp > 0; });
      for (const p of b.pieces) {
        if (p.side !== 'enemy' || p.hp <= 0 || p.stunned > 0) continue;
        const moves = CAW.check.legalMoves(b, p);        // only legal moves: pins and checks are respected
        const known = CAW.battle.availableActions(b, p);

        for (const m of moves) {
          const target = b.board[m.r][m.c];

          if (target) {
            // Pick the best ready attack action against this target.
            for (const k of known) {
              if (k.action.kind !== 'attack' || !k.ready) continue;
              const pv = CAW.rules.preview(b, p, target, k.action.id);
              const value = CAW.PIECES[target.type].cost + (target.type === 'king' ? 900 : 0);
              const killChance = pv.killsOnHit ? pv.pHit : pv.pHit * 0.3;
              let score = killChance * value
                - (1 - pv.pHit) * CAW.PIECES[p.type].cost * 0.45 * pv.counter
                + pv.pHit * pv.dmg * 6;
              if (k.action.pillage) {
                const loot = (target.items || []).some(function (i) { return CAW.ITEMS[i] && CAW.ITEMS[i].kind === 'relic'; }) ? 40 : (b.purse.player > 0 ? 12 : 0);
                if (target.robbed || b.loot.enemy.n >= CAW.PILLAGE.maxPerBattle || !loot) continue;
                score += pv.pHit * loot;
              }
              if (pv.stun) score += pv.pHit * value * 0.25;
              if (pv.weaken) score += pv.pHit * value * 0.12;
              if (target.hp <= pv.dmg) score += 25;      // finish wounded pieces
              if (target.type === 'king') score += 120;
              if (p.hp <= pv.counter) score -= 60;       // do not suicide on a miss
              if (inCheck && target.hp <= pv.dmg) score += 140;   // striking down the checker answers the check
              acts.push({ p: p, m: m, action: k.action.id, score: score + noise() });
            }
          } else {
            const d0 = king ? CAW.board.chebyshev(p, king) : 0;
            const d1 = king ? CAW.board.chebyshev({ r: m.r, c: m.c }, king) : 0;
            let score = (d0 - d1) * 9 + b.rand() * 7;
            // Pawns should push, not dance (the enemy marches towards the last row).
            if (p.type === 'pawn' && m.r > p.r) score += 4 + (m.r >= b.rows - 2 ? 8 : 0);
            // Good ground: forest, hills and mountains protect whoever stands there.
            score += CAW.terrain.info(b.board, m.r, m.c).def * 3 - (CAW.terrain.info(b.board, m.r, m.c).atk < 0 ? 4 : 0);
            // Chess: give check, and if the foe has no answer, mate.
            if (king && CAW.check.givesCheck(b, p, m)) {
              score += 22;
              if (matesIfPlayed(b, p, m)) score += 5000;
            }
            acts.push({ p: p, m: m, action: null, score: score + noise() });
          }
        }

        // Guard: worth it when a wounded or precious piece is under threat (never while in check).
        if (!p.guard && !inCheck) {
          let threats = 0;
          for (const f of foes) {
            if (CAW.board.movesFor(b.board, f).some(function (mv) { return mv.r === p.r && mv.c === p.c; })) threats++;
          }
          if (threats > 0) {
            const max = CAW.rules.stats(p).maxHp;
            let score = threats * 9 + (p.hp <= max / 2 ? 14 : 0) + (p.type === 'king' ? 12 : 0) + (p.type === 'queen' ? 6 : 0);
            score -= 6;
            acts.push({ p: p, m: null, action: 'guard', score: score + noise() });
          }
        }
      }

      if (!acts.length) {
        CAW.battle.endTurn(b);
        return null;
      }

      acts.sort(function (a, c) { return c.score - a.score; });
      const best = acts[0];
      if (best.action === 'guard') return CAW.battle.tryGuard(b, best.p);
      return CAW.battle.tryMove(b, best.p, best.m.r, best.m.c, { action: best.action || 'strike' });
    }
  };

  CAW.ai = AI;
})(typeof window !== 'undefined' ? window : globalThis);
