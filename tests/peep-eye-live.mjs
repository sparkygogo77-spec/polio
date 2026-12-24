#!/usr/bin/env node
/**
 * 🎯 PEEPEYE live (J's M16 picture, 23 Dec 2026): opens guns "In your hands" in a real Builder, aims, and keeps a picture of each.
 * The rear ring of a long gun comes close to the eye; a scoped gun and a pistol stay where they were. The feed is a stand-in.
 *
 *   PW_DEV=3871 SHOTS=<dir> node --import ../shared/pw-args.mjs tests/peep-eye-live.mjs http://localhost:3871
 *   RISE=1: also three pictures on the way up. GUNS=m16,pistol: only those. The same seed each time, so a before and an after show one world. REACH=<-50..50>: the ADS "Reach" slider saved before the page opens.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3871").replace(/\/$/, ""), LANTERNS = process.env.LANTERNS ?? "C:/Users/Josh/Documents/LanternLive", SHOTS = process.env.SHOTS ?? "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const LIBRARY = {
  m16: "neon-foundry/neon_gun_m16a2_c131_bo_v2.glb",
  scoped: "exp-anim-v1/gun_vector_cqb_anim_v1.glb",
  sniper: "neon-foundry/opus56low_gun_dsr50_p3.glb",
  pistol: "neon-foundry/opus56low_gun_b23r_p3.glb",
  raygun: "neon-foundry/opus56low_gun_raygun_classic_p3.glb",
  galil: "neon-foundry/opus56low_gun_galil_p3.glb",
  mp5: "exp-anim-v1/gun_mp5a3_anim_v1.glb",
  spas: "exp-anim-v1/gun_spas12_anim_v1.glb",
  wunder: "neon-foundry/neon_gun_wunderwaffe_v1.glb",
};
const want = (process.env.GUNS?.split(",") ?? Object.keys(LIBRARY)).filter((k) => LIBRARY[k] && fs.existsSync(path.join(LANTERNS, LIBRARY[k])));
const at = new Date(Date.now() - 600_000).toISOString(), C = { id: "local_00000131-0000-4000-8000-000000000000", name: "Coordinator 131", lane: "coordinator-131", code: "C131", emoji: "🧭", kind: "coordinator", state: "work", lastSeen: at, turns: 3 };
const chat = { id: "local_00000131-0000-4000-8000-000000000001", lane: "PEEPEYE", name: "PEEPEYE", code: "PEEPEYE", emoji: "🎯", kind: "lane", state: "need", runBy: C.id, lastSeen: at, turns: 2, messages: [{ at, text: "A round." }] };
const round = (key) => { const glb = LIBRARY[key], model = path.basename(glb, ".glb"); return { id: `peep-${key}`, lane: "PEEPEYE", by: "PEEPEYE", at, createdAt: at, status: "open", view: "model", title: `Aim check: ${key}`, question: "Aim it.", chosen: "", options: [{ id: "A", key: "A", label: `A · ${model}`, why: "Aim check", model, glb: `${LANTERNS}/${glb}`, clip: "idle" }] }; };
const FEED = { updated: at, lanes: [], decisions: [], merges: [], checks: [], coordinators: [{ id: C.id, name: C.name, chats: [C, chat] }], iterations: want.map(round) };

const browser = await chromium.launch({ timeout: 0 });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 900 } });
await ctx.route("http://127.0.0.1:47821/**", (r) => {
  const u = new URL(r.request().url()), m = r.request().method(), headers = { "access-control-allow-origin": new URL(BASE).origin, vary: "Origin", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET, POST" }, json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers, body: JSON.stringify(b) });
  if (m === "OPTIONS") return r.fulfill({ status: 204, headers, body: "" });
  if (m === "POST") return json({ ok: true, at });
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
  const file = u.pathname === "/projects/model" ? path.join(LANTERNS, u.searchParams.get("path") ?? "") : "";
  if (file && fs.existsSync(file) && fs.statSync(file).isFile()) return r.fulfill({ status: 200, headers: { ...headers, "content-type": "model/gltf-binary" }, body: fs.readFileSync(file) });
  return r.fulfill({ status: 404, headers, body: "" });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, feed: FEED, beats: [], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript((reach) => { try {
  localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off");
  if (reach) localStorage.setItem("polio.hip.pose.v1.ads", JSON.stringify({ reach: Number(reach) }));
} catch { /* a blank page */ } }, process.env.REACH ?? "");
const page = await ctx.newPage(), errors = []; page.setDefaultTimeout(120_000); page.on("pageerror", (e) => errors.push(e.message));
const until = async (read, ok, ms = 120_000) => { const t = Date.now(); let s = null; while (Date.now() - t < ms) { s = await read(); if (s && ok(s)) return s; await page.waitForTimeout(250); } return s; };
const held = () => page.evaluate(() => { const v = document.querySelector("[data-held-view]"), s = window.__held?.state(); return v && s ? { ...s, ready: v.dataset.heldReady, gun: undefined } : null; });

try {
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 400_000 });
  await seedBoard(page, readBoard("pst"));
  await page.goto(`${BASE}/builder?seed=131`, { waitUntil: "domcontentloaded", timeout: 400_000 });
  await page.waitForFunction(() => { window.__home?.leave?.(); return !!document.querySelector("[data-agents-key]") && !!window.__floatModels?.view; }, null, { timeout: 300_000, polling: 1000 });
  const L = "[data-agents-left] ";
  for (const key of want) {
    for (let i = 0; i < 3 && (await page.locator("[data-swap]").count()); i++) { await page.locator("[data-swap-close]").first().click(); await page.waitForTimeout(500); }
    if (!(await page.locator(L + "[data-cpage-key]").count())) { await page.locator("[data-agents-key]").first().click(); await page.locator(L + "[data-cpage-key]").first().waitFor(); }
    await page.locator(L + '[data-cpage-key="questions"]').click();
    const row = `${L}[data-cpage-ask="peep-${key}"]`;
    await page.locator(row).scrollIntoViewIfNeeded(); await page.locator(`${row} > button`).click();
    await page.locator("[data-held-view]").first().waitFor();
    let s = await until(held, (x) => x.ready === "1" && x.url?.includes(encodeURIComponent(path.basename(LIBRARY[key]))));
    check(`${key}: in your hands`, s?.ready === "1", s?.url ?? "not open"); if (s?.ready !== "1") continue;
    /* a gun opens on its rating view: "Test" puts it in your hands, filling the room */
    if (await page.locator("[data-held-play]").count()) await page.locator("[data-held-play]").first().click();
    await until(held, (x) => x.panes[0] === "first");
    /* RISE=1: held still part of the way up, where a stock could swing through the eye */
    for (const at of process.env.RISE ? [0.35, 0.6, 0.85] : []) {
      const got = await page.evaluate((at) => new Promise((done) => { const h = window.__held; h.pause(false); h.aim(true); const look = () => { const a = h.state().aim; if (a >= at) { h.pause(true); done(a); } else requestAnimationFrame(look); }; look(); }), at);
      await page.waitForTimeout(300);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${key}-rise-${at}.png`, clip: await page.locator("[data-held-big]").boundingBox(), timeout: 120_000 });
      console.log(`      ${key}: held at ${got} on the way up`);
    }
    await page.evaluate(() => { window.__held.pause(false); window.__held.aim(true); });
    s = await until(held, (x) => x.aim >= 0.999, 60_000);
    check(`${key}: aimed`, s?.aim >= 0.999 && s.ok, JSON.stringify({ aim: s?.aim, move: s?.move }));
    await page.waitForTimeout(1200); await page.evaluate(() => window.__held.pause(true)); await page.waitForTimeout(400);
    if (SHOTS) { const b = await page.locator("[data-held-big]").boundingBox(); await page.screenshot({ path: `${SHOTS}/${key}.png`, clip: b, timeout: 120_000 }); }
    /* the kick, held at its strongest frame: nothing may come through the eye */
    await page.evaluate(() => { window.__held.pause(false); window.__held.fire(); }); await page.waitForTimeout(90);
    await page.evaluate(() => window.__held.pause(true)); await page.waitForTimeout(300);
    if (SHOTS) { const b = await page.locator("[data-held-big]").boundingBox(); await page.screenshot({ path: `${SHOTS}/${key}-fire.png`, clip: b, timeout: 120_000 }); }
    await page.evaluate(() => { window.__held.pause(false); window.__held.aim(false); }); await page.waitForTimeout(400);
  }
  check("no page errors", !errors.length, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("the walk went through", false, String(e).slice(0, 400)); if (SHOTS) await page.screenshot({ path: `${SHOTS}/failed.png` }).catch(() => {});
} finally { await browser.close(); }
process.exit(done());
