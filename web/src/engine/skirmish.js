/* Skirmish: a two-player battle outside the campaign (played online, one device each).
 * Each player picks a civilization and a gold budget, then buys pieces, weapons and
 * levels. An army here has the same shape as a campaign camp ({ civId, gold, roster }),
 * so recruiting and gear reuse the campaign rules. */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});
  let rid = 1;
  function uid() { return 's' + Date.now().toString(36) + '_' + (rid++); }

  const K = {
    BUDGETS: [400, 600, 900, 1200, 1600, 2400],
    DEFAULT_BUDGET: 900,
    FIELDS: ['grass', 'forest', 'hills', 'desert'],

    /* A fresh army: the King marches for free. */
    army: function (civId, budget) {
      return { civId: civId, gold: budget, budget: budget, armory: [], potions: {},
        roster: [{ uid: uid(), type: 'king', level: 1, xp: 0, items: [], spent: 0 }] };
    },

    hire: function (army, type) {
      const r = CAW.campaign.hire(army, type);
      if (r.ok) r.entry.spent = 0;
      return r;
    },

    /* Price of the next level: half the piece's worth (at least 30g; a King counts as
     * 120g) for each level it already has, so veterans get steadily dearer. */
    levelCost: function (entry) {
      if (!entry || entry.level >= CAW.rules.MAX_LEVEL) return null;
      const base = entry.type === 'king' ? 120 : CAW.PIECES[entry.type].cost;
      return Math.max(30, Math.round(base * 0.5)) * entry.level;
    },

    levelUp: function (army, entryUid) {
      const e = army.roster.find(function (x) { return x.uid === entryUid; });
      if (!e) return { ok: false, error: CAW.t('No such piece.') };
      const cost = K.levelCost(e);
      if (cost == null) return { ok: false, error: CAW.t('Already at the highest level.') };
      if (army.gold < cost) return { ok: false, error: CAW.t('Not enough gold.') };
      army.gold -= cost;
      e.level++;
      e.xp = CAW.rules.LEVEL_XP[e.level - 1];
      e.spent = (e.spent || 0) + cost;
      return { ok: true, level: e.level, cost: cost };
    },

    buyItem: function (army, entryUid, itemId) {
      const r = CAW.campaign.buyItem(army, entryUid, itemId);
      return r;
    },

    /* Everything a piece cost: the piece, its levels and its gear. */
    worth: function (e) {
      const gear = (e.items || []).reduce(function (s, id) { return s + ((CAW.ITEMS[id] && CAW.ITEMS[id].cost) || 0); }, 0);
      return (e.type === 'king' ? 0 : CAW.PIECES[e.type].cost) + (e.spent || 0) + gear;
    },

    /* Sending a piece home refunds all of it (this is a sandbox, not a campaign). */
    remove: function (army, entryUid) {
      const e = army.roster.find(function (x) { return x.uid === entryUid; });
      if (!e) return { ok: false, error: CAW.t('No such piece.') };
      if (e.type === 'king') return { ok: false, error: CAW.t('A King cannot be dismissed.') };
      army.gold += K.worth(e);
      army.roster = army.roster.filter(function (x) { return x !== e; });
      return { ok: true };
    },

    spec: function (e) { return { uid: e.uid, type: e.type, level: e.level, xp: e.xp, items: (e.items || []).slice() }; },

    /* Build the battle. Player 1 is the southern ('player') side, Player 2 the northern
     * ('enemy') side; deploys are [{uid, r, c}] in board coordinates. */
    battle: function (s) {
      const b = CAW.battle.create({
        playerCiv: s.p[0].civId, enemyCiv: s.p[1].civId,
        playerArmy: s.p[0].roster.map(K.spec), enemyArmy: s.p[1].roster.map(K.spec),
        playerDeploy: s.deploys && s.deploys[0], enemyDeploy: s.deploys && s.deploys[1],
        rows: 8, cols: 8, terrain: s.field, terrainMap: s.terrainMap,
        seed: s.seed, difficulty: 'normal'
      });
      b.skirmish = true;
      return b;
    },

    terrainMap: function (field, seed) {
      return CAW.terrain.generate(8, 8, field, CAW.rng.make(seed ^ 0x5bd1e995), []);
    }
  };
  CAW.skirmish = K;
})(typeof window !== 'undefined' ? window : globalThis);
