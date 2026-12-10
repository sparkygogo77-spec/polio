/**
 * 🐂 BULLMAP (J, 9 Dec 2026: "if we fit it in the c panel its fine to only show one at a time"): whether the animation
 * map stands in the C-Panel (the coordinator panel), in place of the chats. Its own tiny store, so the panel can ask
 * without loading the map; the map itself loads only once it is put there.
 */
import { create } from "zustand";

const KEY = "polio.animmap.panel.v1";
const read = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };

export const useMapInPanel = create<{ on: boolean; loaded: boolean }>()(() => ({ on: false, loaded: false }));

/** Reads the kept answer once (after the first paint, so the server and the browser draw the same thing). */
export function loadMapInPanel() {
  if (!useMapInPanel.getState().loaded) useMapInPanel.setState({ on: read(), loaded: true });
}

export function setMapInPanel(on: boolean) {
  useMapInPanel.setState({ on, loaded: true });
  try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* kept for this visit only */ }
}

/* 🏠 HOMEHUB2: for tests and J's console: put the map in the C-Panel (or take it out) without a reload. */
if (typeof window !== "undefined") (window as unknown as { __animMapPlace?: unknown }).__animMapPlace = { panel: setMapInPanel };
