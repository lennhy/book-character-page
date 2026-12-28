import React, { useState } from "react";
import "./video-page.scss";

const videos = [
  {
    title: "AI 3D Title Sequences",
    description: "Title Sequence for Werewolf In New York Series.",
    url: "https://youtu.be/AWYsbkIkGTs?si=ZOl8fRy3_IaOduE0",
  },
  {
    title: "Live Action Footage with AI VFX Composite",
    description: "Episode 2 Of Werewolf In New York.",
    url: "https://youtu.be/hsZUtfI-iZM?si=6R8DU8baHxwtogF6",
  },
  {
    title: "Short Live Action Films",
    description:
      "An extraordinary being must guide a young man to finish his art, because the fate of the world may depend on it.",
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

function VideoCard({ title, description, url, comingSoon, index }) {
  const [playing, setPlaying] = useState(false);
  const id = comingSoon ? null : getYouTubeId(url);

  return (
    <article className="work-card" style={{ "--i": index }}>
      <div className="work-card__frame">
        {comingSoon ? (
          <div className="work-card__soon">coming soon</div>
        ) : !id ? (
          <div className="work-card__soon">invalid youtube link</div>
        ) : playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
            title={title}
            frameBorder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        ) : (
          <button onClick={() => setPlaying(true)} aria-label={`play ${title}`}>
            <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" />
            <span className="work-card__play">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          </button>
        )}
      </div>
      <h2>{title}</h2>
      <p>{description}</p>
    </article>
  );
}

export default function VideoPage() {
  return (
    <main className="work-page">
      <h1 className="work-page__title">what i do</h1>
      <section className="work-page__grid">
        {videos.map((v, i) => (
          <VideoCard key={v.title} index={i} {...v} />
        ))}
      </section>
    </main>
  );
}
