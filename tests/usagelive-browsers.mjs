/**
 * 🎚 USAGELIVE (J, 11 Dec 2026: "let me control the lock on the biulder … make this the slider in my c panel", "its the browser runs"):
 * the C-Panel's slider for browser tests at once. Part 1 (no browser): the Helper's /limits reads and sets browserSlots, keeps
 * every other key, says who runs and who waits, and a running test browser takes no place in the line for builds.
 * Part 2 (with a URL): the row under the head shows 2 / 3 with the names, dragging to 2 saves, and it covers nothing.
 *
 *   node --import ../shared/pw-args.mjs tests/usagelive-browsers.mjs http://localhost:3744
 * Covers: helper/server/limits.ts, helper/pcguard/guard.ts, src/features/agents/limits/BrowserRoom.tsx
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { overlaps, panelBoxes } from "./lib/no-overlap.mjs";

let bad = 0;
const check = (name, ok, detail = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const dir = mkdtempSync(join(tmpdir(), "pleo-browsers-"));
for (const d of ["handovers", "agents", "agents/browser-queue"]) mkdirSync(join(dir, d), { recursive: true });
const lanesFile = join(dir, "handovers", "lanes.json"), limitsFile = join(dir, "agents", "limits.json");
writeFileSync(limitsFile, JSON.stringify({ heavySlots: 4, testLevel: "ball", chatSlots: 5, browserSlots: 3 }));
const chat = (id, state) => ({ id, name: id, code: id.toUpperCase(), emoji: "🧪", state, sentAt: "2026-12-11T09:00:00Z", lastSeen: "2026-12-11T10:00:00Z", note: "" });
writeFileSync(lanesFile, JSON.stringify({ updated: "2026-12-11T10:00:00Z", decisions: 0, coordinators: [{ id: "c22", name: "Coordinator 22", chats: [chat("one", "working")] }] }));
/* Stand-in tests: live processes of this test's own, so their tickets count; one dead pid, which must not. */
const kids = [0, 1, 2].map(() => spawn(process.execPath, ["-e", "setInterval(()=>{},1000)"], { stdio: "ignore" }));
const now = Date.now();
const ticket = (i, pid, t) => writeFileSync(join(dir, "agents/browser-queue", `${now + i}-${pid}.json`), JSON.stringify({ pid, joined: now - 60_000, ...t }));
ticket(0, kids[0].pid, { lane: "ANVIL", what: "testing tests/anvil.mjs", since: now - 4 * 60_000 });
ticket(1, kids[1].pid, { lane: "NOTELINE", what: "testing tests/noteline.mjs", since: now });
ticket(2, kids[2].pid, { lane: "CROSSCHIP", what: "testing tests/cross.mjs" });
ticket(3, 999999, { lane: "DEADONE", what: "gone" });

const L = await import("../helper/server/limits.ts");
const saved = () => JSON.parse(readFileSync(limitsFile, "utf8"));
try {
  const g = L.readLimits(limitsFile);
  check("reads 3 at once, two run, one waits, a dead one is not shown", g.browser.slots === 3 && g.browser.running.map((r) => r.lane).join() === "ANVIL,NOTELINE" && g.browser.waiting.map((r) => r.lane).join() === "CROSSCHIP", JSON.stringify(g.browser));
  check("ANVIL has run 4 min", g.browser.running[0]?.forMin === 4);
  check("set to 2: saved, the other keys kept", L.setLimit(limitsFile, { browserSlots: 2 }).browser?.slots === 2 && saved().browserSlots === 2 && saved().chatSlots === 5 && saved().heavySlots === 4);
  for (const n of [0, 5, 1.5, "2", null]) check(`refused: ${JSON.stringify(n)}`, L.setLimit(limitsFile, { browserSlots: n }).ok === false && saved().browserSlots === 2);
  check("the chats slider still saves", L.setLimit(limitsFile, { chatSlots: 4 }).chatSlots === 4 && saved().browserSlots === 2);
  L.setLimit(limitsFile, { browserSlots: 3 });

  const { PcGuard } = await import("../helper/pcguard/guard.ts");
  const pg = new PcGuard({ limits: () => ({ slots: 1, floorMb: 512 }), alive: () => true, clock: () => now, sessions: () => [], log: () => {} });
  pg.jobs = [{ kind: "browser", pids: [5], up: [], inUse: true }];
  check("a running test browser takes no place in the line for builds", pg.queue.ask({ kind: "build", what: "b", pid: 1 }).go === true);
  pg.jobs = [{ kind: "build", pids: [6], up: [], inUse: true }];
  check("a running build still does", pg.queue.ask({ kind: "build", what: "c", pid: 2 }).go === false);

  const url = process.argv[2]?.replace(/\/$/, "");
  if (url) {
    const { chromium } = await import("playwright-core");
    const { openBoard } = await import("./lib/board.mjs");
    const Sv = await import("../helper/server/server.ts"), Pa = await import("../helper/server/pairing.ts");
    const origin = new URL(url).origin, HELPER = "http://127.0.0.1:47821";
    const helper = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: origin, lanes: { file: lanesFile, beats: join(dir, "beats") } });
    const browser = await chromium.launch({ args: ["--no-sandbox"] });
    try {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
      await ctx.route(`${HELPER}/**`, async (r) => {
        const u = new URL(r.request().url());
        try { await r.fulfill({ response: await r.fetch({ url: `http://127.0.0.1:${helper.port}${u.pathname}${u.search}`, headers: { ...r.request().headers(), host: `127.0.0.1:${helper.port}`, origin } }) }); } catch { await r.abort("connectionrefused"); }
      });
      await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: null }) }));
      await ctx.addInitScript(() => {
        try { localStorage.setItem("polio.helper.seen", "1"); } catch {}
        const real = navigator.permissions.query.bind(navigator.permissions);
        navigator.permissions.query = (d) => (d?.name === "loopback-network" ? Promise.resolve({ state: "granted", addEventListener() {}, removeEventListener() {} }) : real(d));
      });
      const page = await ctx.newPage(); page.setDefaultTimeout(60_000);
      const errors = []; page.on("pageerror", (e) => errors.push(e.message));
      await openBoard(page, url, "solface");
      await page.locator("[data-agents-key]").waitFor();
      if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").click();
      const room = page.locator("[data-browser-room]");
      await room.waitFor();
      await page.waitForFunction(() => document.querySelector("[data-browser-room]")?.getAttribute("data-browser-slots") === "3");
      check("the row says 2 / 3 with who runs and who waits", /2 \/ 3/.test(await room.innerText()) && (await room.locator('[data-browser-run="runs"]').allInnerTexts()).join().includes("ANVIL") && (await room.locator('[data-browser-run="waits"]').innerText()).includes("CROSSCHIP"), (await room.innerText()).replace(/\s+/g, " "));
      if (process.env.SHOT) await page.locator("[data-agents-left], [data-agents-docked]").first().screenshot({ path: process.env.SHOT });
      for (const w of [1440, 1100, 900]) {
        await page.setViewportSize({ width: w, height: 900 }); await page.waitForTimeout(400);
        const boxes = await panelBoxes(page, [["browser row", "[data-browser-room]"], ["chats slider", "[data-chat-room]"], ["chat panes", "[data-docked-stage]"]]);
        const over = overlaps(boxes); check(`at ${w} px wide it covers nothing`, boxes.length >= 2 && over.length === 0, JSON.stringify(over));
      }
      await room.locator("[data-browser-room-slider]").focus(); await page.keyboard.press("ArrowLeft");
      for (let i = 0; i < 40 && saved().browserSlots !== 2; i++) await page.waitForTimeout(250);
      check("dragging to 2 saves 2", saved().browserSlots === 2 && saved().chatSlots === 4, JSON.stringify(saved()));
      check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
    } finally { await browser.close(); await helper.close(); }
  }
} finally { for (const k of kids) k.kill(); rmSync(dir, { recursive: true, force: true }); }
console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
