"use client";
/**
 * 🎛 CPANELBAR: the C-Panel line's keys as one grid of equal squares at its right end (rules in `cpanelBits`).
 * The message box (MessageVoid) owns Iterations, Research and Notes and hands them down through `LineKeys`; the line
 * (markup/LineMark) adds the crosshair, Mark up and the +, and lays all six out here.
 */
import * as React from "react";
import { CELL_COLOUR, GRID, GRID_COLUMNS, GRID_ROWS, cellSize, fillSize, type GridCell } from "./cpanelBits";

/** The keys the message box puts in the grid; absent ones leave their square empty. */
export interface LineKeyNodes { research?: React.ReactNode; iterations?: React.ReactNode; notes?: React.ReactNode; gemini?: React.ReactNode; create?: React.ReactNode }
export const LineKeys = React.createContext<LineKeyNodes>({});

/** One square's look: its own bright colour on black; `on` fills it. */
export function cellStyle(cell: GridCell, size: number, on = false): React.CSSProperties {
  const c = CELL_COLOUR[cell];
  return {
    width: size, height: size, boxSizing: "border-box", padding: 0, display: "inline-flex", alignItems: "center", justifyContent: "center",
    borderRadius: 4, color: on ? "#06080f" : c, background: on ? c : `${c}1f`, border: `1px solid ${c}cc`,
    boxShadow: on ? `0 0 6px ${c}aa` : `inset 0 1px 0 rgba(255,255,255,.12)`, cursor: "pointer", lineHeight: 1,
  };
}

/** The + (bottom right): opens the send screen; open, it turns to × and shuts it. */
export function PlusKey({ height, open, onClick }: { height: number; open: boolean; onClick: () => void }) {
  const size = cellSize(height);
  return (
    <button type="button" data-terminal-toggle="" data-terminal-plus="" aria-expanded={open} aria-label={open ? "Shut the send screen (Esc)" : "Open the send screen: messages, a new coordinator, the model"}
      title={open ? "Shut the send screen (Esc)" : "Open the send screen: messages, a new coordinator, the model"} onClick={onClick} style={cellStyle("plus", size, open)}>
      <svg aria-hidden width={size - 4} height={size - 4} viewBox="0 0 10 10" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" style={{ transition: "transform .15s", transform: open ? "rotate(45deg)" : undefined }}>
        <path d="M5 1.5v7M1.5 5h7" />
      </svg>
    </button>
  );
}

/** Grown, each key fills its square and its icon grows with it (the keys were drawn for the resting size). */
const GROWN_CSS = `[data-line-grid-grown] [data-line-cell]>button{width:100%!important;height:100%!important}
[data-line-grid-grown] [data-line-cell]>button>svg{width:68%!important;height:68%!important}`;

/** The grid: `cells` fills each named square (the message box's keys come from `LineKeys`). */
export function LineGrid({ height, cells }: { height: number; cells: Partial<Record<GridCell, React.ReactNode>> }) {
  const fromBox = React.useContext(LineKeys);
  /* ♊ NEONFIX (J, 10 Dec: "they should fill their right hand space better than that little grid theyre making"): the
     squares grow with the line as his words make it taller (`fillSize`), each key and its icon filling its square. */
  const host = React.useRef<HTMLSpanElement>(null);
  const [rowH, setRowH] = React.useState(0);
  React.useLayoutEffect(() => {
    const row = host.current?.parentElement;
    if (!row || typeof ResizeObserver === "undefined") return;
    /* The box J types in is what grows; measuring the row itself would count this grid, which then could never shrink back. */
    const box = row.querySelector<HTMLElement>("[data-void-type-box]");
    const read = () => setRowH(Math.round(box ? box.getBoundingClientRect().height + 6 : 0));
    read();
    const ro = new ResizeObserver(read);
    ro.observe(box ?? row);
    return () => ro.disconnect();
  }, []);
  const size = fillSize(height, rowH);
  const grown = size > cellSize(height);
  const all: Partial<Record<GridCell, React.ReactNode>> = { ...fromBox, ...cells };
  return (
    <span ref={host} data-line-grid={GRID.join(" ")} data-line-grid-size={size} data-line-grid-grown={grown ? "" : undefined} className="shrink-0"
      style={{ display: "grid", gridTemplateColumns: `repeat(${GRID_COLUMNS}, ${size}px)`, gridTemplateRows: `repeat(${GRID_ROWS}, ${size}px)`, gap: 2, alignContent: "center", alignSelf: "center", height: grown ? size * GRID_ROWS + 2 : height, paddingRight: 6 }}>
      {grown ? <style data-line-grid-style="" href="polio-line-grid" precedence="default">{GROWN_CSS}</style> : null}
      {GRID.map((cell) => (
        <span key={cell} data-line-cell={cell} style={{ width: size, height: size, display: "inline-flex", position: "relative" }}>{all[cell] ?? null}</span>
      ))}
    </span>
  );
}
