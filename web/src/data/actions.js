/* Combat actions — the "command menu" of every piece, Final Fantasy / D&D style.
 * Pure data: the engine reads these, nothing here is hard-coded in the rules.
 *
 *  atk      modifier added to the attack roll
 *  dmg      modifier added to the wounds dealt (never below minDmg)
 *  minDmg   floor for damage on a hit (default 1)
 *  pierce   enemy DEF ignored by this attack
 *  stun     turns the target loses on a hit
 *  weaken   turns the target fights at -2 ATK on a hit
 *  counter  wounds the attacker suffers on a miss (default 1)
 *  cd       turns before the same piece can use it again
 *  types    which piece types know it                                              */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  CAW.ACTIONS = {
    strike: {
      id: 'strike', name: 'Strike', icon: '⚔', kind: 'attack',
      desc: 'A straight, honest blow.',
      atk: 0, dmg: 0, cd: 0,
      types: ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king']
    },
    power: {
      id: 'power', name: 'Power Strike', icon: '✹', kind: 'attack',
      desc: 'Hard to land, hard to survive: -3 to hit, +1 damage.',
      atk: -3, dmg: 1, cd: 2,
      types: ['knight', 'rook', 'queen', 'king']
    },
    precise: {
      id: 'precise', name: 'Precise Cut', icon: '➶', kind: 'attack',
      desc: 'Wait for the opening: +3 to hit, -1 damage.',
      atk: 3, dmg: -1, cd: 1,
      types: ['bishop', 'queen', 'king']
    },
    pierce: {
      id: 'pierce', name: 'Piercing Thrust', icon: '⇡', kind: 'attack',
      desc: 'Finds the gap in the armour: ignores 2 DEF, -1 to hit.',
      atk: -1, dmg: 0, pierce: 2, cd: 2,
      types: ['pawn', 'bishop', 'knight']
    },
    charge: {
      id: 'charge', name: 'Charge', icon: '➹', kind: 'attack',
      desc: '+2 to hit, +1 damage — but a failed charge costs 2 wounds.',
      atk: 2, dmg: 1, counter: 2, cd: 2,
      types: ['knight']
    },
    bash: {
      id: 'bash', name: 'Shield Bash', icon: '⛨', kind: 'attack',
      desc: 'No wounds, but a hit stuns the target: it loses its next turn.',
      atk: -1, dmg: -99, minDmg: 0, stun: 1, cd: 3,
      types: ['pawn', 'rook', 'king']
    },
    disorient: {
      id: 'disorient', name: 'Disorient', icon: '✧', kind: 'attack',
      desc: 'A hit leaves the target shaken: -2 ATK for 2 turns. Half damage.',
      atk: -1, dmg: -1, weaken: 2, cd: 2,
      types: ['bishop', 'queen']
    },
    raid: {
      id: 'raid', name: 'Raid', icon: '🗡', kind: 'attack', pillage: true,
      desc: 'Strike and snatch: -1 to hit, -1 damage. A hit that leaves the foe standing steals its relic or a purse of gold. Once per foe; knights only.',
      atk: -1, dmg: -1, minDmg: 0, cd: 2,
      types: ['knight']
    },
    guard: {
      id: 'guard', name: 'Guard', icon: '🛡', kind: 'self',
      desc: 'Spend the turn bracing: +3 DEF until your next turn.',
      atk: 0, dmg: 0, cd: 0,
      types: ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king']
    }
  };

  CAW.ACTION_ORDER = ['strike', 'power', 'precise', 'pierce', 'charge', 'bash', 'disorient', 'raid', 'guard'];

  CAW.GUARD_BONUS = 3;
  /* Pillage limits (GDD 9): theft must never beat fighting. */
  CAW.PILLAGE = { goldBase: 12, goldPerLevel: 6, battleCap: 60, maxPerBattle: 2, xp: 1, purseRate: 0.12, playerPurseRate: 0.1, playerPurseCap: 60 };
  CAW.VALOR_BONUS = 2;
  CAW.WARD_BONUS = 2;
  CAW.WEAK_PENALTY = 2;
})(typeof window !== 'undefined' ? window : globalThis);
