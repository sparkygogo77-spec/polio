"use client";
/**
 * 🅿️ PARK: PROMPTS PUT TO THE SIDE, AND WHEN TO SEND THEM TOGETHER (J, 20 Nov 2026: "put that prompt off to the side
 * until the builder based off its data lets me know when it is most efficient and sensible to send a bunch of small
 * independent changes at once saving several prompts and when is too much that would result in quality/detail
 * degradation").
 *
 * A parked prompt is the whole draft of the coordinator's message box: the words, the pictures pasted or dropped on
 * it, Mark up's kept edits (strokes, areas, picks) with their pictures, and the chat it is for. They are kept in this
 * browser (IndexedDB since ✉ MSGBOX), so a reload loses nothing.
 *
 * `advise` is the Builder's advice, from what it already has: each prompt's size (words, pictures, marks), the parts
 * it touches (the parts its marks are on, the files and parts its words name), how many are parked, and the chat's
 * turn of 5 and context. The numbers are `LIMITS`; why each one is what it is: Pleo/handovers/open/park.md.
 *
 * `pressFor` turns one prompt or a group into ONE press on the existing send path (`/lanes/press`): words alone go as
 * `say`; with marks or pictures, as one mark-up (format 3), each pasted picture carried as an edit row of its own.
 */
import { create } from "zustand";
import { nameOf, summaryOf, type Edit } from "@/features/markup/edits";
import { pressOf, withNoteShots, type Pic, type Pics } from "@/features/markup/kept";
import { numberPics, picTags } from "../panel/inlineTokens";

/**
 * ✉ MSGBOX (J, 27 Nov: "each line should clearly have its pictures on the same line just aligned right"): a picture
 * of the prompt, with the line of the box it was added on (0 = the first line). `name`: a part picked on the board.
 */
export type LinePic = Pic & { name?: string; line?: number; tag?: number };

export interface Parked {
  id: string;
  at: string;
  text: string;
  /** The chat it is for (its id) and the name the card shows. */
  target: string;
  targetName: string;
  edits: Edit[];
  pics: Record<number, Pics>;
  /** Pictures J pasted or dropped on the box (or picked on the board), each with the line it was added on. */
  pictures: LinePic[];
  /** 🖍️ PICKMARK 2: a line of the prompt being written, folded when the next picture started a new line; Send takes it with the box. */
  line?: boolean;
}

/** GUESS (the lane's first pick; J tunes them): see Pleo/handovers/open/park.md for why. */
export const LIMITS = {
  /** A prompt is small up to here; past any of them it goes alone. */
  small: { words: 80, pictures: 2, marks: 3 },
  /** What one message carries well. */
  message: { items: 6, pictures: 4, words: 400, marks: 10 },
  /** A chat this far along gets less in one message. */
  tight: { turn: 4, contextPct: 60, items: 3, pictures: 2 },
} as const;

/** Parts of the Builder J names in plain words; two prompts naming the same one touch the same part. */
const PART_WORDS = ["top bar", "left dock", "right dock", "dock", "message box", "console", "tray", "orrery", "board", "mark up", "add bar", "panel", "manager", "builds", "sites", "footer", "header", "hero", "nav", "menu", "sidebar", "export", "import", "wheel", "ring", "orb", "helper", "strip", "picker"];

export const wordsIn = (s: string) => (s.trim().match(/\S+/g) ?? []).length;
export const firstLine = (p: Pick<Parked, "text" | "edits" | "pictures">) => p.text.trim().split("\n")[0]?.trim() || (p.edits.length ? `${p.edits.length} mark${p.edits.length === 1 ? "" : "s"}, no words` : p.pictures.length ? `${p.pictures.length} picture${p.pictures.length === 1 ? "" : "s"}, no words` : "(empty)");
export const sizeOf = (p: Parked) => ({ words: wordsIn(p.text), pictures: p.pictures.length, marks: p.edits.length });
export const isSmall = (p: Parked) => { const s = sizeOf(p); return s.words <= LIMITS.small.words && s.pictures <= LIMITS.small.pictures && s.marks <= LIMITS.small.marks; };

/** The parts a prompt touches: what its marks are on, and the files, quoted names and Builder parts its words name. */
export function partsOf(p: Parked): string[] {
  const out = new Set<string>();
  const add = (s: string | undefined) => { const v = (s ?? "").trim().toLowerCase(); if (v) out.add(v); };
  for (const e of p.edits) {
    if (e.kind === "move" || e.kind === "rename" || e.kind === "remove" || e.kind === "reshape" || e.kind === "edge") add(nameOf(e.target));
    else if (e.kind === "look") { add(nameOf(e.target)); add(nameOf(e.source)); }
    else if (e.kind === "swap") { add(nameOf(e.target)); add(nameOf(e.other)); }
    else for (const el of e.elements.slice(0, 4)) add(nameOf(el));
  }
  const t = p.text.toLowerCase();
  for (const m of t.matchAll(/[\w./-]+\.(?:tsx?|mjs|jsx?|css|json|md)\b/g)) add(m[0]);
  for (const m of t.matchAll(/["“]([^"”\n]{3,40})["”]/g)) add(m[1]);
  for (const w of PART_WORDS) if (new RegExp(`(^|[^a-z])${w}([^a-z]|$)`).test(t)) add(w);
  /* "dock" inside "left dock" is the same mention, not a second part. */
  if (out.has("left dock") || out.has("right dock")) out.delete("dock");
  return [...out];
}

/** What the advice reads of a chat: its turns so far (of five) and how full its context is. */
export interface ChatLoad { turns?: number; contextPct?: number }
export interface ParkGroup {
  ids: string[];
  target: string;
  /** Why it stands alone, when it does: "big". */
  alone?: "big";
}
export interface Advice {
  line: string;
  tone: "none" | "wait" | "together" | "split";
  groups: ParkGroup[];
  /** The group a card is in (its place in `groups`). */
  groupOf: Record<string, number>;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * The Builder's advice for the parked prompts. Prompts for one chat are packed into as few messages as carry well:
 * a big prompt goes alone; a small one joins the first message that has room and shares no part with it.
 */
export function advise(parked: readonly Parked[], chatOf: (id: string) => ChatLoad | null = () => null): Advice {
  const groups: (ParkGroup & { parts: Set<string>; words: number; pictures: number; marks: number })[] = [];
  const reasons: string[] = [];
  const why = (r: string) => { if (!reasons.includes(r)) reasons.push(r); };
  const targets = [...new Set(parked.map((p) => p.target))];
  if (targets.length > 1) why("they are for different chats");
  let cap: number = LIMITS.message.items;
  for (const target of targets) {
    const chat = chatOf(target);
    const tight = !!chat && ((chat.turns ?? 0) >= LIMITS.tight.turn || (chat.contextPct ?? 0) >= LIMITS.tight.contextPct);
    const max = { items: tight ? LIMITS.tight.items : LIMITS.message.items, pictures: tight ? LIMITS.tight.pictures : LIMITS.message.pictures };
    const tightWhy = !tight ? "" : (chat!.turns ?? 0) >= LIMITS.tight.turn ? `this chat is at turn ${chat!.turns} of 5` : `this chat's context is ${Math.round(chat!.contextPct ?? 0)}% full`;
    if (target === targets[0]) cap = max.items;
    for (const p of parked.filter((x) => x.target === target)) {
      const s = sizeOf(p), parts = partsOf(p);
      const mine = { ids: [p.id], target, parts: new Set(parts), ...s };
      if (!isSmall(p)) { groups.push({ ...mine, alone: "big" }); why(s.pictures > LIMITS.small.pictures ? "one has too many pictures to share a message" : "one is big enough to need a message of its own"); continue; }
      let placed = false;
      for (const g of groups) {
        if (g.target !== target || g.alone) continue;
        const shared = parts.find((x) => g.parts.has(x));
        if (shared) { why(`these touch the same part: ${shared}`); continue; }
        if (g.ids.length + 1 > max.items) { why(tightWhy || `more than ${max.items} items`); continue; }
        if (g.pictures + s.pictures > max.pictures) { why(tightWhy ? `${tightWhy}, too many pictures` : "too many pictures"); continue; }
        if (g.words + s.words > LIMITS.message.words) { why("too many words"); continue; }
        if (g.marks + s.marks > LIMITS.message.marks) { why("too many marks"); continue; }
        g.ids.push(p.id); parts.forEach((x) => g.parts.add(x)); g.words += s.words; g.pictures += s.pictures; g.marks += s.marks;
        placed = true; break;
      }
      if (!placed) groups.push(mine);
    }
  }
  const out: ParkGroup[] = groups.map((g) => ({ ids: g.ids, target: g.target, ...(g.alone ? { alone: g.alone } : {}) }));
  const groupOf: Record<string, number> = {};
  out.forEach((g, i) => g.ids.forEach((id) => { groupOf[id] = i; }));
  const n = parked.length, saves = n - out.length;
  if (!n) return { line: "", tone: "none", groups: out, groupOf };
  if (n === 1) return { line: "1 parked. Park more small changes; this line says when to send them together.", tone: "wait", groups: out, groupOf };
  if (out.length === 1) {
    const full = n >= cap;
    return { line: `Send these ${n} together${full ? " now" : ""}: small and independent, saves ${plural(n - 1, "message")}${full ? `; ${cap} is as many as one message carries well here` : `. Room for ${cap - n} more`}.`, tone: "together", groups: out, groupOf };
  }
  return { line: `Too much for one message: split into ${out.length} (${reasons.join("; ") || "they do not fit one message"}).${saves > 0 ? ` Still saves ${plural(saves, "message")}.` : ""}`, tone: "split", groups: out, groupOf };
}

/* ------------------------------------------------------------ one message */

/** The words of one message for one prompt or a group: a group is numbered, each item with its marks and pictures. */
export function messageOf(items: readonly Parked[]): { note: string; edits: Edit[]; pics: Record<number, Pics>; pictures: { pic: LinePic; item: number; n: number }[] } {
  const edits: Edit[] = [], pics: Record<number, Pics> = {}, pictures: { pic: LinePic; item: number; n: number }[] = [];
  const refs: { marks: number[]; pictures: number[] }[] = [];
  let id = 0;
  for (const p of items) {
    const map = new Map<number, number>();
    for (const e of p.edits) map.set(e.id, ++id);
    const marks: number[] = [];
    for (const e of p.edits) {
      const nid = map.get(e.id)!;
      edits.push({ ...e, id: nid, after: e.after.map((a) => map.get(a)).filter((a): a is number => !!a) });
      if (p.pics[e.id]) pics[nid] = p.pics[e.id]!;
      marks.push(edits.length);
    }
    refs.push({ marks, pictures: [] });
  }
  /* ✏ MARKPROMPT: a picture set in the words (`[pic tag]`) is named there by its number, so the words around it stay its context. */
  const texts = items.map((p) => p.text);
  items.forEach((p, i) => {
    const number = new Map<number, number>();
    const inText = picTags(p.text);
    p.pictures.forEach((pic) => {
      const n = edits.length + pictures.length + 1;
      pictures.push({ pic, item: i + 1, n });
      if (typeof pic.tag === "number" && inText.has(pic.tag)) number.set(pic.tag, n); else refs[i]!.pictures.push(n);
    });
    texts[i] = numberPics(p.text, number);
  });
  const tail = (r: { marks: number[]; pictures: number[] }) => {
    const bits = [r.marks.length ? `${r.marks.length === 1 ? "mark" : "marks"} ${r.marks.join(", ")}` : "", r.pictures.length ? `${r.pictures.length === 1 ? "picture" : "pictures"} ${r.pictures.join(", ")}` : ""].filter(Boolean);
    return bits.length ? ` (${bits.join("; ")} below)` : "";
  };
  const note = items.length === 1
    ? `${texts[0]!.trim()}${refs[0]!.pictures.length ? `${texts[0]!.trim() ? "\n" : ""}${tail(refs[0]!).trim()}` : ""}`
    : [`${items.length} parked prompts in one message. Each is its own small change, independent of the others; do every one.`, ...items.map((_p, i) => `${i + 1}. ${texts[i]!.trim() || "(no words: see its marks)"}${tail(refs[i]!)}`)].join("\n");
  return { note, edits, pics, pictures };
}

/** 📎 CLIP: a picture that is a part J picked on the board says which part (`clip/clip.ts` names it). */
const picked = (p: LinePic) => (p.name ? `: the part he picked on the board, ${p.name}` : "");
/** ✏ MARKPROMPT: a picture set in his words is read where its token stands. */
const inWords = (p: LinePic, n: number, text: string) => (typeof p.tag === "number" && picTags(text).has(p.tag) ? `, set in his words where they say [picture ${n}]` : "");
/** ✉ MSGBOX: which line of his words a picture belongs to, said when his words have more than one line. */
const onLine = (p: LinePic, text: string) => {
  const rows = text.trim().split("\n").length;
  return rows > 1 && typeof p.line === "number" ? ` on line ${Math.min(p.line, rows - 1) + 1}` : "";
};

/**
 * ✉ MSGBOX: where each picture sits in the words the panel shows J he sent (the row of `said`, from 0), so the
 * terminal can draw it at the right of that line. One prompt: the line it was added on. A group: the item's row.
 */
export function saidPicsOf(items: readonly Parked[]): { line: number; pic: LinePic }[] {
  if (items.length === 1) {
    const rows = items[0]!.text.trim().split("\n").length;
    return items[0]!.pictures.map((pic) => ({ line: Math.max(0, Math.min(rows - 1, pic.line ?? 0)), pic }));
  }
  const out: { line: number; pic: LinePic }[] = [];
  let row = 1;
  for (const p of items) {
    const text = p.text.trim() || "(no words: see its marks)";
    const rows = text.split("\n").length;
    for (const pic of p.pictures) out.push({ line: row + Math.max(0, Math.min(rows - 1, pic.line ?? 0)), pic });
    row += rows;
  }
  return out;
}

/** A small copy of a picture for the terminal's lines (kept with J's said lines, so it stays a few KB). */
export async function thumbOf(p: Pic, max = 72): Promise<string> {
  try {
    const bmp = await new Promise<HTMLImageElement>((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = picSrc(p); });
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    return c.toDataURL("image/webp", 0.7);
  } catch { return ""; }
}

/** One press for one prompt or a group, and the words the panel shows J he sent. */
export function pressFor(items: readonly Parked[], view?: Record<string, unknown>): { press: Record<string, unknown>; said: string; edits: Edit[] } {
  const target = items[0]!.target;
  const m = messageOf(items);
  if (!m.edits.length && !m.pictures.length) return { press: { kind: "say", target, text: m.note }, said: m.note, edits: [] };
  const base = pressOf(m.edits, m.pics, m.note, target, view);
  const rows = [...base.edits, ...m.pictures.map((x) => ({ n: x.n, kind: "area", words: `Picture J added to ${items.length > 1 ? `item ${x.item}` : "his words"}${inWords(x.pic, x.n, items[x.item - 1]!.text) || onLine(x.pic, items[x.item - 1]!.text)}${picked(x.pic)}`, targets: [], after: [], picture: { mime: x.pic.mime, data: x.pic.data } }))];
  const lines = [...(m.edits.length ? [summaryOf(m.edits)] : []), ...m.pictures.map((x) => `${x.n}. Picture J added${items.length > 1 ? ` to item ${x.item}` : ""}${inWords(x.pic, x.n, items[x.item - 1]!.text) || onLine(x.pic, items[x.item - 1]!.text)}${picked(x.pic)}.`)];
  const summary = lines.join("\n");
  return { press: withNoteShots({ ...base, edits: rows, summary, order: [...base.order, ...m.pictures.map((x) => x.n)] }, m.edits), said: `${m.note}${summary ? `\n${summary}` : ""}`, edits: m.edits };
}

/* ------------------------------------------------------------ kept in this browser */

/**
 * ✉ MSGBOX (J, 27 Nov 2026: "too full to keep it? not parked?"): parked prompts and their pictures live in this
 * browser's IndexedDB (hundreds of MB), not localStorage (about 5 MB, which a few pictures filled). Parking always
 * works: the list changes at once and is written behind it. What an older Builder kept in localStorage is moved over
 * on the first load, kept whole, and only then taken out of localStorage. Other tabs hear of a change on a channel.
 */
export const PARK_KEY = "polio.park.v1";
export const PARK_DB = "polio.park";
const STORE = "kv", ITEMS = "items";
type State = { items: Parked[]; ready: boolean };
export const usePark = create<State>(() => ({ items: [], ready: false }));

function clean(v: unknown): Parked[] {
  if (!Array.isArray(v)) return [];
  return (v as Partial<Parked>[]).filter((p) => p && typeof p.id === "string" && typeof p.target === "string").map((p) => ({ id: p.id!, at: p.at ?? "", text: typeof p.text === "string" ? p.text : "", target: p.target!, targetName: p.targetName ?? "", edits: Array.isArray(p.edits) ? p.edits : [], pics: p.pics && typeof p.pics === "object" ? p.pics : {}, pictures: Array.isArray(p.pictures) ? p.pictures : [], ...(p.line ? { line: true } : {}) }));
}
function readLegacy(): Parked[] {
  try { return clean(JSON.parse(window.localStorage.getItem(PARK_KEY) ?? "[]")); } catch { return []; }
}

let dbp: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  if (!dbp) dbp = new Promise((ok, no) => {
    const r = indexedDB.open(PARK_DB, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { dbp = null; no(r.error); };
  });
  return dbp;
}
async function readDb(): Promise<Parked[]> {
  const d = await db();
  return new Promise((ok, no) => {
    const r = d.transaction(STORE, "readonly").objectStore(STORE).get(ITEMS);
    r.onsuccess = () => ok(clean(r.result));
    r.onerror = () => no(r.error);
  });
}
async function writeDb(items: Parked[]): Promise<void> {
  const d = await db();
  await new Promise<void>((ok, no) => {
    const t = d.transaction(STORE, "readwrite");
    t.objectStore(STORE).put(items, ITEMS);
    t.oncomplete = () => ok();
    t.onerror = () => no(t.error);
    t.onabort = () => no(t.error);
  });
}

let channel: BroadcastChannel | null = null;
/* Writes go one after another, newest list last, so a slow write never lands over a newer one. */
let chain: Promise<void> = Promise.resolve();
function write(items: Parked[]) {
  chain = chain.then(() => writeDb(items)).then(() => { channel?.postMessage("changed"); }).catch(() => {
    /* No IndexedDB here (a locked-down window): keep what fits in localStorage, as before. */
    try { window.localStorage.setItem(PARK_KEY, JSON.stringify(items)); } catch { /* shown until reload */ }
  });
}
/** Settles once every write asked for so far is done (tests, and a send that must not race a park). */
export const parkWritten = () => chain;

let loaded = false;
export function loadPark() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  void (async () => {
    let fromDb: Parked[] = [];
    try { fromDb = await readDb(); } catch { fromDb = []; }
    const legacy = readLegacy();
    const have = new Set(fromDb.map((p) => p.id));
    const moved = legacy.filter((p) => !have.has(p.id));
    /* Anything parked while the list was still loading stays too. */
    const early = usePark.getState().items.filter((p) => !have.has(p.id) && !moved.some((m) => m.id === p.id));
    const items = [...fromDb, ...moved, ...early];
    usePark.setState({ items, ready: true });
    if (moved.length || early.length || legacy.length) {
      /* Moved over first; localStorage lets go of them only once IndexedDB holds them. */
      const moving = chain.then(() => writeDb(items));
      chain = moving.catch(() => undefined);
      try { await moving; if (legacy.length) window.localStorage.removeItem(PARK_KEY); } catch { /* left where they were */ }
    }
  })();
  try {
    channel = new BroadcastChannel(PARK_DB);
    channel.onmessage = () => { void readDb().then((items) => usePark.setState({ items })).catch(() => undefined); };
  } catch { channel = null; }
}

/** Park a draft. Always kept: the list changes now and is written to this browser's IndexedDB behind it. */
export function park(draft: Omit<Parked, "id" | "at">): boolean {
  const item: Parked = { ...draft, id: `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: new Date().toISOString() };
  const items = [...usePark.getState().items, item];
  usePark.setState({ items });
  write(items);
  return true;
}
export function unpark(ids: readonly string[]) {
  const items = usePark.getState().items.filter((p) => !ids.includes(p.id));
  usePark.setState({ items });
  write(items);
}

/** A pasted or dropped picture file, made small enough to keep and to send (the Helper takes about 1.5 MB). */
export async function readPicture(file: Blob, max = 1400): Promise<Pic | null> {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const m = /^data:(image\/(?:webp|png|jpeg));base64,(.+)$/.exec(c.toDataURL("image/webp", 0.82));
    return m ? { mime: m[1]!, data: m[2]! } : null;
  } catch { return null; }
}
export const picSrc = (p: Pic) => `data:${p.mime};base64,${p.data}`;

export { lineAfter } from "./lines";
