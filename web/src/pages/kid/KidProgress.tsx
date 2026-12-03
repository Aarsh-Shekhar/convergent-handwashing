// The board's progress page: Day, Week and Month. All numbers come from the insights endpoint.
import { useState } from "react";
import { useApi, ZONE_NAMES, type Home, type Insights, type WashView } from "../../api";
import { plainSummary } from "../../tracking";
import { AreaRows, Plain, before, Delta, MonthRings, pct, span, TripleRing, WeekBars } from "../../components/board";
import { Icon } from "../../components/icons";
import { Pending, SegmentedTabs } from "../../components/ui";
import { Link } from "../../router";

type Tab = "day" | "week" | "month";
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default function KidProgress() {
  const [tab, setTab] = useState<Tab>("day");
  const { data: h } = useApi<Home>("/api/v1/app/home");
  const { data: washes } = useApi<WashView[]>("/api/v1/app/washes");
  const { data: d7, error, reload } = useApi<Insights>("/api/v1/app/insights?days=7");
  const { data: d14 } = useApi<Insights>("/api/v1/app/insights?days=14");
  const { data: d30 } = useApi<Insights>("/api/v1/app/insights?days=30");
  const name = h?.child?.name ?? "Your";
  const now = new Date(), today = iso(now);
  return (
    <div className="page fg-progress">
      <header className="fg-head left"><Link to="/kid" aria-label="Back to home"><Icon name="back" size={22} /></Link><h1>{name}'s progress</h1></header>
      <SegmentedTabs wide label="Period" value={tab} onChange={setTab} options={[["day", "Day"], ["week", "Week"], ["month", "Month"]]} />
      {!washes || !d7 || !d14 || !d30 ? <div style={{ marginTop: 14 }}><Pending error={error} retry={reload} /></div> : tab === "day" ? (() => {
        const mine = washes.filter((w) => w.day === today && w.stars > 0), n = mine.length, goal = h?.goal ?? d7.goal, goalS = d7.scrub.goal_s;
        const mean = (f: (w: WashView) => number) => (n ? mine.reduce((a, w) => a + f(w), 0) / n : 0);
        const s = { steps: mean((w) => w.steps_done), scrub_s: mean((w) => w.seconds_total) };
        return (
          <div className="fg-day">
            <p className="when">Today, {now.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</p>
            <TripleRing washes={n / goal} time={s.scrub_s / goalS} technique={s.steps / 7}
              label={`Today: ${n} of ${goal} washes, ${Math.round(s.scrub_s)} of ${goalS} seconds of scrubbing on average, ${s.steps.toFixed(1)} of 7 steps on average`}>
              <span><b className="num">{n ? Math.round(mean((w) => w.points)) : "–"}</b><small>Scrubby Score</small></span>
            </TripleRing>
            <ul className="fg-pills">
              <li className="pink"><span>Technique</span><b className="num">{Math.round(s.steps)}/7</b></li>
              <li className="blue"><span>Wash Time</span><b className="num">{Math.round(s.scrub_s)}/{goalS}s</b></li>
              <li className="green"><span>Washes</span><b className="num">{n}/{goal}</b></li>
            </ul>
            <p className="muted center">Technique is steps done per wash. Wash time is seconds of recognized scrubbing per wash.</p>
          </div>
        );
      })() : tab === "week" ? (() => {
        const s = span(d7), p = before(d7, d14);
        const dayOf = (off: number) => { const d = new Date(now); d.setDate(d.getDate() - ((now.getDay() + 6) % 7) + off); return iso(d); };
        const score = (date: string) => d14.per_day.find((x) => x.date === date)?.avg_score ?? null;
        return (
          <div className="stack" style={{ marginTop: 14 }}>
            <section className="card"><h2 className="h2">This week in plain words</h2><Plain lines={plainSummary(d7, name === "Your" ? "your child" : name).slice(0, 4)} /></section>
            <div className="fg-stats three">
              <div className="card"><span>Avg wash time</span><b className="num">{s.scrub_s === null ? "–" : `${Math.round(s.scrub_s)}s`}</b>{p.scrub_s !== null && s.scrub_s !== null && <Delta value={s.scrub_s - p.scrub_s} unit="s" />}<small>{p.scrub_s === null ? "no week before" : `vs ${Math.round(p.scrub_s)}s last week`}</small></div>
              <div className="card mid"><span>Streak</span><b className="num">{h?.streak ?? 0}</b><i aria-hidden="true"><Icon name="flame" size={22} /></i></div>
              <div className="card"><span>Avg completion</span><b className="num">{pct(s.finished)}</b>{p.finished !== null && s.finished !== null && <Delta value={(s.finished - p.finished) * 100} unit="%" />}<small>{p.finished === null ? "no week before" : `vs ${pct(p.finished)} last week`}</small></div>
            </div>
            <section className="card">
              <div className="sec" style={{ marginTop: 0 }}><h2 className="h2" style={{ margin: 0 }}>This week vs last week</h2><span className="fg-key"><i />This<i className="last" />Last</span></div>
              <p className="muted">Average score by day</p>
              <WeekBars now={Array.from({ length: 7 }, (_, i) => (dayOf(i) > today ? null : score(dayOf(i))))} last={Array.from({ length: 7 }, (_, i) => score(dayOf(i - 7)))} />
              {(() => { const sc = Array.from({ length: 7 }, (_, i) => (dayOf(i) > today ? null : score(dayOf(i)))); const best = sc.reduce<number | null>((b, v, i) => (v !== null && (b === null || v > sc[b]!) ? i : b), null); return best !== null && <p className="fg-say">Best day so far: <b>{["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][best]}</b>, with an average score of {Math.round(sc[best]!)}. Dark bars are this week, light bars are last week.</p>; })()}
            </section>
            <section className="card">
              <div className="sec" style={{ marginTop: 0 }}><h2 className="h2" style={{ margin: 0 }}>By hand area</h2><span className="muted"><b className="tickkey" /> last week</span></div>
              <AreaRows now={s} last={p.n > 0 ? p : null} how={() => <Link to="/kid/learn" className="how-link">Watch how <Icon name="next" size={15} /></Link>} />
              {(() => { const zs = (Object.entries(s.zones) as [keyof typeof s.zones, number | null][]).filter(([, v]) => v !== null).sort((x, y) => x[1]! - y[1]!); const lo = zs[0], hi = zs[zs.length - 1]; return lo && hi && <p className="fg-say"><b>{ZONE_NAMES[lo[0]]}</b> got a full scrub in {Math.round(lo[1]! * 100)}% of washes, the lowest. <b>{ZONE_NAMES[hi[0]]}</b> are the strongest at {Math.round(hi[1]! * 100)}%. Each bar is how often that area got its full 3 seconds.</p>; })()}
            </section>
          </div>
        );
      })() : (() => {
        const s = span(d30), p = null as ReturnType<typeof before> | null;
        // in the first week of a month there is nothing to show yet, so the last full month is shown
        const back = now.getDate() <= 7 ? 1 : 0;
        const first = new Date(now.getFullYear(), now.getMonth() - back, 1), len = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
        const days = Array.from({ length: len }, (_, i) => { const date = iso(new Date(first.getFullYear(), first.getMonth(), i + 1)); return d30.per_day.find((x) => x.date === date) ?? { date, washes: 0, avg_score: null }; });
        return (
          <div className="stack" style={{ marginTop: 14 }}>
            <div className="fg-stats">
              <div className="card"><span>Avg wash time</span><b className="num">{s.scrub_s === null ? "–" : `${Math.round(s.scrub_s)}s`}</b>{p && p.scrub_s !== null && s.scrub_s !== null && <Delta value={s.scrub_s - p.scrub_s} unit="s" />}<small>{p && p.scrub_s !== null ? `vs ${Math.round(p.scrub_s)}s the 30 days before` : "last 30 days"}</small></div>
              <div className="card"><span>Avg completion</span><b className="num">{pct(s.finished)}</b>{p && p.finished !== null && s.finished !== null && <Delta value={(s.finished - p.finished) * 100} unit="%" />}<small>{p && p.finished !== null ? `vs ${pct(p.finished)} the 30 days before` : "last 30 days"}</small></div>
            </div>
            <p className="when small">{first.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</p>
            <MonthRings days={days} goal={h?.goal ?? d30.goal} today={today} />
            <p className="muted center">Outer ring: washes against the daily goal. Inner ring: the day's average score.</p>
          </div>
        );
      })()}
    </div>
  );
}
