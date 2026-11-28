"use client";
/**
 * 🕹 CONSOLE: the pieces a console is made of. The console along the bottom lays them out in its groups; a New console
 * (`Boxes.tsx`) holds whichever J drags into it. Each piece is the same live control wherever it sits: a tool key takes
 * the same tool up, the settings are the tool's own, a graph reads the same feed.
 *
 * Piece ids: `tool:<ConsoleTool>`, `settings`, `markup`, `out:<OutputId>`.
 */
import * as React from "react";
import { Eraser, Link, MousePointer2, PenLine, Pencil, Square, TriangleDashed, Type } from "lucide-react";
import { cn } from "@/core/lib/cn";
import { play } from "@/core/audio/engine";
import { useStudio, type Tool } from "@/features/studio/board/store";
import { ToolOptions } from "@/features/studio/toolOptions";
import { openMarkup, toggleMarkup, useMarkup } from "@/features/markup/store";
import { CONSOLE_TOOLS, consoleToolOf, routeTool, type ConsoleTool } from "./tools";
import { useConsole, useMarkPick, type ConsoleLook } from "./store";
import { OUTPUTS, OutputCard, type OutputId } from "./Outputs";
import { dragPiece } from "./drag";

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
export const useMaterial = () => MATERIAL[useConsole((s) => s.look)];

/** Every piece, in the order the console along the bottom lays them out. */
export const ALL_PIECES: string[] = [...CONSOLE_TOOLS.map((t) => `tool:${t.id}`), "settings", "markup", ...OUTPUTS.map((o) => `out:${o}`)];
export const pieceName = (p: string) =>
  p.startsWith("tool:") ? CONSOLE_TOOLS.find((t) => `tool:${t.id}` === p)?.label ?? p
    : p === "settings" ? "Tool settings" : p === "markup" ? "Mark up" : p === "out:context" ? "Chats' context" : p === "out:merges" ? "Merges" : p === "out:checks" ? "Checks for you" : p;

const keyStyle = (m: (typeof MATERIAL)[ConsoleLook], lit: boolean): React.CSSProperties => ({
  borderColor: lit ? m.lit : "rgba(255,255,255,0.14)", color: lit ? "#fff" : m.ink,
  background: lit ? `color-mix(in oklab, ${m.edge} 38%, transparent)` : "rgba(0,0,0,0.35)", boxShadow: lit ? `0 0 10px ${m.edge}` : undefined,
});

/** One tool key: the press goes to the board or to Mark up by what is on screen (`tools.ts#routeTool`). */
export function ToolKey({ id, small }: { id: ConsoleTool; small?: boolean }) {
  const m = useMaterial();
  const mode = useStudio((s) => s.mode);
  const tool = useStudio((s) => s.tool);
  const marking = useMarkup((s) => s.on);
  const picked = useMarkPick((s) => s.tool);
  const t = CONSOLE_TOOLS.find((x) => x.id === id)!;
  const Icon = ICON[id];
  const where = mode === "preview" ? "live" : "board";
  const r = routeTool(id, where);
  const lit = marking ? picked === id : consoleToolOf(tool) === id;
  const press = () => {
    play("tap");
    if (r.system === "board") { useStudio.getState().setTool(r.tool as Tool); useMarkPick.setState({ tool: null }); return; }
    /* A mark: Mark up opens with that tool. Its own tool row listens for `console:mark-tool` once 🧩 COLLAGE's Mark up
       work is in (handovers/open/console.md). */
    openMarkup(); useMarkPick.setState({ tool: id });
    window.dispatchEvent(new CustomEvent("console:mark-tool", { detail: r.tool }));
  };
  return (
    <button
      type="button"
      data-console-tool={id}
      data-console-route={`${r.system}:${r.tool}`}
      aria-pressed={lit}
      draggable
      onDragStart={(e) => dragPiece(e, `tool:${id}`)}
      title={`${t.label}${t.key ? ` (${t.key.toUpperCase()})` : ""}${r.system === "markup" ? where === "live" ? ": a note of it, the live site is not changed" : ": a mark, nothing is changed" : ""}`}
      onClick={press}
      className={cn("tactile inline-flex items-center gap-1.5 rounded-md border px-2 font-semibold [&_svg]:size-4", small ? "h-7" : "h-8 text-[12px]")}
      style={keyStyle(m, lit)}
    >
      <Icon />
      {small ? null : <span>{t.label}</span>}
    </button>
  );
}

export function MarkupKey({ small }: { small?: boolean }) {
  const m = useMaterial();
  const marking = useMarkup((s) => s.on);
  return (
    <button type="button" data-console-markup="" aria-pressed={marking} draggable onDragStart={(e) => dragPiece(e, "markup")}
      title={marking ? "Leave Mark up" : "Mark up: draw on anything on screen"} onClick={() => { play("tap"); toggleMarkup(); }}
      className="tactile inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 text-[12px] font-semibold [&_svg]:size-4" style={keyStyle(m, marking)}>
      <PenLine />{small ? null : <span>{marking ? "Marking" : "Mark up"}</span>}
    </button>
  );
}

export function SettingsPiece() {
  const tool = useStudio((s) => s.tool);
  return (
    <div data-console-settings="" draggable onDragStart={(e) => dragPiece(e, "settings")} title="The tool's own settings (drag into a New console to keep them there)"
      className="min-h-7 rounded-md bg-black/40 px-2 py-1">
      <ToolOptions tool={tool} compact />
    </div>
  );
}

/** Any piece by its id, as a New console draws it. */
export function Piece({ id }: { id: string }) {
  if (id.startsWith("tool:")) return <ToolKey id={id.slice(5) as ConsoleTool} />;
  if (id === "settings") return <SettingsPiece />;
  if (id === "markup") return <MarkupKey />;
  if (id.startsWith("out:")) return <OutputCard id={id.slice(4) as OutputId} />;
  return null;
}
