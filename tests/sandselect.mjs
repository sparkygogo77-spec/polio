#!/usr/bin/env node
/**
 * 🎯 SANDSELECT (J, 10 Dec 2026: "markup in the sandbox should first start with a selection tool that lets me select
 * things and if i scroll it starts from the very smallest of whatever it is my cursor could be selecting ... scrolling
 * down makes it the bigger option, i should be able to select trees and lakes and the water beds under").
 *
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/sandselect.mjs http://localhost:3293
 *
 * A (no server, the block world in Node):
 *  1. a leaf: this leaf block < the trunk < the tree's leaves < the tree < the wood, fewest blocks first;
 *  2. a look down through a lake: the water block first, then the bed block under it, the bed and the lake with its bed;
 *  3. the ground: this block < the patch of it < the ground round here.
 * B (the Builder's sandbox; skips without J's takes and the Helper):
 *  4. Mark models opens on Select, and the view passes Mark up's layer;
 *  5. the pointer lights the smallest thing under it (1 of N);
 *  6. the wheel down lights the next bigger thing, up the smaller again;
 *  7. on the creature: its part first, the whole creature bigger;
 *  8. a click makes it a mark (Send counts it; the mark names the thing and keeps its box);
 *  9. Draw gives Mark up's pen back (a drawn stroke still makes a mark).
 * Red on base: no models/select/things.ts.
 *
 * Covers: src/features/models/select/things.ts, src/features/models/select/SelectTool.tsx, src/features/models/float/FloatModels.tsx, src/features/markup/model/session.ts, src/features/markup/model/correction.ts
 */
import fs from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
const has = fs.existsSync(new URL("src/features/models/select/things.ts", ROOT));
check("0. there is a picker for the block world (models/select/things.ts)", has);
if (!has) process.exit(done());

const W = await import(new URL("src/features/world/world.ts", ROOT).href);
const T = await import(new URL("src/features/creatures/terrain.ts", ROOT).href);
const S = await import(new URL("src/features/models/select/things.ts", ROOT).href);
const w = W.genWorld("land", 5);
const c = S.cellsOf(w, { ground: "land", seed: 5 });
const show = (l) => l.map((t) => `${t.what} (${S.sizeWords(t)})`).join(" < ");
const rising = (l) => l.every((t, i) => !i || t.count >= l[i - 1].count);

let tree = null;
for (let cx = -2; cx <= 2 && !tree; cx++) for (let cz = -2; cz <= 2 && !tree; cz++) { const t = T.treesOf("land", cx, cz, 5); if (t.length) tree = t[0]; }
const top = tree.logs.at(-1);
const leaf = S.march(c, [tree.x + 10.5, top[1] + 0.5, tree.z + 0.5], [-1, 0, 0]);
const l1 = leaf ? S.ladder(c, leaf) : [];
check("1. a leaf: its block first, then the trunk, the leaves, the tree and the wood, smallest first",
  leaf?.kind === "leaves" && l1[0]?.count === 1 && ["trunk", "leaves", "tree"].every((k) => l1.some((t) => t.kind === k)) && rising(l1) && l1.find((t) => t.kind === "tree").count === tree.logs.length + tree.leaves.length, show(l1));

let lake = null;
for (let x = -60; x < 60 && !lake; x++) for (let z = -60; z < 60 && !lake; z++) { const wt = w.waterAt(x + 0.5, z + 0.5); if (wt !== null && wt - w.heightAt(x + 0.5, z + 0.5) >= 2) lake = [x, z]; }
const wet = S.march(c, [lake[0] + 0.5, 20, lake[1] + 0.5], [0.05, -1, 0.03]);
const l2 = wet ? S.ladder(c, wet) : [];
check("2. through a lake: the water block first, the bed block under it, the bed, the lake and its bed",
  !!wet?.through && l2[0]?.kind === "water" && l2[1]?.kind === "block" && ["bed", "lake", "lakebed"].every((k) => l2.some((t) => t.kind === k)) && rising(l2), show(l2));

let dry = null;
for (let x = 0; x < 80 && !dry; x++) if (w.waterAt(x + 0.5, 0.5) === null && w.heightAt(x + 0.5, 0.5) >= 1 && !T.treesOf("land", Math.floor(x / 32), 0, 5).some((t) => Math.abs(t.x - x) < 4 && Math.abs(t.z) < 4)) dry = x;
const g = S.march(c, [dry + 0.5, 40, 0.5], [0, -1, 0]);
const l3 = g ? S.ladder(c, g) : [];
check("3. the ground: this block < the patch of it < the ground round here", l3[0]?.kind === "block" && l3.some((t) => t.kind === "patch") && l3.at(-1)?.kind === "ground" && rising(l3), show(l3));

/* ------------------------------------------------------------------------------------------- B: the Builder */
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) { console.log("(B skipped: no Builder URL)"); process.exit(done()); }
if (!fs.existsSync("C:/Users/Josh/Documents/LanternLive/creatures/croc/croc_r1_t1.glb")) { console.log("B SKIP: J's takes are not on this PC (LanternLive)"); process.exit(done()); }
const { chromium } = await import("playwright-core");
const { readBoard, seedBoard } = await import("./lib/board.mjs");
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1500, height: 850 } });
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
try {
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
  await seedBoard(page, readBoard("pst"));
  await page.evaluate(() => { try { for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1"]) localStorage.removeItem(k); for (const k of Object.keys(localStorage)) if (/mark/i.test(k) && /float|model/i.test(k)) localStorage.removeItem(k); } catch { /* fresh */ } });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  /* /builder opens on Home first: leave it once it is there */
  await page.waitForFunction(() => { if (window.__floatModels?.view) return true; window.__home?.leave?.(); return false; }, null, { timeout: 300_000, polling: 2000 });
  await page.waitForTimeout(1500);
  const id = await page.evaluate(() => window.__floatModels.sandbox([{ name: "croc_r1_t1", url: "http://127.0.0.1:47821/projects/model?project=lanterns&path=" + encodeURIComponent("creatures/croc/croc_r1_t1.glb"), ext: "glb" }]));
  await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.mainAt ? s : null; }, id, { timeout: 150_000, polling: 1000 }).catch(() => {});
  await page.waitForTimeout(3000);
  await page.evaluate(() => document.querySelector("[data-model-board-markup-open]")?.click());
  await page.waitForTimeout(1500);

  const mode = await page.locator("[data-sandselect-chips]").getAttribute("data-sandselect-chips").catch(() => null);
  const pass = await page.evaluate(() => document.querySelector("[data-sandselect]")?.getAttribute("data-markup-pass") ?? null);
  check("4. Mark models opens on Select, and the view passes Mark up's layer", mode === "select" && pass === "whole", `${mode} ${pass}`);

  const cv = await page.locator("[data-float-canvas] canvas").first().boundingBox();
  /* the world: a spot low in the view (the ground in front of the creature), away from it */
  let world = null, wx = 0, wy = 0;
  const clear = ([x, y]) => page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return !!e && (e.tagName === "CANVAS" || !e.closest("button, a, input, textarea, select, label, [role], aside, [data-model-bar], [data-model-board-markup]")); }, [x, y]);
  for (const [fx, fy] of [[0.15, 0.7], [0.25, 0.75], [0.1, 0.6], [0.35, 0.8], [0.2, 0.55], [0.3, 0.65], [0.12, 0.5]]) {
    wx = cv.x + cv.width * fx; wy = cv.y + cv.height * fy;
    if (!(await clear([wx, wy]))) continue;
    world = await page.evaluate(([x, y]) => window.__sandselect?.hover(x, y), [wx, wy]);
    if (world?.length > 1 && !["creature", "part"].includes(world[0].kind)) break;
  }
  await page.mouse.move(wx - 8, wy); await page.waitForTimeout(150);
  await page.mouse.move(wx, wy, { steps: 4 }); // a hand's move, not one jump
  await page.waitForTimeout(400);
  const lit0 = await page.evaluate(() => window.__sandselect?.lit());
  const label = await page.locator("[data-sandselect-label]").innerText().catch(() => "");
  check("5. the pointer lights the smallest thing under it (1 of N, the label shows it)", !!lit0 && lit0.at === 0 && lit0.of > 1 && lit0.glow && label.includes(world[0].what), `${JSON.stringify(lit0)} | ${world?.map((t) => `${t.what}:${t.blocks}`).join(" < ")} | ${label.replace(/\n/g, " / ")}`);

  await page.mouse.wheel(0, 120);
  await page.waitForTimeout(300);
  const lit1 = await page.evaluate(() => window.__sandselect?.lit());
  await page.mouse.wheel(0, -120);
  await page.waitForTimeout(300);
  const lit2 = await page.evaluate(() => window.__sandselect?.lit());
  const under = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? `${e.tagName.toLowerCase()}${[...e.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `[${a.name}]`).join("")}` : "none"; }, [wx, wy]);
  check("6. the wheel down lights the next bigger thing, up the smaller again", lit1?.at === 1 && lit1.what === world[1].what && lit2?.at === 0, `${lit1?.what} → ${lit2?.what} (under the pointer: ${under})`);

  /* the creature: scan the view for a spot on it */
  let body = null;
  for (let gy = 0.2; gy <= 0.8 && !body; gy += 0.05) for (let gx = 0.2; gx <= 0.8 && !body; gx += 0.05) {
    const r = await page.evaluate(([x, y]) => window.__sandselect?.hover(x, y), [cv.x + cv.width * gx, cv.y + cv.height * gy]);
    if (r?.[0] && ["creature", "part"].includes(r[0].kind) && /croc/i.test(r.at(-1).what)) body = r;
  }
  check("7. on the creature: a part of it first, the whole creature as the bigger thing", !!body && body.at(-1).kind === "creature" && /croc/i.test(body.at(-1).what), body ? body.map((t) => t.what).join(" < ") : "the creature was not found under the pointer");

  const sent = async () => Number(await page.locator("[data-mark3d-send]").first().getAttribute("data-mark3d-send").catch(() => "0")) || 0;
  const before = await sent();
  await page.mouse.move(wx, wy);
  await page.waitForTimeout(300);
  await page.mouse.wheel(0, 120);
  await page.waitForTimeout(300);
  const want = (await page.evaluate(() => window.__sandselect?.lit()))?.what;
  await page.mouse.click(wx, wy);
  await page.waitForTimeout(700);
  const after = await sent();
  const cs = await page.evaluate((i) => window.__floatModels.corrections(i), id);
  const pk = cs.at(-1)?.strokes?.[0]?.picked;
  check("8. a click makes the lit thing a mark (Send counts one more; the mark names it and keeps its box)", after === before + 1 && pk?.what === want && pk.box?.min?.length === 3 && pk.blocks > 0, `${before} → ${after} | ${JSON.stringify(pk)}`);

  const lines0 = await page.evaluate((i) => window.__floatModels.strokes(i).length, id);
  await page.evaluate(() => document.querySelector('[data-sandselect-mode="draw"]')?.click());
  await page.waitForTimeout(500);
  const pass2 = await page.evaluate(() => document.querySelector("[data-float-canvas]")?.closest("[data-markup-pass='whole']") ? "whole" : "none");
  const x = cv.x + cv.width * 0.45, y = cv.y + cv.height * 0.4;
  await page.mouse.move(x, y); await page.mouse.down();
  for (let k = 1; k <= 16; k++) await page.mouse.move(x + 50 * Math.cos(k / 2.5), y + 30 * Math.sin(k / 2.5), { steps: 2 });
  await page.mouse.up();
  await page.waitForTimeout(800);
  const lines1 = await page.evaluate((i) => window.__floatModels.strokes(i).length, id);
  check("9. Draw gives Mark up's pen back (the view no longer passes the layer; a stroke makes a mark)", pass2 === "none" && lines1 === lines0 + 1, `${pass2} strokes ${lines0} → ${lines1}`);
  await page.screenshot({ path: "tests/.sandselect-last.png" }).catch(() => {});
} finally {
  await browser.close();
}
process.exit(done());
