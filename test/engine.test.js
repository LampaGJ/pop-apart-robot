'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const PopApart = require('../engine.js');

const random = () => 0.5;
const box = (x, y, w, h, extra) => ({ s: 'box', x, y, w, h, c: '#ff0000', ...extra });
const TRI = [[-60, 50], [60, 50], [0, -70]];
// 0 box, 1 ball, 2 polygon, 3..7 boxes on the ground.
const fixture = (id = 'fixture') => ({
  id, name: 'Fixture', group: 'thing',
  parts: [
    box(500, 600, 100, 100),
    { s: 'ball', x: 800, y: 600, r: 50, c: '#00ff00' },
    { s: 'poly', x: 1100, y: 600, pts: TRI, c: '#0000ff' },
    ...[500, 700, 900, 1100, 1300].map((x) => box(x, 1000, 80, 60)),
  ],
});
// Fills the empty top of the fixture with small boxes until it has n parts.
const crowd = (def, n) => {
  for (let i = 0; def.parts.length < n; i++) def.parts.push(box(440 + (i % 10) * 100, 150 + Math.floor(i / 10) * 60, 80, 40));
};
const world = (def = fixture()) => PopApart.createWorld(def, { random });
const run = (w, seconds) => {
  let homed = 0;
  for (let i = 0; i < seconds * 60; i++) homed += PopApart.step(w, 1 / 60).homed;
  return homed;
};

test('a touch on an attached part pops it loose and holds it under that pointer', () => {
  const w = world();
  const r = PopApart.pointerDown(w, 1, 500, 600, 0);
  assert.strictEqual(r.part, w.parts[0]);
  assert.strictEqual(r.popped, true);
  assert.strictEqual(w.parts[0].at, false);
  assert.strictEqual(w.parts[0].held, true);
  assert.ok(w.sparks.length > 0);
  assert.strictEqual(PopApart.loose(w), 1);
  assert.deepStrictEqual(PopApart.pointerDown(w, 2, 100, 100, 0), { part: null, popped: false });
});

test('two pointers hold two parts and each moves only its own', () => {
  const w = world();
  PopApart.pointerDown(w, 1, 500, 600, 0);
  PopApart.pointerDown(w, 2, 800, 600, 0);
  PopApart.pointerMove(w, 1, 450, 500, 16);
  assert.deepStrictEqual([w.parts[0].x, w.parts[0].y, w.parts[1].x, w.parts[1].y], [450, 500, 800, 600]);
  assert.ok(w.parts[0].held && w.parts[1].held);
});

test('a drag moves the part by the finger and returns a stroke in its colour', () => {
  const w = world();
  PopApart.pointerDown(w, 1, 520, 610, 0);
  const stroke = PopApart.pointerMove(w, 1, 620, 510, 16);
  assert.deepStrictEqual([w.parts[0].x, w.parts[0].y], [600, 500]);
  assert.deepStrictEqual(stroke, { x0: 500, y0: 600, x1: 600, y1: 500, color: '#ff0000', width: 36 });
});

test('a drag on empty space returns a stroke with no colour', () => {
  const w = world();
  PopApart.pointerDown(w, 1, 100, 100, 0);
  assert.deepStrictEqual(PopApart.pointerMove(w, 1, 150, 130, 16),
    { x0: 100, y0: 100, x1: 150, y1: 130, color: null, width: 24 });
  PopApart.pointerUp(w, 1, 20);
  assert.strictEqual(PopApart.pointerMove(w, 1, 200, 200, 30), null);
});

test('released parts fall, rest on the ground by their rotated outline, and stay in the stage', () => {
  const def = fixture();
  def.parts[2] = { s: 'poly', x: 1100, y: 600, a: 0.4, pts: [[-100, 0], [0, -20], [100, 60]], c: '#0000ff' };
  const w = world(def);
  def.parts.forEach((p, i) => {
    PopApart.pointerDown(w, i, p.x, p.y, 0);
    PopApart.pointerMove(w, i, p.x + (i % 2 ? 300 : -300), p.y - 100, 16); // throw at the walls
    PopApart.pointerUp(w, i, 20);
  });
  assert.strictEqual(PopApart.loose(w), 8);
  run(w, 8);
  for (const p of w.parts) {
    assert.ok(p.x >= 0 && p.x <= PopApart.W, `x ${p.x}`);
    assert.ok(p.y >= PopApart.FLOOR - 150 && p.y <= PopApart.FLOOR, `y ${p.y}`);
  }
  const poly = w.parts[2];
  const low = Math.max(...def.parts[2].pts.map(([x, y]) => poly.y + x * Math.sin(poly.a) + y * Math.cos(poly.a)));
  assert.ok(Math.abs(low - PopApart.FLOOR) < 1, `lowest point ${low}`);
});

test('a finger that rests before lifting drops the part without a throw', () => {
  const w = world();
  PopApart.pointerDown(w, 1, 500, 600, 0);
  PopApart.pointerMove(w, 1, 900, 500, 16);
  PopApart.pointerUp(w, 1, 200);
  run(w, 3);
  assert.strictEqual(w.parts[0].x, 900);
});

test('rebuild brings every loose part home, angle included, and leaves held parts', () => {
  const def = fixture();
  def.parts[0].a = 0.5;
  const w = world(def);
  for (const i of [0, 1, 2]) {
    PopApart.pointerDown(w, i, def.parts[i].x, def.parts[i].y, 0);
    PopApart.pointerMove(w, i, 700 + i * 100, 300, 16);
  }
  PopApart.pointerUp(w, 0, 20);
  PopApart.pointerUp(w, 1, 20);
  run(w, 2);
  PopApart.rebuild(w);
  assert.strictEqual(run(w, 3), 2);
  assert.strictEqual(PopApart.loose(w), 1);
  PopApart.pointerUp(w, 2, 6000);
  PopApart.rebuild(w);
  assert.strictEqual(run(w, 3), 1);
  assert.strictEqual(PopApart.loose(w), 0);
  w.parts.forEach((p, i) => assert.deepStrictEqual([p.x, p.y, p.a], [def.parts[i].x, def.parts[i].y, def.parts[i].a || 0]));
});

test('a touch just outside a part still grabs it', async (t) => {
  const rows = [
    ['box', 0, [570, 600], [590, 600]],
    ['ball', 1, [870, 600], [890, 600]],
    ['polygon', 2, [1100, 670], [1100, 690]],
    ['disc', 1, [870, 600], [890, 600], { s: 'disc', x: 800, y: 600, r: 50, c: '#00ff00' }],
  ];
  for (const [shape, i, near, far, part] of rows) {
    await t.test(shape, () => {
      const def = fixture();
      if (part) def.parts[i] = part;
      const w = world(def);
      assert.strictEqual(PopApart.pointerDown(w, 1, ...far, 0).part, null);
      assert.strictEqual(PopApart.pointerDown(w, 2, ...near, 0).part, w.parts[i]);
    });
  }
});

test('validate', async (t) => {
  const rows = [
    ['a bad id', (d) => { d.id = 'Bad_Id'; }, /id/],
    ['7 parts', (d) => { d.parts.pop(); }, /8 to 60/],
    ['61 parts', (d) => { crowd(d, 61); }, /8 to 60/],
    ['an unknown material', (d) => { d.parts[0].m = 'jelly'; }, /part 0: .*plastic, metal, glass, rubber, wood, soft/],
    ['a part outside the home bounds', (d) => { d.parts[0].x = 400; }, /bounds/],
    ['a bad colour', (d) => { d.parts[0].c = 'red'; }, /colou?r/],
    ['a too-small part', (d) => { d.parts[1].r = 27; }, /small/],
    ['a polygon with 2 points', (d) => { d.parts[2].pts = [[0, 0], [90, 90]]; }, /points/],
    ['a floating object', (d) => { d.parts.slice(3).forEach((p) => { p.y = 900; }); }, /ground/],
    ['an object hovering just above the ground', (d) => { d.parts.slice(3).forEach((p) => { p.y = 990; }); }, /ground/],
    ['a thickness below 16', (d) => { d.parts[0].d = 15; }, /part 0: .*16/],
    ['a depth that is not a number', (d) => { d.parts[0].z = '40'; }, /part 0: .*finite/],
    ['a box deeper than the depth range', (d) => { Object.assign(d.parts[0], { z: 251, d: 140 }); }, /part 0: .*-320\.\.\+?320/],
    ['a ball deeper than the depth range', (d) => { d.parts[1].z = -271; }, /part 1: .*-320\.\.\+?320/],
    ['a disc that is too small', (d) => { d.parts[1] = { s: 'disc', x: 800, y: 600, r: 27, c: '#00ff00' }; }, /part 1: .*small/],
    ['a part buried inside another', (d) => { d.parts[1] = { s: 'ball', x: 500, y: 600, r: 40, c: '#00ff00' }; }, /part 1 .*part 0/],
  ];
  for (const [label, spoil, message] of rows) {
    await t.test(`rejects ${label}`, () => {
      const d = fixture();
      spoil(d);
      assert.match(PopApart.validate(d).join('\n'), message);
      assert.throws(() => PopApart.define(d), message);
    });
  }
  const accepted = [
    ...['plastic', 'metal', 'glass', 'rubber', 'wood', 'soft'].map((m) => [`the material ${m}`, (d) => { d.parts[0].m = m; }]),
    ['a buried part that is inside on purpose', (d) => { d.parts[1] = { s: 'ball', x: 500, y: 600, r: 40, c: '#00ff00', inside: true }; }],
    ['60 parts', (d) => { crowd(d, 60); }],
  ];
  for (const [label, change] of accepted) {
    await t.test(`accepts ${label}`, () => {
      const d = fixture();
      change(d);
      assert.deepStrictEqual(PopApart.validate(d), []);
    });
  }
  await t.test('accepts a disc, and depths at the edge of the range', () => {
    const d = fixture();
    d.parts[0] = box(500, 600, 100, 100, { z: 250, d: 140 });
    d.parts[1] = { s: 'disc', x: 500, y: 600, r: 40, z: -312, d: 16, c: '#00ff00' };
    assert.deepStrictEqual(PopApart.validate(d), []);
  });
  await t.test('accepts the robot', () => {
    globalThis.PopApart = PopApart;
    require(path.join(__dirname, '..', 'objects', 'robot.js'));
    assert.strictEqual(PopApart.get('robot').parts.length, 21);
    assert.deepStrictEqual(PopApart.validate(PopApart.get('robot')), []);
  });
});

test('define throws on a duplicate id', () => {
  PopApart.define(fixture('twice'));
  assert.throws(() => PopApart.define(fixture('twice')), /duplicate/i);
});
