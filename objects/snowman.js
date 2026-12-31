// The snowman. Face, buttons and scarf sit on the front of the snowballs.
(function () {
'use strict';
const W = '#ffffff', K = '#2b2b3a', R = '#ff6b6b', O = '#ff922b', N = '#a9744f';
const box = (x, y, w, h, c, d, z, a) => ({ s: 'box', x, y, w, h, c, d, z, a });
const ball = (x, y, r, c, z, eye) => ({ s: 'ball', x, y, r, c, z, eye });
const as = (m, ...parts) => parts.map((p) => ({ ...p, m }));
PopApart.define({
  id: 'snowman',
  name: 'Snowman',
  group: 'thing',
  parts: [
    ...as('wood', box(770, 565, 210, 28, N, 36, 0, 0.35), box(1150, 565, 210, 28, N, 36, 0, -0.35)),
    ...as('soft', ball(960, 860, 180, W), ball(960, 600, 135, W), ball(960, 420, 100, W)),
    ...as('soft', box(960, 488, 200, 56, R, 236), box(1035, 575, 56, 130, R, 30, 132, -0.12)),
    ...as('soft', ball(960, 595, 28, K, 140), ball(960, 668, 28, K, 136), ball(960, 800, 28, K, 172)),
    ...as('soft', ball(924, 388, 28, W, 100, true), ball(996, 388, 28, W, 100, true)),
    ...as('soft', { s: 'poly', x: 985, y: 432, pts: [[-30, -28], [110, 6], [-30, 28]], c: O, d: 50, z: 112 }),
    ...as('soft', box(960, 262, 150, 120, K, 150), box(960, 328, 240, 36, K, 220)),
  ],
});
})();
