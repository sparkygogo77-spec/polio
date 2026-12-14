#!/usr/bin/env node
/**
 * 🌳 ANIMTREE (J, 13 Dec 2026, his drawing): the Godzilla and T-rex map. The rules run in Node; with an address it stands in
 * the sandbox with the real fight file (a stand-in Helper hands it over; nothing is sent to J's).
 *
 *   node tests/animtree.mjs
 *   SHOTS=<dir> START_DEV=1 node --import ../shared/pw-args.mjs tests/animtree.mjs http://localhost:3824
 */
import fs from "node:fs";
import path from "node:path";
import { checker } from "./header-lib.mjs";
import { GODZILLA_TREX as T, beforeOf, bestFrame, everyRoute, nextOf, routeFrom, routeThrough, spotAt } from "../src/features/animmap/tree/treeRules.ts";
import { ACTIONS, squares } from "../src/features/animmap/tree/actions.ts";

const { check, done } = checker();
const ways = everyRoute(T), ends = new Set(ways.map((r) => r.at(-1)));
check("1. It reads left to right: every path goes further along", T.edges.every((e) => T.nodes.find((n) => n.id === e.from).at[0] < T.nodes.find((n) => n.id === e.to).at[0]));
check("2. It splits and it joins again, as drawn", nextOf(T, "choice").length === 3 && beforeOf(T, "caught").length === 3 && nextOf(T, "caught").length === 3);
check("3. Dying and getting away are other endings, both from being caught", ends.size === 2 && ends.has("eat") && ends.has("away") && ["kill", "breakfree", "crush"].every((x) => ways.some((r) => r.includes("caught") && r.includes(x))));
check("4. It can get away without being caught", ways.some((r) => r.at(-1) === "away" && !r.includes("caught")));
check("5. A picked branch is kept behind him and ahead", routeThrough(T, "caught", { choice: "flee", caught: "struggle" }).join() === "meet,choice,flee,caught,struggle,breakfree,limpoff,away" && routeFrom(T, "caught").at(-1) === "eat");
check("6. The icons are whole actions with the small moves inside", ["fleeing", "eating", "killing", "foraging"].every((a) => ACTIONS[a]?.inside.length) && !Object.keys(ACTIONS).some((a) => /walk|run/.test(a)) && Object.values(ACTIONS).every((a) => a.px.length === 11 && a.px.every((r) => r.length === 11) && squares(a).length > 20));
const f = { x: 0, z: 0, a: 0.7 }, far = T.nodes.flatMap((a, i) => T.nodes.slice(i + 1).filter((b) => a.kind !== "dot" && b.kind !== "dot").map((b) => { const [x, z] = spotAt(f, a.at), [u, v] = spotAt(f, b.at); return Math.hypot(x - u, z - v); }));
check("7. No two plots stand on each other", Math.min(...far) > 8, Math.min(...far).toFixed(1));
const wall = bestFrame(T, [0, 0], (x) => (x > 30 ? 5 : 0), () => false);
check("8b. No path climbs a wall when there is a way round", T.nodes.every((n) => spotAt(wall, n.at)[0] <= 30));
check("8. It is laid on the flat, dry side", Math.cos(bestFrame(T, [0, 0], (x) => (x > 0 ? 4 : (x * 7) % 5), (x) => x < 0).a) > 0);

const BASE = process.argv[2]?.replace(/\/$/, "");
if (BASE) {
  const { chromium } = await import("playwright-core");
  const { readBoard, seedBoard } = await import("./lib/board.mjs");
  const LANTERNS = process.env.LANTERNS ?? "C:/Users/Josh/Documents/LanternLive", SHOTS = process.env.SHOTS ?? "";
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const up = () => fetch(`${BASE}/api/version`, { signal: AbortSignal.timeout(60_000) }).then((r) => r.ok, () => false);
  if (process.env.START_DEV && !(await up())) {
    const { spawn, spawnSync } = await import("node:child_process");
    const port = new URL(BASE).port, log = fs.openSync(path.resolve(`../agents/running/animtree-${port}.log`), "w");
    const srv = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--turbopack", "-p", port], { windowsHide: true, stdio: ["ignore", log, log], env: { ...process.env, NODE_OPTIONS: "", POLIO_TURBO_ROOT: "C:/Users/Josh/Downloads" } });
    spawnSync(process.execPath, [path.resolve("../agents/hooks/label.mjs"), String(srv.pid), "ANIMTREE", "Builder dev server for tests/animtree.mjs", port], { cwd: path.resolve("..") });
    process.on("exit", () => { spawnSync("taskkill", ["/PID", String(srv.pid), "/T", "/F"], { windowsHide: true }); });
    for (let i = 0; i < 150 && !(await up()); i++) await new Promise((r) => setTimeout(r, 2000));
  }
  const page = await browser.newPage({ viewport: { width: 1440, height: 820 } }), errors = [];
  page.setDefaultTimeout(120_000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, feed: { updated: new Date().toISOString(), lanes: [], decisions: [], coordinators: [], merges: [], checks: [], iterations: [] } }) }));
  await page.route("http://127.0.0.1:47821/**", async (route) => {
    const u = new URL(route.request().url()), cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
    if (route.request().method() === "POST") return route.fulfill({ status: 200, headers: cors, contentType: "application/json", body: '{"ok":true}' });
    const p = u.pathname === "/projects/model" ? u.searchParams.get("path") : null, file = p ? path.join(LANTERNS, p) : "";
    if (file && fs.existsSync(file)) return route.fulfill({ status: 200, headers: { ...cors, "content-type": "model/gltf-binary" }, body: fs.readFileSync(file) });
    return route.abort();
  });
  const until = async (read, ok, ms = 240_000) => { const t = Date.now(); let s = null; while (Date.now() - t < ms) { s = await read(); if (s && ok(s)) return s; await page.waitForTimeout(250); } return s; };
  const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.jpg`, type: "jpeg", quality: 80, timeout: 120_000 }).catch(() => console.log(`  (no picture ${n})`)); };
  const press = (sel) => page.evaluate((q) => document.querySelector(q)?.click(), sel);
  /* boxes that must never lie on each other */
  const clash = () => page.evaluate(() => {
    const q = ["[data-animtree-bar]", "[data-fplab-panel]", "[data-rate-rail]", "[data-behaviour-pane]", "[data-model-board-foot]", "[data-play-hotbar]", "[data-model-play-mode]", "[data-minimap]", "[data-charge-pane]"];
    const b = q.flatMap((s) => [...document.querySelectorAll(s)].map((e) => ({ s, r: e.getBoundingClientRect() }))).filter((x) => x.r.width > 4 && x.r.height > 4), out = [];
    b.forEach((x, i) => b.slice(i + 1).forEach((y) => { if (Math.min(x.r.right, y.r.right) - Math.max(x.r.left, y.r.left) > 2 && Math.min(x.r.bottom, y.r.bottom) - Math.max(x.r.top, y.r.top) > 2) out.push(`${x.s} on ${y.s}`); }));
    return out;
  });
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
  await seedBoard(page, readBoard("pst"));
  await page.evaluate(() => localStorage.setItem("polio.sandbox.layout.v1", "icons"));
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.round; }, null, { timeout: 400_000, polling: 1000 });
  const gun = fs.readdirSync(`${LANTERNS}/creatures/wolf`).find((x) => x.endsWith(".glb"));
  await page.evaluate((u) => window.__floatModels.round([{ name: "wolf", ext: "glb", url: u }]), `http://127.0.0.1:47821/projects/model?project=lanterns&path=${encodeURIComponent(`creatures/wolf/${gun}`)}`);
  await page.waitForFunction(() => !!window.__animtree, null, { timeout: 300_000, polling: 500 });
  await page.evaluate(() => window.__animtree.open());
  const S = () => page.evaluate(() => window.__animtree.state()), N = () => page.evaluate(() => { const n = window.__animtree.now(); return { at: n.at, playing: n.playing }; });
  let s = await until(S, (x) => x.loaded, 400_000);
  check("9. Eleven loops stand in the sandbox, four icons wait for theirs", s?.plots.filter((p) => p.loop).length === 11 && s.plots.filter((p) => p.icon).length === 5 - (s.plots.some((p) => p.id === "hide" && p.loop) ? 1 : 0), JSON.stringify({ loops: s?.plots.filter((p) => p.loop).length, icons: s?.plots.filter((p) => p.icon).length, bad: s?.bad }));
  await page.waitForTimeout(1500); await shot("1-start");
  const t0 = s.plots.map((p) => p.time); await page.waitForTimeout(6000); s = await S();
  check("10. Every loop moves", s.plots.every((p, i) => !p.loop || p.time !== t0[i]));
  check("11. Nothing lies on anything", !(await clash()).length, (await clash()).join("; "));
  await press("[data-animtree-whole]"); await page.waitForTimeout(5000); await shot("2-whole");
  for (const id of ["choice", "flee", "caught", "struggle"]) { await press(`[data-animtree-next="${id}"]`); await until(N, (n) => n.at === id, 20_000); }
  check("12. He steps along a branch by its keys", (await N()).at === "struggle");
  await page.waitForTimeout(3000); await shot("3-struggle");
  await press("[data-animtree-play]");
  const seen = new Set(), end = Date.now() + 300_000; let n = await N();
  while (Date.now() < end && n.playing) { seen.add(n.at); await page.waitForTimeout(150); n = await N(); }
  check("13. The branch plays to its ending", ["struggle", "breakfree", "limpoff", "away"].every((x) => seen.has(x)) && n.at === "away" && !n.playing, [...seen].join());
  await shot("4-away");
  await page.evaluate(() => document.querySelector("[data-animtree-tag]") && window.__animtree.open()); await until(S, (x) => x.loaded, 200_000);
  check("13b. The rating stands at the edge, not over the middle", await page.evaluate(() => { const r = document.querySelector('[data-rate-rail-for^="animtree"]')?.getBoundingClientRect(), w = document.querySelector("[data-animtree]").getBoundingClientRect(), p = document.querySelector("[data-behaviour-pane]")?.getBoundingClientRect(); return !!r && (p?.width ? p.left : w.right) - r.right < 30; }));
  /* on foot: from before "Struggles" straight on, the map follows where he stands */
  for (const id of ["choice", "flee", "caught", "struggle"]) { await press(`[data-animtree-next="${id}"]`); await until(N, (n) => n.at === id, 20_000); }
  await page.waitForTimeout(3000); await press("[data-animtree-walk]"); await page.waitForTimeout(1500);
  await page.keyboard.down("KeyW"); const foot = await until(async () => { await page.keyboard.press("Space", { delay: 120 }); await page.waitForTimeout(700); return N(); }, (n) => n.at !== "struggle", 40_000); await page.keyboard.up("KeyW"); await shot("6-walk");
  check("13c. He walks along it himself, and the map knows where he is", foot?.at !== "struggle", foot?.at);
  await page.keyboard.press("KeyF"); await page.waitForTimeout(1200);
  /* the lab's place: from the bar into his hand */
  await page.evaluate(() => window.dispatchEvent(new Event("polio:hold")));
  const lab = await page.waitForSelector("[data-fplab-panel][data-fplab=ready]", { timeout: 200_000 }).then(() => true, () => false);
  await page.waitForTimeout(2500); await shot("5-lab");
  const box = await page.evaluate(() => { const p = document.querySelector("[data-fplab-panel]")?.getBoundingClientRect(), v = document.querySelector("[data-fplab-room]")?.getBoundingClientRect(); return p && v ? { bottom: (p.bottom - v.top) / v.height, verdict: document.querySelectorAll("[data-fplab-verdict]").length, rate: document.querySelectorAll("[data-rate-rail-for=fplab]").length } : null; });
  check("14. The First-person lab is a slim strip at the top, rated only, no Pick, Bad or Again", lab && box?.bottom < 0.36 && box.verdict === 0 && box.rate === 1, JSON.stringify(box));
  const c2 = await clash(); check("15. And nothing lies on it", !c2.length, c2.join("; "));
  await press("[data-animtree-close]"); await page.waitForTimeout(800);
  check("16. Put away, the world is as it was", !(await S())?.tree);
  check("17. No page errors", !errors.length, errors.slice(0, 3).join(" | "));
  await browser.close();
}
done();
