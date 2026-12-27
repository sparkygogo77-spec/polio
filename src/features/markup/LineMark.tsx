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
 *
 * 🎯 CROSSCHIP (J, 11 Dec 23:28: "markup gets rid of my key grid, instead it shouldnt change anything around it"): the keys stay as
 * they are while marking; Mark up's own key is lit and leaves it. Its tools sit in the Add bar, or over the page with none open.
 */
import * as React from "react";
import { Crosshair, PenLine } from "lucide-react";
import { togglePick, usePick } from "@/features/studio/interface/pick/PickMode";
import { linePress } from "./linePress";
import { closeMarkup, openMarkup, useMarkup } from "./store";
import { LineGrid, cellStyle } from "@/features/agents/panel/LineGrid";
import { cellSize } from "@/features/agents/panel/cpanelBits";

export function LineMarkKeys({ height, queue, plus }: { tint: string; height: number; queue: React.ReactNode; plus: React.ReactNode }) {
  const marking = useMarkup((s) => s.on && s.mode === "builder");
  const picking = usePick((s) => s.on);
  const press = (model: boolean) => {
    const to = linePress(marking, model, () => !!document.querySelector("[data-float-focused] [data-anvil-ui]"));
    if (to === "leave") closeMarkup(); else openMarkup(to);
  };
  /* 🎛 CPANELBAR: at rest the right end is the chips, then one grid of equal squares (LineGrid): the crosshair, Mark up and
     Notes on top; Research, Iterations and the + under them, the + bottom right. */
  const side = cellSize(height);
  return (
    <>
      {queue}
      <LineGrid height={height} cells={{
        crosshair: (
          <button type="button" data-line-crosshair="" aria-pressed={picking} aria-label={picking ? "Stop picking" : "Pick a part to move"} title={picking ? "Stop picking (Esc)" : "Click a part to move it. Shift + right click for board and editing options."} style={cellStyle("crosshair", side, picking)}
            onClick={togglePick}><Crosshair style={{ width: side - 5, height: side - 5 }} /></button>
        ),
        markup: (
          <button type="button" data-line-markup="" aria-pressed={marking} aria-label={marking ? "Leave Mark up" : "Mark up the Builder"} title={marking ? "Leave Mark up (Esc)" : "Mark the Builder. Shift-click to mark a model in the sandbox."}
            style={cellStyle("markup", side, marking)}
            onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); press(e.shiftKey); }} onClick={(e) => { if (e.detail === 0) press(e.shiftKey); }}>
            <PenLine style={{ width: side - 5, height: side - 5 }} />
          </button>
        ),
        plus,
      }} />
    </>
  );
}
