// Pop-Apart damage: the shapes of a dented, cracked or broken solid. Geometry only: no rules, no physics, no scene.
// A classic script (no modules) so the page works from file://. The caller passes three.js and its addons in.
(function (root) {
'use strict';
const DENT = 0.32; // how deep one bonk pushes a material with dent factor 1, in world units
const LIFT = 0.02; // crack ribbons float this far above the surface
const RIBBON = 0.045; // half the width of a crack where it starts
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function createShaper({ THREE, TessellateModifier, ConvexGeometry, mergeVertices }) {
  // Keeps the undamaged shape beside the live one, for mending.
  function remember(geometry) {
    geometry.computeBoundingSphere();
    const { position, normal } = geometry.attributes;
    geometry.userData.whole = { position: position.array.slice(), normal: normal.array.slice() };
    return geometry;
  }

  // Cuts a solid into small triangles that share vertices, except across its hard edges.
  function toughen(geometry) {
    geometry.computeBoundingBox();
    const [thin, middle] = geometry.boundingBox.getSize(new THREE.Vector3()).toArray().sort((a, b) => a - b);
    const reach = Math.min(0.75, 0.45 * middle); // the radius of a dent
    geometry.deleteAttribute('uv');
    const fine = mergeVertices(new TessellateModifier(clamp(reach / 2.5, 0.12, 0.27), 60).modify(geometry));
    geometry.dispose();
    fine.normalizeNormals();
    Object.assign(fine.userData, { thin, reach });
    return remember(fine);
  }

  // Pushes the surface in around a point. The push fades out sideways and with depth, so the far side stays.
  // skins[0] is the solid; any others lie on it (an eye's pupil) and move with it.
  function dent(skins, point, dir, factor) {
    const { thin, reach, whole } = skins[0].userData;
    const depth = Math.min(DENT * factor, 0.5 * thin), most = Math.min(0.7, 0.72 * thin);
    const v = new THREE.Vector3(), from = new THREE.Vector3(), base = new THREE.Vector3();
    let far = 0;
    for (let i = 0; i < whole.position.length; i += 3) far = Math.max(far, v.fromArray(whole.position, i).sub(point).dot(dir));
    far = clamp(far, 0.05, 2 * reach);
    for (const skin of skins) {
      const { position, normal } = skin.attributes, index = skin.index.array, moved = new Uint8Array(position.count);
      for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i);
        const along = from.copy(v).sub(point).dot(dir), side = from.addScaledVector(dir, -along).length() / reach;
        if (side >= 1 || along >= far) continue;
        v.addScaledVector(dir, depth * (1 - side * side) ** 2 * (1 - Math.max(along, 0) / far));
        base.fromArray(skin.userData.whole.position, 3 * i);
        v.sub(base).clampLength(0, most).add(base);
        position.setXYZ(i, v.x, v.y, v.z);
        moved[i] = 1;
      }
      position.needsUpdate = true;
      // New normals where the surface moved; everywhere else the old ones stay as they were.
      const old = normal.array.slice(), near = new Uint8Array(position.count);
      for (let i = 0; i < index.length; i += 3) {
        if (moved[index[i]] || moved[index[i + 1]] || moved[index[i + 2]]) near[index[i]] = near[index[i + 1]] = near[index[i + 2]] = 1;
      }
      skin.computeVertexNormals();
      for (let i = 0; i < near.length; i++) if (!near[i]) normal.setXYZ(i, old[3 * i], old[3 * i + 1], old[3 * i + 2]);
    }
  }

  // Eases a dented solid back to its undamaged shape. Returns true when it is there, exactly.
  function undent(skin, ease) {
    let gap = 0;
    for (const name of ['position', 'normal']) {
      const { array } = skin.attributes[name], whole = skin.userData.whole[name];
      for (let i = 0; i < array.length; i++) {
        array[i] += (whole[i] - array[i]) * ease;
        gap = Math.max(gap, Math.abs(whole[i] - array[i]));
      }
      if (ease === 1) array.set(whole);
      skin.attributes[name].needsUpdate = true;
    }
    return ease === 1 || (gap < 0.005 && undent(skin, 1));
  }

  // Jagged lines that run out from a hit, as flat paths on a plane across the hit direction.
  function crack(geometry, point, dir, random) {
    const { reach } = geometry.userData, stride = reach * 0.34, lines = [];
    const across = new THREE.Vector3(Math.abs(dir.y) < 0.9 ? 0 : 1, Math.abs(dir.y) < 0.9 ? 1 : 0, 0).cross(dir).normalize();
    const up = dir.clone().cross(across);
    const walk = (x, y, heading, steps, width) => {
      const line = [{ x, y, width }];
      for (let i = 1; i <= steps; i++) {
        const turn = heading + (i % 2 ? 1 : -1) * (0.3 + random() * 0.5), long = stride * (0.7 + random() * 0.6);
        x += Math.cos(turn) * long;
        y += Math.sin(turn) * long;
        line.push({ x, y, width: width * (1 - i / steps) });
        if (i === 2 && steps > 4) walk(x, y, heading + (random() < 0.5 ? -1 : 1) * (0.8 + random() * 0.4), 3, width * 0.6);
      }
      lines.push(line);
    };
    const arms = 5, spin = random() * Math.PI;
    for (let i = 0; i < arms; i++) walk(0, 0, spin + (i + random() * 0.6) * 2 * Math.PI / arms, 5 + Math.floor(random() * 3), RIBBON);
    return { point: point.clone(), dir: dir.clone(), across, up, lines };
  }

  // The front of a solid seen along a crack's direction: (x, y) on the crack's plane -> the point there, or null.
  // Triangles are filed by square, so that one look-up tests only a few of them.
  function frontOf(geometry, { point, dir, across, up }) {
    const { array } = geometry.attributes.position, index = geometry.index.array, wide = 3 * geometry.userData.reach;
    const total = array.length / 3, flat = new Float32Array(array.length), v = new THREE.Vector3();
    for (let i = 0; i < total; i++) {
      v.fromArray(array, 3 * i).sub(point);
      flat.set([v.dot(across), v.dot(up), v.dot(dir)], 3 * i);
    }
    const size = 0.2, squares = new Map(), square = (n) => Math.floor(n / size);
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [3 * index[i], 3 * index[i + 1], 3 * index[i + 2]];
      const x0 = Math.min(flat[a], flat[b], flat[c]), x1 = Math.max(flat[a], flat[b], flat[c]);
      const y0 = Math.min(flat[a + 1], flat[b + 1], flat[c + 1]), y1 = Math.max(flat[a + 1], flat[b + 1], flat[c + 1]);
      if (x0 > wide || x1 < -wide || y0 > wide || y1 < -wide) continue;
      for (let x = square(x0); x <= square(x1); x++) for (let y = square(y0); y <= square(y1); y++) {
        const key = x * 1000 + y;
        if (!squares.has(key)) squares.set(key, []);
        squares.get(key).push(a, b, c);
      }
    }
    return ({ x, y }) => {
      const list = squares.get(square(x) * 1000 + square(y)) || [];
      let front = Infinity;
      for (let i = 0; i < list.length; i += 3) {
        const [a, b, c] = [list[i], list[i + 1], list[i + 2]];
        const bx = flat[b] - flat[a], by = flat[b + 1] - flat[a + 1], cx = flat[c] - flat[a], cy = flat[c + 1] - flat[a + 1];
        const area = bx * cy - by * cx, px = x - flat[a], py = y - flat[a + 1];
        const m = (px * cy - py * cx) / area, n = (bx * py - by * px) / area; // not finite when seen edge-on
        if (m >= -1e-4 && n >= -1e-4 && m + n <= 1.0001) front = Math.min(front, flat[a + 2] + m * (flat[b + 2] - flat[a + 2]) + n * (flat[c + 2] - flat[a + 2]));
      }
      return front === Infinity ? null : point.clone().addScaledVector(across, x).addScaledVector(up, y).addScaledVector(dir, front - LIFT);
    };
  }

  // Lays crack lines on the surface as it is now: ribbons that follow the dents.
  function crackRibbons(geometry, cracks) {
    const { reach } = geometry.userData, out = [];
    for (const one of cracks) {
      const { across, up, lines } = one, drop = frontOf(geometry, one);
      for (const line of lines) {
        const track = line.flatMap((p, i) => { // a halfway point in each stride keeps the ribbon close to a curved surface
          const q = line[i + 1];
          return q ? [p, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, width: (p.width + q.width) / 2 }] : [p];
        });
        let last = null;
        for (let i = 0; i < track.length; i++) {
          const at = drop(track[i]);
          if (!at || (last && at.distanceTo(last.at) > reach)) break; // the crack ran off the edge
          const a = track[Math.max(i - 1, 0)], b = track[Math.min(i + 1, track.length - 1)];
          const side = across.clone().multiplyScalar(a.y - b.y).addScaledVector(up, b.x - a.x).setLength(Math.max(track[i].width, 0.004));
          const here = { at, left: at.clone().add(side), right: at.clone().sub(side) };
          if (last) for (const p of [last.left, last.right, here.left, here.left, last.right, here.right]) out.push(p.x, p.y, p.z);
          last = here;
        }
      }
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  }

  // The directions a chunk is measured in: it becomes a chunky solid, not a copy of every small triangle.
  const facets = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) facets.push(new THREE.Vector3(x, y, z));
  const round = mergeVertices(new THREE.IcosahedronGeometry(1, 1).deleteAttribute('normal').deleteAttribute('uv'));
  for (let i = 0; i < round.attributes.position.count; i++) facets.push(new THREE.Vector3().fromBufferAttribute(round.attributes.position, i));
  round.dispose();

  // Splits a solid into `count` chunks: each takes the triangles nearest its seed. Returns centred hulls and their places.
  function split(geometry, count, random) {
    const { array } = geometry.attributes.position, index = geometry.index.array, total = array.length / 3;
    const distance = (i, { x, y, z }) => Math.hypot(array[3 * i] - x, array[3 * i + 1] - y, array[3 * i + 2] - z);
    const middleOf = (vertices) => vertices.reduce((sum, i) => {
      sum.x += array[3 * i]; sum.y += array[3 * i + 1]; sum.z += array[3 * i + 2];
      return sum;
    }, new THREE.Vector3()).divideScalar(vertices.length);
    const middle = middleOf([...Array(total).keys()]);
    // Seeds stand far apart: each new one is the vertex farthest from the others.
    // far: each vertex's distance to the seed, times a random pull, so that chunks come out in uneven sizes.
    const seeds = [], gap = new Float64Array(total).fill(Infinity);
    for (let next = Math.floor(random() * total); seeds.length < count;) {
      const at = new THREE.Vector3().fromArray(array, 3 * next), pull = 0.75 + random() * 0.5, far = new Float64Array(total);
      next = 0;
      for (let i = 0; i < total; i++) {
        const d = distance(i, at);
        far[i] = d * pull;
        gap[i] = Math.min(gap[i], d);
        if (gap[i] > gap[next]) next = i;
      }
      seeds.push({ far, vertices: new Set() });
    }
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i], index[i + 1], index[i + 2]];
      let best = null, least = Infinity;
      for (const seed of seeds) {
        const d = seed.far[a] + seed.far[b] + seed.far[c];
        if (d < least) { least = d; best = seed; }
      }
      best.vertices.add(a).add(b).add(c);
    }
    return seeds.map(({ vertices }) => {
      const mine = [...vertices], centre = middleOf(mine), corners = new Set();
      for (const { x, y, z } of facets) {
        let out = mine[0], most = -Infinity;
        for (const i of mine) {
          const d = array[3 * i] * x + array[3 * i + 1] * y + array[3 * i + 2] * z;
          if (d > most) { most = d; out = i; }
        }
        corners.add(out);
      }
      const hull = [...corners].map((i) => new THREE.Vector3().fromArray(array, 3 * i));
      hull.push(centre.clone().lerp(middle, 0.7)); // a point inside the solid, so that no chunk is flat
      hull.forEach((p) => p.sub(centre));
      return { centre, geometry: new ConvexGeometry(hull), corners: new Float32Array(hull.flatMap((p) => p.toArray())) };
    });
  }

  return { remember, toughen, dent, undent, crack, crackRibbons, split };
}

const api = { createShaper };
root.PopApartDamage = api;
if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
