import * as THREE from "three";
import { loadModel } from "./loadModel";

// ---------------------------------------------------------------------------
// hologram look: fresnel glow + moving scanlines + flicker, additive light blue.
// applied to any mesh, so a real .glb dropped in /public/models gets the same look.
// ---------------------------------------------------------------------------
export function makeHologramMaterial(color = "#6c9bd1") {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: `
      varying vec3 vNormal; varying vec3 vWorld; varying vec3 vView;
      void main(){
        vec4 w = modelMatrix * vec4(position,1.0);
        vWorld = w.xyz;
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = viewMatrix * w;
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uOpacity; uniform vec3 uColor;
      varying vec3 vNormal; varying vec3 vWorld; varying vec3 vView;
      void main(){
        float fres = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.0);
        float scan = 0.72 + 0.28 * sin(vWorld.y * 8.0 - uTime * 3.0);
        float fine = 0.8 + 0.2 * sin(vWorld.y * 60.0);
        float flick = 0.9 + 0.1 * sin(uTime * 37.0) * sin(uTime * 11.0);
        float a = (0.32 + fres * 1.2) * scan * fine * flick * uOpacity;
        gl_FragColor = vec4(uColor * (0.7 + fres), a);
      }`,
  });
}

// each id matches a video id in VideoPage.jsx: clicking the hologram opens that video
// orbit: they circle the head like planets round the sun. wide / tall = how far out the path goes
// sideways, up-down and front-back on wide and upright screens.
// start = where on it they begin (radians, 1.57 = right in front). seconds = one lap, slower further out
// files are compact web copies of the original hf_*.glb models in the same folder
export const HOLOGRAMS = [
  {
    id: "vfx",
    title: "Live Action Footage with AI VFX Composite",
    sub: "live action + ai vfx",
    file: "/models/vfx.glb",
    size: 7,
    orbit: { wide: [29, 5.5, 31], tall: [21, 5, 28], start: 3.1, seconds: 18 },
  },
  {
    id: "films",
    title: "Short Live Action Films",
    sub: "sci-fi, fantasy, action",
    file: "/models/films.glb",
    size: 7,
    orbit: { wide: [36, 7, 36], tall: [25.5, 7, 32], start: 0.1, seconds: 22 },
  },
  {
    id: "titles",
    title: "AI 3D Title Sequences",
    sub: "brand events, short films, shows",
    file: "/models/titles.glb",
    size: 6,
    orbit: { wide: [43, 8.5, 41], tall: [30, 9, 36], start: 1.4, seconds: 27 },
  },
  {
    id: "ads",
    title: "Cinematic Commercial Ads",
    sub: "brand and product films",
    file: "/models/ads.glb",
    size: 7,
    orbit: { wide: [50, 10, 46], tall: [33, 11, 40], start: 4.6, seconds: 32 },
  },
];

// the thin line a hologram travels along
export function createRing(scene) {
  const points = Array.from({ length: 180 }, (_, i) => {
    const a = (i / 180) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a), -Math.sin(a), Math.sin(a));
  });
  const ring = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color: 0x8fb4dc, transparent: true, opacity: 0, depthWrite: false })
  );
  ring.frustumCulled = false;
  scene.add(ring);
  return ring;
}

// fits any model into a box of `size` units and centres it
function fit(object, size) {
  const b = new THREE.Box3().setFromObject(object);
  const dims = b.getSize(new THREE.Vector3());
  const c = b.getCenter(new THREE.Vector3());
  const k = size / Math.max(dims.x, dims.y, dims.z || 1);
  object.position.sub(c);
  const holder = new THREE.Group();
  holder.add(object);
  holder.scale.setScalar(k);
  return holder;
}

// builds a hologram. nothing stands in for the model: it fades in once it has loaded
export function createHologram(def, scene, onReady) {
  const material = makeHologramMaterial();
  const root = new THREE.Group();
  root.visible = false;
  const spin = new THREE.Group();
  root.add(spin);

  // ratio: how tall the model is next to the box it's fitted into. shown: 0..1 fade in
  const holo = { def, root, spin, material, opacity: 0, ratio: 1, angle: def.orbit.start, labelShown: 0, ready: false, shown: 0 };

  loadModel(def.file)
    .then((obj) => {
      obj.traverse((o) => {
        if (o.isMesh) o.material = material;
      });
      const fitted = fit(obj, def.size);
      // measured before it joins the scene, so the current on-screen scale doesn't skew it
      holo.ratio = new THREE.Box3().setFromObject(fitted).getSize(new THREE.Vector3()).y / def.size;
      spin.add(fitted);
      holo.ready = true;
      onReady();
    })
    .catch((err) => console.warn("hologram model failed to load:", def.file, err));

  scene.add(root);
  return holo;
}
