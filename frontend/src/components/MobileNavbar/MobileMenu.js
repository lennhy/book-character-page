import { useEffect, useState } from "react";
import MobileNavbar from "./MobileNavbar";

// owns the open/closed state so toggling the menu only re-renders this
// component and not the whole app
export default function MobileMenu() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const toggle = () => setIsMenuOpen((prev) => !prev);

  // while the menu is open the page behind it must not scroll, otherwise the
  // menu and the page drift apart. Escape closes it.
  useEffect(() => {
    if (!isMenuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && setIsMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [isMenuOpen]);

  // rotating to a wide screen: close it so nothing stays locked
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 901px)");
    const onChange = (e) => e.matches && setIsMenuOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <>
      <div
        className={`hamburger ${isMenuOpen ? "is-open" : ""}`}
        onClick={toggle}
        role="button"
        tabIndex={0}
        aria-label={isMenuOpen ? "close menu" : "open menu"}
        aria-expanded={isMenuOpen}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), toggle())}
      >
        <span className="hamburger-word">menu</span>
        <span className="hamburger-x">
          <span className="hamburger-bar"></span>
          <span className="hamburger-bar hamburger-bar--vertical"></span>
        </span>
      </div>
      <MobileNavbar open={isMenuOpen} toggle={toggle} />
    </>
  );
}
