// Dress up (the design team's page, in our world): pick a buddy and what it wears.
// A locker: every item opens from real washing (stars earned, germs caught, days in a row). Nothing is bought.
import { useBoard } from "../../mode";
import { useEffect, useState } from "react";
import { send, useApi, type ApiError, type Home, type Wardrobe, type WearItem } from "../../api";
import { BayScene } from "../../art/scenes";
import { ALL_BUDDIES, Buddy, Creature, Wear } from "../../components/Creature";
import { Icon } from "../../components/icons";
import { Bar, Button, InlineError, Pending } from "../../components/ui";
import { useLive } from "../../live";

const how = (i: WearItem) => i.goal === "stars" ? `Earn ${i.target} stars` : i.goal === "germs" ? `Catch ${i.target} germs` : i.goal === "streak" ? `${i.target} days in a row` : "";
const RARITY = { common: "Common", rare: "Rare", epic: "Epic", legendary: "Legendary" } as const;

export default function KidBuddy({ onClose }: { onClose?: () => void } = {}) {
  const { data: w, error, reload } = useApi<Wardrobe>("/api/v1/app/wardrobe");
  const { refresh } = useLive();
  const [wearing, setWearing] = useState<string[]>([]);
  const [buddy, setBuddy] = useState("scrubby");
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState<ApiError | null>(null);
  useEffect(() => { if (w) { setWearing(w.wearing); setBuddy(w.buddy); } }, [w]);
  const board = useBoard();
  const { data: home } = useApi<Home>("/api/v1/app/home");
  const kid = home?.child;
  if (!w) return <div className="page"><Pending error={error} retry={reload} /></div>;
  const toggle = (i: WearItem) => { setSaved(false); setWearing((now) => now.includes(i.id) ? now.filter((x) => x !== i.id) : [...now.filter((x) => w.items.find((y) => y.id === x)?.slot !== i.slot), i.id]); };
  const open = w.items.filter((i) => i.unlocked).length;
  const dirty = buddy !== w.buddy || wearing.slice().sort().join() !== w.wearing.slice().sort().join();
  const save = () => send("PUT", "/api/v1/app/wardrobe", { wearing, buddy }).then(() => { setFailed(null); setSaved(true); refresh(); }, setFailed);
  return (
    <div className="page">
      <div className="fg-ready"><b>{onClose ? `${kid?.name ?? "Your"}'s Scrubby` : `Ready for today's wash${kid ? `, ${kid.name}` : ""}?`}</b>{home && <span className="coin num" aria-label={`${home.points} points`}><Icon name="coin" size={18} />{home.points.toLocaleString()}</span>}{onClose && <button type="button" className="icon-btn peek-x" aria-label="Close dress up" onClick={onClose}><Icon name="close" size={22} /></button>}</div>
      <header className={board ? "dress-stage garden" : "dress-stage"}>
        {board ? <Garden /> : <BayScene />}
        <Buddy key={board ? `${buddy}-${wearing.join()}` : "b"} id={buddy} look={wearing} size={190} bob label={`Your buddy wearing ${wearing.length ? wearing.map((x) => w.items.find((i) => i.id === x)?.name.toLowerCase()).join(", ") : "nothing yet"}`} />
      </header>
      <div className={board ? "stack fg-sheet clean" : "stack fg-sheet"}>
        {failed && <InlineError error={failed} />}
        <div className="sec" style={{ marginTop: 0 }}><h2 className="fg-title">Dress up</h2><span className="muted">{open} of {w.items.length} unlocked</span></div>
        <section className="card">
          <div className="sec sr-only" style={{ marginTop: 0 }}><h2 className="h2" style={{ margin: 0 }}>Locker</h2></div>
          <div className="wear-grid" role="group" aria-label="Things to wear">
            {w.items.map((i) => (
              <button type="button" key={i.id} className={`wear ${i.rarity} ${wearing.includes(i.id) ? "on" : ""} ${i.unlocked ? "" : "locked"}`} aria-pressed={wearing.includes(i.id)} disabled={!i.unlocked}
                aria-label={i.unlocked ? `${i.name}, ${RARITY[i.rarity]}${wearing.includes(i.id) ? ", wearing" : ""}` : `${i.name}, ${RARITY[i.rarity]}, locked. ${how(i)}. You have ${i.have} of ${i.target}.`} onClick={() => toggle(i)}>
                {board ? <>
                  <span className="art"><svg viewBox="22 4 56 56" width="56" height="56" aria-hidden="true"><g transform={i.slot === "neck" ? "translate(0 -42)" : i.slot === "eyes" ? "translate(0 -12)" : "translate(0 18)"}><Wear item={i.id} on="bubbles" /></g></svg></span>
                  {i.unlocked ? <b>{wearing.includes(i.id) && <Icon name="check" size={14} />}{i.name}</b> : <b className="need num"><Icon name="lock" size={14} />{i.target}</b>}
                </> : <>
                <span className="rarity">{RARITY[i.rarity]}</span>
                <span className="art">
                  <svg viewBox="22 4 56 56" width="56" height="56" aria-hidden="true"><g transform={i.slot === "neck" ? "translate(0 -42)" : i.slot === "eyes" ? "translate(0 -12)" : "translate(0 18)"}><Wear item={i.id} on="bubbles" /></g></svg>
                  {!i.unlocked && <span className="lock"><Icon name="lock" size={16} /></span>}
                </span>
                <b>{i.name}</b>
                {i.unlocked ? <small>{wearing.includes(i.id) ? "Wearing" : "Tap to wear"}</small> : <><small>{how(i)}</small><Bar value={i.have / i.target} label={`${i.name} progress`} /><small className="num">{i.have} / {i.target}</small></>}
                </>}
              </button>
            ))}
          </div>
          <Bar value={open / w.items.length} label="Items unlocked" />
        </section>
        <section>
          <h2 className="h2 fg-sub">{board ? "Germ skin for next wash" : "Pick your buddy"}</h2>
          <div className="buddy-row" role="radiogroup" aria-label="Buddy">
            {ALL_BUDDIES.map(([id, name]) => (
              <button type="button" key={id} role="radio" aria-checked={buddy === id} className="buddy-pick" onClick={() => { setSaved(false); setBuddy(id); }}><Creature id={id} size={54} /><span>{name}</span></button>
            ))}
          </div>
        </section>
        <Button wide tone="gold" disabled={!dirty} onClick={save}>{saved && !dirty ? "Look saved" : "Save my look"}</Button>
        <p className="muted center">{board && "The number on a locked item is the stars, germs or days it needs. "}Items unlock from stars you earn, germs you catch and days in a row. They cost nothing.</p>
      </div>
    </div>
  );
}

/** The dress-up backdrop from the design board: a garden with a yellow swing frame and flowers. */
function Garden() {
  const flower = (x: number, y: number, c: string, r = 9) => <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>{[0, 72, 144, 216, 288].map((a) => <circle key={a} r={r} cx={Math.cos((a * Math.PI) / 180) * r} cy={Math.sin((a * Math.PI) / 180) * r} fill={c} />)}<circle r={r * 0.55} fill="#ffe27a" /></g>;
  return (
    <svg viewBox="0 0 390 290" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="390" height="290" fill="#9fd8ee" />
      <path d="M0 96c60-22 120-22 190-6s140 14 200-8v208H0z" fill="#6aa84f" />
      <path d="M0 150c80-26 180-22 250-6 60 14 100 10 140-4v150H0z" fill="#86bf5c" />
      <ellipse cx="195" cy="262" rx="150" ry="34" fill="#a7d36c" />
      <g stroke="#f2b93b" strokeWidth="20" strokeLinecap="round" fill="none"><path d="M72 250 122 86M318 250 268 86M110 92h170" /><path d="M150 96v60M240 96v60" strokeWidth="8" stroke="#f7d774" /></g>
      <g fill="#4f8f3c"><circle cx="18" cy="236" r="52" /><circle cx="70" cy="268" r="40" /><circle cx="372" cy="232" r="54" /><circle cx="322" cy="270" r="40" /><circle cx="30" cy="70" r="46" /><circle cx="366" cy="64" r="44" /></g>
      <g fill="#63a548"><circle cx="40" cy="262" r="34" /><circle cx="350" cy="262" r="36" /></g>
      {flower(104, 84, "#f5a9c8", 12)}{flower(286, 84, "#f5a9c8", 12)}{flower(30, 108, "#fff", 9)}{flower(352, 206, "#f5a9c8", 9)}{flower(60, 222, "#fff", 8)}{flower(332, 250, "#f5a9c8", 8)}
    </svg>
  );
}
