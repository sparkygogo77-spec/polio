#!/usr/bin/env node
/**
 * 🖼 SHOWCASE (J, 2 Dec ~22:45: "i want the better angles of my models … just show me my latest designed spider model
 * … the one with the orb weaver legs i chose" · "also the water isnt the same" · ~22:50 "its prompt tag is way higher
 * than it should be, make it look like a actual in game minecraft name tag right over its head").
 *
 *   node --import ../shared/pw-args.mjs tests/showcase.mjs http://localhost:3361
 *
 * 1. Plain data (no server): the croc is a species ("Croc (Purussaurus)", its file's words dropped), its death roll is
 *    an attack and not its death; the spider's sandbox pick is the orb-weaver-legged take.
 * 2. Sandbox with the croc and the spider: each thought is a Minecraft name tag (see-through dark box, square, white)
 *    whose bottom sits within 40 px above the top of its creature on screen (never below it).
 * 3. The Beach and Ocean places draw the ocean sandbox's own water: same colour and see-through, both sides, flat tops,
 *    not tinted per block.
 * Red on base: no showcase hook, death_roll counts as death, the spider's pick is spider_clips.
 */
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { kindOfName } from "../src/features/creatures/movekinds.ts";
import { tokens } from "../src/features/creatures/species.ts";
import { treesOf, plantsOf } from "../src/features/creatures/terrain.ts";

const BASE = (process.argv[2] ?? "http://localhost:3361").replace(/\/$/, "");
const SHOTS = process.env.SHOTS ?? "";
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const { check, done } = checker();

const table = JSON.parse(readFileSync(new URL("../src/data/mobset.json", import.meta.url), "utf8"));
check("1a. The croc is a species of the sandbox picker, its name says which", table.species?.croc?.name === "Croc (Purussaurus)");
check("1b. The croc's file words drop its own name (croc_r1_t1 → round 1, take 1)", (() => { const t = tokens("croc_r1_t1.glb"); return t.round === "1" && t.take === "1" && t.rest.length === 0; })(), JSON.stringify(tokens("croc_r1_t1.glb")));
check("1c. The croc's death roll is an attack, its death is its death", kindOfName("croc_death_roll") === "attack" && kindOfName("croc_death") === "die", `${kindOfName("croc_death_roll")} / ${kindOfName("croc_death")}`);
check("1d. The spider's sandbox pick is J's orb-weaver-legged spider", table.species?.spider?.default === "creatures/spider/orb/spider_orb.glb", table.species?.spider?.default);

/* J, 22:55: "more realistic looking landscape like in the game": trees, flowers and tall grass on the generated land */
let trees = 0, flowers = 0, tall = 0;
for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { trees += treesOf("land", a, b).length; for (const p of plantsOf("land", a, b)) { if (/poppy|dandelion|cornflower|oxeye/.test(p.kind)) flowers++; if (p.kind === "tallgrass") tall++; } }
check("1e. The generated land grows trees (oak and birch), flowers and tall grass as in the game", trees >= 10 && flowers >= 50 && tall >= 100, `trees ${trees}, flowers ${flowers}, tall grass ${tall}`);

const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 900 s"); void browser.close(); process.exit(1); }, 900_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1200, height: 720 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const has = await page.evaluate(() => typeof window.__floatModels.showcase === "function");
check("2. The model view can say what water it draws and where each name tag sits", has);
if (!has) { clearTimeout(watchdog); await browser.close(); process.exit(done()); }

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const CROC = take("croc_r1_t1", "creatures/croc/croc_r1_t1.glb");
const SPIDER = take("spiderlegs_orb_weaver", "creatures/spider/legs/spiderlegs_orb_weaver.glb");
const id = await F("sandbox", [CROC, SPIDER]);
await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt && s.guests.length === 1 ? s : null; }, id, { timeout: 300_000, polling: 1000 }).catch(() => null);
await page.waitForTimeout(5000);
const samples = [];
for (let k = 0; k < 6; k++) { samples.push(await F("showcase", id)); await page.waitForTimeout(600); }
const every = samples.flatMap((s) => s?.tags ?? []);
/* a big creature can stand partly above the view: its tag is then off screen, so only tags on screen are measured */
const tags = every.filter((t) => t.top !== null && t.bottom > 0 && t.top > 0);
const gaps = tags.map((t) => t.top - t.bottom);
console.log("   tags:", JSON.stringify(samples.at(-1)?.tags));
check("2a. Both creatures carry a name tag, drawn like the game's (see-through dark, square corners, white text)", new Set(every.map((t) => t.id)).size >= 2 && every.every((t) => t.nametag && /rgba\(0, 0, 0, 0\.25\)/.test(t.bg) && /^0(px)?$/.test(t.radius)), JSON.stringify(samples.at(-1)?.tags?.map((t) => [t.id, t.bg, t.radius])));
check("2b. Each tag sits just over its creature: its bottom 0 to 40 px above the creature's top on screen", gaps.length >= 6 && gaps.every((g) => g >= -1 && g <= 40), `gaps ${gaps.map((g) => g.toFixed(0)).join(",")}`);
check("2c. The tag's text is sized by distance (8 to 22 px)", tags.every((t) => t.font >= 8 && t.font <= 22), tags.map((t) => t.font).join(","));
if (SHOTS) await page.screenshot({ path: `${SHOTS}/tags.png` }).catch(() => {});
/* J, 22:47 markup: "this menu is also too long and could be better condensed": folding sections, one Hurt */
const pane = await page.evaluate(() => ({ folds: [...document.querySelectorAll("[data-pane-fold]")].map((e) => e.getAttribute("data-pane-fold")), hurts: [...document.querySelectorAll("[data-behaviour-pane] button")].filter((b) => /^hurt( it)?$/i.test(b.textContent.trim()) && b.offsetParent).length }));
check("2d. The sandbox pane folds into World, Fights, Senses and This creature, with one Hurt button", ["world", "fights", "senses", "creature"].every((f) => pane.folds.includes(f)) && pane.hurts === 1, JSON.stringify(pane));

const sea = (await F("showcase", id))?.water;
const looks = {};
for (const o of ["beach", "ocean"]) {
  await page.selectOption("[data-place-select]", o).catch(() => {});
  await page.waitForFunction(([i, want]) => { const s = window.__floatModels.place(i); return s && s.id.endsWith(`:${want}`) ? s : null; }, [id, o], { timeout: 90_000, polling: 300 }).catch(() => null);
  await page.waitForTimeout(3000);
  looks[o] = (await F("showcase", id))?.water;
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${o}.png` }).catch(() => {});
}
console.log("   water:", JSON.stringify({ sea, ...looks }));
const same = (w) => !!w && !!sea && w.color === sea.color && w.opacity === sea.opacity && w.both && !w.tinted && !w.sides;
check("3. The Beach and Ocean places draw the ocean sandbox's water (same colour and see-through, both sides, flat, untinted)", same(looks.beach) && same(looks.ocean), JSON.stringify(looks));
check("4. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
