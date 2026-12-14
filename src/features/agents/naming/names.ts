/**
 * 🏷️ NAMETAG, THE PURE PART (J, 17 Nov 2026): the naming card every new chat opens with.
 *
 * J's words: "3 options plus the option for me to give a 4th … a green Keep/improve/polish button a red Retry …
 * Clarify … 3 more variations of the option, a brand new 3 options fresh irrelevant to the original, and the option
 * to maybe ofcourse edit each emoji myself". Later the same day: "the chats should go to work and this should stay up
 * as a way to rename them but it should go away and continue as usual after 30 seconds … it shouldnt hinder the work".
 *
 * So: the chat is never held. The card stays 30 s, a touch stops the count, and when it runs out the selected option
 * (the first, unless J picked another; or J's own box when he typed in it) becomes the chat's name. Every round of
 * options comes from Claude (`/api/agents/name`) when a key is there and answers in time, else from the local roll
 * here, so the card always works. No React and no imports but the emoji list, so tests import it straight.
 */
import { EMOJI_GROUPS } from "./emojiData.ts";

export const NAMING_SECONDS = 30;
/** A coordinator's naming row older than this when the Builder first sees it is left alone: the moment has passed. */
export const NAMING_FRESH_MS = 120_000;

export type NameBadge = { shape: "ring" | "tile"; colour: string };
export type NameOption = { emoji: string; code: string; line: string; badge?: NameBadge };
/** Where a picked name goes: a running chat's row, or the chat a Builder press asked for (named by the press's time). */
export type NameTarget = { kind: "chat"; id: string } | { kind: "press"; at: string };
export type NamingAsk = { key: string; task: string; coordinator: string; options: NameOption[]; target: NameTarget; at: number };
/** The ways a new round is asked for, as the route takes them. */
export const NAME_MODES = ["start", "improve", "polish", "variations", "fresh", "steer"] as const;
export type NameMode = (typeof NAME_MODES)[number];
export type ClarifyAnswers = { tone?: "playful" | "plain"; image?: "object" | "animal" | "action"; colour?: string };

/** Clarify's questions: short, as chips. Fixed, so they open at once. */
export const CLARIFY: { id: keyof ClarifyAnswers; ask: string; choices: string[] }[] = [
  { id: "tone", ask: "Tone", choices: ["playful", "plain"] },
  { id: "image", ask: "Image", choices: ["object", "animal", "action"] },
  { id: "colour", ask: "Colour", choices: ["red", "orange", "yellow", "green", "blue", "purple"] },
];

/* ------------------------------------------------------------------ reading and cleaning */
/** One code word: letters and digits, 2 to 16, upper case (as the helper keeps it). */
export function codeOf(v: unknown): string {
  if (typeof v !== "string") return "";
  const c = v.normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, "").toUpperCase();
  return c.length >= 2 ? c.slice(0, 16) : "";
}
const PICTO = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
/** The leading emoji of some words (pictographs with their joiners and selectors), and the rest. */
export function splitEmoji(text: string): { emoji: string; rest: string } {
  const t = text.trim();
  const m = /^((?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|‍|️|⃣)+)/u.exec(t);
  return m?.[1] && PICTO.test(m[1]) ? { emoji: m[1], rest: t.slice(m[1].length).trim() } : { emoji: "", rest: t };
}
export function readOption(raw: unknown): NameOption | null {
  const o = raw as { emoji?: unknown; code?: unknown; line?: unknown; badge?: unknown } | null;
  if (!o || typeof o !== "object") return null;
  const emoji = typeof o.emoji === "string" ? splitEmoji(o.emoji).emoji : "";
  const code = codeOf(o.code);
  if (!emoji || !code) return null;
  const line = typeof o.line === "string" ? o.line.replace(/\s+/g, " ").trim().slice(0, 90) : "";
  const g = o.badge as { shape?: unknown; colour?: unknown } | undefined;
  const badge = g && (g.shape === "ring" || g.shape === "tile") && typeof g.colour === "string" && /^#[0-9a-f]{6}$/i.test(g.colour) ? { shape: g.shape, colour: g.colour } as NameBadge : undefined;
  return { emoji, code, line, ...(badge ? { badge } : {}) };
}
/** Three options, no two with the same code. */
export function readOptions(raw: unknown): NameOption[] {
  const seen = new Set<string>();
  return (Array.isArray(raw) ? raw : []).map(readOption).filter((o): o is NameOption => !!o && !seen.has(o.code) && !!seen.add(o.code)).slice(0, 3);
}
/** A coordinator's naming row on a chat (`agents/name-chat.mjs` writes it): `{at, task, by, options}`. */
export function readNaming(chatId: string, raw: unknown, fallbackBy = ""): NamingAsk | null {
  const n = raw as { at?: unknown; task?: unknown; by?: unknown; options?: unknown; chosen?: unknown } | null;
  if (!n || typeof n !== "object" || n.chosen) return null;
  const at = typeof n.at === "string" ? Date.parse(n.at) : typeof n.at === "number" ? n.at : NaN;
  const options = readOptions(n.options);
  if (!Number.isFinite(at) || !options.length) return null;
  return { key: `chat:${chatId}:${at}`, task: typeof n.task === "string" ? n.task.slice(0, 200) : "", coordinator: typeof n.by === "string" && n.by ? n.by.slice(0, 60) : fallbackBy, options, target: { kind: "chat", id: chatId }, at };
}

/* ------------------------------------------------------------------ the 4th box */
/** What J's own box says, as a name: an emoji first if he gave one (else the selected option's), then the code word. */
export function fourthName(text: string, fallback: NameOption | null): NameOption | null {
  const { emoji, rest } = splitEmoji(text);
  const code = codeOf(rest.split(/[\s:·—–-]+/)[0] ?? "") || codeOf(rest);
  if (!code) return null;
  const line = rest.replace(/^[^\s:·—–-]+[\s:·—–-]*/, "").trim();
  return { emoji: emoji || fallback?.emoji || "🏷️", code, line: line || fallback?.line || "", ...(!emoji && fallback?.badge ? { badge: fallback.badge } : {}) };
}
/** An option dragged into the 4th box, as words he can edit there. */
export const asText = (o: NameOption) => `${o.emoji} ${o.code}${o.line ? ` · ${o.line}` : ""}`;

/* ------------------------------------------------------------------ the countdown */
/** Seconds left on a card: counting from when it opened, or stopped where it was when J touched it. */
export function secondsLeft(openedAt: number, now: number, touchedAt: number | null): number {
  const end = touchedAt ?? now;
  return Math.min(NAMING_SECONDS, Math.max(0, Math.ceil(NAMING_SECONDS - (end - openedAt) / 1000)));
}
/** What the card uses when J presses Use, or when its time runs out: the box if he typed a name there, else the selected option. */
export function nameToUse(options: NameOption[], selected: number, fourth: string): NameOption | null {
  const pick = options[selected] ?? options[0] ?? null;
  return fourth.trim() ? fourthName(fourth, pick) ?? pick : pick;
}

/* ------------------------------------------------------------------ the emoji library */
export type EmojiEntry = { emoji: string; name: string; group: string };
let lib: EmojiEntry[] | null = null;
export function emojiLibrary(): EmojiEntry[] {
  if (lib) return lib;
  lib = EMOJI_GROUPS.flatMap((g) => g.list.split("|").map((e) => { const at = e.indexOf(" "); return { emoji: e.slice(0, at), name: e.slice(at + 1), group: g.group }; }));
  return lib;
}
export const EMOJI_GROUP_NAMES = EMOJI_GROUPS.map((g) => g.group);
const bare = (e: string) => e.replace(/️/g, "");
/** Emoji by name (every word typed must start a word of its name), in one group or all; recent picks first. */
/** Words people search by that the Unicode names don't use. */
const ALIAS: Record<string, string> = { tag: "label", name: "badge", happy: "smiling", sad: "crying", love: "heart", idea: "bulb", fast: "lightning", code: "computer", tool: "hammer", search: "magnifying", money: "dollar", ok: "check", yes: "check", no: "cross", web: "globe", site: "globe", chat: "speech", talk: "speech", draw: "pencil", paint: "palette", art: "palette", music: "musical", fix: "wrench", bug: "bug", cool: "sunglasses", magic: "wand", secret: "lock", time: "clock", win: "trophy" };
export function searchEmoji(query: string, group: string | null, recent: string[] = [], limit = 400): EmojiEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean).map((w) => ALIAS[w] ?? w);
  const hit = (e: EmojiEntry) => (!group || e.group === group) && words.every((w) => e.name.split(/[\s-]+/).some((n) => n.startsWith(w)) || bare(e.emoji) === bare(w));
  const all = emojiLibrary().filter(hit);
  const rank = new Map(recent.map((r, i) => [bare(r), i]));
  return all.sort((a, b) => (rank.get(bare(a.emoji)) ?? 1e9) - (rank.get(bare(b.emoji)) ?? 1e9)).slice(0, limit);
}

/* ------------------------------------------------------------------ the local roll (no key, or Claude too slow) */
const STOP = new Set("the and for with that this into from your their when what which where then them they have will make made makes each every only also just more most into onto over under about after before again chat chats lane brief build builder card page pages work works working new one two three its it's from open opens opened pick picks picked give gives get gets show shows shown use uses used add adds should would could can way ways every all any some own his her him who why how out off fix fixes".split(" "));
/** A seeded random, so a test can say which roll it gets. */
function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 10_000) / 10_000; }; }
const pickFrom = <T,>(list: T[], r: () => number): T => list[Math.floor(r() * list.length)] as T;
const taskWords = (task: string) => [...new Set(task.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, " ").split(/[\s-]+/).filter((w) => w.length >= 3 && !STOP.has(w)))];
/** Emoji whose names share a word with these words. */
function emojiFor(words: string[], avoid: Set<string>): string[] {
  const out: string[] = [];
  for (const w of words) for (const e of emojiLibrary()) if (e.group !== "Faces" && e.group !== "People" && !avoid.has(bare(e.emoji)) && e.name.split(/[\s-]+/).some((n) => n === w || (w.length > 4 && n.startsWith(w.slice(0, -1))))) out.push(e.emoji);
  return [...new Set(out)];
}
const PLAYFUL = ["ZING", "WHIZ", "POP", "SPARK", "BLIP", "GIZMO", "FIZZ", "ZAP", "WIGGLE", "BOING", "NOODLE", "PIXIE", "ROCKET", "COMET", "BUZZ", "JOLT"];
const PLAIN = ["SCOUT", "LEDGER", "BEACON", "ANCHOR", "COMPASS", "HARBOR", "ATLAS", "FORGE", "LENS", "KEEL", "PILOT", "SIGNAL", "TALLY", "CREST", "RELAY", "SUMMIT"];
const FRESH = ["ORBIT", "EMBER", "QUILL", "PRISM", "TIDE", "MOSAIC", "LOOM", "CIPHER", "MAPLE", "NOVA", "FABLE", "GLINT", "HALO", "KITE", "RIDDLE", "SPROUT", "VELVET", "ZENITH", "BRAMBLE", "COBALT"];
const FRESH_EMOJI = ["🪐", "🔥", "🕊️", "🔷", "🌊", "🧩", "🧵", "🔐", "🍁", "✨", "📜", "💎", "😇", "🪁", "❓", "🌱", "🎀", "⛰️", "🌿", "🧿"];
const COLOUR_EMOJI: Record<string, string[]> = {
  red: ["🍎", "🌹", "🔴", "🍓", "🦞", "🚒", "❤️", "🌶️"], orange: ["🍊", "🦊", "🟠", "🎃", "🥕", "🏀", "🧡", "🦁"], yellow: ["🍋", "🌻", "🟡", "⭐", "🐥", "🧀", "💛", "🌙"],
  green: ["🍀", "🌿", "🟢", "🐸", "🥝", "🌲", "💚", "🦖"], blue: ["🧿", "🐳", "🔵", "💧", "🧊", "🦋", "💙", "🌊"], purple: ["🍇", "🔮", "🟣", "☂️", "🦄", "🍆", "💜", "🟪"],
};
const IMAGE_GROUP: Record<string, string> = { object: "Objects", animal: "Animals", action: "Activities" };
/** The one line under an option: the task, cut at a word to fit. */
const why = (w: string, task: string) => {
  const t = task.replace(/\s+/g, " ").trim();
  if (!t) return `Named for ${w.toLowerCase()}`;
  return t.length <= 60 ? t : `${t.slice(0, 60).replace(/\s+\S*$/, "")}…`;
};

/**
 * Three options without Claude. `start`: from the task's own words, each with an emoji whose name shares a word, else
 * one from a calm set. `variations`: the same idea three ways (the code bent, the emoji swapped). `fresh`: three
 * unrelated to the ones showing. `improve`/`polish`: the same option with a sharper emoji, a tighter line. `steer`:
 * Clarify's answers set the tone (word set), the image (emoji group) and the colour.
 */
export function localRoll(mode: NameMode, task: string, showing: NameOption[], seed = Date.now(), from: NameOption | null = null, answers: ClarifyAnswers = {}): NameOption[] {
  const r = rng(seed);
  const used = new Set(showing.map((o) => o.code));
  const usedEmoji = new Set(showing.map((o) => bare(o.emoji)));
  const words = taskWords(task);
  const line = (w: string) => why(w, task);
  const pool = (list: string[]) => [...list].sort(() => r() - 0.5);
  const out: NameOption[] = [];
  const add = (o: NameOption) => { if (o.code && !out.some((x) => x.code === o.code) && out.length < 3) out.push(o); };
  const anyEmoji = () => pickFrom(emojiLibrary().filter((e) => e.group !== "Faces" && e.group !== "People" && !usedEmoji.has(bare(e.emoji))), r)?.emoji ?? "✨";
  if ((mode === "improve" || mode === "polish") && from) {
    const better = emojiFor(taskWords(`${from.code} ${from.line}`), new Set([bare(from.emoji)]));
    const tight = (from.line.split(/[.;,]/)[0] ?? "").trim();
    return [{ ...from, emoji: mode === "improve" && better.length ? pickFrom(better, r) : from.emoji, line: mode === "polish" ? tight.charAt(0).toUpperCase() + tight.slice(1) : from.line || line(from.code) }];
  }
  if (mode === "variations" && from) {
    const base = from.code;
    const bends = [base, base, ...pool(["KIT", "LAB", "PRO", "X", "BOT", "WORKS"]).map((x) => `${base}${x}`.slice(0, 16))];
    const emoji = [...emojiFor(taskWords(`${base} ${from.line} ${task}`), new Set([bare(from.emoji)])), ...pool(FRESH_EMOJI)];
    // the first two keep the code with a new emoji; the third bends the code too (a variation may share its code)
    return bends.slice(0, 3).map((code, i) => ({ emoji: emoji[i] ?? anyEmoji(), code, line: from.line }));
  }
  if (mode === "steer") {
    const set = answers.tone === "playful" ? PLAYFUL : answers.tone === "plain" ? PLAIN : [...PLAYFUL, ...PLAIN];
    const fromColour = answers.colour ? COLOUR_EMOJI[answers.colour] ?? [] : [];
    const group = answers.image ? IMAGE_GROUP[answers.image] : null;
    const fromGroup = group ? pool(emojiLibrary().filter((e) => e.group === group).map((e) => e.emoji)) : [];
    const emoji = pool(fromColour).concat(fromGroup).filter((e) => !usedEmoji.has(bare(e)));
    // one variation of the selected, one fresh, one in the direction the answers set (J: three kinds)
    if (from) add({ ...from, emoji: emoji[0] ?? from.emoji });
    add({ emoji: emoji[1] ?? pickFrom(FRESH_EMOJI, r), code: pickFrom(FRESH.filter((c) => !used.has(c)), r) ?? "NOVA", line: line("") });
    for (const c of pool(set)) if (!used.has(c)) add({ emoji: emoji[out.length] ?? anyEmoji(), code: c, line: line(c) });
    return out;
  }
  if (mode === "fresh") {
    const codes = pool(FRESH).filter((c) => !used.has(c));
    const emoji = pool(FRESH_EMOJI).filter((e) => !usedEmoji.has(bare(e)));
    for (let i = 0; out.length < 3 && i < codes.length; i++) { const c = codes[i] ?? ""; add({ emoji: emoji[i] ?? anyEmoji(), code: c, line: line(c) }); }
    return out;
  }
  // start
  for (const w of words) {
    const e = emojiFor([w], usedEmoji);
    add({ emoji: e[0] ?? pickFrom(FRESH_EMOJI, r), code: codeOf(w).slice(0, 10), line: line(w) });
    if (e[0]) usedEmoji.add(bare(e[0]));
  }
  for (const c of pool(PLAIN)) add({ emoji: anyEmoji(), code: c, line: line(c) });
  return out;
}

/* ------------------------------------------------------------------ made badges and recent picks, kept per browser */
export const BADGES_KEY = "polio.naming.badges", RECENT_KEY = "polio.naming.recent", SEEN_KEY = "polio.naming.seen";
export type MadeBadge = { emoji: string } & NameBadge;
export const BADGE_COLOURS = ["#ff6b6b", "#ffa94d", "#ffd43b", "#69db7c", "#4dabf7", "#9775fa", "#f783ac", "#e9ecef"];
export function readBadges(raw: unknown): MadeBadge[] {
  return (Array.isArray(raw) ? raw : []).flatMap((b) => {
    const x = b as Partial<MadeBadge>;
    return x && typeof x.emoji === "string" && (x.shape === "ring" || x.shape === "tile") && typeof x.colour === "string" && /^#[0-9a-f]{6}$/i.test(x.colour) ? [{ emoji: x.emoji, shape: x.shape, colour: x.colour }] : [];
  }).slice(0, 40);
}
/** A badge added in front; the same one again only moves to the front. */
export const withBadge = (list: MadeBadge[], b: MadeBadge) => [b, ...list.filter((x) => !(x.emoji === b.emoji && x.shape === b.shape && x.colour === b.colour))].slice(0, 40);
export const withRecent = (list: string[], e: string) => [e, ...list.filter((x) => bare(x) !== bare(e))].slice(0, 24);
