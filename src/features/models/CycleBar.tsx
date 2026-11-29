"use client";
/**
 * 📁 CPFILES Part 2.3 (J, 27 Nov: "open and access all my blender models … clickin on each … i can scroll through and
 * open and continue cycling through"): a model opened from a folder in the C-Panel brings the folder's list with it.
 * Here, over the model view: ‹ its name (n of N) ›. The arrows, ← / → and the wheel over this bar step to the
 * previous or next model in that list, wrapping round, without going back to the grid.
 *
 * The list rides in this tab (sessionStorage `models.cycle`, written by the C-Panel's files); the address keeps the
 * model open (`?model=…&name=…`), so a reload shows the same one.
 */
import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface CycleItem { name: string; url: string }
const KEY = "models.cycle";

export function setCycle(list: CycleItem[]) { try { sessionStorage.setItem(KEY, JSON.stringify(list)); } catch { /* no cycling */ } }
export function readCycle(): CycleItem[] {
  try { const v = JSON.parse(sessionStorage.getItem(KEY) ?? "[]") as unknown; return Array.isArray(v) ? v.filter((x): x is CycleItem => !!x && typeof x.url === "string" && typeof x.name === "string") : []; } catch { return []; }
}
/** The item `by` steps from `url`, wrapping round; null when `url` is not in the list. */
export function stepFrom(list: readonly CycleItem[], url: string, by: number): CycleItem | null {
  const i = list.findIndex((x) => x.url === url);
  if (i < 0 || !list.length) return null;
  return list[(((i + by) % list.length) + list.length) % list.length]!;
}

export function CycleBar({ url, onOpen }: { url: string | null; onOpen: (item: CycleItem) => void }) {
  const [list] = React.useState(readCycle);
  const at = url ? list.findIndex((x) => x.url === url) : -1;
  const step = React.useCallback((by: number) => {
    if (!url) return;
    const next = stepFrom(list, url, by);
    if (!next) return;
    const q = new URLSearchParams(window.location.search);
    q.set("model", next.url); q.set("name", next.name);
    window.history.replaceState(window.history.state, "", `${window.location.pathname}?${q}`);
    onOpen(next);
  }, [list, url, onOpen]);
  React.useEffect(() => {
    if (at < 0 || list.length < 2) return;
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "TEXTAREA" || t.tagName === "INPUT" || t.isContentEditable)) return;
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      step(e.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [at, list.length, step]);
  /* One step per notch, however fast the wheel spins. */
  const last = React.useRef(0);
  if (at < 0 || list.length < 2) return null;
  const arrow = "tactile inline-flex size-9 shrink-0 items-center justify-center rounded-full text-white hover:brightness-110 [&_svg]:size-5";
  return (
    <div data-model-cycle={at} data-count={list.length} role="group" aria-label="Step through the folder's models"
      className="pointer-events-auto absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full px-2 py-1.5"
      style={{ background: "rgba(10,6,20,.82)", border: "1px solid rgba(255,255,255,.22)", boxShadow: "0 0 14px rgba(63,182,255,.25)" }}
      onWheel={(e) => { const now = Date.now(); if (now - last.current < 160 || Math.abs(e.deltaY) < 2) return; last.current = now; step(e.deltaY > 0 ? 1 : -1); }}>
      <button type="button" data-model-cycle-step="-1" aria-label="The model before (←)" title="The model before (←)" className={arrow} style={{ background: "rgba(63,182,255,.35)" }} onClick={() => step(-1)}><ChevronLeft /></button>
      <span className="flex min-w-[180px] max-w-[46vw] flex-col items-center px-1 text-center">
        <b data-model-cycle-name="" className="max-w-full truncate text-[14px] font-extrabold text-white">{list[at]!.name}</b>
        <span className="text-[11px] text-[#a9b6c8]">{at + 1} of {list.length}</span>
      </span>
      <button type="button" data-model-cycle-step="1" aria-label="The next model (→)" title="The next model (→)" className={arrow} style={{ background: "rgba(63,182,255,.35)" }} onClick={() => step(1)}><ChevronRight /></button>
    </div>
  );
}
