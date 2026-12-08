/**
 * 🎚 COORDSWITCH (J, 7 Dec 2026: "an opus chat ... for a 2nd coordinator that i can switch between in the builder"):
 * the two seats J switches between in the C-Panel head. Green is the day-to-day coordinator, blue the thinking one;
 * each keeps its own colour. A seat is held by the coordinator row whose `seat` says so (handovers/seats.json is
 * where the coordinators write it; the feed carries it on the row).
 *
 * No imports: tests/coordswitch.mjs runs it straight under Node.
 */
export type Seat = "green" | "blue";
export const SEATS: readonly Seat[] = ["green", "blue"];
export const SEAT_WORD: Record<Seat, string> = { green: "day to day", blue: "thinking" };
export const SEAT_COLOUR: Record<Seat, string> = { green: "#21ff5a", blue: "#35c8ff" };
export const SEAT_KEY = "polio.seat";

export const isSeat = (s: unknown): s is Seat => s === "green" || s === "blue";

/** Which column holds each seat: `cols` are the Builder's columns (`columnsOf`), a seat's column is the one whose coordinator row carries it. */
export function seatColumns<C extends { id: string; coord: { seat?: string } | null }>(cols: C[]): Partial<Record<Seat, C>> {
  const out: Partial<Record<Seat, C>> = {};
  for (const s of SEATS) { const c = cols.find((x) => (x.coord?.seat ?? "").toLowerCase() === s); if (c) out[s] = c; }
  return out;
}

/** The other seat; the switch flips to it only when someone holds it. */
export const otherSeat = (s: Seat): Seat => (s === "green" ? "blue" : "green");

/** The seat the panel shows: the one J picked while someone holds it, else green. */
export const shownSeat = (picked: Seat, held: Partial<Record<Seat, unknown>>): Seat => (held[picked] ? picked : "green");

/** The switch's words, for its label and hover. */
export function seatWords(shown: Seat, held: Partial<Record<Seat, unknown>>): string {
  const other = otherSeat(shown);
  const now = `Showing the ${SEAT_WORD[shown]} coordinator (${shown})`;
  return held[other] ? `${now}. Press to show the ${SEAT_WORD[other]} one (${other}): its column, its questions, and your sends go to it.` : `${now}. No ${SEAT_WORD[other]} coordinator (${other}) is running yet.`;
}
