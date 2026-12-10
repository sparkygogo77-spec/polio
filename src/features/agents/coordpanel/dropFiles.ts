"use client";
/**
 * 📝 NOTES (J, 10 Dec 2026: "give me the opportunity to drag and drop text folders into this box as well"): text files
 * and whole folders dropped on the terminal line go in as one chip, `[files N]`, drawn as 📁 and the name. What they
 * hold is kept with the chip (`mention/refs`) and spelled out on Send, each file under its own path, so the chat reading
 * it has the words. Pictures still go in as pictures; binary files are named but not read.
 */
import { textFileOf, joinDropped, DROP_LIMITS, type Dropped } from "./dropText";

type Entry = { isFile: boolean; isDirectory: boolean; name: string; fullPath: string; file?: (ok: (f: File) => void, bad: (e: unknown) => void) => void; createReader?: () => { readEntries: (ok: (list: Entry[]) => void, bad: (e: unknown) => void) => void } };

const fileOf = (e: Entry) => new Promise<File | null>((ok) => { if (!e.file) { ok(null); return; } e.file(ok, () => ok(null)); });
async function entriesIn(dir: Entry): Promise<Entry[]> {
  const reader = dir.createReader?.();
  if (!reader) return [];
  const out: Entry[] = [];
  for (;;) {
    const batch = await new Promise<Entry[]>((ok) => reader.readEntries(ok, () => ok([])));
    if (!batch.length) return out;
    out.push(...batch);
  }
}

/** Whether a drop carries something this box reads as text (a folder, or a file that is not a picture). */
export function dropHasText(dt: DataTransfer): boolean {
  if (![...dt.types].includes("Files")) return false;
  return [...dt.items].some((it) => it.kind === "file" && !(it.type || "").startsWith("image/"));
}

/**
 * Everything dropped, read: folders walked (to `DROP_LIMITS.files` files), text files read (each to
 * `DROP_LIMITS.perFile` characters, all to `DROP_LIMITS.total`). The entries are taken at once, as a drop's list goes
 * empty after the event.
 */
export async function readDrop(dt: DataTransfer): Promise<{ name: string; words: string; count: number } | null> {
  const roots: Entry[] = [];
  const loose: File[] = [];
  for (const it of [...dt.items]) {
    if (it.kind !== "file") continue;
    const entry = (it as DataTransferItem & { webkitGetAsEntry?: () => Entry | null }).webkitGetAsEntry?.() ?? null;
    if (entry) roots.push(entry);
    else { const f = it.getAsFile(); if (f) loose.push(f); }
  }
  const got: Dropped[] = [];
  const walk = async (e: Entry) => {
    if (got.length >= DROP_LIMITS.files) return;
    if (e.isDirectory) { for (const c of await entriesIn(e)) await walk(c); return; }
    const f = await fileOf(e);
    if (f) got.push(await textFileOf(e.fullPath.replace(/^\//, "") || f.name, f));
  };
  for (const r of roots) await walk(r);
  for (const f of loose) if (got.length < DROP_LIMITS.files) got.push(await textFileOf(f.name, f));
  const read = got.filter((g) => !g.image);
  if (!read.length) return null;
  const name = roots.length === 1 ? roots[0]!.name : loose.length === 1 && !roots.length ? loose[0]!.name : `${read.length} files`;
  return { name, words: joinDropped(name, read), count: read.length };
}
