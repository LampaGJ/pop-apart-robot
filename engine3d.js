// Pop-Apart 3D view: turns an object definition into a lit three.js scene.
// A classic script (no modules) so the page works from file://. The caller passes three.js in.
(function (root) {
'use strict';
const { W, H, FLOOR, thickness } = typeof module === 'object' && module.exports ? require('./engine.js') : root.PopApart;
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

const api = { UNIT, toWorld, createView };
root.PopApart3D = api;
if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
