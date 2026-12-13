/* Core combat maths: derived stats, experience and the d20 duel. */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  const LEVEL_XP = [0, 4, 10, 18];           // cumulative XP needed for levels 1..4
  const LEVEL_BONUS = {
    1: { hp: 0, atk: 0, def: 0, dmg: 0 },
    2: { hp: 1, atk: 1, def: 0, dmg: 0 },
    3: { hp: 2, atk: 1, def: 1, dmg: 0 },
    4: { hp: 3, atk: 2, def: 1, dmg: 1 }
  };

  /* The dice of the war. 2d6 each side: a bell curve, so ATK and DEF decide fights far more
   * than luck does. A double six is a critical, a double one always fails. Tunable here. */
  const DICE = { count: 2, sides: 6, initiative: 2 };

  const R = {
    DICE: DICE,
    LEVEL_XP: LEVEL_XP,
    MAX_LEVEL: 4,

    levelFor: function (xp) {
      let lvl = 1;
      for (let i = 1; i < LEVEL_XP.length; i++) {
        if (xp >= LEVEL_XP[i]) lvl = i + 1;
      }
      return lvl;
    },

    /* Base stats + level growth + relics. This is the single source of truth. */
    stats: function (piece) {
      const base = CAW.PIECES[piece.type];
      const lv = LEVEL_BONUS[Math.min(piece.level || 1, 4)] || LEVEL_BONUS[1];
      let hp = base.hp + lv.hp;
      let atk = base.atk + lv.atk;
      let def = base.def + lv.def;
      let dmg = base.dmg + lv.dmg;
      let xpBonus = 0;
      let movEq = 0;
      for (const id of (piece.items || [])) {
        const it = CAW.ITEMS[id];
        if (!it) continue;
        movEq += it.mov || 0;
        hp += it.hp || 0;
        atk += it.atk || 0;
        def += it.def || 0;
        dmg += it.dmg || 0;
        xpBonus += it.xp || 0;
      }
      // Movement points (doc 3): base + level bonus + equipment (net +/-1), never below 1.
      const cap = CAW.MOV_EQUIPMENT_CAP;
      const mov = Math.max(1, (base.mov || 1) + (CAW.MOV_LEVEL_BONUS[Math.min(piece.level || 1, 10)] || 0) + Math.max(-cap, Math.min(cap, movEq)));
      return { maxHp: hp, atk: atk, def: def, dmg: dmg, xpBonus: xpBonus, mov: mov };
    },

    /* Experience a piece is worth to whoever fells it. */
    xpValue: function (piece) {
      return (CAW.PIECES[piece.type].xp || 0) + Math.max(0, (piece.level || 1) - 1) * 2;
    },

    /* The attack and defence totals before the d20s, for a given action. */
    bases: function (battle, attacker, defender, actionId) {
      const act = (CAW.ACTIONS && CAW.ACTIONS[actionId]) || CAW.ACTIONS.strike;
      const aStats = R.stats(attacker);
      const dStats = R.stats(defender);
      const aAb = CAW.abilities.statBonus(battle, attacker);
      const dAb = CAW.abilities.statBonus(battle, defender);
      const notes = [];
      let aBase = aStats.atk + aAb.atk + DICE.initiative + act.atk;   // initiative: the attacker chose the moment
      if (act.atk) notes.push(CAW.t('{act} {n} to hit', { act: act.name, n: (act.atk > 0 ? '+' : '') + act.atk }));
      if (attacker.weak > 0) { aBase -= CAW.WEAK_PENALTY; notes.push(CAW.t('Shaken') + ' -' + CAW.WEAK_PENALTY + ' ATK'); }
      if (attacker.valor > 0) { aBase += CAW.VALOR_BONUS; notes.push(CAW.t('Valor') + ' +' + CAW.VALOR_BONUS + ' ATK'); }
      const sc = battle && battle.scenario;
      if (sc) {
        const am = sc[attacker.side], dm = sc[defender.side];
        if (am && am.atk && battle.turnCount <= (am.until || 99)) { aBase += am.atk; notes.push((sc.name || CAW.t('Scenario')) + ' ' + (am.atk > 0 ? '+' : '') + am.atk + ' ATK'); }
        var dScen = dm && dm.def && battle.turnCount <= (dm.until || 99) ? dm.def : 0;
      }
      let dBase = dStats.def + dAb.def + (dScen || 0);
      if (dScen) notes.push((sc.name || CAW.t('Scenario')) + ' ' + (dScen > 0 ? '+' : '') + dScen + ' DEF');
      // Difficulty: on the hardest levels the enemy fights better.
      const diff = battle && battle.difficulty && CAW.difficulty ? CAW.difficulty(battle.difficulty) : null;
      if (diff) {
        if (attacker.side === 'enemy' && diff.enemyAtk) { aBase += diff.enemyAtk; notes.push(diff.name + ' +' + diff.enemyAtk + ' ATK'); }
        if (defender.side === 'enemy' && diff.enemyDef) { dBase += diff.enemyDef; notes.push(diff.name + ' +' + diff.enemyDef + ' DEF'); }
      }
      if (defender.ward > 0) { dBase += CAW.WARD_BONUS; notes.push(CAW.t('Stoneskin') + ' +' + CAW.WARD_BONUS + ' DEF'); }
      if (defender.guard) { dBase += CAW.GUARD_BONUS; notes.push(CAW.t('Guarding') + ' +' + CAW.GUARD_BONUS + ' DEF'); }
      if (act.pierce) { dBase -= act.pierce; notes.push(CAW.t('{act} ignores {n} DEF', { act: act.name, n: act.pierce })); }
      // Terrain (doc 4.2): one effect per ground.
      if (battle && battle.board) {
        const td = CAW.terrain.info(battle.board, defender.r, defender.c);
        if (td.def) { dBase += td.def; notes.push(td.name + ' ' + (td.def > 0 ? '+' : '') + td.def + ' DEF'); }
        const ta = CAW.terrain.info(battle.board, attacker.r, attacker.c);
        if (ta.atk) { aBase += ta.atk; notes.push(ta.name + ' ' + (ta.atk > 0 ? '+' : '') + ta.atk + ' ATK'); }
      }
      const dmg = Math.max(act.minDmg == null ? 1 : act.minDmg, aStats.dmg + act.dmg);
      return { act: act, aStats: aStats, dStats: dStats, aAb: aAb, dAb: dAb, aBase: aBase, dBase: dBase, dmg: dmg, notes: notes };
    },

    /* Probability of each total of the war dice (exact, by convolution). */
    diceDist: function () {
      let dist = { 0: 1 };
      for (let i = 0; i < DICE.count; i++) {
        const next = {};
        Object.keys(dist).forEach(function (t) {
          for (let f = 1; f <= DICE.sides; f++) {
            const k = (+t) + f;
            next[k] = (next[k] || 0) + dist[t] / DICE.sides;
          }
        });
        dist = next;
      }
      return dist;
    },

    /* Exact hit chance for the action menu (the UI shows real numbers, GDD 7.7). */
    preview: function (battle, attacker, defender, actionId) {
      const b = R.bases(battle, attacker, defender, actionId);
      const dist = R.diceDist();
      const lo = DICE.count, hi = DICE.count * DICE.sides;
      let pHit = 0;
      Object.keys(dist).forEach(function (a) {
        Object.keys(dist).forEach(function (d) {
          const p = dist[a] * dist[d];
          let hit = b.aBase + (+a) > b.dBase + (+d);
          if ((+a) === hi) hit = true;      // all dice at their best: critical
          if ((+a) === lo) hit = false;     // all dice at 1: always fails
          if (hit) pHit += p;
        });
      });
      return {
        pHit: pHit,
        dmg: b.dmg,
        critDmg: b.dmg * 2,
        counter: b.act.counter || 1,
        stun: b.act.stun || 0,
        weaken: b.act.weaken || 0,
        killsOnHit: defender.hp <= b.dmg,
        notes: b.notes
      };
    },

    /* Resolve one attack. Pure: rolls and returns the outcome, mutates nothing. */
    duel: function (battle, attacker, defender, opts) {
      opts = opts || {};
      const rand = battle.rand || Math.random;
      const aDice = CAW.rng.dice(rand, DICE.count, DICE.sides);
      const dDice = CAW.rng.dice(rand, DICE.count, DICE.sides);
      const aRoll = aDice.total;
      const dRoll = dDice.total;
      const b = R.bases(battle, attacker, defender, opts.action);
      const act = b.act;

      const aScore = aRoll + b.aBase;
      const dScore = dRoll + b.dBase;

      const crit = aRoll === DICE.count * DICE.sides;     // all dice at their best
      const fumble = aRoll === DICE.count;                // all dice showing 1
      let hit = aScore > dScore;
      if (crit) hit = true;
      if (fumble) hit = false;

      const steal = !!(opts.steal && hit && defender.type !== 'king' && CAW.abilities.canSteal(battle, attacker));

      return {
        attacker: attacker,
        defender: defender,
        action: act,
        aRoll: aRoll,
        dRoll: dRoll,
        aFaces: aDice.faces,
        dFaces: dDice.faces,
        aScore: aScore,
        dScore: dScore,
        hit: hit,
        crit: crit,
        fumble: fumble,
        steal: steal,
        damage: hit ? (crit ? b.dmg * 2 : b.dmg) : 0,
        counter: hit ? 0 : (act.counter || 1),
        stun: hit ? (act.stun || 0) : 0,
        weaken: hit ? (act.weaken || 0) : 0,
        aMods: b.aAb,
        dMods: b.dAb,
        notes: b.notes
      };
    }
  };

  CAW.rules = R;
})(typeof window !== 'undefined' ? window : globalThis);
