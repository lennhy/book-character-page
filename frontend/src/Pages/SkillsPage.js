import { useEffect, useRef, useState } from "react";
import "./skills-page.scss";

const SKILLS = [
  "cinematography",
  "video editing",
  "ai vfx",
  "3d & blender",
  "storytelling",
  "illustration",
  "web development",
  "react / javascript",
  "creative direction",
];

const W = 1000;
const H = 520;
const CX = W / 2;
const CY = H / 2;

// each skill is a planet on its own elliptical orbit
const planets = SKILLS.map((name, i) => ({
  name,
  rx: 90 + i * 48,
  ry: 38 + i * 20,
  speed: 0.5 / (1 + i * 0.35),
  phase: (i * Math.PI * 2) / SKILLS.length,
  r: 7 + ((i * 5) % 6),
}));

export default function SkillsPage() {
  const [active, setActive] = useState(null);
  const refs = useRef([]);
  const activeRef = useRef(null);
  activeRef.current = active;

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf;
    const t0 = performance.now();
    const tick = (now) => {
      const t = reduce ? 0 : (now - t0) / 1000;
      planets.forEach((p, i) => {
        const el = refs.current[i];
        if (!el) return;
        // slow down the hovered planet so it's easy to read
        const a = p.phase + t * p.speed * (activeRef.current === i ? 0.15 : 1);
        el.setAttribute("transform", `translate(${CX + Math.cos(a) * p.rx} ${CY + Math.sin(a) * p.ry})`);
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <main className="skills-page">
      <svg className="skills-page__sky" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="skills orbiting a red sun">
        <defs>
          <radialGradient id="sun">
            <stop offset="0%" stopColor="#fff" />
            <stop offset="35%" stopColor="#ff1e2d" />
            <stop offset="100%" stopColor="#ff1e2d" stopOpacity="0" />
          </radialGradient>
        </defs>
        <text x={CX} y={CY + 40} className="skills-page__word">skills</text>
        {planets.map((p, i) => (
          <ellipse key={p.name} cx={CX} cy={CY} rx={p.rx} ry={p.ry} className={`orbit ${active === i ? "is-active" : ""}`} />
        ))}
        <circle cx={CX} cy={CY} r="46" fill="url(#sun)" className="sun" />
        {planets.map((p, i) => (
          <g key={p.name} ref={(el) => (refs.current[i] = el)}>
            <circle
              r={active === i ? p.r + 5 : p.r}
              className={`planet ${active === i ? "is-active" : ""}`}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
            />
            {active === i && <text y={-p.r - 12} className="planet__label">{p.name}</text>}
          </g>
        ))}
      </svg>
      <ul className="skills-page__chips">
        {SKILLS.map((s, i) => (
          <li key={s}>
            <button
              className={active === i ? "is-active" : ""}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(active === i ? null : i)}
            >
              {s}
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
