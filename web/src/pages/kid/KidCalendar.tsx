// Calendar: five weeks of days coloured by how the washing went. Tap a day for its washes, tap a wash to open it.
import { useState } from "react";
import { useApi, ZONE_NAMES, type Home, type WashView } from "../../api";
import { dayTone, TONE_WORD, type DayTone } from "../../components/board";
import { Icon } from "../../components/icons";
import { Pending, Stars } from "../../components/ui";
import { Link } from "../../router";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default function KidCalendar() {
  const { data: washes, error, reload } = useApi<WashView[]>("/api/v1/app/washes");
  const { data: h } = useApi<Home>("/api/v1/app/home");
  const now = new Date(), today = iso(now);
  const [picked, setPicked] = useState(today);
  if (!washes) return <div className="page"><Pending error={error} retry={reload} blocks={2} /></div>;
  const by = new Map<string, WashView[]>();
  for (const w of washes) by.set(w.day, [...(by.get(w.day) ?? []), w]);
  const avg = (day: string) => { const ws = by.get(day); return ws?.length ? ws.reduce((a, w) => a + w.points, 0) / ws.length : null; };
  // five rows, Monday to Sunday, ending with this week
  const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7) - 28);
  const days = Array.from({ length: 35 }, (_, i) => { const d = new Date(monday); d.setDate(monday.getDate() + i); return d; });
  const count = (t: DayTone) => days.filter((d) => iso(d) <= today && dayTone(avg(iso(d))) === t).length;
  const list = [...(by.get(picked) ?? [])].reverse(), tone = dayTone(avg(picked));
  const pd = new Date(`${picked}T12:00:00`);
  return (
    <div className="page fg-cal">
      <h1 className="fg-title">Calendar</h1>
      <p className="muted" style={{ margin: "2px 0 12px" }}>{h?.child?.name ?? "Your child"}'s last five weeks. Tap a day.</p>
      <section className="card">
        <div className="cal-key"><span><i className="good" />Great {count("good")}</span><span><i className="ok" />Okay {count("ok")}</span><span><i className="low" />Needs work {count("low")}</span></div>
        <div className="cal-head" aria-hidden="true">{["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i}>{d}</span>)}</div>
        <div className="cal-grid" role="radiogroup" aria-label="Days">
          {days.map((d) => {
            const day = iso(d), later = day > today, t = later ? "none" : dayTone(avg(day)), n = by.get(day)?.length ?? 0;
            return (
              <button type="button" key={day} role="radio" aria-checked={picked === day} disabled={later} className={`cal-day ${t} ${later ? "later" : ""}`} onClick={() => setPicked(day)}
                aria-label={`${d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}: ${later ? "not yet" : n ? `${n} ${n === 1 ? "wash" : "washes"}, ${TONE_WORD[t].toLowerCase()}` : "no washes"}`}>
                {d.getDate() === 1 ? <small>{d.toLocaleDateString(undefined, { month: "short" })}</small> : null}{d.getDate()}
              </button>
            );
          })}
        </div>
      </section>
      <section className="card" key={picked}>
        <div className="sec" style={{ marginTop: 0 }}>
          <h2 className="h2" style={{ margin: 0 }}>{picked === today ? "Today" : pd.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}</h2>
          <span className={`pill ${tone === "good" ? "green" : tone === "ok" ? "yellow" : tone === "low" ? "pink" : "blue"}`}>{TONE_WORD[tone]}{list.length ? ` · ${Math.round(avg(picked)!)}` : ""}</span>
        </div>
        {list.length === 0 ? <p className="muted">No washes were recorded on this day.</p> : (
          <div className="cal-washes">
            {list.map((w) => (
              <Link key={w.wash_id} to={`/kid/wash/${encodeURIComponent(w.wash_id)}`} className={`cal-wash ${dayTone(w.points)}`} aria-label={`${w.label}, ${w.time}, ${w.points} points. Open it`}>
                <b className="num">{w.points}</b>
                <span className="grow"><b>{w.label} · {w.time}</b><span className="under"><Stars n={w.stars} size={14} />{w.missed.length ? <span className="pill pink">Missed {ZONE_NAMES[w.missed[0]].toLowerCase()}</span> : <span className="pill green">All spots</span>}</span></span>
                <Icon name="next" size={18} />
              </Link>
            ))}
          </div>
        )}
      </section>
      <p className="muted center">A day's colour is its average score: 70 and up is great, 50 to 69 is okay, under 50 needs work.</p>
    </div>
  );
}
