// Covers: src/features/home/openModel.ts, src/features/home/category.ts, src/features/home/ModelsPane.tsx, src/features/hub/polish/shelf.ts, src/features/hub/polish/kinds.ts, src/features/hub/hubData.ts, src/features/hub/folders/folderRules.ts, src/features/hub/find.ts, src/features/hub/FindBox.tsx, src/features/hub/Projects.tsx, src/features/hub/ScrollStrip.tsx, src/features/hub/stripRule.ts, src/features/hub/MoreRows.tsx, src/features/hub/rowWindow.ts, src/features/hub/ModPage.tsx
// 🗂 C117 wave 3B: the catalog and feed faults of handovers/open/LIVE-FULL-NAV-AUDIT-C117.md. `node tests/c117-wave3-catalog.mjs`
// needs no server. `BASE=http://localhost:3561 node tests/c117-wave3-catalog.mjs` also walks Projects and the Feed in a real
// browser with a stand-in Helper (SHOTS=<folder> keeps pictures).
import "./lib/ts-resolve.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

let n = 0;
const ok = async (name, f) => { try { await f(); n++; console.log("  ok  " + name); } catch (e) { console.log(" FAIL " + name); throw e; } };

/* ---------------------------------------------------------------- 1. a card on Home opens its model */
/* its rule only: what it imports is the whole Builder */
const open = {};
new Function("exports", "require", ts.transpileModule(readFileSync(new URL("../src/features/home/openModel.ts", import.meta.url), "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText)(open, () => ({}));
const { landing, LAND_MS, LAND_MOST_MS } = open;
await ok("1. a round asked for: waits, lands, is dropped for a newer press, or the model opens alone", () => {
  const asked = { round: "r1", key: "A", at: 100 }, s = (open, want) => ({ open, key: "A", want });
  const t = (all, ready = 0) => ({ all, ready });
  assert.equal(landing(s(null, { at: 100 }), asked, t(500)), "wait");
  assert.equal(landing(s("r1", null), asked, t(500)), "landed");
  assert.equal(landing(s("r1", null), asked, t(LAND_MOST_MS + 1, LAND_MS + 1)), "landed", "late, but it is out");
  assert.equal(landing(s(null, { at: 101 }), asked, t(500)), "dropped");
  assert.equal(landing(s("old", { at: 100 }), asked, t(500)), "wait", "another round still out is not this one");
  assert.equal(landing(s("old", null), asked, t(LAND_MS, LAND_MS)), "wait");
  assert.equal(landing(s("old", null), asked, t(LAND_MS + 1, LAND_MS + 1)), "alone");
  assert.equal(landing(s(null, { at: 100 }), asked, t(LAND_MOST_MS + 1)), "alone", "a sandbox that never gets its world");
});

/* ---------------------------------------------------------------- 2. Home's groups */
const { categoryOf } = await import("../src/features/home/category.ts");
await ok("2. a take is judged by its own name and file before its round's words", () => {
  const at = (p) => `http://127.0.0.1:47821/projects/model?project=lanterns&path=${encodeURIComponent(p)}`;
  for (const [want, ...a] of [
    ["Mobs", "r", "", "Spiders for the ring world", "spider_r2_t1", at("creatures/spider/spider_r2_t1.glb")],
    ["Mobs", "guns-and-mobs", "gun lane", "Guns", "neon_mob_villager_v2", at("exp/neon_mob_villager_v2.glb")],
    ["Guns", "r", "", "Creature round", "neon_gun_m16a2_v2", at("exp/neon_gun_m16a2_v2.glb")],
    ["Doom", "r", "", "Bosses", "doom_mask_v3", at("exp/doom_mask_v3.glb")],
    ["Lanterns & Rings", "r", "", "", "red_lantern", at("items/red_lantern.glb")],
    ["Other", "r", "doom", "Doom and Iron Man", "iron_man_v1", at("exp/iron_man_v1.glb")],
    ["Guns", "gun-round", "", "", "take_a", at("exp/take_a.glb")],
  ]) assert.equal(categoryOf(...a), want, a[3]);
});

/* ---------------------------------------------------------------- 3. what a folder of creatures/ holds */
const { shelfOf, shelfOfPath, tellApart } = await import("../src/features/hub/polish/shelf.ts");
const { modLibrary, kindWord, onBench } = await import("../src/features/hub/hubData.ts");
const { kindOf } = await import("../src/features/hub/polish/kinds.ts");
const { seed, EMPTY } = await import("../src/features/hub/folders/folderRules.ts");
await ok("3a. guns, rings, cities and try-outs are not creatures; animals that sound like them are", () => {
  for (const [f, want] of Object.entries({ gun1911b: "gun", "Gun-1911b": "gun", gunrefine2: "gun", ringten: "ring", cities: "place", mobredo: "pack", villageten: "pack", blockset: "pack", _duels: "pack", abilities96: "item", spider: "mob", gundam: "mob", ringtail: "mob", ringwraith: "mob" })) assert.equal(shelfOf(f), want, f);
  assert.equal(shelfOf("newbatch", ["m16_v1", "deagle_v2"]), "gun", "an unknown folder full of guns");
  assert.equal(shelfOf("newbatch", ["m16_v1", "wolf"]), "mob");
  assert.deepEqual([shelfOfPath("creatures/gunrefine2/a.glb"), shelfOfPath("creatures\\cities\\a.glb"), shelfOfPath("items/gun.glb")], ["gun", "place", null]);
});
await ok("3b. Lanterns → Models: Gun1911b says Gun and has its folder, the spider stays a Creature, ids are kept", () => {
  const file = (p) => ({ name: p.split("/").pop().replace(".glb", ""), path: p, ext: "glb", at: 1 });
  const { models } = modLibrary([{ name: "creatures", models: ["creatures/gun1911b/a.glb", "creatures/cities/b.glb", "creatures/blockset/c.glb", "creatures/spider/d.glb"].map(file) }]);
  const of = (id) => models.find((m) => m.id === `creature:${id}`);
  assert.deepEqual(["gun1911b", "cities", "blockset", "spider"].map((x) => kindWord(of(x))), ["Gun", "Place", "Experiment", "Creature"]);
  assert.deepEqual(["gun1911b", "cities", "blockset", "spider"].map((x) => onBench(of(x))), [true, false, false, false]);
  assert.deepEqual(["gun1911b", "cities", "spider"].map((x) => kindOf(of(x)).kind), ["gun", "place", "creature"]);
  /* folders made before guns had one: it is made once, and one he deleted stays gone */
  const old = { ...EMPTY, seeded: true }, made = seed(old, models, 5);
  assert.ok(made.folders.some((f) => f.auto === "kind:gun") && !made.folders.some((f) => f.auto === "kind:creature"));
  const cut = { ...made, folders: [] };
  assert.equal(seed(cut, models, 6), cut);
});
await ok("3c. two models of one name are told apart", () => {
  const l = [{ f: "gun1911b" }, { f: "gun1911" }, { f: "spider" }], m = tellApart(l, (x) => (x.f === "spider" ? "Spider" : "1911"), (x) => x.f);
  assert.deepEqual(l.map((x) => m.get(x)), ["1911 B", "1911", "Spider"]);
});

/* ---------------------------------------------------------------- 4. search */
const { finds, findTakes, findProjects } = await import("../src/features/hub/find.ts");
await ok("4a. every word, any order, written together or apart", () => {
  for (const q of ["gun 1911", "1911 gun", "gun1911", "Gun_1911", "", "  "]) assert.ok(finds(q, "Gun-1911b"), q);
  assert.ok(!finds("gun wolf", "Gun1911"));
  assert.ok(finds("red", null, undefined, "Red lantern"));
});
await ok("4b. a take inside a folder is found by its own name; the rest are counted", () => {
  const takes = Array.from({ length: 11 }, (_, i) => ({ name: `deagle_v${i}`, path: `p${i}` })).concat({ name: "m16", path: "m" });
  const r = findTakes("deagle", ["Gunrefine2"], takes);
  assert.deepEqual([r.whole, r.takes.length, r.more], [false, 8, 3]);
  assert.deepEqual(findTakes("gunrefine", ["Gunrefine2"], takes), { whole: true, takes: [], more: 0 });
});
const { myProjects } = await import("../src/features/hub/hubData.ts");
const PROJECTS = myProjects([{ id: "lanterns", name: "Lanterns", count: 9 }], [{ id: "s", name: "First site", updatedAt: 1 }], () => "#fff");
await ok("4c. Projects: by name first, then by what it is; nothing typed keeps the list and its order", () => {
  const got = (q) => findProjects(q, PROJECTS).map((p) => p.name);
  assert.deepEqual(got(" "), PROJECTS.map((p) => p.name));
  assert.deepEqual(got("tray"), ["Helper tray icon"]);
  assert.equal(got("picture ed")[0], "Picture editor");
  assert.equal(got("site")[0], "First site");
  assert.deepEqual(got("zzz"), []);
});

/* ---------------------------------------------------------------- 5. P4's cue */
const { stripCue, stripMask, wheelStep } = await import("../src/features/hub/stripRule.ts");
await ok("5. the strip counts what is hidden on each side, fades only there, and hands the wheel back at its ends", () => {
  const items = Array.from({ length: 9 }, (_, i) => ({ l: i * 102, r: i * 102 + 84 })), at = (left) => ({ left, width: 560, full: 900 });
  assert.deepEqual(stripCue(at(0), items), { left: 0, right: 4 }, "the one cut in half counts");
  assert.deepEqual(stripCue(at(340), items), { left: 4, right: 0 });
  assert.deepEqual(stripCue({ left: 0, width: 900, full: 900 }, items), { left: 0, right: 0 });
  assert.equal(stripMask({ left: 0, right: 0 }), undefined);
  assert.match(stripMask({ left: 0, right: 3 }), /90deg, #000, #000 calc\(100% - 72px\), transparent/);
  assert.deepEqual([wheelStep(at(0), 0, 100), wheelStep(at(300), 0, 100), wheelStep(at(340), 0, 100), wheelStep(at(0), 0, -100), wheelStep(at(50), 0, -100), wheelStep(at(0), 90, 10)], [100, 40, 0, 0, -50, 0]);
});

/* ---------------------------------------------------------------- 6. the Feed's window */
const { rowWindow, ROWS } = await import("../src/features/hub/rowWindow.ts");
const { cutFeed, windowed } = await import("../src/features/hub/MoreRows.tsx");
const h = React.createElement;
await ok("6a. 25 rows, then 25 more, then all", () => {
  assert.equal(ROWS, 25);
  assert.deepEqual([rowWindow(25, 193), rowWindow(50, 193), rowWindow(175, 193), rowWindow(193, 193), rowWindow(25, 7), rowWindow(25, 0)],
    [{ shown: 25, more: 25 }, { shown: 50, more: 25 }, { shown: 175, more: 18 }, { shown: 193, more: 0 }, { shown: 7, more: 0 }, { shown: 0, more: 0 }]);
});
let drawn = 0;
const Card = ({ i }) => { drawn++; return h("article", { "data-feed-item": i }); };
const feed = (count) => h("div", { "data-feed": "" }, h("p", null, "head"), null, h("div", { "data-feed-list": "", "data-count": count }, count ? Array.from({ length: count }, (_, i) => h(Card, { key: `k${i}`, i })) : h("i", null, "nothing")));
await ok("6b. the cards past the window are never drawn; short and empty lists are left as they are", () => {
  const html = renderToStaticMarkup(cutFeed(feed(193), ROWS, () => {}));
  assert.equal(drawn, 25);
  assert.match(html, /<p>head<\/p>/); assert.match(html, /25 of 193/); assert.match(html, /Show 25 more/); assert.match(html, /Show all/);
  for (const c of [0, 25]) { const t = feed(c); assert.equal(cutFeed(t, ROWS, () => {}), t); }
  drawn = 0;
  renderToStaticMarkup(h(windowed(() => { React.useState(0); return feed(60); }), {}));
  assert.equal(drawn, 25);
});

/* ---------------------------------------------------------------- 7. in a real browser */
if (process.env.BASE) await (await import("./lib/c117-w3-live.mjs")).run(process.env.BASE.replace(/\/$/, ""), ok);
console.log(`\n${n} passed`);
process.exit(0);
