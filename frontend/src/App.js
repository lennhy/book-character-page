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

function App() {
  const [loading, setLoading] = useState(true);

  // the intro text shows for 2 seconds on every page load, as before
  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 2000);
    return () => clearTimeout(timer);
  }, []);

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
