"use client";
/**
 * 🪟 FLOAT (J's mark 4, 18 Nov 2026, 4:42 pm): "copying the coordinator panel onto the board as parts still looks
 * poor": the real panel instead, a second live `AgentsManager` floating in space over the board's nebula.
 *
 *   · live: the same chats, questions and presses as the docked panel (one feed, `useLive`), drawn by the same code;
 *   · its own place and size: J drags it by its head and sizes it from its corner; both are kept in this browser;
 *   · no board space: it is not in the board document (`useStudio`), the board does not fit or scroll round it,
 *     and nothing it does reaches the board's own pointer handlers;
 *   · its own board: pick (`PickMode`) and Mark up name it as `data-own-board="coordinator-twin"`, so a mark or a
 *     pick on it says it was on the floating panel, not on the site's board.
 *
 * DesktopCanvas mounts it, so it shows only where the board shows; the press that brings it out is "Float" in the
 * docked panel's tab row (and the command "Agents: float the coordinator panel over the board").
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { GripHorizontal, X } from "lucide-react";
import { create } from "zustand";
import { AgentsManager } from "./AgentsManagerLazy";
import { useAgents } from "./store";

export type FloatBox = { x: number; y: number; w: number; h: number };
const KEY = "polio.agents.float.v1";
const MIN_W = 300, MIN_H = 260;
/** A window this narrow keeps the whole panel in view: there is no room to park it half off the edge. */
const NARROW_VW = 480;

function read(): { on: boolean; box: FloatBox | null } {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as { on?: unknown; box?: FloatBox } | null;
    const b = v?.box;
    const box = b && [b.x, b.y, b.w, b.h].every((n) => typeof n === "number" && Number.isFinite(n)) ? b : null;
    return { on: v?.on === true, box };
  } catch { return { on: false, box: null }; }
}

export const useFloat = create<{ on: boolean; box: FloatBox | null; loaded: boolean }>()(() => ({ on: false, box: null, loaded: false }));

function save() {
  const { on, box } = useFloat.getState();
  try { localStorage.setItem(KEY, JSON.stringify({ on, box })); } catch { /* kept for this visit only */ }
}

/** Float the panel over the board, or put it away. */
export function setFloat(on: boolean) {
  if (!useFloat.getState().loaded) useFloat.setState({ ...read(), loaded: true });
  useFloat.setState({ on });
  save();
}
export const toggleFloat = () => setFloat(!useFloat.getState().on);

/** Where it first stands: over the nebula, right of the docked panel, inside the board's pane. */
function firstBox(): FloatBox {
  const pane = document.querySelector<HTMLElement>("[data-studio-scroll]")?.getBoundingClientRect();
  const l = pane ? pane.left : 0, t = pane ? pane.top : 0;
  const pw = pane ? pane.width : window.innerWidth, ph = pane ? pane.height : window.innerHeight;
  const w = Math.max(MIN_W, Math.min(420, Math.round(pw * 0.36)));
  const h = Math.max(MIN_H, Math.min(Math.round(ph - 48), 760));
  return { x: Math.round(l + pw - w - 24), y: Math.round(t + 24), w, h };
}

/** Kept on screen: at least its head stays reachable, whatever the window did since. A window smaller than the
 *  smallest panel wins over that smallest size. */
function onScreen(b: FloatBox): FloatBox {
  const vw = window.innerWidth, vh = window.innerHeight;
  const w = Math.min(Math.max(MIN_W, b.w), vw - 16), h = Math.min(Math.max(MIN_H, b.h), vh - 16);
  const [minX, maxX] = vw <= NARROW_VW ? [8, vw - w - 8] : [8 - w + 120, vw - 120];
  return { w, h, x: Math.round(Math.max(minX, Math.min(b.x, maxX))), y: Math.round(Math.max(8, Math.min(b.y, vh - 40))) };
}

/** The floating twin. Mounted by the board (`DesktopCanvas`); draws nothing until it is floated. */
export function FloatPanel() {
  const on = useFloat((s) => s.on);
  const box = useFloat((s) => s.box);
  const loaded = useFloat((s) => s.loaded);
  const left = useAgents((s) => s.left);
  React.useEffect(() => { if (!useFloat.getState().loaded) useFloat.setState({ ...read(), loaded: true }); }, []);
  React.useEffect(() => { if (on && !box) { useFloat.setState({ box: firstBox() }); save(); } }, [on, box]);
  /* The window changed size: draw again, so `onScreen` fits the panel to it. */
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => { if (!on) return; window.addEventListener("resize", redraw); return () => window.removeEventListener("resize", redraw); }, [on]);
  const drag = React.useRef<{ kind: "move" | "size"; px: number; py: number; from: FloatBox } | null>(null);
  const start = (kind: "move" | "size") => (e: React.PointerEvent) => {
    if (e.button !== 0 || !box) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    drag.current = { kind, px: e.clientX, py: e.clientY, from: box };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.px, dy = e.clientY - d.py;
    const next = d.kind === "move" ? { ...d.from, x: d.from.x + dx, y: d.from.y + dy } : { ...d.from, w: d.from.w + dx, h: d.from.h + dy };
    useFloat.setState({ box: onScreen(next) });
  };
  const end = () => { if (drag.current) { drag.current = null; save(); } };
  if (!loaded || !on || !box) return null;
  const b = onScreen(box);
  return createPortal(
    <div
      data-float-panel=""
      data-own-board="coordinator-twin"
      role="dialog"
      aria-label="Coordinator panel, floating twin"
      className="fixed z-[45] flex flex-col overflow-hidden rounded-xl"
      style={{ left: b.x, top: b.y, width: b.w, height: b.h, background: "rgba(8,5,16,.86)", border: "1px solid rgba(160,140,255,.45)", boxShadow: "0 18px 60px rgba(0,0,0,.55), 0 0 0 1px rgba(255,255,255,.06) inset", backdropFilter: "blur(6px)" }}
      /* Its own board: nothing pressed in here reaches the board under it (React carries portal events up the tree). */
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      onDragOver={(e) => e.stopPropagation()}
      onDrop={(e) => e.stopPropagation()}
    >
      <div
        data-float-head=""
        className="flex h-6 shrink-0 cursor-grab items-center gap-1.5 px-2 text-[11px] text-white/70 active:cursor-grabbing"
        style={{ background: "rgba(255,255,255,.06)", borderBottom: "1px solid rgba(255,255,255,.08)", touchAction: "none" }}
        title="Drag to move the floating panel"
        onPointerDown={start("move")}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <GripHorizontal className="size-3.5 opacity-70" />
        <span className="truncate">Coordinator panel · floating</span>
        <button type="button" data-float-close="" aria-label="Put the floating panel away" title="Put the floating panel away" className="ml-auto rounded px-1 hover:bg-white/10" onPointerDown={(e) => e.stopPropagation()} onClick={() => setFloat(false)}>
          <X className="size-3.5" />
        </button>
      </div>
      <div data-float-body="" className="relative flex min-h-0 min-w-0 flex-1 flex-col" style={{ containerType: "inline-size", containerName: "cpanel" }}>
        <AgentsManager docked={left} twin />
      </div>
      <div
        data-float-size=""
        aria-label="Size the floating panel"
        title="Drag to size the floating panel"
        className="absolute bottom-0 right-0 z-10 size-4 cursor-nwse-resize"
        style={{ background: "linear-gradient(135deg, transparent 50%, rgba(200,190,255,.6) 50%)", touchAction: "none" }}
        onPointerDown={start("size")}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      />
    </div>,
    document.body,
  );
}
