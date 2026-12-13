/* 8x8 board and chess movement generation. No randomness lives here. */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  const KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const ALL8 = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const ORTHO = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

  function inB(board, r, c) { return r >= 0 && r < board.length && c >= 0 && c < board[0].length; }

  const B = {
    inB: inB,

    create: function (rows, cols) {
      rows = rows || 8;
      cols = cols || 8;
      const board = [];
      for (let r = 0; r < rows; r++) board.push(new Array(cols).fill(null));
      return board;
    },

    at: function (board, r, c) {
      return inB(board, r, c) ? board[r][c] : null;
    },

    put: function (board, piece, r, c) {
      if (!piece) return;
      if (piece.r != null) board[piece.r][piece.c] = null;
      board[r][c] = piece;
      piece.r = r;
      piece.c = c;
    },

    clear: function (board, piece) {
      if (!piece) return;
      if (piece.r != null && board[piece.r] && board[piece.r][piece.c] === piece) {
        board[piece.r][piece.c] = null;
      }
      piece.r = null;
      piece.c = null;
    },

    /* Every square a piece could act on: empty squares to move to, occupied ones to attack.
     * Geometry comes from the piece's chess archetype; reach comes from its MOV points and
     * the terrain it crosses (Movement & Terrain doc). Pure and deterministic; each result
     * carries its movement `cost`. Friendly pieces and obstacles block.
     *
     * Rules (doc sections 1-3):
     *  - Sliders (queen, rook, bishop) spend the entry cost of every square along one line
     *    and stop when MOV runs out. Attacking a square costs what entering it would.
     *  - The knight jumps: a flat cost of 2, or the landing square's cost if higher.
     *  - King and pawn take one step (the pawn keeps its own forward/capture rules); they
     *    can always take it onto passable ground whatever it costs.
     *  - Impassable ground (Infinity) can neither be entered nor attacked into.            */
    movesFor: function (board, piece) {
      const out = [];
      if (!piece || piece.hp <= 0 || piece.r == null) return out;
      if (piece.stunned > 0) return out;   // stunned pieces lose their turn
      const r = piece.r, c = piece.c;
      const def = CAW.PIECES[piece.type];
      const mov = CAW.rules.stats(piece).mov;
      const cost = function (rr, cc) { return CAW.terrain.cost(board, def.cls, rr, cc); };
      const hostile = function (t) { return t && !t.obstacle && t.side !== piece.side; };

      if (piece.type === 'pawn') {
        const rows = board.length;
        const dir = piece.side === 'player' ? -1 : 1;
        const start = piece.side === 'player' ? rows - 2 : 1;
        const fr = r + dir;
        if (inB(board, fr, c) && !board[fr][c] && cost(fr, c) < Infinity) {
          out.push({ r: fr, c: c, capture: false, cost: cost(fr, c) });
          const fr2 = r + dir * 2;
          if (r === start && inB(board, fr2, c) && !board[fr2][c] && cost(fr2, c) < Infinity) {
            out.push({ r: fr2, c: c, capture: false, cost: cost(fr, c) + cost(fr2, c) });
          }
        }
        for (const dc of [-1, 1]) {
          const tc = c + dc;
          if (inB(board, fr, tc) && hostile(board[fr][tc]) && cost(fr, tc) < Infinity) {
            out.push({ r: fr, c: tc, capture: true, cost: cost(fr, tc) });
          }
        }
        // Macedon's phalanx: pawns may also strike straight ahead.
        if (piece.civ === 'macedon' && inB(board, fr, c) && hostile(board[fr][c]) && cost(fr, c) < Infinity) {
          out.push({ r: fr, c: c, capture: true, cost: cost(fr, c) });
        }
        return out;
      }

      if (piece.type === 'knight') {
        for (const d of KNIGHT) {
          const rr = r + d[0], cc = c + d[1];
          if (!inB(board, rr, cc)) continue;
          const t = board[rr][cc];
          const need = Math.max(2, cost(rr, cc));
          if (need === Infinity || need > mov) continue;
          if (!t) out.push({ r: rr, c: cc, capture: false, cost: need });
          else if (hostile(t)) out.push({ r: rr, c: cc, capture: true, cost: need });
        }
        return out;
      }

      if (piece.type === 'king') {
        for (const d of ALL8) {
          const rr = r + d[0], cc = c + d[1];
          if (!inB(board, rr, cc) || cost(rr, cc) === Infinity) continue;
          const t = board[rr][cc];
          if (!t) out.push({ r: rr, c: cc, capture: false, cost: cost(rr, cc) });
          else if (hostile(t)) out.push({ r: rr, c: cc, capture: true, cost: cost(rr, cc) });
        }
        return out;
      }

      const dirs = piece.type === 'rook' ? ORTHO : piece.type === 'bishop' ? DIAG : ALL8;
      for (const d of dirs) {
        let rr = r + d[0], cc = c + d[1];
        let spent = 0;
        while (inB(board, rr, cc)) {
          const t = board[rr][cc];
          if (t && t.obstacle) break;
          const step = cost(rr, cc);
          if (step === Infinity || spent + step > mov) break;
          if (!t) {
            spent += step;
            out.push({ r: rr, c: cc, capture: false, cost: spent });
          } else {
            if (hostile(t)) out.push({ r: rr, c: cc, capture: true, cost: spent + step });
            break;
          }
          rr += d[0];
          cc += d[1];
        }
      }
      return out;
    },

    /* Every living piece of a side currently on the grid. */
    piecesOn: function (board, side) {
      const out = [];
      for (let r = 0; r < board.length; r++) {
        for (let c = 0; c < board[r].length; c++) {
          const t = board[r][c];
          if (t && !t.obstacle && t.side === side && t.hp > 0) out.push(t);
        }
      }
      return out;
    },

    /* Count friendly pieces orthogonally adjacent (Rome's Testudo). */
    orthoAllies: function (board, piece) {
      let n = 0;
      for (const d of ORTHO) {
        const t = B.at(board, piece.r + d[0], piece.c + d[1]);
        if (t && t.side === piece.side && t.hp > 0) n++;
      }
      return n;
    },

    /* A free square on a side's back rank, centre-out (Persia's revival). */
    freeBackSquare: function (board, side) {
      const r = side === 'player' ? board.length - 1 : 0;
      const cols = [];
      const mid = Math.floor(board[0].length / 2);
      for (let offset = 0; offset < board[0].length; offset++) {
        const left = mid - offset;
        const right = mid + offset;
        if (left >= 0 && cols.indexOf(left) === -1) cols.push(left);
        if (right < board[0].length && right !== left && cols.indexOf(right) === -1) cols.push(right);
      }
      for (const c of cols) if (!board[r][c]) return { r: r, c: c };
      return null;
    },

    chebyshev: function (a, b) {
      return Math.max(Math.abs(a.r - b.r), Math.abs(a.c - b.c));
    }
  };

  CAW.board = B;
})(typeof window !== 'undefined' ? window : globalThis);
