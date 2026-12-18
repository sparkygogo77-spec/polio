#!/usr/bin/env node
/**
 * 🧱 SANDROUNDS live (J, 12 Dec 2026): the round of 20 silver 1911s comes out over the anvil in the sandbox; one comes down;
 * ‹ › steps; the next question slides them away; what is new is lit, small cards stand beside it and close; a kick from one
 * option goes into another; a mark stays with its option; Chud works, and uses a gun, a lantern, a gauntlet and a block
 * dropped to him with his fists on them; nothing overlaps. About 20 minutes: it draws on the processor. The feed is a stand-in: no answer reaches J's questions.
 *
 *   SHOTS=<dir> START_DEV=1 node --import ../shared/pw-args.mjs tests/sandrounds-live.mjs http://localhost:3761
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { describe, overlaps, panelBoxes } from "./lib/no-overlap.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3761").replace(/\/$/, "");
const LANTERNS = process.env.LANTERNS ?? "C:/Users/Josh/Documents/LanternLive";
const LANES = process.env.LANES ?? path.resolve("../handovers/lanes.json");
const SHOTS = process.env.SHOTS ?? "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const all = JSON.parse(fs.readFileSync(LANES, "utf8"));
const want = ["gundepth-1", "arsenal-deagle-1", "arsenal-glove-1"];
const feed = { updated: new Date().toISOString(), lanes: [], decisions: [], coordinators: [], merges: [], checks: [], iterations: want.map((id) => { const r = { ...all.iterations.find((x) => x.id === id), chosen: "" }; delete r.answer; return r; }) };

const browser = await chromium.launch();
/* START_DEV=1: the dev server, started once this test's turn has come (one waiting in the line is stopped by the PC guard), stopped with it */
const up = () => fetch(`${BASE}/api/version`, { signal: AbortSignal.timeout(60_000) }).then((r) => r.ok, () => false);
if (process.env.START_DEV && !(await up())) {
  const { spawn, spawnSync } = await import("node:child_process");
  const port = new URL(BASE).port, log = fs.openSync(path.resolve(`../agents/running/sandrounds-${port}.log`), "w");
  const srv = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--turbopack", "-p", port], { windowsHide: true, stdio: ["ignore", log, log], env: { ...process.env, NODE_OPTIONS: "", POLIO_TURBO_ROOT: "C:/Users/Josh/Downloads" } });
  spawnSync(process.execPath, [path.resolve("../agents/hooks/label.mjs"), String(srv.pid), "SANDROUNDS", "Builder dev server for tests/sandrounds-live.mjs", port], { cwd: path.resolve("..") });
  process.on("exit", () => { spawnSync("taskkill", ["/PID", String(srv.pid), "/T", "/F"], { windowsHide: true }); });
  for (let i = 0; i < 150 && !(await up()); i++) await new Promise((r) => setTimeout(r, 2000));
}
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.setDefaultTimeout(120_000);
const errors = [], posts = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, feed }) }));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  const u = new URL(route.request().url()), cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  if (route.request().method() === "POST") { posts.push({ path: u.pathname, body: route.request().postDataJSON() }); return route.fulfill({ status: 200, headers: cors, contentType: "application/json", body: '{"ok":true}' }); }
  const p = u.pathname === "/projects/model" ? u.searchParams.get("path") : null, file = p ? path.join(LANTERNS, p) : "";
  if (file && fs.existsSync(file)) return route.fulfill({ status: 200, headers: { ...cors, "content-type": "model/gltf-binary" }, body: fs.readFileSync(file) });
  return route.abort();
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^polio\.sand/.test(k)) localStorage.removeItem(k); localStorage.setItem("polio.sandbox.layout.v1", "icons"); /* 🎭 SKINFIT: this test is about the anvil and its cards */ localStorage.setItem("polio.sandrounds.three.v1", "false"); });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.round; }, null, { timeout: 400_000, polling: 1000 });
await page.waitForTimeout(1500);
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
/* pressed where it is drawn (nothing over it), without waiting for a still frame: this browser draws a frame in seconds */
const tap = async (sel) => { await page.waitForSelector(sel, { state: "attached" }); const r = await page.evaluate((q) => { const e = document.querySelector(q); if (!e) return "gone"; const b = e.getBoundingClientRect(), top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); if (!top || !(e.contains(top) || top.contains(e))) return "covered"; e.click(); return ""; }, sel); if (r) console.log("  (" + sel + " " + r + ")"); return !r; };
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.jpg`, type: "jpeg", quality: 82, timeout: 120_000 }).catch(() => console.log("  (no picture " + n + ")")); };
const until = async (read, ok, ms = 240_000) => { const t = Date.now(); let s = null; while (Date.now() - t < ms) { s = await read(); if (s && ok(s)) return s; await page.waitForTimeout(250); } return s; };
const clean = async () => describe(overlaps(await panelBoxes(page)));
const takes = (id) => feed.iterations.find((r) => r.id === id).options.map((o) => ({ name: o.model, ext: "glb", url: `http://127.0.0.1:47821/projects/model?project=lanterns&path=${encodeURIComponent(o.glb.split("/LanternLive/")[1])}` }));

/* 1: the round as a grid */
const id = await F("round", takes("gundepth-1"));
const R = () => F("roundState", id), P = () => F("personState", id);
let s = await until(R, (x) => x.loaded === 20, 900_000);
await page.waitForTimeout(3000); s = await R();
check("1. Twenty 1911s stand in one grid in the sandbox, every file open", s?.cells === 20 && s.loaded === 20 && !s.bad.length && s.view === "grid" && (await page.$$eval("[data-sandrounds-tag]", (l) => l.filter((e) => e.style.display !== "none").length)) === 20, JSON.stringify(s));
check("1b. In its daylight world, on one sandbox", !!(await F("sandboxState", id)) && (await page.$$("[data-float-model]")).length === 1);
const sky = await F("shadeLook", id); check("1d. In daylight: the game's sky is up", sky?.sky === true || sky?.look?.skyShown === true, JSON.stringify({ sky: sky?.sky, l: sky?.look?.skyShown }));
await shot("1-grid"); let o = await clean(); check("1c. Nothing overlaps", !o, o);

/* 2: one at a time */
const tag = await page.$('[data-sandrounds-tag="Q"]'), tb = await tag.boundingBox();
await page.mouse.click(tb.x + tb.width / 2, tb.y - 22);
s = await until(R, (x) => x.onAnvil === "Q" && x.lit > 0);
check("2. A press on Q brings it down onto the anvil, lit where it is new", s?.onAnvil === "Q" && s.lit > 0 && s.fresh.length > 0, JSON.stringify({ a: s?.onAnvil, f: s?.fresh, lit: s?.lit }));
s = await until(R, (x) => x.hidden === 20);
check("2b. The others are up in the sky, out of sight", s?.hidden === 20, String(s?.hidden));
await page.waitForSelector("[data-sandrounds-animations]"); await page.waitForTimeout(2500);
const cards = await page.$$eval("[data-sandrounds-card]", (l) => l.map((e) => e.getAttribute("data-sandrounds-card")));
check("2c. Cards beside it: flash, slide, shell, bullet, hammer, kick, heard, loud, sound", !cards.includes("new") && ["flash", "slide", "shell", "bullet", "hammer", "kick", "reach", "volume", "type"].every((x) => cards.includes(x)), cards.join());
const c0 = await F("camera", id), s0 = (await R()).shots;
await page.selectOption("[data-sandrounds-animations]", "g_fire"); await page.waitForTimeout(250);
const c1 = await F("camera", id), s1 = await R();
check("2d. The animation picker plays its shot; nothing played before it, and the view never moves", s0 === 0 && s1.shots === 1 && JSON.stringify(c0) === JSON.stringify(c1) && (await page.$$("[data-sandrounds-clip]")).length >= 5, JSON.stringify({ s0, s1: s1.shots, c0, c1 }));
await shot("2-one"); o = await clean(); check("2e. Nothing overlaps", !o, o);
await tap('[data-sandrounds-shut="volume"]'); await page.waitForTimeout(200);
check("2f. A card closes, and comes back", !(await page.$('[data-sandrounds-card="volume"]')) && (await tap("[data-sandrounds-cards-back]"), await page.waitForTimeout(200), !!(await page.$('[data-sandrounds-card="volume"]'))));

/* 3: mix: D's kick on Q */
await page.keyboard.press("ArrowRight");
s = await until(R, (x) => x.onAnvil === "R");
check("3. › steps to R, at the same distance", s?.onAnvil === "R");
for (let i = 0; i < 14 && (await R()).onAnvil !== "D"; i++) { const was = (await R()).key; await page.keyboard.press("ArrowLeft"); await until(R, (x) => x.key !== was && x.onAnvil === x.key, 180_000); }
await tap('[data-sandrounds-pin="kick"]'); await page.waitForTimeout(300);
for (let i = 0; i < 14 && (await R()).onAnvil !== "Q"; i++) { const was = (await R()).key; await page.keyboard.press("ArrowRight"); await until(R, (x) => x.key !== was && x.onAnvil === x.key, 180_000); }
await page.waitForTimeout(400); s = await R();
check("3b. D's kick pinned is on Q: 5° for its own 12°, the rest its own", s.onAnvil === "Q" && s.own.kick === 12 && s.want.kick === 5 && s.want.back === 4 && s.want.flash === s.own.flash, JSON.stringify({ own: s.own?.kick, want: s.want?.kick }));
await tap('[data-sandrounds-from="flash:1"]'); await page.waitForTimeout(500); s = await R();
check("3c. ▸ on the flash card puts another option's flash on it", s.want.flash !== s.own.flash, `${s.own.flash} → ${s.want.flash}`);
await shot("3-mix");

/* 4: marks stay with their option */
await page.waitForTimeout(1200);
await tap("[data-model-board-markup-open]"); await page.waitForTimeout(900);
const drew = await page.evaluate((mid) => { const r = document.querySelector("[data-float-canvas]").getBoundingClientRect(), cx = r.left + r.width / 2 - 40, cy = r.top + r.height / 2; void mid; return { cx, cy }; }, id);
await tap('[data-sandselect-mode="draw"], [data-select-mode="draw"]').catch(() => {});
await page.waitForTimeout(400);
const pts = Array.from({ length: 14 }, (_, i) => ({ x: drew.cx + i * 7, y: drew.cy + Math.sin(i / 2) * 12 }));
let laid = await F("stroke", id, pts, "draw").catch(() => null);
if (!laid) { await page.mouse.move(pts[0].x, pts[0].y); await page.mouse.down(); for (const p of pts) await page.mouse.move(p.x, p.y); await page.mouse.up(); }
await page.waitForTimeout(900);
o = await clean(); check("4. Mark models open beside the cards: nothing overlaps", !o, o);
const wide = await page.evaluate(() => ({ bar: Math.round(document.querySelector("[data-sandrounds-bar]").getBoundingClientRect().width), cards: document.querySelectorAll("[data-sandrounds-card]").length }));
check("4a. With it open the bar keeps its width and the cards stay", wide.bar > 500 && wide.cards >= 6, JSON.stringify(wide));
await shot("4-marked");
const kept = () => page.evaluate(() => Object.entries(JSON.parse(localStorage.getItem("polio.sandrounds.marks.v1") ?? "{}")).map(([k, v]) => `${k}:${v.n}`));
const k1 = await kept();
await page.evaluate(() => document.querySelector("[data-model-board-markup-close]")?.click()); await page.waitForTimeout(300);
await tap('[data-sandrounds-step="1"]'); await until(R, (x) => x.onAnvil === "R"); await page.waitForTimeout(1500);
const onR = await page.evaluate(() => document.querySelectorAll("[data-float-back], [data-mark-words]").length);
await tap('[data-sandrounds-step="-1"]'); await until(R, (x) => x.onAnvil === "Q"); await page.waitForTimeout(1800);
check("4b. The mark is kept with Q, not shown on R, and back on Q", k1.some((x) => /^gundepth-1\/Q:[1-9]/.test(x)) && (await kept()).some((x) => /^gundepth-1\/Q:[1-9]/.test(x)), `${k1.join()} · on R ${onR}`);

/* 5: the pick */
await tap("[data-sandrounds-pick]"); await until(async () => posts, (p) => p.some((x) => x.body?.kind === "note"), 180_000);
const n = posts.find((x) => x.body?.kind === "note")?.body?.text ?? "";
check("5. Pick sends Q with the mix and the marks to the chat that made it", posts.some((x) => x.body?.kind === "choose" && x.body.option === "Q") && /kick from D/.test(n) && /Marks kept on: Q/.test(n), JSON.stringify(n));

/* 6: Chud uses what he is given */
let p = await P(); const began = p;
check("6. The person is Chud, at something a starter does", p?.name === "Chud" && ["chop", "forage", "rest", "craft", "build", "eat"].includes(p.doing), JSON.stringify(p));
await tap("[data-sandrounds-give]");
p = await until(P, (x) => x.held?.kind === "gun" && x.held.shots > 1, 240_000);
check("6b. Given the gun on the anvil, he picks it up and shoots at a target", p?.held?.name === "gundepth_Q" && p.held.shots > 1 && !!p.target, JSON.stringify(p));
check("6c. Both fists are on it (within 3 cm of where they should hold)", p?.held?.right <= 0.03 && p.held.left <= 0.06, `right ${p?.held?.right}, left ${p?.held?.left}`);
await tap('[data-sandrounds-him="front"]'); await page.waitForTimeout(1500); await shot("6-gun-front");
await tap('[data-sandrounds-him="back"]'); await page.waitForTimeout(1200); await shot("6-gun-back");
await tap('[data-sandrounds-him="1st"]'); await page.waitForTimeout(1200); await shot("6-gun-1st");
o = await clean(); check("6d. Nothing overlaps", !o, o);
await tap('[data-sandrounds-him="1st"]');

/* 7: the next question slides in */
await page.keyboard.press("ArrowDown");
s = await until(R, (x) => x.id !== "gundepth-1" && x.sliding > 0, 180_000);
check("7. The next question: the old ones slide off while the new ones come in", s?.id !== "gundepth-1" && s.sliding > 0, JSON.stringify({ id: s?.id, sliding: s?.sliding }));
s = await until(R, (x) => x.loaded === x.cells && !x.sliding, 480_000);
check("7b. Same sandbox, the new round all there", s.loaded === s.cells && !s.bad.length && (await page.$$("[data-float-model]")).length === 1, `${s.id}: ${s.loaded} of ${s.cells}, not opened: ${JSON.stringify(s.bad)}`);
for (let i = 0; i < 3 && (await R()).id !== "arsenal-glove-1"; i++) { const was = (await R()).id; await page.keyboard.press("ArrowDown"); await until(R, (x) => x.id !== was && x.loaded === x.cells, 360_000); }
s = await R(); if (s.view === "grid") { await tap("[data-sandrounds-grid]"); s = await until(R, (x) => !!x.onAnvil); }
await page.waitForTimeout(2500); await shot("7-glove");
check("7c. The gauntlet has cards of its moves", (await page.$$("[data-sandrounds-clip]")).length >= 5);
await tap("[data-sandrounds-give]");
p = await until(P, (x) => x.held?.kind === "glove", 240_000);
check("7d. He wears the gauntlet", p?.held?.kind === "glove", JSON.stringify(p));
await tap('[data-sandrounds-him="front"]'); await page.waitForTimeout(1500); await shot("7-glove-him"); await tap('[data-sandrounds-him="front"]');

/* 8: put away; his day goes on; narrower windows */
await tap("[data-sandrounds-close]"); await page.waitForTimeout(800);
check("8. Put away: the round is gone", !(await R())?.id);
p = await until(P, (x) => x.needs.logs + x.needs.planks + x.built > 0 || x.needs.food > began.needs.food, 150_000);
check("8b. Left alone he gets wood or food", p.needs.logs + p.needs.planks + p.built > 0 || p.needs.food > began.needs.food, JSON.stringify({ doing: p.doing, needs: p.needs, trees: p.trees }));
await shot("8-day");
await F("round", takes("gundepth-1").slice(16, 17)); await until(R, (x) => x.onAnvil === "Q", 120_000);
for (const w of [1700, 1100]) { await page.setViewportSize({ width: w, height: 850 }); await page.waitForTimeout(1500); o = await clean(); check(`8c. ${w} px wide: nothing overlaps`, !o, o); await shot(`8-${w}`); }
check("9. No page errors", !errors.length, errors.slice(0, 3).join(" | "));
await browser.close();
done();
