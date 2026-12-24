/**
 * All chats, its Helper door and Customise working together, on this PC's own chats (read only; nothing of them is printed).
 *   PW_DEV=3937 node --import <shared>/pw-args.mjs tests/c129-join.mjs http://localhost:3937 [shots folder] [handovers/lanes.json]
 * It needs this PC's own chats, so it is not part of the full run.
 */
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";
import { chatDirsFor, readAgentChat, readAgentChats } from "../helper/server/agentChats.ts";
const BASE = process.argv[2].replace(/\/$/, ""), SHOTS = process.argv[3], LANES = process.argv[4] ?? join(tmpdir(), "none", "handovers", "lanes.json");
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const dirs = chatDirsFor(LANES), iso = new Date().toISOString();
const C = { id: "local_c", name: "Coordinator 129", code: "C129", lane: "coordinator-129", state: "work", kind: "coordinator", lastSeen: iso, turns: 1, emoji: "🟡" };
const FEED = { checks: [], iterations: [], questions: [], decisions: [], merges: [], coordinators: [{ id: C.id, name: C.name, chats: [C] }] };
let bad = 0; const check = (n, ok, d = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${n}${d === "" ? "" : ` — ${d}`}`); };
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1880, height: 1000 } }), origin = new URL(BASE).origin;
  await ctx.route("http://127.0.0.1:47821/**", (r) => {
    const u = new URL(r.request().url()), json = (b, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": origin, "access-control-allow-headers": "content-type" }, body: JSON.stringify(b) });
    if (u.pathname === "/health") return json({ helper: true, paired: true, commit: "x", doors: ["lanes/agent-chats"] });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    if (u.pathname === "/lanes/agent-chats") return json(readAgentChats(dirs, u.searchParams.get("hours") ?? 48));
    if (u.pathname === "/lanes/agent-chats/read") { const v = readAgentChat(dirs, { id: u.searchParams.get("id") ?? "", limit: u.searchParams.get("limit"), before: u.searchParams.get("before") }); return json(v, v.ok ? 200 : 404); }
    return json({ ok: false });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, body: "{}" }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); if (!localStorage.getItem("polio.agents.leftWidth.fit")) localStorage.setItem("polio.agents.leftWidth.fit", "1100"); } catch { /* no storage */ } });
  const page = await ctx.newPage(), errors = []; page.on("pageerror", (e) => errors.push(e.message)); page.setDefaultTimeout(60_000);
  const at = (s) => page.locator(`[data-agents-left] ${s}`), shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().click();
  await at('[data-cpage-key="agents"]').click(); await at("[data-ac-row]").first().waitFor();
  const real = readAgentChats(dirs, 48).chats;
  check("the page lists this PC's real chats", (await at("[data-ac-row]").count()) === Math.min(60, real.length), `${real.length} chats, ${real.filter((c) => c.startedBy === "neon").length} started hidden`);
  await at('[data-ac-filter="neon"]').click();
  /* Of the hidden ones on the page, the longest shows Older on a real chat. */
  const neon = real.filter((c) => c.startedBy === "neon" && c.app === "claude" && c.readable);
  const long = neon.slice(0, 40).find((c) => { const p = readAgentChat(dirs, { id: c.id, limit: 40 }); return p.ok && p.older; });
  check("a long Neon chat exists to try", !!long);
  await at(`[data-ac-row="${long.id}"]`).click(); await at("[data-cp-item]").first().waitFor(); await page.waitForTimeout(500);
  const n0 = await at("[data-cp-item]").count(); await at("[data-ac-older]").click();
  await page.waitForFunction((n) => document.querySelectorAll("[data-agents-left] [data-cp-item]").length > n, n0);
  check("Older loads more of a real chat", true, `${n0} then ${await at("[data-cp-item]").count()}`);
  await shot("1-reading");
  const look = () => page.evaluate(() => { const q = (w) => document.querySelector(`[data-agents-left] [data-ac-scroll] [data-cp-item="${w}"]`), p = q("agent"), s = p && getComputedStyle(p.querySelector("[data-ac-words] p") ?? p); const seen = (w) => [...document.querySelectorAll(`[data-agents-left] [data-ac-scroll] [data-cp-item="${w}"]`)].filter((e) => e.getClientRects().length).length;
    const probe = p?.querySelector("p,li"); const r = document.createRange(); if (probe?.firstChild) r.selectNodeContents(probe); return { size: s?.fontSize, colour: s?.color, tools: seen("tool"), agent: seen("agent"), zoom: +getComputedStyle(document.querySelector("[data-agents-left] [data-cpage-body]")).zoom }; });
  const a = await look();
  await at("[data-cplook-key]").click(); await at("[data-cplook]").waitFor();
  await at('[data-cplook-slide="font"]').fill("20"); await page.waitForTimeout(200);
  const b = await look(); check("Customise's text size lands on real messages once", Math.abs(parseFloat(b.size) * b.zoom - 20) < 0.6 && Math.abs(parseFloat(a.size) * a.zoom - 14) < 0.6, JSON.stringify([a, b]));
  await at('[data-cplook-way="tools:hide"]').click(); await page.waitForTimeout(200);
  const c = await look(); check("tool lines hide on a real chat, words stay", c.tools === 0 && c.agent === a.agent && a.tools > 0, `${a.tools} then ${c.tools}`);
  await at('[data-cplook-ink="agentInk"]').click(); await page.locator("[data-huefont-hex]").first().fill("#ff8800"); await page.waitForTimeout(200);
  const d = await look(); check("the agent's colour lands on real words", d.colour === "rgb(255, 136, 0)", d.colour);
  await shot("2-customised");
  /* Phone width with What's New waiting: every page key can be pressed. */
  await page.evaluate(() => { localStorage.removeItem("polio.agents.leftWidth.fit"); localStorage.setItem("polio.whatsnew.auto", "on"); localStorage.removeItem("polio.whatsnew.merge"); localStorage.removeItem("polio.whatsnew"); });
  await page.setViewportSize({ width: 420, height: 800 }); await page.reload();
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  if (!(await at("[data-cpage-key]").count())) await page.locator("[data-agents-key]").first().click();
  await at("[data-cpage-key]").first().waitFor(); await page.waitForTimeout(3500);
  const covered = await page.$$eval("[data-agents-left] [data-cpage-key]", (els) => els.filter((e) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(t && (e.contains(t) || t.contains(e))); }).map((e) => e.dataset.cpageKey));
  const big = await page.locator("[data-merge-news-pill]").count(), card = await page.locator("[data-merge-news-card]").count(), small = await page.locator("[data-whatsnew-summary]").count();
  check("What's New is there, folded to its pill", big + small > 0 && card === 0, `big pill ${big}, big card ${card}, small ${small}`);
  check("at 420 px nothing covers a page key", covered.length === 0, `covered: ${covered.join() || "none"}`);
  await shot("3-phone-width");
  if (await page.locator("[data-merge-news-pill]").count()) { await page.locator("[data-merge-news-pill]").click(); await page.waitForTimeout(900); check("a press on the pill still opens it", (await page.locator("[data-merge-news-card]").count()) === 1); }
  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally { await browser.close(); }
console.log(bad ? `${bad} FAILED` : "all passed"); process.exit(bad ? 1 : 0);
