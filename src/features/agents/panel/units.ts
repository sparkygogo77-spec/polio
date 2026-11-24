/**
 * QUOTE, part C: the pure side of a value with its unit (ValueUnit.tsx draws it): parts, the context window, tokens.
 */
export interface ValuePart { kind: "value"; field: string; value: number | string; unit?: string; shown: string; title?: string; onPress?: () => void }
export interface WordPart { kind: "words"; text: string }
export type TextPart = ValuePart | WordPart;

/* ---------------------------------------------------------------- the context window, in tokens */

const WINDOWS = [8_000, 16_000, 32_000, 64_000, 100_000, 128_000, 200_000, 400_000, 500_000, 1_000_000, 2_000_000];
/** The whole window from tokens used and the share: `contextTokens / contextPct`, rounded to the nearest known window. */
export function windowOf(tokens: number, pct: number): number | null {
  if (!(tokens > 0) || !(pct > 0)) return null;
  const whole = tokens / (pct / 100);
  return WINDOWS.reduce((best, w) => (Math.abs(Math.log(w / whole)) < Math.abs(Math.log(best / whole)) ? w : best), WINDOWS[0]!);
}
/** 131000 → "131k", 1000000 → "1M". */
export function tokensWord(n: number): string {
  if (n >= 1_000_000) { const m = n / 1_000_000; return `${Number.isInteger(m) ? m : m.toFixed(1)}M`; }
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(Math.round(n));
}

export const UNIT_KEY = "polio.agents.contextUnit";
export type ContextUnit = "pct" | "tokens";
export const readUnit = (): ContextUnit => { try { return localStorage.getItem(UNIT_KEY) === "tokens" ? "tokens" : "pct"; } catch { return "pct"; } };
export const keepUnit = (u: ContextUnit) => { try { localStorage.setItem(UNIT_KEY, u); } catch { /* this visit only */ } };

/** What the steps number counts (the hooks' PostToolUse: one per tool call that went through). */
export const STEPS_MEANS = "Steps: its tool calls so far (reads, edits, commands). A call that failed is not counted.";
/** What the budget number is: the kit's, a nudge to hand over, never a stop. */
export const budgetMeans = (steps: number, budget: number): string =>
  `Its kit's step budget: a nudge to hand over, not a stop.${steps > budget ? ` ${steps - budget} over.` : ` ${budget - steps} left.`}`;

export interface StepFields { steps?: number; budget?: number; contextPct?: number; contextTokens?: number }
/**
 * "52/40 steps · 63% context" as parts. `unit` "tokens" shows the context as "131k / 1M" when the row has its tokens;
 * `onFlip` makes the context value a press that switches. A row without the fields gives no parts.
 */
export function stepParts(x: StepFields, unit: ContextUnit = "pct", onFlip?: () => void): TextPart[] {
  const out: TextPart[] = [];
  const steps = typeof x.steps === "number" ? x.steps : null, budget = typeof x.budget === "number" && x.budget > 0 ? x.budget : null;
  const pct = typeof x.contextPct === "number" ? Math.round(x.contextPct) : null;
  if (steps !== null) {
    /* 🪪 CARD mark 5 ("feels very inaccurate"): each number says what it counts. */
    out.push({ kind: "value", field: "steps", value: steps, shown: String(steps), title: STEPS_MEANS });
    if (budget) out.push({ kind: "words", text: "/" }, { kind: "value", field: "budget", value: budget, shown: String(budget), title: budgetMeans(steps, budget) });
    out.push({ kind: "words", text: " steps" });
  }
  if (pct !== null) {
    if (out.length) out.push({ kind: "words", text: " · " });
    const tokens = typeof x.contextTokens === "number" ? x.contextTokens : null;
    const win = tokens !== null ? windowOf(tokens, x.contextPct!) : null;
    const flip = win ? onFlip : undefined;
    if (unit === "tokens" && tokens !== null && win) out.push({ kind: "value", field: "contextTokens", value: tokens, unit: "tokens", shown: `${tokensWord(tokens)} / ${tokensWord(win)}`, title: "Context used, in tokens of the whole window. Press for percent.", onPress: flip });
    else out.push({ kind: "value", field: "contextPct", value: pct, unit: "%", shown: `${pct}%`, title: win ? `Context: how much of its ${tokensWord(win)} window it holds now, read from its last request (not from its steps). Press for tokens.` : undefined, onPress: flip });
    out.push({ kind: "words", text: " context" });
  }
  return out;
}
export const partsText = (parts: TextPart[]) => parts.map((p) => (p.kind === "words" ? p.text : p.shown)).join("");
