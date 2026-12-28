import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import "./navbar.scss";
import logo from '../../assets/polyverge-logo.png';

const Navbar = () => {
  const { pathname } = useLocation();
  const onLanding = pathname === "/";

  // black banner behind the nav once the page has scrolled under it
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const check = () => setScrolled(window.scrollY > 8);
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, [pathname]);
  const addSubNav = () =>{
    // if (location.pathname !== '/'){
    return(
      <>
      {/* <NavLink className="nav-links" to="/clients">CLient Work</NavLink> */}
      <NavLink className="nav-links" to="/videopage">What I Do</NavLink>
      <a
        className="nav-links"
        href="https://www.youtube.com/@Polyverge"
        target="_blank"
        rel="noopener noreferrer">Films And Series
      </a>
      <NavLink className="nav-links" to="/novels">Illustrated Novels</NavLink>
      <NavLink className="nav-links" to="/illustrations">Art</NavLink>
      </>
    );
    // }

  }
  return (
    <>
      <nav className={`navigation ${scrolled ? "is-scrolled" : ""}`}>
        <div className="left">
          {/* the logo shows on the landing page; everywhere else it's a clear way back */}
          {onLanding ? (
            <NavLink id="logo" to="/"> <img src={logo} className="" alt="polyverge"/> </NavLink>
          ) : (
            <NavLink className="nav-links nav-home" to="/">Home</NavLink>
          )}
          {addSubNav()}
          <NavLink className="nav-links" to="/newsletter">Newsletter</NavLink>
        </div>
        <div className="right">
          <NavLink className="nav-links nav-cta" to="/serviceinquiry">
            <span className="cta-swap">
              <span>Start your video campaign</span>
              <span aria-hidden="true">Let's work together</span>
            </span>
          </NavLink>
        </div>
      </nav>
    </>
  );
};

export default Navbar;
