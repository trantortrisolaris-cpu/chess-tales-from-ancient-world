/* Enemy commanders. When you march on a civilization's CAPITAL, its ruler leads the defence
 * in person and may unleash a signature gambit (see engine/commander.js for the effects). */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  CAW.COMMANDERS = {
    rome: {
      action: 'Veni, Vidi, Vici',
      icon: '🦅',
      quote: 'I came, I saw, I conquered.',
      desc: 'Every Roman piece is filled with Valor: +2 ATK for its next 2 turns.'
    },
    egypt: {
      action: 'The Asp\'s Kiss',
      icon: '🐍',
      quote: 'I will not be triumphed over.',
      desc: 'Your most valuable piece (never the King) is poisoned: it loses 2 HP (never below 1) and is stunned for a turn.'
    },
    celts: {
      action: 'Scythed Chariots',
      icon: '🔥',
      quote: 'Win the battle or perish — that is what I, a woman, will do.',
      desc: 'Every piece of yours touching a Celt takes 1 wound (never below 1 HP), and every Celt regains 1 HP.'
    },
    macedon: {
      action: 'Hammer and Anvil',
      icon: '🐎',
      quote: 'I am not afraid of an army of lions led by a sheep.',
      desc: 'Your whole host is shaken (-2 ATK for 2 turns) and loses its guard; Macedonian Knights gain Valor.'
    },
    persia: {
      action: 'The Ten Thousand Immortals',
      icon: '☀',
      quote: 'I am Cyrus, king of the world, great king, mighty king.',
      desc: 'Up to two Immortals take the field on the Persian back rank: fallen Pawns rise, or fresh ones arrive.'
    },
    japan: {
      action: 'Oracle of the Sun',
      icon: '⛩',
      quote: 'The sun speaks through me, and the spirits obey.',
      desc: 'Every piece of Wa gains Stoneskin (+2 DEF for 2 turns) and shakes off stun and fear.'
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
