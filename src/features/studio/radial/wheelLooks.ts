/**
 * 🎡 WHEELBACK (J, 12 Dec 2026: "Iterations wanted: 9 attempts, from close to bold"): the nine looks of the one quadrant wheel.
 * A look is data only: the layout, the keys and the settings inside are the same in all of them. `polio.wheel.look` in the
 * browser's storage names the one worn; none named is E, his 9 ("Love it", 14 Dec); A is off.
 */
import { create } from "zustand";
import type { Quad } from "./wheelLayout";

export interface WheelLook {
  id: string; name: string;
  shape: "round" | "square";
  hole: number; mid: number; reach: number;
  /** Where the wheel inside opens: in the same place, or as a ring round the first one. */ inside: "same" | "around";
  face: "flat" | "glass" | "line" | "quads" | "petals" | "molten";
  words: boolean;
  /** A dial round the rim showing the value of the key under the hand. */ rim?: boolean;
}
const base: WheelLook = { id: "A", name: "The original", shape: "round", hole: 34, mid: 70, reach: 132, inside: "same", face: "flat", words: true };
export const WHEEL_LOOKS: readonly WheelLook[] = [
  { ...base, id: "B", name: "The original, cut square", shape: "square", reach: 120 },
  { ...base, id: "C", name: "A wheel round the wheel", inside: "around", hole: 32, mid: 62, reach: 116 },
  { ...base, id: "D", name: "Dark glass", face: "glass" },
  { ...base, id: "E", name: "A colour for each quarter", face: "quads" },
  { ...base, id: "F", name: "Value ring", rim: true, reach: 128 },
  { ...base, id: "G", name: "Outline only", face: "line", hole: 42, mid: 76 },
  { ...base, id: "H", name: "Molten", face: "molten", hole: 28, mid: 68, reach: 138 },
  { ...base, id: "I", name: "Petals", face: "petals", hole: 34, mid: 76, reach: 142 },
];
/** 🎡 PARTWHEEL (J, 13 Dec: "the orientation being lockable by me"): the way the empty quarter faces, or null for toward the thing. */
const LOCK_KEY = "polio.wheel.lock.v1";
const readLock = (): Quad | null => { try { const v = globalThis.localStorage?.getItem(LOCK_KEY); return v && /^[0-3]$/.test(v) ? (Number(v) as Quad) : null; } catch { return null; } };
export const useWheelSet = create<{ lock: Quad | null }>()(() => ({ lock: readLock() }));
export function setWheelLock(lock: Quad | null) { useWheelSet.setState({ lock }); try { if (lock === null) localStorage.removeItem(LOCK_KEY); else localStorage.setItem(LOCK_KEY, String(lock)); } catch { /* this visit only */ } }
export const LOCK_WORD = ["top right", "bottom right", "bottom left", "top left"] as const;
export const LOOK_KEY = "polio.wheel.look";
export function wheelLook(): WheelLook {
  let id: string | null = null;
  try { id = globalThis.localStorage?.getItem(LOOK_KEY) ?? null; } catch { /* storage shut */ }
  return WHEEL_LOOKS.find((l) => l.id === id) ?? WHEEL_LOOKS.find((l) => l.id === "E")!;
}
