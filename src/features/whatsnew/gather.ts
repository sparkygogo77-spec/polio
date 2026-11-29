/**
 * 📰 WHATSNEW (29 Nov 2026): one file per "what's new" entry, so two branches
 * never write the same line. Every stuck merge that week clashed on
 * `src/data/whats-new.json` because two branches took the same number.
 *
 * A new entry is its own file, `src/data/whats-new/<yyyymmdd-hhmm>-<code>.json`
 * (`at`, `added`, `removed`, optional `commit`; no number). Its `id` is the file
 * name; its shown number is the top legacy number + 1 + its place in file-name
 * order. The old numbered entries in `whats-new.json` stay as they are.
 *
 * Import-free on purpose: `merges.ts` and the tests (`tests/lib/whats-new.mjs`,
 * run by Node 24 directly) share this one function.
 */
export interface EntryLike { merge: number; id?: string; at: string; commit: string; added: unknown[]; removed: unknown[] }

/** `"./20261129-0430-whatsnew.json"` or a full path → `"20261129-0430-whatsnew"`. */
export function fileId(key: string): string {
  return key.replace(/^.*[\\/]/, "").replace(/\.json$/i, "");
}

/**
 * The legacy numbered entries plus the file entries, oldest first. Files are
 * ordered by name (the date leads it) and numbered after the legacy top; a file
 * that still carries `merge` keeps its id but is numbered like the others.
 */
export function gather<T extends EntryLike>(legacy: readonly T[], files: readonly { id: string; entry: Omit<T, "merge" | "id"> & { merge?: number } }[]): T[] {
  const old = [...legacy].sort((a, b) => a.merge - b.merge);
  const top = old.length ? old[old.length - 1]!.merge : 0;
  const seen = new Set<string>();
  const fresh = [...files]
    .filter((f) => (seen.has(f.id) ? false : (seen.add(f.id), true)))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((f, i) => Object.assign({ commit: "lane", added: [], removed: [] }, f.entry, { merge: top + 1 + i, id: f.id }) as unknown as T);
  return [...old, ...fresh];
}

/**
 * Which entries a browser has not seen: a numbered (legacy) entry above the
 * seen number, a file entry whose id is not in the seen set. With nothing seen
 * at all, every entry.
 */
export function unseenOf<T extends EntryLike>(list: readonly T[], seenNumber: number | null, seenIds: ReadonlySet<string>): T[] {
  return list.filter((m) => (m.id ? !seenIds.has(m.id) : seenNumber == null || m.merge > seenNumber));
}

/**
 * What "seen" becomes after a run: the top LEGACY number only (a file entry's
 * shown number must never be written, or an old branch still adding a numbered
 * entry below it would be hidden), plus the run's file ids.
 */
export function seenAfter<T extends EntryLike>(run: readonly T[], seenNumber: number | null, seenIds: ReadonlySet<string>): { number: number | null; ids: string[] } {
  const legacyTop = run.filter((m) => !m.id).reduce<number | null>((n, m) => (n == null || m.merge > n ? m.merge : n), null);
  const number = legacyTop == null ? seenNumber : seenNumber == null ? legacyTop : Math.max(seenNumber, legacyTop);
  const ids = [...new Set([...seenIds, ...run.filter((m) => m.id).map((m) => m.id!)])].slice(-500);
  return { number, ids };
}
