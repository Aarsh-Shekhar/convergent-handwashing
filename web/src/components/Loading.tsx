import { useEffect, useState } from "react";
import { Creature } from "./Creature";

const TIPS = [
  "Scrub between your fingers. That is where Gunky hides.",
  "Every wash at the sink is one level on the map.",
  "Thumbs get skipped the most. Give each one a twist.",
];

/** The loading screen when the app opens: the cast, a tip and a bar that fills, then it slides up off the home page.
 *  Once per tab. Automated browsers skip it (so tests see the app) unless `scrubble.loading` is set. */
export function Loading() {
  const [show, setShow] = useState(() => {
    try { return !sessionStorage.getItem("scrubble.opened") && (!navigator.webdriver || localStorage.getItem("scrubble.loading") === "1"); } catch { return false; }
  });
  const [pct, setPct] = useState(0);
  const [tip] = useState(() => TIPS[Math.floor(Date.now() / 1000) % TIPS.length]);
  useEffect(() => { try { sessionStorage.setItem("scrubble.opened", "1"); } catch { /* private mode */ } }, []);
  useEffect(() => {
    if (!show) return;
    const t = pct < 100 ? setTimeout(() => setPct(Math.min(100, pct + (pct < 60 ? 4 : pct < 88 ? 2 : 6))), 64) : setTimeout(() => setShow(false), 800);
    return () => clearTimeout(t);
  }, [show, pct]);
  if (!show) return null;
  return (
    <div className={`loading ${pct >= 100 ? "out" : ""}`} role="status" aria-label={`Scrubble is loading, ${pct} percent`}>
      <div className="loading-cast" aria-hidden="true">
        <Creature id="sneezel" size={78} className="c1" />
        <Creature id="gunky" size={78} className="c2" />
        <Creature id="smudge" size={84} className="c3" />
        <Creature id="prickle" size={84} className="c4" />
        <Creature id="scrubby" size={210} className="hero" />
      </div>
      <b className="loading-name" aria-hidden="true">Scrubble</b>
      <span className="loading-tag" aria-hidden="true">Wash. Fight. <b>Win.</b></span>
      <p className="loading-tip">{tip}</p>
      <div className="loading-bar" aria-hidden="true"><i style={{ width: `${pct}%` }} /><b className="num">{pct}%</b></div>
    </div>
  );
}
