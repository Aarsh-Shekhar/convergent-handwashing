// The board's Routines page: when washes are expected, with a switch for each.
import { send, useApi, type ApiError, type Settings } from "../../api";
import { Icon } from "../../components/icons";
import { InlineError, Pending, Toggle } from "../../components/ui";
import { useLive } from "../../live";
import { useState } from "react";

const pretty = (t: string) => { const [h, m] = t.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };

export default function KidRoutines() {
  const { data: s, error, reload } = useApi<Settings>("/api/v1/app/settings");
  const { refresh } = useLive();
  const [failed, setFailed] = useState<ApiError | null>(null);
  if (!s) return <div className="page"><Pending error={error} retry={reload} blocks={2} /></div>;
  const set = (id: string, on: boolean) => send("PUT", "/api/v1/app/settings", { routines: s.routines.map((r) => (r.id === id ? { ...r, on } : r)) }).then(() => { refresh(); reload(); }, (e: ApiError) => { setFailed(e); reload(); });
  return (
    <div className="page fg-routines">
      <h1 className="fg-title">Routines</h1>
      <p className="muted" style={{ margin: "4px 0 16px" }}>When washes are expected. A wash near one of these times is named after it.</p>
      {failed && <InlineError error={failed} />}
      <section className="card rows">
        {s.routines.map((r) => (
          <div className="row" key={r.id}>
            <span className="clock" aria-hidden="true"><Icon name="clock" size={20} /></span>
            <span className="grow"><span className="name">{r.name}</span><span className="sub">{r.time ? pretty(r.time) : "Any time of day"}</span></span>
            <Toggle on={r.on} label={`${r.name} routine`} onChange={(on) => set(r.id, on)} />
          </div>
        ))}
      </section>
    </div>
  );
}
