/**
 * 🎬 SIMSTUDIO part 1: the Trash for scrapped models (J, 1 Dec: "on the screen where I can see all the models I should
 * be able to scrap them"). A scrap only hides; the files stay. Kept in this browser so a reload keeps them hidden.
 */
import { create } from "zustand";
import { scrapIn, unscrapIn, type Scrap } from "./simStudio";

const KEY = "polio.hub.scrapped.v1";
const read = (): Scrap[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Scrap[]; } catch { return []; } };
const keep = (list: Scrap[]) => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* this visit only */ } };

export const useScrapped = create<{ list: Scrap[] }>()(() => ({ list: typeof window === "undefined" ? [] : read() }));
export const scrap = (id: string, name: string) => useScrapped.setState((s) => { const list = scrapIn(s.list, { id, name, at: Date.now() }); keep(list); return { list }; });
export const unscrap = (id: string) => useScrapped.setState((s) => { const list = unscrapIn(s.list, id); keep(list); return { list }; });

if (typeof window !== "undefined") (window as unknown as { __scrap?: unknown }).__scrap = { scrap, unscrap, list: () => useScrapped.getState().list };
