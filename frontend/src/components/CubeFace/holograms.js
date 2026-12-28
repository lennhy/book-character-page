import * as THREE from "three";

// ---------------------------------------------------------------------------
// each "hologram" is a floating tv screen showing a still from that kind of work.
// the screens orbit the face like planets around a sun (see CubeFace.js).
// ---------------------------------------------------------------------------
export const HOLOGRAMS = [
  {
    id: "vfx",
    title: "Live Action Footage with AI VFX Composite",
    sub: "live action + ai vfx",
    image: "/screens/portal.jpg",
    aspect: 2302 / 1354,
    // orbit: radius (x), speed (rad/s), starting angle
    orbit: { r: 34, speed: 0.1, start: 0.2 },
  },
  {
    id: "films",
    title: "Short Live Action Films",
    sub: "sci-fi, fantasy, action",
    image: "/screens/film.jpg",
    aspect: 2384 / 1042,
    orbit: { r: 46, speed: 0.075, start: 2.4 },
  },
  {
    id: "titles",
    title: "AI 3D Title Sequences",
    sub: "title sequence model",
    image: "/screens/statue.jpg",
    aspect: 2306 / 1326,
    orbit: { r: 58, speed: 0.058, start: 4.4 },
  },
];

export const SCREEN_WIDTH = 22;

const screenMaterial = (map) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: map },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color("#6c9bd1") },
    },
    vertexShader: `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform float uTime; uniform float uOpacity; uniform vec3 uColor;
      varying vec2 vUv;
      void main(){
        vec3 tex = texture2D(uMap, vUv).rgb;
        // a light blue wash so it reads as projected light, picture stays in colour
        vec3 col = mix(tex, tex * vec3(0.8, 0.92, 1.12) + uColor * 0.1, 0.4);
        float lines = 0.86 + 0.14 * sin(vUv.y * 520.0);
        float band = smoothstep(0.0, 0.05, abs(vUv.y - fract(uTime * 0.12))) ;
        float sweep = 1.0 + 0.22 * (1.0 - band);
        float flick = 0.96 + 0.04 * sin(uTime * 37.0) * sin(uTime * 11.0);
        col *= lines * sweep * flick;
        // bright thin frame
        vec2 e = min(vUv, 1.0 - vUv);
        float edge = 1.0 - smoothstep(0.0, 0.012, min(e.x * 1.0, e.y * 1.7));
        col = mix(col, uColor * 1.5, edge);
        gl_FragColor = vec4(col, uOpacity * 0.94);
        #include <colorspace_fragment>
      }`,
  });

const glowMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uOpacity: { value: 0 }, uColor: { value: new THREE.Color("#6c9bd1") } },
    vertexShader: `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uOpacity; uniform vec3 uColor; varying vec2 vUv;
      void main(){
        vec2 d = abs(vUv - 0.5) * 2.0;
        float g = pow(1.0 - max(d.x, d.y), 2.2);
        gl_FragColor = vec4(uColor, g * 0.35 * uOpacity);
      }`,
  });

export function createHologram(def, scene) {
  const map = new THREE.TextureLoader().load(def.image);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const w = SCREEN_WIDTH;
  const h = w / def.aspect;
  const screen = screenMaterial(map);
  const glow = glowMaterial();

  const root = new THREE.Group();
  root.visible = false;
  const glowMesh = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.35, h * 1.5), glow);
  glowMesh.position.z = -0.05;
  root.add(glowMesh);
  root.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), screen));
  scene.add(root);

  return {
    def,
    root,
    height: h,
    materials: [screen, glow],
    opacity: 0,
    dispose() {
      map.dispose();
      screen.dispose();
      glow.dispose();
      root.children.forEach((c) => c.geometry.dispose());
    },
  };
}
