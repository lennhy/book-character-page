import React, { useState } from "react";
import "./video-page.scss";
import PageShell from "../PageShell/PageShell";

const videos = [
  {
    title: "AI 3D Title Sequences",
    description: "Title sequence for Werewolf In New York.",
    url: "https://youtu.be/AWYsbkIkGTs?si=ZOl8fRy3_IaOduE0",
  },
  {
    title: "Live Action Footage with AI VFX Composite",
    description: "Episode 2 of Werewolf In New York.",
    url: "https://youtu.be/hsZUtfI-iZM?si=6R8DU8baHxwtogF6",
  },
  {
    title: "Short Live Action Films",
    description: "Sci-fi, fantasy and action shorts.",
    url: "https://youtu.be/V722KkfKw8w?si=YfvrYqCCnJkyOckD",
  },
  {
    title: "Cinematic Commercial Ads",
    description: "Brand and product films. Coming soon.",
    comingSoon: true,
    url: "",
  },
];

// pulls the 11-character video id out of any common youtube link format
function getYouTubeId(url) {
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  return match ? match[1] : null;
}

function VideoCard({ title, description, url, index }) {
  const [playing, setPlaying] = useState(false);
  const id = getYouTubeId(url);
  if (!id) return null;

  return (
    <article className={`work-card ${playing ? "is-playing" : ""}`} style={{ "--i": index }}>
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
          title={title}
          frameBorder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      ) : (
        <button className="work-card__button" onClick={() => setPlaying(true)} aria-label={`play ${title}`}>
          <img
            src={`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`}
            alt=""
            loading="lazy"
            // not every video has a max-res thumbnail, fall back to the standard one
            onError={(e) => {
              if (!e.currentTarget.dataset.fallback) {
                e.currentTarget.dataset.fallback = "1";
                e.currentTarget.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
              }
            }}
          />
          <span className="work-card__shade" />
          <span className="work-card__text">
            <strong>{title}</strong>
            <span>{description}</span>
          </span>
          <span className="work-card__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </button>
      )}
    </article>
  );
}

export default function VideoPage() {
  // videos without a link yet (coming soon) stay hidden until a url is added
  const ready = videos.filter((v) => !v.comingSoon);
  return (
    <PageShell title="what i do">
      <section className="work-page__grid">
        {ready.map((v, i) => (
          <VideoCard key={v.title} index={i} {...v} />
        ))}
      </section>
      <a
        className="work-page__all"
        href="https://www.youtube.com/@Polyverge"
        target="_blank"
        rel="noopener noreferrer"
      >
        view all
      </a>
    </PageShell>
  );
}
