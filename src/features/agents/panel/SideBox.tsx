"use client";
/**
 * 🧩 CPANELQ (J, 9 Dec: "expand a explanation box for each choice directly to the right over the workspace"): the box a
 * hovered question or choice opens right of the C-Panel. It floats over the workspace, as tall as the window allows, and
 * never takes the pointer unless `hold` says its opener keeps it open while the pointer is on it (then it scrolls).
 */
import * as React from "react";
import { createPortal } from "react-dom";

export type SideSpot = { top: number; left: number };
const WIDE = 300, EDGE = 8;
/** Where a card `tall` high stands so all of it shows: level with its question, moved up only as far as it must. */
export const cardTop = (top: number, tall: number, windowTall: number): number => Math.max(EDGE, Math.min(top, windowTall - EDGE - tall));

/** Right of the panel `el` stands in, level with it; null when the window has no room there. */
export function sideSpot(el: Element): SideSpot | null {
  const r = el.getBoundingClientRect(), panel = (el.closest("[data-manager-column]") ?? el.closest("[data-agents-left]"))?.getBoundingClientRect();
  const left = (panel?.right ?? r.right) + 10;
  return left + WIDE <= window.innerWidth ? { top: Math.max(8, Math.min(r.top - 6, window.innerHeight - 220)), left } : null;
}

export function SideBox({ at, edge, font, hold = false, children, ...rest }: { at: SideSpot; edge: string; font?: string; hold?: boolean; children: React.ReactNode } & Omit<React.HTMLAttributes<HTMLDivElement>, "style">) {
  const ref = React.useRef<HTMLDivElement>(null), [top, setTop] = React.useState(at.top);
  React.useLayoutEffect(() => { if (ref.current) setTop(cardTop(at.top, ref.current.offsetHeight, window.innerHeight)); }, [at.top, children]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div {...rest} ref={ref} role="tooltip" className={hold ? "overscroll-contain" : "pointer-events-none"} onClick={hold ? (e) => e.stopPropagation() : undefined} style={{ position: "fixed", left: at.left, top, zIndex: 80, width: WIDE, maxHeight: `calc(100vh - ${2 * EDGE}px)`, overflowY: hold ? "auto" : "hidden", boxSizing: "border-box", padding: "10px 12px", borderRadius: 10, background: "rgba(10,8,20,.96)", border: `1px solid ${edge}`, boxShadow: "0 8px 28px rgba(0,0,0,.6)", fontFamily: font, color: "#f6f1ff" }}>
      {children}
    </div>, document.body);
}
