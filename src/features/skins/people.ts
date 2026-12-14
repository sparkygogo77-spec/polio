/**
 * 🎭 SKINFIT (J, 12 Dec 2026: "views of steve or a villager skinned player"): the two plain people, painted here pixel by
 * pixel (our own pictures of them, not the game's files). Pure sums, so `make/people.mjs` writes the files the editor opens
 * and the stage paints the same man before any file has loaded.
 */
import { SIZE, parts, rectOf, type Layer, type PartId, type Side } from "./layout.ts";
import { rgb, type Px } from "./pixels.ts";

export type PersonId = "steve" | "villager";
export const PEOPLE: { id: PersonId; name: string; why: string; /** his nose stands off his face */ nose?: string }[] = [
  { id: "steve", name: "Steve", why: "The plain player: teal shirt, blue trousers." },
  { id: "villager", name: "Villager", why: "A villager's brown robe, one long brow and the nose, on a player's body.", nose: "#a87658" },
];

/** A painter on one skin: every block of colour gets a little grain, the same each time. */
function painter() {
  const b = new Uint8ClampedArray(SIZE * SIZE * 4), all = parts();
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const box = (id: PartId, layer: Layer, side: Side, x: number, y: number, w: number, h: number, c: string, grain = 0.07) => {
    const r = rectOf(all.find((p) => p.id === id)!, layer, side), [R, G, B] = rgb(c);
    for (let j = Math.max(0, y); j < Math.min(r.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(r.w, x + w); i++) {
      const k = 1 + (rnd() - 0.5) * 2 * grain;
      b.set([R * k, G * k, B * k, 255], ((r.y + j) * SIZE + r.x + i) * 4);
    }
  };
  /** Every side of a part; `rows` from the top of its four standing sides. */
  const wrap = (id: PartId, layer: Layer, y: number, h: number, c: string, grain?: number) => { for (const s of ["right", "front", "left", "back"] as Side[]) box(id, layer, s, 0, y, 8, h, c, grain); };
  const cap = (id: PartId, layer: Layer, side: "top" | "bottom", c: string) => box(id, layer, side, 0, 0, 8, 8, c);
  return { b, box, wrap, cap };
}

function steve(): Px {
  const { b, box, wrap, cap } = painter(), SKIN = "#bd8a6c", HAIR = "#3a2614", SHIRT = "#0f9a9a", DARK = "#0b7f80", JEAN = "#413a8c", SHOE = "#6b6b6f";
  wrap("head", "base", 0, 8, SKIN); cap("head", "base", "top", HAIR); cap("head", "base", "bottom", "#9c6f55");
  wrap("head", "base", 0, 2, HAIR); box("head", "base", "back", 0, 0, 8, 6, HAIR);
  for (const s of ["right", "left"] as Side[]) { box("head", "base", s, 0, 0, 8, 3, HAIR); box("head", "base", s, s === "right" ? 0 : 4, 3, 4, 2, HAIR); }
  box("head", "base", "front", 0, 2, 1, 1, HAIR); box("head", "base", "front", 7, 2, 1, 1, HAIR);
  box("head", "base", "front", 1, 4, 1, 1, "#f5f5f5", 0); box("head", "base", "front", 6, 4, 1, 1, "#f5f5f5", 0);
  box("head", "base", "front", 2, 4, 1, 1, "#4b3fa6", 0); box("head", "base", "front", 5, 4, 1, 1, "#4b3fa6", 0);
  box("head", "base", "front", 3, 5, 2, 1, "#9b6a50"); box("head", "base", "front", 2, 6, 4, 1, "#6e3f2c"); box("head", "base", "front", 3, 6, 2, 1, "#8a4b3a");
  wrap("body", "base", 0, 12, SHIRT); cap("body", "base", "top", SHIRT); cap("body", "base", "bottom", JEAN); wrap("body", "base", 11, 1, DARK);
  box("body", "base", "front", 2, 0, 4, 1, SKIN); box("body", "base", "front", 3, 1, 2, 1, SKIN);
  for (const a of ["rightArm", "leftArm"] as PartId[]) { wrap(a, "base", 0, 12, SKIN); wrap(a, "base", 0, 4, SHIRT); wrap(a, "base", 3, 1, DARK); cap(a, "base", "top", SHIRT); cap(a, "base", "bottom", "#a9795d"); }
  for (const l of ["rightLeg", "leftLeg"] as PartId[]) { wrap(l, "base", 0, 12, JEAN); wrap(l, "base", 10, 2, SHOE); cap(l, "base", "top", JEAN); cap(l, "base", "bottom", "#55555a"); }
  return b;
}

function villager(): Px {
  const { b, box, wrap, cap } = painter(), SKIN = "#bd8b6d", ROBE = "#6b4a33", TRIM = "#4f3524", BELT = "#8b6a4c", LEG = "#5a4a3c";
  wrap("head", "base", 0, 8, SKIN, 0.05); cap("head", "base", "top", SKIN); cap("head", "base", "bottom", "#9c6f55");
  box("head", "base", "front", 1, 2, 6, 1, "#4a2f20");
  for (const [x, c] of [[1, "#f4f4f4"], [6, "#f4f4f4"], [2, "#2f7d3a"], [5, "#2f7d3a"]] as const) box("head", "base", "front", x, 3, 1, 1, c, 0);
  box("head", "base", "front", 3, 3, 2, 3, "#a87658"); box("head", "base", "front", 2, 7, 4, 1, "#8f5f48");
  wrap("body", "base", 0, 12, ROBE); cap("body", "base", "top", ROBE); cap("body", "base", "bottom", TRIM);
  box("body", "base", "front", 3, 0, 2, 12, TRIM); wrap("body", "base", 8, 1, BELT); box("body", "base", "front", 3, 8, 2, 1, "#c9a36a"); wrap("body", "base", 11, 1, TRIM);
  for (const a of ["rightArm", "leftArm"] as PartId[]) { wrap(a, "base", 0, 12, ROBE); wrap(a, "base", 8, 1, TRIM); wrap(a, "base", 9, 3, SKIN, 0.05); cap(a, "base", "top", ROBE); cap(a, "base", "bottom", "#a9795d"); }
  for (const l of ["rightLeg", "leftLeg"] as PartId[]) { wrap(l, "base", 0, 12, LEG); wrap(l, "base", 0, 6, ROBE); wrap(l, "base", 5, 1, TRIM); wrap(l, "base", 10, 2, "#2e2620"); cap(l, "base", "top", ROBE); cap(l, "base", "bottom", "#2e2620"); }
  return b;
}
export const paintPerson = (id: PersonId): Px => (id === "steve" ? steve() : villager());
