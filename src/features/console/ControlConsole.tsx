"use client";
/**
 * 🕹 CONSOLE (J, 27 Nov 2026): the control console in J's red box: along the bottom of the workspace, from the
 * C-Panel's right edge to the right side, about a fifth of the height, resizable by its top edge, foldable, in a
 * material of its own (not the C-Panel's green glass, not the board's nebula).
 *
 * It holds the one row of mark and move tools (`tools.ts`: each press goes to the board or to Mark up by what is on
 * screen) and the tool's own settings, which left the top bar for it. The outputs stand on its top edge
 * (`Outputs.tsx`). Its height is `--console-h` on `[data-studio-root]` (0 when it is not drawn), the one thing
 * 🔭 MODELFOCUS reads to keep its focused model above it.
 */
import * as React from "react";
import { ChevronDown, ChevronUp, Eraser, LineChart, Link, MousePointer2, PenLine, Pencil, Square, TriangleDashed, Type } from "lucide-react";
import { cn } from "@/core/lib/cn";
import { play } from "@/core/audio/engine";
import { useStudio, type Tool } from "@/features/studio/board/store";
import { ToolOptions } from "@/features/studio/toolOptions";
import { useMedia, FOLDING } from "@/features/studio/page/sizes";
import { openMarkup, toggleMarkup, useMarkup } from "@/features/markup/store";
import { CONSOLE_STRIP, CONSOLE_TOOLS, consoleHeight, consoleToolOf, routeTool, type ConsoleTool } from "./tools";
import { setConsole, useConsole, wakeConsole, type ConsoleLook } from "./store";
import { ConsoleOutputs } from "./Outputs";

const ICON: Record<ConsoleTool, typeof Pencil> = { move: MousePointer2, connect: Link, space: TriangleDashed, draw: Pencil, box: Square, words: Type, erase: Eraser };

/** The three materials offered in the picture round. Copper is the pick: warm metal, far from the green glass and the purple sky. */
export const MATERIAL: Record<ConsoleLook, { face: React.CSSProperties; edge: string; lit: string; ink: string }> = {
  copper: {
    face: {
      background: "repeating-linear-gradient(90deg, rgba(255,255,255,0.025) 0 1px, transparent 1px 3px), linear-gradient(180deg, #4a2c17 0%, #2b180c 55%, #1c0f07 100%)",
      boxShadow: "inset 0 1px 0 rgba(255,190,120,0.55), inset 0 0 24px rgba(0,0,0,0.55), 0 -6px 18px rgba(255,140,60,0.18)",
    },
    edge: "#e08a48", lit: "#ffb070", ink: "#ffe6cf",
  },
  ice: {
    face: {
      background: "linear-gradient(180deg, rgba(40,110,150,0.55) 0%, rgba(10,40,64,0.78) 100%)",
      backdropFilter: "blur(14px) saturate(1.3)",
      boxShadow: "inset 0 1px 0 rgba(170,235,255,0.7), inset 0 0 22px rgba(0,20,40,0.5), 0 -6px 18px rgba(80,200,255,0.2)",
    },
    edge: "#7fdcff", lit: "#a8ecff", ink: "#e8fbff",
  },
  ruby: {
    face: {
      background: "radial-gradient(120% 140% at 50% 0%, #6a1024 0%, #3a0714 55%, #1e030a 100%)",
      boxShadow: "inset 0 1px 0 rgba(255,140,170,0.6), inset 0 0 24px rgba(0,0,0,0.6), 0 -6px 18px rgba(255,60,110,0.2)",
    },
    edge: "#ff5f8a", lit: "#ff9ab4", ink: "#ffe3ea",
  },
};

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

export function ControlConsole() {
  const on = useConsoleOn();
  const { height, folded, outputs, look } = useConsole();
  const mode = useStudio((s) => s.mode);
  const tool = useStudio((s) => s.tool);
  const marking = useMarkup((s) => s.on);
  const [winH, setWinH] = React.useState(900);
  const [lastMark, setLastMark] = React.useState<ConsoleTool | null>(null);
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
  React.useEffect(() => {
    wakeConsole();
    const read = () => setWinH(window.innerHeight);
    read(); window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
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
  const m = MATERIAL[look];
  const where = mode === "preview" ? "live" : "board";
  const litBoard = marking ? null : consoleToolOf(tool);
  const press = (t: ConsoleTool) => {
    play("tap");
    const r = routeTool(t, where);
    if (r.system === "board") { useStudio.getState().setTool(r.tool as Tool); setLastMark(null); return; }
    /* A mark: Mark up opens with that tool. Its own tool row listens for `console:mark-tool` once 🧩 COLLAGE's Mark up
       work is in (handovers/open/console.md). */
    openMarkup(); setLastMark(t);
    window.dispatchEvent(new CustomEvent("console:mark-tool", { detail: r.tool }));
  };
  const cur = CONSOLE_TOOLS.find((t) => t.id === (marking ? lastMark : litBoard));
  const key = (t: (typeof CONSOLE_TOOLS)[number]) => {
    const Icon = ICON[t.id];
    const lit = marking ? lastMark === t.id : litBoard === t.id;
    const r = routeTool(t.id, where);
    return (
      <button
        key={t.id}
        type="button"
        data-console-tool={t.id}
        data-console-route={`${r.system}:${r.tool}`}
        aria-pressed={lit}
        title={`${t.label}${t.key ? ` (${t.key.toUpperCase()})` : ""}${r.system === "markup" ? where === "live" ? ": a note of it, the live site is not changed" : ": a mark, nothing is changed" : ""}`}
        onClick={() => press(t.id)}
        className={cn("tactile inline-flex items-center gap-1.5 rounded-md border px-2 font-semibold [&_svg]:size-4", folded ? "h-7" : "h-8 text-[12px]")}
        style={{ borderColor: lit ? m.lit : "rgba(255,255,255,0.14)", color: lit ? "#fff" : m.ink, background: lit ? `color-mix(in oklab, ${m.edge} 38%, transparent)` : "rgba(0,0,0,0.35)", boxShadow: lit ? `0 0 10px ${m.edge}` : undefined }}
      >
        <Icon />
        {folded ? null : <span>{t.label}</span>}
      </button>
    );
  };
  const group = (name: string, which: "move" | "mark") => (
    <div data-console-group={which} className="flex flex-col gap-1">
      {folded ? null : <span className="text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: m.lit }}>{name}</span>}
      <div className="flex flex-wrap items-center gap-1">{CONSOLE_TOOLS.filter((t) => t.group === which).map(key)}</div>
    </div>
  );

  return (
    <section
      ref={self}
      data-control-console=""
      data-console-look={look}
      data-console-folded={folded ? "" : undefined}
      aria-label="Control console"
      className="relative z-20 w-full shrink-0 text-white"
      style={{ height: h, borderTop: `1px solid ${m.edge}`, ...m.face }}
    >
      {/* The grip: the whole top edge. */}
      <div data-console-grip="" onPointerDown={grab} onDoubleClick={() => setConsole({ folded: !folded })} className="absolute inset-x-0 -top-1.5 z-10 h-3 cursor-ns-resize" />
      {outputs ? <ConsoleOutputs lift={lift} /> : null}
      <div className={cn("flex h-full min-h-0 gap-4 overflow-y-auto px-3", folded ? "items-center" : "items-start py-2")}>
        {/* The tool in hand, as the top bar's picker said it (tests read `Tool: …`). */}
        <div data-tool-picker="" role="group" aria-label={`Tool: ${cur?.label ?? "Select & move"}`} className={cn("flex gap-4", folded ? "items-center" : "items-start")}>
          {group("Move", "move")}
          {group("Mark", "mark")}
        </div>
        {folded ? null : (
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: m.lit }}>Tool settings</span>
            <div data-console-settings="" className="rounded-md bg-black/40 px-2 py-1"><ToolOptions tool={tool} compact /></div>
          </div>
        )}
        <span className="flex-1" />
        <div className="flex items-center gap-1 self-start pt-0.5">
          <button type="button" data-console-markup="" aria-pressed={marking} title={marking ? "Leave Mark up" : "Mark up: draw on anything on screen"} onClick={() => { play("tap"); toggleMarkup(); }}
            className="tactile inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[12px] font-semibold [&_svg]:size-4"
            style={{ borderColor: marking ? m.lit : "rgba(255,255,255,0.14)", color: m.ink, background: marking ? `color-mix(in oklab, ${m.edge} 38%, transparent)` : "rgba(0,0,0,0.35)" }}>
            <PenLine />{folded ? null : <span>{marking ? "Marking" : "Mark up"}</span>}
          </button>
          <button type="button" data-console-outputs-key="" aria-pressed={outputs} title={outputs ? "Hide the graphs above the console" : "Show the graphs above the console"} onClick={() => setConsole({ outputs: !outputs })}
            className="tactile inline-flex size-7 items-center justify-center rounded-md border [&_svg]:size-4" style={{ borderColor: outputs ? m.lit : "rgba(255,255,255,0.14)", color: m.ink, background: "rgba(0,0,0,0.35)" }}>
            <LineChart />
          </button>
          <button type="button" data-console-fold="" title={folded ? "Open the console" : "Fold the console"} onClick={() => setConsole({ folded: !folded })}
            className="tactile inline-flex size-7 items-center justify-center rounded-md border [&_svg]:size-4" style={{ borderColor: "rgba(255,255,255,0.14)", color: m.ink, background: "rgba(0,0,0,0.35)" }}>
            {folded ? <ChevronUp /> : <ChevronDown />}
          </button>
        </div>
      </div>
    </section>
  );
}
