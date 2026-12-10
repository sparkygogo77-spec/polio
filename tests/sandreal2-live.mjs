#!/usr/bin/env node
/**
 * 🌫 SANDREAL2 in a real Builder: J's croc (croc_r3_t1) and Godzilla in one sandbox, J's files served from
 * Documents/LanternLive/creatures by a small server here (no Helper needed).
 *   1. The game's mobs are out round them (cows, pigs, sheep, chickens), no duckbill; the near ones are drawn.
 *   2. Sky always on (J: "way too foggy when i turned sky on always"): the haze starts past the camera's distance to
 *      what it looks at, so the land round the creatures is clear.
 *   3. Godzilla's atomic breath: the light is pulled down while the beam is out, and comes back after.
 * Pictures go to $SHOTS (default handovers/open/sandreal2/round-1).
 *
 *   node --import ../shared/pw-args.mjs tests/sandreal2-live.mjs http://localhost:3292
 */
import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { createReadStream, existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, normalize } from "node:path";
import sharp from "sharp";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3292").replace(/\/$/, "");
const SHOTS = process.env.SHOTS ?? join(process.cwd(), "..", "handovers", "open", "sandreal2", "round-1");
mkdirSync(SHOTS, { recursive: true });
const LIB = join(homedir(), "Documents", "LanternLive", "creatures");
const files = createServer((req, res) => {
  const p = normalize(join(LIB, decodeURIComponent((req.url ?? "/").split("?")[0])));
  if (!p.startsWith(LIB) || !existsSync(p)) { res.writeHead(404, { "access-control-allow-origin": "*" }); res.end(); return; }
  res.writeHead(200, { "content-type": "model/gltf-binary", "access-control-allow-origin": "*" });
  createReadStream(p).pipe(res);
}).listen(3293);
const FILES = "http://localhost:3293/";

const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 900 s"); void browser.close(); process.exit(1); }, 900_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { for (const k of ["polio.sandbox.sizes.v1", "polio.sandbox.v1"]) localStorage.removeItem(k); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);

const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const finish = async () => { clearTimeout(watchdog); await browser.close(); files.close(); process.exit(done()); };
const shot = async (name) => { const b = await page.screenshot(); await sharp(b).resize(640).webp({ quality: 70 }).toFile(join(SHOTS, `${name}.webp`)); };

const GZ = { name: "godzilla_d02_t5", url: FILES + "godzilla/godzilla_d02_t5.glb", ext: "glb" };
const CROC = { name: "croc_r3_t1", url: FILES + "croc/croc_r3_t1.glb", ext: "glb" };
const id = await F("sandbox", [GZ, CROC]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 1 && s.mainAt ? s : null; }, id, { timeout: 400_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("0. Godzilla's sandbox opens with the croc", !!st0, st0 ? "" : "no sandbox");
if (!st0) await finish();

/* 1 */
const mobs = await page.waitForFunction((i) => { const m = window.__floatModels.mobs(i); const n = m ? Object.values(m.census).reduce((a, c) => a + c.alive, 0) : 0; return n >= 4 ? m : null; }, id, { timeout: 120_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
const kinds = Object.keys(mobs?.census ?? {});
check("1. the game's mobs are out round them, no duckbill; the near ones are drawn",
  !!mobs && kinds.some((k) => ["cow", "pig", "sheep", "chicken"].includes(k)) && !kinds.includes("duckbill") && mobs.near.slice(0, 3).every((p) => p.shown),
  mobs ? `${JSON.stringify(mobs.census)} · nearest ${mobs.near.slice(0, 4).map((p) => `${p.kind} ${p.d}`).join(", ")}` : "none");
await shot("1-mobs");

/* 2 */
await F("shadeLook", id, { on: true, sky: "always" });
await page.waitForTimeout(2500);
const fogNow = await F("mobs", id);
check("2. sky always on: the haze starts past the camera's distance to what it looks at (the land round them clear)",
  !!fogNow?.fog && fogNow.fog.near > fogNow.eye + 60,
  `camera ${fogNow?.eye} blocks from what it looks at · haze ${fogNow?.fog?.near} to ${fogNow?.fog?.far}`);
await shot("2-sky-always");

/* 3 */
const before = (await F("mobs", id))?.light ?? 1;
await F("playOnly", id, "gz_atomic_breath");
let lowest = 1;
for (let i = 0; i < 16; i++) { await page.waitForTimeout(500); const m = await F("mobs", id); lowest = Math.min(lowest, m?.light ?? 1); if (i === 9) await shot("3-beam"); }
check("3. Godzilla's atomic breath: the light is pulled down while the beam is out", before > 0.95 && lowest < 0.6, `light ${before} before · ${lowest} at its darkest`);

check("4. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
await finish();
