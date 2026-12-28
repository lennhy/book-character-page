import { useState } from "react";
import MobileNavbar from "./MobileNavbar";

// owns the open/closed state so toggling the menu only re-renders this
// component and not the whole app
export default function MobileMenu() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const toggle = () => setIsMenuOpen((prev) => !prev);

  return (
    <>
      <div
        className={`hamburger ${isMenuOpen ? "is-open" : ""}`}
        onClick={toggle}
      >
        <span className="hamburger-bar"></span>
        <span className="hamburger-bar hamburger-bar--vertical"></span>
      </div>
      <MobileNavbar scale={isMenuOpen ? "100%" : "0"} toggle={toggle} />
    </>
  );
}
