/**
 * 🎬 SIMSTUDIO part 1: the Trash for scrapped models (J, 1 Dec: "on the screen where I can see all the models I should
 * be able to scrap them"). A scrap only hides; the files stay. Kept in this browser so a reload keeps them hidden.
 */
import { create } from "zustand";
import { isPlain, keptEntries } from "@/core/otherTabs";
import { scrapIn, unscrapIn, type Scrap } from "./simStudio";

const KEY = "polio.hub.scrapped.v1";
const byId = (list: readonly Scrap[]) => Object.fromEntries(list.map((s) => [s.id, s]));
/** Newest first, as the Trash shows them. */
const listOf = (all: Record<string, Scrap>) => Object.values(all).sort((a, b) => (b.at || 0) - (a.at || 0));
/* One at a time over what the browser holds, so what another tab scrapped or brought back stands. */
const kept = keptEntries<Scrap>(KEY, (): Record<string, Scrap> => byId(useScrapped.getState().list), (all): void => useScrapped.setState({ list: listOf(all) }), {
  from: (v) => (Array.isArray(v) ? byId(v.filter((s): s is Scrap => isPlain(s) && typeof s.id === "string")) : undefined),
  to: listOf,
});

export const useScrapped = create<{ list: Scrap[] }>()(() => ({ list: listOf(kept.load()) }));
export const scrap = (id: string, name: string) => kept.save(byId(scrapIn(useScrapped.getState().list, { id, name, at: Date.now() })));
export const unscrap = (id: string) => kept.save(byId(unscrapIn(useScrapped.getState().list, id)));

if (typeof window !== "undefined") (window as unknown as { __scrap?: unknown }).__scrap = { scrap, unscrap, list: () => useScrapped.getState().list };
