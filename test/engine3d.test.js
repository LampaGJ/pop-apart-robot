'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { THREE, RoundedBoxGeometry, RAPIER } = require('../vendor/pop-apart-vendor.js');
const PopApart3D = require('../engine3d.js');

const c = '#4d96ff';
// An outline with no symmetry, so a flipped or mirrored prism cannot pass.
const WEDGE = [[-80, 40], [100, 40], [100, -20], [-30, -90]];
const viewOf = (...parts) => {
  const view = PopApart3D.createView({ THREE, RoundedBoxGeometry, def: { id: 'x', name: 'X', group: 'thing', parts } });
  view.scene.updateMatrixWorld(true);
  return view;
};
const close = (actual, expected, tolerance) => actual.forEach((v, i) => {
  assert.ok(Math.abs(v - expected[i]) <= tolerance, `[${actual}] is not [${expected}] within ${tolerance}`);
});

test('the vendored bundle holds three.js 188 and a Rapier that starts', async () => {
  assert.strictEqual(THREE.REVISION, '188');
  await RAPIER.init();
  assert.strictEqual(RAPIER.version(), '0.21.0');
});

test('toWorld maps stage pixels to world units', async (t) => {
  const rows = [
    ['the stage centre on the ground line is the origin', [960, 1040, 0], [0, 0, 0]],
    ['stage right is +x', [1160, 1040, 0], [2, 0, 0]],
    ['stage up is +y', [960, 740, 0], [0, 3, 0]],
    ['toward the viewer is +z', [960, 1040, 50], [0, 0, 0.5]],
  ];
  for (const [label, stage, expected] of rows) {
    await t.test(label, () => {
      const p = PopApart3D.toWorld(...stage);
      close([p.x, p.y, p.z], expected, 1e-9);
    });
  }
});

test('createView stands every part at its home place and turn, in definition order', () => {
  const parts = [
    { s: 'box', x: 500, y: 600, w: 100, h: 80, a: 0.5, c },
    { s: 'ball', x: 800, y: 600, r: 50, z: 120, c },
    { s: 'disc', x: 1000, y: 700, r: 50, z: -90, c },
    { s: 'poly', x: 1300, y: 800, pts: WEDGE, a: -0.3, c },
  ];
  const view = viewOf(...parts);
  assert.deepStrictEqual(view.parts.map((p) => p.def), parts);
  view.parts.forEach(({ def, mesh }) => {
    const at = mesh.getWorldPosition(new THREE.Vector3());
    close(at.toArray(), [(def.x - 960) / 100, (1040 - def.y) / 100, (def.z || 0) / 100], 1e-9);
    // A positive stage turn is clockwise, because stage y points down.
    const right = mesh.localToWorld(new THREE.Vector3(1, 0, 0)).sub(at);
    close(right.toArray(), [Math.cos(def.a || 0), -Math.sin(def.a || 0), 0], 1e-9);
  });
  view.dispose();
});

test('each solid fills the size its definition gives', async (t) => {
  // Expected extents around the part centre, in stage pixels with y up: min corner, max corner.
  const rows = [
    ['box', { s: 'box', w: 200, h: 120, d: 80 }, [-100, -60, -40], [100, 60, 40]],
    ['box of default depth', { s: 'box', w: 200, h: 120 }, [-100, -60, -70], [100, 60, 70]],
    ['ball', { s: 'ball', r: 50 }, [-50, -50, -50], [50, 50, 50]],
    ['disc', { s: 'disc', r: 70, d: 40 }, [-70, -70, -20], [70, 70, 20]],
    ['disc of default depth', { s: 'disc', r: 70 }, [-70, -70, -30], [70, 70, 30]],
    ['poly', { s: 'poly', pts: WEDGE, d: 90 }, [-80, -40, -45], [100, 90, 45]],
    ['poly of default depth', { s: 'poly', pts: WEDGE }, [-80, -40, -70], [100, 90, 70]],
  ];
  for (const [label, part, min, max] of rows) {
    await t.test(label, () => {
      const view = viewOf({ x: 960, y: 540, z: 30, c, ...part });
      const mesh = view.parts[0].mesh;
      const b = new THREE.Box3().setFromObject(mesh, true).translate(mesh.position.clone().negate());
      close([...b.min.toArray(), ...b.max.toArray()].map((v) => v * 100), [...min, ...max], 1);
      view.dispose();
    });
  }
});

test('the camera frame holds the whole home region', () => {
  const view = viewOf({ s: 'ball', x: 960, y: 540, r: 50, c });
  for (const x of [380, 1540]) for (const y of [100, 1040]) for (const z of [-320, 320]) {
    const p = PopApart3D.toWorld(x, y, z);
    const seen = new THREE.Vector3(p.x, p.y, p.z).project(view.camera);
    assert.ok([seen.x, seen.y, seen.z].every((v) => v > -1 && v < 1), `corner ${x},${y},${z} lands at ${seen.toArray()}`);
  }
  view.dispose();
});
