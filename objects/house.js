// The house. The walls' front face is at z 150 and the roof's at z 170.
(function () {
'use strict';
const R = '#ff6b6b', B = '#4d96ff', S = '#74c0fc', W = '#ffffff', Y = '#ffd93d', N = '#a9744f', G = '#dee2e6';
const box = (x, y, w, h, c, d, z, round) => ({ s: 'box', x, y, w, h, c, d, z, round });
const as = (m, ...parts) => parts.map((p) => ({ ...p, m }));
PopApart.define({
  id: 'house',
  name: 'House',
  group: 'thing',
  parts: [
    ...as('wood', box(1130, 320, 90, 180, N, 120, 0, 8)), ...as('plastic', box(1130, 228, 124, 36, G, 150, 0, 10)),
    ...as('wood', box(960, 790, 560, 500, Y, 300, 0, 16)),
    ...as('glass', box(1245, 750, 30, 150, S, 140, 0, 10)),
    ...as('wood', { s: 'poly', x: 960, y: 450, pts: [[-340, 95], [0, -200], [340, 95]], c: R, d: 340 }),
    ...as('glass', { s: 'disc', x: 960, y: 440, r: 55, c: S, z: 181, d: 30 }),
    ...as('wood', box(960, 915, 160, 250, N, 20, 156)),
    ...as('metal', { s: 'ball', x: 1005, y: 920, r: 28, c: G, z: 172 }),
    ...as('plastic', box(960, 1022, 230, 36, '#999999', 90, 191, 10)),
    ...as('glass', box(765, 750, 150, 150, S, 20, 156), box(1155, 750, 150, 150, S, 20, 156)),
    ...as('wood', box(765, 750, 24, 150, W, 16, 170, 4), box(1155, 750, 24, 150, W, 16, 170, 4)),
  ],
});
})();
