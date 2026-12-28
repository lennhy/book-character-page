import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import * as THREE from "three";
import data from "./face-cubes.json";
import { HOLOGRAMS, createHologram } from "./holograms";
import { INTRO_SECONDS, buildHead, createIntro, headMaterial } from "./intro";
import "./cube-face.scss";

const HOLD = [1, 0.62, 0.34, 0.14]; // how much each layer follows, from the surface inward
const TURN = { yaw: 0.62, pitch: 0.4, speed: 7 }; // how far the head turns to face the mouse (radians), and how quickly
const NECK = new THREE.Vector3(0, -4, 4); // the point inside the head it turns around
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
  const [entering, setEntering] = useState(true); // the entrance is still playing
  const mountRef = useRef(null);
  const labelRefs = useRef([]);
  const introRef = useRef(null);
  const hintRef = useRef(null);
  const [supported] = useState(hasWebGL);
  const [hovered, setHovered] = useState(false);
  const hoverRef = useRef(false);
  const onHoloRef = useRef(false); // mouse is over one of the hologram links
  const openedAt = useRef(0);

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
    const head = buildHead(data.cubes); // a solid head, not a mask: about 9 cubes deep
    const cubes = head.rest;
    const count = cubes.length;
    const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.95, 0.95, 0.95),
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
    let intro = reduceMotion ? null : createIntro(head, scene);
    let introStart = 0;
    let awake = reduceMotion ? 1 : 0; // eases the idle movement in after the entrance
    faceGroup.visible = !intro;
    if (!intro) setEntering(false);

    // --------------------------------------------------------- holograms
    const phone = window.matchMedia(PHONE);
    const holos = HOLOGRAMS.map((d) => createHologram(d, scene, () => layoutPhone()));

    // phones: where each hologram floats once the face is tapped. worked out in pixels
    // from the real label sizes, so the stack fills the free space on any phone.
    let slots = [];
    const layoutPhone = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      const unit = (2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360)) / h; // px -> world
      const labels = holos.map((_, i) => labelRefs.current[i]?.offsetHeight || 0);
      const ratios = holos.map((o) => o.ratio);
      const NAV = 72, UNDER = 10; // below the nav; between a model and its label
      const slot = (x, top, size, i) => {
        const height = size * ratios[i];
        return {
          x: (x - w / 2) * unit,
          y: (h / 2 - (top + height / 2)) * unit,
          scale: (size * unit) / holos[i].def.size,
          drop: (height / 2 + UNDER) * unit, // centre of the model down to its label
        };
      };
      if (h >= w) {
        // upright: one on top of the other
        const GAP = 26;
        const intro = introRef.current; // fades out while the stack is up, so its space is free
        const bottom = (intro ? intro.offsetTop + intro.offsetHeight : h * 0.85) - 4;
        const free = bottom - NAV - labels.reduce((a, b) => a + b, 0) - holos.length * UNDER - (holos.length - 1) * GAP;
        const size = Math.min(free / ratios.reduce((a, b) => a + b, 0), w * 0.6);
        const used = size * ratios.reduce((a, b) => a + b, 0) + (bottom - NAV - free);
        let y = NAV + (bottom - NAV - used) / 2;
        slots = holos.map((_, i) => {
          const s = slot(w / 2, y, size, i);
          y += size * ratios[i] + UNDER + labels[i] + GAP;
          return s;
        });
      } else {
        // sideways there's no height to stack, so they sit in a row
        const free = h - NAV - Math.max(...labels) - UNDER - 14;
        const size = Math.min(free / Math.max(...ratios), (w / holos.length) * 0.8);
        slots = holos.map((_, i) => slot(((i + 0.5) * w) / holos.length, NAV + (free - size * ratios[i]) / 2, size, i));
      }
    };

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
      layoutPhone();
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
    const onLeave = () => {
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
    };
    const onLookAway = () => (looking = false); // the mouse left the window
    window.addEventListener("pointermove", onLook);
    document.documentElement.addEventListener("pointerleave", onLookAway);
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
      if (intro) return; // not until the entrance is done
      if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) return;
      if (e.pointerType === "mouse" && !phone.matches) return; // desktop uses hover
      onMove(e);
      ray.setFromCamera(ndc, camera);
      const hit = ray.ray.intersectPlane(plane, world);
      const onFace = hit && (world.x / 18.5) ** 2 + ((world.y - faceY) / 25.5) ** 2 < 1;
      if (!hoverRef.current && !onFace) return;
      layoutPhone();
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
    let recede = 0; // phones: 0 = face up front, 1 = face pushed back behind the holograms

    const frame = (now = performance.now()) => {
      raf = requestAnimationFrame(frame);

      if (intro) {
        // waits, head back, until the loader is gone. runs on real time, so it takes
        // the same time on a slow phone too
        if (playRef.current && !introStart) introStart = now;
        const at = introStart ? (now - introStart) / 1000 : 0;
        if (at < INTRO_SECONDS) {
          intro.update(at, faceY);
          renderer.render(scene, camera);
          return;
        }
        intro.dispose();
        intro = null;
        faceGroup.visible = true;
        clock.getDelta();
        setEntering(false);
      }
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      awake += (1 - awake) * Math.min(1, dt * 1.5);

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
        const keep = hoverRef.current && (onHoloRef.current || (pointerIn && (px / 18.5) ** 2 + (py / 25.5) ** 2 < 1));
        if (inside || keep) lastWanted = t;
        const next = inside || keep || (hoverRef.current && t - lastWanted < 0.45);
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
      mesh.material.color.setScalar(1 - 0.78 * recede);

      for (let i = 0; i < count; i++) {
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
          hx += (dx * 0.24 + drift[i3] * 0.12) * apart;
          hy += (dy * 0.24 + drift[i3 + 1] * 0.12) * apart;
          hz += (1.6 + drift[i3 + 2] * 0.55) * apart;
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
        if (!reduceMotion && k === 0) hz += Math.sin(t * 1.3 + hx * 0.4 + hy * 0.3) * 0.25 * awake;

        // spring toward target
        vel[i3] += (hx - pos[i3]) * 38 * dt;
        vel[i3 + 1] += (hy - pos[i3 + 1]) * 38 * dt;
        vel[i3 + 2] += (hz - pos[i3 + 2]) * 38 * dt;
        const damp = Math.pow(0.0009, dt);
        vel[i3] *= damp; vel[i3 + 1] *= damp; vel[i3 + 2] *= damp;
        pos[i3] += vel[i3] * dt; pos[i3 + 1] += vel[i3 + 1] * dt; pos[i3 + 2] += vel[i3 + 2] * dt;

        dummy.position.set(pos[i3], pos[i3 + 1], pos[i3 + 2]);
        dummy.rotation.set(drift[i3 + 1] * loose[i] * 0.1, drift[i3] * loose[i] * 0.1, 0);
        dummy.scale.setScalar(k ? 1.07 : 1); // inner cubes overlap, so no light leaks through
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);

        // colour comes straight from the photo
        color.setRGB(tint[i3], tint[i3 + 1], tint[i3 + 2]);
        mesh.setColorAt(i, color);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;

      // holograms: 3d models that fade in on hover, spin slowly and bob
      const wide = mount.clientWidth / mount.clientHeight > 1;
      holos.forEach((h, idx) => {
        const target = hoverRef.current ? 1 : 0;
        h.opacity += (target - h.opacity) * Math.min(1, dt * 5);
        h.root.visible = h.opacity > 0.01;
        if (h.ready) h.shown += (1 - h.shown) * Math.min(1, dt * 4);
        h.material.uniforms.uOpacity.value = h.opacity * h.shown;
        h.material.uniforms.uTime.value = t;
        h.spin.rotation.y = t * 0.7 + idx * 2;
        h.root.position.y = h.def.pos[1] + Math.sin(t * 1.5 + idx) * 0.8;
        let drop = h.def.size * (wide ? 0.62 : 0.32);
        const slot = phone.matches && slots[idx];
        if (slot) {
          // phones: floating in front of the face, drifting forward as they appear
          h.root.position.x = slot.x;
          h.root.position.y = slot.y + Math.sin(t * 1.5 + idx) * 0.4;
          h.root.scale.setScalar(slot.scale * (0.8 + 0.2 * h.opacity));
          drop = slot.drop;
        } else if (!wide) {
          // upright tablets: all three smaller under the face
          h.root.position.x = (idx - 1) * 17;
          h.root.position.y = -16 + Math.sin(t * 1.5 + idx) * 0.8;
          h.root.scale.setScalar(0.4);
        } else {
          h.root.position.x = h.def.pos[0];
          h.root.scale.setScalar(1);
        }
        const label = labelRefs.current[idx];
        if (label) {
          world.set(h.root.position.x, h.root.position.y - drop, 0).project(camera);
          label.style.transform = `translate(-50%, 0) translate(${((world.x + 1) / 2) * mount.clientWidth}px, ${((1 - world.y) / 2) * mount.clientHeight}px)`;
          label.style.opacity = String(h.opacity);
          // the link's clickable area reaches up over the model
          const viewH = 2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360);
          const hit = `${Math.round(((2 * drop) / viewH) * mount.clientHeight)}px`;
          if (label.dataset.hit !== hit) {
            label.dataset.hit = hit;
            label.style.setProperty("--hit", hit);
          }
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
      mount.removeChild(renderer.domElement);
    };
  }, [supported]);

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
          onPointerLeave={() => (onHoloRef.current = false)}
          // the tap that opens the stack must not also press the hologram under the finger
          onClick={(e) => Date.now() - openedAt.current < 400 && e.preventDefault()}
        >
          <strong>{h.title}</strong>
          <span>{h.sub}</span>
        </Link>
      ))}
      <h1 className="cube-face__title" aria-label="polyverge">polyverge</h1>
      <div className="cube-face__intro" ref={introRef}>
        <p>provocative and visceral storytelling.</p>
        <a href="https://www.youtube.com/@Polyverge" target="_blank" rel="noopener noreferrer">watch my films</a>
      </div>
      <p className="cube-face__hint" ref={hintRef}>
        {!hovered && !entering && (
          <>
            <span className="cube-face__hint-desktop">hover the face</span>
            <span className="cube-face__hint-phone">click on face</span>
          </>
        )}
      </p>
    </div>
  );
}
