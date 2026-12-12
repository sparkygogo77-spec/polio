/**
 * 🎚️ CHATS (J, 22 Nov): the chat limit as a slider in the Builder, worded as room to use.
 *
 * Part 1, no browser: a Helper over a Pleo folder in temp (limits.json with chatSlots 5 and other keys; lanes.json
 * (💬 QHUB4, 29 Nov: the top is 5 now, so the change it saves is 4 and 6 is refused.)
 * with three working chats). GET /limits says 5; POST /limits {chatSlots: 4} writes 4 and keeps every other key,
 * with `by` the slider; out of range or not whole is refused and the file is unchanged; another site is refused.
 * The words: 3 of 5 working is "2 more chats can start"; at the limit, "all 5 working: drag up for more room".
 * Part 2, the Builder (skipped without a URL): the panel's slider shows "2 more chats can start" and "3 of 5
 * working"; dragging to 4 saves through the Helper and the file holds 4 with the other keys kept; with no Helper the
 * slider is read-only with "Start the Polio Helper to change this".
 *
 *   node tests/chat-limit.mjs                                   # part 1 only
 *   node --import file:///C:/Users/that_/Downloads/Pleo-laptop/Pleo/shared/pw-args.mjs tests/chat-limit.mjs http://localhost:3132
 * Covers: helper/server/limits.ts, helper/server/server.ts (/limits), src/features/agents/limits/
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const B = "https://polio-two.vercel.app";
const KEYS = { heavySlots: 1, testLevel: "ball", updated: "2026-11-22", by: "coordinator", chatSlots: 5 };

function makePleo() {
  const dir = mkdtempSync(join(tmpdir(), "pleo-chats-"));
  mkdirSync(join(dir, "handovers"), { recursive: true });
  mkdirSync(join(dir, "agents"), { recursive: true });
  writeFileSync(join(dir, "agents", "limits.json"), JSON.stringify(KEYS, null, 1));
  const chat = (id, state) => ({ id, name: id, code: id.toUpperCase(), emoji: "🧪", state, sentAt: "2026-11-22T09:00:00Z", lastSeen: "2026-11-22T10:00:00Z", note: "" });
  const lanes = { updated: "2026-11-22T10:00:00Z", decisions: 0, coordinators: [{ id: "c22", name: "Coordinator 22", chats: [chat("one", "working"), chat("two", "working"), chat("three", "working"), chat("four", "done")] }] };
  writeFileSync(join(dir, "handovers", "lanes.json"), JSON.stringify(lanes, null, 1));
  return { dir, lanesFile: join(dir, "handovers", "lanes.json"), limitsFile: join(dir, "agents", "limits.json") };
}

function call(port, method, path, origin, body) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : JSON.stringify(body);
    const r = request({ host: "127.0.0.1", port, path, method, headers: { host: `127.0.0.1:${port}`, ...(origin ? { origin } : {}), ...(data ? { "content-type": "application/json", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
      const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => { const t = Buffer.concat(parts).toString("utf8"); let j = null; try { j = JSON.parse(t); } catch {} resolve({ status: res.statusCode, headers: res.headers, body: j }); });
    });
    r.on("error", reject); if (data) r.write(data); r.end();
  });
}

async function startHelper(lanesFile, builderOrigin = B) {
  const Sv = await import("../helper/server/server.ts");
  const Pa = await import("../helper/server/pairing.ts");
  return Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin, lanes: { file: lanesFile, beats: join(lanesFile, "..", "beats") } });
}

async function partOne() {
  console.log("Part 1: the Helper's /limits and the words");
  const R = await import("../src/features/agents/limits/room.ts");
  check("3 of 5 working: \"2 more chats can start\"", R.roomWords(3, 5) === "2 more chats can start", R.roomWords(3, 5));
  check("4 of 5: one more chat (no plural)", R.roomWords(4, 5) === "1 more chat can start", R.roomWords(4, 5));
  check("at a limit under 5: room to use, not a scold", R.roomWords(4, 4) === "all 4 working: drag up for more room", R.roomWords(4, 4));
  /* 🚨 STUCK (J, 28 Nov: "if 5 is the limit make it so no need to be able to drag past"): at 5 there is no "drag up". */
  check("at 5, the most the app runs: no \"drag up\"", R.roomWords(5, 5) === "all 5 working, the most the app runs at once", R.roomWords(5, 5));
  check("the slider stops at 5", R.SLOTS_MAX === 5 && R.clampSlots(9) === 5);
  check("the small line: \"3 of 5 working\"", R.workingWords(3, 5) === "3 of 5 working");

  const { dir, lanesFile, limitsFile } = makePleo();
  const helper = await startHelper(lanesFile);
  try {
    const g = await call(helper.port, "GET", "/limits", B);
    check("GET /limits says 5, 1 to 5, for the Builder", g.status === 200 && g.body?.chatSlots === 5 && g.body?.min === 1 && g.body?.max === 5 && g.headers["access-control-allow-origin"] === B, JSON.stringify(g.body));
    const o = await call(helper.port, "OPTIONS", "/limits", B);
    check("the Builder may POST it (preflight)", o.status === 204 && /POST/.test(o.headers["access-control-allow-methods"] ?? ""), `${o.status}`);
    const p = await call(helper.port, "POST", "/limits", B, { chatSlots: 4 });
    const f = JSON.parse(readFileSync(limitsFile, "utf8"));
    check("POST 4: answered 4", p.status === 200 && p.body?.chatSlots === 4, JSON.stringify(p.body));
    check("the file holds chatSlots 4", f.chatSlots === 4);
    check("every other key is kept", f.heavySlots === 1 && f.testLevel === "ball", JSON.stringify(f));
    check("by says the slider, updated is a date", f.by === "J, Builder slider" && /^\d{4}-\d{2}-\d{2}$/.test(f.updated), `${f.by} ${f.updated}`);
    for (const bad of [0, 6, 2.5, "6", null]) {
      const r = await call(helper.port, "POST", "/limits", B, { chatSlots: bad });
      check(`refused: chatSlots ${JSON.stringify(bad)}`, r.status === 400 && JSON.parse(readFileSync(limitsFile, "utf8")).chatSlots === 4, `${r.status}`);
    }
    const evil = await call(helper.port, "POST", "/limits", "https://evil.example", { chatSlots: 2 });
    check("refused: another site's page", evil.status === 403 && JSON.parse(readFileSync(limitsFile, "utf8")).chatSlots === 4, `${evil.status}`);
  } finally { await helper.close(); rmSync(dir, { recursive: true, force: true }); }
}

async function partTwo(BASE) {
  console.log("Part 2: the slider in the Agents panel");
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const HELPER = "http://127.0.0.1:47821";
  const origin = new URL(BASE).origin;
  const { dir, lanesFile, limitsFile } = makePleo();
  let helper = await startHelper(lanesFile, origin);
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    /* The Builder always asks 127.0.0.1:47821: hand each call to the Helper on its own port, as it was sent. */
    await ctx.route(`${HELPER}/**`, async (r) => {
      if (!helper) return r.abort("connectionrefused");
      const u = new URL(r.request().url());
      const to = `http://127.0.0.1:${helper.port}${u.pathname}${u.search}`;
      try { await r.fulfill({ response: await r.fetch({ url: to, headers: { ...r.request().headers(), host: `127.0.0.1:${helper.port}`, origin } }) }); }
      catch { await r.abort("connectionrefused"); }
    });
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: null }) }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
    /* Chrome allows the Builder the PC here (it just read the Helper), so a failed read later means the Helper is off:
       a headless browser answers "prompt" whatever happened, which the slider reads as Chrome's block (AGENTCHECK). */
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
    const room = page.locator("[data-chat-room]").first();
    await room.waitFor({ timeout: 30_000 });
    await page.waitForFunction(() => document.querySelector("[data-chat-room]")?.getAttribute("data-chat-room-can") === "yes" && document.querySelector("[data-chat-room]")?.getAttribute("data-chat-working") === "3", null, { timeout: 30_000 }).catch(() => {});
    /* 🧹 ROOM STRIP (J, 24 Nov: "Remove that strip"): the words under the counter are gone; the counter's own label says them. */
    const words = ((await room.locator("[data-chat-room-count]").getAttribute("aria-label")) ?? ""), working = words;
    if (process.env.SHOT) await room.screenshot({ path: process.env.SHOT });
    check("the counter says \"2 more chats can start\"", words.includes("2 more chats can start"), words);
    check("and \"of 5 working\"", / of 5 working/.test(working), working);
    check("no slider: the counter is the control", (await room.locator("input").count()) === 0 && (await room.locator("[data-chat-room-count]").getAttribute("aria-disabled")) === "false");
    check("no line about the app's 5 at 5", (await room.locator("[data-chat-room-app]").count()) === 0);
    check("no cost line and no strip under the counter (J, 24 Nov)", (await room.locator("[data-chat-room-cost], [data-chat-room-more]").count()) === 0);

    const wide = () => room.evaluate((e) => e.getBoundingClientRect().width), w0 = await wide();
    await room.locator("[data-chat-room-count]").click(); await page.locator('[data-chat-room-set="4"]').click();
    check("picking closes the numbers and the counter keeps its width", (await page.locator("[data-chat-room-pick]").count()) === 0 && Math.abs((await wide()) - w0) < 1);
    await page.waitForFunction(() => document.querySelector("[data-chat-room]")?.getAttribute("data-chat-slots") === "4", null, { timeout: 10_000 }).catch(() => {});
    let f = null;
    for (let i = 0; i < 20 && f?.chatSlots !== 4; i++) { await page.waitForTimeout(250); f = JSON.parse(readFileSync(limitsFile, "utf8")); }
    check("pressing 4 saves: the file holds chatSlots 4", f?.chatSlots === 4, JSON.stringify(f));
    check("with the other keys kept", f?.heavySlots === 1 && f?.testLevel === "ball" && f?.by === "J, Builder slider");
    check("the words follow: \"1 more chat can start\"", ((await room.locator("[data-chat-room-count]").getAttribute("aria-label")) ?? "").includes("1 more chat can start"));
    check("still no strip under the counter (J, 24 Nov)", (await room.locator("[data-chat-room-app], [data-chat-room-more]").count()) === 0);

    /* No Helper: read-only, with its line. */
    await helper.close(); helper = null;
    /* 🫀 HELPERSTEADY (J, 11 Dec: "helper turning on n off is annoying"): away for 20 s, as an update is, it is still shown as on. */
    await page.waitForTimeout(20_000);
    check("20 s without the Helper (an update): the Builder does not say off", (await room.getAttribute("data-chat-room-can")) === "yes");
    await page.waitForFunction(() => document.querySelector("[data-chat-room]")?.getAttribute("data-chat-room-can") === "no-helper", null, { timeout: 60_000 }).catch(() => {});
    await room.locator("[data-chat-room-count]").click();
    check("with no Helper a press opens nothing", (await page.locator("[data-chat-room-pick]").count()) === 0);
    check("with the line \"Start the Polio Helper to change this\"", ((await room.locator("[data-chat-room-count]").getAttribute("aria-label")) ?? "").includes("Start the Polio Helper to change this"));
    check("it still shows the number it knew", (await room.getAttribute("data-chat-slots")) === "4");
    check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  } finally {
    await browser.close();
    if (helper) await helper.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

await partOne();
const url = process.argv[2];
if (url) await partTwo(url.replace(/\/$/, ""));
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
