/**
 * 📊 STATUSLINE part 1 (J, 28 Nov: "Why do they say 0/5 turns … i need to know how deep the chats are … can we mix that
 * analytic of steps taken essentially being around 1 million tokens per 10 steps used by the kit?"): how deep a chat is,
 * in one place, true.
 *
 * Three readings, each honest:
 *  - steps against its kit's budget (the hooks count every tool call);
 *  - tokens re-read: what the Helper summed from the chat's own file when it has it, else about 100k a step (J's "1
 *    million per 10 steps", which the kit chats bear out);
 *  - how full its context is. The hooks used to divide by 1,000,000, the model's hard limit, so a lane at 220k read
 *    22% while it told the coordinator "my context is over 50%". The app compacts an Opus 5.5 chat well before that: in
 *    21 compactions on this PC none came below 206k and half came by 244k. FULL_AT is where a chat is "full" for J:
 *    400k, so 50% is the 200k where the app may start compacting it, and 220k reads 55%, what the chat itself says.
 *
 * Pure: no React, so the test reads it without a browser.
 */
export const FULL_AT = 400_000;
/** J's rule of thumb: one step re-reads about 100k tokens (1M per 10 steps). */
export const PER_STEP = 100_000;

export interface Depth {
  steps: number | null; budget: number | null;
  /** 0..1+ of the kit's budget; null without a budget. */
  stepFill: number | null;
  /** 0..1+ of FULL_AT; null when the row has no context. */
  ctxFill: number | null;
  /** Tokens re-read so far, and whether that is the Helper's own sum or the per-step guess. */
  reread: number | null; guessed: boolean;
  /** The deeper of the two fills: what one number says. */
  fill: number | null;
}

type Row = { steps?: number; budget?: number; contextTokens?: number; contextPct?: number };

/** A row's context fill. From its tokens when it has them (a row written before the fix still reads true). */
export function ctxFillOf(row: Row): number | null {
  if (typeof row.contextTokens === "number" && row.contextTokens > 0) return row.contextTokens / FULL_AT;
  if (typeof row.contextPct === "number") return (row.contextPct / 100) * (1_000_000 / FULL_AT);
  return null;
}

export function depthOf(row: Row, spentTotal: number | null = null): Depth {
  const steps = typeof row.steps === "number" ? row.steps : null;
  const budget = typeof row.budget === "number" && row.budget > 0 ? row.budget : null;
  const stepFill = steps !== null && budget ? steps / budget : null;
  const ctxFill = ctxFillOf(row);
  const guessed = !(typeof spentTotal === "number" && spentTotal > 0);
  const reread = !guessed ? spentTotal : steps !== null ? steps * PER_STEP : null;
  const fills = [stepFill, ctxFill].filter((f): f is number => f !== null);
  return { steps, budget, stepFill, ctxFill, reread, guessed, fill: fills.length ? Math.max(...fills) : null };
}

export const pct = (f: number | null): string => (f === null ? "" : `${Math.round(f * 100)}%`);
export const big = (n: number | null): string => (n === null ? "" : n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : `${Math.round(n / 1000)}k`);

/** The whole depth in words, for hover and for screen readers. */
export function depthWords(d: Depth): string {
  return [
    d.steps !== null ? (d.budget ? `${d.steps} of its ${d.budget} steps` : `${d.steps} steps`) : "",
    d.reread !== null ? `${d.guessed ? "about " : ""}${big(d.reread)} tokens re-read` : "",
    d.ctxFill !== null ? `context ${pct(d.ctxFill)} full (full = ${big(FULL_AT)}, where the app starts compacting)` : "",
  ].filter(Boolean).join(" · ");
}

/** How deep, as a tone: plain under half, amber past half, red past full. */
export const depthTone = (f: number | null): "plain" | "warn" | "need" => (f === null || f < 0.5 ? "plain" : f < 1 ? "warn" : "need");

/** The looks of J's picture round `statusline-1` (`polio.depthlook`); "a" until he picks. */
export type DepthLook = "a" | "b" | "c" | "d" | "e";
export const DEPTH_LOOKS: readonly DepthLook[] = ["a", "b", "c", "d", "e"];
export const DEPTH_KEY = "polio.depthlook";
export const readDepthLook = (): DepthLook => { try { const v = localStorage.getItem(DEPTH_KEY) as DepthLook | null; return v && DEPTH_LOOKS.includes(v) ? v : "a"; } catch { return "a"; } };
