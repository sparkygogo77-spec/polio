#!/usr/bin/env node
/**
 * ⚡ GROUNDWORK2 (15 Dec 2026): the sandbox's bars right after Play opens. GROUNDWORK saw them overlap for 2 to 4 s in 2 of
 * 6 runs of SKINFIT's live test (its step 5 waits up to 12 s for them to settle). This opens the same round, presses Play
 * with the mouse and reads every sandbox panel's box every 200 ms from the press: from the very first frame nothing may
 * share pixels. Built on tests/skinfit-live.mjs's stand-in (its feed, rounds and files).
 *
 *   PW_DEV=3811 node --import ../shared/pw-args.mjs tests/groundwork2-play.mjs http://localhost:3811 [runs]
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { SANDBOX_PANELS, describe, overlaps } from "./lib/no-overlap.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3783").replace(/\/$/, ""), LANTERNS = process.env.LANTERNS ?? "C:/Users/Josh/Documents/LanternLive", HANDOVERS = path.resolve("../handovers"), SHOTS = process.env.SHOTS ?? "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const all = JSON.parse(fs.readFileSync(process.env.LANES ?? path.join(HANDOVERS, "lanes.json"), "utf8").replace(/^\uFEFF/, ""));
const want = ["gundepth-1", "blockset-an94-1", "blockset-glove-1", "ringmodels-2", "lanternpolish-classic-lantern-1"];
/* one stand-in coordinator with the rounds' chats: the Questions page lists rounds under their chats */
const now = new Date(Date.now() - 600_000).toISOString(), C = { id: "local_00000086-0000-4000-8000-000000000000", name: "Coordinator 86", lane: "coordinator-86", code: "C86", emoji: "🧭", kind: "coordinator", state: "work", lastSeen: now, turns: 3 };
const chats = [...new Set(want.map((id) => all.iterations.find((x) => x.id === id)?.lane).filter(Boolean))].map((l, i) => ({ id: `local_${String(i).padStart(8, "0")}-0000-4000-8000-000000000001`, lane: l, name: l, code: l.toUpperCase(), emoji: "🧩", kind: "lane", state: "need", runBy: C.id, lastSeen: now, turns: 2, messages: [{ at: now, text: "A round." }] }));
const FEED = { updated: new Date().toISOString(), lanes: [], decisions: [], coordinators: [{ id: C.id, name: C.name, chats: [C, ...chats] }], merges: [], checks: [], iterations: want.map((id) => { const r = { ...all.iterations.find((x) => x.id === id), chosen: "" }; delete r.answer; r.options = r.options.slice(0, 3); return r; }) };
const browser = await chromium.launch({ timeout: 0 });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 900 } }), posts = [];
await ctx.route("http://127.0.0.1:47821/**", (r) => {
  const u = new URL(r.request().url()), m = r.request().method(), headers = { "access-control-allow-origin": new URL(BASE).origin, vary: "Origin", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET, POST" }, json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(b) });
  if (m === "OPTIONS") return r.fulfill({ status: 204, headers, body: "" });
  if (m === "POST") { posts.push(u.pathname); return json({ ok: true, at: new Date().toISOString() }); }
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
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.jpg`, type: "jpeg", quality: 84, timeout: 120_000 }).catch(() => console.log(`  (no picture ${n})`)); };
const until = async (read, ok, ms = 120_000) => { const t = Date.now(); let s = null; while (Date.now() - t < ms) { s = await read(); if (s && ok(s)) return s; await page.waitForTimeout(250); } return s; };
const held = () => page.evaluate(() => { const v = document.querySelector("[data-held-view]"), s = window.__held?.state(); return v && s ? { ...s, ready: v.dataset.heldReady, name: v.dataset.heldView, gun: undefined } : null; });
/** A real press of the mouse, in the middle of a thing nothing covers. */
const press = async (sel) => {
  const e = page.locator(sel).first(); await e.waitFor({ state: "attached" }); await e.scrollIntoViewIfNeeded().catch(() => {});
  const b = await e.boundingBox(); if (!b) return false;
  const free = await page.evaluate(([q, x, y]) => { const a = document.elementFromPoint(x, y), w = document.querySelector(q); return !!a && !!w && (w.contains(a) || a.contains(w)); }, [sel, b.x + b.width / 2, b.y + b.height / 2]);
  if (!free) console.log(`  (${sel} is covered)`);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.up(); return free;
};
/** What a view shows, as a few numbers: it changes when the picture does. */
const look = async (pane) => { const b = await page.locator(`[data-held-pane="${pane}"]`).boundingBox(), buf = await page.screenshot({ clip: { x: b.x + 2, y: b.y + 34, width: b.width - 4, height: b.height - 40 }, type: "png", timeout: 120_000 }); return buf; };
const differ = async (a, b) => { const sharp = (await import("sharp")).default, r = (x) => sharp(x).resize(48, 48, { fit: "fill" }).removeAlpha().raw().toBuffer(), [p, q] = [await r(a), await r(b)]; let n = 0; for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 45) n++; return n / (p.length / 3); };

try {
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 900_000 });
  await seedBoard(page, readBoard("pst"));
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^polio\.(sand|charge|skins)/.test(k)) localStorage.removeItem(k); localStorage.setItem("polio.sandbox.layout.v1", "icons"); });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 900_000 });
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!document.querySelector("[data-agents-key]") && !!window.__floatModels?.round; }, null, { timeout: 300_000, polling: 1000 });

  /* 1. the Questions page: each held option three ways */
  if (!(await page.locator("[data-agents-left] [data-cpage-key]").count())) await page.locator("[data-agents-key]").first().click();
  const L = "[data-agents-left] ";
  const ask = async (id) => {
    for (let i = 0; i < 3 && (await page.locator("[data-swap]").count()); i++) { await page.locator("[data-swap-close]").first().click(); await page.waitForTimeout(500); }
    if (!(await page.locator(L + "[data-cpage-key]").count())) { await page.locator("[data-agents-key]").first().click(); await page.locator(L + "[data-cpage-key]").first().waitFor(); }
    await page.locator(L + '[data-cpage-key="questions"]').click(); await page.locator(`${L}[data-cpage-ask="${id}"]`).scrollIntoViewIfNeeded(); await page.locator(`${L}[data-cpage-ask="${id}"] > button`).click();
    await page.locator("[data-swap], [data-swap-open]").first().waitFor(); await page.waitForTimeout(800);
    if (!(await page.locator("[data-swap]").count())) await page.locator("[data-swap-open]").first().click();
    return until(held, (x) => x.ready === "1" && x.url?.includes(encodeURIComponent(FEED.iterations.find((r) => r.id === id).options[0].glb.split("/LanternLive/")[1])));
  };
  /* The boxes as the frame just drawn shows them: read right after a paint (a frame, then the task after it). A read at any
     other moment can land between a change and the frame that answers it, which nobody ever sees. */
  const painted = () => page.evaluate((list) => new Promise((done) => requestAnimationFrame(() => setTimeout(() => {
    const out = [];
    for (const [name, sel] of list) document.querySelectorAll(sel).forEach((el, i) => {
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      if (r.width < 4 || r.height < 4 || cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return;
      out.push({ name: i ? `${name} #${i + 1}` : name, x: r.left, y: r.top, w: r.width, h: r.height });
    });
    done(out);
  }, 0))), SANDBOX_PANELS);
  const RUNS = Number(process.argv[3] ?? 1);
  for (let run = 1; run <= RUNS; run++) {
    await ask("gundepth-1");
    /* A round opens on its model view now; "In your hands" shows the three ways, where Play is. */
    if (!(await page.locator("[data-held-play]").count())) { await press('[data-swap-three="0"]'); await page.locator("[data-held-play]").first().waitFor({ timeout: 120_000 }); await until(held, (x) => x.ready === "1"); }
    if (process.env.TIMELINE) await page.evaluate(() => { const log = (window.__tl = []), t0 = performance.now(); const step = () => { const f = document.querySelector("[data-model-board-foot]")?.getBoundingClientRect(), a = document.querySelector("[data-anvil-bar]")?.getBoundingClientRect(); log.push(`${Math.round(performance.now() - t0)} foot ${f ? Math.round(f.top) + "+" + Math.round(f.height) : "-"} anvil ${a ? Math.round(a.top) + "+" + Math.round(a.height) : "-"}`); if (performance.now() - t0 < 4000) requestAnimationFrame(step); }; requestAnimationFrame(step); });
    const t0 = Date.now();
    check(`run ${run}: a press on Play with it`, await press("[data-held-play]"));
    const seen = [];
    let first = null;
    while (Date.now() - t0 < 12_000) {
      const bx = await painted(), o = describe(overlaps(bx)); if (o && process.env.BOXES) console.log("   ", await page.evaluate(() => { const f = document.querySelector("[data-model-board-foot]"), a = document.querySelector("[data-anvil-bar]")?.parentElement, cs = f && getComputedStyle(f); return JSON.stringify({ footTf: cs?.transform, footTr: cs?.transition, footAnim: f?.getAnimations?.().length, anvilBottom: a?.style.bottom, footH: f?.getBoundingClientRect().height }); }), JSON.stringify(bx.filter((b) => o.includes(b.name)).map((b) => [b.name, Math.round(b.x), Math.round(b.y), Math.round(b.w), Math.round(b.h)])));
      const t = ((Date.now() - t0) / 1000).toFixed(1);
      if (o) { seen.push(`${t} s: ${o}`); if (first === null) first = t; if (process.env.SHOT_ALL) await shot(`run${run}-${t}s`); }
      await page.waitForTimeout(200);
    }
    if (seen.length) console.log(`  overlaps:\n    ${[...new Set(seen.map((x) => x.replace(/^[\d.]+ s: /, "")))].map((k) => `${seen.filter((x) => x.endsWith(k)).length}× (first ${seen.find((x) => x.endsWith(k)).split(" s:")[0]} s) ${k}`).join("\n    ")}`);
    if (process.env.TIMELINE) { const tl = await page.evaluate(() => window.__tl); let last = ""; for (const l of tl) { const k = l.replace(/^\d+ /, ""); if (k !== last) console.log("      " + l); last = k; } }
    check(`run ${run}: from the press on, no two panels share pixels (12 s, every 200 ms)`, !seen.length, seen.length ? `${seen.length} of ${Math.round(12_000 / 200)} reads, first at ${first} s` : "");
    await shot(`play-${run}`);
    if (run < RUNS) { await page.keyboard.press("Escape"); await page.waitForTimeout(1500); }
  }
  check("no page errors", !errors.length, errors.slice(0, 3).join(" | "));
} catch (e) { check("ran to its end", false, e.message.split("\n").slice(0, 4).join(" ").slice(0, 400)); await shot("stopped"); }
await browser.close();
done();
