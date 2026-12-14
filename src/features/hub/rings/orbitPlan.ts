/**
 * 🏠 HOMEFLOAT (J, 13 Dec 2026: "when I click on new in the center the options spread out smoothly and slow down into
 * orbit but all the options should be aligned in orbits so the options arent mixed around all the time"). Pure: each
 * thing he can make has one orbit and one place on it, written down here; nothing sorts them. Every orbit turns at the
 * same speed, so places never drift into each other.
 */
export const NEW_ORBITS: readonly { name: string; ids: readonly string[] }[] = [
  { name: "Living things", ids: ["mob", "model", "animation", "texture"] },
  { name: "The game", ids: ["item", "world", "sound", "settings"] },
  { name: "Screens and effects", ids: ["site", "menu", "graphics", "poster", "music"] },
];
/** Seconds the spread takes, the turn it makes on the way out, and the calm turn after (radians a second). */
export const SPREAD = 1.5, SWEEP = 2.1, DRIFT = 0.035;
const START = [-Math.PI / 2, -Math.PI / 4, -Math.PI / 2 + 0.3];

export function orbitOf(id: string): { ring: number; slot: number } | null {
  for (let ring = 0; ring < NEW_ORBITS.length; ring++) { const slot = NEW_ORBITS[ring]!.ids.indexOf(id); if (slot >= 0) return { ring, slot }; }
  return null;
}
/** Share of the box's half size an orbit reaches. */
export const reach = (ring: number) => [0.38, 0.68, 0.98][ring] ?? 1;
/** Where a choice is `t` seconds after New was pressed: `out` 0 (on New) to 1 (on its orbit), and its angle. */
export function choiceAt(id: string, t: number): { out: number; angle: number; ring: number } | null {
  const o = orbitOf(id);
  if (!o) return null;
  const k = Math.min(1, Math.max(0, t) / SPREAD), out = 1 - (1 - k) ** 4;
  const home = START[o.ring]! + (o.slot / NEW_ORBITS[o.ring]!.ids.length) * Math.PI * 2;
  return { ring: o.ring, out, angle: home - SWEEP * (1 - out) + DRIFT * Math.max(0, t) };
}
