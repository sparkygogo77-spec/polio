#!/usr/bin/env node
/**
 * 💍 RINGTEN2 live: J's ring rounds in a real Builder, the ring on the hand with its own light (note 56: "light traced shadow
 * green fog or something to get really good glowing effects, attempt those for me, go stupid").
 *   1. Round ringten2-1: a press on A and on the hand opens it three ways (by itself, in your hands, on you), worn on the fist.
 *   2. The charge lights you: dark at the start, full green by the end, on your fist in first person too, and the ring's
 *      light casts your shadow.
 *   3. "Go stupid" (its own move) is brighter still at the flash; the glow parts draw as added light.
 *   4. The charge round opens on A's charge; every take of the design round is a ring.
 * (A round whose options all play one clip goes through its moves; a round of moves opens on its own.)
 * The feed is a stand-in with the two rounds from handovers/lanes.json: no answer reaches J's questions. Pictures with SHOTS=<dir>.
 *
 *   PW_DEV=3865 SHOTS=<dir> node --import ../shared/pw-args.mjs tests/ringten2-live.mjs http://localhost:3865
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3865").replace(/\/$/, ""), LANTERNS = process.env.LANTERNS ?? "C:/Users/Josh/Documents/LanternLive", HANDOVERS = path.resolve("../handovers"), SHOTS = process.env.SHOTS ?? "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const all = JSON.parse(fs.readFileSync(process.env.LANES ?? path.join(HANDOVERS, "lanes.json"), "utf8").replace(/^\uFEFF/, ""));
const want = ["ringten2-1", "ringten2-1-anim"];
const now = new Date(Date.now() - 600_000).toISOString(), C = { id: "local_00000086-0000-4000-8000-000000000000", name: "Coordinator 89", lane: "coordinator-89", code: "C89", emoji: "🧭", kind: "coordinator", state: "work", lastSeen: now, turns: 3 };
const chat = { id: "local_00000000-0000-4000-8000-000000000002", lane: "ringten2", name: "ringten2", code: "RINGTEN2", emoji: "💍", kind: "lane", state: "need", runBy: C.id, lastSeen: now, turns: 2, messages: [{ at: now, text: "A round." }] };
const FEED = { updated: new Date().toISOString(), lanes: [], decisions: [], coordinators: [{ id: C.id, name: C.name, chats: [C, chat] }], merges: [], checks: [], iterations: want.map((id) => { const r = { ...all.iterations.find((x) => x.id === id), chosen: "" }; delete r.answer; delete r.closedBy; return r; }) };
if (FEED.iterations.some((r) => !r.options)) { console.log("FAIL the rounds are not in lanes.json (run write_round.mjs first)"); process.exit(1); }
const browser = await chromium.launch({ timeout: 0 });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 900 } });
await ctx.route("http://127.0.0.1:47821/**", (r) => {
  const u = new URL(r.request().url()), m = r.request().method(), headers = { "access-control-allow-origin": new URL(BASE).origin, vary: "Origin", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET, POST" }, json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(b) });
  if (m === "OPTIONS") return r.fulfill({ status: 204, headers, body: "" });
  if (m === "POST") return json({ ok: true, at: new Date().toISOString() });
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
  const file = u.pathname.startsWith("/lanes/file/") ? path.join(HANDOVERS, decodeURIComponent(u.pathname.slice(12)).replace(/^handovers\//, "")) : u.pathname === "/projects/model" ? path.join(LANTERNS, u.searchParams.get("path") ?? "") : "";
  if (file && fs.existsSync(file) && fs.statSync(file).isFile()) return r.fulfill({ status: 200, headers: { ...headers, "content-type": /glb$/.test(file) ? "model/gltf-binary" : /png$/.test(file) ? "image/png" : "image/webp" }, body: fs.readFileSync(file) });
  return r.fulfill({ status: 404, headers, body: "" });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, feed: FEED, beats: [], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch { /* a blank page */ } });
const page = await ctx.newPage(), errors = []; page.setDefaultTimeout(120_000); page.on("pageerror", (e) => errors.push(e.message));
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.jpg`, type: "jpeg", quality: 86, timeout: 120_000 }).catch(() => console.log(`  (no picture ${n})`)); };
const until = async (read, ok, ms = 120_000) => { const t = Date.now(); let s = null; while (Date.now() - t < ms) { s = await read(); if (s && ok(s)) return s; await page.waitForTimeout(200); } return s; };
const held = () => page.evaluate(() => { const v = document.querySelector("[data-held-view]"), s = window.__held?.state(); return v && s ? { ...s, ready: v.dataset.heldReady, name: v.dataset.heldView, gun: undefined } : null; });
const press = async (sel) => { const e = page.locator(sel).first(); await e.waitFor({ state: "attached" }); await e.scrollIntoViewIfNeeded().catch(() => {}); const b = await e.boundingBox(); if (!b) return false; await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.up(); return true; };
/** The light while a clip plays: every reading of the third-person light, the first-person fist's, and the clip. */
const watch = async (ms) => { const seen = []; const t = Date.now(); while (Date.now() - t < ms) { const s = await held(); if (s) seen.push({ t: Date.now() - t, clip: s.clip, ...s.light }); await page.waitForTimeout(120); } return seen; };
const top = (xs, k) => Math.max(0, ...xs.map((x) => x[k] ?? 0));

try {
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 900_000 });
  await seedBoard(page, readBoard("pst"));
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^polio\.(sand|charge|skins)/.test(k)) localStorage.removeItem(k); });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 900_000 });
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!document.querySelector("[data-agents-key]") && !!window.__floatModels?.round; }, null, { timeout: 300_000, polling: 1000 });
  const L = "[data-agents-left] ";
  const ask = async (id) => {
    for (let i = 0; i < 3 && (await page.locator("[data-swap]").count()); i++) { await page.locator("[data-swap-close]").first().click(); await page.waitForTimeout(500); }
    if (!(await page.locator(L + "[data-cpage-key]").count())) { await page.locator("[data-agents-key]").first().click(); await page.locator(L + "[data-cpage-key]").first().waitFor(); }
    await page.locator(L + '[data-cpage-key="questions"]').click(); await page.locator(`${L}[data-cpage-ask="${id}"]`).scrollIntoViewIfNeeded(); await page.locator(`${L}[data-cpage-ask="${id}"] > button`).click();
    /* ⭐ RATEPANEL (16 Dec): a round is one grid; a press on an option opens it, the hand toggles the three views */
    const A = `[data-round-open="${FEED.iterations.find((r) => r.id === id).options[0].key}"]`;
    await page.locator(A).first().waitFor();
    for (let i = 0; i < 3 && !(await page.locator("[data-swap-three]").count()); i++) { await press(A); await page.waitForTimeout(900); }
    if (await page.locator('[data-swap-three="0"]').count()) await press('[data-swap-three="0"]');
    return until(held,(x) => x.ready === "1" && x.url?.includes(encodeURIComponent(FEED.iterations.find((r) => r.id === id).options[0].glb.split("/LanternLive/")[1])), 240_000);
  };

  /* 1. the design round */
  let s = await ask("ringten2-1");
  check("1. The new ring opens three ways at once: by itself, in your hands, on you", s?.kind === "ring" && s.panes.length === 3 && (await page.locator("[data-held-pane]").count()) === 3 && s.ok, JSON.stringify(s));
  check("1b. A round of looks goes through its moves; Charge and the four glow tries are among them", s?.touring && s.moves.includes("reload") && ["ring_charge_fog", "ring_charge_shafts", "ring_charge_halo", "ring_charge_go_stupid"].every((m) => s.moves.includes(m)), JSON.stringify({ touring: s?.touring, moves: s?.moves }));
  check("1c. The ring's own light casts your shadow", s?.light?.shadow === true, JSON.stringify(s?.light));

  /* 2. the charge lights you */
  await press('[data-held-move="idle"]'); await until(held, (x) => x.move === "idle"); await page.waitForTimeout(1800);
  const rest = (await held()).light;
  await press('[data-held-move="reload"]');
  const run = await watch(5200);
  const early = run.filter((x) => x.t > 400 && x.t < 900), late = run.filter((x) => x.t > 3600 && x.t < 5000);
  check("2. At rest it only breathes: well under its charged light", rest.you < 0.6 * top(late, "you") && rest.fist < 0.6 * top(late, "fist"), `${JSON.stringify(rest)} against ${top(late, "you")}`);
  check("2b. The charge starts dim and ends full green on you and the grass", top(early, "you") < 0.9 && top(late, "you") > 1.6, `early ${top(early, "you")}, late ${top(late, "you")}`);
  check("2c. ... and on your fist in first person", top(late, "fist") > 0.04, `fist ${top(late, "fist")}`);
  await shot("2-charged");

  /* 3. go stupid */
  await press('[data-held-move="ring_charge_go_stupid"]');
  const wild = await watch(5200);
  check("3. Go stupid plays its own clip", wild.some((x) => x.clip === "ring_charge_go_stupid"), [...new Set(wild.map((x) => x.clip))].join());
  check("3b. Its flash is brighter than the plain charge", top(wild, "you") > top(run, "you") + 0.2, `${top(wild, "you")} against ${top(run, "you")}`);
  const glow = await page.evaluate(() => { const v = document.querySelector("[data-held-view]"); return v ? v.dataset.heldView : ""; });
  await page.waitForTimeout(400); await shot("3-go-stupid");
  await press("[data-held-pause]"); await page.waitForTimeout(300); await shot("3-go-stupid-held"); await press("[data-held-pause]");
  check("3c. The view still names the ring", /ringten2_photo/.test(glow), glow);

  /* 4. the charge round, and every take a ring */
  s = await ask("ringten2-1-anim");
  check("4. The charge round opens A on its charge", s?.kind === "ring" && /ringten2_photo/.test(s.url ?? "") && s.move === "reload", JSON.stringify({ kind: s?.kind, move: s?.move }));
  await page.waitForTimeout(3800); await shot("4-charge-round");
  check("4b. All six takes of the design round are rings", FEED.iterations[0].options.length === 6 && FEED.iterations[0].options.every((o) => /ringten2_/.test(o.model)), FEED.iterations[0].options.map((o) => o.model).join());
  check("5. No page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check(`ran to the end`, false, e.message.split("\n")[0]);
  await shot("x-failed");
} finally {
  await browser.close();
}
process.exit(done());
