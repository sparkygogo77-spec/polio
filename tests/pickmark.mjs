#!/usr/bin/env node
/**
 * 🖍️ PICKMARK: BOARD EDITS MARKED ONE TO ONE, ONLY THE LATEST PICK BOX, AND SAVE CHANGES AS ONE PICTURE (J, 26 Nov
 * 2026; brief Pleo/handovers/open/pickmark-brief.md, his pictures handovers/open/pickmark/).
 *
 *   1. a question card from Questions & guides is picked onto the board; its parts know which chat asked;
 *   2. two clicks on two parts leave ONE pick box in the coordinator's line (the newest), with no "Let it go";
 *   3. a part dragged and a part deleted give two lines, each naming the chat that asked;
 *   4. Save changes (top bar, only there while something is changed) gives ONE line with ONE picture, the two lines
 *      folded into it, and the key goes away; nothing is sent and nothing opens on its own.
 * Real presses only (pick mode, clicks and a drag on the board's parts, Delete, the top bar's key).
 *
 *   npx next dev --webpack -p 3121
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/pickmark.mjs http://localhost:3121 [shots-dir]
 *
 * Covers: src/features/markup/boardEdits.ts, src/features/markup/SaveChanges.tsx, src/features/agents/clip/clip.ts, src/features/agents/coordpanel/LineQueue.tsx, src/features/studio/interface/pick/dissect.ts, src/features/markup/edits.ts
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3121").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k % 50), turns: 1, ...extra });
const C29 = row(29, "Coordinator 29", "work", { kind: "coordinator", lane: "coordinator-29", code: "C29", emoji: "🧭" });
const ASK = row(31, "ASK", "work", { code: "ASK", emoji: "🎯", runBy: C29.id, area: "Builder", note: "Asking.", steps: 20, budget: 120, contextPct: 10 });
const FEED = {
  decisions: [{
    id: "q-learn", order: 0, about: "ask", question: "Build the part that lets chats learn from your past answers?",
    what: "Every press, typed answer and highlight saved as one line.", why: "None of your saved answers are read back today.", how: "One lane after your pick.",
    options: [{ key: "record", label: "Record and read back", desc: "Nothing new on screen.", pick: true }, { key: "screen", label: "Also a new question screen", desc: "Bigger job." }, { key: "taste", label: "Weekly taste update only", desc: "Questions still do not learn." }],
    answer: "", answeredAt: "", asked: ago(5), by: ASK.id, askedBy: ASK.id, chat: ASK.id,
  }],
  merges: [], checks: [], iterations: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C29, ASK] }],
};

const posts = [];
const browser = await chromium.launch({ args: ["--no-sandbox"] });
let failed = "";
try {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  const origin = new URL(BASE).origin;
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") { posts.push(u.pathname); return json({ ok: true }); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const shoot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }).catch(() => {}); };
  const doc = () => page.evaluate(() => window.__studioHistory?.doc?.() ?? null);
  const kept = () => page.evaluate(() => { try { return JSON.parse(localStorage.getItem("polio.markup.kept.v1") ?? "{}"); } catch { return {}; } });
  const lines = async () => ((await kept()).edits ?? []).filter((e) => e.board === "line");

  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1200);
  if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
  await page.waitForSelector('[data-head-open="questions"]', { timeout: 30_000 });
  check("no Save changes key while nothing on the board is changed", (await page.locator("[data-save-changes]").count()) === 0);

  /* 1. The question card, picked onto the board. */
  await page.locator('[data-head-open="questions"]').first().click();
  await page.locator('[data-inbox-tab="questions"]').first().click().catch(() => {});
  await page.waitForSelector('[data-inbox-card="question"]', { timeout: 15_000 });
  await page.waitForTimeout(600);
  const rect = await page.evaluate(() => { const r = document.querySelector('[data-inbox-card="question"]').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await page.locator("[data-dissect-press]").click();
  const at = [rect.x + 6, rect.y + 6];
  await page.mouse.move(at[0], at[1], { steps: 4 });
  await page.waitForSelector("[data-dissect-outline]", { timeout: 8000 }).catch(() => {});
  for (let i = 0; i < 14; i++) {
    const same = await page.evaluate((r) => { const o = document.querySelector("[data-dissect-outline]")?.getBoundingClientRect(); return !!o && Math.abs(o.width - r.w) < 2 && Math.abs(o.height - r.h) < 2; }, rect);
    if (same) break;
    await page.keyboard.press("ArrowUp");
    await page.waitForTimeout(120);
  }
  await page.mouse.click(at[0], at[1]);
  await page.waitForFunction(() => (window.__studioHistory?.doc?.()?.nodes ?? []).some((x) => x.hooks?.["data-in"]), null, { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(2500);
  if (await page.locator("[data-dissect-press][data-on='1']").count()) await page.keyboard.press("Escape");
  /* The Questions & guides view stands over the board: closed, the board with the card on it is in view. */
  await page.locator('[data-head-open="questions"]').first().click().catch(() => {});
  await page.waitForTimeout(1200);
  const parts = ((await doc())?.nodes ?? []).filter((n) => n.hooks?.["data-in"]);
  check("the question card is on the board in parts", parts.length >= 3, `${parts.length} parts`);
  check("every part knows which chat asked and which question", parts.length > 0 && parts.every((p) => /ASK/.test(p.hooks["data-chat"] ?? "") && /Build the part/.test(p.hooks["data-question"] ?? "")), JSON.stringify(parts[0]?.hooks ?? {}).slice(0, 200));
  await shoot("1-card-on-board");

  /* Parts a click lands on: the topmost part at their middle, on screen. */
  const reach = () => page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll("[data-node-id]")) {
      const id = el.getAttribute("data-node-id");
      const n = (window.__studioHistory?.doc?.()?.nodes ?? []).find((x) => x.id === id);
      if (!n?.hooks?.["data-in"]) continue;
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      if (r.width < 12 || r.height < 8 || document.elementFromPoint(x, y)?.closest("[data-node-id]") !== el) continue;
      out.push({ id, name: n.hooks["data-name"], x, y, w: r.width, h: r.height });
    }
    return out;
  });
  let hit = await reach();
  check("parts of the card can be clicked on the board", hit.length >= 2, `${hit.length} reachable`);

  /* 2. Two clicks, one pick box. */
  /* The card lands with all its parts picked; a press on the empty board lets them go, as J does before he clicks one. */
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  await page.mouse.click(hit[0].x, hit[0].y);
  await page.waitForTimeout(900);
  await page.mouse.click(hit[1].x, hit[1].y);
  await page.waitForTimeout(1500);
  const picks = await page.evaluate(() => [...document.querySelectorAll("[data-clip-pick]")].map((e) => e.getAttribute("data-clip-pick")));
  check("each click is one pick, ticked into the message, the newest last", picks.length === 2 && picks[1] === hit[1].id, JSON.stringify(picks));
  /* 🖍️ PICKMARK 2: a pick is ticked by its click, so the click before stays as a kept picture; a press on a chip takes it off, with no card. */
  await page.locator("[data-clip-pick]").first().click();
  await page.waitForTimeout(300);
  check("a press on a pick's chip takes it off, with no card and no Let it go", (await page.locator("[data-line-card]").count()) === 0 && (await page.locator("[data-clip-drop]").count()) === 0 && (await page.locator("[data-clip-pick]").count()) === picks.length - 1);
  await shoot("2-one-pick-box");
  await page.keyboard.press("Escape");

  /* 3. A move and a delete: two lines, each naming the chat. */
  const a = hit[1];
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 20, a.y + 2, { steps: 5 });
  await page.mouse.move(a.x + 60, a.y + 4, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(900);
  let ls = await lines();
  check("a moved part is one line", ls.length === 1 && /^Moved /.test(ls[0]?.said ?? ""), ls.map((l) => l.said).join(" | "));
  check("the line names the chat and the question it reaches", /ASK's "/.test(ls[0]?.said ?? "") && /Build the part/.test(ls[0]?.said ?? ""), ls[0]?.said ?? "");
  check("Save changes is in the top bar now, with its count", (await page.locator("[data-save-changes='1']").count()) === 1);

  hit = await reach();
  const b = hit.find((p) => p.id !== a.id) ?? hit[0];
  await page.mouse.click(b.x, b.y);
  await page.waitForTimeout(300);
  await page.keyboard.press("Delete");
  await page.waitForTimeout(900);
  ls = await lines();
  const removed = ls.find((l) => /^Removed /.test(l.said ?? ""));
  check("a move and a delete give two lines", ls.length === 2 && !!removed, ls.map((l) => l.said).join(" | "));
  check("the delete's line names the chat too", /ASK's "/.test(removed?.said ?? ""), removed?.said ?? "");
  const count = await page.locator("[data-line-edits]").first().getAttribute("data-line-edits").catch(() => null);
  check("the coordinator's line counts both", count === "2", `${count}`);
  await page.locator("[data-line-edits]").first().hover();
  await page.waitForTimeout(400);
  const read = await page.locator("[data-note-said]").allTextContents();
  check("each line can be read there, in words", read.length === 2 && read.some((t) => /^Moved .*ASK's/.test(t)) && read.some((t) => /^Removed .*ASK's/.test(t)), read.join(" | "));
  await shoot("3-two-lines");

  /* 4. Save changes: one line, one picture. */
  await page.locator("[data-save-changes]").click();
  await page.waitForFunction(() => { try { return (JSON.parse(localStorage.getItem("polio.markup.kept.v1") ?? "{}").edits ?? []).some((e) => e.board === "saved"); } catch { return false; } }, null, { timeout: 40_000 }).catch(() => {});
  await page.waitForTimeout(800);
  const k = await kept();
  const saved = (k.edits ?? []).filter((e) => e.board === "saved");
  const pic = saved[0] ? k.pics?.[saved[0].id]?.picture : null;
  check("Save changes gives one line, the two folded into it", (k.edits ?? []).length === 1 && saved.length === 1 && /1\. /.test(saved[0].said) && /2\. /.test(saved[0].said) && /Moved /.test(saved[0].said) && /Removed /.test(saved[0].said), (k.edits ?? []).map((e) => e.said).join(" || "));
  check("that line carries one picture", !!pic && pic.data.length > 2000, pic ? `${pic.mime}, ${pic.data.length} chars; missing: ${(k.pics[saved[0].id].missing ?? []).join("; ")}` : "none");
  const size = pic ? await page.evaluate((p) => new Promise((done) => { const i = new Image(); i.onload = () => done({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => done(null); i.src = `data:${p.mime};base64,${p.data}`; }), pic) : null;
  check("the picture is a real picture of the board", !!size && size.w > 300 && size.h > 100, JSON.stringify(size));
  if (SHOTS && pic) { const { writeFileSync } = await import("node:fs"); writeFileSync(`${SHOTS}/4-saved-picture.jpg`, Buffer.from(pic.data, "base64")); }
  await page.waitForTimeout(600);
  check("the Save changes key is gone again, and the lines stay folded", (await page.locator("[data-save-changes]").count()) === 0 && (await lines()).length === 0);
  check("one line is left in the coordinator's line", (await page.locator("[data-line-edits]").first().getAttribute("data-line-edits").catch(() => null)) === "1");
  await shoot("4-saved-line");
  check("nothing was sent on its own", posts.length === 0, posts.join());
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  failed = String(e?.stack ?? e);
} finally {
  await browser.close();
}
if (failed) { console.log(` FAIL  the run stopped: ${failed}`); results.push(false); }
const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad} of ${results.length} passed`);
process.exit(bad ? 1 : 0);
