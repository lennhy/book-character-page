import { BrowserRouter, Routes, Route } from "react-router-dom";
import { useEffect, useState } from "react";
import "./App.scss";
import Footer from "./components/Footer/Footer";
import Navbar from "./components/Navbar/Navbar";
import HomeGallery from "./components/HomeGallery/HomeGallery";
import MobileMenu from "./components/MobileNavbar/MobileMenu";
import VideoPage from "./components/VideoPage/VideoPage";
import IllustrationsPage from "./Pages/IllustrationsPage";
import MailchimpForm from "./components/MailchimpForm/MailchimpForm";
import ServiceInquiryForm from "./components/ServiceInquiryForm/ServiceInquiryForm";
import NovelPage from "./Pages/NovelPage";
import FilmPage from "./Pages/FilmPage";
import SkillsPage from "./Pages/SkillsPage";

const INTRO_KEY = "introSeen";

// the intro only plays on the homepage, once per browser session
function shouldShowIntro() {
  try {
    return window.location.pathname === "/" && !sessionStorage.getItem(INTRO_KEY);
  } catch {
    return false;
  }
}

function App() {
  const [loading, setLoading] = useState(shouldShowIntro);

  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => {
      try {
        sessionStorage.setItem(INTRO_KEY, "1");
      } catch {}
      setLoading(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, [loading]);

  return (
    <div className="App">
      <BrowserRouter>
        {loading && (
          <div className="loading">
            <div className="loading__load-ruler"></div>
            <div className="loading-text">polyverge</div>
            <div className="loading__load-ruler--2"></div>
          </div>
        )}

        <Navbar />
        <MobileMenu />

        <Routes>
          <Route path="/" element={<HomeGallery />}></Route>
          <Route path="/film" element={<FilmPage />}></Route>
          <Route path="/skills" element={<SkillsPage />}></Route>
          <Route path="/novels" element={<NovelPage />}></Route>
          <Route path="/illustrations" element={<IllustrationsPage />}></Route>
          <Route path="/videopage" element={<VideoPage />}></Route>
          <Route path="/newsletter" element={<MailchimpForm />}></Route>
          <Route path="/serviceinquiry" element={<ServiceInquiryForm />}></Route>
        </Routes>
      </BrowserRouter>
      <Footer />
    </div>
  );
}

export default App;
