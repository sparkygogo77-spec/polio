/**
 * ✉️ CHATPOST (J, 30 Dec 2026: "why cant you message it through my builder/helper into my panel where i can see it imported
 * like a message popping up in the cordinator chat here?", then "Just the message box"): messages left for one chat, drawn
 * among its own words. They are Group Chat messages addressed to that chat, so the Helper needs nothing new. Antigravity
 * takes no words from outside, so the chat sees them when it runs `groupchat.mjs --inbox`, which leaves a 👀 on each.
 * Pure: `tests/agent-chats-page.mjs` runs it under Node.
 */
import type { AgentChat } from "./rules.ts";

export const POST_MAX = 1600, SEEN = "👀";
export interface Post { id: string; at: number; from: string; text: string; mine: boolean; seen: boolean; answer: boolean; /** Its pictures, as paths under handovers/, in the order its words number them. */ pics: string[] }
type Raw = { id?: unknown; at?: unknown; fromId?: unknown; from?: unknown; to?: unknown; text?: unknown; replyTo?: unknown; reactions?: unknown; refs?: unknown };
type Profile = { id: string; name?: string; desktopTitle?: string };

/** Only Antigravity's own chats look for messages; a hidden worker ends with its job and never would. */
export const takesPosts = (c: AgentChat): boolean => c.app === "antigravity" && c.startedBy !== "neon" && !!c.sessionId;
/** The address: the chat itself, not its seat, which the next coordinator takes over. As the Helper keeps it. */
export const postAddress = (c: AgentChat): string => `antigravity:${c.sessionId}`.toLowerCase();

const str = (x: unknown) => (typeof x === "string" ? x : "");
/** Messages to this chat (or to the seat it holds, since it began), and answers to them, oldest first. */
export function postsFor(c: AgentChat, messages: readonly Raw[], profiles: readonly Profile[]): Post[] {
  if (!takesPosts(c)) return [];
  const here = postAddress(c), names = new Map(profiles.map((p) => [p.id.toLowerCase(), p.name ?? ""]));
  const seats = new Set(profiles.filter((p) => p.id.startsWith("antigravity-") && p.desktopTitle && p.desktopTitle === c.title).map((p) => p.id.toLowerCase()));
  const mine = new Set<string>(), out: Post[] = [];
  const rows = messages.map((m) => ({ m, id: str(m.id), at: Date.parse(str(m.at)) })).filter((r) => r.id && r.at > 0).sort((a, b) => a.at - b.at);
  for (const { m, id, at } of rows) {
    const to = str(m.to).toLowerCase(), from = str(m.fromId) || str(m.from), answer = mine.has(str(m.replyTo));
    if (!(to === here || (seats.has(to) && at >= c.startedAt) || answer) || !str(m.text).trim()) continue;
    mine.add(id);
    const seen = Array.isArray(m.reactions) && m.reactions.some((r: { emoji?: unknown } | null) => r?.emoji === SEEN);
    const pics = (Array.isArray(m.refs) ? m.refs : []).filter((r: { kind?: unknown; id?: unknown } | null) => r?.kind === "picture" && typeof r.id === "string").map((r: { id: string }) => r.id.replace(/^handovers\//, ""));
    out.push({ id, at, from: from === "j" ? "You" : names.get(from.toLowerCase()) || from || "Someone", text: str(m.text).replace(/\nPicture \d+ — handovers\/\S+/g, "").trim(), mine: from === "j", seen, answer, pics });
  }
  return out;
}

/** Which messages stand before each block, and which after the last. Ones older than the words loaded wait for Older. */
export function placePosts(posts: readonly Post[], times: readonly number[], older: boolean): { before: Post[][]; after: Post[] } {
  const before: Post[][] = times.map(() => []), after: Post[] = [];
  const first = times.find((t) => t > 0) ?? 0;
  for (const p of posts) {
    if (older && p.at < first) continue;
    const k = times.findIndex((t) => t > p.at);
    (k < 0 ? after : before[k]!).push(p);
  }
  return { before, after };
}
export const postState = (p: Post): string => (p.answer ? "Answer" : p.seen ? "Seen" : "Waiting: seen when this chat next checks");

export interface PostPic { mime: string; data: string }
/** What a send carries: `text` for the card, `fullReport` the whole of it when that holds more, the pictures in order. */
export interface PostBody { text: string; fullReport?: string; pictures: PostPic[] }
type Row = { n?: unknown; words?: unknown; note?: unknown; picture?: unknown };
/**
 * The line's own send (park.ts `pressFor`: his words, his marks, his pictures) as one message. The Helper numbers a
 * message's pictures from 1, and a mark may have none, so every "[picture 4]" in the words is given its number here.
 */
export function postBody(press: Record<string, unknown>): PostBody {
  if (press.kind !== "markup") return whole(str(press.text), "", []);
  const rows = (Array.isArray(press.edits) ? press.edits : []) as Row[], pictures: PostPic[] = [], num = new Map<number, number>();
  for (const r of rows) {
    const p = r.picture as Partial<PostPic> | null | undefined;
    if (typeof p?.mime !== "string" || typeof p.data !== "string") continue;
    pictures.push({ mime: p.mime, data: p.data });
    num.set(Number(r.n), pictures.length);
  }
  const at = (n: string) => String(num.get(Number(n)) ?? n);
  const said = str(press.note).replace(/\[picture (\d+)\]/g, (_, n: string) => `[picture ${at(n)}]`).replace(/\(pictures? [\d, ]+ below\)/g, (s) => s.replace(/\d+/g, at));
  const marks = rows.filter((r) => !/^Picture J added to (?:his words|item)/.test(str(r.words)))
    .map((r) => `Mark ${r.n}: ${str(r.words)}${str(r.note) && !str(r.words).includes(str(r.note)) ? ` Note: ${str(r.note)}` : ""}${num.has(Number(r.n)) ? ` [picture ${num.get(Number(r.n))}]` : ""}`);
  return whole(said, marks.join("\n"), pictures);
}
function whole(said: string, marks: string, pictures: PostPic[]): PostBody {
  const all = [said.trim(), marks].filter(Boolean).join("\n") || (pictures.length ? pictures.map((_, i) => `[picture ${i + 1}]`).join(" ") : "");
  /* The Helper adds each picture's path to the words, after its own check of their length. */
  return all.length <= POST_MAX ? { text: all, pictures } : { text: `${all.slice(0, POST_MAX - 40).trimEnd()}… (more in the full message)`, fullReport: all, pictures };
}
/** The words cut at each chip: "[…]" is one, and "[picture 2]" is that picture. */
export function postParts(text: string, pics: number): { kind: "words" | "chip" | "pic"; text: string; n: number }[] {
  return text.split(/(\[[^\]\n]{2,}\])/).filter(Boolean).map((t) => {
    const n = Number(/^\[picture (\d+)\]$/.exec(t)?.[1] ?? 0);
    return n && n <= pics ? { kind: "pic", text: t, n } : { kind: /^\[[^\]\n]{2,}\]$/.test(t) ? "chip" : "words", text: t, n: 0 };
  });
}
