#!/usr/bin/env node
/**
 * "In your hands", one round of three: a 1911 with a rail light, a 1911 with a silencer, a ring. The light brings the night by
 * itself; the next one is in daylight again; the ring has neither the torch nor the silencer. The feed is a stand-in.
 *
 *   SHOTS=<dir> node --import ../shared/pw-args.mjs tests/held-light-off-live.mjs http://localhost:3917
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3871").replace(/\/$/, ""), LANTERNS = process.env.LANTERNS ?? "C:/Users/Josh/Documents/LanternLive", SHOTS = process.env.SHOTS ?? "";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();
const GLBS = ["creatures/gun1911b/attach/on_light2_b.glb", "creatures/gun1911b/attach/on_silencer1.glb", "creatures/ringten/ringten_photo.glb"];
if (!GLBS.every((g) => fs.existsSync(path.join(LANTERNS, g)))) { console.log("SKIP: J's models are not on this PC"); process.exit(0); }
const at = new Date(Date.now() - 600_000).toISOString(), C = { id: "local_00000131-0000-4000-8000-000000000000", name: "Coordinator 131", lane: "coordinator-131", code: "C131", emoji: "🧭", kind: "coordinator", state: "work", lastSeen: at, turns: 3 };
const chat = { id: "local_00000131-0000-4000-8000-000000000001", lane: "PEEPEYE", name: "PEEPEYE", code: "PEEPEYE", emoji: "🎯", kind: "lane", state: "need", runBy: C.id, lastSeen: at, turns: 2, messages: [{ at, text: "A round." }] };
const round = { id: "held-light", lane: "PEEPEYE", by: "PEEPEYE", at, createdAt: at, status: "open", view: "model", title: "Light check", question: "Look.", chosen: "", options: GLBS.map((glb, i) => ({ id: "ABC"[i], key: "ABC"[i], label: path.basename(glb, ".glb"), why: "check", model: path.basename(glb, ".glb"), glb: `${LANTERNS}/${glb}`, clip: "idle" })) };
const FEED = { updated: at, lanes: [], decisions: [], merges: [], checks: [], coordinators: [{ id: C.id, name: C.name, chats: [C, chat] }], iterations: [round] };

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
  if (!(await page.locator(L + "[data-cpage-key]").count())) { await page.locator("[data-agents-key]").first().click(); await page.locator(L + "[data-cpage-key]").first().waitFor(); }
  await page.locator(L + '[data-cpage-key="questions"]').click();
  await page.locator(`${L}[data-cpage-ask="held-light"] > button`).click(); await page.locator("[data-held-view]").first().waitFor();
  const on = (i) => until(held, (x) => x.ready === "1" && x.url?.includes(encodeURIComponent(path.basename(GLBS[i]))));
  const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.jpg`, type: "jpeg", quality: 80, timeout: 120_000 }).catch(() => {}); };
  const next = async (i, press) => { await page.locator("[data-held-room]").focus().catch(() => {}); await page.keyboard.press("ArrowRight"); if (press) await page.locator('[data-swap-three="0"]').first().click(); return on(i); };
  const few = (s) => JSON.stringify({ url: s?.url?.split("%2F").pop(), night: s?.night, lamp: s?.lamp, silenced: s?.silenced });
  let s = await on(0); await page.waitForTimeout(1500); s = await held(); check("the gun with a light: night, its light on", s?.night && s.lamp, few(s)); await shot("held-1-light");
  s = await next(1); await page.waitForTimeout(1500); s = await held(); check("the next gun, no light: day again, silenced", !!s && s.night === false && !s.lamp && s.silenced, few(s)); await shot("held-2-silencer");
  /* a ring opens alone until "in hands" is pressed; after that the same hands go from gun to gun to ring */
  await next(2, true); await next(0); await next(1); await page.waitForTimeout(1500);
  s = await next(2); await page.waitForTimeout(1500); s = await held(); check("the ring: no torch, no silencer, day", s?.kind === "ring" && !s.night && !s.lamp && !s.silenced, few(s)); await shot("held-3-ring");
  check("no page errors", !errors.length, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("the walk went through", false, String(e).slice(0, 400)); if (SHOTS) await page.screenshot({ path: `${SHOTS}/held-failed.png` }).catch(() => {});
} finally { await browser.close(); }
process.exit(done());
