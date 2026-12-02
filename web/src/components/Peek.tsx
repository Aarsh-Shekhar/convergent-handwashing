// A germ peeks in from the edge of the grown-up app. Tapping it opens the child's dress-up as a sheet over the screen.
import { useEffect, useState } from "react";
import KidBuddy from "../pages/kid/KidBuddy";
import { Creature } from "./Creature";

export function Peek() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.body.style.overflow = "hidden"; window.addEventListener("keydown", esc);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <>
      {!open && <button type="button" className="peek" aria-label="Open dress up" onClick={() => setOpen(true)}><Creature id="prickle" size={78} /><i aria-hidden="true">Dress up!</i></button>}
      {open && (
        <div className="peek-back" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="peek-sheet" role="dialog" aria-modal="true" aria-label="Dress up"><KidBuddy onClose={() => setOpen(false)} /></div>
        </div>
      )}
    </>
  );
}
