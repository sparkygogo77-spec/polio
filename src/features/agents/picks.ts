/**
 * 🎯 PANELPICKS (J's Choose presses, 29 Nov): a look J picks in a picture round becomes the default, and a look
 * this browser had kept from before the pick gives way to it once. After that first read his own switching is
 * kept as before. One flag per picture round (`polio.picked.<round id>`), so a later pick lands the same way.
 */
const FLAG = (id: string) => `polio.picked.${id}`;

/** True the first time this browser reads a setting after J picked it (and marks it read); false after, or with no storage. */
export function pickedOnce(id: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (localStorage.getItem(FLAG(id))) return false;
    localStorage.setItem(FLAG(id), new Date().toISOString());
    return true;
  } catch { return false; }
}

/** The picture rounds whose picks are now the defaults, by round id (handovers/lanes.json `iterations`). */
export const PICKED = {
  "chattext-tell": "sides",
  "console-look": "ruby",
  "infoline-model-3": "q2",
  "queuebars-1": "ring",
  "qcards-1": "tabs",
  "livework-1": "ghost",
  "panepolish-1": "p3",
  "panepolish-2": "now",
} as const;
