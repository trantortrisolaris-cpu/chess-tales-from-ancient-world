/* Relics a piece can carry. Bought from the same war chest as the army. */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  /* Two tiers of equipment.
   *  gear   — ordinary kit, sold for gold. Weak on purpose: one +1, one piece per slot.
   *  relic  — famous, powerful objects. Never sold: they are only ever TAKEN from an
   *           enemy who carries them (and lost if their bearer dies in your service). */
  CAW.ITEMS = {
    // ---- gear (buy with gold) ----
    whetstone: { kind: 'gear',  name: 'Whetstone',      cost: 45, atk: 1, desc: '+1 ATK' },
    buckler:   { kind: 'gear',  name: 'Wooden Buckler', cost: 45, def: 1, desc: '+1 DEF' },
    padding:   { kind: 'gear',  name: 'Padded Jerkin',  cost: 55, hp: 1,  desc: '+1 max HP' },
    boots:     { kind: 'gear',  name: 'Light Boots',    cost: 60, mov: 1, only: ['pawn', 'rook', 'bishop', 'queen'], desc: '+1 MOV (infantry, archers, champions)' },
    // weapons and armour: each one a trade-off or a specialist's tool
    spear:     { kind: 'gear',  name: 'Ash Spear',      cost: 30, atk: 1, only: ['pawn'] },
    axe:       { kind: 'gear',  name: 'Bearded Axe',    cost: 60, dmg: 1, def: -1 },
    lance:     { kind: 'gear',  name: 'Cavalry Lance',  cost: 70, dmg: 1, only: ['knight'] },
    bow:       { kind: 'gear',  name: 'Composite Bow',  cost: 80, atk: 1, dmg: 1, hp: -1, only: ['bishop'] },
    mail:      { kind: 'gear',  name: 'Chain Mail',     cost: 75, def: 1, hp: 1, mov: -1 },

    // ---- relics (spoils only) ----
    gladius:   { kind: 'relic', civ: 'rome',    name: 'Gladius of Mars',       atk: 2,          desc: '+2 ATK' },
    aquila:    { kind: 'relic', civ: 'rome',    name: 'Aquila of the Legion',  def: 1, hp: 1,   desc: '+1 DEF, +1 max HP' },
    khopesh:   { kind: 'relic', civ: 'egypt',   name: 'Khopesh of Ra',         atk: 1, dmg: 1,  desc: '+1 ATK, +1 damage' },
    ankh:      { kind: 'relic', civ: 'egypt',   name: 'Ankh of Life',          hp: 3,           desc: '+3 max HP' },
    torc:      { kind: 'relic', civ: 'celts',   name: 'Torc of the Grove',     def: 1, hp: 2,   desc: '+1 DEF, +2 max HP' },
    sarissa:   { kind: 'relic', civ: 'macedon', name: 'Sarissa of Philip',     dmg: 2,          desc: '+2 damage' },
    cylinder:  { kind: 'relic', civ: 'persia',  name: 'Cylinder of Cyrus',     xp: 2, def: 1,   desc: '+1 DEF, +2 XP per victory' },
    kusanagi:  { kind: 'relic', civ: 'japan',   name: 'Kusanagi Blade',        atk: 1, dmg: 1,  desc: '+1 ATK, +1 damage' },
    mirror:    { kind: 'relic', civ: 'japan',   name: 'Bronze Mirror of Wa',   def: 2,          desc: '+2 DEF' },
    laurel:    { kind: 'relic', civ: 'rome',    name: 'Laurel of Triumph',     atk: 1, def: 1 },
    crook:     { kind: 'relic', civ: 'egypt',   name: 'Crook and Flail',       atk: 1, hp: 2 },
    horus:     { kind: 'relic', civ: 'egypt',   name: 'Eye of Horus',          atk: 1, xp: 2 },
    carnyx:    { kind: 'relic', civ: 'celts',   name: 'War Carnyx',            atk: 2, hp: 1 },
    lugh:      { kind: 'relic', civ: 'celts',   name: 'Spear of Lugh',         atk: 1, dmg: 2, def: -1 },
    lionhelm:  { kind: 'relic', civ: 'macedon', name: 'Lion Helm of Alexander', def: 2, hp: 1 },
    bridle:    { kind: 'relic', civ: 'macedon', name: 'Bridle of Bucephalus',  atk: 1, mov: 1 },
    apple:     { kind: 'relic', civ: 'persia',  name: 'Apple-bearer\'s Spear', atk: 1, def: 1, hp: 1 },
    faravahar: { kind: 'relic', civ: 'persia',  name: 'Faravahar Amulet',      hp: 2, xp: 1 },
    magatama:  { kind: 'relic', civ: 'japan',   name: 'Yasakani Magatama',     def: 1, hp: 2 }
  };

  /* Item descriptions are built from their numbers (and translated), never written by hand. */
  const STAT_LABELS = [['atk', 'ATK'], ['def', 'DEF'], ['dmg', 'damage'], ['hp', 'max HP'], ['mov', 'MOV'], ['xp', 'XP per victory']];
  CAW.describeItem = function (it) {
    const t = CAW.t || function (s) { return s; };
    const bits = STAT_LABELS.filter(function (l) { return it[l[0]]; }).map(function (l) {
      return (it[l[0]] > 0 ? '+' : '') + it[l[0]] + ' ' + t(l[1]);
    });
    let out = bits.join(', ');
    if (it.only) out += ' (' + t('only {who}', { who: it.only.map(function (k) { return CAW.PIECES[k] ? CAW.PIECES[k].name : k; }).join(', ') }) + ')';
    return out;
  };
  CAW.describeItems = function () {
    Object.keys(CAW.ITEMS).forEach(function (id) { CAW.ITEMS[id].desc = CAW.describeItem(CAW.ITEMS[id]); });
  };

  CAW.GEAR_ORDER = ['whetstone', 'buckler', 'padding', 'boots', 'spear', 'axe', 'lance', 'bow', 'mail'];
  CAW.RELIC_ORDER = ['gladius', 'aquila', 'laurel', 'khopesh', 'ankh', 'crook', 'horus', 'torc', 'carnyx', 'lugh',
    'sarissa', 'lionhelm', 'bridle', 'cylinder', 'apple', 'faravahar', 'kusanagi', 'mirror', 'magatama'];
  CAW.ITEM_ORDER = CAW.GEAR_ORDER;      // what the quartermaster sells

  /* Potions: carried into battle, drunk as a turn action (GDD 11.2). Limits live in battle.tryPotion. */
  CAW.POTIONS = {
    draught:  { id: 'draught',  icon: '🧪', name: 'Healing Draught',  cost: 30, heal: 2,      desc: 'Restore 2 HP to a wounded piece.' },
    restore:  { id: 'restore',  icon: '⚗', name: 'Restorative',      cost: 60, heal: 'full', desc: 'Fully heal a wounded piece.' },
    valor:    { id: 'valor',    icon: '🔥', name: 'Tonic of Valor',   cost: 45, valor: 3,      desc: '+2 ATK for 3 turns.' },
    stone:    { id: 'stone',    icon: '🛡', name: 'Stoneskin Salve',  cost: 45, ward: 3,       desc: '+2 DEF for 3 turns.' }
  };
  CAW.POTION_ORDER = ['draught', 'restore', 'valor', 'stone'];
  CAW.POTION_CAP = { perType: 3, total: 6 };
  CAW.describeItems();
})(typeof window !== 'undefined' ? window : globalThis);
