/**
 * 📨 INBOX, THE PURE PART (J, 21 and 22 Nov 2026: "If i got these messages in the builder I would like to see how
 * these questions would come up, then im going to try and import that as an interface"; "as a first part of each
 * message to summarize the updates"; "I can jump to the most recent instruction guide … as well as most recent
 * photos").
 *
 * What the Helper hands over beside the feed (`helper/server/inbox.ts`: the Since list, the guides, the Mark up
 * pictures) made sense of, and what the shelf and the cards show from it and from the feed. No React and no
 * imports but the feed's own types, so tests/inbox.mjs imports it straight.
 */
import { chatsAbout, isOpen, pictureKind, underHandovers, type Decision, type LaneChat, type LanesFeed, type PictureRound } from "../lanes.ts";

export interface SinceLine { text: string }
export interface Guide { title: string; date: string; file: string; what: string; todo: string; body: string }
/** A picture J can jump to: where it is read (a path the picture door serves), what it is, whose, and when. */
export interface InboxPicture { path: string; name: string; from: string; at: number }
export interface Inbox { since: { untold: SinceLine[]; told: SinceLine[] }; guides: Guide[]; pictures: InboxPicture[] }

export const EMPTY: Inbox = { since: { untold: [], told: [] }, guides: [], pictures: [] };
const words = (v: unknown) => (typeof v === "string" ? v : "");

/** The inbox as the Helper wrote it; anything it can't read is left out, never guessed at. */
export function readInbox(raw: unknown): Inbox {
  const r = raw as { since?: { untold?: unknown; told?: unknown }; guides?: unknown; pictures?: unknown } | null;
  if (!r || typeof r !== "object") return EMPTY;
  const lines = (v: unknown): SinceLine[] => (Array.isArray(v) ? v.flatMap((l) => (l && typeof l === "object" && words((l as SinceLine).text).trim() ? [{ text: words((l as SinceLine).text).trim() }] : [])) : []);
  const guides = Array.isArray(r.guides) ? (r.guides as Record<string, unknown>[]).flatMap((g) => (g && typeof g === "object" && words(g.title).trim() ? [{ title: words(g.title).trim(), date: words(g.date), file: words(g.file), what: words(g.what), todo: words(g.todo), body: words(g.body) }] : [])) : [];
  const pictures = Array.isArray(r.pictures) ? (r.pictures as Record<string, unknown>[]).flatMap((p) => {
    const path = p && typeof p === "object" ? underHandovers(words(p.path)) : "";
    return pictureKind(path) === "image" ? [{ path, name: nameOfPath(path), from: "Mark up", at: typeof p.at === "number" && Number.isFinite(p.at) ? p.at : 0 }] : [];
  }) : [];
  return { since: { untold: lines(r.since?.untold), told: lines(r.since?.told) }, guides, pictures };
}

const nameOfPath = (p: string) => p.slice(p.lastIndexOf("/") + 1);
const timeOf = (at: string | undefined) => { const t = at ? Date.parse(at) : NaN; return Number.isFinite(t) ? t : 0; };

/**
 * Every picture sent or received, newest first: the Mark up pictures (what J sent), each chat's finished files
 * that are pictures, and the picture rounds' options. One path shows once.
 */
export function picturesOf(feed: LanesFeed | null, inbox: Inbox): InboxPicture[] {
  const out: InboxPicture[] = [...inbox.pictures];
  for (const x of feed?.coordinators.flatMap((c) => c.chats) ?? []) {
    for (const f of x.files ?? []) {
      const path = underHandovers(f.path);
      if (pictureKind(path) === "image") out.push({ path, name: f.label || nameOfPath(path), from: badge(x), at: timeOf(x.lastSeen) });
    }
  }
  for (const r of feed?.rounds ?? []) for (const o of r.options) if (pictureKind(o.picture) === "image") out.push({ path: o.picture, name: `${r.title}: ${o.label}`, from: r.lane || "a round", at: timeOf(r.at) });
  const seen = new Set<string>();
  return out.map((p, i) => ({ p, i })).sort((a, b) => b.p.at - a.p.at || a.i - b.i).map((o) => o.p).filter((p) => (seen.has(p.path) ? false : (seen.add(p.path), true)));
}

/** 🗂️ HEADER (J, 23 Nov): the pictures under the chat that sent each, the chat with the newest picture first. */
export function picturesByChat(pics: InboxPicture[]): { from: string; list: InboxPicture[] }[] {
  const m = new Map<string, InboxPicture[]>();
  for (const p of pics) { const k = p.from || "Not said"; m.set(k, [...(m.get(k) ?? []), p]); }
  return [...m].map(([from, list]) => ({ from, list }));
}

/** A chat as J reads it: its emoji and code word, else its name. */
export const badge = (x: LaneChat) => (x.code ? `${x.emoji ? `${x.emoji} ` : ""}${x.code}` : x.realName ?? x.name);

/** The open questions under one head each: the chat a question is about (alike questions together), in the feed's order. */
export interface QuestionGroup { key: string; who: string; chat: LaneChat | null; list: Decision[] }
export function groupQuestions(feed: LanesFeed, questions: Decision[] = feed.questions): QuestionGroup[] {
  const groups = new Map<string, QuestionGroup>();
  for (const d of questions) {
    const chat = chatsAbout(feed, d.about)[0] ?? null;
    const key = chat?.id ?? `about:${d.about.toLowerCase() || "coordinator"}`;
    const g = groups.get(key) ?? { key, who: chat ? badge(chat) : d.about || d.askedBy || "the coordinator", chat, list: [] };
    g.list.push(d);
    groups.set(key, g);
  }
  return [...groups.values()];
}

/**
 * 🔀 SORT (J, 24 Nov: "make sure questions can be sorted by chat or type or date"): the questions list in one of three
 * orders, J's last pick kept. `chat` puts them under the chat that asked (`askedBy`, a chat id or a label; else the chat
 * the question is about); `type` under what it is about (`about`: "Unused tools", "Mark up colour"); `date` under the
 * day it was asked, newest day first. Every group lists its newest question first.
 */
export type QuestionSort = "chat" | "type" | "date";
export const QUESTION_SORTS: { key: QuestionSort; label: string }[] = [{ key: "chat", label: "Chat" }, { key: "type", label: "Type" }, { key: "date", label: "Date" }];
export const isQuestionSort = (v: unknown): v is QuestionSort => v === "chat" || v === "type" || v === "date";

/** A question closed because another chat asked the same one ("Merged into instruct-4"): shown nowhere. */
export const isMerged = (d: Decision) => /^merged into\b/i.test(d.answer.trim());

const askedAt = (d: Decision) => timeOf(d.asked || d.askedAt);

/** The chat that asked: by its id, else the chat it is about, else the label it was asked under. */
export function askerOf(feed: LanesFeed, d: Decision): { key: string; who: string; chat: LaneChat | null } {
  const by = d.askedBy ? feed.coordinators.flatMap((c) => c.chats).find((x) => x.id === d.askedBy) ?? null : null;
  if (by) return { key: by.id, who: badge(by), chat: by };
  const about = chatsAbout(feed, d.about)[0] ?? null;
  if (about) return { key: about.id, who: badge(about), chat: about };
  if (d.askedBy && !/^local_/.test(d.askedBy)) return { key: `by:${d.askedBy}`, who: d.askedBy, chat: null };
  return { key: "coordinator", who: "the coordinator", chat: null };
}

export function sortQuestions(feed: LanesFeed, questions: Decision[], by: QuestionSort): QuestionGroup[] {
  const groups = new Map<string, QuestionGroup>();
  const newest = [...questions].sort((a, b) => askedAt(b) - askedAt(a));
  for (const d of newest) {
    const asker = askerOf(feed, d);
    const at = askedAt(d);
    const key = by === "chat" ? asker.key : by === "type" ? `type:${d.about.trim().toLowerCase() || "other"}` : `day:${at ? new Date(at).toDateString() : "unknown"}`;
    const who = by === "chat" ? asker.who : by === "type" ? d.about.trim() || "Other" : at ? dayOf(at) : "No date";
    const g = groups.get(key) ?? { key, who, chat: by === "chat" ? asker.chat : null, list: [] };
    g.list.push(d);
    groups.set(key, g);
  }
  return [...groups.values()];
}

/*
 * 🧩 SETPICK 2 (J, 26 Nov 2026: "are the questions in infoline not in the 14 questions and guides?"; asked "Count picture
 * rounds in Questions & guides too?", he pressed Yes, add them): an open picture round waits on J as a written question
 * does, so it counts with them and stands in the same list, under its chat, as a card of its own.
 */
/** The picture rounds that still wait on J: no choice yet, not closed. */
export const openRounds = (feed: LanesFeed | null): PictureRound[] => (feed?.rounds ?? []).filter((r) => !r.chosen);
/** How many things wait on J: the open written questions and the open picture rounds. */
export const waitingCount = (feed: LanesFeed | null): number => waitingOf(feed).length;
/**
 * 🧩 SETPICK 4 part G (J, 27 Nov: "I want every one from every coordinator routed here and none left behind"): every
 * thing that waits on J, once: the open written questions (not merged, not a set inside an open round, which waits as
 * that round) and the open picture rounds. The Questions count and the cubes both read this one list.
 */
export function waitingOf(feed: LanesFeed | null): Ask[] {
  const rounds = openRounds(feed);
  const inRounds = new Set(rounds.flatMap((r) => r.sets.flatMap((s) => (s.question ? [s.question] : []))));
  return [
    ...(feed?.questions ?? []).filter((d) => isOpen(d) && !isMerged(d) && !inRounds.has(d.id)).map((d): Ask => ({ kind: "question", id: d.id, d })),
    ...rounds.map((r): Ask => ({ kind: "round", id: r.id, r })),
  ];
}
/** When a waiting thing was put up (ms; 0 when nothing says). */
export const askTime = (a: Ask): number => (a.kind === "round" ? timeOf(a.r.at ?? "") : askedAt(a.d));
const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
/** The chat a round belongs to: its `lane` as a chat's lane, name, id or code word. */
export function roundChat(feed: LanesFeed, r: PictureRound): LaneChat | null {
  const a = flat(r.lane);
  return chatsAbout(feed, r.lane)[0] ?? (a ? feed.coordinators.flatMap((c) => c.chats).find((x) => flat(x.code ?? "") === a) ?? null : null);
}
/** One thing waiting on J in the Questions list: a written question, or a picture round. */
export type Ask = { kind: "question"; id: string; d: Decision } | { kind: "round"; id: string; r: PictureRound };
export interface AskGroup { key: string; who: string; chat: LaneChat | null; list: Ask[] }
export const ROUND_TYPE = "Picture round";
/** `sortQuestions` over questions and rounds together: Chat (the round's own chat), Type ("Picture round"), Date (when it was put up). */
export function sortAsks(feed: LanesFeed, questions: Decision[], rounds: PictureRound[], by: QuestionSort): AskGroup[] {
  const all = [
    ...questions.map((d) => ({ ask: { kind: "question", id: d.id, d } as Ask, at: askedAt(d) })),
    ...rounds.map((r) => ({ ask: { kind: "round", id: r.id, r } as Ask, at: timeOf(r.at) })),
  ].map((x, i) => ({ ...x, i })).sort((a, b) => b.at - a.at || a.i - b.i);
  const groups = new Map<string, AskGroup>();
  for (const { ask, at } of all) {
    const chat = ask.kind === "round" ? roundChat(feed, ask.r) : null;
    const asker = ask.kind === "question" ? askerOf(feed, ask.d) : chat ? { key: chat.id, who: badge(chat), chat } : { key: `by:${ask.r.lane || "round"}`, who: ask.r.lane || "a round", chat: null };
    const about = ask.kind === "question" ? ask.d.about.trim() : ROUND_TYPE;
    const key = by === "chat" ? asker.key : by === "type" ? `type:${about.toLowerCase() || "other"}` : `day:${at ? new Date(at).toDateString() : "unknown"}`;
    const who = by === "chat" ? asker.who : by === "type" ? about || "Other" : at ? dayOf(at) : "No date";
    const g = groups.get(key) ?? { key, who, chat: by === "chat" ? asker.chat : null, list: [] };
    g.list.push(ask);
    groups.set(key, g);
  }
  return [...groups.values()];
}

/** A short date for the shelf: "22 Nov". */
export function dayOf(at: number): string {
  return at > 0 ? new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "";
}

/** 🗂 MODLIB: "library" is the model folders laid out (`src/features/modlib`), not an inbox list. */
export type ShelfKey = "since" | "questions" | "guides" | "pictures" | "library";
export interface ShelfItem { key: ShelfKey; label: string; count: number; newest: string; when: string }
/** The shelf's four jumps: how many each holds, and its newest one's name and date. */
export function shelfOf(feed: LanesFeed | null, inbox: Inbox): ShelfItem[] {
  const open = (feed?.questions ?? []).filter(isOpen);
  const newestQ = [...open].sort((a, b) => timeOf(b.asked) - timeOf(a.asked))[0];
  /* 🧩 SETPICK 2: the open picture rounds count with the questions; the newest of either names the tab. */
  const rounds = openRounds(feed), newestR = [...rounds].sort((a, b) => timeOf(b.at) - timeOf(a.at))[0];
  const roundNewer = !!newestR && (!newestQ || timeOf(newestR.at) > timeOf(newestQ.asked));
  const pics = picturesOf(feed, inbox);
  const g = inbox.guides[0];
  const firstSince = sinceParts(inbox.since.untold[0]?.text ?? inbox.since.told[0]?.text ?? "");
  return [
    { key: "since", label: "Since", count: inbox.since.untold.length, newest: clip(firstSince.words), when: firstSince.when.replace(/ \(.*$/, "") },
    { key: "questions", label: "Questions", count: waitingCount(feed), newest: clip(roundNewer ? newestR!.title : newestQ?.question ?? ""), when: roundNewer ? dayOf(timeOf(newestR!.at)) : newestQ ? dayOf(timeOf(newestQ.asked)) : "" },
    { key: "guides", label: "Guides", count: inbox.guides.length, newest: g?.title ?? "", when: (g?.date ?? "").replace(/ \d{4}$/, "") },
    { key: "pictures", label: "Pictures", count: pics.length, newest: pics[0]?.name ?? "", when: pics[0] ? dayOf(pics[0].at) : "" },
  ].map((s) => ({ ...s, key: s.key as ShelfKey }));
}
const clip = (s: string, n = 60) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** A Since line apart: the colour word in front "(blue)", the date and who "22 Nov (C22)", and the words. */
export function sinceParts(text: string): { colour: string; when: string; words: string } {
  const m = /^(?:\((\w+)\)\s*)?(\d{1,2} [A-Za-z]{3,9}(?: \([^)]*\))?)?[:,]?\s*(.*)$/s.exec(text);
  return { colour: m?.[1] ?? "", when: m?.[2] ?? "", words: (m?.[3] ?? text).trim() };
}

/* ---- a guide, whole, as plain parts ---- */

export type GuideBlock = { kind: "h"; level: number; text: string } | { kind: "p"; text: string } | { kind: "li"; text: string } | { kind: "code"; text: string } | { kind: "quote"; text: string };
/** A guide's words as headings, paragraphs, list lines, quotes and code: enough to read it whole, with no pictures of text. */
export function guideBlocks(body: string): GuideBlock[] {
  const out: GuideBlock[] = [];
  let code: string[] | null = null, para: string[] = [];
  const flush = () => { if (para.length) { out.push({ kind: "p", text: para.join(" ") }); para = []; } };
  for (const raw of body.replace(/\r\n?/g, "\n").split("\n")) {
    if (/^\s*```/.test(raw)) { if (code) { out.push({ kind: "code", text: code.join("\n") }); code = null; } else { flush(); code = []; } continue; }
    if (code) { code.push(raw); continue; }
    const h = /^(#{1,6})\s+(.*)$/.exec(raw), li = /^\s*(?:[-*]|\d+[.)])\s+(.*)$/.exec(raw), q = /^\s*>\s?(.*)$/.exec(raw);
    if (h) { flush(); out.push({ kind: "h", level: h[1]!.length, text: plainMd(h[2]!) }); }
    else if (li) { flush(); out.push({ kind: "li", text: plainMd(li[1]!) }); }
    else if (q) { flush(); out.push({ kind: "quote", text: plainMd(q[1]!) }); }
    else if (!raw.trim()) flush();
    else para.push(plainMd(raw.trim()));
  }
  if (code) out.push({ kind: "code", text: code.join("\n") });
  flush();
  return out;
}
/** Markdown's marks taken off a line: bold, code ticks and links read as their words. */
export const plainMd = (s: string) => s.replace(/\*\*(.+?)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
