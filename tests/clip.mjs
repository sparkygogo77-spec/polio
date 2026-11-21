#!/usr/bin/env node
/**
 * 📎 CLIP: WHATEVER J CLICKS ON THE BOARD SHOWS AS ITS EXACT PICTURE ABOVE THE COORDINATOR'S MESSAGE BOX; ONE TICK ADDS
 * IT TO HIS PROMPT (J, 20 Nov 2026; brief Pleo/handovers/open/clip-brief.md, his picture handovers/open/clip/j-select-20nov.webp).
 *
 *   1. a part clicked on the board appears as a thumbnail just above the coordinator's terminal line: a real picture
 *      of that part (its shape, not blank), named with its size;
 *   2. three clicks stack three thumbnails, newest first, and the line below them has not moved;
 *   3. ✓ ticks a pick; with the terminal open the strip stands above the message box, and Send carries that exact
 *      picture in the message, named; the tick is spent after the send; ✓ twice adds and removes;
 *   4. many picks: eight show with "+N"; +N shows them all, laid over the lines above, the box where it was;
 *   5. × lets a pick go.
 * Real presses only (clicks on the board's parts, the strip's keys, the box's Send).
 *
 *   npx next dev --webpack -p 3126
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/clip.mjs http://localhost:3126 [shots-dir]
 *
 * Covers: src/features/agents/clip/clip.ts, src/features/agents/clip/ClipStrip.tsx, src/features/agents/panel/MessageVoid.tsx, src/features/agents/AgentsManager.tsx, src/features/agents/park/park.ts
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3126").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k % 50), turns: 1, ...extra });
const C18 = row(18, "Coordinator 18", "work", { kind: "coordinator", lane: "coordinator-18", code: "C18", emoji: "🧭" });
const chats = ["TASTE", "ORBART", "TRYIT", "ORBS", "REMOVE", "DOWNLOAD"].map((c, i) => row(30 + i, c, i % 2 ? "work" : "done", { code: c, runBy: C18.id, area: "Builder", note: `Working on ${c.toLowerCase()}.`, steps: 40, budget: 120, contextPct: 15, report: "You get: a thing." }));
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C18, ...chats] }] };

const posts = [];
const browser = await chromium.launch({ args: ["--no-sandbox"] });
let failed = "";
try {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 });
  const origin = new URL(BASE).origin;
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") { const b = JSON.parse(r.request().postData() ?? "{}"); posts.push({ path: u.pathname, ...b }); return json({ ok: true, kind: b.kind, target: b.target, at: new Date().toISOString() }); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const shoot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
  const rectOf = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, r: r.right }; }, sel);

  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  await page.locator("[data-agents-key]").first().click();
  await page.locator("[data-agents-left] [data-terminal-line]").waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1200);

  /* Parts of the board that a click lands on: on screen, not tiny, not huge, the topmost part at their middle. */
  const parts = await page.evaluate(() => {
    const view = document.querySelector("[data-studio-scroll]").getBoundingClientRect();
    const out = [];
    for (const el of document.querySelectorAll("[data-node-id]")) {
      const r = el.getBoundingClientRect();
      if (r.width < 30 || r.width > 520 || r.height < 14 || r.height > 320) continue;
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      if (x < view.x + 10 || x > view.right - 10 || y < view.y + 60 || y > view.bottom - 40) continue;
      if (document.elementFromPoint(x, y)?.closest("[data-node-id]") !== el) continue;
      out.push({ id: el.getAttribute("data-node-id"), x, y, w: r.width, h: r.height });
    }
    return out;
  });
  check("0: the board has parts to click", parts.length >= 10, `${parts.length} parts`);

  const LEFT = "[data-agents-left]";
  const pickIds = () => page.$$eval(`${LEFT} [data-clip-pick]`, (els) => els.map((e) => e.getAttribute("data-clip-pick")));
  const heldN = () => page.evaluate((sel) => Number(document.querySelector(`${sel} [data-clip-strip]`)?.getAttribute("data-clip-strip") ?? 0), LEFT);
  /** Click parts until one more pick is in the strip; answers that pick's id (a click may pick the part's holder). */
  let next = 0;
  async function clickPart(shift = false) {
    for (; next < parts.length;) {
      const p = parts[next++];
      const before = await pickIds();
      const held = await heldN();
      await page.mouse.click(p.x, p.y, shift ? { modifiers: ["Shift"] } : {});
      const got = await page.waitForFunction(([sel, n]) => Number(document.querySelector(`${sel} [data-clip-strip]`)?.getAttribute("data-clip-strip") ?? 0) > n, [LEFT, held], { timeout: held ? 2500 : 8000 }).then(() => true, () => false);
      if (got) { const now = await pickIds(); return now.find((id) => !before.includes(id)) ?? now[0] ?? null; }
      if (!before.length && next >= 3) return null;
    }
    return null;
  }
  const ready = (id) => page.waitForFunction(([sel, i]) => { const f = document.querySelector(`${sel} [data-clip-pick="${i}"]`); const img = f?.querySelector("img"); return f?.getAttribute("data-clip-state") === "ready" && img && img.complete && img.naturalWidth > 0; }, [LEFT, id], { timeout: 30_000 }).then(() => true, () => false);

  /* 1 */
  const line0 = await rectOf(`${LEFT} [data-terminal-row]`);
  const a = await clickPart();
  check("1: a part clicked on the board appears as a thumbnail in the coordinator's panel", !!a);
  if (!a) { await shoot("0-no-strip"); console.log(JSON.stringify(await page.evaluate(() => ({ strips: document.querySelectorAll("[data-clip-strip]").length, left: !!document.querySelector("[data-agents-left]"), sel: document.querySelectorAll("[data-node-id][data-selected], [data-selected]").length }))), errors.join(" | ")); throw new Error("no picks strip: nothing more to test"); }
  check("1: its picture is drawn", await ready(a));
  const one = await page.evaluate(async ([sel, id]) => {
    const f = document.querySelector(`${sel} [data-clip-pick="${id}"]`), img = f.querySelector("img");
    const el = document.querySelector(`[data-node-id="${id}"]`).getBoundingClientRect();
    const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data; const seen = new Set();
    for (let i = 0; i < d.length; i += 4 * 7) seen.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4},${d[i + 3] >> 6}`);
    const node = window.__studioHistory.doc().nodes.find((n) => n.id === id);
    const strip = f.closest("[data-clip-strip]").getBoundingClientRect();
    return { pw: img.naturalWidth, ph: img.naturalHeight, ew: el.width, eh: el.height, colours: seen.size, name: f.querySelector("[data-clip-name]").textContent, size: `${Math.round(node.w)}×${Math.round(node.h)}`, sb: strip.bottom, sx: strip.x, sr: strip.right, tick: !!f.querySelector("[data-clip-tick]") };
  }, [LEFT, a]);
  check("1: the picture is that part: its shape, and not blank", Math.abs(one.pw / one.ph - one.ew / one.eh) < 0.08 * (one.ew / one.eh) + 0.05 && one.colours > 1, JSON.stringify(one));
  check("1: it is named with its size, as the board's chip has it", one.name.includes(one.size) && one.name.trim().length > one.size.length, one.name);
  const line1 = await rectOf(`${LEFT} [data-terminal-row]`);
  const panel = await rectOf(LEFT);
  check("1: the strip stands just above the terminal line, inside the panel", one.sb <= line1.y + 1 && line1.y - one.sb < 16 && one.sx >= panel.x - 1 && one.sr <= panel.r + 1, `strip bottom ${one.sb}, line top ${line1.y}`);
  check("1: each thumbnail has a tick", one.tick);
  await shoot("1-one-pick");

  /* 2 */
  const b = await clickPart(), c = await clickPart();
  check("2: three clicks, three thumbnails, the newest first", !!b && !!c && (await pickIds()).join() === [c, b, a].join(), (await pickIds()).join());
  await ready(b); await ready(c);
  const line2 = await rectOf(`${LEFT} [data-terminal-row]`);
  check("2: the line below has not moved", Math.abs(line2.y - line0.y) < 0.5 && Math.abs(line2.h - line0.h) < 0.5, `${line0.y} → ${line2.y}`);
  await shoot("2-three-picks");

  /* 3 */
  await page.locator(`${LEFT} [data-clip-pick="${a}"] [data-clip-tick]`).click();
  check("3: ✓ ticks the pick", (await page.getAttribute(`${LEFT} [data-clip-pick="${a}"] [data-clip-tick]`, "aria-pressed")) === "true" && (await page.getAttribute(`${LEFT} [data-clip-strip]`, "data-clip-ticked")) === "1");
  await page.locator(`${LEFT} [data-terminal-toggle]`).click();
  await page.locator(`${LEFT} [data-message-void] [data-void-text-input]`).waitFor();
  await page.waitForTimeout(900);
  const open = await page.evaluate((sel) => {
    const strip = document.querySelector(`${sel} [data-message-void] [data-clip-strip]`)?.getBoundingClientRect();
    const form = document.querySelector(`${sel} [data-void-input]`).getBoundingClientRect();
    return strip ? { sb: strip.bottom, ft: form.top, n: document.querySelectorAll(`${sel} [data-clip-strip]`).length } : null;
  }, LEFT);
  check("3: with the terminal open the strip stands just above the message box, once", !!open && open.n === 1 && Math.abs(open.sb - open.ft) < 2, JSON.stringify(open));
  check("3: the tick is kept", (await page.getAttribute(`${LEFT} [data-clip-pick="${a}"] [data-clip-tick]`, "aria-pressed")) === "true");
  const sendKey = page.locator(`${LEFT} [data-void-send=say]`);
  check("3: a ticked picture alone can be sent", await sendKey.isEnabled());
  await page.locator(`${LEFT} [data-clip-pick="${a}"] [data-clip-tick]`).click();
  check("3: ✓ again takes it out", (await page.getAttribute(`${LEFT} [data-clip-pick="${a}"] [data-clip-tick]`, "aria-pressed")) === "false" && !(await sendKey.isEnabled()));
  await page.locator(`${LEFT} [data-clip-pick="${a}"] [data-clip-tick]`).click();
  await shoot("3-ticked-open");
  const src = await page.getAttribute(`${LEFT} [data-clip-pick="${a}"] img`, "src");
  await page.locator(`${LEFT} [data-void-text-input]`).fill("Make this one wider");
  posts.length = 0;
  await sendKey.click();
  await page.waitForFunction((sel) => document.querySelector(`${sel} [data-clip-strip]`)?.getAttribute("data-clip-ticked") === "0", LEFT, { timeout: 15_000 }).catch(() => {});
  const press = posts.find((p) => p.path === "/lanes/press");
  const rowOf = press?.edits?.find((e) => e.picture && src.endsWith(e.picture.data));
  check("3: Send carries that exact picture in one message, with the words", posts.filter((p) => p.path === "/lanes/press").length === 1 && !!rowOf && JSON.stringify(press).includes("Make this one wider") && press.target === C18.id, press ? `kind ${press.kind}, ${press.edits?.length ?? 0} rows` : "no press");
  check("3: the message says which part the picture is of", !!rowOf && rowOf.words.includes(one.size), rowOf?.words);
  check("3: the tick is spent after the send, the pick stays", (await page.getAttribute(`${LEFT} [data-clip-strip]`, "data-clip-ticked")) === "0" && (await pickIds()).includes(a) && (await page.inputValue(`${LEFT} [data-void-text-input]`)) === "");

  /* 4 */
  const box0 = await rectOf(`${LEFT} [data-void-text-input]`);
  let n = 3;
  for (let i = 0; i < 40 && n < 10; i++) { const id = await clickPart(true); if (!id) break; n = await heldN(); }
  check("4: many picks are held", n >= 10, `${n} picks`);
  await page.waitForFunction((sel) => !document.querySelector(`${sel} [data-clip-state=drawing]`), LEFT, { timeout: 90_000 }).catch(() => {});
  const shownN = (await pickIds()).length;
  const more = await page.getAttribute(`${LEFT} [data-clip-more]`, "data-clip-more").catch(() => null);
  check("4: eight show, the rest behind +N", shownN === 8 && Number(more) === n - 8, `${shownN} shown, +${more}`);
  await shoot("4-many");
  await page.locator(`${LEFT} [data-clip-more]`).click();
  const all = await page.evaluate((sel) => {
    const strip = document.querySelector(`${sel} [data-clip-strip]`).getBoundingClientRect();
    const lines = document.querySelector(`${sel} [data-void-lines]`).getBoundingClientRect();
    const rows = new Set([...document.querySelectorAll(`${sel} [data-clip-pick]`)].map((e) => Math.round(e.getBoundingClientRect().y)));
    return { n: document.querySelectorAll(`${sel} [data-clip-pick]`).length, rows: rows.size, over: strip.top < lines.bottom - 20 && strip.bottom > lines.top, st: strip.top, lb: lines.bottom };
  }, LEFT);
  const box1 = await rectOf(`${LEFT} [data-void-text-input]`);
  check("4: +N shows every pick, in rows stacked upward", all.n === n && all.rows >= 2, JSON.stringify(all));
  check("4: they lie over the lines above; the message box has not moved", all.over && Math.abs(box1.y - box0.y) < 0.5 && Math.abs(box1.h - box0.h) < 0.5, `box ${box0.y} → ${box1.y}`);
  await shoot("4-all");
  /* Shut, they cover the chats, and the line stays where it was. */
  await page.locator(`${LEFT} [data-terminal-toggle]`).click();
  await page.waitForTimeout(900);
  const shut = await page.evaluate((sel) => {
    const strip = document.querySelector(`${sel} [data-clip-strip]`)?.getBoundingClientRect();
    const panes = [...document.querySelectorAll(`${sel} [data-manager-pane]`)].map((e) => e.getBoundingClientRect());
    return strip ? { covers: panes.some((p) => p.bottom > strip.top + 4 && p.top < strip.bottom - 4), n: panes.length } : null;
  }, LEFT);
  const line4 = await rectOf(`${LEFT} [data-terminal-row]`);
  check("4: with the terminal shut they may cover a chat; the line has not moved", !!shut && (shut.covers || shut.n === 0) && Math.abs(line4.y - line0.y) < 0.5, JSON.stringify(shut));
  await shoot("4-shut-over-chats");

  /* 5 */
  const first = (await pickIds())[0];
  await page.locator(`${LEFT} [data-clip-pick="${first}"] [data-clip-drop]`).click();
  check("5: × lets a pick go", !(await pickIds()).includes(first));

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  failed = String(e?.message ?? e);
} finally {
  await browser.close();
}
if (failed) check(`ran to the end`, false, failed);
const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad} of ${results.length} passed`);
process.exit(bad ? 1 : 0);
