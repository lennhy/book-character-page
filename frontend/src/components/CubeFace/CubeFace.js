import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import data from "./face-cubes.json";
import { HOLOGRAMS, createHologram } from "./holograms";
import "./cube-face.scss";


function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export default function CubeFace() {
  const mountRef = useRef(null);
  const labelRefs = useRef([]);
  const [supported] = useState(hasWebGL);
  const [hovered, setHovered] = useState(false);
  const hoverRef = useRef(false);

  useEffect(() => {
    if (!supported) return;
    const mount = mountRef.current;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 1, 600);

    scene.add(new THREE.AmbientLight(0xffffff, 0.35));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(-30, 40, 60);
    scene.add(key);
    const rim = new THREE.PointLight(0x6c9bd1, 1400, 160);
    rim.position.set(30, -10, 30);
    scene.add(rim);

    // ------------------------------------------------------------- cubes
    const cubes = data.cubes;
    const count = cubes.length;
    const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.95, 0.95, 0.95),
      new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.25 }),
      count
    );
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);

    const DEPTH = 7;
    const home = new Float32Array(count * 3); // where each cube belongs
    const pos = new Float32Array(count * 3); // where it is now
    const vel = new Float32Array(count * 3);
    const delay = new Float32Array(count);
    const base = new Float32Array(count); // shade 0..1
    const tint = new Float32Array(count * 3); // each cube takes its colour from the photo
    cubes.forEach(([x, y, z, l, cr, cg, cb], i) => {
      tint[i * 3] = Math.min(1, (cr / 255) * 1.15);
      tint[i * 3 + 1] = Math.min(1, (cg / 255) * 1.15);
      tint[i * 3 + 2] = Math.min(1, (cb / 255) * 1.15);
      home[i * 3] = x;
      home[i * 3 + 1] = y;
      home[i * 3 + 2] = z * DEPTH;
      // start scattered far away; they fly in and form the face
      const a = Math.random() * Math.PI * 2;
      const r = 60 + Math.random() * 60;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.sin(a) * r;
      pos[i * 3 + 2] = 40 + Math.random() * 120;
      delay[i] = Math.random() * 1.1 + (reduceMotion ? 0 : (1 - l) * 0.5);
      base[i] = 0.12 + l * 0.85;
    });
    if (reduceMotion) pos.set(home);

    let faceY = 0; // set in resize(): on wide screens the face drops so it overlaps the big title
    const faceGroup = new THREE.Group();
    faceGroup.add(mesh);
    scene.add(faceGroup);

    // --------------------------------------------------------- holograms
    const holos = HOLOGRAMS.map((d) => createHologram(d, scene));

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
    // touch: tap the face to toggle the holograms
    const onTap = (e) => {
      if (e.pointerType === "mouse") return;
      onMove(e);
      hoverRef.current = !hoverRef.current;
      setHovered(hoverRef.current);
    };
    const el = renderer.domElement;
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("pointerdown", onTap);

    // -------------------------------------------------------------- loop
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const clock = new THREE.Clock();
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const ray = new THREE.Raycaster();
    let raf;
    let tilt = { x: 0, y: 0 };
    let first = true;

    const frame = () => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;

      // pointer in face space
      ray.setFromCamera(ndc, camera);
      const hit = ray.ray.intersectPlane(plane, world);
      const px = hit ? world.x : 999;
      const py = hit ? world.y - faceY : 999;

      // over the face => holograms on (mouse). generous ellipse so they don't flicker
      if (pointerIn && !("ontouchstart" in window)) {
        const inside = (px / 20) ** 2 + (py / 27) ** 2 < 1;
        const keep = hoverRef.current && (px / 62) ** 2 + (py / 52) ** 2 < 1;
        const next = inside || keep;
        if (next !== hoverRef.current) {
          hoverRef.current = next;
          setHovered(next);
        }
      } else if (!pointerIn && hoverRef.current && !("ontouchstart" in window)) {
        hoverRef.current = false;
        setHovered(false);
      }

      // gentle head turn toward the pointer
      const tx = pointerIn ? ndc.y * -0.18 : 0;
      const ty = pointerIn ? ndc.x * 0.28 : Math.sin(t * 0.4) * 0.08;
      tilt.x += (tx - tilt.x) * 0.06;
      tilt.y += (ty - tilt.y) * 0.06;
      faceGroup.rotation.set(tilt.x, tilt.y, 0);

      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        let hx = home[i3], hy = home[i3 + 1], hz = home[i3 + 2];
        // cubes near the pointer slide slightly apart, like a ripple opening under it
        const dx = hx - px, dy = hy - py;
        const d2 = dx * dx + dy * dy;
        const near = Math.max(0, 1 - d2 / 70);
        if (near > 0) {
          const len = Math.sqrt(d2) || 1;
          const push = near * near * 0.6;
          hx += (dx / len) * push;
          hy += (dy / len) * push;
        }
        // slow breathing so the face never looks frozen
        if (!reduceMotion) hz += Math.sin(t * 1.3 + hx * 0.4 + hy * 0.3) * 0.25;

        const settle = Math.max(0, Math.min(1, (t - delay[i]) / 1.4));
        const k = first ? 0 : 1;
        // spring toward target once this cube's delay has passed
        if (settle > 0) {
          const s = 38 * settle * k + 38 * (1 - k);
          vel[i3] += (hx - pos[i3]) * s * dt;
          vel[i3 + 1] += (hy - pos[i3 + 1]) * s * dt;
          vel[i3 + 2] += (hz - pos[i3 + 2]) * s * dt;
        }
        const damp = Math.pow(0.0009, dt);
        vel[i3] *= damp; vel[i3 + 1] *= damp; vel[i3 + 2] *= damp;
        pos[i3] += vel[i3] * dt; pos[i3 + 1] += vel[i3 + 1] * dt; pos[i3 + 2] += vel[i3 + 2] * dt;

        dummy.position.set(pos[i3], pos[i3 + 1], pos[i3 + 2]);
        const spin = 1 - settle;
        dummy.rotation.set(spin * 6, spin * 5, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);

        // colour comes straight from the photo
        color.setRGB(tint[i3], tint[i3 + 1], tint[i3 + 2]);
        mesh.setColorAt(i, color);
      }
      first = false;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;

      // holograms: tv screens that fade in on hover and orbit the face like planets round a sun
      const wide = mount.clientWidth / mount.clientHeight > 1;
      const k = wide ? 1 : 0.42; // phones: a smaller, tighter solar system
      holos.forEach((h, idx) => {
        const target = hoverRef.current ? 1 : 0;
        h.opacity += (target - h.opacity) * Math.min(1, dt * 4);
        h.root.visible = h.opacity > 0.01;
        h.materials.forEach((m) => {
          m.uniforms.uOpacity.value = h.opacity;
          if (m.uniforms.uTime) m.uniforms.uTime.value = t;
        });
        const { r, speed, start } = h.def.orbit;
        const ang = start + t * speed;
        // a slightly tilted ellipse: x/z circle with a gentle rise and fall
        const px = Math.cos(ang) * r * k;
        const pz = Math.sin(ang) * r * 0.55 * k;
        const py = faceY + Math.sin(ang) * r * 0.16 * k + (idx - 1) * 3 * k;
        h.root.position.set(px, py, pz);
        h.root.scale.setScalar(k * (1 + pz / 160)); // a touch bigger when passing in front
        h.root.quaternion.copy(camera.quaternion); // always face the viewer
        const label = labelRefs.current[idx];
        if (label) {
          const front = THREE.MathUtils.smoothstep(pz, -12 * k, 8 * k); // fade labels of screens behind the head
          world.set(px, py - (h.height / 2) * k - 1.2 * k, pz).project(camera);
          label.style.transform = `translate(-50%, 0) translate(${((world.x + 1) / 2) * mount.clientWidth}px, ${((1 - world.y) / 2) * mount.clientHeight}px)`;
          label.style.opacity = String(h.opacity * (0.25 + 0.75 * front));
          label.style.zIndex = pz > 0 ? 4 : 1;
        }
      });

      renderer.render(scene, camera);
    };
    frame();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("pointerdown", onTap);
      renderer.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
      holos.forEach((h) => h.dispose());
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
        <div key={h.id} className="cube-face__label" ref={(el) => (labelRefs.current[i] = el)}>
          <strong>{h.title}</strong>
          <span>{h.sub}</span>
        </div>
      ))}
      <h1 className="cube-face__title" aria-label="polyverge">polyverge</h1>
      <div className="cube-face__intro">
        <p>provocative and visceral storytelling.</p>
        <a href="https://www.youtube.com/@Polyverge" target="_blank" rel="noopener noreferrer">watch my films</a>
      </div>
      <p className="cube-face__hint">{hovered ? "" : "hover the face"}</p>
    </div>
  );
}
