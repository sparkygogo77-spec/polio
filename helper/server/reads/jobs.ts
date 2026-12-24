/**
 * 🫀 HELPERSTEADY (J, 11 Dec 2026: "helper turning on n off is annoying"): the reads that go through many files on J's disk.
 * Each took the whole Helper with it while it ran (the chats: 6 to 12 s on his busy PC), so nothing else was answered and the
 * Builder said "off". They run in a thread of their own (worker.ts, asked through reader.ts). Reading only.
 */
import { dirname } from "node:path";
import { lanesText, readLanes, type LanesFiles } from "../lanes.ts";
import { readKitsFor } from "../kits.ts";
import { readUsage } from "../usage.ts";
import { readWatch, watchDirsFor } from "../watch.ts";
import { readLook, readLooks } from "../looks.ts";
import { readPeek, readPeekAgent } from "../peek.ts";
import { chatDirsFor, readAgentChat, readAgentChats } from "../agentChats.ts";
import { readTokens } from "../../feeds/tokens.ts";
import { readIdeas, type IdeasAsk } from "../../feeds/ideasLedger.ts";
import { buildSnapshot } from "../feedSnapshot.ts";
import { listProjects, type ModelProject } from "../projects.ts";

export const JOBS = {
  lanes: (at: LanesFiles) => readLanes(at),
  /** ⚡ ROWSONLY: the same read, only the rows that changed since `have`; text already. */
  lanesSince: (a: { file: string; beats: string; have: string }) => lanesText({ file: a.file, beats: a.beats }, a.have),
  kits: (file: string) => readKitsFor(file),
  /** 🧾 IDEAS: J's notes and what became of each. */
  ideas: (a: { file: string } & IdeasAsk) => readIdeas(dirname(a.file), a),
  usage: (file: string) => readUsage(dirname(file)),
  watch: (file: string) => readWatch(watchDirsFor(file)),
  tokens: (file: string) => readTokens(watchDirsFor(file)),
  looks: (file: string) => readLooks(watchDirsFor(file)),
  /** One picture, handed back as it is and never kept: the reader would hold every picture J opens. */
  look: (a: { file: string; chat: string; id: string }) => readLook(watchDirsFor(a.file), a.chat, a.id),
  /** 🛰 WORKPEEK: one chat's background work, or one agent's words; asked afresh each time, so nothing is held for a box J shut. */
  peek: (a: { file: string; chat: string; agent: string }) => (a.agent ? readPeekAgent(watchDirsFor(a.file), a.chat, a.agent) : readPeek(watchDirsFor(a.file), a.chat)),
  /** 🚪 C129DOOR: every chat on this PC, and one page of a chat's words (agentChats.ts). */
  agentChats: (a: { file: string; hours: string }) => readAgentChats(chatDirsFor(a.file), a.hours),
  agentChat: (a: { file: string; id: string; limit: string; before: string }) => readAgentChat(chatDirsFor(a.file), a),
  /** 🧊 HELPERHANG: J's model folders (Lanterns: ~1,800 models, seconds of disk on a busy PC), never on the Helper's own thread. */
  models: (a: { list: ModelProject[]; blender: string | null }) => listProjects(a.list, a.blender),
  /** Not for the Builder: the Feed's copy, handed back as it is (a Map of files, a Set). */
  snapshot: (a: { file: string; modelHome?: string; now: number }) => buildSnapshot(a.file, a.modelHome, a.now),
};
export type JobName = keyof typeof JOBS;
