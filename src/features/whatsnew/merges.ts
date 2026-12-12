/**
 * What changed since J last looked: the merge list (`src/data/whats-new.json`)
 * and which merge this browser has seen.
 *
 * J (18 Nov 2026): merges go live several times an hour and he can't tell what
 * changed. On a reload the Builder shows each newer merge's added parts with a
 * glow and its removed things as fading ghosts; one press clears them all and
 * marks them seen, so a merge is never shown twice. `MergeNews.tsx` draws it.
 *
 * Pure apart from the two storage calls (each in a try): `tests/merge-news.mjs`
 * reads the same JSON.
 */
import data from "@/data/whats-new.json";
import { saveSmall } from "@/core/keepSmall";
import { gather, seenAfter, unseenOf } from "./gather";

/**
 * Hover and press (J, 23 Nov): `explain` is one or two plain sentences of what
 * it does for J, shown in a small tip beside the outlined part while its line
 * is hovered (falls back to `words`). `path` is the selectors to press in
 * order to bring the part on screen (open the Agents panel, then a tab, ...),
 * run only when its line is pressed, never on hover. `in` names where it lives
 * in a few words ("Agents → Orbit"), said on hover when it is not on screen.
 */
export interface Show {
  explain?: string; path?: string[]; in?: string;
  /**
   * ✨ NEWSGO (J, 28 Nov): what to open before the part is outlined, in order: names from `open.ts` STEPS ("agents",
   * "terminal", "settings", "round", "columns") or selectors to press. `[]` says it is on the Builder as it opens.
   * Every line from merge 210 on carries it (or `demo`, or for a removed thing `near` or `gone`): `tests/merge-news.mjs`.
   */
  open?: string[];
  /** A made-up example (`demos.tsx`) shown, labelled "Demo", when the steps find no real one on this PC. */
  demo?: string;
}
export interface Added extends Show { words: string; where?: string }
export interface Removed extends Show { words: string; where?: string; near?: string; /** Nothing is left where it was: its line says so plainly. */ gone?: boolean; side?: "right" | "left" | "below" | "above" | "top"; w?: number; h?: number }
/** `id` is set for a file entry (its file name); `merge` is then its shown number, not stored. */
export interface MergeEntry { merge: number; id?: string; commit: string; at: string; added: Added[]; removed: Removed[] }

/**
 * 📰 WHATSNEW (29 Nov): new entries are one file each in `src/data/whats-new/`
 * (`gather.ts` says how they are numbered). Turbopack and webpack both build
 * `require.context`; the folder always holds at least one entry.
 */
type Ctx = { keys(): string[]; (k: string): unknown };
function fileEntries(): { id: string; entry: Omit<MergeEntry, "merge" | "id"> }[] {
  const ctx = (require as unknown as { context(dir: string, deep: boolean, re: RegExp): Ctx }).context("../../data/whats-new", false, /.json$/);
  return ctx.keys().map((k) => {
    const raw = ctx(k) as { default?: unknown };
    const entry = (raw && typeof raw === "object" && "default" in raw ? raw.default : raw) as Omit<MergeEntry, "merge" | "id">;
    return { id: k.replace(/^.*[\/]/, "").replace(/.json$/i, ""), entry };
  });
}

export const MERGES: MergeEntry[] = gather(data.merges as MergeEntry[], fileEntries());

/** The highest numbered (legacy) merge this browser has seen. */
export const SEEN_KEY = "polio.whatsnew.merge";
/** The file entries this browser has seen, by id (a JSON list). */
export const SEEN_IDS_KEY = "polio.whatsnew.seenIds";

export function readSeenIds(): Set<string> {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_IDS_KEY) ?? "[]");
    return new Set(Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);
  } catch { return new Set(); }
}

export function readSeen(): number | null {
  try {
    const v = localStorage.getItem(SEEN_KEY);
    if (v == null) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  } catch { return null; }
}

/** Marks a run seen: the top legacy number (never a file entry's shown number) and the file ids. */
export function writeSeen(run: MergeEntry[]) {
  try {
    const next = seenAfter(run, readSeen(), readSeenIds());
    if (next.number != null) saveSmall(SEEN_KEY, String(next.number));
    saveSmall(SEEN_IDS_KEY, JSON.stringify(next.ids));
  } catch { /* kept for this visit only */ }
}

/** The entries this browser has not seen (all of them when nothing is seen yet), oldest first. */
export function unseen(seen: number | null, list: MergeEntry[] = MERGES, seenIds: ReadonlySet<string> = readSeenIds()): MergeEntry[] {
  return unseenOf(list, seen, seenIds);
}

/** The last few, for the "What's new" press. */
export function lastFew(n = 3, list: MergeEntry[] = MERGES): MergeEntry[] {
  return list.slice(-n);
}

/** "Merge 107" or "Merges 104 to 107". */
export function rangeWords(list: MergeEntry[]): string {
  if (!list.length) return "";
  const a = list[0]!.merge, b = list[list.length - 1]!.merge;
  return a === b ? `Merge ${a}` : `Merges ${a} to ${b}`;
}

/** Where a removed thing's faint outline goes, from the box of the part it sat by. */
export function ghostBox(r: Removed, near: { left: number; top: number; width: number; height: number }): { left: number; top: number; width: number; height: number } {
  const gap = 6;
  const w = r.w ?? near.width, h = r.h ?? near.height;
  switch (r.side) {
    case "right": return { left: near.left + near.width + gap, top: near.top + (near.height - h) / 2, width: w, height: h };
    case "left": return { left: near.left - gap - w, top: near.top + (near.height - h) / 2, width: w, height: h };
    case "below": return { left: near.left, top: near.top + near.height + gap, width: w, height: h };
    case "above": return { left: near.left, top: near.top - gap - h, width: w, height: h };
    case "top": return { left: near.left, top: near.top, width: r.w ?? near.width, height: h };
    default: return { left: near.left, top: near.top, width: near.width, height: near.height };
  }
}
