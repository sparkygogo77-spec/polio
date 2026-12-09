"use client";
/**
 * 🎚 COORDSWITCH (J, 7 Dec 2026: "an opus chat ... for a 2nd coordinator that i can switch between in the builder"):
 * one switch in the C-Panel head between the two seats (seats.ts): green, the day-to-day coordinator, and blue, the
 * thinking one. Pressing it shows the other seat's column; that seat becomes the current coordinator, so questions
 * that belong to no chat and the terminal's sends go to it (`columnsOf(feed, gone, seat)`). Chats never move.
 * The pick is kept in this browser. With one seat held, the switch shows it and says the other is not running yet.
 */
import * as React from "react";
import { create } from "zustand";
import { play } from "@/core/audio/engine";
import { useAgents } from "../store";
import { SEAT_COLOUR, SEAT_KEY, isSeat, otherSeat, seatColumns, seatWords, shownSeat, type Seat } from "./seats";

export const useSeat = create<{ seat: Seat }>(() => ({ seat: "green" }));

let loaded = false;
/** The seat kept in this browser, read once on the first mount. */
export function useSeatPick(): Seat {
  React.useEffect(() => {
    if (loaded) return;
    loaded = true;
    try { const s = localStorage.getItem(SEAT_KEY); if (isSeat(s)) useSeat.setState({ seat: s }); } catch { /* private window */ }
  }, []);
  return useSeat((s) => s.seat);
}

export function pickSeat(seat: Seat, columnId?: string) {
  useSeat.setState({ seat });
  try { localStorage.setItem(SEAT_KEY, seat); } catch { /* this visit only */ }
  /* The docked panel shows the column `left` names (AgentsLeft): the switch moves it to the seat's column. */
  if (columnId) useAgents.setState({ left: columnId });
}

type Col = { id: string; coord: { seat?: string } | null };

export function SeatSwitch({ cols }: { cols: Col[] }) {
  const picked = useSeatPick();
  const held = seatColumns(cols);
  const shown = shownSeat(picked, held);
  const other = otherSeat(shown);
  const can = !!held[other];
  const words = seatWords(shown, held);
  return (
    <button type="button" data-seat-switch={shown} data-seat-other={can ? other : ""} aria-label={words} title={words} aria-disabled={!can}
      onClick={(e) => { e.stopPropagation(); if (!can) return; play("select"); pickSeat(other, held[other]!.id); }}
      className="tactile inline-flex h-6 shrink-0 items-center gap-1 rounded-md px-1.5"
      style={{ background: "rgba(0,0,0,.45)", border: `1px solid ${SEAT_COLOUR[shown]}`, color: "#fff", fontSize: 10.5, fontWeight: 800, cursor: can ? "pointer" : "default" }}>
      {(["green", "blue"] as const).map((s) => (
        <span key={s} aria-hidden data-seat-dot={s} className="inline-block rounded-full"
          style={{ width: 9, height: 9, background: s === shown ? SEAT_COLOUR[s] : "transparent", border: `1.5px solid ${held[s] ? SEAT_COLOUR[s] : "rgba(255,255,255,.3)"}`, boxShadow: s === shown ? `0 0 6px ${SEAT_COLOUR[s]}` : undefined }} />
      ))}
      {/* 🎛 CPANELBAR (J, 8 Dec 03:25: "remove the day to day"): the dots alone; the words stay on hover. */}
    </button>
  );
}
