// Last wash: the same picture as the live screen, for the wash that already happened.
// A child does not hold a phone at the sink, so this is where they look afterwards.
import { useApi, ZONE_MOVES, type WashDetail, type WashView, type Zone } from "../../api";
import { Creature, germFor } from "../../components/Creature";
import { Icon } from "../../components/icons";
import { EmptyState, Pending, Ring, Stars } from "../../components/ui";
import { go, Link } from "../../router";
import { ClipPlayer, when } from "../../wash";

const STEPS: [technique: string, label: string, zone: Zone][] = [
  ["palm_to_palm", "Palms", "palms"], ["back_of_hand", "Backs of hands", "backs"], ["interlaced_fingers", "Between fingers", "between_fingers"],
  ["backs_of_fingers", "Backs of fingers", "backs"], ["thumb_rubbing", "Thumbs", "thumbs"], ["fingertip_rubbing", "Fingertips", "nails"], ["wrist_rubbing", "Wrists", "wrists"],
];
const GOAL_S = 20;  // seconds of scrubbing for a full wash (scoring.total_min_s)

export default function KidLast() {
  const { data: list, error, reload } = useApi<WashView[]>("/api/v1/app/washes");
  const last = list?.find((x) => x.stars > 0) ?? list?.[0];
  const { data: w } = useApi<WashDetail>(last ? `/api/v1/app/washes/${encodeURIComponent(last.wash_id)}` : null);
  if (!list) return <div className="page"><Pending error={error} retry={reload} blocks={3} /></div>;
  if (!last) return <div className="page"><EmptyState creature="bubbles" title="No washes yet">Your first wash at the sink shows up here.</EmptyState></div>;
  if (!w) return <div className="page"><Pending error={null} retry={reload} blocks={3} /></div>;
  const clip = w.clips.find((c) => c.kind === "sink") ?? w.clips[0];
  const best = [...w.steps].sort((a, b) => b.seconds - a.seconds)[0];
  return (
    <div className="page">
      <h1 className="h1">Last wash</h1>
      <p className="muted" style={{ margin: "2px 0 12px" }}>{w.label} · {when(w.started)}</p>
      <div className="stack">
        {clip && <ClipPlayer url={clip.url} label="Camera at the sink" note="Recorded clip" />}
        <section className="card live-now">
          <Ring value={w.seconds_total / GOAL_S} size={108} stroke={12} color="var(--blue)" label={`${Math.round(w.seconds_total)} of ${GOAL_S} seconds`}>
            <div><b className="num" style={{ font: "900 24px/1 var(--font)" }}>{Math.round(w.seconds_total)}s</b><div className="muted">of {GOAL_S}s</div></div>
          </Ring>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="muted">{best && best.seconds > 0 ? "Scrubbed the most" : "No scrubbing seen"}</div>
            <div className="what">{best && best.seconds > 0 ? `${STEPS.find(([t]) => t === best.technique)?.[1] ?? best.name}!` : "Try again"}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}><Stars n={w.stars} /><span className="muted num">{w.points} points</span></div>
          </div>
        </section>
        <section className="card">
          <h2 className="h2">Steps <span className="muted">{w.steps_done} of 7 done</span></h2>
          <div className="wash-steps">
            {STEPS.map(([t, label, zone]) => {
              const s = w.steps.find((x) => x.technique === t);
              const secs = s?.seconds ?? 0;
              return (
                <div key={t} className={`step ${best && best.seconds > 0 && best.technique === t ? "now" : ""}`}>
                  <Ring value={secs / w.step_min_s} size={58} stroke={6} color={s?.done ? "var(--mint)" : "var(--blue)"}>
                    {s?.done ? <span style={{ color: "var(--good)" }}><Icon name="check" size={22} /></span> : <Creature id={germFor(zone)} size={30} />}
                  </Ring>
                  <span>{label}</span><span className="muted num">{secs.toFixed(1)}s</span>
                </div>
              );
            })}
          </div>
        </section>
        {(() => {
          const todo = STEPS.filter(([t]) => !(w.steps.find((x) => x.technique === t)?.done)).filter(([, , z], i, all) => all.findIndex((y) => y[2] === z) === i).slice(0, 2);
          return todo.length > 0 && (
            <section className="card fg-next">
              <h2 className="h2">Next steps</h2>
              {todo.map(([t, label, zone]) => (
                <Link key={t} to={`/kid/learn?move=${zone}`} className="next-row">
                  <Creature id={germFor(zone)} size={44} />
                  <span className="grow"><b>Practice {label.toLowerCase()}</b><small>{ZONE_MOVES[zone][0].toUpperCase() + ZONE_MOVES[zone].slice(1)}, and count to three.</small></span>
                  <Icon name="next" size={18} />
                </Link>
              ))}
            </section>
          );
        })()}
        <button type="button" className="btn quiet wide" onClick={() => go(`/kid/wash/${encodeURIComponent(w.wash_id)}`)}>See every camera angle</button>
      </div>
      <p className="muted center" style={{ marginTop: 14 }}>Seconds are scrubbing the station recognized. The score measures motion time, not how clean the hands are.</p>
    </div>
  );
}
