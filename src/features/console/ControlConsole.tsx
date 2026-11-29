"use client";
/**
 * 🕹 CONSOLE (J, 27 Nov 2026): the control console in J's red box: along the bottom of the workspace, from the
 * C-Panel's right edge to the right side, a sixth of the height as drawn, resizable by its top edge, foldable, in a
 * material of its own (not the C-Panel's green glass, not the board's nebula).
 *
 * It holds the one row of mark and move tools (`tools.ts`: each press goes to the board or to Mark up by what is on
 * screen) and the tool's own settings, which left the top bar for it. The outputs stand on its top edge
 * (`Outputs.tsx`). Its height is `--console-h` on `[data-studio-root]` (0 when it is not drawn), the one thing
 * 🔭 MODELFOCUS reads to keep its focused model above it.
 *
 * Part 2 (J, 28 Nov): New console makes an empty box J drags pieces into (`Boxes.tsx`); one placed along the bottom
 * becomes this console's contents, until it is floated again.
 */
import * as React from "react";
import { ChevronDown, ChevronUp, LineChart, PanelTopOpen, Plus } from "lucide-react";
import { cn } from "@/core/lib/cn";
import { play } from "@/core/audio/engine";
import { useStudio } from "@/features/studio/board/store";
import { useMedia, FOLDING } from "@/features/studio/page/sizes";
import { useMarkup } from "@/features/markup/store";
import { CONSOLE_STRIP, CONSOLE_TOOLS, consoleHeight, consoleToolOf, type ConsoleTool } from "./tools";
import { newBox, placeBox, putPiece, setConsole, useConsole, useMarkPick, wakeConsole } from "./store";
import { ConsoleOutputs, type OutputId } from "./Outputs";
import { MarkupKey, Piece, SettingsPiece, ToolKey, useMaterial } from "./pieces";
import { ConsoleBoxes } from "./Boxes";
import { carriesPiece, pieceOf } from "./drag";

export { MATERIAL } from "./pieces";

/** Drawn on the board and on the live site (Design and Preview) of a wide window; a phone-wide window keeps the old bar. */
export function useConsoleOn(): boolean {
  const mode = useStudio((s) => s.mode);
  const folding = useMedia(FOLDING);
  return !folding && (mode === "design" || mode === "preview");
}

function setHeightVar(px: number) {
  const root = document.querySelector<HTMLElement>("[data-studio-root]");
  root?.style.setProperty("--console-h", `${px}px`);
}

const keyBox = "tactile inline-flex size-7 shrink-0 whitespace-nowrap items-center justify-center rounded-md border [&_svg]:size-4";

export function ControlConsole() {
  const on = useConsoleOn();
  const { height, folded, outputs, look, boxes } = useConsole();
  const tool = useStudio((s) => s.tool);
  const marking = useMarkup((s) => s.on);
  const picked = useMarkPick((s) => s.tool);
  const m = useMaterial();
  const [winH, setWinH] = React.useState(900);
  React.useEffect(() => {
    wakeConsole();
    const read = () => setWinH(window.innerHeight);
    read(); window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
  /* The Add bar, when it stands right above the console: the graphs go above it, never over its categories. */
  const self = React.useRef<HTMLElement>(null);
  const [lift, setLift] = React.useState(0);
  React.useEffect(() => {
    const band = self.current?.previousElementSibling;
    if (!band || !band.matches("[data-studio-band]")) { setLift(0); return; }
    const ro = new ResizeObserver(() => setLift(band.getBoundingClientRect().height));
    ro.observe(band); setLift(band.getBoundingClientRect().height);
    return () => ro.disconnect();
  });
  const h = folded ? CONSOLE_STRIP : consoleHeight(winH, height);
  React.useEffect(() => { setHeightVar(on ? h : 0); return () => setHeightVar(0); }, [on, h]);

  /* The top edge is the grip: drag it up or down (J: "resizable"). */
  const grab = (e: React.PointerEvent) => {
    e.preventDefault();
    const y0 = e.clientY, h0 = h;
    const move = (ev: PointerEvent) => setConsole({ folded: false, height: consoleHeight(window.innerHeight, h0 + (y0 - ev.clientY)) });
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };

  if (!on) return null;
  /* A New console placed along the bottom: its pieces are this console's (J's own layout). */
  const mine = boxes.find((b) => b.place === "bottom") ?? null;
  const graphs: OutputId[] | undefined = mine ? mine.pieces.filter((p) => p.startsWith("out:")).map((p) => p.slice(4) as OutputId) : undefined;
  const cur = CONSOLE_TOOLS.find((t) => t.id === (marking ? picked : consoleToolOf(tool)));
  const group = (name: string, which: "move" | "mark") => (
    <div data-console-group={which} className="flex flex-col gap-1">
      {folded ? null : <span className="text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: m.lit }}>{name}</span>}
      <div className="flex flex-wrap items-center gap-1">{CONSOLE_TOOLS.filter((t) => t.group === which).map((t) => <ToolKey key={t.id} id={t.id as ConsoleTool} small={folded} />)}</div>
    </div>
  );
  const quiet = { borderColor: "rgba(255,255,255,0.14)", color: m.ink, background: "rgba(0,0,0,0.35)" };

  return (
    <>
      <section
        ref={self}
        data-control-console=""
        data-console-look={look}
        data-console-folded={folded ? "" : undefined}
        data-console-from={mine?.id}
        aria-label="Control console"
        className="relative z-20 w-full shrink-0 text-white"
        style={{ height: h, borderTop: `1px solid ${m.edge}`, ...m.face }}
        /* A piece dropped on the console while it shows a New console's layout joins that layout. */
        onDragOver={(e) => { if (mine && carriesPiece(e)) e.preventDefault(); }}
        onDrop={(e) => { const p = pieceOf(e); if (mine && p) { e.preventDefault(); putPiece(mine.id, p); } }}
      >
        {/* The grip: the whole top edge. */}
        <div data-console-grip="" onPointerDown={grab} onDoubleClick={() => setConsole({ folded: !folded })} className="absolute inset-x-0 -top-1.5 z-10 h-3 cursor-ns-resize" />
        {outputs ? <ConsoleOutputs lift={lift} only={graphs} /> : null}
        <div className={cn("flex h-full min-h-0 gap-4 overflow-y-auto px-3", folded ? "items-center" : "items-start py-2")}>
          {/* The tool in hand, as the top bar's picker said it (tests read `Tool: …`). */}
          <div data-tool-picker="" role="group" aria-label={`Tool: ${cur?.label ?? "Select & move"}`} className={cn("flex gap-4", folded ? "items-center" : "items-start")}>
            {mine ? (
              <div data-console-group="mine" className="flex flex-col gap-1">
                {folded ? null : <span className="text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: m.lit }}>{mine.name}</span>}
                <div className="flex flex-wrap items-center gap-1">
                  {mine.pieces.filter((p) => !p.startsWith("out:")).map((p) => <Piece key={p} id={p} />)}
                  {mine.pieces.some((p) => !p.startsWith("out:")) ? null : <span className="text-[11px]" style={{ color: m.ink }}>Drag tools here</span>}
                </div>
              </div>
            ) : (
              <>
                {group("Move", "move")}
                {group("Mark", "mark")}
              </>
            )}
          </div>
          {folded || mine ? null : (
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: m.lit }}>Tool settings</span>
              <SettingsPiece />
            </div>
          )}
          <span className="flex-1" />
          <div className="flex items-center gap-1 self-start pt-0.5">
            {mine ? null : <MarkupKey small={folded} />}
            <button type="button" data-console-new="" title="New console: an empty box to drag tools, settings and graphs into, then place it" onClick={() => { play("tap"); newBox(); }}
              className={cn(keyBox, "w-auto gap-1 px-2 text-[12px] font-semibold")} style={quiet}>
              <Plus />{folded ? null : <span>New console</span>}
            </button>
            {mine ? (
              <button type="button" data-console-float="" title={`Lift “${mine.name}” off the bottom; the usual tools come back`} onClick={() => { play("tap"); placeBox(mine.id, "free"); }} className={keyBox} style={quiet}>
                <PanelTopOpen />
              </button>
            ) : null}
            <button type="button" data-console-outputs-key="" aria-pressed={outputs} title={outputs ? "Hide the graphs above the console" : "Show the graphs above the console"} onClick={() => setConsole({ outputs: !outputs })}
              className={keyBox} style={{ ...quiet, borderColor: outputs ? m.lit : "rgba(255,255,255,0.14)" }}>
              <LineChart />
            </button>
            <button type="button" data-console-fold="" title={folded ? "Open the console" : "Fold the console"} onClick={() => setConsole({ folded: !folded })} className={keyBox} style={quiet}>
              {folded ? <ChevronUp /> : <ChevronDown />}
            </button>
          </div>
        </div>
      </section>
      <ConsoleBoxes />
    </>
  );
}
