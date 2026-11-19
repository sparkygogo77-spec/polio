#!/usr/bin/env node
/**
 * 🪡 MEND (coordinator 16, 19 Nov 2026; Pleo/handovers/open/mend-brief.md): three small leftovers, real presses only.
 *
 *   1. pressing Merge on a chat saves the chat's code word with the merge number (the Helper used to drop it);
 *   2. Previous / Next in an opened round step in the round strip's order (newest first), not the feed's;
 *   3. a cropped picture opened full screen has its size from the first frame (it used to open at a page's shape
 *      and jump once the picture loaded).
 *
 * Item 1's press is caught in the browser, then handed to the Helper's own `pressLanes` from this checkout, so it is
 * red on a checkout of the base and green on this branch. Items 2 and 3 are red against the live Builder.
 *
 *   npx next dev --webpack -p 3115     (or a build of this branch)
 *   node tests/mend.mjs http://127.0.0.1:3115
 *
 * Covers: helper/server/lanes.ts, src/features/agents/manager.ts, src/features/agents/AgentsManager.tsx, src/features/agents/RoundSwap.tsx
 */
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3115").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C16 = row(16, "Coordinator 16", "work", { kind: "coordinator", lane: "coordinator-16", code: "C16", emoji: "🎛️", note: "Steering." });
const MEND = row(41, "Mend", "merge", { lane: "mend", code: "MEND", emoji: "🪡", runBy: C16.id, area: "Builder" });
const opts = (n) => ["a", "b", "c"].map((k) => ({ key: k, label: `${n} ${k}`, picture: `pics/wide-${k}.svg` }));
/* The feed lists the rounds oldest, newest, middle; the cropped one (a drawing beside its result) is the newest of all. */
const FEED = {
  decisions: [],
  iterations: [
    { id: "r-old", lane: "mend", title: "Old round", at: ago(30), options: opts("Old") },
    { id: "r-new", lane: "mend", title: "New round", at: ago(5), options: opts("New") },
    { id: "r-mid", lane: "mend", title: "Middle round", at: ago(15), options: opts("Mid") },
    { id: "r-crop", lane: "mend", title: "Cropped round", at: ago(1), crop: "right", options: ["a", "b", "c"].map((k) => ({ key: k, label: `Crop ${k}`, picture: `pics/pair-${k}.svg` })) },
  ],
  merges: [{ n: 132, title: "Earlier", state: "live", at: ago(60), note: "" }], checks: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C16, MEND] }],
};
/* wide: a 1200×800 page shot; pair: 2400×800, the drawing (left) beside the result (right). */
const svg = (shape, k) => {
  const fill = { a: "#d33", b: "#3a3", c: "#33d" }[k] ?? "#888";
  if (shape === "pair") return `<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="800" viewBox="0 0 2400 800"><rect width="1200" height="800" fill="#222"/><rect x="1200" width="1200" height="800" fill="${fill}"/></svg>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="${fill}"/></svg>`;
};

const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
const posts = [];
const tmp = mkdtempSync(join(tmpdir(), "mend-"));
try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const file = (r) => { const m = new URL(r.request().url()).pathname.match(/\/(wide|pair)-(\w)\.svg$/) ?? []; return r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg(m[1], m[2]) }); };
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname.startsWith("/lanes/file/")) return file(r);
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") { try { posts.push({ path: u.pathname, ...JSON.parse(r.request().postData() ?? "{}") }); } catch { /* not JSON */ } return json({ ok: true, at: new Date().toISOString() }); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
  });
  await ctx.route("**/api/lanes/file/**", file);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.removeItem("polio.manager.swapFirst"); localStorage.removeItem("polio.agents.merge.v1"); } catch {} });
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(60_000);
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
  await page.locator("[data-agents-key]").click();
  await page.waitForSelector(`[data-agents-left] [data-manager-pane="${MEND.id}"]`, { timeout: 20_000 }).catch(() => {});

  /* 1: the Merge button names MEND; pressed, the Helper's row keeps MEND beside the number */
  await page.waitForSelector('[data-agents-left] [data-merge-button="ready"]', { timeout: 15_000 }).catch(() => {});
  await page.locator('[data-agents-left] [data-merge-button="ready"]').click();
  await page.waitForTimeout(800);
  const press = posts.find((p) => p.path === "/lanes/press" && p.kind === "merge");
  check("1: pressing Merge sends the merge number and the chat's code word", press?.target === "133" && press.text === "MEND", JSON.stringify(press));
  try {
    const { pressLanes } = await import("../helper/server/lanes.ts");
    const out = join(tmp, "console-presses.json");
    const { path, ...body } = press ?? {};
    const r = pressLanes(out, body, new Date("2026-11-19T10:00:00.000Z"));
    const rows = r.ok ? JSON.parse(readFileSync(out, "utf8")) : [];
    check("1: the Helper saves it with the code word, so the coordinator knows whose merge it is", r.ok && rows.length === 1 && rows[0].kind === "merge" && rows[0].target === "133" && rows[0].text === "MEND", JSON.stringify(rows[0] ?? r));
  } catch (e) { check("1: helper/server/lanes.ts loads", false, String(e?.message ?? e).slice(0, 160)); }

  /* 2: the strip reads newest first; Next from its first round steps through the rest in that order */
  await page.locator("[data-agents-left] [data-terminal-line]").click().catch(() => {});
  await page.waitForSelector('[data-agents-left] [data-void-box-kind="round"]', { timeout: 15_000 }).catch(() => {});
  const strip = await page.$$eval('[data-agents-left] [data-void-box-kind="round"]', (els) => els.map((e) => e.getAttribute("data-void-box-id")));
  check("2: the round strip is newest first", strip.join() === "r-crop,r-new,r-mid,r-old", strip.join());
  await page.locator(`[data-agents-left] [data-void-box-id="${strip[0]}"]`).click();
  await page.waitForSelector(`[data-board-stage] [data-manager-slide="${strip[0]}"]`, { timeout: 10_000 }).catch(() => {});
  const stepped = [];
  const nowAt = () => page.evaluate(() => document.querySelector("[data-board-stage] [data-manager-slide]")?.getAttribute("data-manager-slide") ?? "");
  stepped.push(await nowAt());
  for (let i = 0; i < 3; i++) {
    const was = stepped[stepped.length - 1];
    /* At the end of the list the button is off: that is the old order showing, so stop stepping. */
    if (!(await page.locator("[data-board-stage] [data-manager-slide-step=down]").click({ timeout: 3000 }).then(() => true).catch(() => false))) break;
    await page.waitForFunction((w) => (document.querySelector("[data-board-stage] [data-manager-slide]")?.getAttribute("data-manager-slide") ?? "") !== w, was, { timeout: 3000 }).catch(() => {});
    stepped.push(await nowAt());
  }
  check("2: Next in the opened round steps the strip's order", stepped.join() === strip.join(), `${stepped.join()} vs ${strip.join()}`);
  const back = [];
  for (let i = 0; i < 3; i++) {
    if (!(await page.locator("[data-board-stage] [data-manager-slide-step=up]").click({ timeout: 3000 }).then(() => true).catch(() => false))) break;
    await page.waitForTimeout(250);
    back.push(await nowAt());
  }
  check("2: …and Previous steps back the same way", back.join() === [...strip].reverse().slice(1).join(), back.join());

  /* 3: the cropped round's option b, pressed open: every frame shows it at its result's 3:2, from the first */
  /* (on the old order the view may stand elsewhere: open the cropped round from the strip) */
  if ((await nowAt()) !== "r-crop") await page.locator('[data-agents-left] [data-void-box-id="r-crop"]').click().catch(() => {});
  await page.waitForSelector('[data-board-stage] [data-manager-slide="r-crop"]', { timeout: 5000 }).catch(() => {});
  await page.waitForFunction(() => { const im = [...document.querySelectorAll("[data-manager-slide-picture] img")]; return im.length >= 3 && im.every((i) => i.complete && i.naturalWidth > 0); }, null, { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const seen = (window.__mendFrames = []);
    const t0 = performance.now();
    const look = () => {
      const e = [...document.querySelectorAll("[data-swap-picture]")].find((x) => getComputedStyle(x).visibility === "visible");
      if (e) { const r = e.getBoundingClientRect(); if (r.width && r.height) seen.push(Math.round((r.width / r.height) * 100) / 100); }
      if (performance.now() - t0 < 1500) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.locator('[data-board-stage] [data-round-open="b"]').click();
  await page.waitForTimeout(1700);
  const frames = await page.evaluate(() => window.__mendFrames);
  check("3: a cropped picture opens full screen at its size from the very first frame, and never jumps", frames.length > 0 && frames.every((a) => Math.abs(a - 1.5) < 0.02), `${frames.length} frames, shapes ${[...new Set(frames)].join(" ")}`);
  if (await page.locator("[data-swap]").count()) await page.keyboard.press("Escape");

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("ran to the end", false, String(e?.stack ?? e).slice(0, 1600));
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
