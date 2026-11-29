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
    const t = pct < 100 ? setTimeout(() => setPct(Math.min(100, pct + (pct < 60 ? 4 : pct < 88 ? 2 : 6))), 80) : setTimeout(() => setShow(false), 800);
    return () => clearTimeout(t);
  }, [show, pct]);
  if (!show) return null;
  return (
    <div className={`loading ${pct >= 100 ? "out" : ""}`} role="status" aria-label={`Scrubble is loading, ${pct} percent`}>
      <b className="loading-name" aria-hidden="true">Scrubble</b>
      <div className="loading-cast" aria-hidden="true">
        <i className="sun" />
        <Creature id="prickle" size={96} style={{ left: "2%", top: "34%", transform: "rotate(-10deg)" }} />
        <Creature id="sneezel" size={84} style={{ right: "3%", top: "12%", transform: "rotate(12deg)" }} />
        <Creature id="gunky" size={104} style={{ left: "8%", bottom: "2%", transform: "rotate(-6deg)" }} />
        <Creature id="smudge" size={92} style={{ right: "6%", bottom: "8%", transform: "rotate(8deg)" }} />
        <Creature id="scrubby" size={210} className="hero" />
      </div>
      <p className="loading-tip">{tip}</p>
      <div className="loading-bar" aria-hidden="true"><i style={{ width: `${pct}%` }} /><b className="num">{pct}%</b></div>
    </div>
  );
}
