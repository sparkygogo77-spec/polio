"use client";
/**
 * 🧮 EDITBATCH: the waiting edits dragged into order, in both places they are listed (Mark up's ⋯ list and the +N notes
 * over the message box). Up and down changes the order; to the right puts an edit under the one above it (it builds on
 * it); to the left takes it out again. The list shows where the edit will be while it is dragged.
 */
import * as React from "react";
import type { Edit } from "@/features/markup/edits";
import { setEdits, useKept } from "@/features/markup/kept";
import { dragged, treeOf, type Placed } from "./batch";

/** How far in one level sits, in pixels: also how far J drags to go one level in or out. */
export const INDENT = 18;
export const GRIP_TITLE = "Drag up or down for the order; to the right to put it under the edit above (it builds on it); to the left to take it out";

type Drag = { id: number; to: number; steps: number };

/** `rows`: the list in order, as it would be were the row let go now; each with how deep it sits. A row carries `data-edit-row={id}`. */
export function useRowDrag(list: React.RefObject<HTMLElement | null>): { rows: (Placed & { edit: Edit })[]; dragging: number | null; grip: (e: React.PointerEvent, id: number) => void } {
  const edits = useKept((s) => s.edits);
  const [drag, setDrag] = React.useState<Drag | null>(null);
  const stop = React.useRef<(() => void) | null>(null);
  React.useEffect(() => () => stop.current?.(), []);
  const now = React.useMemo(() => (drag ? dragged(edits, drag.id, drag.to, drag.steps) : edits), [edits, drag]);
  const rows = React.useMemo(() => treeOf(now).map((p) => ({ ...p, edit: now.find((e) => e.id === p.id)! })), [now]);

  const grip = (e: React.PointerEvent, id: number) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    /* Where the rows stood when the drag began: the list moves under the pointer, the places do not. */
    const tree = treeOf(useKept.getState().edits), me = tree.findIndex((p) => p.id === id);
    const under = new Set<number>([id]);
    for (let i = me + 1; i < tree.length && tree[i]!.depth > tree[me]!.depth; i++) under.add(tree[i]!.id);
    const top0 = list.current?.scrollTop ?? 0;
    const others = [...(list.current?.querySelectorAll<HTMLElement>("[data-edit-row]") ?? [])].filter((r) => !under.has(Number(r.dataset.editRow))).map((r) => { const b = r.getBoundingClientRect(); return b.top + b.height / 2; });
    const home = tree.slice(0, me).length, y0 = e.clientY, x0 = e.clientX;
    let last: Drag = { id, to: home, steps: 0 };
    const at = (ev: PointerEvent): Drag => {
      const y = ev.clientY + (list.current?.scrollTop ?? 0) - top0;
      /* Under a few pixels of travel it stays at its own place, so a sideways drag only goes in or out. */
      const to = Math.abs(y - y0) < 8 ? home : others.filter((m) => m < y).length;
      return { id, to, steps: Math.round((ev.clientX - x0) / INDENT) };
    };
    /* Held near the top or bottom edge, a list longer than its box scrolls along. */
    let held: PointerEvent | null = null, timer = 0;
    const scroll = () => {
      const l = list.current; if (!l || !held) return;
      const b = l.getBoundingClientRect(), by = held.clientY < b.top + 16 ? -6 : held.clientY > b.bottom - 16 ? 6 : 0, was = l.scrollTop;
      if (!by || Math.abs(held.clientY - y0) < 8) return;
      l.scrollTop += by;
      if (l.scrollTop !== was) { last = at(held); setDrag(last); }
    };
    const mv = (ev: PointerEvent) => { ev.preventDefault(); held = ev; last = at(ev); setDrag(last); };
    const off = () => { window.clearInterval(timer); window.removeEventListener("pointermove", mv, true); window.removeEventListener("pointerup", up, true); window.removeEventListener("pointercancel", cancel, true); stop.current = null; };
    const up = (ev: PointerEvent) => { last = at(ev); off(); setDrag(null); if (last.to !== home || last.steps) setEdits((all) => dragged(all, last.id, last.to, last.steps)); };
    const cancel = () => { off(); setDrag(null); };
    window.addEventListener("pointermove", mv, true); window.addEventListener("pointerup", up, true); window.addEventListener("pointercancel", cancel, true);
    timer = window.setInterval(scroll, 30);
    stop.current = off;
    setDrag(last);
  };
  return { rows, dragging: drag?.id ?? null, grip };
}
