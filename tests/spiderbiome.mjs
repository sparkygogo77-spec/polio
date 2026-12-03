#!/usr/bin/env node
/**
 * 🕸 SPIDERBIOME (J, 3 Dec 01:04: "the spider and its spiderlings … generated according to biome … if i dont provide it
 * fallback to a random of the existing"). No server: Node 24 runs the import-free spiderBiome.ts directly.
 *   1. a biome with a variant spawns it (spider and spiderlings both wear it, on every leg take's materials);
 *   2. a biome without one picks from the existing looks, and over many spawns picks each of them;
 *   3. places map to slots (seeded groups, the big cave, real Minecraft names); J's table lists every slot.
 *
 *   node tests/spiderbiome.mjs
 */
import fs from "node:fs";
import { EXISTING, SLOTS, SPIDERLING_MAT, pickSpider, slotOf, slotStates, wearLook, isSpider } from "../src/features/creatures/spiderBiome.ts";

let fails = 0;
const check = (name, ok, why = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : `  ${why}`}`); if (!ok) fails++; };

/* A stand-in spider: materials with names and a colour that remembers what it was set to. */
const mat = (name) => ({ name, hex: "#000000", color: { set(h) { mat.last = h; this.owner.hex = h; } } });
function spider(names) {
  const mats = names.map((n) => { const m = mat(n); m.color.owner = m; return m; });
  const kids = mats.map((m) => ({ material: m }));
  return { mats, traverse(f) { f(this); for (const k of kids) f({ ...k, traverse: () => {} }); } };
}
const byName = (s, n) => s.mats.find((m) => m.name === n).hex;

const table = { desert: { name: "Sand spider", colours: { "spider dark": "#c8a060", "spider orb_weaver:base": "#d8b070" }, spiderlings: "#e0c080" }, swamp: null };

/* 1 */
const p1 = pickSpider(slotOf({ id: "s:desert", biome: "desert" }), table, () => 0.99);
const s1 = spider(["spider dark", "spider orb_weaver:base", SPIDERLING_MAT, "spider huntsman:base", "cow_brown"]);
const n1 = wearLook(s1, p1.look);
check("1. a biome with a variant spawns it: spider, spiderlings and another leg take's base wear it; a cow part does not",
  p1.from === "slot" && p1.look.name === "Sand spider" && byName(s1, "spider dark") === "#c8a060" && byName(s1, SPIDERLING_MAT) === "#e0c080"
  && byName(s1, "spider huntsman:base") === "#d8b070" && byName(s1, "cow_brown") === "#000000" && n1 === 4, JSON.stringify({ p1, mats: s1.mats.map((m) => [m.name, m.hex]) }));

/* 2 */
const seen = new Set();
let allRandom = true;
for (let i = 0; i < 40; i++) { const p = pickSpider("swamp", table, () => i / 40); seen.add(p.look.id); if (p.from !== "random") allRandom = false; }
const existing = new Set(EXISTING.map((l) => l.id));
const noSlot = pickSpider(slotOf({ id: "x", biome: "jungle" }), table, () => 0);
check("2. a biome without one picks a random existing look (every existing look comes up; the albino and the red)",
  allRandom && seen.size === existing.size && [...seen].every((id) => existing.has(id)) && noSlot.from === "random" && existing.has(noSlot.look.id) && existing.has("albino") && existing.has("red"),
  JSON.stringify({ seen: [...seen], noSlot }));

/* 3 */
const cases = [[{ id: "1:big_cave", biome: "mountains" }, "cave"], [{ id: "1:forest", biome: "forest" }, "forest"], [{ id: "r1", biome: "minecraft:dark_forest" }, "forest"],
  [{ id: "r2", biome: "minecraft:dripstone_caves" }, "cave"], [{ id: "r3", biome: "minecraft:snowy_taiga" }, "taiga"], [{ id: "r4", biome: "minecraft:lukewarm_ocean" }, "reef"], [null, null]];
const bad = cases.filter(([p, want]) => slotOf(p) !== want).map(([p, want]) => `${JSON.stringify(p)} → ${slotOf(p)} (want ${want})`);
const jTable = JSON.parse(fs.readFileSync(new URL("../src/data/spider-biomes.json", import.meta.url), "utf8"));
const states = slotStates(jTable);
check("3. places map to slots, and J's table has every slot (filled or empty)", !bad.length && SLOTS.every((s) => s.id in jTable) && states.length === SLOTS.length && isSpider(s1),
  JSON.stringify({ bad, missing: SLOTS.filter((s) => !(s.id in jTable)).map((s) => s.id) }));

console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);
