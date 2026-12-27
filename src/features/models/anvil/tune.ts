"use client";
/**
 * 🔨 ANVILFORGE: what J set on each gun and each of its parts, kept in this browser: which are off, and the numbers he
 * moved. One set per model file, shared by the anvil and the gun in his hand.
 */
import { create } from "zustand";
import { baseName } from "./items";
import type { Values } from "./forgeRules";
import type { Step } from "./blocks";

import type { Touch } from "./shape";
type Kept = { off: string[]; on: Record<string, Values>; /** each part's own words and starting numbers, from its option */ words: Record<string, string>; base: Record<string, Values>; /** 🎡 PARTWHEEL: what he did to its shape, and the sets he saved */ steps?: Step[]; saved?: { name: string; state: string }[]; wears?: string };
const KEY = "polio.anvil.tune.v1", NONE: Kept = { off: [], on: {}, words: {}, base: {} };
type All = Record<string, Kept>;
const text = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
/** The stored list; null when there is none, or it does not read as one. */
const list = (t: string | null): All | null => { try { const v = JSON.parse(t ?? "null") as unknown; return v && typeof v === "object" && !Array.isArray(v) ? (v as All) : null; } catch { return null; } };
/** The stored list as this tab last saw it, its text (so it is only read again when another tab changed it), and the guns this tab changed but could not store. */
let seenText = typeof window === "undefined" ? null : text(), seen: All = list(seenText) ?? {};
const unsaved = new Set<string>();

export const useTune = create<{ all: All; /** the part whose settings are open */ menu: { group: string; x: number; y: number; touch?: Touch } | null }>()(() => ({ all: seen, menu: null }));

/* Two tabs share one stored list. A change starts from the list as it stands and touches its own gun only; what another tab
   stored is taken in first. Only a gun this tab could not store is mixed with the other tab's, number by number. */
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
/** Two versions of one thing that was `was`: what `first` changed is `first`'s, the rest is `other`'s. */
const pick = <T,>(was: T, first: T, other: T): T => (same(first, was) ? other : first);
function mix<T>(was: Record<string, T> = {}, first: Record<string, T> = {}, other: Record<string, T> = {}, one: (was: T | undefined, first: T | undefined, other: T | undefined) => T | undefined = pick) {
  const out: Record<string, T> = {};
  for (const k of new Set([...Object.keys(first), ...Object.keys(other)])) { const v = one(was[k], first[k], other[k]); if (v !== undefined) out[k] = v; }
  return out;
}
type State = Pick<Kept, "off" | "on" | "steps">;
const mixState = (was: State, first: State, other: State): State => ({
  off: [...new Set([...first.off, ...other.off])].filter((g) => (first.off.includes(g) === was.off.includes(g) ? other : first).off.includes(g)),
  on: mix(was.on, first.on, other.on, (w, f, o) => (f && o ? mix(w, f, o) : pick(w, f, o))),
  steps: pick(was.steps ?? [], first.steps ?? [], other.steps ?? []),
});
/** A name no saved version has yet. */
const freeName = (saved: { name: string }[]) => { let n = saved.length + 2; while (saved.some((v) => v.name === `Version ${n}`)) n++; return `Version ${n}`; };
/** The other tab's gun with what this tab could not store: its later numbers, and the saved versions of both. */
function mixKept(was: Kept, theirs: Kept, mine: Kept): Kept {
  const saved = [...(theirs.saved ?? [])];
  for (const v of mine.saved ?? []) if (!saved.some((x) => x.name === v.name && x.state === v.state)) saved.push(saved.some((x) => x.name === v.name) ? { ...v, name: freeName(saved) } : v);
  return { ...mine, ...theirs, ...mixState(was, theirs, mine), words: mix(was.words, theirs.words, mine.words), base: mix(was.base, theirs.base, mine.base), ...(saved.length ? { saved } : {}) };
}
const whole = (k?: Kept): Kept => ({ ...NONE, ...k, off: k?.off ?? [], on: k?.on ?? {}, words: k?.words ?? {}, base: k?.base ?? {} });
/** Takes in what another tab stored since; writes nothing. */
function takeIn() {
  const now = text();
  if (now === seenText) return;
  seenText = now;
  const there = list(now), mine = useTune.getState().all;
  if (!there) { for (const k in mine) unsaved.add(k); return; } // cleared or unreadable: what this tab holds stays, and goes back with its next change
  const all = { ...there };
  for (const k of unsaved) if (mine[k]) all[k] = there[k] ? mixKept(whole(seen[k]), whole(there[k]), whole(mine[k])) : mine[k];
  /* undo takes back this tab's changes only: the other tab's go under them */
  for (const [k, steps] of past) if (!same(seen[k], there[k])) for (const p of steps) p.state = stateText(mixState(whole(seen[k]), JSON.parse(p.state) as State, whole(there[k])));
  seen = there;
  useTune.setState({ all });
}
function change(url: string, to: (k: Kept) => Partial<Kept>) {
  takeIn();
  const key = partKey(url), k = of(url), all = { ...useTune.getState().all, [key]: { ...k, ...to(k) } };
  useTune.setState({ all });
  const t = JSON.stringify(all);
  try { localStorage.setItem(KEY, t); } catch { unsaved.add(key); return; /* this visit only */ }
  seenText = t; seen = all; unsaved.clear();
}
if (typeof window !== "undefined") window.addEventListener?.("storage", (e) => { if (e.key === KEY || e.key === null) takeIn(); });

export const partKey = (url: string) => baseName(url);
const of = (url: string): Kept => ({ ...NONE, ...useTune.getState().all[partKey(url)] });
export const partOff = (url: string) => of(url).off;
export const partValues = (url: string, group: string): Values => of(url).on[group] ?? {};
export const partWords = (url: string, group: string): string => of(url).words[group] ?? "";
export function setOff(url: string, group: string, off: boolean) { change(url, (k) => ({ off: off ? [...new Set([...k.off, group])] : k.off.filter((g) => g !== group) })); }
export function setValue(url: string, group: string, id: string, v: number) { change(url, (k) => ({ on: { ...k.on, [group]: { ...k.on[group], [id]: v } } })); }
/** Takes numbers off a part: its own again. */
export function dropValues(url: string, group: string, ids: string[]) { change(url, (k) => { const v = { ...k.on[group] }; for (const id of ids) delete v[id]; return { on: { ...k.on, [group]: v } }; }); }
export const partBase = (url: string, group: string): Values => of(url).base[group] ?? {};
/** What a part starts as (its option's words and numbers): kept only when it changed. */
export function setBase(url: string, group: string, words: string, base: Values) {
  const k = of(url);
  if (k.words[group] === words && JSON.stringify(k.base[group]) === JSON.stringify(base)) return false;
  change(url, (now) => ({ words: { ...now.words, [group]: words }, base: { ...now.base, [group]: base } }));
  return true;
}
export function resetPart(url: string, group: string) { change(url, (k) => { const on = { ...k.on }; delete on[group]; return { on }; }); }

/* 🎡 PARTWHEEL (J, 13 Dec): undo, and saved versions with the old one kept. A state is all he set: looks, numbers, parts off, shape. */
export const partSteps = (url: string): Step[] => of(url).steps ?? [];
const stateText = (k: State) => JSON.stringify({ off: k.off, on: k.on, steps: k.steps ?? [] });
const stateOf = (url: string) => stateText(of(url));
const past = new Map<string, { tag: string; at: number; state: string }[]>();
/** Call before a change: the same control moved again within a moment is one change. */
export function remember(url: string, tag: string) {
  const k = partKey(url), list = past.get(k) ?? [], last = list.at(-1), now = Date.now();
  if (last && last.tag === tag && now - last.at < 2500) { last.at = now; return; }
  past.set(k, [...list.slice(-79), { tag, at: now, state: stateOf(url) }]);
}
/** A saved state that does not read as one (broken text, a list, null) changes nothing. */
const putState = (url: string, state: string, more: Partial<Kept> = {}) => {
  let v: unknown;
  try { v = JSON.parse(state); } catch { return; }
  if (!v || typeof v !== "object" || Array.isArray(v)) return;
  change(url, () => ({ ...(v as State), ...more }));
};
export const undoCount = (url: string) => past.get(partKey(url))?.length ?? 0;
export function undo(url: string) { takeIn(); const last = past.get(partKey(url))?.pop(); if (last) putState(url, last.state); return !!last; }
export function setSteps(url: string, steps: Step[]) { change(url, () => ({ steps })); }
const ORIGINAL = '{"off":[],"on":{},"steps":[]}';
export const savedOf = (url: string) => [{ name: "Original", state: ORIGINAL }, ...(of(url).saved ?? [])];
export const wornName = (url: string) => savedOf(url).find((v) => v.state === stateOf(url))?.name ?? "not saved";
export function saveVersion(url: string) {
  let name = "";
  change(url, (k) => { name = freeName(k.saved ?? []); return { saved: [...(k.saved ?? []), { name, state: stateText(k) }], wears: name }; });
  return name;
}
export function wearVersion(url: string, by: number) {
  const list = savedOf(url), at = list.findIndex((v) => v.name === wornName(url)), to = list[at < 0 ? list.length - 1 : (at + by + list.length) % list.length]!;
  remember(url, `version ${Date.now()}`); putState(url, to.state, { wears: to.name });
}
