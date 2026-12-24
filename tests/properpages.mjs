/**
 * 📑 PROPERPAGES in the Builder: the docked coordinator panel's five pages (chats, notes, questions, start, usage) with
 * a stand-in Helper. Each key is a thumbnail and opens one page alone; a question is answered in place; any page hides
 * and comes back, kept over a reload; the four looks of the keys; no key lies over a page at three window widths.
 *
 *   node tests/properpages.mjs [url] [shots folder]
 * Covers: src/features/agents/cpages/PageKeys.tsx, src/features/agents/cpages/store.ts, src/features/agents/cpages/pages.ts,
 *   src/features/agents/cpages/NotesPage.tsx, src/features/agents/cpages/QuestionsPage.tsx, src/features/agents/cpages/UsagePage.tsx
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";
import { CPAGE_PANELS, describe, overlaps, panelBoxes } from "./lib/no-overlap.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3765").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
const HELPER = "http://127.0.0.1:47821";
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, code: name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(k % 9), turns: 1, ...extra });
const C = row(84, "C84", "work", { kind: "coordinator", lane: "coordinator-84", emoji: "🧭", name: "Coordinator 84" });
const chats = [row(31, "NOTES5", "work", { emoji: "📝", runBy: C.id }), row(32, "SANDFIX3", "work", { emoji: "🧱", runBy: C.id })];
const prepared = ["PANEA", "PANEB", "RESEARCHX", ...Array.from({ length: 17 }, (_, i) => `JOB${i + 1}`)].map((c, i) => ({ id: `pending:${c}`, code: c, emoji: ["🎛", "🎯", "🔭"][i] ?? "🧩", state: "work", kind: "lane", runBy: C.id, title: `Job ${c}`, kit: i === 2 ? "research-lane" : "builder-lane", model: i === 2 ? "Sonnet 5.5" : "Opus 5.5" }));
const q = (k, about, question, options, m) => ({ id: `q${k}`, order: k, about: uid(about), question, why: "It decides what is built next.", options: options.map((label, i) => ({ key: "ABCD"[i], label, desc: "", picture: "", pick: i === 0 })), answer: "", asked: ago(m) });
const FEED = { checks: [], iterations: [], questions: [],
  decisions: [q(1, 31, "How long should a note stay after its chat answered?", ["A day", "Until you drop it", "An hour", "Never"], 4), q(2, 32, "Which ground does the sandbox open on?", ["Grass", "Stone", "Sand", "The last one"], 22)],
  merges: [],
  coordinators: [{ id: C.id, name: "Coordinator 84", chats: [C, ...chats, ...prepared] }] };
const now = Date.now();
const steps = (k) => Array.from({ length: 24 }, (_, i) => ({ at: now - (24 - i) * 90_000, tokens: 40_000 + ((i * k * 7919) % 30_000), out: 600, kind: i % 4 ? "tool" : "think", what: i === 23 ? "Bash: Merge NOTES5 into the base" : "Read: lanes.json", turn: 1 + Math.floor(i / 8) }));
const turns = [1, 2, 3].map((n) => ({ n, at: now - (24 - (n - 1) * 8) * 90_000, by: "J", tokens: 300_000, steps: 8 }));
const TOKENS = { ok: true, now, chats: [C, ...chats].map((c, k) => ({ id: c.id, total: 0, out: 0, at: now, turns, steps: steps(k + 1),
  ...(c === C ? { plan: { at: now - 60_000, done: false, items: [
    { content: "Read the handover and J's notes", status: "completed" },
    { content: "Start NOTES5 and SANDFIX3 as one chat each", status: "completed" },
    { content: "Pack the panel jobs two to a chat", status: "in_progress" },
    { content: "Live check after the merge", status: "pending" },
  ] } } : {}) })) };

const NOTES = [["make the question cards as small as the chat panes", 31, 50], ["the map should open beside the sandbox, not over it", 32, 31], ["put my start cards on their own page", 84, 12], ["hide what I do not use", 84, 3]].map(([text, k, m], i) => ({ id: `n${i}`, at: ago(m), text, to: { id: uid(k), label: k === 84 ? "C84" : k === 31 ? "NOTES5" : "SANDFIX3" } }));

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 });
const origin = new URL(BASE).origin;
const posts = [];
await ctx.route(`${HELPER}/**`, (r) => {
  const u = new URL(r.request().url()), method = r.request().method();
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };
  const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes/agent-chats") return json({ ok: true, now: Date.now(), chats: [{ id: "claude:x1", app: "claude", title: "A chat", state: "done", startedBy: "app", at: Date.now(), startedAt: Date.now(), readable: true }] });
  if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
  if (u.pathname === "/lanes/tokens") return json(TOKENS);
  if (method === "POST") { posts.push({ path: u.pathname, ...JSON.parse(r.request().postData() ?? "{}") }); return json({ ok: true, at: new Date().toISOString() }); }
  if (u.pathname.endsWith("/coordinator-misses.json")) return json({ list: [{ code: "C84", model: "Opus 5.5 high", missed: ["locks", "3D documents"] }] });
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
  return json({ ok: false });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
await ctx.route("**/api/lanes/tokens", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(TOKENS) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript((NOTES) => { try { localStorage.setItem("polio.helper.seen", "1"); if (!localStorage.getItem("polio.sentNotes.v1")) localStorage.setItem("polio.sentNotes.v1", JSON.stringify(NOTES)); localStorage.setItem("polio.queue.modelChips", JSON.stringify(["Opus 5.5", "Sonnet 5.5"])); } catch {} }, NOTES);
const page = await ctx.newPage();
page.setDefaultTimeout(180_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 180_000 });
  await page.locator("[data-agents-key]").first().click();
  await page.locator("[data-agents-left] [data-terminal-line]").waitFor({ timeout: 180_000 });
  await page.locator("[data-agents-left] [data-cpage-key]").first().waitFor({ timeout: 180_000 });
  await page.waitForTimeout(1500);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/panel.png` });

  const L = "[data-agents-left] ", shut = async () => { await page.mouse.move(1200, 500); await page.waitForTimeout(250); };
  const go = async (id) => { await page.locator(L + `[data-cpage-key="${id}"]`).click(); await page.waitForTimeout(250); };
  const only = () => page.evaluate(() => { const b = document.querySelector("[data-agents-left] [data-manager-column-body]"); const on = (s) => b.querySelectorAll(s).length; return { pages: [...b.querySelectorAll("[data-cpage-page]")].map((e) => e.dataset.cpagePage).join(), start: on("[data-start-page]"), panes: on("[data-manager-pane]"), graph: document.querySelectorAll("[data-agents-left] [data-column-graph]").length }; });
  const open = () => page.locator(L + "[data-cpages]").getAttribute("data-cpage-open");

  const keys = await page.$$eval(L + "[data-cpage-key]", (els) => els.map((e) => [e.dataset.cpageKey, !!e.querySelector("svg, i"), e.querySelector("[data-cpage-count]")?.textContent ?? ""]));
  check("six keys, each with a drawn thumbnail", keys.map((k) => k[0]).join() === "chats,agents,notes,questions,start,usage" && keys.every((k) => k[1]), JSON.stringify(keys));
  check("the counts are the real ones", ((n) => n.chats === "2" && n.notes === "4" && n.questions === "2" && n.start === "20")(Object.fromEntries(keys.map((k) => [k[0], k[2]]))), JSON.stringify(keys));
  const c0 = await only();
  check("Chats: only the panes", c0.panes === 2 && !c0.pages && !c0.start && !c0.graph, JSON.stringify(c0));
  await go("notes");
  const c1 = await only();
  check("Notes: only the notes", c1.pages === "notes" && !c1.panes && !c1.start && !c1.graph, JSON.stringify(c1));
  /* The page opens on Messages; the rows, with their × and tags, are under Library. */
  await page.locator(L + '[data-notes-tab="1"]').click();
  const first = await page.locator(L + "[data-cpage-note]").first().innerText();
  check("the newest note is on top with its number and chat", /N4/.test(first) && /hide what I do not use/.test(first) && /C84/.test(first), first);
  await page.locator(L + '[data-cpage-note-drop="n3"]').click();
  check("× drops a note", (await page.locator(L + "[data-cpage-note]").count()) === 3 && !(await page.evaluate(() => localStorage.getItem("polio.sentNotes.v1"))).includes("hide what I"));
  await go("questions");
  const c2 = await only();
  check("Questions: only the questions", c2.pages === "questions" && !c2.panes && !c2.graph, JSON.stringify(c2));
  const tall = await page.$$eval(L + "[data-cpage-ask]", (els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
  check("a shut question is as small as a chat pane", tall.length === 2 && tall.every((h) => h <= 66), JSON.stringify(tall));
  await page.locator(L + "[data-cpage-ask] > button").first().click();
  check("it opens in place, one at a time", (await page.locator(L + "[data-cpage-answers]").count()) === 1);
  if (SHOTS) await page.locator("[data-agents-left]").first().screenshot({ path: SHOTS + "/questions.png" });
  await page.locator(L + '[data-cpage-option="B"]').click();
  await page.locator(L + "[data-cpage-send]").click();
  await page.waitForTimeout(400);
  const answer = posts.find((p) => p.path === "/lanes/answer");
  check("Send answers that question with the pick", answer?.id === "q1" && answer?.answer === "B", JSON.stringify(answer));
  await go("start");
  const c3 = await only();
  check("Start: only the Start page", c3.start === 1 && !c3.panes && !c3.pages, JSON.stringify(c3));
  await page.locator("[data-queue-swap]").click();
  check("the top line's key and the page keys agree", (await open()) === "chats" && (await only()).panes === 2);
  await go("usage");
  const c4 = await only();
  check("Usage: the chart and one row a chat", c4.pages === "usage" && c4.graph === 1 && !c4.panes && (await page.locator(L + "[data-cpage-usage]").count()) === 3, `${JSON.stringify(c4)} rows ${await page.locator(L + "[data-cpage-usage]").count()}`);

  await page.locator(L + '[data-cpage-key="usage"]').hover();
  await page.locator(L + '[data-cpage-hide="usage"]').click();
  check("× hides the page in view and the first one left opens", (await page.locator(L + '[data-cpage-key="usage"]').count()) === 0 && (await open()) === "chats");
  await page.reload();
  await page.locator(L + "[data-cpage-key]").first().waitFor({ timeout: 180_000 }).catch(async () => { await page.locator("[data-agents-key]").first().click(); await page.locator(L + "[data-cpage-key]").first().waitFor(); });
  await page.waitForTimeout(1500);
  check("it stays hidden after a reload", (await page.locator(L + '[data-cpage-key="usage"]').count()) === 0);
  await page.locator(L + "[data-cpage-more]").click();
  await page.locator(L + '[data-cpage-show="usage"]').click();
  check("⋯ brings it back", (await page.locator(L + '[data-cpage-key="usage"]').count()) === 1);

  for (const look of (process.env.LOOKS ?? "side,line,home,rowline,slim,grow,flatglow,flatbar,flatname,flattint,row,flat").split(",")) {
    if (!(await page.locator(L + "[data-cpage-tray]").count())) await page.locator(L + "[data-cpage-more]").click();
    await page.locator(L + `[data-cpage-look="${look}"]`).click();
    await page.locator(L + "[data-cpage-more]").click();
    const n = await page.locator(L + "[data-cpage-key]").count();
    const cut = await page.$$eval(L + "[data-cpage-key] .truncate", (els) => els.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
    check(`look ${look}: every name reads whole`, !cut.length, cut.join());
    check(`look ${look}: all six pages are there`, n === 6 && (await page.locator(L + `[data-cpages="${look}"]`).count()) === 1, String(n));
    if (look !== "home") await go("chats");
    await shut();
    if (SHOTS) await page.locator("[data-agents-left]").first().screenshot({ path: `${SHOTS}/look-${look}.png` });
    await go("notes");
    check(`look ${look}: a key opens its page`, (await only()).pages === "notes");
    for (const w of [1100, 1500, 1900]) {
      await page.setViewportSize({ width: w, height: 950 });
      await page.waitForTimeout(350);
      /* A page longer than its room scrolls: at its end, all of it must stand clear of the message line. */
      await page.evaluate(() => { const b = document.querySelector("[data-agents-left] [data-manager-column-body]"); b.scrollTop = b.scrollHeight; });
      const top = await page.evaluate(() => document.querySelector("[data-agents-left] [data-manager-column-body]").getBoundingClientRect().top);
      /* What is scrolled away above the page's own window is not drawn, so it lies over nothing. */
      const seen = (b) => (b.name === "page" && b.y < top ? { ...b, y: top, h: b.h - (top - b.y) } : b);
      const boxes = (await panelBoxes(page, CPAGE_PANELS)).map(seen), bad = overlaps(boxes);
      const out = await page.$$eval(L + "[data-cpages] *", (els) => els.filter((e) => e.scrollWidth - e.clientWidth > 2 && getComputedStyle(e).overflowX === "visible" && e.clientWidth > 0).map((e) => `${e.tagName}${JSON.stringify(e.dataset)} ${e.textContent.slice(0, 20)} +${e.scrollWidth - e.clientWidth}px`).slice(0, 4));
      check(`look ${look} at ${w}: nothing lies over anything or runs out`, boxes.length >= 3 && !bad.length && !out.length, describe(bad) + " " + out.join());
    }
    await page.setViewportSize({ width: 1500, height: 950 });
    if (look === "home") await page.locator(L + "[data-cpage-home]").click(); else await go("chats");
  }
  check("no page errors", errors.length === 0, errors.join(" | ").slice(0, 300));
} catch (e) { check("ran to the end", false, e.message.slice(0, 500)); if (SHOTS) await page.screenshot({ path: SHOTS + "/failed.png" }).catch(() => {}); }
await browser.close();
console.log(results.filter(Boolean).length + "/" + results.length + " passed");
process.exit(results.every(Boolean) ? 0 : 1);
