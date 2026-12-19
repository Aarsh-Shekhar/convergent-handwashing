// Play limit: keeps the projector game for handwashing only. A grown-up sets how much projector time a day is fine,
// sees each day against that line, and can switch the game off. The chart is real scrub time from saved washes.
// The setting is kept on this phone. The sink station does not read it yet (see NOTES.md).
import { useState } from "react";
import { useApi, type Home, type WashView } from "../../api";
import { Icon } from "../../components/icons";
import { Pending, Toggle } from "../../components/ui";

type Limit = { seconds: number; washOnly: boolean; pausedOn: string | null };
const KEY = "scrubble.limit";
const read = (): Limit => { try { return { seconds: 60, washOnly: true, pausedOn: null, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return { seconds: 60, washOnly: true, pausedOn: null }; } };
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default function KidLimit() {
  const { data: washes, error, reload } = useApi<WashView[]>("/api/v1/app/washes");
  const { data: h } = useApi<Home>("/api/v1/app/home");
  const [lim, setLim] = useState<Limit>(read);
  const set = (next: Partial<Limit>) => setLim((now) => { const v = { ...now, ...next }; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode */ } return v; });
  if (!washes) return <div className="page"><Pending error={error} retry={reload} blocks={2} /></div>;
  const now = new Date(), today = iso(now);
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() - 6 + i); const day = iso(d); return { day, name: d.toLocaleDateString(undefined, { weekday: "narrow" }), s: washes.filter((w) => w.day === day).reduce((a, w) => a + w.seconds_total, 0) }; });
  const top = Math.max(lim.seconds * 1.25, ...days.map((d) => d.s), 60), used = days[6].s, over = days.filter((d) => d.s > lim.seconds).length;
  const paused = lim.pausedOn === today;
  return (
    <div className="page fg-limit">
      <h1 className="fg-title">Play limit</h1>
      <p className="muted" style={{ margin: "2px 0 14px" }}>For washing hands, not for playing.</p>
      <section className="card">
        <div className="lim-top">
          <span><small>{h?.child?.name ?? "Today"}, today</small><b className="num">{mmss(used)}</b><small>of {mmss(lim.seconds)} projector time</small></span>
          <span className={`pill ${used > lim.seconds ? "pink" : "green"}`}>{used > lim.seconds ? "Over the limit" : "Inside the limit"}</span>
        </div>
        <div className="lim-chart" role="img" aria-label={`Projector time per day for the last 7 days against a limit of ${mmss(lim.seconds)}. ${days.map((d) => `${d.day}: ${mmss(d.s)}`).join(", ")}.`}>
          <i className="line" style={{ bottom: `${(lim.seconds / top) * 100}%` }}><b>{mmss(lim.seconds)}</b></i>
          {days.map((d) => <span key={d.day} className={d.s > lim.seconds ? "over" : ""}><i style={{ height: `${(d.s / top) * 100}%` }} />{d.name}</span>)}
        </div>
        <p className="muted center">{over === 0 ? "No day went over this week." : `${over} of the last 7 days went over.`}</p>
      </section>
      <section className="card lim-set">
        <span className="grow"><b>Daily limit</b><small>Projector time per day</small></span>
        <button type="button" className="icon-btn round" aria-label="Lower the limit" disabled={lim.seconds <= 30} onClick={() => set({ seconds: lim.seconds - 15 })}><Icon name="minus" size={22} /></button>
        <b className="num big" aria-live="polite">{mmss(lim.seconds)}</b>
        <button type="button" className="icon-btn round" aria-label="Raise the limit" disabled={lim.seconds >= 300} onClick={() => set({ seconds: lim.seconds + 15 })}><Icon name="plus" size={22} /></button>
      </section>
      <section className="card lim-set">
        <span className="shieldic" aria-hidden="true"><Icon name="shield" size={22} /></span>
        <span className="grow"><b>Wash-only mode</b><small>Germs show only while hands are being washed</small></span>
        <Toggle on={lim.washOnly} label="Wash-only mode" onChange={(washOnly) => set({ washOnly })} />
      </section>
      <button type="button" className={paused ? "btn wide quiet lim-pause" : "btn wide lim-pause"} aria-pressed={paused} onClick={() => set({ pausedOn: paused ? null : today })}>
        <Icon name={paused ? "check" : "lock"} size={20} />{paused ? "Projector is off for today. Tap to turn it back on" : "Turn the projector off for today"}
      </button>
      <p className="muted center" style={{ marginTop: 10 }}>Projector time is scrubbing the station recognized. A preview: this is saved on this phone and the sink station does not follow it yet.</p>
    </div>
  );
}
