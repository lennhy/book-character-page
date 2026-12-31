import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map(); // file -> promise, so the intro and the landing page share one download
const WAIT = [600, 1500, 3000, 6000]; // pauses between tries when a download drops (ms)

async function fetchModel(file) {
  for (let i = 0; ; i++) {
    try {
      return (await loader.loadAsync(file)).scene;
    } catch (err) {
      if (i >= WAIT.length) throw err;
      await new Promise((r) => setTimeout(r, WAIT[i]));
    }
  }
}

// resolves with a fresh copy of the model
export function loadModel(file) {
  if (!cache.has(file)) {
    const p = fetchModel(file);
    p.catch(() => cache.delete(file)); // gave up: let a later visit try again
    cache.set(file, p);
  }
  return cache.get(file).then((scene) => scene.clone());
}
