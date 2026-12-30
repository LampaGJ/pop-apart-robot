'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
globalThis.PopApart = require('../engine.js');
const dir = path.join(root, 'objects');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort();
const html = fs.readFileSync(path.join(root, 'pop-apart-robot.html'), 'utf8');
const tags = [...html.matchAll(/<script src="objects\/([^"]+)"><\/script>/g)].map((m) => m[1]);

for (const file of files) {
  test(`objects/${file} defines a valid object named by its file`, () => {
    const before = PopApart.objects.length;
    require(path.join(dir, file));
    assert.strictEqual(PopApart.objects.length, before + 1);
    const def = PopApart.objects[before];
    assert.strictEqual(def.id, path.basename(file, '.js'));
    assert.deepStrictEqual(PopApart.validate(def), []);
  });
}

test('the page loads every object file', () => {
  assert.deepStrictEqual(files.filter((f) => !tags.includes(f)), []);
});

test('every object script tag points at a file', () => {
  assert.deepStrictEqual(tags.filter((f) => !files.includes(f)), []);
});
