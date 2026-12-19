import { send, useApi, ZONE_MOVES, ZONE_NAMES, type Adventure, type Child, type Home, type Insights, type Quest, type WashView, type WeekProgress } from "../../api";
import { dayTone, Delta, Hex } from "../../components/board";
import { plainSummary } from "../../tracking";
import { BayScene } from "../../art/scenes";
import { useState } from "react";
import { Buddy, Creature, germFor } from "../../components/Creature";
import { Ring } from "../../components/ui";
import { Icon } from "../../components/icons";
import { Bar, Button, EmptyState, Pending, Stars } from "../../components/ui";
import { GERM_NAMES } from "../../germs";
import { useLive, useWashStage } from "../../live";
import { useBoard, useMode } from "../../mode";
import { ViewSwitch } from "../../components/Nav";
import { go, Link } from "../../router";
import { currentPlace, placePath } from "./KidMap";

const DOW = ["M", "T", "W", "T", "F", "S", "S"];
const TIPS = Object.entries(ZONE_MOVES).map(([z, move]) => `${ZONE_NAMES[z as keyof typeof ZONE_NAMES]}: ${move}!`);
const questText = (q: Quest) => q.id === "wash" ? "Wash your hands at the sink" : q.id === "stars" ? `Get ${q.need} stars in one wash` : `Scrub your ${(q.zone_name ?? "").toLowerCase()} for 3 seconds`;

export default function KidHome() {
  const { data: h, error, reload } = useApi<Home>("/api/v1/app/home");
  const { data: kids } = useApi<Child[]>("/api/v1/app/children");
  const { data: week } = useApi<WeekProgress>("/api/v1/app/progress?period=week");
  const { data: adv } = useApi<Adventure>("/api/v1/app/adventure");
  const place = adv ? currentPlace(adv) : null;
  const { refresh } = useLive();
  const { stage } = useWashStage();
  const { layout } = useMode();
  const { data: ins } = useApi<Insights>("/api/v1/app/insights?days=7");
  const board = useBoard();
  const [poked, setPoked] = useState(0);
  const { data: washes } = useApi<WashView[]>(board ? "/api/v1/app/washes" : null);
  const kid = h?.child;
  const todayIdx = (new Date().getDay() + 6) % 7;
  const w = h?.latest;
  const practise = w && w.stars > 0 && w.missed.length ? w.missed[0] : null;

  return (
    <div className="page">
      <header className={layout === "phone" ? "fg-top" : "fg-top wide"}>
        <span><small>{new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</small><h1>{board ? `${kid?.name ?? "Your child"}'s washing` : `Hi ${kid?.name ?? "there"}!`}</h1></span>
        {!board && layout === "phone" && <ViewSwitch />}
      </header>

      {!board && kids && kids.length > 1 && (
        <div className="kidpills" role="radiogroup" aria-label="Who is washing">
          {kids.map((k) => (
            <button key={k.id} type="button" role="radio" aria-checked={!!k.active} className="kidpill" onClick={() => !k.active && send("POST", `/api/v1/app/children/${k.id}/activate`).then(refresh, refresh)}>
              <Creature id={k.buddy} size={30} />{k.name}
            </button>
          ))}
        </div>
      )}

      {!board && stage !== "off" && (
        <Link to="/kid/live" className="banner">
          <Creature id="bubbles" size={40} />
          <span className="grow">{stage === "scrubbing" ? "Washing right now!" : stage === "result" ? "Wash done!" : "The sink station is on"}<small>Watch it live</small></span>
        </Link>
      )}

      {!h ? <div style={{ marginTop: 12 }}><Pending error={error} retry={reload} blocks={2} /></div> : (
        <div className="kid-grid">
          <div className="stack">
            {ins && ins.n > 0 && ins.score.mean !== null && (
              <section className="card fg-score">
                <Ring value={ins.score.mean / 100} size={132} stroke={13} color="url(#fg-ring)" label={`Average score this week: ${Math.round(ins.score.mean)} of 100`}>
                  <span><b className="num">{Math.round(ins.score.mean)}</b><small>score</small></span>
                </Ring>
                <div>
                  <h2>{ins.score.mean >= 70 ? "Great week" : ins.score.mean >= 45 ? "Good week" : "Keep scrubbing"}, {kid?.name ?? "you"}!</h2>
                  {ins.score.change !== null && ins.score.previous_n > 0 && <Delta value={ins.score.change} unit=" pts vs last week" />}
                  <p>{h.today}/{h.goal} washes · {h.streak}-day streak{h.streak >= 3 ? "!" : ""}</p>
                </div>
                <svg width="0" height="0" aria-hidden="true"><defs><linearGradient id="fg-ring" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#7fe3e0" /><stop offset="1" stopColor="#58b565" /></linearGradient></defs></svg>
              </section>
            )}
            {!board && ins && (
              <section className="card fg-summary">
                <div className="sec" style={{ marginTop: 0 }}><h2 className="h2" style={{ margin: 0 }}>{kid?.name ?? "Your"}'s summary</h2><span className="muted">Last 7 days</span></div>
                <ul>
                  {plainSummary(ins, kid?.name ?? "you").map((l, i) => {
                    const [lead, ...rest] = l.text.split(": ");
                    const skipped = l.text.includes("skipped most");
                    return (
                      <li key={i}>
                        <Hex tone={skipped ? "watch" : l.tone === "info" ? "best" : l.tone === "good" ? (i === 0 ? "good" : "info") : "watch"} icon={skipped ? "close" : l.tone === "info" ? "crown" : l.tone === "good" ? (i === 0 ? "check" : "drop") : "close"} />
                        <span>{rest.length ? <><b>{lead}</b>: {rest.join(": ")}</> : l.text}{skipped && <Link to="/kid/learn" className="how-link">Watch the how-to <Icon name="next" size={15} /></Link>}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
            {!board && ins && <Link to="/kid/progress" className="btn wide fg-details">See {kid?.name ?? "your"}'s details <Icon name="next" size={18} /></Link>}
            {board && ins && (() => {
              const weak = [...ins.zones].filter((z) => z.n > 0).sort((a, b) => a.full / a.n - b.full / b.n)[0];
              return (<>
                <div className="fg-tiles">
                  <div className="card"><span className="ic green"><Icon name="drop" size={22} /></span><b className="num">{h.today}<small>/{h.goal}</small></b><span>Washes today</span></div>
                  <div className="card"><span className="ic fire"><Icon name="flame" size={22} /></span><b className="num">{h.streak}</b><span>Day streak</span></div>
                  {weak && <div className="card"><Creature id={germFor(weak.zone)} size={40} /><b className="word">{ZONE_NAMES[weak.zone]}</b><span>Missed most</span></div>}
                </div>
                {washes && (
                  <Link to="/kid/calendar" className="card fg-week" aria-label="This week, day by day. Open the calendar">
                    <span className="sec" style={{ margin: 0 }}><b>This week</b><span className="how-link" style={{ minHeight: 0 }}>Calendar <Icon name="next" size={15} /></span></span>
                    <span className="dots">{Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; const ws = washes.filter((x) => x.day === day); const t = dayTone(ws.length ? ws.reduce((q, x) => q + x.points, 0) / ws.length : null); return <span key={day}><i className={t}>{ws.length || ""}</i>{d.toLocaleDateString(undefined, { weekday: "narrow" })}</span>; })}</span>
                  </Link>
                )}
                {weak && weak.missed > 0 && (
                  <section className="card fg-tip">
                    <Creature id={germFor(weak.zone)} size={64} />
                    <div>
                      <small>Try this tonight</small>
                      <b>Practice {ZONE_NAMES[weak.zone].toLowerCase()} together</b>
                      <p>{ZONE_MOVES[weak.zone][0].toUpperCase() + ZONE_MOVES[weak.zone].slice(1)}, and count to three.</p>
                      <span className="pill pink">Missed in {weak.missed} of {weak.n} washes</span>
                      <Link to={`/kid/learn?move=${weak.zone}`} className="btn small fg-show">Show the move <Icon name="next" size={16} /></Link>
                    </div>
                  </section>
                )}
              </>
              );
            })()}
            {w && (
              <Link to={`/kid/wash/${encodeURIComponent(w.wash_id)}`} className="card fg-latest" aria-label={`Latest wash: ${w.label}, ${w.time}. Open it`}>
                <Creature id={practise ? germFor(practise) : kid?.buddy ?? "bubbles"} size={50} />
                <span className="grow"><b>{w.label} · {w.time}</b><small>Latest wash · {Math.round(w.seconds_total)} sec</small></span>
                {practise ? <span className="pill pink">Missed {ZONE_NAMES[practise].toLowerCase()}</span> : w.stars > 0 ? <span className="pill green">All spots</span> : null}
              </Link>
            )}
            {!board && <>
            <nav className="fg-quick" aria-label="More to do">
              <Link to="/kid/live"><Icon name="live" size={22} />Live</Link><Link to="/kid/map"><Icon name="map" size={22} />Map</Link><Link to="/kid/rewards"><Icon name="gift" size={22} />Rewards</Link>
            </nav>
            <section className="scene">
              <BayScene wide={layout === "desktop"} />
              <h2>Scrub tip</h2>
              <p role="status">{poked > 0 ? TIPS[(poked + new Date().getDate()) % TIPS.length] : h.today >= h.goal ? "You hit today's goal. Nice work!" : "Tap your buddy for a tip."}</p>
              <button type="button" className={`buddy-btn ${poked ? "hop" : ""}`} aria-label="Your buddy. Tap for a scrub tip" onClick={() => { setPoked((n) => n + 1); window.setTimeout(() => setPoked(0), 2600); }}>
                <Buddy id={kid?.buddy ?? "bubbles"} look={kid?.look} size={132} className="buddy" bob />
              </button>
            </section>
            <div className="home-tiles">
              <Link to="/kid/buddy" className="home-tile dress"><Buddy id={kid?.buddy ?? "bubbles"} look={kid?.look?.length ? kid.look : ["party"]} size={50} /><span><b>Dress up</b><small>Hats, shades and more</small></span></Link>
              <Link to="/kid/learn" className="home-tile learn"><Creature id="prickle" size={46} /><span><b>Learn the moves</b><small>Six ways to scrub</small></span></Link>
            </div>
            {adv && place && (
              <Link to={placePath(place.id)} className="next-up" data-place={place.id}>
                <Creature id={kid?.buddy ?? "bubbles"} size={46} />
                <span><small>Your next wash is</small><b>Level {adv.rewarded_washes + 1} in {place.name}</b></span>
                <Icon name="next" size={24} />
              </Link>
            )}
            <section className="card">
              <h2 className="h2">Today's washes</h2>
              <div className="bubbles" role="img" aria-label={`${h.today} of ${h.goal} washes today`}>
                {Array.from({ length: h.goal }, (_, i) => <i key={i} className={i < h.today ? "done" : ""} />)}
              </div>
              <p className="muted">{h.today} of {h.goal} done{h.today > h.goal ? `, plus ${h.today - h.goal} extra` : ""}</p>
            </section>
            <div className="tiles">
              <div className="tile butter"><b>{h.points.toLocaleString()}</b><span>points</span></div>
              <div className="tile sky"><b>{h.zaps}</b><span>zaps</span></div>
              <div className="tile blush"><b>{h.streak}</b><span>{h.streak === 1 ? "day in a row" : "days in a row"}</span></div>
            </div>
            {adv && (
              <section className="card">
                <h2 className="h2">Today's quests</h2>
                <ul className="quests">
                  {adv.quests.today.map((q) => (
                    <li key={q.id} className={q.done ? "quest done" : "quest"}>
                      <span className="tick"><Icon name="check" size={18} /></span>
                      <span>{questText(q)}<span className="sr-only">{q.done ? " (done)" : " (not done yet)"}</span></span>
                      {q.need > 1 && <span className="count">{q.have}/{q.need}</span>}
                    </li>
                  ))}
                </ul>
                <p className="muted" style={{ marginTop: 10 }}>{adv.quests.all_done ? "All three done today!" : `${adv.quests.done_today} of 3 done today.`} Full quest days this week: {adv.quests.full_days_this_week}.</p>
              </section>
            )}
            {week && (
              <section className="card">
                <h2 className="h2">This week</h2>
                <div className="week" role="img" aria-label={`Washes this week: ${week.per_day.map((n, i) => `${["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][i]} ${n}`).join(", ")}`}>
                  {week.per_day.map((n, i) => <span key={i} className={`${n > 0 ? "hit" : ""} ${i === todayIdx ? "today" : ""}`}><i>{n > 0 ? n : ""}</i>{DOW[i]}</span>)}
                </div>
              </section>
            )}
            </>}
          </div>

          {!board && <div className="stack">
            {w ? (
              <section className="card">
                <h2 className="h2">Your last wash</h2>
                <div className="last">
                  <Stars n={w.stars} />
                  <Creature id={practise ? germFor(practise) : "bubbles"} size={84} className="who" />
                  <span className="score num">Score {w.points}</span>
                  <span className="muted">{w.label}, {w.time}</span>
                </div>
                {practise && <p style={{ margin: "10px 0 12px" }}><b>Next time, get the {ZONE_NAMES[practise].toLowerCase()}:</b> {ZONE_MOVES[practise]}.</p>}
                {!practise && w.stars > 0 && <p style={{ margin: "10px 0 12px" }}><b>Every spot got scrubbed.</b> That is a perfect wash!</p>}
                <Button wide tone="quiet" onClick={() => go(`/kid/wash/${encodeURIComponent(w.wash_id)}`)}>See my hands</Button>
              </section>
            ) : (
              <EmptyState title="No washes yet" creature="bubbles">Wash your hands at the sink station. Your stars will show up here.</EmptyState>
            )}
            <Link to="/kid/germs" className="card boss" aria-label={`Boss of the week: ${GERM_NAMES[h.boss.germ]}, ${h.boss.done} of ${h.boss.target}`}>
              <Creature id={h.boss.germ} size={64} />
              <span className="grow">
                <span className="line"><span>Boss: {GERM_NAMES[h.boss.germ]}</span><span className="num muted">{h.boss.done}/{h.boss.target}</span></span>
                <Bar value={h.boss.done / h.boss.target} tone="coral" label="Boss progress" />
                <span className="muted">Scrub your {ZONE_NAMES[h.boss.zone].toLowerCase()} to beat it</span>
              </span>
            </Link>
          </div>}
        </div>
      )}
    </div>
  );
}
