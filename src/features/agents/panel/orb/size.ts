/**
 * 🔆 ORB (J, 17 Nov 2026, brief handovers/open/prompt-orb-brief.md): how big a prompt is, worked out in the browser,
 * with no call to any model.
 *
 *   · `ventures(text)`: each line of the message box is its own venture (a new chat). A line that starts with
 *     spaces (Shift+Enter writes one) carries on the line above it.
 *   · `sizeRead(text)`: words, characters, estimated tokens (characters / 4) and a rough input cost.
 *   · `orbStep(read)`: which of the eight orb pictures (1 small and dim … 8 big and bright), on a log curve, so a
 *     one-line ask and a long brief are both on the scale.
 *   · `curveOf(past, now)`: where this prompt sits among this chat's past prompts.
 */

/** A rough rate for the input cost, US dollars per million input tokens. A guess for scale, shown beside the figure. */
export const RATE_PER_MTOK = 5;

export interface Venture { text: string; at: number }

/** The box's words as ventures: one per line; a line that starts with spaces carries on the one above. Empty lines go. */
export function ventures(text: string): Venture[] {
  const out: Venture[] = [];
  text.split("\n").forEach((line, i) => {
    const words = line.trim();
    if (/^[ \t]/.test(line) && out.length) {
      if (words) out[out.length - 1]!.text += ` ${words}`;
      return;
    }
    if (words) out.push({ text: words, at: i });
  });
  return out;
}

export interface SizeRead {
  words: number;
  chars: number;
  /** Characters / 4, rounded up: an estimate. */
  tokens: number;
  /** 0 … 0.5: long words, code and symbols make a prompt weigh more than its length. */
  complexity: number;
  /** Estimated input cost in US dollars at `RATE_PER_MTOK`. */
  cost: number;
}

export function sizeRead(text: string): SizeRead {
  const t = text.trim();
  const chars = t.length;
  const list = t ? t.split(/\s+/) : [];
  const words = list.length;
  const tokens = Math.ceil(chars / 4);
  const long = words ? list.filter((w) => w.length >= 9).length / words : 0;
  const symbols = chars ? (t.match(/[{}()[\]<>=/\\`$#@*_|;:]/g)?.length ?? 0) / chars : 0;
  const complexity = Math.min(0.5, long * 0.6 + symbols * 3);
  return { words, chars, tokens, complexity: Math.round(complexity * 100) / 100, cost: (tokens / 1_000_000) * RATE_PER_MTOK };
}

/** The weight the orb grows with: tokens, made heavier by complexity. */
export const weightOf = (r: SizeRead) => r.tokens * (1 + r.complexity);

/** 0 for an empty prompt, else 1 … 8 on a log curve: about 1 token is 1, about 2,000 weighted tokens is 8. */
export function orbStep(r: SizeRead): number {
  const w = weightOf(r);
  if (w <= 0) return 0;
  return Math.max(1, Math.min(8, Math.ceil((Math.log2(w + 1) * 8) / 11)));
}

/** The orb's drawn size in px for a step: 26 px at 1 … 64 px at 8, smaller when many share the column. */
export function orbPx(step: number, many = 1): number {
  const full = step ? 26 + ((step - 1) * 38) / 7 : 26;
  return Math.round(many > 1 ? Math.max(18, full * Math.max(0.45, 1 / Math.sqrt(many))) : full);
}

/** Money for a few tokens: never "$0.00". */
export function costWords(cost: number): string {
  if (cost <= 0) return "$0";
  if (cost < 0.0001) return "<$0.0001";
  if (cost < 0.01) return `$${cost.toFixed(4)}`;
  return `$${cost.toFixed(3)}`;
}

export interface Curve {
  /** Past prompts' estimated tokens, smallest first: the curve. */
  past: number[];
  /** Where this prompt sits: 0 smaller than all past, 1 bigger than all. */
  rank: number;
  /** Words for it ("bigger than 7 of your last 10"). */
  words: string;
}

export function curveOf(past: number[], now: number): Curve {
  const sorted = past.filter((n) => n > 0).sort((a, b) => a - b);
  if (!sorted.length) return { past: [], rank: 0.5, words: "your first prompt here" };
  const below = sorted.filter((n) => n < now).length;
  return { past: sorted, rank: below / sorted.length, words: `bigger than ${below} of your last ${sorted.length}` };
}

/** The frame for a step, from 🌌 ORBART's look C (sun in purple fog), 256 px. */
export const orbFrame = (step: number) => `/orb/orb-${Math.max(1, Math.min(8, step || 1))}.webp`;
