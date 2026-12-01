/**
 * 🏮 LANTERNWALL part 3 (J, 1 Dec 2026): "Give me new card types, I don't like the pink; give me control over the
 * roundedness of the cards and the grid size on a very incremental slider."
 *
 * How the Models cards look: one of four styles (none pink; Glass is the default), their corner roundness and the
 * grid's card size, each slider in 1 px steps, kept in this browser for this person. Import-free (tests load it in Node).
 */
export const CARD_STYLES = [
  { id: "glass", label: "Glass", hint: "Thin edge, a dark glass card, the name under the picture" },
  { id: "poster", label: "Poster", hint: "The picture fills the card; the name sits on it at the bottom" },
  { id: "lamp", label: "Lamp", hint: "The model stands in a warm lantern glow; the edge lights on hover" },
  { id: "bare", label: "Bare", hint: "No card at all: the model and its name on the nebula" },
] as const;
export type CardStyle = (typeof CARD_STYLES)[number]["id"];
export type CardLook = { style: CardStyle; round: number; size: number };

export const ROUND = { min: 0, max: 40, step: 1 } as const;
export const SIZE = { min: 140, max: 520, step: 1 } as const;
export const LOOK_DEFAULT: CardLook = { style: "glass", round: 14, size: 260 };
export const LOOK_KEY = "polio.lanterns.cardLook";

const clamp = (n: unknown, lo: number, hi: number, d: number) => (typeof n === "number" && Number.isFinite(n) ? Math.round(Math.min(hi, Math.max(lo, n))) : d);

/** A saved look, read strictly: anything unknown falls back to the default for that one setting. */
export function readLook(text: string | null | undefined): CardLook {
  let v: Partial<CardLook> = {};
  try { v = (JSON.parse(text ?? "{}") ?? {}) as Partial<CardLook>; } catch { /* the default */ }
  const style = CARD_STYLES.some((s) => s.id === v.style) ? (v.style as CardStyle) : LOOK_DEFAULT.style;
  return { style, round: clamp(v.round, ROUND.min, ROUND.max, LOOK_DEFAULT.round), size: clamp(v.size, SIZE.min, SIZE.max, LOOK_DEFAULT.size) };
}

/** The lantern's warm amber: the cards' one accent now (the pink stripe is gone). */
export const LAMP = "#ffb454";
