/**
 * 🏷 CPANELNAMES (J, 26 Dec 2026: "i need every chat lane runing on my pc whether or not its ran by the coordiantor … to be
 * visible and reported by the helper always"): the Codex and Antigravity chats working now. Their apps run every chat in one
 * program, so none has a program of its own: each is given by its title and its app, with no pid, no memory and no Stop.
 */
import type { AgentChat, AgentChatsRead } from "./agentChats.ts";
import type { ChatProgram, LiveSession } from "./chatsNow.ts";

export type WorkingChat = { id: string; app: "codex" | "antigravity"; title: string; at: string };
type Row = Pick<ChatProgram, "name" | "chat"> & Partial<Pick<ChatProgram, "code">>;
type Known = Pick<LiveSession, "chat"> & Partial<Pick<LiveSession, "sessionId" | "kind" | "host" | "code">>;

const same = (s: string) => s.trim().toLowerCase();
/**
 * The working chats that no program on the list stands for. A Codex program that does not say which chat it is keeps its
 * plain row; a Codex chat no app opened could be that very program, so it is left out while one is up: never twice, never guessed.
 */
export function workingApps(chats: readonly AgentChat[], rows: readonly Row[], sessions: readonly Known[] = []): WorkingChat[] {
  const ids = new Set<string>(), names = new Set(rows.map((r) => same(r.name)));
  for (const x of [...rows, ...sessions]) for (const id of [x.chat, "sessionId" in x ? x.sessionId : null, x.code && `neon:${x.code}`]) if (id) ids.add(same(id));
  const unnamed = sessions.some((s) => /^codex/.test(s.kind ?? "") && !s.host && !s.code && !s.chat && !s.sessionId);
  const out: WorkingChat[] = [];
  for (const c of chats) {
    if (c.state !== "working" || (c.app !== "codex" && c.app !== "antigravity")) continue;
    if ([c.id, c.sessionId, c.desktopId, c.code && `neon:${c.code}`].some((id) => id && ids.has(same(id))) || names.has(same(c.title))) continue;
    if (unnamed && c.app === "codex" && c.startedBy !== "app") continue;
    out.push({ id: c.id, app: c.app, title: c.title, at: new Date(c.at).toISOString() });
  }
  return out;
}

/** How old the kept list may be before it is read again, and before it is no longer given at all. */
export const WORKING_EVERY_MS = 15_000, WORKING_KEEP_MS = 120_000;
/** The chats of the last hour, read on the reading thread. Never waited for: the list of programs answers with the last ones read. */
export class WorkingReads {
  private last: { chats: AgentChat[]; at: number } | null = null;
  private asked = -Infinity;
  private going = false;
  private readonly read: () => Promise<{ text: string; bad: boolean }>;
  private readonly clock: () => number;
  constructor(read: WorkingReads["read"], clock: () => number = Date.now) { this.read = read; this.clock = clock; }
  now(): AgentChat[] {
    const t = this.clock();
    if (!this.going && t - this.asked >= WORKING_EVERY_MS) {
      this.asked = t; this.going = true;
      void this.read().then((r) => {
        const v = r.bad ? null : (JSON.parse(r.text) as AgentChatsRead | null);
        if (Array.isArray(v?.chats)) this.last = { chats: v.chats, at: this.clock() };
      }).catch(() => { /* the last ones stay until they are too old */ }).finally(() => { this.going = false; });
    }
    return this.last && t - this.last.at <= WORKING_KEEP_MS ? this.last.chats : [];
  }
}
