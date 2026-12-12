#!/usr/bin/env node
/**
 * 🔨 ANVILFORGE live (J, 12 Dec 2026): a round's gun comes out of the lava in the smith's tongs, then its parts one at a
 * time; parts come off, go back on, pull apart, and lead to their own option; a right click gives a part's settings and
 * Polish again goes to the chat; an option that comes in later is announced; Aim has the sights up in his hand; the sun
 * moves the light; the lantern looks at him; nothing overlaps. The feed is a stand-in: nothing reaches J's questions.
 *
 *   SHOTS=<dir> START_DEV=1 node --import ../shared/pw-args.mjs tests/anvilforge-live.mjs http://localhost:3775
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { describe, overlaps, panelBoxes } from "./lib/no-overlap.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3775").replace(/\/$/, "");
const LANTERNS = process.env.LANTERNS ?? "C:/Users/Josh/Documents/LanternLive";
const LANES = process.env.LANES ?? path.resolve("../handovers/lanes.json");
const SHOTS = process.env.SHOTS ?? "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const whole = { ...JSON.parse(fs.readFileSync(LANES, "utf8")).iterations.find((x) => x.id === "attach1911-1"), chosen: "" };
delete whole.answer;
/* the crown comes in later */
const feed = { updated: new Date().toISOString(), lanes: [], decisions: [], coordinators: [], merges: [], checks: [], iterations: [{ ...whole, options: whole.options.filter((o) => o.key !== "V") }] };
const browser = await chromium.launch();
const up = () => fetch(`${BASE}/api/version`, { signal: AbortSignal.timeout(60_000) }).then((r) => r.ok, () => false);
if (process.env.START_DEV && !(await up())) {
  const { spawn, spawnSync } = await import("node:child_process");
  const port = new URL(BASE).port, log = fs.openSync(path.resolve(`../agents/running/anvilforge-${port}.log`), "w");
  const srv = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--turbopack", "-p", port], { windowsHide: true, stdio: ["ignore", log, log], env: { ...process.env, NODE_OPTIONS: "", POLIO_TURBO_ROOT: "C:/Users/Josh/Downloads" } });
  spawnSync(process.execPath, [path.resolve("../agents/hooks/label.mjs"), String(srv.pid), "ANVILFORGE", "Builder dev server for tests/anvilforge-live.mjs", port], { cwd: path.resolve("..") });
  process.on("exit", () => { spawnSync("taskkill", ["/PID", String(srv.pid), "/T", "/F"], { windowsHide: true }); });
  for (let i = 0; i < 150 && !(await up()); i++) await new Promise((r) => setTimeout(r, 2000));
}
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.setDefaultTimeout(120_000);
const errors = [], posts = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error" && !/ERR_FAILED|Failed to load resource/.test(m.text())) console.log("  console:", m.text().slice(0, 300)); });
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
await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^polio\.(sand|anvil)/.test(k)) localStorage.removeItem(k); localStorage.setItem("polio.sandbox.layout.v1", "icons"); });
/* FROM=2: he has had this gun before, so nothing is forged and the parts are looked at straight away */
const FROM = Number(process.env.FROM ?? 1), STEPS = (process.env.STEPS ?? "2,3,4,5,6,7").split(",");
if (FROM > 1) await page.evaluate(() => localStorage.setItem("polio.anvil.seen.v1", '["on_fitted"]'));
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.round; }, null, { timeout: 400_000, polling: 1000 });
await page.waitForTimeout(1500);
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const tap = async (sel) => { await page.waitForSelector(sel, { state: "attached" }); const r = await page.evaluate((q) => { const e = document.querySelector(q); if (!e) return "gone"; const b = e.getBoundingClientRect(), top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); if (!top || !(e.contains(top) || top.contains(e))) return `covered by ${top?.outerHTML.slice(0, 120)}`; e.click(); return ""; }, sel); if (r) throw new Error(`${sel}: ${r}`); };
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.jpg`, type: "jpeg", quality: 82, timeout: 120_000 }).catch(() => console.log("  (no picture " + n + ")")); };
const until = async (read, ok, ms = 240_000) => { const t = Date.now(); let s = null; while (Date.now() - t < ms) { s = await read(); if (s && ok(s)) return s; await page.waitForTimeout(120); } return s; };
const clean = async () => describe(overlaps(await panelBoxes(page)));
const set = async (sel, v) => { await page.$eval(sel, (e, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(e, String(v)); e.dispatchEvent(new Event("input", { bubbles: true })); }, v); await page.waitForTimeout(400); };
const take = (o) => ({ name: o.model, ext: "glb", url: `http://127.0.0.1:47821/projects/model?project=lanterns&path=${encodeURIComponent(o.glb.split("/LanternLive/")[1])}` });

/* 1: the fitted gun on the anvil, from the lava */
const id = await F("round", [take(whole.options[0])]);
const A = async () => (await F("anvil", id))?.forge ? await F("anvil", id) : null, G = async () => (await A())?.forge ?? null;
const seen = new Set(); let widest = 0, s = null, o = "", h = null;
if (FROM === 1) {
s = await until(G, (x) => { if (x.step) { seen.add(`${x.doing}:${x.step}`); widest = Math.max(widest, x.tongs ?? 0); } return x.step === "pull"; }, 240_000);
await shot("1-lava");
check("1. The gun comes out of the lava, and its parts wait", s?.doing === "whole" && s.parts.length === 6 && s.parts.every((p) => p.owed && !p.visible), JSON.stringify(s));
await until(G, (x) => { if (x.step) seen.add(`${x.doing}:${x.step}`); return x.step === "strike" || !x.busy; }); await page.waitForTimeout(500); await shot("1b-strike");
await until(G, (x) => { if (x.step) seen.add(`${x.doing}:${x.step}`); return x.step === "carry" || !x.busy; }); await shot("1c-carry");
const counts = []; s = await until(G, (x) => { if (x.step) seen.add(`${x.doing}:${x.step}`); const n = x.parts.filter((p) => p.visible).length; if (counts.at(-1) !== n) counts.push(n); return !x.busy; }, 600_000);
check("1d. Three blows a piece, then each part alone, one after another", s && !s.busy && counts.join().endsWith("0,1,2,3,4,5,6") && s.given >= 7 && s.strikes >= 14, JSON.stringify({ counts, given: s?.given, strikes: s?.strikes }));
check("1e. The tongs reach the piece all the way", widest < 0.75, String(widest));
await page.waitForTimeout(3500); await shot("1f-all-on");
o = await clean(); check("1g. Nothing overlaps", !o, o);
} else { await until(G, (x) => x.parts.length === 6, 900_000); await until(() => F("roundState", id), (x) => x.loaded === x.cells && x.onAnvil === "A", 600_000); await page.waitForTimeout(3000); }

if (STEPS.includes("2")) try {
/* 2: hover, its option, off and on, apart */
await tap("[data-forge-apart]"); await until(G, (x) => x.parts.every((p) => p.out === 1)); await page.waitForTimeout(600); await shot("2-apart");
const at = await F("anvilPartAt", id, "mag_mesh"); await page.mouse.move(at[0] - 3, at[1]); await page.mouse.move(at[0], at[1]);
const info = await page.waitForFunction(() => document.querySelector('[data-forge-info="mag"]')?.textContent, null, { timeout: 60_000 }).then((h) => h.jsonValue()).catch(() => "");
if (!info) console.log("  hover", at, await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e?.outerHTML.slice(0, 160); }, at), await F("anvilPartAt", id, "mag_mesh"));
check("2. Pointing at the magazine says what it is, its bullets, and its option", /Long 14/.test(info) && /bullets 14/.test(info) && /Open O/.test(info), info);
await shot("2b-hover");
await tap('[data-forge-flip="mag"]'); s = await until(G, (x) => !x.parts.find((p) => p.group === "mag").visible, 30_000);
check("2c. It comes off", !s.parts.find((p) => p.group === "mag").on);
await tap('[data-forge-flip="mag"]'); s = await until(G, (x) => x.parts.find((p) => p.group === "mag").visible, 30_000);
check("2d. And goes back on", s.parts.find((p) => p.group === "mag").on);
await tap("[data-forge-apart]"); await until(G, (x) => x.parts.every((p) => p.out === 0));
} catch (e) { check("2x. This step ran to its end", false, e.message.slice(0, 200)); }

if (STEPS.includes("3")) try {
/* 3: right click: the light's settings */
const la = await F("anvilPartAt", id, "rail_mesh"); await page.mouse.click(la[0], la[1], { button: "right" });
await page.waitForSelector("[data-forge-menu]"); const which = await page.getAttribute("[data-forge-menu]", "data-forge-menu");
const ids = await page.$$eval("[data-forge-set]", (l) => l.map((e) => e.dataset.forgeSet));
check("3. A right click on the light: distance, power, width, shader", which === "rail" && ["reach", "power", "width", "shine", "shade"].every((x) => ids.includes(x)), `${which}: ${ids}`);
const l0 = (await G()).lamp; await set('[data-forge-set="power"]', 3); const l1 = (await G()).lamp;
check("3b. Its power lights the world more", l0 > 0 && l1 > l0 * 2.5, `${l0} → ${l1}`);
await page.fill("[data-forge-words]", "brighter, longer"); await tap("[data-forge-polish]"); await page.waitForSelector("[data-forge-said]");
const note = posts.find((p) => p.body?.kind === "note")?.body;
check("3c. Polish again goes to the round's chat with his words and numbers, and answers nothing", note?.target === "attach1911-1" && /end of this turn/.test(note.text) && /brighter, longer/.test(note.text) && /Power: 1× → 3×/.test(note.text) && !posts.some((p) => /answer/.test(p.path) || p.body?.kind === "choose"), note?.text);
await shot("3-settings"); await page.keyboard.press("Escape");
} catch (e) { check("3x. This step ran to its end", false, e.message.slice(0, 200)); }

if (STEPS.includes("4")) try {
/* 4: a new option while he looks: ready from the smith, only its new part forged */
feed.iterations = [whole]; feed.updated = new Date().toISOString();
const ready = await page.waitForSelector("[data-forge-ready]", { timeout: 120_000 }).then((e) => e.getAttribute("data-forge-ready")).catch(() => null);
check("4. An option made while he looks is announced", ready === "V", String(ready));
if (ready) { await tap("[data-forge-ready]"); s = await until(G, (x) => x.busy && x.parts.length === 1, 300_000); check("4b. The smith brings that part alone", s?.doing === "muzzle", JSON.stringify(s?.doing)); await until(G, (x) => !x.busy); }
await page.waitForTimeout(1500);
} catch (e) { check("4x. This step ran to its end", false, e.message.slice(0, 200)); }

if (STEPS.includes("5")) try {
/* 5: aim */
await tap("[data-anvil-aim]");
for (let i = 0; i < 80 && !(await F("playHand", id).then((x) => x?.gun?.aim > 0.95 && x.gun.modelLoaded)); i++) await page.waitForTimeout(1500);
h = await F("playHand", id);
check("5. Aim: the gun in his hand with the sights up", h?.gun?.aim > 0.95 && h.gun.modelLoaded, JSON.stringify({ aim: h?.gun?.aim, item: h?.item, set: h?.gun?.set }));
await page.waitForTimeout(1500); await shot("5-aim");
o = await clean(); check("5b. Nothing overlaps", !o, o);
await tap('[data-model-follow="free"]').catch(() => {}); await page.waitForTimeout(1500);
} catch (e) { check("5x. This step ran to its end", false, e.message.slice(0, 200)); }

if (STEPS.includes("6")) try {
/* 6: the sun: its own panel, evening then night */
const dir = async () => (await F("engine", id)).sunDir, d0 = await dir();
await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent.trim().endsWith("Interfaces"))?.click());
await page.waitForTimeout(1200); await shot("6-launcher");
await page.evaluate(() => [...document.querySelectorAll("[data-sandui-launcher] button")].find((b) => /Sun/.test(b.textContent))?.click());
const panel = await page.waitForSelector("[data-day-panel]", { timeout: 90_000 }).catch(() => null);
if (panel) {
  await page.waitForTimeout(800); await shot("6-noon");
  await tap('[data-day-to="Evening"]'); await page.waitForTimeout(3500); const d1 = await dir(); await shot("6b-evening");
  check("6. The evening sun is low and on the other side", d0[1] > 0.7 && d1[1] < 0.25 && d1[0] < 0 && d0[0] > 0, JSON.stringify({ d0, d1 }));
  await tap('[data-day-to="Night"]'); await page.waitForTimeout(3500); await shot("6c-night");
  await tap('[data-day-to="Day"]');
} else check("6. The sun's panel opens", false);
} catch (e) { check("6x. This step ran to its end", false, e.message.slice(0, 200)); }

if (STEPS.includes("7")) try {
/* 7: the lantern in his hand, its face to him */
await tap('[data-sandui-window-close="sun"]').catch(() => {}); await tap("[data-sandrounds-close]").catch(() => {}); await page.waitForTimeout(2500);
const lid = await F("view", { name: "dark_lantern", url: `${BASE}/models/dark_lantern.glb`, ext: "glb" });
const L = await until(() => F("anvil", lid), (x) => x.item === "dark_lantern" && x.state === "up" && !x.forge.busy, 400_000);
await page.waitForTimeout(6000); await shot("7-lantern-anvil");
await tap("[data-anvil-hold]"); await page.waitForTimeout(30000); await shot("7b-lantern-hand");
const lh = await F("playHand", lid);
check("7. The lantern goes from the anvil into his hand (the pictures show its face)", L?.item === "dark_lantern" && !L.forge.busy && /dark_lantern/.test(lh?.item ?? ""), JSON.stringify({ up: L?.item, busy: L?.forge?.busy, hand: lh?.item }));
} catch (e) { check("7x. This step ran to its end", false, e.message.slice(0, 200)); }

check("9. No page errors", !errors.length, errors.slice(0, 3).join(" | "));
await browser.close();
done();
