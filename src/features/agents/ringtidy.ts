/**
 * 🧹 RINGTIDY (J, 29 Nov 2026 05:25: "all of my old chats are remaining on the ring making it unnecessarily
 * crowded"): the coordinator's ring shows only the chats that are working or waiting on J. Finished, resting,
 * parked and archived chats leave it (they are still in the column, the nucleus and "What it made").
 */
export const onRing = (x: { state: string; archived?: boolean }): boolean => x.archived !== true && (x.state === "work" || x.state === "need");
