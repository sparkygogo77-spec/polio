"use client";
/**
 * 🎯 CPFILES part 4: THE PIECES J HAS BROUGHT IN WITH THE CROSSHAIR, ACROSS EVERY BUILD (J's mark 1, 27 Nov 21:47:
 * "a dropdown grouped by its project then by most recent in the project first so long as its been open and not closed
 * by me which I need a singular interface close button").
 *
 * Focus keeps each build's wheel on its own (`builder.focus:<build>`); this keeps one short list beside it: which piece,
 * in which build, its name, and when J last had it in frame. A piece leaves it only when J closes it (the C-Panel's ×),
 * or when it leaves its build's wheel. Kept in this browser (localStorage `cpanel.opened`).
 */
import { create } from "zustand";

export interface Opened { build: string; piece: string; name: string; at: number }
const KEY = "cpanel.opened";
const MAX = 60;

const read = (): Opened[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((o): o is Opened => !!o && typeof o.build === "string" && typeof o.piece === "string") : [];
  } catch { return []; }
};
const write = (l: Opened[]) => { try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, MAX))); } catch { /* not kept */ } };

export const useOpened = create<{ list: Opened[] }>()(() => ({ list: typeof window === "undefined" ? [] : read() }));
const put = (list: Opened[]) => { useOpened.setState({ list }); write(list); };

/* For the check (tests/cpanel-files.mjs): read the list, or set it as if J had brought these in. */
if (typeof window !== "undefined") (window as unknown as { __cpanelOpened?: unknown }).__cpanelOpened = { list: () => useOpened.getState().list, set: (l: Opened[]) => put(l) };

/** The active build's wheel as it stands: add what is new, name it, stamp the one in frame, drop what left the wheel. */
export function syncBuild(build: string, ring: readonly string[], inFrame: string | null, names: (id: string) => string | null, now = Date.now()) {
  const old = useOpened.getState().list;
  const keep = old.filter((o) => o.build !== build || ring.includes(o.piece));
  let changed = keep.length !== old.length;
  const next = keep.map((o) => {
    if (o.build !== build) return o;
    const name = names(o.piece) ?? o.name;
    const at = o.piece === inFrame ? now : o.at;
    if (name !== o.name || (o.piece === inFrame && now - o.at > 2000)) { changed = true; return { ...o, name, at }; }
    return o;
  });
  for (const p of ring) if (!next.some((o) => o.build === build && o.piece === p)) { next.push({ build, piece: p, name: names(p) ?? "Piece", at: p === inFrame ? now : now - 1 }); changed = true; }
  if (changed) put(next);
}

/** J's close: the piece leaves the list (and its wheel, which the caller does). */
export function forget(build: string, piece: string) { put(useOpened.getState().list.filter((o) => !(o.build === build && o.piece === piece))); }

/** Grouped by project, the project with the newest piece first; in each, newest first. */
export function grouped<T extends Opened>(list: readonly T[], projectOf: (build: string) => string): { project: string; items: T[] }[] {
  const by = new Map<string, T[]>();
  for (const o of list) { const p = projectOf(o.build); (by.get(p) ?? by.set(p, []).get(p)!).push(o); }
  return [...by.entries()].map(([project, items]) => ({ project, items: items.sort((a, b) => b.at - a.at) })).sort((a, b) => (b.items[0]?.at ?? 0) - (a.items[0]?.at ?? 0));
}
