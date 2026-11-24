"use client";
/**
 * FOCUS'S WHEEL (🔍 FOCUS, J 20 Nov 2026). `FocusBar` keeps the wheel's
 * state per build, drops pieces gone from the board and turns it on
 * Alt + ← / →; the slide into frame is its CSS. Since 🪟 BEZEL (23 Nov) no
 * bar floats over the board: `FocusCycler` is one title card in the toolbar.
 */
import * as React from "react";
import { ChevronLeft, ChevronRight, Focus as FocusIcon } from "lucide-react";
import { Tooltip } from "@/core/ui/tooltip";
import { useBuilds } from "@/features/builds/store";
import { useStudio, type StudioNode } from "@/features/studio/board/store";
import { useInterfaceOpen } from "../onBoard";
import { focusOwnSized, outerOf, useFocus } from "./focus";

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

export function FocusBar() {
  const iface = useInterfaceOpen();
  const activeId = useBuilds((s) => s.activeId);
  const nodes = useStudio((s) => s.nodes);
  const ring = useFocus((s) => s.ring), on = useFocus((s) => s.on);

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

  /* 🪟 BEZEL item 12 (J, 23 Nov: "delete this box entirely"): no bar floats over the board any more; the wheel is one title card in the toolbar (`FocusCycler`, item 15). */
  if (!iface) return null;
  return <style data-focus-css="">{CSS}</style>;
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
