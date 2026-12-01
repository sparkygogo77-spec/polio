#!/usr/bin/env node
/**
 * 🕳 SIMROOM part 2 (J, 1 Dec 2026: "give me a big generated cave"): the cave course, no server.
 *
 *   node tests/simroom-cave.mjs
 *
 * Red on base: there is no src/features/creatures/cave.ts.
 */
import { checker } from "./header-lib.mjs";
import { cave, CAVE } from "../src/features/creatures/cave.ts";
import { solidAt, world, step, walkPlayer, enter, situation } from "../src/features/creatures/brain.ts";

const { check, done } = checker();
const t0 = performance.now();
const a = cave(42);
const ms = performance.now() - t0;
const b = cave(42), c = cave(43);
const sig = (k) => `${k.boxes.length}:${k.boxes.slice(0, 50).map((x) => x.min.join(",") + x.max.join(",")).join("|")}`;
check("1. A seed gives the same cave; another seed another", sig(a) === sig(b) && sig(a) !== sig(c), `${a.boxes.length} / ${c.boxes.length} boxes`);
check("2. It is big (160 × 64 × 128) and built fast enough to open at once", CAVE.size.join(",") === "160,64,128" && ms < 2500, `${ms.toFixed(0)} ms, ${a.boxes.length} boxes`);

/* How much is open: sample the grid. */
let air = 0, all = 0;
for (let x = -78; x < 78; x += 2) for (let y = -38; y < 22; y += 2) for (let z = -62; z < 62; z += 2) { all++; if (!solidAt(a.boxes, [x + 0.5, y + 0.5, z + 0.5])) air++; }
check("3. Carved out: chambers and tunnels, not a solid block nor a hollow one", air / all > 0.06 && air / all < 0.5, `${(100 * air / all).toFixed(1)}% air`);

const free = (p) => !solidAt(a.boxes, [p[0], p[1] + 0.5, p[2]]);
const ground = (p, n) => !!solidAt(a.boxes, [p[0] - n[0] * 0.5, p[1] - n[1] * 0.5, p[2] - n[2] * 0.5]);
check("4. The start, your door and the camera are in the open", free(a.start) && free(a.player) && !solidAt(a.boxes, a.view.pos), JSON.stringify({ start: a.start, player: a.player, cam: a.view.pos }));
const bad = a.spots.filter((s) => !free(s.n[1] < 0 ? [s.pos[0], s.pos[1] - 1.5, s.pos[2]] : s.pos) || !ground(s.pos, s.n));
check("5. Hall, ledge, roof, shaft and tunnel spots: each in the open on its surface", a.spots.map((s) => s.id).join(",") === "hall,ledge,roof,shaft,tunnel" && !bad.length, bad.map((s) => `${s.id} ${s.pos}`).join(" "));
check("6. A roof over the hall (for webs) and lamps in the chambers", a.spots.find((s) => s.id === "roof").n[1] === -1 && (a.lamps?.length ?? 0) >= 6, String(a.lamps?.length));

/* The brain and Play walk it: a spider placed on each spot keeps going for 6 s without falling out of the cave. */
const w = world(5, a);
const sx = performance.now();
let lost = [];
for (const s of a.spots) {
  situation(w, s.id, w.creatures[0]);
  for (let i = 0; i < 120; i++) step(w, 0.05);
  const p = w.creatures[0].pos;
  if (p[1] < CAVE.min[1] || p[1] > CAVE.min[1] + CAVE.size[1] || !Number.isFinite(p[0])) lost.push(s.id);
}
const per = (performance.now() - sx) / (a.spots.length * 120);
check("7. The spider walks it from every spot and stays inside, at a cheap step", !lost.length && per < 8, `lost: ${lost.join(",") || "none"}, ${per.toFixed(2)} ms a step`);
enter(w);
const y0 = w.player.pos[1];
for (let i = 0; i < 40; i++) walkPlayer(w, { f: 1, r: 0, jump: false, sprint: false }, 0.05);
check("8. You stand on the hall's floor and walk (Play physics)", w.player.onGround !== undefined && Math.abs(w.player.pos[1] - y0) < 3, JSON.stringify(w.player.pos.map((v) => +v.toFixed(1))));
done();
