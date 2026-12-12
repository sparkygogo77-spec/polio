/**
 * 🪭 KEYFAN: what a choice does to the prompt's words. Plain strings in and out (no React, no DOM).
 *
 * A choice is written with the chips the prompt already has, so Send needs nothing new:
 *   Iterations · Gemini        `[iterations 3] [nano banana]`   (Gemini is always Neon)
 *   Iterations · Opus · low    `[iterations 3]` and the line's `[model Opus low]`
 *   Research   · Gemini        `[research] on Gemini (Neon)`
 *   Research   · Opus · low    `[research]` and the line's `[model Opus low]`
 *
 * The coordinator's line takes a chip out whole when a change starts or ends inside it (`healTokens`), and two chips
 * share their brackets. So each change goes in two steps: the old words become one mark no chip has, then the mark
 * becomes the new words. `plan` gives every step in order.
 */
import { NANO_TOKEN, RESEARCH_TOKEN, iterToken, modelToken, tokensIn } from "../panel/inlineTokens.ts";

export type FanKind = "research" | "iterations";
export type Maker = { by: "gemini" } | { by: "claude"; model: string; effort: string };
export interface Step { text: string; caret: number }

export const ON_GEMINI = " on Gemini (Neon)";
const MARK = "\u2060";

const chipOf = (text: string, kind: FanKind) => tokensIn(text).find((t) => t.kind === kind);
const lineAround = (text: string, at: number) => { const a = text.lastIndexOf("\n", at - 1) + 1, b = text.indexOf("\n", at); return { a, b: b < 0 ? text.length : b }; };
const modelOn = (text: string, at: number) => { const { a, b } = lineAround(text, at); return tokensIn(text).find((t) => t.kind === "model" && t.at >= a && t.at < b); };

/** Who the prompt's Research or Iterations goes to now: null when the key is off or no one is chosen. */
export function makerIn(text: string, kind: FanKind): Maker | null {
  const chip = chipOf(text, kind);
  if (!chip) return null;
  if (kind === "research" ? text.startsWith(ON_GEMINI, chip.at + chip.raw.length) : text.includes(NANO_TOKEN)) return { by: "gemini" };
  const m = modelOn(text, chip.at);
  return m && m.kind === "model" ? { by: "claude", model: m.model, effort: m.effort } : null;
}

/**
 * The steps that set `kind` to `maker` (`count` takes when Iterations is not on yet), or take it off (null).
 * `ours` is the model chip a choice here put in: only that one is taken back, never one J picked himself, and not
 * while the other key still runs on it.
 */
export function plan(text0: string, caret0: number, kind: FanKind, maker: Maker | null, { count = 3, ours = null }: { count?: number; ours?: string | null } = {}): Step[] {
  let text = text0, caret = Math.max(0, Math.min(text0.length, caret0));
  const steps: Step[] = [];
  const swap = (a: number, b: number, words: string, caretAfter = false) => {
    const before = text.slice(0, a), after = text.slice(b);
    const move = (len: number) => (caretAfter || (caret > a && caret < b) ? a + len : caret >= b && caret > a ? caret + len - (b - a) : caret);
    const c1 = move(1), c2 = move(words.length);
    steps.push({ text: before + MARK + after, caret: c1 }, { text: before + words + after, caret: c2 });
    text = before + words + after; caret = c2;
  };
  /** A chip out, with one space beside it. */
  const drop = (at: number, len: number) => {
    let a = at, b = at + len;
    if (text[b] === " ") b++; else if (a > 0 && text[a - 1] === " ") a--;
    swap(a, b, "");
  };
  const other: FanKind = kind === "research" ? "iterations" : "research";

  if (maker && !chipOf(text, kind)) {
    const lead = caret > 0 && !/\s/.test(text[caret - 1]!) ? " " : "", tail = caret < text.length && !/\s/.test(text[caret]!) ? " " : "";
    swap(caret, caret, lead + (kind === "research" ? RESEARCH_TOKEN : iterToken(count)) + tail, true);
  }
  const chip = chipOf(text, kind);
  if (!chip) return steps;
  const gemini = maker?.by === "gemini";

  /* Gemini's words or chip: in right after the key's own chip, out when it is not Gemini's any more. */
  const end = chip.at + chip.raw.length;
  if (kind === "research") {
    const has = text.startsWith(ON_GEMINI, end);
    if (gemini && !has) swap(end, end, ON_GEMINI, caret === end || caret === end + 1);
    else if (!gemini && has) swap(end, end + ON_GEMINI.length, "");
  } else {
    const at = text.indexOf(NANO_TOKEN);
    if (gemini && at < 0) swap(end, end, ` ${NANO_TOKEN}`, caret === end || caret === end + 1);
    else if (!gemini && at >= 0) drop(at, NANO_TOKEN.length);
  }

  const own = chipOf(text, kind)!;
  const had = modelOn(text, own.at);
  if (maker?.by === "claude") {
    const want = modelToken(maker.model, maker.effort);
    if (had) { if (had.raw !== want) swap(had.at, had.at + had.raw.length, want); }
    else {
      const { a } = lineAround(text, own.at), c = caret;
      swap(a, a, `${want} `);
      if (c === a) { caret = a + want.length + 1; steps[steps.length - 1]!.caret = caret; }
    }
  } else if (had && had.raw === ours) {
    const o = makerIn(text, other);
    if (o?.by !== "claude") drop(had.at, had.raw.length);
  }
  if (!maker) { const c = chipOf(text, kind)!; drop(c.at, c.raw.length); }
  return steps;
}
