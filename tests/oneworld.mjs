#!/usr/bin/env node
/**
 * 🌍 ONEWORLD phase 1 (FABLEVIEW: "four terrain generators, three walk-and-fly controllers"). No server:
 *   - one `World` (src/features/world/world.ts): the same seed and place give the same heights and water through it as
 *     base's own generators gave (200 points each: the sea and land worlds from base's terrain.ts, a seeded biome place
 *     from base's biomegen.ts + place.ts, read straight out of git at the merge base);
 *   - its blocks agree with its heights (solid under the top, air over it, water under the water's top);
 *   - one player (src/features/world/player.ts): stands on heightAt with its eyes 1.62 up, floats in deep water
 *     (swimming), Space twice flies and twice again walks; one Space on the ground jumps;
 *   - the drawers share one mesher (no CROSS of their own), the stage hands the flyer its World, models/fly.ts keeps no
 *     double-Space of its own, Held in a sandbox walks the one player there (the old Held behind Old world).
 * Red on base: no world/world.ts.
 *
 *   node tests/oneworld.mjs
 */
import { withParts } from "./stagesplit-src.mjs";
import { execSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
const read = (p) => readFileSync(new URL(p, ROOT), "utf8");
const has = existsSync(new URL("src/features/world/world.ts", ROOT)) && existsSync(new URL("src/features/world/player.ts", ROOT));
check("1. There is one World and one Player (src/features/world/world.ts, player.ts)", has);
if (!has) process.exit(done());

const W = await import(new URL("src/features/world/world.ts", ROOT).href);
const { Player, EYE } = await import(new URL("src/features/world/player.ts", ROOT).href);
const { Place, isTrunk } = await import(new URL("src/features/creatures/place.ts", ROOT).href);

/* base's generators, as they were before this branch (the merge base with the live base branch) */
const cwd = fileURLToPath(ROOT);
let base = "HEAD";
try { base = execSync("git merge-base HEAD origin/claude/template-ui-website-builder-11bfgl", { cwd }).toString().trim(); } catch { /* no remote: HEAD */ }
const tmp = mkdtempSync(join(tmpdir(), "oneworld-"));
const old = (p, name) => { const f = join(tmp, name); writeFileSync(f, execSync(`git show ${base}:${p}`, { cwd, maxBuffer: 64 << 20 })); return import(pathToFileURL(f).href); };
const T0 = await old("src/features/creatures/terrain.ts", "terrain.ts");
await old("src/features/creatures/place.ts", "place.ts");
const P0 = await import(pathToFileURL(join(tmp, "place.ts")).href);
const B0 = await old("src/features/creatures/biomegen.ts", "biomegen.ts");
/* 🌫 SANDREAL2 made the land roll as the game's plains do (J: "make it 1 to 1"): the land world is held to this
   checkout's terrain.ts (World must still give exactly what it gives); the sea is still held to base's. */
const TNOW = await import(new URL("src/features/creatures/terrain.ts", ROOT).href);

let r = 12345;
const rnd = () => { r = (Math.imul(r, 1103515245) + 12345) >>> 0; return r / 4294967296; };
const pts = (n, span) => Array.from({ length: n }, () => [(rnd() - 0.5) * span, (rnd() - 0.5) * span]);

for (const [ground, seed] of [["sea", 5], ["land", 5], ["land", 77]]) {
  const w = W.genWorld(ground, seed);
  let bad = 0, wet = 0, first = "";
  for (const [x, z] of pts(200, 600)) {
    const T1 = ground === "land" ? TNOW : T0;
    const a = w.heightAt(x, z), b = T1.heightAt(ground, Math.floor(x), Math.floor(z), seed);
    const wa = w.waterAt(x, z), wb = T1.waterAt(ground, x, z, seed);
    if (wa !== null) wet++;
    if (a !== b || wa !== wb) { bad++; first ||= `${x.toFixed(1)},${z.toFixed(1)}: ${a}/${b} water ${wa}/${wb}`; }
  }
  check(`2. ${ground} world (seed ${seed}): 200 heights and waters through World match ${ground === "land" ? "terrain.ts" : "base's terrain.ts"}`, bad === 0, bad ? `${bad} differ, first ${first}` : `${wet} of 200 wet`);
}

const gp = B0.generatePlace(4242, 300, -180, 64);
const place = new Place(gp, gp.cells), oldPlace = new P0.Place(gp, gp.cells);
const pw = W.placeWorld(place, 4242);
{
  let bad = 0, first = "";
  for (const [x, z] of pts(200, 60)) {
    const a = pw.heightAt(x, z), b = oldPlace.groundAt(x, z), wa = pw.waterAt(x, z), wb = oldPlace.waterAt(x, z);
    if (a !== b || wa !== wb) { bad++; first ||= `${x.toFixed(1)},${z.toFixed(1)}: ${a}/${b} water ${wa}/${wb}`; }
  }
  check("3. A seeded biome place (base's biomegen): 200 heights and waters through World match base's Place", bad === 0, bad ? `${bad} differ, first ${first}` : `place ${pw.place}, ${pw.bounds.maxX - pw.bounds.minX} across`);
}

{
  let bad = 0, first = "";
  for (const w of [W.genWorld("sea", 5), W.genWorld("land", 5), pw]) for (const [x, z] of pts(60, w === pw ? 50 : 300)) {
    const h = w.heightAt(x, z), t = w.waterAt(x, z);
    /* mobmass ("trunks are not ground"): a place's height skips tree trunks, so a trunk may stand solid over the top. */
    const trunk = w === pw && isTrunk(place.name(Math.floor(x) + place.ox, h - place.yOf(0), Math.floor(z) + place.oz));
    const ok = w.solid(x, h - 0.5, z) && (trunk || !w.solid(x, h + 0.5, z)) && w.fillAt(x, h - 0.5, z) === "solid"
      && (t === null || t <= h || w.fillAt(x, h + 0.5, z) === "water" || w.fillAt(x, h + 0.5, z) === "plant" || trunk);
    if (!ok) { bad++; first ||= `${w.kind} ${x.toFixed(1)},${z.toFixed(1)} h ${h} water ${t} fill over ${w.fillAt(x, h + 0.5, z)}`; }
  }
  check("4. Blocks agree with heights: solid under the top, open over it, water under the water's top", bad === 0, first);
}

/* the one player */
const land = W.genWorld("land", 5);
const p = new Player();
const [dx, dz] = land.nearestDry(3, 3);
p.place(dx, land.heightAt(dx, dz) + 10, dz);
p.setMode("walk");
for (let i = 0; i < 200; i++) p.step(1 / 60, land);
check("5. The player stands on heightAt with its eyes 1.62 up", p.onGround && Math.abs(p.y - (land.heightAt(p.x, p.z) + EYE)) < 1e-6, `y ${p.y.toFixed(3)} ground ${land.heightAt(p.x, p.z)}`);
p.held = new Set(["KeyW"]);
let floating = 0;
/* On rolling land the box (0.6 across) may stand on the edge of a higher block, as in the game: its feet on the top of
   one of the columns under its box. Stepping off a block it settles down over a few frames (Play's step down): that
   is not floating; held over the ground for more than 4 frames in a row is. */
const under = (x, z) => [-0.3, 0.3].flatMap((a) => [-0.3, 0.3].map((b) => land.heightAt(x + a * 0.999, z + b * 0.999)));
let run = 0;
for (let i = 0; i < 240; i++) { p.step(1 / 60, land); const off = p.onGround && !under(p.x, p.z).some((h) => Math.abs(p.y - (h + EYE)) < 1e-3) && !p.swimming; run = off ? run + 1 : 0; if (run > 4) floating++; }
p.held = new Set();
check("6. Walking 4 s over hills it never floats over the ground (eyes 1.62 over heightAt every step)", floating === 0 && p.moved > 10, `moved ${p.moved.toFixed(1)}, off ${floating}`);

const sea = W.genWorld("sea", 5);
const deep = sea.nearestWater(0, 0, 6);
p.place(deep[0], 5, deep[1]);
p.setMode("walk");
for (let i = 0; i < 300; i++) p.step(1 / 60, sea);
const top = sea.waterAt(p.x, p.z);
/* 🏊 SAMEFEEL2 (J: "I cant swim and go under the water"): the game's water: you go under and sink slowly (0.5 b/s at
   most, Minecraft's v = 0.8 v − 0.005 a tick), not float with the eyes over the top. */
check("7. In deep water (waterAt) it swims the game's way: under the top, sinking slowly, not yet on the sea bed", p.swimming && p.y < top && p.y > sea.heightAt(p.x, p.z) + EYE && p.vy < 0 && p.vy > -0.6, `y ${p.y.toFixed(2)} vy ${p.vy.toFixed(2)} water ${top} bed ${sea.heightAt(p.x, p.z)}`);

p.place(dx, land.heightAt(dx, dz) + EYE, dz);
p.setMode("walk");
for (let i = 0; i < 10; i++) p.step(1 / 60, land);
/* 🏃 ONESTEP: the jump is Play's, taken on the next step (the press queues it). */
/* 🔁 SAMEFEEL: taken at the next game tick (within 50 ms, as in the game): three 60 fps frames. */
p.press("Space", 1000); p.release("Space"); for (let i = 0; i < 3; i++) p.step(1 / 60, land);
const jumped = p.vy > 0;
p.press("Space", 1500); p.release("Space");
const stillWalk = p.mode === "walk";
p.press("Space", 1600); p.release("Space");
const flies = p.mode === "fly";
p.press("Space", 3000); p.release("Space"); p.press("Space", 3100); p.release("Space");
check("8. One Space jumps; Space twice (within 300 ms) flies; twice again walks", jumped && stillWalk && flies && p.mode === "walk", `jump ${jumped}, after 500 ms ${stillWalk}, twice ${flies}, again ${p.mode}`);
p.setMode("fly");
const y0 = p.y;
p.held = new Set(["ShiftLeft"]);
for (let i = 0; i < 300; i++) p.step(1 / 60, land);
check("9. Flying down stops just over the ground (never inside it)", p.y >= land.heightAt(p.x, p.z) + 0.3 - 1e-9 && p.y < y0, `y ${p.y.toFixed(2)} ground ${land.heightAt(p.x, p.z)}`);
p.held = new Set();

/* one mesher, one controller, the stage's World, Held */
const gw = read("src/features/models/genWorld.ts"), plw = read("src/features/models/placeWorld.ts"), fly = read("src/features/models/fly.ts"), vb = read("src/features/models/ViewBar.tsx");
const vw = withParts(new URL("../", import.meta.url), "src/features/models/viewer.ts"), places = read("src/features/models/stage/places.ts");
check("10. genWorld.ts and placeWorld.ts draw a World and share one mesher (no CROSS of their own)",
  !/const CROSS =/.test(gw) && !/const CROSS =/.test(plw) && gw.includes("@/features/world/mesh") && plw.includes("@/features/world/mesh") && /this\.world = genWorld\(/.test(gw) && /this\.world = placeWorld\(/.test(plw));
check("11. models/fly.ts walks the one Player (no double-Space or gravity of its own)", fly.includes("new Player()") && !fly.includes("lastSpace") && !/GRAVITY|JUMP_V/.test(fly));
check("12. The stage hands the flyer its one World", vw.includes("this.flyer.step(held ? 0 : dt, this.camera, this.controls.target, this.oneWorld())") && /export function oneWorld\(this: ModelStage\): World/.test(places));
check("13. Held uses this world's player and lands on a second press", /data-model-held=[^]*?if \(st\.flyer\?\.on && st\.flyer\.hand\) \{ st\.land\(\);[^]{0,120}?st\.fly\("walk"\);[^]{0,80}?st\.flyer\.hand = true/.test(vb) && !vb.includes("data-model-old-world="));

process.exit(done());
