// One wash, for the kid: stars, the hands, and the one thing to try next time.
import { ClipPlayer, Opened, SourceTag } from "../../wash";
import { useApi, ZONE_MOVES, ZONE_NAMES, type WashDetail } from "../../api";
import { Creature, germFor } from "../../components/Creature";
import { WashHands } from "../../components/HandFigure";
import { Button, EmptyState, Pending, SegmentedTabs, Stars } from "../../components/ui";
import { useBoard } from "../../mode";
import { Icon } from "../../components/icons";
import { Link } from "../../router";
import { useState } from "react";
import { go } from "../../router";
import { weakest } from "../parent/WashDetail";

export default function KidWash({ id }: { id: string }) {
  const board = useBoard();
  const [angle, setAngle] = useState<string>("sink");
  const { data: w, error, reload } = useApi<WashDetail>(`/api/v1/app/washes/${encodeURIComponent(id)}`);
  if (!w) {
    return <div className="page">{error?.status === 404
      ? <EmptyState title="Wash not found" creature="smudge" action={<Button onClick={() => go("/kid")}>Back home</Button>}>This wash is not in your list.</EmptyState>
      : <Pending error={error} retry={reload} blocks={2} />}</div>;
  }
  const recognized = w.stars > 0;
  const sink = w.clips.find((c) => c.kind === "sink");  // the view from above, the one the pipeline analysed
  const weak = recognized ? weakest(w) : null;
  if (board) {
    const clip = w.clips.find((c) => c.kind === angle) ?? w.clips[0];
    const NAME: Record<string, string> = { sink: "Top", side: "Side", screen: "Screen" };
    return (
      <div className="page fg-review">
        <header className="fg-head"><Link to="/kid" aria-label="Back to home"><Icon name="back" size={22} /></Link><h1>{w.label} · {w.time}</h1></header>
        {clip && (
          <section className="card">
            <div className="sec" style={{ marginTop: 0 }}><h2 className="h2" style={{ margin: 0 }}>Recording</h2>{w.source !== "station" && <SourceTag source={w.source} />}</div>
            {w.clips.length > 1 && <SegmentedTabs wide label="Camera angle" value={clip.kind} onChange={setAngle} options={w.clips.map((c) => [c.kind, NAME[c.kind] ?? c.label] as [string, string])} />}
            <div style={{ marginTop: 10 }}><ClipPlayer key={clip.url} url={clip.url} label={clip.label} note="Added for the demo" /></div>
          </section>
        )}
        <section className="card fg-score" style={{ marginTop: 12 }}>
          <div className="ring-num"><b className="num">{w.points}</b><small>of 100</small></div>
          <div><h2>{!recognized ? "No scrubbing seen" : w.finished ? "Full wash" : "Good start"}</h2><Stars n={w.stars} size={20} /><p>{w.seconds_total.toFixed(0)} s of scrubbing · {w.steps_done}/7 steps</p></div>
        </section>
        <section className="card" style={{ marginTop: 12 }}>
          <div className="sec" style={{ marginTop: 0 }}><h2 className="h2" style={{ margin: 0 }}>What the camera recognized</h2><span className="muted">{w.step_min_s} s each</span></div>
          <div className="areas">
            {w.steps.map((st) => (
              <div key={st.technique} className={st.done ? "area" : st.seconds > 0 ? "area part" : "area weak"}>
                <span className="name">{st.name}</span>
                <span className="track" role="img" aria-label={`${st.name}: ${st.seconds.toFixed(1)} of ${w.step_min_s} seconds`}><i style={{ width: `${Math.min(st.seconds / w.step_min_s, 1) * 100}%` }} /></span>
                <span className="num v">{st.seconds.toFixed(1)}s</span>
                <span className={`pill ${st.done ? "green" : st.seconds > 0 ? "yellow" : "pink"}`}>{st.done ? "Done" : st.seconds > 0 ? "Short" : "Missed"}</span>
              </div>
            ))}
          </div>
          <p className="muted" style={{ marginTop: 10 }}>Seconds are scrubbing motion the camera recognized. The score measures motion time, not how clean the hands are.</p>
        </section>
        <section className="card" style={{ marginTop: 12 }}>
          <h2 className="h2">Hands</h2>
          <WashHands coverage={w.coverage} recognized={recognized} />
        </section>
      </div>
    );
  }
  return (
    <div className="page">
      <button type="button" className="back" onClick={() => go("/kid")}>Back home</button>
      {sink && <div style={{ marginBottom: 12 }}><ClipPlayer url={sink.url} label="Watch this wash" note="Recorded at the sink, added for the demo" /></div>}
      <div className="kid-grid" style={{ marginTop: 0 }}>
        <section className="card result">
          <Creature id={!recognized ? "smudge" : weak ? germFor(weak) : "bubbles"} size={104} />
          <h1>{!recognized ? "No scrubbing seen" : !w.missed.length ? "Perfect scrub!" : w.finished ? "Great scrub!" : "Good start!"}</h1>
          <Stars n={w.stars} size={30} />
          <div className="big num">{w.points}<small>points</small></div>
          <div className="tags" style={{ justifyContent: "center" }}>
            {w.reward_points > 0 && <span className="tag gold">+{w.reward_points} reward points</span>}
            {w.zaps > 0 && <span className="tag gold">+{w.zaps} zaps</span>}
            {w.capped && <span className="tag">Daily goal done. More tomorrow</span>}
            {w.source !== "station" && <SourceTag source={w.source} />}
          </div>
          <Opened wash={w} kid />
          {w.high_fived && <p className="banner" style={{ marginTop: 6 }}>Your grown-up gave you a high-five!</p>}
        </section>
        <div className="stack">
          <section className="card">
            <h2 className="h2">Your hands</h2>
            <WashHands coverage={w.coverage} recognized={recognized} />
          </section>
          {weak && (
            <section className="card boss">
              <Creature id={germFor(weak)} size={60} />
              <p><b>Next time, {weak === "between_fingers" ? "scrub between the fingers" : `get the ${ZONE_NAMES[weak].toLowerCase()}`}.</b> {ZONE_MOVES[weak][0].toUpperCase() + ZONE_MOVES[weak].slice(1)}, and count to three.</p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
