#!/usr/bin/env node
/**
 * 🏟 ARENA2 (round arena-1, J picks a T-rex arena): the five arenas are places the sandbox can load. No server.
 *   - the picker's arena list names all five, A to E, each with its own place file in public/places/;
 *   - every file decodes with place.ts to its full 192 x 64 x 192 block world, with open air and solid ground;
 *   - PlacePicker lists the arenas after the seed's places and loads them as files.
 *
 *   node tests/arena-places.mjs
 *
 * Red on base: src/features/creatures/arenas.ts and public/places/arena-1-*.json do not exist.
 */
import { readFileSync, existsSync } from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const load = async (p) => { try { return await import(p); } catch (e) { return { __err: e.message }; } };
const A = await load("../src/features/creatures/arenas.ts");
const P = await load("../src/features/creatures/place.ts");
const ok = !A.__err && !P.__err && Array.isArray(A.ARENA_SPOTS) && typeof P.Place === "function";
check("1. The arena list and the place decoder are there", ok, [A, P].map((m) => m.__err ?? "ok").join(" | "));
if (!ok) process.exit(done());

const spots = A.ARENA_SPOTS;
check("2. Five arenas, A to E", spots.length === 5 && spots.map((s) => s.name[0]).join("") === "ABCDE", spots.map((s) => s.name).join(", "));
check("3. B is marked as the pick (Fossil canyon)", /Fossil canyon/.test(spots[1].name) && spots.every((s) => s.group === "arena"));
for (const s of spots) {
  const path = new URL(`../public/places/${s.id}.json`, import.meta.url);
  if (!existsSync(path)) { check(`4. ${s.name}: file public/places/${s.id}.json`, false, "missing"); continue; }
  const f = JSON.parse(readFileSync(path, "utf8"));
  let p = null, err = "";
  try { p = new P.Place(f); } catch (e) { err = e.message; }
  const n = f.w * f.d * f.h;
  let air = 0, solid = 0;
  if (p) for (const c of p.cells) { const k = P.kindOf(f.palette[c]); if (k === "air") air++; else if (k === "solid") solid++; }
  check(`4. ${s.name}: decodes to ${f.w} x ${f.h} x ${f.d}`, !!p && p.cells.length === n && f.id === s.id && f.w === 192 && f.h === 64, err || `${p?.cells.length} of ${n} cells`);
  check(`5. ${s.name}: open air and solid ground`, air > n * 0.2 && solid > n * 0.1, `${air} air, ${solid} solid`);
}
const picker = readFileSync(new URL("../src/features/creatures/PlacePicker.tsx", import.meta.url), "utf8");
check("6. The picker lists the arenas and loads them as files", /ARENA_SPOTS/.test(picker) && /const arena = s\.group === "arena";/.test(picker) && /else if \(view\.real \|\| arena\) f = await loadPlaceFile\(id\);/.test(picker));
process.exit(done());
