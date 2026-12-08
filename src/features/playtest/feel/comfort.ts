/**
 * 🌪 PLAYFEEL2: motion comfort, the Ring Lab's Feel tab in the Builder: Feel On / Calm (half) / Off. One kept switch
 * for every Play (the play lab, the sandbox walk, the first-person lab): Off stops every view widening, nod, tilt,
 * shake and streak the feel system adds, and the landing shake and fight shake too.
 */
import type { Scales } from "./feel";

export type Comfort = "on" | "calm" | "off";
export const COMFORT_KEY = "polio.feel.comfort.v1";
export const COMFORT_AMOUNT: Record<Comfort, number> = { on: 1, calm: 0.5, off: 0 };

let now: Comfort | undefined;
const subs = new Set<(c: Comfort) => void>();

export function comfort(): Comfort {
  if (now === undefined) {
    try { const v = localStorage.getItem(COMFORT_KEY); now = v === "calm" || v === "off" ? v : "on"; } catch { now = "on"; }
  }
  return now;
}

export function setComfort(c: Comfort) {
  now = c;
  try { localStorage.setItem(COMFORT_KEY, c); } catch { /* private window */ }
  subs.forEach((f) => f(c));
}

export function onComfort(f: (c: Comfort) => void) { subs.add(f); return () => { subs.delete(f); }; }

/** How much of every motion to keep (1, 0.5 or 0). */
export const comfortAmount = () => COMFORT_AMOUNT[comfort()];

export const comfortScales = (): Scales => { const a = comfortAmount(); return { all: a, fov: 1, tilt: 1, shake: 1, streaks: 1, follow: 1 }; };

// Another tab (the first-person lab open beside the Builder) changed it.
if (typeof window !== "undefined") window.addEventListener("storage", (e) => { if (e.key === COMFORT_KEY) { now = undefined; const c = comfort(); subs.forEach((f) => f(c)); } });
