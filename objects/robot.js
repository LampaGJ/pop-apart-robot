// The robot. Parts are listed back to front. z is centre depth, d is thickness (3D view only).
(function () {
'use strict';
const R = '#ff6b6b', B = '#4d96ff', G = '#6bcb77', Y = '#ffd93d', O = '#ff922b';
const box = (x, y, w, h, c, d, z) => ({ s: 'box', x, y, w, h, c, d, z });
const ball = (x, y, r, c, z, eye) => ({ s: 'ball', x, y, r, c, z, eye });
// The body's front face is at z 110 and the head's at z 100; surface details sit on those faces.
PopApart.define({
  id: 'robot',
  name: 'Robot',
  group: 'robot',
  parts: [
    box(880, 860, 90, 200, B, 110), box(1040, 860, 90, 200, B, 110), box(870, 985, 150, 56, R, 230, 40), box(1050, 985, 150, 56, R, 230, 40),
    box(720, 600, 90, 260, G, 110), box(1200, 600, 90, 260, G, 110), ball(720, 750, 52, R), ball(1200, 750, 52, R),
    box(790, 350, 44, 110, B, 110), box(1130, 350, 44, 110, B, 110), box(960, 205, 22, 90, '#999', 22),
    box(960, 620, 360, 320, Y, 220), box(960, 690, 230, 110, '#fff', 40, 110), ball(880, 550, 32, R, 110), ball(960, 550, 32, B, 110), ball(1040, 550, 32, G, 110),
    box(960, 350, 300, 220, O, 200), box(960, 415, 150, 34, '#2b2b3a', 36, 100), ball(890, 325, 42, '#fff', 100, true), ball(1030, 325, 42, '#fff', 100, true),
    ball(960, 145, 38, R),
  ],
});
})();
