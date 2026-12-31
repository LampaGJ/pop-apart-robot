// The bus, seen from the side, driving right.
(function () {
'use strict';
const Y = '#ffd93d', S = '#74c0fc', K = '#2b2b3a', G = '#dee2e6', B = '#4d96ff', O = '#ff922b';
const box = (x, y, w, h, c, d, z, round) => ({ s: 'box', x, y, w, h, c, d, z, round });
const disc = (x, y, r, c, z, d) => ({ s: 'disc', x, y, r, c, z, d });
const as = (m, ...parts) => parts.map((p) => ({ ...p, m }));
PopApart.define({
  id: 'bus',
  name: 'Bus',
  group: 'vehicle',
  parts: [
    ...as('rubber', disc(690, 940, 100, K, -165), disc(1190, 940, 100, K, -165)),
    ...as('metal', box(900, 505, 260, 50, O, 180, 0, 20)),
    ...as('metal', box(960, 740, 960, 440, Y, 290, 0, 60)),
    ...as('glass', box(1440, 660, 30, 180, S, 220, 0, 12)),
    ...as('glass', box(590, 650, 150, 160, S, 20, 151), box(765, 650, 150, 160, S, 20, 151), box(940, 650, 150, 160, S, 20, 151), box(1115, 650, 150, 160, S, 20, 151)),
    ...as('plastic', box(875, 802, 730, 50, B, 20, 151, 16)),
    ...as('metal', box(1330, 775, 150, 320, O, 20, 151)), ...as('glass', box(1330, 700, 104, 130, S, 16, 165)),
    ...as('plastic', box(485, 920, 70, 60, G, 310), box(1435, 920, 70, 60, G, 310)),
    ...as('glass', box(490, 840, 50, 70, '#ff6b6b', 90, 80, 16), box(1430, 840, 50, 70, '#ffffff', 90, 80, 16)),
    ...as('rubber', disc(690, 940, 100, K, 165), disc(1190, 940, 100, K, 165)),
    ...as('metal', disc(690, 940, 44, G, 203, 24), disc(1190, 940, 44, G, 203, 24)),
  ],
});
})();
