// Pop-Apart engine: object registry, touch, physics, rebuild and part drawing.
// A classic script (no modules) so the page works from file://. No page access.
(function (root) {
'use strict';
const W = 1920, H = 1080, FLOOR = 1040, PAD = 24;
const INK = '#2b2b3a', GROUPS = ['robot', 'vehicle', 'thing'], QUARTER = Math.PI / 2;
const HOME = { x0: 380, y0: 100, x1: 1540, y1: 1040 }, GROUND = 1030, EPS = 1e-6;
// Depth in stage pixels, positive toward the viewer. The flat view ignores it.
const DEEP = 320, THICK = { box: 140, poly: 140, disc: 60 };
// What each material does. hp: bonks to break it; dent: how deep a bonk pushes in; chunks: fewest and most pieces;
// bounce: restitution; rough, metal, opacity: its look in the 3D view.
const MATERIALS = {
  plastic: { hp: 6, dent: 0.5, chunks: [3, 4], bounce: 0.3, rough: 0.5, metal: 0, opacity: 1 },
  metal: { hp: 10, dent: 1, chunks: [2, 3], bounce: 0.2, rough: 0.28, metal: 0.1, opacity: 1 },
  glass: { hp: 2, dent: 0, chunks: [6, 8], bounce: 0.1, rough: 0.1, metal: 0, opacity: 0.78 },
  rubber: { hp: Infinity, dent: 0, chunks: [0, 0], bounce: 0.8, rough: 0.95, metal: 0, opacity: 1 },
  wood: { hp: 5, dent: 0.2, chunks: [2, 3], bounce: 0.25, rough: 0.95, metal: 0, opacity: 1 },
  soft: { hp: 3, dent: 1.5, chunks: [4, 6], bounce: 0.05, rough: 0.95, metal: 0, opacity: 1 },
};
const objects = [];
const num = Number.isFinite;
const round = (p) => p.s === 'ball' || p.s === 'disc';
const thickness = (p) => (p.s === 'ball' ? 2 * p.r : p.d ?? THICK[p.s]);

// Outline extents of a part around its centre, at angle a.
function extents(p, a) {
  if (round(p)) return { x0: -p.r, y0: -p.r, x1: p.r, y1: p.r };
  const pts = p.s === 'poly' ? p.pts : [[-p.w / 2, -p.h / 2], [p.w / 2, -p.h / 2], [p.w / 2, p.h / 2], [-p.w / 2, p.h / 2]];
  const c = Math.cos(a), s = Math.sin(a);
  const xs = pts.map(([x, y]) => x * c - y * s), ys = pts.map(([x, y]) => x * s + y * c);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}
function homeBox(p) {
  const e = extents(p, p.a || 0);
  return { x0: p.x + e.x0, y0: p.y + e.y0, x1: p.x + e.x1, y1: p.y + e.y1 };
}
function solidBox(p) {
  const z = p.z || 0, half = thickness(p) / 2;
  return { ...homeBox(p), z0: z - half, z1: z + half };
}
const inside = (a, b) => ['x', 'y', 'z'].every((k) => a[k + '0'] >= b[k + '0'] - EPS && a[k + '1'] <= b[k + '1'] + EPS);
function bounds(def) {
  const b = def.parts.map(homeBox);
  return {
    x0: Math.min(...b.map((q) => q.x0)), y0: Math.min(...b.map((q) => q.y0)),
    x1: Math.max(...b.map((q) => q.x1)), y1: Math.max(...b.map((q) => q.y1)),
  };
}

// Shape and size problems of one part; an empty list means its outline can be measured.
function shapeProblems(p) {
  if (p.s === 'box') {
    if (!num(p.w) || !num(p.h)) return ['box needs finite w and h'];
    return p.w < 20 || p.h < 20 || Math.max(p.w, p.h) < 60 ? ['box is too small (sides 20+, longer side 60+)'] : [];
  }
  if (round(p)) {
    if (!num(p.r)) return [`${p.s} needs a finite r`];
    return p.r < 28 ? [`${p.s} is too small (r 28+)`] : [];
  }
  if (p.s === 'poly') {
    if (!Array.isArray(p.pts) || p.pts.length < 3 || p.pts.length > 12) return ['poly needs 3 to 12 points'];
    if (!p.pts.every((q) => Array.isArray(q) && q.length === 2 && q.every(num))) return ['poly points must be [dx,dy] numbers'];
    const e = extents(p, 0), w = e.x1 - e.x0, h = e.y1 - e.y0;
    return Math.min(w, h) < 20 || Math.max(w, h) < 60 ? ['poly is too small (short side 20+, long side 60+)'] : [];
  }
  return ['s must be box, ball, disc or poly'];
}

function validate(def) {
  if (!def || typeof def !== 'object') return ['definition must be an object'];
  const out = [];
  if (typeof def.id !== 'string' || !/^[a-z]+(-[a-z]+)*$/.test(def.id)) out.push('id must be lowercase words joined by hyphens');
  if (typeof def.name !== 'string' || !def.name) out.push('name must be a non-empty string');
  if (!GROUPS.includes(def.group)) out.push('group must be one of ' + GROUPS.join(', '));
  if (!Array.isArray(def.parts)) return out.concat('parts must be an array');
  if (def.parts.length < 8 || def.parts.length > 60) out.push('parts must number 8 to 60');
  let lowest = -Infinity;
  const solids = [];
  def.parts.forEach((p, i) => {
    const bad = (msg) => out.push(`part ${i}: ${msg}`);
    if (!p || typeof p !== 'object') return bad('must be an object');
    const placed = num(p.x) && num(p.y) && (p.a === undefined || num(p.a));
    if (!placed) bad('x, y and a must be finite numbers');
    if (typeof p.c !== 'string' || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(p.c)) bad('colour c must be #rgb or #rrggbb');
    if (p.m !== undefined && !Object.hasOwn(MATERIALS, p.m)) bad('material m must be one of ' + Object.keys(MATERIALS).join(', '));
    const shape = shapeProblems(p);
    shape.forEach(bad);
    // Size problems still leave a measurable outline; missing numbers do not.
    if (!placed || shape.some((m) => !m.includes('too small'))) return;
    const b = homeBox(p);
    if (b.x0 < HOME.x0 - EPS || b.x1 > HOME.x1 + EPS || b.y0 < HOME.y0 - EPS || b.y1 > HOME.y1 + EPS) {
      bad('outside the home bounds (x 380..1540, y 100..1040)');
    }
    lowest = Math.max(lowest, b.y1);
    const deep = ['z', 'd'].filter((k) => p[k] !== undefined && !num(p[k]));
    if (deep.length) return bad(`${deep.join(' and ')} must be finite when present`);
    if (p.d < 16) return bad('thickness d must be 16 or more');
    const q = solidBox(p);
    if (q.z0 < -DEEP - EPS || q.z1 > DEEP + EPS) bad('outside the depth range (z -320..+320)');
    solids.push({ i, q, meant: p.inside === true }); // meant: this part is inside another on purpose
  });
  solids.forEach((a, n) => solids.forEach((b, m) => {
    if (n === m || a.meant || !inside(a.q, b.q)) return;
    // Two equal boxes hold each other; report that pair once.
    if (!inside(b.q, a.q) || (n > m && !b.meant)) out.push(`part ${a.i} is buried inside part ${b.i}`);
  }));
  if (num(lowest) && (lowest < GROUND - EPS || lowest > FLOOR + EPS)) out.push('ground: the lowest point must be between y=1030 and y=1040, so the object stands on the ground');
  return out;
}

const get = (id) => objects.find((d) => d.id === id);
function define(def) {
  const problems = validate(def);
  if (problems.length) throw new Error('invalid object: ' + problems.join('; '));
  if (get(def.id)) throw new Error('duplicate object id: ' + def.id);
  objects.push(def);
}

function createWorld(def, { random = Math.random } = {}) {
  const parts = def.parts.map((d) => ({
    def: d, x: d.x, y: d.y, a: d.a || 0, vx: 0, vy: 0, va: 0, z: 0, at: true, held: false, back: false,
  }));
  return { def, parts, sparks: [], random, grabs: new Map(), zc: 0 };
}

// Attached parts keep definition order; loose parts stack by most recent grab.
const order = (world) => [...world.parts].sort((a, b) => (a.at ? 0 : a.z) - (b.at ? 0 : b.z));

function nearEdge(pts, x, y) {
  let inside = false, near = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[j];
    if ((ay > y) !== (by > y) && x < ax + (y - ay) / (by - ay) * (bx - ax)) inside = !inside;
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(x - ax - t * dx, y - ay - t * dy) < PAD) near = true;
  }
  return inside || near;
}
function hit(world, x, y) {
  const stack = order(world);
  for (let i = stack.length - 1; i >= 0; i--) {
    const p = stack[i], d = p.def;
    if (p.held) continue;
    const dx = x - p.x, dy = y - p.y, c = Math.cos(-p.a), s = Math.sin(-p.a);
    const lx = dx * c - dy * s, ly = dx * s + dy * c;
    const touched = round(d) ? Math.hypot(lx, ly) < d.r + PAD
      : d.s === 'box' ? Math.abs(lx) < d.w / 2 + PAD && Math.abs(ly) < d.h / 2 + PAD
      : nearEdge(d.pts, lx, ly);
    if (touched) return p;
  }
  return null;
}

function burst(world, x, y, c) {
  for (let i = 0; i < 14; i++) {
    const a = world.random() * 6.28, s = 200 + world.random() * 500;
    world.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: .6, c });
  }
}

function pointerDown(world, pointerId, x, y, nowMs) {
  pointerUp(world, pointerId, nowMs); // a lost pointerup must not leave a part held
  const part = hit(world, x, y);
  let popped = false;
  if (part) {
    if (part.at) {
      part.at = false;
      popped = true;
      burst(world, part.x, part.y, part.def.c);
      part.vx = (world.random() - .5) * 700;
      part.vy = -600;
    } else {
      part.vx = part.vy = 0;
    }
    part.held = true;
    part.back = false;
    part.z = ++world.zc;
  }
  world.grabs.set(pointerId, { part, x, y, ox: part ? part.x - x : 0, oy: part ? part.y - y : 0, t: nowMs, moved: false });
  return { part, popped };
}

function pointerMove(world, pointerId, x, y, nowMs) {
  const g = world.grabs.get(pointerId);
  if (!g) return null;
  const dt = Math.max(nowMs - g.t, 1) / 1000, p = g.part;
  const stroke = {
    x0: g.x + g.ox, y0: g.y + g.oy, x1: x + g.ox, y1: y + g.oy,
    color: p ? p.def.c : null, width: p ? 36 : 24,
  };
  if (p) {
    p.x = x + g.ox;
    p.y = y + g.oy;
    if (!g.moved) p.vx = p.vy = 0;
    p.vx = p.vx * .5 + (x - g.x) / dt * .5;
    p.vy = p.vy * .5 + (y - g.y) / dt * .5;
  }
  g.x = x; g.y = y; g.t = nowMs; g.moved = true;
  return stroke;
}

const clamp = (v) => Math.max(-3000, Math.min(3000, v));
function pointerUp(world, pointerId, nowMs) {
  const g = world.grabs.get(pointerId);
  if (!g) return;
  world.grabs.delete(pointerId);
  const p = g.part;
  if (!p) return;
  p.held = false;
  p.va = (world.random() - .5) * 8;
  if (g.moved && nowMs - g.t > 80) p.vx = p.vy = 0;
  p.vx = clamp(p.vx);
  p.vy = clamp(p.vy);
}

function rebuild(world) {
  for (const p of world.parts) if (!p.at && !p.held) p.back = true;
}

function step(world, dt) {
  let homed = 0;
  for (const p of world.parts) {
    if (p.at || p.held) continue;
    const d = p.def;
    if (p.back) {
      const k = Math.min(1, dt * 6), home = d.a || 0;
      p.x += (d.x - p.x) * k;
      p.y += (d.y - p.y) * k;
      p.a += (home - p.a) * k;
      if (Math.hypot(d.x - p.x, d.y - p.y) < 3) {
        Object.assign(p, { x: d.x, y: d.y, a: home, vx: 0, vy: 0, va: 0, at: true, back: false });
        homed++;
      }
      continue;
    }
    p.vy += 1800 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.a += p.va * dt;
    const e = extents(d, p.a);
    if (p.y + e.y1 > FLOOR) {
      p.y = FLOOR - e.y1;
      p.vy = p.vy > 250 ? p.vy * -.45 : 0;
      p.vx *= .8;
      p.va *= .7;
      if (d.s === 'box') p.a += (Math.round(p.a / QUARTER) * QUARTER - p.a) * .2;
    }
    if (p.x + e.x0 < 0) { p.x = -e.x0; p.vx = Math.abs(p.vx) * .6; }
    if (p.x + e.x1 > W) { p.x = W - e.x1; p.vx = -Math.abs(p.vx) * .6; }
    if (p.y + e.y0 < 0) { p.y = -e.y0; p.vy = Math.abs(p.vy) * .6; }
  }
  for (let i = world.sparks.length - 1; i >= 0; i--) {
    const s = world.sparks[i];
    s.vy += 900 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.l -= dt;
    if (s.l <= 0) world.sparks.splice(i, 1);
  }
  return { homed };
}

const loose = (world) => world.parts.filter((p) => !p.at).length;

function shape(ctx, d, x, y, a, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.fillStyle = d.c;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (round(d)) ctx.arc(0, 0, d.r, 0, 7);
  else if (d.s === 'box') ctx.roundRect(-d.w / 2, -d.h / 2, d.w, d.h, Math.max(0, Math.min(d.round ?? 22, d.w / 2, d.h / 2)));
  else { d.pts.forEach(([px, py]) => ctx.lineTo(px, py)); ctx.closePath(); }
  ctx.fill();
  ctx.stroke();
  if (d.eye && d.s === 'ball') {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(0, 4, d.r * .45, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

function drawDef(ctx, def) {
  for (const d of def.parts) shape(ctx, d, d.x, d.y, d.a || 0, 1);
}

function draw(ctx, world) {
  for (const p of world.parts) if (!p.at) shape(ctx, p.def, p.def.x, p.def.y, p.def.a || 0, .12); // ghost of the home slot
  for (const p of order(world)) shape(ctx, p.def, p.x, p.y, p.a, 1);
  ctx.save();
  for (const s of world.sparks) {
    ctx.globalAlpha = Math.max(s.l / .6, 0);
    ctx.fillStyle = s.c;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 10, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

const api = {
  W, H, FLOOR, PAD, MATERIALS, objects, define, validate, get, createWorld, pointerDown, pointerMove, pointerUp,
  rebuild, step, loose, draw, drawDef, bounds, thickness,
};
root.PopApart = api;
if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
