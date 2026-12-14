/**
 * THE COORDINATOR PANEL'S PURE PART (lane VOID, J's words of 2026-11-15, readings 8, 10 and 13 in
 * Pleo/handovers/open/dockleft/j-words.md): what the black void under a collapsed coordinator panel says, line for
 * line, and what its finished-work page lists.
 *
 * No React, so `tests/panel-void.mjs` imports it straight.
 */
import { byLatest, type HistoryStep, type LaneChat, type LanesFeed, type PictureRound } from "../lanes.ts";
import { columnsOf, isAbout, type Colours } from "../manager.ts";

/** One line of a coordinator's own log (`log[]` on its lanes.json row): what it is doing, as it does it. */
export interface LogLine { at: string; text: string; kind: string }
/** What J typed to a coordinator from the Builder (the Manager's terminal keeps the same list, so both show it). */
/** ✉ MSGBOX: `pics`, small copies of the pictures that went with it, each on the row of `text` it belongs to. */
export interface SaidPic { line: number; src: string; name?: string }
export interface SaidLine { at: string; kind: string; text: string; to: string; pics?: SaidPic[]; /** 🎛 CPANELBAR: the coordinator's tokens spent when it went. */ spent?: number }
/** A coordinator row as the panel takes it: a lanes.json chat, with its log when the feed carries one. */
export type VoidCoord = LaneChat & { log?: unknown };

/** The key the Manager's terminal keeps J's typed lines under; the void reads and writes the same one. */
export const SAID_KEY = "polio.manager.said";

/** Who a line in the void is from: the coordinator's message, a line of its log, or J. */
export type VoidWho = "them" | "log" | "you";
export interface VoidLine { at: string; who: VoidWho; text: string; kind: string; key: string; pics?: SaidPic[] }

/** A `log[]` as written; a line without words is left out. */
export function readLog(raw: unknown): LogLine[] {
  if (!Array.isArray(raw)) return [];
  return (raw as Record<string, unknown>[]).flatMap((l) => (l && typeof l.text === "string" && l.text.trim()
    ? [{ at: typeof l.at === "string" ? l.at : "", text: l.text, kind: typeof l.kind === "string" ? l.kind : "" }]
    : []));
}

const time = (at: string) => { const t = Date.parse(at); return Number.isFinite(t) ? t : 0; };

/**
 * Every line of the void, oldest first, newest at the bottom: the coordinator's messages and log, whole and one to
 * one (nothing cut, nothing summed up), with J's typed lines to this coordinator between them by time. Two lines at
 * the same moment keep the order they were written in.
 */
export function voidLines(coord: VoidCoord | null, said: SaidLine[] = []): VoidLine[] {
  if (!coord) return [];
  const msgs: HistoryStep[] = coord.messages ?? [];
  const rows: (VoidLine & { n: number })[] = [
    ...msgs.map((m, i) => ({ at: m.at, who: "them" as const, text: m.text, kind: "", key: `m${i}:${m.at}`, n: i })),
    ...readLog(coord.log).map((l, i) => ({ at: l.at, who: "log" as const, text: l.text, kind: l.kind, key: `l${i}:${l.at}`, n: 10_000 + i })),
    ...said.filter((s) => s && s.to === coord.id && typeof s.text === "string").map((s, i) => ({ at: s.at, who: "you" as const, text: s.text, kind: s.kind, key: `y${i}:${s.at}`, n: 20_000 + i, ...(Array.isArray(s.pics) && s.pics.length ? { pics: s.pics } : {}) })),
  ];
  return rows.sort((a, b) => time(a.at) - time(b.at) || a.n - b.n).map(({ n: _n, ...l }) => l);
}

/** 🪐 SKY (J's Mark up, 18 Nov 2026, 6:34 pm): a header in the void is the time alone, "06 30", at most one every 5 minutes. */
export const HEADER_EVERY_MS = 5 * 60_000;
export function headerTime(at: string): string {
  const t = Date.parse(at);
  if (!Number.isFinite(t)) return "";
  const d = new Date(t);
  const h = d.getHours() % 12 || 12;
  return `${String(h).padStart(2, "0")} ${String(d.getMinutes()).padStart(2, "0")}`;
}
/** Per line, its header ("06 30") or "" when a header came less than 5 minutes before it. */
export function headersOf(lines: Pick<VoidLine, "at">[]): string[] {
  let last = -Infinity;
  return lines.map((l) => {
    const t = time(l.at);
    if (!t || t - last < HEADER_EVERY_MS) return "";
    last = t;
    return headerTime(l.at);
  });
}

/**
 * What J got from a chat, in plain words: its "You get:" sentence when its report or last line has one (lane-rules:
 * reports are You get · Look at · Not done), else the whole of its last line.
 */
export function youGet(x: Pick<LaneChat, "report" | "last" | "note">): string {
  const said = (x.report || x.last || x.note || "").trim();
  const m = /you get\s*[:\-–]\s*([\s\S]+?)(?=\s*(?:\bLook at\b|\bNot done\b|$))/i.exec(said);
  const got = (m?.[1] ?? said).trim().replace(/[\s.·;]+$/, "");
  return got ? `${got}.` : "";
}

/** One picture on a finished chat's line: an option of a round that names the chat. */
export interface ProductPicture { round: string; title: string; key: string; label: string; picture: string; chosen: boolean }
/** One line of the finished-work page. */
export interface ProductLine { chat: LaneChat; got: string; at: string; pictures: ProductPicture[] }

/** The pictures of every round (iteration) that names the chat, the chosen option first in each round. */
export function picturesOf(rounds: PictureRound[], chat: LaneChat): ProductPicture[] {
  return rounds.filter((r) => isAbout(chat, r.lane)).flatMap((r) => {
    const pick = r.options.some((o) => o.key === r.chosen) ? r.chosen : r.pick; // a closed round's `chosen` may be a word ("rated"), no option
    return [...r.options].sort((a, b) => Number(b.key === pick) - Number(a.key === pick))
      .map((o) => ({ round: r.id, title: r.title, key: o.key, label: o.label, picture: o.picture, chosen: !!r.chosen && o.key === r.chosen }));
  });
}

const lineOf = (feed: LanesFeed, x: LaneChat): ProductLine => ({ chat: x, got: youGet(x), at: x.lastSeen || (x.sentAt ? new Date(x.sentAt).toISOString() : ""), pictures: picturesOf(feed.rounds ?? [], x) });

/**
 * A coordinator's finished work: one line per finished chat under it, newest first, and its archived chats apart
 * (they fold under a strip). The coordinator is matched to its column by its chat id; none, or none found, is the
 * current coordinator's.
 */
export function productsOf(feed: LanesFeed | null, coord: Pick<LaneChat, "id"> | null): { done: ProductLine[]; archived: ProductLine[] } {
  if (!feed) return { done: [], archived: [] };
  const cols = columnsOf(feed);
  const col = cols.find((c) => coord && (c.id === coord.id || c.coord?.id === coord.id)) ?? cols.find((c) => c.current) ?? cols[0];
  if (!col) return { done: [], archived: [] };
  /* Finished is the chat's state: a done chat still holding a picture J has not picked stays a pane, and is listed here too. */
  const done = [...col.foot, ...col.panes.filter((x) => x.state === "done")];
  return { done: byLatest(done).map((x) => lineOf(feed, x)), archived: byLatest(col.archived).map((x) => lineOf(feed, x)) };
}

/** "14 Nov", the day a chat finished. */
export function dayOf(at: string): string {
  const t = Date.parse(at);
  return Number.isFinite(t) ? new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
}

/**
 * The three looks of the fade J picks between (picture round `void-match`):
 * - `pour`: the panel's molten face pours down from the head and fades through the top third into the black;
 * - `rim`: the molten face stays on the four edges like the column's ring and fades inward to a black centre;
 * - `ember`: a short molten band under the head, a glowing seam, then black at once.
 * Every look ends in pure black (#000) where the words sit.
 */
export type VoidLook = "pour" | "rim" | "ember";
export const VOID_LOOKS: VoidLook[] = ["pour", "rim", "ember"];
export const LOOK_WORDS: Record<VoidLook, string> = {
  pour: "Pour: the panel's fire pours down from the head and fades into the black",
  rim: "Rim: the fire stays on the edges, like the column's ring, and fades in to a black centre",
  ember: "Ember: a short band and a glowing seam under the head, then black at once",
};

/** The molten temperature for a coordinator's colour: green verdant, blue azure, yellow lantern, red ember. */
export const blockOf = (c: Pick<Colours, "block" | "turn">) => ({ block: c.block, turn: c.turn });

/**
 * The feed reader keeps a coordinator's last five messages and drops its `log[]` (lanes.ts `readFeed`). The void
 * shows them all: given the row as lanes.json wrote it, this puts its whole `messages[]` and its `log[]` back.
 */
export function withWholeLines(chat: LaneChat, raw: unknown): VoidCoord {
  const r = raw as { messages?: unknown; log?: unknown } | null;
  const messages = Array.isArray(r?.messages)
    ? (r!.messages as Record<string, unknown>[]).flatMap((m) => (m && typeof m.text === "string" && m.text.trim() ? [{ at: typeof m.at === "string" ? m.at : "", text: m.text }] : []))
    : chat.messages;
  return { ...chat, messages, log: r?.log ?? [] };
}
