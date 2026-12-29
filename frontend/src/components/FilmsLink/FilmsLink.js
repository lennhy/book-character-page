import "./films-link.scss";

// the one menu link that leaves the site, so it stands apart from the page links and says where it goes
export default function FilmsLink({ className = "", ...rest }) {
  return (
    <a
      className={`films-link ${className}`}
      href="https://www.youtube.com/@Polyverge"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Films and Series on YouTube, opens in a new tab"
      {...rest}
    >
      <span className="films-link__name">
        Films and Series
        <svg className="films-link__arrow" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2 10 L10 2 M3.5 2 H10 V8.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </span>
      <span className="films-link__where">on YouTube</span>
    </a>
  );
}
