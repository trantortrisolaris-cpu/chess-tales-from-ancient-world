/* The ancient world: real geography (lon/lat), provinces and their borders.
 * Coastlines are hand-simplified; everything is data so the map can be reshaped freely. */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  /* Map window in degrees and its SVG size. y is stretched ~1.24x (a Mercator-ish look at 35°N). */
  const W = { lon0: -12, lon1: 148, lat0: 8, lat1: 62, width: 1000, height: 420 };
  W.x = function (lon) { return +(((lon - W.lon0) / (W.lon1 - W.lon0)) * W.width).toFixed(1); };
  W.y = function (lat) { return +(((W.lat1 - lat) / (W.lat1 - W.lat0)) * W.height).toFixed(1); };

  /* ---------------------------------------------------------------- coastlines */
  const OLD_WORLD = [
    // North Africa (Mediterranean shore, west to east)
    [-5.6,35.9],[-2,35.1],[3,36.8],[10,37.2],[11,33.5],[15,32.2],[18,30.3],[20,32.2],[23,32.7],[25,31.7],[29.9,31.1],[32.3,31.3],[34.2,31.3],
    // Levant and Anatolia
    [35,33],[36,35.5],[36.2,36.7],[34,36.2],[32,36.1],[30,36.3],[28,36.7],[27,37.8],[26.3,39.2],[26.3,40.2],
    // Thrace, Aegean, Greece
    [26,40.8],[24,40.9],[23.8,40],[22.9,40.6],[22.8,39.3],[24,38.2],[23,36.6],[22.4,36.5],[21.7,37],[21.2,38.2],[20.2,39.4],
    // Adriatic and Italy
    [19.5,41.8],[18.5,42.5],[16,43.5],[13.8,44.9],[12.3,45.4],[12.3,44.2],[13.6,43.5],[14.2,42],[16.2,41.9],[18.5,40.2],[17,40.5],[16.5,39.7],[17.1,38.9],[16,37.9],[15.7,38.4],[15.6,40],[14.2,40.8],[12.4,41.5],[10.5,43],
    // Riviera, Spain, Atlantic coast
    [9,44.4],[7.5,43.8],[4.8,43.4],[3.1,43.1],[3.2,42],[0.8,41],[-0.3,39.5],[0,38.8],[-0.7,37.6],[-2.2,36.8],[-4.4,36.7],[-5.6,36],
    [-6.3,36.5],[-7.4,37.2],[-8.9,37],[-9.5,38.7],[-8.9,40.5],[-8.8,42.1],[-9.3,43],[-8,43.7],[-4,43.4],[-1.8,43.4],[-1.2,44.5],[-1.2,46],[-2.5,47.2],[-4.5,47.9],[-4.7,48.6],[-1.6,48.7],[-1.5,49.6],[0.2,49.5],[1.6,50.2],[3.2,51.2],[4.5,52.6],[5,53.3],[8.5,53.6],[8.8,54.9],[8.2,56.8],[10.5,57.7],
    // Norway, then the northern edge (off-map)
    [8,58.1],[5.5,59],[5,62],[5,70],[150,70],
    // Pacific coast: Siberia, Manchuria, Korea
    [150,48],[140,48],[135,43],[131,42.5],[129.5,41],[129.4,37],[129,35.2],[126.5,34.5],[126.8,35.8],[126.5,37.7],[125,38.5],[124.7,39.7],[121.5,39],[122,40.5],[121,40.9],[118,39],[118.9,37.5],[122.5,37.3],[120,36],[120.6,34.5],[121.9,31.5],[122,30],[121,28],[119,25.5],[116.5,23],[113.5,22],[110.5,21],[108.5,21.5],[106.7,20.5],[105.7,19],[108.5,16],[109,13],[109.3,11.5],[107,10.4],[105,8.6],[104.8,10.3],[103,11],[100.5,13.4],[99.5,10],[100.4,7],[103.5,1.5],[101,3],[98.5,8],[98.3,10],[98.5,14],[97.5,16.5],[94.5,16],[94,19],[92,21.5],[90.5,22],[88,21.5],[86.5,20.2],[85,19.5],[82.3,16.8],[80.2,15.4],[80.3,13],[79.8,10.3],[78.5,8.8],[77.5,8.1],[76.3,9.8],[75,12.5],[74.1,15.4],[72.8,19],[72.8,21],[70.8,20.8],[69,22.3],[68.3,23.7],[67.3,24.8],[66.5,25.3],[63.5,25.2],[61.6,25.2],[58,25.6],[57,27],[56.4,27.1],[54.5,26.7],[52.5,27.5],[51,29],[50.1,30.1],[48.5,30],[48,29.9],[48.4,28.6],[50,26.5],[50.8,24.9],[51.6,24.2],[54,24.2],[56,25.6],[56.3,26.3],[56.8,24.5],[58.7,23.5],[59.8,22.3],[58.5,20.5],[55.5,17.7],[52.2,16],[49,14.6],[45,12.8],[43.3,12.8],
    // Red Sea, Sinai, Horn of Africa, Atlantic Africa
    [42.7,14.5],[42.9,16.5],[41.1,19.5],[39,22],[37.2,25.2],[35.2,28],[34.9,29.5],[34.3,27.8],[32.6,29.9],[33.8,27.2],[35.5,24],[37.2,21],[38.5,18],[39.5,15.5],[41.6,13.3],[43.1,12.2],[44,10.5],[51.2,11.8],[51,5],[51,2],[-10,2],[-17,14.7],[-16.5,19],[-17,21],[-14.5,26.5],[-12.5,28],[-9.8,30],[-9.5,32],[-8,33.6],[-6.8,34]
  ];

  const WATER_HOLES = {
    blackSea: [[28,41.2],[29.2,41.2],[31.5,41.1],[34,42],[36.5,41.3],[38.5,40.9],[41.5,41.5],[41.5,42.5],[40,43.5],[37.5,44.7],[38,46],[35.5,45.3],[33.5,44.6],[32.5,45.5],[31.5,46.6],[30,45.5],[28.7,44],[28,42]],
    caspian: [[47,45],[50,46.8],[53,45.5],[51,44],[53,41],[53.8,39],[54,37],[51,36.7],[49,37.5],[49,39.5],[48,42],[47,43.5]],
    baltic: [[10.7,54.2],[14,54],[19.5,54.4],[21,56],[21,57.5],[23.5,59.4],[28,60],[30,60.1],[26,60.5],[24,60],[21.5,61],[21.5,63.5],[25,65.2],[24,65.8],[21.5,65],[18.5,62.5],[17.2,60.7],[18.8,59.5],[16.8,57],[14.5,56],[12.6,56.1],[11,58],[10.6,57.5],[11.8,56]]
  };

  const ISLANDS = {
    britain: [[-5.7,50.1],[-3.5,50.3],[-1.2,50.7],[1.4,51.2],[1.7,52.7],[0.2,53.2],[-0.1,54.2],[-1.6,55.6],[-2.1,57],[-1.8,57.7],[-3.5,58.6],[-5,58.6],[-6.2,57.5],[-5.6,56],[-4.8,55],[-3,54.8],[-3,53.4],[-4.5,53.3],[-4.2,52.4],[-5.2,51.8],[-3.2,51.4],[-4.2,51.1]],
    ireland: [[-6,52.2],[-6.1,53.5],[-5.6,54.5],[-7.2,55.2],[-8.7,54.3],[-10,53.5],[-9.8,52.2],[-8.5,51.6],[-6.4,52.1]],
    sicily: [[12.4,38],[15.6,38.2],[15.1,36.7],[12.5,37.6]],
    sardinia: [[8.2,41],[9.7,41.1],[9.7,39.2],[8.5,39]],
    corsica: [[8.6,42.9],[9.5,43],[9.4,41.4],[8.8,41.6]],
    crete: [[23.5,35.4],[26.3,35.3],[26,35],[23.7,35.1]],
    cyprus: [[32.3,35],[34.6,35.6],[33.9,34.8],[32.7,34.6]],
    honshu: [[130.9,34.2],[132.5,35.4],[135.2,35.6],[136,36.2],[136.8,37.3],[138.5,37.5],[139.7,39.7],[140,41.2],[141.5,41.4],[141.8,39.5],[141,38],[140.8,36.2],[140.4,35.3],[139.7,35],[138.5,34.7],[137,34.6],[136.8,34.2],[135.5,33.5],[135.1,34.5],[133,34.4]],
    kyushu: [[129.8,33.2],[130.5,33.9],[131.8,33.6],[131.5,32],[131,31.2],[130.2,31.3],[129.8,32.5]],
    shikoku: [[132.5,33.5],[134.4,34.2],[134.6,33.5],[133,32.8]],
    hokkaido: [[140,42],[141.2,43.3],[143.2,42.9],[145.4,43.3],[144,42],[141.5,42.5]]
  };

  /* Terrain washes painted under the fog (lon/lat ellipses: [lon, lat, rx, ry]). */
  const REGIONS = [
    { kind: 'desert', e: [[10, 25, 22, 6], [25, 24, 10, 5], [-2, 24, 9, 4], [44, 25, 10, 7], [52, 33, 6, 3], [95, 41, 14, 4], [64, 29, 6, 3]] },
    { kind: 'forest', e: [[10, 52, 8, 3], [-1, 47, 4, 3], [26, 53, 12, 3], [138, 38, 3, 4], [125, 46, 8, 3], [80, 56, 30, 4]] }
  ];

  /* Mountain chains: each is a list of [lon, lat] points, drawn as little peaks. */
  const MOUNTAINS = [
    [[7,46.2],[9.5,46.6],[12,46.7],[14.5,46.5]],             // Alps
    [[-1.8,42.8],[0.5,42.7],[2.6,42.5]],                     // Pyrenees
    [[39,43],[42.5,42.6],[46,42],[47.5,41.5]],               // Caucasus
    [[43,37.5],[45.5,35.5],[47.5,33.5],[50,31.5],[52.5,30]], // Zagros
    [[34,37.2],[37,38.2],[40,38.5]],                         // Taurus
    [[66,36.5],[69,36.5],[72,37.5],[75,38]],                 // Hindu Kush / Pamir
    [[78,35],[84,29.5],[90,28],[96,28.5]],                   // Himalaya
    [[76,42.5],[82,42],[88,43]],                             // Tian Shan
    [[21,42],[22.5,40.2]],                                   // Pindus
    [[137.6,36.2],[138.2,35.5],[139.2,36.6]]                 // Japanese Alps
  ];

  const RIVERS = [
    { name: 'Nile', pts: [[32,31.4],[31.2,30],[31,27],[32.6,25.5],[32.8,23],[31.6,19],[33,15],[32.5,10]] },
    { name: 'Euphrates', pts: [[38,37],[39.5,35.5],[42,34.5],[44,32.5],[47,31]] },
    { name: 'Tigris', pts: [[40,38],[42.5,36.3],[44.3,33.3],[47,31]] },
    { name: 'Danube', pts: [[9,48],[14,48.3],[19,47.5],[23,44],[27,44.5],[29.5,45.2]] },
    { name: 'Rhine', pts: [[9.3,47.5],[7.6,48.5],[8.4,50],[6.8,51.5],[4.3,52]] },
    { name: 'Tiber', pts: [[12.3,43.6],[12.5,42.2],[12.3,41.7]] },
    { name: 'Indus', pts: [[75,35],[73,32],[70.5,28],[67.8,24.3]] },
    { name: 'Oxus', pts: [[72,37.3],[68,38],[64,40.5],[61,43]] },
    { name: 'Yellow River', pts: [[96,35.5],[103,36],[108,40],[112,35],[118,37.7]] }
  ];

  const SEAS = [
    { t: 'Mare Nostrum', lon: 16, lat: 34.2 },
    { t: 'Atlantic Ocean', lon: -8, lat: 45 },
    { t: 'Pontus Euxinus', lon: 34.5, lat: 43 },
    { t: 'Red Sea', lon: 38.3, lat: 20.5 },
    { t: 'Indian Ocean', lon: 70, lat: 13 },
    { t: 'Sea of Japan', lon: 133, lat: 41 },
    { t: 'Pacific', lon: 143.5, lat: 32 }
  ];

  /* ---------------------------------------------------------------- provinces */
  /* terrain: grass | desert | forest | hills — the battlefield dressing.
   * capital: taking it topples the civilization. */
  const P = [
    { id: 'britannia', lbl: 'n', name: 'Britannia',     civ: 'celts',   lon: -2,   lat: 53,   terrain: 'forest' },
    { id: 'gallia', lbl: 'w',    name: 'Gallia',        civ: 'celts',   lon: 2.5,  lat: 47.2, terrain: 'forest', capital: true },
    { id: 'iberia', lbl: 's',    name: 'Celtiberia',    civ: 'celts',   lon: -4,   lat: 40.6, terrain: 'hills' },

    { id: 'latium', lbl: 'w',    name: 'Latium',        civ: 'rome',    lon: 12.6, lat: 42,   terrain: 'grass',  capital: true },
    { id: 'cisalpina', lbl: 'n', name: 'Cisalpina',     civ: 'rome',    lon: 10,   lat: 45,   terrain: 'grass' },
    { id: 'sicilia', lbl: 's',   name: 'Sicilia',       civ: 'rome',    lon: 14,   lat: 37.6, terrain: 'hills' },

    { id: 'pella', lbl: 'n',     name: 'Macedon',       civ: 'macedon', lon: 22,   lat: 40.8, terrain: 'hills',  capital: true },
    { id: 'hellas', lbl: 's',    name: 'Hellas',        civ: 'macedon', lon: 22.4, lat: 38.2, terrain: 'hills' },
    { id: 'anatolia', lbl: 'n',  name: 'Anatolia',      civ: 'macedon', lon: 32.5, lat: 39.2, terrain: 'grass' },

    { id: 'alexandria', lbl: 's',name: 'Alexandria',    civ: 'egypt',   lon: 29.9, lat: 31,   terrain: 'desert', capital: true },
    { id: 'thebes', lbl: 's',    name: 'Thebes',        civ: 'egypt',   lon: 32.6, lat: 25.6, terrain: 'desert' },
    { id: 'levant', lbl: 'e',    name: 'Levant',        civ: 'egypt',   lon: 36.4, lat: 33.4, terrain: 'desert' },

    { id: 'mesopotamia', lbl: 's',name:'Mesopotamia',   civ: 'persia',  lon: 44,   lat: 34,   terrain: 'desert' },
    { id: 'media', lbl: 'n',     name: 'Media',         civ: 'persia',  lon: 48.5, lat: 36.5, terrain: 'hills' },
    { id: 'persepolis', lbl: 's',name: 'Persepolis',    civ: 'persia',  lon: 53,   lat: 30,   terrain: 'desert', capital: true },
    { id: 'bactria', lbl: 's',   name: 'Bactria',       civ: 'persia',  lon: 64,   lat: 36.5, terrain: 'hills' },
    { id: 'sogdiana', lbl: 'n',  name: 'Sogdiana',      civ: 'persia',  lon: 71,   lat: 40.5, terrain: 'grass' },
    { id: 'tarim', lbl: 's',     name: 'Tarim Basin',   civ: 'persia',  lon: 88,   lat: 40.5, terrain: 'desert' },

    { id: 'gobi', lbl: 'n',      name: 'Gobi Steppe',   civ: 'japan',   lon: 106,  lat: 40.5, terrain: 'grass' },
    { id: 'korea', lbl: 'n',     name: 'Joseon',        civ: 'japan',   lon: 126.8,lat: 37.4, terrain: 'forest' },
    { id: 'kyushu', lbl: 's',    name: 'Kyushu',        civ: 'japan',   lon: 131,  lat: 33,   terrain: 'forest' },
    { id: 'yamato', lbl: 'e',    name: 'Yamato',        civ: 'japan',   lon: 136.2,lat: 35.4, terrain: 'forest', capital: true }
  ];

  const EDGES = [
    ['britannia','gallia'], ['gallia','iberia'], ['gallia','cisalpina'], ['cisalpina','latium'], ['latium','sicilia'],
    ['cisalpina','pella'], ['latium','pella'], ['sicilia','hellas'], ['sicilia','alexandria'],
    ['pella','hellas'], ['pella','anatolia'], ['hellas','anatolia'], ['hellas','alexandria'],
    ['anatolia','levant'], ['anatolia','mesopotamia'], ['levant','alexandria'], ['levant','thebes'], ['alexandria','thebes'], ['levant','mesopotamia'],
    ['mesopotamia','media'], ['mesopotamia','persepolis'], ['media','persepolis'], ['media','bactria'], ['persepolis','bactria'],
    ['bactria','sogdiana'], ['sogdiana','tarim'], ['tarim','gobi'], ['gobi','korea'], ['korea','kyushu'], ['kyushu','yamato']
  ];

  const byId = {};
  P.forEach(function (p) {
    p.x = W.x(p.lon); p.y = W.y(p.lat); p.adj = []; byId[p.id] = p;
  });
  EDGES.forEach(function (e) { byId[e[0]].adj.push(e[1]); byId[e[1]].adj.push(e[0]); });

  function poly(pts) {
    return 'M' + pts.map(function (q) { return W.x(q[0]) + ',' + W.y(q[1]); }).join('L') + 'Z';
  }

  CAW.WORLD = {
    win: W,
    provinces: P,
    edges: EDGES,
    byId: byId,
    capitalOf: function (civ) { return P.find(function (p) { return p.civ === civ && p.capital; }); },
    seas: SEAS.map(function (s) { return { t: s.t, x: W.x(s.lon), y: W.y(s.lat) }; }),
    /* Land path (a single SVG path; water holes use even-odd fill). */
    landPath: poly(OLD_WORLD) + Object.keys(WATER_HOLES).map(function (k) { return poly(WATER_HOLES[k]); }).join(''),
    islandPath: Object.keys(ISLANDS).map(function (k) { return poly(ISLANDS[k]); }).join(''),
    regions: REGIONS.map(function (r) {
      return { kind: r.kind, e: r.e.map(function (q) { return { x: W.x(q[0]), y: W.y(q[1]), rx: q[2] * (W.width / (W.lon1 - W.lon0)), ry: q[3] * (W.height / (W.lat1 - W.lat0)) }; }) };
    }),
    mountains: MOUNTAINS.map(function (line) {
      // Interpolate small peaks along each chain.
      const out = [];
      for (let i = 0; i < line.length - 1; i++) {
        const a = line[i], b = line[i + 1];
        const steps = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.4));
        for (let s = 0; s < steps; s++) {
          const t = s / steps;
          out.push({ x: W.x(a[0] + (b[0] - a[0]) * t), y: W.y(a[1] + (b[1] - a[1]) * t) + ((i + s) % 2 ? 2 : -1) });
        }
      }
      const last = line[line.length - 1];
      out.push({ x: W.x(last[0]), y: W.y(last[1]) });
      return out;
    }),
    rivers: RIVERS.map(function (r) {
      return 'M' + r.pts.map(function (q) { return W.x(q[0]) + ',' + W.y(q[1]); }).join('L');
    }),

    /* Graph distance between two provinces (breadth-first). */
    hops: function (from, to) {
      const seen = {}; seen[from] = 0;
      const queue = [from];
      while (queue.length) {
        const id = queue.shift();
        if (id === to) return seen[id];
        byId[id].adj.forEach(function (n) { if (seen[n] == null) { seen[n] = seen[id] + 1; queue.push(n); } });
      }
      return 99;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
