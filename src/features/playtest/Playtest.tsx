"use client";
/**
 * 🎮 PLAYTEST round 2: the sandbox editor (J, 28 Nov 2026: "I dont want it taking up the whole screen I want it to fit
 * in the model workspace when i start it and stay there under the same console … no need to show me the controls on the
 * bottom there make it a in game settings menu … make each new addition another slim line above the console with
 * sliders for each aspect of the new mod addition, with an icon for each addition").
 *
 * It fills the model workspace (the board's pane above the console) over the Builder's own background. Esc gives the
 * mouse back and shows the settings menu (controls, crouch rules, scenes, close). At the bottom, just above the
 * console, one slim line per move: its icon (press to fold the line), its name, a slider for each value; the values
 * are live and kept between visits.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { Hammer, ArrowDownToLine, ChevronsUp, Footprints, Gauge, Moon, Plane, PlaneTakeoff, RotateCcw, RotateCw, Spline, X, Zap } from "lucide-react";
import { DEFAULTS, FROM_GAME, MOVES, SCENES, TUNE, type MoveId, type SceneName, type TuneKey } from "./physics";
import type { PlayStage } from "./PlayStage";
import { modelUrl, useModelFolders } from "@/features/agents/coordpanel/files/data";
import { nextUntested, takesOf, testedTakes, tickTake, type Take } from "./takes";
import { WORLD_LOOKS, keptLook, type WorldLookId } from "./world";
import { FOV_MAX, FOV_MIN, keptFov } from "./fov";
import { FeelSwitch } from "./feel/FeelSwitch";
/* 🕷 SPIDERBOX: the creature sandbox opens from the menu, in the same box. */
const CreatureBox = React.lazy(() => import("@/features/creatures/CreatureBox").then((m) => ({ default: m.CreatureBox })));
/** 🔦 FPLAB4: the held-item view's panel (item, grip, clips, takes), loaded when that view is on. */
const LabPanel = React.lazy(() => import("@/features/fplab/FpLab").then((m) => ({ default: m.LabPanel })));
import { EFFECTS, MY_GAME, PROFILES, SHADE, SHADE_DEFAULTS, applyProfile, keepShade, loadShade, type EffectId, type ShadeKey } from "./shaders";

type Numbers = ReturnType<PlayStage["readout"]>;
const chip: React.CSSProperties = { height: 22, padding: "0 7px", borderRadius: 5, fontSize: 11, fontWeight: 600, color: "#fff", border: "1px solid rgba(255,255,255,.2)", whiteSpace: "nowrap" };
const ON = "rgba(63,182,255,.38)";
const PANEL = "rgba(10,6,20,.82)";
const EDGE = "1px solid rgba(255,255,255,.22)";
const ICON: Record<MoveId, { icon: typeof Zap; tint: string }> = {
  move: { icon: Footprints, tint: "#9db4ff" }, swing: { icon: Spline, tint: "#5dffa8" }, zip: { icon: Zap, tint: "#ffe45d" }, flip: { icon: RotateCw, tint: "#ff9bd2" },
  superjump: { icon: ChevronsUp, tint: "#7dffd9" }, superspeed: { icon: Gauge, tint: "#ff8a5d" }, landing: { icon: ArrowDownToLine, tint: "#b6ff5d" }, takeoff: { icon: PlaneTakeoff, tint: "#5de4ff" }, flight: { icon: Plane, tint: "#6fd0ff" }, moon: { icon: Moon, tint: "#d9dcf0" },
};
const KEEP = "polio.playtest.v2";

/** The kept slider values and folded lines. */
function kept(): { tune?: Partial<Record<TuneKey, number>>; folded?: MoveId[] } {
  try { return JSON.parse(localStorage.getItem(KEEP) ?? "{}") ?? {}; } catch { return {}; }
}
function keep(folded: MoveId[]) {
  const tune: Partial<Record<TuneKey, number>> = {};
  for (const k of Object.keys(DEFAULTS) as TuneKey[]) if (TUNE[k] !== DEFAULTS[k]) tune[k] = TUNE[k];
  try { localStorage.setItem(KEEP, JSON.stringify({ tune, folded })); } catch { /* private window */ }
}

/** The model workspace's box: the focused model's stage, else the board's pane above the console, else the Models page's stage. */
function workspace(): { left: number; top: number; width: number; height: number } {
  /* 🔦 FPLAB3: the first-person lab's page keeps a place for Play beside its panel. */
  const dock = document.querySelector<HTMLElement>("[data-playtest-dock]");
  if (dock) return dock.getBoundingClientRect();
  const focus = document.querySelector<HTMLElement>("[data-model-focus-stage]");
  if (focus) return focus.getBoundingClientRect();
  const pane = document.querySelector<HTMLElement>("[data-studio-scroll]");
  if (pane) {
    const r = pane.getBoundingClientRect();
    const below = parseFloat(getComputedStyle(pane).getPropertyValue("--console-h")) || 0;
    return { left: r.left, top: r.top, width: r.width, height: Math.max(80, r.height - below) };
  }
  const stage = document.querySelector<HTMLElement>("[data-model-stage]");
  if (stage) return stage.getBoundingClientRect();
  return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
}

export function Playtest({ onClose, first = "tower", take, lab = false }: {
  onClose: () => void; first?: SceneName; /** 🎥 TAKEVIEW part 2: a take to take over at `at` seconds. */ take?: { url: string; name: string; at: number } | null;
  /** 🔦 FPLAB4: open in the held-item view (the lab's panel at the right; straight into the game, menu on Esc). */
  lab?: boolean;
}) {
  const host = React.useRef<HTMLDivElement>(null);
  const stage = React.useRef<PlayStage | null>(null);
  const [name, setName] = React.useState<SceneName>(first);
  const [n, setN] = React.useState<Numbers | null>(null);
  const [locked, setLocked] = React.useState(false);
  /* 🎮 PLAYTAKE: opened on a take, the menu waits until J asks for it (Esc); until then a press anywhere takes the mouse. */
  const [menuOn, setMenuOn] = React.useState(!take && !lab);
  /* 🔦 FPLAB4 (J: "IT SHOUDL BE ADDED AS VIEW IN THE CURRENT SANDBOX MODELER"): the held-item view, on or off. */
  const [labOn, setLabOn] = React.useState(lab);
  const [playStage, setPlayStage] = React.useState<PlayStage | null>(null);
  const [look, setLook] = React.useState<WorldLookId>(() => (typeof window === "undefined" ? "soft" : keptLook()));
  const [fov, setFov] = React.useState(() => keptFov());
  const wasLocked = React.useRef(false);
  React.useEffect(() => { if (wasLocked.current && !locked) setMenuOn(true); wasLocked.current = locked; }, [locked]);
  /* 💬 QHUB7: "Esc for the menu" while the game does not hold the mouse too (the browser keeps that Esc for itself
     only while it does); What's new presses Esc this way on its way to 🕷 Creatures. */
  /* The game takes that Esc first (capture), so the model view under it does not close on it as well. */
  const menuRef = React.useRef(menuOn);
  menuRef.current = menuOn;
  React.useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || stage.current?.locked()) return;
      e.stopImmediatePropagation();
      /* 🎞 ANIMAUDIT (J, 3 Dec: Esc frees the mouse, Esc again plays on): with the menu up, Esc is its Play button. */
      if (menuRef.current) { if (!e.repeat) stage.current?.lock(); return; }
      setMenuOn(true);
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  /* The mouse taken or let go is seen at once (not only on the tenth-of-a-second read), so Esc brings the menu straight away. */
  React.useEffect(() => {
    const seen = () => { const s = stage.current; if (s) setLocked(s.locked()); };
    document.addEventListener("pointerlockchange", seen);
    return () => document.removeEventListener("pointerlockchange", seen);
  }, []);
  const [box, setBox] = React.useState(() => workspace());
  const [folded, setFolded] = React.useState<MoveId[]>(() => kept().folded ?? []);
  const [ver, redraw] = React.useReducer((x: number) => x + 1, 0);
  /* 🛠 ARMORY: the bench's models are the Takes list (every take with a .glb). */
  const lib = useModelFolders(true);
  const benchModels = React.useMemo(() => {
    const project = lib.list?.projects?.find((p) => p.id === "lanterns") ?? lib.list?.projects?.[0];
    if (!project) return [];
    return takesOf(project.groups.flatMap((g) => g.models)).flatMap((x) => x.takes).filter((t) => t.glb).map((t) => ({ name: t.name, url: modelUrl(project.id, t.glb!), file: t.glb! }));
  }, [lib.list]);
  const benchRef = React.useRef(benchModels);
  benchRef.current = benchModels;
  const [page, setPage] = React.useState<"takes" | "controls" | "shaders">("takes");
  const [creatures, setCreatures] = React.useState(false);
  React.useEffect(() => { const s = stage.current; if (!s) return; if (creatures) { s.frozen = true; if (s.locked()) document.exitPointerLock(); } else s.frozen = false; }, [creatures]);
  /* 🎮 INSTAPLAY: the takes in the Takes list's order, for N / ] / [ while playing (the menu never comes back between takes). */
  const playList = React.useMemo(() => {
    const project = lib.list?.projects?.find((p) => p.id === "lanterns") ?? lib.list?.projects?.[0];
    if (!project) return { series: [] as ReturnType<typeof takesOf>, url: (_t: Take) => "" };
    return { series: takesOf(project.groups.flatMap((g) => g.models)), url: (t: Take) => (t.glb ? modelUrl(project.id, t.glb) : "") };
  }, [lib.list]);
  const playRef = React.useRef(playList);
  playRef.current = playList;
  const takeKey = React.useCallback((k: "untested" | "next" | "prev") => {
    const s = stage.current, { series, url } = playRef.current;
    const all = series.flatMap((x) => x.takes).filter((t) => t.glb);
    if (!s || !all.length) return;
    const at = all.findIndex((t) => t.name === s.take?.name);
    let to: Take | null;
    if (k === "untested") {
      /* Moving on from a take is testing it: it is ticked. */
      const ticked = at >= 0 ? tickTake(all[at]!.id, true) : testedTakes();
      to = nextUntested(series, ticked, at >= 0 ? all[at]!.id : null);
    } else to = all[(Math.max(0, at) + (k === "next" ? 1 : all.length - 1)) % all.length] ?? null;
    if (to) void s.loadTake(url(to), to.name).catch(() => {});
  }, []);
  React.useState(() => { loadShade(); return 0; });

  /* The kept values, once. */
  React.useState(() => { const t = kept().tune ?? {}; for (const k of Object.keys(t) as TuneKey[]) if (k in DEFAULTS && typeof t[k] === "number") TUNE[k] = t[k]!; return 0; });

  React.useEffect(() => {
    let st: PlayStage | null = null, gone = false;
    /* The model steps out of sight while you play (its box stays, so the sandbox keeps its place); the Builder's
       background shows through the clear canvas. */
    const veil = document.createElement("style");
    veil.setAttribute("data-playtest-veil", "");
    veil.textContent = "[data-model-focus-stage],[data-model-stage]{visibility:hidden!important}";
    document.head.append(veil);
    void import("./PlayStage").then(({ PlayStage }) => {
      if (gone || !host.current) return;
      st = new PlayStage(host.current, first);
      stage.current = st;
      st.onTakeKey = (k) => takeKeyRef.current(k);
      /* 🎥 TAKEVIEW part 2: Play pressed on a take: J takes its body over at the moment it was on. */
      /* 🎮 PLAYTAKE (J: "i still have this awful menu when i expected to be put in the exact scenario of the model i was
         watching"): straight into the game: the mouse is asked for now, while Play's press still counts. */
      if (take) { st.lock(); void st.loadTake(take.url, take.name, take.at).catch(() => {}); }
      (window as unknown as { __playtest?: PlayStage }).__playtest = st;
      setPlayStage(st);
    });
    const t = window.setInterval(() => {
      const s = stage.current;
      /* Only when something changed: drawing the whole menu again ten times a second was the garbage behind the drop every ~10 s. */
      if (s) {
        if (benchRef.current.length && s.bench.models !== benchRef.current && !s.bench.on) s.bench.models = benchRef.current;
        const r = s.readout();
        setN((old) => (old && JSON.stringify(old) === JSON.stringify(r) ? old : r));
        setLocked(s.locked());
      }
      const w = workspace();
      setBox((b) => (Math.abs(b.left - w.left) + Math.abs(b.top - w.top) + Math.abs(b.width - w.width) + Math.abs(b.height - w.height) < 1 ? b : w));
    }, 100);
    return () => { gone = true; veil.remove(); window.clearInterval(t); setPlayStage(null); st?.dispose(); stage.current = null; delete (window as unknown as { __playtest?: PlayStage }).__playtest; };
    // The take is read once, as Play opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first]);

  const takeKeyRef = React.useRef(takeKey);
  takeKeyRef.current = takeKey;
  const pick = (s: SceneName) => { setName(s); stage.current?.load(s); };
  const foldedRef = React.useRef(folded);
  foldedRef.current = folded;
  const set = React.useCallback((k: TuneKey, v: number) => { TUNE[k] = v; keep(foldedRef.current); redraw(); }, []);
  const fold = React.useCallback((id: MoveId) => setFolded((f) => { const next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id]; keep(next); return next; }), []);
  const f1 = (v: number | null | undefined, u = "") => (v === null || v === undefined ? "–" : `${v.toFixed(1)}${u}`);
  const state = n ? [n.flying && "flying", n.sprinting && "sprinting", n.crouching && (n.charge >= TUNE.superArmed ? "charged" : "crouching"), n.zip && "zip", n.flip !== null && "flip", n.onMoon && "moon's pull", n.superSpeed && "super speed", n.landing].filter(Boolean).join(" · ") : "";

  return createPortal(
    <div data-playtest="" role="dialog" aria-label="Sandbox: play the moves" style={{ position: "fixed", left: box.left, top: box.top, width: box.width, height: box.height, zIndex: 47, overflow: "hidden", fontFamily: "Inter, system-ui, sans-serif" }}
      onPointerDown={(e) => e.stopPropagation()}>
      <div ref={host} className="absolute inset-0" style={{ visibility: creatures ? "hidden" : undefined, right: labOn ? 300 : 0 }} />
      {labOn && playStage ? <div data-playtest-lab="" className="absolute bottom-0 right-0 top-0" style={{ zIndex: 2 }} onKeyDown={(e) => e.stopPropagation()}><React.Suspense fallback={null}><LabPanel play={playStage} /></React.Suspense></div> : null}
      {creatures ? <React.Suspense fallback={null}><CreatureBox onClose={() => setCreatures(false)} /></React.Suspense> : null}
      <div data-playtest-crosshair="" className="pointer-events-none absolute left-1/2 top-1/2" style={{ left: labOn ? "calc(50% - 150px)" : undefined, width: 16, height: 16, transform: "translate(-50%,-50%)" }}>
        <div style={{ position: "absolute", left: 0, top: 7, width: 16, height: 2, background: "#fff", boxShadow: "0 0 0 1px rgba(0,0,0,.55)" }} />
        <div style={{ position: "absolute", left: 7, top: 0, width: 2, height: 16, background: "#fff", boxShadow: "0 0 0 1px rgba(0,0,0,.55)" }} />
      </div>
      {/* The live numbers, small, top right. */}
      <div data-playtest-numbers="" data-state={state} className="pointer-events-none absolute right-2 top-2" hidden={creatures} style={{ right: labOn ? 308 : undefined, padding: "4px 8px", borderRadius: 7, background: PANEL, border: EDGE, color: "#fff", fontSize: 11, lineHeight: "15px", fontVariantNumeric: "tabular-nums", minWidth: 132 }}>
        <div>speed <b data-n="speed">{f1(n?.speed)}</b> · height <b data-n="height">{f1(n?.height)}</b></div>
        <div>line <b data-n="line">{f1(n?.line)}</b> · swing <b data-n="swing">{f1(n?.swingDeg, "°")}</b></div>
        {state ? <div style={{ color: "#5dffa8" }}>{state}</div> : null}
        {n?.frozen ? <div data-playtest-frozen="" style={{ color: "#6fd0ff" }}>frozen (F)</div> : null}
        {n?.take ? <div data-playtest-take-strip="" style={{ color: "#d9dcf0" }}>take: {n.take}{locked ? <span style={{ opacity: 0.75 }}> · <b>N</b> next untested · <b>[</b> <b>]</b> before / next · <b>R</b> again</span> : null}</div> : null}
        {n?.note ? <div style={{ color: "#ffcf5d" }}>{n.note}</div> : null}
      </div>
      {/* The in-game settings menu: shown whenever the game does not hold the mouse (Esc). */}
      {n?.bench.on ? <BenchHud stage={stage.current} b={n.bench} /> : n?.bench.near && locked ? (
        <div data-bench-hint="" className="pointer-events-none absolute left-1/2" style={{ top: "58%", transform: "translateX(-50%)", padding: "3px 9px", borderRadius: 7, background: PANEL, border: EDGE, color: "#fff", fontSize: 12 }}><b style={{ color: "#5de4ff" }}>V</b> use the bench</div>
      ) : null}
      {!locked && !menuOn && !n?.bench.on && !creatures ? (
        <button type="button" data-playtest-take-control="" className="absolute inset-0 flex items-center justify-center" style={{ background: "transparent", border: 0, cursor: "pointer" }} onClick={() => stage.current?.lock()}>
          <span style={{ padding: "6px 12px", borderRadius: 8, background: "rgba(10,6,20,.78)", border: EDGE, color: "#fff", fontSize: 12.5 }}>Press to take control · Esc for the menu</span>
        </button>
      ) : null}
      {!locked && menuOn && !n?.bench.on && !creatures ? (
        /* 🌊 SIMVIEW (J, 1 Dec: "these views and all views should remain in the workspace, make it optimal"): the menu docks as a pane on the right, under the numbers and above the moves, its buttons wrapping: never over the middle of the view, never a sideways scroll. */
        <div data-playtest-menu="" data-docked="" className="absolute" style={{ right: labOn ? 308 : 8, top: 72, width: "min(380px, 44%)", maxHeight: "calc(58% - 84px)", overflowY: "auto", overflowX: "hidden", padding: 10, borderRadius: 9, background: "rgba(10,6,20,.9)", border: EDGE, color: "#fff", fontSize: 11.5, lineHeight: "17px" }}>
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" data-playtest-resume="" className="tactile" style={{ ...chip, background: "rgba(93,255,168,.25)", border: "1px solid rgba(93,255,168,.6)" }} onClick={() => stage.current?.lock()}>Play</button>
            {SCENES.map((s) => (
              <button key={s.name} type="button" data-playtest-scene={s.name} aria-pressed={name === s.name} className="tactile" style={{ ...chip, background: name === s.name ? ON : "rgba(255,255,255,.08)" }} onClick={() => pick(s.name)}>{s.label}</button>
            ))}
            <button type="button" data-bench-open="" title="The workshop bench: view, turn and mark your models (or walk up to it and press V)" className="tactile inline-flex items-center gap-1" style={{ ...chip, background: "rgba(93,228,255,.18)", border: "1px solid rgba(93,228,255,.5)" }} onClick={() => void stage.current?.enterBench()}><Hammer style={{ width: 12, height: 12 }} />Bench</button>
            <button type="button" data-creatures-open="" title="The creature sandbox: your spider live in a box, every move, mood and status; two creatures; put yourself in" className="tactile inline-flex items-center gap-1" style={{ ...chip, background: "rgba(255,77,77,.2)", border: "1px solid rgba(255,120,90,.6)" }} onClick={() => setCreatures(true)}>🕷 Creatures</button>
            <span className="flex-1" />
            <button type="button" data-playtest-held="" aria-pressed={labOn} title="Held-item view: 1st person with the item in your hand, its clips and takes (the lab panel)" className="tactile" style={{ ...chip, background: labOn ? ON : "rgba(255,255,255,.08)" }} onClick={() => setLabOn((v) => !v)}>Held</button>
            <button type="button" data-playtest-reset="" title="Start the scene again (R)" className="tactile inline-flex items-center" style={{ ...chip, background: "rgba(255,255,255,.08)" }} onClick={() => stage.current?.reset()}><RotateCcw style={{ width: 12, height: 12 }} /></button>
            <button type="button" data-playtest-close="" title="Leave the sandbox" className="tactile inline-flex items-center" style={{ ...chip, background: "rgba(255,255,255,.08)" }} onClick={onClose}><X style={{ width: 12, height: 12 }} /></button>
          </div>
          {/* 🎮 PLAYFEEL: the world look (sky, fog, light, clouds), kept for next time. */}
          <div data-playtest-world-looks="" className="flex flex-wrap items-center gap-1" style={{ marginTop: 8 }}>
            <span style={{ opacity: 0.7 }}>World</span>
            {WORLD_LOOKS.map((l) => (
              <button key={l.id} type="button" data-playtest-world={l.id} aria-pressed={look === l.id} className="tactile" style={{ ...chip, background: look === l.id ? ON : "rgba(255,255,255,.08)" }} onClick={() => { stage.current?.setLook(l.id); setLook(l.id); }}>{l.label}</button>
            ))}
          </div>
          {/* 🎬 ANIMPLAY (J, 3 Dec: "Fov is wrong"): the game's field of view: 70 is Minecraft's Normal, 110 its Quake Pro. */}
          <label data-playtest-fov="" className="flex items-center gap-2" style={{ marginTop: 8 }} title="Field of view, as in Minecraft's options (double-click for 70)" onDoubleClick={() => setFov(stage.current?.setFov(70) ?? 70)}>
            <span style={{ opacity: 0.7 }}>FOV</span>
            <input type="range" data-playtest-fov-slider="" min={FOV_MIN} max={FOV_MAX} step={1} value={fov} style={{ flex: 1, height: 12, accentColor: "#5dffa8" }} onChange={(e) => setFov(stage.current?.setFov(Number(e.target.value)) ?? Number(e.target.value))} />
            <b data-playtest-fov-value="" style={{ width: 86, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fov}°{fov === 70 ? " Normal" : fov === 110 ? " Quake Pro" : ""}</b>
          </label>
          <div style={{ marginTop: 8 }}><FeelSwitch /></div>
          <div className="flex flex-wrap items-center gap-1" style={{ marginTop: 8 }}>
            {(["takes", "controls", "shaders"] as const).map((p) => (
              <button key={p} type="button" data-playtest-page={p} aria-pressed={page === p} className="tactile" style={{ ...chip, background: page === p ? ON : "rgba(255,255,255,.08)" }} onClick={() => setPage(p)}>{p === "takes" ? "Takes" : p === "controls" ? "Controls" : "Shaders"}</button>
            ))}
          </div>
          {page === "takes" ? <TakesPage stage={stage.current} /> : page === "shaders" ? <ShaderPage stage={stage.current} redraw={redraw} /> : <>
          <div data-playtest-controls="" style={{ marginTop: 8, display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 10 }}>
            {MOVES.map((m) => { const I = ICON[m.id]; return (
              <React.Fragment key={m.id}>
                <span className="inline-flex items-center gap-1" style={{ fontWeight: 600 }}><I.icon style={{ width: 12, height: 12, color: I.tint }} />{m.name}</span>
                <span style={{ opacity: 0.85 }}>{m.how}</span>
              </React.Fragment>
            ); })}
            <span style={{ fontWeight: 600 }}>Other</span><span style={{ opacity: 0.85 }}>R starts again · F freezes time · B breaks the block you look at · Esc opens this menu</span>
          </div>
          <div data-playtest-rules="" style={{ marginTop: 8, opacity: 0.85 }}>
            <b>Sprint:</b> double-tap W (or Ctrl); it ends when you let W go or hit a wall; the view widens. <b>Crouch:</b> slower (0.3 of the walk), eyes 0.35 lower, the box 1.5 tall, you cannot walk off a block edge, and you stand up only with room overhead. Held on the ground it charges the super jump (armed after {TUNE.superArmed} s, full after {TUNE.superFull} s). When flying, Shift goes down.
          </div>
          </>}
        </div>
      ) : null}
      {/* One slim line per move, just above the console. */}
      {/* 🔦 FPLAB3: in the first-person lab the move sliders wait in the menu (Esc), so the held item is not covered. */}
      {n?.bench.on || creatures || (labOn && !menuOn) ? null : <MoveLines folded={folded} fold={fold} set={set} ver={ver} />}
    </div>,
    document.body,
  );
}

/** The slim lines, drawn again only when a value or a fold changes (not with every readout). */
const MoveLines = React.memo(function MoveLines({ folded, fold, set }: { folded: MoveId[]; fold: (id: MoveId) => void; set: (k: TuneKey, v: number) => void; ver: number }) {
  return (
    <div data-playtest-moves="" className="absolute bottom-0 left-0 right-0" style={{ background: PANEL, borderTop: EDGE, maxHeight: "42%", overflowY: "auto" }} onMouseDown={(e) => e.stopPropagation()}>
      {MOVES.filter((m) => !folded.includes(m.id)).map((m) => { const I = ICON[m.id]; return (
        <div key={m.id} data-playtest-move={m.id} className="flex items-start gap-2" style={{ padding: "2px 6px", borderBottom: "1px solid rgba(255,255,255,.08)", color: "#fff", fontSize: 10.5, whiteSpace: "nowrap" }}>
          <button type="button" title={`${m.name}: ${m.how}. Press to fold this line`} className="tactile inline-flex shrink-0 items-center gap-1" style={{ fontWeight: 700, color: I.tint, width: 108, height: 18 }} onClick={() => fold(m.id)}><I.icon style={{ width: 12, height: 12 }} />{m.name}</button>
          {/* WORKBENCH (J's picture: the Landings line ran off the edge): even columns that wrap, no sideways scroll. */}
          <div data-playtest-sliders="" className="grid flex-1 items-center" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(176px, 1fr))", columnGap: 10 }}>
          {m.sliders.map((s) => (
            <label key={s.key} className="inline-flex min-w-0 items-center gap-1" style={{ height: 18 }} title={`${s.label}: ${TUNE[s.key]}${s.unit ?? ""} (first ${DEFAULTS[s.key]}; double-click to put it back)`} onDoubleClick={() => set(s.key, DEFAULTS[s.key])}>
              <span className="truncate" style={{ opacity: 0.75, width: 66, flexShrink: 0 }}>{s.label}</span>
              <input type="range" data-playtest-slider={s.key} min={s.min} max={s.max} step={s.step} value={TUNE[s.key]} style={{ width: 64, minWidth: 0, flex: 1, height: 12, accentColor: I.tint }} onChange={(e) => set(s.key, Number(e.target.value))} />
              <b data-playtest-value={s.key} style={{ width: 38, flexShrink: 0, textAlign: "right", fontVariantNumeric: "tabular-nums", color: TUNE[s.key] === DEFAULTS[s.key] ? "#fff" : "#ffcf5d" }}>{TUNE[s.key]}{s.unit ?? ""}</b>
            </label>
          ))}
          </div>
          {m.sliders.some((s) => FROM_GAME.includes(s.key) || TUNE[s.key] !== DEFAULTS[s.key]) ? (
            <button type="button" data-playtest-mygame={m.id} title={`Put ${m.name} back to your game (lanternring-tuning.json and Ring Lab picks)`} className="tactile inline-flex shrink-0 items-center" style={{ ...chip, height: 17, padding: "0 5px", fontSize: 10, background: "rgba(255,255,255,.08)" }} onClick={() => { for (const s of m.sliders) set(s.key, DEFAULTS[s.key]); }}>Reset to my game</button>
          ) : null}
        </div>
      ); })}
      {folded.length ? (
        <div data-playtest-folded="" className="flex items-center gap-1" style={{ height: 22, padding: "0 6px" }}>
          {MOVES.filter((m) => folded.includes(m.id)).map((m) => { const I = ICON[m.id]; return (
            <button key={m.id} type="button" data-playtest-unfold={m.id} title={`${m.name}: show its sliders`} className="tactile inline-flex items-center" style={{ ...chip, height: 18, padding: "0 5px", color: I.tint, background: "rgba(255,255,255,.06)" }} onClick={() => fold(m.id)}><I.icon style={{ width: 12, height: 12 }} /></button>
          ); })}
        </div>
      ) : null}
    </div>
  );
});

/** 🛠 ARMORY: the bench's controls, at the foot of the view while you stand at it. */
function BenchHud({ stage, b }: { stage: PlayStage | null; b: Numbers["bench"] }) {
  const [note, setNote] = React.useState("");
  const [said, setSaid] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  if (!stage) return null;
  const bench = stage.bench;
  const btn: React.CSSProperties = { ...chip, height: 24, background: "rgba(255,255,255,.08)", display: "inline-flex", alignItems: "center", gap: 4 };
  const send = async () => {
    setBusy(true);
    try {
      const url = stage.renderer.domElement.toDataURL("image/jpeg", 0.8);
      setSaid(await bench.send(note, { mime: "image/jpeg", data: url.slice(url.indexOf(",") + 1) }));
      setNote("");
    } finally { setBusy(false); }
  };
  return (
    <div data-bench-hud="" className="absolute left-1/2" style={{ bottom: 12, transform: "translateX(-50%)", width: "min(560px, 94%)", padding: 8, borderRadius: 9, background: "rgba(10,6,20,.88)", border: EDGE, color: "#fff", fontSize: 11.5 }} onMouseDown={(e) => e.stopPropagation()}>
      <div className="flex items-center gap-1">
        <button type="button" data-bench-prev="" title="The model before (Q or ↑)" className="tactile" style={btn} onClick={() => void bench.cycle(-1)}>◀</button>
        <b data-bench-model={b.model ?? ""} className="flex-1 truncate" style={{ textAlign: "center" }}>{b.model ?? "no models"} <span style={{ opacity: 0.55, fontWeight: 400 }}>{b.count ? `${b.index + 1} of ${b.count}` : ""}</span></b>
        <button type="button" data-bench-next="" title="The next model (E or ↓)" className="tactile" style={btn} onClick={() => void bench.cycle(1)}>▶</button>
      </div>
      <div className="flex flex-wrap items-center gap-1" style={{ marginTop: 6 }}>
        <button type="button" data-bench-turn="-1" title="Turn left (A or ←, or drag the view)" className="tactile" style={btn} onClick={() => bench.turn(-Math.PI / 8)}><RotateCcw style={{ width: 12, height: 12 }} /></button>
        <button type="button" data-bench-turn="1" title="Turn right (D or →, or drag the view)" className="tactile" style={btn} onClick={() => bench.turn(Math.PI / 8)}><RotateCw style={{ width: 12, height: 12 }} /></button>
        <button type="button" data-bench-mark="" aria-pressed={b.marking} title="Mark up (M): drag on the model to draw; the marks turn with it" className="tactile" style={{ ...btn, background: b.marking ? "rgba(255,59,107,.35)" : btn.background }} onClick={() => bench.toggleMark()}>{b.marking ? "Marking" : "Mark"}</button>
        <button type="button" data-bench-undo="" disabled={!b.marks} title="Take the last mark back (Z)" className="tactile" style={btn} onClick={() => bench.undo()}>Undo</button>
        <span data-bench-marks={b.marks} style={{ opacity: 0.7 }}>{b.marks} mark{b.marks === 1 ? "" : "s"} · turned {((b.turned % 360) + 360) % 360}°</span>
        {b.playing !== null ? <button type="button" data-bench-play={b.playing ? "on" : "off"} title="Play or pause the take's moves (Space or P)" className="tactile" style={btn} onClick={() => bench.togglePlay()}>{b.playing ? "Pause" : "Play"}</button> : null}
        <button type="button" data-bench-see="" aria-pressed={b.seeThrough} title="See-through (X): its insides and far side show" className="tactile" style={{ ...btn, background: b.seeThrough ? "rgba(93,228,255,.3)" : btn.background }} onClick={() => bench.setSeeThrough(!bench.seeThrough)}>See-through</button>
        <span className="flex-1" />
        <button type="button" data-bench-full="" disabled={!b.model} title="Try it full size in the play area (T)" className="tactile" style={btn} onClick={() => void stage.tryFullSize()}>Full size</button>
        <button type="button" data-bench-leave="" title="Back out to the test mode (V or Esc)" className="tactile" style={btn} onClick={() => stage.leaveBench()}><X style={{ width: 12, height: 12 }} />Leave</button>
      </div>
      <div className="flex items-center gap-1" style={{ marginTop: 6 }}>
        <input data-bench-note="" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything else for the modeller (optional)" style={{ flex: 1, height: 24, padding: "0 6px", borderRadius: 5, background: "rgba(255,255,255,.06)", border: EDGE, color: "#fff", fontSize: 11 }} />
        <button type="button" data-bench-send="" disabled={!b.marks || busy} title="Send the marks to the coordinator, naming the file (like a model Mark up)" className="tactile" style={{ ...btn, background: b.marks ? "rgba(63,182,255,.45)" : btn.background }} onClick={() => void send()}>Send</button>
      </div>
      {said || b.status ? <div data-bench-said="" style={{ marginTop: 4, color: "#ffcf5d" }}>{said || b.status}</div> : null}
    </div>
  );
}

/** 🌈 SHADERS: J's pack's profiles as chips, the frame time, then one row per effect: a switch and its sliders. */
function ShaderPage({ stage, redraw }: { stage: PlayStage | null; redraw: () => void }) {
  const [ms, setMs] = React.useState<{ frame: number; draw: number }>({ frame: 0, draw: 0 });
  React.useEffect(() => {
    const t = window.setInterval(() => { const c = stage?.shaders; if (c) setMs({ frame: c.frameMs, draw: c.drawMs }); }, 250);
    return () => window.clearInterval(t);
  }, [stage]);
  const toggle = (id: EffectId) => { SHADE.on[id] = !SHADE.on[id]; SHADE.profile = "custom"; keepShade(); redraw(); };
  const set = (k: ShadeKey, v: number) => { SHADE.val[k] = v; SHADE.profile = "custom"; keepShade(); redraw(); };
  return (
    <div data-playtest-shaders="" style={{ marginTop: 8 }}>
      <div className="flex flex-wrap items-center gap-1">
        {PROFILES.map((p) => (
          <button key={p.id} type="button" data-shader-profile={p.id} aria-pressed={SHADE.profile === p.id} className="tactile" style={{ ...chip, height: 20, background: SHADE.profile === p.id ? ON : "rgba(255,255,255,.08)" }} onClick={() => { applyProfile(p.id); redraw(); }}>{p.label}</button>
        ))}
      </div>
      <div className="flex items-center gap-2" style={{ marginTop: 6 }}>
        <button type="button" data-shader-reset="" className="tactile" style={{ ...chip, height: 20, background: "rgba(93,255,168,.2)", border: "1px solid rgba(93,255,168,.5)" }} onClick={() => { applyProfile("GAME"); redraw(); }}>Reset to my game</button>
        <span data-shader-game="" style={{ opacity: 0.65, fontSize: 10.5 }} title={Object.entries(MY_GAME.values).map(([k, v]) => `${k}=${v}${MY_GAME.used.includes(k) ? "" : " (nothing here to act on)"}`).join(" · ")}>
          My game = your pack (Unbound + Lantern Ring) as you set it in Minecraft, copied {MY_GAME.read}; shadow distance {MY_GAME.values.shadowDistance.replace(".0", "")}
        </span>
      </div>
      <div data-shader-ms="" style={{ marginTop: 6, fontVariantNumeric: "tabular-nums", color: ms.frame > 20 ? "#ffcf5d" : "#5dffa8" }}>
        frame <b data-shader-frame="">{ms.frame.toFixed(1)}</b> ms ({ms.frame > 0 ? Math.round(1000 / ms.frame) : "–"} fps) · drawing <b data-shader-draw="">{ms.draw.toFixed(1)}</b> ms
      </div>
      {EFFECTS.map((e) => (
        <div key={e.id} data-shader-effect={e.id} style={{ marginTop: 5, paddingTop: 4, borderTop: "1px solid rgba(255,255,255,.08)" }}>
          <label className="flex items-center gap-2" title={`${e.pack}: ${e.note}`}>
            <input type="checkbox" data-shader-switch={e.id} checked={SHADE.on[e.id]} onChange={() => toggle(e.id)} style={{ accentColor: "#5dffa8" }} />
            <b>{e.name}</b><span style={{ opacity: 0.6, fontSize: 10.5 }}>{e.note}</span>
          </label>
          {e.sliders.length && SHADE.on[e.id] ? (
            <div className="flex flex-wrap items-center gap-x-3" style={{ paddingLeft: 20, fontSize: 10.5 }}>
              {e.sliders.map((s) => (
                <label key={s.key} className="inline-flex items-center gap-1" title={`${s.key} (pack: ${SHADE_DEFAULTS[s.key]}; double-click to put it back)`} onDoubleClick={() => set(s.key, SHADE_DEFAULTS[s.key])}>
                  <span style={{ opacity: 0.75 }}>{s.label}</span>
                  <input type="range" data-shader-slider={s.key} min={s.min} max={s.max} step={s.step} value={SHADE.val[s.key]} style={{ width: 70, height: 12, accentColor: "#5dffa8" }} onChange={(ev) => set(s.key, Number(ev.target.value))} />
                  <b data-shader-value={s.key} style={{ minWidth: 28, fontVariantNumeric: "tabular-nums", color: SHADE.val[s.key] === SHADE_DEFAULTS[s.key] ? "#fff" : "#ffcf5d" }}>{+SHADE.val[s.key].toFixed(3)}{s.unit ?? ""}</b>
                </label>
              ))}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

/** 🧪 SANDBOX: every take in the Lanterns library, in series (variants side by side), a tick for tested, Load, Import. */
function TakesPage({ stage }: { stage: PlayStage | null }) {
  const read = useModelFolders(true);
  const [tested, setTested] = React.useState(() => testedTakes());
  const [busy, setBusy] = React.useState<string | null>(null);
  const [loaded, setLoaded] = React.useState<string | null>(stage?.take?.name ?? null);
  const project = read.list?.projects.find((p) => p.id === "lanterns") ?? read.list?.projects[0];
  const series = React.useMemo(() => takesOf(project?.groups.flatMap((g) => g.models) ?? []), [project]);
  const left = series.reduce((n, s) => n + s.takes.filter((t) => !tested.has(t.id)).length, 0);
  const open = async (url: string, name: string, id: string) => {
    if (!stage) return;
    /* 🎮 INSTAPLAY: straight into play: the press is what lets the game take the mouse, so it is taken now, before the take loads. */
    stage.lock();
    setBusy(id);
    try { await stage.loadTake(url, name); setLoaded(name); } catch { setLoaded(`${name} did not open`); } finally { setBusy(null); }
  };
  const load = (t: Take) => { if (project && t.glb) void open(modelUrl(project.id, t.glb), t.name, t.id); };
  const next = nextUntested(series, tested, series.flatMap((s) => s.takes).find((t) => t.name === loaded)?.id ?? null);
  return (
    <div data-playtest-takes="" style={{ marginTop: 8 }}>
      <div className="flex flex-wrap items-center gap-1">
        <b data-takes-left={left}>{left} to test</b>
        {next ? <button type="button" data-takes-next="" className="tactile" style={{ ...chip, height: 20, background: "rgba(93,255,168,.2)", border: "1px solid rgba(93,255,168,.5)" }} onClick={() => load(next)}>Next untested: {next.name}</button> : null}
        <label className="tactile" style={{ ...chip, height: 20, display: "inline-flex", alignItems: "center", background: "rgba(255,255,255,.08)", cursor: "pointer" }}>
          Import a model, move or map
          <input type="file" data-takes-import="" accept=".glb,.gltf" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void open(URL.createObjectURL(f), f.name.replace(/.(glb|gltf)$/i, ""), f.name); }} />
        </label>
        {stage?.take ? <button type="button" className="tactile" style={{ ...chip, height: 20, background: "rgba(255,255,255,.08)" }} onClick={() => { stage.dropTake(); setLoaded(null); }}>Clear the take</button> : null}
      </div>
      {loaded ? <div data-takes-loaded="" style={{ marginTop: 4, opacity: 0.8 }}>In the sandbox: {loaded}{busy ? " (opening…)" : ""}. Its still parts are blocks; its moves play as a ghost.</div> : null}
      {read.state === "off" || read.state === "old" ? <div style={{ marginTop: 4, color: "#ffcf5d" }}>The Helper is not answering, so your takes cannot be listed; Import still works.</div> : null}
      <div style={{ marginTop: 6, maxHeight: 260, overflowY: "auto" }}>
        {series.map((s) => (
          <div key={s.name} data-takes-series={s.name} style={{ paddingTop: 3, borderTop: "1px solid rgba(255,255,255,.08)" }}>
            <div style={{ opacity: 0.6, fontSize: 10.5 }}>{s.name}{s.takes.length > 1 ? ` · ${s.takes.length} cases, all to try` : ""}</div>
            <div className="flex flex-wrap gap-x-3">
              {s.takes.map((t) => (
                <span key={t.id} className="inline-flex items-center gap-1" data-take={t.id}>
                  <input type="checkbox" data-take-tick={t.id} title="Tested" checked={tested.has(t.id)} onChange={(e) => setTested(new Set(tickTake(t.id, e.target.checked)))} style={{ accentColor: "#5dffa8" }} />
                  <button type="button" disabled={!t.glb || busy === t.id} title={t.glb ? "Load into the sandbox" : "Only a .blend: save it as .glb in the Library to play it"} className="tactile" style={{ color: t.glb ? "#fff" : "rgba(255,255,255,.4)", fontWeight: loaded === t.name ? 700 : 400 }} onClick={() => load(t)}>{t.name}</button>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
