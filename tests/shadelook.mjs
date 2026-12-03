#!/usr/bin/env node
/**
 * 🌿 SHADELOOK (J, 3 Dec: "I want my game to look like my actual shaded in game which it doesnt yet … I need the
 * foliage to not looke like this either"; his reference: Minecraft + Complementary Unbound + Lantern Ring).
 *
 *   node --import ../shared/pw-args.mjs tests/shadelook.mjs http://localhost:3388
 *   SHOTS=<dir> GPU=1 … also saves pictures (GPU=1: the graphics-card switches, for judging the look)
 *
 * 1. Source: the sandbox's picture pass carries the pack's grade; plants have picture coordinates.
 * 2. A sandbox with the spider: leaves are cut out, sway and cast; grass and flowers are cut-out tufts that sway, with
 *    extra short grass; blocks wear pictures; the grade is on; on the board the background J picks stays (no sky, no haze).
 * 3. In Fly (first person): the game sky with clouds is up, with the border haze only at the world's edge.
 * 4. Frame time is measured; wind moves; Lantern glow switches on; Game look off takes the grade and sky away.
 * Red on base: no shadeLook hook, leaves solid and casting nothing.
 */
import { chromium } from "playwright-core";
import { readFileSync, mkdirSync } from "node:fs";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3388").replace(/\/$/, "");
const SHOTS = process.env.SHOTS ?? "";
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const { check, done } = checker();

const light = readFileSync(new URL("../src/features/models/float/light.ts", import.meta.url), "utf8");
const mesh = readFileSync(new URL("../src/features/world/mesh.ts", import.meta.url), "utf8");
check("1a. The sandbox's picture pass has the pack's grade (Complementary tonemap, vignette)", /vec3 grade\(vec3 color\)/.test(light) && /if \(game > 0\.5\) straight = grade\(straight\)/.test(light));
check("1b. Plants carry picture coordinates (their cut-out tufts need them)", /setAttribute\("uv"/.test(mesh));

const args = process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"] : [];
const browser = await chromium.launch({ args });
const watchdog = setTimeout(() => { console.log("watchdog: 600 s"); void browser.close(); process.exit(1); }, 600_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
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
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.look.v1"); } catch {} window.__home?.leave?.(); });
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const has = await page.evaluate(() => typeof window.__floatModels.shadeLook === "function");
check("2. The sandbox can say how its world is drawn (shadeLook)", has);

const SPIDER = { name: "spider_orb", url: H + encodeURIComponent("creatures/spider/orb/spider_orb.glb"), ext: "glb" };
const id = await F("sandbox", [SPIDER]);
await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).catch(() => null);
await page.waitForTimeout(4000);
/* On a server without the look (the live site before the merge), the pictures are the "before" ones. */
if (!has) {
  if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/board.png` }).catch(() => {}); await F("fly", id, "walk"); await page.waitForTimeout(3000); await page.screenshot({ path: `${SHOTS}/play.png` }).catch(() => {}); }
  clearTimeout(watchdog); await browser.close(); process.exit(done());
}
const a = await F("shadeLook", id);
const M = a?.meshes ?? {};
console.log("   board:", JSON.stringify({ ...a, meshes: Object.fromEntries(Object.entries(M).map(([k, v]) => [k, `${v.n}${v.cast ? " cast" : ""}${v.map ? " map" : ""}${v.alphaTest ? ` cut${v.alphaTest}` : ""}${v.sway ? " sway" : ""}`])) }));
check("2a. Leaves are cut out (see-through picture), both sides, swaying, and cast shadows", !!M.leaves && M.leaves.alphaTest >= 0.3 && M.leaves.map && M.leaves.side === 2 && M.leaves.sway && M.leaves.cast, JSON.stringify(M.leaves));
check("2b. Logs wear bark and cast too", !!M.logs && M.logs.map && M.logs.cast, JSON.stringify(M.logs));
check("2c. Grass and flowers are cut-out tufts that sway, flowers on their own stems", !!M.plants && M.plants.alphaTest > 0 && M.plants.sway && !!M.flowers && M.flowers.sway && M.flowers.alphaTest > 0, JSON.stringify([M.plants, M.flowers]));
check("2d. Blocks and grass blocks wear pixel pictures (not flat colour)", !!M.blocks?.map && !!M.grass?.map, JSON.stringify([M.blocks, M.grass]));
check("2e. The game grade is on; on the board the background J picks still shows (no game sky, no haze)", a.grade && !a.sky && a.background === "clear" && a.fog === null, JSON.stringify({ grade: a.grade, sky: a.sky, bg: a.background, fog: a.fog }));
if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/board.png` }).catch(() => {}); }

await F("fly", id, "walk");
await page.waitForTimeout(2500);
const b = await F("shadeLook", id);
console.log("   play:", JSON.stringify({ look: b.look, sky: b.sky, fog: b.fog, bg: b.background, fp: b.firstPerson }));
check("3a. In Play the game sky (gradient, sun glow, clouds) is up behind the world", b.firstPerson && b.sky && b.background === "clear" && b.look.skyShown);
check("3b. The haze sits only at the world's edge, in the sky's horizon colour (clear near you)", !!b.fog && typeof b.fog === "object" && b.fog.near >= b.fog.far * 0.65 && b.fog.far > b.fog.near, JSON.stringify(b.fog));
if (SHOTS) await page.screenshot({ path: `${SHOTS}/play.png` }).catch(() => {});
const w1 = b.wind;
await page.waitForTimeout(1200);
const c = await F("shadeLook", id, { glow: true });
await page.waitForTimeout(800);
const d = await F("shadeLook", id);
check("4a. Frame time is measured (ms per frame)", d.look.ms > 0 && d.look.fps > 0, `${d.look.ms} ms, ${d.look.fps} fps`);
check("4b. The wind moves (leaves and grass sway over time)", d.wind > w1, `${w1} → ${d.wind}`);
check("4c. Lantern glow switches the green motes on", d.motes && d.look.glow);
if (SHOTS) await page.screenshot({ path: `${SHOTS}/play-glow.png` }).catch(() => {});
const e = await F("shadeLook", id, { on: false, glow: false });
await page.waitForTimeout(600);
const f = await F("shadeLook", id);
check("4d. Game look off: no grade, no game sky, no haze", !f.grade && !f.sky && f.fog === null, JSON.stringify({ grade: f.grade, sky: f.sky, fog: f.fog }));
if (SHOTS) await page.screenshot({ path: `${SHOTS}/play-look-off.png` }).catch(() => {});
await F("shadeLook", id, { on: true });
const pane = await page.evaluate(() => ({ look: !!document.querySelector('[data-game-look="on"]'), ms: !!document.querySelector("[data-frame-ms]") }));
check("4e. The World pane has the Game look switches and the frame time", pane.look && pane.ms, JSON.stringify(pane));
void c; void e;
check("5. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
process.exit(done());
