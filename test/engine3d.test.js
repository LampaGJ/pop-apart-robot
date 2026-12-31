'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vendor = require('../vendor/pop-apart-vendor.js');
const { THREE, RAPIER } = vendor;
const PopApart3D = require('../engine3d.js');

const c = '#4d96ff';
// An outline with no symmetry, so a flipped or mirrored prism cannot pass.
const WEDGE = [[-80, 40], [100, 40], [100, -20], [-30, -90]];
const viewOf = (...parts) => {
  const view = PopApart3D.createView({ ...vendor, def: { id: 'x', name: 'X', group: 'thing', parts } });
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

const play = (t, ...parts) => playWith(t, () => 0.5, ...parts);
const playWith = async (t, random, ...parts) => {
  await RAPIER.init();
  const game = PopApart3D.createGame({ ...vendor, def: { id: 'x', name: 'X', group: 'thing', parts }, random });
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
// Events with each part as its index: a failed assert would otherwise print the whole scene.
const named = (game, { events }) => events.map((e) => ({ ...e, part: game.parts.indexOf(e.part) }));
const types = ({ events }) => events.map((e) => e.type);
// A finger goes down on part i and pulls it off; it ends where it went down, with the part in hand.
const pull = (game, id, i, nowMs = 0) => {
  const [x, y] = centre(game, i), down = game.pointerDown(id, x, y, nowMs);
  const moved = game.pointerMove(id, x + 0.05, y, nowMs);
  game.pointerMove(id, x, y, nowMs);
  return { part: down.part, events: [...down.events, ...moved.events] };
};
// A tap at a point of the screen, by default the middle of part i.
const bonk = (game, i, at = centre(game, i)) => {
  const down = game.pointerDown(9, ...at, 0);
  return { ...down, events: [...down.events, ...game.pointerUp(9, 50).events] };
};
// Pops part i, holds it still for longer than the rest time, and lets it go with no speed.
const popGently = (game, i, at = centre(game, i)) => {
  pull(game, 1, i);
  game.pointerMove(1, ...at, 16);
  game.pointerUp(1, 500);
};
const assertInArena = (game, part) => {
  const { x0, x1, y1, z0, z1 } = game.arena;
  const b = new THREE.Box3().setFromObject(part.mesh, true), slack = 0.06;
  assert.ok(b.min.x >= x0 - slack && b.max.x <= x1 + slack && b.min.y >= -slack && b.max.y <= y1 + slack
    && b.min.z >= z0 - slack && b.max.z <= z1 + slack, `${JSON.stringify(b)} leaves ${JSON.stringify(game.arena)}`);
};

test('a pull pops an attached part off whole, holds it, and throws short-lived sparks', async (t) => {
  const game = await play(t, ball(960, 540), ball(700, 540));
  const solids = () => { let n = 0; game.view.scene.traverse((o) => { if (o.isMesh) n++; }); return n; };
  const before = solids(), home = place(game.parts[0]);
  const pulled = pull(game, 1, 0), { part } = pulled;
  assert.ok(part === game.parts[0]);
  assert.deepStrictEqual(named(game, pulled), [{ type: 'pop', part: 0, material: 'plastic' }]);
  assert.deepStrictEqual([part.at, part.held, part.health, part.stage, game.loose()], [false, true, 1, 'whole', 1]);
  assert.ok(solids() > before, 'no sparks');
  run(game, 1);
  assert.strictEqual(solids(), before, 'sparks stay');
  close(place(part), home, 1e-6); // held up in the air, not falling
});

test('a touch on empty sky takes nothing', async (t) => {
  const game = await play(t, ball(960, 540));
  assert.deepStrictEqual(game.pointerDown(1, -0.8, 0.8, 0), { part: null, chunk: null, events: [] });
  assert.strictEqual(game.loose(), 0);
});

test('where parts overlap on screen the touch takes the nearer one that no finger holds', async (t) => {
  const game = await play(t, ball(960, 540, 150, 40), ball(960, 540, -150, 90));
  const aim = centre(game, 0);
  assert.strictEqual(pull(game, 1, 0).part, game.parts[0]);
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
  pull(game, 1, 0);
  pull(game, 2, 1);
  const before = [place(a), place(b)];
  game.pointerMove(1, aim[0] - 0.1, aim[1], 16);
  game.step(FRAME);
  assert.ok(Math.abs(place(a)[0] - before[0][0]) > 0.5);
  assert.deepStrictEqual(place(b), before[1]);
});

test('a finger that touches twice without a release holds only the second part', async (t) => {
  const game = await play(t, ball(700, 540), ball(1100, 540));
  pull(game, 1, 0);
  pull(game, 1, 1, 10);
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
    game.pointerMove(1, x + dx * 0.08, y + dy * 0.08, 2);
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
  pull(game, 2, 2);
  game.rebuild();
  let homed = 0;
  const homing = () => { for (let i = 0; i < 180; i++) homed += types(game.step(FRAME)).filter((e) => e === 'home').length; };
  homing();
  assert.strictEqual(homed, 2);
  assert.deepStrictEqual(game.parts.map((p) => p.at), [true, true, false]);
  game.pointerUp(2, 1000);
  game.rebuild();
  homing();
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
      const { stroke } = game.pointerMove(1, ...end, 16);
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
    assert.deepStrictEqual(game.pointerMove(1, 0, 0, 0), { stroke: null, events: [] });
  });
});

// ---- damage ----
const block = (m, extra) => ({ s: 'box', x: 960, y: 540, w: 200, h: 200, d: 200, c, m, ...extra });
const boxOf = (...meshes) => meshes.reduce((b, mesh) => b.union(new THREE.Box3().setFromObject(mesh, true)), new THREE.Box3());
const vertices = (part) => Array.from(part.mesh.geometry.attributes.position.array);
// A fixed random with some spread: the same numbers in every run.
const dice = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('a press released without a pull is a bonk: the part stays on, loses health, and the events name it', async (t) => {
  const game = await play(t, block('metal'));
  const [part] = game.parts, [x, y] = centre(game, 0);
  const down = game.pointerDown(1, x, y, 0);
  assert.ok(down.part === part);
  assert.deepStrictEqual([down.chunk, down.events], [null, []]);
  assert.strictEqual(part.health, 1);
  assert.deepStrictEqual(named(game, game.pointerUp(1, 50)), [{ type: 'dent', part: 0, material: 'metal' }]);
  assert.deepStrictEqual([part.at, part.held, part.health, part.stage, part.material], [true, false, 0.9, 'dented', 'metal']);
  assert.deepStrictEqual(types(bonk(game, 0)), ['bonk']); // a second hit changes no stage
});

test('the pull distance is 30 stage pixels', async (t) => {
  for (const [px, off] of [[29, false], [31, true]]) {
    await t.test(`${px} px ${off ? 'pops the part off' : 'leaves it on'}`, async (t) => {
      const game = await play(t, block('metal'));
      const [x, y] = centre(game, 0), [part] = game.parts;
      game.pointerDown(1, x, y, 0);
      game.pointerMove(1, x, y + px * 2 / STAGE[1], 16);
      assert.deepStrictEqual([part.at, part.held, part.health], [!off, off, 1]);
    });
  }
});

test('each material cracks and breaks after its own number of bonks', async (t) => {
  const rows = [['glass', 1, 2], ['soft', 2, 3], ['wood', 3, 5], ['plastic', 3, 6], ['metal', 5, 10], ['rubber', null, null]];
  for (const [m, cracked, broken] of rows) {
    await t.test(m, async (t) => {
      const game = await play(t, block(m));
      const first = { cracked: null, broken: null }, [part] = game.parts;
      for (let n = 1; n <= (broken || 20); n++) {
        bonk(game, 0);
        if (part.stage in first) first[part.stage] ??= n;
      }
      assert.deepStrictEqual(first, { cracked, broken });
      assert.deepStrictEqual([part.health, part.stage], broken ? [0, 'broken'] : [1, 'whole']);
    });
  }
});

test('an attached part hangs loose or holds on, then falls off with a kick on its last bonk', async (t) => {
  const rows = [
    ['cracked plastic', 'plastic', 3, true],
    ['rubber', 'rubber', 2, false],
  ];
  for (const [label, m, holds, hangs] of rows) {
    await t.test(`${label} holds ${holds} bonks`, async (t) => {
      const game = await play(t, block(m));
      const [part] = game.parts, home = part.mesh.position.clone(), turn = part.mesh.quaternion.clone();
      for (let i = 0; i < holds; i++) assert.ok(!types(bonk(game, 0)).includes('fall'));
      const sag = home.y - part.mesh.position.y, tilt = part.mesh.quaternion.angleTo(turn) * 180 / Math.PI;
      assert.deepStrictEqual([part.at, game.loose()], [true, 0]);
      if (hangs) assert.ok(sag > 0.01 && sag < 0.15 && tilt > 1 && tilt < 10, `sags ${sag}, tilts ${tilt}`);
      else assert.deepStrictEqual([sag, tilt], [0, 0]);
      const { health } = part;
      assert.ok(types(bonk(game, 0)).includes('fall'));
      assert.deepStrictEqual([part.at, part.held, game.loose()], [false, false, 1]);
      if (hangs) assert.ok(part.health < health, 'the bonk that knocks it off does no damage');
      const start = part.mesh.position.clone();
      run(game, 0.1);
      assert.ok(part.mesh.position.z > start.z + 0.05, 'no kick toward the viewer');
      run(game, 5);
      assert.ok(lowest(part) < 0.06);
    });
  }
});

test('a bonk pushes the surface in around the hit only where the material dents', async (t) => {
  for (const [m, dents] of [['metal', true], ['plastic', true], ['wood', true], ['soft', true], ['glass', false], ['rubber', false]]) {
    await t.test(m, async (t) => {
      const game = await play(t, block(m));
      const [part] = game.parts, before = vertices(part);
      bonk(game, 0);
      const after = vertices(part);
      if (!dents) return assert.deepStrictEqual(after, before);
      let deepest = 0, back = 0;
      for (let i = 0; i < before.length; i += 3) {
        const [x, y, z] = before.slice(i, i + 3), inward = z - after[i + 2];
        const moved = Math.hypot(after[i] - x, after[i + 1] - y, inward);
        assert.ok(inward >= -1e-6, `a vertex moved outward by ${-inward}`);
        if (z > 0.99 && Math.hypot(x, y) < 0.4) deepest = Math.max(deepest, inward);
        if (z < -0.99) back = Math.max(back, moved);
      }
      assert.ok(deepest > 0.03, `deepest ${deepest}`);
      assert.ok(back < 1e-6, `the far side moved ${back}`);
    });
  }
});

test('a broken part becomes chunks that fill its place, then rest on the ground inside the arena', async (t) => {
  const rows = [['plastic', 3, 4], ['metal', 2, 3], ['glass', 6, 8], ['wood', 2, 3], ['soft', 4, 6]];
  const shapes = [['box', {}], ['pane', { d: 20 }], ['ball', { s: 'ball', r: 90 }], ['disc', { s: 'disc', r: 90, d: 30 }], ['poly', { s: 'poly', pts: WEDGE }]];
  for (const [m, min, max] of rows) for (const [shape, extra] of shapes) {
    await t.test(`${m} ${shape}`, async (t) => {
      const game = await playWith(t, dice(), block(m, extra));
      const [part] = game.parts;
      let before, last;
      for (let i = 0; i < 10 && part.stage !== 'broken'; i++) { before = boxOf(part.mesh); last = types(bonk(game, 0)); }
      assert.ok(last.includes('break'));
      assert.strictEqual(part.mesh.visible, false);
      assert.ok(part.chunks.length >= min && part.chunks.length <= max, `${part.chunks.length} chunks`);
      const pieces = boxOf(...part.chunks.map((k) => k.mesh));
      close([...pieces.min.toArray(), ...pieces.max.toArray()], [...before.min.toArray(), ...before.max.toArray()], 0.3);
      run(game, 10);
      const rested = part.chunks.map(place);
      run(game, 1);
      part.chunks.forEach((k, i) => { close(place(k), rested[i], 0.01); assertInArena(game, k); });
      assert.ok(Math.min(...part.chunks.map(lowest)) < 0.06 && boxOf(...part.chunks.map((k) => k.mesh)).max.y < 2.2, 'not on the ground');
    });
  }
});

test('a finger picks up a chunk, carries it and drops it', async (t) => {
  const game = await playWith(t, dice(), block('glass'));
  bonk(game, 0);
  bonk(game, 0);
  run(game, 6);
  const [part] = game.parts, aim = onScreen(game, part.chunks[0].mesh.position);
  const { chunk, part: owner } = game.pointerDown(1, ...aim, 0);
  assert.ok(part.chunks.includes(chunk) && owner === part);
  assert.strictEqual(chunk.held, false);
  const others = part.chunks.filter((k) => k !== chunk).map(place), grip = onScreen(game, chunk.mesh.position);
  game.pointerMove(1, 0, 0.3, 16);
  assert.strictEqual(chunk.held, true);
  close(onScreen(game, chunk.mesh.position), [grip[0] - aim[0], 0.3 + grip[1] - aim[1]], 0.02);
  assert.deepStrictEqual(part.chunks.filter((k) => k !== chunk).map(place), others);
  game.pointerUp(1, 500);
  run(game, 5);
  assert.ok(!chunk.held && lowest(chunk) < 0.5);
});

test('a bonk makes a loose part or a chunk hop', async (t) => {
  await t.test('a loose part', async (t) => {
    const game = await play(t, block('rubber'));
    popGently(game, 0);
    run(game, 6);
    const [part] = game.parts, rest = lowest(part);
    bonk(game, 0);
    run(game, 0.15);
    assert.ok(lowest(part) > rest + 0.1, `rose ${lowest(part) - rest}`);
  });
  await t.test('a chunk', async (t) => {
    const game = await playWith(t, dice(), block('glass'));
    bonk(game, 0);
    bonk(game, 0);
    run(game, 6);
    const hit = bonk(game, 0, onScreen(game, game.parts[0].chunks[0].mesh.position));
    const { chunk } = hit, rest = chunk.mesh.position.y;
    assert.deepStrictEqual(named(game, hit), [{ type: 'bonk', part: 0, material: 'glass' }]);
    run(game, 0.15);
    assert.ok(chunk.mesh.position.y > rest + 0.1);
  });
});

test('the wrench makes every part whole again, at home', async (t) => {
  const hits = [['metal', 1], ['plastic', 3], ['plastic', 4], ['glass', 2], ['soft', 3], ['rubber', 3], ['wood', 0]];
  const game = await playWith(t, dice(), ...hits.map(([m], i) => ({ s: 'box', x: 480 + i * 160, y: 500, w: 100, h: 120, a: 0.2, c, m })));
  const pose = ({ mesh }) => [...mesh.position.toArray(), ...mesh.quaternion.toArray()];
  const home = game.parts.map(pose), shape = game.parts.map(vertices);
  hits.forEach(([, n], i) => { for (let k = 0; k < n; k++) bonk(game, i); });
  assert.deepStrictEqual(game.parts.map((p) => p.stage), ['dented', 'cracked', 'cracked', 'broken', 'broken', 'whole', 'whole']);
  run(game, 3);
  game.rebuild();
  run(game, 3);
  assert.strictEqual(game.loose(), 0);
  game.parts.forEach((p, i) => {
    assert.deepStrictEqual([p.at, p.health, p.stage, p.chunks, p.mesh.visible], [true, 1, 'whole', [], true]);
    close(pose(p), home[i], 1e-6);
    assert.deepStrictEqual(vertices(p), shape[i]);
  });
});
