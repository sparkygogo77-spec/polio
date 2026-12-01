/**
 * 👍 VERDICT (J, 1 Dec 2026: "I should be able to give prompts to everything with a button like pick, bad attempt, and
 * try again or 3 levels but each promptable of course and each option capable of a different selection but only one
 * pick at a time"). The rules with no imports, so Node runs them in tests/verdict.mjs with no server.
 *
 * Every option J is shown (a question's option, a round's take) can carry one verdict: Pick, Bad attempt or Try again,
 * with his words. Each option keeps its own, but a question has one Pick at a time: picking another moves it.
 */
export type Level = "pick" | "bad" | "again";
export const LEVELS: readonly Level[] = ["pick", "bad", "again"];
/** The words on the buttons, in this order everywhere. */
export const LEVEL_WORDS: Record<Level, string> = { pick: "Pick", bad: "Bad attempt", again: "Try again" };
/** What the prompt line asks under each button. */
export const LEVEL_ASK: Record<Level, string> = { pick: "Why this one? (optional)", bad: "What is wrong with it? (optional)", again: "What should change? (optional)" };

export interface Verdict { level: Level; words: string; at: string }
/** Question (or round) id → option key → its verdict. */
export type Verdicts = Record<string, Record<string, Verdict>>;

export const isLevel = (v: unknown): v is Level => v === "pick" || v === "bad" || v === "again";

/**
 * J's verdict on one option, returned as a new map. A Pick takes the pick off every other option of the same question
 * (they go back to no verdict, J's other Bad attempt / Try again marks stay). `level` null clears the option.
 */
export function giveVerdict(all: Verdicts, question: string, option: string, level: Level | null, words = "", at = new Date().toISOString()): Verdicts {
  const mine: Record<string, Verdict> = { ...(all[question] ?? {}) };
  if (level === "pick") for (const [k, v] of Object.entries(mine)) if (k !== option && v.level === "pick") delete mine[k];
  if (level) mine[option] = { level, words: words.trim(), at }; else delete mine[option];
  const out = { ...all };
  if (Object.keys(mine).length) out[question] = mine; else delete out[question];
  return out;
}

/** The one picked option of a question, or "". */
export const pickOf = (all: Verdicts, question: string): string => Object.entries(all[question] ?? {}).find(([, v]) => v.level === "pick")?.[0] ?? "";

/** The Helper press row for one verdict (`kind: "verdict"` in console-presses.json). */
export function verdictPress(question: string, option: string, level: Level, words: string): Record<string, string> {
  const w = words.trim();
  return { kind: "verdict", target: question, option, level, ...(w ? { text: w } : {}) };
}

/** The same verdict as plain words: the note an older Helper (one with no `verdict` press) is sent instead. */
export function verdictNote(option: string, level: Level, words: string): string {
  const w = words.trim();
  return `${LEVEL_WORDS[level]}: ${option.toUpperCase()}${w ? `. ${w}` : ""}`;
}

/** The answer a Pick writes on its question: the option's key, then J's words when he gave some. */
export const pickAnswer = (option: string, words: string): string => (words.trim() ? `${option}: ${words.trim()}` : option);
