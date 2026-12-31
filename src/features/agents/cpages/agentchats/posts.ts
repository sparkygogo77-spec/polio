/**
 * ✉️ CHATPOST (J, 30 Dec 2026: "why cant you message it through my builder/helper into my panel where i can see it imported
 * like a message popping up in the cordinator chat here?", then "Just the message box"): messages left for one chat, drawn
 * among its own words. They are Group Chat messages addressed to that chat, so the Helper needs nothing new. Antigravity
 * takes no words from outside, so the chat sees them when it runs `groupchat.mjs --inbox`, which leaves a 👀 on each.
 * Pure: `tests/agent-chats-page.mjs` runs it under Node.
 */
import type { AgentChat } from "./rules.ts";

export const POST_MAX = 1600, SEEN = "👀";
export interface Post { id: string; at: number; from: string; text: string; mine: boolean; seen: boolean; answer: boolean }
type Raw = { id?: unknown; at?: unknown; fromId?: unknown; from?: unknown; to?: unknown; text?: unknown; replyTo?: unknown; reactions?: unknown };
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
    out.push({ id, at, from: from === "j" ? "You" : names.get(from.toLowerCase()) || from || "Someone", text: str(m.text), mine: from === "j", seen, answer });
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
