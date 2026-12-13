/* The civilizations. Each army is defined by data here plus a hook in abilities.js. */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  CAW.CIV_ORDER = ['rome', 'egypt', 'celts', 'macedon', 'persia', 'japan'];

  CAW.CIVS = {
    rome: {
      id: 'rome',
      name: 'Rome',
      epithet: 'The Eternal City',
      color: '#b3392c',
      color2: '#e8b45e',
      king: 'Julius Caesar',
      kingTitle: 'Imperator',
      ability: 'Testudo',
      kind: 'passive',
      abilityDesc: 'Your pieces gain +1 DEF while standing orthogonally next to a friendly piece.',
      motto: 'Veni, vidi, vici.',
      map: { x: 44, y: 32 },
      terrain: 'grass',
      battle: { rows: 8, cols: 8, obstacles: [] },
      lore: 'The legions of Rome march under the Imperator\'s banner, bringing order to chaos. Steel, discipline, and the Testudo formation shall carve an empire that outlives marble. The world will know the glory of the Eternal City.'
    },
    egypt: {
      id: 'egypt',
      name: 'Egypt',
      epithet: 'Gift of the Nile',
      color: '#c9922c',
      color2: '#2f6f8f',
      king: 'Cleopatra VII',
      kingTitle: 'Pharaoh',
      ability: 'Gift of the Nile',
      kind: 'active',
      abilityDesc: 'Once per battle, restore all your pieces to full HP. Your Queen may STEAL an enemy instead of slaying it.',
      motto: 'The river gives, and the river takes.',
      map: { x: 52, y: 62 },
      terrain: 'desert',
      battle: { rows: 8, cols: 8, obstacles: [] },
      lore: 'Along the banks of the Nile, the Pharaoh commands armies blessed by the river itself. Wounds heal, and the fallen may yet serve. Cleopatra\'s cunning and divine favor will make Egypt eternal.'
    },
    celts: {
      id: 'celts',
      name: 'Celts',
      epithet: 'The Painted Ones',
      color: '#2f7d4f',
      color2: '#c8d94a',
      king: 'Boudica',
      kingTitle: 'Warrior Queen',
      ability: 'Fury of the Grove',
      kind: 'passive',
      abilityDesc: 'Your pieces gain +2 ATK while they are at full health.',
      motto: 'Burn the legions.',
      map: { x: 26, y: 30 },
      terrain: 'forest',
      battle: { rows: 8, cols: 8, obstacles: [] },
      lore: 'From the groves and highlands, Boudica leads the painted warriors in a fury that burns at full strength. No legion shall stand against the wild heart of the Celt.'
    },
    macedon: {
      id: 'macedon',
      name: 'Macedon',
      epithet: 'The Companion Cavalry',
      color: '#5b4bb7',
      color2: '#d9c86a',
      king: 'Alexander the Great',
      kingTitle: 'Basileus',
      ability: 'Hetairoi',
      kind: 'passive',
      abilityDesc: 'Your Knights gain +2 ATK and +1 DEF.',
      motto: 'There is nothing impossible to him who will try.',
      map: { x: 54, y: 34 },
      terrain: 'hills',
      battle: { rows: 8, cols: 8, obstacles: [] },
      lore: 'Alexander the Great, Basileus of Macedon, rides at the head of the Companion Cavalry. No army, no fortress, no kingdom is beyond his reach. The world will tremble before the phalanx.'
    },
    persia: {
      id: 'persia',
      name: 'Persia',
      epithet: 'The Immortal Guard',
      color: '#7a3f8f',
      color2: '#e0b34a',
      king: 'Cyrus the Great',
      kingTitle: 'King of Kings',
      ability: 'Immortal Guard',
      kind: 'active',
      abilityDesc: 'Once per battle, return a fallen Pawn to your back rank at full HP.',
      motto: 'I am Cyrus, king of the world.',
      map: { x: 74, y: 40 },
      terrain: 'desert',
      battle: { rows: 8, cols: 8, obstacles: [{ r: 3, c: 3 }, { r: 3, c: 4 }, { r: 4, c: 3 }, { r: 4, c: 4 }] },
      lore: 'Cyrus the Great, King of Kings, commands the Immortal Guard. Fallen pawns rise again to fill the ranks. From the deserts of Persia, an empire without equal shall rise.'
    },
    japan: {
      id: 'japan',
      name: 'Japan',
      epithet: 'The Land of Wa',
      color: '#b03a5b',
      color2: '#f0e6d2',
      king: 'Himiko',
      kingTitle: 'Shaman Queen',
      ability: 'Bushido',
      kind: 'passive',
      abilityDesc: 'When one of your pieces falls, every friendly piece adjacent to it gains +1 ATK for the rest of the battle.',
      motto: 'The blade remembers.',
      map: { x: 90, y: 30 },
      terrain: 'forest',
      battle: { rows: 6, cols: 7, obstacles: [{ r: 2, c: 2 }, { r: 3, c: 4 }] },
      lore: 'Himiko, Shaman Queen of Wa, leads warriors bound by Bushido. When a comrade falls, the survivors strike with renewed fury. The blade remembers every death, and vengeance is swift.'
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
