import { NavLink } from "react-router-dom";
import "./mobile-navbar.scss";

const MobileNavbar = ({ open, toggle }) => {
  // while closed the links must not be reachable with the keyboard
  const tab = open ? 0 : -1;
  return (
    <nav className={`mobile-navigation ${open ? "is-open" : ""}`} aria-hidden={!open}>
      <div className="mobile-navigation__links">
        <NavLink to="/videopage" onClick={toggle} tabIndex={tab}>What I do</NavLink>
        <a
          href="https://www.youtube.com/@Polyverge"
          target="_blank"
          rel="noopener noreferrer"
          onClick={toggle}
          tabIndex={tab}
        >
          Films &amp; Series
        </a>
        <NavLink to="/novels" onClick={toggle} tabIndex={tab}>Illustrated Novels</NavLink>
        <NavLink to="/illustrations" onClick={toggle} tabIndex={tab}>Art</NavLink>
        <NavLink to="/newsletter" onClick={toggle} tabIndex={tab}>Newsletter</NavLink>
      </div>
      <NavLink to="/serviceinquiry" className="mobile-cta" onClick={toggle} tabIndex={tab}>
        <span className="cta-swap">
          <span>Start your video campaign</span>
          <span aria-hidden="true">Let's work together</span>
        </span>
      </NavLink>
    </nav>
  );
};

export default MobileNavbar;
