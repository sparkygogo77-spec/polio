#!/usr/bin/env node
/**
 * 🔀 SORT (J, 24 Nov 2026: "make sure questions can be sorted by chat or type or date"). Real pointer and presses.
 *
 *  1. the Questions page has three small sort keys, Chat, Type and Date; Chat is first pick;
 *  2. Chat puts each question under the chat that asked it (askedBy), Type under what it is about, Date under the
 *     day it was asked, newest day first;
 *  3. J's pick is kept: after a reload the page opens sorted the same way;
 *  4. a question closed as "Merged into …" (two chats asked the same one) shows nowhere, not even under Answered.
 *
 *   npx next dev --webpack -p 3166
 *   node tests/question-sort.mjs http://localhost:3166
 *
 * Covers: src/features/agents/inbox/InboxShelf.tsx, src/features/agents/inbox/inbox.ts
 */
import { existsSync, mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3166").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const SHOT = process.env.SHOT || "";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const MB = 1048576;
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C15 = row(5, "Coordinator 15", "work", { kind: "coordinator", lane: "coordinator-15", code: "C15", emoji: "🧭", turns: 0, note: "Steering the panel polish.", messages: [{ at: ago(3), text: "POLISH2 is building." }] });
const ORBART = row(300, "Orbart", "work", { code: "ORBART", emoji: "🌌", runBy: C15.id, area: "Blender", model: "Opus 5.5", effort: "medium", note: "Blender frames: sun in purple nebula fog for the orb.", turns: 2, steps: 64, budget: 120, contextTokens: 212000, contextPct: 41, history: [{ at: ago(301), text: "Rendered take 3 of the sun." }] });
const TWIN = row(240, "Twin", "work", { code: "TWIN", emoji: "👯", runBy: C15.id, area: "Builder", model: "Fable 5.2 high", note: "Two boards side by side.", turns: 1, steps: 20, budget: 120, contextPct: 12, history: [{ at: ago(241), text: "Type check clean." }] });
const FIT = row(360, "Fit", "done", { code: "FIT", emoji: "📐", runBy: C15.id, area: "Blender", note: "Fit the model to its frame.", turns: 1, contextPct: 63 });
const K3D = row(2900, "K3d", "need", { code: "K3D", emoji: "🧊", runBy: C15.id, area: "Blender", note: "Which key shape?", turns: 1 });
const DOCK = row(3000, "Leftdock", "park", { code: "LEFTDOCK", emoji: "⚓", runBy: C15.id, area: "Builder", note: "Parked until the panel settles.", turns: 1 });
const VOID = row(3100, "Void", "done", { code: "VOID", emoji: "⬛", runBy: C15.id, area: "Builder", note: "The black void under the messages.", turns: 1 });
const CHATS = [ORBART, TWIN, FIT, K3D, DOCK, VOID];
const FEED = {
  decisions: [{ id: "q-k3d", order: 1, about: "k3d", question: "Which key shape for the 3D keys?", options: [{ key: "a", label: "Round", picture: "pics/shot-a.svg" }, { key: "b", label: "Square", picture: "pics/shot-b.svg" }, { key: "c", label: "Bevel", picture: "pics/shot-c.svg" }], answer: "", answeredAt: "", asked: ago(50) }],
  iterations: [{ id: "void-look", lane: "void", title: "The void: which fade?", options: ["a", "b"].map((k) => ({ key: k, label: `Fade ${k}`, picture: `pics/shot-${k}.svg` })) }],
  merges: [], checks: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C15, ...CHATS] }],
};
let pcReads = 0;
const pcNow = () => {
  pcReads += 1;
  const wave = [0, 60, 20, 110, 80, 150, 120, 200, 170][pcReads % 9] * MB;
  return { ok: true, at: Date.now(), memTotal: 32 * 1024 * MB, owners: [
    { key: ORBART.id, title: "Orbart", memBytes: 700 * MB + wave, cpu: 5, startedAt: Date.now() - 40 * 60_000, kinds: [{ kind: "shell", count: 2, memBytes: 434 * MB, cpu: 4 }, { kind: "node", count: 1, memBytes: 266 * MB + wave, cpu: 1 }] },
    { key: TWIN.id, title: "Twin", memBytes: 310 * MB + wave / 2, cpu: 2, startedAt: Date.now() - 12 * 60_000, kinds: [{ kind: "node", count: 1, memBytes: 310 * MB + wave / 2, cpu: 2 }] },
    { key: VOID.id, title: "Void", memBytes: 90 * MB, cpu: 0, startedAt: Date.now() - 3 * 3600_000, kinds: [{ kind: "browser", count: 1, memBytes: 90 * MB, cpu: 0 }] },
  ] };
};
const svg = (k) => { const fill = { a: "#d33", b: "#3a3", c: "#33d" }[k] ?? "#888"; return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="${fill}"/><rect x="${100 + "abc".indexOf(k) * 300}" y="300" width="200" height="200" fill="#fff"/></svg>`; };

const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
const presses = [];
const pane = (x) => `[data-agents-left] [data-manager-pane="${x.id}"]`;
const HEAD = "[data-agents-left] [data-manager-head]";

async function open(look, motion = "no-preference") {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 }, reducedMotion: motion });
  const file = (r) => r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg((new URL(r.request().url()).pathname.match(/shot-(\w)\.svg$/) ?? [])[1]) });
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname.startsWith("/lanes/file/")) return file(r);
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json(pcNow());
    if (method === "POST") { try { presses.push({ path: u.pathname, ...JSON.parse(r.request().postData() || "{}") }); } catch {} return json({ ok: true, at: Date.now() }); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
  });
  await ctx.route("**/api/lanes/file/**", file);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.addInitScript((l) => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); if (l) localStorage.setItem("polio.manager.pcbar", l); else localStorage.removeItem("polio.manager.pcbar"); } catch {} }, look);
  /* A dev server's own badge sits bottom left over everything; the live Builder has none. */
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${e.message} @ ${String(e.stack).split(/\n/).slice(1, 4).join(" ")}`));
  page.setDefaultTimeout(60_000);
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
  await page.locator("[data-agents-key]").click();
  await page.waitForSelector(pane(ORBART), { timeout: 20_000 });
  /* the PC's cost has been read at least once */
  await page.waitForSelector(`${pane(ORBART)} [data-manager-kind]`, { timeout: 15_000 }).catch(() => {});
  return { ctx, page };
}



/* The questions for this test: two chats ask, two topics, two days, one merged and one answered. */
const day = (d, h) => new Date(Date.UTC(2026, 10, d, h)).toISOString();
FEED.decisions.push(
  { id: "q-tools-a", order: 2, about: "Unused tools", askedBy: ORBART.id, question: "Switch off the unused plugins?", options: [{ key: "a", label: "Yes" }, { key: "b", label: "No" }], answer: "", answeredAt: "", asked: day(23, 9) },
  { id: "q-tools-b", order: 3, about: "Unused tools", askedBy: TWIN.id, question: "Measure the plugins first?", options: [{ key: "a", label: "Yes" }], answer: "", answeredAt: "", asked: day(24, 10) },
  { id: "q-colour", order: 4, about: "Mark up colour", askedBy: TWIN.id, question: "Blue for a move, red for a drawing?", options: [{ key: "a", label: "Yes" }], answer: "", answeredAt: "", asked: day(24, 12) },
  { id: "q-merged", order: 5, about: "Unused tools", askedBy: ORBART.id, question: "MERGED-DUPLICATE plugins question", options: [{ key: "a", label: "Yes" }], answer: "Merged into q-tools-b", answeredAt: day(24, 13), asked: day(24, 11) },
  { id: "q-done", order: 6, about: "Mark up colour", askedBy: ORBART.id, question: "An answered one", options: [{ key: "a", label: "Yes" }], answer: "a", answeredAt: day(24, 13), asked: day(22, 8) },
);
const PAGE = '[data-inbox-page="questions"]';
const groups = (page) => page.evaluate((sel) => [...document.querySelectorAll(`${sel} [data-inbox-group]`)].map((g) => ({ who: g.getAttribute("data-inbox-group-who"), ids: [...g.querySelectorAll("[data-inbox-question], [data-inbox-card]")].map((c) => c.getAttribute("data-inbox-question") || c.getAttribute("data-inbox-card")) , text: g.innerText })), PAGE);
const has = (g, word) => g.text.includes(word);
async function openQuestions(page) {
  await page.locator('[data-head-open="questions"]').first().click();
  await page.locator('[data-inbox-tab="questions"]').first().click();
  await page.waitForSelector(PAGE, { timeout: 10_000 });
  await page.waitForTimeout(300);
}

try {
  const { ctx, page } = await open("");
  await openQuestions(page);
  const keys = await page.locator(`${PAGE} [data-inbox-sort-key]`).allTextContents();
  check("1: three sort keys, Chat, Type and Date, Chat picked first", keys.join() === "Chat,Type,Date" && (await page.locator(`${PAGE} [data-inbox-sort]`).getAttribute("data-inbox-sort")) === "chat", keys.join());

  let g = await groups(page);
  const orb = g.find((x) => /ORBART|Orbart/i.test(x.who ?? "")), twin = g.find((x) => /TWIN|Twin/i.test(x.who ?? ""));
  check("2: by chat, each question stands under the chat that asked it", !!orb && !!twin && has(orb, "Switch off the unused plugins") && has(twin, "Measure the plugins first") && has(twin, "Blue for a move") && !has(orb, "Measure the plugins"), JSON.stringify(g.map((x) => x.who)));

  await page.locator(`${PAGE} [data-inbox-sort-key="type"]`).click();
  await page.waitForTimeout(200);
  g = await groups(page);
  const tools = g.find((x) => x.who === "Unused tools"), colour = g.find((x) => x.who === "Mark up colour");
  check("2: by type, under what each is about", !!tools && !!colour && has(tools, "Switch off the unused plugins") && has(tools, "Measure the plugins first") && has(colour, "Blue for a move"), JSON.stringify(g.map((x) => x.who)));

  await page.locator(`${PAGE} [data-inbox-sort-key="date"]`).click();
  await page.waitForTimeout(200);
  g = await groups(page);
  const i24 = g.findIndex((x) => has(x, "Blue for a move")), i23 = g.findIndex((x) => has(x, "Switch off the unused plugins"));
  check("2: by date, under the day asked, newest day first, newest question first", i24 >= 0 && i23 > i24 && g[i24].text.indexOf("Blue for a move") < g[i24].text.indexOf("Measure the plugins first"), JSON.stringify(g.map((x) => [x.who, x.text.replace(/s+/g, " ").slice(0, 300)])));

  await page.reload();
  await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
  if (!(await page.locator('[data-head-open="questions"]').count())) await page.locator("[data-agents-key]").click();
  await openQuestions(page);
  check("3: after a reload the page opens sorted by date, J's last pick", (await page.locator(`${PAGE} [data-inbox-sort]`).getAttribute("data-inbox-sort")) === "date");

  const toggle = page.locator(`${PAGE} [data-inbox-answered-toggle]`);
  if (await toggle.count()) await toggle.click();
  const text = await page.locator(PAGE).innerText();
  check("4: a question merged into another shows nowhere, not even under Answered", !text.includes("MERGED-DUPLICATE") && text.includes("An answered one"), text.includes("MERGED-DUPLICATE") ? "merged one shown" : "answered list missing");
  await ctx.close();
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("ran to the end", false, String(e?.stack ?? e).slice(0, 1600));
} finally {
  await browser.close();
}
const failed = results.filter((x) => !x).length;
console.log(String.fromCharCode(10) + (results.length - failed) + "/" + results.length + " passed");
process.exit(failed ? 1 : 0);
