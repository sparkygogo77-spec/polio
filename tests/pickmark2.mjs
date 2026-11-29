#!/usr/bin/env node
/**
 * 🖍️ PICKMARK 2: THE REAL PARTS, WORDS EDITED IN PLACE, ONE PRESS PICKS, A PICTURE STARTS A NEW PROMPT LINE (J, 26 Nov
 * 2026; brief Pleo/handovers/open/pickmark2-brief.md).
 *
 *   1. one press on a part ticks it into the message: its chip is there, ticked, and no card opens; a press on
 *      the chip takes it off;
 *   2. words typed, then a second picture: the words fold into a line of their own with the first picture, the
 *      box is empty, and the new picture starts the next line;
 *   3. a part dragged moves the real thing: the piece's own picture is made again with that part moved, and after
 *      a reload the part and the picture are as he left them;
 *   4. a double-click on a part that is words opens them in place; Enter keeps them, the piece shows them marked
 *      "edited", and the coordinator's line says what they were and are.
 * Real presses only.
 *
 *   npx next dev --webpack -p 3121
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/pickmark2.mjs http://localhost:3121 [shots-dir]
 *
 * Covers: src/features/studio/interface/pick/realParts.ts, src/features/studio/interface/pick/reflow.ts, src/features/studio/interface/pick/PartWords.tsx, src/features/agents/clip/clip.ts, src/features/agents/coordpanel/LineQueue.tsx, src/features/agents/panel/MessageVoid.tsx, src/features/markup/boardEdits.ts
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

  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  const parked = () => page.evaluate(() => { try { const j = JSON.parse(localStorage.getItem("polio.park.v1") ?? "[]"); return Array.isArray(j) ? j : j.items ?? []; } catch { return []; } });
  const shotNode = async () => ((await doc())?.nodes ?? []).find((n) => n.hooks?.["data-pick-key"]);
  const flowText = (id) => page.evaluate(async (nodeId) => {
    const img = document.querySelector(`[data-node-id="${nodeId}"] img`);
    if (!img) return "";
    try { return await (await fetch(img.currentSrc || img.src)).text(); } catch { return ""; }
  }, id);

  /* 1. One press picks. */
  const byName = (re) => hit.find((p) => re.test(p.name ?? ""));
  const what = byName(/^What$/) ?? hit[0], why = byName(/^Why$/) ?? hit[1], q = byName(/^Question$/) ?? hit[2];
  await page.mouse.click(what.x, what.y);
  await page.waitForTimeout(1500);
  let chips = await page.evaluate(() => [...document.querySelectorAll("[data-clip-pick]")].map((e) => ({ id: e.getAttribute("data-clip-pick"), on: e.hasAttribute("data-clip-on") })));
  check("one press on a part ticks it into the message", chips.length === 1 && chips[0].id === what.id && chips[0].on, JSON.stringify(chips));
  check("no card or menu opened", (await page.locator("[data-line-card]").count()) === 0);
  await page.locator("[data-clip-pick]").first().click();
  await page.waitForTimeout(300);
  check("a press on its chip takes it off, still with no card", (await page.locator("[data-clip-pick]").count()) === 0 && (await page.locator("[data-line-card]").count()) === 0);

  /* 2. Words, then a second picture: a folded line. */
  /* Two parts well apart: a picked part's frame reaches a little over the thin rows beside it. */
  const small = hit.filter((p) => p.h < 80);
  const first = small.find((p) => p.y > what.y + 90) ?? hit[3];
  const howPart = small.find((p) => p.y > first.y + 50) ?? hit[4];
  await page.mouse.click(first.x, first.y);
  await page.waitForTimeout(1500);
  await page.locator("[data-terminal-line]").first().click();
  await page.keyboard.type("make this row taller");
  await page.waitForTimeout(200);
  await page.mouse.click(howPart.x, howPart.y);
  await page.waitForTimeout(1800);
  const folded = (await parked()).filter((p) => p.line);
  check("the typed words folded into a line of their own, with the first picture", folded.length === 1 && folded[0].text === "make this row taller" && folded[0].pictures.length === 1, JSON.stringify(folded.map((l) => ({ t: l.text, p: l.pictures.length }))));
  check("the box is empty for the next line", (await page.locator("[data-terminal-line]").first().inputValue()) === "");
  chips = await page.evaluate(() => [...document.querySelectorAll("[data-clip-pick]")].map((e) => e.getAttribute("data-clip-pick")));
  check("the new picture starts the next line", chips.length === 1 && chips[0] === howPart.id, JSON.stringify(chips));
  await shoot("2-folded-line");

  /* 3. A drag moves the real thing, and it stays. */
  await page.keyboard.press("Escape");
  const before = await shotNode();
  const beforeFile = await flowText(before.id);
  await page.mouse.move(q.x - q.w / 2 + 40, q.y);
  await page.mouse.down();
  await page.mouse.move(q.x - q.w / 2 + 60, q.y + 10, { steps: 5 });
  await page.mouse.move(q.x - q.w / 2 + 100, q.y + 40, { steps: 8 });
  await page.mouse.up();
  await page.waitForFunction((id) => { const n = (window.__studioHistory?.doc?.()?.nodes ?? []).find((x) => x.hooks?.["data-pick-key"]); return /"dx":|"gone":true/.test(n?.hooks?.["data-dress"] ?? "") && n?.picture?.id !== id; }, before.picture?.id, { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(800);
  const after = await shotNode();
  const moved = ((await doc())?.nodes ?? []).find((n) => n.id === q.id);
  /* 🧲 DRAGIMG: a part with its own pixels draws them where it went, and the piece is made again without it ("gone"); one without them is moved inside the piece ("dx"). */
  const carries = !!moved?.own && moved?.picture?.id === moved?.own?.id;
  check("the dragged part moved the real thing: the piece is made again with it moved", (carries ? /"gone":true/ : /"dx":/).test(after?.hooks?.["data-dress"] ?? "") && after?.picture?.id !== before.picture?.id, `${(after?.hooks?.["data-dress"] ?? "").slice(0, 160)}`);
  const afterFile = await flowText(after.id);
  check("the piece's own picture has the part's element moved", (carries ? /visibility:\s*hidden/ : /translate\(/).test(afterFile) && afterFile !== beforeFile, `${afterFile.length} chars`);
  await shoot("3-real-part-moved");
  await page.waitForTimeout(1500);
  await page.reload();
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  await page.waitForFunction(() => (window.__studioHistory?.doc?.()?.nodes ?? []).some((x) => x.hooks?.["data-pick-key"]), null, { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const again = await shotNode();
  const movedAgain = ((await doc())?.nodes ?? []).find((n) => n.id === q.id);
  check("after a reload the part is where he left it", !!movedAgain && movedAgain.x === moved.x && movedAgain.y === moved.y, `${movedAgain?.x},${movedAgain?.y} vs ${moved?.x},${moved?.y}`);
  check("…and the piece's picture is still the one with it moved", again?.picture?.id === after.picture?.id && (carries ? movedAgain?.picture?.id === moved?.own?.id : /translate\(/.test(await flowText(again.id))), `${again?.picture?.id} vs ${after.picture?.id}`);
  await shoot("3b-after-reload");

  /* 4. Words edited in place. */
  hit = await reach();
  const how = hit.find((p) => /^How$/.test(p.name ?? "")) ?? hit.find((p) => p.id !== q.id);
  await page.mouse.dblclick(how.x, how.y);
  await page.waitForSelector("[data-part-words]", { timeout: 8000 }).catch(() => {});
  const opened = await page.locator("[data-part-words]").count();
  const had = opened ? await page.locator("[data-part-words]").inputValue() : "";
  check("a double-click on a part that is words opens them in place", opened === 1 && had.length > 0, had);
  await page.keyboard.press("Control+a");
  await page.keyboard.type("Two lanes, after your pick.");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => /"edited":true/.test((window.__studioHistory?.doc?.()?.nodes ?? []).find((x) => x.hooks?.["data-pick-key"])?.hooks?.["data-dress"] ?? ""), null, { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(800);
  const worded = ((await doc())?.nodes ?? []).find((n) => n.id === how.id);
  check("the part keeps the new words and what they were", worded?.hooks?.["data-text"] === "Two lanes, after your pick." && worded?.hooks?.["data-text-was"] === had, JSON.stringify({ t: worded?.hooks?.["data-text"], w: worded?.hooks?.["data-text-was"] }));
  const file = await flowText((await shotNode()).id);
  check("the piece shows them, marked as edited", /Two lanes, after your pick\./.test(file) && /data-edit-mark/.test(file));
  const keptNow = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem("polio.markup.kept.v1") ?? "{}").edits ?? []; } catch { return []; } });
  const said = keptNow.map((e) => e.said ?? "").join(" | ");
  check("the coordinator's line says what the words were and are", /Two lanes, after your pick\./.test(said) && said.includes(`from "${had}"`), said.slice(0, 400));
  check("…and the moved part is a line too, with how far", /Moved .*ASK's "Question" \d+ px/.test(said), said.slice(0, 300));
  await shoot("4-words-edited");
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
