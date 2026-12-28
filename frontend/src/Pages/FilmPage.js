import "./film-page.scss";
import PageShell from "../components/PageShell/PageShell";

export default function FilmPage() {
  return (
    <PageShell title="film" className="film-page">
      <iframe
        src="https://www.youtube.com/embed/-Ib1vvFMVo4"
        title="YouTube video player"
        frameBorder="0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
      ></iframe>
    </PageShell>
  );
}
