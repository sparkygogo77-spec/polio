/**
 * 🧩 CPANELLEFT (J, 8 Dec: "I need to be able to prompt fix each update because some are flat out wrong"): which chat
 * made a What's new line, and the press that tells it what is wrong. Pure (no browser) so `tests/cpanelleft-fix.mjs` runs it.
 *
 * A line's entry file is named `<yyyymmdd>-<hhmm>-<lane>.json` (`gather.ts`), so its lane's code word is the last part.
 * The press goes to that lane's chat by its id when the feed knows it; otherwise it names the code word, and the
 * organiser hands it to the coordinator seat (a chat that finished has no seat of its own).
 */
export type FixChat = { id: string; code?: string; name?: string; emoji?: string };

/** The lane code word of an entry file id ("20261206-1900-map2" → "MAP2"), or "" for an old entry with no file. */
export function laneOfEntry(id: string | undefined): string {
  const m = /^\d{8}-\d{4}-(.+)$/.exec(String(id ?? "").trim());
  return m ? m[1]!.replace(/\.json$/i, "").toUpperCase() : "";
}

/** The chat with that code word, newest coordinator first (a lane code can come back in a later round). */
export function chatOfLane(coordinators: readonly { chats?: readonly FixChat[] }[] | undefined, code: string): FixChat | null {
  if (!code) return null;
  const want = code.toUpperCase();
  for (const c of [...(coordinators ?? [])].reverse()) for (const ch of [...(c.chats ?? [])].reverse()) if ((ch.code ?? "").toUpperCase() === want) return ch;
  return null;
}

/** The press: a "say" to the chat that made the line, carrying the line itself and J's words. */
export function fixPress(line: string, words: string, code: string, chat: FixChat | null): { kind: "say"; target: string; text: string } {
  const who = chat ? `${chat.emoji ? `${chat.emoji} ` : ""}${chat.code ?? code}` : code;
  const text = `Fix for your What's new line${who ? ` (${who})` : ""}: "${line.trim()}"\nJ says: ${words.trim()}`;
  return { kind: "say", target: chat?.id || code || "green", text };
}
