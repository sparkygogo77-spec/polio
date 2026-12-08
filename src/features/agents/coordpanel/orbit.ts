"use client";
/**
 * 🎛️ PANEL2 (J, 24 Nov, his e9: "place the orbit collapse button to the right of the top of the coordinator panel to
 * save the last bit of space above it whiles its closed"): the orbit's open or shut, shared, so its button can stand in
 * the coordinator's head while the panel (AgentsLeft) still hides the ring by its own style rule. No row of its own.
 *
 * Kept in this browser as before (🪶 SLIM's key); with none kept, it starts shut when the panel is short.
 *
 * 🧿 PANEICONS (J, 7 Dec: "it says i have 40 rings on my orbit but i see none, if the orb is unnecessary to render make
 * it simpler"): with no chat on the ring (none working or waiting on J) the orbit folds itself away: an empty sky
 * with a lone sun told him nothing and still cost its animation. It comes back on its own as soon as a chat rides the
 * ring; a press on its button shows the empty one anyway until the next press (J's kept choice is left as it was). `open` is what is drawn; `chosen` is
 * J's kept choice; `empty` says no chat rides the ring.
 */
import { create } from "zustand";

export const ORBIT_KEY = "polio.agents.orbit";
/** Below this much panel height the orbit and the coordinator's card do not both fit whole, so it starts shut. */
export const ORBIT_FOLD_UNDER = 900;

type OrbitState = { open: boolean; read: boolean; chosen: boolean; empty: boolean; peek: boolean };
export const useOrbitState = create<OrbitState>(() => ({ open: true, read: false, chosen: true, empty: false, peek: false }));

/** What is drawn: J's choice, unless nothing rides the ring (then only while he pressed to look). */
export const shownOf = (s: Pick<OrbitState, "chosen" | "empty" | "peek">): boolean => (s.empty ? s.peek : s.chosen);

/** Read the kept choice once; with none, shut it when the panel is short. */
export function readOrbit(panelHeight: number) {
  const s = useOrbitState.getState();
  if (s.read) return;
  let kept: string | null = null;
  try { kept = localStorage.getItem(ORBIT_KEY); } catch { /* no choice kept */ }
  const chosen = kept === "open" || kept === "shut" ? kept === "open" : !(panelHeight > 0 && panelHeight < ORBIT_FOLD_UNDER);
  useOrbitState.setState({ chosen, read: true, open: shownOf({ ...s, chosen }) });
}

export function flipOrbit() {
  const s = useOrbitState.getState();
  const open = !s.open;
  /* An empty orbit: a press only shows or hides it for now; J's kept choice stays for when chats ride it again. */
  if (s.empty) { useOrbitState.setState({ open, peek: open }); return; }
  try { localStorage.setItem(ORBIT_KEY, open ? "open" : "shut"); } catch { /* this visit only */ }
  useOrbitState.setState({ open, chosen: open, peek: false });
}

/** The manager says whether any chat rides the ring now; an empty ring folds, a ring with chats comes back. */
export function setOrbitEmpty(empty: boolean) {
  const s = useOrbitState.getState();
  if (s.empty === empty) return;
  const next = { ...s, empty, peek: false };
  useOrbitState.setState({ empty, peek: false, open: shownOf(next) });
}
