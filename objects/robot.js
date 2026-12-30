// The robot. Parts are listed back to front.
(function () {
'use strict';
const R = '#ff6b6b', B = '#4d96ff', G = '#6bcb77', Y = '#ffd93d', O = '#ff922b';
const box = (x, y, w, h, c) => ({ s: 'box', x, y, w, h, c });
const ball = (x, y, r, c, eye) => ({ s: 'ball', x, y, r, c, eye });
PopApart.define({
  id: 'robot',
  name: 'Robot',
  group: 'robot',
  parts: [
    box(880, 860, 90, 200, B), box(1040, 860, 90, 200, B), box(870, 985, 150, 56, R), box(1050, 985, 150, 56, R),
    box(720, 600, 90, 260, G), box(1200, 600, 90, 260, G), ball(720, 750, 52, R), ball(1200, 750, 52, R),
    box(790, 350, 44, 110, B), box(1130, 350, 44, 110, B), box(960, 205, 22, 90, '#999'),
    box(960, 620, 360, 320, Y), box(960, 690, 230, 110, '#fff'), ball(880, 550, 32, R), ball(960, 550, 32, B), ball(1040, 550, 32, G),
    box(960, 350, 300, 220, O), box(960, 415, 150, 34, '#2b2b3a'), ball(890, 325, 42, '#fff', true), ball(1030, 325, 42, '#fff', true),
    ball(960, 145, 38, R),
  ],
});
})();
