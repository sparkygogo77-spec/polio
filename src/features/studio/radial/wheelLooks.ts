/**
 * 🎡 WHEELBACK (J, 12 Dec 2026: "Iterations wanted: 9 attempts, from close to bold"): the nine looks of the one quadrant wheel.
 * A look is data only: the layout, the keys and the settings inside are the same in all of them. `polio.wheel.look` in the
 * browser's storage names the one worn; none named is A, the original.
 */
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
  base,
  { ...base, id: "B", name: "The original, cut square", shape: "square", reach: 120 },
  { ...base, id: "C", name: "A wheel round the wheel", inside: "around", hole: 32, mid: 62, reach: 116 },
  { ...base, id: "D", name: "Dark glass", face: "glass" },
  { ...base, id: "E", name: "A colour for each quarter", face: "quads" },
  { ...base, id: "F", name: "Value ring", rim: true, reach: 128 },
  { ...base, id: "G", name: "Outline only", face: "line", hole: 42, mid: 76 },
  { ...base, id: "H", name: "Molten", face: "molten", hole: 28, mid: 68, reach: 138 },
  { ...base, id: "I", name: "Petals", face: "petals", hole: 34, mid: 76, reach: 142 },
];
export const LOOK_KEY = "polio.wheel.look";
export function wheelLook(): WheelLook {
  let id: string | null = null;
  try { id = globalThis.localStorage?.getItem(LOOK_KEY) ?? null; } catch { /* storage shut */ }
  return WHEEL_LOOKS.find((l) => l.id === id) ?? base;
}
