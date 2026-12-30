import * as THREE from "three";
import data from "./face-head.json";

// the entrance: cubes fly in from all around and build the head, tilted back with its mouth open (you see the
// underside of the chin and the nose). it swings forward to face you, and the mouth slowly closes as it settles.
// all of it moves on bezier curves.
//
// face-head.json is the head itself, measured from photos of 7 angles: for every cube its place,
// brightness, how far under the surface it is, and how much it moves with the jaw.
// the entrance and the resting face are the same cubes, so the swap at the end can't be seen.
export const INTRO_SECONDS = 5;
export const READY_SECONDS = 1.6; // the cubes have come together: from here on the face can be clicked

const RAMP = data.ramp;
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const numbers = (s) => new Int16Array(bytes(s).buffer); // hundredths of a unit
const [X, Y, Z] = [numbers(data.x), numbers(data.y), numbers(data.z)];
const light = bytes(data.light); // 200 = the face's brightest blue, above that is teeth
const jaw = bytes(data.jaw); // 255 = moves fully with the jaw
const layer = bytes(data.layer); // 0 = surface, 1 = under it, 2 = inside the mouth
const COUNT = data.count;
export const CUBE = data.size;
const [HINGE_Y, HINGE_Z] = data.hinge; // the jaw turns here, just in front of the ears
const JAW_OPEN = (7 * Math.PI) / 180;
const PIVOT = { y: -6, z: -5 }; // the point inside the head it turns around
const BANDS = 48; // the head is posed in this many slices, top to bottom
const TOP = 22, BOTTOM = -26;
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
const SWING = move(1.15, 3.95, 0.45, 0, 0.3, 1); // head comes down, in one continuous arc
const CLOSE = move(2.9, 4.8, 0.45, 0, 0.35, 1); // the mouth is open from the start, and shuts as the head settles
const SETTLE = move(3.6, 4.9, 0.45, 0, 0.35, 1); // the chin light fades out
const LIGHT = move(1.6, 3.6, 0.4, 0, 0.4, 1);
const LAG = 0.1; // the chin trails the forehead by this many seconds, so the head flexes a little

const mouthAt = (t) => 1 - CLOSE(t);

// the cubes gathering: each one sets off at its own moment and glides into place
const FLIGHT = 1.05;
const SPREAD = 0.5; // so the last cube lands at 1.55s, just after the head starts to move
const glide = bezier(0.2, 0.25, 0.12, 1);

// the pose of the head t seconds in, as pitch, yaw and roll in degrees
function pose(t, euler) {
  const s = SWING(t);
  const arc = Math.sin(Math.PI * s); // 0 at both ends, 1 half way: the turn to the side
  const throwBack = mouthAt(t - 0.05); // the open mouth lifts the head very slightly
  euler.set((-66 * (1 - s) - 2.5 * throwBack) * DEG, (-7 * (1 - s) - 15 * arc) * DEG, (3 * (1 - s) + 5 * arc) * DEG);
}

// deepens the shadows: the darker a cube is in the photo, the more it is pulled down,
// while the bright side of the face stays as it is
const deepen = (color) => color.multiplyScalar(Math.min(1.1, Math.max(0, color.b / 0.68)) ** 1.45);
const SKIN = { roughness: 0.9, metalness: 0 };
export const cubeGeometry = () => new THREE.BoxGeometry(CUBE * 0.95, CUBE * 0.95, CUBE * 0.95);
export const headMaterial = () => new THREE.MeshStandardMaterial(SKIN);
const shadeOf = (k) => (k ? 0.72 : 1.3); // cubes under the surface are a little darker

const colorOf = (l, out) => {
  const p = Math.min(RAMP.length - 1.001, (l / 200) * 16);
  const i = Math.floor(p);
  const f = p - i;
  const a = RAMP[i], b = RAMP[i + 1];
  out.setRGB((a[0] + (b[0] - a[0]) * f) / 255, (a[1] + (b[1] - a[1]) * f) / 255, (a[2] + (b[2] - a[2]) * f) / 255);
  return l < 16 ? out.multiplyScalar(l / 16) : out; // the inside of the mouth is fully black
};

// the resting head: { x, y, z, k, r, g, b } for every cube. k = 0 on the surface
export function buildHead() {
  const color = new THREE.Color();
  return Array.from({ length: COUNT }, (_, i) => {
    deepen(colorOf(light[i], color)).multiplyScalar(shadeOf(layer[i]));
    return { x: X[i] / 100, y: Y[i] / 100, z: Z[i] / 100, k: layer[i], r: color.r, g: color.g, b: color.b };
  });
}

export function createIntro(head, scene) {
  // where every cube starts: scattered in a wide ring, some of them behind the viewer
  const from = head.map((c, i) => {
    const a = Math.random() * Math.PI * 2;
    const r = 60 + Math.random() * 60;
    return { a, r, z: 40 + Math.random() * 120, wait: Math.random() * SPREAD, flies: c.k === 0 && i % 2 === 0 };
  });

  const mesh = new THREE.InstancedMesh(cubeGeometry(), headMaterial(), COUNT);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  const color = new THREE.Color();
  head.forEach((c, i) => mesh.setColorAt(i, color.setRGB(c.r, c.g, c.b)));
  const under = new THREE.PointLight(0x9cc4f0, 0, 200); // lights the chin from below
  under.position.set(-14, -38, 50);
  const group = new THREE.Group(); // moves the whole head back when the holograms come up on phones
  group.add(mesh);
  scene.add(group, under);

  const bands = Array.from({ length: BANDS }, () => new THREE.Matrix4()); // where each slice of the head is
  const bandOf = Uint8Array.from(head, (c) =>
    Math.max(0, Math.min(BANDS - 1, Math.round(((TOP - c.y) / (TOP - BOTTOM)) * (BANDS - 1))))
  );
  const local = new THREE.Matrix4();
  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const vec = new THREE.Vector3();
  const size = new THREE.Vector3();
  const flat = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  const chew = new THREE.Quaternion();

  // t: seconds into the entrance. faceY: where the face sits on this screen
  const update = (t, faceY) => {
    const mouth = mouthAt(t);
    for (let r = 0; r < BANDS; r++) {
      pose(t - (LAG * r) / (BANDS - 1), euler);
      quat.setFromEuler(euler);
      bands[r].compose(vec.set(0, faceY + PIVOT.y, PIVOT.z), quat, size.setScalar(1));
    }

    for (let i = 0; i < COUNT; i++) {
      const c = head[i];
      vec.set(c.x, c.y, c.z);
      let spin = flat;
      if (jaw[i] && mouth > 0) {
        const angle = JAW_OPEN * mouth * (jaw[i] / 255);
        const cos = Math.cos(angle), sin = Math.sin(angle);
        const y = c.y - HINGE_Y, z = c.z - HINGE_Z;
        vec.y = HINGE_Y + y * cos - z * sin;
        vec.z = HINGE_Z + y * sin + z * cos;
        spin = chew.set(Math.sin(angle / 2), 0, 0, Math.cos(angle / 2));
      }
      vec.y -= PIVOT.y;
      vec.z -= PIVOT.z;
      const home = bands[bandOf[i]];
      const start = from[i];
      const e = t > FLIGHT + SPREAD ? 1 : glide((t - start.wait) / FLIGHT);
      const full = c.k ? 1.07 : 1;
      if (e === 1) {
        local.compose(vec, spin, size.setScalar(full)).premultiply(home);
      } else {
        // on its way: spirals in towards its place on the head, tumbling as it goes
        vec.applyMatrix4(home);
        const away = 1 - e;
        const angle = start.a + away * 0.9;
        vec.x += (Math.cos(angle) * start.r - vec.x) * away;
        vec.y += (Math.sin(angle) * start.r - vec.y) * away;
        vec.z += (start.z - vec.z) * away;
        turn.setFromEuler(euler.set(away * 6, away * 5, 0)).multiply(quat);
        // half of the cubes don't fly, they fill in at the end
        local.compose(vec, turn, size.setScalar(start.flies ? 1 + away * 0.6 : full * Math.max(0, e * 4 - 3)));
      }
      mesh.setMatrixAt(i, local);
    }

    under.intensity = 4600 * (1 - 0.88 * LIGHT(t)) * (1 - SETTLE(t));
    mesh.instanceMatrix.needsUpdate = true;
  };

  const dispose = () => {
    scene.remove(group, under);
    mesh.geometry.dispose();
    mesh.material.dispose();
    mesh.dispose();
  };

  // same as the resting face: pushed back and a little darker behind the holograms
  const setBack = (z, dim) => {
    group.position.z = z;
    mesh.material.color.setScalar(dim);
  };

  return { update, setBack, dispose };
}
