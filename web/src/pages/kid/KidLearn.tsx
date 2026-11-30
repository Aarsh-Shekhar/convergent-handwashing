// Learn to scrub (the design team's page): the six zones, how to scrub each, and how the last two weeks went.
// "Mastered" and "Needs practice" come from saved washes. There is no how-to video yet, so none is shown.
import { useState } from "react";
import { useApi, ZONE_MOVES, ZONE_NAMES, ZONES, type Insights, type Zone } from "../../api";
import { Creature, germFor } from "../../components/Creature";
import { BoardHand } from "../../components/board";
import { Icon } from "../../components/icons";
import { Pending, SegmentedTabs } from "../../components/ui";
import { GERM_NAMES, HIDES } from "../../germs";
import { Link } from "../../router";

type Level = "new" | "practice" | "learning" | "mastered";
const WORD: Record<Level, string> = { new: "Not tried yet", practice: "Needs practice", learning: "Practicing", mastered: "Mastered" };

export default function KidLearn() {
  const { data: ins, error, reload } = useApi<Insights>("/api/v1/app/insights?days=14");
  const start = new URLSearchParams(window.location.search).get("move") as Zone | null;
  const [zone, setZone] = useState<Zone>(start && ZONES.includes(start) ? start : "thumbs");
  const [side, setSide] = useState<"palm" | "back">("palm");
  if (!ins) return <div className="page"><Pending error={error} retry={reload} /></div>;
  const of = (z: Zone) => ins.zones.find((x) => x.zone === z);
  const level = (z: Zone): Level => { const s = of(z); if (!s || !s.n) return "new"; const r = s.full / s.n; return r >= 0.7 ? "mastered" : r <= 0.35 ? "practice" : "learning"; };
  const weak = [...ins.zones].filter((x) => x.n > 0 && x.full < x.n).sort((a, b) => a.full / a.n - b.full / b.n)[0] ?? null;
  const s = of(zone);
  const pick = (z: Zone) => { setZone(z); if (z === "backs") setSide("back"); else if (z === "palms" || z === "between_fingers") setSide("palm"); };
  return (
    <div className="page fg-learn">
      <header className="fg-head"><Link to="/kid/germs" aria-label="Back to the Germ-dex"><Icon name="back" size={22} /></Link><h1>Learn to scrub</h1></header>
      <p className="muted center" style={{ marginBottom: 12 }}>Tap a spot on the hand to see how to scrub it.</p>
      <div className="center"><SegmentedTabs label="Side of the hand" value={side} onChange={setSide} options={[["palm", "Palm side"], ["back", "Back side"]]} /></div>
      <div className="kid-grid" style={{ marginTop: 12 }}>
        <section className="card" role="radiogroup" aria-label="Spots on the hand">
          <BoardHand side={side} picked={zone} weak={weak?.zone ?? null} weakLabel={weak ? `${ZONE_NAMES[weak.zone]} · missed ${weak.missed}×` : ""} onPick={pick} />
        </section>
        <div className="stack">
          <section className="card fg-how" key={zone}>
            <div className="sec" style={{ marginTop: 0 }}><h2>{ZONE_NAMES[zone]}</h2><span className="pill blue">3 seconds</span><span className={`pill ${level(zone) === "mastered" ? "green" : level(zone) === "practice" ? "pink" : "yellow"}`}>{WORD[level(zone)]}</span></div>
            <div className="demo"><Creature id={germFor(zone)} size={92} /><span>{GERM_NAMES[germFor(zone)]} hides {HIDES[zone]}</span></div>
            <p>{ZONE_MOVES[zone][0].toUpperCase() + ZONE_MOVES[zone].slice(1)} and count to three.</p>
            {s && s.n > 0 && s.missed > 0 && <p className="warn"><Icon name="info" size={18} />Missed {ZONE_NAMES[zone].toLowerCase()} in {s.missed} of the last {s.n} washes.</p>}
            {s && s.n > 0 && s.missed === 0 && <p className="fine"><Icon name="check" size={18} />Scrubbed in every one of the last {s.n} washes.</p>}
          </section>
          <div className="moves" role="radiogroup" aria-label="The six scrub moves">
            {ZONES.map((z, i) => (
              <button type="button" key={z} role="radio" aria-checked={zone === z} className={`move ${level(z)}`} onClick={() => pick(z)}>
                <span className="n">{i + 1}</span><span><b>{ZONE_NAMES[z]}</b><small>{WORD[level(z)]}</small></span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
