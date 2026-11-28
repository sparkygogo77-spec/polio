/**
 * 🪶 SLIM (J, 22 Nov: "i only want the coordinator and if theres enough space the planet orbit which should be
 * collapsible but the slider chat should be very small … the helper box is also too big but its anomalous because it
 * says not connected but below its looking like it is").
 *
 * The left Agents panel, 470 px wide in a window 1167 px tall, with a stand-in Helper over a Pleo folder in temp:
 *   1. Helper connected: no Helper box; the chat limit is one row under 40 px (a counter "3 / 5" and a short slider)
 *      and still saves; the orbit folds with one press, and then the coordinator's card starts within 110 px of the
 *      panel's top; after a reload it is still folded, and the live Helper is found again with no press and no
 *      "Helper off" line at any moment.
 *   2. Helper off, with rows this browser kept 3 minutes ago: one row ("Helper off · rows from 3 min ago", one main
 *      button, the rest behind one "more" press); the age is said once; the rows are dimmed; the card starts within
 *      150 px.
 *   3. A window 800 px tall with no choice kept: the orbit starts folded.
 * Red on base: no fold, no one-row limit, the box is about 190 px tall.
 *
 *   node --import file:///C:/Users/that_/Downloads/Pleo-laptop/Pleo/shared/pw-args.mjs tests/agents-slim.mjs http://localhost:3136
 * Covers: src/features/agents/AgentsLeft.tsx, src/features/agents/limits/ChatRoom.tsx, src/features/agents/panel/connect.ts
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) { console.log("usage: node tests/agents-slim.mjs <Builder URL>"); process.exit(2); }
const HELPER = "http://127.0.0.1:47821";
const origin = new URL(BASE).origin;
const WIDTH = 470;

function makePleo() {
  const dir = mkdtempSync(join(tmpdir(), "pleo-slim-"));
  mkdirSync(join(dir, "handovers"), { recursive: true });
  mkdirSync(join(dir, "agents"), { recursive: true });
  writeFileSync(join(dir, "agents", "limits.json"), JSON.stringify({ heavySlots: 1, testLevel: "ball", updated: "2026-11-22", by: "coordinator", chatSlots: 5 }, null, 1));
  const at = new Date().toISOString();
  const chat = (id, state) => ({ id, name: id, code: id.toUpperCase(), emoji: "🧪", state, sentAt: at, lastSeen: at, note: "" });
  const lanes = { updated: at, decisions: 0, coordinators: [{ id: "c22", name: "Coordinator 22", chats: [chat("one", "working"), chat("two", "working"), chat("three", "working"), chat("four", "done")] }] };
  writeFileSync(join(dir, "handovers", "lanes.json"), JSON.stringify(lanes, null, 1));
  return { dir, lanes, lanesFile: join(dir, "handovers", "lanes.json"), limitsFile: join(dir, "agents", "limits.json") };
}
async function startHelper(lanesFile) {
  const Sv = await import("../helper/server/server.ts");
  const Pa = await import("../helper/server/pairing.ts");
  return Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: origin, lanes: { file: lanesFile, beats: join(lanesFile, "..", "beats") } });
}

const { chromium } = await import("playwright-core");
const { openBoard } = await import("./lib/board.mjs");
const pleo = makePleo();
let helper = await startHelper(pleo.lanesFile);
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const errors = [];

/** A browser of J's size with the panel 470 wide; the Builder's calls to the Helper go to the stand-in, or nowhere. */
async function open({ height = 1167, up = true, store = {} } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1523, height }, reducedMotion: "reduce" });
  /* Chrome's own question is not what this test is about (tests/reach-panel.mjs): the Builder may reach this PC. */
  await ctx.grantPermissions(["local-network-access"], { origin }).catch(() => {});
  await ctx.route(`${HELPER}/**`, async (r) => {
    if (!up || !helper) return r.abort("connectionrefused");
    const u = new URL(r.request().url());
    try { await r.fulfill({ response: await r.fetch({ url: `http://127.0.0.1:${helper.port}${u.pathname}${u.search}`, headers: { ...r.request().headers(), host: `127.0.0.1:${helper.port}`, origin } }) }); }
    catch { await r.abort("connectionrefused"); }
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: null }) }));
  await ctx.addInitScript(([w, kept]) => {
    try {
      if (!sessionStorage.getItem("slim.seeded")) {
        sessionStorage.setItem("slim.seeded", "1");
        localStorage.setItem("polio.helper.seen", "1");
        localStorage.setItem("polio.agents.leftWidth.fit", String(w));
        for (const [k, v] of Object.entries(kept)) localStorage.setItem(k, v);
      }
    } catch {}
    /* Every moment the "Helper off" line is in the page is counted: a reload must never show it with the Helper on. */
    window.__offSeen = 0;
    new MutationObserver(() => { if (document.querySelector("[data-agents-setup]")) window.__offSeen++; }).observe(document, { childList: true, subtree: true });
  }, [WIDTH, store]);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(60_000);
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").waitFor({ timeout: 60_000 });
  if (!(await page.locator("[data-agents-left]").count())) await page.locator("[data-agents-key]").click();
  await page.locator("[data-agents-left] [data-manager-column]").first().waitFor({ timeout: 60_000 }).catch(() => {});
  return { ctx, page };
}
/** Where things stand in the panel, in px from the panel's top. */
const measure = (page) => page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const panel = q("[data-agents-left]"); if (!panel) return null;
  const top = panel.getBoundingClientRect().top;
  const box = (s) => { const e = q(s); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top - top), h: Math.round(r.height), w: Math.round(r.width) }; };
  const shown = (s) => { const e = q(s); return !!e && e.getClientRects().length > 0; };
  const body = q("[data-agents-left] [data-manager-column-body]");
  return {
    width: Math.round(panel.getBoundingClientRect().width), height: Math.round(panel.getBoundingClientRect().height),
    orbit: panel.getAttribute("data-agents-orbit"), stale: panel.getAttribute("data-agents-stale"),
    card: box("[data-agents-left] [data-manager-column]"), room: box("[data-chat-room]"), row: box("[data-agents-slim-row]"), slider: box("[data-chat-room-slider]"),
    setup: box("[data-agents-setup]"), setupText: q("[data-agents-setup]")?.innerText ?? "", panelText: panel.innerText,
    orbsShown: shown("[data-manager-orbs]"), count: q("[data-chat-room-count]")?.textContent?.trim() ?? "", orbitWords: q("[data-agents-orbit-press]")?.textContent?.trim() ?? "",
    wordsShown: shown("[data-chat-room-more]"), startShown: shown("[data-agents-start]"), installShown: shown("[data-install-helper]"), retryShown: shown("[data-agents-retry]"),
    dim: body ? Number(getComputedStyle(body).opacity) : null, orbsDim: q("[data-manager-orbs]") ? Number(getComputedStyle(q("[data-manager-orbs]")).opacity) : null,
    offSeen: window.__offSeen ?? 0,
  };
});

try {
  /* ---- 1: the Helper connected. */
  {
    const { ctx, page } = await open();
    await page.waitForFunction(() => document.querySelector("[data-chat-room]")?.getAttribute("data-chat-room-can") === "yes" && document.querySelector("[data-chat-room]")?.getAttribute("data-chat-working") === "3", null, { timeout: 30_000 }).catch(() => {});
    let m = await measure(page);
    check(`1 the panel is ${WIDTH} wide in a window 1167 tall`, m?.width === WIDTH, `${m?.width} × ${m?.height}`);
    check("1 connected: no Helper box at all", !m?.setup);
    check("1 the chat limit is one row under 40 px", !!m?.room && m.room.h < 40 && !!m.row && m.row.h < 40, JSON.stringify({ room: m?.room, row: m?.row }));
    check("1 it is a counter and a short slider: \"3 / 5\", about 90 px", m?.count === "3 / 5" && !!m.slider && m.slider.w <= 100, `${m?.count} · slider ${m?.slider?.w}`);
    /* 🧹 ROOM STRIP (J, 24 Nov: "Remove that strip"): the words under the counter are gone; the counter's own label says them. */
    check("1 no strip of words under the counter", m?.wordsShown === false);
    await page.locator("[data-chat-room-count]").hover();
    check("1 a hover on the counter opens no strip (J, 24 Nov); its label still says \"2 more chats can start\"", (await page.locator("[data-chat-room-more], [data-chat-room-cost]").count()) === 0 && ((await page.locator("[data-chat-room-count]").getAttribute("aria-label")) ?? "").includes("2 more chats can start"));
    await page.mouse.move(900, 700);
    check("1 at 1167 tall the orbit starts open (room for both)", m?.orbit === "open" && m.orbsShown, `${m?.orbit}, panel ${m?.height} tall`);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-connected-open.png`, clip: { x: 0, y: 0, width: 700, height: 1167 } });
    await page.locator("[data-agents-orbit-press]").click();
    m = await measure(page);
    check("1 one press folds the orbit to its name and a count", m?.orbit === "shut" && !m.orbsShown && /^Orbit · 3 chats$/.test(m.orbitWords), `${m?.orbit} "${m?.orbitWords}"`);
    check("1 folded, the coordinator's card starts within 110 px of the panel's top", !!m?.card && m.card.top <= 110, `${m?.card?.top} px`);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-connected.png`, clip: { x: 0, y: 0, width: 700, height: 1167 } });

    await page.locator("[data-chat-room-slider]").focus();
    /* 🚨 STUCK (J, 28 Nov): the slider stops at 5, so it saves going down. */
    for (let i = 0; i < 2; i++) await page.keyboard.press("ArrowLeft");
    let f = null;
    for (let i = 0; i < 24 && f?.chatSlots !== 3; i++) { await page.waitForTimeout(250); f = JSON.parse(readFileSync(pleo.limitsFile, "utf8")); }
    check("1 the short slider still saves: the file holds chatSlots 3, other keys kept", f?.chatSlots === 3 && f.heavySlots === 1 && f.testLevel === "ball", JSON.stringify(f));
    check("1 and the counter follows: \"3 / 3\"", (await page.locator("[data-chat-room-count]").textContent())?.trim() === "3 / 3");

    await page.reload({ waitUntil: "load" });
    await page.locator("[data-agents-key]").waitFor({ timeout: 60_000 });
    if (!(await page.locator("[data-agents-left]").count())) await page.locator("[data-agents-key]").click();
    await page.locator("[data-agents-left] [data-manager-column]").first().waitFor({ timeout: 60_000 }).catch(() => {});
    const live = await page.waitForFunction(() => ["paired", "answering"].includes(document.querySelector("[data-agents-key]")?.getAttribute("data-agents-helper-mark") ?? ""), null, { timeout: 30_000 }).then(() => true).catch(() => false);
    await page.waitForTimeout(4000);
    m = await measure(page);
    check("1 after a reload the orbit is still folded", m?.orbit === "shut" && !m.orbsShown);
    check("1 after a reload the live Helper is found again with no press", live && !m?.setup && m?.stale === "0");
    check("1 and \"Helper off\" never showed on the way", m?.offSeen === 0, `seen ${m?.offSeen} times`);
    await ctx.close();
  }
  /* ---- 2: the Helper off, the rows this browser kept 3 minutes ago. */
  {
    const readAt = Date.now() - 3 * 60_000 - 5000;
    const kept = { raw: { feed: pleo.lanes, beats: [], now: readAt }, base: `${HELPER}/lanes/file`, readAt };
    const { ctx, page } = await open({ up: false, store: { "polio.lanes.last": JSON.stringify(kept), "polio.helper.heard": String(readAt), "polio.agents.orbit": "shut" } });
    await page.locator("[data-agents-setup]").waitFor({ timeout: 30_000 }).catch(() => {});
    await page.waitForFunction(() => document.querySelector("[data-agents-left]")?.getAttribute("data-agents-stale") === "1", null, { timeout: 15_000 }).catch(() => {});
    let m = await measure(page);
    check("2 Helper off: one row, under 40 px", !!m?.setup && m.setup.h < 40, `${m?.setup?.h} px`);
    check("2 it says \"Helper off · rows from 3 min ago\"", /Helper off\s*·\s*rows from 3 min ago/.test(m?.setupText ?? ""), m?.setupText.replace(/\s+/g, " "));
    const ages = (m?.panelText.match(/\b(as of|rows from|last heard from)\b/g) ?? []).length;
    check("2 the age is said once in the panel", ages === 1 && !/not now/.test(m?.panelText ?? ""), `${ages} times`);
    check("2 one main button, Start the helper; Install and Again wait behind \"more\"", m?.startShown === true && m.installShown === false && m.retryShown === false);
    check("2 the rows are dimmed", m?.stale === "1" && m.dim !== null && m.dim < 0.7, `opacity ${m?.dim}`);
    check("2 the coordinator's card starts within 150 px of the panel's top", !!m?.card && m.card.top <= 150, `${m?.card?.top} px`);
    check("2 the chat limit keeps its row, read-only, the reason under the counter", !(await page.locator("[data-chat-room-slider]").isEnabled()) && ((await page.locator("[data-chat-room-count]").getAttribute("aria-label")) ?? "").includes("Start the Polio Helper to change this") && !!m?.room && m.room.h < 40);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-off.png`, clip: { x: 0, y: 0, width: 700, height: 1167 } });
    await page.locator("[data-agents-setup-more-press]").click();
    m = await measure(page);
    check("2 one \"more\" press shows Install, Again and Set up", m?.installShown === true && m.retryShown === true && (await page.locator("[data-agents-setup-steps]").isVisible()));
    /* With the orbit open the dimming covers it too. */
    await page.locator("[data-agents-orbit-press]").click();
    m = await measure(page);
    check("2 the orbit, opened, is dimmed with them", m?.orbsShown === true && m.orbsDim !== null && m.orbsDim < 0.7, `opacity ${m?.orbsDim}`);
    await ctx.close();
  }
  /* ---- 3: a short window, no choice kept. */
  {
    const { ctx, page } = await open({ height: 800 });
    await page.waitForTimeout(500);
    const m = await measure(page);
    check("3 at 800 tall the orbit starts folded", m?.orbit === "shut" && !m.orbsShown, `${m?.orbit}, panel ${m?.height} tall`);
    await ctx.close();
  }
  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
  if (helper) await helper.close();
  rmSync(pleo.dir, { recursive: true, force: true });
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
