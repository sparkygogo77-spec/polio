"use client";
/** 🔨 ANVIL: what the anvil's own panels show: the list of items (where it opened) and the item being looked over. */
import { create } from "zustand";

export const useAnvil = create<{ menu: { x: number; y: number } | null; /** bumped by the stage when the anvil changed */ rev: number }>()(() => ({ menu: null, rev: 0 }));
export const openAnvil = (at: { x: number; y: number } | null) => useAnvil.setState({ menu: at });
export const bumpAnvil = () => useAnvil.setState((s) => ({ rev: s.rev + 1 }));
