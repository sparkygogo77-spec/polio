"use client";
/**
 * 🎛️ PANEL2 (J, 24 Nov, his e9: "place the orbit collapse button to the right of the top of the coordinator panel to
 * save the last bit of space above it whiles its closed"): the orbit's open or shut, shared, so its button can stand in
 * the coordinator's head while the panel (AgentsLeft) still hides the ring by its own style rule. No row of its own.
 *
 * Kept in this browser as before (🪶 SLIM's key); with none kept, it starts shut when the panel is short.
 */
import { create } from "zustand";

export const ORBIT_KEY = "polio.agents.orbit";
/** Below this much panel height the orbit and the coordinator's card do not both fit whole, so it starts shut. */
export const ORBIT_FOLD_UNDER = 900;

export const useOrbitState = create<{ open: boolean; read: boolean }>(() => ({ open: true, read: false }));

/** Read the kept choice once; with none, shut it when the panel is short. */
export function readOrbit(panelHeight: number) {
  if (useOrbitState.getState().read) return;
  let kept: string | null = null;
  try { kept = localStorage.getItem(ORBIT_KEY); } catch { /* no choice kept */ }
  if (kept === "open" || kept === "shut") useOrbitState.setState({ open: kept === "open", read: true });
  else useOrbitState.setState({ open: !(panelHeight > 0 && panelHeight < ORBIT_FOLD_UNDER), read: true });
}

export function flipOrbit() {
  const open = !useOrbitState.getState().open;
  try { localStorage.setItem(ORBIT_KEY, open ? "open" : "shut"); } catch { /* this visit only */ }
  useOrbitState.setState({ open });
}
