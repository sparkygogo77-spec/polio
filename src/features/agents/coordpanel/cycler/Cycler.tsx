"use client";
/**
 * 🎯 CPFILES part 4: FOCUS'S CYCLER, IN THE C-PANEL (J's mark 1, 27 Nov 21:47: "lets put the interface controls or this
 * cycler for things I bring in with the crosshair button … in the C-Panel … not only cyclable but i need to to change
 * color to show what project it is associated with and on click of the middle (not the sides) I want a dropdown grouped
 * by its project then by most recent in the project first so long as its been open and not closed by me which I need a
 * singular interface close button").
 *
 *   ‹ ›      the sides turn the open build's wheel (Alt + ← / → still do)
 *   middle   the piece in frame, in its project's colour; a press opens the dropdown: every piece J has brought in
 *            and not closed, grouped by project, newest first; a press on one brings it into frame (its build opens)
 *   ⌖        between Focus and the board, or a picked part into Focus (the old card's press)
 *   ×        the one close: the piece leaves the wheel and the list
 *
 * 🔭 MODELFOCUS (J, 27 Nov 2026: "blender models should be apart of the same dropdown as the interfaces, ofcourse only
 * the ones ive opened and i have to close them individually"; "the dropdown for interfaces is stuck in the page it
 * doesnt pull over"): the list floats over everything (a portal under the button, kept on screen), and every model
 * he has opened is in it, marked as a model, each with its own ×. A press singles the model out: alone, fixed, over
 * the board (`models/float`, focusFloating); ⌖ puts it back. Part 2 ("i want to be able to put interfaces side by
 * side"): ⫴ on a row opens it beside what stands, a column each (`models/split`).
 *
 * It replaces the toolbar's card (`studio/interface/focus/FocusBar.tsx`, FocusCycler) and stays quiet when nothing has
 * been brought in.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { Box, ChevronDown, Columns2, ChevronLeft, ChevronRight, Focus as FocusIcon, X } from "lucide-react";
import { besideFloating, focusFloating, removeFloating, useFloatModels, type Column } from "@/features/models/float/store";
import { useBuilds } from "@/features/builds/store";
import { useStudio } from "@/features/studio/board/store";
import { useInterfaceOpen } from "@/features/studio/interface/onBoard";
import { outerOf, useFocus } from "@/features/studio/interface/focus/focus";
import { colourOf, projectOfBuild } from "../files/data";
import { useHeadSlot } from "@/features/studio/page/headSlots";
import { forget, grouped, syncBuild, useOpened, type Opened } from "./opened";

const INK = "#f6f1ff", DIM = "#a9b6c8";
const SANS = "Inter, system-ui, sans-serif";
/** A model's colour in the list and on the card: lantern amber, so a model never reads as an Interface piece. */
const MODEL = "#ffb454";
const NO_MODELS: FM[] = [];
/**
 * 🏮 MODELBOARD (J, 28 Nov 2026: "the selected file being visible in the coordinator like the interfaces but color coded
 * as a blender file that belongs to a project"): a Blender file wears Blender's orange; the models sit under their
 * project (Lanterns …) in its colour, like the pieces under theirs.
 */
const BLEND = "#ff9238";
type FM = ReturnType<typeof useFloatModels.getState>["models"][number];
const modelTint = (m: FM) => (m.ext === "blend" ? BLEND : MODEL);
function byProject(models: readonly FM[]): { id: string; name: string; colour: string; items: FM[] }[] {
  const out: { id: string; name: string; colour: string; items: FM[] }[] = [];
  for (const m of [...models].reverse()) {
    const id = m.project?.id ?? "models";
    const g = out.find((x) => x.id === id) ?? (out.push({ id, name: m.project?.name ?? "Models", colour: m.project?.colour ?? MODEL, items: [] }), out[out.length - 1]!);
    g.items.push(m);
  }
  return out;
}

const keptRing = (build: string): { ring: string[]; at: number; on: boolean } => {
  try {
    const k = JSON.parse(localStorage.getItem(`builder.focus:${build}`) ?? "null") as { ring?: unknown; at?: unknown; on?: unknown } | null;
    const ring = Array.isArray(k?.ring) ? (k!.ring as unknown[]).filter((r): r is string => typeof r === "string") : [];
    return { ring, at: Number(k?.at) || 0, on: k?.on === true };
  } catch { return { ring: [], at: 0, on: false }; }
};

/** Keeps the list in step with the open build's wheel. Mounted with the C-Panel. */
function useSync() {
  const iface = useInterfaceOpen();
  React.useEffect(() => {
    if (!iface) return;
    let t = 0;
    const run = () => {
      window.clearTimeout(t);
      /* After Focus has kept its change (it sets, then saves). */
      t = window.setTimeout(() => {
        const build = useBuilds.getState().activeId;
        if (!build) return;
        const { ring, at, on } = keptRing(build);
        const nodes = useStudio.getState().nodes;
        syncBuild(build, ring, on ? ring[at] ?? null : null, (id) => nodes.find((n) => n.id === id)?.label || null);
      }, 50);
    };
    run();
    const a = useFocus.subscribe(run), b = useBuilds.subscribe((s, p) => { if (s.activeId !== p.activeId) run(); });
    return () => { a(); b(); window.clearTimeout(t); };
  }, [iface]);
}

/** 🛰 WORKPEEK (NEONCPANEL): the one wait for a build to open; a newer press, or the panel going, ends it. */
let waiting = 0;
const stopWaiting = () => { window.clearTimeout(waiting); waiting = 0; };
/** Bring a piece into frame, opening its build first when it is another. */
function goTo(o: Opened) {
  stopWaiting();
  focusFloating(null);
  const f = useFocus.getState();
  if (useBuilds.getState().activeId === o.build) {
    const i = f.ring.indexOf(o.piece);
    if (i < 0) f.add(o.piece);
    else { if (!f.on) f.back(); f.go(i); }
    return;
  }
  void useBuilds.getState().open(o.build);
  const until = Date.now() + 10_000;
  const look = () => {
    const ready = useBuilds.getState().activeId === o.build && useStudio.getState().nodes.some((n) => n.id === o.piece) && useFocus.getState().ring.includes(o.piece);
    if (ready) { const g = useFocus.getState(); if (!g.on) g.back(); g.go(g.ring.indexOf(o.piece)); return; }
    if (Date.now() < until) waiting = window.setTimeout(look, 200);
  };
  waiting = window.setTimeout(look, 200);
}

export function PanelCycler() {
  useSync();
  React.useEffect(() => stopWaiting, []);
  /* 🏠 HOMEHUB2 (J's drag mode, 10 Dec, moves 5 and 9-11): the Focus row left the C-Panel; its three keys stand in
     the top bar after the build cycle. With no top bar place (a phone-width bar) they stay here. */
  const head = useHeadSlot("after");
  const iface = useInterfaceOpen();
  const activeId = useBuilds((s) => s.activeId);
  const builds = useBuilds((s) => s.projects);
  const groups = useBuilds((s) => s.groups);
  const list = useOpened((s) => s.list);
  const nodes = useStudio((s) => s.nodes);
  const selection = useStudio((s) => s.selection);
  const design = useStudio((s) => s.mode === "design");
  const ring = useFocus((s) => s.ring), at = useFocus((s) => s.at), on = useFocus((s) => s.on);
  /* 💾 SCENEFILE (J, 3 Dec 01:40: "remove the orange model count since i will manage it from within the sandbox on the
     right"): the open models are no longer on this card nor in its list; the sandbox pane holds them. */
  const models = NO_MODELS;
  const focusedModel = useFloatModels((s) => s.focused);
  const [open, setOpen] = React.useState(false);
  const box = React.useRef<HTMLDivElement>(null);
  const listBox = React.useRef<HTMLDivElement>(null);
  /* Where the list floats: under the cycler, as wide as it (at least 240), kept inside the window. */
  const [spot, setSpot] = React.useState<{ left: number; top: number; width: number; maxHeight: number } | null>(null);
  React.useLayoutEffect(() => {
    if (!open) { setSpot(null); return; }
    const fit = () => {
      const r = box.current?.getBoundingClientRect();
      if (!r) return;
      const width = Math.min(Math.max(240, r.width), window.innerWidth - 16);
      const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
      const below = window.innerHeight - r.bottom - 12;
      const down = below >= 160;
      const maxHeight = Math.max(120, Math.min(320, down ? below : r.top - 12));
      setSpot({ left, top: down ? r.bottom + 4 : Math.max(8, r.top - 4 - maxHeight), width, maxHeight });
    };
    fit();
    window.addEventListener("resize", fit);
    window.addEventListener("scroll", fit, true);
    return () => { window.removeEventListener("resize", fit); window.removeEventListener("scroll", fit, true); };
  }, [open]);
  React.useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { const t = e.target as Node; if (!box.current?.contains(t) && !listBox.current?.contains(t)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); setOpen(false); } };
    window.addEventListener("pointerdown", away, true); window.addEventListener("keydown", esc, true);
    return () => { window.removeEventListener("pointerdown", away, true); window.removeEventListener("keydown", esc, true); };
  }, [open]);

  const buildOf = (id: string) => builds.find((b) => b.id === id);
  const live = list.filter((o) => buildOf(o.build));
  const projectOf = (build: string) => { const b = buildOf(build); return b ? projectOfBuild(b) : `build:${build}`; };
  const projectName = (p: string) => (p.startsWith("build:") ? buildOf(p.slice(6))?.name : groups.find((g) => g.id === p)?.name) ?? "Project";

  const here = iface && activeId ? activeId : null;
  const focused = !!here && on && ring.length > 0;
  const picked = here && design && selection.length ? outerOf(nodes, selection[0]!) : null;
  const fresh = !focused && picked ? picked : null;
  /* The card: the piece in frame here, a part just picked, or the newest piece J has open anywhere. */
  const current: Opened | null = focused && ring[at] ? (live.find((o) => o.build === here && o.piece === ring[at]) ?? { build: here!, piece: ring[at]!, name: nodes.find((n) => n.id === ring[at])?.label || "Piece", at: Date.now() })
    : fresh ? { build: here!, piece: fresh, name: nodes.find((n) => n.id === fresh)?.label || "Piece", at: Date.now() }
    : [...live].sort((a, b) => b.at - a.at)[0] ?? null;
  /* The card is a model when one is singled out, or when models are all he has open. */
  const model = models.find((m) => m.id === focusedModel) ?? (!current ? models[models.length - 1] ?? null : null);
  if (!current && !model) return null;
  const modelFocused = !!model && model.id === focusedModel;
  const tint = model ? modelTint(model) : colourOf(projectOf(current!.build));
  /* 🪟 PANEPOLISH2 (J, 30 Nov: "missing my cycle buttons for the models"): with two or more models open, ‹ › turn
     through them too, each one singled out in turn (newest last, wrapping round). */
  const modelSides = !!model && models.length > 1;
  const sides = modelSides || (!model && focused && ring.length > 1);
  const f = useFocus.getState();
  const turn = (d: 1 | -1) => {
    if (!model) { f.turn(d); return; }
    const i = models.findIndex((m) => m.id === model.id);
    const next = models[(i + d + models.length) % models.length];
    if (next) focusFloating(next.id);
  };
  const sideWords = (d: 1 | -1) => (model ? (d < 0 ? "The model before" : "The next model") : d < 0 ? "The piece before (Alt + ←)" : "The next piece (Alt + →)");
  const press = () => {
    if (model) { focusFloating(modelFocused ? null : model.id); return; }
    if (fresh) f.add(fresh); else if (focused) f.toBoard(); else if (current!.build === here) f.back(); else goTo(current!);
  };
  const close = () => {
    if (model) { removeFloating(model.id); setOpen(false); return; }
    forget(current!.build, current!.piece); if (current!.build === here) f.remove(current!.piece); setOpen(false);
  };
  const side: React.CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center", width: 24, height: 26, borderRadius: 6, color: INK, background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.2)" };
  const name = model ? model.name : current!.name;
  const sub = model ? `${model.project?.name ?? "Model"}${model.ext === "blend" ? " · .blend" : ""}` : projectName(projectOf(current!.build));
  const pressOn = model ? modelFocused : focused;
  const standing = useFloatModels.getState().columns;
  /* What is in view on the board now: it goes first when J opens something beside it. */
  const seed: Column | null = focused && current && !model ? { kind: "piece", build: current.build, piece: current.piece, name: current.name } : null;
  const beside = (col: Column) => { setOpen(false); besideFloating(col, seed); };
  const besideBtn = (col: Column, label: string, testId: Record<string, string>) => (
    <button type="button" {...testId} aria-label={`Open ${label} beside`} title={standing.length || seed ? `Open ${label} beside what is open` : `Open ${label} in a column`}
      style={{ ...side, width: 22, height: 22, background: "transparent", border: 0 }} onClick={(e) => { e.stopPropagation(); beside(col); }}><Columns2 style={{ width: 12, height: 12 }} /></button>
  );
  const pressWords = model ? (modelFocused ? "Back to the board" : `${model.name} alone, fixed in view`) : fresh ? "Bring it into Focus" : focused ? "Every piece at its place on the board" : "Back to Focus";

  /* The list floats over everything (J: "stuck in the page it doesnt pull over"): a portal, fixed under the cycler. */
  const drop = open && spot ? createPortal(
    <div ref={listBox} data-cpanel-cycler-list="" role="listbox" aria-label="Open pieces and models, by project" className="fixed flex flex-col overflow-y-auto"
      style={{ ...spot, zIndex: 2147483000, padding: 6, gap: 6, borderRadius: 10, background: "rgba(10,6,20,.97)", border: `1px solid ${tint}`, boxShadow: "0 8px 24px rgba(0,0,0,.5)", fontFamily: SANS }}>
      {byProject(models).map((g) => (
        <section key={g.id} data-cpanel-cycler-group={g.id === "models" ? "models" : `models:${g.id}`} data-cpanel-cycler-models="" className="flex flex-col" style={{ gap: 2 }}>
          <h4 className="m-0" style={{ fontSize: 10.5, letterSpacing: ".05em", textTransform: "uppercase", color: g.colour }}>{g.name}</h4>
          {g.items.map((m) => {
            const now = m.id === focusedModel;
            const mt = modelTint(m);
            return (
              <div key={m.id} data-cpanel-cycler-model-row={m.id} data-ext={m.ext ?? "glb"} data-project={m.project?.id ?? ""} className="flex items-center" style={{ gap: 4, borderRadius: 6, background: now ? `${mt}33` : "transparent", borderLeft: `3px solid ${g.colour}` }}>
                <button type="button" role="option" aria-selected={now} data-cpanel-cycler-model={m.id} title={`${m.name} alone, fixed in view`}
                  className="flex min-w-0 flex-1 items-center text-left" style={{ gap: 7, padding: "4px 7px", fontSize: 12, color: INK, background: "transparent", border: 0 }}
                  onClick={() => { setOpen(false); if (focused) f.toBoard(); focusFloating(m.id); }}>
                  <Box style={{ width: 13, height: 13, color: mt, flexShrink: 0 }} aria-label={m.ext === "blend" ? "Blender file" : "Model"} />
                  <span className="min-w-0 flex-1 truncate">{m.name}</span>
                  {m.ext === "blend" ? <span data-cpanel-cycler-blend="" style={{ fontSize: 10, fontWeight: 800, color: BLEND }}>.blend</span> : null}
                  {m.takes > 1 ? <span style={{ fontSize: 10.5, color: DIM }}>{m.take}/{m.takes}</span> : null}
                </button>
                {besideBtn({ kind: "model", id: m.id }, m.name, { "data-cpanel-cycler-beside": `model:${m.id}` })}
                <button type="button" data-cpanel-cycler-model-close={m.id} aria-label={`Close ${m.name}`} title={`Close ${m.name}`} style={{ ...side, width: 22, height: 22, background: "transparent", border: 0 }}
                  onClick={() => removeFloating(m.id)}><X style={{ width: 12, height: 12 }} /></button>
              </div>
            );
          })}
        </section>
      ))}
      {live.length ? grouped(live, projectOf).map((g) => {
        const c = colourOf(g.project);
        return (
          <section key={g.project} data-cpanel-cycler-group={g.project} className="flex flex-col" style={{ gap: 2 }}>
            <h4 className="m-0" style={{ fontSize: 10.5, letterSpacing: ".05em", textTransform: "uppercase", color: c }}>{projectName(g.project)}</h4>
            {g.items.map((o) => {
              const now = !model && !!current && o.build === current.build && o.piece === current.piece;
              return (
                <div key={`${o.build}:${o.piece}`} className="flex items-center" style={{ gap: 4, borderRadius: 6, background: now ? `${c}33` : "transparent", borderLeft: `3px solid ${c}` }}>
                  <button type="button" role="option" aria-selected={now} data-cpanel-cycler-item={o.piece} data-build={o.build}
                    className="flex min-w-0 flex-1 items-center text-left" style={{ gap: 7, padding: "4px 7px", fontSize: 12, color: INK, background: "transparent", border: 0 }}
                    onClick={() => { setOpen(false); goTo(o); }}>
                    <span className="min-w-0 flex-1 truncate">{o.name}</span>
                    {o.build !== here ? <span style={{ fontSize: 10.5, color: DIM }}>{buildOf(o.build)?.name}</span> : null}
                  </button>
                  {besideBtn({ kind: "piece", build: o.build, piece: o.piece, name: o.name }, o.name, { "data-cpanel-cycler-beside": `piece:${o.build}:${o.piece}` })}
                </div>
              );
            })}
          </section>
        );
      }) : models.length ? null : <p className="m-0" style={{ fontSize: 11.5, color: DIM }}>Nothing brought in yet: pick a part and press ⌖.</p>}
    </div>, document.body) : null;

  const row = (
    <div ref={box} data-focus-cycler="" data-focus-at={head ? "head" : "panel"} data-cpanel-cycler={model ? `model:${model.id}` : current!.build} data-on={pressOn ? "1" : "0"} data-count={ring.length} data-project={model ? "models" : projectOf(current!.build)} data-tint={tint} role="group" aria-label="Focus"
      className="relative flex items-center" style={{ gap: 4, marginTop: head ? 0 : 6, fontFamily: SANS, ...(head ? { width: "clamp(180px, 22vw, 300px)" } : null) }}>
      {sides ? <button type="button" data-focus-turn="-1" data-model-turn={model ? "-1" : undefined} aria-label={sideWords(-1)} title={sideWords(-1)} style={side} onClick={() => turn(-1)}><ChevronLeft style={{ width: 14, height: 14 }} /></button> : null}
      <button type="button" data-cpanel-cycler-name="" aria-expanded={open} aria-haspopup="listbox" title={`${sub}: every piece and model you have open`}
        className="flex min-w-0 flex-1 items-center" style={{ gap: 6, height: 26, padding: "0 8px", borderRadius: 7, fontSize: 12, fontWeight: 800, color: "#06101a", background: tint, boxShadow: `0 0 10px ${tint}66`, border: 0 }}
        onClick={() => setOpen((o) => !o)}>
        {model ? <Box style={{ width: 13, height: 13, flexShrink: 0 }} aria-hidden /> : null}
        <span data-focus-name="" className="min-w-0 flex-1 truncate text-left">{name}</span>
        <span className="shrink-0 truncate" style={{ maxWidth: 110, fontSize: 10.5, fontWeight: 700, opacity: 0.75 }}>{sub}</span>
        <ChevronDown style={{ width: 13, height: 13, flexShrink: 0 }} />
      </button>
      {sides ? <button type="button" data-focus-turn="1" data-model-turn={model ? "1" : undefined} aria-label={sideWords(1)} title={sideWords(1)} style={side} onClick={() => turn(1)}><ChevronRight style={{ width: 14, height: 14 }} /></button> : null}
      <button type="button" data-focus-press={model ? (modelFocused ? "board" : "focus") : fresh ? "focus" : focused ? "board" : "back"} aria-pressed={pressOn} aria-label={pressWords} title={pressWords}
        style={{ ...side, color: pressOn ? "#06101a" : INK, background: pressOn ? tint : side.background }} onClick={press}><FocusIcon style={{ width: 13, height: 13 }} /></button>
      {fresh && !model ? null : <button type="button" data-cpanel-cycler-close="" aria-label={`Close ${name}`} title={`Close ${name}: off the wheel and out of this list`} style={side} onClick={close}><X style={{ width: 13, height: 13 }} /></button>}
      {drop}
    </div>
  );
  return head ? createPortal(row, head) : row;
}
