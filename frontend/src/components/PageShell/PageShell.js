import "./page-shell.scss";

// shared page frame: same background, title spacing and content width as the landing page
export default function PageShell({ title, children, className = "" }) {
  return (
    <main className={`page-shell ${className}`}>
      {/* visible only to screen readers: the nav already shows the page name */}
      <h1 className="page-shell__sr">{title}</h1>
      <div className="page-shell__content">{children}</div>
    </main>
  );
}
