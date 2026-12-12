"use client";
/**
 * 🔨 ANVILFORGE: what J set on each gun and each of its parts, kept in this browser: which are off, and the numbers he
 * moved. One set per model file, shared by the anvil and the gun in his hand.
 */
import { create } from "zustand";
import { baseName } from "./items";
import type { Values } from "./forgeRules";

type Kept = { off: string[]; on: Record<string, Values>; /** each part's own words and starting numbers, from its option */ words: Record<string, string>; base: Record<string, Values> };
const KEY = "polio.anvil.tune.v1", NONE: Kept = { off: [], on: {}, words: {}, base: {} };
const read = (): Record<string, Kept> => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as unknown; return v && typeof v === "object" ? (v as Record<string, Kept>) : {}; } catch { return {}; } };

export const useTune = create<{ all: Record<string, Kept>; /** the part whose settings are open */ menu: { group: string; x: number; y: number } | null }>()(() => ({ all: typeof window === "undefined" ? {} : read(), menu: null }));
const keep = (all: Record<string, Kept>) => { useTune.setState({ all }); try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* this visit only */ } };

export const partKey = (url: string) => baseName(url);
const of = (url: string): Kept => ({ ...NONE, ...useTune.getState().all[partKey(url)] });
export const partOff = (url: string) => of(url).off;
export const partValues = (url: string, group: string): Values => of(url).on[group] ?? {};
export const partWords = (url: string, group: string): string => of(url).words[group] ?? "";
export function setOff(url: string, group: string, off: boolean) { const k = of(url); keep({ ...useTune.getState().all, [partKey(url)]: { ...k, off: off ? [...new Set([...k.off, group])] : k.off.filter((g) => g !== group) } }); }
export function setValue(url: string, group: string, id: string, v: number) { const k = of(url); keep({ ...useTune.getState().all, [partKey(url)]: { ...k, on: { ...k.on, [group]: { ...k.on[group], [id]: v } } } }); }
export const partBase = (url: string, group: string): Values => of(url).base[group] ?? {};
/** What a part starts as (its option's words and numbers): kept only when it changed. */
export function setBase(url: string, group: string, words: string, base: Values) {
  const k = of(url);
  if (k.words[group] === words && JSON.stringify(k.base[group]) === JSON.stringify(base)) return false;
  keep({ ...useTune.getState().all, [partKey(url)]: { ...k, words: { ...k.words, [group]: words }, base: { ...k.base, [group]: base } } });
  return true;
}
export function resetPart(url: string, group: string) { const k = of(url), on = { ...k.on }; delete on[group]; keep({ ...useTune.getState().all, [partKey(url)]: { ...k, on } }); }
