"use client";
/**
 * 💍 RINGS (J, 23 Nov: "when i click on a ring it should isolate the ring and hide every other one and until i click
 * off bring it as the only pane in the coordinator into focus, I should also be able to filter from within the C25
 * pane by ring status blue red or green").
 *
 * What the Orbit and the coordinator's panel both show: the one ring J pressed (`only`, a chat's id; null is all of
 * them) and which state colours are on. Kept in memory only, never in localStorage: a reload shows everything again.
 */
import { create } from "zustand";
import type { ChatState } from "./lanes";

/** The three colours J can turn off, by the state the Orbit already paints them: blue working, red needs you, green done. */
export const RING_COLOURS = ["work", "need", "done"] as const;
export type RingColour = (typeof RING_COLOURS)[number];
export const RING_COLOUR_WORD: Record<RingColour, string> = { work: "Blue: working", need: "Red: needs you", done: "Green: done" };

interface RingView { only: string | null; colours: Record<RingColour, boolean> }
export const useRingView = create<RingView>(() => ({ only: null, colours: { work: true, need: true, done: true } }));

/** A press on a ring: only that ring; the same ring again brings all back. */
export function pressRing(id: string) { useRingView.setState((s) => ({ only: s.only === id ? null : id })); }
export function clearRing() { if (useRingView.getState().only !== null) useRingView.setState({ only: null }); }
export function flipColour(k: RingColour) { useRingView.setState((s) => ({ colours: { ...s.colours, [k]: !s.colours[k] } })); }

/** Is a chat of this state shown by the colour toggles? A parked (grey) or resting (amber) chat has no toggle, so it always is. */
export const colourOn = (state: ChatState, colours: Record<RingColour, boolean>): boolean => (state === "park" || state === "rest" ? true : colours[state]);
/** Does a chat's pane show in the panel: the pressed ring's alone, and only of a colour that is on. `known` is whether the pressed ring is still a chat on the board. */
export const paneShown = (chat: { id: string; state: ChatState }, v: RingView, known = true): boolean => (v.only && known ? chat.id === v.only : colourOn(chat.state, v.colours));
