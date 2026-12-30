import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import "./video-page.scss";
import PageShell from "../PageShell/PageShell";

// id: what the landing page holograms link to (/videopage?video=id)
const videos = [
  {
    id: "vfx",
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
    id: "titles",
    title: "AI 3D Title Sequences",
    description: "Title sequence for Werewolf In New York.",
    blurb: "Title Sequence for Werewolf In New York Series.",
    url: "https://youtu.be/AWYsbkIkGTs?si=ZOl8fRy3_IaOduE0",
    about: [
      "Opening titles that set the tone before the first scene. Each sequence is built around a sculpted 3D subject, such as a statue, a creature or a symbol, lit and animated like a piece of cinema rather than a motion graphics template.",
      "I design the concept, build and animate the 3D, and finish it with AI-assisted VFX, sound-ready timing and your name or title worked into the shot. Made for brand events, short films, shows and trailers.",
    ],
  },
  {
    id: "films",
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
    id: "ads",
    title: "Cinematic Commercial Ads",
    description: "Cinematic ads and campaigns for brands.",
    blurb: "Cinematic ads and campaigns for brands.",
    comingSoon: true, // no video yet: the box says so, the description still shows
    url: "",
    about: [
      "I create cinematic commercial ads and campaigns for brands. Your product or service gets the same care as a film: a real story, strong lighting and a look people remember.",
      "I handle it from concept to final cut, including the shoot, the edit and AI VFX when an idea needs more than a camera can capture. Made for product launches, brand campaigns and social ads.",
    ],
  },
];

// pulls the 11-character video id out of any common youtube link format
function getYouTubeId(url) {
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  return match ? match[1] : null;
}

function VideoCard({ title, blurb, url, index, about, comingSoon, onActive, open }) {
  const [playing, setPlaying] = useState(open);
  const cardRef = useRef(null);

  // opened from a hologram: bring this card into view. it is already playing, or if there is
  // no video yet, the description is what to see: in the panel, or under the card on phones
  useEffect(() => {
    if (!open) return;
    const panel = document.querySelector(".work-detail");
    if (!comingSoon) cardRef.current?.scrollIntoView({ block: "center" });
    else if (panel?.offsetParent) panel.scrollIntoView({ block: "nearest" });
    else cardRef.current?.scrollIntoView({ block: "start" });
  }, [open, comingSoon]);

  const id = comingSoon ? null : getYouTubeId(url);

  const text = (
    <span className="work-card__text">
      <strong>{title}</strong>
      <span>{blurb}</span>
    </span>
  );

  // phones have no hover, so each card carries its own description
  const details = (
    <div className="work-card__about">
      {about.map((t) => (
        <p key={t}>{t}</p>
      ))}
    </div>
  );

  if (comingSoon) {
    return (
      <article
        ref={cardRef}
        className="work-card"
        style={{ "--i": index }}
        onMouseMove={(e) => (e.movementX || e.movementY) && onActive()}
      >
        <div className="work-card__box work-card__box--soon">
          <span className="work-card__frame">coming soon</span>
          {text}
        </div>
        {details}
      </article>
    );
  }
  if (!id) return null;

  return (
    <article
      ref={cardRef}
      className={`work-card ${playing ? "is-playing" : ""}`}
      style={{ "--i": index }}
      // only when the mouse really moves: arriving from a hologram click can leave it
      // resting over a different card, which must not switch the description
      onMouseMove={(e) => (e.movementX || e.movementY) && onActive()}
      onFocus={onActive}
    >
      {playing ? (
        <div className="work-card__box">
          {/* the player covers the whole box. the thumbnail space and words stay underneath,
              hidden, so the box keeps its size and nothing around it moves */}
          <iframe
            className="work-card__player"
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
            title={title}
            frameBorder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
          <span className="work-card__frame" />
          {text}
        </div>
      ) : (
        <button className="work-card__box work-card__button" onClick={() => setPlaying(true)} aria-label={`play ${title}`}>
          <span className="work-card__frame">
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
          </span>
          {text}
          <span className="work-card__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </button>
      )}
      {details}
    </article>
  );
}

export default function VideoPage() {
  // same card design in two sizes: default small, ?layout=large for the big version
  const [params] = useSearchParams();
  const large = params.get("layout") === "large";

  // the large layout leaves out the ones without a video yet
  const shown = large ? videos.filter((v) => !v.comingSoon) : videos;
  const opened = params.get("video");
  const [active, setActive] = useState(() => Math.max(0, shown.findIndex((v) => v.id === opened)));
  const current = shown[active];

  return (
    <PageShell title="what i do" className={large ? "work-page--large" : "work-page--small"}>
      <section className="work-page__grid">
        {shown.map((v, i) => (
          <VideoCard
            key={v.title}
            index={i}
            {...v}
            open={v.id === opened}
            onActive={() => setActive(i)}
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
