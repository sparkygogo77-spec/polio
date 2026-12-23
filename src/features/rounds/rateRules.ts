/**
 * ⭐ RATEPLUS (J, 12 Dec 2026). The rules of a round J rates, with no imports, so Node runs them (tests/rateplus-rules.mjs).
 *
 *   the kind      "i want questions to specify more what type of question it is … models are differnt from the animations"
 *   the groups    "would have wanted this round to be sorted by each type of thing made for the gun so i didnt have to have A through v"
 *   the scales    "multiple rating scales with concept, execution, detail should be another but it should be a balance where
 *                 the middle of it is good because there can be too much detail sometimes"
 *   the reasons   "a checklist of things if they are good or bad or too much … like 560 boxes is too much 172 is my best rated
 *                 for that reason but you dont know that was the main reason, so i want an in between for all the next variation rounds"
 *   the parts     "let me rate each new part of each new model, so the new one already comes mix and matched with my high rated stuff"
 */

/* ---------------------------------------------------------------------------------------------------------- the kind */

export const KINDS = ["model", "animation", "texture", "attachment", "effect", "sound", "look", "words"] as const;
export type Kind = (typeof KINDS)[number];
export const KIND: Record<Kind, { name: string; many: string; icon: string; colour: string }> = {
  model: { name: "Model", many: "Models", icon: "🧊", colour: "#46e6ff" },
  animation: { name: "Animation", many: "Animations", icon: "🎬", colour: "#ff9d4d" },
  texture: { name: "Texture", many: "Textures", icon: "🎨", colour: "#ff6fd8" },
  attachment: { name: "Attachment", many: "Attachments", icon: "🔩", colour: "#ffd23f" },
  effect: { name: "Effect", many: "Effects", icon: "✨", colour: "#b58cff" },
  sound: { name: "Sound", many: "Sounds", icon: "🔊", colour: "#4ff08f" },
  look: { name: "Look", many: "Looks", icon: "🖼️", colour: "#8fb4ff" },
  words: { name: "Question", many: "Questions", icon: "💬", colour: "#f6f1ff" },
};

export interface KindAsk { id: string; title: string; options: readonly { label?: string; glb?: string; model?: string; clip?: string; picture?: string }[] }
/**
 * What a round is about. Its id says it for most (`…-anim`); then its first sentence; a round of model files with nothing
 * else said is a model. "judged apart from the look" names the animations, not the look.
 */
export function kindOf(r: KindAsk): Kind {
  const id = r.id.toLowerCase(), all = r.title.toLowerCase(), first = all.replace(/^\W*round \d+\s*:\s*/, "").split(/[.:]\s/)[0]!;
  const takes = r.options.some((o) => !!(o.glb || o.model)), pictures = r.options.some((o) => !!o.picture);
  if (/-sounds?(-|\d|$)/.test(id)) return "sound";
  if (/-anim(-|\d|$)|^anim\d*-|-(walk|cloak|flips)$/.test(id)) return "animation";
  if (/^attach/.test(id) || /^\W*(\w+ )?attachments?\b/.test(all)) return "attachment";
  if (/\bsounds?\b(?! studio)/.test(first) && !takes && !pictures) return "sound";
  if (/\bways to lay\b/.test(all)) return "look";
  if (/-beam$|explosion|-trail$/.test(id) || /\b(beams?|particles?|muzzle flash)\b/.test(first)) return "effect";
  if (/^(texpolish|theroskin)/.test(id) || /\b(textures?|skins?|hides?|recolou?r\w*)\b/.test(first) || /polished[:,(]? ?\(?texture/.test(all)) return "texture";
  if (/\b(animations?|moves|clips|gaits?|landing|death fixed)\b/.test(first) || (takes && /\bmoves\b.*judged apart/.test(all))) return "animation";
  if (takes) return "model";
  if (!pictures) return "words";
  if (/\b(icons?|panels?|panes?|pages?|layouts?|looks? for|home|keys|buttons?|c-panel|sandbox panels|emotes|logos?|usage)\b/.test(all) || /^(icon|pane|home|hub|qhub|cpanel|download|infoline|usagekits|properpages|modelboard|skilltree|statusline|research|workspace)/.test(id)) return "look";
  if (/\b(mobs?|designs?|godzilla|spiders?|wasps?|lizard|bat-man|stinger|zombie|t-rex|missile|titanic|centipede|creatures?)\b/.test(all)) return "model";
  return "look";
}
/** Every kind there is in a list, in KINDS' order, with how many. */
export function kindCounts(kinds: readonly Kind[]): { kind: Kind; n: number }[] {
  return KINDS.map((kind) => ({ kind, n: kinds.filter((k) => k === kind).length })).filter((x) => x.n);
}

/* -------------------------------------------------------------------------------------------------------- the groups */

export interface Grouped { key: string; label: string; set?: string }
/** An option's own name with its letter taken off the front, however often and however it was written: "K · Silencer · Long
 *  round can" → "Silencer · Long round can", "A A · Rail" and "A) Rail" → "Rail", "B screen" → "screen". */
export function bareLabel(o: { key: string; label: string }): string {
  const esc = o.key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let t = o.label.trim();
  const mark = new RegExp(`^\\(?${esc}\\)?(?:\\s*[·:-]\\s*|\\s*[.–—]\\s+|(?<=\\))\\s*|\\s+(?=${esc}\\s*[·:-]))`, "i");
  for (let i = 0; i < 4 && mark.test(t); i++) t = t.replace(mark, "").trim();
  /* A bare capital ("B screen"): one letter only, and never I, which is a word. */
  if (/^[a-hj-z]$/i.test(o.key)) t = t.replace(new RegExp(`^${o.key.toUpperCase()}\\s+(?=\\S)`), "");
  return t || o.label;
}
/** The type of thing the option is, off its label: "K · Silencer · Long round can" → "Silencer". "" when it names none. */
export function typeOf(o: Grouped): string {
  const bits = bareLabel(o).split(/\s+·\s+/);
  return bits.length >= 2 ? bits[0]!.trim() : "";
}
/**
 * A round split by the type of thing made: each type with its options, in the order they came. Empty when the round does not
 * split (under two types with two or more each): then it shows as it always did. Options of no such type come last, as "Other".
 */
export function groupsOf<T extends Grouped>(options: readonly T[]): { name: string; options: T[] }[] {
  const by = new Map<string, T[]>();
  for (const o of options) { const t = typeOf(o); by.set(t, [...(by.get(t) ?? []), o]); }
  const real = [...by].filter(([name, list]) => name && list.length > 1);
  if (real.length < 2) return [];
  const kept = new Set(real.map(([n]) => n)), rest = options.filter((o) => !kept.has(typeOf(o)));
  return [...real.map(([name, list]) => ({ name, options: list })), ...(rest.length ? [{ name: "Other", options: rest }] : [])];
}
export const groupOf = <T extends Grouped>(groups: readonly { name: string; options: T[] }[], key: string): { name: string; options: T[] } | null => groups.find((g) => g.options.some((o) => o.key === key)) ?? null;

/* -------------------------------------------------------------------------------------------------------- the scales */

/** Detail is a balance: -5 far too plain, 0 just right, 5 far too much. */
export const DETAIL = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5] as const;
export function detailWord(n: number): string {
  if (n === 0) return "Just right";
  const a = Math.abs(n), how = a >= 5 ? "Far too" : a >= 3 ? "Too" : "A bit too";
  return `${how} ${n < 0 ? "plain" : "busy"}`;
}
/** Green in the middle, red at both ends. */
export const detailColour = (n: number): string => `hsl(${Math.round(130 - (Math.min(5, Math.abs(n)) / 5) * 130)} 85% 60%)`;

/* ------------------------------------------------------------------------------------------------------- the reasons */

export type Verdict3 = "good" | "bad" | "much";
export interface Reason { id: string; say: string; side: Verdict3; /** It is about a number the options carry: more or less of it is what J means. */ of?: "boxes" }
const R = (id: string, say: string, side: Verdict3, of?: "boxes"): Reason => ({ id, say, side, ...(of ? { of } : {}) });
const SHAPE = [R("shape", "Shape is right", "good"), R("size", "Good size", "good"), R("colours", "Colours work", "good"), R("boxcount", "Box count is right", "good", "boxes"), R("wrongshape", "Wrong shape", "bad"), R("gaps", "Gaps or floating bits", "bad"), R("dull", "Colours are off", "bad"), R("fewboxes", "Too few boxes", "bad", "boxes"), R("manyboxes", "Too many boxes", "much", "boxes"), R("noisy", "Too noisy", "much"), R("bulky", "Too bulky", "much")];
const REASONS: Record<Kind, Reason[]> = {
  model: SHAPE,
  texture: [R("material", "Material reads", "good"), R("colours", "Colours work", "good"), R("crisp", "Crisp pixels", "good"), R("flat", "Looks flat", "bad"), R("dull", "Colours are off", "bad"), R("seams", "Seams show", "bad"), R("noisy", "Too noisy", "much"), R("shiny", "Too shiny", "much"), R("dark", "Too dark", "much")],
  animation: [R("weight", "Has weight", "good"), R("smooth", "Smooth", "good"), R("timing", "Good timing", "good"), R("stiff", "Stiff", "bad"), R("slides", "Feet or hands slide", "bad"), R("clips", "Goes through itself", "bad"), R("slow", "Too slow", "bad"), R("fast", "Too fast", "much"), R("over", "Overdone", "much"), R("shaky", "Too shaky", "much")],
  attachment: [R("fits", "Sits right on it", "good"), R("shape", "Shape is right", "good"), R("useful", "Want to use it", "good"), R("offline", "Not lined up", "bad"), R("gaps", "Gaps or floating bits", "bad"), R("matches", "Does not match the gun", "bad"), R("bulky", "Too big for it", "much"), R("manyboxes", "Too many boxes", "much", "boxes")],
  effect: [R("power", "Feels strong", "good"), R("colours", "Colours work", "good"), R("weak", "Too weak", "bad"), R("dull", "Colours are off", "bad"), R("bright", "Too bright", "much"), R("over", "Overdone", "much")],
  sound: [R("punch", "Has punch", "good"), R("real", "Sounds real", "good"), R("thin", "Thin", "bad"), R("fake", "Sounds fake", "bad"), R("loud", "Too loud", "much"), R("long", "Too long", "much")],
  look: [R("clear", "Clear at a glance", "good"), R("colours", "Colours work", "good"), R("fits", "Fits the rest", "good"), R("plain", "Says nothing new", "bad"), R("small", "Too small", "bad"), R("dull", "Colours are off", "bad"), R("busy", "Too busy", "much"), R("words", "Too many words", "much")],
  words: [R("clear", "Clear", "good"), R("unclear", "Unclear", "bad"), R("words", "Too many words", "much")],
};
export const reasonsFor = (kind: Kind): Reason[] => REASONS[kind];
const EVERY = Object.values(REASONS).flat();
export const SIDE: Record<Verdict3, { word: string; colour: string; mark: string }> = {
  good: { word: "Good", colour: "#4ff08f", mark: "✓" }, bad: { word: "Bad", colour: "#ff8a8a", mark: "✗" }, much: { word: "Too much", colour: "#ffd166", mark: "▲" },
};

/** The boxes an option says it is made of ("G · 560 boxes · …", "Same 276 boxes."), or null. */
export function boxesOf(o: { label?: string; desc?: string }): number | null {
  const m = /([\d,]{1,7})\s+boxes\b/i.exec(`${o.label ?? ""} `) ?? /([\d,]{1,7})\s+boxes\b/i.exec(o.desc ?? "");
  const n = m ? Number(m[1]!.replace(/,/g, "")) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}

/* --------------------------------------------------------------------------------------------------------- the parts */

const PARTS: [string, RegExp][] = [
  ["Sight", /\b(sights?|scopes?|red dot|reticle)\b/i], ["Light", /\b(torch|lamps?|block light)\b/i], ["Laser", /\blasers?\b/i], ["Silencer", /\b(silencers?|suppressors?)\b/i],
  ["Compensator", /\b(compensators?|muzzle brake|brake)\b/i], ["Magazine", /\b(magazines?|mags?|drum)\b/i], ["Grip", /\bgrips?\b/i], ["Slide", /\bslides?\b/i], ["Barrel", /\bbarrel\b/i],
  ["Stock", /\bstock\b/i], ["Launcher", /\blauncher\b/i], ["Trigger", /\btrigger\b/i], ["Hammer", /\bhammer\b/i], ["Head", /\b(head|skull|horns?|frill|crest)\b/i], ["Eyes", /\beyes?\b/i], ["Jaws", /\b(jaws?|teeth|fangs?|tusks?)\b/i],
  ["Legs", /\b(legs?|greaves|feet)\b/i], ["Claws", /\bclaws?\b/i], ["Tail", /\btails?\b/i], ["Wings", /\bwings?\b/i], ["Spikes", /\b(spikes?|spines?)\b/i], ["Skin", /\b(skin|hide|scales|coat|fur)\b/i], ["Shell", /\b(shell|hull|carapace)\b/i],
  ["Fingers", /\b(fingers?|thumb|fist)\b/i], ["Palm", /\bpalm\b/i], ["Stones", /\b(stones?|gems?)\b/i], ["Glass", /\bglass\b/i], ["Frame", /\b(frame|arch|arms)\b/i],
];
/** A mesh's name as a part's: "g_slide_mesh" → "Slide". Effects (flash, case, bullet, glow) are no part. */
export function partOfMesh(mesh: string): string {
  const n = mesh.replace(/(_mesh)?(_\d+)*$/i, "").replace(/^[gh]_/i, "").replace(/[_.]+/g, " ").trim();
  if (!n || /^(flash|casing|bullet|fx|glow|swirl|root|armature|scene)\b/i.test(n)) return "";
  const known: Record<string, string> = { mag: "Magazine", slidestop: "Slide stop", magrel: "Magazine button", gripsafety: "Grip safety", tc: "Thumb", hand: "Palm" };
  return known[n.toLowerCase()] ?? `${n[0]!.toUpperCase()}${n.slice(1).toLowerCase()}`;
}
/** The parts of an option J can rate on their own: the new ones first, then those its words name, at most eight. */
export function partsOf(o: { label?: string; desc?: string; fresh?: string }, meshes: readonly string[] = []): string[] {
  const words = (w: string) => PARTS.filter(([, re]) => re.test(w)).map(([n]) => n);
  const out = [...words(`${o.fresh ?? ""} ${o.label ?? ""}`), ...meshes.map(partOfMesh).filter(Boolean), ...words(o.desc ?? "")];
  return [...new Set(out)].slice(0, 8);
}

/* ---------------------------------------------------------------------------------------------- what J gave an option */

export interface Rates { concept?: number; execution?: number; detail?: number; reasons: string[]; parts: Record<string, number> }
export const EMPTY: Rates = { reasons: [], parts: {} };
export const hasRates = (r: Rates): boolean => r.concept != null || r.execution != null || r.detail != null || r.reasons.length > 0 || Object.keys(r.parts).length > 0;
/** What the browser kept, read safely. */
export function readRates(v: unknown): Rates {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const int = (x: unknown, lo: number, hi: number) => (typeof x === "number" && Number.isInteger(x) && x >= lo && x <= hi ? x : undefined);
  const c = int(o.concept, 1, 10), e = int(o.execution, 1, 10), d = int(o.detail, -5, 5);
  const parts = Object.fromEntries(Object.entries((o.parts && typeof o.parts === "object" ? o.parts : {}) as Record<string, unknown>).filter(([, n]) => int(n, 1, 10)) as [string, number][]);
  return { ...(c ? { concept: c } : {}), ...(e ? { execution: e } : {}), ...(d != null ? { detail: d } : {}), reasons: Array.isArray(o.reasons) ? o.reasons.filter((x): x is string => typeof x === "string") : [], parts };
}
/** A press on the number he already gave takes it off. */
export function setScale(r: Rates, scale: "concept" | "execution" | "detail", n: number): Rates { const out = { ...r }; if (out[scale] === n) delete out[scale]; else out[scale] = n; return out; }
export const flipReason = (r: Rates, id: string): Rates => ({ ...r, reasons: r.reasons.includes(id) ? r.reasons.filter((x) => x !== id) : [...r.reasons, id] });
export function setPart(r: Rates, part: string, n: number): Rates { const parts = { ...r.parts }; if (parts[part] === n) delete parts[part]; else parts[part] = n; return { ...r, parts }; }

/* ------------------------------------------------------------------------------------------ what the round has taught */

export interface RatedOption { key: string; label: string; desc?: string; score?: number; rates: Rates }
/** The best rated option of each part, 7 or more: what the next model starts from. */
export function bestParts(options: readonly RatedOption[]): { part: string; key: string; n: number }[] {
  const best = new Map<string, { part: string; key: string; n: number }>();
  for (const o of options) for (const [part, n] of Object.entries(o.rates.parts)) if (n >= 7 && n > (best.get(part)?.n ?? 0)) best.set(part, { part, key: o.key, n });
  return [...best.values()].sort((a, b) => b.n - a.n || a.part.localeCompare(b.part));
}
/**
 * The box count J wants next. Too many at one count and liked at a lower one: stay between the liked one and the one that
 * was too much (and the same the other way). "" when his marks do not say.
 */
export function boxAdvice(options: readonly RatedOption[]): string {
  const rows = options.flatMap((o) => { const n = boxesOf(o); return n ? [{ n, o }] : []; });
  const said = (id: string) => rows.filter((r) => r.o.rates.reasons.includes(id)).map((r) => r.n);
  const much = said("manyboxes"), few = said("fewboxes"), right = said("boxcount");
  if (!much.length && !few.length && !right.length) return "";
  const blamed = new Set([...much, ...few]);
  const liked = rows.filter((r) => !blamed.has(r.n) && (r.o.score ?? 0) >= 7).sort((a, b) => (b.o.score ?? 0) - (a.o.score ?? 0))[0]?.n;
  const good = right.length ? right[right.length - 1]! : liked, hi = much.length ? Math.min(...much) : null, lo = few.length ? Math.max(...few) : null;
  const bits = [good ? `${good} boxes is the best so far` : "", hi ? `${hi} is too many` : "", lo ? `${lo} is too few` : ""].filter(Boolean);
  const from = good ?? lo, to = hi;
  const next = from && to && from < to ? `Next round: between ${from} and ${to}, closer to ${from}.` : lo && good && lo < good ? `Next round: between ${lo} and ${good}, closer to ${good}.` : to ? `Next round: under ${to}.` : good ? `Next round: near ${good}.` : `Next round: over ${lo}.`;
  return `Boxes: ${bits.join(", ")}. ${next}`;
}

/** What goes to the chat after "Rated 8/10 (Great)": the scales, the reasons by side, the parts, and what the round has taught. */
export function rateWords(r: Rates, o: { kind?: Kind; round?: readonly RatedOption[] } = {}): string {
  const lines: string[] = [];
  const scales = [r.concept != null ? `concept ${r.concept}/10` : "", r.execution != null ? `execution ${r.execution}/10` : "", r.detail != null ? `detail: ${detailWord(r.detail).toLowerCase()} (${r.detail > 0 ? "+" : ""}${r.detail}; 0 is best)` : ""].filter(Boolean);
  if (scales.length) lines.push(`Scales: ${scales.join(", ")}.`);
  for (const side of ["good", "bad", "much"] as const) {
    const mine = r.reasons.flatMap((id) => { const x = (o.kind ? REASONS[o.kind].find((y) => y.id === id) : undefined) ?? EVERY.find((y) => y.id === id); return x && x.side === side ? [x.say.toLowerCase()] : []; });
    if (mine.length) lines.push(`${SIDE[side].word}: ${mine.join(", ")}.`);
  }
  for (const reason of r.reasons) if (reason.startsWith("Design · ")) lines.push(reason);
  const parts = Object.entries(r.parts).sort((a, b) => b[1] - a[1]);
  if (parts.length) lines.push(`Parts of this one: ${parts.map(([p, n]) => `${p.toLowerCase()} ${n}/10`).join(", ")}.`);
  if (o.round && hasRates(r)) {
    const best = bestParts(o.round), boxes = boxAdvice(o.round);
    if (best.length) lines.push(`Start the next one with my best rated parts, polished: ${best.map((b) => `${b.part.toLowerCase()} from ${b.key.toUpperCase()} (${b.n}/10)`).join(", ")}.`);
    if (boxes) lines.push(boxes);
  }
  return lines.join("\n");
}

/* ------------------------------------------------------------------------------------- how many of a chat's are answered */

export interface TallyItem { id: string; who: string; open: boolean }
/** Per chat, how many of its questions are answered, of how many. */
export function tally(items: readonly TallyItem[]): Map<string, { done: number; of: number }> {
  const out = new Map<string, { done: number; of: number }>(), seen = new Set<string>();
  for (const x of items) {
    if (!x.who || seen.has(`${x.who}\u0001${x.id}`)) continue;
    seen.add(`${x.who}\u0001${x.id}`);
    const t = out.get(x.who) ?? { done: 0, of: 0 };
    out.set(x.who, { done: t.done + (x.open ? 0 : 1), of: t.of + 1 });
  }
  return out;
}
