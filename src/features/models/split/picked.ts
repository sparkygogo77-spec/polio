"use client";
/**
 * 🔭 SIDEBYSIDE: the one section J has pressed in a side-by-side column, if any (J, 28 Nov 2026: "the whole everything
 * is selected and i cant back out of it"). Nothing on open; Escape or a press on nothing lets go.
 */
import { create } from "zustand";

export const usePicked = create<{ col: string | null; part: string | null }>()(() => ({ col: null, part: null }));
export const pick = (col: string | null, part: string | null) => usePicked.setState({ col: part ? col : null, part });
