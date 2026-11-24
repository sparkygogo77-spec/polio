/**
 * 🔐 PAIRLOCK (J, 23 Nov), in the Builder: a write button in a browser that is not paired leaves one plain line,
 * "Pair the Helper first", with Pair; once this browser has the token (the dock's pairing), the same press goes
 * through without a reload.
 *
 * The Builder runs at its live address (Playwright hands https://polio-two.vercel.app to the local server), so the
 * Helper's relay frame takes its writes as it does for J. A real Helper over a Pleo folder in temp stands in for the
 * one at 127.0.0.1:47821. The button pressed is the chat-limit slider.
 *
 *   node --import file:///C:/Users/that_/Downloads/Pleo-laptop/Pleo/shared/pw-args.mjs tests/pairlock-ui.mjs http://localhost:3159
 * Covers: src/features/agents/connect/relay.ts, PairFirst.tsx, helper/dock/relay.ts, limits/ChatRoom.tsx
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const BASE = process.argv[2];
if (!BASE) { console.log("  (skipped: give the local Builder's URL)"); process.exit(0); }
const B = "https://polio-two.vercel.app";
const HELPER = "http://127.0.0.1:47821";

const dir = mkdtempSync(join(tmpdir(), "pleo-pairlock-ui-"));
mkdirSync(join(dir, "handovers"), { recursive: true }); mkdirSync(join(dir, "agents"), { recursive: true });
const limitsFile = join(dir, "agents", "limits.json");
writeFileSync(limitsFile, JSON.stringify({ heavySlots: 1, testLevel: "ball", chatSlots: 5 }));
const chat = (id, state) => ({ id, name: id, code: id.toUpperCase(), emoji: "🧪", state, sentAt: "2026-11-23T09:00:00Z", lastSeen: "2026-11-23T10:00:00Z", note: "" });
const lanesFile = join(dir, "handovers", "lanes.json");
writeFileSync(lanesFile, JSON.stringify({ updated: "2026-11-23T10:00:00Z", coordinators: [{ id: "c25", name: "Coordinator 25", chats: [chat("one", "working"), chat("two", "working")] }] }));
const slots = () => JSON.parse(readFileSync(limitsFile, "utf8")).chatSlots;

const Sv = await import("../helper/server/server.ts");
const Pa = await import("../helper/server/pairing.ts");
const shown = [];
const helper = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: (c) => shown.push(c) }), port: 0, builderOrigin: B, lanes: { file: lanesFile, beats: join(dir, "handovers", "beats") } });
const port = helper.port, DOCK = `http://127.0.0.1:${port}`;
const post = (path, body) => new Promise((resolve, reject) => {
  const data = JSON.stringify(body);
  const r = request({ host: "127.0.0.1", port, path, method: "POST", headers: { host: `127.0.0.1:${port}`, origin: DOCK, "content-type": "application/json", "content-length": Buffer.byteLength(data) } }, (res) => {
    const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { try { resolve(JSON.parse(Buffer.concat(parts).toString("utf8"))); } catch { resolve(null); } });
  });
  r.on("error", reject); r.write(data); r.end();
});

const { chromium } = await import("playwright-core");
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  /* The live address is the local Builder. */
  await ctx.route(`${B}/**`, async (r) => {
    const u = new URL(r.request().url());
    try { await r.fulfill({ response: await r.fetch({ url: `${BASE}${u.pathname}${u.search}`, timeout: 120_000 }) }); }
    catch (e) { console.log(`  (the local Builder did not answer ${u.pathname}: ${String(e?.message ?? e).split("\n")[0]})`); await r.abort("failed").catch(() => {}); }
  });
  /* 127.0.0.1:47821 is the stand-in Helper; the relay frame's own origin is mapped to its port, as the real one is. */
  await ctx.route(`${HELPER}/**`, async (r) => {
    const u = new URL(r.request().url());
    const h = r.request().headers();
    const origin = h.origin === HELPER ? DOCK : h.origin;
    try { await r.fulfill({ response: await r.fetch({ url: `${DOCK}${u.pathname}${u.search}`, headers: { ...h, host: `127.0.0.1:${port}`, ...(origin ? { origin } : {}) } }) }); }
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
  const { openBoard } = await import("./lib/board.mjs");
  await openBoard(page, B, "solface");
  await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 }).catch(async () => { await page.screenshot({ path: process.env.FAILSHOT ?? "pairlock-fail.png" }); console.log("  (no Agents key; errors: " + errors.slice(0, 3).join(" | ") + ")"); throw new Error("no Agents key"); });
  await page.locator("[data-agents-key]").click();
  const room = page.locator("[data-chat-room]");
  await room.waitFor({ timeout: 30_000 });
  await page.waitForFunction(() => document.querySelector("[data-chat-room]")?.getAttribute("data-chat-room-can") === "yes", null, { timeout: 30_000 }).catch(() => {});
  check("the slider reads the limit unpaired (reads stay open)", (await room.getAttribute("data-chat-slots")) === "5" && (await room.getAttribute("data-chat-room-can")) === "yes", await room.getAttribute("data-chat-room-can"));

  /* Unpaired: the move is refused, and the line says so where the slider is. */
  await room.locator("[data-chat-room-slider]").focus();
  await page.keyboard.press("ArrowRight");
  const line = page.locator('[data-pair-first="chat-room"]');
  await line.waitFor({ state: "visible", timeout: 15_000 }).catch(() => {});
  const words = await line.textContent().catch(() => null);
  check("unpaired: \"Pair the Helper first\" shows by the slider", !!words?.includes("Pair the Helper first"), words ?? "no line");
  check("with Pair to press", await line.locator("[data-pair-first-press]").isVisible().catch(() => false));
  check("and the limit on the PC is unchanged", slots() === 5, String(slots()));
  if (process.env.SHOT) await room.screenshot({ path: process.env.SHOT });

  /* This browser pairs (the dock's flow: a code on the PC, the token kept in the Helper's own storage). */
  await post("/pair/start", {});
  const paired = await post("/pair", { code: shown.at(-1) });
  const relayFrame = page.frames().find((f) => f.url().startsWith(`${HELPER}/dock/relay`));
  check("the hidden relay frame is the Helper's own page", !!relayFrame);
  await relayFrame?.evaluate((t) => localStorage.setItem("polio-helper-token", t), paired?.token);

  /* Paired: the same press goes through, no reload. */
  await room.locator("[data-chat-room-slider]").focus();
  await page.keyboard.press("ArrowRight");
  let n = 5;
  for (let i = 0; i < 40 && n === 5; i++) { await page.waitForTimeout(250); n = slots(); }
  check("paired: the press goes through, no reload", n === 6, String(n));
  await page.waitForFunction(() => !document.querySelector('[data-pair-first="chat-room"]'), null, { timeout: 10_000 }).catch(() => {});
  check("and the pair line is gone", (await line.count()) === 0);
  const pageStore = await page.evaluate(() => JSON.stringify(localStorage)).catch(() => "");
  check("the Builder page never held the token", !!paired?.token && !pageStore.includes(paired.token));
  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
  await helper.close?.();
  rmSync(dir, { recursive: true, force: true });
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
