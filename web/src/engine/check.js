/* Check, pins and checkmate — the chess spine of the game.
 *
 * Geometry is deterministic (like chess); only the outcome of a blow is rolled. So:
 *  - A side is IN CHECK when an enemy piece could attack its King next turn.
 *  - A move is legal only if it does not leave your own King attacked (pins, no walking
 *    into danger) — and while in check it must ANSWER the check: move the King, block the
 *    line, or strike down the checking piece with a blow that can actually kill it.
 *  - No legal answer = CHECKMATE.                                                        */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  function kingOf(board, side) {
    for (let r = 0; r < board.length; r++) {
      for (let c = 0; c < board[r].length; c++) {
        const t = board[r][c];
        if (t && !t.obstacle && t.side === side && t.type === 'king' && t.hp > 0) return t;
      }
    }
    return null;
  }

  /* Enemy pieces that could capture onto (r, c) next turn. */
  function attackers(board, side, r, c) {
    const foe = side === 'player' ? 'enemy' : 'player';
    return CAW.board.piecesOn(board, foe).filter(function (p) {
      return CAW.board.movesFor(board, p).some(function (m) { return m.capture && m.r === r && m.c === c; });
    });
  }

  function inCheck(board, side) {
    const king = kingOf(board, side);
    if (!king) return { check: false, attackers: [] };
    const list = attackers(board, side, king.r, king.c);
    return { check: list.length > 0, attackers: list, king: king };
  }

  /* Can the best ready attack of `piece` fell `target` with a plain hit? */
  function canKill(b, piece, target) {
    return CAW.battle.availableActions(b, piece).some(function (a) {
      if (a.action.kind !== 'attack' || !a.ready) return false;
      return CAW.rules.bases(b, piece, target, a.action.id).dmg >= target.hp;
    });
  }

  function simulate(board, piece, mv, fn) {
    const fr = piece.r, fc = piece.c;
    const target = board[mv.r][mv.c];
    board[fr][fc] = null;
    board[mv.r][mv.c] = piece;
    piece.r = mv.r; piece.c = mv.c;
    try { return fn(); }
    finally {
      board[mv.r][mv.c] = target;
      board[fr][fc] = piece;
      piece.r = fr; piece.c = fc;
    }
  }

  /* Legal moves of one piece (the only list the UI and the AI should use). */
  function legalMoves(b, piece) {
    const board = b.board;
    const side = piece.side;
    const pseudo = CAW.board.movesFor(board, piece);
    if (!pseudo.length) return pseudo;
    const was = inCheck(board, side).check;

    return pseudo.filter(function (mv) {
      if (mv.capture) {
        const target = board[mv.r][mv.c];
        const kills = canKill(b, piece, target);
        if (kills && target.type === 'king') return true;          // felling the enemy King ends it
        // A blow that cannot kill leaves the board unchanged: harmless, but it cannot answer a check.
        if (!kills) return !was;
      }
      return !simulate(board, piece, mv, function () { return inCheck(board, side).check; });
    });
  }

  function allLegal(b, side) {
    const out = [];
    CAW.board.piecesOn(b.board, side).forEach(function (p) {
      legalMoves(b, p).forEach(function (m) { out.push({ p: p, m: m }); });
    });
    return out;
  }

  /* Would this move put the enemy King in check? (for the AI) */
  function givesCheck(b, piece, mv) {
    const foe = piece.side === 'player' ? 'enemy' : 'player';
    return simulate(b.board, piece, mv, function () { return inCheck(b.board, foe).check; });
  }

  CAW.check = {
    kingOf: kingOf,
    attackers: attackers,
    inCheck: inCheck,
    canKill: canKill,
    legalMoves: legalMoves,
    allLegal: allLegal,
    givesCheck: givesCheck
  };
})(typeof window !== 'undefined' ? window : globalThis);
