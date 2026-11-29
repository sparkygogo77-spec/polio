/**
 * 🗂 QCARDS round `queuebars-1`: the looks' names, the pick, where the look is kept, and the words a chip shows (the
 * drawing is looks.tsx).
 */
import type { Stage } from "./stage";
import { pickedOnce } from "@/features/agents/picks";

export const LOOKS = ["ring", "chip", "steps", "beam", "orbs", "candy"] as const;
export type Look = (typeof LOOKS)[number];
/** The pick for the round (its option A); J's vote may swap it. */
export const LOOK_PICK: Look = "ring";
export const LOOK_KEY = "polio.qbar.look";
export const LOOK_NAMES: Record<Look, string> = { ring: "Rings", chip: "Word chips", steps: "Four steps", beam: "Light beam", orbs: "Orbs", candy: "Candy bar (old)" };

export const isLook = (v: unknown): v is Look => typeof v === "string" && (LOOKS as readonly string[]).includes(v);
export function readLook(): Look {
  if (typeof window === "undefined") return LOOK_PICK;
  try {
    const q = new URLSearchParams(window.location.search).get("qbar");
    if (isLook(q)) return q;
    if (pickedOnce("queuebars-1")) { keepLook(LOOK_PICK); return LOOK_PICK; }
    const v = localStorage.getItem(LOOK_KEY);
    return isLook(v) ? v : LOOK_PICK;
  } catch { return LOOK_PICK; }
}
export function keepLook(l: Look) { try { localStorage.setItem(LOOK_KEY, l); } catch { /* this page only */ } }
export const nextLook = (l: Look): Look => LOOKS[(LOOKS.indexOf(l) + 1) % LOOKS.length]!;

/** Each stage's own colour (sent, took it, building, merging, live): a colour with a meaning, the same in every look. */
export const STAGE_COLOUR = ["#8a93a6", "#3fb6ff", "#ffcf3a", "#b483ff", "#4ff08f"] as const;
/** A short stage word for a chip: two words at most. */
export function stageShort(st: Stage): string {
  if (st.held) return "held";
  const m = /step (\d+) of (\d+)/.exec(st.words);
  return ["sent", "taken", m ? `building ${m[1]}/${m[2]}` : "building", "merging", "live"][st.stage] ?? "";
}

