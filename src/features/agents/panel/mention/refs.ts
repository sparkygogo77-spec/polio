"use client";
/**
 * 📎 NOTEAT: what each picked chip stood for (`[note 12]` → its words), kept in this browser so a parked prompt or a
 * reload still spells it out on Send. inlineTokens' `numberPics` and `expandRefs` read it through `readRefsFrom`.
 */
import { readRefsFrom } from "../inlineTokens";

const KEY = "polio.noteat.refs";
const KEEP = 120;

let cache: Record<string, string> | null = null;
function load(): Record<string, string> {
  if (cache) return cache;
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as unknown; cache = v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {}; } catch { cache = {}; }
  return cache;
}

/** Keeps what a chip stands for (the newest pick of a token wins; the oldest go past `KEEP`). */
export function keepRef(token: string, words: string) {
  const all = { ...load() };
  delete all[token];
  all[token] = words;
  const keys = Object.keys(all);
  for (const k of keys.slice(0, Math.max(0, keys.length - KEEP))) delete all[k];
  cache = all;
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* this visit only */ }
}

export const readRefs = (): Readonly<Record<string, string>> => (typeof window === "undefined" ? {} : load());

if (typeof window !== "undefined") readRefsFrom(readRefs);
