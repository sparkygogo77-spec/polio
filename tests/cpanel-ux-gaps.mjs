/**
 * The C-Panel's header badges, its Hub page, the zoom of each pane and the font wheel on a reply.
 *   node tests/cpanel-ux-gaps.mjs                                  the rules alone, no server
 *   node tests/cpanel-ux-gaps.mjs http://localhost:3000 [shots]    and the panel itself, on that Builder
 * Covers: src/features/agents/fresh.ts, src/features/agents/cpages/pages.ts, src/features/agents/coordpanel/RedundantPruner.tsx
 */
import assert from "node:assert/strict";
import { BADGE_MS, freshColumns } from "../src/features/agents/fresh.ts";
import { readFeed } from "../src/features/agents/lanes.ts";
import { columnsOf } from "../src/features/agents/manager.ts";
import { PAGE, PAGE_IDS } from "../src/features/agents/cpages/pages.ts";

const now = 1.8e12, ago = (ms) => new Date(now - ms).toISOString();
const col = (id, coord, x = {}) => ({ id, current: false, coord, panes: [], foot: [], ...x });
const ids = (list, keep) => freshColumns(list, now, keep).map((c) => c.id).join();
const live = col("live", { lastSeen: ago(1000) }), dark = col("dark", { lastSeen: ago(BADGE_MS + 1) });
assert.equal(ids([live, dark]), "live", "one unheard from for a day has no badge");
assert.equal(ids([live, dark], "dark"), "live,dark", "the seat a window shows stays");
assert.equal(ids([live, { ...dark, panes: [{ statusAt: ago(5000) }] }]), "live,dark", "a chat of its own still at work keeps it");
assert.equal(ids([live, col("new", {}), col("gone", { retired: true })]), "live,new", "no time known: only a retired one goes");
assert.equal(ids([dark, { ...dark, id: "current", current: true }]), "current", "all dark: the current one stays");
assert.equal(freshColumns([], now).length, 0);
const same = [live];
assert.equal(freshColumns(same, now), same, "nothing dropped, the same list");
assert.ok(PAGE_IDS.includes("hub") && PAGE.hub.name === "Hub");
/* Neon alone in the feed, with no chat row of its own: its column still has somebody for the line to write to. */
{
  const lane = { id: "l1", name: "A", code: "A", lane: "a", kind: "lane", state: "work", lastSeen: ago(BADGE_MS * 2) };
  const [neon] = columnsOf(readFeed({ coordinators: [{ id: "antigravity-neon-1", name: "Neon (C220)", code: "C220", seat: "green", colour: "purple", lastSeen: ago(1000), chats: [lane] }] }));
  assert.deepEqual([neon.coord?.id, neon.coord?.code, neon.panes.map((x) => x.id).join()], ["antigravity-neon-1", "C220", "l1"]);
  assert.equal(ids([live, neon]), "live,antigravity-neon-1", "heard from itself a second ago, whatever its chats say");
}
console.log("rules ok");

const url = process.argv[2], shots = process.argv[3];
if (url) {
  const { chromium } = await import("playwright-core");
  const browser = await chromium.launch();
  try {
    const { openBoard } = await import("./lib/board.mjs"), origin = new URL(url).origin, t = Date.now(), iso = (m) => new Date(t - m * 60_000).toISOString();
    const row = (id, code, x = {}) => ({ id, name: code, code, lane: code.toLowerCase(), state: "work", kind: "lane", lastSeen: iso(2), turns: 1, ...x });
    const seat = (id, code, x) => { const c = row(id, code, { kind: "coordinator", ...x }); return { id, name: code, chats: [c, row(`${id}-lane`, `${code}A`, { runBy: id, lastSeen: c.lastSeen })] }; };
    const FEED = { checks: [], iterations: [], questions: [], decisions: [], merges: [], coordinators: [seat("local_old", "C100", { lastSeen: iso(60 * 30) }), seat("local_a", "C129", {}), seat("local_b", "C130", {})] };
    const chat = (n, x = {}) => ({ id: `claude:s${n}`, app: "claude", sessionId: `s${n}`, title: `Chat ${n}`, titleFrom: "words", desktopId: null, startedBy: "neon", code: "WAVE5", role: null, model: "claude-opus-5-6", effort: "low", state: "done", at: t - n * 60_000, startedAt: t - 9e6, readable: true, ...x });
    const CHATS = [chat(1, { title: "Wave five" }), chat(2), chat(3), chat(4, { title: "Another job", code: "OTHER" })];
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    /* A stand-in Helper: nothing here reads or writes the real one. */
    await context.route("http://127.0.0.1:47821/**", (r) => {
      const at = new URL(r.request().url()).pathname, headers = { "access-control-allow-origin": origin, "access-control-allow-headers": "content-type" };
      if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers });
      const body = at === "/health" ? { helper: true, paired: true, commit: "x", doors: ["lanes/agent-chats"] } : at === "/lanes" ? { feed: FEED, beats: [], now: Date.now() }
        : at === "/lanes/agent-chats" ? { ok: true, now: Date.now(), chats: CHATS } : at === "/lanes/agent-chats/read" ? { ok: true, id: "claude:s1", title: "", at: t, older: null, items: [{ key: "a", at: t - 9000, who: "prompt", text: "Fix the tab" }, { key: "b", at: t - 5000, who: "agent", text: "The tab is **fixed** now." }] } : { ok: false };
      return r.fulfill({ contentType: "application/json", headers, body: JSON.stringify(body) });
    });
    await context.route("**/api/lanes", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
    await context.addInitScript(() => { if (!localStorage.getItem("polio.helper.seen")) { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.agents.leftWidth.fit", "480"); } });
    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(60_000);
    page.on("pageerror", (e) => errors.push(e.message));
    const shot = (n) => shots && page.screenshot({ path: `${shots}/${n}.png` });
    await openBoard(page, url, "solface");
    await page.locator('[data-agents-tab-coord="local_b"]').waitFor();
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("[data-agents-key],[data-agents-tab-coord]")].map((e) => e.dataset.coord ?? e.dataset.agentsTabCoord)), ["local_a", "local_b"], "the coordinator dark for 30 hours has no badge");
    await page.locator("[data-agents-key]").click();
    await page.locator('[data-cpage-key="hub"]').click({ timeout: 30_000 });
    await page.locator("[data-cp-top]").waitFor();
    assert.equal(await page.getByText("Start Cards", { exact: true }).count(), 0, "the Hub page has no start cards to fold");
    await shot("hub");

    await page.locator("[data-cplook-key]").click();
    const box = (sel) => page.locator(sel).first().evaluate((el) => { const r = el.getBoundingClientRect(); return { y: r.y, w: Math.round(r.width), h: Math.round(r.height) }; });
    const read = async () => ({ bar: (await box("[data-app-topbar]")).h, head: (await box("[data-cp-top]")).h, left: await box("[data-agents-left]") });
    const was = await read();
    await page.locator('[data-cplook-zoom="bar"]').fill("130");
    const big = await read();
    assert.equal(was.bar, 44);
    assert.equal(big.bar, 57, "the top bar grows");
    assert.equal(big.head, was.head, "and the C-Panel does not");
    assert.ok(big.left.y >= 57, "the panel stands under the bigger bar");
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), "the page does not scroll");
    await shot("zoom-bar");
    await page.locator('[data-cplook-zoom="cpanel"]').fill("80");
    const small = await read();
    assert.ok(small.head < was.head && small.bar === 57 && small.left.w === was.left.w, "the C-Panel's zoom is its own");
    await page.locator('[data-cplook-zoom="workspace"]').fill("120");
    assert.deepEqual(await read(), small, "the workspace's moves neither");
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("polio.layout.zoom.v1"))), { top: 80, body: 80, bar: 130, hud: 120 });
    await shot("zoom-all");
    for (const p of ["bar", "cpanel", "workspace"]) await page.locator(`[data-cplook-zoom-reset="${p}"]`).click();
    assert.deepEqual(await read(), was, "Reset puts each back");
    await page.locator("[data-cplook-shut]").click();

    await page.locator('[data-cpage-key="agents"]').click();
    await page.locator("[data-ac-row]").first().waitFor({ timeout: 30_000 });
    assert.deepEqual([await page.locator("[data-ac-row]").count(), await page.locator("[data-ac-earlier]").innerText()], [2, "▸ 2 earlier runs"], "three tries of one job are one row");
    await page.locator("[data-ac-earlier]").click();
    assert.equal(await page.locator("[data-ac-row]").count(), 4);
    await shot("all-chats");
    await page.locator("[data-ac-row]").first().click();
    const reply = page.locator('[data-ac-words][data-part-look="responses"]').last();
    await reply.waitFor({ timeout: 30_000 });
    const face = await reply.evaluate((e) => getComputedStyle(e).fontFamily);
    await reply.click({ button: "right" });
    await page.getByRole("button", { name: "Letters" }).click();
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: /^Font/ }).click();
    await page.locator("[data-panelfont-now]").waitFor();
    await shot("font-menu");
    await page.locator('[data-panelfont-step="1"]').click();
    await page.waitForTimeout(300);
    assert.notEqual(await reply.evaluate((e) => getComputedStyle(e).fontFamily), face, "and the font it picks shows on the reply");
    await page.keyboard.press("Escape");
    await page.locator('[data-cpage-key="chats"]').click();
    await page.waitForTimeout(800);
    await shot("terminal");
    assert.ok(await page.locator("[data-voice-prompt] button").first().isVisible(), "the mic is on the terminal line");
    assert.deepEqual(errors, []);
    console.log("panel ok");
  } catch (e) { for (const p of browser.contexts().flatMap((c) => c.pages())) if (shots) await p.screenshot({ path: `${shots}/failed.png` }); throw e; }
  finally { await browser.close(); }
}
