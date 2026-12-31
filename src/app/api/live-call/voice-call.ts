import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/** Who the file says spoke. "unclear" when it does not say: never guessed from the words. */
export type CallSpeaker = "J" | "Voice" | "unclear";

export interface CallLine {
  id: string;
  at: string;
  speaker: CallSpeaker;
  text: string;
  /** The file says only part of this reply was spoken aloud before it was cut off. */
  cutOff?: boolean;
}

/**
 * live: no end time, and the file changed a moment ago.
 * ended: the file gives an end time.
 * unclear: no end time, but nothing has been written lately (a crash, or a quiet call).
 * none: no saved call. unreadable: the newest file could not be read.
 */
export type CallState = "live" | "ended" | "unclear" | "none" | "unreadable";

export interface VoiceCall {
  state: CallState;
  startedAt: string;
  endedAt: string;
  lines: CallLine[];
}

const LIVE_WINDOW_MS = 2 * 60_000;
const SPEAKERS: Record<string, CallSpeaker> = { ROLE_USER: "J", ROLE_VOICE: "Voice" };
const empty = (state: CallState): VoiceCall => ({ state, startedAt: "", endedAt: "", lines: [] });
const time = (v: unknown) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v : "");

/** The newest call in one file's contents, or null when it holds none. Throws on broken JSON. */
export function parseCall(json: string, changedMs: number, nowMs: number): VoiceCall | null {
  const raw = JSON.parse(json.replace(/^\uFEFF/, "")) as { chats?: unknown } | null;
  const chats = (Array.isArray(raw?.chats) ? raw.chats : [])
    .filter((c) => c && typeof c === "object") as Record<string, unknown>[];
  if (!chats.length) return null;
  const start = (c: Record<string, unknown>) => Date.parse(time(c.startedAt)) || 0;
  const chat = chats.reduce((a, b) => (start(b) >= start(a) ? b : a));
  const endedAt = time(chat.stoppedAt);
  const lines: CallLine[] = [];
  (Array.isArray(chat.lines) ? chat.lines : []).forEach((l, i) => {
    // A line with no words (a handoff marker) is not something anybody said.
    if (!l || typeof l.text !== "string" || !l.text.trim()) return;
    lines.push({
      id: `call-${i}`,
      at: time(l.time),
      speaker: (typeof l.role === "string" && Object.hasOwn(SPEAKERS, l.role) && SPEAKERS[l.role]) || "unclear",
      text: l.text,
      ...(typeof l.spokenChars === "number" && l.spokenChars < l.text.length ? { cutOff: true } : {}),
    });
  });
  return {
    state: endedAt ? "ended" : nowMs - changedMs <= LIVE_WINDOW_MS ? "live" : "unclear",
    startedAt: time(chat.startedAt),
    endedAt,
    lines,
  };
}

/** Read only: the most recently changed call file. Nothing in this folder is ever written. */
export function readNewestCall(
  dir = process.env.VOICE_CHATS_DIR || path.join(os.homedir(), ".gemini", "antigravity", "voice_chats"),
  nowMs = Date.now(),
): VoiceCall {
  let names: string[];
  try {
    names = fs.readdirSync(dir).filter((n) => n.endsWith(".json"));
  } catch (e) {
    return empty((e as NodeJS.ErrnoException).code === "ENOENT" ? "none" : "unreadable");
  }
  try {
    const files = names
      .map((n) => path.join(dir, n))
      .map((file) => ({ file, changed: fs.statSync(file).mtimeMs }))
      .sort((a, b) => b.changed - a.changed);
    for (const { file, changed } of files) {
      const call = parseCall(fs.readFileSync(file, "utf8"), changed, nowMs);
      if (call) return call;
    }
    return empty("none");
  } catch {
    // Say so rather than quietly showing an older call as the newest.
    return empty("unreadable");
  }
}
