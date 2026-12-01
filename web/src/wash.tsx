// Small pieces every wash list shares: how a wash's result and origin are worded.
import { useBoard } from "./mode";
import { useEffect, useRef } from "react";
import type { Clip, WashDetail, WashSource } from "./api";
import { Creature } from "./components/Creature";
import { go } from "./router";
import { ZONE_NAMES, type WashView } from "./api";

/** What a wash missed, in words. "Nothing recognized" is never shown as six misses or as a perfect wash. */
export function missedText(w: Pick<WashView, "stars" | "missed">): string {
  if (w.stars === 0) return "Nothing recognized";
  if (!w.missed.length) return "All zones washed";
  return w.missed.map((z) => ZONE_NAMES[z]).join(", ");
}

export function MissedTags({ w, max = 2 }: { w: Pick<WashView, "stars" | "missed">; max?: number }) {
  if (w.stars === 0) return <span className="tag">Nothing recognized</span>;
  if (!w.missed.length) return <span className="tag good">All zones washed</span>;
  if (w.missed.length > max) return <span className="tag miss">Missed {w.missed.length} zones</span>;
  return <>{w.missed.map((z) => <span key={z} className="tag miss">Missed {ZONE_NAMES[z].toLowerCase()}</span>)}</>;
}

/** Where a wash came from. Seeded and simulated washes are always marked. */
export function SourceTag({ source }: { source: WashSource }) {
  if (source === "recording") return <span className="tag clip-tag">Recorded clip</span>;
  return source === "station" ? <span className="tag sink">From the sink</span> : <span className="tag demo">Demo data</span>;
}

/** Clips someone placed next to this wash on the laptop. The station never uploads video, and the caption says so. */
export function Clips({ clips }: { clips: Clip[] }) {
  if (!clips.length) return null;
  return (
    <section className="card">
      <h2 className="h2">Recording of this wash</h2>
      <div className="clips">
        {clips.map((c) => (
          <figure className="clip" key={c.kind}><video src={c.url} controls autoPlay muted loop playsInline preload="metadata" aria-label={c.label} /><figcaption>{c.label}</figcaption></figure>
        ))}
      </div>
      <p className="note">Added by hand for the demo. The station sends numbers only and never uploads video.</p>
    </section>
  );
}

export const isDemoId = (washId: string) => washId.startsWith("demo-");
export const when = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
export const clock = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", second: "2-digit" });


/** One clip playing by itself, muted, at a given speed. Used where the recording sits inside a screen. */
export function ClipPlayer({ url, rate = 1, label, note }: { url: string; rate?: number; label: string; note: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (ref.current) ref.current.playbackRate = rate; }, [rate, url]);
  return (
    <figure className="clip-player">
      <video ref={ref} src={url} autoPlay muted playsInline loop aria-label={label} />
      <figcaption><b>{label}</b><span>{note}</span></figcaption>
    </figure>
  );
}

/** What a wash opened on the map. Only shown for the wash that reached a place's wash count. */
export function Opened({ wash, kid }: { wash: Pick<WashDetail, "opened" | "level">; kid?: boolean }) {
  // the map is not on the design board, so the phone leaves this card out
  if (useBoard()) return null;
  if (!wash.opened) return null;
  const o = wash.opened;
  return (
    <section className={kid ? "opened kid" : "opened"} data-place={o.id}>
      <span className="crew">{o.germs.map((g) => <Creature key={g} id={g} size={kid ? 54 : 40} />)}</span>
      <span className="txt"><small>{kid ? "New place unlocked!" : `Level ${wash.level} on the map`}</small><b>{kid ? o.name : `This wash opened ${o.name}`}</b></span>
      {kid && <button type="button" className="btn gold" onClick={() => go(`/kid/map?zoom=${o.id}`)}>Explore</button>}
    </section>
  );
}
