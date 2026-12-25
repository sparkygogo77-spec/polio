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
const read = (): Record<string, Kept> => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as unknown; return v && typeof v === "object" ? (v as Record<string, Kept>) : {}; } catch { return {}; } };

export const useTune = create<{ all: Record<string, Kept>; /** the part whose settings are open */ menu: { group: string; x: number; y: number; touch?: Touch } | null }>()(() => ({ all: typeof window === "undefined" ? {} : read(), menu: null }));
const keep = (all: Record<string, Kept>) => { useTune.setState({ all }); try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* this visit only */ } };

export const partKey = (url: string) => baseName(url);
const of = (url: string): Kept => ({ ...NONE, ...useTune.getState().all[partKey(url)] });
export const partOff = (url: string) => of(url).off;
export const partValues = (url: string, group: string): Values => of(url).on[group] ?? {};
export const partWords = (url: string, group: string): string => of(url).words[group] ?? "";
export function setOff(url: string, group: string, off: boolean) { const k = of(url); keep({ ...useTune.getState().all, [partKey(url)]: { ...k, off: off ? [...new Set([...k.off, group])] : k.off.filter((g) => g !== group) } }); }
export function setValue(url: string, group: string, id: string, v: number) { const k = of(url); keep({ ...useTune.getState().all, [partKey(url)]: { ...k, on: { ...k.on, [group]: { ...k.on[group], [id]: v } } } }); }
/** Takes numbers off a part: its own again. */
export function dropValues(url: string, group: string, ids: string[]) { const k = of(url), v = { ...k.on[group] }; for (const id of ids) delete v[id]; keep({ ...useTune.getState().all, [partKey(url)]: { ...k, on: { ...k.on, [group]: v } } }); }
export const partBase = (url: string, group: string): Values => of(url).base[group] ?? {};
/** What a part starts as (its option's words and numbers): kept only when it changed. */
export function setBase(url: string, group: string, words: string, base: Values) {
  const k = of(url);
  if (k.words[group] === words && JSON.stringify(k.base[group]) === JSON.stringify(base)) return false;
  keep({ ...useTune.getState().all, [partKey(url)]: { ...k, words: { ...k.words, [group]: words }, base: { ...k.base, [group]: base } } });
  return true;
}
export function resetPart(url: string, group: string) { const k = of(url), on = { ...k.on }; delete on[group]; keep({ ...useTune.getState().all, [partKey(url)]: { ...k, on } }); }

/* 🎡 PARTWHEEL (J, 13 Dec): undo, and saved versions with the old one kept. A state is all he set: looks, numbers, parts off, shape. */
export const partSteps = (url: string): Step[] => of(url).steps ?? [];
const stateOf = (url: string) => { const k = of(url); return JSON.stringify({ off: k.off, on: k.on, steps: k.steps ?? [] }); };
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
  keep({ ...useTune.getState().all, [partKey(url)]: { ...of(url), ...(v as Pick<Kept, "off" | "on" | "steps">), ...more } });
};
export const undoCount = (url: string) => past.get(partKey(url))?.length ?? 0;
export function undo(url: string) { const last = past.get(partKey(url))?.pop(); if (last) putState(url, last.state); return !!last; }
export function setSteps(url: string, steps: Step[]) { keep({ ...useTune.getState().all, [partKey(url)]: { ...of(url), steps } }); }
const ORIGINAL = '{"off":[],"on":{},"steps":[]}';
export const savedOf = (url: string) => [{ name: "Original", state: ORIGINAL }, ...(of(url).saved ?? [])];
export const wornName = (url: string) => savedOf(url).find((v) => v.state === stateOf(url))?.name ?? "not saved";
export function saveVersion(url: string) { const k = of(url), name = `Version ${(k.saved?.length ?? 0) + 2}`; keep({ ...useTune.getState().all, [partKey(url)]: { ...k, saved: [...(k.saved ?? []), { name, state: stateOf(url) }], wears: name } }); return name; }
export function wearVersion(url: string, by: number) {
  const list = savedOf(url), at = list.findIndex((v) => v.name === wornName(url)), to = list[at < 0 ? list.length - 1 : (at + by + list.length) % list.length]!;
  remember(url, `version ${Date.now()}`); putState(url, to.state, { wears: to.name });
}
