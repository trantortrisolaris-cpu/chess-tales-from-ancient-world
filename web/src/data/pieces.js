/* Chess: A Tale of the Ancient World — piece base stats.
 * Every number here is deliberately tunable; the engine reads only from this table. */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  // cost = army-builder price in gold.
  // hp   = wounds a piece can absorb before it falls.
  // atk  = attack bonus added to the attacker's d20.
  // def  = defence bonus added to the defender's d20.
  // dmg  = wounds dealt by a successful strike.
  // xp   = experience awarded to whoever fells this piece.
  // mov  = base movement points (Movement & Terrain doc, 3.2). Geometry never changes.
  // cls  = movement class: decides what each terrain costs the piece (doc 4.1).
  //        pawn = light infantry, rook = heavy infantry, bishop = archers,
  //        knight = cavalry, queen/king = champions (light-infantry costs).
  // step = true for one-square pieces: they can always take their single step onto
  //        passable ground, whatever it costs (so a King is never walled in by hills).
  CAW.PIECES = {
    pawn:   { name: 'Pawn',   glyph: '♟', cost: 25,  hp: 2, atk: 1, def: 0, dmg: 1, xp: 3, mov: 1, cls: 'ligera',     step: true },
    knight: { name: 'Knight', glyph: '♞', cost: 80,  hp: 3, atk: 3, def: 1, dmg: 2, xp: 5, mov: 2, cls: 'caballeria' },
    bishop: { name: 'Bishop', glyph: '♝', cost: 70,  hp: 2, atk: 2, def: 1, dmg: 2, xp: 5, mov: 3, cls: 'arqueros' },
    rook:   { name: 'Rook',   glyph: '♜', cost: 90,  hp: 4, atk: 2, def: 3, dmg: 2, xp: 6, mov: 3, cls: 'pesada' },
    queen:  { name: 'Queen',  glyph: '♛', cost: 120, hp: 4, atk: 4, def: 2, dmg: 3, xp: 8, mov: 3, cls: 'ligera' },
    king:   { name: 'King',   glyph: '♚', cost: 0,   hp: 6, atk: 2, def: 3, dmg: 2, xp: 0, mov: 1, cls: 'ligera',     step: true }
  };

  CAW.PIECE_ORDER = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];

  // Army-builder limits.
  CAW.LIMITS = {
    maxPieces: 16,
    maxPawns: 8,
    maxKings: 1,
    maxQueens: 1,
    maxItemsPerPiece: 2,
    maxGear: 1,      // one piece of gear...
    maxRelics: 1     // ...and one relic
  };
})(typeof window !== 'undefined' ? window : globalThis);
