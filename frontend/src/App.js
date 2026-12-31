import { BrowserRouter, Routes, Route } from "react-router-dom";
import { useEffect, useState } from "react";
import "./App.scss";
import Footer from "./components/Footer/Footer";
import Navbar from "./components/Navbar/Navbar";
import HomeGallery from "./components/HomeGallery/HomeGallery";
import MobileMenu from "./components/MobileNavbar/MobileMenu";
import LoadingHologram from "./components/LoadingHologram/LoadingHologram";
import VideoPage from "./components/VideoPage/VideoPage";
import IllustrationsPage from "./Pages/IllustrationsPage";
import MailchimpForm from "./components/MailchimpForm/MailchimpForm";
import ServiceInquiryForm from "./components/ServiceInquiryForm/ServiceInquiryForm";
import NovelPage from "./Pages/NovelPage";
import FilmPage from "./Pages/FilmPage";

const INTRO_KEY = "introSeen";

// the intro only plays on the homepage, once per browser session
function shouldShowIntro() {
  try {
    return window.location.pathname === "/" && !sessionStorage.getItem(INTRO_KEY);
  } catch {
    return false;
  }
}

const MIN_SHOW = 2200; // the hologram spins for at least this long (ms)
const MAX_SHOW = 6000; // and never blocks the site longer than this

function App() {
  const [loading, setLoading] = useState(shouldShowIntro);
  const [leaving, setLeaving] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const [minElapsed, setMinElapsed] = useState(false);

  // minimum and maximum time on screen
  useEffect(() => {
    if (!loading) return;
    const min = setTimeout(() => setMinElapsed(true), MIN_SHOW);
    const max = setTimeout(() => { setModelReady(true); setMinElapsed(true); }, MAX_SHOW);
    return () => { clearTimeout(min); clearTimeout(max); };
  }, [loading]);

  // when the model is ready and the minimum time has passed: fade out, then remove
  useEffect(() => {
    if (!loading || !(modelReady && minElapsed)) return;
    setLeaving(true);
    const done = setTimeout(() => {
      try {
        sessionStorage.setItem(INTRO_KEY, "1");
      } catch {}
      setLoading(false);
    }, 450);
    return () => clearTimeout(done);
  }, [loading, modelReady, minElapsed]);

  return (
    <div className="App">
      <BrowserRouter>
        {loading && <LoadingHologram leaving={leaving} onReady={() => setModelReady(true)} />}

        <Navbar />
        <MobileMenu />

        <Routes>
          <Route path="/" element={<HomeGallery play={!loading} />}></Route>
          <Route path="/film" element={<FilmPage />}></Route>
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
