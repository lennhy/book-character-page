import { useEffect, useRef } from "react";
import * as THREE from "three";
import "./flip-box.scss";

// cover art for the book; drop a different file at this path to change it
const COVER = `${process.env.PUBLIC_URL}/books/what-gods-lie-below.jpg`;
const TITLE = "WHAT GODS LIE BELOW";

// small canvas texture helper
function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// the title down the spine, always short enough to fit
function drawSpine(g, w, h) {
  g.save();
  g.fillStyle = "#0d0d10";
  g.fillRect(0, 0, w, h);
  g.translate(w / 2, h / 2);
  g.rotate(Math.PI / 2);
  g.fillStyle = "#e8edf3";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "64px 'Bebas Neue', Impact, sans-serif";
  const fit = Math.min(1, (h * 0.86) / g.measureText(TITLE).width);
  g.scale(fit, fit);
  g.fillText(TITLE, 0, 0);
  g.restore();
}

export default function FlipBox() {
  const mountRef = useRef(null);

  useEffect(() => {
    const mount = mountRef.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) {
      return undefined; // no WebGL: the figure's fallback text stays
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 5, 30);
    camera.position.set(0, 0, 12.8);

    scene.add(new THREE.AmbientLight(0xffffff, 0.75));
    const key = new THREE.DirectionalLight(0xffffff, 1.7);
    key.position.set(4, 5, 8);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.9);
    fill.position.set(-5, -1, 6);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0x6c9bd1, 1.4);
    rim.position.set(-6, 2, -5);
    scene.add(rim);

    // ----- book -----
    const H = 5.4;
    const T = 0.9; // thickness
    const BOARD = 0.07;
    let W = H * (2 / 3);

    const book = new THREE.Group();
    const tilt = new THREE.Group(); // pointer tilt sits outside the spin
    tilt.add(book);
    scene.add(tilt);

    const leather = new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: 0.55, metalness: 0.15 });
    const pagesSide = new THREE.MeshStandardMaterial({
      roughness: 0.9,
      map: canvasTexture(256, 64, (g, w, h) => {
        g.fillStyle = "#e9e2d2";
        g.fillRect(0, 0, w, h);
        g.strokeStyle = "rgba(120,105,80,0.35)";
        for (let y = 2; y < h; y += 3) {
          g.beginPath();
          g.moveTo(0, y);
          g.lineTo(w, y);
          g.stroke();
        }
      }),
    });
    const pagesPlain = new THREE.MeshStandardMaterial({ color: 0xe9e2d2, roughness: 0.9 });
    const coverMat = new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.5, metalness: 0.1 });
    const spineMat = new THREE.MeshStandardMaterial({
      roughness: 0.5,
      metalness: 0.15,
      map: canvasTexture(128, 512, drawSpine),
    });
    // the font may arrive after the first draw: draw the title again once it is there
    let gone = false;
    document.fonts?.load("64px 'Bebas Neue'", TITLE).then(() => {
      if (gone) return;
      const { image } = spineMat.map;
      drawSpine(image.getContext("2d"), image.width, image.height);
      spineMat.map.needsUpdate = true;
    }).catch(() => {});

    let frontBoard, backBoard, pages, spine, spineArt;
    const build = () => {
      if (frontBoard) {
        [frontBoard, backBoard, pages, spine, spineArt].forEach((m) => {
          book.remove(m);
          m.geometry.dispose();
        });
      }
      // box face order: +x, -x, +y, -y, +z (front), -z (back)
      frontBoard = new THREE.Mesh(new THREE.BoxGeometry(W, H, BOARD), [leather, leather, leather, leather, coverMat, leather]);
      frontBoard.position.z = T / 2 - BOARD / 2;
      backBoard = new THREE.Mesh(new THREE.BoxGeometry(W, H, BOARD), [leather, leather, leather, leather, leather, leather]);
      backBoard.position.z = -T / 2 + BOARD / 2;
      pages = new THREE.Mesh(new THREE.BoxGeometry(W - 0.12, H - 0.16, T - BOARD * 2), [
        pagesSide, pagesPlain, pagesSide, pagesSide, pagesPlain, pagesPlain,
      ]);
      pages.position.x = 0.05;
      // the spine fills the gap between the covers and never shares a face with them:
      // two faces at the same depth flicker through each other
      spine = new THREE.Mesh(new THREE.BoxGeometry(0.1, H, T - BOARD * 2), leather);
      spine.position.x = -W / 2 + 0.05;
      // its title is a sheet laid just over the whole left side
      spineArt = new THREE.Mesh(new THREE.PlaneGeometry(T, H), spineMat);
      spineArt.rotation.y = -Math.PI / 2;
      spineArt.position.x = -W / 2 - 0.004;
      book.add(frontBoard, backBoard, pages, spine, spineArt);
    };
    build();

    // load the cover art, then fit the book to the picture's shape
    const loader = new THREE.TextureLoader();
    loader.load(
      COVER,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        const ratio = tex.image.width / tex.image.height;
        W = H * Math.min(0.85, Math.max(0.55, ratio));
        coverMat.map = tex;
        coverMat.emissive.set(0xffffff);
        coverMat.emissiveMap = tex;
        coverMat.emissiveIntensity = 0.4;
        coverMat.color.set(0xffffff);
        coverMat.needsUpdate = true;
        build();
      },
      undefined,
      () => {
        // no image: a plain title cover
        coverMat.map = canvasTexture(512, 768, (g, w, h) => {
          g.fillStyle = "#101216";
          g.fillRect(0, 0, w, h);
          g.fillStyle = "#e8edf3";
          g.textAlign = "center";
          g.font = "92px 'Bebas Neue', Impact, sans-serif";
          ["WHAT GODS", "LIE", "BELOW"].forEach((l, i) => g.fillText(l, w / 2, 300 + i * 100));
        });
        coverMat.color.set(0xffffff);
        coverMat.needsUpdate = true;
      }
    );

    // ----- sizing -----
    const resize = () => {
      const w = mount.clientWidth || 300;
      const h = mount.clientHeight || 400;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    // ----- interaction: drag to spin, pointer tilts, idle sway -----
    let yaw = -0.5;
    let vel = 0;
    let dragging = false;
    let lastX = 0;
    let hoverX = 0;
    let hoverY = 0;
    const el = renderer.domElement;
    const down = (e) => {
      dragging = true;
      lastX = e.clientX;
      vel = 0;
      el.setPointerCapture?.(e.pointerId);
    };
    const move = (e) => {
      const r = el.getBoundingClientRect();
      hoverX = ((e.clientX - r.left) / r.width - 0.5) * 2;
      hoverY = ((e.clientY - r.top) / r.height - 0.5) * 2;
      if (dragging) {
        const d = (e.clientX - lastX) * 0.012;
        yaw += d;
        vel = d;
        lastX = e.clientX;
      }
    };
    const up = () => (dragging = false);
    const leave = () => {
      hoverX = 0;
      hoverY = 0;
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", leave);

    const clock = new THREE.Clock();
    let raf;
    const loop = () => {
      const t = clock.getElapsedTime();
      if (!dragging) {
        yaw += vel;
        vel *= 0.94;
        // ease back toward a gentle sway that always favours the front cover
        const home = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2 + Math.sin(t * 0.6) * 0.55 - 0.25;
        yaw += (home - yaw) * 0.015;
      }
      book.rotation.y = yaw;
      tilt.rotation.x += (hoverY * 0.18 - tilt.rotation.x) * 0.08;
      tilt.rotation.z += (-hoverX * 0.05 - tilt.rotation.z) * 0.08;
      tilt.position.y = Math.sin(t * 1.1) * 0.12;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    loop();

    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("pointerleave", leave);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
      [leather, pagesSide, pagesPlain, coverMat, spineMat].forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      renderer.dispose();
      if (el.parentNode === mount) mount.removeChild(el);
    };
  }, []);

  return (
    <figure className="book3d">
      <div className="book3d__stage" ref={mountRef} role="img" aria-label="3D model of the book What Gods Lie Below. Drag to turn it." />
      <figcaption className="book3d__caption">
        <h2>What Gods Lie Below</h2>
        <span>coming soon</span>
        <em>drag to turn the book</em>
      </figcaption>
    </figure>
  );
}
