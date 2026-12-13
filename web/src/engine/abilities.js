/* Civilization abilities.
 * Passive abilities are pure stat modifiers; active ones are once-per-battle powers. */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  const AB = {
    /* Returns the atk/def bonus a piece gets from its civilization right now. */
    statBonus: function (battle, piece) {
      let atk = 0, def = 0;
      const notes = [];
      if (!piece) return { atk, def, notes };

      // Rome — Testudo: +1 DEF while orthogonally adjacent to an ally.
      if (piece.civ === 'rome' && battle && battle.board) {
        if (CAW.board.orthoAllies(battle.board, piece) > 0) {
          def += 1;
          notes.push(CAW.t('Testudo +1 DEF'));
        }
      }

      // Celts — Fury of the Grove: +2 ATK at full health.
      if (piece.civ === 'celts') {
        const max = CAW.rules.stats(piece).maxHp;
        if (piece.hp >= max) {
          atk += 2;
          notes.push(CAW.t('Fury +2 ATK'));
        }
      }

      // Macedon — Hetairoi: knights are the elite.
      if (piece.civ === 'macedon' && piece.type === 'knight') {
        atk += 2;
        def += 1;
        notes.push(CAW.t('Hetairoi +2 ATK / +1 DEF'));
      }

      // Japan — Bushido: stacking buff from fallen friends.
      if (piece.buffAtk) {
        atk += piece.buffAtk;
        notes.push('Bushido +' + piece.buffAtk + ' ATK');
      }

      return { atk, def, notes };
    },

    /* Only the Egyptian Queen may take a piece alive. */
    canSteal: function (battle, piece) {
      return !!piece && piece.civ === 'egypt' && piece.type === 'queen';
    },

    /* Japan's Bushido fires when one of its own pieces falls. */
    onDestroyed: function (battle, dead, pos) {
      if (!battle || !pos || !dead || dead.civ !== 'japan') return [];
      const notes = [];
      for (const p of battle.pieces) {
        if (p === dead || p.hp <= 0 || p.side !== dead.side) continue;
        if (p.r == null) continue;
        if (Math.abs(p.r - pos.r) <= 1 && Math.abs(p.c - pos.c) <= 1) {
          p.buffAtk = (p.buffAtk || 0) + 1;
          notes.push(CAW.t('Bushido: {p} gains +1 ATK', { p: CAW.pieceName(p.type, p.civ) }));
        }
      }
      return notes;
    },

    /* Describes the active ability button for a side. */
    specialInfo: function (battle, side) {
      const civId = side === 'player' ? battle.playerCiv : battle.enemyCiv;
      const civ = CAW.CIVS[civId];
      const state = battle.specials[civId] || { used: false };
      const info = {
        civId: civId,
        civ: civ,
        name: civ.ability,
        desc: civ.abilityDesc,
        kind: civ.kind,
        used: !!state.used,
        available: false,
        reason: ''
      };
      if (civ.kind !== 'active') {
        info.reason = CAW.t('Passive — always in effect');
        return info;
      }
      if (state.used) {
        info.reason = CAW.t('Already used this battle');
        return info;
      }
      if (civId === 'egypt') {
        info.available = true;
        return info;
      }
      if (civId === 'persia') {
        const fallen = (battle.graveyard[side] || []).filter(function (p) { return p.type === 'pawn'; });
        const sq = CAW.board.freeBackSquare(battle.board, side);
        info.available = fallen.length > 0 && !!sq;
        if (!info.available) info.reason = CAW.t(fallen.length ? 'Your back rank is full' : 'No fallen Pawn to raise');
        return info;
      }
      return info;
    },

    /* Fires a once-per-battle power. Does not spend the turn itself. */
    useSpecial: function (battle, side) {
      const info = AB.specialInfo(battle, side);
      if (!info.available) return { ok: false, error: info.reason || CAW.t('Unavailable') };
      const civId = info.civId;
      battle.specials[civId].used = true;

      if (civId === 'egypt') {
        let healed = 0;
        for (const p of battle.pieces) {
          if (p.side !== side || p.hp <= 0) continue;
          const max = CAW.rules.stats(p).maxHp;
          healed += Math.max(0, max - p.hp);
          p.hp = max;
        }
        battle.log.push({ kind: 'ability', text: CAW.tn(healed, 'Gift of the Nile: {civ} restores {n} wound.', 'Gift of the Nile: {civ} restores {n} wounds.', { civ: info.civ.name }) });
        return { ok: true, text: CAW.t('The Nile heals your host.') };
      }

      if (civId === 'persia') {
        const fallen = battle.graveyard[side].filter(function (p) { return p.type === 'pawn'; });
        const pawn = fallen[fallen.length - 1];
        const sq = CAW.board.freeBackSquare(battle.board, side);
        if (!pawn || !sq) return { ok: false, error: CAW.t('No place for the Immortal.') };
        battle.graveyard[side] = battle.graveyard[side].filter(function (p) { return p !== pawn; });
        pawn.side = side;
        pawn.hp = CAW.rules.stats(pawn).maxHp;
        CAW.board.put(battle.board, pawn, sq.r, sq.c);
        battle.log.push({ kind: 'ability', text: CAW.t(side === 'player' ? 'Immortal Guard: a fallen Pawn returns to the southern rank.' : 'Immortal Guard: a fallen Pawn returns to the northern rank.') });
        return { ok: true, text: CAW.t('The Immortal rises again.') };
      }

      return { ok: false, error: CAW.t('Nothing happens.') };
    }
  };

  CAW.abilities = AB;
})(typeof window !== 'undefined' ? window : globalThis);
