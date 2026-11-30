import { useEffect, useRef, useState } from "react";
import { useApi, type Adventure, type Stage } from "../../api";
import { placeOrigin, WorldMap } from "../../art/WorldMap";
import { Bar, Pending } from "../../components/ui";
import { Icon } from "../../components/icons";
import { go, Link, useQuery } from "../../router";

export const placePath = (id: Stage["id"]) => `/kid/map/${id}`;
/** The place the next wash lands in. */
export const currentPlace = (a: Adventure): Stage => [...a.stages].reverse().find((s) => s.unlocked) ?? a.stages[0];

export default function KidMap() {
  const { data: a, error, reload } = useApi<Adventure>("/api/v1/app/adventure");
  // Tapping a place flies the camera into it, then opens it (straight away when motion is turned down).
  const [zoom, setZoom] = useState<Stage["id"] | null>(null);
  const [iris, setIris] = useState<{ left: number; top: number } | null>(null);
  const timer = useRef(0);
  const fly = (id: Stage["id"]) => {
    if (zoom) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return go(placePath(id));
    // the camera pushes into the place, and the place's own colour opens from that spot to fill the screen
    const box = document.querySelector(".worldmap")?.getBoundingClientRect();
    const [ox, oy] = placeOrigin(id).split(" ").map(parseFloat);
    if (box) setIris({ left: box.left + (box.width * ox) / 100, top: box.top + (box.height * oy) / 100 });
    setZoom(id);
    timer.current = window.setTimeout(() => go(placePath(id)), 820);
  };
  // /kid/map?zoom=soap_canyon: arrive on the whole map, then fly into the place (used after a wash opens one)
  const auto = useQuery("zoom") as Stage["id"] | null;
  const ready = !!a;
  useEffect(() => {
    if (!ready || !auto || !a?.stages.some((st) => st.id === auto)) return;
    const t = window.setTimeout(() => fly(auto), 900);
    return () => clearTimeout(t);
  }, [ready, auto]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div className="page">
      {zoom && iris && <i className="iris" data-place={zoom} style={iris} aria-hidden="true" />}
      <h1 className="h1" style={{ marginBottom: 4 }}>Adventure map</h1>
      <p className="muted" style={{ marginBottom: 12 }}>Tap a place to go in. Every wash at the sink is one level.</p>
      {!a ? <Pending error={error} retry={reload} /> : (
        <div className="stack">
          <section className="card map-card">
            <WorldMap data={a} onOpen={fly} zoom={zoom} />
            <div className="place-list">
              {a.stages.map((s) => {
                const total = s.last_level - s.unlock_at;
                return (
                  <Link key={s.id} to={placePath(s.id)} className={`place-chip ${s.unlocked ? "" : "shut"}`} data-place={s.id} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); fly(s.id); }}>
                    <b>{s.name}{!s.unlocked && <Icon name="lock" size={16} />}</b>
                    {s.unlocked ? <Bar value={s.levels_done / total} label={`${s.name} levels`} /> : null}
                    <span>{s.unlocked ? `${s.levels_done} of ${total} levels` : `Opens at ${s.unlock_at} washes`}</span>
                  </Link>
                );
              })}
            </div>
          </section>
          <section className="card stack">
            {a.next ? (
              <>
                <b>{a.next.name} opens in {a.next.washes_left} more {a.next.washes_left === 1 ? "wash" : "washes"}</b>
                <Bar value={a.rewarded_washes / (a.rewarded_washes + a.next.washes_left)} tone="gold" label="Progress to the next place" />
              </>
            ) : <b>Every place on the map is open.</b>}
            <p className="muted">The map moves with real washes at the sink: {a.rewarded_washes} so far. Washes past the daily goal don't count, so there is no need to wash extra.</p>
          </section>
        </div>
      )}
    </div>
  );
}
