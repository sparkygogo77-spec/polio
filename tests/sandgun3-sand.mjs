#!/usr/bin/env node
/**
 * 🎛 SANDGUN3 live (J, 16 Dec 2026, notes 167, 169, 170): a gun round on the sandbox's anvil. No strings from the cards; a pressed
 * card lights its part blue, in and out; each card's part takes a score; A to I chips on the bar, each in its score's colour, a
 * press puts that one on the anvil; no pet strip; the round count by things, not one long count; the gun's numbers open from the
 * bar; nothing overlaps. The feed is a stand-in: no answer reaches J's questions.
 *
 *   PW_DEV=3871 node --import ../shared/pw-args.mjs tests/sandgun3-sand.mjs http://localhost:3871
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
const want = ["arsenal-deagle-1", "gundepth-1"];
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

try {
  const id = await F("round", takes("arsenal-deagle-1"));
  const R = () => F("roundState", id);
  let s = await until(R, (x) => x.loaded + x.bad.length === 9 && x.loaded >= 3, 600_000);
  check("0. The Desert Eagle round stands in the sandbox (the files on this PC open)", s?.loaded >= 3, JSON.stringify({ l: s?.loaded, b: s?.bad }));
  const tag = await page.$('[data-sandrounds-tag="A"]'), tb = await tag.boundingBox();
  await page.mouse.click(tb.x + tb.width / 2, tb.y - 22);
  s = await until(R, (x) => x.onAnvil === "A");
  await page.waitForSelector("[data-sandrounds-card]"); await page.waitForTimeout(2000);

  /* 1. no strings (note 169: "never any lines except for the one blue one") */
  check("1. No strings from the cards to the gun", (await page.$$("[data-sandrounds] svg line")).length === 0, String((await page.$$("[data-sandrounds] svg line")).length));
  /* 2. a press on a card lights its part */
  const lit0 = (await R()).lit;
  await tap('[data-sandrounds-card="slide"]'); await page.waitForTimeout(400); s = await R();
  check("2. A press on the slide's card lights the slide blue (its card marked)", s.lit > 0 && (await page.getAttribute('[data-sandrounds-card="slide"]', "data-picked")) === "1", JSON.stringify({ lit0, lit: s.lit }));
  await shot("2-slide-lit");
  await tap('[data-sandrounds-card="slide"]'); await page.waitForTimeout(300);
  check("2b. Pressed again, the light goes", (await page.getAttribute('[data-sandrounds-card="slide"]', "data-picked")) === "0");
  /* 3. a part takes a score */
  await tap('[data-sandrounds-part-score="hammer"]'); await tap('[data-sandrounds-part-n="7"]'); await page.waitForTimeout(300);
  const said = await page.textContent('[data-sandrounds-part-score="hammer"]');
  check("3. The hammer's card takes a 7", /7/.test(said ?? ""), said);
  const kept = await page.evaluate(() => Object.entries(JSON.parse(localStorage.getItem("polio.held.partRates.v1") ?? "{}")).some(([k, v]) => k.startsWith("Hammer") && v === 7));
  check("3b. Kept by what the hammer is made of, for the same hammer in other options", kept);
  /* 4. A to I on the bar */
  const chips = await page.$$eval("[data-sandrounds-chip]", (l) => l.map((e) => e.getAttribute("data-sandrounds-chip")));
  check("4. The options in view are chips on the bar, in order (A B C …)", chips.length >= 3 && chips.join("") === "ABCDEFGHI".slice(0, chips.length), chips.join(""));
  await tap('[data-sandrounds-chip="C"]'); s = await until(R, (x) => x.onAnvil === "C", 60_000);
  check("4b. A press on C puts C on the anvil", s?.onAnvil === "C", s?.onAnvil);
  /* 5. no pet strip; the count by things */
  check("5. No pet strip on the bar", (await page.$$("[data-sandrounds-person]")).length === 0);
  const count = (await page.textContent("[data-sandrounds-count]"))?.trim() ?? "";
  check("5b. The rounds are counted by their thing (1/2), not one long count", /^\d+\/\d+/.test(count) && Number(count.split("/")[1]) <= 2, count);
  /* 6. the gun's numbers from the bar */
  await tap("[data-sandrounds-tune]"); await page.waitForSelector("[data-gun-tune]");
  check("6. The gun's own numbers open from the bar: six of them", (await page.$$("[data-gun-tune-row]")).length === 6);
  await shot("6-tune");
  const o = await clean(); check("6b. Nothing overlaps", !o, o);
  await tap("[data-gun-tune-close]");
  check("7. No page errors", !errors.length, errors.slice(0, 2).join(" | "));
} catch (e) { check("ran to its end", false, e.message.split("\n").slice(0, 4).join(" ").slice(0, 400)); await shot("stopped"); }
await browser.close();
done();
