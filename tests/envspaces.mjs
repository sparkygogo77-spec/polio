#!/usr/bin/env node
/**
 * 🗂 ENVSPACES (J, 11 Dec 2026: "a spider and some villagers would spawn a village ... with a matching biome ... the
 * spider ofcourse, is in the closest possible cave ... nearly directly under the village"). No server:
 *   - J's words become dynamics ("a spider and some villagers" → one spider in a cave, four villagers, a village);
 *   - over many seeds the generated environment always holds them: a desert village (its bell is in the place), the
 *     villagers on the ground round the well, the spider standing on a cave floor (air round it, rock over it) under the
 *     ground, at most 14 blocks aside from straight under the well;
 *   - a biome named is the biome the place is cut in; swimmers stand in water;
 *   - the same words and seed give the same world;
 *   - the page is a Builder route under /builder and on the Builder's page list.
 * Red on base: no src/features/environments/envgen.ts.
 *
 *   node tests/envspaces.mjs
 */
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const file = join(root, "src/features/environments/envgen.ts");
let fail = 0;
const ok = (c, m) => { console.log(`${c ? "ok  " : "FAIL"} ${m}`); if (!c) fail++; };
if (!existsSync(file)) { console.log("FAIL no src/features/environments/envgen.ts"); process.exit(1); }
const { readDynamics, generateEnv, allHeld } = await import(pathToFileURL(file).href);

const d = readDynamics("a spider and some villagers");
ok(d.village && d.cave, "spider and villagers ask for a village and a cave");
ok(d.mobs.find((m) => m.kind === "spider")?.count === 1 && d.mobs.find((m) => m.kind === "villager")?.count === 4, `one spider, some (4) villagers: ${JSON.stringify(d.mobs)}`);
ok(readDynamics("3 creepers in a jungle").biome === "jungle" && readDynamics("3 creepers in a jungle").mobs[0].count === 3, "a number and a biome are read");
ok(readDynamics("two sharks").mobs[0].count === 2, "two sharks");

const t0 = Date.now();
let under = 0;
for (const seed of [1, 2, 7, 42, 1234, 99999]) {
  const e = generateEnv(d, seed);
  const p = e.place, W = p.w, D = p.d, half = Math.floor(W / 2);
  const name = (x, y, z) => { const i = Math.floor(x) + half, k = Math.floor(z) + half, j = Math.floor(y) + p.sea - p.y0; if (i < 0 || k < 0 || j < 0 || i >= W || k >= D || j >= p.h) return "minecraft:air"; return p.palette[p.cells[(j * D + k) * W + i]]; };
  ok(allHeld(d, e), `seed ${seed}: holds every dynamic (${e.holds.map((h) => `${h.count} ${h.kind} ${h.where}`).join("; ")})`);
  ok(p.palette.includes("minecraft:bell") && e.biome === "desert", `seed ${seed}: a desert village is in the place (${e.found})`);
  const sp = e.holds.find((h) => h.kind === "spider").at[0];
  const feet = name(sp.x, sp.y, sp.z), floor = name(sp.x, sp.y - 1, sp.z);
  let rock = 0;
  for (let y = sp.y + 3; y < sp.y + 40; y++) if (!/air|water/.test(name(sp.x, y, sp.z))) rock++;
  ok(feet === "minecraft:air" && !/air|water/.test(floor) && rock >= 4, `seed ${seed}: the spider stands on a cave floor (${floor}) with ${rock} blocks of ground over it`);
  ok(e.cave.aside <= 14 && e.cave.under >= 8, `seed ${seed}: the cave is ${e.cave.under} under the well, ${e.cave.aside} aside${e.cave.dug ? " (dug)" : ""}`);
  if (!e.cave.dug) under++;
  const vs = e.holds.find((h) => h.kind === "villager").at;
  ok(vs.every((v) => Math.hypot(v.x, v.z) < 24 && v.y > 0), `seed ${seed}: villagers stand round the well above sea level`);
  ok(p.mobs.filter((m) => m.kind === "villager").length === 4 && !p.mobs.some((m) => m.kind === "spider"), `seed ${seed}: the place walks 4 villagers and no surface spider`);
}
console.log(`     ${under} of 6 used the seed's own cave; ${((Date.now() - t0) / 6 | 0)} ms a world`);

const j = generateEnv(readDynamics("an orangutan in the jungle"), 5);
ok(j.biome === "jungle" && j.holds[0].count === 1, `a jungle for the orangutan (${j.found})`);
const s = generateEnv(readDynamics("two sharks"), 5);
ok(s.holds[0].count === 2 && s.holds[0].at.every((a) => a.y <= 0), `two sharks in the water (${s.found})`);

const a = generateEnv(d, 42), b = generateEnv(d, 42);
ok(JSON.stringify(a.holds) === JSON.stringify(b.holds) && a.place.cells.length === b.place.cells.length, "the same words and seed give the same world");

const idx = readFileSync(join(root, "src/features/environments/index.ts"), "utf8");
ok(/"\/builder\/environments"/.test(idx) && /path: ENVIRONMENTS_HREF/.test(idx) && /workspace: true/.test(idx), "a Builder page at /builder/environments, opened as a workspace tab");
ok(/modules[^\n]*environments/.test(readFileSync(join(root, "src/features/index.ts"), "utf8")), "registered with the Builder's features");
ok(readFileSync(join(root, "src/features/home/pages.ts"), "utf8").includes('route: "/builder/environments"'), "on the Builder's page list");

console.log(fail ? `\n${fail} failed` : "\nall passed");
process.exit(fail ? 1 : 0);
