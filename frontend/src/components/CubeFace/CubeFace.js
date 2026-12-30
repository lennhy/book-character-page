import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import * as THREE from "three";
import { HOLOGRAMS, createHologram, createRing } from "./holograms";
import { INTRO_SECONDS, READY_SECONDS, buildHead, createIntro, headMaterial, cubeGeometry } from "./intro";
import "./cube-face.scss";

const HOLD = [1, 0.62, 0.34, 0.14]; // how much each layer follows, from the surface inward
const TURN = { yaw: 0.62, pitch: 0.4, speed: 7 }; // how far the head turns to face the mouse (radians), and how quickly
const NECK = new THREE.Vector3(0, -4, -5); // the point inside the head it turns around
const REACH = 14; // how far from the pointer cubes loosen, in cubes (the face is 30 wide)

// phones, upright or sideways. keep in sync with the "phone" mixin in _mixins.scss
const PHONE = "(max-width: 900px), (max-height: 500px) and (pointer: coarse)";


function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export default function CubeFace({ play = true }) {
  const playRef = useRef(play);
  playRef.current = play;
  const [entering, setEntering] = useState(true); // the cubes have not come together yet
  const mountRef = useRef(null);
  const labelRefs = useRef([]);
  const hintRef = useRef(null);
  const [supported] = useState(hasWebGL);
  const [hovered, setHovered] = useState(false);
  const hoverRef = useRef(false);
  const onHoloRef = useRef(false); // mouse is over one of the hologram links
  const holdRef = useRef(false); // ...because it was moved there, so the orbits wait for the click
  const openedAt = useRef(0);
  const spunAt = useRef(0); // when the rings were last dragged, so letting go doesn't count as a click

  useEffect(() => {
    if (!supported) return;
    const mount = mountRef.current;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 1, 600);

    scene.add(new THREE.AmbientLight(0xffffff, 0.17));
    // from high on the left, so the brow, nose, lips and jaw throw real shadows
    const key = new THREE.DirectionalLight(0xffffff, 3.1);
    key.position.set(-42, 52, 62);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 10, far: 170 });
    key.shadow.bias = -0.0015;
    key.shadow.normalBias = 0.25;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene.add(key);
    const rim = new THREE.PointLight(0x6c9bd1, 1400, 160);
    rim.position.set(30, -10, 30);
    scene.add(rim);

    // ------------------------------------------------------------- cubes
    const cubes = buildHead(); // the whole head, measured from photos
    const count = cubes.length;
    const mesh = new THREE.InstancedMesh(
      cubeGeometry(),
      headMaterial(),
      count
    );
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;

    const home = new Float32Array(count * 3); // where each cube belongs
    const pos = new Float32Array(count * 3); // where it is now
    const vel = new Float32Array(count * 3);
    const settled = new Uint8Array(count); // 1 = drawn in place, nothing to update
    const loose = new Float32Array(count); // 0 = in place, 1 = fully loosened by the pointer
    const drift = Float32Array.from({ length: count * 3 }, () => Math.random() * 2 - 1); // each cube's own direction
    const tint = new Float32Array(count * 3); // each cube takes its colour from the photo
    const layer = new Uint8Array(count); // 0 = surface, higher = deeper inside the head
    cubes.forEach((c, i) => {
      tint.set([c.r, c.g, c.b], i * 3);
      home.set([c.x, c.y, c.z], i * 3);
      layer[i] = c.k;
    });
    pos.set(home);

    let faceY = 0; // set in resize(): on wide screens the face drops so it overlaps the big title
    const faceGroup = new THREE.Group();
    faceGroup.add(mesh);
    scene.add(faceGroup);

    // the entrance has its own cubes; the normal face takes over when it ends
    let intro = reduceMotion ? null : createIntro(cubes, scene);
    let introStart = 0;
    let ready = !intro; // the cubes have come together, so it can be clicked
    let awake = reduceMotion ? 1 : 0; // eases the idle movement in after the entrance
    faceGroup.visible = !intro;
    if (!intro) setEntering(false);

    // --------------------------------------------------------- holograms
    const phone = window.matchMedia(PHONE);
    const holos = HOLOGRAMS.map((d) => createHologram(d, scene));
    const rings = HOLOGRAMS.map(() => createRing(scene));

    // ------------------------------------------------------------ sizing
    const resize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      // fit the face (and the holograms beside it) into view on any screen
      const wideScreen = w / h > 1;
      const halfH = wideScreen ? 40 : 50;
      faceY = wideScreen ? -2 : 6;
      faceGroup.position.y = faceY;
      const halfW = w / h > 1 ? 60 : 27; // room for the orbiting screens
      const fov = (camera.fov * Math.PI) / 180;
      const distH = halfH / Math.tan(fov / 2);
      const distW = halfW / (Math.tan(fov / 2) * camera.aspect);
      camera.position.set(0, 0, Math.max(distH, distW));
      camera.updateProjectionMatrix();
      // phones: tells the css where the top of the head is, so the hint sits just above it
      const headTop = faceY + Math.max(...cubes.map((c) => c.y));
      const viewH = 2 * camera.position.z * Math.tan(fov / 2);
      hintRef.current?.style.setProperty("--head-top", `${(0.5 - headTop / viewH) * h}px`);
    };
    resize();
    window.addEventListener("resize", resize);

    // ------------------------------------------------------------- input
    const ndc = new THREE.Vector2(9, 9);
    const world = new THREE.Vector3();
    let pointerIn = false;
    const onMove = (e) => {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      pointerIn = true;
    };
    const onLeave = (e) => {
      if (e.relatedTarget?.closest?.(".cube-face__label")) return; // a hologram drifted under the mouse
      pointerIn = false;
      ndc.set(9, 9);
    };
    // the head faces the mouse anywhere on the page, also over the nav and the holograms
    const look = new THREE.Vector2();
    let looking = false;
    const onLook = (e) => {
      if (e.pointerType === "touch") return;
      const r = renderer.domElement.getBoundingClientRect();
      look.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      looking = true;
      // holograms drift across the face: the mouse still counts as being on it
      if (e.target === renderer.domElement || e.target.closest?.(".cube-face__label")) onMove(e);
      else {
        pointerIn = false;
        ndc.set(9, 9);
      }
    };
    const onLookAway = () => (looking = false); // the mouse left the window
    window.addEventListener("pointermove", onLook);
    document.documentElement.addEventListener("pointerleave", onLookAway);
    // drag sideways to spin the rings. the holograms in front follow the mouse or finger,
    // and they keep some speed when let go
    let grab = null;
    let push = 0; // speed left from a drag, radians a second
    let perRadian = 300; // pixels of drag for one radian, set by the size of the rings
    const spin = (angle) => holos.forEach((h) => (h.angle += angle));
    const onGrab = (e) => {
      const link = e.target.closest?.(".cube-face__label");
      if (!hoverRef.current || e.button || !(link || e.target === renderer.domElement)) return;
      // grabbed one that is on the far side: that one follows the mouse instead
      const held = link && holos[labelRefs.current.indexOf(link)];
      push = 0;
      grab = { id: e.pointerId, from: e.clientX, x: e.clientX, at: e.timeStamp, sign: held && Math.sin(held.angle) < 0 ? 1 : -1, on: false };
    };
    const onDrag = (e) => {
      if (!grab || e.pointerId !== grab.id) return;
      if (!grab.on) {
        if (Math.abs(e.clientX - grab.from) < 7) return;
        grab.on = true;
        grab.x = e.clientX;
        mount.parentNode.classList.add("is-dragging");
      }
      const angle = (grab.sign * (e.clientX - grab.x)) / perRadian;
      const seconds = Math.max(0.004, (e.timeStamp - grab.at) / 1000);
      spin(angle);
      push += (Math.max(-7, Math.min(7, angle / seconds)) - push) * 0.4;
      grab.x = e.clientX;
      grab.at = e.timeStamp;
    };
    const onRelease = (e) => {
      if (!grab || e.pointerId !== grab.id) return;
      if (grab.on) {
        spunAt.current = Date.now();
        if (reduceMotion || e.timeStamp - grab.at > 90) push = 0; // held still before letting go
      }
      grab = null;
      mount.parentNode.classList.remove("is-dragging");
    };
    window.addEventListener("pointerdown", onGrab);
    window.addEventListener("pointermove", onDrag);
    window.addEventListener("pointerup", onRelease);
    window.addEventListener("pointercancel", onRelease);
    // tap the face to bring the holograms up, tap anywhere to put them away.
    // decided on release, so a swipe that scrolls the page doesn't count
    let down = null;
    const onDown = (e) => {
      if (e.pointerType !== "mouse") onMove(e);
      down = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e) => {
      const start = down;
      down = null;
      if (!ready || grab?.on) return; // not until the face has formed, and not after a drag
      if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) return;
      if (e.pointerType === "mouse" && !phone.matches) return; // desktop uses hover
      onMove(e);
      ray.setFromCamera(ndc, camera);
      const hit = ray.ray.intersectPlane(plane, world);
      const onFace = hit && (world.x / 18.5) ** 2 + ((world.y - faceY) / 25.5) ** 2 < 1;
      if (!hoverRef.current && !onFace) return;
      hoverRef.current = !hoverRef.current;
      if (hoverRef.current) openedAt.current = Date.now();
      setHovered(hoverRef.current);
    };
    const onCancel = () => (down = null);
    const el = renderer.domElement;
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onCancel);

    // -------------------------------------------------------------- loop
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const clock = new THREE.Clock();
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -10); // through the middle of the face, not behind it
    const ray = new THREE.Raycaster();
    let raf;
    const aim = { x: 0, y: 0 };
    const tilt = { x: 0, y: 0 };
    const local = new THREE.Vector3();
    const inverse = new THREE.Matrix4();
    const pivot = new THREE.Vector3();
    const canHover = window.matchMedia("(hover: hover)");
    let lastWanted = 0;
    let flow = 1; // speed of the orbits: 1 = moving, 0 = waiting for a click
    const centre = new THREE.Vector3();
    let recede = 0; // phones: 0 = face up front, 1 = face pushed back behind the holograms

    const frame = (now = performance.now()) => {
      raf = requestAnimationFrame(frame);

      if (intro) {
        // waits, head back, until the loader is gone. runs on real time, so it takes
        // the same time on a slow phone too
        if (playRef.current && !introStart) introStart = now;
        const at = introStart ? (now - introStart) / 1000 : 0;
        if (!ready && at >= READY_SECONDS) {
          ready = true;
          setEntering(false);
        }
        if (at < INTRO_SECONDS) {
          intro.update(at, faceY);
          if (!ready) {
            renderer.render(scene, camera);
            return;
          }
          // formed: the head keeps moving, and the mouse, taps and holograms work already
        } else {
          intro.dispose();
          intro = null;
          faceGroup.visible = true;
        }
      }
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      if (!intro) awake += (1 - awake) * Math.min(1, dt * 1.5);

      // pointer in face space
      ray.setFromCamera(ndc, camera);
      const hit = ray.ray.intersectPlane(plane, world);
      const px = hit ? world.x : 999;
      const py = hit ? world.y - faceY : 999;

      // holograms show only while the mouse is on the face. once on, the edge is a
      // touch wider so they don't flicker right at the outline
      // they also stay while the mouse is on a hologram, with a short grace period so
      // it can cross the gap between the face and a hologram to click it
      if (!phone.matches && canHover.matches) {
        const inside = pointerIn && (px / 17) ** 2 + (py / 24) ** 2 < 1;
        const keep = hoverRef.current && (onHoloRef.current || grab?.on || (pointerIn && ((px / 18.5) ** 2 + (py / 25.5) ** 2 < 1 || (px / 48) ** 2 + ((py - 13) / 14) ** 2 < 1))); // the face or the rings
        if (inside || keep) lastWanted = t;
        const next = inside || keep || (hoverRef.current && t - lastWanted < 1);
        if (next !== hoverRef.current) {
          hoverRef.current = next;
          setHovered(next);
        }
      }

      // the head turns to face the mouse. how far depends on where the mouse is from the
      // face, not from the middle of the screen, and it levels off at TURN
      let tx = 0;
      let ty = Math.sin(t * 0.4) * 0.08;
      if (looking) {
        const halfH = camera.position.z * Math.tan((camera.fov * Math.PI) / 360);
        const strength = reduceMotion ? 0.3 : 1;
        ty = Math.tanh((look.x * halfH * camera.aspect) / 30) * TURN.yaw * strength;
        tx = -Math.tanh((look.y * halfH - faceY) / 30) * TURN.pitch * strength;
      }
      // eased twice, so it starts and stops softly, at the same pace on any screen
      const ease = 1 - Math.exp(-dt * TURN.speed);
      aim.x += (tx * awake - aim.x) * ease;
      aim.y += (ty * awake - aim.y) * ease;
      tilt.x += (aim.x - tilt.x) * ease;
      tilt.y += (aim.y - tilt.y) * ease;
      faceGroup.rotation.set(tilt.x, tilt.y, -tilt.y * 0.1);

      // phones: the face eases back in space and dims while the holograms are up
      recede += ((hoverRef.current && phone.matches ? 1 : 0) - recede) * Math.min(1, dt * 5);
      pivot.copy(NECK).applyEuler(faceGroup.rotation);
      faceGroup.position.set(NECK.x - pivot.x, faceY + NECK.y - pivot.y, NECK.z - pivot.z - 45 * recede);

      // where the mouse is on the turned head, so the cubes loosen right under it
      faceGroup.updateMatrixWorld();
      ray.ray.applyMatrix4(inverse.copy(faceGroup.matrixWorld).invert());
      const touch = pointerIn && ray.ray.intersectPlane(plane, local);
      const fx = touch ? local.x : 999;
      const fy = touch ? local.y : 999;
      mesh.material.color.setScalar(1 - 0.4 * recede);
      if (intro) intro.setBack(-45 * recede, 1 - 0.4 * recede);

      for (let i = 0; i < count && !intro; i++) {
        const i3 = i * 3;
        let hx = home[i3], hy = home[i3 + 1], hz = home[i3 + 2];
        // cubes near the pointer loosen: even gaps open between them and they swell
        // forward a little, but they keep their order so the face always holds together
        const dx = hx - fx, dy = hy - fy;
        const d2 = dx * dx + dy * dy;
        const near = Math.max(0, 1 - d2 / (REACH * REACH));
        // the layers under the surface follow less and less, and the core stays put,
        // so there is always solid head behind the gaps
        const k = layer[i];
        const apart = near * near * (HOLD[k] || 0);
        if (apart > 0) {
          hx += (dx * 0.15 + drift[i3] * 0.05) * apart;
          hy += (dy * 0.15 + drift[i3 + 1] * 0.05) * apart;
          hz += (1.5 + drift[i3 + 2] * 0.2) * apart;
        }
        // cubes inside the head that are home already don't need moving again
        if (k > 0 && apart === 0 && loose[i] < 0.002) {
          if (settled[i]) continue;
          settled[i] = 1;
          loose[i] = 0;
          pos[i3] = hx; pos[i3 + 1] = hy; pos[i3 + 2] = hz;
          vel[i3] = vel[i3 + 1] = vel[i3 + 2] = 0;
        } else settled[i] = 0;
        loose[i] += (apart - loose[i]) * Math.min(1, dt * 6);
        // slow breathing so the face never looks frozen
        if (!reduceMotion && k === 0) hz += Math.sin(t * 1.3 + hx * 0.4 + hy * 0.3) * 0.1 * awake;

        // spring toward target
        vel[i3] += (hx - pos[i3]) * 38 * dt;
        vel[i3 + 1] += (hy - pos[i3 + 1]) * 38 * dt;
        vel[i3 + 2] += (hz - pos[i3 + 2]) * 38 * dt;
        const damp = Math.pow(0.0009, dt);
        vel[i3] *= damp; vel[i3 + 1] *= damp; vel[i3 + 2] *= damp;
        pos[i3] += vel[i3] * dt; pos[i3 + 1] += vel[i3 + 1] * dt; pos[i3 + 2] += vel[i3 + 2] * dt;

        dummy.position.set(pos[i3], pos[i3 + 1], pos[i3 + 2]);
        dummy.rotation.set(drift[i3 + 1] * loose[i] * 0.05, drift[i3] * loose[i] * 0.05, 0);
        dummy.scale.setScalar(k ? 1.07 : 1); // inner cubes overlap, so no light leaks through
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);

        // colour comes straight from the photo
        color.setRGB(tint[i3], tint[i3 + 1], tint[i3 + 2]);
        mesh.setColorAt(i, color);
      }
      if (!intro) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
      }

      // holograms: small planets that circle the head. they fade in on hover, moving out to
      // their orbits, and pass both in front of the face and behind the head
      const w = mount.clientWidth;
      const hgt = mount.clientHeight;
      const wide = w / hgt > 1;
      flow += ((holdRef.current || grab ? 0 : 1) - flow) * Math.min(1, dt * 7);
      perRadian = (hgt / (2 * Math.tan((camera.fov * Math.PI) / 360)) / camera.position.z) * (wide ? 36 : 25.5);
      if (!grab && push) {
        spin(push * dt);
        push *= Math.exp(-dt * 2.2);
        if (Math.abs(push) < 0.02) push = 0;
      }
      // level rings around the top of the head, above the ears
      centre.set(0, faceY + 13, -7 - 45 * recede);
      const px1 = hgt / (2 * Math.tan((camera.fov * Math.PI) / 360)); // pixels per unit, one unit away
      const placed = []; // labels on screen, nearest first, so they never print over each other
      holos.forEach((h, idx) => {
        const target = hoverRef.current ? 1 : 0;
        h.opacity += (target - h.opacity) * Math.min(1, dt * 5);
        h.root.visible = h.opacity > 0.01;
        if (h.ready) h.shown += (1 - h.shown) * Math.min(1, dt * 4);
        h.material.uniforms.uOpacity.value = h.opacity * h.shown;
        h.material.uniforms.uTime.value = t;
        h.spin.rotation.y = t * 0.7 + idx * 2;
        const { orbit } = h.def;
        if (h.root.visible && !reduceMotion) h.angle += ((dt * Math.PI * 2) / orbit.seconds) * flow;
        const [rx, ry, rz] = wide ? orbit.wide : orbit.tall;
        const out = 0.75 + 0.25 * h.opacity;
        const ox = Math.cos(h.angle) * rx * out;
        const oy = -Math.sin(h.angle) * ry * out; // low in front, high behind
        h.root.position.set(centre.x + ox, centre.y + oy, centre.z + Math.sin(h.angle) * rz * out);
        const ring = rings[idx];
        ring.visible = h.root.visible;
        ring.position.copy(centre);
        ring.scale.set(rx * out, ry * out, rz * out);
        ring.material.opacity = 0.7 * h.opacity;
        const grow = wide ? 1 : 1.5;
        h.root.scale.setScalar(grow);
        h.px = px1 / (camera.position.z - h.root.position.z); // pixels per unit where it is now
        h.half = (h.def.size * h.ratio * grow) / 2;
      });
      [...holos.keys()]
        .sort((a, b) => holos[b].root.position.z - holos[a].root.position.z)
        .forEach((idx) => {
          const h = holos[idx];
          const label = labelRefs.current[idx];
          if (!label) return;
          const p = h.root.position;
          const near = Math.max(0.85, Math.min(1.15, h.px / (px1 / camera.position.z))); // bigger up close
          world.set(p.x, p.y, p.z).project(camera);
          const lw = label.offsetWidth * near;
          const x = Math.max(lw / 2 + 8, Math.min(w - lw / 2 - 8, ((world.x + 1) / 2) * w));
          const model = h.half * h.px;
          const y = ((1 - world.y) / 2) * hgt - model - 6; // its label sits right above it
          // behind the head the label goes with it. a label also steps aside for a nearer one
          const over = (p.x / 21) ** 2 + ((p.y - faceY) / 27) ** 2;
          const hidden = p.z < centre.z && over < 1.1;
          const box = [x - lw / 2, y - label.offsetHeight * near, x + lw / 2, y + model * 2];
          const clash = placed.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);
          const show = !hidden && !clash;
          if (show) placed.push(box);
          h.labelShown += ((show ? 1 : 0) - h.labelShown) * Math.min(1, dt * 6);
          label.style.transform = `translate(-50%, -100%) translate(${x}px, ${y}px) scale(${near})`;
          label.style.opacity = String(h.opacity * h.shown * h.labelShown);
          label.style.pointerEvents = show ? "" : "none";
          // the link's clickable area reaches down over the model
          const hit = `${Math.round((model * 2 + 6) / near)}px`;
          if (label.dataset.hit !== hit) {
            label.dataset.hit = hit;
            label.style.setProperty("--hit", hit);
          }
        });

      renderer.render(scene, camera);
    };
    frame();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onLook);
      document.documentElement.removeEventListener("pointerleave", onLookAway);
      window.removeEventListener("pointerdown", onGrab);
      window.removeEventListener("pointermove", onDrag);
      window.removeEventListener("pointerup", onRelease);
      window.removeEventListener("pointercancel", onRelease);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onCancel);
      if (intro) intro.dispose();
      renderer.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
      holos.forEach((h) => h.material.dispose());
      rings.forEach((o) => {
        o.geometry.dispose();
        o.material.dispose();
      });
      mount.removeChild(renderer.domElement);
    };
  }, [supported]);

  // phones: the words above the head do the same as tapping the face
  const showHolograms = () => {
    hoverRef.current = true;
    openedAt.current = Date.now();
    setHovered(true);
  };

  if (!supported) {
    return (
      <div className="cube-face cube-face--fallback">
        <h1>polyverge</h1>
      </div>
    );
  }

  return (
    <div className={`cube-face ${hovered ? "is-hovered" : ""}`}>
      <div className="cube-face__stage" ref={mountRef} />
      {HOLOGRAMS.map((h, i) => (
        <Link
          key={h.id}
          to={`/videopage?video=${h.id}`}
          className="cube-face__label"
          ref={(el) => (labelRefs.current[i] = el)}
          tabIndex={hovered ? 0 : -1}
          draggable={false}
          onPointerEnter={() => (onHoloRef.current = true)}
          // only a mouse that really moves stops the orbits, not a hologram drifting under a still one
          onPointerMove={(e) => {
            if (e.pointerType !== "mouse" || !(e.movementX || e.movementY)) return;
            holdRef.current = true;
            e.currentTarget.classList.add("is-held");
          }}
          onPointerLeave={(e) => {
            onHoloRef.current = holdRef.current = false;
            e.currentTarget.classList.remove("is-held");
          }}
          // the tap that brings them up must not also press the hologram under the finger
          // and letting go after a drag isn't a click either
          onClick={(e) => (Date.now() - openedAt.current < 400 || Date.now() - spunAt.current < 250) && e.preventDefault()}
        >
          <strong>{h.title}</strong>
          <span>{h.sub}</span>
        </Link>
      ))}
      <h1 className="cube-face__title" aria-label="polyverge">polyverge</h1>
      <div className="cube-face__intro">
        <p>provocative and visceral storytelling.</p>
      </div>
      <p key={entering ? "waiting" : "ready"} className="cube-face__hint" ref={hintRef}>
        {hovered && "drag to spin"}
        {!hovered && !entering && (
          <>
            <span className="cube-face__hint-desktop">hover the face</span>
            <button type="button" className="cube-face__hint-phone" onClick={showHolograms}>click on face</button>
          </>
        )}
      </p>
    </div>
  );
}
