"use client";
/** 🔀 STARTSWAP, 🚀 STARTPAGE: panes or the Start page, one switch for every column, kept in this browser. Its own file so the key in the coordinator's + (panel/MessageVoid) opens the page without importing it. */
import * as React from "react";

export const SWAP_KEY = "polio.queue.startSwap";
let swapped: boolean | null = null;
const swapHear = new Set<() => void>();
const swapNow = () => { if (swapped === null) { try { swapped = localStorage.getItem(SWAP_KEY) === "1"; } catch { swapped = false; } } return swapped; };
export const setStartSwap = (on: boolean) => { swapped = on; try { localStorage.setItem(SWAP_KEY, on ? "1" : "0"); } catch { /* private window: still swaps */ } swapHear.forEach((h) => h()); };
export const useStartSwap = () => React.useSyncExternalStore((h) => { swapHear.add(h); return () => { swapHear.delete(h); }; }, swapNow, () => false);
