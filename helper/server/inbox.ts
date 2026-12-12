/**
 * 📨 INBOX (J, 21 and 22 Nov 2026): what the coordinator panel's shelf reads off this PC beside the questions.
 *
 *   · the Since list: `handovers/SINCE-LAST-MESSAGE.md`, its "Not yet told" and "Told" lines as written;
 *   · the Guides: `handovers/GUIDES.md`, newest first as listed, each with its file read whole when that file is
 *     a note under `handovers/` (never a climb out, a hidden file or anything but .md);
 *   · the Mark up pictures: the image files under `handovers/open/markup/`, newest first, as paths the picture
 *     door (`lanesFileAt`) serves.
 *
 * Read fresh with the lanes feed and handed over beside it (`readLanes`), the way a chat's `messages` are: it
 * stays in J's browser and is never published. Anything shaped like a key is blanked by `readLanes`.
 */
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join, resolve, sep } from "node:path";

export interface SinceLine { text: string }
export interface Guide { title: string; date: string; file: string; what: string; todo: string; body: string }
export interface InboxPicture { path: string; at: number }
export interface InboxRead { since: { untold: SinceLine[]; told: SinceLine[] }; guides: Guide[]; pictures: InboxPicture[] }

/** A guide's words are handed over whole up to this; all the guides together up to GUIDES_MAX. */
export const GUIDE_MAX = 60_000;
export const GUIDES_MAX = 240_000;
export const PICTURES_MAX = 24;

const read = (file: string): string => { try { return readFileSync(file, "utf8"); } catch { return ""; } };

/** The bullets under each `##` head, a bullet's own wrapped lines joined to it. */
export function bulletsByHead(text: string): { head: string; lines: string[] }[] {
  const out: { head: string; lines: string[] }[] = [];
  let at: { head: string; lines: string[] } | null = null;
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const head = /^##+\s+(.*)$/.exec(raw);
    if (head) { at = { head: head[1]!.trim(), lines: [] }; out.push(at); continue; }
    if (!at) continue;
    const bullet = /^\s*[-*]\s+(.*)$/.exec(raw);
    if (bullet) at.lines.push(bullet[1]!.trim());
    else if (raw.trim() && /^\s+\S/.test(raw) && at.lines.length) at.lines[at.lines.length - 1] += ` ${raw.trim()}`;
  }
  return out;
}

/** The Since list: what is not yet told, and what was told (newest first, as the file keeps it). */
export function readSince(text: string): InboxRead["since"] {
  const heads = bulletsByHead(text);
  const under = (re: RegExp) => (heads.find((h) => re.test(h.head))?.lines ?? []).filter(Boolean).map((t) => ({ text: t }));
  return { untold: under(/^not yet told/i), told: under(/^told/i) };
}

/** A guide's file, when it is a note under `handovers/` and nothing else; "" otherwise. */
export function guideFileAt(handovers: string, file: string): string {
  const rel = file.replace(/^handovers[/]/, "");
  if (!rel || rel.includes("\0") || rel.includes("\\") || rel.includes(":") || rel.startsWith("/") || !/\.md$/i.test(rel)) return "";
  if (rel.split("/").some((s) => !s || s === "." || s === ".." || s.startsWith("."))) return "";
  try {
    const root = realpathSync(resolve(handovers));
    const path = resolve(root, rel);
    if (!path.startsWith(root + sep) || !existsSync(path)) return "";
    const real = realpathSync(path);
    return real.startsWith(root + sep) && statSync(real).isFile() ? real : "";
  } catch { return ""; }
}

/**
 * One line of GUIDES.md: `- 22 Nov 2026 · **Name** · \`file\` · what it is for · J: what J must do`. The date and
 * everything after the name may be missing; a line with no name in bold is not a guide.
 */
export function guideLine(line: string): Omit<Guide, "body"> | null {
  const title = /\*\*(.+?)\*\*/.exec(line)?.[1]?.trim() ?? "";
  if (!title) return null;
  const parts = line.split(" · ").map((p) => p.trim());
  const date = /^\d{1,2} [A-Za-z]{3,9}( \d{4})?$/.test(parts[0] ?? "") ? parts[0]! : "";
  const file = /`([^`]+)`/.exec(line)?.[1]?.trim() ?? "";
  const rest = parts.filter((p) => p !== date && !p.includes("**") && !/^`[^`]+`/.test(p)).map((p) => p.replace(/\.$/, ""));
  const todo = rest.find((p) => /^J:/.test(p)) ?? "";
  return { title, date, file, what: rest.filter((p) => p !== todo).join(" · "), todo: todo.replace(/^J:\s*/, "") };
}

/** The guides as listed (the file keeps them newest first), each with its words when its file may be read. */
export function readGuides(handovers: string, text: string): Guide[] {
  const out: Guide[] = [];
  let room = GUIDES_MAX;
  for (const l of text.replace(/\r\n?/g, "\n").split("\n")) {
    const b = /^\s*[-*]\s+(.*)$/.exec(l);
    const g = b ? guideLine(b[1]!) : null;
    if (!g) continue;
    const at = g.file ? guideFileAt(handovers, g.file) : "";
    let body = at ? read(at).slice(0, Math.min(GUIDE_MAX, room)) : "";
    if (at && read(at).length > body.length) body += "\n\n(The rest is in the file on your PC.)";
    room = Math.max(0, room - body.length);
    out.push({ ...g, body });
  }
  return out;
}

const IMAGE = /\.(png|jpe?g|gif|webp)$/i;
/* 🫀 HELPERSTEADY: 1400 pictures were asked their date at every read (seconds on a busy PC). A folder is listed again only when
   it changed, and a picture's date is asked once. */
const folders = new Map<string, { m: number; list: { n: string; dir: boolean }[] }>(), dates = new Map<string, number>();
function listOf(dir: string): { n: string; dir: boolean }[] {
  const m = statSync(dir).mtimeMs, was = folders.get(dir);
  if (was?.m === m) return was.list;
  const list = readdirSync(dir, { withFileTypes: true }).map((e) => ({ n: e.name, dir: e.isDirectory() }));
  /* Changed within the last moments: something may still be landing in the same tick, so it is not kept yet. */
  if (Date.now() - m > 2000) folders.set(dir, { m, list });
  return list;
}
/** The Mark up pictures, newest first: paths from `handovers/`, as the picture door serves them. */
export function readMarkupPictures(handovers: string, max = PICTURES_MAX): InboxPicture[] {
  const out: InboxPicture[] = [];
  const walk = (dir: string, rel: string, depth: number) => {
    let names: { n: string; dir: boolean }[] = [];
    try { names = listOf(dir); } catch { return; }
    for (const { n, dir: isDir } of names) {
      if (n.startsWith(".")) continue;
      const full = join(dir, n), at = `${rel}/${n}`;
      if (isDir) { if (depth < 4) walk(full, at, depth + 1); continue; }
      if (!IMAGE.test(n)) continue;
      let t = dates.get(full);
      if (t === undefined) { try { t = Math.round(statSync(full).mtimeMs); } catch { continue; } dates.set(full, t); }
      out.push({ path: at, at: t });
    }
  };
  walk(join(handovers, "open", "markup"), "open/markup", 0);
  return out.sort((a, b) => b.at - a.at || a.path.localeCompare(b.path)).slice(0, max);
}

/** Everything the shelf reads, from the folder `lanes.json` is in. A file that is not there is an empty list. */
export function readInbox(handovers: string): InboxRead {
  return {
    since: readSince(read(join(handovers, "SINCE-LAST-MESSAGE.md"))),
    guides: readGuides(handovers, read(join(handovers, "GUIDES.md"))),
    pictures: readMarkupPictures(handovers),
  };
}
