"use client";
/** The "Overhead" key of a locked view, on its own so a panel can draw it without loading the 3D engine (LockedView.tsx). */
import * as React from "react";
import type { GridView } from "./body";

/** The key that flips a single-move view between its best angle and straight above. */
export function OverheadKey({ view, onView, tint = "#9db4ff", style }: { view: GridView; onView: (v: GridView) => void; tint?: string; style?: React.CSSProperties }) {
  const on = view === "overhead";
  return (
    <button type="button" data-locked-overhead="" aria-pressed={on} title={on ? "Back to the move's best angle" : "From straight above, the head at the top"} onClick={(e) => { e.stopPropagation(); onView(on ? "best" : "overhead"); }}
      style={{ height: 26, padding: "0 10px", borderRadius: 8, cursor: "pointer", border: `1px solid ${on ? tint : "rgba(255,255,255,.24)"}`, background: on ? `${tint}33` : "rgba(0,0,0,.55)", color: "#fff", font: "700 12px Inter, system-ui, sans-serif", whiteSpace: "nowrap", ...style }}>
      Overhead
    </button>
  );
}
