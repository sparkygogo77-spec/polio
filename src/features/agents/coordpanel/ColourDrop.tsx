"use client";
/**
 * 🎨 THE COORDINATORS' COLOURS, ONE DROPDOWN BOX AT THE TOP RIGHT OF THE COORDINATOR PANEL (J, 22 Nov: "put the
 * coordinator color options in a single dropdown box in the top right of the coordinator panel").
 *
 * The box shows this coordinator's colour; a press drops the colour options down under it (every live coordinator,
 * this panel's first), a press outside or Esc puts them away. It replaces the small ▾ beside the coordinator key in
 * the board's tool row. The options themselves are the queue bar's (`ColourMenu`).
 */
import * as React from "react";
import { ChevronDown } from "lucide-react";
import { ColourMenu } from "@/features/queuebar/ColourMenu";
import type { Column } from "../manager";
import { keepPicks } from "./picks";

const MENU_W = 330;

export function ColourDrop({ cols, col }: { cols: Column[]; col: Column }) {
  const [at, setAt] = React.useState<{ x: number; y: number } | null>(null);
  React.useEffect(() => keepPicks(), []);
  const order = React.useMemo(() => [col, ...cols.filter((c) => c.id !== col.id)], [cols, col]);
  const close = React.useCallback(() => setAt(null), []);
  return (
    <span className="shrink-0" onClick={(e) => e.stopPropagation()}>
      <button type="button" data-agents-colours="" data-colour-drop={col.id} aria-haspopup="dialog" aria-expanded={!!at} aria-label="Coordinator colours" title="Coordinator colours"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          if (at) return setAt(null);
          const r = e.currentTarget.getBoundingClientRect();
          setAt({ x: Math.max(8, Math.min(r.right - MENU_W, window.innerWidth - MENU_W - 8)), y: Math.round(r.bottom + 4) });
        }}
        className="tactile inline-flex h-6 items-center gap-0.5 rounded-md px-1" style={{ background: "rgba(0,0,0,.45)", border: "1px solid rgba(255,255,255,.4)", color: "#fff", fontSize: 10.5, fontWeight: 700 }}>
        {/* 🎛️ PANEL2 (J's e4): it stands right after the C-number now, as a swatch and its ▾ (the word is on hover). */}
        <span aria-hidden className="inline-block size-3 rounded-full" style={{ background: col.colours.outer, boxShadow: `0 0 0 1.5px ${col.colours.inner}` }} />
        <ChevronDown aria-hidden className="size-3" />
      </button>
      {at ? <ColourMenu cols={order} at={at} onClose={close} /> : null}
    </span>
  );
}
