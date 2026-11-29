"use client";
/**
 * 🎛️ PANEL2: what stands at the top right of the coordinator's head (J's Builder mark-up, 24 Nov 2026).
 *
 *   · e3 ("bring the chat color filter type down into the pane and give them a more vibrant colors that contrast with
 *     the existing colors in the coordinator"): Show chats by colour, three dots, now in the panel's head. Each is a
 *     fully saturated colour inside a black ring with a white hairline, so it stands out on any coordinator's colour
 *     (a green dot on a green coordinator included);
 *   · e9 ("place the orbit collapse button to the right of the top of the coordinator panel"): the orbit's fold, at
 *     the far right, so a shut orbit takes no row of its own. Its count of chats is on it.
 */
import * as React from "react";
import { ChevronDown, Orbit } from "lucide-react";
import { play } from "@/core/audio/engine";
import { RING_COLOURS, RING_COLOUR_WORD, flipColour, useRingView, type RingColour } from "../ringView";
import { flipOrbit, useOrbitState } from "./orbit";

/** Brighter than the ring's own state colours, for the filter's dots. */
export const VIVID: Record<RingColour, string> = { work: "#00b4ff", need: "#ff1f4b", done: "#21ff5a" };

export function RingsFilter() {
  const colours = useRingView((s) => s.colours);
  return (
    <span data-rings-filter="" role="group" aria-label="Show chats by colour" className="inline-flex shrink-0 items-center" style={{ gap: 5 }}>
      {RING_COLOURS.map((k) => (
        <button key={k} type="button" data-rings-colour={k} aria-pressed={colours[k]} aria-label={RING_COLOUR_WORD[k]} title={`${RING_COLOUR_WORD[k]}. ${colours[k] ? "Press to hide these chats." : "Hidden: press to show them."}`}
          onClick={(e) => { e.stopPropagation(); play("select"); flipColour(k); }}
          className="inline-block rounded-full" style={{ width: 14, height: 14, padding: 0, background: colours[k] ? VIVID[k] : "#000", border: `2px solid ${colours[k] ? "#000" : VIVID[k]}`, boxShadow: `0 0 0 1px ${colours[k] ? "#fff" : "rgba(255,255,255,.45)"}${colours[k] ? `, 0 0 6px ${VIVID[k]}` : ""}` }} />
      ))}
    </span>
  );
}

export function OrbitPress({ count }: { count: number }) {
  const open = useOrbitState((s) => s.open);
  const words = `${open ? "Fold the orbit away" : "Show the orbit"} · ${count} ${count === 1 ? "chat" : "chats"} on it`;
  return (
    <button type="button" data-agents-orbit-press="" aria-expanded={open} aria-label={words} title={words}
      onClick={(e) => { e.stopPropagation(); play("select"); flipOrbit(); }}
      className="tactile inline-flex h-6 shrink-0 items-center gap-0.5 rounded-md px-1" style={{ background: "rgba(0,0,0,.45)", border: "1px solid rgba(255,255,255,.4)", color: "#fff", fontSize: 10.5, fontWeight: 800 }}>
      <Orbit aria-hidden style={{ width: 13, height: 13 }} />
      <span data-agents-orbit-count={count} className="tabular-nums">{count}</span>
      <ChevronDown aria-hidden className="transition-transform" style={{ width: 12, height: 12, transform: open ? "rotate(180deg)" : undefined }} />
    </button>
  );
}
