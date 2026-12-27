"use client";
/**
 * ⚡ ROWSONLY: which mod project is open and in what section, out of `ModPage.tsx`, so opening one from Home, All pages
 * or the rings does not bring the whole page (its players and the 3D engine) into the Builder's first load.
 *
 * Also here, as light: what J ticked Done and the sets he hid by hand, each a list of ids kept in this browser and shared
 * by its tabs (a tick or an untick in one stands in the other).
 */
import { create } from "zustand";
import { keptEntries } from "@/core/otherTabs";
import type { ModSection } from "./hubData";

type Ids = Record<string, true>;
const asIds = (list: readonly unknown[]): Ids => Object.fromEntries(list.filter((x) => typeof x === "string").map((id) => [id, true as const]));
/** A list of ids under a key, by id. */
const keptIds = (key: string, now: () => string[], put: (ids: string[]) => void) => {
  const kept = keptEntries<true>(key, () => asIds(now()), (all) => put(Object.keys(all)), { from: (v) => (Array.isArray(v) ? asIds(v) : undefined), to: (all) => Object.keys(all) });
  return {
    load: () => Object.keys(kept.load()),
    toggle: (id: string) => { const all = asIds(now()); if (all[id]) delete all[id]; else all[id] = true; kept.save(all); },
  };
};

const done = keptIds("polio.hub.done", (): string[] => useMod.getState().done, (ids): void => useMod.setState({ done: ids }));
export const useMod = create<{ mod: string | null; section: ModSection; done: string[] }>()(() => ({ mod: null, section: "models", done: done.load() }));
export const openMod = (mod: string | null) => useMod.setState({ mod, section: "models" });
export const toggleDone = done.toggle;

/* 🗃 ANIMGROUP (J, 2 Dec): sets J hid by hand; never deletes a file. */
const hidden = keptIds("polio.animgroup.hidden", (): string[] => useHiddenSets.getState().ids, (ids): void => useHiddenSets.setState({ ids }));
export const useHiddenSets = create<{ ids: string[] }>(() => ({ ids: hidden.load() }));
export const toggleHidden = hidden.toggle;
