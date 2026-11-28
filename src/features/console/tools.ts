/**
 * 🕹 CONSOLE (J, 27 Nov 2026): ONE SET OF MARK AND MOVE TOOLS.
 *
 * J: "interfaces, sites, blender files etc all should use the same system of marking, moving, dragging systems and
 * tools". The board had its tools (Select & move, Draw, Erase, Connect, Draw a space) and Mark up had its own (pen,
 * box, move, Aa). The console shows one row, and each press goes to the system that fits what is on screen:
 *
 * - on a board (an Interface, or a site's design board) a move is a real move, so Move, Draw, Connect, Erase and
 *   Space are the board's own tools;
 * - on a live site (Preview) a move is a NOTE of what moved where, so Move, Draw and Connect go to Mark up.
 * - Draw, Box and Aa only ever mark: they are Mark up's on every surface (CONSOLE3: one Draw).
 *
 * Pure (no React, no imports), so `tests/console-tools.mjs` imports it straight.
 */
export type ConsoleTool = "move" | "draw" | "box" | "words" | "connect" | "erase" | "space";
/** What is on screen: a board whose parts can really move, or a live site whose moves are notes. */
export type Where = "board" | "live";
export type Route = { system: "board" | "markup"; tool: string };

export const CONSOLE_TOOLS: { id: ConsoleTool; label: string; key: string; group: "move" | "mark" }[] = [
  { id: "move", label: "Select & move", key: "v", group: "move" },
  { id: "connect", label: "Connect two parts", key: "a", group: "move" },
  { id: "space", label: "Draw a space", key: "s", group: "move" },
  { id: "draw", label: "Draw", key: "", group: "mark" },
  { id: "box", label: "Box round it", key: "", group: "mark" },
  { id: "words", label: "Words (Aa)", key: "", group: "mark" },
  { id: "erase", label: "Erase", key: "e", group: "mark" },
];

const BOARD: Partial<Record<ConsoleTool, string>> = { move: "select", draw: "pen", connect: "arrow", erase: "erase", space: "space" };
/** Mark up's own tool ids (`markup/MarkupLayer.tsx#Tool`). */
const MARKUP: Partial<Record<ConsoleTool, string>> = { move: "move", draw: "auto", connect: "arrow", box: "area", words: "rename" };
/** Tools that only ever mark, never edit. 🕹 CONSOLE3 (J, 28 Nov 2026: "mark and markup are for some reason two
 * different things, draw i mean"): Draw is one tool, Mark up's pen, everywhere: one set of strokes, sent with Mark up's
 * Send, drawn above everything; the board's own freehand pen (its "Make real" strokes) is no longer the console's Draw. */
const MARK_ONLY: ConsoleTool[] = ["draw", "box", "words"];

export function routeTool(t: ConsoleTool, where: Where): Route {
  if (MARK_ONLY.includes(t)) return { system: "markup", tool: MARKUP[t]! };
  if (where === "live" && MARKUP[t]) return { system: "markup", tool: MARKUP[t]! };
  return { system: "board", tool: BOARD[t] ?? "select" };
}

/** Which console key is lit for the board's tool in hand (a board tool the row does not name lights nothing). */
export function consoleToolOf(boardTool: string): ConsoleTool | null {
  const hit = (Object.keys(BOARD) as ConsoleTool[]).find((k) => BOARD[k] === boardTool);
  return hit ?? null;
}

/** The console's height as a share of the window: J's red box is about the bottom sixth (measured on his drawing: 160 of 1110 workspace px; the brief said a fifth). */
export const CONSOLE_SHARE = 0.16;
export const CONSOLE_MIN = 96;
export const CONSOLE_STRIP = 40;
export const consoleHeight = (windowH: number, set: number | null) =>
  Math.round(Math.min(windowH * 0.5, Math.max(CONSOLE_MIN, set ?? windowH * CONSOLE_SHARE)));
