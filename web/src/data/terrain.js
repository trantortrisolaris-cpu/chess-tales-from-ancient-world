/* Terrain and movement data (Movement & Terrain design doc, sections 3 and 4).
 * Everything here is data: costs per movement class, one tactical effect per terrain,
 * and the MOV bonus table. The engine reads only from this file. */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});
  const X = Infinity;     // impassable for that class

  CAW.MOVE_CLASSES = {
    ligera: 'Light infantry', pesada: 'Heavy infantry', arqueros: 'Archers',
    caballeria: 'Cavalry', exploradores: 'Scouts', maquinas: 'Siege engines'
  };

  /* costs: cost to ENTER the square, per movement class (doc table 4.1).
   * def/atk: the single tactical effect (doc 4.2): a defender on this ground gets +def,
   *          an attacker standing on it gets +atk (negative = a penalty). */
  CAW.TERRAIN = {
    plain:    { name: 'Plains',   costs: { ligera: 1, pesada: 1, arqueros: 1, caballeria: 1, exploradores: 1, maquinas: 1 }, def: 0, atk: 0, note: 'Open ground.' },
    forest:   { name: 'Forest',   costs: { ligera: 1, pesada: 2, arqueros: 2, caballeria: 3, exploradores: 1, maquinas: 3 }, def: 1, atk: 0, note: 'Cover: defenders here get +1 DEF.' },
    hills:    { name: 'Hills',    costs: { ligera: 2, pesada: 2, arqueros: 2, caballeria: 2, exploradores: 1, maquinas: 3 }, def: 1, atk: 0, note: 'High ground: defenders here get +1 DEF.' },
    mountain: { name: 'Mountain', costs: { ligera: 3, pesada: X, arqueros: 3, caballeria: X, exploradores: 2, maquinas: X }, def: 2, atk: 0, note: 'A fortress: defenders get +2 DEF. Heavy foot and cavalry cannot climb it.' },
    marsh:    { name: 'Marsh',    costs: { ligera: 2, pesada: 3, arqueros: 3, caballeria: X, exploradores: 2, maquinas: X }, def: 0, atk: -1, note: 'Bog: a piece fighting from here has -1 ATK. Cavalry cannot enter.' }
  };
  CAW.TERRAIN_ORDER = ['plain', 'forest', 'hills', 'mountain', 'marsh'];

  /* MOV bonus by level (doc 3.1). */
  CAW.MOV_LEVEL_BONUS = { 1: 0, 2: 0, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 2, 9: 2, 10: 2 };
  CAW.MOV_EQUIPMENT_CAP = 1;       // net MOV from equipment never beyond +1 / -1 (doc 5.1)

  /* How likely each ground is per battlefield theme (province terrain). */
  const THEMES = {
    grass:  { density: 0.24, w: { forest: 4, hills: 3, marsh: 1.5, mountain: 0 } },
    forest: { density: 0.36, w: { forest: 7, hills: 1.5, marsh: 2.5, mountain: 0 } },
    hills:  { density: 0.34, w: { hills: 6, forest: 2.5, mountain: 2, marsh: 0 } },
    desert: { density: 0.18, w: { hills: 5, mountain: 1.5, marsh: 0.8, forest: 0 } }
  };

  const T = {
    at: function (board, r, c) {
      const g = board && board.terrain;
      return (g && g[r] && g[r][c]) || 'plain';
    },

    info: function (board, r, c) { return CAW.TERRAIN[T.at(board, r, c)] || CAW.TERRAIN.plain; },

    /* Cost for a movement class to enter a square (Infinity = impassable). */
    cost: function (board, cls, r, c) {
      const v = T.info(board, r, c).costs[cls];
      return v == null ? 1 : v;
    },

    /* A symmetric battlefield: whatever one side gets, the other gets too (180° rotation).
     * The two ranks nearest each army stay plains so deployment is always fair. */
    generate: function (rows, cols, theme, rand, blocked) {
      const grid = [];
      for (let r = 0; r < rows; r++) grid.push(new Array(cols).fill('plain'));
      const th = THEMES[theme] || THEMES.grass;
      const kinds = Object.keys(th.w).filter(function (k) { return th.w[k] > 0; });
      const total = kinds.reduce(function (s, k) { return s + th.w[k]; }, 0);
      const isBlocked = function (r, c) { return (blocked || []).some(function (o) { return o.r === r && o.c === c; }); };
      const pick = function () {
        let x = rand() * total;
        for (const k of kinds) { x -= th.w[k]; if (x <= 0) return k; }
        return kinds[kinds.length - 1];
      };
      const nearMountain = function (r, c) {
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          const rr = r + dr, cc = c + dc;
          if ((dr || dc) && rr >= 0 && rr < rows && cc >= 0 && cc < cols && grid[rr][cc] === 'mountain') return true;
        }
        return false;
      };

      const lastTop = Math.floor((rows - 1) / 2);
      let mountains = 0;
      for (let r = 2; r <= lastTop; r++) {
        for (let c = 0; c < cols; c++) {
          const mr = rows - 1 - r, mc = cols - 1 - c;
          if (isBlocked(r, c) || isBlocked(mr, mc)) continue;
          // clusters: grounds like to spread to a neighbour
          const left = c > 0 ? grid[r][c - 1] : 'plain';
          const up = r > 2 ? grid[r - 1][c] : 'plain';
          const near = left !== 'plain' ? left : up;
          let kind = null;
          if (near !== 'plain' && near !== 'mountain' && rand() < 0.42) kind = near;
          else if (rand() < th.density) kind = pick();
          if (!kind) continue;
          if (kind === 'mountain' && (mountains >= 2 || nearMountain(r, c) || nearMountain(mr, mc))) kind = 'hills';
          if (kind === 'mountain') mountains++;
          grid[r][c] = kind;
          grid[mr][mc] = kind;
        }
      }
      return grid;
    }
  };

  CAW.terrain = T;
})(typeof window !== 'undefined' ? window : globalThis);
