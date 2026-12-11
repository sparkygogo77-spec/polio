"use client";
/**
 * FOCUS'S BAR AND ITS WHEEL (🔍 FOCUS, J 20 Nov 2026). One small bar over the
 * top of the board on an Interface build:
 *
 *   - on the board, with a part picked: Focus (that piece alone), and Add to
 *     the wheel when another piece is already there; Back to Focus when the
 *     wheel has pieces;
 *   - in Focus: the piece's name, On the board (all pieces at their
 *     positions), and with two or more pieces the wheel: the one before, the
 *     one in frame, the one after; an arrow, a press on a name, the mouse
 *     wheel over it or Alt + ← / → turns it, and the next piece slides into
 *     frame, zoomed to fit.
 * Since 🪟 BEZEL item 15 (23 Nov) the name and the wheel are one title card in
 * the toolbar (`FocusCycler`); this bar keeps the rest.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Focus as FocusIcon, LayoutGrid, Plus, X } from "lucide-react";
import { Button } from "@/core/ui/button";
import { Tooltip } from "@/core/ui/tooltip";
import { useBuilds } from "@/features/builds/store";
import { useStudio, type StudioNode } from "@/features/studio/board/store";
import { useInterfaceOpen } from "../onBoard";
import { useHome } from "@/features/home/store";
import { OWN_SIZE, focusOwnSized, outerOf, standsAlone, useFocus } from "./focus";

const CSS = `
[data-board-focus] [data-frame], [data-board-focus] [data-page-label] { visibility: hidden; }
@keyframes focus-out-next { to { transform: translateX(-9%); opacity: 0; } }
@keyframes focus-out-prev { to { transform: translateX(9%); opacity: 0; } }
@keyframes focus-in-next { from { transform: translateX(9%); opacity: 0; } }
@keyframes focus-in-prev { from { transform: translateX(-9%); opacity: 0; } }
[data-focus-slide="out-next"] [data-page-window] { animation: focus-out-next 150ms ease-in forwards; }
[data-focus-slide="out-prev"] [data-page-window] { animation: focus-out-prev 150ms ease-in forwards; }
[data-focus-slide="in-next"] [data-page-window] { animation: focus-in-next 200ms cubic-bezier(.2,.8,.2,1); }
[data-focus-slide="in-prev"] [data-page-window] { animation: focus-in-prev 200ms cubic-bezier(.2,.8,.2,1); }
`;

const nameOf = (nodes: readonly StudioNode[], id: string | undefined) => (id ? nodes.find((n) => n.id === id)?.label ?? "" : "");

/** Where the board's pane is on screen, so the bar sits over its top middle. */
function usePaneBox(on: boolean): { left: number; top: number; width: number } | null {
  const [box, setBox] = React.useState<{ left: number; top: number; width: number } | null>(null);
  React.useEffect(() => {
    if (!on) { setBox(null); return; }
    let ro: ResizeObserver | null = null;
    let seen: Element | null = null;
    const read = () => {
      const pane = document.querySelector("[data-studio-pane]");
      if (pane !== seen) { ro?.disconnect(); seen = pane; if (pane) { ro = new ResizeObserver(read); ro.observe(pane); } }
      if (!pane) { setBox(null); return; }
      const r = pane.getBoundingClientRect();
      setBox((b) => (b && b.left === r.left && b.top === r.top && b.width === r.width ? b : { left: r.left, top: r.top, width: r.width }));
    };
    read();
    const t = window.setInterval(read, 600);
    window.addEventListener("resize", read);
    return () => { ro?.disconnect(); window.clearInterval(t); window.removeEventListener("resize", read); };
  }, [on]);
  return box;
}

export function FocusBar() {
  const iface = useInterfaceOpen();
  const activeId = useBuilds((s) => s.activeId);
  const nodes = useStudio((s) => s.nodes);
  const selection = useStudio((s) => s.selection);
  const design = useStudio((s) => s.mode === "design");
  const ring = useFocus((s) => s.ring), at = useFocus((s) => s.at), on = useFocus((s) => s.on);
  const f = useFocus.getState();

  /* Each build's wheel is its own, kept as it was left; one whose pieces are not part of a site opens in Focus the first time. */
  React.useEffect(() => {
    useFocus.getState().load(iface ? activeId : null);
    if (!iface) return;
    const first = () => focusOwnSized(useStudio.getState().nodes);
    const stop = useStudio.persist.hasHydrated() ? (window.setTimeout(first, 500), () => {}) : useStudio.persist.onFinishHydration(() => window.setTimeout(first, 500));
    return () => stop();
  }, [iface, activeId]);

  /* Only pieces still on the board are on the wheel (one deleted, or undone away, steps off). */
  const live = React.useMemo(() => { const have = new Set(nodes.map((n) => n.id)); return ring.filter((r) => have.has(r)); }, [nodes, ring]);
  React.useEffect(() => {
    if (!iface || live.length === ring.length || !useStudio.persist.hasHydrated()) return;
    /* Not on the first read of a build: its parts may not be in yet. */
    const t = window.setTimeout(() => {
      const have = new Set(useStudio.getState().nodes.map((n) => n.id));
      for (const r of useFocus.getState().ring) if (!have.has(r)) useFocus.getState().remove(r);
    }, 1500);
    return () => window.clearTimeout(t);
  }, [iface, live.length, ring.length]);

  const focused = iface && on && live.length > 0;
  /* Alt + ← / → turns the wheel, wherever the hand is. */
  React.useEffect(() => {
    if (!focused || live.length < 2) return;
    const key = (e: KeyboardEvent) => {
      if (!e.altKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
      e.preventDefault(); e.stopPropagation();
      useFocus.getState().turn(e.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [focused, live.length]);

  const picked = selection.length ? outerOf(nodes, selection[0]!) : null;
  /* 🏠 HOMEHUB5 (J, 10 Dec: "overlapping here"): Home covers the board, so the board's bar waits until Home is put away. */
  const home = useHome((s) => s.open);
  const show = iface && design && !home && (focused || !!picked || live.length > 0);
  const box = usePaneBox(show);
  if (!iface) return null;
  const current = ring[at];
  const currentNode = nodes.find((n) => n.id === current);
  const own = currentNode ? standsAlone(currentNode) : false;
  const setOwn = () => {
    if (!currentNode) return;
    const hooks = { ...((currentNode as StudioNode & { hooks?: Record<string, string> | null }).hooks ?? {}) };
    if (own) delete hooks[OWN_SIZE]; else hooks[OWN_SIZE] = "1";
    useStudio.getState().updateNode(currentNode.id, { hooks } as Partial<StudioNode>);
  };
  const names = ring.map((r) => nameOf(nodes, r) || "Piece");
  const pickedName = nameOf(nodes, picked ?? undefined) || "this part";

  return (
    <>
      <style data-focus-css="">{CSS}</style>
      {show && box ? createPortal(
        <div data-focus-bar="" data-on={focused ? "1" : "0"} role="toolbar" aria-label="Focus"
          className="fixed z-[60] flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/10 bg-[#120d1f]/95 px-1.5 py-1 text-[12px] text-white shadow-2xl backdrop-blur"
          style={{ left: box.left + box.width / 2, top: box.top + 12 }}>
          {focused ? (
            <>
              <span className="flex items-center gap-1 pl-1.5 text-[10px] font-semibold uppercase tracking-wide text-white/55"><FocusIcon className="size-3" />Focus</span>
              {/* 🪟 BEZEL item 15: the piece's name and the wheel's arrows are up in the top bar (`FocusCycler`); item 12 (delete this box) is on hold. */}
              <Tooltip content={own ? "It opens on its own, at its own size. Press to make it a piece of a site again" : "Not a piece of a site: open it on its own from now on"}>
                <Button variant={own ? "default" : "ghost"} size="xs" data-focus-own={own ? "1" : "0"} aria-pressed={own} className="rounded-full" onClick={setOwn}>On its own</Button>
              </Tooltip>
              {ring.length > 1 ? (
                <Tooltip content="Take this piece off the wheel (it stays on the board)">
                  <Button variant="ghost" size="iconXs" data-focus-remove="" aria-label="Take this piece off the wheel" className="rounded-full" onClick={() => current && f.remove(current)}><X /></Button>
                </Tooltip>
              ) : null}
              <Tooltip content="Every piece at its position, for placing">
                <Button variant="outline" size="xs" data-focus-board="" className="rounded-full" onClick={f.toBoard}><LayoutGrid />On the board</Button>
              </Tooltip>
            </>
          ) : (
            <>
              {picked ? (
                <Tooltip content={`${pickedName} alone, zoomed to fit, no board behind it`}>
                  <Button variant="default" size="xs" data-focus-alone="" className="rounded-full" onClick={() => f.alone(picked)}><FocusIcon />Focus</Button>
                </Tooltip>
              ) : null}
              {picked && live.length > 0 && !ring.includes(picked) ? (
                <Tooltip content={`Swap between ${pickedName} and ${live.length === 1 ? names[0] : `the ${live.length} on the wheel`}`}>
                  <Button variant="ghost" size="xs" data-focus-add="" className="rounded-full" onClick={() => f.add(picked)}><Plus />Swap with {live.length === 1 ? names[0] : `${live.length} pieces`}</Button>
                </Tooltip>
              ) : null}
              {live.length > 0 ? (
                <Tooltip content={live.length > 1 ? `Back to the wheel: ${live.length} pieces, one at a time` : `Back to ${names[at] ?? "the piece"} alone`}>
                  <Button variant="ghost" size="xs" data-focus-back="" className="rounded-full" onClick={f.back}>Back to Focus{live.length > 1 ? ` (${live.length})` : ""}</Button>
                </Tooltip>
              ) : null}
            </>
          )}
        </div>,
        document.body,
      ) : null}
    </>
  );
}

/**
 * 🪟 BEZEL item 15 (J, 23 Nov): FOCUS'S CYCLER, UP IN THE TOOLBAR AFTER "HIDE THE PHONE PREVIEW". Only the piece in
 * frame shows, as one title card, an arrow each side when the wheel has two or more. A press on the card goes between
 * Focus and the board (every piece at its place); with a part picked on the board, it brings that part into Focus.
 */
export function FocusCycler() {
  const iface = useInterfaceOpen();
  const nodes = useStudio((s) => s.nodes);
  const selection = useStudio((s) => s.selection);
  const design = useStudio((s) => s.mode === "design");
  const ring = useFocus((s) => s.ring), at = useFocus((s) => s.at), on = useFocus((s) => s.on);
  const live = React.useMemo(() => { const have = new Set(nodes.map((n) => n.id)); return ring.filter((r) => have.has(r)); }, [nodes, ring]);
  const picked = selection.length ? outerOf(nodes, selection[0]!) : null;
  if (!iface || !design) return null;
  const focused = on && live.length > 0;
  const f = useFocus.getState();
  /* On the board with a part picked, the card is that part: a press brings it into Focus (onto the wheel if it was not). */
  const fresh = !focused && picked ? picked : null;
  if (!focused && !fresh && !live.length) return null;
  const name = (fresh ? nameOf(nodes, fresh) : nameOf(nodes, ring[at])) || "Piece";
  const press = () => { if (fresh) f.add(fresh); else if (focused) f.toBoard(); else f.back(); };
  const tip = fresh ? `${name} alone, zoomed to fit` : focused ? "Every piece at its place on the board" : "Back to Focus, one piece at a time";
  const arrows = focused && ring.length > 1;
  const arrow = "tactile inline-flex size-5 items-center justify-center rounded-sm text-fg-muted hover:bg-hover hover:text-fg [&_svg]:size-3.5";
  return (
    <div data-focus-cycler="" data-on={focused ? "1" : "0"} data-count={ring.length} role="group" aria-label="Focus" className="ml-1 inline-flex items-center gap-0.5">
      {arrows ? <button type="button" data-focus-turn="-1" aria-label="The piece before (Alt + ←)" className={arrow} onClick={() => f.turn(-1)}><ChevronLeft /></button> : null}
      <Tooltip content={tip}>
        <button type="button" data-focus-name="" data-focus-press={fresh ? "focus" : focused ? "board" : "back"} aria-pressed={focused}
          className={`tactile inline-flex max-w-[180px] items-center gap-1 truncate rounded-sm px-2 py-0.5 text-[11px] font-semibold ${focused ? "bg-[#7c5cff] text-white" : "text-fg-muted hover:bg-hover hover:text-fg"}`}
          onClick={press}>
          <FocusIcon className="size-3 shrink-0" /><span className="truncate">{name}</span>
        </button>
      </Tooltip>
      {arrows ? <button type="button" data-focus-turn="1" aria-label="The next piece (Alt + →)" className={arrow} onClick={() => f.turn(1)}><ChevronRight /></button> : null}
    </div>
  );
}
