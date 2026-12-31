// Pop-Apart in 3D: turns an object definition into a lit three.js scene, and plays it with Rapier physics.
// A classic script (no modules) so the page works from file://. The caller passes in the vendor bundle: three.js, its addons, Rapier.
(function (root) {
'use strict';
const node = typeof module === 'object' && module.exports;
const { W, H, FLOOR, PAD, MATERIALS, thickness } = node ? require('./engine.js') : root.PopApart;
const { createShaper } = node ? require('./damage.js') : root.PopApartDamage;
const UNIT = 100; // stage pixels per world unit
const INK = '#2b2b3a', SKY = ['#a9e1ff', '#fff3c4'], GRASS = '#8fd694';
const EDGE = 0.05; // softened prism edge, in world units
const YAW = Math.PI / 9, PITCH = Math.PI / 18; // camera: 20 degrees to the right, looking 10 degrees down

const toWorld = (px, py, pz) => ({ x: (px - W / 2) / UNIT, y: (FLOOR - py) / UNIT, z: pz / UNIT });

const materialOf = (p) => p.m || 'plastic';

function createView({ def, ...lib }) {
  const { THREE, RoundedBoxGeometry } = lib, shaper = createShaper(lib);
  const owned = []; // everything that holds GPU memory
  const own = (thing) => { owned.push(thing); return thing; };
  const paintOf = (color) => own(new THREE.MeshStandardMaterial({ color, roughness: 0.5 }));

  function skinOf(p) { // the paint of a part, with the look of its material
    const { rough, metal, opacity } = MATERIALS[materialOf(p)], paint = paintOf(p.c);
    return Object.assign(paint, { roughness: rough, metalness: metal, opacity, transparent: opacity < 1 });
  }

  function solid(p) {
    const d = thickness(p) / UNIT;
    if (p.s === 'box') {
      const w = p.w / UNIT, h = p.h / UNIT;
      const radius = Math.max(0, Math.min((p.round ?? 22) / UNIT, w / 2, h / 2, d / 2));
      return new RoundedBoxGeometry(w, h, d, 3, radius);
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
    const mesh = new THREE.Mesh(own(shaper.toughen(solid(p))), skinOf(p));
    mesh.receiveShadow = true;
    mesh.castShadow = !mesh.material.transparent; // light goes through glass
    if (p.s === 'ball' && p.eye) {
      // A cap just proud of the ball's front, as wide as the flat view's pupil, turned to look at the camera.
      const cap = new THREE.SphereGeometry(p.r * 1.01 / UNIT, 40, 12, 0, Math.PI * 2, 0, Math.asin(0.45)).rotateX(Math.PI / 2);
      cap.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-PITCH, YAW, 0, 'YXZ')));
      const pupil = new THREE.Mesh(own(shaper.remember(cap)), paintOf(INK));
      pupil.receiveShadow = true;
      Object.assign(pupil.material, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); // stays on top in a dent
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

  return { scene, camera, parts, shaper, dispose() { owned.forEach((thing) => thing.dispose()); scene.clear(); } };
}

// The unseen box that keeps parts in view, in world units; the ground is y 0. The camera sees all of it.
const ARENA = { x0: -11, x1: 8, y1: 10.4, z0: -5, z1: 2.4 };
// The wall paint sheet stands at z0 and is wider than the arena, so it fills the sky in the camera frame.
const GLASS = { x0: -20, x1: 11.5, y1: 12.5 };
const GRAVITY = 18, TOP_SPEED = 30, REST_MS = 80, TICK = 1 / 60;
const EASE = 6, SNAP = 0.03, SNAP_TURN = 0.1; // flight home: rate per second, and how close counts as home
const SPARK_LIFE = 0.6;
const PULL = 30; // stage pixels a finger moves before it pulls; a shorter touch is a bonk
const RUBBER_HOLD = 3; // the bonk that knocks an attached rubber part off
const SAG = 0.06, TILT = 0.08; // how a cracked part hangs: world units down, radians
const CRACK_INK = { glass: '#ffffff' };
const STAGE_EVENT = { dented: 'dent', cracked: 'crack', broken: 'break' };

// A playable world for one object. The caller has already awaited RAPIER.init().
function createGame({ RAPIER, def, random = Math.random, ...lib }) {
  const { THREE } = lib, view = createView({ def, ...lib });
  const { scene, camera, shaper } = view;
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

  // A body is switched on only while its part or chunk is free. Attached, held and flying ones touch nothing.
  function bodyFor(desc, material) {
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
      .setEnabled(false).setCcdEnabled(true).setLinearDamping(0.15).setAngularDamping(2.5));
    world.createCollider(desc.setFriction(0.7).setRestitution(MATERIALS[material].bounce), body);
    return body;
  }
  const parts = [], state = new Map(); // state: what the engine keeps for each part and each chunk
  for (const { def: d, mesh } of view.parts) {
    const material = materialOf(d);
    const part = { def: d, mesh, material, at: true, held: false, health: 1, stage: 'whole', chunks: [] };
    parts.push(part);
    state.set(part, {
      body: bodyFor(collider(d), material), back: false, home: mesh.position.clone(), turn: mesh.quaternion.clone(),
      glow: own(new THREE.MeshBasicMaterial({ color: d.c })),
      skins: [mesh, ...mesh.children].map((m) => m.geometry), // the surfaces that dent together
      hits: 0, easing: false, cracks: [], lines: null,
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

  // What a finger can touch: whole parts, and the chunks of broken ones. Chunks that fly home to join are left alone.
  function* touchable() {
    for (const part of parts) {
      if (part.stage !== 'broken') { if (!part.held) yield { part, chunk: null }; continue; }
      if (!state.get(part).back) for (const chunk of part.chunks) if (!chunk.held) yield { part, chunk };
    }
  }
  function nearest(nx, ny) { // the closest part or chunk on this ray that no finger holds
    aim(nx, ny);
    let best = null;
    for (const { part, chunk } of touchable()) {
      const [hit] = ray.intersectObject((chunk || part).mesh);
      if (hit && (!best || hit.distance < best.distance)) best = { part, chunk, ...hit, sight: ray.ray.direction.clone() };
    }
    return best;
  }
  function pick(nx, ny) {
    for (const { part, chunk } of touchable()) (chunk || part).mesh.updateMatrixWorld();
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

  const grabs = new Map(); // pointerId -> what that finger touches or holds, and where it last was
  const teller = (events, part) => (type) => events.push({ type, part, material: part.material });

  // Lets a part or chunk go into the physics world from where it is now.
  function setFree(item, v, spin) {
    const { body } = state.get(item);
    body.setEnabled(true);
    body.setTranslation(item.mesh.position, true);
    body.setRotation(item.mesh.quaternion, true);
    body.setLinvel(v, true);
    body.setAngvel({ x: spread(spin), y: spread(spin), z: spread(spin) }, true);
  }
  // Where the centre of a part or chunk may be, at its present turn, so that all of it is in the arena.
  function roomFor({ mesh }) {
    const reach = new THREE.Box3().setFromObject(mesh, true).translate(mesh.position.clone().negate());
    return new THREE.Box3(new THREE.Vector3(x0, 0, z0).sub(reach.min), new THREE.Vector3(x1, y1, z1).sub(reach.max));
  }

  // ---- damage ----
  function hop(item) {
    const v = state.get(item).body.linvel();
    setFree(item, { x: v.x * 0.5 + spread(1), y: 4, z: v.z * 0.5 + spread(1) }, 4);
  }
  // A cracked part hangs loose: a little lower and tilted, but not into the ground.
  function hang({ mesh }, { home, turn }) {
    const wide = new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3()).x;
    const angle = Math.min(TILT, 0.5 / wide) * (random() < 0.5 ? -1 : 1);
    mesh.quaternion.copy(turn).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), angle));
    mesh.position.copy(home).y -= SAG;
    mesh.position.y -= Math.min(0, new THREE.Box3().setFromObject(mesh, true).min.y);
  }
  function showCracks({ mesh, material }, s) {
    if (!s.lines) {
      const ink = new THREE.MeshBasicMaterial({ color: CRACK_INK[material] || INK, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      s.lines = new THREE.Mesh(undefined, ink);
      s.lines.raycast = () => {}; // a finger touches the part, not its cracks
      mesh.add(s.lines);
    }
    s.lines.geometry.dispose();
    s.lines.geometry = shaper.crackRibbons(mesh.geometry, s.cracks);
  }
  function shatter(part, s) {
    const { mesh, material } = part, [few, many] = MATERIALS[material].chunks;
    const count = few + Math.min(many - few, Math.floor(random() * (many - few + 1)));
    mesh.updateMatrixWorld();
    mesh.visible = false;
    s.body.setEnabled(false);
    for (const { centre, geometry, corners } of shaper.split(mesh.geometry, count, random)) {
      const chunk = { mesh: new THREE.Mesh(geometry, mesh.material), held: false };
      chunk.mesh.castShadow = chunk.mesh.receiveShadow = true;
      chunk.mesh.position.copy(mesh.localToWorld(centre.clone()));
      chunk.mesh.quaternion.copy(mesh.quaternion);
      scene.add(chunk.mesh);
      part.chunks.push(chunk);
      state.set(chunk, {
        body: bodyFor(RAPIER.ColliderDesc.convexHull(corners), material),
        home: centre.clone().applyQuaternion(s.turn).add(s.home), turn: s.turn,
      });
      const out = chunk.mesh.position.clone().sub(mesh.position).normalize().multiplyScalar(3);
      setFree(chunk, { x: out.x + spread(3), y: out.y + 2.5, z: out.z + 3 + spread(1) }, 5);
    }
    burst(part);
  }
  function clearDamage(part) { // the marks and pieces that are extra meshes
    const s = state.get(part);
    if (s.lines) { s.lines.removeFromParent(); s.lines.geometry.dispose(); s.lines.material.dispose(); }
    for (const chunk of part.chunks) {
      scene.remove(chunk.mesh);
      chunk.mesh.geometry.dispose();
      world.removeRigidBody(state.get(chunk).body);
      state.delete(chunk);
    }
    part.chunks = [];
    Object.assign(s, { cracks: [], lines: null, hits: 0 });
  }
  function makeWhole(part) {
    const s = state.get(part);
    clearDamage(part);
    s.skins.forEach((skin) => shaper.undent(skin, 1));
    part.mesh.position.copy(s.home);
    part.mesh.quaternion.copy(s.turn);
    s.back = s.easing = false;
    Object.assign(part, { at: true, health: 1, stage: 'whole' });
    part.mesh.visible = true;
  }

  // One hit on a part, or on a chunk of it. The place and direction are in the part's own space.
  function hurt({ part, chunk, place, dir }, events) {
    const say = teller(events, part);
    if (chunk) { hop(chunk); return say('bonk'); }
    const s = state.get(part), { hp, dent } = MATERIALS[part.material], before = part.stage;
    const falls = part.at && (before === 'cracked' || (hp === Infinity && s.hits + 1 >= RUBBER_HOLD));
    s.hits++;
    s.easing = false;
    part.health = Math.max(0, 1 - s.hits / hp);
    part.stage = part.health === 0 ? 'broken' : part.health <= 0.5 ? 'cracked' : part.health < 1 ? 'dented' : 'whole';
    if (falls) {
      part.at = false;
      roomFor(part).clampPoint(part.mesh.position, part.mesh.position);
      say('fall');
    }
    if (dent) shaper.dent(s.skins, place, dir, dent);
    say(part.stage === before ? 'bonk' : STAGE_EVENT[part.stage]);
    if (part.stage === 'broken') return shatter(part, s);
    if (part.stage === 'cracked') {
      // A new hit cracks a new place; a hit on a crack changes nothing more.
      const { reach } = part.mesh.geometry.userData;
      if (s.cracks.length < 4 && s.cracks.every((k) => k.point.distanceTo(place) > reach)) s.cracks.push(shaper.crack(part.mesh.geometry, place, dir, random));
      showCracks(part, s);
      if (part.at) hang(part, s);
    }
    if (falls) setFree(part, { x: spread(3), y: 2.5, z: 2.5 }, 4);
    else if (!part.at) hop(part);
  }

  // The touched place and the push, in the touched mesh's own space. The push goes mostly straight into the surface.
  function touchOf({ part, chunk, point: at, face, object, sight }) {
    const { mesh } = chunk || part, out = face.normal.clone().transformDirection(object.matrixWorld);
    const dir = sight.clone().addScaledVector(out, -2).transformDirection(mesh.matrixWorld.clone().invert());
    return { part, chunk, place: mesh.worldToLocal(at.clone()), dir };
  }
  // A bonk with no finger, at the middle of the part's front (for render checks).
  function bonk(part) {
    const events = [], { mesh } = part;
    if (part.stage === 'broken' || part.held || state.get(part).back) return { events };
    mesh.updateMatrixWorld();
    ray.set(new THREE.Box3().setFromObject(mesh, true).getCenter(new THREE.Vector3()).addScaledVector(facing, -20), facing);
    const [hit] = ray.intersectObject(mesh);
    if (hit) hurt(touchOf({ part, chunk: null, ...hit, sight: facing }), events);
    return { events };
  }

  // ---- fingers ----
  // Another finger or the wrench may have changed the pressed thing since the touch.
  const canTake = ({ part, chunk }) => (chunk
    ? part.chunks.includes(chunk) && !chunk.held && !state.get(part).back
    : part.stage !== 'broken' && !part.held);

  function pointerDown(pointerId, nx, ny, nowMs) {
    letGo(pointerId, nowMs, false); // a lost pointerup must not leave a part held, and is no bonk
    const hit = pick(nx, ny);
    const grab = { touch: null, held: null, x: nx, y: ny, t: nowMs, v: new THREE.Vector3(), paint: surface(nx, ny) };
    grabs.set(pointerId, grab);
    if (!hit) return { part: null, chunk: null, events: [] };
    grab.touch = touchOf(hit);
    aim(nx, ny);
    grab.plane = new THREE.Plane().setFromNormalAndCoplanarPoint(facing, hit.point);
    grab.miss = hit.point.clone().sub(onPlane(grab.plane)); // not zero when the touch was beside the part
    return { part: hit.part, chunk: hit.chunk, events: [] };
  }

  // The finger has pulled: it now holds what it pressed.
  function take(grab, events) {
    const { part, chunk, place } = grab.touch, item = chunk || part, { position } = item.mesh, s = state.get(item);
    if (!chunk) {
      if (part.at) { burst(part); teller(events, part)('pop'); }
      part.at = s.back = false;
    }
    item.held = true;
    grab.held = item;
    s.body.setEnabled(false);
    // It may have moved since the press; hold it by the place that was touched.
    const touched = item.mesh.localToWorld(place.clone());
    grab.plane.setFromNormalAndCoplanarPoint(facing, touched);
    aim(grab.x, grab.y);
    grab.finger = onPlane(grab.plane);
    grab.offset = position.clone().sub(touched).add(grab.miss);
    grab.room = roomFor(item); // it does not turn while held, so this stays true
    grab.room.clampPoint(position, position);
  }

  function pointerMove(pointerId, nx, ny, nowMs) {
    const g = grabs.get(pointerId), events = [];
    if (!g) return { stroke: null, events };
    if (g.touch && !g.held) {
      if (Math.hypot((nx - g.x) * W / 2, (ny - g.y) * H / 2) <= PULL) return { stroke: null, events };
      if (canTake(g.touch)) take(g, events);
      else g.touch = null; // nothing left to pull: this finger paints
    }
    const from = g.paint, to = g.paint = surface(nx, ny); // surface() also aims the ray
    if (g.held) {
      const finger = onPlane(g.plane), dt = Math.max(nowMs - g.t, 1) / 1000;
      g.v.multiplyScalar(0.5).addScaledVector(finger.clone().sub(g.finger), 0.5 / dt);
      g.finger = finger;
      g.room.clampPoint(finger.clone().add(g.offset), g.held.mesh.position);
    }
    g.t = nowMs;
    const stroke = !from || !to || from.name !== to.name ? null : {
      surface: to.name, u0: from.u, v0: from.v, u1: to.u, v1: to.v,
      color: g.held ? g.touch.part.def.c : null, width: g.held ? 36 : 24,
    };
    return { stroke, events };
  }

  function letGo(pointerId, nowMs, tap) {
    const g = grabs.get(pointerId), events = [];
    if (!g) return { events };
    grabs.delete(pointerId);
    if (g.held) {
      g.held.held = false;
      if (nowMs - g.t > REST_MS) g.v.set(0, 0, 0);
      setFree(g.held, g.v.clampLength(0, TOP_SPEED), 6);
    } else if (tap && g.touch && canTake(g.touch) && !state.get(g.touch.part).back) hurt(g.touch, events);
    return { events };
  }
  const pointerUp = (pointerId, nowMs) => letGo(pointerId, nowMs, true);

  // The wrench. A part in a hand, or with a chunk in a hand, waits for the next turn of the wrench.
  function rebuild() {
    for (const part of parts) {
      if (part.held || part.chunks.some((k) => k.held)) continue;
      const s = state.get(part);
      if (part.stage === 'broken') {
        for (const chunk of part.chunks) state.get(chunk).body.setEnabled(false);
        s.back = true;
        continue;
      }
      if (part.stage !== 'whole') s.easing = true;
      if (!part.at || part.stage === 'cracked') s.back = true; // off, or hanging
      s.body.setEnabled(false);
      clearDamage(part);
      Object.assign(part, { health: 1, stage: 'whole' });
    }
    return { events: [] };
  }

  function flyHome(item, ease) { // true when it is close enough to snap
    const { home, turn } = state.get(item), { position, quaternion } = item.mesh;
    position.lerp(home, ease);
    quaternion.slerp(turn, ease);
    return position.distanceTo(home) < SNAP && quaternion.angleTo(turn) < SNAP_TURN;
  }
  function follow(item) {
    const { body } = state.get(item);
    if (!body.isEnabled()) return;
    item.mesh.position.copy(body.translation());
    item.mesh.quaternion.copy(body.rotation());
  }

  function step(dt) {
    const events = [];
    const ticks = Math.ceil(dt / TICK - 1e-6);
    world.timestep = dt / Math.max(ticks, 1);
    for (let i = 0; i < ticks; i++) world.step();

    const ease = 1 - Math.exp(-EASE * dt);
    for (const part of parts) {
      const s = state.get(part);
      if (s.easing) s.easing = !s.skins.map((skin) => shaper.undent(skin, ease)).every(Boolean);
      if (s.back) {
        const flying = part.stage === 'broken' ? part.chunks : [part];
        if (!flying.map((item) => flyHome(item, ease)).every(Boolean)) continue;
        makeWhole(part);
        events.push({ type: 'home', part, material: part.material });
      } else [part, ...part.chunks].forEach(follow);
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt;
      s.v.y -= GRAVITY / 2 * dt;
      s.mesh.position.addScaledVector(s.v, dt);
      s.mesh.scale.setScalar(Math.max(s.life / SPARK_LIFE, 0.01));
      if (s.life <= 0) { scene.remove(s.mesh); sparks.splice(i, 1); }
    }
    return { events };
  }

  return {
    view, parts, arena: { ...ARENA }, paint, pointerDown, pointerMove, pointerUp, bonk, rebuild, step,
    loose: () => parts.filter((p) => !p.at).length,
    dispose() { grabs.clear(); parts.forEach(clearDamage); owned.forEach((thing) => thing.dispose()); view.dispose(); world.free(); },
  };
}

const api = { UNIT, toWorld, createView, createGame };
root.PopApart3D = api;
if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
