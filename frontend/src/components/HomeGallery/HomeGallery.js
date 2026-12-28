import { lazy, Suspense } from "react";
import "./home-gallery.scss";

// three.js is large, so it only downloads when the homepage is opened
const CubeFace = lazy(() => import("../CubeFace/CubeFace"));

export default function HomeGallery() {
  return (
    <section className="home-landing">
      <Suspense fallback={<div className="home-landing__loading" />}>
        <CubeFace />
      </Suspense>
    </section>
  );
}
