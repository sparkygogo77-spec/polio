/**
 * 🎛 CPANELBAR (coordinator 74's brief, J's presses of 8 Dec 2026): the plain rules behind the C-Panel's bottom-right
 * keys, kept free of imports so a Node test reads them with no server.
 *
 * - The keys are one grid of equal squares (J, 05:04: "a 2x2 square grid here but I wan the plus to be the bottom right
 *   and cross hair and markup both stacked above it and the iterations to the left but all boxes the same size, change
 *   the color of each icon and make them colorful"). With the Notes key stacked on the + (17:49) and Research in the grid
 *   (02:19), it is two rows of three: the top row is the crosshair, Mark up and Notes; the bottom row Research,
 *   Iterations and the +, so the + is bottom right, Iterations to its left and Notes on top of it.
 * - Iterations is one square gold key that cycles: its icon, 3, 6, 9, then the icon again (17:44: "one button that
 *   cycles its number from its icon image to the amount of iterations … the icon goes away once pressed the first time
 *   unless you cycle all the wayback around").
 * - What each of J's messages cost (20:27: "ive sent atleast 20 messages here and i need to know how much"): the
 *   coordinator's tokens spent are stamped on each message as it goes; a message cost what was spent from it to the next.
 */

export type GridCell = "gemini" | "crosshair" | "markup" | "notes" | "create" | "research" | "iterations" | "plus";

/**
 * Row by row, left to right: the + is the last (bottom right).
 * ♊ NEONFIX (J, 10 Dec 06:20: "use neon to get its evaluations on our builder … give me a button for it here inthe
 * terminal with my grid of other buttons"; 06:12: "gemini having this create from research is great … i would use the
 * button if i had it"): a new first column, Gemini's audit on top and its Create from research under it; the six keys J
 * placed keep their places.
 */
export const GRID: readonly GridCell[] = ["gemini", "crosshair", "markup", "notes", "create", "research", "iterations", "plus"];
export const GRID_COLUMNS = 4;
export const GRID_ROWS = 2;

/** Each key's own bright colour (the icon and its edge). Iterations is gold. */
export const CELL_COLOUR: Record<GridCell, string> = {
  gemini: "#5b8cff",
  create: "#ff6b6b",
  crosshair: "#ff4fa3",
  markup: "#b38cff",
  notes: "#3dffae",
  research: "#38d9ff",
  iterations: "#ffc83d",
  plus: "#ff8c42",
};

/** One square's side in px for a line `height` tall: two rows and a 2 px gap fit in it. */
export const cellSize = (height: number) => Math.max(12, Math.floor((height - 4) / GRID_ROWS));

/** The biggest a square grows, so the grid never takes the line from the words. */
export const CELL_MAX = 40;
/**
 * 📝 NOTES2 (J, 10 Dec 18:50, on three pictures of the keys: "the buttons get bigger with the prompt … so make it
 * naturally this size atleast … in between the next stage actually i dont want it any bigger than these so in between
 * the two sizes"): the keys keep one size whatever the words do: between their two-line (22 px) and three-line (30 px)
 * sizes. They no longer grow with the line (♊ NEONFIX's fill).
 * 📝 NOTES3 (J, 11 Dec 00:09: "the icons get way too big they should be like stage 2 and no further"): stage 2, 22 px.
 */
export const KEY_SIZE = 22;
/** One square's side in the line's grid: always KEY_SIZE (the arguments are kept for the callers). */
export const fillSize = (_height: number, _rowHeight: number) => KEY_SIZE;

/** The Iterations key's turns: 0 is its icon. */
export const ITER_CYCLE = [0, 3, 6, 9] as const;
export type IterN = (typeof ITER_CYCLE)[number];
/** The count after a press. */
export const nextIter = (n: number): IterN => {
  const at = ITER_CYCLE.indexOf(n as IterN);
  return ITER_CYCLE[(at + 1) % ITER_CYCLE.length]!;
};

/** The Iterations key's six looks for J's round (`polio.iterlook`), from close to bold. */
export const ITER_LOOKS = [
  { id: "i1", name: "Flat gold" },
  { id: "i2", name: "Gold bevel" },
  { id: "i3", name: "Gold outline glow" },
  { id: "i4", name: "Gold coin" },
  { id: "i5", name: "Dark with gold count" },
  { id: "i6", name: "Gold with pips" },
] as const;
export type IterLook = (typeof ITER_LOOKS)[number]["id"];
export const ITER_LOOK_KEY = "polio.iterlook";
export const isIterLook = (v: unknown): v is IterLook => ITER_LOOKS.some((l) => l.id === v);

/** A line J sent, with the coordinator's tokens spent at the moment it went (absent on lines from before this). */
export interface CostLine { at: string; to: string; spent?: number }

/**
 * Per line (same order), the tokens the coordinator spent from that message to J's next one to the same coordinator,
 * or to `spentNow` for the newest; null where the line carries no stamp.
 */
export function messageCosts(lines: readonly CostLine[], spentNow: number | null): (number | null)[] {
  return lines.map((l, i) => {
    if (typeof l.spent !== "number") return null;
    const next = lines.slice(i + 1).find((x) => x.to === l.to && typeof x.spent === "number");
    const end = next ? next.spent! : spentNow;
    return typeof end === "number" ? Math.max(0, end - l.spent) : null;
  });
}

/** Dollars at `ratePerMTok` for `tokens`, as J reads it: "$0.42", "$3.10", "<$0.01". */
export function dollars(tokens: number, ratePerMTok: number): string {
  const d = (tokens / 1_000_000) * ratePerMTok;
  if (d > 0 && d < 0.01) return "<$0.01";
  return `$${d.toFixed(2)}`;
}

/** J's notes numbered by their place now: 1, 2, 3 …; a note taken out moves the rest up (20:27). */
export const numberNotes = <T,>(notes: readonly T[]): { n: number; note: T }[] => notes.map((note, i) => ({ n: i + 1, note }));
