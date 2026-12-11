"use client";
/**
 * 🧭 SANDUI (J, 11 Dec: "create a chip in prompt mentioning something by making me select it"): the things J pointed at
 * for a sandbox prompt. Each is a chip above the prompt's words ("🌳 the birch tree · 60 blocks"); a send carries them
 * as lines ("About: the birch tree (60 blocks) at 12, 64, -3, seen from …"), then they go. Kept in this browser per
 * prompt (the same key as the prompt's words), until sent or taken off.
 */
import { create } from "zustand";

export type Mention = { id: string; what: string; kind: string; size: string; where: string; /** the camera it was picked from: where it stood and what it looked at */ seen?: { at: number[]; look: number[] }; /** ❓ SANDQ: its own icon (an open question's chat emoji) and its own line in the send */ icon?: string; line?: string };

const KEY = "polio.sandbox.mentions.v1";
type Saved = Record<string, Mention[]>;
function read(): Saved {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as unknown; return v && typeof v === "object" ? (v as Saved) : {}; } catch { return {}; }
}
function keep(s: Saved) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* this visit only */ } }

type Store = { byKey: Saved; loaded: boolean; load: () => void; add: (key: string, m: Omit<Mention, "id">) => Mention; remove: (key: string, id: string) => void; clear: (key: string) => void };

export const useMentions = create<Store>((set, get) => ({
  byKey: {}, loaded: false,
  load: () => { if (!get().loaded) set({ byKey: read(), loaded: true }); },
  add: (key, m) => {
    get().load();
    const list = get().byKey[key] ?? [];
    /* the same thing twice is one chip */
    const had = list.find((x) => x.what === m.what && x.where === m.where);
    if (had) return had;
    const made: Mention = { ...m, id: `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}` };
    const byKey = { ...get().byKey, [key]: [...list, made].slice(-12) };
    set({ byKey }); keep(byKey);
    return made;
  },
  remove: (key, id) => { const byKey = { ...get().byKey, [key]: (get().byKey[key] ?? []).filter((x) => x.id !== id) }; if (!byKey[key]!.length) delete byKey[key]; set({ byKey }); keep(byKey); },
  clear: (key) => { const byKey = { ...get().byKey }; delete byKey[key]; set({ byKey }); keep(byKey); },
}));

/** The prompt's key for a model (the same as its words' draft). */
export const promptKey = (url: string) => `sandbox:${url}`;

const ICON: Record<string, string> = { creature: "🐾", part: "🦴", block: "🧱", patch: "🟫", ground: "⛰️", trunk: "🪵", leaves: "🍃", tree: "🌳", wood: "🌲", plant: "🌿", plants: "🌿", water: "💧", lake: "🌊", bed: "🟤", lakebed: "🟤" };
export const iconOf = (kind: string) => ICON[kind] ?? "📍";

/** The lines a send carries for its chips. */
export function mentionLines(list: readonly Mention[]): string {
  if (!list.length) return "";
  const r = (v: number[]) => v.map((n) => Math.round(n)).join(", ");
  return list.map((m) => m.line ? m.line : `About: ${m.what} (${m.size}) at ${m.where}${m.seen ? `, seen from ${r(m.seen.at)} looking at ${r(m.seen.look)}` : ""}`).join("\n");
}
