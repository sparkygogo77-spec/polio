/**
 * 🕷 SPIDERBOX courses (J, 29 Nov 2026, 22:59: "I want more intricate testing structures for every model … a deep
 * tunnel with very difficult terrain"). Each course is its own world of rock boxes with its own situation spots, start
 * points and camera; the sandbox switches between them (the room stays the first).
 *
 * Import-free except types (Node runs it in tests/spiderbox-courses.mjs).
 */
import type { Box, Course, Vec } from "./brain";

const B = (min: Vec, max: Vec, kind: Box["kind"] = "rock"): Box => ({ min, max, kind });
/** A seeded random, so a course is the same every time it is built. */
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/**
 * The deep tunnel: 140 blocks long, 50 deep, 10 wide, on two levels.
 * Entrance → a staircase down → a chasm 40 deep crossed by a beam one block wide → a crawl under a low ceiling full of
 * stalactites → a shaft 36 deep → the bottom tunnel: rubble on floor and walls, an overhang, a crevice 3 wide (the
 * spider spans 8), and a climb up broken steps into a pocket at the far end.
 */
export function tunnel(): Course {
  const r = rng(29);
  const boxes: Box[] = [
    /* the two long side walls (z) and the end caps (x) */
    B([-72, -44, -7], [72, 12, -5]), B([-72, -44, 5], [72, 12, 7]),
    B([-72, -44, -7], [-70, 12, 7]), B([70, -44, -7], [72, 12, 7]),
    /* the top: open above the entrance, stairs and chasm; solid rock over the crawl, the shaft and the bottom tunnel */
    B([-70, 10, -5], [-18, 12, 5]), B([-18, -4, -5], [3, 12, 5]), B([3, -31, -5], [50, 12, 5]), B([50, -22, -5], [70, 12, 5]),
    /* entrance floor and the staircase down (five steps of 2) */
    B([-70, -44, -5], [-45, 0, 5]),
    ...[0, 1, 2, 3, 4].map((i) => B([-45 + i * 3, -44, -5], [-42 + i * 3, -2 - i * 2, 5])),
    /* the chasm's far lip: the crawl's floor, a slab over the bottom tunnel */
    B([-18, -31, -5], [-5, -10, 5]),
    /* the beam across the chasm (one block wide) */
    B([-30, -11, -0.5], [-18, -10, 0.5], "ledge"),
    /* the bottom tunnel's floor, and the broken steps up into the end pocket */
    B([-30, -44, -5], [50, -40, 5]),
    B([50, -44, -5], [55, -37, 5]), B([55, -44, -5], [60, -34, 5]), B([60, -44, -5], [65, -30, 5]), B([65, -44, -5], [70, -26, 5]),
    /* the crevice: the walls close in to 3 wide */
    B([25, -40, -5], [35, -31, -1.5]), B([25, -40, 1.5], [35, -31, 5]),
    /* an overhang shelf on the back wall */
    B([10, -36, -5], [18, -35, -2], "ledge"),
  ];
  /* stalactites in the crawl */
  for (let i = 0; i < 9; i++) { const x = -17 + r() * 11, w = 1 + Math.floor(r() * 2), z = -4 + r() * 7, d = 1.5 + r() * 2.5; boxes.push(B([x, -4 - d, z], [x + w, -4, z + w], "pillar")); }
  /* rubble on the bottom tunnel's floor and walls */
  for (let i = 0; i < 30; i++) {
    const x = -28 + r() * 76;
    if (x > 24 && x < 36) continue;
    const w = 1 + Math.floor(r() * 4), h = 1 + Math.floor(r() * 3), onWall = r() < 0.3;
    if (onWall) { const z = r() < 0.5 ? -5 : 5 - 1.5, y = -39 + r() * 5; boxes.push(B([x, y, z], [x + w, Math.min(-33, y + h), z + 1.5])); }
    else { const z = -4.5 + r() * (9 - w); boxes.push(B([x, -40, z], [x + w, -40 + h, z + Math.min(w, 3)])); }
  }
  return {
    id: "tunnel", label: "Deep tunnel", what: "140 long, 50 deep: stairs, a chasm with a one-block beam, a crawl under stalactites, a 36-deep shaft, rubble, a crevice 3 wide, broken steps up.",
    boxes, inner: { min: [-70, -40, -5], max: [70, 10, 5] }, start: [-62, 0, 0], player: [-66, 0, 2], yaw: -Math.PI / 2,
    view: { pos: [-10, -5, 95], target: [0, -18, 0] },
    spots: [
      { id: "top", label: "At the top", what: "At the entrance; the target is in the pocket at the far bottom end. Stairs, chasm or shaft?", pos: [-62, 0, 0], n: [0, 1, 0], face: [1, 0, 0], marker: [67, -26, 0] },
      { id: "beam", label: "On the beam", what: "Halfway across the one-block beam over the 30-deep chasm; the target is back at the entrance.", pos: [-24, -10, 0], n: [0, 1, 0], face: [-1, 0, 0], marker: [-62, 0, 0] },
      { id: "crawl", label: "In the crawl", what: "Under the stalactites; the target is straight below in the bottom tunnel. Through the shaft or back over the chasm?", pos: [-12, -10, 0], n: [0, 1, 0], face: [1, 0, 0], marker: [-10, -40, 0] },
      { id: "shaft", label: "In the shaft", what: "Halfway down the shaft wall; the target is past the rubble and the crevice.", pos: [3, -22, 0], n: [-1, 0, 0], face: [0, -1, 0], marker: [44, -40, 0] },
      { id: "roof", label: "Under the roof", what: "Upside down on the bottom tunnel's roof above the rubble; the target is on the floor ahead.", pos: [12, -31, 0], n: [0, -1, 0], face: [1, 0, 0], marker: [16, -40, -2] },
    ],
  };
}

/**
 * The gauntlet: test structures for any model, in a row along one hall: steps rising 1 to 6 blocks, gaps 2 to 14
 * wide, beams 3, 2 and 1 wide over a pit, a sheer wall 12 high, an overhang to hang under, and a cage of pillars.
 */
export function gauntlet(): Course {
  const boxes: Box[] = [
    B([-62, -12, -14], [62, 26, -12]), B([-62, -12, 12], [62, 26, 14]), B([-62, -12, -14], [-60, 26, 14]), B([60, -12, -14], [62, 26, 14]),
    B([-60, 24, -12], [60, 26, 12]),
    /* floor, broken by the gaps and the beam pit */
    B([-60, -12, -12], [-8, 0, 12]), B([44, -12, -12], [60, 0, 12]),
  ];
  /* steps rising 1..6 (x -56..-38) */
  for (let i = 0; i < 6; i++) boxes.push(B([-56 + i * 3, 0, -12], [-53 + i * 3, i + 1, -4]));
  /* gaps 2, 4, 7, 10, 14 wide between floor islands (x -8..34) */
  let x = -8;
  for (const g of [2, 4, 7, 10, 14]) { x += g; boxes.push(B([x, -12, -12], [x + 3, 0, 12])); x += 3; }
  /* the pit under the gaps, and beams 3, 2, 1 wide over it near the back (z 6..12) */
  boxes.push(B([-8, -14, -12], [44, -12, 12]));
  boxes.push(B([-8, -1, 5], [44, 0, 8], "ledge"), B([-8, -1, 9], [44, 0, 11], "ledge"), B([-8, -1, -11], [44, 0, -10], "ledge"));
  /* a sheer wall 12 high, and an overhang 14 up */
  boxes.push(B([48, 0, -12], [50, 12, 4]), B([30, 14, -12], [44, 15, -2], "ledge"));
  /* a cage of pillars (2 apart) near the start */
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) boxes.push(B([-36 + i * 3, 0, 3 + j * 3], [-35 + i * 3, 8, 4 + j * 3], "pillar"));
  return {
    id: "gauntlet", label: "Gauntlet", what: "Structures for any model: steps 1-6 high, gaps 2-14 wide, beams 3, 2 and 1 wide over a pit, a 12-high wall, an overhang, a cage of pillars.",
    boxes, inner: { min: [-60, -12, -12], max: [60, 24, 12] }, start: [-50, 0, 6], player: [-56, 0, 8], yaw: -Math.PI / 2,
    view: { pos: [0, 45, 55], target: [0, 0, 0] },
    spots: [
      { id: "steps", label: "Up the steps", what: "At the foot of the steps; the target on the top one, 6 high.", pos: [-58, 0, -8], n: [0, 1, 0], face: [1, 0, 0], marker: [-39, 6, -8] },
      { id: "gaps", label: "The gaps", what: "Before the first gap; the target past the 14-wide one.", pos: [-12, 0, 0], n: [0, 1, 0], face: [1, 0, 0], marker: [50, 0, 0] },
      { id: "beam1", label: "The thin beam", what: "On the one-block beam; the target at its far end.", pos: [-6, 0, -10.5], n: [0, 1, 0], face: [1, 0, 0], marker: [42, 0, -10.5] },
      { id: "wall", label: "The sheer wall", what: "Before the 12-high wall; the target on top of it.", pos: [45, 0, 0], n: [0, 1, 0], face: [1, 0, 0], marker: [49, 12, -4] },
      { id: "cage", label: "In the cage", what: "Inside the pillar cage (2 apart); the target outside it.", pos: [-32, 0, 7], n: [0, 1, 0], face: [1, 0, 0], marker: [-20, 0, -6] },
    ],
  };
}
export const COURSES = [tunnel, gauntlet];
