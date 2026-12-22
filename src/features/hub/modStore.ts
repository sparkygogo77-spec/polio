"use client";
/**
 * ⚡ ROWSONLY: which mod project is open and in what section, out of `ModPage.tsx`, so opening one from Home, All pages
 * or the rings does not bring the whole page (its players and the 3D engine) into the Builder's first load.
 */
import { create } from "zustand";
import type { ModSection } from "./hubData";

export const DONE_KEY = "polio.hub.done";
const readDone = (): string[] => { try { return JSON.parse(localStorage.getItem(DONE_KEY) ?? "[]") as string[]; } catch { return []; } };
export const useMod = create<{ mod: string | null; section: ModSection; done: string[] }>()(() => ({ mod: null, section: "models", done: typeof window === "undefined" ? [] : readDone() }));
export const openMod = (mod: string | null) => useMod.setState({ mod, section: "models" });
