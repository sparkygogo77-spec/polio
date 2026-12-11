#!/usr/bin/env node
/**
 * 🪂 SANDGROUND (🧫 SIMTEST bugs 1, 2, 3, 5), no page: the sandbox's own ground and land code in Node.
 *   A. A body stands on its low parts: a T-rex whose tail is held over a 19-block ledge keeps its feet on the ground
 *      (base: every part counted, the tail on the ledge lifted the whole body 19 blocks).
 *   B. Its feet are measured against the ground under them, not under its middle (base: a slope read as floating).
 *   C. A creature is set down where its whole body has room on even ground, all of it on the land (base: the nearest
 *      dry spot, beside a cliff).
 *   D. Nobody leaves the land: a spot is pulled back onto it with the body's radius kept off the edge.
 *   E. A giant gets room: Godzilla's radius 41 needs the endless world drawn at least 246 blocks across (base: 160).
 *
 *   node tests/sandground.mjs
 */
import "./lib/node-ts.mjs";
import * as THREE from "three";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
globalThis.self = globalThis;
const G = await import("../src/features/creatures/guest.ts");
const W = await import("../src/features/world/world.ts");

/* A T-rex of boxes: two feet on the ground (y 0 to 1), a body high up, a long tail out behind at x 10 to 20. */
const rex = () => {
  const root = new THREE.Group(), body = new THREE.Group();
  body.name = "trex_body"; root.add(body);
  const box = (name, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()); m.name = name; m.position.set(x, y, z); body.add(m); };
  box("trex_foot_L", 1.5, 1, 2, -1, 0.5, 0); box("trex_foot_R", 1.5, 1, 2, 1, 0.5, 0);
  box("trex_leg_L", 1.5, 6, 2, -1, 4, 0); box("trex_leg_R", 1.5, 6, 2, 1, 4, 0);
  box("trex_torso", 5, 5, 8, 0, 9, 0); box("trex_tail", 10, 2, 2, 15, 10, 0);
  return { root, body };
};
/* the ground: 0, and a ledge 19 blocks up from x 12 on (under the tail only) */
const ledge = (x) => (x >= 12 ? 19 : 0);
const ground = (x, z) => ledge(x);

/* A */
{
  const { root, body } = rex();
  const gap = G.contactGap(root, body, [], ground);
  check("A. a T-rex with its tail over a 19-block ledge stands on its feet: the gap is its feet's, 0 (not the tail on the ledge)",
    gap !== null && Math.abs(gap) < 0.01, `contact gap ${gap}`);
}

/* B */
{
  const { root, body } = rex();
  root.position.y = 3; /* on a rise of 3 under its feet, its middle over a dip */
  const rise = (x, z) => (Math.abs(x) <= 2 ? 3 : 0);
  const f = G.standGap(root, body, [], rise);
  check("B. its feet are measured against the ground under them (0 on a rise), not under its middle", f === 0, `stand gap ${f}`);
}

/* C */
{
  /* a cliff: ground 0 for x < 10, a wall 20 up past it; land 0..100 square round the middle */
  const world = { heightAt: (x, z) => (x > 10 ? 20 : 0) + (z > 30 ? 6 : 0), waterAt: () => null };
  const land = { x0: -100, z0: -100, x1: 100, z1: 100 };
  const at = W.nearestRoom(world, 8, 0, 8, { land });
  const rough = at ? W.roughness(world.heightAt, at[0], at[1], 8) : null;
  const edge = W.nearestRoom(world, -98, 0, 8, { land });
  check("C. a body of radius 8 beside a cliff is set down where all of it stands on even ground, all of it on the land",
    !!at && rough <= W.roomRough(8) && !!edge && edge[0] >= -92,
    `at ${at} (roughness ${rough}) · asked at the edge: ${edge}`);
}

/* D */
{
  const land = { x0: -80, z0: -80, x1: 80, z1: 80 };
  const [x, z] = W.keepOnLand(land, 115.6, -103, 18);
  const tiny = W.keepOnLand({ x0: 0, z0: 0, x1: 10, z1: 10 }, 50, 50, 41);
  check("D. nobody leaves the land: a spot past the edge comes back with the body's radius kept off it (a land too small: its middle)",
    x === 62 && z === -62 && W.onLand(land, 62, -62, 18) && !W.onLand(land, 115.6, 0, 18) && tiny[0] === 5 && tiny[1] === 5 && W.onLand(null, 1e6, 1e6, 1),
    `T-rex at 115.6, -103 → ${x}, ${z} · small land → ${tiny}`);
}

/* E */
{
  const n = W.roomFor(41.2), across = (n * 2 + 1) * 32, small = W.roomFor(2), mid = W.roomFor(18.5);
  check("E. a giant gets room: Godzilla's radius 41 → the world at least six radii across; small creatures keep the 160-block world",
    across >= 6 * 41.2 && small === 1 && (mid * 2 + 1) * 32 >= 6 * 18.5 && W.roomFor(1000) === 12,
    `Godzilla: ${n} chunks out, ${across} blocks · T-rex: ${mid} · croc: ${small}`);
}

process.exit(done());
