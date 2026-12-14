#!/usr/bin/env node
/** 🎪 SANDSTAGE live: the open rounds alive on arrival, villagers shoot until empty and reload on a press, the Monarch walks, ten crocodiles share a pond. Its feed is a stand-in.
 *   SHOTS=<dir> START_DEV=1 node --import ../shared/pw-args.mjs tests/sandstage-live.mjs http://localhost:3818 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { describe, overlaps, panelBoxes } from "./lib/no-overlap.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3818").replace(/\/$/, "");
const LANTERNS = process.env.LANTERNS ?? "C:/Users/Josh/Documents/LanternLive";
const LANES = process.env.LANES ?? path.resolve("../handovers/lanes.json");
const SHOTS = process.env.SHOTS ?? "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const all = JSON.parse(fs.readFileSync(LANES, "utf8"));
const want = ["doomperfect-1", "gun1911b-1", "mobduels-croc_wolf-1", "arsenal-glove-1"];
const PIC = all.iterations.filter((r) => (r.options?.length ?? 0) > 1 && r.options.every((o) => !o.glb && !o.model && /\.(png|webp|jpe?g)$/i.test(o.picture ?? ""))).at(-1).id;
const feed = { updated: new Date().toISOString(), lanes: [], decisions: [], coordinators: [], merges: [], checks: [], iterations: [...want, PIC].map((id) => { const r = { ...all.iterations.find((x) => x.id === id), chosen: "" }; delete r.answer; return r; }) };

const browser = await chromium.launch();
/* START_DEV=1: the dev server, started once this test's turn has come (one waiting in the line is stopped by the PC guard), stopped with it */
const up = () => fetch(`${BASE}/api/version`, { signal: AbortSignal.timeout(60_000) }).then((r) => r.ok, () => false);
if (process.env.START_DEV && !(await up())) {
  const { spawn, spawnSync } = await import("node:child_process");
  const port = new URL(BASE).port, log = fs.openSync(path.resolve(`../agents/running/sandstage-${port}.log`), "w");
  const srv = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--webpack", "-p", port], { windowsHide: true, stdio: ["ignore", log, log], env: { ...process.env, NODE_OPTIONS: "", POLIO_TURBO_ROOT: "C:/Users/Josh/Downloads" } });
  spawnSync(process.execPath, [path.resolve("../agents/hooks/label.mjs"), String(srv.pid), "SANDSTAGE", "Builder dev server for tests/sandstage-live.mjs", port], { cwd: path.resolve("..") });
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
  const pic = u.pathname.startsWith("/lanes/file/") ? path.resolve("..", decodeURIComponent(u.pathname.slice(12))) : "";
  if (/\.(png|webp|jpe?g)$/i.test(pic) && fs.existsSync(pic)) return route.fulfill({ status: 200, headers: { ...cors, "content-type": `image/${pic.split(".").pop()}` }, body: fs.readFileSync(pic) });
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
const el = (q) => page.evaluate((q) => { const e = document.querySelector(q); if (!e) return false; e.click(); return true; }, q);
const id = await F("round", takes("gun1911b-1"));
const R = () => F("roundState", id);
page.on("console", (m) => { if (process.env.HEAP && m.type() === "error") console.log("  !", m.text().slice(0, 300)); });
const ONLY = process.env.ONLY ?? "";
const go = async (name) => { for (let i = 0; i < 6; i++) { const s = await R(); if (s?.id === name) return; await el('[data-sandrounds-ask="1"]'); await page.waitForTimeout(700); } };

let s = await until(R, (x) => x.id === "gun1911b-1", 300_000); await go("doomperfect-1");
s = await until(R, (x) => x.id === "doomperfect-1" && x.loaded === x.cells, 300_000);
check("1. The Monarchs stand on the ground, not over the anvil", s?.where === "ground" && s.loaded === 10 && !s.bad.length, JSON.stringify({ w: s?.where, l: s?.loaded, b: s?.bad }));
await page.waitForTimeout(2000); await shot("1-monarchs");
await page.evaluate(() => document.querySelector("[data-sandrounds]").dispatchEvent(new CustomEvent("sandrounds:pick", { detail: "J" })));
const a0 = (await until(R, (x) => x.view === "one" && x.key === "J")).spots.find((x) => x[0] === "J");
const walked = await until(R, (x) => { const p = x.spots.find((q) => q[0] === "J"); return Math.hypot(p[1] - a0[1], p[3] - a0[3]) > 0.5; }, 120_000);
check("1b. One walks about by itself", !!walked && Math.hypot(walked.spots.find((q) => q[0] === "J")[1] - a0[1], walked.spots.find((q) => q[0] === "J")[3] - a0[3]) > 0.5);
await shot("1-monarch-one");
await el('[data-sandrounds-clip="cast"]'); s = await until(R, (x) => x.clip === "cast", 10_000);
check("2. A key starts its clip and the bar says so", s?.clip === "cast" && /cast/.test(await page.textContent("[data-sandrounds-time]")), await page.textContent("[data-sandrounds-time]"));
await el("[data-sandrounds-pause]"); await page.waitForTimeout(800); const t1 = (await R()).time?.at; await page.waitForTimeout(1500); const t2 = (await R()).time?.at;
check("2b. Pause holds the frame", t1 !== undefined && t1 === t2, `${t1} ${t2}`); await shot("2-bar");
const lit0 = (await R()).lit; await el('[data-sandrounds-shut="new"]'); await page.waitForTimeout(800);
check("3. Closing the New card turns its light off", (await R()).lit === 0, `${lit0} before`);

await go("gun1911b-1"); s = await until(R, (x) => x.id === "gun1911b-1" && x.loaded === x.cells, 400_000);
await page.evaluate(() => document.querySelector("[data-sandrounds]").dispatchEvent(new CustomEvent("sandrounds:pick", { detail: "B" })));
s = await until(R, (x) => x.cast?.length === 3 && x.cast.every((m) => m.held), 300_000);
check("4. Three villagers hold the gun", s?.cast?.length === 3 && new Set(s.cast.map((m) => m.name)).size === 3, JSON.stringify(s?.cast?.map((m) => [m.name, m.mag, m.clip])));
s = await until(R, (x) => x.cast.filter((m) => m.mag === 0 && m.clip === "g_empty").length === 3, 300_000);
check("4b. They shoot until empty, the slide stays back", !!s && s.cast.every((m) => m.mag === 0 && m.clip === "g_empty") && s.cast.some((m) => m.held.shots >= 8), JSON.stringify(s?.cast?.map((m) => [m.mag, m.clip, m.held?.shots])));
await shot("4-empty");
/* the man whose legs are in clear view */
let tried = []; for (const m of s.cast) { const now = (await R()).cast.find((x) => x.name === m.name), [x, y] = now.screen; const top = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, [x, y]); tried.push([m.name, x, y, top]); if (top !== "CANVAS") continue; await page.mouse.click(x, y); const r = await until(R, (q) => q.cast.some((c) => c.mag > 0), 8000); if (r?.cast.some((c) => c.mag > 0)) break; }
s = await R(); check("4c. A press on an empty one reloads him", s.cast.some((m) => m.mag > 0), JSON.stringify([tried, s.cast.map((m) => [m.name, m.mag, m.clip])])); await shot("4-reload");

await go("mobduels-croc_wolf-1"); s = await until(R, (x) => x.id === "mobduels-croc_wolf-1" && x.where === "pond" && x.loaded === 10 && !x.sliding, 400_000);
check("5. All ten share one pond, each on its own ledge", s?.where === "pond" && s.loaded === 10 && new Set(s.spots.map((x) => `${x[1]},${x[3]}`)).size === 10, JSON.stringify(s?.spots?.slice(0, 3)));
await el("[data-sandrounds-grid]"); await page.waitForTimeout(600); if ((await R()).view !== "grid") await el("[data-sandrounds-grid]"); await page.waitForTimeout(3000); await shot("5-pond");
await page.evaluate(() => document.querySelector("[data-sandrounds]").dispatchEvent(new CustomEvent("sandrounds:pick", { detail: "C" }))); await page.waitForTimeout(3000); await shot("5-ledge");
await F("sandboxAdd", { name: "mammoth_r1_t1", url: takes("gun1911b-1")[0].url.replace(/path=.*/, "path=" + encodeURIComponent("creatures/mammoth/mammoth_r1_t1.glb")) });
{ const far = (x) => { const g = x?.guests?.find((q) => /mammoth/.test(q.id)); return g?.at ? Math.hypot(g.at[0], g.at[2]) : null; }, read = () => F("sandboxState", id);
  const g0 = far(await until(read, (x) => far(x) > 30, 60_000)), g1 = far(await until(read, (x) => far(x) !== null && far(x) < g0 - 6, 120_000)); check("5b. A mob he adds starts outside and walks in", g0 > 36 && g1 < g0 - 6, `${g0} to ${g1}`); }
await el("[data-sandrounds-letgo]"); await page.waitForTimeout(12000); await shot("6-let-go");
{ const g = (await F("sandboxState", id))?.guests?.filter((q) => /croc/.test(q.id)); check("6. Let go, a living crocodile is there", !!g?.length, JSON.stringify(g)?.slice(0, 200)); }
await el("[data-sandrounds-close]"); await page.waitForTimeout(3000); s = await R();
check("7. Put away: back in his own place", s?.where === "anvil" && !s.id && !/pond/.test(JSON.stringify(await F("placeState", id).catch(() => null)) ?? ""), JSON.stringify({ w: s?.where, id: s?.id }));
await el("[data-sandrounds-greet]"); s = await until(R, (x) => x.arriving && x.loaded === x.cells && x.drifting, 300_000); await page.waitForTimeout(6000);
check("8. The open rounds stand alive, the view drifts", !!s?.arriving && s.drifting && s.cast.length > 0, JSON.stringify({ c: s?.cells, cast: s?.cast?.length })); await shot("8-arrive");
await page.keyboard.press("Shift"); await page.waitForTimeout(500); check("8b. Any key takes the view", (await R()).drifting === false);
await el("[data-sandrounds-board]"); await page.waitForTimeout(700);
check("8c. Every question is an icon", (await page.$$("[data-sandrounds-icon]")).length === feed.iterations.length, JSON.stringify(await page.$$eval("[data-sandrounds-icon]", (l) => l.map((e) => e.dataset.sandroundsIcon)))); await shot("9-icons");
let o2 = await clean(); check("8d. The icons overlap nothing", !o2, o2);
await el('[data-id="' + PIC + '"]'); await page.waitForTimeout(2500);
const pb = await page.evaluate(() => { const b = document.querySelector("[data-sandrounds-picture]")?.getBoundingClientRect(); return b ? [b.left, b.right, innerWidth] : null; });
check("8e. A round without a model floats at the side, the sandbox in view", !!pb && pb[0] > pb[2] * 0.55, JSON.stringify(pb)); await shot("10-picture");
o2 = await clean(); check("8f. It overlaps nothing", !o2, o2); await el("[data-sandrounds-pic-close]");
s = await F("personState", id); if (s?.built) check("10. His house is solid", s.house.length > 0 && s.house.every(Boolean), JSON.stringify([s.built, s.house])); else console.log("  (no house yet)");
const o = await clean(); check("9. Nothing overlaps", !o, o);
check("No errors on the page", !errors.length, errors.slice(0, 3).join(" | "));
await browser.close(); done();
