/**
 * 🪟 PANEPOLISH (J, 29 Nov 2026: "these gray panels need to go"): the glowing face every chat pane wears, by state.
 *
 * Parked and idle chats used to get no design block at all (a flat grey slab among glowing panes). Now every state
 * has a face in the same molten style: a temperature the stylesheet has, its hue turned where no temperature has that
 * colour, and a filter that cools a resting chat without greying it.
 *
 *   need  ember            red: it needs you
 *   work  azure            blue: it is working
 *   done  verdant          green: finished
 *   rest  azure, turned    violet: idle, waiting for its next turn (amber read as red: FEEDLINE 4)
 *   park  azure, turned    violet, dimmed: parked (cold, still glowing)
 *
 * Import-free on purpose: node runs it straight in `tests/panepolish-gray.mjs`.
 */
export type PaneFaceKind = "lantern" | "ember" | "verdant" | "azure";
export type PaneFaceState = "need" | "work" | "done" | "park" | "rest";
export interface PaneFace {
  kind: PaneFaceKind;
  /** Degrees the face's hue is turned (0 = the temperature's own colour). */
  turn: number;
  /** A CSS filter after the turn (a parked chat is dimmer, never grey). */
  tone?: string;
}

export const PANE_FACE: Record<PaneFaceState, PaneFace> = {
  need: { kind: "ember", turn: 0 },
  work: { kind: "azure", turn: 0 },
  done: { kind: "verdant", turn: 0 },
  /* 📡 FEEDLINE 4 (J, 3 Dec: "its red like other chats"): amber read as red, so idle is violet now; parked is the same, dimmer. */
  rest: { kind: "azure", turn: 58, tone: "saturate(1.1) brightness(1.05)" },
  park: { kind: "azure", turn: 58, tone: "saturate(.9) brightness(.78)" },
};

/** The face of a chat in this state; a state nobody has named yet wears the base set, never grey. */
export function paneFace(state: string | undefined): PaneFace {
  return PANE_FACE[state as PaneFaceState] ?? { kind: "lantern", turn: 0 };
}
