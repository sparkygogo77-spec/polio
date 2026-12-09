"use client";
/**
 * ↕ THE TOP OF THE COORDINATOR PANEL (THE RINGS) CAN BE SIZED (J, 22 Nov: "make the coordinator panel at the top
 * sizable for now"). A plain drag edge under the rings: drag it down for bigger rings, up for more room for the
 * chats; the height is kept in this browser. Double-click puts it back. Arrow keys move it too. No new design.
 */
import * as React from "react";
import { InfoTip } from "../queue/InfoTip";

export const TOP_KEY = "polio.agents.topHeight";
export const TOP_MIN = 90;
export const TOP_MAX = 520;
export const clampTop = (h: number) => Math.round(Math.min(TOP_MAX, Math.max(TOP_MIN, h)));

/** The kept height, else the default; and the way to set and keep it. */
export function useTopHeight(dflt: number): [number, (h: number) => void] {
  const [h, setH] = React.useState(dflt);
  React.useEffect(() => { try { const n = Number(localStorage.getItem(TOP_KEY)); if (Number.isFinite(n) && n > 0) setH(clampTop(n)); } catch { /* private window */ } }, []);
  const set = React.useCallback((n: number) => { const v = clampTop(n); setH(v); try { localStorage.setItem(TOP_KEY, String(v)); } catch { /* private window */ } }, []);
  return [h, set];
}

export function TopEdge({ height, onHeight, dflt }: { height: number; onHeight: (h: number) => void; dflt: number }) {
  const from = React.useRef<{ y: number; h: number } | null>(null);
  return (
    <InfoTip words="Drag to size the rings; double-click to put it back">
    <div data-top-edge="" role="separator" aria-orientation="horizontal" aria-label="Rings height" aria-valuenow={height} aria-valuemin={TOP_MIN} aria-valuemax={TOP_MAX} tabIndex={0}
      onPointerDown={(e) => { from.current = { y: e.clientY, h: height }; e.currentTarget.setPointerCapture(e.pointerId); e.preventDefault(); }}
      onPointerMove={(e) => { if (from.current) onHeight(from.current.h + e.clientY - from.current.y); }}
      onPointerUp={(e) => { from.current = null; try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* already let go */ } }}
      onDoubleClick={() => onHeight(dflt)}
      onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); onHeight(height + 16); } else if (e.key === "ArrowUp") { e.preventDefault(); onHeight(height - 16); } }}
      className="group relative z-10 flex h-2 shrink-0 cursor-row-resize items-center justify-center" style={{ touchAction: "none" }}>
      <span aria-hidden className="h-0.5 w-10 rounded-full bg-white/30 transition-colors group-hover:bg-white/70 group-focus-visible:bg-white/70" />
    </div>
    </InfoTip>
  );
}
