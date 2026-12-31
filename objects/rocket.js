// The rocket, standing upright on its fins.
(function () {
'use strict';
const R = '#ff6b6b', B = '#4d96ff', S = '#74c0fc', W = '#ffffff', G = '#999999', Y = '#ffd93d';
const box = (x, y, w, h, c, d, z, round) => ({ s: 'box', x, y, w, h, c, d, z, round });
const disc = (x, y, r, c, z, d) => ({ s: 'disc', x, y, r, c, z, d });
const poly = (x, y, pts, c, d, z) => ({ s: 'poly', x, y, pts, c, d, z });
const as = (m, ...parts) => parts.map((p) => ({ ...p, m }));
PopApart.define({
  id: 'rocket',
  name: 'Rocket',
  group: 'vehicle',
  parts: [
    ...as('metal', poly(780, 900, [[50, -180], [50, 80], [-90, 140], [-60, -40]], R, 60)),
    ...as('metal', poly(1140, 900, [[-50, -180], [60, -40], [90, 140], [-50, 80]], R, 60)),
    ...as('metal', poly(960, 935, [[-70, -50], [70, -50], [110, 50], [-110, 50]], G, 180)),
    ...as('metal', box(960, 640, 280, 500, W, 240, 0, 60)),
    ...as('metal', poly(960, 330, [[-140, 70], [-95, -50], [0, -150], [95, -50], [140, 70]], R, 220)),
    ...as('plastic', { s: 'ball', x: 960, y: 172, r: 34, c: Y }),
    ...as('metal', box(960, 415, 304, 46, B, 264, 0, 16), box(960, 850, 304, 60, B, 264, 0, 16)),
    ...as('metal', disc(960, 550, 90, G, 131, 30)), ...as('glass', disc(960, 550, 62, S, 154, 24)),
    ...as('metal', disc(960, 715, 58, G, 131, 30)), ...as('glass', disc(960, 715, 36, S, 154, 24)),
    ...as('metal', poly(960, 945, [[-24, -95], [24, -95], [36, 95], [-36, 95]], R, 70, 145)),
  ],
});
})();
