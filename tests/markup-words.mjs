#!/usr/bin/env node
/**
 * ✍️ WORDS: MARK UP KEEPS EVERY WORD, AND SENDS WITH NO TYPED MESSAGE (J's Mark up of 18 Nov 2026, 6:17 pm, and his
 * New chat send of 6:20 pm; brief Pleo/handovers/open/markup-words-brief.md).
 *
 *   1. J's words are never cut: an edit's line and its note reach console-presses.json whole (the Helper kept 300 and
 *      1000 characters: "…around the cooradin"), and a typed message past 4000 characters is taken, not refused;
 *   2. the note box in Mark up's list has no length limit;
 *   3. New chat with marks and no typed words is pressable, and sends every mark (a mark-up press asking for a new
 *      chat), as Send does;
 *   4. what J reads back in the Agents panel is whole: his words, then every edit with its whole note, from the
 *      message box's Send and New chat and from Mark up's own Send;
 *   5. a press on a ✍️ Mark up button while marking reaches it: Mark up is left, as the button says.
 *
 * Part 1 needs no server. The rest drives a build of this branch:
 *   npx next start -p 3149
 *   node tests/markup-words.mjs http://127.0.0.1:3149
 *
 * Covers: helper/server/markup.ts, helper/server/lanes.ts, src/features/markup/kept.ts, src/features/markup/store.ts, src/features/markup/MarkupLayer.tsx, src/features/agents/panel/MessageVoid.tsx
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const tryImport = async (p) => { try { return await import(p); } catch (e) { check(`${p} loads`, false, String(e?.message ?? e).split("\n")[0].slice(0, 160)); return null; } };

/* J's note on edit 1, whole (373 characters), and a longer one. */
const NOTE1 = "Make the edge of the coordinator panel sit on the same nebula not on its own section like the bottom \"add\" tab is, yo u should be able to see the same background as the board is on arond the cooradinator panels, its providing another rim over the green panel edge when it should sit directly on the nebula.";
const LONG = `${NOTE1} ${"and every word after it stays, ".repeat(60)}the end.`;

/* ------------------------------------------------------------ 1. the Helper keeps J's words whole */
const HL = await tryImport("../helper/server/lanes.ts");
const K = await tryImport("../src/features/markup/kept.ts");
if (HL) {
  const dir = mkdtempSync(join(tmpdir(), "markup-words-"));
  const file = join(dir, "console-presses.json");
  try {
    const words = `Line across "C14 🎛️ INPUTS2 ? All 1 min # 1/5 Runs …", "C14 🎛️ INPUTS2 ? All 1 min # 1/5 Runs …": "${LONG}"`;
    const pts = [[8, 966], [470, 1157]];
    const r = HL.pressLanes(file, { kind: "markup", format: 3, target: "coordinator", note: LONG, summary: `1. ${words}\nOrder: as listed.`, order: [1], edits: [{ n: 1, kind: "stroke", shape: "line", points: pts, targets: [], after: [], words, note: LONG }], missing: [] });
    const row = r.ok ? JSON.parse(readFileSync(file, "utf8")).at(-1) : null;
    check("1: an edit's line reaches the row whole, its last words and closing quote too", row?.edits?.[0]?.words === words, `${row?.edits?.[0]?.words?.length} of ${words.length}: …${row?.edits?.[0]?.words?.slice(-30)}`);
    check("1: an edit's note reaches the row whole", row?.edits?.[0]?.note === LONG, `${row?.edits?.[0]?.note?.length} of ${LONG.length}`);
    check("1: the press's own note and summary reach the row whole", row?.note === LONG && row?.summary === `1. ${words}\nOrder: as listed.`);
    const say = HL.pressLanes(file, { kind: "say", target: "local_c", text: LONG.repeat(4) });
    check("1: a typed message past 4000 characters is taken, whole", say.ok === true && JSON.parse(readFileSync(file, "utf8")).at(-1)?.text === LONG.repeat(4), say.ok ? "" : say.error);
    const ask = HL.pressLanes(file, { kind: "markup", format: 3, target: "local_c", ask: "new-chat", edits: [{ n: 1, kind: "stroke", shape: "circle", points: pts, targets: [], after: [], words: "Circle round nothing named" }], missing: [] });
    check("3: a mark-up pressed with New chat keeps that it asks for a new chat", ask.ok === true && JSON.parse(readFileSync(file, "utf8")).at(-1)?.ask === "new-chat");
    const plain = HL.pressLanes(file, { kind: "markup", format: 3, target: "local_c", ask: "anything else", edits: [{ n: 1, kind: "stroke", shape: "circle", points: pts, targets: [], after: [], words: "x" }], missing: [] });
    check("3: no other ask is kept", plain.ok === true && !("ask" in JSON.parse(readFileSync(file, "utf8")).at(-1)));
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
if (K) {
  const circle = { id: 7, note: LONG, after: [], kind: "stroke", shape: "circle", points: [[0, 0], [10, 0], [10, 10], [0, 0]], elements: [], near: [] };
  const bare = { id: 8, note: "", after: [], kind: "stroke", shape: "line", points: [[0, 0], [10, 10]], elements: [], near: [] };
  const p = K.pressOf([circle, bare], {}, "", "local_c", undefined, "new-chat");
  check("3: New chat's press is a mark-up of every edit, asking for a new chat, with no words needed", p.kind === "markup" && p.ask === "new-chat" && p.edits.length === 2 && p.note === undefined && p.edits[0].note === LONG);
  check("3: Send's press asks for nothing new", !("ask" in K.pressOf([circle], {}, "hi", "local_c")));
  const said = typeof K.sentWords === "function" ? K.sentWords([circle, bare], "") : "";
  check("4: what J reads back holds every edit with its whole note, and the order", said.includes(LONG) && /^1\. /.test(said) && /\n2\. Line across/.test(said) && /Order: as listed\.$/.test(said), said.slice(0, 80));
  check("4: his typed words come first", typeof K.sentWords === "function" && K.sentWords([bare], "  move it  ").startsWith("move it\n1. "));
}

/* ------------------------------------------------------------ 2 to 5. in the Builder */
const posts = [];
const errors = [];
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C14 = { id: uid(14), name: "Coordinator 14", kind: "coordinator", state: "work", lane: "coordinator-14", code: "INPUTS2", emoji: "🎛️", lastSeen: new Date().toISOString(), turns: 1, messages: [{ at: new Date().toISOString(), text: "Ready for your edits." }] };
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C14] }] };
async function standIn(ctx, origin) {
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") { const b = JSON.parse(r.request().postData() ?? "{}"); posts.push({ path: u.pathname, ...b }); return json({ ok: true, kind: b.kind, target: b.target, at: new Date().toISOString() }); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 404, headers: cors, body: "" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
}
async function dragTo(page, from, to) {
  await page.mouse.move(from[0], from[1]); await page.mouse.down();
  await page.mouse.move(to[0], to[1], { steps: 12 }); await page.waitForTimeout(60); await page.mouse.up(); await page.waitForTimeout(150);
}
const middle = (page, sel) => page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getBoundingClientRect().width > 0); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
/** Draw one line on the board, and give it a note through the list's "+ note". */
async function markOne(page, note) {
  await dragTo(page, [700, 420], [1000, 440]);
  await page.locator("[data-markup-row-note]").last().click();
  const box = page.locator("[data-markup-edit-note]");
  await box.fill(note);
  const kept = await box.inputValue();
  await box.press("Enter");
  return kept;
}
const saidLast = (page) => page.evaluate(() => [...document.querySelectorAll("[data-void-line='you'] [data-void-text]")].at(-1)?.textContent ?? "");

if (BASE) {
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
    await standIn(ctx, new URL(BASE).origin);
    await ctx.route("https://api.github.com/**", (r) => r.abort());
    const page = await ctx.newPage();
    page.setDefaultTimeout(120_000);
    page.on("pageerror", (e) => errors.push(e.message));
    await openBoard(page, BASE, "solface");
    await page.waitForTimeout(1500);

    /* 5. The top bar's ✍️ Mark up, pressed while marking, leaves Mark up. */
    await page.locator("[data-markup-button]").click();
    await page.locator("[data-void-input] [data-markup-bar]").waitFor({ timeout: 15000 }).catch(() => {});
    const at = await middle(page, "[data-markup-button]");
    if (at) await page.mouse.click(at[0], at[1]);
    await page.waitForTimeout(300);
    check("5: a press on the top bar's ✍️ Mark up while marking leaves Mark up", !!at && (await page.locator("[data-markup-layer]").count()) === 0);

    /* 2 and 3. A long note, kept whole; New chat with no typed words sends every mark. */
    await page.locator("[data-markup-button]").click();
    await page.locator("[data-void-input] [data-markup-bar]").waitFor({ timeout: 15000 }).catch(() => {});
    const kept = await markOne(page, LONG);
    check("2: the note box takes a long note whole", kept === LONG, `${kept.length} of ${LONG.length}`);
    await page.locator("[data-markup-close]").click();
    await page.waitForTimeout(300);
    if (!(await page.locator("[data-agents-docked]").count())) { await page.locator("[data-agents-button]").click(); await page.locator("[data-void-input]").waitFor({ timeout: 15000 }).catch(() => {}); }
    const nc = page.locator("[data-void-send='new-chat']");
    check("3: with marks waiting and no typed words, New chat can be pressed", (await page.locator("[data-void-text-input]").inputValue()) === "" && (await nc.isEnabled().catch(() => false)));
    posts.length = 0;
    await nc.click().catch(() => {});
    await page.waitForFunction(() => !document.querySelector("[data-void-chips]"), null, { timeout: 30000 }).catch(() => {});
    const asked = posts.filter((x) => x.path === "/lanes/press");
    check("3: New chat sends one mark-up asking for a new chat, with the mark and its whole note", asked.length === 1 && asked[0].kind === "markup" && asked[0].ask === "new-chat" && asked[0].edits?.length === 1 && asked[0].edits[0].note === LONG, JSON.stringify(asked.map((a) => ({ kind: a.kind, ask: a.ask, n: a.edits?.length, text: a.text?.slice(0, 40) }))));
    const read1 = await saidLast(page);
    check("4: the Agents panel shows the New chat send with the whole note", read1.includes(LONG), `${read1.length}: ${read1.slice(0, 60)}`);

    /* 4. Mark up's own Send shows there too, whole. */
    await page.locator("[data-markup-button]").click();
    await page.locator("[data-void-input] [data-markup-bar]").waitFor({ timeout: 15000 }).catch(() => {});
    const NOTE2 = `${NOTE1} (sent from the tool row)`;
    await markOne(page, NOTE2);
    posts.length = 0;
    await page.locator("[data-markup-send]").click();
    await page.waitForFunction(() => /Sent|Not saved/.test(document.querySelector("[data-markup-said]")?.textContent ?? ""), null, { timeout: 60000 }).catch(() => {});
    const row = posts.filter((x) => x.path === "/lanes/press" && x.kind === "markup");
    check("4: the tool row's Send goes with no typed words", row.length === 1 && row[0].edits?.[0]?.note === NOTE2 && row[0].note === undefined);
    await page.waitForTimeout(300);
    const read2 = await saidLast(page);
    check("4: and the Agents panel shows it, with the whole note", read2.includes(NOTE2), read2.slice(0, 60));
    await ctx.close();
  } finally { await browser.close(); }
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} else console.log("  --   no Builder URL: the Builder checks (2 to 5) did not run");

const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed} of ${results.length} ok`);
process.exit(failed ? 1 : 0);
