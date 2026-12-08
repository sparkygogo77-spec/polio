/**
 * 🧹 RINGTIDY (J, 29 Nov 2026 05:25: "all of my old chats are remaining on the ring making it unnecessarily
 * crowded"): the coordinator's ring shows only the chats that are working or waiting on J. Finished, resting,
 * parked and archived chats leave it (they are still in the column, the nucleus and "What it made").
 */
export const onRing = (x: { state: string; archived?: boolean }): boolean => x.archived !== true && (x.state === "work" || x.state === "need");

type RingCoord = { id: string; retired?: boolean; chats: readonly { state: string; archived?: boolean }[] };

/**
 * 🧿 PANEICONS (J, 7 Dec: "it says i have 40 rings on my orbit but i see none … 40 is too many chats fix that"): the
 * orbit's count is the chats its rings draw: those on the ring (working or waiting on J) of the coordinator whose
 * panel it sits in (the orbit draws only that one when there are several), never every chat ever started.
 */
export function ringCount(coords: readonly RingCoord[] | null | undefined, open?: string | null): number {
  const live = (coords ?? []).filter((c) => !c.retired);
  const one = open && live.length > 1 ? live.find((c) => c.id === open) ?? live[0]! : null;
  return (one ? [one] : live).reduce((n, c) => n + c.chats.filter(onRing).length, 0);
}
