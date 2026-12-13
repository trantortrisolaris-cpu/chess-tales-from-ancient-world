/* Difficulty levels. Pure data: the campaign, the battle rules and the AI read these.
 *
 *  budget          multiplier on the gold value of every enemy garrison
 *  enemyLevel      added to the veterancy level of enemy garrisons (never below 1)
 *  enemyAtk/Def    flat bonus every enemy piece fights with
 *  startGold       gold your campaign starts with
 *  reward          multiplier on the gold paid for each conquest
 *  relief          multiplier on the tribute your homeland sends after a defeat
 *  enemyPotions    potions added to (or removed from) every enemy garrison
 *  aiNoise         random slop in the AI's judgement (higher = more blunders)
 *  aiSpecial       chance per turn that the AI invokes its civilization power when useful
 *  commanderChance chance per turn that an enemy commander unleashes their gambit when useful
 *  commanderUses   how many times per battle a commander may do so                         */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  CAW.DIFFICULTY_ORDER = ['easy', 'normal', 'hard', 'legendary'];

  CAW.DIFFICULTIES = {
    easy: {
      id: 'easy', name: 'Recruit', icon: '🛡',
      desc: 'Smaller garrisons and greener foes. Enemy generals hesitate and blunder. For learning the art of war.',
      budget: 0.8, enemyLevel: -1, enemyAtk: 0, enemyDef: 0,
      startGold: 1100, reward: 1.2, relief: 1.25, enemyPotions: -1,
      aiNoise: 16, aiSpecial: 0.25, commanderChance: 0.3, commanderUses: 1
    },
    normal: {
      id: 'normal', name: 'Legionary', icon: '⚔',
      desc: 'The war as it was meant to be fought. Fair garrisons, a sensible enemy.',
      budget: 1, enemyLevel: 0, enemyAtk: 0, enemyDef: 0,
      startGold: 900, reward: 1, relief: 1, enemyPotions: 0,
      aiNoise: 2, aiSpecial: 0.4, commanderChance: 0.45, commanderUses: 1
    },
    hard: {
      id: 'hard', name: 'Centurion', icon: '🦅',
      desc: 'Larger garrisons carrying extra potions, a sharp enemy and tighter coffers.',
      budget: 1.2, enemyLevel: 0, enemyAtk: 0, enemyDef: 0,
      startGold: 800, reward: 0.9, relief: 0.9, enemyPotions: 1,
      aiNoise: 0.5, aiSpecial: 0.6, commanderChance: 0.6, commanderUses: 1
    },
    legendary: {
      id: 'legendary', name: 'Imperator', icon: '👑',
      desc: 'Veteran hosts fight with +1 ATK and +1 DEF. Every commander strikes twice. Only legends survive.',
      budget: 1.35, enemyLevel: 1, enemyAtk: 1, enemyDef: 1,
      startGold: 750, reward: 0.85, relief: 0.8, enemyPotions: 1,
      aiNoise: 0, aiSpecial: 0.75, commanderChance: 0.75, commanderUses: 2
    }
  };

  /* Always returns a valid level (unknown or missing ids fall back to normal). */
  CAW.difficulty = function (id) {
    return CAW.DIFFICULTIES[id] || CAW.DIFFICULTIES.normal;
  };
})(typeof window !== 'undefined' ? window : globalThis);
