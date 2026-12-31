// The car, seen from the side, driving right.
(function () {
'use strict';
const R = '#ff6b6b', S = '#74c0fc', Y = '#ffd93d', K = '#2b2b3a', G = '#dee2e6';
const box = (x, y, w, h, c, d, z, round) => ({ s: 'box', x, y, w, h, c, d, z, round });
const disc = (x, y, r, c, z, d) => ({ s: 'disc', x, y, r, c, z, d });
const poly = (x, y, pts, c, d, z) => ({ s: 'poly', x, y, pts, c, d, z });
const as = (m, ...parts) => parts.map((p) => ({ ...p, m }));
PopApart.define({
  id: 'car',
  name: 'Car',
  group: 'vehicle',
  parts: [
    ...as('rubber', disc(720, 940, 100, K, -160), disc(1200, 940, 100, K, -160)),
    ...as('metal', poly(900, 650, [[-290, 90], [-180, -110], [170, -110], [290, 90]], R, 250)),
    ...as('metal', box(960, 830, 900, 200, R, 280, 0, 60)),
    ...as('glass', poly(800, 640, [[-100, 70], [-45, -70], [75, -70], [75, 70]], S, 20, 131)),
    ...as('glass', poly(1000, 640, [[-85, -70], [55, -70], [130, 70], [-85, 70]], S, 20, 131)),
    ...as('metal', box(950, 825, 220, 170, '#ff922b', 20, 146)), ...as('plastic', box(1010, 790, 66, 24, G, 20, 158, 10)),
    ...as('plastic', box(520, 900, 80, 60, G, 300), box(1400, 900, 80, 60, G, 300)),
    ...as('glass', box(515, 795, 50, 80, R, 90, 70, 16), box(1405, 795, 50, 80, Y, 90, 70, 16)),
    ...as('rubber', disc(720, 940, 100, K, 160), disc(1200, 940, 100, K, 160)),
    ...as('metal', disc(720, 940, 44, G, 198, 24), disc(1200, 940, 44, G, 198, 24)),
  ],
});
})();
