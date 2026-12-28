import * as THREE from "three";
import data from "./face-scream.json";

// the entrance: cubes fly in from all around and build the head, tilted back (you see the underside of the chin
// and the nose), swings forward, faces you, slowly parts its mouth, and closes it. all of it moves on bezier curves.
//
// face-scream.json holds the same cube face in 8 steps from mouth closed to slightly open:
// brightness, visibility and real head depth for every cell of a 30 x 52 grid.
// it ends in exactly the pose of the resting face, which is built from the same cubes
// (buildHead), so the swap can't be seen.
export const INTRO_SECONDS = 6.5;

const { cols: COLS, rows: ROWS, levels: LEVELS, ramp: RAMP } = data;
const CELLS = COLS * ROWS;
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const PIVOT = -8; // the height the head turns around
const DEG = Math.PI / 180;

// cubic bezier easing, same numbers as css cubic-bezier(x1, y1, x2, y2)
function bezier(x1, y1, x2, y2) {
  const curve = (a, b, u) => 3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, u = x;
    for (let i = 0; i < 22; i++) {
      if (curve(x1, x2, u) < x) lo = u;
      else hi = u;
      u = (lo + hi) / 2;
    }
    return curve(y1, y2, u);
  };
}
// a move from second `from` to second `to` along a bezier. each one starts and ends at
// zero speed and they overlap, so nothing stops dead between one pose and the next
const move = (from, to, ...points) => {
  const ease = bezier(...points);
  return (t) => ease((t - from) / (to - from));
};
const SWING = move(1.4, 4.3, 0.45, 0, 0.3, 1); // head comes down, in one continuous arc
const OPEN = move(3.5, 5.1, 0.45, 0, 0.4, 1); // the jaw starts before the head has landed
const CLOSE = move(5.1, 6.34, 0.45, 0, 0.35, 1);
const SETTLE = move(5.0, 6.4, 0.45, 0, 0.35, 1); // the chin light fades out
const LIGHT = move(2.0, 4.0, 0.4, 0, 0.4, 1);
const LAG = 0.1; // the chin trails the forehead by this many seconds, so the head flexes a little

const mouthAt = (t) => OPEN(t) * (1 - CLOSE(t));

// the cubes gathering: each one sets off at its own moment and glides into place
const FLIGHT = 1.15;
const SPREAD = 0.6; // so the last cube lands at 1.75s, just after the head starts to move
const glide = bezier(0.2, 0.25, 0.12, 1);

// the pose of the head t seconds in, as pitch, yaw and roll in degrees
function pose(t, euler) {
  const s = SWING(t);
  const arc = Math.sin(Math.PI * s); // 0 at both ends, 1 half way: the turn to the side
  const throwBack = mouthAt(t - 0.05); // opening the mouth lifts the head very slightly
  euler.set((-66 * (1 - s) - 2.5 * throwBack) * DEG, (-7 * (1 - s) - 15 * arc) * DEG, (3 * (1 - s) + 5 * arc) * DEG);
}

const LAYERS = 6; // the head is at least this many cubes thick everywhere
const light = bytes(data.light); // 200 = the face's brightest blue, above that is teeth
const alpha = bytes(data.alpha);
const depth = bytes(data.depth); // tenths of a cube
const level = (arr, n, c) => arr[n * CELLS + c];

// deepens the shadows: the darker a cube is in the photo, the more it is pulled down,
// while the bright side of the face stays as it is
const deepen = (color) => color.multiplyScalar(Math.min(1.1, Math.max(0, color.b / 0.68)) ** 1.45);
const SKIN = { roughness: 0.62, metalness: 0.1 };
export const headMaterial = () => new THREE.MeshStandardMaterial(SKIN);
const shadeOf = (k) => (k ? 0.72 : 1.3); // cubes under the surface are a little darker

// where a cube sits on the upright head. k = how many cubes behind the surface.
// they curve inward the further back they are, so the skull and jaw are round, not a box
function place(c, z, k, out) {
  const curve = Math.min(1, k / 20) ** 1.7;
  const x = (c % COLS) - 14.5;
  const y = 21.5 - Math.floor(c / COLS);
  return out.set(x * (1 - 0.3 * curve), y * (1 - 0.34 * curve), z - k);
}

// the solid head: one cube per cell for the surface, plus cubes stacked behind it, deeper
// wherever the neighbour sits further back, so there is never a hole to see through.
// cubes: the face, [x, y, z, brightness, r, g, b]
export function buildHead(cubes) {
  const restColor = new Array(CELLS).fill(null);
  cubes.forEach(([x, y, , , r, g, b]) => {
    restColor[Math.round(21.5 - y) * COLS + Math.round(x + 14.5)] = [r / 255, g / 255, b / 255];
  });
  // how many cubes cell c needs behind it at one step of the mouth (-1 = cell is empty)
  const stack = (n, c) => {
    if (level(alpha, n, c) < 8) return -1;
    const z = level(depth, n, c) / 10;
    const col = c % COLS;
    const around = [c - COLS, c + COLS, col > 0 ? c - 1 : -1, col < COLS - 1 ? c + 1 : -1];
    const floors = around.map((a, side) => {
      const open = a < 0 || a >= CELLS || level(alpha, n, a) < 128;
      return open ? (side === 1 ? -9 : -5) : level(depth, n, a) / 10;
    });
    return Math.max(LAYERS - 1, Math.ceil(z - Math.min(...floors)) - 1);
  };
  const parts = []; // [cell, how many cubes behind the surface]
  const rest = []; // the same cubes on the resting face: { x, y, z, k, r, g, b }
  const at = new THREE.Vector3();
  const color = new THREE.Color();
  for (let c = 0; c < CELLS; c++) {
    let behind = -1;
    for (let n = 0; n < LEVELS; n++) behind = Math.max(behind, stack(n, c));
    for (let k = 0; k <= behind; k++) {
      parts.push([c, k]);
      if (!restColor[c]) continue;
      place(c, level(depth, 0, c) / 10, k, at);
      deepen(color.setRGB(...restColor[c])).multiplyScalar(shadeOf(k));
      rest.push({ x: at.x, y: at.y, z: at.z, k, r: color.r, g: color.g, b: color.b });
    }
  }
  return { parts, rest, restColor };
}

export function createIntro({ parts, restColor }, scene) {
  // where every cube starts: scattered in a wide ring, some of them behind the viewer
  const from = parts.map(([, k]) => {
    const a = Math.random() * Math.PI * 2;
    const r = 60 + Math.random() * 60;
    return { a, r, z: 40 + Math.random() * 120, wait: Math.random() * SPREAD, flies: k % 3 === 0 };
  });

  const count = parts.length;
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.95, 0.95, 0.95),
    headMaterial(),
    count
  );
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  const under = new THREE.PointLight(0x9cc4f0, 0, 200); // lights the chin from below
  under.position.set(-14, -38, 50);
  scene.add(mesh, under);

  const rows = Array.from({ length: ROWS }, () => new THREE.Matrix4()); // where each row of the head is
  const local = new THREE.Matrix4();
  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const vec = new THREE.Vector3();
  const size = new THREE.Vector3();
  const color = new THREE.Color();
  const flat = new THREE.Quaternion();
  const turn = new THREE.Quaternion();

  const setRamp = (l) => {
    const p = Math.min(RAMP.length - 1.001, (l / 200) * 16);
    const i = Math.floor(p);
    const f = p - i;
    const a = RAMP[i], b = RAMP[i + 1];
    color.setRGB((a[0] + (b[0] - a[0]) * f) / 255, (a[1] + (b[1] - a[1]) * f) / 255, (a[2] + (b[2] - a[2]) * f) / 255);
  };

  // t: seconds into the entrance. faceY: where the face sits on this screen
  const update = (t, faceY) => {
    const mouth = mouthAt(t);
    for (let r = 0; r < ROWS; r++) {
      pose(t - (LAG * r) / (ROWS - 1), euler);
      quat.setFromEuler(euler);
      rows[r].compose(vec.set(0, faceY + PIVOT, 0), quat, size.setScalar(1));
    }

    const m = mouth * (LEVELS - 1);
    const n0 = Math.min(LEVELS - 2, Math.floor(m));
    const f = m - n0;
    const mix = (arr, c) => arr[n0 * CELLS + c] * (1 - f) + arr[(n0 + 1) * CELLS + c] * f;
    const toRest = Math.max(0, 1 - mouth * 3); // colours meet the resting face exactly as the mouth shuts

    for (let i = 0; i < parts.length; i++) {
      const [c, k] = parts[i];
      const a = Math.max(0, Math.min(1, (mix(alpha, c) / 255 - 0.4) / 0.6)); // no lingering crumbs at the edges
      const s = k ? Math.max(0, a * 2 - 1) : a;
      place(c, mix(depth, c) / 10, k, vec);
      vec.y -= PIVOT;
      const home = rows[Math.floor(c / COLS)];
      const start = from[i];
      const e = t > FLIGHT + SPREAD ? 1 : glide((t - start.wait) / FLIGHT);
      if (e === 1) {
        local.compose(vec, flat, size.setScalar(k ? s * 1.07 : s)).premultiply(home);
      } else {
        // on its way: spirals in towards its place on the head, tumbling as it goes
        vec.applyMatrix4(home);
        const away = 1 - e;
        const angle = start.a + away * 0.9;
        vec.x += (Math.cos(angle) * start.r - vec.x) * away;
        vec.y += (Math.sin(angle) * start.r - vec.y) * away;
        vec.z += (start.z - vec.z) * away;
        turn.setFromEuler(euler.set(away * 6, away * 5, 0)).multiply(quat);
        // the hidden cubes behind the surface don't fly, they fill in at the end
        local.compose(vec, turn, size.setScalar(start.flies ? s : s * Math.max(0, e * 4 - 3)));
      }
      mesh.setMatrixAt(i, local);

      const l = mix(light, c);
      setRamp(l);
      if (l < 16) color.multiplyScalar(l / 16); // inside of the mouth goes fully black
      const rc = restColor[c];
      if (rc && toRest > 0) {
        color.r += (rc[0] - color.r) * toRest;
        color.g += (rc[1] - color.g) * toRest;
        color.b += (rc[2] - color.b) * toRest;
      }
      deepen(color).multiplyScalar(shadeOf(k));
      mesh.setColorAt(i, color);
    }

    under.intensity = 4600 * (1 - 0.88 * LIGHT(t)) * (1 - SETTLE(t));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  };

  const dispose = () => {
    scene.remove(mesh, under);
    mesh.geometry.dispose();
    mesh.material.dispose();
    mesh.dispose();
  };

  return { update, dispose };
}
