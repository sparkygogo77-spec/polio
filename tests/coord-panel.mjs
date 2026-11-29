/**
 * THE COORDINATOR PANEL, J's four notes of 22 Nov:
 *   🎚️ "the slider should be in the coordinator panel per instead of wasting space above the rings"
 *   🎨 "when i change coordinator colors it snaps back to the original pretty fast"
 *   🎨 "put the coordinator color options in a single dropdown box in the top right of the coordinator panel"
 *   ↕  "make the coordinator panel at the top sizable for now"
 *
 * Part 1, no browser: the Helper's feed for the Builder carries a coordinator row's `colour` (it was left off the
 * list, so every read took the pick away).
 * Part 2, the Builder (skipped without a URL), two coordinators (C21 with one working chat, C22 with two), limit 8:
 *   · the chat-limit line is inside the coordinator's panel, under the rings, one line, and counts THIS
 *     coordinator's chats and itself ("2 of 8 working") while the room is everyone's ("3 more chats can start");
 *   · the colours are one dropdown box in the panel head's top right; the ▾ by the coordinator key is gone;
 *   · a picked colour is saved on the row and STAYS through three reads of the chats, even when the Helper's feed
 *     has no colour in it (a Helper from before the fix), and through a reload;
 *   · the edge under the rings drags them taller, and the height is kept through a reload.
 *
 *   node tests/coord-panel.mjs                                   # part 1 only
 *   node --import file:///C:/Users/that_/Downloads/Pleo-laptop/Pleo/shared/pw-args.mjs tests/coord-panel.mjs http://localhost:3132
 * Covers: helper/server/lanes.ts (CHAT_KEYS), src/features/agents/coordpanel/, src/features/agents/limits/ChatRoom.tsx,
 *   src/features/queuebar/ColourMenu.tsx, src/features/agents/AgentsManager.tsx, src/features/agents/AgentsLeft.tsx
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const C21 = "local_c21", C22 = "local_c22", PINK = "#ff7ab8";

function makePleo() {
  const dir = mkdtempSync(join(tmpdir(), "pleo-panel-"));
  mkdirSync(join(dir, "handovers"), { recursive: true });
  mkdirSync(join(dir, "agents"), { recursive: true });
  writeFileSync(join(dir, "agents", "limits.json"), JSON.stringify({ heavySlots: 1, testLevel: "ball", chatSlots: 5 }, null, 1));
  const at = "2026-11-22T10:00:00Z";
  const coord = (id, n, more = {}) => ({ id, name: `Coordinator ${n}`, code: `C${n}`, kind: "coordinator", state: "working", sentAt: at, lastSeen: at, note: "", ...more });
  const chat = (id, by) => ({ id, name: id, code: id.toUpperCase(), emoji: "", lane: id, kind: "lane", runBy: by, state: "working", sentAt: at, lastSeen: at, note: "" });
  const lanes = { updated: at, decisions: 0, coordinators: [{ id: "all", name: "Coordinators", chats: [coord(C21, 21, { colour: "green" }), coord(C22, 22), chat("one", C21), chat("two", C22), chat("three", C22)] }] };
  writeFileSync(join(dir, "handovers", "lanes.json"), JSON.stringify(lanes, null, 1));
  return { dir, lanesFile: join(dir, "handovers", "lanes.json") };
}
const rowColour = (lanesFile, id) => JSON.parse(readFileSync(lanesFile, "utf8")).coordinators[0].chats.find((x) => x.id === id)?.colour;

async function startHelper(lanesFile, builderOrigin) {
  const Sv = await import("../helper/server/server.ts");
  const Pa = await import("../helper/server/pairing.ts");
  return Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, ...(builderOrigin ? { builderOrigin } : {}), lanes: { file: lanesFile, beats: join(lanesFile, "..", "beats") } });
}

async function partOne() {
  console.log("Part 1: the Helper sends a coordinator's colour");
  const L = await import("../helper/server/lanes.ts");
  const { dir, lanesFile } = makePleo();
  try {
    const feed = L.forBuilder(JSON.parse(readFileSync(lanesFile, "utf8")));
    const c21 = feed.coordinators[0].chats.find((x) => x.id === C21);
    check("the feed for the Builder carries the row's colour", c21?.colour === "green", JSON.stringify(c21?.colour));
    const press = L.pressLanes(join(dir, "handovers", "console-presses.json"), { kind: "colour", target: C22, value: PINK });
    check("a colour press saves it on the row", press.ok && rowColour(lanesFile, C22) === PINK, JSON.stringify(press));
    const again = L.forBuilder(JSON.parse(readFileSync(lanesFile, "utf8"))).coordinators[0].chats.find((x) => x.id === C22);
    check("and the next read has it", again?.colour === PINK, JSON.stringify(again?.colour));
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

async function partTwo(BASE) {
  console.log("Part 2: the coordinator panel");
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const HELPER = "http://127.0.0.1:47821";
  const origin = new URL(BASE).origin;
  const { dir, lanesFile } = makePleo();
  const helper = await startHelper(lanesFile, origin);
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const errors = [];
  let reads = 0, stripColour = true;
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await ctx.route(`${HELPER}/**`, async (r) => {
      const u = new URL(r.request().url());
      try {
        const response = await r.fetch({ url: `http://127.0.0.1:${helper.port}${u.pathname}${u.search}`, headers: { ...r.request().headers(), host: `127.0.0.1:${helper.port}`, origin } });
        if (u.pathname === "/lanes" && r.request().method() === "GET") {
          reads += 1;
          /* A Helper from before the fix: the feed has no colour on any row. */
          if (stripColour) {
            const body = await response.json();
            for (const c of body.feed?.coordinators ?? []) for (const x of c.chats ?? []) delete x.colour;
            return r.fulfill({ response, json: body });
          }
        }
        await r.fulfill({ response });
      } catch { await r.abort("connectionrefused"); }
    });
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: null }) }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(60_000);
    const open = async () => {
      await openBoard(page, BASE, "solface");
      await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
      if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").click();
      await page.locator(`[data-agents-docked] [data-manager-column="${C21}"]`).waitFor({ timeout: 30_000 });
    };
    await open();
    const col = page.locator(`[data-agents-docked] [data-manager-column="${C21}"]`);
    const box = async (sel) => page.locator(sel).first().boundingBox();

    /* 🎚️ the slider line */
    const room = page.locator("[data-chat-room]");
    await page.waitForFunction(() => document.querySelector("[data-chat-room]")?.getAttribute("data-chat-room-can") === "yes" && document.querySelector("[data-chat-room]")?.getAttribute("data-chat-working") === "5", null, { timeout: 30_000 }).catch(() => {});
    check("one chat-limit line, inside the coordinator's panel", (await room.count()) === 1 && (await col.locator("[data-chat-room]").count()) === 1);
    const rings = await box("[data-ring-top]"), line = await box("[data-chat-room]"), head = await box(`[data-manager-head="${C21}"]`);
    check("it is under the rings, not above them", !!rings && !!line && line.y >= rings.y + rings.height - 1, `rings end ${rings && Math.round(rings.y + rings.height)}, line at ${line && Math.round(line.y)}`);
    check("it is one line, the slider beside the words", !!line && line.height <= 34, `${line && Math.round(line.height)} px tall`);
    check("the room is everyone's (three chats and two coordinators work): \"all 5 working\"", ((await room.locator("[data-chat-room-count]").getAttribute("aria-label")) ?? "").includes("all 5 working"), ((await room.locator("[data-chat-room-count]").getAttribute("aria-label")) ?? ""));
    check("the count is this coordinator's (itself and its one chat): \"2 of 5 working\"", ((await room.locator("[data-chat-room-count]").getAttribute("aria-label")) ?? "").startsWith("2 of 5 working"), ((await room.locator("[data-chat-room-count]").getAttribute("aria-label")) ?? ""));
    await room.locator("[data-chat-room-slider]").focus();
    await page.keyboard.press("ArrowLeft"); // 🚨 STUCK: the slider stops at 5
    let slots = 0;
    for (let i = 0; i < 20 && slots !== 4; i++) { await page.waitForTimeout(250); slots = JSON.parse(readFileSync(join(dir, "agents", "limits.json"), "utf8")).chatSlots; }
    check("dragging it still saves the limit", slots === 4, String(slots));

    /* 🎨 one dropdown, top right */
    const drop = page.locator("[data-agents-colours]");
    check("the colours are one box, and it is in the panel", (await drop.count()) === 1 && (await col.locator("[data-agents-colours]").count()) === 1 && (await page.locator("[data-agents-keys] [data-agents-colours]").count()) === 0);
    const d = await box("[data-agents-colours]");
    check("at the top right of the coordinator panel", !!d && !!head && d.x + d.width > head.x + head.width - 40 && d.y < head.y + 44, `box right ${d && Math.round(d.x + d.width)} of ${head && Math.round(head.x + head.width)}, top ${d && Math.round(d.y - head.y)}`);
    check("nothing is dropped down before a press", (await page.locator("[data-qbar-colours]").count()) === 0);
    await drop.click();
    await page.locator("[data-qbar-colours]").waitFor({ timeout: 10_000 });
    const m = await box("[data-qbar-colours]");
    check("a press drops the options down under it, this coordinator first", !!m && !!d && m.y >= d.y + d.height && (await page.locator("[data-qbar-colour-row]").first().getAttribute("data-qbar-colour-row")) === C21 && (await page.locator("[data-qbar-colour-row]").count()) === 2);

    /* 🎨 the pick stays */
    const before = await col.getAttribute("data-outer");
    await page.locator(`[data-qbar-colour-row="${C21}"] [data-swatch="pink"]`).click();
    await page.waitForFunction(([id, hex]) => document.querySelector(`[data-agents-docked] [data-manager-column="${id}"]`)?.getAttribute("data-outer") === hex, [C21, PINK], { timeout: 10_000 }).catch(() => {});
    check("a picked colour shows at once", (await col.getAttribute("data-outer")) === PINK && before !== PINK, `${before} → ${await col.getAttribute("data-outer")}`);
    for (let i = 0; i < 20 && rowColour(lanesFile, C21) !== PINK; i++) await page.waitForTimeout(250);
    check("and is saved on the coordinator's row", rowColour(lanesFile, C21) === PINK, String(rowColour(lanesFile, C21)));
    const from = reads;
    const seen = new Set();
    while (reads < from + 3) { seen.add(await col.getAttribute("data-outer")); await page.waitForTimeout(300); }
    seen.add(await col.getAttribute("data-outer"));
    check("it stays through three reads of the chats, with no colour in the Helper's feed", seen.size === 1 && seen.has(PINK), [...seen].join(", "));
    await page.keyboard.press("Escape");
    check("Esc puts the options away", (await page.locator("[data-qbar-colours]").count()) === 0);

    /* ↕ the rings */
    const h0 = (await box("[data-ring-top]")).height;
    const e = await box("[data-top-edge]");
    await page.mouse.move(e.x + e.width / 2, e.y + e.height / 2);
    await page.mouse.down();
    await page.mouse.move(e.x + e.width / 2, e.y + e.height / 2 + 30, { steps: 4 });
    await page.mouse.move(e.x + e.width / 2, e.y + e.height / 2 + 70, { steps: 4 });
    await page.mouse.up();
    const h1 = (await box("[data-ring-top]")).height;
    check("dragging the edge under the rings sizes them", Math.abs(h1 - (h0 + 70)) <= 2, `${Math.round(h0)} → ${Math.round(h1)}`);

    await open();
    check("after a reload the colour is still the picked one", (await col.getAttribute("data-outer")) === PINK, (await col.getAttribute("data-outer")) ?? "");
    check("and the rings kept their height", Math.abs((await box("[data-ring-top]")).height - h1) <= 2, String(Math.round((await box("[data-ring-top]")).height)));
    /* The Helper with the fix: the feed carries the colour itself. */
    stripColour = false;
    const from2 = reads;
    while (reads < from2 + 2) await page.waitForTimeout(300);
    check("with the Helper's own colour in the feed it is the same colour", (await col.getAttribute("data-outer")) === PINK);
    if (process.env.SHOT) await page.locator("[data-agents-left]").screenshot({ path: process.env.SHOT });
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
