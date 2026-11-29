// Things a parent tracks that are not scores: whether each routine happened, and the week in plain words.
import type { Insights, Routine, WashView } from "./api";

const mins = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };

/** For each switched-on routine with a time: on which of `days` a wash landed within `window` minutes of it. */
export function routinesKept(routines: Routine[], washes: Pick<WashView, "day" | "time" | "stars">[], days: string[], window = 60) {
  return routines.filter((r) => r.on && r.time).map((r) => {
    const at = mins(r.time!);
    const kept = days.map((d) => washes.some((w) => w.day === d && w.stars > 0 && Math.abs(mins(w.time) - at) <= window));
    return { id: r.id, name: r.name, time: r.time!, kept, count: kept.filter(Boolean).length };
  });
}

export type Line = { tone: "good" | "watch" | "info"; text: string };

/** The period in a few plain sentences, each one a number the backend worked out. */
export function plainSummary(ins: Insights, kid: string): Line[] {
  if (ins.n === 0) return [{ tone: "watch", text: `No washes recorded for ${kid} in the last ${ins.days} days.` }];
  const out: Line[] = [];
  const most = ins.days_with_wash >= ins.days - 1;
  out.push({ tone: most ? "good" : "watch", text: `${most ? "On track" : "Some days missed"}: washed on ${ins.days_with_wash} of ${ins.days} days, ${(ins.n / ins.days).toFixed(1)} washes a day.` });
  if (ins.score.change !== null && ins.score.previous_n > 0) {
    const c = Math.round(ins.score.change);
    out.push({ tone: c >= 0 ? "good" : "watch", text: c === 0 ? "Average score is the same as the period before." : `Average score is ${c > 0 ? "up" : "down"} ${Math.abs(c)} ${Math.abs(c) === 1 ? "point" : "points"} from the period before.` });
  }
  if (ins.scrub.mean_s !== null) out.push({ tone: ins.scrub.mean_s >= ins.scrub.goal_s ? "good" : "watch", text: `Scrubbing lasts ${Math.round(ins.scrub.mean_s)} s on average. The goal is ${ins.scrub.goal_s} s.` });
  const weak = [...ins.zones].filter((z) => z.n > 0).sort((a, b) => a.full - b.full)[0];
  if (weak && weak.full < weak.n) out.push({ tone: "watch", text: `${weak.name} get skipped most: fully scrubbed in ${weak.full} of ${weak.n} washes.` });
  if (ins.score.best !== null) out.push({ tone: "info", text: `Best wash: ${Math.round(ins.score.best)} of 100.` });
  return out;
}
