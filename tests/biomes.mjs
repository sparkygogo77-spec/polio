#!/usr/bin/env node
/**
 * 🌳 BIOMES (J, 2 Dec: "real generated biomes … jungle trees every type of biome … desrt jungle biomes etc sand villages
 * all of it"; "take one real seed. map the best parts of it and load in certain parts"): the import-free parts, no server.
 *   - same seed → same world; ≥ 10 biome kinds in a 512-block square; every group in the seed's atlas;
 *   - trees have trunks and leaves (jungle trees tall); a desert village (houses, well, bell, paths); a shipwreck;
 *   - ground ≥ 6 deep everywhere; the ocean has a sand/gravel floor under its water; big caves under the mountain;
 *   - each biome's mobs spawn in it; a place file (the real-world format) decodes back to the same blocks.
 *
 *   node tests/biomes.mjs
 *
 * Red on base: biomegen.ts and place.ts do not exist.
 */
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const load = async (p) => { try { return await import(p); } catch (e) { return { __err: e.message }; } };
const B = await load("../src/features/creatures/biomegen.ts");
const P = await load("../src/features/creatures/place.ts");
const ok = !B.__err && !P.__err && typeof B.generatePlace === "function" && typeof P.Place === "function";
check("1. The modules are there (seeded biome world, places)", ok, [B, P].map((m) => m.__err ?? "ok").join(" | "));
if (!ok) process.exit(done());

const SEED = "18";
const place = (x, z, size = 96, o) => B.generatePlace(SEED, x, z, size, o);
const count = (p, re) => { let n = 0; p.palette.forEach((name, i) => { if (re.test(name)) for (const c of p.cells) if (c === i) n++; }); return n; };

/* 2. same seed, same world */
const a = place(40, -30), b = place(40, -30);
check("2. Same seed → the same world, block for block", a.cells.length === b.cells.length && a.cells.every((c, i) => a.palette[c] === b.palette[b.cells[i]]), `${a.cells.length} cells`);
const c = B.generatePlace("19", 40, -30);
check("3. Another seed → another world", c.cells.length !== a.cells.length || c.cells.some((x, i) => c.palette[x] !== a.palette[a.cells[i]]));

/* 4. biome variety */
const kinds = new Set();
for (let z = -256; z < 256; z += 4) for (let x = -256; x < 256; x += 4) kinds.add(B.biomeAt(B.seedOf(SEED), x, z));
check("4. ≥ 10 biome kinds in a 512-block square", kinds.size >= 10, [...kinds].join(", "));
const atlas = B.seedAtlas(SEED);
const groups = new Set(atlas.spots.map((s) => s.group));
const want = ["plains", "forest", "jungle", "desert", "savanna", "taiga", "swamp", "steppe", "mountains", "beach", "ocean", "reef", "village", "shipwreck", "cave"];
check("5. The seed's atlas has a spot for every group, a desert village, a shipwreck and a big cave", want.every((g) => groups.has(g)), `missing: ${want.filter((g) => !groups.has(g)).join(", ") || "none"}`);
const spot = (g) => atlas.spots.find((s) => s.group === g);

/* 6-8. trees */
const jungle = place(spot("jungle").x, spot("jungle").z);
const jl = count(jungle, /jungle_log/), jv = count(jungle, /jungle_leaves/), vine = count(jungle, /vine/);
let tallest = 0;
for (let k = 0; k < jungle.d; k++) for (let i = 0; i < jungle.w; i++) { let run = 0; for (let j = 0; j < jungle.h; j++) { const n = jungle.palette[jungle.cells[(j * jungle.d + k) * jungle.w + i]]; run = /jungle_log/.test(n) ? run + 1 : 0; tallest = Math.max(tallest, run); } }
check("6. The jungle has tall jungle trees (trunk ≥ 12), leaf cover and vines", jl > 100 && jv > jl && vine > 20 && tallest >= 12, `logs ${jl}, leaves ${jv}, vines ${vine}, tallest ${tallest}`);
const forest = place(spot("forest").x, spot("forest").z), taiga = place(spot("taiga").x, spot("taiga").z), sav = place(spot("savanna").x, spot("savanna").z);
check("7. Forest oak/birch, taiga spruce, savanna acacia: each trunk with its leaves", count(forest, /(oak|birch)_log/) > 30 && count(forest, /(oak|birch)_leaves/) > 100 && count(taiga, /spruce_log/) > 30 && count(taiga, /spruce_leaves/) > 60 && count(sav, /acacia_log/) > 4 && count(sav, /acacia_leaves/) > 20,
  `forest ${count(forest, /_log/)}/${count(forest, /_leaves/)}, taiga ${count(taiga, /spruce_log/)}/${count(taiga, /spruce_leaves/)}, savanna ${count(sav, /acacia_log/)}/${count(sav, /acacia_leaves/)}`);
/* a trunk is topped by leaves: each log column's top has leaves within 3 blocks above */
let trunks = 0, capped = 0;
for (let k = 0; k < forest.d; k++) for (let i = 0; i < forest.w; i++) for (let j = forest.h - 2; j >= 0; j--) {
  const n = forest.palette[forest.cells[(j * forest.d + k) * forest.w + i]];
  if (/_log/.test(n)) { trunks++; let leaf = false; for (let u = 1; u <= 3 && j + u < forest.h; u++) for (const [di, dk] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + di, kk = k + dk; if (ii >= 0 && kk >= 0 && ii < forest.w && kk < forest.d && /leaves/.test(forest.palette[forest.cells[((j + u) * forest.d + kk) * forest.w + ii]])) leaf = true; } if (leaf) capped++; break; }
}
check("8. Trees have a trunk and leaves on top (≥ 90% of trunks)", trunks > 10 && capped / trunks >= 0.9, `${capped}/${trunks}`);
const desert = place(spot("desert").x, spot("desert").z);
check("9. The desert is sand with cactus and dead bushes", count(desert, /:sand$/) > 2000 && count(desert, /cactus/) > 3 && count(desert, /dead_bush/) > 5, `sand ${count(desert, /:sand$/)}, cactus ${count(desert, /cactus/)}, dead bush ${count(desert, /dead_bush/)}`);

/* 10. desert village */
const v = spot("village");
const vil = place(v.x, v.z);
check("10. A desert village: sandstone houses with doors and windows, a well, a bell, paths", vil.features.some((f) => f.startsWith("village@")) && count(vil, /oak_door/) >= 8 && count(vil, /glass_pane/) >= 8 && count(vil, /bell/) === 1 && count(vil, /dirt_path/) > 40 && B.biomeAt(B.seedOf(SEED), v.x, v.z) === "desert",
  `doors ${count(vil, /oak_door/)}, windows ${count(vil, /glass_pane/)}, bell ${count(vil, /bell/)}, path ${count(vil, /dirt_path/)}`);

/* 11-12. depth and ocean floor */
const depthOk = (p) => { let worst = 99; const sd = B.seedOf(SEED); for (let k = 0; k < p.d; k += 3) for (let i = 0; i < p.w; i += 3) { /* from the terrain's own top (houses and trees stand on it) */ let j = B.heightAt(sd, p.x + i, p.z + k) - p.y0, n = 0; const solid = (jj) => P.kindOf(p.palette[p.cells[(jj * p.d + k) * p.w + i]]) === "solid"; if (!solid(j)) { while (j >= 0 && !solid(j)) j--; } while (j >= 0 && solid(j)) { n++; j--; } worst = Math.min(worst, n); } return worst; };
const depths = [jungle, forest, desert, vil, sav].map(depthOk);
check("11. Ground is at least 6 blocks deep under every column", depths.every((d) => d >= 6), depths.join(", "));
const ocean = place(spot("ocean").x, spot("ocean").z), op = new P.Place(ocean, ocean.cells);
let wet = 0, floored = 0;
for (let z = -40; z < 40; z += 5) for (let x = -40; x < 40; x += 5) { const top = op.waterAt(x, z); if (top === null) continue; wet++; const g = op.groundAt(x, z); const i = Math.floor(x) + op.ox, k = Math.floor(z) + op.oz; const floorName = op.name(i, g - 1 - op.yOf(0), k); if (/sand|gravel|clay|dirt|coral/.test(floorName) && top - g >= 2) floored++; }
check("12. The ocean has water over a sand/gravel floor (≥ 2 deep), kelp and seagrass", wet > 100 && floored / wet > 0.9 && count(ocean, /kelp/) > 10 && count(ocean, /seagrass/) > 50, `${floored}/${wet} wet spots floored, kelp ${count(ocean, /kelp/)}`);
const reef = place(spot("reef").x, spot("reef").z), wreck = place(spot("shipwreck").x, spot("shipwreck").z);
check("13. The warm reef has coral; the shipwreck is a hull on the sea floor", count(reef, /coral/) > 100 && wreck.features.some((f) => f.startsWith("shipwreck@")) && count(wreck, /spruce_planks/) > 30, `coral ${count(reef, /coral/)}, planks ${count(wreck, /spruce_planks/)}`);

/* 14. big caves */
const m = spot("cave");
const cave = place(m.x, m.z, 96, { floor: Math.min(B.SEA - 20, B.heightAt(B.seedOf(SEED), m.x, m.z) - 60) });
let air = 0, under = 0;
const cp = new P.Place(cave, cave.cells);
for (let k = 0; k < cave.d; k++) for (let i = 0; i < cave.w; i++) { const g = cp.groundAt(i - cp.ox, k - cp.oz) - 1 - cp.yOf(0); for (let j = 1; j < g - 7; j++) { under++; if (cp.kind(i, j, k) === "air") air++; } }
check("14. Big caves under the mountain (≥ 4% of the rock is cave)", under > 0 && air / under >= 0.04, `${air} air of ${under}`);

/* 15. mobs */
const all = [jungle, forest, desert, vil, sav, taiga, ocean, reef];
const mobs = all.flatMap((p) => p.mobs.map((mm) => ({ ...mm, p })));
const fits = mobs.filter((mm) => { const i = Math.floor(mm.x) + Math.floor(mm.p.w / 2), k = Math.floor(mm.z) + Math.floor(mm.p.d / 2); return B.GROUP[mm.p.biomes[k * mm.p.w + i]] === mm.biome && (B.MOBS[mm.biome] ?? []).includes(mm.kind); });
const has = (p, kind) => p.mobs.some((mm) => mm.kind === kind);
check("15. Each biome's own mobs spawn in it (orangutan in jungle, mammoth on savanna/taiga, shark in the sea, creeper)", mobs.length > 20 && fits.length === mobs.length && has(jungle, "orangutan") && (has(sav, "mammoth") || has(taiga, "mammoth")) && has(ocean, "shark") && mobs.some((mm) => mm.kind === "creeper"),
  `${fits.length}/${mobs.length} where they belong`);

/* 16. the real-world file format decodes back to the same blocks */
const enc = (p) => { const out = []; const vi = (n) => { while (n >= 128) { out.push((n & 127) | 128); n = Math.floor(n / 128); } out.push(n); }; let run = 0, cur = -1; for (const x of p.cells) { if (x === cur) run++; else { if (run) { vi(run); vi(cur); } cur = x; run = 1; } } vi(run); vi(cur); return Buffer.from(out).toString("base64"); };
const file = { ...vil, cells: undefined, data: enc(vil) };
const back = new P.Place(file);
check("16. A place file (palette + run lengths, as cut from the real game) decodes to the same blocks", back.cells.length === vil.cells.length && back.cells.every((x, i) => x === vil.cells[i]), `${file.data.length} base64 chars for ${vil.cells.length} blocks`);

/* 17. speed */
const t = performance.now(); place(0, 0, 128); const ms = performance.now() - t;
check("17. A 128-block place builds in under 1.5 s", ms < 1500, `${Math.round(ms)} ms`);

process.exit(done());
