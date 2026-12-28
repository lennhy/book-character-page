import * as THREE from "three";
import data from "./face-scream.json";

// the 3 second entrance: the head starts tilted back (you see the underside of the chin
// and the nose), swings forward, faces you, screams, and closes its mouth.
//
// face-scream.json holds the same cube face in 6 steps from mouth closed to wide open:
// brightness, visibility and real head depth for every cell of a 30 x 50 grid.
// the head is only this deep during the entrance. at the end it eases into the exact
// resting face, so swapping to the normal cubes can't be seen.
export const INTRO_SECONDS = 3;

const { cols: COLS, rows: ROWS, levels: LEVELS, ramp: RAMP } = data;
const CELLS = COLS * ROWS;
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const PIVOT = -8; // the height the head turns around
const DEG = Math.PI / 180;

// [seconds, value] keyframes, eased between
const PITCH = [[0, -66], [0.35, -63], [1.05, -24], [1.55, 6], [1.85, -5], [2.3, -4], [2.75, 1.5], [3, 0]];
const YAW = [[0, -7], [0.35, -8], [1.05, -21], [1.55, 1], [1.8, 0]];
const ROLL = [[0, 3], [1.05, 7], [1.55, 0]];
const MOUTH = [[0, 0], [1.45, 0], [1.85, 1], [2.3, 1], [2.75, 0]];
const SOLID = [[0, 1], [2.3, 1], [2.95, 0]]; // 1 = full head depth, 0 = resting face
const NECK = [[0, 1], [0.9, 1], [1.5, 0]];

function at(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t <= t1) {
      const [t0, v0] = keys[i - 1];
      const k = (t - t0) / (t1 - t0);
      return v0 + (v1 - v0) * k * k * (3 - 2 * k);
    }
  }
  return keys[keys.length - 1][1];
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
    return Math.max(0, Math.ceil(z - Math.min(...floors)) - 1);
  };
  for (let c = 0; c < CELLS; c++) {
    let behind = -1;
    for (let n = 0; n < LEVELS; n++) behind = Math.max(behind, stack(n, c));
    for (let k = 0; k <= behind; k++) parts.push([c, k]);
  }

  // a short neck that stays upright while the head tips, then crumbles away
  const neck = [];
  for (let y = 0; y < 15; y++) {
    const r = 7.4 + Math.max(0, y - 8) * 0.25;
    for (let x = -Math.floor(r); x <= Math.floor(r); x++) {
      const front = Math.sqrt(Math.max(0, r * r - x * x));
      const ragged = 11 + Math.random() * 4; // uneven bottom edge
      if (y > ragged) continue;
      for (let k = 0; k < 3; k++) neck.push([x, -y, front - k, Math.random()]);
    }
  }

  const count = parts.length + neck.length;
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

  const head = new THREE.Matrix4();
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
    const mouth = at(MOUTH, t);
    const solid = at(SOLID, t);
    // matte while it swings through the light, back to the resting shine by the end
    mesh.material.roughness = 0.45 + 0.4 * solid;
    mesh.material.metalness = 0.25 - 0.2 * solid;
    const grow = Math.min(1, 0.25 + t * 3); // cubes swell to full size as it begins
    const shake = mouth > 0.9 ? 1 : 0;
    euler.set(
      at(PITCH, t) * DEG + shake * Math.sin(t * 83) * 0.012,
      at(YAW, t) * DEG + shake * Math.sin(t * 71) * 0.014,
      at(ROLL, t) * DEG
    );
    quat.setFromEuler(euler);
    head.compose(vec.set(0, faceY + PIVOT, 0), quat, size.set(1, 1, 1));

    const m = mouth * (LEVELS - 1);
    const n0 = Math.min(LEVELS - 2, Math.floor(m));
    const f = m - n0;
    const mix = (arr, c) => arr[n0 * CELLS + c] * (1 - f) + arr[(n0 + 1) * CELLS + c] * f;
    const toRest = Math.max(0, 1 - m); // colours meet the resting face exactly as the mouth shuts

    for (let i = 0; i < parts.length; i++) {
      const [c, k] = parts[i];
      const a = Math.min(1, mix(alpha, c) / 255);
      const s = a * grow * (k ? Math.min(1, solid * 3) : 1);
      const z = (mix(depth, c) / 10 - k) * solid + restZ[c] * (1 - solid);
      // the cubes behind curve inward, so the jaw and skull are rounded, not a box
      const x = (c % COLS) - 14.5;
      const y = 21.5 - Math.floor(c / COLS);
      const curve = Math.min(1, k / 20) ** 1.7 * solid;
      vec.set(x * (1 - 0.3 * curve), y * (1 - 0.34 * curve) - PIVOT, z);
      local.compose(vec, flat, size.setScalar(k ? s * 1.07 : s)).premultiply(head);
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

    const stay = at(NECK, t);
    const lean = at(PITCH, t) / -66; // the throat sits further forward while the head is back
    for (let j = 0; j < neck.length; j++) {
      const [x, y, z, r] = neck[j];
      const gone = Math.max(0, Math.min(1, (1 - stay) * 1.8 - r * 0.8));
      vec.set(x, faceY - 14 - 5 * (1 - lean) + y - gone * gone * 14, z - 6 + lean * 6);
      local.compose(vec, flat, size.setScalar(Math.max(0, 1 - gone) * grow));
      mesh.setMatrixAt(parts.length + j, local);
      setRamp(30 + 14 * (y / 14) + r * 12);
      color.multiplyScalar(0.6);
      mesh.setColorAt(parts.length + j, color);
    }
    under.intensity = 4600 * at([[0, 1], [0.5, 1], [1.2, 0.12], [2.3, 0.12], [2.9, 0]], t);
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
