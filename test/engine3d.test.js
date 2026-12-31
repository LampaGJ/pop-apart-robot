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

// ---- play ----
const { PAD } = require('../engine.js');
const STAGE = [1920, 1080];
const FRAME = 1 / 60;
const ball = (x, y, z = 0, r = 50) => ({ s: 'ball', x, y, r, z, c });

const play = async (t, ...parts) => {
  await RAPIER.init();
  const game = PopApart3D.createGame({
    THREE, RoundedBoxGeometry, RAPIER, def: { id: 'x', name: 'X', group: 'thing', parts }, random: () => 0.5,
  });
  t.after(() => game.dispose());
  return game;
};
// Where a point of the world, or the centre of a part, shows on screen.
const onScreen = (game, { x, y, z }) => {
  const p = new THREE.Vector3(x, y, z).project(game.view.camera);
  return [p.x, p.y];
};
const centre = (game, i) => onScreen(game, game.parts[i].mesh.position);
const place = (part) => part.mesh.position.toArray();
const run = (game, seconds) => { for (let n = Math.round(seconds / FRAME); n > 0; n--) game.step(FRAME); };
const lowest = (part) => new THREE.Box3().setFromObject(part.mesh, true).min.y;
// Pops part i, holds it still for longer than the rest time, and lets it go with no speed.
const popGently = (game, i, at = centre(game, i)) => {
  game.pointerDown(1, ...centre(game, i), 0);
  game.pointerMove(1, ...at, 16);
  game.pointerUp(1, 500);
};
const assertInArena = (game, part) => {
  const { x0, x1, y1, z0, z1 } = game.arena;
  const b = new THREE.Box3().setFromObject(part.mesh, true), slack = 0.06;
  assert.ok(b.min.x >= x0 - slack && b.max.x <= x1 + slack && b.min.y >= -slack && b.max.y <= y1 + slack
    && b.min.z >= z0 - slack && b.max.z <= z1 + slack, `${JSON.stringify(b)} leaves ${JSON.stringify(game.arena)}`);
};

test('a touch pops an attached part loose, holds it, and throws short-lived sparks', async (t) => {
  const game = await play(t, ball(960, 540), ball(700, 540));
  const solids = () => { let n = 0; game.view.scene.traverse((o) => { if (o.isMesh) n++; }); return n; };
  const before = solids(), home = place(game.parts[0]);
  const { part, popped } = game.pointerDown(1, ...centre(game, 0), 0);
  assert.strictEqual(part, game.parts[0]);
  assert.deepStrictEqual([popped, part.at, part.held, game.loose()], [true, false, true, 1]);
  assert.ok(solids() > before, 'no sparks');
  run(game, 1);
  assert.strictEqual(solids(), before, 'sparks stay');
  close(place(part), home, 1e-6); // held up in the air, not falling
});

test('a touch on empty sky takes nothing', async (t) => {
  const game = await play(t, ball(960, 540));
  assert.deepStrictEqual(game.pointerDown(1, -0.8, 0.8, 0), { part: null, popped: false });
  assert.strictEqual(game.loose(), 0);
});

test('where parts overlap on screen the touch takes the nearer one that no finger holds', async (t) => {
  const game = await play(t, ball(960, 540, 150, 40), ball(960, 540, -150, 90));
  const aim = centre(game, 0);
  assert.strictEqual(game.pointerDown(1, ...aim, 0).part, game.parts[0]);
  assert.strictEqual(game.pointerDown(2, ...aim, 0).part, game.parts[1]);
});

test('a touch beside a small part takes it only inside the pad', async (t) => {
  const rows = [
    ['just outside the part', PAD - 6, true],
    ['well outside the part', PAD + 20, false],
  ];
  for (const [label, gap, taken] of rows) {
    await t.test(label, async (t) => {
      const game = await play(t, { s: 'box', x: 960, y: 540, w: 60, h: 60, d: 60, c });
      const box = new THREE.Box3().setFromObject(game.parts[0].mesh);
      // The part's top edge on screen: the highest corner of its box.
      const tops = [box.min.z, box.max.z].map((z) => onScreen(game, { x: 0, y: box.max.y, z })[1]);
      const [x] = centre(game, 0);
      const { part } = game.pointerDown(1, x, Math.max(...tops) + gap * 2 / STAGE[1], 0);
      assert.strictEqual(part, taken ? game.parts[0] : null);
    });
  }
});

test('two fingers hold two parts and each moves only its own', async (t) => {
  const game = await play(t, ball(700, 540), ball(1100, 540));
  const [a, b] = game.parts;
  const aim = centre(game, 0);
  game.pointerDown(1, ...aim, 0);
  game.pointerDown(2, ...centre(game, 1), 0);
  const before = [place(a), place(b)];
  game.pointerMove(1, aim[0] - 0.1, aim[1], 16);
  game.step(FRAME);
  assert.ok(Math.abs(place(a)[0] - before[0][0]) > 0.5);
  assert.deepStrictEqual(place(b), before[1]);
});

test('a finger that touches twice without a release holds only the second part', async (t) => {
  const game = await play(t, ball(700, 540), ball(1100, 540));
  game.pointerDown(1, ...centre(game, 0), 0);
  game.pointerDown(1, ...centre(game, 1), 10);
  assert.deepStrictEqual(game.parts.map((p) => p.held), [false, true]);
});

test('a dragged part stays under the finger with its grab offset', async (t) => {
  const game = await play(t, ball(960, 540));
  const from = centre(game, 0), offset = [0.01, -0.02];
  game.pointerDown(1, from[0] - offset[0], from[1] - offset[1], 0);
  for (const finger of [[0.1, 0.3], [-0.3, 0.1]]) {
    game.pointerMove(1, ...finger, 16);
    close(centre(game, 0), [finger[0] + offset[0], finger[1] + offset[1]], 0.01);
  }
});

test('a drag cannot take a part out of the arena or into the ground', async (t) => {
  const game = await play(t, { s: 'box', x: 960, y: 540, w: 200, h: 80, a: 0.5, c });
  game.pointerDown(1, ...centre(game, 0), 0);
  for (const corner of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    game.pointerMove(1, ...corner, 16);
    assertInArena(game, game.parts[0]);
  }
});

test('a release throws with the speed of the finger', async (t) => {
  const throwIt = (steps, upMs) => async (t) => {
    const game = await play(t, ball(960, 540));
    const [x, y] = centre(game, 0), { mesh } = game.parts[0];
    game.pointerDown(1, x, y, 0);
    for (let i = 1; i <= steps; i++) game.pointerMove(1, x - 0.01 * i, y, i * 16);
    game.pointerUp(1, upMs);
    const start = mesh.position.clone();
    run(game, 0.1);
    return mesh.position.clone().sub(start);
  };
  await t.test('a moving finger throws the part its way', async (t) => {
    const d = await throwIt(6, 100)(t);
    assert.ok(d.x < -0.4, `moved ${d.toArray()}`);
  });
  await t.test('a finger that rested drops the part', async (t) => {
    const d = await throwIt(6, 300)(t);
    assert.ok(Math.hypot(d.x, d.z) < 0.01 && d.y < 0, `moved ${d.toArray()}`);
  });
  await t.test('a tap kicks the part up and toward the viewer', async (t) => {
    const d = await throwIt(0, 100)(t);
    assert.ok(d.y > 0.2 && d.z > 0.05, `moved ${d.toArray()}`);
  });
  await t.test('no throw is faster than 30 units a second', async (t) => {
    const game = await play(t, ball(1200, 540));
    const [x, y] = centre(game, 0), { mesh } = game.parts[0];
    game.pointerDown(1, x, y, 0);
    game.pointerMove(1, x - 0.1, y, 1);
    game.pointerUp(1, 2);
    const start = mesh.position.clone();
    game.step(FRAME);
    const speed = mesh.position.distanceTo(start) / FRAME;
    assert.ok(speed > 25 && speed <= 30.5, `speed ${speed}`);
  });
});

test('each solid comes to rest on the ground, inside the arena', async (t) => {
  const rows = [
    ['box', { s: 'box', w: 200, h: 120, a: 0.4 }],
    ['ball', { s: 'ball', r: 50 }],
    ['disc', { s: 'disc', r: 70 }],
    ['poly', { s: 'poly', pts: WEDGE, a: 0.3 }],
  ];
  for (const [label, part] of rows) {
    await t.test(label, async (t) => {
      const game = await play(t, { x: 960, y: 540, c, ...part });
      popGently(game, 0);
      run(game, 8);
      assert.ok(Math.abs(lowest(game.parts[0])) <= 0.06, `lowest point at ${lowest(game.parts[0])}`);
      const rested = place(game.parts[0]);
      run(game, 1);
      close(place(game.parts[0]), rested, 0.001);
      assertInArena(game, game.parts[0]);
    });
  }
});

test('hard throws at every wall end at rest inside the arena', async (t) => {
  const game = await play(t, ...[600, 800, 1000, 1200].map((x) => ({ s: 'box', x, y: 540, w: 120, h: 80, c })));
  [[-1, 0], [1, 0], [0, 1], [0.7, -0.7]].forEach(([dx, dy], i) => {
    const [x, y] = centre(game, i);
    game.pointerDown(1, x, y, 0);
    game.pointerMove(1, x + dx * 0.05, y + dy * 0.05, 2);
    game.pointerUp(1, 3);
  });
  run(game, 10);
  const rested = game.parts.map(place);
  run(game, 1);
  game.parts.forEach((part, i) => { close(place(part), rested[i], 0.001); assertInArena(game, part); });
});

test('the camera frame holds the whole arena', async (t) => {
  const game = await play(t, ball(960, 540));
  const { x0, x1, y1, z0, z1 } = game.arena;
  for (const x of [x0, x1]) for (const y of [0, y1]) for (const z of [z0, z1]) {
    const seen = onScreen(game, { x, y, z });
    assert.ok(seen.every((v) => Math.abs(v) < 1), `corner ${x},${y},${z} lands at ${seen}`);
  }
});

test('attached neighbours do not push a popped part', async (t) => {
  const around = [[900, 540], [1020, 540], [960, 480], [960, 600]];
  const game = await play(t, { s: 'box', x: 960, y: 540, w: 160, h: 160, c, z: 40 },
    ...around.map(([x, y]) => ({ s: 'box', x, y, w: 160, h: 160, c })));
  const before = place(game.parts[0]);
  popGently(game, 0);
  run(game, 1);
  const [x, y, z] = place(game.parts[0]);
  close([x, z], [before[0], before[2]], 0.5); // straight down
  run(game, FRAME);
  close(place(game.parts[0]), [x, y, z], 2 * FRAME); // slower than 2 units a second
  assertInArena(game, game.parts[0]);
});

test('a part that rested on another falls when that one is taken away', async (t) => {
  const block = (y) => ({ s: 'box', x: 960, y, w: 200, h: 100, d: 200, c });
  const game = await play(t, block(990), block(885));
  popGently(game, 0);
  popGently(game, 1);
  run(game, 4);
  assert.ok(lowest(game.parts[1]) > 0.9, 'the blocks are not stacked');
  game.pointerDown(1, ...centre(game, 0), 5000);
  game.pointerMove(1, -0.5, 0.5, 5016);
  run(game, 2);
  assert.ok(lowest(game.parts[1]) < 0.06, `hangs at ${lowest(game.parts[1])}`);
});

test('rebuild flies loose parts home and leaves a held part in the hand', async (t) => {
  const parts = [ball(700, 540), { s: 'box', x: 960, y: 700, w: 200, h: 80, a: 0.5, c }, ball(1200, 540)];
  const game = await play(t, ...parts);
  const pose = ({ mesh }) => [...mesh.position.toArray(), ...mesh.quaternion.toArray()];
  const home = game.parts.map(pose);
  popGently(game, 0);
  popGently(game, 1, [-0.4, 0]);
  run(game, 2);
  game.pointerDown(2, ...centre(game, 2), 0);
  game.rebuild();
  let homed = 0;
  for (let i = 0; i < 180; i++) homed += game.step(FRAME).homed;
  assert.strictEqual(homed, 2);
  assert.deepStrictEqual(game.parts.map((p) => p.at), [true, true, false]);
  game.pointerUp(2, 1000);
  game.rebuild();
  for (let i = 0; i < 180; i++) homed += game.step(FRAME).homed;
  assert.deepStrictEqual([homed, game.loose()], [3, 0]);
  game.parts.forEach((p, i) => close(pose(p), home[i], 1e-6));
});

test('a moving finger leaves paint where its ray meets the wall or the ground', async (t) => {
  const { arena } = await play(t, ball(960, 540));
  const wall = (x, y) => ({ x, y, z: arena.z0 }), ground = (x, z) => ({ x, y: 0, z });
  const rows = [
    ['on the wall, no part held', wall(-4, 8), wall(-3, 7), { surface: 'wall', color: null, width: 24 }],
    ['on the ground, no part held', ground(-6, 0), ground(-5, 1), { surface: 'ground', color: null, width: 24 }],
    ['on the wall, with a part', null, wall(-3, 7), { surface: 'wall', color: c, width: 36 }],
    ['from the wall to the ground', wall(-6, 1), ground(-6, 0), null],
    ['outside both surfaces', { x: 0, y: 0, z: 9 }, { x: 0.2, y: 0, z: 9 }, null],
  ];
  for (const [label, from, to, expected] of rows) {
    await t.test(label, async (t) => {
      const game = await play(t, ball(960, 540));
      const start = from ? onScreen(game, from) : centre(game, 0), end = onScreen(game, to);
      game.pointerDown(1, ...start, 0);
      const stroke = game.pointerMove(1, ...end, 16);
      if (!expected) return assert.strictEqual(stroke, null);
      const { u0, v0, u1, v1, ...rest } = stroke;
      assert.deepStrictEqual(rest, expected);
      assert.ok([u0, v0, u1, v1].every((v) => v >= 0 && v <= 1), `uv ${[u0, v0, u1, v1]}`);
      // The uv pair names the point of the plane that shows under the finger.
      const { mesh, width, height } = game.paint[expected.surface];
      const at = mesh.localToWorld(new THREE.Vector3((u1 - 0.5) * width / 100, (v1 - 0.5) * height / 100, 0));
      close(onScreen(game, at), end, 0.001);
    });
  }
  await t.test('nothing without a touch', async (t) => {
    const game = await play(t, ball(960, 540));
    assert.strictEqual(game.pointerMove(1, 0, 0, 0), null);
  });
});
