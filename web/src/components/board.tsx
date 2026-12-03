// Pieces of the design team's hi-fi board (docs/design-spec.md, "Figma look"): the hex badges, the three-ring score,
// the this-week / last-week bars, the "by hand area" rows, the month of day rings and the tap-a-spot hand.
// Every number shown comes from the insights endpoint. Nothing here is made up to fill the layout.
import type { ReactNode } from "react";
import { ZONE_NAMES, ZONES, type Insights, type Zone } from "../api";
import { Creature, germFor } from "./Creature";
import { Icon, type IconName } from "./icons";

export const GREEN = "#6fbf73", BLUE = "#7db8ff", PINK = "#f2a0b5";
export const pct = (n: number | null) => (n === null ? "–" : `${Math.round(n * 100)}%`);

/** A period's numbers the board asks for, and the same for the period before it (from a window twice as long). */
export type Span = { n: number; scrub_s: number | null; finished: number | null; steps: number | null; zones: Record<Zone, number | null> };
export function span(ins: Insights): Span {
  const zones = Object.fromEntries(ZONES.map((z) => { const s = ins.zones.find((x) => x.zone === z); return [z, s && s.n ? s.full / s.n : null]; })) as Record<Zone, number | null>;
  const steps = ins.n ? ins.techniques.reduce((a, t) => a + t.done, 0) / ins.n : null;
  return { n: ins.n, scrub_s: ins.scrub.mean_s, finished: ins.n ? ins.finished / ins.n : null, steps, zones };
}
/** The earlier half of `wide` (twice as many days as `now`), worked out by taking `now` away from it. */
export function before(now: Insights, wide: Insights): Span {
  const n = wide.n - now.n;
  const zones = Object.fromEntries(ZONES.map((z) => {
    const a = now.zones.find((x) => x.zone === z), b = wide.zones.find((x) => x.zone === z);
    const zn = (b?.n ?? 0) - (a?.n ?? 0);
    return [z, zn > 0 ? ((b?.full ?? 0) - (a?.full ?? 0)) / zn : null];
  })) as Record<Zone, number | null>;
  const scrub = n > 0 && wide.scrub.mean_s !== null ? (wide.scrub.mean_s * wide.n - (now.scrub.mean_s ?? 0) * now.n) / n : null;
  return { n, scrub_s: scrub, finished: n > 0 ? (wide.finished - now.finished) / n : null, steps: null, zones };
}

const HEX = "M24 3l17 10v22L24 45 7 35V13z";
export function Hex({ tone, icon }: { tone: "good" | "info" | "watch" | "best" | "fire"; icon: IconName }) {
  const c = { good: ["#bfe9c4", "#58b565"], info: ["#cfe5fb", "#5a9be6"], watch: ["#ffd3db", "#e0647f"], best: ["#fde9a6", "#d99a12"], fire: ["#ffd9b0", "#f08a2c"] }[tone];
  return (
    <span className="hex" aria-hidden="true">
      <svg width="40" height="40" viewBox="0 0 48 48"><path d={HEX} fill={c[0]} stroke={c[1]} strokeWidth="2.5" strokeLinejoin="round" /></svg>
      <span style={{ color: c[1] }}><Icon name={icon} size={20} /></span>
    </span>
  );
}

/** A small green "up" or pink "down" pill, as on the board's stat cards. */
export function Delta({ value, unit = "", digits = 0 }: { value: number | null; unit?: string; digits?: number }) {
  if (value === null || !Number.isFinite(value)) return null;
  const v = Number(value.toFixed(digits));
  return <span className={`delta ${v < 0 ? "down" : ""}`}>{v < 0 ? "↓" : "↑"} {Math.abs(v)}{unit}</span>;
}

function arc(cx: number, r: number, v: number, color: string, w: number) {
  const c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, v));
  return (
    <g key={r}>
      <circle cx={cx} cy={cx} r={r} fill="none" stroke="#e3e9ec" strokeWidth={w} />
      {f > 0 && <circle cx={cx} cy={cx} r={r} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeDasharray={`${c * f} ${c}`} transform={`rotate(-90 ${cx} ${cx})`} />}
    </g>
  );
}
/** Three rings, outside in: washes, wash time, technique. Each is a share of its own goal. */
export function TripleRing({ washes, time, technique, size = 260, label, children }: { washes: number; time: number; technique: number; size?: number; label: string; children?: ReactNode }) {
  const w = size * 0.075, c = size / 2;
  return (
    <div className="ring triple" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        {arc(c, c - w / 2, washes, GREEN, w)}{arc(c, c - w * 1.6, time, BLUE, w)}{arc(c, c - w * 2.7, technique, PINK, w)}
      </svg>
      <div className="ring-mid">{children}</div>
    </div>
  );
}

/** One bar pair per weekday: this week beside last week. Height is the day's average score. */
export function WeekBars({ now, last }: { now: (number | null)[]; last: (number | null)[] }) {
  const D = ["M", "T", "W", "T", "F", "S", "S"], H = 120;
  const txt = D.map((_, i) => `${["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][i]}: ${now[i] === null ? "no washes" : Math.round(now[i]!)} this week, ${last[i] === null ? "no washes" : Math.round(last[i]!)} last week`).join(". ");
  return (
    <div className="weekbars" role="img" aria-label={`Average score by day. ${txt}.`}>
      {D.map((d, i) => (
        <span key={i}>
          <span className="pair" style={{ height: H }}>
            <i className="last" style={{ height: `${last[i] ?? 0}%` }} /><i style={{ height: `${now[i] ?? 0}%` }} />
          </span>
          {d}
        </span>
      ))}
    </div>
  );
}

/** How often each hand area got its full scrub, lowest first, with the change from the period before. */
export function AreaRows({ now, last, how }: { now: Span; last: Span | null; how?: (z: Zone) => ReactNode }) {
  const rows = ZONES.filter((z) => now.zones[z] !== null).sort((a, b) => now.zones[a]! - now.zones[b]!);
  return (
    <div className="areas">
      {rows.map((z, i) => {
        const v = now.zones[z]!, p = last?.zones[z] ?? null, d = p === null ? null : Math.round((v - p) * 100);
        const weak = i === 0 && v < 0.7;
        return (
          <div key={z} className={weak ? "area weak" : "area"}>
            <span className="name">{ZONE_NAMES[z]}</span>
            <span className="track" role="img" aria-label={`${ZONE_NAMES[z]}: fully scrubbed in ${Math.round(v * 100)}% of washes${p === null ? "" : `, ${Math.round(p * 100)}% the week before`}`}>
              <i style={{ width: `${v * 100}%` }} />{p !== null && <b style={{ left: `${p * 100}%` }} />}
            </span>
            <span className="num v">{Math.round(v * 100)}%</span>
            <span className={`num d ${d !== null && d < 0 ? "down" : ""}`}>{d === null ? "" : `${d < 0 ? "↓" : "↑"} ${Math.abs(d)}`}</span>
            {weak && <span className="more"><span className="pill pink">Needs practice</span>{how?.(z)}</span>}
          </div>
        );
      })}
    </div>
  );
}

/** A month as rows of small day rings: outer ring is washes against the daily goal, inner is the day's average score. */
export function MonthRings({ days, goal, today }: { days: { date: string; washes: number; avg_score: number | null }[]; goal: number; today: string }) {
  return (
    <div className="dayrings">
      {days.map((d) => {
        const n = Number(d.date.slice(8)), later = d.date > today;
        return (
          <span key={d.date} className={later ? "later" : ""} role="img" aria-label={later ? `${n}: not yet` : `${n}: ${d.washes} of ${goal} washes${d.avg_score === null ? "" : `, average score ${Math.round(d.avg_score)}`}`}>
            <svg width="50" height="50" viewBox="0 0 50 50" aria-hidden="true">{arc(25, 21, later ? 0 : d.washes / goal, GREEN, 5)}{arc(25, 14.5, later ? 0 : (d.avg_score ?? 0) / 100, BLUE, 4.5)}</svg>
            {n}
          </span>
        );
      })}
    </div>
  );
}

// where each move's spot sits on the open hand (viewBox 0 0 240 250)
const SPOTS: Record<"palm" | "back", Partial<Record<Zone, [number, number]>>> = {
  palm: { nails: [132, 28], between_fingers: [118, 104], thumbs: [44, 128], palms: [150, 162], wrists: [140, 232] },
  back: { nails: [132, 28], backs: [140, 150], thumbs: [44, 128], wrists: [140, 232] },
};
/** The open hand with a spot to tap for each move. The spot missed most carries its germ and a pink label. */
export function BoardHand({ side, picked, weak, weakLabel, onPick }: { side: "palm" | "back"; picked: Zone; weak: Zone | null; weakLabel: string; onPick: (z: Zone) => void }) {
  const skin = side === "palm" ? "#ffd9bd" : "#ffcfae", line = "#f49a78";
  const spots = Object.entries(SPOTS[side]) as [Zone, [number, number]][];
  const w = weak && SPOTS[side][weak];
  return (
    <div className="boardhand"><div className="hand">
      <p className="key" aria-hidden="true"><span><i style={{ background: "#f08a8a" }} />Often missed</span><span><i style={{ background: "var(--navy)" }} />Tap to learn</span></p>
      <svg viewBox="0 0 240 250" aria-hidden="true">
        <g fill={skin} stroke={line} strokeWidth="5" strokeLinejoin="round">
          <rect x="24" y="96" width="38" height="92" rx="19" transform="rotate(-38 43 142)" />
          <rect x="74" y="34" width="34" height="110" rx="17" transform="rotate(-10 91 89)" />
          <rect x="114" y="12" width="36" height="124" rx="18" />
          <rect x="156" y="26" width="34" height="114" rx="17" transform="rotate(9 173 83)" />
          <rect x="192" y="62" width="30" height="92" rx="15" transform="rotate(20 207 108)" />
          <path d="M78 122c-6 40 2 78 26 98 14 12 58 14 76 2 26-18 36-56 30-96-30-22-104-26-132-4z" />
        </g>
        <path d="M78 122c-6 40 2 78 26 98 14 12 58 14 76 2 26-18 36-56 30-96-30-22-104-26-132-4z" fill={skin} />
        {side === "palm" && <path d="M104 150c20 14 54 14 78 0M110 178c16 8 40 8 58 0" fill="none" stroke={line} strokeWidth="3" strokeLinecap="round" opacity="0.6" />}
      </svg>
      {spots.map(([z, [x, y]]) => (
        <button key={z} type="button" role="radio" aria-checked={picked === z} aria-label={`${ZONE_NAMES[z]}${weak === z ? ", often missed" : ""}`} className={`spot ${weak === z ? "weak" : ""}`} style={{ left: `${(x / 240) * 100}%`, top: `${(y / 250) * 100}%` }} onClick={() => onPick(z)}>
          {weak === z ? <Creature id={germFor(z)} size={34} /> : <i />}
        </button>
      ))}
      {w && <span className="pill pink weak-tag" style={{ left: `${(w[0] / 240) * 100}%`, top: `${((w[1] + 34) / 250) * 100}%` }}>{weakLabel}</span>}
    </div></div>
  );
}

/** A day's colour from its average score: green is good, yellow is okay, red needs work, none is no washes. */
export type DayTone = "good" | "ok" | "low" | "none";
export const dayTone = (avg: number | null): DayTone => (avg === null ? "none" : avg >= 70 ? "good" : avg >= 50 ? "ok" : "low");
export const TONE_WORD: Record<DayTone, string> = { good: "Great", ok: "Okay", low: "Needs work", none: "No washes" };

/** A few plain sentences, each with a badge. `lines` come from tracking.plainSummary, so every number is the backend's. */
export function Plain({ lines }: { lines: { tone: "good" | "watch" | "info"; text: string }[] }) {
  return (
    <ul className="fg-plain">
      {lines.map((l, i) => {
        const [lead, ...rest] = l.text.split(": ");
        return <li key={i}><Hex tone={l.tone === "info" ? "best" : l.tone === "good" ? (i === 0 ? "good" : "info") : "watch"} icon={l.tone === "info" ? "crown" : l.tone === "good" ? "check" : "close"} /><span>{rest.length ? <><b>{lead}</b>: {rest.join(": ")}</> : l.text}</span></li>;
      })}
    </ul>
  );
}
