"use client";
/**
 * 🧭 LIVE-FULL-NAV-AUDIT-C117 (Projects P4: "clips Console hel and hides 3 projects offscreen with vertical wheel=0"): a
 * sideways strip that says there is more. The edge with more behind it fades and carries a key with how many are hidden;
 * the wheel moves the strip while it has somewhere to go, then the page again.
 */
import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { stripCue, stripMask, wheelStep } from "./stripRule";

export function ScrollStrip({ id, what, children, style }: { id: string; /** what is hidden, for the keys ("projects") */ what: string; children: React.ReactNode; style?: React.CSSProperties }) {
  const box = React.useRef<HTMLDivElement>(null);
  const [cue, setCue] = React.useState({ left: 0, right: 0 });
  const read = React.useCallback(() => {
    const el = box.current;
    if (!el) return;
    const at = el.getBoundingClientRect().left - el.scrollLeft;
    const n = stripCue({ left: el.scrollLeft, width: el.clientWidth, full: el.scrollWidth }, [...el.children].map((c) => { const r = c.getBoundingClientRect(); return { l: r.left - at, r: r.right - at }; }));
    setCue((c) => (c.left === n.left && c.right === n.right ? c : n));
  }, []);
  /* the projects come in one by one (the Helper, the sites), so every draw measures again */
  React.useEffect(read);
  React.useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    /* React's own wheel listener cannot hold the page still */
    const wheel = (e: WheelEvent) => {
      const by = e.ctrlKey || e.shiftKey ? 0 : wheelStep({ left: el.scrollLeft, width: el.clientWidth, full: el.scrollWidth }, e.deltaX, e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY);
      if (by) { e.preventDefault(); e.stopPropagation(); el.scrollLeft += by; }
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => { ro.disconnect(); el.removeEventListener("wheel", wheel); };
  }, [read]);
  const key = (side: "left" | "right") => cue[side] ? (
    <button type="button" data-strip-more={side} data-hidden={cue[side]} aria-label={`${cue[side]} more ${what} to the ${side}`} title={`${cue[side]} more`} className="tactile"
      onClick={() => box.current?.scrollBy({ left: (side === "left" ? -1 : 1) * box.current.clientWidth * 0.75, behavior: "smooth" })}
      style={{ position: "absolute", [side]: 0, top: 22, display: "flex", alignItems: "center", gap: 2, height: 32, padding: "0 8px", borderRadius: 16, border: "1px solid #ffcf6a", background: "rgba(12,9,26,0.95)", color: "#ffcf6a", font: "800 12px Inter, system-ui, sans-serif", cursor: "pointer" }}>
      {side === "left" ? <ChevronLeft size={14} /> : null}{cue[side]}{side === "right" ? <ChevronRight size={14} /> : null}
    </button>
  ) : null;
  const mask = stripMask(cue);
  return (
    <div data-strip={id} style={{ position: "relative", minWidth: 0 }}>
      <div ref={box} data-strip-box="" className="no-bars" onScroll={read} style={{ display: "flex", overflowX: "auto", WebkitMaskImage: mask, maskImage: mask, ...style }}>{children}</div>
      {key("left")}{key("right")}
    </div>
  );
}
