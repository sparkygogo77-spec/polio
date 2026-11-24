/**
 * THE COORDINATOR PANEL, J's asks of 22 Nov (handovers/open/panel-asks-brief.md, items 1 to 7):
 *   1 no Mark up button inside the coordinator panel; the Builder's top-right one is just a pencil
 *   2 a pressed mark opens THAT mark: its own picture, or a move's details; not the terminal, not a list to scroll
 *   3 the move symbol is a crosshair with arrows
 *   4 the five tabs under the name box and the four shelf buttons can be read (a word each, nothing cut off)
 *   5 no Merge pill in his panel
 *   6 pressing into the line to type opens an empty box; his changes are not laid out again there
 *   7 his changes are small chips at the right of the bottom line, never over the prompt or the messages
 *
 * Needs a Builder (dev server). A drawn mark with its picture and a move wait in this browser (Mark up's own kept
 * store), the way they do after J marks something up.
 *
 *   node --import file:///C:/Users/that_/Downloads/Pleo-laptop/Pleo/shared/pw-args.mjs tests/panel-asks.mjs http://localhost:3132
 * Covers: src/features/agents/coordpanel/LineQueue.tsx, src/features/agents/AgentsManager.tsx, src/features/agents/panel/MessageVoid.tsx,
 *   src/features/agents/inbox/InboxShelf.tsx, src/features/markup/MarkupButton.tsx
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const C21 = "local_c21";

/** A plain 320×200 PNG, so the opened mark has a picture with a size. */
function png(w, h) {
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3, 0x66)]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(Buffer.concat(Array.from({ length: h }, () => row)))), chunk("IEND", Buffer.alloc(0))]).toString("base64");
}

function makePleo() {
  const dir = mkdtempSync(join(tmpdir(), "pleo-asks-"));
  mkdirSync(join(dir, "handovers"), { recursive: true });
  mkdirSync(join(dir, "agents"), { recursive: true });
  writeFileSync(join(dir, "agents", "limits.json"), JSON.stringify({ chatSlots: 5 }));
  const at = "2026-11-22T10:00:00Z";
  const lanes = { updated: at, decisions: 0, merges: [{ n: 145, title: "INBOX", state: "ready" }], coordinators: [{ id: "all", name: "Coordinators", chats: [
    { id: C21, name: "Coordinator 21", code: "C21", kind: "coordinator", state: "working", sentAt: at, lastSeen: at, note: "" },
    { id: "one", name: "one", code: "ONE", lane: "one", kind: "lane", runBy: C21, state: "working", sentAt: at, lastSeen: at, note: "" },
  ] }] };
  writeFileSync(join(dir, "handovers", "lanes.json"), JSON.stringify(lanes, null, 1));
  return { dir, lanesFile: join(dir, "handovers", "lanes.json") };
}

async function main(BASE) {
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const Sv = await import("../helper/server/server.ts");
  const Pa = await import("../helper/server/pairing.ts");
  const HELPER = "http://127.0.0.1:47821";
  const origin = new URL(BASE).origin;
  const { dir, lanesFile } = makePleo();
  const helper = await Sv.startHelperServer({ runner: { control: async () => ({ ok: false }), subscribe: () => () => {}, snapshot: () => [], submit: () => ({}) }, pairing: new Pa.Pairing({ show: () => {} }), port: 0, builderOrigin: origin, lanes: { file: lanesFile, beats: join(dir, "beats") } });
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await ctx.route(`${HELPER}/**`, async (r) => {
      const u = new URL(r.request().url());
      try { await r.fulfill({ response: await r.fetch({ url: `http://127.0.0.1:${helper.port}${u.pathname}${u.search}`, headers: { ...r.request().headers(), host: `127.0.0.1:${helper.port}`, origin } }) }); }
      catch { await r.abort("connectionrefused"); }
    });
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: null }) }));
    const box = { x: 200, y: 160, w: 320, h: 200 };
    const part = { how: "moved", name: "Hero heading", tag: "h1", box };
    const kept = {
      edits: [
        { id: 1, note: "", after: [], kind: "area", box, elements: [] },
        { id: 2, note: "", after: [], kind: "move", target: part, from: box, drop: { x: 240, y: 520, w: 320, h: 200 }, landing: { relation: "after", of: "n2", ofName: "Buy button", words: "after Buy button" } },
      ],
      pics: { 1: { sig: "s", picture: { mime: "image/png", data: png(320, 200) }, chip: null, missing: [] } },
    };
    await ctx.addInitScript((k) => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); if (!sessionStorage.getItem("seeded")) { localStorage.setItem("polio.markup.kept.v1", JSON.stringify(k)); sessionStorage.setItem("seeded", "1"); } } catch {} }, kept);
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
    if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").click();
    const panel = page.locator("[data-agents-docked]");
    await panel.locator(`[data-manager-column="${C21}"]`).waitFor({ timeout: 30_000 });
    await panel.locator("[data-line-queue]").waitFor({ timeout: 20_000 }).catch(() => {});
    const rect = async (loc) => loc.first().boundingBox();

    /* 1 */
    check("1: no Mark up button inside the coordinator panel", (await panel.locator("[data-manager-markup]").count()) === 0);
    const top = page.locator("[data-markup-button]").first();
    check("1: the Builder's top-right Mark up is just a pencil, named for a screen reader", (await top.count()) === 1 && ((await top.textContent()) ?? "").trim() === "" && (await top.getAttribute("aria-label")) === "Mark up" && (await top.locator("svg").count()) === 1, `"${((await top.textContent().catch(() => "")) ?? "").trim()}"`);

    /* 5 */
    check("5: no Merge pill in his panel", (await panel.locator("[data-merge-button]").count()) === 0, String(await panel.locator("[data-merge-button]").count()));

    /* 4 */
    const tabs = await panel.locator("[data-docked-bar] [data-panel-icon]").evaluateAll((els) => els.map((b) => ({ word: b.querySelector("[data-panel-icon-word]")?.textContent ?? "", h: b.getBoundingClientRect().height, font: parseFloat(getComputedStyle(b).fontSize) })));
    check("4: each of the five tabs says its word and is tall enough to press", tabs.length === 5 && tabs.every((t) => t.word.length > 3 && t.h >= 26 && t.font >= 11.5) && tabs.map((t) => t.word).join(" ") === "Words Rounds Private Made Float", tabs.map((t) => `${t.word}:${Math.round(t.h)}`).join(" "));
    const shelf = await panel.locator("[data-inbox-shelf] [data-inbox-label]").evaluateAll((els) => els.map((l) => ({ word: l.textContent, cut: l.scrollWidth > l.clientWidth + 1, font: parseFloat(getComputedStyle(l).fontSize) })));
    check("4: the four shelf buttons show their whole word, in letters that can be read", shelf.length === 4 && shelf.every((l) => !l.cut && l.font >= 12) && shelf.map((l) => l.word).join(" ") === "Since Questions Guides Pictures", shelf.map((l) => `${l.word}${l.cut ? "(cut)" : ""}`).join(" "));

    /* 7 and 3 */
    const row = await rect(panel.locator("[data-terminal-row]")), q = await rect(panel.locator("[data-line-queue]"));
    check("7: his two changes are chips on the bottom line", (await panel.locator("[data-terminal-row] [data-line-chip]").count()) === 2);
    check("7: at the right of the line, clear of where he types", !!row && !!q && q.x > row.x + row.width / 2 && q.y >= row.y - 1 && q.y + q.height <= row.y + row.height + 1, `queue at ${q && Math.round(q.x - row.x)} of ${row && Math.round(row.width)}`);
    check("7: nothing lies over the messages before a press", (await page.locator("[data-line-card], [data-clip-picks]").count()) === 0);
    check("3: the move chip is a crosshair with arrows", (await panel.locator('[data-line-chip="e2"] svg.lucide-move').count()) === 1 && (await panel.locator("[data-line-queue] svg.lucide-crosshair").count()) === 0);

    /* 2 */
    await panel.locator('[data-line-chip="e1"]').click();
    const card = page.locator("[data-line-card]");
    await card.waitFor({ timeout: 10_000 }).catch(() => {});
    const pic = await rect(card.locator("[data-line-card-picture]"));
    check("2: a pressed mark opens that one mark, with its own picture at a size that can be read", (await card.count()) === 1 && (await card.getAttribute("data-line-card")) === "e1" && !!pic && pic.width >= 240 && pic.height >= 120, `${pic && Math.round(pic.width)}×${pic && Math.round(pic.height)}`);
    check("2: the terminal stays shut, and the card needs no scrolling", (await panel.locator("[data-terminal]").getAttribute("data-terminal")) === "shut" && (await card.evaluate((c) => c.scrollHeight <= c.clientHeight + 1)));
    const crow = await rect(card);
    check("2: the card sits over the line, not on it", !!crow && !!row && crow.y + crow.height <= row.y + 1);
    await panel.locator('[data-line-chip="e2"]').click();
    const details = ((await card.locator("[data-line-card-details]").textContent().catch(() => "")) ?? "");
    check("2: a pressed move opens the move's details: what, from where, to where", (await card.getAttribute("data-line-card")) === "e2" && /Part\s*Hero heading/.test(details) && /From/.test(details) && /To\s*after Buy button/.test(details) && (await card.locator("[data-line-card-picture]").count()) === 0, details);
    await page.keyboard.press("Escape");
    check("2: Esc puts it away", (await card.count()) === 0);

    /* 6 */
    await panel.locator("[data-terminal-line]").click();
    const input = panel.locator("[data-void-text-input]");
    await input.waitFor({ timeout: 10_000 });
    check("6: pressing into the line opens an empty box to type in", (await input.inputValue()) === "");
    check("6: his changes are not laid out again in the terminal", (await panel.locator('[data-void-box-kind="edit"]').count()) === 0 && (await panel.locator("[data-clip-picks]").count()) === 0, String(await panel.locator("[data-void-box]").count()));
    await input.click();
    await page.keyboard.type("make the heading blue");
    check("6: typing opens nothing", (await input.inputValue()) === "make the heading blue" && (await page.locator("[data-line-card]").count()) === 0);
    check("7: the chips are still on the line while he types", (await panel.locator("[data-terminal-row] [data-line-chip]").count()) === 2);
    if (process.env.SHOT) { await page.keyboard.press("Escape"); await panel.locator('[data-line-chip="e1"]').click(); await page.locator("[data-agents-left]").screenshot({ path: process.env.SHOT }); }
    check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  } finally {
    await browser.close();
    await helper.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

const url = process.argv[2];
if (!url) { console.log("needs a Builder: node tests/panel-asks.mjs http://localhost:3132"); process.exit(0); }
await main(url.replace(/\/$/, ""));
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
