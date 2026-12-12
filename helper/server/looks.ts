/**
 * 📝 NOTELINE (J, 11 Dec 2026: "i want to see all the pictures it shows me in the claude harness when its thinking"):
 * the pictures each working chat looked at, for the C-Panel's status lines.
 *
 *   GET /lanes/looks               { ok, chats: { <row id>: [{ id, at, what }] } }   the last few of the last hour
 *   GET /lanes/looks/pic?chat=&id= { ok, mime, data }                                one of them, base64
 *
 * Read from the end of each chat's own transcript. Pictures only: never a path, a prompt, a command or any words of the
 * transcript; `what` is the picture's file name.
 * 🧰 HELPERHOME: only pictures a chat opened from a file. A screenshot of a browser or the desktop has no file, and may
 * show J's keys or private pages, so it is left out.
 */
import { closeSync, existsSync, openSync, readdirSync, readFileSync, readSync, statSync } from "node:fs";
import { basename, join } from "node:path";

export interface Look { id: string; at: number; what: string }
type Held = Look & { mime: string; data: string };
export type LookDirs = { pleo: string; projects: string };

export const LOOKS_MAX = 6;
export const LOOKS_KEEP_MS = 60 * 60_000;
/** Only this much of a transcript's end is read. */
const TAIL_BYTES = 12 * 1024 * 1024;
const DATA_MAX = 4_000_000;
const cache = new Map<string, { mtime: number; held: Held[] }>();

const names = (d: string): string[] => { try { return readdirSync(d); } catch { return []; } };
const tail = (file: string, size: number): string => {
  const from = Math.max(0, size - TAIL_BYTES), buf = Buffer.alloc(size - from);
  let fd: number | null = null;
  try { fd = openSync(file, "r"); readSync(fd, buf, 0, buf.length, from); } catch { return ""; } finally { if (fd !== null) closeSync(fd); }
  const text = buf.toString("utf8");
  return from ? text.slice(text.indexOf("\n") + 1) : text;
};

/** The pictures in a piece of a transcript, oldest first: each tool answer's pictures, named by the file it asked for. */
export function looksIn(text: string): Held[] {
  const asked = new Map<string, string>(), out: Held[] = [];
  for (const line of text.split("\n")) {
    if (!line.includes('"tool_use"') && !line.includes('"image"')) continue;
    let row: { timestamp?: unknown; message?: { content?: unknown } };
    try { row = JSON.parse(line) as typeof row; } catch { continue; }
    for (const x of Array.isArray(row.message?.content) ? (row.message!.content as Record<string, unknown>[]) : []) {
      if (x?.type === "tool_use" && typeof x.id === "string") {
        const p = (x.input as Record<string, unknown> | undefined)?.file_path;
        if (typeof p === "string") asked.set(x.id, basename(p.replace(/\\/g, "/")).slice(0, 120));
      }
      if (x?.type !== "tool_result" || !Array.isArray(x.content)) continue;
      (x.content as Record<string, unknown>[]).forEach((y, k) => {
        const s = y?.type === "image" ? (y.source as { media_type?: unknown; data?: unknown } | undefined) : undefined;
        const at = Date.parse(String(row.timestamp)), what = asked.get(String(x.tool_use_id));
        if (!what) return;
        if (!s || typeof s.data !== "string" || s.data.length > DATA_MAX || !/^image\/(png|jpeg|webp|gif)$/.test(String(s.media_type)) || !Number.isFinite(at)) return;
        out.push({ id: `${String(x.tool_use_id).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 60)}-${k}`, at, what, mime: String(s.media_type), data: s.data });
      });
    }
  }
  return out;
}

function heldBy(dirs: LookDirs, now: number): Map<string, Held[]> {
  const out = new Map<string, Held[]>(), folder = join(dirs.pleo, "agents", "hooks", "sessions"), projects = names(dirs.projects);
  for (const n of names(folder).filter((x) => x.endsWith(".json"))) {
    let s: { hostId?: unknown; session_id?: unknown; lastSeen?: unknown };
    try { s = JSON.parse(readFileSync(join(folder, n), "utf8")) as typeof s; } catch { continue; }
    const row = String(s.hostId ?? ""), session = String(s.session_id ?? n.slice(0, -5));
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(row) || !/^[A-Za-z0-9_-]{1,80}$/.test(session) || !(now - Date.parse(String(s.lastSeen)) < LOOKS_KEEP_MS)) continue;
    const file = projects.map((d) => join(dirs.projects, d, `${session}.jsonl`)).find((f) => existsSync(f));
    if (!file) continue;
    const st = statSync(file), hit = cache.get(file);
    const held = hit && hit.mtime === st.mtimeMs ? hit.held : looksIn(tail(file, st.size)).slice(-LOOKS_MAX);
    cache.set(file, { mtime: st.mtimeMs, held });
    out.set(row, held.filter((l) => now - l.at < LOOKS_KEEP_MS));
  }
  return out;
}

export function readLooks(dirs: LookDirs, now = Date.now()) {
  return { ok: true as const, chats: Object.fromEntries([...heldBy(dirs, now)].filter(([, v]) => v.length).map(([k, v]) => [k, v.map(({ id, at, what }) => ({ id, at, what }))])) };
}
export type LookRead = { ok: true; mime: string; data: string } | { ok: false; error: string };
export function readLook(dirs: LookDirs, chat: string, id: string, now = Date.now()): LookRead {
  const l = heldBy(dirs, now).get(chat)?.find((x) => x.id === id);
  return l ? { ok: true as const, mime: l.mime, data: l.data } : { ok: false as const, error: "no such picture" };
}
