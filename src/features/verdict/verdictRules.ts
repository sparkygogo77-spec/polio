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

/**
 * 🏷 Tags (J, 1 Dec: "I should be able to create tags to use for later that force it into the generation like (life
 * stages)"): J names a tag once with what it means; it is kept and offered as a chip on every later prompt line, and
 * the ticked ones travel with the press, so the chat must do them.
 */
export interface Tag { name: string; means: string }
export const TAG_NAME_MAX = 40, TAG_MEANS_MAX = 400;
export const SEED_TAGS: readonly Tag[] = [
  { name: "life stages", means: "Research what the creature is like as a baby, young, adolescent and adult, and build each of the four stages." },
];
/** A tag as J typed it, tidied, or null when it has no name or what it means. */
export function cleanTag(name: string, means: string): Tag | null {
  const n = name.replace(/\s+/g, " ").trim().slice(0, TAG_NAME_MAX), m = means.replace(/\s+/g, " ").trim().slice(0, TAG_MEANS_MAX);
  return n && m ? { name: n, means: m } : null;
}
/** J's tag list with a new (or changed) one: the same name (any case) is replaced in place, a new one goes first. */
export function addTag(list: readonly Tag[], tag: Tag): Tag[] {
  const i = list.findIndex((t) => t.name.toLowerCase() === tag.name.toLowerCase());
  return i >= 0 ? list.map((t, k) => (k === i ? tag : t)) : [tag, ...list];
}
/** The kept list, seeded the first time (`null` = never kept). */
export const tagsOrSeed = (kept: Tag[] | null): Tag[] => (Array.isArray(kept) ? kept : [...SEED_TAGS]);
/** The ticked tags' words, for a note to an older Helper. */
export const tagsLine = (tags: readonly Tag[]): string => (tags.length ? `Tags (do these): ${tags.map((t) => `${t.name} = ${t.means}`).join("; ")}` : "");

/** The Helper press row for one verdict (`kind: "verdict"` in console-presses.json). */
export function verdictPress(question: string, option: string, level: Level, words: string, tags: readonly Tag[] = []): Record<string, unknown> {
  const w = words.trim();
  return { kind: "verdict", target: question, option, level, ...(w ? { text: w } : {}), ...(tags.length ? { tags: tags.map((t) => ({ name: t.name, means: t.means })) } : {}) };
}

/** The same verdict as plain words: the note an older Helper (one with no `verdict` press) is sent instead. */
export function verdictNote(option: string, level: Level, words: string, tags: readonly Tag[] = []): string {
  const w = words.trim(), t = tagsLine(tags);
  return `${LEVEL_WORDS[level]}: ${option.toUpperCase()}${w ? `. ${w}` : ""}${t ? `\n${t}` : ""}`;
}

/** The answer a Pick writes on its question: the option's key, then J's words when he gave some. */
export const pickAnswer = (option: string, words: string): string => (words.trim() ? `${option}: ${words.trim()}` : option);
