/**
 * 🔤 CHATTEXT Part 2 (J, 27 Nov 2026: "can i put these buttons in the builder terminal that gives me all the options
 * of answers?"): the question a chat ended its turn on, with its answer buttons, read from its own transcript.
 *
 * A chat ends a turn with the app's wrap-up call (`mcp__ccd_turn__wrap_up`): `recap`, and when it waits on J an `ask`
 * and `actions` (each a button: `label`, or an app `action`). The newest wrap-up decides: with an `ask` it is open
 * until a later message reaches the chat (J's answer, or anything that starts its next turn); a wrap-up with no `ask`
 * closes it. Only the transcript's tail is read, and again only when the file changed.
 *
 * What leaves this PC: the chat's own words for J (the question, the recap, the button labels), a path or address in
 * them cut. Never a line of the transcript itself.
 */
import { closeSync, openSync, readSync, statSync } from "node:fs";

export interface TurnAsk { ask: string; recap: string; options: string[]; at: number }

/** How much of a transcript's end is read: a turn's wrap-up and what follows it fit easily. */
export const ASK_TAIL = 3 << 20;
const WRAP = /wrap_up$/;
const cache = new Map<string, { size: number; mtime: number; ask: TurnAsk | null }>();

const words = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[A-Za-z]:\\[^\s"']+|(?:\/[\w.-]+){2,}/g, "…").replace(/\s+/g, " ").trim().slice(0, max) : "");

/** The open question in these transcript lines (oldest first), or null. Exported for the tests. */
export function askInLines(lines: readonly string[], mtime = 0): TurnAsk | null {
  let open: TurnAsk | null = null;
  let lastAt = 0;
  for (const line of lines) {
    if (!line) continue;
    /* Cheap checks first: only lines that can matter are parsed. */
    const wrap = line.includes("wrap_up");
    const user = line.includes('"type":"user"');
    if (!wrap && !user && !line.includes('"timestamp"')) continue;
    let row: { type?: unknown; timestamp?: unknown; isMeta?: unknown; message?: { role?: unknown; content?: unknown } };
    try { row = JSON.parse(line) as typeof row; } catch { continue; }
    const t = typeof row.timestamp === "string" ? Date.parse(row.timestamp) : NaN;
    if (Number.isFinite(t)) { lastAt = t; if (open && !open.at) open.at = t; }
    const content = Array.isArray(row.message?.content) ? (row.message!.content as Record<string, unknown>[]) : null;
    if (wrap && content && row.type === "assistant") {
      const call = content.find((b) => b && b.type === "tool_use" && typeof b.name === "string" && WRAP.test(b.name));
      const input = (call?.input ?? null) as { ask?: unknown; recap?: unknown; actions?: unknown } | null;
      if (input) {
        const ask = words(input.ask, 300);
        const options = Array.isArray(input.actions)
          ? (input.actions as Record<string, unknown>[]).map((a) => words(a?.label, 60) || words(a?.action, 30).replace(/_/g, " ")).filter(Boolean).slice(0, 4)
          : [];
        open = ask ? { ask, recap: words(input.recap, 400), options, at: Number.isFinite(t) ? t : 0 } : null;
        continue;
      }
    }
    /* A message that reaches the chat after it (J's answer, a press, another session's note) closes the question. */
    if (open && row.type === "user" && row.isMeta !== true) {
      const c = row.message?.content;
      const said = typeof c === "string" ? !!c.trim() : Array.isArray(c) && (c as Record<string, unknown>[]).some((b) => b && (b.type === "text" || b.type === "image"));
      if (said) open = null;
    }
  }
  if (open && !open.at) open.at = lastAt || Math.round(mtime);
  return open;
}

/** The open question of the chat whose transcript this is, read from the file's tail; null when there is none. */
export function turnAskOf(file: string): TurnAsk | null {
  let st;
  try { st = statSync(file); } catch { return null; }
  const was = cache.get(file);
  if (was && was.size === st.size && was.mtime === st.mtimeMs) return was.ask;
  const want = Math.min(st.size, ASK_TAIL);
  const buf = Buffer.alloc(want);
  let fd: number | null = null;
  try { fd = openSync(file, "r"); readSync(fd, buf, 0, want, st.size - want); } catch { return was?.ask ?? null; } finally { if (fd !== null) closeSync(fd); }
  const lines = buf.toString("utf8").split("\n");
  if (want < st.size) lines.shift(); /* the first line was cut */
  const ask = askInLines(lines, st.mtimeMs);
  cache.set(file, { size: st.size, mtime: st.mtimeMs, ask });
  return ask;
}
