// Navigation for both views, the Kid / Grown-up switch and the Phone / Desktop switch.
import { useApi, type Child } from "../api";
import bubbles from "../assets/scrubby.png";
import { useLive } from "../live";
import { useBoard, useMode, type View } from "../mode";
import { useParentGate } from "../parent";
import { go, Link } from "../router";
import { send } from "../api";
import { type Home } from "../api";
import { Buddy } from "./Creature";
import { Icon, type IconName } from "./icons";
import { StationStatus } from "./ui";

type Item = readonly [path: string, icon: IconName, label: string];
export const KID_NAV: readonly Item[] = [["/kid", "home", "Home"], ["/kid/live", "live", "Live"], ["/kid/map", "map", "Map"], ["/kid/germs", "germ", "Germs"], ["/kid/rewards", "gift", "Rewards"]];
/** The phone tab bar follows the design team's board. Live, Map and Rewards are one tap from Home. */
export const KID_TABS: readonly Item[] = [["/kid", "home", "Home"], ["/kid/progress", "chart", "Progress"], ["/kid/buddy", "kid", "Profile"], ["/kid/germs", "germ", "Germ-dex"], ["/settings", "gear", "Settings"]];
/** On a phone the app is the grown-up app from the design board: four tabs, and the child's dress-up behind the peeking germ. */
export const BOARD_TABS: readonly Item[] = [["/kid", "home", "Home"], ["/kid/calendar", "calendar", "Calendar"], ["/kid/last", "clock", "Last wash"], ["/kid/progress", "chart", "Progress"], ["/kid/limit", "shield", "Limit"]];
export const PARENT_NAV: readonly Item[] = [["/", "home", "Overview"], ["/washes", "list", "Washes"], ["/insights", "chart", "Insights"], ["/rewards", "gift", "Rewards"], ["/station", "station", "Station"]];

/** Reached from the side bar on desktop and from the top strip on a phone. */
export const PARENT_MORE: readonly Item[] = [["/extensions", "grid", "Extensions"], ["/settings", "gear", "Settings"]];

/** The nav item a path belongs to (a wash's page sits under Washes, a kid's wash result under Home). */
export function currentItem(path: string, view: View): string {
  if (view === "kid") return path.startsWith("/kid/limit") ? "/kid/limit" : path.startsWith("/kid/calendar") ? "/kid/calendar" : path.startsWith("/kid/last") ? "/kid/last" : path.startsWith("/kid/learn") ? "/kid/germs" : [...KID_NAV, ...KID_TABS].map(([p]) => p).filter((p) => p !== "/kid").find((p) => path.startsWith(p)) ?? "/kid";
  if (path.startsWith("/washes")) return "/washes";
  return [...PARENT_NAV, ...PARENT_MORE].some(([p]) => p === path) ? path : "/";
}

/** The kid view carries the mascot. The grown-up view and the preview bar carry a plain wordmark. */
export function Brand({ plain }: { plain?: boolean }) {
  const { view } = useMode();
  if (plain && view === "parent") return <span className="brand plain"><img src={bubbles} alt="" width={30} height={23} />Scrubby</span>;
  return <span className="brand"><img src={bubbles} alt="" width={30} height={23} />Scrubby</span>;
}

/** Kid or grown-up. Going to the grown-up side asks for the parent PIN when one is set. */
/** One pill that goes to the other side of the app (the design board's "Kid Mode" pill). Going to the grown-up side asks for the PIN if one is set. */
export function ViewPill() {
  const { view } = useMode();
  const gate = useParentGate();
  const to = view === "kid" ? "Grown-up" : "Kid Mode";
  return <button type="button" className="btn small fg-mode" onClick={async () => { if (view === "kid" && !(await gate.ask())) return; go(view === "kid" ? "/" : "/kid"); }}>{to}</button>;
}

export function ViewSwitch() {
  const { view } = useMode();
  const gate = useParentGate();
  const pick = async (v: View) => {
    if (v === view) return;
    if (v === "parent" && !(await gate.ask())) return;
    go(v === "kid" ? "/kid" : "/");
  };
  return (
    <div className="switch" role="group" aria-label="Who is using the app">
      <button type="button" aria-pressed={view === "kid"} onClick={() => pick("kid")}>Kid</button>
      <button type="button" aria-pressed={view === "parent"} onClick={() => pick("parent")}>Grown-up</button>
    </div>
  );
}

/** Phone or desktop layout. Only offered on a screen wide enough for both. */
export function DeviceSwitch() {
  const { device, setDevice, canPickDevice } = useMode();
  if (!canPickDevice) return null;
  return (
    <div className="switch" role="group" aria-label="Layout">
      <button type="button" aria-pressed={device === "phone"} onClick={() => setDevice("phone")}><Icon name="phone" size={16} />Phone</button>
      <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")}><Icon name="desktop" size={16} />Desktop</button>
    </div>
  );
}

/** Whose washes the app shows. The station cannot tell children apart, so a grown-up says who is washing. */
export function KidPicker() {
  const { data: kids } = useApi<Child[]>("/api/v1/app/children");
  const { refresh } = useLive();
  if (!kids || kids.length === 0) return null;
  const active = kids.find((k) => k.active);
  return (
    <label className="kid-picker">
      <span className="sr-only">Child</span>
      <select value={active?.id ?? ""} onChange={(e) => send("POST", `/api/v1/app/children/${e.target.value}/activate`).then(refresh, refresh)}>
        {kids.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
      </select>
    </label>
  );
}

export function BottomTabs({ path }: { path: string }) {
  const { view } = useMode();
  const board = useBoard();
  const current = currentItem(path, view);
  return (
    <nav className="tabs" aria-label="Main">
      {(view === "kid" ? (board ? BOARD_TABS : KID_TABS) : PARENT_NAV).map(([to, icon, label]) => (
        <Link key={to} to={to} aria-current={current === to ? "page" : undefined}><Icon name={icon} size={22} />{label}</Link>
      ))}
    </nav>
  );
}

export function SideBar({ path }: { path: string }) {
  const { view } = useMode();
  const current = currentItem(path, view);
  const items: readonly Item[] = view === "kid" ? [...KID_NAV, ["/kid/progress", "chart", "Progress"], ["/kid/buddy", "kid", "Dress up"], ["/kid/learn", "hand", "Learn to scrub"]] : [...PARENT_NAV, ...PARENT_MORE];
  return (
    <aside className="side">
      <Brand />
      <ViewSwitch />
      <div className="label">{view === "kid" ? "Play" : "Workspace"}</div>
      <nav className="sidenav" aria-label="Main">
        {items.map(([to, icon, label]) => (
          <Link key={to} to={to} aria-current={current === to ? "page" : undefined}><Icon name={icon} size={19} />{label}</Link>
        ))}
      </nav>
      <div className="spacer" />
      <div className="label">Preview as</div>
      <DeviceSwitch />
    </aside>
  );
}


/** Grown-up view on a wide screen: one bar across the top. */
export function TopBar({ path }: { path: string }) {
  const current = currentItem(path, "parent");
  return (
    <header className="topbar">
      <Brand />
      <nav className="topnav" aria-label="Main">
        {PARENT_NAV.map(([to, icon, label]) => (
          <Link key={to} to={to} aria-current={current === to ? "page" : undefined}><Icon name={icon} size={17} />{label}</Link>
        ))}
      </nav>
      <Link to="/settings" className="icon-btn" aria-label="Settings" aria-current={current === "/settings" ? "page" : undefined}><Icon name="gear" size={20} /></Link>
      <ViewSwitch />
      <DeviceSwitch />
    </header>
  );
}

/** The band under the bar: the family, a tab for each child, and Bubbles with today's count. Picking a tab picks whose washes every page shows. */
export function FamilyBand() {
  const { data: kids } = useApi<Child[]>("/api/v1/app/children");
  const { data: home } = useApi<Home>("/api/v1/app/home");
  const { refresh } = useLive();
  const active = kids?.find((k) => k.active);
  return (
    <section className="band" aria-label="Family">
      <div className="band-in">
        <div>
          <p className="who">{home?.parent_name ? `${home.parent_name}'s family` : "Your family"}<small>Pick a child to see their washes</small></p>
          <div className="kidtabs" role="group" aria-label="Child">
            {(kids ?? []).map((k) => (
              <button type="button" key={k.id} className="kidtab" aria-pressed={k.active} onClick={() => { if (!k.active) send("POST", `/api/v1/app/children/${k.id}/activate`).then(refresh, refresh); }}>
                <span className="ava"><Buddy id={k.buddy} look={k.look} size={44} /></span>{k.name}
              </button>
            ))}
            <button type="button" className="kidtab add" onClick={() => go("/settings")}><span className="ava"><Icon name="plus" size={22} /></span>Add child</button>
          </div>
        </div>
        <div className="side-note">
          {home && active && (
            <p className="bubble"><b>{active.name}: {home.today} of {home.goal} washes today</b>{home.streak > 0 ? `${home.streak}-day streak. ` : ""}<StationStatus /></p>
          )}
          <Buddy id={active?.buddy ?? "bubbles"} look={active?.look} size={104} className="mascot" bob />
        </div>
      </div>
    </section>
  );
}
