"use client";
/**
 * ✏️ MARKCREATE (J, 8 Dec 2026, 01:53: "Make my markup button another button on top of the + we have for the coordinator, make it
 * replace the other options in the space to the right of the text im writing and turn the + button into a back button and adding my
 * move and other options including a color spectrum"; 02:03: "move my cross hair next to my iterations button … this bottom right
 * corner").
 *
 * 🎛 CPANELBAR: at rest the line's own chips, then one grid of equal squares (LineGrid): crosshair, Mark up, Notes; Research, Iterations, +.
 * Before it (MARKCREATE): the crosshair (pick a part onto a board) beside Iterations, the line's own chips,
 * and Mark up as a small key stacked on top of the +. Marking the Builder: Mark up's tool row (its tools, ⊞ Create and its colour
 * spectrum, Send, Done) takes the place of the chips (`[data-markup-dock="line"]`, which the layer prefers over every other dock),
 * and the + is Back: it leaves Mark up. The words typed in the line stay the mark-up's note.
 */
import * as React from "react";
import { ArrowLeft, Crosshair, PenLine } from "lucide-react";
import { togglePick, usePick } from "@/features/studio/interface/pick/PickMode";
import { closeMarkup, openMarkup, useMarkup } from "./store";
import { LineGrid, cellStyle } from "@/features/agents/panel/LineGrid";
import { cellSize } from "@/features/agents/panel/cpanelBits";

const key = (tint: string, on: boolean, h: number): React.CSSProperties => ({
  display: "inline-flex", alignItems: "center", justifyContent: "center", width: 22, height: h, flex: "none", padding: 0, borderRadius: 5, cursor: "pointer",
  border: `1px solid ${tint}88`, background: on ? tint : `${tint}26`, color: on ? "#04121c" : tint,
});

export function LineMarkKeys({ tint, height, queue, plus }: { tint: string; height: number; queue: React.ReactNode; plus: React.ReactNode }) {
  const marking = useMarkup((s) => s.on && s.mode === "builder");
  const picking = usePick((s) => s.on);
  if (marking) {
    return (
      <>
        <div data-markup-dock="line" className="min-w-0" style={{ flex: "0 1 auto", maxWidth: "72%", minHeight: 24, display: "flex", alignItems: "center", alignSelf: "center", overflowX: "auto", scrollbarWidth: "none" }} />
        <span className="flex shrink-0 items-center pr-2" style={{ height }}>
          <button type="button" data-line-mark-back="" aria-label="Back: leave Mark up" title="Back: leave Mark up (Esc)" style={key(tint, false, 22)}
            onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); closeMarkup(); }} onClick={(e) => { if (e.detail === 0) closeMarkup(); }}>
            <ArrowLeft style={{ width: 14, height: 14 }} />
          </button>
        </span>
      </>
    );
  }
  /* 🎛 CPANELBAR: at rest the right end is the chips, then one grid of equal squares (LineGrid): the crosshair, Mark up and
     Notes on top; Research, Iterations and the + under them, the + bottom right. */
  const side = cellSize(height);
  return (
    <>
      {queue}
      <LineGrid height={height} cells={{
        crosshair: (
          <button type="button" data-line-crosshair="" aria-pressed={picking} aria-label={picking ? "Stop picking" : "Pick a part onto a board"} title={picking ? "Stop picking (Esc)" : "Crosshair: pick a part of the Builder onto a board"} style={cellStyle("crosshair", side, picking)}
            onClick={togglePick}><Crosshair style={{ width: side - 5, height: side - 5 }} /></button>
        ),
        markup: (
          <button type="button" data-line-markup="" aria-label="Mark up the Builder" title="Mark up: draw on the Builder (its panels, panes and layout), or ⊞ Create a space for a new item; the + turns to Back"
            style={cellStyle("markup", side)}
            onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); openMarkup("builder"); }} onClick={(e) => { if (e.detail === 0) openMarkup("builder"); }}>
            <PenLine style={{ width: side - 5, height: side - 5 }} />
          </button>
        ),
        plus,
      }} />
    </>
  );
}
