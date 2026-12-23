// Covers: src/features/hub/Projects.tsx, src/features/hub/FindBox.tsx, src/features/hub/ScrollStrip.tsx, src/features/home/HomeLayer.tsx, src/features/home/boardShows.ts, src/features/home/openModel.ts, src/features/models/float/FocusBanner.tsx, src/features/models/float/bannerRule.ts, src/features/models/float/open.ts, src/features/models/float/store.ts, src/features/models/float/FloatModels.tsx
// 🏷 C117 wave 5: Projects' search and strip, /home?tab=projects over a kept sandbox, and the strip over the sandbox after a model
// is pressed on Home. `node tests/c117-wave5-projects-banner.mjs` needs no server; with `BASE=http://localhost:3571` it also walks
// them in a real browser with a stand-in Helper (PART=tab,find,title picks walks, SHOTS=<folder> keeps pictures).
import "./lib/ts-resolve.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

let n = 0;
const ok = async (name, f) => { try { await f(); n++; console.log("  ok  " + name); } catch (e) { console.log(" FAIL " + name); throw e; } };
const src = (p) => readFileSync(new URL(`../src/features/${p}`, import.meta.url), "utf8");

const { bannerName } = await import("../src/features/models/float/bannerRule.ts");
const GUN = "gun_b23r_1200_helium_xhigh_v1", WIZ = "neon_mob_villager_wizard_v3", guests = [{ id: "wiz", name: WIZ }];
await ok("1. the strip names the guest in focus, and a round's take before it", () => {
  assert.equal(bannerName({ main: GUN, guests, actor: "wiz", take: "" }), WIZ);
  assert.equal(bannerName({ main: GUN, guests, actor: "wiz", take: "dsr50_v1" }), "dsr50_v1");
});
await ok("2. the view's own model keeps the strip's own words, and so does a guest that left", () => {
  for (const s of [{ actor: "main", take: "" }, { actor: "gone", take: "" }, { actor: "main", take: GUN }, { actor: "main", take: `${GUN} sandbox` }]) assert.equal(bannerName({ main: GUN, guests, ...s }), null, JSON.stringify(s));
});
await ok("3. Projects draws the search and P4 the strip", () => {
  const s = src("hub/Projects.tsx");
  assert.match(s, /<FindBox id="projects"/);
  assert.match(s, /findProjects\(query, list\)/);
  assert.match(s.slice(s.indexOf("function TakeP4")), /<ScrollStrip id="projects"[\s\S]*<\/ScrollStrip>/);
});
await ok("4. the sandbox behind Home comes up quietly, by hook or from the queue", () => {
  assert.match(src("home/boardShows.ts"), /quietly\(\(\) => view\(/);
  assert.match(src("models/float/FloatModels.tsx"), /if \(behind\) quietly\(/);
});

if (process.env.BASE) await (await import("./lib/c117-w5-live.mjs")).run(process.env.BASE.replace(/\/$/, ""), ok);
console.log(`\n${n} checks passed${process.env.BASE ? "" : " (no BASE: the browser walks did not run)"}`);
process.exit(0);
