// The robot. Parts are listed back to front. z is centre depth, d is thickness (3D view only).
(function () {
'use strict';
const R = '#ff6b6b', B = '#4d96ff', G = '#6bcb77', Y = '#ffd93d', O = '#ff922b';
const box = (x, y, w, h, c, d, z) => ({ s: 'box', x, y, w, h, c, d, z });
const ball = (x, y, r, c, z, eye) => ({ s: 'ball', x, y, r, c, z, eye });
// The body's front face is at z 110 and the head's at z 100; surface details sit on those faces.
const as = (m, ...parts) => parts.map((p) => ({ ...p, m }));
PopApart.define({
  id: 'robot',
  name: 'Robot',
  group: 'robot',
  parts: [
    ...as('plastic', box(880, 887, 90, 200, B, 110), box(1040, 887, 90, 200, B, 110), box(870, 1012, 150, 56, R, 230, 40), box(1050, 1012, 150, 56, R, 230, 40)),
    ...as('plastic', box(720, 627, 90, 260, G, 110), box(1200, 627, 90, 260, G, 110), ball(720, 777, 52, R), ball(1200, 777, 52, R)),
    ...as('plastic', box(790, 377, 44, 110, B, 110), box(1130, 377, 44, 110, B, 110), box(960, 232, 22, 90, '#999', 22)),
    ...as('metal', box(960, 647, 360, 320, Y, 220)), ...as('plastic', box(960, 717, 230, 110, '#fff', 40, 110), ball(880, 577, 32, R, 110), ball(960, 577, 32, B, 110), ball(1040, 577, 32, G, 110)),
    ...as('metal', box(960, 377, 300, 220, O, 200)), ...as('plastic', box(960, 442, 150, 34, '#2b2b3a', 36, 100), ball(890, 352, 42, '#fff', 100, true), ball(1030, 352, 42, '#fff', 100, true)),
    ...as('plastic', ball(960, 172, 38, R)),
  ],
});
})();
