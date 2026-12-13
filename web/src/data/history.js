/* The Chronicle: one real episode of ancient history behind every province.
 * Each entry gives a briefing (ctx), what happened (hist), its legacy, and a tactical
 * "twist" that echoes the battle on the board. Dates are given as commonly accepted;
 * where sources disagree the text says "traditionally" or "about".
 *
 *  twist: { name, desc,
 *           enemy / player: { atk, def, until }   bonus for that side until turn N
 *           extra: [{type, n}]   additional enemy pieces
 *           enemyLevel: n        levels added to the garrison
 *           ground: 'pass' | 'river' | 'walls'    chokepoint obstacles
 *           reward: gold         bonus plunder when you win
 *           enemyPotions: {id: n} }                                                    */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  CAW.HISTORY = {
    britannia: {
      title: 'The Revolt of Boudica', year: 'AD 60/61',
      ctx: 'Rome had taxed and humiliated the Iceni after King Prasutagus died. His widow Boudica was flogged and her daughters were abused. Tribes rose and burned Camulodunum, Londinium and Verulamium.',
      hist: 'The governor Suetonius Paulinus gathered his legions and chose a narrow, wooded position (traditionally somewhere along Watling Street) so the rebel host could not use its numbers. Tacitus reports that disciplined javelin volleys and a wedge advance broke the Britons, whose wagons of families blocked their own retreat. Boudica is said to have died soon after, probably by poison.',
      legacy: 'Britain stayed Roman for three more centuries, but Rome softened its tax policy and governors.',
      twist: { name: 'Narrow Ground', desc: 'A wooded pass cuts the field: only two lanes cross the middle.', ground: 'pass' }
    },
    gallia: {
      title: 'The Siege of Alesia', year: '52 BC',
      ctx: 'Vercingetorix united the Gallic tribes against Caesar. After a victory at Gergovia he withdrew to the hillfort of Alesia.',
      hist: 'Caesar answered with a double ring of fortifications: one facing the town, one facing the relief army that Gaul sent. Trapped between them, the Romans beat off a huge assault. Vercingetorix surrendered, was held for years and executed after Caesar\'s triumph.',
      legacy: 'Alesia ended organized Gallic resistance and made Gaul a Roman province.',
      twist: { name: 'Two Fronts', desc: 'The Celts are reinforced by a relief column: extra warriors on the field.', extra: [{ type: 'pawn', n: 2 }] }
    },
    iberia: {
      title: 'The Siege of Numantia', year: '133 BC',
      ctx: 'The Celtiberians of Numantia had humiliated Roman armies for twenty years from a hill town in the Spanish meseta.',
      hist: 'Scipio Aemilianus, who had destroyed Carthage, took command, retrained the demoralized troops and surrounded the town with a ring of camps and walls. After months of starvation the Numantines chose to burn their town rather than be enslaved, according to the tradition.',
      legacy: 'Numantia became a Spanish byword for stubborn resistance.',
      twist: { name: 'Besieged', desc: 'Defenders fight with the courage of the doomed: +1 ATK for the first 6 turns.', enemy: { atk: 1, until: 6 } }
    },
    latium: {
      title: 'The Sack of Rome', year: 'about 390 BC',
      ctx: 'A Gallic warband under Brennus crossed the Apennines and met a hastily raised Roman army at the river Allia.',
      hist: 'The Romans broke almost at once. The Gauls entered a nearly abandoned city while defenders held the Capitoline Hill. Tradition says the sacred geese woke the garrison when the Gauls tried a night climb, and that Rome paid a ransom in gold.',
      legacy: 'Rome never forgot: it reorganized its army and fear of the Gauls shaped Roman policy for centuries.',
      twist: { name: 'Hold the Capitol', desc: 'You fight with your back to the hill: +1 DEF for the first 6 turns.', player: { def: 1, until: 6 } }
    },
    cisalpina: {
      title: 'The Battle of the Trebia', year: '218 BC',
      ctx: 'Hannibal had crossed the Alps with his army in the first winter of the Second Punic War.',
      hist: 'He provoked the Roman consul Sempronius into crossing the freezing Trebia on an empty stomach, while a hidden force under Mago waited in a ravine. The Romans were hit in the rear and the centre was broken, though a body of legionaries cut its way out.',
      legacy: 'The first of Hannibal\'s great victories in Italy, followed by Lake Trasimene and Cannae.',
      twist: { name: 'Ambush in the Reeds', desc: 'A hidden ambush: the enemy has +1 ATK for the first 4 turns.', enemy: { atk: 1, until: 4 } }
    },
    sicilia: {
      title: 'The Siege of Syracuse', year: '213–212 BC',
      ctx: 'Syracuse sided with Carthage, and Marcellus besieged it by land and sea.',
      hist: 'Ancient writers credit Archimedes with cranes that lifted ships and with catapults of every range. The siege lasted about two years until Romans entered during a festival. Archimedes was killed against Marcellus\'s orders.',
      legacy: 'Sicily became Rome\'s granary; the story of the "claw of Archimedes" endures.',
      twist: { name: 'War Machines', desc: 'The defenders\' engines add a Rook to their lines.', extra: [{ type: 'rook', n: 1 }] }
    },
    pella: {
      title: 'The Battle of Pydna', year: '168 BC',
      ctx: 'King Perseus of Macedon faced the Roman consul Aemilius Paullus in the Third Macedonian War.',
      hist: 'The phalanx was irresistible on flat ground, but as it pushed forward over broken terrain gaps opened in its line. The Romans, with their flexible maniples, slipped into the gaps and cut the phalangites down.',
      legacy: 'Macedon was divided and later annexed: the legion had proved better than the phalanx.',
      twist: { name: 'Phalanx on Rough Ground', desc: 'The enemy is mighty at first (+1 ATK, +1 DEF) for 3 turns, then falters.', enemy: { atk: 1, def: 1, until: 3 } }
    },
    hellas: {
      title: 'Thermopylae', year: '480 BC',
      ctx: 'Xerxes I led a vast Persian army into Greece. A small Greek force held the coastal pass of Thermopylae.',
      hist: 'For two days Spartans, Thespians and Thebans stopped the Persians in a space too narrow for their numbers. Then a local, Ephialtes, revealed a mountain path. Leonidas dismissed most of the army and fought on with a rearguard, which fell.',
      legacy: 'Their sacrifice bought time for Salamis and Plataea, and became a symbol of resistance.',
      twist: { name: 'The Hot Gates', desc: 'A narrow pass: the middle of the board is blocked except for two lanes.', ground: 'pass' }
    },
    anatolia: {
      title: 'The Battle of the Granicus', year: '334 BC',
      ctx: 'Alexander crossed the Hellespont with about 40,000 men and met the satraps of Asia Minor on a river bank.',
      hist: 'Alexander led his cavalry across the river against a steep, defended bank and was nearly killed until Cleitus saved him. The Persian line collapsed and the Greek mercenaries on their side were largely destroyed.',
      legacy: 'The coast of Asia Minor was open to him, and the first of three great battles with Persia.',
      twist: { name: 'River Crossing', desc: 'A river with a few fords splits the field.', ground: 'river' }
    },
    alexandria: {
      title: 'The Alexandrine War', year: '48–47 BC',
      ctx: 'Caesar followed Pompey to Egypt and found himself drawn into the quarrel between Cleopatra and her brother Ptolemy XIII.',
      hist: 'Besieged in the palace quarter, Caesar fought in the streets and the harbour. Fires in the port spread to warehouses, and ancient authors disagree on how much of the Library was harmed. Relief arrived and the Egyptians were beaten at the Nile; Ptolemy drowned.',
      legacy: 'Cleopatra ruled with Caesar\'s backing, binding Egypt to Rome.',
      twist: { name: 'Street Fighting', desc: 'The city is a maze: closed centre, battle goes round the flanks.', ground: 'walls' }
    },
    thebes: {
      title: 'The Great Theban Revolt', year: '205–186 BC',
      ctx: 'While Ptolemy IV used native Egyptians in the army at Raphia, they became aware of their strength and the south rebelled.',
      hist: 'Native pharaohs, Hugronaphor and Ankhmakis, ruled the Thebaid for about twenty years. Ptolemy V\'s generals ended the revolt by 186 BC, though the dynasty never regained full control of Upper Egypt.',
      legacy: 'The Ptolemies began to favour native priests, a reason for decrees like the Rosetta Stone.',
      twist: { name: 'Native Uprising', desc: 'The rebels are fervent: +1 ATK and an extra spearman.', enemy: { atk: 1, until: 5 }, extra: [{ type: 'pawn', n: 1 }] }
    },
    levant: {
      title: 'The Battle of Raphia', year: '217 BC',
      ctx: 'Ptolemy IV of Egypt and Antiochus III of the Seleucids fought for Coele-Syria.',
      hist: 'It was one of the largest battles since Alexander, with about a hundred thousand men and elephants on both sides. The African elephants of Ptolemy shrank from the larger Indian elephants, but his phalanx, including native Egyptians, won the day.',
      legacy: 'Egypt kept Coele-Syria for another 17 years.',
      twist: { name: 'Elephants', desc: 'Elephants charge the line: a heavy piece joins the enemy.', extra: [{ type: 'rook', n: 1 }] }
    },
    mesopotamia: {
      title: 'The Battle of Gaugamela', year: '331 BC',
      ctx: 'Darius III chose a flat plain, levelled for chariots and cavalry, to destroy Alexander.',
      hist: 'Alexander, outnumbered, advanced obliquely so that Darius\'s left stretched thin. A gap opened and Alexander drove his cavalry wedge at the Great King, who fled. The battle was not yet over everywhere, but the Persian army broke.',
      legacy: 'The Achaemenid empire fell; Babylon opened its gates.',
      twist: { name: 'The Great King\'s Plain', desc: 'The Persians are numerous: an extra horseman rides with them.', extra: [{ type: 'knight', n: 1 }] }
    },
    media: {
      title: 'Cyrus Against Astyages', year: 'about 550 BC',
      ctx: 'Cyrus the Great, vassal king of Persia, rose against his overlord Astyages of Media.',
      hist: 'According to Herodotus, Astyages\'s general Harpagus defected, and the Median army went over to Cyrus. Cyrus took Ecbatana and merged Medes and Persians into one empire rather than destroying the Medes.',
      legacy: 'The Achaemenid empire began. Cyrus later took Lydia and Babylon.',
      twist: { name: 'Defection', desc: 'Part of the enemy wavers: they are at -1 ATK for 5 turns.', enemy: { atk: -1, until: 5 } }
    },
    persepolis: {
      title: 'The Persian Gates and the Fire of Persepolis', year: '330 BC',
      ctx: 'Alexander marched on the ceremonial capital of Persia in winter.',
      hist: 'Ariobarzanes held the mountain pass of the Persian Gates until Alexander found a path through the hills and attacked from behind. Persepolis was then looted, and a palace burned, reportedly during a drunken feast urged by the courtesan Thaïs. Ancient authors disagree on whether it was deliberate policy.',
      legacy: 'A symbol of the end of the old empire.',
      twist: { name: 'The Gates', desc: 'A defended mountain pass: the middle is closed except for two lanes.', ground: 'pass', reward: 100 }
    },
    bactria: {
      title: 'Spitamenes\' Guerrilla War', year: '329–328 BC',
      ctx: 'After Darius\'s fall, the Sogdian noble Spitamenes betrayed Bessus and then turned on Alexander.',
      hist: 'He used light horse raids, retreating into the steppe when pursued, and destroyed a Macedonian detachment near Samarkand. Alexander divided his army into columns and burned the countryside until Spitamenes was killed by his own allies.',
      legacy: 'Alexander learned how hard it is to rule where the enemy will not fight in battle.',
      twist: { name: 'Hit and Run', desc: 'Raiders on horseback: enemy gains an extra horseman.', extra: [{ type: 'knight', n: 1 }] }
    },
    sogdiana: {
      title: 'The Battle of the Jaxartes', year: '329 BC',
      ctx: 'On the Syr Darya (Jaxartes), Alexander faced Scythian horse archers across the river.',
      hist: 'He built a camp city, Alexandria Eschate, then used catapults on the bank to cover a crossing. The Scythian cavalry, hit by missiles and by Alexander\'s own horsemen, were driven off.',
      legacy: 'The northern frontier of his empire was marked here.',
      twist: { name: 'Crossing Under Fire', desc: 'A river split the field with few fords.', ground: 'river' }
    },
    tarim: {
      title: 'Ban Chao\'s Night Attack', year: 'AD 73',
      ctx: 'The Han general Ban Chao went to the Western Regions with only 36 men to win over the oasis kingdoms against the Xiongnu.',
      hist: 'When the king of Shanshan turned cold because Xiongnu envoys had arrived, Ban Chao burned their camp at night with a handful of men, and the envoys died. Shanshan submitted.',
      legacy: 'Han influence over the Silk Road oases came largely from his work.',
      twist: { name: 'Fire at Night', desc: 'A bold night attack: you gain +1 ATK for the first 4 turns.', player: { atk: 1, until: 4 } }
    },
    gobi: {
      title: 'The Battle of Mobei', year: '119 BC',
      ctx: 'Emperor Wu of Han sent two great columns, led by Wei Qing and Huo Qubing, across the Gobi against the Xiongnu.',
      hist: 'Wei Qing met the Chanyu\'s army in a sandstorm and used chariots as a circle before cavalry flanked it. The Chanyu fled. The campaign devastated the Xiongnu but also cost the Han most of its horses.',
      legacy: 'The Xiongnu were pushed north of the Gobi for a generation.',
      twist: { name: 'Sandstorm', desc: 'Blinding sand and a chariot ring: the enemy has +1 DEF for 3 turns.', enemy: { def: 1, until: 3 } }
    },
    korea: {
      title: 'The Han Conquest of Gojoseon', year: '109–108 BC',
      ctx: 'Emperor Wu sent land and sea forces against the northern Korean kingdom of Gojoseon after a dispute over envoys and trade.',
      hist: 'The Han armies were repeatedly held up at the walls of Wanggeom (probably in the Pyongyang region), but in 108 BC internal divisions led officials to kill the king and surrender. Han established four commanderies.',
      legacy: 'Chinese culture and iron spread in the peninsula; the commanderies lasted until about AD 313.',
      twist: { name: 'Fortress Walls', desc: 'A walled capital: the centre is closed, you must go round.', ground: 'walls' }
    },
    kyushu: {
      title: 'War With Kunu', year: 'about AD 247',
      ctx: 'Chinese chronicles (the Wei Zhi) describe Yamatai\'s queen Himiko and a southern rival, the king of Kunu.',
      hist: 'The two states were at war, and Wei sent a commander with a banner and a message to Himiko\'s court. The conflict ended with no fully clear result in the sources.',
      legacy: 'Our only contemporary description of early Japan comes from these notes.',
      twist: { name: 'Imperial Banner', desc: 'A Wei banner heartens you: +1 ATK and +1 DEF for 3 turns.', player: { atk: 1, def: 1, until: 3 } }
    },
    yamato: {
      title: 'After Himiko', year: 'about AD 248',
      ctx: 'Queen Himiko died and a great mound was raised for her. A male king followed, but the land fell into civil war and about a thousand died.',
      hist: 'Order came back only when the thirteen-year-old Iyo (Toyo), a kinswoman, was made queen. Chinese envoys carried gifts to her court.',
      legacy: 'The shamanic rulership of early Japan, and the roots of the Yamato state.',
      twist: { name: 'Succession War', desc: 'Rival clans fight: the enemy has an additional level of experience.', enemyLevel: 1, reward: 100 }
    }
  };

  CAW.TWIST_GROUNDS = {
    pass:  function (rows, cols) { const o = []; const r = Math.floor(rows / 2) - 1; for (let c = 0; c < cols; c++) { if (c !== Math.floor(cols / 2) - 1 && c !== Math.floor(cols / 2)) o.push({ r: r, c: c }); } return o; },
    river: function (rows, cols) { const o = []; const r = Math.floor(rows / 2) - 1; [1, 2, cols - 3, cols - 2].forEach(function (c) { o.push({ r: r, c: c }); }); return o; },
    walls: function (rows, cols) { const o = []; const r = Math.floor(rows / 2) - 1; for (let c = 2; c < cols - 2; c++) o.push({ r: r, c: c }); return o; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
