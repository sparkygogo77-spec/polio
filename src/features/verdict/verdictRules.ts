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

export interface Verdict { level: Level; words: string; at: string; /** ⭐ RATE10: J's 1 to 10 for the option, when he rated it. */ score?: number }
/** Question (or round) id → option key → its verdict. */
export type Verdicts = Record<string, Record<string, Verdict>>;

export const isLevel = (v: unknown): v is Level => v === "pick" || v === "bad" || v === "again";

/**
 * J's verdict on one option, returned as a new map. A Pick takes the pick off every other option of the same question
 * (they go back to no verdict, J's other Bad attempt / Try again marks stay). `level` null clears the option.
 */
export function giveVerdict(all: Verdicts, question: string, option: string, level: Level | null, words = "", at = new Date().toISOString(), score?: number, /** 🎚 RATESEND: several may be picked, so no other pick is taken off. */ several = false): Verdicts {
  const mine: Record<string, Verdict> = { ...(all[question] ?? {}) };
  /* ⭐ RATE10: an option that loses the pick keeps its rating (as that rating), else it goes back to no verdict. */
  if (level === "pick" && !several) for (const [k, v] of Object.entries(mine)) if (k !== option && v.level === "pick") { if (isScore(v.score)) mine[k] = { ...v, level: levelOfScore(v.score) }; else delete mine[k]; }
  /* A Pick keeps the rating the option already had; a rating sets it. */
  const sc = isScore(score) ? score : level === "pick" ? all[question]?.[option]?.score : undefined;
  if (level) mine[option] = { level, words: words.trim(), at, ...(isScore(sc) ? { score: sc } : {}) }; else delete mine[option];
  const out = { ...all };
  if (Object.keys(mine).length) out[question] = mine; else delete out[question];
  return out;
}

/**
 * ⭐ RATE10 (J, 11 Dec 2026: "give me a new way to rate instead of pick bad or try again, let me give it a 1/10 rating
 * each in a fun and interactive way each option"; and "I should be able to give positive feedback without having to
 * pick"): every option can take a 1 to 10. The Helper's verdict row still carries a level (pick, bad, again), so a
 * rating rides as "bad" (1 to 4) or "again" (5 to 10) with the score first in its words: "Rated 9/10 (Love it)".
 */
export const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export const isScore = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 10;
export const levelOfScore = (n: number): Level => (n <= 4 ? "bad" : "again");
/** Each score's face and word, shown as J points at it. */
export const SCORE_FACE: Record<number, { face: string; word: string }> = {
  1: { face: "💀", word: "Bin it" }, 2: { face: "🤢", word: "Yuck" }, 3: { face: "😬", word: "Nope" }, 4: { face: "😕", word: "Not yet" },
  5: { face: "😐", word: "Meh" }, 6: { face: "🙂", word: "Okay" }, 7: { face: "😊", word: "Good" }, 8: { face: "😄", word: "Great" },
  9: { face: "🤩", word: "Love it" }, 10: { face: "🔥", word: "Perfect" },
};
/** The colour of a score: red through amber to green, and gold for a 10. */
export const scoreColour = (n: number): string => (n >= 10 ? "#ffd23f" : `hsl(${Math.round(((Math.max(1, n) - 1) / 8) * 130)} 85% 60%)`);
/** The rating as it leads J's words to the chat. */
export const scoreLine = (n: number): string => `Rated ${n}/10 (${SCORE_FACE[n]?.word ?? ""})`;
/** J's words with the rating first, when there is one. */
export const withScore = (words: string, score?: number): string => { const w = words.trim(); return isScore(score) ? (w ? `${scoreLine(score)}: ${w}` : scoreLine(score)) : w; };
/** A rating typed as a key: 1 to 9, and 0 for 10. */
export const scoreOfKey = (key: string): number | null => (/^[0-9]$/.test(key) ? (key === "0" ? 10 : Number(key)) : null);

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
  /* ⭐ RATE10 (J, 11 Dec: "all the tags are the same my custom ones didnt save"): a name alone keeps the tag. */
  if (n) return { name: n, means: m || `Do this: ${n}.` };
  /* 📝 NOTEANSWER (J, 12 Dec: "cant keep new tags?"): his words were in the second box and the name was empty, so Keep tag
     never lit. Words in either box make the tag; its name is then their start, whole words. */
  if (!m) return null;
  const cut = m.length <= TAG_NAME_MAX ? m : m.slice(0, TAG_NAME_MAX + 1).replace(/\s+\S*$/, "").slice(0, TAG_NAME_MAX);
  return { name: cut, means: m };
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
export function suggestTags(notes: readonly string[], kept: readonly Tag[], max = 6, older: readonly string[] = []): Tag[] {
  const have = new Set(kept.map((t) => t.name.toLowerCase()));
  const out: Tag[] = SUGGESTED_TAGS.filter((t) => !have.has(t.name.toLowerCase()));
  /* 🧺 LEFTOVERS (SHELF's Not done): this browser's notes, then the phrases the Helper found in everything J sent the
     coordinator (`older`, from console-presses.json), so a new browser or the laptop is offered them too. */
  for (const p of [...repeatedPhrases(notes), ...older.map((x) => String(x).toLowerCase().trim()).filter(Boolean)]) {
    if (out.some((t) => t.name.toLowerCase().includes(p) || p.includes(t.name.toLowerCase())) || have.has(p)) continue;
    out.push({ name: p[0]!.toUpperCase() + p.slice(1), means: `Do what I keep asking: ${p}.` });
  }
  return out.slice(0, Math.max(max, SUGGESTED_TAGS.length));
}

/** J's own short phrases (one to three words, no filler at either end) that come back in `min` or more notes, most repeated first. */
export function repeatedPhrases(notes: readonly string[], min = 2): string[] {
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
  return [...seen.entries()].filter(([, c]) => c >= min).sort((a, b) => b[1] - a[1] || b[0].split(" ").length - a[0].split(" ").length).map(([p]) => p);
}

/** The words J typed into presses (Pick / Bad attempt / Try again lines, notes, tweaks, says), with the press's own lead-in taken off. */
export function notesOfPresses(presses: readonly unknown[]): string[] {
  const out: string[] = [];
  for (const p of presses) {
    if (!p || typeof p !== "object") continue;
    const r = p as { kind?: unknown; text?: unknown };
    if (typeof r.text !== "string" || !r.text.trim() || !["verdict", "note", "tweak", "say", "pick"].includes(String(r.kind))) continue;
    out.push(r.text
      .replace(/^\[[^\]]{1,40}\]\s*[^:]{0,160}:\s*/, "") /* "[Sandbox] crab4 (creatures/…glb): " */
      .replace(/^J's answer to "[^"]*":\s*/, "")
      .replace(/^(Pick|Bad attempt|Try again|Tweak|Skipped)\s*:?\s*[A-Za-z0-9]{0,4}\b[.:,]?\s*/i, "")
      .replace(/Tags \(do these\):.*$/s, ""));
  }
  return out;
}

/** Words about the Builder's own machinery, never a look or a move: a phrase with one of them is not a tag. */
const SYSTEM = new Set("round rounds pick picks picked option options take takes answer answered question questions mark marks notes note chat chats builder coordinator model models file files from each have already right see seen should also them these those there then when what which where with into from been were thats dont cant im ive submitted recoloured sandbox".split(" "));
/** What the Helper hands the Builder: only J's repeated two- and three-word phrases (never the notes themselves), at most 12. */
export const tagWordsOfPresses = (presses: readonly unknown[]): string[] =>
  repeatedPhrases(notesOfPresses(presses), 3).filter((p) => p.includes(" ") && !p.split(" ").some((w) => SYSTEM.has(w) || /\d/.test(w) || w.length < 3)).slice(0, 12);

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
/**
 * 🧺 LEFTOVERS (SHELF's Not done: "a model with no place word gets no biome tag"): with no place word, the animal says
 * where it lives. Place words win (a "cave spider" is cave either way; a "reef shark" is reef).
 */
const ANIMALS: { name: string; words: RegExp }[] = [
  { name: "reef", words: /\bcrabs?\b|lobster|octopus|\beels?\b|turtle|starfish|urchin/ },
  { name: "deep ocean", words: /\bsquid|\bwhales?\b|angler|mosasaur|plesiosaur|leviathan/ },
  { name: "swamp", words: /\bcrocs?\b|crocodile|alligator|caiman|purussaurus|titanoboa|anaconda|\bfrogs?\b|\btoads?\b|leech/ },
  { name: "forest", words: /orangutan|\bapes?\b|gorilla|monkey|chimp|\bbears?\b|\bwolf|\bwolves\b|\bdeer\b|\belk\b|\bowls?\b|\bboar\b|jaguar|\btigers?\b|sloth/ },
  { name: "cave", words: /spider|tarantula|\bbats?\b|scorpion|centipede|\bmoles?\b/ },
  { name: "steppe", words: /\bbison\b|rhino|\bhorses?\b|sabre|saber|\blions?\b|elephant|giraffe|hyena/ },
  { name: "ice", words: /penguin|walrus|\bseals?\b|\byeti\b/ },
  { name: "desert", words: /camel|\bsnakes?\b|cobra|lizard|vulture|jackal/ },
];
export function biomeOf(words: string): string {
  const w = words.toLowerCase().replace(/[_\-./\\]+/g, " ");
  return BIOMES.find((b) => b.words.test(w))?.name ?? ANIMALS.find((b) => b.words.test(w))?.name ?? "";
}
/** The biome as a tag the chat must follow. */
export const biomeTag = (biome: string): Tag => ({ name: `Biome: ${biome}`, means: `It lives in the ${biome} biome: build its look, colours and surroundings for the ${biome}.` });

/** The kept list, seeded the first time (`null` = never kept). */
export const tagsOrSeed = (kept: Tag[] | null): Tag[] => (Array.isArray(kept) ? kept : [...SEED_TAGS]);
/** The ticked tags' words, for a note to an older Helper. */
export const tagsLine = (tags: readonly Tag[]): string => (tags.length ? `Tags (do these): ${tags.map((t) => `${t.name} = ${t.means}`).join("; ")}` : "");

/** The Helper press row for one verdict (`kind: "verdict"` in console-presses.json). */
export function verdictPress(question: string, option: string, level: Level, words: string, tags: readonly Tag[] = [], score?: number, /** ⭐ RATEPLUS: his scales, reasons and parts, after his words. */ more = ""): Record<string, unknown> {
  const w = [withScore(words, score), more.trim()].filter(Boolean).join("\n");
  return { kind: "verdict", target: question, option, level, ...(w ? { text: w } : {}), ...(tags.length ? { tags: tags.map((t) => ({ name: t.name, means: t.means })) } : {}) };
}

/** The same verdict as plain words: the note an older Helper (one with no `verdict` press) is sent instead. */
export function verdictNote(option: string, level: Level, words: string, tags: readonly Tag[] = [], score?: number, more = ""): string {
  const w = words.trim(), t = [more.trim(), tagsLine(tags)].filter(Boolean).join("\n");
  const head = isScore(score) ? `${scoreLine(score)}: ${option.toUpperCase()}` : `${LEVEL_WORDS[level]}: ${option.toUpperCase()}`;
  return `${head}${w ? `. ${w}` : ""}${t ? `\n${t}` : ""}`;
}

/** The answer a Pick writes on its question: the option's key, then J's words when he gave some. */
export const pickAnswer = (option: string, words: string): string => (words.trim() ? `${option}: ${words.trim()}` : option);

/**
 * 🎯 ROUNDS3 (J, 6 Dec 2026, his "Bad attempt: J" on the question icons went out with "Biome: reef" stuck to it): what a
 * round is about decides which tags fit it. A round of icons, colours, layouts or words is "other"; anything else is a
 * creature or item ("mob"). Mob tags (Arctic, Collision, life stages, Biome: …) are offered only on a "mob" round.
 */
export type RoundKind = "mob" | "other";
export const roundKind = (words: string): RoundKind => (/\bicons?\b|iconsets?|\blogos?\b|\bfonts?\b|palette|colou?rs?\b|layout|\bbuttons?\b|\bpanels?\b|\bui\b|typograph|wording|\bwords\b/i.test(words.replace(/[_\-./\\]+/g, " ")) ? "other" : "mob");
export const isMobTag = (name: string): boolean => /arctic|collision|life stages?|biome|habitat|\bstages?\b/i.test(name);
/** The tags offered on a round of this kind (a ticked tag always stays in view). */
export const tagsFor = (kind: RoundKind, tags: readonly Tag[], ticked: readonly Tag[] = []): Tag[] => tags.filter((t) => kind === "mob" || !isMobTag(t.name) || ticked.some((x) => x.name === t.name));

/**
 * 🎯 ROUNDS3 item 3 (J, 7 Dec 00:28: "give me a one button option for iterations that gives me 3 new types on top of the
 * original which should also be polished and included"): one press on a picked option. The round's chat reads it as:
 * make a new round = the original, polished, plus 3 new types.
 */
export function iteratePress(question: string, option: string, tags: readonly Tag[] = []): Record<string, unknown> {
  return { kind: "iterate", target: question, option, round: question, new: 3, polishOriginal: true, ...(tags.length ? { tags: tags.map((t) => ({ name: t.name, means: t.means })) } : {}) };
}
/** The same press as plain words, for the note an older Helper (one with no `iterate` press) takes. */
export function iterateNote(option: string, tags: readonly Tag[] = []): string {
  const t = tagsLine(tags);
  return `Iterate: ${option.toUpperCase()}. Make a new round: the original ${option.toUpperCase()} polished, plus 3 new types.${t ? `\n${t}` : ""}`;
}
