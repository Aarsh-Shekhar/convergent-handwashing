// Dress up (the design team's page, in our world): pick a buddy and what it wears.
// A locker: every item opens from real washing (stars earned, germs caught, days in a row). Nothing is bought.
import { Link } from "../../router";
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

export default function KidBuddy() {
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
      <div className="fg-ready"><b>Ready for today's wash{kid ? `, ${kid.name}` : ""}?</b>{board ? <Link to="/kid" className="btn small fg-mode">Grown-up</Link> : home && <span className="coin num" aria-label={`${home.points} points`}><Icon name="coin" size={18} />{home.points.toLocaleString()}</span>}</div>
      <header className="dress-stage">
        <BayScene />
        <Buddy id={buddy} look={wearing} size={190} bob label={`Your buddy wearing ${wearing.length ? wearing.map((x) => w.items.find((i) => i.id === x)?.name.toLowerCase()).join(", ") : "nothing yet"}`} />
      </header>
      <div className="stack fg-sheet">
        {failed && <InlineError error={failed} />}
        <div className="sec" style={{ marginTop: 0 }}><h2 className="fg-title">Dress up</h2><span className="muted">{open} of {w.items.length} unlocked</span></div>
        <section className="card">
          <div className="sec sr-only" style={{ marginTop: 0 }}><h2 className="h2" style={{ margin: 0 }}>Locker</h2></div>
          <div className="wear-grid" role="group" aria-label="Things to wear">
            {w.items.map((i) => (
              <button type="button" key={i.id} className={`wear ${i.rarity} ${wearing.includes(i.id) ? "on" : ""} ${i.unlocked ? "" : "locked"}`} aria-pressed={wearing.includes(i.id)} disabled={!i.unlocked}
                aria-label={i.unlocked ? `${i.name}, ${RARITY[i.rarity]}${wearing.includes(i.id) ? ", wearing" : ""}` : `${i.name}, ${RARITY[i.rarity]}, locked. ${how(i)}. You have ${i.have} of ${i.target}.`} onClick={() => toggle(i)}>
                <span className="rarity">{RARITY[i.rarity]}</span>
                <span className="art">
                  <svg viewBox="22 4 56 56" width="56" height="56" aria-hidden="true"><g transform={i.slot === "neck" ? "translate(0 -42)" : i.slot === "eyes" ? "translate(0 -12)" : "translate(0 18)"}><Wear item={i.id} on="bubbles" /></g></svg>
                  {!i.unlocked && <span className="lock"><Icon name="lock" size={16} /></span>}
                </span>
                <b>{i.name}</b>
                {i.unlocked ? <small>{wearing.includes(i.id) ? "Wearing" : "Tap to wear"}</small> : <><small>{how(i)}</small><Bar value={i.have / i.target} label={`${i.name} progress`} /><small className="num">{i.have} / {i.target}</small></>}
              </button>
            ))}
          </div>
          <Bar value={open / w.items.length} label="Items unlocked" />
        </section>
        <section>
          <h2 className="h2 fg-sub">Pick your buddy</h2>
          <div className="buddy-row" role="radiogroup" aria-label="Buddy">
            {ALL_BUDDIES.map(([id, name]) => (
              <button type="button" key={id} role="radio" aria-checked={buddy === id} className="buddy-pick" onClick={() => { setSaved(false); setBuddy(id); }}><Creature id={id} size={54} /><span>{name}</span></button>
            ))}
          </div>
        </section>
        <Button wide tone="gold" disabled={!dirty} onClick={save}>{saved && !dirty ? "Look saved" : "Save my look"}</Button>
        <p className="muted center">Items unlock from stars you earn, germs you catch and days in a row. They cost nothing.</p>
      </div>
    </div>
  );
}
