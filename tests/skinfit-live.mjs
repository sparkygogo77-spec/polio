#!/usr/bin/env node
/**
 * 🎭 SKINFIT live (J, 12 Dec 2026: "i want to see items like these that are used in hands in 1st person and third person views of
 * steve or a villager skinned player"): with the mouse in a real Builder. A round of guns, the gauntlet, the rings and a
 * lantern each show an option three ways; it moves by itself and at a press; a press on a skin changes who holds it; one press
 * plays with it in the sandbox; F5 shows you from behind with both fists on it. The feed is a stand-in: no answer reaches J's
 * questions.
 *
 *   PW_DEV=3783 SHOTS=<dir> node --import ../shared/pw-args.mjs tests/skinfit-live.mjs http://localhost:3783
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";
import { describe, overlaps, panelBoxes } from "./lib/no-overlap.mjs";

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
  let s = await ask("gundepth-1");
  check("1. A round of guns opens its option three ways at once: by itself, in your hands, on you", s?.panes.length === 3 && s.kind === "gun" && (await page.locator("[data-held-pane]").count()) === 3, JSON.stringify(s));
  check("1b. Steve holds it, both hands where they should be", s.skin === "steve" && s.ok && s.miss.right < 0.03, JSON.stringify({ skin: s.skin, miss: s.miss }));
  const seen = new Set(); await until(async () => { const x = await held(); if (x?.move) seen.add(x.move); return [...seen]; }, (x) => ["idle", "walk", "aim", "use", "reload"].every((m) => x.includes(m)), 180_000);
  check("1c. By itself it goes through idle, walk, aim, fire and reload", ["idle", "walk", "aim", "use", "reload"].every((m) => seen.has(m)), [...seen].join());
  await shot("1-gun-steve");
  const box = async () => describe(overlaps(await panelBoxes(page, [["board", "[data-swap-console]"], ["three views", "[data-held-view]"], ["rating", "[data-rate-rail]"], ["types", "[data-swap-types]"], ["answer line", "[data-swap-answer]"], ["keys", "[data-swap-strip]"]])));
  let o = await box(); check("1d. Nothing overlaps", !o, o);

  /* 2. its moves at a press */
  check("2. A press on Aim", await press('[data-held-move="aim"]')); s = await until(held, (x) => x.move === "aim" && x.aim > 0.95);
  check("2b. Aimed, and it stays: both fists on it", s?.aim > 0.95 && !s.touring && s.miss.right < 0.03 && s.miss.left < 0.09, JSON.stringify(s?.miss)); await shot("2-aim");
  await press('[data-held-move="use"]'); s = await until(held, (x) => x.clip === "g_fire");
  check("2c. Fire plays the gun's own clip", s?.clip === "g_fire");
  await press('[data-held-move="reload"]'); s = await until(held, (x) => x.clip === "g_reload"); check("2d. Reload plays its own", s?.clip === "g_reload");
  await page.waitForTimeout(900); await press("[data-held-pause]"); await page.waitForTimeout(300); const f0 = (await held()).frames; await page.waitForTimeout(900);
  check("2e. Hold still stops it", (await held()).paused && (await held()).frames <= f0 + 1); await shot("2-reload");

  /* 3. who holds it */
  const steve1 = await look("first"), steve3 = await look("third");
  check("3. A press on the villager", await press('[data-held-skin="villager"]')); s = await until(held, (x) => x.skin === "villager"); await page.waitForTimeout(1500);
  const d1 = await differ(steve1, await look("first")), d3 = await differ(steve3, await look("third"));
  check("3b. His robe is on the arm in first person and on the body in third", s?.skin === "villager" && d1 > 0.01 && d3 > 0.02, `first ${d1.toFixed(3)}, third ${d3.toFixed(3)}`); await shot("3-villager");
  await press('[data-held-skin="design:monarch"]'); s = await until(held, (x) => x.skin === "design:monarch"); check("3c. And a skin from the editor", s?.skin === "design:monarch"); await page.waitForTimeout(800);
  const third0 = await look("third"), tb = await page.locator('[data-held-pane="third"]').boundingBox();
  await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2); await page.mouse.down(); await page.mouse.move(tb.x + tb.width / 2 + 90, tb.y + tb.height / 2, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(700);
  check("3d. A drag turns him", (await differ(third0, await look("third"))) > 0.03); await shot("3-monarch");
  await press("[data-held-all]"); check("3e. All goes through them again", (await until(held, (x) => x.touring && !x.paused))?.touring === true);

  /* 4. the others */
  for (const [id, kind, n] of [["blockset-an94-1", "gun", "4-rifle"], ["blockset-glove-1", "glove", "4-glove"], ["ringmodels-2", "ring", "4-ring"], ["lanternpolish-classic-lantern-1", "lantern", "4-lantern"]]) {
    s = await ask(id); check(`4. ${id}: three views of a ${kind}`, s?.kind === kind && s.panes.length === 3 && s.ok, JSON.stringify(s));
    await press('[data-held-move="aim"]'); await until(held, (x) => x.aim > 0.95); await shot(n);
  }

  /* 5. one press to play */
  await ask("gundepth-1");
  check("5. A press on Play with it", await press("[data-held-play]"));
  const id = await until(() => page.evaluate(() => document.querySelector("[data-float-model]")?.getAttribute("data-float-model") ?? ""), (x) => !!x, 180_000);
  const F = (fn, ...a) => page.evaluate(([f, a]) => { const h = window.__floatModels[f]; return h ? h(...a) : null; }, [fn, a]);
  const hand = () => page.evaluate((i) => { const h = window.__floatModels; return h.playHand?.(i) ?? null; }, id);
  let h = await until(hand, (x) => x.gun?.modelLoaded, 300_000);
  check("5b. You stand in the sandbox with that gun in your hand", h?.itemKind === "gun" && /gundepth_A/i.test(h.item), JSON.stringify({ i: h?.item, k: h?.itemKind }));
  await page.waitForTimeout(2500); await shot("5-play-first"); o = ""; for (let i = 0; i < 12; i++) { o = describe(overlaps(await panelBoxes(page))); if (!o) { if (i) console.log(`  (the bars settled after ${2.5 + i} s)`); break; } await page.waitForTimeout(1000); } check("5c. Nothing overlaps", !o, o);
  await page.keyboard.press("F5"); const you = await until(async () => (await F("charge", id))?.third, (x) => x?.you?.holds, 120_000);
  check("5d. F5: you from behind, in your skin, the gun in your fists", you?.you?.kind === "gun" && you.you.skin === "design:monarch" && you.you.right < 0.03, JSON.stringify(you)); await page.waitForTimeout(1500); await shot("5-play-third");
  check("6. No page errors", !errors.length, errors.slice(0, 3).join(" | "));
} catch (e) { check("ran to its end", false, e.message.split("\n").slice(0, 4).join(" ").slice(0, 400)); await shot("stopped"); }
await browser.close();
done();
