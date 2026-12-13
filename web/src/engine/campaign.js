/* Campaign: gold, roster, army building and the march through the world. */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  let rid = 1;
  function newUid() { return 'r' + Date.now().toString(36) + '_' + (rid++); }

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  const C = {
    START_GOLD: 900,
    SCOUT_COST: 30,
    RELIEF_MIN_MIN: 60,       // after a defeat the homeland sends tribute...
    RELIEF_MAX_MIN: 120,      // ...after a real wait of 1 to 2 hours
    SAVE_VERSION: 4,

    /* The campaign's difficulty level (old saves count as normal). */
    diff: function (camp) { return CAW.difficulty(camp && camp.difficulty); },

    create: function (civId, seed, difficulty) {
      const diff = CAW.difficulty(difficulty);
      const owner = {};
      CAW.WORLD.provinces.forEach(function (p) { owner[p.id] = p.civ; });
      const camp = {
        v: C.SAVE_VERSION,
        civId: civId,
        difficulty: diff.id,
        gold: diff.startGold || C.START_GOLD,
        roster: [],
        armory: [],            // relics taken from enemies, waiting for a bearer
        owner: owner,          // provinceId -> civId currently holding it
        scouted: {},           // provinceId -> true once its defenders are known
        defeated: [],          // civs whose capital has fallen
        target: null,          // province being fought for
        seed: seed || (Math.floor(Math.random() * 1000000) + 1),
        result: null,
        battles: 0,
        potions: {},           // potionId -> count carried into battle
        codex: {}              // provinceId -> true once its chronicle is unlocked
      };
      camp.roster.push({ uid: newUid(), type: 'king', level: 1, xp: 0, items: [] });
      return camp;
    },

    /* ----- the world and the fog of war ----- */
    isMine: function (camp, id) { return camp.owner[id] === camp.civId; },

    ownedCount: function (camp) {
      return CAW.WORLD.provinces.filter(function (p) { return C.isMine(camp, p.id); }).length;
    },

    homeId: function (camp) { return CAW.WORLD.capitalOf(camp.civId).id; },

    /* 'owned' | 'scouted' | 'sighted' | 'hidden'
     *   owned   — yours.
     *   sighted — borders your land: you see the terrain, not the foe.
     *   scouted — you know who holds it and how strong they are.
     *   hidden  — still under the fog.                                         */
    visibility: function (camp, id) {
      if (C.isMine(camp, id)) return 'owned';
      const touches = CAW.WORLD.byId[id].adj.some(function (n) { return C.isMine(camp, n); });
      if (camp.scouted[id] && touches) return 'scouted';
      if (touches) return 'sighted';
      return 'hidden';
    },

    canAttack: function (camp, id) {
      const v = C.visibility(camp, id);
      return v === 'sighted' || v === 'scouted';
    },

    scout: function (camp, id) {
      if (C.visibility(camp, id) !== 'sighted') return { ok: false, error: CAW.t('Nothing left to learn there.') };
      if (camp.gold < C.SCOUT_COST) return { ok: false, error: CAW.t('Scouts cost {n} gold.', { n: C.SCOUT_COST }) };
      camp.gold -= C.SCOUT_COST;
      camp.scouted[id] = true;
      return { ok: true };
    },

    /* Difficulty grows with distance from your homeland. */
    hops: function (camp, id) { return CAW.WORLD.hops(C.homeId(camp), id); },

    enemyBudget: function (hops, capital, leaderless) {
      let b = 400 + Math.min(hops, 11) * 55 + (capital ? 100 : 0);
      if (leaderless) b = Math.round(b * 0.65);
      return b;
    },

    provinceBudget: function (camp, id) {
      const prov = CAW.WORLD.byId[id];
      const civ = camp.owner[id];
      const base = C.enemyBudget(C.hops(camp, id), !!prov.capital, camp.defeated.indexOf(civ) >= 0);
      return Math.round(base * C.diff(camp).budget);
    },

    /* How many relics the defenders of a province carry. Deeper and holier = more. */
    relicCount: function (hops, capital) {
      return (hops >= 2 ? 1 : 0) + (capital ? 1 : 0) + (hops >= 8 ? 1 : 0);
    },

    /* v3 saves become v4: add the potion bag and the Chronicle. */
    migrate: function (c) {
      if (!c || !c.civId || !Array.isArray(c.roster) || !c.owner || !Array.isArray(c.armory)) return null;
      if (c.v === 3) c.v = 4;
      if (c.v !== 4) return null;
      if (!c.potions) c.potions = {};
      if (!c.codex) c.codex = {};
      if (!CAW.DIFFICULTIES[c.difficulty]) c.difficulty = 'normal';
      return c;
    },

    twist: function (id) { const h = CAW.HISTORY && CAW.HISTORY[id]; return (h && h.twist) || null; },

    /* The scenario modifiers the battle engine reads (rules.bases). */
    scenarioFor: function (id) {
      const t = C.twist(id);
      if (!t) return null;
      return { name: t.name, enemy: t.enemy || null, player: t.player || null };
    },

    /* Gold the enemy carries (stealable) and potions it brings. */
    enemyPurse: function (camp, id) { return Math.round(C.provinceBudget(camp, id) * CAW.PILLAGE.purseRate); },
    playerPurse: function (camp) { return Math.min(CAW.PILLAGE.playerPurseCap, Math.round(camp.gold * CAW.PILLAGE.playerPurseRate)); },
    enemyPotions: function (camp, id) {
      const hops = C.hops(camp, id), out = {};
      const t = C.twist(id);
      if (hops >= 3) out.draught = 1;
      if (CAW.WORLD.byId[id].capital) out.restore = 1;
      if (t && t.enemyPotions) Object.keys(t.enemyPotions).forEach(function (k) { out[k] = (out[k] || 0) + t.enemyPotions[k]; });
      // Difficulty: Recruit garrisons carry one draught fewer, Centurion and Imperator one more.
      const extra = C.diff(camp).enemyPotions || 0;
      if (extra) out.draught = Math.max(0, (out.draught || 0) + extra);
      if (!out.draught) delete out.draught;
      return out;
    },

    potionCount: function (camp) { return Object.keys(camp.potions || {}).reduce(function (n, k) { return n + camp.potions[k]; }, 0); },
    buyPotion: function (camp, id) {
      const pot = CAW.POTIONS[id];
      if (!pot) return { ok: false, error: CAW.t('Unknown potion.') };
      if (camp.gold < pot.cost) return { ok: false, error: CAW.t('Not enough gold.') };
      if ((camp.potions[id] || 0) >= CAW.POTION_CAP.perType) return { ok: false, error: CAW.t('You carry enough {potion}.', { potion: pot.name }) };
      if (C.potionCount(camp) >= CAW.POTION_CAP.total) return { ok: false, error: CAW.t('Your apothecary chest is full.') };
      camp.gold -= pot.cost;
      camp.potions[id] = (camp.potions[id] || 0) + 1;
      return { ok: true };
    },

    /* The defenders of a province: stable for a given save, so scouting tells the truth.
     * Relics are carried by the strongest pieces and are only ever taken, never bought. */
    garrison: function (camp, id) {
      const hops = C.hops(camp, id);
      const prov = CAW.WORLD.byId[id];
      const owner = camp.owner[id];
      const rand = CAW.rng.make(camp.seed + hash(id));
      const tw = C.twist(id) || {};
      const lvl = Math.max(1, Math.min(5, 1 + Math.floor(hops / 4) + (tw.enemyLevel || 0) + (C.diff(camp).enemyLevel || 0)));
      const army = C.enemyArmy(owner, C.provinceBudget(camp, id), rand, { level: lvl });
      (tw.extra || []).forEach(function (x) {
        for (let i = 0; i < x.n && army.length < 16; i++) army.push({ type: x.type, level: x.type === 'pawn' ? Math.max(1, lvl - 1) : lvl });
      });

      const n = C.relicCount(hops, !!prov.capital);
      if (n > 0) {
        const own = CAW.RELIC_ORDER.filter(function (r) { return CAW.ITEMS[r].civ === owner; });
        const pool = (own.length ? own : CAW.RELIC_ORDER).slice();
        const carriers = army.slice().sort(function (a, b) {
          return CAW.PIECES[b.type].cost - CAW.PIECES[a.type].cost || (a.type === 'king' ? -1 : 1);
        });
        // the King always carries the first relic
        carriers.sort(function (a, b) { return (b.type === 'king') - (a.type === 'king'); });
        for (let i = 0; i < n && i < carriers.length && pool.length; i++) {
          const relic = pool.splice(Math.floor(rand() * pool.length), 1)[0];
          carriers[i].items = [relic];
          if (!pool.length && own.length) { /* civ ran out of its own relics: borrow */ pool.push.apply(pool, CAW.RELIC_ORDER); }
        }
      }
      return army;
    },

    garrisonRelics: function (army) {
      const out = [];
      army.forEach(function (u) { (u.items || []).forEach(function (id) { out.push({ id: id, type: u.type }); }); });
      return out;
    },

    reward: function (camp, id) {
      const t = C.twist(id);
      const base = 200 + C.hops(camp, id) * 50 + (CAW.WORLD.byId[id].capital ? 150 : 0) + ((t && t.reward) || 0);
      return Math.round(base * C.diff(camp).reward / 5) * 5;
    },

    garrisonSummary: function (army) {
      const counts = {};
      army.forEach(function (u) { counts[u.type] = (counts[u.type] || 0) + 1; });
      return counts;
    },

    count: function (camp, type) {
      return camp.roster.filter(function (r) { return r.type === type; }).length;
    },

    hire: function (camp, type) {
      const base = CAW.PIECES[type];
      if (!base) return { ok: false, error: CAW.t('Unknown unit.') };
      if (type === 'king' && C.count(camp, 'king') >= CAW.LIMITS.maxKings) {
        return { ok: false, error: CAW.t('Only one King may march.') };
      }
      if (type === 'queen' && C.count(camp, 'queen') >= CAW.LIMITS.maxQueens) {
        return { ok: false, error: CAW.t('Only one Queen may march.') };
      }
      if (type === 'pawn' && C.count(camp, 'pawn') >= CAW.LIMITS.maxPawns) {
        return { ok: false, error: CAW.t('Eight Pawns is the limit.') };
      }
      if (camp.roster.length >= CAW.LIMITS.maxPieces) {
        return { ok: false, error: CAW.t('The army is full ({n} pieces).', { n: CAW.LIMITS.maxPieces }) };
      }
      if (camp.gold < base.cost) return { ok: false, error: CAW.t('Not enough gold.') };
      camp.gold -= base.cost;
      const entry = { uid: newUid(), type: type, level: 1, xp: 0, items: [] };
      camp.roster.push(entry);
      return { ok: true, entry: entry };
    },

    /* Gold buys ordinary gear only. Relics can never be bought. */
    buyItem: function (camp, rosterUid, itemId) {
      const r = camp.roster.find(function (x) { return x.uid === rosterUid; });
      const it = CAW.ITEMS[itemId];
      if (!r || !it) return { ok: false, error: CAW.t('Unknown item.') };
      if (it.kind !== 'gear') return { ok: false, error: CAW.t('Relics are not for sale — take them from your enemies.') };
      if (it.only && it.only.indexOf(r.type) < 0) return { ok: false, error: CAW.t('{item} does not suit a {p}.', { item: it.name, p: CAW.PIECES[r.type].name }) };
      if (C.itemsOfKind(r, 'gear').length >= CAW.LIMITS.maxGear) {
        return { ok: false, error: CAW.t('That piece already carries gear.') };
      }
      if (camp.gold < it.cost) return { ok: false, error: CAW.t('Not enough gold.') };
      camp.gold -= it.cost;
      r.items.push(itemId);
      return { ok: true };
    },

    itemsOfKind: function (r, kind) {
      return (r.items || []).filter(function (id) { return CAW.ITEMS[id] && CAW.ITEMS[id].kind === kind; });
    },

    /* Hand a relic from the armory to a piece. A relic it already carries goes back to the armory. */
    equipRelic: function (camp, rosterUid, relicId) {
      const r = camp.roster.find(function (x) { return x.uid === rosterUid; });
      const at = camp.armory.indexOf(relicId);
      if (!r || at < 0) return { ok: false, error: CAW.t('That relic is not in your armory.') };
      const old = C.itemsOfKind(r, 'relic');
      old.forEach(function (id) { r.items.splice(r.items.indexOf(id), 1); camp.armory.push(id); });
      camp.armory.splice(camp.armory.indexOf(relicId), 1);
      r.items.push(relicId);
      return { ok: true, swapped: old.length > 0 };
    },

    unequipRelic: function (camp, rosterUid) {
      const r = camp.roster.find(function (x) { return x.uid === rosterUid; });
      if (!r) return { ok: false, error: CAW.t('No such piece.') };
      const rel = C.itemsOfKind(r, 'relic');
      if (!rel.length) return { ok: false, error: CAW.t('No relic to remove.') };
      rel.forEach(function (id) { r.items.splice(r.items.indexOf(id), 1); camp.armory.push(id); });
      return { ok: true };
    },

    dismiss: function (camp, rosterUid) {
      const r = camp.roster.find(function (x) { return x.uid === rosterUid; });
      if (!r) return { ok: false, error: CAW.t('No such piece.') };
      if (r.type === 'king') return { ok: false, error: CAW.t('A King cannot be dismissed.') };
      C.itemsOfKind(r, 'relic').forEach(function (id) { camp.armory.push(id); });   // relics are never thrown away
      camp.roster = camp.roster.filter(function (x) { return x.uid !== rosterUid; });
      return { ok: true };
    },

    armyValue: function (camp) {
      return camp.roster.reduce(function (s, r) { return s + (CAW.PIECES[r.type] ? CAW.PIECES[r.type].cost : 0); }, 0);
    },

    enemyArmy: function (civId, budget, rand, opts) {
      opts = opts || {};
      const lvl = opts.level || 1;
      const lv = function (t) { return t === 'pawn' ? Math.max(1, lvl - 1) : lvl; };
      const list = [{ type: 'king', level: lvl }];
      let left = budget;

      if (left >= 120) {
        list.push({ type: 'queen', level: lvl });
        left -= 120;
      }

      const pool = [
        { t: 'knight', w: 3 },
        { t: 'bishop', w: 2.4 },
        { t: 'rook', w: 2.4 },
        { t: 'pawn', w: 3 },
        { t: 'pawn', w: 2 }
      ];
      let pawns = 0, guard = 0;

      while (guard++ < 40 && list.length < CAW.LIMITS.maxPieces) {
        const options = pool.filter(function (o) {
          return CAW.PIECES[o.t].cost <= left && !(o.t === 'pawn' && pawns >= CAW.LIMITS.maxPawns);
        });
        if (!options.length) break;
        const total = options.reduce(function (s, o) { return s + o.w; }, 0);
        let roll = rand() * total;
        let chosen = options[options.length - 1];
        for (const o of options) {
          roll -= o.w;
          if (roll <= 0) { chosen = o; break; }
        }
        list.push({ type: chosen.t, level: lv(chosen.t) });
        left -= CAW.PIECES[chosen.t].cost;
        if (chosen.t === 'pawn') pawns++;
      }
      return list;
    },

    /* ----- recovery after a defeat -----
     * Losing costs you the fallen, but your homeland does not abandon you: after a real-time
     * wait of 1-2 hours it sends tribute — enough to rebuild, never enough to make losing pay. */
    reliefAmount: function (camp, lostValue) {
      const raw = (150 + Math.round(lostValue * 0.6) + 25 * C.ownedCount(camp)) * C.diff(camp).relief;
      return Math.max(200, Math.min(1000, Math.round(raw / 5) * 5));
    },

    scheduleRelief: function (camp, lostValue, now) {
      now = now == null ? Date.now() : now;
      const rand = CAW.rng.make(camp.seed + camp.battles * 7919);
      const waitMin = C.RELIEF_MIN_MIN + Math.floor(rand() * (C.RELIEF_MAX_MIN - C.RELIEF_MIN_MIN + 1));
      const amount = C.reliefAmount(camp, lostValue);
      const readyAt = now + waitMin * 60000;
      if (camp.relief) {
        // another defeat while tribute is on its way: the tribute grows, and you wait for the later date
        camp.relief.amount += amount;
        camp.relief.readyAt = Math.max(camp.relief.readyAt, readyAt);
      } else {
        camp.relief = { amount: amount, readyAt: readyAt, startedAt: now };
      }
      return { amount: camp.relief.amount, readyAt: camp.relief.readyAt, waitMin: waitMin };
    },

    reliefStatus: function (camp, now) {
      now = now == null ? Date.now() : now;
      const r = camp.relief;
      if (!r) return { pending: false, ready: false, msLeft: 0, amount: 0, progress: 1 };
      const msLeft = Math.max(0, r.readyAt - now);
      const span = Math.max(1, r.readyAt - r.startedAt);
      return { pending: true, ready: msLeft === 0, msLeft: msLeft, amount: r.amount, progress: Math.min(1, 1 - msLeft / span) };
    },

    collectRelief: function (camp, now) {
      const st = C.reliefStatus(camp, now);
      if (!st.pending) return { ok: false, error: CAW.t('No tribute is on its way.') };
      if (!st.ready) return { ok: false, error: CAW.t('The tribute has not arrived yet.') };
      camp.gold += st.amount;
      camp.relief = null;
      return { ok: true, amount: st.amount };
    },

    /* Everything the battle screens need to know about fighting for a province. */
    groundFor: function (id, rows, cols, base) {
      const t = C.twist(id);
      if (!t || !t.ground || !CAW.TWIST_GROUNDS[t.ground]) return base;
      return base.concat(CAW.TWIST_GROUNDS[t.ground](rows, cols));
    },
    battleConfig: function (camp, id) {
      const prov = CAW.WORLD.byId[id];
      const civ = camp.owner[id];
      const cfg = CAW.CIVS[civ].battle || {};
      return {
        prov: prov,
        enemyCiv: civ,
        rows: cfg.rows || 8,
        cols: cfg.cols || 8,
        obstacles: C.groundFor(id, cfg.rows || 8, cfg.cols || 8, cfg.obstacles || []),
        terrain: prov.terrain || CAW.CIVS[civ].terrain || 'grass'
      };
    },

    /* The battlefield of a province: same seed as the battle, so the deployment screen shows
     * exactly the ground you will fight on. */
    terrainFor: function (camp, id) {
      const cfg = C.battleConfig(camp, id);
      const seed = camp.seed + hash(id) + camp.battles * 104729;
      return CAW.terrain.generate(cfg.rows, cfg.cols, cfg.terrain, CAW.rng.make(seed ^ 0x5bd1e995), cfg.obstacles);
    },

    startBattle: function (camp, id, playerDeploy) {
      if (!C.canAttack(camp, id)) return null;
      const cfg = C.battleConfig(camp, id);
      camp.target = id;
      camp.scouted[id] = true;           // you learn who they are by meeting them
      return CAW.battle.create({
        playerCiv: camp.civId,
        enemyCiv: cfg.enemyCiv,
        playerArmy: camp.roster.map(function (r) {
          return { uid: r.uid, type: r.type, level: r.level, xp: r.xp, items: r.items.slice() };
        }),
        enemyArmy: C.garrison(camp, id),
        seed: camp.seed + hash(id) + camp.battles * 104729,
        stage: C.hops(camp, id),
        province: id,
        rows: cfg.rows,
        cols: cfg.cols,
        obstacles: cfg.obstacles,
        terrain: cfg.terrain,
        terrainMap: C.terrainFor(camp, id),
        playerDeploy: playerDeploy,
        scenario: C.scenarioFor(id),
        playerPurse: C.playerPurse(camp),
        enemyPurse: C.enemyPurse(camp, id),
        playerPotions: camp.potions,
        enemyPotions: C.enemyPotions(camp, id),
        difficulty: C.diff(camp).id,
        capital: !!cfg.prov.capital && camp.defeated.indexOf(cfg.enemyCiv) === -1
      });
    },

    /* Fold the battle's survivors back into the roster, pay out, move the frontier. */
    resolve: function (camp, battle, now) {
      camp.battles++;
      const won = battle.status === 'won';
      const id = camp.target || battle.province;
      const prov = CAW.WORLD.byId[id];
      const survivors = {};
      battle.pieces.forEach(function (p) {
        if (p.side === 'player' && p.hp > 0) survivors[p.uid] = p;
      });

      // Relics: anything carried at the start that is neither on a survivor, in the raid stash,
      // nor wrested from the enemy is lost. Raid loot is kept even in defeat.
      const stash = battle.loot ? battle.loot.player : { gold: 0, relics: [] };
      const have = {};
      Object.keys(survivors).forEach(function (u) { C.itemsOfKind(survivors[u], 'relic').forEach(function (id) { have[u + ':' + id] = true; }); });
      const lostRelics = [];
      let lostValue = 0;
      (battle.startRelics || []).forEach(function (x) {
        const kept = have[x.uid + ':' + x.id] || stash.relics.indexOf(x.id) >= 0;
        if (!kept) {
          // it may have changed hands inside the army; count it as kept if any survivor holds it
          const anywhere = Object.keys(survivors).some(function (u) { return C.itemsOfKind(survivors[u], 'relic').indexOf(x.id) >= 0; });
          if (!anywhere) lostRelics.push({ id: x.id, type: 'relic' });
        }
      });
      camp.roster.forEach(function (r) {
        if (survivors[r.uid]) return;
        lostValue += CAW.PIECES[r.type].cost + (r.items || []).reduce(function (n, id) { return n + ((CAW.ITEMS[id] && CAW.ITEMS[id].cost) || 0); }, 0);
      });
      const plunder = [];
      if (won) {
        battle.pieces.forEach(function (p) {
          if (p.side !== 'enemy') return;
          C.itemsOfKind(p, 'relic').forEach(function (id) { plunder.push({ id: id, type: p.type }); });
        });
        plunder.forEach(function (x) { camp.armory.push(x.id); });
      }
      stash.relics.forEach(function (id) { camp.armory.push(id); });
      const stolenGold = stash.gold || 0;
      const robbedGold = battle.loot ? battle.loot.enemy.gold : 0;
      camp.gold = Math.max(0, camp.gold + stolenGold - robbedGold);
      // unused potions go home; used ones are spent
      camp.potions = Object.assign({}, battle.potions ? battle.potions.player : camp.potions);
      Object.keys(camp.potions).forEach(function (k) { if (!(camp.potions[k] > 0)) delete camp.potions[k]; });
      const potionsUsed = battle.potionUse ? battle.potionUse.player : 0;
      camp.codex = camp.codex || {};
      camp.codex[id] = true;

      camp.roster = camp.roster
        .filter(function (r) { return survivors[r.uid]; })
        .map(function (r) {
          const p = survivors[r.uid];
          return { uid: r.uid, type: p.type, level: p.level, xp: p.xp, items: p.items.slice() };
        });

      if (won) {
        const reward = C.reward(camp, id);
        const enemyCiv = battle.enemyCiv;
        camp.gold += reward;
        camp.owner[id] = camp.civId;
        let civDefeated = false;
        if (prov.capital && enemyCiv !== camp.civId && camp.defeated.indexOf(enemyCiv) === -1) {
          camp.defeated.push(enemyCiv);
          civDefeated = true;
        }
        const rivals = CAW.CIV_ORDER.filter(function (c) { return c !== camp.civId; });
        camp.result = {
          won: true,
          reward: reward,
          enemyCiv: enemyCiv,
          provId: id,
          provName: prov.name,
          capital: !!prov.capital,
          civDefeated: civDefeated,
          endReason: battle.endReason,
          plunder: plunder,
          stolenGold: stolenGold, robbedGold: robbedGold, stashRelics: stash.relics.slice(), potionsUsed: potionsUsed,
          lostRelics: lostRelics,
          campaignComplete: rivals.every(function (c) { return camp.defeated.indexOf(c) >= 0; }),
          survivors: camp.roster.length
        };
      } else {
        // A real defeat (not a deadlock): the homeland will send tribute.
        const relief = battle.status === 'lost' ? C.scheduleRelief(camp, lostValue, now) : null;
        camp.result = {
          won: false,
          relief: relief,
          draw: battle.status === 'draw',
          enemyCiv: battle.enemyCiv,
          provId: id,
          provName: prov.name,
          survivors: camp.roster.length,
          lostRelics: lostRelics,
          stolenGold: stolenGold, robbedGold: robbedGold, stashRelics: stash.relics.slice(), potionsUsed: potionsUsed,
          endReason: battle.endReason,
          kingFell: !camp.roster.some(function (r) { return r.type === 'king'; })
        };
      }
      camp.target = null;
      return camp.result;
    }
  };

  CAW.campaign = C;
})(typeof window !== 'undefined' ? window : globalThis);
