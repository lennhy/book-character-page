import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { makeHologramMaterial } from "../CubeFace/holograms";
import "./loading-hologram.scss";

// the werewolf statue, shown as a spinning hologram while the site loads
const MODEL = "/models/hf_20261228_074121_44ec2630-1e1b-4db9-8f68-630726d76a34.glb";

export default function LoadingHologram({ onReady, leaving }) {
  const mountRef = useRef(null);
  const readyRef = useRef(onReady);
  readyRef.current = onReady;

  useEffect(() => {
    const mount = mountRef.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      readyRef.current && readyRef.current(); // no webgl: nothing to wait for
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.set(0, 1.2, 15);
    camera.lookAt(0, 0, 0);

    const material = makeHologramMaterial("#6c9bd1");
    const spin = new THREE.Group(); // this is what rotates
    const bob = new THREE.Group();
    bob.add(spin);
    scene.add(bob);

    new GLTFLoader().load(
      MODEL,
      (gltf) => {
        const obj = gltf.scene;
        obj.traverse((o) => {
          if (o.isMesh) o.material = material;
        });
        // centre the model on its own middle and scale it to a fixed height
        const box = new THREE.Box3().setFromObject(obj);
        const size = box.getSize(new THREE.Vector3());
        const centre = box.getCenter(new THREE.Vector3());
        obj.position.sub(centre);
        const holder = new THREE.Group();
        holder.add(obj);
        holder.scale.setScalar(2.6 / Math.max(size.x, size.y, size.z || 1));
        spin.add(holder);
        readyRef.current && readyRef.current();
      },
      undefined,
      () => readyRef.current && readyRef.current() // model failed: don't block the site
    );

    const resize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      // keep the model a good size on tall phone screens too
      camera.position.z = w / h < 1 ? 12 / Math.max(0.55, w / h) : 15;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener("resize", resize);

    const clock = new THREE.Clock();
    let raf;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const t = clock.getElapsedTime();
      spin.rotation.y = t * 1.3;
      bob.position.y = Math.sin(t * 1.6) * 0.15;
      material.uniforms.uTime.value = t;
      material.uniforms.uOpacity.value = Math.min(1, t * 1.2); // fades in
      renderer.render(scene, camera);
    };
    frame();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      renderer.dispose();
      material.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div className={`loader ${leaving ? "loader--leaving" : ""}`} role="status" aria-label="loading">
      <div className="loader__stage" ref={mountRef} />
    </div>
  );
}
