/**
 * 🚨 STUCK (J, 28 Nov: "if theres something stopping i need it indicated in the builder as an issue or a red symbol where
 * the 5/5 chats is, help me identify the issue").
 *
 * Part 1, no browser: readFeed keeps a row's `stuck` {rule, why, fix, since, until} (written by the Pleo hooks'
 * lib.markStuck) and drops it from a finished chat.
 * Part 2, the Builder (skipped without a URL): a Helper over a Pleo folder in temp whose lanes.json has one chat stuck
 * (CONSOLE3, kept out of a folder) and two working. The chats counter has a red mark; hovering it shows a card with
 * 🕹 CONSOLE3, "kept out of a folder" and the fix; CONSOLE3's own card has the same mark and the others none. Clearing
 * the row's stuck takes the mark away on the next read.
 * Then (J, 28 Nov: "if 5 is the limit make it so no need to be able to drag past"): the slider's top is 5, pushing it
 * right from 5 stays at 5, and a limits.json saying 9 shows 5.
 * Red on base: no mark, no card; the slider goes to 12 and shows 9.
 *
 *   node tests/stuck-mark.mjs                                   # part 1 only
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/stuck-mark.mjs http://localhost:3128
 * Covers: src/features/agents/lanes.ts (readStuck), src/features/agents/limits/ChatRoom.tsx (StuckMark), AgentsManager.tsx
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const SINCE = new Date(Date.now() - 12 * 60_000).toISOString();
const STUCK = { rule: "own-folder", why: "write into work-swap/ which belongs to the \"sweep3\" chat. Never touch another lane's folder.", fix: "work only in your own work-* folder (the one your brief names)", since: SINCE, until: new Date(Date.now() + 40 * 60_000).toISOString(), by: "hook" };

function lanesWith(stuck) {
  const at = new Date().toISOString();
  const chat = (id, code, emoji, state, extra = {}) => ({ id, name: code, code, emoji, lane: code.toLowerCase(), kind: "lane", runBy: "local_c35", state, sentAt: at, lastSeen: at, note: "", ...extra });
  return { updated: at, decisions: 0, coordinators: [{ id: "all", name: "Coordinators", chats: [
    { id: "local_c35", name: "Coordinator 35", code: "C35", kind: "coordinator", state: "working", colour: "blue", sentAt: at, lastSeen: at, note: "" },
    chat("local_c3", "CONSOLE3", "🕹", "working", stuck ? { stuck } : {}),
    chat("local_ic", "ICONS", "🎨", "working"),
    chat("local_ov", "OVERLAP", "🧲", "working"),
    chat("local_old", "SWEEP3", "🧹", "done", { stuck: STUCK }),
  ] }] };
}

async function partOne() {
  console.log("Part 1: the feed reads stuck");
  const L = await import("../src/features/agents/lanes.ts");
  const feed = L.readFeed(lanesWith(STUCK));
  const chats = feed?.coordinators[0]?.chats ?? [];
  const c3 = chats.find((x) => x.id === "local_c3"), old = chats.find((x) => x.id === "local_old");
  check("a working chat keeps its stuck {rule, why, fix, since, until}", c3?.stuck?.rule === "own-folder" && c3.stuck.fix.includes("own work-*") && c3.stuck.since === SINCE && !!c3.stuck.until, JSON.stringify(c3?.stuck));
  check("a finished chat is never stuck", !!old && !old.stuck);
  check("a broken stuck is left out", L.readStuck({ why: "x" }) === null && L.readStuck("x") === null);
}

async function partTwo(BASE) {
  console.log("Part 2: the red mark in the Builder");
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const HELPER = "http://127.0.0.1:47821";
  const origin = new URL(BASE).origin;
  const dir = mkdtempSync(join(tmpdir(), "pleo-stuck-"));
  mkdirSync(join(dir, "handovers"), { recursive: true }); mkdirSync(join(dir, "agents"), { recursive: true });
  writeFileSync(join(dir, "agents", "limits.json"), JSON.stringify({ heavySlots: 1, testLevel: "ball", chatSlots: 9 }));
  const lanesFile = join(dir, "handovers", "lanes.json");
  writeFileSync(lanesFile, JSON.stringify(lanesWith(STUCK), null, 1));
  const Sv = await import("../helper/server/server.ts");
  const Pa = await import("../helper/server/pairing.ts");
  const helper = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: origin, lanes: { file: lanesFile, beats: join(dir, "beats") } });
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await ctx.route(`${HELPER}/**`, async (r) => {
      const u = new URL(r.request().url());
      const to = `http://127.0.0.1:${helper.port}${u.pathname}${u.search}`;
      try { await r.fulfill({ response: await r.fetch({ url: to, headers: { ...r.request().headers(), host: `127.0.0.1:${helper.port}`, origin } }) }); }
      catch { await r.abort("connectionrefused"); }
    });
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: null }) }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
    await ctx.addInitScript(() => {
      const real = navigator.permissions.query.bind(navigator.permissions);
      navigator.permissions.query = (d) => (d?.name === "loopback-network" ? Promise.resolve({ state: "granted", addEventListener() {}, removeEventListener() {} }) : real(d));
    });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
    if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").click();
    const room = page.locator('[data-agents-docked] [data-manager-column="local_c35"] [data-chat-room]').first();
    await room.waitFor({ timeout: 30_000 });
    const mark = room.locator("[data-stuck-mark]");
    await mark.waitFor({ timeout: 30_000 }).catch(() => {});
    check("the chats counter has a red mark", (await mark.count()) === 1);
    check("it counts one stuck chat", (await mark.getAttribute("data-stuck-mark").catch(() => null)) === "1");
    const colour = await mark.evaluate((el) => getComputedStyle(el).color).catch(() => "");
    check("the mark is red", /rgb\(255, 59, 78\)/.test(colour), colour);
    await mark.hover().catch(() => {});
    const card = page.locator("[data-stuck-card]");
    await card.waitFor({ timeout: 5_000 }).catch(() => {});
    const text = (await card.textContent().catch(() => "")) ?? "";
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, clip: await room.boundingBox().then((b) => ({ x: Math.max(0, b.x - 20), y: Math.max(0, b.y - 10), width: 520, height: 260 })) });
    check("hovering shows a card naming 🕹 CONSOLE3", text.includes("🕹") && text.includes("CONSOLE3"), text.slice(0, 200));
    check("with what stopped it in plain words", text.includes("kept out of a folder"));
    check("and the fix", /Fix:\s*work only in your own/.test(text));
    check("a finished chat is not on it", !text.includes("SWEEP3"));
    await page.mouse.move(5, 5);
    const pane = page.locator('[data-manager-pane="local_c3"]').first();
    check("CONSOLE3's own card has the same mark", (await pane.locator("[data-stuck-mark]").count()) === 1);
    check("the other cards have none", (await page.locator('[data-manager-pane="local_ic"] [data-stuck-mark], [data-manager-pane="local_ov"] [data-stuck-mark]').count()) === 0);
    writeFileSync(lanesFile, JSON.stringify(lanesWith(null), null, 1));
    await page.waitForFunction(() => !document.querySelector("[data-chat-room] [data-stuck-mark]"), null, { timeout: 45_000 }).catch(() => {});
    check("clearing the row's stuck takes the mark away", (await room.locator("[data-stuck-mark]").count()) === 0);
    /* The cap: the file says 9 (written before), the panel shows 5 and the slider cannot go past it. */
    const slider = room.locator("[data-chat-room-slider]");
    await page.waitForFunction(() => document.querySelector('[data-agents-docked] [data-manager-column="local_c35"] [data-chat-room]')?.getAttribute("data-chat-room-can") === "yes", null, { timeout: 20_000 }).catch(() => {});
    check("the slider's top is 5", (await slider.getAttribute("max")) === "5");
    check("a limits.json saying 9 shows 5", (await room.getAttribute("data-chat-slots")) === "5", await room.getAttribute("data-chat-slots"));
    await slider.focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(800);
    check("pushing it right from 5 stays at 5", (await room.getAttribute("data-chat-slots")) === "5" && ((await room.locator("[data-chat-room-count]").textContent()) ?? "").trim().endsWith("/ 5"), ((await room.locator("[data-chat-room-count]").textContent()) ?? "").trim());
    check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  } finally {
    await browser.close();
    await helper.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

await partOne();
const url = process.argv[2];
if (url) await partTwo(url.replace(/\/$/, ""));
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
