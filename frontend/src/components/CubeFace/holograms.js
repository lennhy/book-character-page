import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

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
        float scan = 0.55 + 0.45 * sin(vWorld.y * 5.0 - uTime * 3.0);
        float fine = 0.8 + 0.2 * sin(vWorld.y * 60.0);
        float flick = 0.9 + 0.1 * sin(uTime * 37.0) * sin(uTime * 11.0);
        float a = (0.18 + fres * 0.9) * scan * fine * flick * uOpacity;
        gl_FragColor = vec4(uColor * (0.7 + fres), a);
      }`,
  });
}

const box = (w, h, d, x = 0, y = 0, z = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
};
const merge = (geoms) => {
  // tiny merge: group meshes instead of pulling in BufferGeometryUtils
  const g = new THREE.Group();
  geoms.forEach(([geo, mat]) => g.add(new THREE.Mesh(geo, mat)));
  return g;
};

// ---------------------------------------------------------------------------
// placeholder figures, used until real models exist at /models/*.glb
// ---------------------------------------------------------------------------
function werewolfPlaceholder(mat) {
  const parts = [
    [new THREE.CapsuleGeometry(1.5, 3.2, 4, 10).translate(0, 0, 0), mat], // torso
    [new THREE.SphereGeometry(1.2, 14, 10).translate(0.3, 3.1, 0.4), mat], // head
    [new THREE.ConeGeometry(0.55, 1.5, 6).rotateX(Math.PI / 2).translate(0.3, 2.9, 1.9), mat], // snout
    [new THREE.ConeGeometry(0.35, 1.1, 5).translate(-0.4, 4.5, 0.2), mat], // ear
    [new THREE.ConeGeometry(0.35, 1.1, 5).translate(1.0, 4.5, 0.2), mat], // ear
    [new THREE.CapsuleGeometry(0.5, 3.0, 3, 8).rotateZ(0.6).translate(-2.6, 0.6, 0.8), mat], // arm
    [new THREE.CapsuleGeometry(0.5, 3.0, 3, 8).rotateZ(-0.6).translate(2.6, 0.6, 0.8), mat], // arm
    [new THREE.CapsuleGeometry(0.65, 2.8, 3, 8).translate(-0.9, -4.2, 0), mat], // leg
    [new THREE.CapsuleGeometry(0.65, 2.8, 3, 8).translate(0.9, -4.2, 0), mat], // leg
  ];
  return merge(parts);
}

function humanoid(mat, x, h, s = 1) {
  const g = merge([
    [new THREE.CapsuleGeometry(0.7 * s, 2.2 * h, 4, 8), mat],
    [new THREE.SphereGeometry(0.62 * s, 12, 10).translate(0, 2.1 * h, 0), mat],
    [new THREE.CapsuleGeometry(0.28 * s, 2.2 * h, 3, 6).translate(-0.5 * s, -2.4 * h, 0), mat],
    [new THREE.CapsuleGeometry(0.28 * s, 2.2 * h, 3, 6).translate(0.5 * s, -2.4 * h, 0), mat],
  ]);
  g.position.x = x;
  return g;
}
function charactersPlaceholder(mat) {
  const g = new THREE.Group();
  g.add(humanoid(mat, -2.6, 1.0));
  g.add(humanoid(mat, 0, 1.15, 1.1));
  g.add(humanoid(mat, 2.6, 0.9, 0.95));
  return g;
}
function titlePlaceholder(mat) {
  // statue on a pedestal with the title sign above it, like the title sequence
  const g = merge([
    [box(5, 0.8, 3, 0, -4.8, 0), mat],
    [new THREE.CapsuleGeometry(1.2, 3, 4, 10).translate(0, -2, 0), mat],
    [new THREE.SphereGeometry(1.0, 12, 10).translate(0.2, 0.6, 0.3), mat],
    [box(6.5, 1.1, 0.15, 0, 3.4, 0), mat],
  ]);
  return g;
}

// each id matches a video id in VideoPage.jsx: clicking the hologram opens that video
export const HOLOGRAMS = [
  {
    id: "vfx",
    title: "Live Action Footage with AI VFX Composite",
    sub: "live action + ai vfx",
    file: "/models/hf_20261228_074124_9ba410e6-a821-4e93-9077-5c823858e6e5.glb",
    placeholder: werewolfPlaceholder,
    pos: [-29, 19, 0],
    size: 14,
  },
  {
    id: "films",
    title: "Short Live Action Films",
    sub: "sci-fi, fantasy, action",
    file: "/models/hf_20261228_074127_228b9c0c-6bc8-4449-9edb-1d10edc91a30.glb",
    placeholder: charactersPlaceholder,
    pos: [29, 25, 0],
    size: 14,
  },
  {
    id: "titles",
    title: "AI 3D Title Sequences",
    sub: "werewolf statue",
    file: "/models/hf_20261228_074121_44ec2630-1e1b-4db9-8f68-630726d76a34.glb",
    placeholder: titlePlaceholder,
    pos: [29, 5, 0],
    size: 12,
  },
];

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

// builds a hologram: tries the real .glb first, falls back to the placeholder
export function createHologram(def, scene) {
  const material = makeHologramMaterial();
  const root = new THREE.Group();
  root.position.set(...def.pos);
  root.visible = false;
  const spin = new THREE.Group();
  root.add(spin);

  const holo = { def, root, spin, material, opacity: 0, ratio: 1 };

  const place = (obj) => {
    obj.traverse((o) => {
      if (o.isMesh) o.material = material;
    });
    const fitted = fit(obj, def.size);
    // how tall it really is next to the box it was fitted into (measured before it's
    // added to the scene, so the current on-screen scale doesn't skew it)
    holo.ratio = new THREE.Box3().setFromObject(fitted).getSize(new THREE.Vector3()).y / def.size;
    spin.add(fitted);
  };
  place(def.placeholder(material));

  new GLTFLoader().load(
    def.file,
    (gltf) => {
      spin.clear();
      place(gltf.scene);
    },
    undefined,
    (err) => console.warn("hologram model failed to load, using placeholder:", def.file, err)
  );

  scene.add(root);
  return holo;
}
