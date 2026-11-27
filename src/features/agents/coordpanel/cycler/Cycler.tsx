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
 * It replaces the toolbar's card (`studio/interface/focus/FocusBar.tsx`, FocusCycler) and stays quiet when nothing has
 * been brought in.
 */
import * as React from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Focus as FocusIcon, X } from "lucide-react";
import { useBuilds } from "@/features/builds/store";
import { useStudio } from "@/features/studio/board/store";
import { useInterfaceOpen } from "@/features/studio/interface/onBoard";
import { outerOf, useFocus } from "@/features/studio/interface/focus/focus";
import { colourOf, projectOfBuild } from "../files/data";
import { forget, grouped, syncBuild, useOpened, type Opened } from "./opened";

const INK = "#f6f1ff", DIM = "#a9b6c8";
const SANS = "Inter, system-ui, sans-serif";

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

/** Bring a piece into frame, opening its build first when it is another. */
function goTo(o: Opened) {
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
    if (Date.now() < until) window.setTimeout(look, 200);
  };
  window.setTimeout(look, 200);
}

export function PanelCycler() {
  useSync();
  const iface = useInterfaceOpen();
  const activeId = useBuilds((s) => s.activeId);
  const builds = useBuilds((s) => s.projects);
  const groups = useBuilds((s) => s.groups);
  const list = useOpened((s) => s.list);
  const nodes = useStudio((s) => s.nodes);
  const selection = useStudio((s) => s.selection);
  const design = useStudio((s) => s.mode === "design");
  const ring = useFocus((s) => s.ring), at = useFocus((s) => s.at), on = useFocus((s) => s.on);
  const [open, setOpen] = React.useState(false);
  const box = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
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
  if (!current) return null;
  const tint = colourOf(projectOf(current.build));
  const sides = focused && ring.length > 1;
  const f = useFocus.getState();
  const press = () => { if (fresh) f.add(fresh); else if (focused) f.toBoard(); else if (current.build === here) f.back(); else goTo(current); };
  const close = () => { forget(current.build, current.piece); if (current.build === here) f.remove(current.piece); setOpen(false); };
  const side: React.CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center", width: 24, height: 26, borderRadius: 6, color: INK, background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.2)" };

  return (
    <div ref={box} data-focus-cycler="" data-cpanel-cycler={current.build} data-on={focused ? "1" : "0"} data-count={ring.length} data-project={projectOf(current.build)} data-tint={tint} role="group" aria-label="Focus"
      className="relative flex items-center" style={{ gap: 4, marginTop: 6, fontFamily: SANS }}>
      {sides ? <button type="button" data-focus-turn="-1" aria-label="The piece before (Alt + ←)" style={side} onClick={() => f.turn(-1)}><ChevronLeft style={{ width: 14, height: 14 }} /></button> : null}
      <button type="button" data-cpanel-cycler-name="" aria-expanded={open} aria-haspopup="listbox" title={`${projectName(projectOf(current.build))}: every piece you have open, by project`}
        className="flex min-w-0 flex-1 items-center" style={{ gap: 6, height: 26, padding: "0 8px", borderRadius: 7, fontSize: 12, fontWeight: 800, color: "#06101a", background: tint, boxShadow: `0 0 10px ${tint}66`, border: 0 }}
        onClick={() => setOpen((o) => !o)}>
        <span data-focus-name="" className="min-w-0 flex-1 truncate text-left">{current.name}</span>
        <span className="shrink-0 truncate" style={{ maxWidth: 110, fontSize: 10.5, fontWeight: 700, opacity: 0.75 }}>{projectName(projectOf(current.build))}</span>
        <ChevronDown style={{ width: 13, height: 13, flexShrink: 0 }} />
      </button>
      {sides ? <button type="button" data-focus-turn="1" aria-label="The next piece (Alt + →)" style={side} onClick={() => f.turn(1)}><ChevronRight style={{ width: 14, height: 14 }} /></button> : null}
      <button type="button" data-focus-press={fresh ? "focus" : focused ? "board" : "back"} aria-pressed={focused} aria-label={fresh ? "Bring it into Focus" : focused ? "Every piece at its place on the board" : "Back to Focus"} title={fresh ? `${current.name} alone, zoomed to fit` : focused ? "Every piece at its place on the board" : "Back to Focus, one piece at a time"}
        style={{ ...side, color: focused ? "#06101a" : INK, background: focused ? tint : side.background }} onClick={press}><FocusIcon style={{ width: 13, height: 13 }} /></button>
      {fresh ? null : <button type="button" data-cpanel-cycler-close="" aria-label={`Close ${current.name}`} title={`Close ${current.name}: off the wheel and out of this list`} style={side} onClick={close}><X style={{ width: 13, height: 13 }} /></button>}
      {open ? (
        <div data-cpanel-cycler-list="" role="listbox" aria-label="Open pieces, by project" className="absolute z-50 flex flex-col overflow-y-auto"
          style={{ top: 30, left: 0, right: 0, maxHeight: 320, padding: 6, gap: 6, borderRadius: 10, background: "rgba(10,6,20,.97)", border: `1px solid ${tint}`, boxShadow: "0 8px 24px rgba(0,0,0,.5)" }}>
          {live.length ? grouped(live, projectOf).map((g) => {
            const c = colourOf(g.project);
            return (
              <section key={g.project} data-cpanel-cycler-group={g.project} className="flex flex-col" style={{ gap: 2 }}>
                <h4 className="m-0" style={{ fontSize: 10.5, letterSpacing: ".05em", textTransform: "uppercase", color: c }}>{projectName(g.project)}</h4>
                {g.items.map((o) => {
                  const now = o.build === current.build && o.piece === current.piece;
                  return (
                    <button key={`${o.build}:${o.piece}`} type="button" role="option" aria-selected={now} data-cpanel-cycler-item={o.piece} data-build={o.build}
                      className="flex items-center text-left" style={{ gap: 7, padding: "4px 7px", borderRadius: 6, fontSize: 12, color: INK, background: now ? `${c}33` : "transparent", borderLeft: `3px solid ${c}` }}
                      onClick={() => { setOpen(false); goTo(o); }}>
                      <span className="min-w-0 flex-1 truncate">{o.name}</span>
                      {o.build !== here ? <span style={{ fontSize: 10.5, color: DIM }}>{buildOf(o.build)?.name}</span> : null}
                    </button>
                  );
                })}
              </section>
            );
          }) : <p className="m-0" style={{ fontSize: 11.5, color: DIM }}>Nothing brought in yet: pick a part and press ⌖.</p>}
        </div>
      ) : null}
    </div>
  );
}
