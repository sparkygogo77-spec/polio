/**
 * 🎭 DOOMSKIN: where everything sits on a Minecraft skin (64 x 64). Plain data and sums, no imports, so the Builder, the
 * designs' maker (`make/`) and a Node test all read the same map.
 *
 * Sides are named from the wearer: `right` is the wearer's right hand side. The wearer faces +z, their right is -x.
 */
export const SIZE = 64;
export type PartId = "head" | "body" | "rightArm" | "leftArm" | "rightLeg" | "leftLeg";
export type Layer = "base" | "over";
export type Side = "right" | "front" | "left" | "back" | "top" | "bottom";
export const SIDES: Side[] = ["right", "front", "left", "back", "top", "bottom"];

export interface PartDef { id: PartId; name: string; over: string; size: [number, number, number]; base: [number, number]; overAt: [number, number]; /** middle of the part, in skin pixels from the feet */ at: [number, number, number]; pivot: [number, number, number]; grow: number }

const P = (id: PartId, name: string, over: string, size: PartDef["size"], base: PartDef["base"], overAt: PartDef["overAt"], at: PartDef["at"], pivot: PartDef["pivot"], grow = 0.25): PartDef => ({ id, name, over, size, base, overAt, at, pivot, grow });

/** Slim arms are 3 wide instead of 4 and sit half a pixel closer. */
export function parts(slim = false): PartDef[] {
  const w = slim ? 3 : 4, x = slim ? 5.5 : 6;
  return [
    P("head", "Head", "Hood", [8, 8, 8], [0, 0], [32, 0], [0, 28, 0], [0, 24, 0], 0.5),
    P("body", "Body", "Jacket", [8, 12, 4], [16, 16], [16, 32], [0, 18, 0], [0, 24, 0]),
    P("rightArm", "Right arm", "Right sleeve", [w, 12, 4], [40, 16], [40, 32], [-x, 18, 0], [-5, 22, 0]),
    P("leftArm", "Left arm", "Left sleeve", [w, 12, 4], [32, 48], [48, 48], [x, 18, 0], [5, 22, 0]),
    P("rightLeg", "Right leg", "Right trouser", [4, 12, 4], [0, 16], [0, 32], [-2, 6, 0], [-2, 12, 0]),
    P("leftLeg", "Left leg", "Left trouser", [4, 12, 4], [16, 48], [0, 48], [2, 6, 0], [2, 12, 0]),
  ];
}

export interface Rect { x: number; y: number; w: number; h: number }
/** The rectangle a side of a w x h x d box takes when its net starts at (u, v). */
export function netRect(u: number, v: number, [w, h, d]: [number, number, number], side: Side): Rect {
  switch (side) {
    case "right": return { x: u, y: v + d, w: d, h };
    case "front": return { x: u + d, y: v + d, w, h };
    case "left": return { x: u + d + w, y: v + d, w: d, h };
    case "back": return { x: u + d * 2 + w, y: v + d, w, h };
    case "top": return { x: u + d, y: v, w, h: d };
    case "bottom": return { x: u + d + w, y: v, w, h: d };
  }
}
export function rectOf(part: PartDef, layer: Layer, side: Side): Rect {
  const [u, v] = layer === "base" ? part.base : part.overAt;
  return netRect(u, v, part.size, side);
}

export interface Spot { part: PartDef; layer: Layer; side: Side; /** pixel inside that side */ x: number; y: number; rect: Rect }
/** Which part, layer and side owns a pixel of the file, or null where the game never looks. */
export function spotAt(px: number, py: number, slim = false): Spot | null {
  for (const part of parts(slim)) for (const layer of ["base", "over"] as Layer[]) for (const side of SIDES) {
    const r = rectOf(part, layer, side);
    if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) return { part, layer, side, x: px - r.x, y: py - r.y, rect: r };
  }
  return null;
}

const OTHER: Record<PartId, PartId> = { head: "head", body: "body", rightArm: "leftArm", leftArm: "rightArm", rightLeg: "leftLeg", leftLeg: "rightLeg" };
/** The same spot on the wearer's other half (for painting both halves at once). */
export function mirrorOf(px: number, py: number, slim = false): [number, number] | null {
  const s = spotAt(px, py, slim);
  if (!s) return null;
  const to = parts(slim).find((p) => p.id === OTHER[s.part.id])!;
  const side: Side = s.side === "left" ? "right" : s.side === "right" ? "left" : s.side;
  const r = rectOf(to, s.layer, side);
  return [r.x + (r.w - 1 - s.x), r.y + s.y];
}
