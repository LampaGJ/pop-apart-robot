// Pop-Apart in 3D: turns an object definition into a lit three.js scene, and plays it with Rapier physics.
// A classic script (no modules) so the page works from file://. The caller passes three.js and Rapier in.
(function (root) {
'use strict';
const { W, H, FLOOR, PAD, thickness } = typeof module === 'object' && module.exports ? require('./engine.js') : root.PopApart;
const UNIT = 100; // stage pixels per world unit
const INK = '#2b2b3a', SKY = ['#a9e1ff', '#fff3c4'], GRASS = '#8fd694';
const EDGE = 0.05; // softened prism edge, in world units
const YAW = Math.PI / 9, PITCH = Math.PI / 18; // camera: 20 degrees to the right, looking 10 degrees down

const toWorld = (px, py, pz) => ({ x: (px - W / 2) / UNIT, y: (FLOOR - py) / UNIT, z: pz / UNIT });

function createView({ THREE, RoundedBoxGeometry, def }) {
  const owned = []; // everything that holds GPU memory
  const own = (thing) => { owned.push(thing); return thing; };
  const paintOf = (color) => own(new THREE.MeshStandardMaterial({ color, roughness: 0.5 }));

  function solid(p) {
    const d = thickness(p) / UNIT;
    if (p.s === 'box') {
      const w = p.w / UNIT, h = p.h / UNIT;
      const radius = Math.max(0, Math.min((p.round ?? 22) / UNIT, w / 2, h / 2, d / 2));
      return new RoundedBoxGeometry(w, h, d, 5, radius);
    }
    if (p.s === 'ball') return new THREE.SphereGeometry(p.r / UNIT, 48, 32);
    if (p.s === 'disc') return new THREE.CylinderGeometry(p.r / UNIT, p.r / UNIT, d, 64).rotateX(Math.PI / 2);
    // Stage y points down, world y points up. The bevel grows inward, so the outline keeps its size.
    const outline = new THREE.Shape(p.pts.map(([x, y]) => new THREE.Vector2(x / UNIT, -y / UNIT)));
    return new THREE.ExtrudeGeometry(outline, {
      depth: d - 2 * EDGE, bevelThickness: EDGE, bevelSize: EDGE, bevelOffset: -EDGE, bevelSegments: 3,
    }).translate(0, 0, EDGE - d / 2);
  }

  function build(p) {
    const mesh = new THREE.Mesh(own(solid(p)), paintOf(p.c));
    mesh.castShadow = mesh.receiveShadow = true;
    if (p.s === 'ball' && p.eye) {
      // A cap just proud of the ball's front, as wide as the flat view's pupil, turned to look at the camera.
      const cap = new THREE.SphereGeometry(p.r * 1.01 / UNIT, 40, 12, 0, Math.PI * 2, 0, Math.asin(0.45)).rotateX(Math.PI / 2);
      const pupil = new THREE.Mesh(own(cap), paintOf(INK));
      pupil.receiveShadow = true;
      pupil.rotation.set(-PITCH, YAW, 0, 'YXZ');
      mesh.add(pupil);
    }
    const at = toWorld(p.x, p.y, p.z || 0);
    mesh.position.set(at.x, at.y, at.z);
    mesh.rotation.z = -(p.a || 0);
    return mesh;
  }

  const scene = new THREE.Scene();

  // Sky: pale blue down to warm cream at the horizon.
  const rows = 256, pixels = new Uint8Array(rows * 4), ends = SKY.map((c) => new THREE.Color(c)), mix = new THREE.Color();
  for (let i = 0; i < rows; i++) { // row 0 is the bottom of the frame
    mix.lerpColors(ends[1], ends[0], Math.max(0, (i / (rows - 1) - 0.4) / 0.6)).convertLinearToSRGB();
    pixels.set([mix.r * 255, mix.g * 255, mix.b * 255, 255].map(Math.round), i * 4);
  }
  const sky = own(new THREE.DataTexture(pixels, 1, rows));
  sky.colorSpace = THREE.SRGBColorSpace;
  sky.magFilter = sky.minFilter = THREE.LinearFilter;
  sky.needsUpdate = true;
  scene.background = sky;

  // Fixed camera, aimed at the middle of the home region.
  const camera = new THREE.PerspectiveCamera(30, W / H, 1, 100);
  const away = 25;
  const aim = toWorld(W / 2, 570, 0);
  camera.position.set(
    aim.x + away * Math.cos(PITCH) * Math.sin(YAW), aim.y + away * Math.sin(PITCH), aim.z + away * Math.cos(PITCH) * Math.cos(YAW));
  camera.lookAt(aim.x, aim.y, aim.z);
  camera.updateMatrixWorld();

  // Ground: a round lawn centred under the camera, so its far edge is a gentle hill line.
  const ground = new THREE.Mesh(own(new THREE.CircleGeometry(44, 128).rotateX(-Math.PI / 2)), paintOf(GRASS));
  ground.material.roughness = 1;
  ground.position.set(camera.position.x, 0, camera.position.z);
  ground.receiveShadow = true;
  scene.add(ground);

  // Light: a bright sky fill and one warm sun from the upper left, so the turned side reads darker.
  scene.add(new THREE.HemisphereLight('#ffffff', '#f3ead8', 2.3));
  const sun = own(new THREE.DirectionalLight('#fff4dc', 2.4));
  sun.position.set(-9, 16, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 });
  scene.add(sun);

  const parts = def.parts.map((p) => ({ def: p, mesh: build(p) }));
  scene.add(...parts.map((p) => p.mesh));

  return { scene, camera, parts, dispose() { owned.forEach((thing) => thing.dispose()); scene.clear(); } };
}

// The unseen box that keeps parts in view, in world units; the ground is y 0. The camera sees all of it.
const ARENA = { x0: -11, x1: 8, y1: 10.4, z0: -5, z1: 2.4 };
// The wall paint sheet stands at z0 and is wider than the arena, so it fills the sky in the camera frame.
const GLASS = { x0: -20, x1: 11.5, y1: 12.5 };
const GRAVITY = 18, TOP_SPEED = 30, REST_MS = 80, TICK = 1 / 60;
const EASE = 6, SNAP = 0.03, SNAP_TURN = 0.1; // flight home: rate per second, and how close counts as home
const SPARK_LIFE = 0.6;

// A playable world for one object. The caller has already awaited RAPIER.init().
function createGame({ THREE, RoundedBoxGeometry, RAPIER, def, random = Math.random }) {
  const view = createView({ THREE, RoundedBoxGeometry, def });
  const { scene, camera } = view;
  const owned = [];
  const own = (thing) => { owned.push(thing); return thing; };
  const spread = (size) => (random() - 0.5) * size; // -size/2 .. size/2
  const facing = camera.getWorldDirection(new THREE.Vector3());
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 });

  // Ground, ceiling and four walls: thick slabs whose inner faces are the arena.
  const { x0, x1, y1, z0, z1 } = ARENA, thick = 5;
  const mid = [(x0 + x1) / 2, y1 / 2, (z0 + z1) / 2], half = [(x1 - x0) / 2, y1 / 2, (z1 - z0) / 2];
  for (const axis of [0, 1, 2]) for (const side of [-1, 1]) {
    const size = half.map((h, k) => (k === axis ? thick : h + 2 * thick));
    const at = mid.map((m, k) => (k === axis ? m + side * (half[k] + thick) : m));
    world.createCollider(RAPIER.ColliderDesc.cuboid(...size).setTranslation(...at).setFriction(0.8).setRestitution(0.3));
  }

  function collider(p) {
    const { ColliderDesc } = RAPIER, d = thickness(p) / UNIT / 2;
    if (p.s === 'box') return ColliderDesc.cuboid(p.w / UNIT / 2, p.h / UNIT / 2, d);
    if (p.s === 'ball') return ColliderDesc.ball(p.r / UNIT);
    // Rapier's cylinder stands along y; turn it to lie along depth.
    if (p.s === 'disc') return ColliderDesc.cylinder(d, p.r / UNIT).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 });
    return ColliderDesc.convexHull(new Float32Array(p.pts.flatMap(([x, y]) => [x / UNIT, -y / UNIT, -d, x / UNIT, -y / UNIT, d])));
  }

  // A body is switched on only while its part is free. Attached, held and flying parts touch nothing.
  const parts = [], state = new Map();
  for (const { def: d, mesh } of view.parts) {
    const part = { def: d, mesh, at: true, held: false };
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
      .setEnabled(false).setCcdEnabled(true).setLinearDamping(0.15).setAngularDamping(2.5));
    world.createCollider(collider(d).setFriction(0.7).setRestitution(0.4), body);
    parts.push(part);
    state.set(part, {
      body, back: false, home: mesh.position.clone(), turn: mesh.quaternion.clone(),
      glow: own(new THREE.MeshBasicMaterial({ color: d.c })),
    });
  }

  // Paint: one see-through sheet at the back of the arena, one just above the lawn.
  function sheet(w, h, material) {
    const mesh = new THREE.Mesh(own(new THREE.PlaneGeometry(w, h)), own(material));
    scene.add(mesh);
    return { mesh, width: Math.round(w * UNIT), height: Math.round(h * UNIT) };
  }
  const clear = { transparent: true, depthWrite: false };
  const paint = {
    wall: sheet(GLASS.x1 - GLASS.x0, GLASS.y1, new THREE.MeshBasicMaterial(clear)),
    ground: sheet(x1 - x0, z1 - z0, new THREE.MeshLambertMaterial(clear)),
  };
  paint.wall.mesh.position.set((GLASS.x0 + GLASS.x1) / 2, GLASS.y1 / 2, z0);
  paint.ground.mesh.position.set(mid[0], 0.01, mid[2]);
  paint.ground.mesh.rotation.x = -Math.PI / 2;
  paint.ground.mesh.receiveShadow = true;
  for (const { mesh } of Object.values(paint)) mesh.updateMatrixWorld();

  // Touch.
  const ray = new THREE.Raycaster(), point = new THREE.Vector2();
  const aim = (nx, ny) => ray.setFromCamera(point.set(nx, ny), camera);

  function nearest(nx, ny) { // the closest part on this ray that no finger holds
    aim(nx, ny);
    let best = null;
    for (const part of parts) {
      if (part.held) continue;
      const [hit] = ray.intersectObject(part.mesh);
      if (hit && (!best || hit.distance < best.distance)) best = { part, point: hit.point, distance: hit.distance };
    }
    return best;
  }
  function pick(nx, ny) {
    for (const part of parts) part.mesh.updateMatrixWorld();
    let best = nearest(nx, ny);
    if (best) return best;
    // A near miss: feel around the touch in two rings, up to PAD stage pixels away.
    for (const r of [PAD / 2, PAD]) for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8;
      const hit = nearest(nx + Math.cos(a) * r * 2 / W, ny + Math.sin(a) * r * 2 / H);
      if (hit && (!best || hit.distance < best.distance)) best = hit;
    }
    return best;
  }
  const onPlane = (plane) => ray.ray.intersectPlane(plane, new THREE.Vector3());

  function surface(nx, ny) { // where the ray meets paint: { name, u, v }, or null
    aim(nx, ny);
    const [hit] = ray.intersectObjects([paint.wall.mesh, paint.ground.mesh]);
    if (!hit) return null;
    const unit = (n) => Math.min(1, Math.max(0, n));
    return { name: hit.object === paint.wall.mesh ? 'wall' : 'ground', u: unit(hit.uv.x), v: unit(hit.uv.y) };
  }

  // Sparks: small solids in the part's colour that shrink away.
  const sparks = [], grain = own(new THREE.IcosahedronGeometry(0.11));
  function burst(part) {
    for (let i = 0; i < 14; i++) {
      const mesh = new THREE.Mesh(grain, state.get(part).glow);
      const v = new THREE.Vector3(spread(2), spread(2), spread(2)).normalize().multiplyScalar(2 + random() * 5);
      mesh.position.copy(part.mesh.position);
      scene.add(mesh);
      sparks.push({ mesh, v, life: SPARK_LIFE });
    }
  }

  const grabs = new Map(); // pointerId -> what that finger holds and where it last was

  function pointerDown(pointerId, nx, ny, nowMs) {
    pointerUp(pointerId, nowMs); // a lost pointerup must not leave a part held
    const hit = pick(nx, ny), part = hit ? hit.part : null, popped = Boolean(part && part.at);
    const grab = { part, t: nowMs, moved: false, v: new THREE.Vector3() };
    if (part) {
      if (popped) burst(part);
      const s = state.get(part), { position } = part.mesh;
      part.at = s.back = false;
      part.held = true;
      s.body.setEnabled(false);
      // The part does not turn while held, so its reach around its centre stays the same.
      const reach = new THREE.Box3().setFromObject(part.mesh, true).translate(position.clone().negate());
      grab.room = new THREE.Box3(new THREE.Vector3(x0, 0, z0).sub(reach.min), new THREE.Vector3(x1, y1, z1).sub(reach.max));
      grab.room.clampPoint(position, position);
      grab.plane = new THREE.Plane().setFromNormalAndCoplanarPoint(facing, hit.point);
      aim(nx, ny);
      grab.finger = onPlane(grab.plane);
      grab.offset = position.clone().sub(grab.finger);
    }
    grab.paint = surface(nx, ny);
    grabs.set(pointerId, grab);
    return { part, popped };
  }

  function pointerMove(pointerId, nx, ny, nowMs) {
    const g = grabs.get(pointerId);
    if (!g) return null;
    const from = g.paint, to = g.paint = surface(nx, ny); // surface() also aims the ray
    if (g.part) {
      const finger = onPlane(g.plane), dt = Math.max(nowMs - g.t, 1) / 1000;
      g.v.multiplyScalar(0.5).addScaledVector(finger.clone().sub(g.finger), 0.5 / dt);
      g.finger = finger;
      g.room.clampPoint(finger.clone().add(g.offset), g.part.mesh.position);
    }
    g.t = nowMs;
    g.moved = true;
    if (!from || !to || from.name !== to.name) return null;
    return {
      surface: to.name, u0: from.u, v0: from.v, u1: to.u, v1: to.v,
      color: g.part ? g.part.def.c : null, width: g.part ? 36 : 24,
    };
  }

  function pointerUp(pointerId, nowMs) {
    const g = grabs.get(pointerId);
    if (!g) return;
    grabs.delete(pointerId);
    if (!g.part) return;
    const { body } = state.get(g.part), { position, quaternion } = g.part.mesh;
    g.part.held = false;
    if (!g.moved) g.v.set(spread(7), 6, 2.5); // a tap: the pop kick
    else if (nowMs - g.t > REST_MS) g.v.set(0, 0, 0);
    body.setEnabled(true);
    body.setTranslation(position, true);
    body.setRotation(quaternion, true);
    body.setLinvel(g.v.clampLength(0, TOP_SPEED), true);
    body.setAngvel({ x: spread(6), y: spread(6), z: spread(6) }, true);
  }

  function rebuild() {
    for (const part of parts) {
      if (part.at || part.held) continue;
      const s = state.get(part);
      s.back = true;
      s.body.setEnabled(false);
    }
  }

  function step(dt) {
    let homed = 0;
    const ticks = Math.ceil(dt / TICK - 1e-6);
    world.timestep = dt / Math.max(ticks, 1);
    for (let i = 0; i < ticks; i++) world.step();

    const ease = 1 - Math.exp(-EASE * dt);
    for (const part of parts) {
      const s = state.get(part), { position, quaternion } = part.mesh;
      if (s.back) {
        position.lerp(s.home, ease);
        quaternion.slerp(s.turn, ease);
        if (position.distanceTo(s.home) >= SNAP || quaternion.angleTo(s.turn) >= SNAP_TURN) continue;
        position.copy(s.home);
        quaternion.copy(s.turn);
        s.back = false;
        part.at = true;
        homed++;
      } else if (s.body.isEnabled()) {
        position.copy(s.body.translation());
        quaternion.copy(s.body.rotation());
      }
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt;
      s.v.y -= GRAVITY / 2 * dt;
      s.mesh.position.addScaledVector(s.v, dt);
      s.mesh.scale.setScalar(Math.max(s.life / SPARK_LIFE, 0.01));
      if (s.life <= 0) { scene.remove(s.mesh); sparks.splice(i, 1); }
    }
    return { homed };
  }

  return {
    view, parts, arena: { ...ARENA }, paint, pointerDown, pointerMove, pointerUp, rebuild, step,
    loose: () => parts.filter((p) => !p.at).length,
    dispose() { grabs.clear(); owned.forEach((thing) => thing.dispose()); view.dispose(); world.free(); },
  };
}

const api = { UNIT, toWorld, createView, createGame };
root.PopApart3D = api;
if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
