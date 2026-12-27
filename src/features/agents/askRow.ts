/**
 * 💬 QHUB6 (J, 29 Nov 18:58: "give it another layer of slim buttons including a question cycler that switches between
 * chats questions indicated by the coolor of the console bar … with the button being the icon of the chat and color pane
 * matched as well"; 19:02: "the differences between these moon landings exemplified better … the outline new updates
 * glow and thers a small explanation"; 19:11: "when i click iterations the options should be 3 6 or 9").
 * Import-free, so node tests read it directly.
 */

/** One chat with open questions: a button in the question row, in that chat's own icon and colour. */
export type AskChip = { chat: string; code: string; icon: string; tone: string; ids: string[] };
type Asking = { id: string; who: string; chat?: { id: string; code?: string; name: string; emoji?: string } | null };

/** The question row's buttons: one per asking chat, in the order their first question comes; its questions in order. */
export function askChips(list: readonly Asking[], toneOf: (chatId: string) => string, iconOf: (emoji: string) => string = (e) => e): AskChip[] {
  const out: AskChip[] = [];
  const at = new Map<string, AskChip>();
  for (const q of list) {
    const key = q.chat?.id || `who:${q.who}`;
    let c = at.get(key);
    if (!c) {
      c = { chat: key, code: q.chat?.code || q.chat?.name || q.who || "A chat", icon: q.chat?.emoji ? iconOf(q.chat.emoji) : "💬", tone: toneOf(key), ids: [] };
      at.set(key, c);
      out.push(c);
    }
    if (!c.ids.includes(q.id)) c.ids.push(q.id);
  }
  return out;
}

/** What a press on a chip opens: its first question, or (pressed again while one of its own is shown) the next of its own. */
export function nextAskId(chip: AskChip, on: string | null): string {
  const i = on ? chip.ids.indexOf(on) : -1;
  return chip.ids[i < 0 ? 0 : (i + 1) % chip.ids.length] ?? "";
}

/** The chip whose question is shown, or null. */
export const chipOf = (chips: readonly AskChip[], on: string | null): AskChip | null => (on ? chips.find((c) => c.ids.includes(on)) ?? null : null);

/**
 * What makes one option different, for the glow: `says` the small explanation, `box` (optional) where on the option's
 * picture it is, as fractions of the picture [x, y, w, h]. The round and question format's new `diff` field takes a
 * string, a list of strings, or a list of { says, box }.
 */
export type DiffPart = { says: string; box?: [number, number, number, number] };
export function readDiff(raw: unknown): DiffPart[] {
  const one = (x: unknown): DiffPart | null => {
    if (typeof x === "string") return x.trim() ? { says: x.trim() } : null;
    if (!x || typeof x !== "object") return null;
    const o = x as { says?: unknown; text?: unknown; box?: unknown };
    const says = typeof o.says === "string" ? o.says.trim() : typeof o.text === "string" ? o.text.trim() : "";
    if (!says) return null;
    const b = Array.isArray(o.box) && o.box.length === 4 && o.box.every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1) ? (o.box as [number, number, number, number]) : null;
    return b && b[2] > 0 && b[3] > 0 ? { says, box: b } : { says };
  };
  if (Array.isArray(raw)) return raw.map(one).filter((x): x is DiffPart => !!x).slice(0, 6);
  const x = one(raw);
  return x ? [x] : [];
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
/** Short phrases of an option's words: split at sentence ends, commas, semicolons, colons and dashes. */
const phrases = (s: string) => s.split(/(?<=[.!?])\s+|[,;:]\s+|\s+[–—-]\s+/).map((x) => x.trim().replace(/[.!?]+$/, "")).filter((x) => norm(x).length > 2);

/**
 * The differences of option `key` from the others: its own `diff` when the chat wrote one, else the phrases of its words
 * (`gives`, `why` or `desc`) that no other option has, at most three. Empty when nothing stands out.
 */
export function diffOf(options: readonly { key: string; desc?: string; diff?: readonly DiffPart[] }[], key: string): DiffPart[] {
  const o = options.find((x) => x.key === key);
  if (!o) return [];
  if (o.diff && o.diff.length) return [...o.diff];
  const others = options.filter((x) => x.key !== key).map((x) => norm(x.desc ?? ""));
  if (!others.length) return [];
  return phrases(o.desc ?? "").filter((p) => !others.some((w) => w.includes(norm(p)))).slice(0, 3).map((says) => ({ says }));
}

/**
 * Iterations (J, 19:11): off, 3, 6 or 9 takes. The cost is an estimate per take from a fixed table: making one picture
 * take and looking at it once is about 40k tokens (lanes measured a picture Read at ~30k, plus the making), so 3 ≈ 120k.
 */
export const ITER_STEPS = [0, 3, 6, 9] as const;
export type IterStep = (typeof ITER_STEPS)[number];
export const TOKENS_PER_TAKE = 40_000;
export const nextIter = (n: number): IterStep => ITER_STEPS[(ITER_STEPS.indexOf(n as IterStep) + 1) % ITER_STEPS.length]!;
export const iterCost = (n: number): string => (n > 0 ? `≈${Math.round((n * TOKENS_PER_TAKE) / 1000)}k tokens` : "");

/**
 * Files by round (J, 29 Nov ~11:15: "I need a better system to navigate files, the files should show me which roud im in
 * in the coordinator panel"): the picture rounds' takes grouped by chat, each chat's rounds newest first, chats with the
 * newest round first. A round's number comes from its title ("Round 3"), else its id ("moon-3"), else its order.
 */
export type RoundTake = { key: string; label: string; model?: string; glb?: string; picture?: string; /** 🔠 QBOARD: the clip / state this take shows of its model. */ clip?: string };
/** 🎛 ROUNDDESK 2: `open` while J has not chosen it and its question is not answered or closed. */
export type FileRound = { id: string; n: number; title: string; at: string; takes: RoundTake[]; open?: boolean };
export type ChatRounds = { lane: string; code: string; icon: string; tone: string; rounds: FileRound[] };
type RoundIn = { id: string; lane: string; title: string; at?: string; chosen?: string; options: readonly RoundTake[] };
/** A question as the feed has it, for the rounds that are only a question with pictures or model takes. */
type QuestionIn = { id: string; about: string; lane?: string; question: string; answer: string; closed?: boolean; askedAt?: string; options: readonly RoundTake[] };

/**
 * 🎛 ROUNDDESK 2 (J, 30 Nov ~03:20: "why isnt the rounds in this list of projects they all seem to be scattered"): every
 * round, open or not, plus every open question whose options are pictures or model takes but that no round names, each
 * marked open or answered. A round is answered when J chose it or its question (the same id) has an answer or is closed.
 */
export function allRounds(rounds: readonly RoundIn[], questions: readonly QuestionIn[]): (RoundIn & { open: boolean })[] {
  const q = new Map(questions.map((d) => [d.id, d]));
  const done = (d: QuestionIn | undefined) => !!d && (!!d.answer.trim() || d.closed === true);
  const out = rounds.map((r) => ({ ...r, open: !(r.chosen ?? "").trim() && !done(q.get(r.id)) }));
  const have = new Set(rounds.map((r) => r.id));
  for (const d of questions) {
    if (have.has(d.id) || done(d)) continue;
    const takes = d.options.filter((o) => o.picture || o.glb || o.model);
    if (!takes.length) continue;
    out.push({ id: d.id, lane: d.lane || d.about.toLowerCase(), title: d.question, at: d.askedAt ?? "", options: takes, open: true });
  }
  return out;
}
export function roundNo(r: { id: string; title: string }): number {
  const t = /round[\s_-]*(\d+)/i.exec(r.title) ?? /round[\s_-]*(\d+)/i.exec(r.id) ?? /[-_]r?(\d+)$/i.exec(r.id);
  return t ? Number(t[1]) : 0;
}
export function roundsByChat(rounds: readonly RoundIn[], chatOf: (lane: string) => { code: string; icon: string; tone: string } | null): ChatRounds[] {
  const by = new Map<string, ChatRounds>();
  rounds.forEach((r, i) => {
    const lane = r.lane || "?";
    let g = by.get(lane);
    if (!g) {
      const c = chatOf(lane);
      g = { lane, code: c?.code || lane.toUpperCase(), icon: c?.icon || "💬", tone: c?.tone || "#9fe3ff", rounds: [] };
      by.set(lane, g);
    }
    const n = roundNo(r) || i + 1;
    const open = (r as { open?: boolean }).open;
    g.rounds.push({ id: r.id, n, title: r.title, at: r.at ?? "", takes: r.options.map((o) => ({ key: o.key, label: o.label, ...(o.model ? { model: o.model } : {}), ...(o.glb ? { glb: o.glb } : {}), ...(o.picture ? { picture: o.picture } : {}), ...(o.clip && o.glb ? { clip: o.clip } : {}) })), ...(typeof open === "boolean" ? { open } : {}) });
  });
  const when = (r: FileRound) => Date.parse(r.at) || 0;
  const out = [...by.values()];
  /* 🎛 ROUNDDESK 2: open rounds first, in each chat and across chats. */
  for (const g of out) g.rounds.sort((a, b) => Number(b.open === true) - Number(a.open === true) || when(b) - when(a) || b.n - a.n);
  const opens = (g: ChatRounds) => g.rounds.some((r) => r.open === true);
  return out.sort((a, b) => Number(opens(b)) - Number(opens(a)) || when(b.rounds[0]!) - when(a.rounds[0]!));
}
/** The round J is in: the question shown (its id), else the round of a take on the board (by model name). */
export function roundInView(groups: readonly ChatRounds[], on: string | null, onBoard: readonly string[]): string | null {
  const names = new Set(onBoard.map((x) => x.replace(/\.(glb|gltf)$/i, "").trim().toLowerCase()));
  for (const g of groups) for (const r of g.rounds) if (r.id === on) return r.id;
  for (const g of groups) for (const r of g.rounds) if (r.takes.some((t) => t.model && names.has(t.model.toLowerCase()))) return r.id;
  return null;
}

/**
 * Part 3 (J, 19:50: "maybe a button to sort questions by chat or recency"): newest first, or grouped by the asking chat
 * (chats in name order, each chat's newest first).
 */
export type AskSort = "recent" | "chat";
export function sortAsks<T extends { at: number; code: string }>(list: readonly T[], by: AskSort): T[] {
  const out = [...list];
  return by === "chat" ? out.sort((a, b) => a.code.localeCompare(b.code) || b.at - a.at) : out.sort((a, b) => b.at - a.at);
}

/**
 * QHUB6 Part 5 (J, 30 Nov 00:56: "i already answered this question with a tweak why am i still seeing it"): a Tweak is
 * J's answer, saved as the question's answer (the question then leaves), naming the option it tweaks.
 */
export const tweakAnswer = (key: string, label: string, words: string): string => {
  const k = key.trim().toUpperCase(), l = label.trim(), w = words.trim();
  return k ? `Tweak ${k}${l && l.toUpperCase() !== k ? ` (${l})` : ""}: ${w}` : `Tweak: ${w}`;
};

/** A suggested answer standing in J's message box: the question it answers, the option (none for a tweak) and its words. */
export type AskFill = { id: string; key: string; text: string };
/** "A: Matte black"; the letter alone when the option has no words of its own. */
export const suggestAnswer = (id: string, key: string, label: string): AskFill => {
  const k = key.trim().toUpperCase(), l = label.replace(/\s+/g, " ").trim();
  return { id, key, text: l && l.toUpperCase() !== k ? `${k}: ${l}` : k };
};
/**
 * J: "questions are answered by simply me clicking on it and it popping up into my box … to edit in my line". What the box
 * holds after a letter: an untouched suggestion is swapped for the new one; J's own words always stay, with it below them.
 */
export function fillAnswer(draft: string, was: AskFill | null, next: AskFill): string {
  const held = draft.trimEnd();
  if (was && (held === was.text || held.endsWith(`\n${was.text}`))) return held.slice(0, held.length - was.text.length) + next.text;
  return held ? `${held}\n${next.text}` : next.text;
}
/** What Send answers with: the option itself when its suggestion is untouched, else J's words; null when there is nothing to say yet. */
export function answerIn(draft: string, fill: AskFill): { key: string } | { words: string } | null {
  const words = draft.trim();
  if (!words) return null;
  if (words !== fill.text) return { words };
  return fill.key ? { key: fill.key } : null;
}

/* ---- J's one message box, for a group message or an answer ---- */

/** Words in the box and what they are for: the question `on`, a message he replies to, or neither (a plain message). */
export type Held<S, R> = { text: string; on: { s: S; fill: AskFill } | null; reply: R | null };
/** The box now, and the words put aside while he answers something else, the newest last. */
export type AnswerBox<S, R> = Held<S, R> & { aside: Held<S, R>[] };
export const emptyBox = <S, R>(): AnswerBox<S, R> => ({ text: "", on: null, reply: null, aside: [] });

/** True when J wrote some of it: an untouched suggestion can be had again with one press, so it is never kept. */
const hasOwn = <S, R>(h: Held<S, R>) => !!h.text.trim() && !(h.on && h.text.trim() === h.on.fill.text.trim());
const heldNow = <S, R>({ text, on, reply }: Held<S, R>): Held<S, R> => ({ text, on, reply });
const withAside = <S, R>(box: AnswerBox<S, R>) => (hasOwn(box) ? [...box.aside, heldNow(box)] : box.aside);
const giveBack = <S, R>(aside: Held<S, R>[]): AnswerBox<S, R> => (aside.length ? { ...aside.at(-1)!, aside: aside.slice(0, -1) } : emptyBox());

/** A letter or Tweak was pressed: the same question swaps its suggestion, another one starts clean with J's words put aside. */
export function fillBox<S, R>(box: AnswerBox<S, R>, s: S, fill: AskFill): AnswerBox<S, R> {
  if (box.on?.fill.id === fill.id) return { ...box, text: fillAnswer(box.text, box.on.fill, fill), on: { s, fill } };
  const aside = withAside(box), before = aside.findLast((h) => h.on?.fill.id === fill.id);
  return { text: before ? fillAnswer(before.text, before.on!.fill, fill) : fill.text, on: { s, fill }, reply: null, aside: aside.filter((h) => h !== before) };
}
/** J typed; an emptied box answers nothing. */
export const typeBox = <S, R>(box: AnswerBox<S, R>, text: string): AnswerBox<S, R> => ({ ...box, text, on: text.trim() ? box.on : null });
/** Reply was pressed on a message: an answer he was writing waits, a plain message becomes the reply. */
export const replyBox = <S, R>(box: AnswerBox<S, R>, reply: R): AnswerBox<S, R> =>
  box.on ? { text: "", on: null, reply, aside: withAside(box) } : { ...box, reply };
/** Not an answer after all, or "Bring back": the words put aside return; what he wrote since stays too. */
export function unfillBox<S, R>(box: AnswerBox<S, R>): AnswerBox<S, R> {
  const last = box.aside.at(-1);
  if (!last) return { ...box, on: null };
  if (!hasOwn(box)) return giveBack(box.aside);
  const rest = box.aside.slice(0, -1);
  /* Words for a question are never mixed with others: these wait in turn. */
  return last.on ? { ...last, aside: [...rest, { ...heldNow(box), on: null }] } : { ...last, text: `${last.text.trimEnd()}\n${box.text}`, reply: last.reply ?? box.reply, aside: rest };
}
/** `sent` went out: the words put aside return, and what J did in the box meanwhile is left alone. */
export function sentBox<S, R>(box: AnswerBox<S, R>, sent: Held<S, R>): AnswerBox<S, R> {
  const same = (h: Held<S, R>) => h.text === sent.text && h.on === sent.on && h.reply === sent.reply;
  return same(box) ? giveBack(box.aside) : { ...box, aside: box.aside.filter((h) => !same(h)) };
}
/** Everything J typed that is still here, for a box that keeps its draft over a reload; a suggestion is not his. */
export const typedWords = <S, R>(box: AnswerBox<S, R>): string => [...box.aside, box].filter(hasOwn).map((h) => h.text).join("\n");
/** Whether a letter fills J's line: always where letters could not be ticked (pictures), never where he may tick several. */
export const fillsLine = (q: { visual: boolean; multi: boolean }): boolean => q.visual || !q.multi;
/** The box's height in rows for browsers that do not size it by its words: three at least, six at most. */
export const boxRows = (text: string): number => Math.min(6, Math.max(3, text.split("\n").length));

/**
 * (J, 29 Nov 22:54: "some thing is automatically dragging my selection … back to the first option after like 3 seconds"):
 * a wanted option is followed once per press (its `n`), never again when the feed re-reads and rebuilds the options.
 */
export const followWant = (want: { id: string; n: number } | null, slideId: string, seen: number): boolean => !!want && want.id === slideId && want.n !== seen;
