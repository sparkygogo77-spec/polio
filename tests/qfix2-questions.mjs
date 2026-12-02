#!/usr/bin/env node
/**
 * ❓ QFIX2 (J, 2 Dec 03:14-03:20, the C-Panel's "To look at" boxes): "every one i hover over changes my answer and
 * clicking does nothing … too many options … i can only select one"; "sort by most recent chat"; "i cant see the
 * entirety of the pane because of the growing prompt"; "it should be a scrap all"; "provided my answers here already".
 *
 *   npx next dev --webpack -p 3344
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/qfix2-questions.mjs http://localhost:3344
 *
 * Fixture feed only; every Helper call is answered inside the test (nothing reaches J's Helper). Red on base, green on
 * the branch. Covers: src/features/agents/panel/QuestionStack.tsx, src/features/agents/AgentsManager.tsx (stack
 * onAnswer / onScrap, chatOver, footWatch), src/features/agents/feed.ts (answeredHere, the fold), src/features/hub/askState.ts.
 */
import { existsSync, mkdirSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://localhost:3344").replace(/\/$/, "");
const SHOTS = process.env.QFIX2_SHOTS ?? "";
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const ago = (min) => new Date(Date.now() - min * 60_000).toISOString();
const uid = (n) => `local_${String(n).padStart(8, "0")}-aaaa-4bbb-8ccc-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C32 = row(32, "Coordinator 32", "work", { kind: "coordinator", lane: "coordinator-32", code: "C32", seat: "green" });
const LAB = row(41, "Linelab", "need", { code: "LINELAB", emoji: "📐", runBy: C32.id, area: "Builder" });
const opt = (k, pre) => ({ key: k, label: `Design ${k}`, picture: `pics/${pre}-${k}.svg` });
const FEED = {
  decisions: [],
  iterations: [
    { id: "lab-mid", lane: "linelab", title: "Line colours", at: ago(10), options: ["A", "B", "C", "D"].map((k) => opt(k, "colour")) },
    { id: "lab-new", lane: "linelab", title: "Line designs", at: ago(5), options: ["A", "B", "C", "D", "E", "F"].map((k) => opt(k, "design")) },
    { id: "lab-picked", lane: "linelab", title: "Line widths", at: ago(40), options: ["A", "B", "C", "D"].map((k) => opt(k, "width")) },
    { id: "lab-part", lane: "linelab", title: "Line ends", at: ago(30), options: ["A", "B", "C", "D"].map((k) => opt(k, "width")) },
  ],
  merges: [], checks: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C32, LAB] }],
};
const svg = (name, k) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="${name === "design" ? "#2456d6" : name === "colour" ? "#1f9d55" : "#9d1f55"}"/><text x="600" y="460" font-size="220" text-anchor="middle" fill="#fff">${k}</text></svg>`;

const { chromium } = await import("playwright-core");
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [], posts = [];
try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 } });
  const file = (r) => { const m = new URL(r.request().url()).pathname.match(/\/(\w+)-(\w+)\.svg$/) ?? []; return r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg(m[1], m[2]) }); };
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname.startsWith("/lanes/file/")) return file(r);
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") { try { posts.push({ path: u.pathname, ...JSON.parse(r.request().postData() ?? "{}") }); } catch { /* not JSON */ } return json({ ok: true, at: Date.now() }); }
    /* An old Helper: it never folds J's presses in, so the rounds always come back unchosen. */
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  });
  await ctx.route("**/api/lanes/file/**", file);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  /* J picked B on "Line widths" 20 minutes ago (the verdict buttons), before this visit. */
  const picked = { "lab-picked": { A: { level: "bad", words: "", at: ago(20) }, B: { level: "pick", words: "", at: ago(20) }, C: { level: "again", words: "", at: ago(20) }, D: { level: "bad", words: "", at: ago(20) } }, "lab-part": { A: { level: "pick", words: "", at: ago(3) }, C: { level: "bad", words: "", at: ago(3) } } };
  await ctx.addInitScript((picked) => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.removeItem("polio.manager.questionSort"); localStorage.removeItem("polio.asks.answered"); localStorage.setItem("polio.verdicts", JSON.stringify(picked)); } catch {} }, picked);
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(60_000);
  await page.goto(`${BASE}/builder`, { waitUntil: "load" });
  await page.locator("[data-agents-key]").waitFor({ timeout: 90_000 });
  await page.locator("[data-agents-key]").click();
  const L = "[data-agents-left]";
  await page.waitForSelector(`${L} [data-manager-column-body]`, { timeout: 30_000 });
  await page.waitForTimeout(800);
  await page.locator(`${L} [data-manager-pane]`).filter({ hasText: "LINELAB" }).locator("[data-manager-cube]").first().evaluate((e) => e.click());
  await page.waitForSelector(`${L} [data-question-stack]`, { timeout: 10_000 }).catch(() => {});
  const NEW = `${L} [data-qbox="lab-new"]`;

  const ids = await page.evaluate((L) => [...document.querySelectorAll(`${L} [data-qbox]`)].map((b) => b.getAttribute("data-qbox")), L);
  check("1. newest first (designs 5 min, colours 10 min)", ids.indexOf("lab-new") === 0 && ids.indexOf("lab-mid") === 1, ids.join());
  check("2. a round whose every take J judged is gone (old Helper)", !ids.includes("lab-picked"), ids.join());
  const shown = await page.locator(`${NEW} [data-qbox-option]`).count();
  check("3. at most 4 options show; the rest under More (2)", shown === 4 && (await page.locator(`${NEW} [data-qbox-more="2"]`).count()) === 1, `shown ${shown}`);

  // Item 10: a round opened from its box fills the centre with a solid view.
  await page.locator(`${NEW} [data-qbox-open-cube]`).click();
  await page.waitForSelector("[data-board-stage]", { timeout: 10_000 }).catch(() => {});
  const stage = await page.evaluate(() => { const el = document.querySelector("[data-board-stage]"); if (!el) return null; const cs = getComputedStyle(el); return { bg: cs.backgroundImage !== "none" || !["rgba(0, 0, 0, 0)", "transparent"].includes(cs.backgroundColor), image: cs.backgroundImage.slice(0, 30), colour: cs.backgroundColor }; });
  check("13. the opened round's view is solid (nothing behind shows through)", stage?.bg === true, JSON.stringify(stage));
  await page.locator(`${NEW} [data-qbox-open-cube]`).click();
  await page.waitForTimeout(400);

  // Hover never changes the answer.
  const sendBtn = page.locator(`${NEW} [data-qbox-choose]`);
  const before = (await sendBtn.textContent())?.trim();
  await page.locator(`${NEW} [data-qbox-option="C"]`).hover();
  await page.waitForTimeout(300);
  await page.locator(`${NEW} [data-qbox-option="B"]`).hover();
  await page.waitForTimeout(300);
  const after = (await sendBtn.textContent())?.trim();
  check("4. pointing at options leaves the answer as it was", before === after && !/[A-F]$/.test(after ?? ""), `${before} → ${after}`);

  // A press on B (its row) and on D (its picture) picks both.
  await page.locator(`${NEW} [data-qbox-option="B"]`).click();
  await page.locator(`${NEW} [data-qbox-option="D"] [data-qbox-thumb], ${NEW} [data-qbox-option="D"]`).first().click();
  await page.mouse.move(1400, 1100);
  const picks = await page.locator(NEW).getAttribute("data-qbox-picks");
  check("5. pressing B and D picks both", picks === "B,D", String(picks));
  if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.locator(`${L} [data-question-stack]`).screenshot({ path: `${SHOTS}/picked-b-d.png` }); }
  await sendBtn.click();
  await page.waitForTimeout(1200);
  const choose = posts.find((p) => p.kind === "choose" && p.target === "lab-new");
  check("6. Send posts one answer \"B, D\"", choose?.option === "B, D", JSON.stringify(posts.slice(-2)));
  check("7. the answered round leaves at once", (await page.locator(NEW).count()) === 0);

  // Scrap all.
  const MID = `${L} [data-qbox="lab-mid"]`;
  await page.locator(`${MID} [data-qbox-scrap]`).click();
  await page.locator(`${MID} [data-qbox-scrap-why]`).fill("too dark");
  if (SHOTS) await page.locator(`${L} [data-question-stack]`).screenshot({ path: `${SHOTS}/scrap-all.png` });
  await page.locator(`${MID} [data-qbox-scrap-send]`).click();
  await page.waitForTimeout(1200);
  const note = posts.find((p) => p.kind === "note" && p.target === "lab-mid");
  check("8. Scrap all sends \"none of these, try again\" with the why", /none of these, try again: too dark/.test(note?.text ?? "") && posts.some((p) => p.kind === "choose" && p.target === "lab-mid" && p.option === "none"), JSON.stringify(posts.slice(-2)));
  check("9. the scrapped round leaves", (await page.locator(MID).count()) === 0);

  // Item 8: a part-judged round shows its judgements; Mark answered closes it.
  const PART = `${L} [data-qbox="lab-part"]`;
  const part = await page.evaluate((P) => { const b = document.querySelector(P); return b ? { count: b.querySelector("[data-qbox-judged-count]")?.getAttribute("data-qbox-judged-count"), marks: [...b.querySelectorAll("[data-qbox-judged]")].map((x) => `${x.closest("[data-qbox-option]")?.getAttribute("data-qbox-option")}=${x.getAttribute("data-qbox-judged")}`).join() } : null; }, PART);
  check("11. a part-judged round shows 2 of 4 judged, A Pick and C Bad", part?.count === "2/4" && part?.marks === "A=pick,C=bad", JSON.stringify(part));
  if (SHOTS) await page.locator(PART).screenshot({ path: `${SHOTS}/judged-2-of-4.png` });
  await page.locator(`${PART} [data-qbox-mark]`).click();
  await page.waitForTimeout(1200);
  check("12. Mark answered tells its chat and closes it", posts.some((p) => p.kind === "note" && p.target === "lab-part" && /marked/.test(p.text)) && (await page.locator(PART).count()) === 0, JSON.stringify(posts.slice(-1)));

  // The growing line at the foot never covers the column.
  await page.locator(`${L} [data-void-text-input]`).first().fill("are we really using these old chats and i never answered their questions?? ".repeat(6));
  await page.waitForTimeout(500);
  const room = await page.evaluate((L) => {
    const body = document.querySelector(`${L} [data-manager-column-body]`), slot = document.querySelector(`${L} [data-panel-slot="void"]`);
    return body && slot ? { pad: parseFloat(getComputedStyle(body).paddingBottom), slot: slot.getBoundingClientRect().height } : null;
  }, L);
  check("10. the column keeps room under it for the grown line", !!room && room.slot > 60 && room.pad >= room.slot, JSON.stringify(room));
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("ran to the end", false, String(e).slice(0, 300)); }
finally { await browser.close(); }
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
