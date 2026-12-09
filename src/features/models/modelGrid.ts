/**
 * 🦖 MODELGRID (J, 8 Dec 2026 20:05: "when i click add turn the existing right side model view grid into a grid of models
 * that we dont have only … single icon button clone existing models on each ones cards … remove the box they are in …
 * a row of buttons aligned in a row underneath each for its close clone and other button settings … allow me to resize
 * EVERY box"; 20:21: "make these icons instead different for every model/ iteration on the board, single icon buttons";
 * "i want a ridiculous size to be able to send … this could be a bigger dinosaur cmon").
 *
 * Pure and import-free, so tests/modelgrid.mjs reads it with no page: which models the sandbox does not have yet, the
 * one glyph each model on the board wears, the giant size scale of the Size slider, and a box's kept size.
 */

/** A creature of the model list, only what the grid needs (simStudio's SwapCreature fits). */
export type GridCreature = { id: string; name: string; choices: { path: string }[] };

/** The creatures none of whose takes stands in the sandbox now: what Add offers. */
export function missingModels<T extends GridCreature>(all: readonly T[], memberPaths: readonly string[]): T[] {
  const have = new Set(memberPaths.filter(Boolean));
  return all.filter((c) => !c.choices.some((x) => have.has(x.path)));
}

/** One glyph per model on the board: the nth member wears the nth, so two takes of one animal never look alike. */
export const GLYPHS = ["◆", "●", "▲", "■", "★", "✚", "⬟", "⬢", "◐", "✦", "♦", "♠", "♣", "♥", "☀", "☾", "⚑", "✿", "❖", "⬤"] as const;
/** Hues to go with the glyphs (a second member of the same glyph after 20 gets another hue). */
const HUES = [196, 32, 128, 280, 0, 54, 168, 312, 220, 90];
export function memberGlyph(i: number): { glyph: string; colour: string } {
  const n = Math.max(0, Math.floor(i));
  const hue = HUES[(n + Math.floor(n / GLYPHS.length)) % HUES.length]!;
  return { glyph: GLYPHS[n % GLYPHS.length]!, colour: `hsl(${hue} 90% 62%)` };
}

/**
 * The Size slider's scale: a log scale from a quarter to SIZE_MAX times, so the small end keeps its fine steps and the
 * far end is a real giant (J: "a ridiculous size"). The slider runs 0..SLIDER_STEPS.
 */
export const SIZE_MIN = 0.25;
export const SIZE_MAX = 100;
export const SLIDER_STEPS = 1000;
export function sizeFromSlider(p: number): number {
  const t = Math.min(1, Math.max(0, p / SLIDER_STEPS));
  const v = SIZE_MIN * Math.pow(SIZE_MAX / SIZE_MIN, t);
  return v < 10 ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10;
}
export function sliderFromSize(v: number): number {
  const x = Math.min(SIZE_MAX, Math.max(SIZE_MIN, v || 1));
  return Math.round((Math.log(x / SIZE_MIN) / Math.log(SIZE_MAX / SIZE_MIN)) * SLIDER_STEPS);
}
/** "1.00×", "12.5×", "100×". */
export function sizeWords(v: number): string {
  return v < 10 ? `${v.toFixed(2)}×` : v < 100 ? `${v.toFixed(1)}×` : `${Math.round(v)}×`;
}

/** A box J resized: kept at once (no Confirm), clamped so it never leaves the screen or folds to nothing. */
export type BoxSize = { w: number; h: number | null };
export const BOX_MIN_W = 200, BOX_MAX_W = 900, BOX_MIN_H = 160;
export function clampBox(b: BoxSize, screenH = 4000): BoxSize {
  const w = Math.round(Math.min(BOX_MAX_W, Math.max(BOX_MIN_W, b.w)));
  const h = b.h === null ? null : Math.round(Math.min(Math.max(BOX_MIN_H, screenH - 40), Math.max(BOX_MIN_H, b.h)));
  return { w, h };
}
export const boxKey = (id: string) => `polio.box.${id}`;
export function readBox(id: string, fallback: BoxSize, store?: { getItem(k: string): string | null } | null): BoxSize {
  try {
    const raw = (store ?? (typeof localStorage !== "undefined" ? localStorage : null))?.getItem(boxKey(id));
    if (!raw) return fallback;
    const v = JSON.parse(raw) as Partial<BoxSize>;
    if (typeof v.w !== "number") return fallback;
    return clampBox({ w: v.w, h: typeof v.h === "number" ? v.h : null });
  } catch { return fallback; }
}
export function saveBox(id: string, b: BoxSize, store?: { setItem(k: string, v: string): void } | null): void {
  try { (store ?? (typeof localStorage !== "undefined" ? localStorage : null))?.setItem(boxKey(id), JSON.stringify(clampBox(b))); } catch { /* full or private: the size holds for this visit */ }
}
