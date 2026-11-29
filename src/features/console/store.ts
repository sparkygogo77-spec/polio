"use client";
/**
 * 🕹 CONSOLE: the console's own settings, kept per browser: the height J dragged it to, whether it is folded, whether
 * the outputs above it show, and its material (the look J picks from the picture round).
 */
import { create } from "zustand";
import { PICKED, pickedOnce } from "@/features/agents/picks";

export type ConsoleLook = "copper" | "ice" | "ruby";
export const LOOKS: ConsoleLook[] = ["copper", "ice", "ruby"];
const KEY = "polio:console";

/**
 * 🕹 CONSOLE Part 2 (J, 28 Nov 2026: "I need a way to kind of create this box before it is placed here on the surface of
 * the board or as a completely new creation I can start dragging relevant pieces into immediately"): a console made
 * with New console. It starts empty and floating; pieces (`pieces.tsx`) are dragged into it; it can be placed along
 * the bottom (it becomes the console there), on the board's surface (it scrolls with the board), or left floating.
 */
export type BoxPlace = "free" | "bottom" | "board";
export type ConsoleBox = { id: string; name: string; pieces: string[]; place: BoxPlace; x: number; y: number; w: number; h: number };
type Kept = { height: number | null; folded: boolean; outputs: boolean; look: ConsoleLook; boxes: ConsoleBox[] };
const read = (): Kept => {
  const base: Kept = { height: null, folded: false, outputs: true, look: "ruby", boxes: [] };
  if (typeof window === "undefined") return base;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Kept> | null;
    /* 🕹 CONSOLE3 P3.1: the Merges and Checks graphs are gone; a box saved with them keeps its other pieces. */
    const boxes = Array.isArray(v?.boxes) ? v.boxes.map((b) => ({ ...b, pieces: (b.pieces ?? []).filter((p) => p !== "out:merges" && p !== "out:checks") })) : [];
    const look = pickedOnce("console-look") ? PICKED["console-look"] : LOOKS.includes(v?.look as ConsoleLook) ? (v?.look as ConsoleLook) : "ruby";
    if (v && look !== v.look) localStorage.setItem(KEY, JSON.stringify({ ...v, look }));
    return v ? { ...base, ...v, boxes, look } : base;
  } catch { return base; }
};

/* The first paint is the server's (no storage there), so what this browser kept is read once the page has woken up:
   React does not repaint an attribute that differs on waking, so reading it at load left the server's copper. */
export const useConsole = create<Kept>(() => ({ height: null, folded: false, outputs: true, look: "ruby", boxes: [] }));
let woke = false;
export const wakeConsole = () => { if (woke) return; woke = true; useConsole.setState(read()); };
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(useConsole.getState())); } catch { /* private window */ } };
export const setConsole = (p: Partial<Kept>) => { useConsole.setState(p); keep(); };

/* ------------------------------------------------------------ New console boxes */
const patchBox = (id: string, f: (b: ConsoleBox) => ConsoleBox) => setConsole({ boxes: useConsole.getState().boxes.map((b) => (b.id === id ? f(b) : b)) });
/** An empty console, floating in the middle of the window, ready for pieces. Returns its id. */
export function newBox(): string {
  const boxes = useConsole.getState().boxes;
  const n = boxes.length + 1;
  const w = 420, h = 180;
  const x = typeof window === "undefined" ? 200 : Math.round((window.innerWidth - w) / 2 + (n - 1) * 24);
  const y = typeof window === "undefined" ? 160 : Math.round(window.innerHeight * 0.3 + (n - 1) * 24);
  const id = `c${Date.now().toString(36)}`;
  setConsole({ boxes: [...boxes, { id, name: `Console ${n}`, pieces: [], place: "free", x, y, w, h }] });
  return id;
}
export const moveBox = (id: string, p: Partial<Pick<ConsoleBox, "x" | "y" | "w" | "h">>) => patchBox(id, (b) => ({ ...b, ...p }));
/** A piece dropped in: taken out of wherever else it was in this box, put at `at` (the end by default). */
export const putPiece = (id: string, piece: string, at?: number) => patchBox(id, (b) => {
  const rest = b.pieces.filter((p) => p !== piece);
  const i = at == null ? rest.length : Math.max(0, Math.min(rest.length, at));
  return { ...b, pieces: [...rest.slice(0, i), piece, ...rest.slice(i)] };
});
export const takePiece = (id: string, piece: string) => patchBox(id, (b) => ({ ...b, pieces: b.pieces.filter((p) => p !== piece) }));
/** Placed along the bottom it becomes the console there; only one can be, so any other goes back to floating. */
export const placeBox = (id: string, place: BoxPlace, at?: { x: number; y: number }) => setConsole({
  boxes: useConsole.getState().boxes.map((b) => (b.id === id ? { ...b, place, ...(at ?? {}) } : place === "bottom" && b.place === "bottom" ? { ...b, place: "free" } : b)),
});
export const removeBox = (id: string) => setConsole({ boxes: useConsole.getState().boxes.filter((b) => b.id !== id) });

/** The Mark up tool last pressed from any console (lit while Mark up is on). */
export const useMarkPick = create<{ tool: string | null }>(() => ({ tool: null }));
