#!/usr/bin/env node
/**
 * ☀️ SUNMERGE (J, 18 Nov 2026: "still waiting on a merge button in the builder in the coordinator panel at the top";
 * his Mark up on the sun: "sun here should turn purple and on click merge when things need to be merged then turn
 * from red to yellow"). Driven from a stand-in lanes feed, on the real page:
 *
 *   1. plain: nothing waits, the head's Merge button is there, greyed, and says "nothing to merge" on hover;
 *   2. ready: a chat in state `merge` turns the button (docked and floating) and the sun purple, naming the chat;
 *   3. a press sends the Helper {kind: "merge", target: <next merge number>, text: <chat code>, sent: true};
 *   4. sending: the button and the sun go red; a second press sends nothing and says "sent already";
 *   5. live: the merges line going sent → live turns them yellow; a press (J has seen it) puts them back to plain;
 *   6. the sun is the same button: with another chat waiting, a press on the purple sun sends that merge.
 *
 *   npx next dev --webpack -p 3177     (or a build of this branch)
 *   node tests/sun-merge.mjs http://127.0.0.1:3177
 *
 * Covers: src/features/agents/panel/merge.ts, src/features/agents/AgentsManager.tsx, src/features/agents/LanesBoard.tsx, src/features/agents/lanes.ts
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3177").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C15 = row(15, "Coordinator 15", "work", { kind: "coordinator", lane: "coordinator-15", code: "C15", emoji: "🎛️", note: "Steering." });
const SUN = row(41, "Sun merge", "work", { lane: "sunmerge", code: "SUNMERGE", emoji: "☀️", runBy: C15.id, area: "Builder" });
const TWO = row(42, "Second", "work", { lane: "second", code: "SECOND", emoji: "🧬", runBy: C15.id, area: "Builder" });
const feed = { decisions: [], merges: [{ n: 126, title: "Float", state: "live", at: ago(60), note: "" }], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C15, SUN, TWO] }] };
const presses = [];

const PURPLE = "rgb(166, 77, 255)", RED = "rgb(255, 59, 59)", YELLOW = "rgb(255, 210, 63)";
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];

/** The Merge button in each panel (docked, floating) and the sun: their look, words and colour. */
const looks = (page) => page.evaluate(() => {
  const b = (sel) => { const e = document.querySelector(sel); return e ? { look: e.getAttribute("data-merge-button"), words: e.textContent.trim(), title: e.getAttribute("title") ?? "", bg: getComputedStyle(e).backgroundColor } : null; };
  const sun = document.querySelector("[data-agents-left] [data-orrery-merge]");
  const sunFill = sun?.querySelector("circle:nth-child(2)")?.getAttribute("fill") ?? null;
  return { docked: b("[data-agents-left] [data-merge-button]"), float: b("[data-float-panel] [data-merge-button]"), sun: sun?.getAttribute("data-orrery-merge") ?? "plain", sunFill, sunWords: document.querySelector("[data-agents-left] [data-orrery-merge-words]")?.textContent ?? "" };
});
const hex = (rgb) => "#" + rgb.match(/\d+/g).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, "0")).join("");
const waitLook = async (page, look, ms = 20_000) => {
  const end = Date.now() + ms;
  let l = await looks(page);
  while (Date.now() < end && !(l.docked?.look === look && (l.float === null || l.float.look === look))) { await page.waitForTimeout(250); l = await looks(page); }
  /* The button fades between colours in 0.2 s: read it once the fade is over. */
  await page.waitForTimeout(450);
  return looks(page);
};

try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") { if (u.pathname === "/lanes/press") { try { presses.push(JSON.parse(r.request().postData() ?? "{}")); } catch { presses.push({}); } } return json({ ok: true, at: Date.now() }); }
    if (u.pathname === "/lanes") return json({ feed, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed, beats: [], now: Date.now() }) }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(60_000);
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
  await page.locator("[data-agents-key]").click();
  await page.waitForSelector(`[data-agents-left] [data-manager-pane="${SUN.id}"]`, { timeout: 20_000 }).catch(() => {});
  const toggle = page.locator("[data-agents-left] [data-float-toggle]");
  if (await toggle.count()) await toggle.click();
  await page.waitForSelector("[data-float-panel] [data-manager-head]", { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(500);

  /* 1 */
  let l = await waitLook(page, "plain", 8000);
  check("1: the Merge button is in the head of the coordinator panel", !!l.docked && (await page.locator("[data-agents-left] [data-manager-head] [data-merge-button]").count()) === 1, JSON.stringify(l.docked));
  check("1: the floating copy has it too", !!l.float, JSON.stringify(l.float));
  check("1: nothing waits: plain, greyed, \"nothing to merge\" on hover; the sun is as it was", l.docked?.look === "plain" && /nothing to merge/i.test(l.docked?.title ?? "") && l.sun === "plain" && (await page.locator('[data-agents-left] [data-lanes-hit="nucleus"]').count()) >= 1, JSON.stringify(l));

  /* 2 */
  SUN.state = "merge";
  l = await waitLook(page, "ready");
  check("2: a chat waiting to merge turns the button purple, naming it", l.docked?.look === "ready" && l.docked.bg === PURPLE && /Merge SUNMERGE/.test(l.docked.words), JSON.stringify(l.docked));
  check("2: the floating copy turns purple too", l.float?.look === "ready" && l.float.bg === PURPLE, JSON.stringify(l.float));
  check("2: the sun turns purple and says what waits", l.sun === "ready" && l.sunFill === hex(PURPLE) && /Merge SUNMERGE/.test(l.sunWords), `${l.sun} ${l.sunFill} ${l.sunWords}`);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/purple.png` });

  /* 3 */
  await page.locator("[data-agents-left] [data-merge-button]").click();
  await page.waitForTimeout(800);
  const p1 = presses.find((p) => p.kind === "merge");
  check("3: the press reaches /lanes/press as kind merge, the next merge number and the chat's code", !!p1 && p1.target === "127" && p1.text === "SUNMERGE" && p1.sent === true, JSON.stringify(presses));

  /* 4 */
  l = await waitLook(page, "sending", 5000);
  check("4: sent: the button, the floating copy and the sun go red, naming the chat", l.docked?.look === "sending" && /Merging SUNMERGE/.test(l.docked.words) && l.docked.bg === RED && l.float?.look === "sending" && l.sun === "sending" && l.sunFill === hex(RED), JSON.stringify(l));
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/red.png` });
  await page.locator("[data-agents-left] [data-merge-button]").click();
  await page.waitForTimeout(600);
  const said = await page.evaluate(() => [...document.querySelectorAll("[data-manager-said]")].map((e) => e.textContent).join(" | "));
  check("4: a second press sends nothing and says it was sent already", presses.filter((p) => p.kind === "merge").length === 1 && /sent already/i.test(said), `${presses.length} presses; ${said}`);
  feed.merges = [{ n: 127, title: "SUNMERGE", lane: "sunmerge", state: "sent", at: ago(0), note: "" }, ...feed.merges];
  await page.waitForTimeout(6000);
  l = await looks(page);
  check("4: while merges says sent, it stays red", l.docked?.look === "sending" && l.sun === "sending", JSON.stringify(l.docked));

  /* 5 */
  feed.merges[0].state = "live";
  SUN.state = "done";
  l = await waitLook(page, "live");
  check("5: live: the button, the floating copy and the sun turn yellow", l.docked?.look === "live" && l.docked.bg === YELLOW && l.float?.look === "live" && l.sun === "live" && l.sunFill === hex(YELLOW), JSON.stringify(l));
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/yellow.png` });
  await page.locator("[data-agents-left] [data-merge-button]").click();
  l = await waitLook(page, "plain", 4000);
  check("5: one press (seen) puts it back to plain", l.docked?.look === "plain" && l.float?.look === "plain" && l.sun === "plain", JSON.stringify(l));

  /* 6 */
  TWO.state = "merge";
  l = await waitLook(page, "ready");
  const hit = page.locator('[data-agents-left] [data-lanes-hit="merge"]');
  if (l.sun === "ready" && (await hit.count())) {
    const box = await hit.first().boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(800);
  }
  const p2 = presses.filter((p) => p.kind === "merge")[1];
  check("6: a press on the purple sun sends the merge for the chat waiting", !!p2 && p2.target === "128" && p2.text === "SECOND" && p2.sent === true, JSON.stringify(presses));
  l = await waitLook(page, "sending", 4000);
  check("6: and it goes red", l.docked?.look === "sending" && l.sun === "sending", JSON.stringify(l.docked));

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("ran to the end", false, String(e?.stack ?? e).slice(0, 400));
} finally {
  await browser.close();
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
