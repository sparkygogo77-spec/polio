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
import { ArrowDownToLine, ChevronsUp, Footprints, Gauge, Moon, Plane, PlaneTakeoff, RotateCcw, RotateCw, Spline, X, Zap } from "lucide-react";
import { DEFAULTS, FROM_GAME, MOVES, SCENES, TUNE, type MoveId, type SceneName, type TuneKey } from "./physics";
import type { PlayStage } from "./PlayStage";
import { modelUrl, useModelFolders } from "@/features/agents/coordpanel/files/data";
import { nextUntested, takesOf, testedTakes, tickTake, type Take } from "./takes";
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

export function Playtest({ onClose, first = "tower" }: { onClose: () => void; first?: SceneName }) {
  const host = React.useRef<HTMLDivElement>(null);
  const stage = React.useRef<PlayStage | null>(null);
  const [name, setName] = React.useState<SceneName>(first);
  const [n, setN] = React.useState<Numbers | null>(null);
  const [locked, setLocked] = React.useState(false);
  const [box, setBox] = React.useState(() => workspace());
  const [folded, setFolded] = React.useState<MoveId[]>(() => kept().folded ?? []);
  const [, redraw] = React.useReducer((x: number) => x + 1, 0);
  const [page, setPage] = React.useState<"takes" | "controls" | "shaders">("takes");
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
      (window as unknown as { __playtest?: PlayStage }).__playtest = st;
    });
    const t = window.setInterval(() => {
      const s = stage.current;
      if (s) { setN(s.readout()); setLocked(s.locked()); }
      const w = workspace();
      setBox((b) => (Math.abs(b.left - w.left) + Math.abs(b.top - w.top) + Math.abs(b.width - w.width) + Math.abs(b.height - w.height) < 1 ? b : w));
    }, 100);
    return () => { gone = true; veil.remove(); window.clearInterval(t); st?.dispose(); stage.current = null; delete (window as unknown as { __playtest?: PlayStage }).__playtest; };
  }, [first]);

  const pick = (s: SceneName) => { setName(s); stage.current?.load(s); };
  const set = (k: TuneKey, v: number) => { TUNE[k] = v; keep(folded); redraw(); };
  const fold = (id: MoveId) => setFolded((f) => { const next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id]; keep(next); return next; });
  const f1 = (v: number | null | undefined, u = "") => (v === null || v === undefined ? "–" : `${v.toFixed(1)}${u}`);
  const state = n ? [n.flying && "flying", n.sprinting && "sprinting", n.crouching && (n.charge >= TUNE.superArmed ? "charged" : "crouching"), n.zip && "zip", n.flip !== null && "flip", n.onMoon && "moon's pull", n.superSpeed && "super speed", n.landing].filter(Boolean).join(" · ") : "";

  return createPortal(
    <div data-playtest="" role="dialog" aria-label="Sandbox: play the moves" style={{ position: "fixed", left: box.left, top: box.top, width: box.width, height: box.height, zIndex: 47, overflow: "hidden", fontFamily: "Inter, system-ui, sans-serif" }}
      onPointerDown={(e) => e.stopPropagation()}>
      <div ref={host} className="absolute inset-0" />
      <div data-playtest-crosshair="" className="pointer-events-none absolute left-1/2 top-1/2" style={{ width: 16, height: 16, transform: "translate(-50%,-50%)" }}>
        <div style={{ position: "absolute", left: 0, top: 7, width: 16, height: 2, background: "#fff", boxShadow: "0 0 0 1px rgba(0,0,0,.55)" }} />
        <div style={{ position: "absolute", left: 7, top: 0, width: 2, height: 16, background: "#fff", boxShadow: "0 0 0 1px rgba(0,0,0,.55)" }} />
      </div>
      {/* The live numbers, small, top right. */}
      <div data-playtest-numbers="" data-state={state} className="pointer-events-none absolute right-2 top-2" style={{ padding: "4px 8px", borderRadius: 7, background: PANEL, border: EDGE, color: "#fff", fontSize: 11, lineHeight: "15px", fontVariantNumeric: "tabular-nums", minWidth: 132 }}>
        <div>speed <b data-n="speed">{f1(n?.speed)}</b> · height <b data-n="height">{f1(n?.height)}</b></div>
        <div>line <b data-n="line">{f1(n?.line)}</b> · swing <b data-n="swing">{f1(n?.swingDeg, "°")}</b></div>
        {state ? <div style={{ color: "#5dffa8" }}>{state}</div> : null}
        {n?.frozen ? <div data-playtest-frozen="" style={{ color: "#6fd0ff" }}>frozen (F)</div> : null}
        {n?.take ? <div style={{ color: "#d9dcf0" }}>take: {n.take}</div> : null}
        {n?.note ? <div style={{ color: "#ffcf5d" }}>{n.note}</div> : null}
      </div>
      {/* The in-game settings menu: shown whenever the game does not hold the mouse (Esc). */}
      {!locked ? (
        <div data-playtest-menu="" className="absolute left-1/2 top-1/2" style={{ transform: "translate(-50%,-50%)", width: "min(430px, 92%)", maxHeight: "70%", overflowY: "auto", padding: 10, borderRadius: 9, background: "rgba(10,6,20,.9)", border: EDGE, color: "#fff", fontSize: 11.5, lineHeight: "17px" }}>
          <div className="flex items-center gap-1">
            <button type="button" data-playtest-resume="" className="tactile" style={{ ...chip, background: "rgba(93,255,168,.25)", border: "1px solid rgba(93,255,168,.6)" }} onClick={() => stage.current?.lock()}>Play</button>
            {SCENES.map((s) => (
              <button key={s.name} type="button" data-playtest-scene={s.name} aria-pressed={name === s.name} className="tactile" style={{ ...chip, background: name === s.name ? ON : "rgba(255,255,255,.08)" }} onClick={() => pick(s.name)}>{s.label}</button>
            ))}
            <span className="flex-1" />
            <button type="button" data-playtest-reset="" title="Start the scene again (R)" className="tactile inline-flex items-center" style={{ ...chip, background: "rgba(255,255,255,.08)" }} onClick={() => stage.current?.reset()}><RotateCcw style={{ width: 12, height: 12 }} /></button>
            <button type="button" data-playtest-close="" title="Leave the sandbox" className="tactile inline-flex items-center" style={{ ...chip, background: "rgba(255,255,255,.08)" }} onClick={onClose}><X style={{ width: 12, height: 12 }} /></button>
          </div>
          <div className="flex items-center gap-1" style={{ marginTop: 8 }}>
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
      <div data-playtest-moves="" className="absolute bottom-0 left-0 right-0" style={{ background: PANEL, borderTop: EDGE }} onMouseDown={(e) => e.stopPropagation()}>
        {MOVES.filter((m) => !folded.includes(m.id)).map((m) => { const I = ICON[m.id]; return (
          <div key={m.id} data-playtest-move={m.id} className="flex items-center gap-2 overflow-x-auto" style={{ height: 22, padding: "0 6px", borderBottom: "1px solid rgba(255,255,255,.08)", color: "#fff", fontSize: 10.5, whiteSpace: "nowrap" }}>
            <button type="button" title={`${m.name}: ${m.how}. Press to fold this line`} className="tactile inline-flex shrink-0 items-center gap-1" style={{ fontWeight: 700, color: I.tint, width: 108 }} onClick={() => fold(m.id)}><I.icon style={{ width: 12, height: 12 }} />{m.name}</button>
            {m.sliders.map((s) => (
              <label key={s.key} className="inline-flex shrink-0 items-center gap-1" title={`${s.label}: ${TUNE[s.key]}${s.unit ?? ""} (first ${DEFAULTS[s.key]}; double-click to put it back)`} onDoubleClick={() => set(s.key, DEFAULTS[s.key])}>
                <span style={{ opacity: 0.75 }}>{s.label}</span>
                <input type="range" data-playtest-slider={s.key} min={s.min} max={s.max} step={s.step} value={TUNE[s.key]} style={{ width: 64, height: 12, accentColor: I.tint }} onChange={(e) => set(s.key, Number(e.target.value))} />
                <b data-playtest-value={s.key} style={{ minWidth: 30, fontVariantNumeric: "tabular-nums", color: TUNE[s.key] === DEFAULTS[s.key] ? "#fff" : "#ffcf5d" }}>{TUNE[s.key]}{s.unit ?? ""}</b>
              </label>
            ))}
            {m.sliders.some((s) => FROM_GAME.includes(s.key) || TUNE[s.key] !== DEFAULTS[s.key]) ? (
              <button type="button" data-playtest-mygame={m.id} title={`Put ${m.name} back to your game (lanternring-tuning.json and Ring Lab picks)`} className="tactile inline-flex shrink-0 items-center" style={{ ...chip, height: 17, padding: "0 5px", fontSize: 10, background: "rgba(255,255,255,.08)" }} onClick={() => { for (const s of m.sliders) TUNE[s.key] = DEFAULTS[s.key]; keep(folded); redraw(); }}>Reset to my game</button>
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
    </div>,
    document.body,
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
