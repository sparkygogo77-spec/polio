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
/** 🗂 SHELF: a tag off J's list (any case). */
export const removeTag = (list: readonly Tag[], name: string): Tag[] => list.filter((t) => t.name.toLowerCase() !== name.toLowerCase());
/** 🗂 SHELF: a tag moved to another place in J's list (the chips' order is his). */
export function moveTag(list: readonly Tag[], name: string, to: number): Tag[] {
  const i = list.findIndex((t) => t.name.toLowerCase() === name.toLowerCase());
  if (i < 0) return [...list];
  const out = [...list];
  const [t] = out.splice(i, 1);
  out.splice(Math.max(0, Math.min(out.length, to)), 0, t!);
  return out;
}

/**
 * 🗂 SHELF (J, 1 Dec 21:53: "make 'more detailed' a tag too; simple commands I've given and you respond well to based
 * on my feedback as tags, give me some options"). The commands he gives most, ready to keep with one press; any of his
 * own words that come back in two or more notes join them (`suggestTags`).
 */
export const SUGGESTED_TAGS: readonly Tag[] = [
  { name: "Realism", means: "Make it look real: true proportions, real anatomy and materials, nothing cartoonish." },
  { name: "More detailed", means: "Add finer detail: more shape, surface texture and small parts, not just a bigger version." },
  { name: "Bigger", means: "Make it bigger and heavier in the scene, so its size reads at a glance." },
  { name: "Threat display", means: "Give it a threat display: the pose, sound and motion it makes before it attacks." },
  { name: "Life stages", means: "Research what the creature is like as a baby, young, adolescent and adult, and build each of the four stages." },
  { name: "Match the reference", means: "Match the real animal in the reference pictures exactly: shape, colours and the way it moves." },
];

/** Words that say nothing on their own as a tag. */
const STOP = new Set("a an the it its this that and or but to of in on at for with make more less be is are was so too very just like not no do i me my you your can should".split(" "));
/**
 * Tags to offer: the ready ones J has not kept, then his own short phrases (one to three words, no filler at either
 * end) that come back in two or more of his notes, the most repeated first.
 */
export function suggestTags(notes: readonly string[], kept: readonly Tag[], max = 6): Tag[] {
  const have = new Set(kept.map((t) => t.name.toLowerCase()));
  const out: Tag[] = SUGGESTED_TAGS.filter((t) => !have.has(t.name.toLowerCase()));
  const seen = new Map<string, number>();
  for (const n of notes) {
    const words = n.toLowerCase().replace(/[^a-z0-9' ]+/g, " ").split(/\s+/).filter(Boolean);
    const here = new Set<string>();
    for (let len = 1; len <= 3; len++) for (let i = 0; i + len <= words.length; i++) {
      const w = words.slice(i, i + len);
      if (STOP.has(w[0]!) || STOP.has(w[len - 1]!) || w.join("").length < 4) continue;
      here.add(w.join(" "));
    }
    for (const p of here) seen.set(p, (seen.get(p) ?? 0) + 1);
  }
  const theirs = [...seen.entries()].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1] || b[0].split(" ").length - a[0].split(" ").length);
  for (const [p] of theirs) {
    if (out.some((t) => t.name.toLowerCase().includes(p) || p.includes(t.name.toLowerCase())) || have.has(p)) continue;
    out.push({ name: p[0]!.toUpperCase() + p.slice(1), means: `Do what I keep asking: ${p}.` });
  }
  return out.slice(0, Math.max(max, SUGGESTED_TAGS.length));
}

/**
 * 🗂 SHELF (J, 1 Dec 21:53: "make it automatic the biome type it is"): the biome a model lives in, read off its own
 * words (name, folder, round), or "" when they do not say. Filled in for him as a ticked tag on every note.
 */
const BIOMES: { name: string; words: RegExp }[] = [
  { name: "reef", words: /reef|coral/ },
  { name: "shipwreck", words: /wreck/ },
  { name: "deep ocean", words: /abyss|\bdeep\b|trench|megalodon|kraken|ocean|\bsea\b|shark/ },
  { name: "steppe", words: /steppe|tundra|mammoth/ },
  { name: "ice", words: /\bice\b|frost|glacier|snow|arctic|polar/ },
  { name: "desert", words: /desert|\bdunes?\b|\bsand\b/ },
  { name: "cave", words: /\bcaves?\b|cavern|warren|tunnel|burrow/ },
  { name: "forest", words: /forest|jungle|\bwoods?\b|grove/ },
  { name: "swamp", words: /swamp|marsh|\bbog\b|bayou/ },
  { name: "volcano", words: /volcan|\blava\b|magma|molten/ },
  { name: "space", words: /\bspace\b|nebula|orbit/ },
];
export function biomeOf(words: string): string {
  const w = words.toLowerCase().replace(/[_\-./\\]+/g, " ");
  return BIOMES.find((b) => b.words.test(w))?.name ?? "";
}
/** The biome as a tag the chat must follow. */
export const biomeTag = (biome: string): Tag => ({ name: `Biome: ${biome}`, means: `It lives in the ${biome} biome: build its look, colours and surroundings for the ${biome}.` });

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
