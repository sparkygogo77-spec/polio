#!/usr/bin/env node
/**
 * ⚡ BUILDERFAST (12 Dec 2026): the Builder rests when nobody is there, and wakes on the first move. One browser.
 *
 *   1. left alone, every endless glow on Home holds, and the rings' frame loop stops (base: both run for ever);
 *   2. a move of the pointer wakes them at once, and the glows run again;
 *   3. a page opened over Home hides it, so nothing under the page is drawn; shutting it brings Home back;
 *   4. a hidden tab asks the Helper for nothing;
 *   5. a chats read that only brings new beats gives the panel the very same chats (nothing draws again), and a beat
 *      that changes a chat's state does not (no browser);
 *   6. no page errors.
 *
 *   PW_DEV=3767 node --import ../shared/pw-args.mjs tests/builderfast.mjs http://localhost:3767
 * Covers: src/core/lib/atRest.ts, src/features/agents/feed.ts, src/features/agents/pages/PagesHost.tsx, src/features/hub/rings/ProjectRings.tsx
 */
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
import "./lib/node-ts.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3767").replace(/\/$/, "");
let bad = 0;
const check = (name, ok, detail = "") => { if (ok !== true) bad++; console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- 5, no browser ---- */
{
  const F = await import("../src/features/agents/feed.ts");
  const now = Date.now();
  const feed = { coordinators: [{ id: "c", name: "Coordinator 1", chats: [{ id: "local_a", name: "One", lane: "one", state: "work", kind: "lane", lastSeen: new Date(now).toISOString() }] }], decisions: [], iterations: [], checks: [] };
  const read = (beats) => F.readRaw(`{"feed":${JSON.stringify(feed)},"beats":${JSON.stringify(beats)},"now":${now},"inbox":null}`);
  const beat = (at) => [{ session: "local_a", name: "one", at }];
  const a = F.checkedFeed(read(beat(now - 5000)), [], now), b = F.checkedFeed(read(beat(now - 1000)), [], now), c = F.checkedFeed(read([]), [], now);
  check("5: new beats alone keep the same chats; a beat that stops changes the chat's state", a === b && c !== b && b.coordinators[0].chats[0].state === "work" && c.coordinators[0].chats[0].state === "rest", `${b.coordinators[0].chats[0].state} then ${c.coordinators[0].chats[0].state}`);
  check("5: an answer in another order is still read", F.readRaw(JSON.stringify({ beats: [], feed, now }))?.feed?.coordinators?.length === 1);
}

const browser = await chromium.launch({});
let server = null;
if (process.env.BF_START) {
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", process.env.BF_START], { stdio: "ignore", windowsHide: true });
  for (let i = 0; i < 90; i++) { if (await fetch(`${BASE}/api/version`).then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 2000)); }
}
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
  page.setDefaultTimeout(120_000);
  const errors = [], asked = [];
  page.on("pageerror", (e) => errors.push(String(e.message)));
  /* J's own Helper stays out of it. */
  await page.route("http://127.0.0.1:47821/**", (r) => { asked.push(r.request().url()); return r.abort(); });
  await page.addInitScript(() => {
    localStorage.setItem("polio.helper.seen", "1");
    localStorage.setItem("polio.home.projects", "P2");
    window.__restMs = { calm: 4000, still: 4000 };
    window.__frames = 0;
    const raf = window.requestAnimationFrame;
    window.requestAnimationFrame = (fn) => { window.__frames++; return raf.call(window, fn); };
  });
  await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await page.locator("[data-home-layer]").waitFor();
  const endless = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations === Infinity).length);
  const frames = async (ms) => { const a = await page.evaluate(() => window.__frames); await page.waitForTimeout(ms); return (await page.evaluate(() => window.__frames)) - a; };
  await page.locator("[data-hub-rings] canvas").waitFor();
  await page.waitForTimeout(8000);
  await page.mouse.move(700, 500); await page.mouse.move(705, 505);
  await page.evaluate(() => {
    const s = document.createElement("style");
    s.textContent = "@keyframes bf-spin{to{rotate:360deg}} [data-mode='board'] [data-bf].bf{animation:bf-spin 2s linear infinite;animation-play-state:running!important}";
    document.head.append(s);
    const b = document.createElement("div"); b.dataset.mode = "board"; b.innerHTML = "<i data-bf class='bf' style='position:fixed;width:9px;height:9px'></i>"; document.body.append(b);
  });
  const awake = await endless();
  check("1: Home's glows run while somebody is there", awake > 0, `${awake} running`);
  await page.waitForFunction(() => document.querySelectorAll("[data-rest-hold]").length > 0, null, { timeout: 40_000 }).catch(() => {});
  await page.waitForTimeout(6000);
  const still = await endless(), idle = await frames(4000);
  check("1: left alone, no endless glow runs", still === 0, `${still} running`);
  check("1: left alone, the page asks for next to no frames", idle <= 12, `${idle} in 4 s`);
  await page.mouse.move(400, 300);
  await page.waitForTimeout(150);
  const woke = await endless();
  check("2: the first move wakes every glow", woke >= awake, `${woke} running`);

  /* Home waits under a page left open when the Builder is opened at /builder (/home itself puts the page away). */
  await page.evaluate(() => { localStorage.setItem("polio.workspace.pages", JSON.stringify({ tabs: [{ path: "/showcase", title: "Showcase" }], active: "/showcase", shown: true })); });
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
  await page.locator("[data-workspace-page]").waitFor();
  await page.locator("[data-home-layer]").waitFor({ state: "attached" });
  const seen = () => page.evaluate(() => [...document.querySelectorAll("[data-home-layer], [data-home-layer] *")].filter((e) => getComputedStyle(e).visibility === "visible").length);
  const under = await seen(), front = await page.locator("[data-workspace-page] h1").first().isVisible();
  check("3: a page over Home hides all of it and shows itself", under === 0 && front, `${under} of Home's parts still drawn`);
  await page.locator("[data-workspace-close]").first().click();
  await page.waitForTimeout(800);
  const back = await seen();
  check("3: shutting the page brings Home back", back > 10, `${back} parts`);

  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { get: () => "hidden", configurable: true });
    Object.defineProperty(document, "hidden", { get: () => true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(3000);
  asked.length = 0;
  await page.waitForTimeout(20_000);
  /* ⚡ GROUNDWORK: /drive/next stays on while hidden on purpose: it is how a chat presses things in a Builder behind another window. */
  const quiet = asked.filter((u) => new URL(u).pathname !== "/drive/next");
  check("4: a hidden tab asks the Helper for nothing in 20 s", quiet.length === 0, [...new Set(quiet.map((u) => new URL(u).pathname))].join(", "));
  check("6: no page errors", errors.length === 0, errors.slice(0, 2).join(" | ").slice(0, 300));
} finally { await browser.close(); server?.kill(); }
console.log(bad ? `${bad} failed` : "all ok");
process.exit(bad ? 1 : 0);
