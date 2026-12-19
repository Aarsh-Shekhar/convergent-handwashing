// The team's characters (art from the design team's Figma export, see docs/app/art-manifest.md).
// Bubbles is the soap-bubble hero; each germ lives on one part of the hands.
import type { CSSProperties } from "react";
import type { Zone } from "../api";
import gunky from "../assets/gunky.png";
import prickle from "../assets/prickle.png";
import bubbles from "../assets/scrubby.png";
import smudge from "../assets/smudge.png";
import sneezel from "../assets/sneezel.png";

type Look = { art: string; filter?: string; crown?: boolean; ratio: number };
// width / height of each drawing, so a creature never shifts the layout while it loads
const BASE: Record<string, Look> = {
  bubbles: { art: bubbles, ratio: 360 / 274 },
  gunky: { art: gunky, ratio: 360 / 330 },
  prickle: { art: prickle, ratio: 345 / 360 },
  smudge: { art: smudge, ratio: 360 / 337 },
  sneezel: { art: sneezel, ratio: 344 / 360 },
};
// Kings and the rainbow germ are colour shifts of a base germ plus a crown drawn here,
// until the design team draws their own (listed as an art gap in docs/app/art-manifest.md).
const LOOKS: Record<string, Look> = {
  ...BASE,
  king_prickle: { ...BASE.prickle, filter: "saturate(1.25) hue-rotate(-24deg)", crown: true },
  king_sneeze: { ...BASE.sneezel, filter: "saturate(1.35) hue-rotate(-14deg)", crown: true },
  king_gunk: { ...BASE.gunky, filter: "saturate(1.2) hue-rotate(34deg)", crown: true },
  rainbow_sneezel: { ...BASE.sneezel, filter: "hue-rotate(150deg) saturate(1.5)" },
  // buddies a child can pick: Bubbles in four colours
  scrubby: BASE.bubbles,
  minty: { ...BASE.bubbles, filter: "hue-rotate(-48deg) saturate(1.05)" },
  berry: { ...BASE.bubbles, filter: "hue-rotate(72deg) saturate(1.1)" },
  sunny: { ...BASE.bubbles, filter: "hue-rotate(-170deg) saturate(1.5) brightness(1.12)" },
};
export const BUDDIES = [["scrubby", "Blue"], ["minty", "Mint"], ["berry", "Berry"], ["sunny", "Sunny"]] as const;
/** Every buddy a child can pick on the dress-up page: Bubbles in four colours, or one of the germs (the design team's idea). */
export const ALL_BUDDIES = [["scrubby", "Bubbles"], ["minty", "Minty"], ["berry", "Berry"], ["sunny", "Sunny"], ["gunky", "Gunky"], ["sneezel", "Sneezel"], ["prickle", "Prickle"], ["smudge", "Smudge"]] as const;

const ZONE_GERM: Record<Zone, string> = {
  palms: "gunky", between_fingers: "sneezel", thumbs: "prickle", nails: "smudge", backs: "rainbow_sneezel", wrists: "gunky",
};
export const germFor = (zone: Zone): string => ZONE_GERM[zone];

export function Crown({ size }: { size: number }) {
  return (
    <svg className="crown" width={size} height={size * 0.72} viewBox="0 0 50 36" aria-hidden="true">
      <path d="M4 12 14 22 25 4l11 18 10-10-3.5 20h-35z" fill="#f6c64f" stroke="#a97212" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M8.5 27h33" stroke="#fff3c4" strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />
      <circle cx="25" cy="19" r="3" fill="#f58fa0" stroke="#a97212" strokeWidth="1.6" />
      <circle cx="4" cy="12" r="2.6" fill="#ffe08a" stroke="#a97212" strokeWidth="1.4" /><circle cx="46" cy="12" r="2.6" fill="#ffe08a" stroke="#a97212" strokeWidth="1.4" /><circle cx="25" cy="4" r="2.6" fill="#ffe08a" stroke="#a97212" strokeWidth="1.4" />
    </svg>
  );
}

/** A character. `locked` shows only its shape; `label` names it for screen readers (decorative when omitted). */
export function Creature({ id, size = 64, locked = false, bob = false, label, className = "", style }: {
  id: string; size?: number; locked?: boolean; bob?: boolean; label?: string; className?: string; style?: CSSProperties;
}) {
  const look = LOOKS[id] ?? BASE.bubbles;
  const w = look.ratio >= 1 ? size : size * look.ratio;
  const h = look.ratio >= 1 ? size / look.ratio : size;
  return (
    <span className={`creature ${bob ? "bob" : ""} ${locked ? "locked" : ""} ${className}`} style={{ width: size, height: size, ...style }}
      role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <img src={look.art} alt="" width={Math.round(w)} height={Math.round(h)} draggable={false}
        style={{ filter: locked ? undefined : look.filter }} />
      {look.crown && !locked && <Crown size={size * 0.44} />}
    </span>
  );
}


// Where things sit on a character, in a 100 x 100 box: top of the head, eye line, chin, and how wide the face is.
const FIT: Record<string, { top: number; eyes: number; chin: number; w: number }> = {
  bubbles: { top: 17, eyes: 43, chin: 71, w: 44 }, gunky: { top: 13, eyes: 45, chin: 80, w: 50 }, sneezel: { top: 12, eyes: 50, chin: 84, w: 46 },
  prickle: { top: 14, eyes: 50, chin: 84, w: 46 }, smudge: { top: 12, eyes: 47, chin: 82, w: 50 },
};
const fit = (id: string) => FIT[id] ?? (["gunky", "sneezel", "prickle", "smudge"].includes(id) ? FIT.gunky : FIT.bubbles);
const INK = "#1b2140";

/** One thing the buddy can wear, drawn in the same 100 x 100 box as the buddy. */
export function Wear({ item, on }: { item: string; on: string }) {
  const f = fit(on), h = f.w / 2;
  switch (item) {
    case "cap": return <g><path d={`M${50 - h * 0.86} ${f.top + 9}a${h * 0.86} ${h * 0.8} 0 0 1 ${h * 1.72} 0z`} fill="#3b5bdb" stroke={INK} strokeWidth="2" /><path d={`M${50 - h * 0.2} ${f.top + 9}h${h * 1.5}q4 0 5 4h-${h * 1.5 + 5}z`} fill="#24389a" stroke={INK} strokeWidth="2" strokeLinejoin="round" /><circle cx="50" cy={f.top - h * 0.78 + 9} r="2.2" fill="#ffc53d" stroke={INK} strokeWidth="1.2" /></g>;
    case "party": return <g><path d={`M50 ${f.top - 22}L${50 - h * 0.6} ${f.top + 8}h${h * 1.2}z`} fill="#ff8f8a" stroke={INK} strokeWidth="2" strokeLinejoin="round" /><path d={`M${50 - h * 0.22} ${f.top - 6}l${h * 0.66} 6M${50 - h * 0.42} ${f.top + 2}l${h * 0.5} 4`} stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /><circle cx="50" cy={f.top - 23} r="4" fill="#ffc53d" stroke={INK} strokeWidth="1.6" /></g>;
    case "crown": return <g transform={`translate(${50 - h * 0.8} ${f.top - 14}) scale(${(h * 1.6) / 50})`}><path d="M4 12 14 22 25 4l11 18 10-10-3.5 20h-35z" fill="#f6c64f" stroke="#a97212" strokeWidth="2.6" strokeLinejoin="round" /><circle cx="25" cy="19" r="3" fill="#f58fa0" stroke="#a97212" strokeWidth="1.6" /></g>;
    case "shades": return <g stroke={INK} strokeWidth="2"><rect x={50 - h * 0.92} y={f.eyes - 7} width={h * 0.82} height="13" rx="5" fill="#1b2140" /><rect x={50 + h * 0.1} y={f.eyes - 7} width={h * 0.82} height="13" rx="5" fill="#1b2140" /><path d={`M${50 - h * 0.1} ${f.eyes - 3}h${h * 0.2}`} /><path d={`M${50 - h * 0.78} ${f.eyes - 3}l${h * 0.3} 0`} stroke="#fff" strokeOpacity="0.6" strokeLinecap="round" /></g>;
    case "star": { const st = (cx: number) => { const r = h * 0.44; return Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.46 : r; return `${(cx + Math.cos(a) * k).toFixed(1)},${(f.eyes + Math.sin(a) * k).toFixed(1)}`; }).join(" "); };
      return <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round"><polygon points={st(50 - h * 0.5)} fill="#ffc53d" /><polygon points={st(50 + h * 0.5)} fill="#ffc53d" /><path d={`M${50 - h * 0.16} ${f.eyes}h${h * 0.32}`} /></g>; }
    case "bow": return <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round"><path d={`M50 ${f.chin + 4}l-11 -6v12z M50 ${f.chin + 4}l11 -6v12z`} fill="#ff5d8f" /><circle cx="50" cy={f.chin + 4} r="3.2" fill="#ffc53d" /></g>;
    case "scarf": return <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round"><path d={`M${50 - h * 0.8} ${f.chin - 1}q${h * 0.8} 8 ${h * 1.6} 0v7q-${h * 0.8} 8 -${h * 1.6} 0z`} fill="#49c796" /><path d={`M${50 + h * 0.2} ${f.chin + 8}l3 13h8l-3 -14z`} fill="#2f9f73" /></g>;
    default: return null;
  }
}

/** A child's buddy with whatever it is wearing. */
export function Buddy({ id, look = [], size = 64, bob = false, className = "", label }: { id: string; look?: string[]; size?: number; bob?: boolean; className?: string; label?: string }) {
  const base = LOOKS[id]?.art === gunky ? "gunky" : LOOKS[id]?.art === sneezel ? "sneezel" : LOOKS[id]?.art === prickle ? "prickle" : LOOKS[id]?.art === smudge ? "smudge" : "bubbles";
  return (
    <span className={`buddy-wear ${bob ? "bob" : ""} ${className}`} style={{ width: size, height: size }} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <Creature id={id} size={size} />
      {look.length > 0 && <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">{look.map((i) => <Wear key={i} item={i} on={base} />)}</svg>}
    </span>
  );
}
