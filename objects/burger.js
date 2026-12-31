// The burger, stacked from the bottom bun up.
(function () {
'use strict';
const O = '#ff922b', N = '#a9744f', Y = '#ffd93d', R = '#ff6b6b', G = '#6bcb77', W = '#ffffff';
const box = (x, y, w, h, c, d, z, round) => ({ s: 'box', x, y, w, h, c, d, z, round });
const ball = (x, y, r, c, z) => ({ s: 'ball', x, y, r, c, z });
const as = (m, ...parts) => parts.map((p) => ({ ...p, m }));
PopApart.define({
  id: 'burger',
  name: 'Burger',
  group: 'thing',
  parts: [
    ...as('soft', box(960, 985, 560, 110, O, 300, 0, 50)),
    ...as('soft', box(960, 900, 600, 84, N, 320, 0, 40)),
    ...as('soft', box(960, 845, 590, 34, Y, 334, 0, 10)),
    ...as('soft', box(960, 805, 550, 56, R, 300, 0, 26)),
    ...as('soft', box(960, 757, 610, 46, G, 330, 0, 22)),
    ...as('soft', ball(720, 772, 34, G, 150), ball(880, 772, 34, G, 150), ball(1050, 772, 34, G, 150), ball(1215, 772, 34, G, 150)),
    ...as('soft', { s: 'poly', x: 1100, y: 890, pts: [[-70, -36], [70, -36], [0, 50]], c: Y, d: 20, z: 172 }),
    ...as('soft', { s: 'poly', x: 960, y: 640, pts: [[-290, 100], [-280, 0], [-210, -75], [-90, -115], [90, -115], [210, -75], [280, 0], [290, 100]], c: O, d: 300 }),
    ...as('soft', ball(830, 610, 28, W, 140), ball(955, 570, 28, W, 140), ball(1085, 605, 28, W, 140), ball(900, 668, 28, W, 140), ball(1030, 665, 28, W, 140)),
  ],
});
})();
