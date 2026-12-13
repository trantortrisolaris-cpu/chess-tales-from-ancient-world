/* Small seeded RNG (mulberry32) so a battle can be replayed and tested. */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  CAW.rng = {
    make: function (seed) {
      let t = (seed >>> 0) || 1;
      return function () {
        t += 0x6D2B79F5;
        let r = Math.imul(t ^ (t >>> 15), 1 | t);
        r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
        return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
      };
    },
    d20: function (rand) {
      return 1 + Math.floor(rand() * 20);
    },
    /* n dice of `sides` faces: bell-curve rolls (2d6 by default) so skill beats luck. */
    dice: function (rand, n, sides) {
      const faces = [];
      let total = 0;
      for (let i = 0; i < n; i++) {
        const f = 1 + Math.floor(rand() * sides);
        faces.push(f);
        total += f;
      }
      return { total: total, faces: faces };
    },
    pick: function (list, rand) {
      return list[Math.floor(rand() * list.length)];
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
