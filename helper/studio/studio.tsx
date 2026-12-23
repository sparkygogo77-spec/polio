/**
 * POLIO STUDIO, PHASE 1 (J, 23 Dec 2026: "build both"): the models and the lost ideas in a window of their own, with no
 * Next.js. The 3D view is made once and sits outside the tabs; nothing here ever reloads by itself.
 */
import * as React from "react";
import { createRoot } from "react-dom/client";
import { UpdateButton } from "../desktop/update";
import { load, readHealth, readModel, readModels, save, type Model } from "./data";
import { IdeasTab } from "./IdeasTab";
import { ModelsTab } from "./ModelsTab";
import { StudioStage, type Shown, type View } from "./stage";
import "./studio.css";

type Pick = Pick0 | null;
interface Pick0 { key: string; project: string; path: string; name: string }
const WIDE = [260, 620] as const, SEEN_MS = 5000;

function Studio() {
  const [tab, setTab] = React.useState<"models" | "ideas">(() => load("tab", "models"));
  const [wide, setWide] = React.useState<number>(() => load("wide", 350));
  const [lost, setLost] = React.useState<number | null>(null);
  React.useEffect(() => save("tab", tab), [tab]);
  React.useEffect(() => save("wide", wide), [wide]);

  /* Helper: two misses in a row before it is called off, so one slow answer raises nothing. */
  const [helper, setHelper] = React.useState<"asking" | "up" | "off">("asking");
  React.useEffect(() => {
    let gone = false, misses = 0, timer = 0;
    const ask = async () => {
      const up = document.visibilityState === "hidden" ? null : await readHealth().catch(() => false);
      if (gone) return;
      if (up) { misses = 0; setHelper("up"); } else if (up === false && ++misses >= 2) setHelper("off");
      timer = window.setTimeout(ask, up === false && misses < 2 ? 1000 : SEEN_MS);
    };
    void ask();
    return () => { gone = true; clearTimeout(timer); };
  }, []);

  /* The list from last time shows at once; the new one takes its place when it comes. */
  const [models, setModels] = React.useState<Model[] | null>(() => load<Model[] | null>("models.list", null));
  const [busy, setBusy] = React.useState(false), [trouble, setTrouble] = React.useState("");
  const reading = React.useRef(false);
  const refresh = React.useCallback(async () => {
    if (reading.current) return;
    reading.current = true; setBusy(true);
    try { const { list } = await readModels(); setModels(list); save("models.list", list); setTrouble(""); }
    catch (e) { setTrouble((e as Error).message); }
    finally { reading.current = false; setBusy(false); }
  }, []);
  React.useEffect(() => {
    void refresh();
    const again = () => void refresh();
    window.addEventListener("focus", again);
    return () => window.removeEventListener("focus", again);
  }, [refresh]);

  const host = React.useRef<HTMLDivElement>(null), stage = React.useRef<StudioStage | null>(null);
  const [picked, setPicked] = React.useState<Pick>(null);
  const [shown, setShown] = React.useState<{ of: Pick0; is: Shown } | null>(null);
  const [opening, setOpening] = React.useState<number | null>(null);
  const [failed, setFailed] = React.useState("");
  const [clip, setClip] = React.useState(-1), [playing, setPlaying] = React.useState(true), [grid, setGrid] = React.useState<boolean>(() => load("grid", true));
  const turn = React.useRef(0), current = React.useRef("");

  const pick = React.useCallback(async (m: Pick0, view?: View | null) => {
    const mine = ++turn.current, still = () => mine === turn.current;
    setPicked(m); setFailed(""); setOpening(0);
    try {
      const bytes = await readModel(m, (p) => { if (still()) setOpening(p); }, still);
      if (!bytes || !still() || !stage.current) return;
      const from = view ?? (current.current === m.key ? stage.current.view() : null);
      const is = await stage.current.show(bytes, from);
      if (!is || !still()) return;
      current.current = m.key;
      setShown({ of: m, is }); setClip(is.clips.findIndex((c) => /idle/i.test(c)));
      save("last", { ...m, view: stage.current.view() });
    } catch (e) { if (still()) { setFailed((e as Error).message); } }
    finally { if (still()) setOpening(null); }
  }, []);
  const onPick = React.useCallback((m: Model) => void pick({ key: m.key, project: m.project, path: m.path, name: m.card?.title || m.name }), [pick]);

  React.useEffect(() => {
    let s: StudioStage;
    try { s = new StudioStage(host.current!); } catch { setFailed("This PC could not start the 3D view"); return; }
    stage.current = s;
    (window as unknown as { studioStage?: StudioStage }).studioStage = s; // for tests/c122-studio-desktop.mjs
    s.setGrid(load("grid", true));
    const last = load<(Pick0 & { view?: View }) | null>("last", null);
    s.onView = (view) => { const l = load<Pick0 | null>("last", null); if (l && l.key === current.current) save("last", { ...l, view }); };
    if (last?.key) void pick(last, last.view);
    return () => { turn.current++; stage.current = null; s.dispose(); };
  }, [pick]);

  const drag = React.useRef<{ x: number; w: number } | null>(null);
  const fitWide = (w: number) => setWide(Math.round(Math.max(WIDE[0], Math.min(WIDE[1], window.innerWidth - 260, w))));
  /* C122 Fable Low: the list kept its width when the window got narrower, and squeezed the 3D view to a sliver. */
  React.useEffect(() => {
    const fit = () => setWide((w) => Math.round(Math.max(WIDE[0], Math.min(WIDE[1], window.innerWidth - 260, w))));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return <>
    <aside style={{ width: wide }}>
      <nav role="tablist" aria-label="Studio">
        <button type="button" role="tab" aria-selected={tab === "models"} onClick={() => setTab("models")}>Models</button>
        <button type="button" role="tab" aria-selected={tab === "ideas"} onClick={() => setTab("ideas")}>Lost ideas{lost ? <b className="count">{lost}</b> : null}</button>
      </nav>
      <ModelsTab shown={tab === "models"} all={models} trouble={trouble} busy={busy} picked={picked?.key ?? ""} onPick={onPick} onRefresh={() => void refresh()} />
      <IdeasTab shown={tab === "ideas"} onLost={setLost} />
    </aside>
    <div className="edge" role="separator" aria-orientation="vertical" aria-label="Width of the list" aria-valuenow={wide} aria-valuemin={WIDE[0]} aria-valuemax={WIDE[1]} tabIndex={0}
      onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, w: wide }; e.preventDefault(); }}
      onPointerMove={(e) => { if (drag.current) fitWide(drag.current.w + e.clientX - drag.current.x); }}
      onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
      onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); fitWide(wide + (e.key === "ArrowLeft" ? -20 : 20)); } }} />
    <section className="view" aria-label="3D view">
      <div ref={host} className="canvas" />
      <header className="bar">
        <div><b>{shown?.of.name ?? "Pick a model"}</b>{shown ? <span className="dim"> {shown.is.faces.toLocaleString()} faces · {shown.is.size.map((n) => n.toFixed(2)).join(" × ")} m</span> : null}</div>
        {shown ? <div className="row">
          {shown.is.clips.length ? <><select aria-label="Animation" value={clip} onChange={(e) => { const i = Number(e.target.value); setClip(i); stage.current?.play(i); }}>
            <option value={-1}>Standing still</option>{shown.is.clips.map((c, i) => <option key={i} value={i}>{c}</option>)}</select>
          <button type="button" disabled={clip < 0} onClick={() => { stage.current?.setPlaying(!playing); setPlaying(!playing); }}>{playing ? "Pause" : "Play"}</button></> : null}
          <button type="button" onClick={() => stage.current?.fit()}>Fit</button>
          <button type="button" aria-pressed={grid} onClick={() => { stage.current?.setGrid(!grid); save("grid", !grid); setGrid(!grid); }}>Floor</button>
        </div> : null}
      </header>
      {opening !== null ? <p role="status" className="note">Opening {picked?.name}… {Math.round(opening * 100)}%</p> : failed ? <p role="alert" className="note bad">{failed}</p> : null}
      <div className="over">
        {helper === "off" ? <p role="status" className="away" data-studio-away=""><i aria-hidden />Reconnecting to Helper… Your models and notes still open from this PC.</p> : null}
        <UpdateButton />
      </div>
    </section>
  </>;
}

createRoot(document.getElementById("studio")!).render(<Studio />);
