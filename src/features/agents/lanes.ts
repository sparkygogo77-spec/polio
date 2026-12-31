/**
 * THE LANES BOARD, THE PURE PART (J, 2026-11-01/02): what the feed means and
 * where everything sits. One ring per coordinator, one orb per chat, and no
 * nucleus: the finished chats themselves are the middle. No React and no
 * imports, so tests/lanes-board.mjs imports it straight.
 *
 * The geometry is the prototype's (Gyro4, round B; `ROUNDS` holds B1–B3): a
 * ring is a circle that tumbles slowly end over end about the horizontal axis
 * while its coordinator works, on its own upright axis, seen from a little
 * above. It is cut into short pieces that are depth-sorted with the orbs, so
 * rings pass in front of and behind each other.
 */
import { roundTimesOf } from "../version/version.ts";
import { readDiff, type DiffPart } from "./askRow.ts";
import { kindFields, readWays, type Way } from "./kinds/kinds.ts";
import { dropSuperseded } from "../rounds/supersede.ts";
import { shown } from "../../core/lib/oldEmoji.ts";
import { plainWord as plain } from "./plainWord.ts";

/** ⏹️ AUTOEND part 2: `rest` is a local chat the feed calls working that has not beaten in `BEAT_MS` (unfinished, idle now). */
export type ChatState = "need" | "work" | "done" | "park" | "rest";

/** 🚨 STUCK (J, 28 Nov: "if theres something stopping i need it indicated in the builder"): what stopped the chat, as the
 *  Pleo hooks wrote it on its row (lib.markStuck): the rule, why in its words, the fix, since when and, for a repeated
 *  warning, when it turns back into one. `by`: hook (a refused call), self (the chat said so), queue (the build lock). */
export interface LaneStuck { rule: string; why: string; fix: string; since: string; until?: string; by?: string }
export function readStuck(raw: unknown): LaneStuck | null {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== "object" || typeof r.rule !== "string" || !r.rule) return null;
  const t = (v: unknown) => (typeof v === "string" ? v : "");
  return { rule: r.rule, why: t(r.why), fix: t(r.fix), since: t(r.since), ...(t(r.until) ? { until: t(r.until) } : {}), ...(t(r.by) ? { by: t(r.by) } : {}) };
}

/** ⚡ NEONVEER: metadata on a chat veered from Claude (e.g. Opus) to Antigravity Neon (`agents/neon/veer.mjs`). */
export interface LaneVeer { fromModel: string; fromCoord?: string; fromId?: string; at: string; reason?: string; snapshot?: string }
export interface NeonPromptEntry { id: string; at: string; target: string; model: string; code: string; role: string; prompt: string; state: string; replyPreview?: string; finishedAt?: string }
export function readVeer(raw: unknown): LaneVeer | undefined {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== "object") return undefined;
  const t = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const fromModel = t(r.fromModel), at = t(r.at);
  if (!fromModel && !at) return undefined;
  return {
    fromModel: fromModel || "Opus",
    ...(t(r.fromCoord) ? { fromCoord: t(r.fromCoord) } : {}),
    ...(t(r.fromId) ? { fromId: t(r.fromId) } : {}),
    at,
    ...(t(r.reason) ? { reason: t(r.reason) } : {}),
    ...(t(r.snapshot) ? { snapshot: t(r.snapshot) } : {}),
  };
}

export interface LaneChat {
  id: string;
  /** 🚨 STUCK: what stops it now, when something does (a finished chat is never stuck). */
  stuck?: LaneStuck;
  name: string;
  /** Exact verbatim title from Antigravity / Claude Desktop / Codex Desktop when available. */
  desktopTitle?: string;
  appTitle?: string;
  /** Its folder without `work-`, what a heartbeat calls it; `name` is free to be the words J reads. */
  lane: string;
  state: ChatState;
  /** When its last message was sent; a new value starts a new lap. */
  sentAt: number | null;
  /** When the coordinator last heard from it (an ISO time), for the notes under the board. */
  lastSeen: string;
  /** What changed, oldest first: only the lines the coordinator marked public reach here; the details strip shows the newest first. */
  history: HistoryStep[];
  /** The helper's own agent: its controls are in the helper's tab, not in a chat. */
  helper: boolean;
  /** The coordinator's note and the chat's latest line (J, 2026-11-10, piece G: shown in the Builder, never published). */
  note?: string;
  last?: string;
  /** Its badge (lane-rules, J 2026-11-10): one code word and an emoji; what a private screen shows in place of its name. */
  code?: string;
  emoji?: string;
  /** ☀️ SUNMERGE: its branch is finished and waits to merge (the feed's state `merge`); drawn as done. */
  toMerge?: boolean;
  /** Piece Q: every question about it is answered, so it no longer waits on J (drawn working until the coordinator says otherwise). */
  answered?: boolean;
  /** Its name as written, kept for matching a question's `about` while the drawn name is its badge. */
  realName?: string;
  /** The Agents manager (J's columns, 2026-11-11): what kind of chat it is ("coordinator" or "lane"), which coordinator runs it, its turns so far, what it runs on, and whether J hid or archived it. */
  kind?: string;
  runBy?: string;
  turns?: number;
  model?: string;
  effort?: string;
  hidden?: boolean;
  archived?: boolean;
  report?: string;
  /** 🏷️ NAMETAG (J, 17 Nov 2026): the naming card a coordinator opened for this chat, as written (`features/agents/naming/names.ts` reads it). */
  naming?: unknown;
  /** BAM (J, 2026-11-11): a coordinator's latest messages to J, oldest first (the last five), and when the chat began (its first timeline step, else its first send), which places it on its ring. */
  messages?: HistoryStep[];
  begun?: number;
  /** BAM mark 25: what it works on (Builder, Console, Blender, Tests, Coordinator). */
  area?: string;
  /** LEFTDOCK: a coordinator row's own colour (green, blue, yellow, red, purple, amber); without one it takes its place's. */
  colour?: string;
  /** 🕹 CONSOLE3: when J renamed this coordinator (its C badge press); its code word is then its name. */
  namedAt?: string;
  /** 🪟 BEZEL item 16: the seat a coordinator holds ("green" is J's current coordinator, whatever its number). */
  seat?: string;
  /** KITBUILD's hooks (J, 2026-11-15: "let it be known, while also including context usage"): steps taken, the step budget, the context used in tokens and in %. */
  steps?: number;
  budget?: number;
  contextTokens?: number;
  contextPct?: number;
  /** 📊 STATUSLINE: the kit it was started with ("builder-lane") and any other skills its row names: its line's colours. */
  kit?: string;
  skills?: string[];
  /** 🪪 CARD (J, 24 Nov: "maybe we need a counter for that"): how many times the chat's context was compacted, when its row carries it (nothing writes it yet). */
  compactions?: number;
  /** 🪪 CARD: the row's one-line job (`title`), the hover summary's words. */
  title?: string;
  /** 🚀 STARTPAGE (14 Dec): its short number on the start cards, kept for good ("start 3 7 12"). */
  cardNo?: number;
  /** 🚀 STARTER: a prepared follow-on names the chat it carries on from (`agents/queue/successor.mjs`); that chat's pane shows "next". */
  after?: string;
  /** ⏭ NEXTCARDS: the reading of J's words the chat rests on (J rates it on the task card), and a second choice's first. */
  assume?: string;
  alt?: string;
  /** The row's messages and log whole (the void shows them all; `messages` above keeps the last five). */
  whole?: { messages: unknown; log: unknown };
  /** 📥 DOWNLOAD: the files this chat finished (`files` on its row), for the download card. */
  files?: FinishedFile[];
  /** 🧾 PRODUCTS (J, 20 Nov): what the chat has made, oldest first; the first is what it was started for, the last what it works on now. */
  products?: Product[];
  /** ⚡ NEONVEER: set when a chat was veered from another model/coordinator to Antigravity Neon. */
  veer?: LaneVeer;
  /** Exact prompt dispatched by Neon to this worker (Opus or Neon subagent). */
  prompt?: string;
}
/**
 * 🧾 PRODUCTS (J, 20 Nov: "when one chat has multiple product names … what it creates and initially works on becomes
 * the first product, it should represent what it is now working on but should display to the right of it previous
 * icons"): one thing a chat made or makes, as `agents/product.mjs` writes it on the row.
 */
/** 🏷️ KINDS: a product may say its kind, the file it is, and every way to run or install it (kinds/kinds.ts). */
export interface Product { code: string; emoji: string; title: string; at: string; kind?: string; path?: string; ways?: Way[] }
export function readProducts(raw: unknown): Product[] {
  if (!Array.isArray(raw)) return [];
  const out: Product[] = [];
  for (const p of raw as Record<string, unknown>[]) {
    if (!p || typeof p !== "object") continue;
    const code = typeof p.code === "string" ? p.code.trim() : "", title = typeof p.title === "string" ? p.title.trim() : "";
    if (!code && !title) continue;
    out.push({ code, emoji: typeof p.emoji === "string" ? shown(p.emoji.trim()) : "", title, at: typeof p.at === "string" ? p.at : "", ...kindFields(p) });
  }
  return out;
}
/** The chat as it reads now: its current product's emoji, code word and title (its own when it has none). For showing only; matching keeps the row's own. */
export function productNow(x: LaneChat, priv = false): LaneChat {
  const p = x.products?.[x.products.length - 1];
  if (!p) return x;
  const code = p.code || x.code, emoji = p.emoji || x.emoji, title = p.title || code || x.name;
  const name = priv ? `${emoji ?? ""} ${(code ?? "").toUpperCase()}`.trim() || "a chat" : title;
  return { ...x, code, emoji, name, realName: priv ? name : title };
}
/** The products before the current one, oldest first: their icons stand to the right of the chat's name. */
export const productsBefore = (x: LaneChat): Product[] => (x.products && x.products.length > 1 ? x.products.slice(0, -1) : []);
/**
 * 📥 DOWNLOAD (J, 21 Nov): one finished file a chat wrote on its row, `{ path, label, kind, size, version }`, path from the
 * Pleo root inside `handovers/open/`. The Helper's `filesOf` (helper/server/lanes.ts) checks the same shape and serves it.
 */
export interface FinishedFile { path: string; label: string; kind: string; size: number | null; version: number | null; ways?: Way[] }
export function readFiles(raw: unknown): FinishedFile[] {
  if (!Array.isArray(raw)) return [];
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
  return (raw as Record<string, unknown>[]).flatMap((x) => {
    const path = x && typeof x.path === "string" ? x.path.trim() : "";
    if (!path.startsWith("handovers/open/") || /[\\:\0]/.test(path) || path.split("/").some((p) => !p || p === "." || p === ".." || p.startsWith("."))) return [];
    const name = path.slice(path.lastIndexOf("/") + 1);
    return [{ path, label: typeof x.label === "string" && x.label.trim() ? x.label.trim() : name, kind: typeof x.kind === "string" && x.kind ? x.kind : "file", size: num(x.size), version: num(x.version), ...(readWays(x.ways).length ? { ways: readWays(x.ways) } : {}) }];
  });
}
export interface HistoryStep { at: string; text: string }
/** Names and states only: the helper keeps notes off the Builder's page (`helper/server/lanes.ts`). */
/** `retired`: the coordinator handed over (the feed says so, or every chat of it is done); it joins the archive nucleus (piece M). */
export interface LaneCoordinator { id: string; name: string; code?: string; desktopTitle?: string; chats: LaneChat[]; retired: boolean; note?: string; colour?: string; seat?: string; /** When the coordinator itself was last heard from, where the feed says. */ lastSeen?: string }
/** One of the coordinator's questions for J, with its options (decisions panel, 2026-11-03). */
export interface DecisionOption { key: string; label: string; desc: string; picture: string; pick: boolean; /** 💬 QHUB6: what makes it different (`askRow.ts#readDiff`). */ diff?: DiffPart[]; /** 💬 QHUB6 Part 2: its model take, its own or its round's. */ glb?: string; model?: string }
/** `area` is a picture of the part being worked on; `ask` is J asking for new options, until the coordinator reposts the question (round 2). */
export interface Decision {
  id: string; order: number; about: string; question: string; why: string; options: DecisionOption[]; answer: string; answeredAt: string; area: string; ask: string; askedAt: string;
  /** Piece F: the question whole (What, How, a longer background), and when it was first asked. */
  what: string; how: string; context: string; asked: string;
  /** Piece O: the retired lane that first asked it, and when it was carried to `about`, the live lane that owns it now. */
  askedBy: string; carried: string;
  /** 🧩 SETPICK 4 part G: the chat that owns it (its id), the lane it names, and whether it was closed without an answer (`closed`, `closedAt`, `answeredAt`). */
  owner?: string; lane?: string; closed?: boolean;
  /** 💬 QHUB4 Part 2 (J, 29 Nov): J may pick more than one option; on unless the row says `multi: false`. */
  multi?: boolean;
}
/** One thing to look at that is not a question (`checks[]`), and one picture round (`iterations[]`): what a chat's cube counts. */
export interface Check { id: string; lane: string; what: string; checked: boolean; /** 🖼️ SCREEN: its picture. Written from the Pleo root ("handovers/open/x/a.png"); read as the picture door sees it, inside handovers/ ("open/x/a.png"): 📡 FEEDLINE 2, "Picture not found". */ picture?: string }
/**
 * 🔀 SWAP item 9: the part of an option picture that is the result, as fractions of the picture (old drawing-loop rounds
 * put J's drawing beside the result in every option). Written `"left" | "right" | "top" | "bottom"` (that half) or
 * `{x, y, w, h}`, on the round or on one option.
 */
export interface Crop { x: number; y: number; w: number; h: number }
/** 🧩 SETPICK 4 item 8: `variant` names the option's look of the round's live part (`live`); the picture is its fallback. */
/** 🔨 ANVILFORGE: `attachment: "mag2"` or a list of them, as the model chats write it. */
const partsOf = (v: unknown): string[] => (Array.isArray(v) ? v : [v]).filter((x): x is string => typeof x === "string" && /^[\w-]{1,40}$/.test(x));
export interface RoundOption { /** 📡 FEEDIN 4: the reference picture this take recreates (under handovers/), and where it took inspiration. */ ref?: string; why?: string; key: string; label: string; picture: string; crop?: Crop; variant?: string; /** 💬 QHUB4: its model take (a .glb) and the take's name. */ glb?: string; model?: string; /** 🔠 QBOARD: the clip / state of its model this take shows. */ clip?: string; /** 💬 QHUB6: what it gives (`gives`, `why` or `desc`) and what makes it different (`diff`). */ desc?: string; diff?: DiffPart[]; /** 🧱 SANDROUNDS: what is new on it, and its shot's numbers, as the model chat wrote them. */ fresh?: string; feel?: Record<string, unknown>; /** 🔊 SOUNDEAR: the sound a round of sounds asks about ("trex/attack"), played with its clip. */ sound?: string; /** 🔨 ANVILFORGE: the attachments on it ("mag2"), so a part on the anvil leads to its own option. */ parts?: string[] }
/** `drawing`: J's drawing, shown once behind "Your drawing" (else the other half of a half `crop`). */
/**
 * 🧩 SETPICK (J, 26 Nov 2026: "i answered one and it answered all three instead of letting me choose one by one"): a round
 * may hold several sets of options (three blue chips, three red, three green), and each set is its own choice. A set
 * comes from the round's own `sets` (`[{ key, label, options: [keys] }]`), from `set` on each option, or from the
 * questions that name the round (`iteration` on a question whose options are the round's): then `question` is that
 * question's id and its answer is the set's choice. A round written with none of these is one set, as it always was.
 */
export interface RoundSet { key: string; label: string; options: string[]; pick: string; chosen: string; question?: string }
/** `chosen` is "" until every set has its choice; `sets` always has at least one. */
/**
 * 🧩 SETPICK 3 (J, 26 Nov: "I wanted to combine the answer 19 and 49 or choose both as my winners while also prompting a
 * line specifically for it"): a set's `chosen` may name two or more options ("19, 49"), and the round may carry J's own
 * line about his choice (`note`). Written back as `chosen: "19, 49"`, `chosen: ["19", "49"]` or `{ set: ["a", "b"] }`,
 * with `note` on the round (or inside a `chosen` object).
 */
export interface PictureRound { id: string; lane: string; title: string; options: RoundOption[]; pick: string; chosen: string; sets: RoundSet[]; note?: string; /** 🎚 RATESEND: why a coordinator closed it, in plain words. */ closedWhy?: string; crop?: Crop; drawing?: string; /** 🧩 SETPICK 4 item 8: the Builder part its options are live copies of (`registerLivePart`). */ live?: { part: string }; /** 🎞️ STRIP: when it was put up, as the feed wrote it (newest first in the strip). */ at?: string }
/** `decisions` is how many questions wait on J; `questions` are those questions, answered ones included. */
/** BAM mark 40: one line of the merges list (`merges[]` in lanes.json): its number, title and state ("ready", "sent", "live", …). */
export interface MergeLine { n: number; title: string; state: string; at: string; note: string; lane?: string }
export interface LanesFeed { coordinators: LaneCoordinator[]; decisions: number; questions: Decision[]; checks?: Check[]; rounds?: PictureRound[]; /** 🪟 SANDFACE: when each round was posted, the tidied-away ones too (the version's third number). */ roundTimes?: string[]; merges?: MergeLine[]; neonPrompts?: NeonPromptEntry[] }
export interface LaneBeat { session: string; name: string; at: number; /** 📡 FEEDLINE 3: the desktop chat id (`local_…`) the beat came from, when the hooks know it. */ host?: string }

/** Amber for resting (J, 26 Nov: "blue only while theyre working"): warm, bright on the purple nebula, not red, green, blue or grey. */
export const STATE_COLOUR: Record<ChatState, string> = { need: "#ff4d4d", work: "#35c8ff", done: "#3dffae", park: "#6f7f99", rest: "#a98bff" };
export const STATE_WORD: Record<ChatState, string> = { need: "needs you", work: "working", done: "done", park: "parked", rest: "idle" };
/** A chat is working while it has called a tool this recently. */
export const BEAT_MS = 2 * 60_000;
export const POLL_MS = 5000;

const words = (v: unknown) => (typeof v === "string" ? v : "");
/**
 * 🟢 ORBS (J, 20 Nov: "chats in the coordinator that arent archived yet dont show up … on the ring orb"): a state the
 * coordinator wrote in full words ("working", "needs you", "parked", "finished") is the same state, not a chat to drop.
 */
const STATE_WORDS: Record<string, ChatState | "merge"> = {
  need: "need", needs: "need", needsyou: "need", needyou: "need", waiting: "need", asks: "need",
  work: "work", working: "work", busy: "work", running: "work",
  done: "done", finished: "done", complete: "done", completed: "done",
  park: "park", parked: "park", paused: "park", queued: "park",
  merge: "merge", tomerge: "merge",
};
export const stateOf = (v: unknown): ChatState | "merge" | null => STATE_WORDS[words(v).toLowerCase().replace(/[^a-z]/g, "")] ?? null;
/** A row with no id but a code word, folder or name is still that chat (🟢 ORBS: POLISH2 had none); its id is made from them. */
export const rowId = (x: Record<string, unknown>): string => {
  if (typeof x.id === "string" && x.id) return x.id;
  const key = (words(x.code) || words(x.lane) || words(x.name)).toLowerCase().replace(/[^a-z0-9]/g, "");
  return key ? `lane:${key}` : "";
};

/** 🧩 SETPICK 4 part G4: what a row with no chat yet (`pending:…`) says in place of "Started by coordinator N". */
export const NOT_STARTED = "Not started yet";
const START_LINE = /^\s*started\b[^.]*\bby\b[^.]*\.?\s*$/i;
/**
 * ⚡ ROWSONLY: one chat of the feed, or null when it can't be read. A row that did not change comes back as the very same
 * object (lanesDelta.ts), so it is read once and its chat kept; a chat is never changed in place, only copied.
 */
const chatOf = new WeakMap<object, LaneChat | null>();
function readChat(x: Record<string, unknown> | null): LaneChat | null {
  if (!x || typeof x !== "object") return null;
  let chat = chatOf.get(x);
  if (chat === undefined) { chat = readChatRow(x); chatOf.set(x, chat); }
  return chat;
}
function readChatRow(x: Record<string, unknown>): LaneChat | null {
  /* ☀️ SUNMERGE: a chat in state `merge` has finished and waits to merge: read as done, marked to merge. */
  const read = x ? stateOf(x.state) : null, toMerge = read === "merge", id = x ? rowId(x) : "";
  if (!x || !id || !read) return null;
  const history = readHistory(x.history), sentAt = typeof x.sentAt === "number" ? x.sentAt : null;
  /* 🧩 SETPICK 4 part G4 (J, 27 Nov: "what is the grey panel for"): a row with no chat yet says so, not who started it. */
  const notYet = id.startsWith("pending:") && read !== "done" && read !== "merge";
  const startWords = (v: unknown) => { const t = words(v); return notYet && (!t.trim() || START_LINE.test(t)) ? NOT_STARTED : t; };
  const veer = readVeer((x as { veered?: unknown; veer?: unknown }).veered ?? (x as { veer?: unknown }).veer);
  const desktopTitle = words(x.desktopTitle) || words(x.appTitle);
  return { id, name: words(x.name) || id, ...(desktopTitle ? { desktopTitle } : {}), lane: words(x.lane), state: toMerge ? "done" : read, ...(toMerge ? { toMerge } : {}), sentAt, lastSeen: words(x.lastSeen), history, messages: readHistory(x.messages).slice(-5), begun: begunOf(history, sentAt, words(x.lastSeen)), helper: x.helper === true, code: words(x.code), emoji: shown(words(x.emoji)), note: startWords(x.note), last: startWords(x.last),
    kind: words(x.kind), runBy: words(x.runBy), ...(typeof x.turns === "number" ? { turns: x.turns } : {}), model: words(x.model), effort: words(x.effort), area: words(x.area), ...(words(x.kit) ? { kit: words(x.kit) } : {}), ...(typeof x.cardNo === "number" ? { cardNo: x.cardNo } : {}), ...(words(x.after) ? { after: words(x.after) } : {}), ...(words(x.assume) ? { assume: words(x.assume) } : {}), ...(words(x.alt) ? { alt: words(x.alt) } : {}), ...(Array.isArray(x.skills) ? { skills: (x.skills as unknown[]).filter((k): k is string => typeof k === "string").slice(0, 6) } : {}), ...(words(x.colour) ? { colour: words(x.colour) } : {}), ...(words(x.seat) ? { seat: words(x.seat) } : {}), ...(words(x.namedAt) ? { namedAt: words(x.namedAt) } : {}), ...numbers(x), ...(Array.isArray(x.messages) || Array.isArray(x.log) ? { whole: { messages: x.messages, log: x.log } } : {}), hidden: x.hidden === true, archived: x.archived === true, report: startWords(x.report), ...(words(x.title) ? { title: words(x.title) } : {}), ...(readFiles(x.files).length ? { files: readFiles(x.files) } : {}), ...(readProducts(x.products).length ? { products: readProducts(x.products) } : {}), ...(x.naming && typeof x.naming === "object" ? { naming: x.naming } : {}), ...(read !== "done" && !toMerge && readStuck(x.stuck) ? { stuck: readStuck(x.stuck)! } : {}), ...(veer ? { veer } : {}), ...(words(x.prompt) ? { prompt: words(x.prompt) } : {}) };
}
/** The feed as the coordinator wrote it, or null when it isn't one. A chat it can't read is left out, never guessed at. */
export function readFeed(raw: unknown): LanesFeed | null {
  const r = raw as { coordinators?: unknown; decisions?: unknown } | null;
  if (!r || !Array.isArray(r.coordinators)) return null;
  const coordinators: LaneCoordinator[] = [];
  for (const c of r.coordinators as Record<string, unknown>[]) {
    if (!c || typeof c.id !== "string" || !Array.isArray(c.chats)) continue;
    const chats: LaneChat[] = [];
    for (const x of c.chats as Record<string, unknown>[]) { const chat = readChat(x); if (chat) chats.push(chat); }
    const coordDesktop = words(c.desktopTitle) || words(c.appTitle);
    coordinators.push({ id: c.id, name: words(c.name) || c.id, ...(words(c.code) ? { code: words(c.code) } : {}), ...(coordDesktop ? { desktopTitle: coordDesktop } : {}), chats, retired: c.retired === true || (chats.length > 0 && chats.every((x) => x.state === "done")), note: words(c.note), ...(words(c.colour) ? { colour: words(c.colour) } : {}), ...(words(c.seat) ? { seat: words(c.seat) } : {}), ...(words(c.lastSeen) ? { lastSeen: words(c.lastSeen) } : {}) });
  }
  const need = coordinators.reduce((n, c) => n + c.chats.filter((x) => x.state === "need").length, 0);
  /* The questions themselves, or (as the feed began) only their count, or else the red chats. */
  /* 🗳 ROUNDTIDY (J, 9 Dec: "the old ones should automatically go away if there is a new one"): an open round a newer take replaces leaves the feed, with its open questions. */
  const r2 = raw as { checks?: unknown; iterations?: unknown; merges?: unknown; neonPrompts?: unknown };
  const tidy = dropSuperseded(r2.iterations, r.decisions);
  const questions = readDecisions(tidy.decisions);
  const decisions = Array.isArray(tidy.decisions) ? questions.filter(isOpen).length : typeof r.decisions === "number" ? r.decisions : need;
  const rounds = readRounds(tidy.iterations, tidy.decisions);
  const neonPrompts = readNeonPrompts(r2.neonPrompts);
  return raiseAsked(settleAnswered({ coordinators, decisions, questions: withRoundPictures(questions, rounds), checks: readChecks(r2.checks), rounds, roundTimes: roundTimesOf(r2.iterations), merges: readMerges(r2.merges), ...(neonPrompts.length ? { neonPrompts } : {}) }));
}

export function readNeonPrompts(raw: unknown): NeonPromptEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: NeonPromptEntry[] = [];
  for (const x of raw as Record<string, unknown>[]) {
    if (!x || typeof x !== "object") continue;
    const prompt = words(x.prompt);
    if (!prompt) continue;
    out.push({
      id: words(x.id) || `np:${out.length}`,
      at: words(x.at),
      target: words(x.target) || "subagent",
      model: words(x.model) || "Gemini 4 Hydrogen (Neon)",
      code: words(x.code) || "NEON",
      role: words(x.role),
      prompt,
      state: words(x.state) || "done",
      ...(words(x.replyPreview) ? { replyPreview: words(x.replyPreview) } : {}),
      ...(words(x.finishedAt) ? { finishedAt: words(x.finishedAt) } : {}),
    });
  }
  return out;
}

/** The feed's `merges[]`, newest first; a line without a number is left out. */
export function readMerges(raw: unknown): MergeLine[] {
  if (!Array.isArray(raw)) return [];
  return (raw as Record<string, unknown>[]).flatMap((m) => (m && typeof m.n === "number" ? [{ n: m.n, title: words(m.title), state: words(m.state), at: words(m.at), note: words(m.note), ...(words(m.lane) ? { lane: words(m.lane) } : {}) }] : [])).sort((a, b) => b.n - a.n);
}
/** The feed's `checks[]` as written; a row without an id or words is left out. */
export function readChecks(raw: unknown): Check[] {
  if (!Array.isArray(raw)) return [];
  return (raw as Record<string, unknown>[]).flatMap((c) => (c && typeof c.id === "string" && typeof c.what === "string" ? [{ id: c.id, lane: words(c.lane), what: c.what, checked: c.checked === true, ...(typeof c.picture === "string" && c.picture.trim() ? { picture: underHandovers(c.picture.trim()) } : {}) }] : []));
}
/** A round's pictures are written from the Pleo root ("handovers/open/x/a.png"); the picture door starts inside handovers/. */
export const underHandovers = (p: string) => p.replace(/^handovers[/]/, "");
const HALVES: Record<string, Crop> = { left: { x: 0, y: 0, w: 0.5, h: 1 }, right: { x: 0.5, y: 0, w: 0.5, h: 1 }, top: { x: 0, y: 0, w: 1, h: 0.5 }, bottom: { x: 0, y: 0.5, w: 1, h: 0.5 } };
/** A `crop` as written (a half's name or `{x, y, w, h}` fractions), or undefined when it is not one. */
export function readCrop(v: unknown): Crop | undefined {
  if (typeof v === "string") return HALVES[v.trim().toLowerCase()];
  if (!v || typeof v !== "object") return undefined;
  const c = v as Record<string, unknown>, n = (k: string) => (typeof c[k] === "number" && Number.isFinite(c[k]) ? (c[k] as number) : NaN);
  const x = n("x"), y = n("y"), w = n("w"), h = n("h");
  return x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1.0001 && y + h <= 1.0001 ? { x, y, w, h } : undefined;
}
const KEY_GAPS = /[\s,;+]+/;
/** The options a set's choice names: one, or several when J chose two winners ("19, 49"). */
export const chosenKeys = (s: RoundSet): string[] => s.chosen.split(KEY_GAPS).filter((t) => s.options.includes(t));
/** A plain round's `chosen` as written: words, or several keys as a list. */
const plainChosen = (c: unknown): string => (typeof c === "string" ? c : Array.isArray(c) ? c.filter((t): t is string => typeof t === "string" && !!t.trim()).join(", ") : c && typeof c === "object" && Array.isArray((c as { keys?: unknown }).keys) ? plainChosen((c as { keys: unknown }).keys) : "");
/** More than one set: each needs its own choice. */
export const isMultiSet = (r: PictureRound) => r.sets.length > 1;
/** The set an option belongs to (the only set, for a plain round). */
export const setOf = (r: PictureRound, key: string): RoundSet | undefined => r.sets.find((s) => s.options.includes(key)) ?? (r.sets.length === 1 ? r.sets[0] : undefined);
/** How many sets still wait for a choice. */
export const setsLeft = (r: PictureRound) => r.sets.filter((s) => !s.chosen).length;
/**
 * A round with choices J has just pressed (`{ setKey: optionKey }`; a plain round's one set has the key "") laid over
 * what the feed says, so a press shows at once: a several-set round is done only when every set has one, and a plain
 * round (🧩 SETPICK 2: "choosing there closes it in the list, as a written question's Choose does") at its one press.
 */
export function withSetPicks(r: PictureRound, mine: Record<string, string> | undefined): PictureRound {
  if (!mine) return r;
  const sets = r.sets.map((s) => { const k = (mine[s.key] ?? "").split(KEY_GAPS).filter((t) => s.options.includes(t)); return k.length ? { ...s, chosen: k.join(", ") } : s; });
  return { ...r, sets, chosen: sets.every((s) => s.chosen) ? sets.map((s) => s.chosen).join(", ") : "", ...(mine[NOTE_KEY] ? { note: mine[NOTE_KEY] } : {}) };
}
/** Where J's own line about a round's choice is kept among his presses for it (no set has this key). */
export const NOTE_KEY = "#note";
const setLabel = (key: string) => key.slice(0, 1).toUpperCase() + key.slice(1);
/** The sets of one round as written (see `RoundSet`), each with Claude's pick and J's choice so far. */
/** 💬 QHUB6: a round option's words (what it gives) and its differences, when the chat wrote them. */
function roundWords(o: Record<string, unknown> | undefined): { desc?: string; diff?: DiffPart[]; ref?: string; why?: string } {
  const w = (x: unknown) => (typeof x === "string" ? x.trim() : "");
  const desc = w(o?.gives) || w(o?.why) || w(o?.desc);
  const diff = readDiff(o?.diff);
  /* 📡 FEEDIN 4 (J, 1 Dec: "show me exactly the recreation it tried to make"): the reference picture a take recreates and the chat's line on where it took inspiration. */
  const ref = underHandovers(w(o?.ref)), why = w(o?.why);
  return { ...(desc ? { desc } : {}), ...(diff.length ? { diff } : {}), ...(pictureKind(ref) === "image" ? { ref } : {}), ...(why ? { why } : {}) };
}
function readSets(r: Record<string, unknown>, options: RoundOption[], decisions: unknown): RoundSet[] {
  const keys = new Set(options.map((o) => o.key));
  const rawOptions = (r.options as Record<string, unknown>[]).filter((o) => o && typeof o.key === "string" && keys.has(o.key as string));
  const marked = (inSet: string[]) => String(rawOptions.find((o) => o.pick === true && inSet.includes(o.key as string))?.key ?? "");
  const roundPick = words(r.pick);
  const sets: RoundSet[] = [];
  const taken = new Set<string>();
  const add = (key: string, label: string, list: string[], pick: string, chosen: string, question?: string) => {
    const mine = list.filter((k) => keys.has(k) && !taken.has(k));
    if (!key || !mine.length || sets.some((x) => x.key === key)) return;
    for (const k of mine) taken.add(k);
    sets.push({ key, label, options: mine, pick: mine.includes(pick) ? pick : marked(mine) || (mine.includes(roundPick) ? roundPick : ""), chosen, ...(question ? { question } : {}) });
  };
  /* 1. The round's own `sets`, or its `groups` (🎯 ROUNDS3 item 4: a design group, then "Animations for <the agent's pick>", each picked
     on its own; `forPick` names the design option the group is for, and its label becomes "Animations for <that option>"). */
  const given = Array.isArray(r.sets) ? r.sets : Array.isArray(r.groups) ? r.groups : null;
  if (given) for (const x of given as Record<string, unknown>[]) {
    const forLabel = typeof x?.forPick === "string" ? `Animations for ${(r.options as Record<string, unknown>[]).find((o) => o?.key === x.forPick)?.label ?? x.forPick}` : "";
    if (x && typeof x.key === "string" && Array.isArray(x.options)) add(x.key, words(x.label) || forLabel || setLabel(x.key), (x.options as unknown[]).filter((k): k is string => typeof k === "string"), words(x.pick), "");
  }
  /* 2. `set` on each option. */
  if (!sets.length) for (const name of [...new Set(rawOptions.map((o) => words(o.set)).filter(Boolean))]) add(name, setLabel(name), rawOptions.filter((o) => o.set === name).map((o) => o.key as string), "", "");
  /* 3. The questions that name this round, each over its own options of it (how 💭 BUBBLE wrote its nine chips). */
  if (!sets.length && Array.isArray(decisions)) {
    const linked = (decisions as Record<string, unknown>[]).filter((d) => d && d.iteration === r.id && typeof d.id === "string" && Array.isArray(d.options));
    const over = linked.map((d) => ({ d, list: (d.options as Record<string, unknown>[]).flatMap((o) => (o && typeof o.key === "string" && keys.has(o.key) ? [o.key] : [])) })).filter((x) => x.list.length);
    if (over.length > 1) for (const { d, list } of over) {
      const pick = String((d.options as Record<string, unknown>[]).find((o) => o && o.pick === true)?.key ?? words(d.pick));
      add(d.id as string, words(d.question) || (d.id as string), list, pick, words(d.answer).trim(), d.id as string);
    }
  }
  const all = options.map((o) => o.key);
  if (sets.length < 2) return [{ key: "", label: "", options: all, pick: roundPick || marked(all), chosen: plainChosen(r.chosen) }];
  const rest = all.filter((k) => !taken.has(k));
  if (rest.length) add("other", "The rest", rest, "", "");
  /* What the coordinator wrote back: `chosen` as `{ set: option }`, or option keys in a line ("blue-1, red-2"). Each
     counts for its own set only; words that name no option close the whole round, as a coordinator closing it does. */
  const c = r.chosen;
  if (c && typeof c === "object") {
    for (const [k, v] of Object.entries(c as Record<string, unknown>)) {
      if (k === "note" && !sets.some((y) => y.key === "note")) continue;
      /* One option, or several (two winners): a list, or keys in a line. */
      const said = Array.isArray(v) ? plainChosen(v) : typeof v === "string" ? v.trim() : "";
      if (!said) continue;
      const tokens = said.split(KEY_GAPS).filter(Boolean);
      const x = sets.find((y) => y.key === k) ?? sets.find((y) => tokens.some((t) => y.options.includes(t)));
      if (x) x.chosen = tokens.length && tokens.every((t) => x.options.includes(t)) ? tokens.join(", ") : said;
    }
  } else if (typeof c === "string" && c.trim()) {
    const named = c.split(KEY_GAPS).filter((t) => keys.has(t));
    if (!named.length) for (const x of sets) x.chosen = x.chosen || c.trim();
    for (const x of sets) { const mine = named.filter((t) => x.options.includes(t)); if (mine.length) x.chosen = mine.join(", "); }
  }
  return sets;
}
/** The feed's `iterations[]`: the options that have a picture; a round with none is left out. `decisions`: the feed's questions as written, for the rounds they name. */
export function readRounds(raw: unknown, decisions?: unknown): PictureRound[] {
  if (!Array.isArray(raw)) return [];
  /* ⚡ ROWSONLY: a round whose row is the same object, beside the same questions (its sets read them), is read once. */
  const asked: unknown[] = Array.isArray(decisions) ? decisions : [decisions];
  if (asked.length !== roundsBeside.asked.length || asked.some((d, i) => d !== roundsBeside.asked[i])) roundsBeside = { asked: [...asked], read: new WeakMap() };
  const known = roundsBeside.read;
  return (raw as (Record<string, unknown> | null)[]).flatMap((r) => {
    if (!r || typeof r !== "object") return [];
    let got = known.get(r);
    if (!got) { got = readRound(r, decisions); known.set(r, got); }
    return got;
  });
}
let roundsBeside: { asked: unknown[]; read: WeakMap<object, PictureRound[]> } = { asked: [], read: new WeakMap() };
function readRound(r: Record<string, unknown>, decisions: unknown): PictureRound[] {
  if (typeof r.id !== "string" || !Array.isArray(r.options)) return [];
  const livePart = r.live && typeof r.live === "object" ? words((r.live as { part?: unknown }).part).trim() : "";
  const options = (r.options as Record<string, unknown>[]).flatMap((o) => {
    const picture = underHandovers(words(o?.picture));
    const crop = readCrop(o?.crop), variant = livePart ? words(o?.variant).trim() : "";
    /* 🧩 SETPICK 4 item 8: in a live round an option with a variant counts even before its picture is made. */
    const glb = /\.(glb|gltf)$/i.test(words(o?.glb).trim()) ? words(o?.glb).trim() : "";
    return o && typeof o.key === "string" && (pictureKind(picture) || variant || glb) ? [{ key: o.key, label: words(o.label) || o.key, picture, ...(crop ? { crop } : {}), ...(variant ? { variant } : {}), ...(glb ? { glb, ...(words(o?.model).trim() ? { model: words(o?.model).trim() } : {}) } : {}), /* 🗳 ROUNDTIDY: an option's clip counts with or without a model take (its emote shows from it). */ ...(words(o?.clip).trim() ? { clip: words(o?.clip).trim() } : {}), ...roundWords(o), ...(words(o?.new).trim() ? { fresh: words(o?.new).trim() } : {}), ...(o?.feel && typeof o.feel === "object" ? { feel: o.feel as Record<string, unknown> } : {}), ...(words(o?.sound).trim() ? { sound: words(o?.sound).trim() } : {}), ...(partsOf(o?.attachment).length ? { parts: partsOf(o?.attachment) } : {}) }] : [];
  });
  /* The pick is the round's `pick`, or (lane rules, 18 Nov) the option marked `pick: true`. */
  const marked = (r.options as Record<string, unknown>[]).find((o) => o && o.pick === true && typeof o.key === "string");
  const crop = readCrop(r.crop), drawing = underHandovers(words(r.drawing));
  if (!options.length) return [];
  const sets = readSets(r, options, decisions);
  const chosen = sets.length > 1 ? (sets.every((x) => x.chosen) ? sets.map((x) => x.chosen).join(", ") : "") : plainChosen(r.chosen);
  const note = words(r.note).trim() || (r.chosen && typeof r.chosen === "object" && !Array.isArray(r.chosen) ? words((r.chosen as { note?: unknown }).note).trim() : "");
  return options.length ? [{ id: r.id, lane: words(r.lane), title: words(r.title) || r.id, options, pick: words(r.pick) || (marked ? String(marked.key) : ""), chosen, sets, ...(chosen && words(r.closedWhy).trim() ? { closedWhy: words(r.closedWhy).trim() } : {}), ...(note ? { note } : {}), ...(words(r.at) ? { at: words(r.at) } : {}), ...(crop ? { crop } : {}), ...(pictureKind(drawing) === "image" ? { drawing } : {}), ...(livePart ? { live: { part: livePart } } : {}) }] : [];
}

/**
 * 💬 QHUB3 (J, 29 Nov: a question with a picture round must show its pictures): a question whose id a picture round
 * shares (`iterations[]`, e.g. `qhub-look-1` with a.png/b.png/c.png) and that has no pictures of its own takes the
 * round's, option by option (same key). It then opens on the board and swaps full screen like any picture question.
 */
export function withRoundPictures(questions: Decision[], rounds: PictureRound[]): Decision[] {
  if (!rounds.length) return questions;
  const byId = new Map(rounds.map((r) => [r.id, r]));
  return questions.map((d) => {
    const r = byId.get(d.id);
    if (!r) return d;
    const at = (k: string) => r.options.find((o) => o.key.toLowerCase() === k.toLowerCase());
    /* 💬 QHUB6 Part 2: and the round's model takes, so the question opens in the model view. */
    const take = (o: DecisionOption): DecisionOption => { const x = at(o.key); return !o.glb && x?.glb ? { ...o, glb: x.glb, ...(x.model ? { model: x.model } : {}) } : o; };
    if (d.options.some((o) => !!o.picture) || !d.options.some((o) => at(o.key)?.picture)) return { ...d, options: d.options.map(take) };
    return { ...d, options: d.options.map((o) => { const p = at(o.key)?.picture; return take(p && pictureKind(p) === "image" ? { ...o, picture: p } : o); }) };
  });
}

/** The questions as the coordinator wrote them, by `order`. One without an id, a question or options to press is left out. */
export function readDecisions(raw: unknown): Decision[] {
  if (!Array.isArray(raw)) return [];
  const out: Decision[] = [];
  for (const d of raw as Record<string, unknown>[]) {
    if (!d || typeof d.id !== "string" || !d.id || typeof d.question !== "string") continue;
    const options: DecisionOption[] = [];
    /* Question pictures go where round pictures go (C51, 29 Nov: "Picture not found" on every option): a path written from
       the Pleo root ("handovers/open/...") is read from under handovers/, as rounds and checks already are. */
    for (const o of Array.isArray(d.options) ? (d.options as Record<string, unknown>[]) : []) {
      if (!o || typeof o.key !== "string" || !o.key) continue;
      const diff = readDiff(o.diff);
      /* 💬 QHUB6 Part 2 (J, 19:18: the flip-speed question showed none of its A-D): its words may be `gives` or `why`, not only `desc`. */
      const glb = /\.(glb|gltf)$/i.test(words(o.glb).trim()) ? words(o.glb).trim() : "";
      options.push({ key: o.key, label: words(o.label) || o.key, desc: words(o.desc) || words(o.gives) || words(o.why), picture: pictureKind(underHandovers(words(o.picture))) ? underHandovers(words(o.picture)) : "", pick: o.pick === true, ...(diff.length ? { diff } : {}), ...(glb ? { glb, ...(words(o.model).trim() ? { model: words(o.model).trim() } : {}) } : {}) });
    }
    out.push({ id: d.id, order: typeof d.order === "number" ? d.order : 1e9, about: words(d.about), question: d.question, why: words(d.why), options, answer: words(d.answer), answeredAt: words(d.answeredAt), area: pictureKind(underHandovers(words(d.area))) ? underHandovers(words(d.area)) : "", ask: words(d.ask), askedAt: words(d.askedAt), what: words(d.what), how: words(d.how), context: words(d.context), asked: words(d.asked) || words(d.askedAt), askedBy: words(d.askedBy), carried: words(d.carried),
      ...(words(d.owner) ? { owner: words(d.owner) } : {}), ...(words(d.lane) ? { lane: words(d.lane) } : {}), ...(d.closed === true || !!words(d.closedAt).trim() || !!words(d.answeredAt).trim() ? { closed: true } : {}), multi: d.multi !== false });
  }
  return out.map((d, i) => ({ d, i })).sort((a, b) => a.d.order - b.d.order || a.i - b.i).map((x) => x.d);
}

/** Open: no answer, and not closed (🧩 SETPICK 4 part G: `closed`, `closedAt` or `answeredAt` close it too). */
export const isOpen = (d: Decision) => !d.answer.trim() && !d.closed;

/** When a chat began: its earliest timeline step, else its first send, else when it was last heard from; 0 when nothing says. */
export function begunOf(history: HistoryStep[], sentAt: number | null, lastSeen: string): number {
  const times = history.map((h) => Date.parse(h.at)).filter(Number.isFinite);
  if (times.length) return Math.min(...times);
  if (sentAt) return sentAt;
  const t = Date.parse(lastSeen);
  return Number.isFinite(t) ? t : 0;
}

/** A chat's history as written, oldest first; a step without words is left out. */
/** The step budget's numbers, when a row has them and they are numbers; nothing otherwise. */
function numbers(x: Record<string, unknown>): { steps?: number; budget?: number; contextTokens?: number; contextPct?: number; compactions?: number } {
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : undefined);
  const out: { steps?: number; budget?: number; contextTokens?: number; contextPct?: number; compactions?: number } = {};
  if (n(x.compactions) !== undefined) out.compactions = Math.round(n(x.compactions)!);
  if (n(x.steps) !== undefined) out.steps = n(x.steps);
  if (n(x.budget) !== undefined) out.budget = n(x.budget);
  if (n(x.contextTokens) !== undefined) out.contextTokens = n(x.contextTokens);
  if (n(x.contextPct) !== undefined) out.contextPct = Math.min(100, n(x.contextPct)!);
  return out;
}

export function readHistory(raw: unknown): HistoryStep[] {
  if (!Array.isArray(raw)) return [];
  const out: HistoryStep[] = [];
  for (const h of raw as Record<string, unknown>[]) {
    const text = h && typeof h === "object" ? words(h.text).trim() : "";
    if (!text || h.public === false) continue;
    out.push({ at: typeof h.at === "number" ? new Date(h.at).toISOString() : words(h.at), text });
  }
  return out;
}

/** A step's time, short, in J's own time zone: "3 Nov, 14:05". */
export function whenOf(at: string): string {
  const t = Date.parse(at);
  if (!Number.isFinite(t)) return "";
  return new Date(t).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/**
 * A picture is a path under `handovers/`, served read-only: an image, or an
 * html page the panel shows live in a sandboxed frame. Anything else (a
 * folder climb, a full address, another kind of file) isn't one.
 */
export function pictureKind(p: string): "image" | "page" | null {
  if (!p || p.startsWith("/") || p.includes("\\") || p.includes(":") || p.split("/").some((s) => !s || s === "." || s === ".." || s.startsWith("."))) return null;
  if (/\.(png|jpe?g|gif|webp|svg)$/i.test(p)) return "image";
  if (/\.html?$/i.test(p)) return "page";
  return null;
}

/** Where a picture is read: the same door the feed came through. */
export const pictureUrl = (base: string, p: string) => `${base}/${p.split("/").map(encodeURIComponent).join("/")}`;

/** The chats a question is about: its `about` is a lane, written however (or a chat's name or id). */
export function chatsAbout(feed: LanesFeed, about: string): LaneChat[] {
  const a = plain(about);
  if (!a) return [];
  /* ⚡ BUILDERFAST: looked up, not searched. This is asked for every chat and every question on every read, and walking
     all 746 chats each time held the page still for minutes. The answers are kept with the feed they came from. */
  let at = aboutIndex.get(feed.coordinators);
  if (!at) {
    at = { by: new Map(), said: new Map() };
    let i = 0;
    for (const c of feed.coordinators) for (const x of c.chats) {
      const row = { x, i: i++ };
      for (const k of new Set([`#${x.id}`, plain(x.lane), plain(x.realName ?? x.name)])) { const l = at.by.get(k); if (l) l.push(row); else at.by.set(k, [row]); }
    }
    aboutIndex.set(feed.coordinators, at);
  }
  let out = at.said.get(about);
  if (!out) {
    const rows = [...new Set([...(at.by.get(`#${about}`) ?? []), ...(at.by.get(a) ?? [])])];
    out = rows.sort((p, q) => p.i - q.i).map((r) => r.x);
    at.said.set(about, out);
  }
  return out;
}
type AboutRow = { x: LaneChat; i: number };
const aboutIndex = new WeakMap<LaneCoordinator[], { by: Map<string, AboutRow[]>; said: Map<string, LaneChat[]> }>();

/** ⚡ BUILDERFAST: the ids of every chat with an open question about it, worked out once per read. */
export function askedChats(feed: LanesFeed): ReadonlySet<string> {
  const was = askedIndex.get(feed);
  if (was) return was;
  const out = new Set<string>();
  for (const d of feed.questions) if (isOpen(d)) for (const x of chatsAbout(feed, d.about)) out.add(x.id);
  askedIndex.set(feed, out);
  return out;
}
const askedIndex = new WeakMap<LanesFeed, Set<string>>();

/** "4 min ago", from an ISO time or a time in ms; nothing when there is none. */
export function agoOf(at: string | number | null, now: number): string {
  const t = typeof at === "number" ? at : at ? Date.parse(at) : NaN;
  if (!Number.isFinite(t)) return "";
  const s = Math.max(0, (now - t) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}


/**
 * A chat that called a tool in the last two minutes is working, whatever the
 * feed last said, except one that needs J: it still does, and red is the
 * colour that must not hide. A beat knows its chat by the session or the lane
 * (the name, for a chat the feed gives no lane).
 *
 * ⏹️ AUTOEND part 2 (J, 26 Nov: "Lets make sure chats are loyal to the being blue only while theyre working"): blue
 * is only ever a beat. A chat that can beat (`canBeat`) and that the feed calls working, or whose questions are all
 * answered, rests without a fresh one: idle, unfinished, or waiting on its merge. A chat that cannot beat (a cloud
 * chat, a coordinator) keeps the feed's word. With no beats read at all (`undefined`) nothing changes.
 */
export function withBeats(feed: LanesFeed, beats: LaneBeat[] | undefined, now: number): LanesFeed {
  if (!beats) return feed;
  const fresh = beats.filter((b) => now - b.at < BEAT_MS);
  const sessions = new Set(fresh.map((b) => b.session));
  const names = new Set(fresh.map((b) => plain(b.name)).filter(Boolean));
  const hosts = new Set(fresh.map((b) => b.host).filter(Boolean));
  const beating = (x: LaneChat) => sessions.has(x.id) || hosts.has(x.id) || names.has(plain(x.lane || x.name)) || (!!x.code && names.has(plain(x.code)));
  const drawn = (x: LaneChat): LaneChat => {
    if (x.state === "need") return x;
    if (beating(x)) return x.state === "work" ? x : { ...x, state: "work" };
    return x.state === "work" && canBeat(x) ? { ...x, state: "rest" } : x;
  };
  return { ...feed, coordinators: feed.coordinators.map((c) => ({ ...c, chats: c.chats.map(drawn) })) };
}
/**
 * Whose tools beat: a lane chat on this PC (a desktop session, `local_…`, or one being started, `pending:…`). Cloud
 * chats never beat. A coordinator does, but its beat is named after its session, not its row, so it is left out.
 */
export const canBeat = (x: Pick<LaneChat, "id" | "kind">) => x.kind === "lane" && /^(local_|pending:)/.test(x.id);

/**
 * A ring's colour: red if even one of its chats waits on J, green only when
 * every chat on it is done, blue when something works and nothing stops it,
 * grey otherwise.
 */
export function ringState(c: LaneCoordinator): ChatState {
  if (c.chats.some((x) => x.state === "need")) return "need";
  if (c.chats.length && c.chats.every((x) => x.state === "done")) return "done";
  if (c.chats.some((x) => x.state === "work")) return "work";
  return c.chats.some((x) => x.state === "rest") ? "rest" : "park";
}
/**
 * 🔎 AGENTCHECK (J, 22 Nov, by picture: "i should only see associated coordinator orbs when im on the specfic
 * coordinator"): the rings' feed with one live coordinator left in it, the one whose panel is open (`open`, its id;
 * the first live one when none is named). The retired ones by the sun stay. One live coordinator: the feed as it is.
 */
export function onlyCoordinator(feed: LanesFeed, open: string): LanesFeed {
  const live = feed.coordinators.filter((c) => !c.retired);
  if (live.length < 2) return feed;
  const keep = live.find((c) => c.id === open) ?? live[0]!;
  return { ...feed, coordinators: feed.coordinators.filter((c) => c.retired || c === keep) };
}

export const doneOf = (c: LaneCoordinator) => c.chats.filter((x) => x.state === "done").length;
export const doneShare = (c: LaneCoordinator) => (c.chats.length ? doneOf(c) / c.chats.length : 0);

/** The desktop app's link to a chat. Only an id goes in it, so a feed can't make it point anywhere else. */
export function chatLink(id: string): string | null {
  return /^[A-Za-z0-9_-]{8,80}$/.test(id) ? `claude://claude.ai/epitaxy/${id}` : null;
}
export const markOf = (name: string) => {
  /* Words with a letter or digit only, so a badge's emoji never splits in half. */
  const w = name.trim().split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x));
  return (w.length > 1 ? `${w[0]?.[0]}${w[1]?.[0]}` : w.join("").slice(0, 2)).toUpperCase();
};

/* ------------------------------------------------------------ colour */

export type Rgb = [number, number, number];
export const NEON_BLUE_HEX = "#2f7bff";
export const NEON_BLUE_RGB: Rgb = [47, 123, 255];
export const NEON_CYAN_HEX = "#00e5ff";
export const isNeonCoordinator = (c: Pick<LaneCoordinator, "id" | "seat" | "colour">): boolean =>
  c.id === "antigravity-neon-1" || c.seat?.toLowerCase() === "blue" || c.colour?.toLowerCase() === "blue";
export const ringColour = (c: Pick<LaneCoordinator, "id" | "seat" | "colour">): string | null =>
  (isNeonCoordinator(c) ? NEON_BLUE_HEX : null);
export const STATE_RGB: Record<ChatState, Rgb> = { need: [255, 77, 77], work: [53, 200, 255], done: [61, 255, 174], park: [111, 127, 153], rest: [255, 181, 71] };
/** What a ring breathes towards: a lighter shade of its own colour. */
const BREATH_RGB: Record<ChatState, Rgb> = { need: [255, 140, 120], work: [150, 220, 255], done: [180, 255, 220], park: [150, 220, 255], rest: [255, 214, 150] };
export const mixRgb = (a: Rgb, b: Rgb, u: number): Rgb => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
export const rgbText = (c: Rgb) => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;
/** Colours drift and never snap: 4% of the way every 25 ms, as the prototype's frames did, whatever the frame rate. */
export const driftShare = (dt: number) => 1 - Math.pow(0.96, dt / 0.025);
/** Where a ring's colour is heading now: its state's colour, breathing slowly towards a lighter shade. */
export const ringTarget = (s: ChatState, t: number, ring: number) => mixRgb(STATE_RGB[s], BREATH_RGB[s], (0.08 * (Math.sin(t * 0.9 + ring) + 1)) / 2);
export const ringTargetFor = (c: LaneCoordinator, t: number, ring: number): Rgb =>
  isNeonCoordinator(c)
    ? mixRgb(NEON_BLUE_RGB, [130, 200, 255], (0.08 * (Math.sin(t * 0.9 + ring) + 1)) / 2)
    : ringTarget(ringState(c), t, ring);
/** An orb's: its state's colour; a working one glints towards green. */
export const orbTarget = (s: ChatState, t: number, seed: number) => mixRgb(STATE_RGB[s], s === "work" ? STATE_RGB.done : STATE_RGB[s], (0.1 * (Math.sin(t * 1.3 + seed) + 1)) / 2);

/* ------------------------------------------------------------ geometry */

export const VIEW = { x: -430, y: -330, w: 860, h: 660 };
const rad = (d: number) => (d * Math.PI) / 180;

/** Round B (J picked B1): no nucleus; the finished chats themselves are the middle. B2 and B3 are the other middles. */
export interface Round { centre: "centrifuge" | "dragon" | "rack" }
export const ROUNDS = {
  /** Spinning slowly, like a centrifuge. */
  B1: { centre: "centrifuge" },
  /** Floating like dragon balls, each on its own small slow orbit. */
  B2: { centre: "dragon" },
  /** Racked in a pool triangle, turning slowly. */
  B3: { centre: "rack" },
} as const satisfies Record<string, Round>;

/** The camera looks at the middle from this far above. */
export const PITCH = 22;
/** Where the camera stands (the Tune drawer's orientation): how far above, and turned how far round the upright. */
export const camera = { pitch: PITCH, yaw: 0 };
export interface Seen { x: number; y: number; z: number }
/** A point (x right, y up, z towards the viewer) turned by `tilt` about the horizontal axis and `axis` about the upright one, as the screen shows it; z above zero is nearer. */
export function project(x: number, y: number, z: number, tilt: number, axis: number): Seen {
  const th = rad(tilt), ps = rad(axis + camera.yaw), phi = rad(camera.pitch);
  const y1 = y * Math.cos(th) - z * Math.sin(th), z1 = y * Math.sin(th) + z * Math.cos(th);
  const x2 = x * Math.cos(ps) + z1 * Math.sin(ps), z2 = -x * Math.sin(ps) + z1 * Math.cos(ps);
  return { x: x2, y: -(y1 * Math.cos(phi) - z2 * Math.sin(phi)), z: y1 * Math.sin(phi) + z2 * Math.cos(phi) };
}

/** A new ring is small and grows outward as its chats finish; each ring a step further out than the last, so none sits on another. */
export const radiusOf = (done: number, ring: number) => 150 + 150 * done + 24 * ring;
/** Each ring on its own axis, 55° apart. */
export const axisOf = (ring: number) => -55 + 55 * ring;
/** Degrees a second a working ring tumbles end over end: slower the more is done, and each ring its own speed. */
export const tumbleSpeed = (done: number, ring: number) => (1 - done) * 10 * (0.8 + 0.27 * ring);
/** Where a ring's tumble starts, so no two set off in line. */
export const startTilt = (ring: number) => 80 + 40 * ring + 47 * ring;
/** A ring at rest floats and tilts a few degrees. */
export const restWobble = (t: number, ring: number) => ({ tilt: 7 * Math.sin(t * 0.5 + ring * 1.3), axis: 8 * Math.sin(t * 0.33 + ring * 0.7), float: 8 * Math.sin(t * 0.6 + ring) });

/** Orbs 2 (J: "I can see the ring vectors"): 96 pieces, each a curve through the circle's own midpoint, so no facet shows. */
export const SEGMENTS = 96;
/** A point of a ring, at angle `a` round it. */
export const ringPoint = (r: number, a: number, tilt: number, axis: number, float = 0) => project(r * Math.cos(a), float, r * Math.sin(a), tilt, axis);
/** The ring cut into short pieces, each with its own depth, to sort with everything else: rings pass in front of and behind each other and the orbs. */
export function ringSegments(r: number, tilt: number, axis: number, float = 0): { d: string; z: number }[] {
  const at = (p: Seen) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
  const pt = (u: number) => ringPoint(r, (u / SEGMENTS) * 2 * Math.PI, tilt, axis, float);
  return Array.from({ length: SEGMENTS }, (_, k) => {
    /* Each piece runs a little into the next (SEG_OVERLAP), so their opaque strokes meet with no hairline seam. */
    const p = pt(k), q = pt(k + 1 + SEG_OVERLAP), m = pt(k + (1 + SEG_OVERLAP) / 2), mid = pt(k + 0.5);
    /* The control point that makes the curve pass through the arc's own midpoint. */
    const c = { x: 2 * m.x - (p.x + q.x) / 2, y: 2 * m.y - (p.y + q.y) / 2, z: m.z };
    return { d: `M${at(p)}Q${at(c)} ${at(q)}`, z: mid.z };
  });
}
/** How far (in pieces) each runs into the next. */
export const SEG_OVERLAP = 0.3;
/** The whole ring as one line, for its glow underneath everything. */
export function ringLine(r: number, tilt: number, axis: number, float = 0): string {
  const pts: string[] = [];
  for (let k = 0; k <= SEGMENTS; k++) { const p = ringPoint(r, (k / SEGMENTS) * 2 * Math.PI, tilt, axis, float); pts.push(`${p.x.toFixed(1)} ${p.y.toFixed(1)}`); }
  return `M${pts.join("L")}`;
}
/** A lap's place on the ring: 0 and 1 are the front, 0.5 the back. */
export const lapAngle = (pos: number) => Math.PI / 2 + pos * 2 * Math.PI;
/** Chats that wait fan out round the front, a little over an orb apart. */
export const fanAngle = (slot: number, count: number, r: number) => ((slot - (count - 1) / 2) * 56) / r;

/** The middle: where the k-th of m finished chats is at time t. */
export function centreAt(round: Round, k: number, m: number, t: number): Seen {
  if (round.centre === "dragon") {
    const a = t * (0.11 + 0.035 * (k % 3)) + k * 2.1, r = 40 + 28 * (k % 3), lean = 0.5 + 0.3 * (k % 2);
    return project(Math.cos(a) * r, Math.sin(a) * r * Math.sin(lean) + 8 * Math.sin(t * 1.5 + k), Math.sin(a) * r * Math.cos(lean), 0, 0);
  }
  if (round.centre === "rack") {
    const row = Math.floor((Math.sqrt(8 * k + 1) - 1) / 2), idx = k - (row * (row + 1)) / 2, step = 58;
    return project((idx - row / 2) * step, 0, (row - 1.2) * step * 0.866, 0, (t * 0.07 * 180) / Math.PI);
  }
  const a = t * 0.32 + (k * 2 * Math.PI) / Math.max(1, m), r = m > 1 ? 78 : 0;
  return project(Math.cos(a) * r, 6 * Math.sin(t * 2 + k), Math.sin(a) * r, 0, 0);
}

/* ------------------------------------------------------------ motion */

/** One smooth ease over a message. */
export const easeInOut = (s: number) => (s < 0.5 ? 2 * s * s : 1 - Math.pow(-2 * s + 2, 2) / 2);
/** A lap's place for how far through its message it is: out at 5%, round the back, home. */
export const lapPos = (s: number) => 0.05 + 0.95 * easeInOut(Math.min(1, Math.max(0, s)));
/** How far through, while the chat still thinks: round to the back and waiting there for the answer. */
export const thinkingShare = (tau: number) => 0.5 * (1 - Math.exp(-tau / 5));
/** How long the rest of the lap takes once the answer is in. */
export const ANSWER_S = 2.5;

export const TUMBLE_S = 2.6;
/** Three whole turns, fast, then easing out; at 1 it is whole turns, so the ring lands where it left. */
export const tumbleAt = (u: number) => 1080 * (1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 4));

/** A small steady number from a name, so a staggered start is the same every load. */
export const hashOf = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973; return h; };

/* ------------------------------------------------------------ the helper's state (Orbs 2, piece A) */

/**
 * What the Builder can tell about the helper (J, 2026-11-10: "if it is active
 * at all the Builder lets it be known, as well as when it's disconnected or
 * my PC turned it off"):
 *   · paired: it answered `/health` and says a dock is paired;
 *   · answering: it answered, but no dock is paired, or (off the live Builder,
 *     where it refuses to say more) it only answered at all;
 *   · off: nothing answered: the helper is stopped, or the PC is asleep or off;
 *   · checking: not asked yet.
 */
export type HelperState = "checking" | "paired" | "answering" | "off";
export interface HelperRead { health: { paired?: unknown } | null; answered: boolean }
export function helperStateOf(r: HelperRead): HelperState {
  if (r.health) return r.health.paired === true ? "paired" : "answering";
  return r.answered ? "answering" : "off";
}
/**
 * 🫀 HELPERSTEADY (J, 11 Dec 2026: "helper turning on n off is annoying"): one missed answer is not "off". On his busy PC it took
 * up to 20 s to answer and was running all along. No answer in time (`slow`) means something is there and busy; refused at once
 * means nothing listens, which an update does for a few seconds. So the state holds: OFF_AFTER_MS when refused, BUSY_OFF_MS when
 * slow, counted from the first miss (`since`). A page that just opened and is refused says off at once, unless it was heard just now.
 */
export const OFF_AFTER_MS = 40_000, BUSY_OFF_MS = 180_000;
export function steadyState(o: { read: HelperState; slow: boolean; was: HelperState; since: number; heard: number | null; now: number }): HelperState {
  if (o.read !== "off") return o.read;
  if (o.slow) return o.now - o.since < BUSY_OFF_MS ? (o.was === "off" || o.was === "checking" ? "answering" : o.was) : "off";
  if (o.was === "off") return "off";
  if (o.was === "checking" && !(o.heard && o.now - o.heard < OFF_AFTER_MS)) return "off";
  return o.now - o.since < OFF_AFTER_MS ? o.was : "off";
}
export const HELPER_COLOUR: Record<HelperState, string> = { checking: "#6f7f99", paired: "#3dffae", answering: "#ffc94d", off: "#ff4d4d" };
export function helperWords(s: HelperState, paired: boolean | null): string {
  if (s === "paired") return "Helper on, paired and answering";
  if (s === "answering") return paired === false ? "Helper on and answering, not paired" : "Helper on and answering";
  if (s === "off") return "Helper not answering: it is off, or the PC is asleep";
  return "Looking for the helper";
}
/** How often the Builder asks; a stop shows within one of these. */
export const HELPER_POLL_MS = 3000;

/* ------------------------------------------------------------ the archive body (piece C) */

/** Only working, waiting and parked chats are orbs of their own; the finished ones are one archive body. */
export const isArchived = (x: LaneChat) => x.state === "done";
/** How many finished chats a press on the archive fans out. */
export const ARCHIVE_FAN = 12;
const seenAt = (x: LaneChat) => { const t = Date.parse(x.lastSeen); return Number.isFinite(t) ? t : x.sentAt ?? 0; };
/** The finished chats, latest first (last heard from, else last sent). */
export function archiveOf(feed: LanesFeed | null): LaneChat[] {
  if (!feed) return [];
  return feed.coordinators.flatMap((c) => c.chats).filter(isArchived).map((x, i) => ({ x, i })).sort((a, b) => seenAt(b.x) - seenAt(a.x) || a.i - b.i).map((o) => o.x);
}
/** The archive searched by name or lane, however written; an empty search is the whole archive. */
export function searchArchive(list: LaneChat[], q: string): LaneChat[] {
  const w = q.trim().toLowerCase();
  if (!w) return list;
  const p = plain(w);
  return list.filter((x) => x.name.toLowerCase().includes(w) || (!!p && (plain(x.name).includes(p) || plain(x.lane).includes(p))));
}
/** Where the k-th of n fanned-out finished chats sits round the archive body: a flat ring, a full turn for a dozen. */
export function archiveSlot(k: number, n: number, r = 118): Seen {
  const a = -Math.PI / 2 + (k / Math.max(1, n)) * 2 * Math.PI;
  return project(r * Math.cos(a), 0, r * Math.sin(a), 0, 0);
}

/* ------------------------------------------------------------ order on a ring (piece D) */

export type BoardOrder = "state" | "age" | "coordinator";
const STATE_RANK: Record<ChatState, number> = { need: 0, work: 1, rest: 2, park: 3, done: 4 };
/** The chats waiting at a ring's front, left to right: by state (red first), by age (oldest heard from first) or as the coordinator listed them. */
export function orderChats(chats: LaneChat[], order: BoardOrder): LaneChat[] {
  const at = chats.map((x, i) => ({ x, i }));
  if (order === "state") at.sort((a, b) => STATE_RANK[a.x.state] - STATE_RANK[b.x.state] || a.i - b.i);
  else if (order === "age") at.sort((a, b) => seenAt(a.x) - seenAt(b.x) || a.i - b.i);
  return at.map((o) => o.x);
}

/* ------------------------------------------------------------ weighted orbs (piece E) */

/**
 * An orb's body: how far it is pulled off its place, and how fast it moves.
 * A drag holds it; let go, it is flung with the hand's speed and a spring
 * (gravity) pulls it home through drag (resistance); the board's edge
 * bounces it back with `bounce` of its speed. Below a hair's breadth and a
 * crawl it is home, exactly, so a still board has nothing left to draw.
 */
export interface Body { dx: number; dy: number; vx: number; vy: number; held: boolean }
export interface Motion { gravity: number; drag: number; bounce: number; settle: number }
export const MOTION: Motion = { gravity: 1, drag: 1, bounce: 0.5, settle: 0.9 };
/** One step of the body, in short fixed steps so a slow frame can't make it jitter or fly off. Says whether it still moves. */
export function stepBody(b: Body, dt: number, m: Motion, home: { x: number; y: number }): boolean {
  if (b.held) return true;
  /* Settle time sets the spring (shorter is stiffer), gravity scales its pull, drag the damping. */
  const w = ((2 * Math.PI) / Math.max(0.15, m.settle * 1.6)) * Math.sqrt(Math.max(0.05, m.gravity));
  const zeta = Math.max(0.05, 0.55 * m.drag);
  const k = w * w, c = 2 * zeta * w;
  let left = Math.min(0.1, Math.max(0, dt));
  while (left > 1e-6) {
    const h = Math.min(1 / 240, left);
    left -= h;
    b.vx += (-k * b.dx - c * b.vx) * h; b.vy += (-k * b.dy - c * b.vy) * h;
    b.dx += b.vx * h; b.dy += b.vy * h;
    /* The board's edge: thrown past it, it comes back off it. */
    const x = home.x + b.dx, y = home.y + b.dy, m0 = 24;
    if (x < VIEW.x + m0) { b.dx = VIEW.x + m0 - home.x; b.vx = Math.abs(b.vx) * m.bounce; }
    else if (x > VIEW.x + VIEW.w - m0) { b.dx = VIEW.x + VIEW.w - m0 - home.x; b.vx = -Math.abs(b.vx) * m.bounce; }
    if (y < VIEW.y + m0) { b.dy = VIEW.y + m0 - home.y; b.vy = Math.abs(b.vy) * m.bounce; }
    else if (y > VIEW.y + VIEW.h - m0) { b.dy = VIEW.y + VIEW.h - m0 - home.y; b.vy = -Math.abs(b.vy) * m.bounce; }
  }
  if (Math.hypot(b.dx, b.dy) < 0.05 && Math.hypot(b.vx, b.vy) < 0.5) { b.dx = b.dy = b.vx = b.vy = 0; return false; }
  return true;
}

/**
 * The feed as a private screen draws it (privacy-rules.md, row 10): each
 * chat's name shortened to its badge, or "a chat". Questions keep their words
 * (never sensitive). Matching still uses the name as written.
 */
export function veilFeed(feed: LanesFeed, on: boolean, badge: (x: LaneChat) => string): LanesFeed {
  if (!on) return feed;
  return {
    ...feed,
    coordinators: feed.coordinators.map((c) => ({
      ...c,
      desktopTitle: undefined,
      appTitle: undefined,
      deskTitle: undefined,
      title: undefined,
      chats: c.chats.map((x) => ({
        ...x,
        desktopTitle: undefined,
        appTitle: undefined,
        deskTitle: undefined,
        title: undefined,
        realName: x.realName ?? x.name,
        name: badge(x) || "a chat",
      })),
    })),
  };
}

/* ------------------------------------------------------------ Orbs 2, round 2 (J, 2026-11-10 evening: pieces F to P) */

/** A live age, short (piece H, as the console has it): "42 s", "7 min", "3 h", "2 d". */
export function ageOf(at: string | number | null, now: number): string {
  const t = typeof at === "number" ? at : at ? Date.parse(at) : NaN;
  if (!Number.isFinite(t)) return "";
  const s = Math.max(0, Math.floor((now - t) / 1000));
  return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min` : s < 86400 ? `${Math.floor(s / 3600)} h` : `${Math.floor(s / 86400)} d`;
}
/** Chats by latest word, newest first (piece H); a chat never heard from goes last, in feed order. */
export function byLatest(chats: LaneChat[]): LaneChat[] {
  return chats.map((x, i) => ({ x, i, t: seenAt(x) })).sort((a, b) => b.t - a.t || a.i - b.i).map((o) => o.x);
}

/**
 * The pie (piece H, the console's piece K): one equal slice per question of this round, red while open, green
 * once answered. This round is every open question and those answered in the last 12 hours. Past eight, the
 * oldest answered ones drop out first, then the slices are capped at eight and the last says how many more.
 */
export interface Slice { id: string; open: boolean; from: number; to: number; more: number }
export const PIE_MAX = 8;
export function pieOf(questions: Decision[], now: number): Slice[] {
  const recent = (d: Decision) => { const t = Date.parse(d.answeredAt); return Number.isFinite(t) && now - t < 12 * 3600_000; };
  let round = questions.filter((d) => isOpen(d) || recent(d));
  if (round.length > PIE_MAX) round = [...round.filter(isOpen), ...round.filter((d) => !isOpen(d))].slice(0, Math.max(PIE_MAX, round.filter(isOpen).length));
  const shown = round.slice(0, PIE_MAX), more = round.length - shown.length;
  return shown.map((d, i) => ({ id: d.id, open: isOpen(d), from: i / shown.length, to: (i + 1) / shown.length, more: i === shown.length - 1 ? more : 0 }));
}
/** A slice as an SVG path on a circle of radius r round 0,0, starting at the top, clockwise. A whole circle when it is the only one. */
export function slicePath(sl: Slice, r: number): string {
  if (sl.to - sl.from >= 0.9999) return `M0 ${-r}A${r} ${r} 0 1 1 0 ${r}A${r} ${r} 0 1 1 0 ${-r}Z`;
  const p = (u: number) => `${(r * Math.sin(u * 2 * Math.PI)).toFixed(2)} ${(-r * Math.cos(u * 2 * Math.PI)).toFixed(2)}`;
  return `M0 0L${p(sl.from)}A${r} ${r} 0 ${sl.to - sl.from > 0.5 ? 1 : 0} 1 ${p(sl.to)}Z`;
}

/**
 * The archive nucleus (piece M): one purple orb per retired coordinator, numbered in the order they retired
 * (their latest word), brightest the newest, darkest the oldest; their chats are inside, not drawn.
 */
export interface Retired { c: LaneCoordinator; n: number; at: number; light: number }
export function retiredOf(feed: LanesFeed | null): Retired[] {
  if (!feed) return [];
  const at = (c: LaneCoordinator) => Math.max(0, ...c.chats.map(seenAt));
  const list = feed.coordinators.filter((c) => c.retired).map((c, i) => ({ c, i, at: at(c) })).sort((a, b) => a.at - b.at || a.i - b.i);
  return list.map((o, k) => ({ c: o.c, n: k + 1, at: o.at, light: list.length > 1 ? 0.35 + 0.65 * (k / (list.length - 1)) : 1 }));
}
/** Where the k-th of n retired coordinators sits in the nucleus: a small tight cluster round the sun. */
export function nucleusAt(k: number, n: number, t: number): Seen {
  if (n === 1) return project(0, 0, 62, 0, (t * 6) % 360);
  const a = (k / n) * 2 * Math.PI + t * 0.12, r = 58 + 10 * (k % 2);
  return project(r * Math.cos(a), 10 * Math.sin(a * 2 + k), r * Math.sin(a), 0, 0);
}
/** A purple shade for a retired coordinator, lighter the newer. */
export const PURPLE_DARK: Rgb = [58, 24, 96], PURPLE_LIGHT: Rgb = [200, 140, 255];
export const purpleOf = (light: number): Rgb => mixRgb(PURPLE_DARK, PURPLE_LIGHT, Math.min(1, Math.max(0, light)));

/** The open questions about a chat (piece O): what its moons are. */
export function questionsOf(feed: LanesFeed, chatId: string): Decision[] {
  return feed.questions.filter((d) => isOpen(d) && chatsAbout(feed, d.about).some((x) => x.id === chatId));
}
/** A moon's place round its orb, in board units off the orb's centre: each on its own tilt and speed, never two together. */
export function moonAt(k: number, n: number, t: number, r: number): { x: number; y: number; front: boolean } {
  const a = t * (1.1 - 0.15 * (k % 3)) + (k / Math.max(1, n)) * 2 * Math.PI, lean = 0.35 + 0.2 * (k % 2);
  return { x: Math.cos(a) * r * 1.55, y: Math.sin(a) * r * 1.55 * lean, front: Math.sin(a) > 0 };
}
/** "asked by X, now with Y" (piece O): who first asked, and who has the question now. Empty when it never moved. */
export function carriedWords(d: Decision, now: string): string {
  return d.askedBy && plain(d.askedBy) !== plain(d.about) ? `asked by ${d.askedBy}, now with ${now || d.about}` : "";
}

/**
 * A chat that retired with a question still open (piece P) is a small sun, not a done orb. The two looks J
 * offered: "drift" goes out and away from the system as it ages (further each hour, up to the board's edge);
 * "nova" stays by its ring and, when its question is answered or carried, bursts in under a second.
 */
export type Leftover = "drift" | "nova";
export const NOVA_S = 0.8;
export function driftOut(hours: number): number { return Math.min(1, 1 - Math.exp(-hours / 18)); }
/** A burst, u from 0 to 1 over NOVA_S: a bright ring out to 3.5 orbs and fading. */
export const novaAt = (u: number) => ({ r: 1 + 2.5 * Math.sqrt(Math.min(1, Math.max(0, u))), alpha: Math.max(0, 1 - u) });
/** The done chats that still have a question open about them, unless it was carried to a live lane. */
export function leftovers(feed: LanesFeed | null): Set<string> {
  const out = new Set<string>();
  if (!feed) return out;
  for (const d of feed.questions) if (isOpen(d)) for (const x of chatsAbout(feed, d.about)) if (x.state === "done") out.add(x.id);
  return out;
}

/**
 * Piece Q (J, 2026-11-10: "I answered the Blender question … the orb stayed red"): a chat is red because a
 * question waits on J. Once every question about it is answered it no longer waits on J, whatever the feed's
 * `state` still says until the coordinator's next turn: it is drawn working (blue only while it beats, `withBeats`; else it rests). A chat marked "need" with no question
 * about it at all keeps its red (the coordinator has another reason). The count already follows the answers.
 */
export function settleAnswered(feed: LanesFeed): LanesFeed {
  if (!feed.questions.length) return feed;
  let changed = false;
  const coordinators = feed.coordinators.map((c) => ({ ...c, chats: c.chats.map((x) => {
    if (x.state !== "need") return x;
    const about = feed.questions.filter((d) => chatsAbout(feed, d.about).some((y) => y.id === x.id));
    if (!about.length || about.some(isOpen)) return x;
    changed = true;
    return { ...x, state: "work" as const, answered: true };
  }) }));
  return changed ? { ...feed, coordinators } : feed;
}

/**
 * 🪧 PANESTATUS item 4 (J, 7 Dec: "the status filters dont work because all the chats are only green or blue and this
 * shouldnt have disconnected"): the coordinators stopped writing "need" on a row; they write "work" while its question
 * waits. So no chat read red, and the red filter (and the red ring, and the red pane) had nothing to act on. A chat
 * that is not finished and has an open question about it waits on J: it reads "need". A finished chat keeps its green
 * (it left the column; `leftovers` still finds its question).
 */
export function raiseAsked(feed: LanesFeed): LanesFeed {
  const open = feed.questions.filter(isOpen);
  if (!open.length) return feed;
  const asked = new Set(open.flatMap((d) => chatsAbout(feed, d.about).map((x) => x.id)));
  let changed = false;
  const coordinators = feed.coordinators.map((c) => ({ ...c, chats: c.chats.map((x) => {
    if (x.state === "need" || x.state === "done" || x.toMerge || !asked.has(x.id)) return x;
    changed = true;
    return { ...x, state: "need" as const };
  }) }));
  return changed ? { ...feed, coordinators } : feed;
}

/* ------------------------------------------------------------ 🪐 ORRERY (J, 18 Nov 2026) */
/*
 * J: "make the coordinators the sun in the middle, the rings instead of coordinators become each chat, the orbs on
 * each are the work of each chats". Beside the columns: one sun per live coordinator, a ring per chat still working
 * for it, and that chat's work riding its ring as planets.
 */

/** A piece of a chat's work, one planet: `done` glows, `wait` (on J) pulses, `open` is under way. */
export type PieceState = "done" | "wait" | "open";
export interface WorkPiece { id: string; kind: "task" | "question" | "round" | "check" | "merge"; title: string; state: PieceState }

/** Whether a row's `lane` (or a merge's title) names this chat: its id, folder, code word or name. */
export function namesChat(chat: LaneChat, words: string, within = false): boolean {
  const a = plain(words);
  if (!a) return false;
  const keys = [chat.id, chat.lane, chat.code ?? "", chat.realName ?? chat.name].map(plain).filter((k) => k.length >= 3);
  return words === chat.id || keys.some((k) => (within ? a.includes(k) : a === k));
}

/**
 * A coordinator's chats on its rings, each one ring, oldest-begun innermost: every chat not hidden or archived, a
 * finished one too (🟢 ORBS, J 20 Nov: the green ones were missing), coloured by its state like its pane. A finished
 * chat a day old with nothing waiting has already gone to the nucleus before the board gets the list.
 */
export function workingChats(c: LaneCoordinator): LaneChat[] {
  return c.chats.filter((x) => !x.hidden && !x.archived).sort((a, b) => (a.begun ?? a.sentAt ?? 0) - (b.begun ?? b.sentAt ?? 0) || a.id.localeCompare(b.id));
}

/** At most this many planets ride one ring; the rest are counted, not drawn. */
export const MAX_PLANETS = 8;

/** A chat's work, one planet each: its open task, its questions to J, its picture rounds, its checks, and the merges that name it. */
export function workOf(feed: LanesFeed, chat: LaneChat): WorkPiece[] {
  const out: WorkPiece[] = [{ id: `task:${chat.id}`, kind: "task", title: chat.note || chat.name, state: chat.state === "need" ? "wait" : chat.state === "done" ? "done" : "open" }];
  for (const d of questionsOf(feed, chat.id)) out.push({ id: `q:${d.id}`, kind: "question", title: d.question, state: "wait" });
  for (const r of feed.rounds ?? []) if (namesChat(chat, r.lane)) out.push({ id: `round:${r.id}`, kind: "round", title: r.title, state: r.chosen ? "done" : "wait" });
  for (const k of feed.checks ?? []) if (namesChat(chat, k.lane)) out.push({ id: `check:${k.id}`, kind: "check", title: k.what, state: k.checked ? "done" : "wait" });
  for (const m of feed.merges ?? []) if (namesChat(chat, m.title, true)) out.push({ id: `merge:${m.n}`, kind: "merge", title: `Merge ${m.n}: ${m.title}`, state: /live|merged|done/i.test(m.state) ? "done" : "open" });
  return out;
}

/** Ring k of a sun (0 innermost): its radius, a small incline of its own and the way it leans, so no two rings lie on one another. */
export function orbitOf(k: number, n: number, scale = 1): { r: number; tilt: number; axis: number } {
  const step = n > 1 ? Math.min(70, 200 / (n - 1)) : 0;
  return { r: (110 + step * k) * scale, tilt: (k % 2 ? -1 : 1) * (4 + 3 * k), axis: k * 37 };
}

/** Where a planet rides: the j-th of m, evenly spaced, the whole set going round; inner rings go faster, as planets do. */
export const planetAngle = (j: number, m: number, k: number, t: number) => Math.PI / 2 + (j / Math.max(1, m)) * 2 * Math.PI + t * (0.3 / Math.sqrt(1 + k));

/** Where each sun stands: one live coordinator in the middle, more side by side, each system smaller. */
export function sunsAt(n: number): { x: number; scale: number }[] {
  if (n <= 1) return [{ x: 0, scale: 1 }];
  const scale = Math.max(0.35, 1 / n * 1.15), gap = VIEW.w / n;
  return Array.from({ length: n }, (_, i) => ({ x: -VIEW.w / 2 + gap * (i + 0.5), scale }));
}

/** A camera turn, wrapped to −180…180 so tilt and spin keep going all the way round with no stop. */
export const wrapTurn = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;

/* ------------------------------------------------------------ 💍 RINGS (J, 23 Nov): quiet rings, and a board that rests */

/** How far (board units) a ring J has left alone comes in towards its sun, at most. */
export const IGNORED_PULL = 60;
/**
 * Hours since anything happened on a chat that J would notice: its last message, its last sign of life, or its
 * newest open question. A chat at work is never quiet.
 */
export function quietHours(chat: Pick<LaneChat, "state" | "sentAt" | "lastSeen">, asks: Pick<Decision, "asked">[], now: number): number {
  if (chat.state === "work") return 0;
  let last = chat.sentAt ?? 0;
  const seen = Date.parse(chat.lastSeen);
  if (seen > last) last = seen;
  for (const d of asks) { const a = Date.parse(d.asked); if (a > last) last = a; }
  return last ? Math.max(0, (now - last) / 3600_000) : 0;
}
/** The rule, in one line: quiet for more than `after` hours it starts in, and by twice that it is all the way in (0 to 1). */
export const ignoredShare = (hours: number, after = 6) => (after <= 0 || hours <= after ? 0 : Math.min(1, (hours - after) / after));
/** A ring's radius once it has been left alone: in by up to `IGNORED_PULL`, never inside `floor` (its sun). */
export const ignoredRadius = (r: number, share: number, scale = 1, floor = 0) => Math.max(Math.min(r, floor), r - IGNORED_PULL * share * scale);
/** Does anything on the board move by itself? Only a chat at work does; with none, the board rests and draws nothing. */
export const boardBusy = (coords: LaneCoordinator[]) => coords.some((c) => !c.retired && c.chats.some((x) => x.state === "work" && !x.hidden && !x.archived));
