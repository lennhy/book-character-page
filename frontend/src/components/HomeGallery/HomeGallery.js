import { lazy, Suspense } from "react";
import "./home-gallery.scss";

// three.js is large, so it only downloads when the homepage is opened
const CubeFace = lazy(() => import("../CubeFace/CubeFace"));

// play: true once the loading hologram is gone, which starts the face's entrance
export default function HomeGallery({ play = true }) {
  return (
    <section className="home-landing">
      <Suspense fallback={<div className="home-landing__loading" />}>
        <CubeFace play={play} />
      </Suspense>
    </section>
  );
}
