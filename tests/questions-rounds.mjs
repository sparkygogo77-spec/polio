#!/usr/bin/env node
/**
 * 🧩 SETPICK 2 (J, 26 Nov 2026): "are the questions in infoline not in the 14 questions and guides?" The count was the
 * written questions only; INFOLINE's two picture rounds showed only under that chat's "To look at". Asked "Count
 * picture rounds in Questions & guides too?", J pressed Yes, add them.
 *
 *   1. the Questions count (the head button, the tab, the page title) is the open written questions plus the open rounds;
 *   2. each open round is a card in the list under its chat: the chat (icon, code word, colour), the round's question,
 *      a strip of its pictures, and Open, which shows it in the round view; a choice there takes it off the list;
 *   3. Sort by Chat / Type / Date covers rounds (Type: "Picture round");
 *   4. a round already chosen is not counted or listed.
 *
 *   npx next dev --webpack -p 3197     (or a build of this branch)
 *   node tests/questions-rounds.mjs http://localhost:3197
 *
 * Covers: src/features/agents/inbox/inbox.ts, src/features/agents/inbox/InboxShelf.tsx, src/features/agents/inbox/InboxCard.tsx, src/features/agents/inbox/HeadButtons.tsx, src/features/agents/AgentsManager.tsx, src/features/agents/lanes.ts
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3197").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ago = (min) => new Date(Date.now() - min * 60_000).toISOString();
const uid = (n) => `local_${String(n).padStart(8, "0")}-aaaa-4bbb-8ccc-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C29 = row(29, "Coordinator 29", "work", { kind: "coordinator", lane: "coordinator-29", code: "C29", note: "Steering." });
const INFOLINE = row(31, "Infoline", "need", { code: "INFOLINE", emoji: "📟", runBy: C29.id, area: "Builder" });
const QBAR = row(32, "Qbar", "work", { code: "QBAR", emoji: "📊", runBy: C29.id, area: "Builder" });
const opts = (name) => ["a", "b", "c"].map((k) => ({ key: k, label: `${name} ${k}`, picture: `pics/${name}-${k}.svg`, ...(k === "a" ? { pick: true } : {}) }));
const FEED = {
  decisions: [
    { id: "q-one", order: 1, about: "qbar", question: "Which bar height?", options: [{ key: "a", label: "Thin" }, { key: "b", label: "Thick" }], answer: "", answeredAt: "", asked: ago(50) },
    { id: "q-two", order: 2, about: "infoline", question: "Keep the old line?", options: [{ key: "a", label: "Keep" }, { key: "b", label: "Drop" }], answer: "", answeredAt: "", asked: ago(40) },
    { id: "q-done", order: 3, about: "qbar", question: "Already answered?", options: [{ key: "a", label: "Yes" }], answer: "a", answeredAt: ago(5), asked: ago(60) },
  ],
  iterations: [
    { id: "infoline-line-1", lane: "infoline", title: "What the info line holds", at: ago(20), options: opts("line") },
    { id: "infoline-model-1", lane: "infoline", title: "Where the model name sits", at: ago(10), options: opts("model") },
    { id: "infoline-old", lane: "infoline", title: "An old round, chosen", at: ago(300), chosen: "b", options: opts("old") },
  ],
  merges: [], checks: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C29, INFOLINE, QBAR] }],
};

/* ---- the pure part ---- */
try {
  const L = await import("../src/features/agents/lanes.ts");
  const I = await import("../src/features/agents/inbox/inbox.ts");
  const feed = L.readFeed(FEED);
  const tab = I.shelfOf(feed, I.EMPTY).find((s) => s.key === "questions");
  check("1: the Questions tab counts the two open questions and the two open rounds: 4", tab?.count === 4, String(tab?.count));
  check("1: its newest is the newest of either (the round put up 10 minutes ago)", tab?.newest === "Where the model name sits", String(tab?.newest));
  if (I.sortAsks && I.openRounds) {
    const rounds = I.openRounds(feed), open = feed.questions.filter(L.isOpen);
    const byChat = I.sortAsks(feed, open, rounds, "chat"), info = byChat.find((g) => g.chat?.id === INFOLINE.id);
    check("2: by chat, both rounds stand under INFOLINE with its one written question", !!info && info.list.filter((x) => x.kind === "round").length === 2 && info.list.length === 3 && /INFOLINE/.test(info.who), JSON.stringify(byChat.map((g) => [g.who, g.list.map((x) => x.id)])));
    const byType = I.sortAsks(feed, open, rounds, "type"), pr = byType.find((g) => g.who === "Picture round");
    check("3: by type, the rounds are under 'Picture round'", !!pr && pr.list.length === 2 && pr.list.every((x) => x.kind === "round"), JSON.stringify(byType.map((g) => [g.who, g.list.length])));
    const byDate = I.sortAsks(feed, open, rounds, "date");
    check("3: by date, rounds and questions share the day's group, newest first", byDate.length === 1 && byDate[0].list.length === 4 && byDate[0].list[0].id === "infoline-model-1", JSON.stringify(byDate.map((g) => g.list.map((x) => x.id))));
    check("4: a round already chosen is not among them", rounds.length === 2 && !rounds.some((r) => r.id === "infoline-old"));
  } else check("2-4: rounds sort with the questions", false, "no sortAsks");
  const plain = L.readRounds(FEED.iterations)[0];
  check("2: a plain round J pressed a choice in reads as chosen at once", L.withSetPicks(plain, { "": "b" }).chosen === "b", L.withSetPicks(plain, { "": "b" }).chosen);
} catch (e) { check("the pure part loads", false, String(e?.message ?? e).slice(0, 200)); }

/* ---- in the Builder ---- */
const svg = (name, k) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="${{ line: "#2456d6", model: "#7a3fc4", old: "#555" }[name] ?? "#888"}"/><rect x="${100 + "abc".indexOf(k) * 320}" y="300" width="200" height="200" fill="#fff"/></svg>`;
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [], posts = [];
try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 }, reducedMotion: "reduce" });
  const file = (r) => { const m = new URL(r.request().url()).pathname.match(/\/(\w+)-(\w)\.svg$/) ?? []; return r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg(m[1], m[2]) }); };
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname.startsWith("/lanes/file/")) return file(r);
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") { try { posts.push({ path: u.pathname, ...JSON.parse(r.request().postData() ?? "{}") }); } catch { /* not JSON */ } return json({ ok: true, at: Date.now() }); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
  });
  await ctx.route("**/api/lanes/file/**", file);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); if (!sessionStorage.getItem("qr.test")) { for (const k of ["polio.manager.swapFirst", "polio.manager.setPicks", "polio.inbox.sort"]) localStorage.removeItem(k); sessionStorage.setItem("qr.test", "1"); } } catch {} });
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${e.message} @ ${String(e.stack).split(/\n/).slice(1, 3).join(" ")}`));
  page.setDefaultTimeout(60_000);
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
  await page.locator("[data-agents-key]").click();
  await page.waitForSelector("[data-agents-left] [data-manager-column-body]", { timeout: 20_000 });
  const shot = async (name) => { if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/${name}.png` }); };
  const openQuestions = async () => {
    if (!(await page.locator('[data-inbox-page="questions"]').count())) await page.locator('[data-head-open="questions"]').first().click({ timeout: 8000 }).catch(() => {});
    await page.waitForSelector("[data-inbox-page]", { timeout: 8000 }).catch(() => {});
    await page.locator('[data-inbox-tab="questions"]').click({ timeout: 5000 }).catch(() => {});
    await page.waitForSelector('[data-inbox-page="questions"]', { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(300);
  };
  const counts = () => page.evaluate(() => ({
    head: document.querySelector('[data-head-open="questions"]')?.getAttribute("data-count") ?? "",
    tab: document.querySelector('[data-inbox-tab="questions"]')?.getAttribute("data-inbox-count") ?? "",
    title: document.querySelector('[data-inbox-page="questions"]')?.getAttribute("aria-label") ?? "",
    questions: document.querySelectorAll('[data-inbox-page="questions"] [data-inbox-card="question"]').length,
    rounds: [...document.querySelectorAll('[data-inbox-page="questions"] [data-inbox-card="round"]')].map((e) => e.getAttribute("data-inbox-round")),
  }));

  await openQuestions();
  const c0 = await counts();
  await shot("questions-with-rounds");
  check("1: the head button, the tab and the title all say 4 (2 questions + 2 rounds)", c0.head === "4" && c0.tab === "4" && /\b4 wait on you/.test(c0.title), JSON.stringify(c0));
  check("2: both open rounds are cards in the list beside the two written questions; the chosen one is not", c0.questions === 2 && c0.rounds.length === 2 && c0.rounds.includes("infoline-line-1") && c0.rounds.includes("infoline-model-1"), JSON.stringify(c0));
  const card = await page.evaluate(() => {
    const e = document.querySelector('[data-inbox-round="infoline-model-1"]'); if (!e) return null;
    const g = e.closest("[data-inbox-group]"), q = document.querySelector('[data-inbox-card="question"]');
    const cs = getComputedStyle(e), qs = q ? getComputedStyle(q) : null;
    return { group: g?.getAttribute("data-inbox-group-who") ?? "", inGroup: g?.querySelectorAll('[data-inbox-card="round"]').length ?? 0, who: e.querySelector("[data-inbox-round-who]")?.textContent ?? "", question: e.querySelector('[data-inbox-part="question"]')?.textContent ?? "", pictures: e.querySelectorAll("[data-inbox-round-strip] img").length, open: e.querySelector("[data-inbox-round-open]")?.textContent?.trim() ?? "", border: cs.borderTopColor, sameMake: !!qs && cs.backgroundColor === qs.backgroundColor && cs.borderRadius === qs.borderRadius && cs.padding === qs.padding };
  });
  check("2: the round's card is under its chat, INFOLINE, with the other round", !!card && /INFOLINE/.test(card.group) && card.inGroup === 2, JSON.stringify(card && { group: card.group, inGroup: card.inGroup }));
  check("2: the card names the chat (icon and code word) in its state colour, and holds the round's question", !!card && card.who === "📟 INFOLINE" && card.border === "rgb(255, 77, 77)" && card.question === "Where the model name sits", JSON.stringify(card && { who: card.who, border: card.border, q: card.question }));
  check("2: the card is the same make as a question's, with a strip of its three pictures and an Open", !!card && card.sameMake && card.pictures === 3 && /open/i.test(card.open), JSON.stringify(card && { same: card.sameMake, pictures: card.pictures, open: card.open }));

  /* 3: Sort by Type */
  await page.locator('[data-inbox-sort-key="type"]').click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(300);
  const types = await page.evaluate(() => [...document.querySelectorAll('[data-inbox-page="questions"] [data-inbox-group]')].map((g) => [g.getAttribute("data-inbox-group-who"), g.querySelectorAll('[data-inbox-card="round"]').length, g.querySelectorAll('[data-inbox-card="question"]').length]));
  await shot("questions-by-type");
  check("3: sorted by Type, the two rounds stand under 'Picture round', apart from the written questions", types.some((t) => t[0] === "Picture round" && t[1] === 2 && t[2] === 0) && types.filter((t) => t[0] !== "Picture round").every((t) => t[1] === 0), JSON.stringify(types));
  await page.locator('[data-inbox-sort-key="chat"]').click({ timeout: 5000 }).catch(() => {});

  /* 2: Open shows the round in the round view; a choice there takes it off the list */
  await page.locator('[data-inbox-round-open="infoline-model-1"]').click({ timeout: 5000 }).catch(() => {});
  await page.waitForSelector('[data-board-stage] [data-manager-slide="infoline-model-1"]', { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(400);
  await shot("round-opened-from-questions");
  check("2: Open shows that round in the round view, in place of the board", (await page.locator('[data-board-stage] [data-manager-slide="infoline-model-1"]').count()) === 1 && (await page.locator('[data-board-stage] [data-manager-slide-option]').count()) === 3);
  await page.locator('[data-board-stage] [data-manager-slide-choose="b"]').dblclick({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(900);
  const sent = posts.filter((p) => p.path === "/lanes/press" && p.kind === "choose");
  check("2: the choice is saved for that round", sent.length === 1 && sent[0].target === "infoline-model-1" && sent[0].option === "b", JSON.stringify(sent));
  await page.locator("[data-board-stage] [data-manager-slides-back]").click({ timeout: 3000 }).catch(() => {});
  await openQuestions();
  const c1 = await counts();
  await shot("questions-after-choice");
  check("2: after the choice the round is off the list and the count is 3", c1.head === "3" && c1.tab === "3" && c1.rounds.length === 1 && c1.rounds[0] === "infoline-line-1" && c1.questions === 2, JSON.stringify(c1));
  const real = errors.filter((e) => !/load-manifest|loadManifest/.test(e));
  check("no page errors", real.length === 0, real.slice(0, 2).join(" | "));
} catch (e) {
  check("the run finished", false, String(e?.message ?? e).slice(0, 300));
} finally { await browser.close(); }

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
