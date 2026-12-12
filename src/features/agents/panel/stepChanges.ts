/**
 * 📝 NOTELINE (J, 11 Dec 2026: "i need thumbnail previews in necessary status lines like editing a doc, text code even
 * should give a +7 green and -1 red fonted icon that on hover expands the code edited, i want to see all the pictures it
 * shows me in the claude harness when its thinking"): which change and which pictures belong to which status line.
 *
 * The changes are the Helper's live list (GET /lanes/live, `livework/live.ts`): file, lines in and out, the first new
 * lines. The pictures are GET /lanes/looks (an older Helper has none, and no line shows one).
 *
 * Import-free, so node runs it in tests/noteline.mjs.
 */
export interface StepChange { at: string; chat: string; kind: string; file: string; add: string; lines: number; gone: number; /** The lane's checkout it is in ("" is the Polio folder itself). */ folder?: string }
export interface Look { id: string; at: number; what: string }

const base = (p: string) => p.replace(/\\/g, "/").split("/").pop() ?? "";
/** The step line and the change are written by two hooks of one tool call: seconds apart at most. */
export const SAME_STEP_MS = 10_000;

/** The change a "Changing" line is about: this chat's, the same file by name, the nearest in time. */
export function changeOf(events: readonly StepChange[], chat: string, line: { at: number; words: string; hover?: string }): StepChange | null {
  let best: StepChange | null = null, gap = SAME_STEP_MS + 1;
  for (const e of events) {
    if (e.chat !== chat || e.kind === "run" || !e.file) continue;
    const name = base(e.file), d = Math.abs(Date.parse(e.at) - line.at);
    if (d < gap && (line.words.includes(name) || (line.hover ?? "").includes(name))) { best = e; gap = d; }
  }
  return best;
}

/** A document (drawn as a small page) rather than code. */
export const isDoc = (file: string) => /\.(md|txt|html?|docx?)$/i.test(file);

/** Each picture on the last line written before the chat looked at it; one older than every line goes on none. */
export function looksByLine(looks: readonly Look[], lines: readonly { key: string; at: number }[]): Map<string, Look[]> {
  const out = new Map<string, Look[]>();
  for (const l of looks) {
    let key = "";
    for (const x of lines) if (x.at <= l.at) key = x.key;
    if (key) out.set(key, [...(out.get(key) ?? []), l]);
  }
  return out;
}

/** The Helper's answer, checked field by field; anything else is no pictures. */
export function readLooks(raw: unknown): Record<string, Look[]> {
  const chats = (raw as { ok?: unknown; chats?: unknown } | null)?.chats;
  if (!chats || typeof chats !== "object") return {};
  return Object.fromEntries(Object.entries(chats as Record<string, unknown>).map(([id, v]) => [id, (Array.isArray(v) ? v : []).flatMap((x: Partial<Look> | null) =>
    x && typeof x.id === "string" && typeof x.at === "number" ? [{ id: x.id, at: x.at, what: typeof x.what === "string" ? x.what : "" }] : [])]));
}
