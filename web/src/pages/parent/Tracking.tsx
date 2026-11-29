// Cards for the grown-up overview that are about family life, not scores: the week in plain words,
// a month calendar where a parent can mark sick days, and whether each routine happened.
import { send, useApi, type Insights, type Settings, type WashView } from "../../api";
import { Creature } from "../../components/Creature";
import { Icon } from "../../components/icons";
import { useLive } from "../../live";
import { go } from "../../router";
import { plainSummary, routinesKept } from "../../tracking";

export function PlainSummary({ ins, kid, buddy }: { ins: Insights; kid: string; buddy: string }) {
  return (
    <section className="card">
      <div className="sec" style={{ marginTop: 0 }}><h2 className="h2" style={{ margin: 0 }}>{kid}'s week in plain words</h2><Creature id={buddy} size={34} /></div>
      <ul className="plain">
        {plainSummary(ins, kid).map((l) => <li key={l.text} className={l.tone}><span className="dot"><Icon name={l.tone === "good" ? "check" : l.tone === "watch" ? "live" : "next"} size={14} /></span>{l.text}</li>)}
      </ul>
    </section>
  );
}

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** The last 5 weeks, a ring per day (washes against the daily goal). Clicking a day marks or clears a sick day. */
export function MonthCalendar() {
  const { data: ins } = useApi<Insights>("/api/v1/app/insights?days=30");
  const { data: sick, reload } = useApi<{ days: string[] }>("/api/v1/app/sick-days");
  const { refresh } = useLive();
  if (!ins) return <section className="card"><h2 className="h2">Calendar</h2><div className="skeleton" style={{ height: 220 }} /></section>;
  const days = ins.per_day;
  const lead = (new Date(`${days[0].date}T12:00:00`).getDay() + 6) % 7;
  const marked = new Set(sick?.days ?? []);
  const inRange = days.filter((d) => marked.has(d.date)).length;
  const toggle = (date: string) => send("PUT", "/api/v1/app/sick-days", { date, sick: !marked.has(date) }).then(() => { reload(); refresh(); }, () => reload());
  return (
    <section className="card">
      <div className="sec" style={{ marginTop: 0 }}><h2 className="h2" style={{ margin: 0 }}>Calendar</h2><span className="muted">{inRange} sick {inRange === 1 ? "day" : "days"} marked</span></div>
      <div className="cal" role="group" aria-label="Last 30 days. Click a day to mark it as a sick day.">
        {DOW.map((d) => <span key={d} className="dow" aria-hidden="true">{d[0]}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`pad${i}`} />)}
        {days.map((d) => {
          const share = Math.min(1, d.washes / ins.goal), isSick = marked.has(d.date), n = Number(d.date.slice(8));
          return (
            <button type="button" key={d.date} className={isSick ? "day sick" : "day"} aria-pressed={isSick} onClick={() => toggle(d.date)}
              aria-label={`${new Date(`${d.date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })}: ${d.washes} of ${ins.goal} washes${isSick ? ", marked as a sick day" : ""}`}>
              <svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true">
                <circle cx="18" cy="18" r="14" fill="none" stroke="var(--sunken)" strokeWidth="5" />
                {share > 0 && <circle cx="18" cy="18" r="14" fill="none" stroke={isSick ? "#e5484d" : "var(--accent)"} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${share * 88} 88`} transform="rotate(-90 18 18)" />}
                <text x="18" y="22" textAnchor="middle">{n}</text>
              </svg>
            </button>
          );
        })}
      </div>
      <p className="note">Ring = washes against the daily goal of {ins.goal}. Click a day your child was sick to mark it. Sick days go into the doctor summary in Extensions. They are kept with the child and nothing is worked out from them.</p>
    </section>
  );
}

export function RoutinesKept({ washes }: { washes: WashView[] }) {
  const { data: settings } = useApi<Settings>("/api/v1/app/settings");
  if (!settings) return null;
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; });
  const rows = routinesKept(settings.routines, washes, days);
  return (
    <section className="card">
      <div className="sec" style={{ marginTop: 0 }}><h2 className="h2" style={{ margin: 0 }}>Routines kept</h2><button type="button" className="link" onClick={() => go("/settings")}>Edit routines</button></div>
      {rows.length === 0 ? <p className="note" style={{ margin: 0 }}>Switch on a routine with a time in Settings to track it here.</p> : (
        <ul className="kept">
          {rows.map((r) => (
            <li key={r.id}>
              <span className="grow"><b>{r.name}</b><small>{r.time}</small></span>
              <span className="dots" role="img" aria-label={`${r.name}: a wash within an hour of ${r.time} on ${r.count} of the last 7 days`}>{r.kept.map((k, i) => <i key={days[i]} className={k ? "on" : ""} />)}</span>
              <span className="num count">{r.count}/7</span>
            </li>
          ))}
        </ul>
      )}
      <p className="note">A routine counts as kept when a wash landed within an hour of its time. Last 7 days, oldest on the left.</p>
    </section>
  );
}
