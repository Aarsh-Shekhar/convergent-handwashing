// Learn to scrub (the design team's page): the six zones, how to scrub each, and how the last two weeks went.
// "Mastered" and "Needs practice" come from saved washes. There is no how-to video yet, so none is shown.
import { useState } from "react";
import { useApi, ZONE_MOVES, ZONE_NAMES, ZONES, type Insights, type Zone } from "../../api";
import { Creature, germFor } from "../../components/Creature";
import { HandFigure } from "../../components/HandFigure";
import { Icon } from "../../components/icons";
import { Bar, Pending } from "../../components/ui";
import { GERM_NAMES, HIDES } from "../../germs";
import { Link } from "../../router";

type Level = "new" | "practice" | "learning" | "mastered";
const WORD: Record<Level, string> = { new: "Not tried yet", practice: "Needs practice", learning: "Practicing", mastered: "Mastered" };
const FILL: Record<Level, string> = { new: "#eef1fa", practice: "#ff9d98", learning: "#ffd76a", mastered: "#7fe0b4" };

export default function KidLearn() {
  const { data: ins, error, reload } = useApi<Insights>("/api/v1/app/insights?days=14");
  const [zone, setZone] = useState<Zone>("thumbs");
  if (!ins) return <div className="page"><Pending error={error} retry={reload} /></div>;
  const of = (z: Zone) => ins.zones.find((x) => x.zone === z);
  const level = (z: Zone): Level => { const s = of(z); if (!s || !s.n) return "new"; const r = s.full / s.n; return r >= 0.7 ? "mastered" : r <= 0.35 ? "practice" : "learning"; };
  const mastered = ZONES.filter((z) => level(z) === "mastered").length;
  const s = of(zone);
  return (
    <div className="page">
      <Link to="/kid" className="back"><Icon name="back" size={20} />Home</Link>
      <h1 className="h1" style={{ marginBottom: 4 }}>Learn to scrub</h1>
      <p className="muted" style={{ marginBottom: 12 }}>Tap a move to see how to do it.</p>
      <div className="kid-grid" style={{ marginTop: 0 }}>
        <div className="stack">
          <section className="card">
            <div className="sec" style={{ marginTop: 0 }}><h2 className="h2" style={{ margin: 0 }}>Master all 6 moves</h2><span className="muted">{mastered} of 6</span></div>
            <Bar value={mastered / 6} tone="gold" label="Moves mastered" />
            <HandFigure fill={(z) => FILL[level(z)]} hatched={(z) => z === zone} summary={`Hand map of the six moves. ${ZONES.map((z) => `${ZONE_NAMES[z]}: ${WORD[level(z)]}`).join(". ")}.`} />
            <p className="legend" aria-hidden="true">{(["mastered", "learning", "practice"] as Level[]).map((l) => <span key={l}><i style={{ background: FILL[l] }} />{WORD[l]}</span>)}</p>
          </section>
        </div>
        <div className="stack">
          <div className="moves" role="radiogroup" aria-label="The six scrub moves">
            {ZONES.map((z, i) => (
              <button type="button" key={z} role="radio" aria-checked={zone === z} className={`move ${level(z)}`} onClick={() => setZone(z)}>
                <span className="n">{i + 1}</span><span><b>{ZONE_NAMES[z]}</b><small>{WORD[level(z)]}</small></span>
              </button>
            ))}
          </div>
          <section className="card how" key={zone}>
            <Creature id={germFor(zone)} size={76} />
            <div>
              <h2 className="h2" style={{ margin: 0 }}>{ZONE_NAMES[zone]}</h2>
              <p className="lede" style={{ textAlign: "left", margin: "4px 0 6px" }}>{ZONE_MOVES[zone][0].toUpperCase() + ZONE_MOVES[zone].slice(1)} for 3 seconds.</p>
              <p className="muted">{GERM_NAMES[germFor(zone)]} hides {HIDES[zone]}. {s && s.n ? `You scrubbed it fully in ${s.full} of your last ${s.n} washes.` : "No washes yet to judge by."}</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
