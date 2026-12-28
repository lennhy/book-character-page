import * as THREE from "three";
import data from "./face-scream.json";

// the 3 second entrance: the head starts tilted back (you see the underside of the chin
// and the nose), swings forward, faces you, screams, and closes its mouth. all of it moves on bezier curves.
//
// face-scream.json holds the same cube face in 8 steps from mouth closed to wide open:
// brightness, visibility and real head depth for every cell of a 30 x 52 grid.
// the head is only this deep during the entrance. at the end it eases into the exact
// resting face, so swapping to the normal cubes can't be seen.
export const INTRO_SECONDS = 3;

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
const SWING = move(0.1, 1.75, 0.5, 0, 0.18, 1); // head comes down, in one continuous arc
const OPEN = move(1.3, 1.95, 0.45, 0, 0.2, 1); // the jaw starts before the head has landed
const CLOSE = move(2.15, 2.86, 0.5, 0, 0.3, 1);
const SETTLE = move(2.15, 2.92, 0.45, 0, 0.35, 1); // full head depth back to the resting face
const LIGHT = move(0.4, 1.6, 0.4, 0, 0.4, 1);
const LAG = 0.07; // the chin trails the forehead by this many seconds, so the head flexes a little

const mouthAt = (t) => OPEN(t) * (1 - CLOSE(t));

// the pose of the head t seconds in, as pitch, yaw and roll in degrees
function pose(t, euler) {
  const s = SWING(t);
  const arc = Math.sin(Math.PI * s); // 0 at both ends, 1 half way: the turn to the side
  const throwBack = mouthAt(t - 0.05); // the scream pushes the head back a little
  euler.set((-66 * (1 - s) - 7 * throwBack) * DEG, (-7 * (1 - s) - 15 * arc) * DEG, (3 * (1 - s) + 5 * arc) * DEG);
}

// cubes: the resting face, [x, y, z, brightness, r, g, b]. restDepth: how deep its z is drawn
export function createIntro(cubes, restDepth, scene) {
  const light = bytes(data.light); // 200 = the face's brightest blue, above that is teeth
  const alpha = bytes(data.alpha);
  const depth = bytes(data.depth); // tenths of a cube
  const level = (arr, n, c) => arr[n * CELLS + c];

  const restZ = new Float32Array(CELLS);
  const restColor = new Array(CELLS).fill(null);
  cubes.forEach(([x, y, z, , r, g, b]) => {
    const c = Math.round(21.5 - y) * COLS + Math.round(x + 14.5);
    restZ[c] = z * restDepth;
    restColor[c] = [r / 255, g / 255, b / 255];
  });

  // one cube per cell for the surface, plus cubes stacked behind it wherever the
  // neighbour sits deeper, so the head is solid from below and from the side
  const parts = []; // [cell, how many cubes behind the surface]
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
    return Math.max(1, Math.ceil(z - Math.min(...floors)) - 1); // at least one, so nothing shows through the seams
  };
  for (let c = 0; c < CELLS; c++) {
    let behind = -1;
    for (let n = 0; n < LEVELS; n++) behind = Math.max(behind, stack(n, c));
    for (let k = 0; k <= behind; k++) parts.push([c, k]);
  }

  const count = parts.length;
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.95, 0.95, 0.95),
    new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.25 }),
    count
  );
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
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
    const solid = 1 - SETTLE(t);
    // matte while it swings through the light, back to the resting shine by the end
    mesh.material.roughness = 0.45 + 0.4 * solid;
    mesh.material.metalness = 0.25 - 0.2 * solid;
    const grow = Math.min(1, 0.25 + t * 3); // cubes swell to full size as it begins
    for (let r = 0; r < ROWS; r++) {
      pose(t - (LAG * r) / (ROWS - 1), euler);
      quat.setFromEuler(euler);
      rows[r].compose(vec.set(0, faceY + PIVOT, 0), quat, size.setScalar(1));
    }

    const m = mouth * (LEVELS - 1);
    const n0 = Math.min(LEVELS - 2, Math.floor(m));
    const f = m - n0;
    const mix = (arr, c) => arr[n0 * CELLS + c] * (1 - f) + arr[(n0 + 1) * CELLS + c] * f;
    const toRest = Math.max(0, 1 - m); // colours meet the resting face exactly as the mouth shuts

    for (let i = 0; i < parts.length; i++) {
      const [c, k] = parts[i];
      const a = Math.max(0, Math.min(1, (mix(alpha, c) / 255 - 0.4) / 0.6)); // no lingering crumbs at the edges
      const s = a * grow * (k ? Math.min(1, solid * 3) * Math.max(0, a * 2 - 1) : 1);
      const z = (mix(depth, c) / 10 - k) * solid + restZ[c] * (1 - solid);
      // the cubes behind curve inward, so the jaw and skull are rounded, not a box
      const x = (c % COLS) - 14.5;
      const y = 21.5 - Math.floor(c / COLS);
      const curve = Math.min(1, k / 20) ** 1.7 * solid;
      vec.set(x * (1 - 0.3 * curve), y * (1 - 0.34 * curve) - PIVOT, z);
      local.compose(vec, flat, size.setScalar(k ? s * 1.07 : s)).premultiply(rows[Math.floor(c / COLS)]);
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
      const shade = k ? 0.62 : 1.15;
      color.setRGB(Math.min(1, color.r * shade), Math.min(1, color.g * shade), Math.min(1, color.b * shade));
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
