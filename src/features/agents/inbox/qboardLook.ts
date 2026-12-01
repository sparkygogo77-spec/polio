/**
 * 🔠 QBOARD (J, 1 Dec 2026 ~19:35: "Give me a font size button and a customisation panel for the questions board; I don't
 * like reading it currently, too many words on small font").
 *
 * How the Questions board reads, J's own way, kept in this browser: the text size (A− / A+), the line spacing, compact or
 * roomy cards, whether What / Why / How stand open or fold behind "more", and whether the answered ones show at all.
 * Plain data and sums only (no imports), so `tests/qboard.mjs` runs it in Node.
 */

export type Spacing = "tight" | "normal" | "loose";
export type Density = "compact" | "roomy";
export type Detail = "question" | "full";

export interface BoardLook {
  /** Text size, 1 = the old board's 12 px body. */
  size: number;
  spacing: Spacing;
  density: Density;
  /** "question": the question and short option labels, What / Why / How behind "more"; "full": all of it open. */
  detail: Detail;
  hideAnswered: boolean;
}

export const LOOK_KEY = "polio.qboard.look";
export const SIZE_MIN = 0.9;
export const SIZE_MAX = 1.8;
export const SIZE_STEP = 0.1;
/** Bigger than before (J: "small font") and only the question showing (J: "too many words"). */
export const DEFAULT_LOOK: BoardLook = { size: 1.2, spacing: "normal", density: "roomy", detail: "question", hideAnswered: true };

const round1 = (n: number) => Math.round(n * 10) / 10;
export const clampSize = (n: number): number => (Number.isFinite(n) ? round1(Math.min(SIZE_MAX, Math.max(SIZE_MIN, n))) : DEFAULT_LOOK.size);
/** One A− (by −1) or A+ (by +1) press. */
export const stepSize = (size: number, by: number): number => clampSize(size + by * SIZE_STEP);
export const sizePercent = (size: number): string => `${Math.round(clampSize(size) * 100)}%`;

/** A saved look read back: anything missing or wrong falls back to the default, one field at a time. */
export function cleanLook(raw: unknown): BoardLook {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    size: typeof r.size === "number" ? clampSize(r.size) : DEFAULT_LOOK.size,
    spacing: r.spacing === "tight" || r.spacing === "loose" || r.spacing === "normal" ? r.spacing : DEFAULT_LOOK.spacing,
    density: r.density === "compact" || r.density === "roomy" ? r.density : DEFAULT_LOOK.density,
    detail: r.detail === "full" || r.detail === "question" ? r.detail : DEFAULT_LOOK.detail,
    hideAnswered: typeof r.hideAnswered === "boolean" ? r.hideAnswered : DEFAULT_LOOK.hideAnswered,
  };
}

export const parseLook = (text: string | null): BoardLook => {
  if (!text) return { ...DEFAULT_LOOK };
  try { return cleanLook(JSON.parse(text)); } catch { return { ...DEFAULT_LOOK }; }
};

/** The numbers a card draws with: `fs(12)` is a 12 px size at J's text size; `line` the line height; `pad`/`gap` the card's room. */
export interface LookSizes { fs: (px: number) => number; line: number; pad: string; gap: number; rowH: number }
export function sizesOf(look: BoardLook): LookSizes {
  const s = clampSize(look.size);
  const line = look.spacing === "tight" ? 1.2 : look.spacing === "loose" ? 1.6 : 1.4;
  const roomy = look.density === "roomy";
  return {
    fs: (px: number) => Math.round(px * s * 10) / 10,
    line,
    pad: roomy ? `${Math.round(13 * s)}px ${Math.round(15 * s)}px` : `${Math.round(7 * s)}px ${Math.round(9 * s)}px`,
    gap: Math.round((roomy ? 10 : 5) * s),
    /* Every option row one height (VERDICT 3), scaled with the text. */
    rowH: Math.round((roomy ? 52 : 36) * s),
  };
}

/** 🔠 QBOARD 2: how much bigger than the default J has set the text, for places that scale as a whole (`zoom`): 1 at the default. */
export const textZoom = (look: BoardLook): number => Math.round((clampSize(look.size) / DEFAULT_LOOK.size) * 100) / 100;
