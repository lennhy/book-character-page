import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import "./video-page.scss";
import PageShell from "../PageShell/PageShell";

const videos = [
  {
    title: "AI 3D Title Sequences",
    description: "Title sequence for Werewolf In New York.",
    blurb: "Title Sequence for Werewolf In New York Series.",
    url: "https://youtu.be/AWYsbkIkGTs?si=ZOl8fRy3_IaOduE0",
    about: [
      "Opening titles that set the tone before the first scene. Each sequence is built around a sculpted 3D subject, such as a statue, a creature or a symbol, lit and animated like a piece of cinema rather than a motion graphics template.",
      "I design the concept, build and animate the 3D, and finish it with AI-assisted VFX, sound-ready timing and your name or title worked into the shot. Made for series, shorts, trailers and brand intros.",
    ],
  },
  {
    title: "Live Action Footage with AI VFX Composite",
    description: "Episode 2 of Werewolf In New York.",
    blurb: "Episode 2 Of Werewolf In New York.",
    url: "https://youtu.be/hsZUtfI-iZM?si=6R8DU8baHxwtogF6",
    about: [
      "Real footage, shot properly on camera, then extended with VFX that would normally need a studio budget: creatures, transformations, impossible environments and stylized looks.",
      "I handle the shoot, the edit and the AI VFX composite end to end, so the effects are planned around the footage from the start and sit in the frame naturally.",
    ],
  },
  {
    title: "Short Live Action Films",
    description: "Sci-fi, fantasy and action shorts.",
    blurb: "An extraordinary being must guide a young man to finish his art, because the fate of the world may depend on it.",
    url: "https://youtu.be/V722KkfKw8w?si=YfvrYqCCnJkyOckD",
    about: [
      "Short films in sci-fi, fantasy and action, written, directed and edited with a cinematic eye for story, performance and atmosphere.",
      "From script to final cut: camera operation, direction of actors, editing, color and AI-assisted VFX where the story needs it. Self-funded and independent, so every decision serves the story.",
    ],
  },
  {
    title: "Cinematic Commercial Ads",
    description: "Brand and product films. Coming soon.",
    blurb: "Brand and product films. Coming soon.",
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

function VideoCard({ title, description, url, index, about, onActive }) {
  const [playing, setPlaying] = useState(false);
  const id = getYouTubeId(url);
  if (!id) return null;

  return (
    <article
      className={`work-card ${playing ? "is-playing" : ""}`}
      style={{ "--i": index }}
      onMouseEnter={onActive}
      onFocus={onActive}
    >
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
      {/* phones have no hover, so each card carries its own description */}
      <div className="work-card__about">
        {about.map((t) => (
          <p key={t}>{t}</p>
        ))}
      </div>
    </article>
  );
}

// the original smaller card: 16:9 thumbnail on top, title and text below
function SmallCard({ title, blurb, url, comingSoon, index, onActive }) {
  const [playing, setPlaying] = useState(false);
  const id = comingSoon ? null : getYouTubeId(url);

  return (
    <article
      className="small-card"
      style={{ "--i": index }}
      onMouseEnter={onActive}
      onFocus={onActive}
    >
      <div className="small-card__frame">
        {comingSoon ? (
          <div className="small-card__soon">coming soon</div>
        ) : !id ? (
          <div className="small-card__soon">invalid youtube link</div>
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
            <span className="small-card__play">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          </button>
        )}
      </div>
      <h2>{title}</h2>
      <p>{blurb}</p>
    </article>
  );
}

export default function VideoPage() {
  // ?layout=large shows the big image cards, the default is the original small cards
  const [params] = useSearchParams();
  const large = params.get("layout") === "large";

  // videos without a link yet (coming soon) have no description panel
  const ready = videos.filter((v) => !v.comingSoon);
  const [active, setActive] = useState(0);
  const current = ready[active];

  return (
    <PageShell title="what i do" className={large ? "work-page--large" : "work-page--small"}>
      <section className="work-page__grid">
        {large
          ? ready.map((v, i) => (
              <VideoCard key={v.title} index={i} {...v} onActive={() => setActive(i)} />
            ))
          : videos.map((v, i) => (
              <SmallCard
                key={v.title}
                index={i}
                {...v}
                onActive={() => !v.comingSoon && setActive(ready.indexOf(v))}
              />
            ))}
      </section>

      <section className="work-detail" aria-live="polite">
        <h2 key={current.title} className="work-detail__title">{current.title}</h2>
        <div key={`${current.title}-text`} className="work-detail__text">
          {current.about.map((t) => (
            <p key={t}>{t}</p>
          ))}
        </div>
      </section>

      {large && (
        <a
          className="work-page__all"
          href="https://www.youtube.com/@Polyverge"
          target="_blank"
          rel="noopener noreferrer"
        >
          view all
        </a>
      )}
    </PageShell>
  );
}
