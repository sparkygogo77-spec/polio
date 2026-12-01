#!/usr/bin/env node
/**
 * 🧩 SETPICK (J, 26 Nov 2026): "I just answered a 9 grid question which were blue red and another set but i answered
 * one and it answered all three instead of letting me choose one by one? I would prefer a better way of seeing which
 * questions i have open are associated with the ones of a chat with the icon in the corner maybe or a coordinator pane
 * housing the question above the showcase of options".
 *
 *   A. a round with three sets of three takes three separate choices: each is saved on its own, the round stays open
 *      after the first and the second, and is done only when every set has one. A plain round is as it was.
 *   B. above the options, the chat's own pane: its icon, code word and state colour, then the question whole.
 *   C. on "To look at", a round's row has a plain Open press, and the chat's icon.
 *
 *   npx next dev --webpack -p 3197     (or a build of this branch)
 *   node tests/round-sets.mjs http://localhost:3197
 *
 * Covers: src/features/agents/lanes.ts, src/features/agents/manager.ts, src/features/agents/RoundSwap.tsx, src/features/agents/AgentsManager.tsx
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3197").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const COLOURS = ["blue", "red", "green"];
const nine = COLOURS.flatMap((c) => [1, 2, 3].map((n) => ({ key: `${c}-${n}`, label: `${c} ${n}`, picture: `pics/${c}-${n}.svg`, ...(n === 1 ? { pick: true } : {}) })));
/* The round as 💭 BUBBLE wrote it on 17 Nov: nine options in one round, and three questions that name it. */
const asked = (c, answer = "") => ({ id: `chip-${c}`, order: COLOURS.indexOf(c) + 1, about: "bubble", iteration: "chips-1", question: `Which ${c} chip?`, options: [1, 2, 3].map((n) => ({ key: `${c}-${n}`, label: `${c} ${n}`, ...(n === 1 ? { pick: true } : {}) })), answer, answeredAt: answer ? "2026-11-26T00:00:00Z" : "" });

/* ---- the pure part: how the feed is read ---- */
let L = null;
try { L = await import("../src/features/agents/lanes.ts"); } catch (e) { check("lanes.ts loads", false, String(e?.message ?? e).slice(0, 160)); }
if (L) {
  const read = (round, decisions) => L.readRounds([round], decisions)[0];
  const byQuestions = read({ id: "chips-1", lane: "bubble", title: "Nine chips", pick: "blue-1", chosen: "", options: nine }, COLOURS.map((c) => asked(c)));
  check("A: nine options under three questions that name the round are three sets of three", byQuestions?.sets?.length === 3 && byQuestions.sets.every((s) => s.options.length === 3) && byQuestions.sets.map((s) => s.pick).join() === "blue-1,red-1,green-1", JSON.stringify(byQuestions?.sets?.map((s) => [s.key, s.options.length, s.pick])));
  const one = read({ id: "chips-1", lane: "bubble", title: "Nine chips", options: nine }, [asked("blue", "blue-2"), asked("red"), asked("green")]);
  check("A: one set answered leaves the round open, with two sets still to choose", one?.chosen === "" && one?.sets?.filter((s) => s.chosen).length === 1 && one.sets[0].chosen === "blue-2", JSON.stringify({ chosen: one?.chosen, sets: one?.sets?.map((s) => s.chosen) }));
  const all = read({ id: "chips-1", lane: "bubble", title: "Nine chips", options: nine }, [asked("blue", "blue-2"), asked("red", "red-1"), asked("green", "green-3")]);
  check("A: every set answered and the round is done", !!all?.chosen && all.sets?.every((s) => s.chosen), JSON.stringify(all?.chosen));
  const bySet = read({ id: "r", lane: "x", title: "By set", chosen: "red-2", options: nine.map((o) => ({ ...o, set: o.key.split("-")[0] })) });
  check("A: `set` on each option makes the sets; `chosen` naming one option counts for its own set only", bySet?.sets?.length === 3 && bySet.chosen === "" && bySet.sets.find((s) => s.key === "red")?.chosen === "red-2" && !bySet.sets.find((s) => s.key === "blue")?.chosen, JSON.stringify(bySet?.sets?.map((s) => [s.key, s.chosen])));
  const byMap = read({ id: "r", lane: "x", title: "By map", sets: COLOURS.map((c) => ({ key: c, label: `The ${c} ones`, options: [1, 2, 3].map((n) => `${c}-${n}`) })), chosen: { blue: "blue-1", red: "red-3", green: "green-2" }, options: nine });
  check("A: the round's own `sets`, and `chosen` as { set: option } for all three, is done", byMap?.sets?.[0]?.label === "The blue ones" && !!byMap.chosen && byMap.sets.map((s) => s.chosen).join() === "blue-1,red-3,green-2", JSON.stringify(byMap?.chosen));
  const plain = read({ id: "p", lane: "x", title: "Plain", chosen: "b", options: [{ key: "a", picture: "x/a.png" }, { key: "b", picture: "x/b.png", pick: true }] });
  check("A: a plain round is one set, its pick and its choice as before", plain?.sets?.length === 1 && plain.pick === "b" && plain.chosen === "b", JSON.stringify(plain));
  if (L.withSetPicks) {
    const open = read({ id: "r", lane: "x", title: "By set", options: nine.map((o) => ({ ...o, set: o.key.split("-")[0] })) });
    const two = L.withSetPicks(open, { blue: "blue-3", red: "red-1" }), three = L.withSetPicks(open, { blue: "blue-3", red: "red-1", green: "green-1" });
    check("A: J's own presses laid over the feed: two of three leaves it open, three closes it", two.chosen === "" && two.sets.filter((s) => s.chosen).length === 2 && !!three.chosen, `${two.chosen} | ${three.chosen}`);
  } else check("A: J's own presses laid over the feed: two of three leaves it open, three closes it", false, "no withSetPicks");
}

/* ---- in the Builder ---- */
const ago = (min) => new Date(Date.now() - min * 60_000).toISOString();
const uid = (n) => `local_${String(n).padStart(8, "0")}-aaaa-4bbb-8ccc-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C15 = row(15, "Coordinator 15", "work", { kind: "coordinator", lane: "coordinator-15", code: "C15", note: "Steering.", messages: [{ at: ago(3), text: "A round is up." }] });
const BUBBLE = row(31, "Bubble", "need", { code: "BUBBLE", emoji: "💭", runBy: C15.id, area: "Builder" });
const QBAR = row(32, "Qbar", "work", { code: "QBAR", emoji: "📊", runBy: C15.id, area: "Builder" });
const answers = {};
const feed = () => ({
  decisions: COLOURS.map((c) => asked(c, answers[`chip-${c}`] ?? "")),
  iterations: [
    { id: "chips-1", lane: "bubble", title: "The edit chips, nine designs: pick one per colour", at: ago(2), pick: "blue-1", chosen: "", options: nine },
    { id: "qbar-look-1", lane: "qbar", title: "Queue bar look", at: ago(30), options: ["a", "b"].map((k) => ({ key: k, label: `Bar ${k}`, picture: `pics/plain-${k}.svg`, ...(k === "a" ? { pick: true } : {}) })) },
  ],
  merges: [], checks: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C15, BUBBLE, QBAR] }],
});
const FILL = { blue: "#2456d6", red: "#c62f2f", green: "#1f9d55", plain: "#555" };
const svg = (c, n) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="${FILL[c] ?? "#888"}"/><rect x="${100 + ("123ab".indexOf(n) % 3) * 320}" y="300" width="200" height="200" fill="#fff"/></svg>`;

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
    if (method === "POST") {
      let body = {};
      try { body = JSON.parse(r.request().postData() ?? "{}"); } catch { /* not JSON */ }
      posts.push({ path: u.pathname, ...body });
      /* As the helper does: an answer is written on its question at once. */
      if (u.pathname === "/lanes/answer" && body.id) answers[body.id] = body.answer;
      return json({ ok: true, at: Date.now(), answeredAt: new Date().toISOString() });
    }
    if (u.pathname === "/lanes") return json({ feed: feed(), beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
  });
  await ctx.route("**/api/lanes/file/**", file);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: feed(), beats: [], now: Date.now() }) }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); if (!sessionStorage.getItem("sets.test")) { localStorage.removeItem("polio.manager.swapFirst"); localStorage.removeItem("polio.manager.setPicks"); sessionStorage.setItem("sets.test", "1"); } } catch {} });
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${e.message} @ ${String(e.stack).split(/\n/).slice(1, 3).join(" ")}`));
  page.setDefaultTimeout(60_000);
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
  await page.locator("[data-agents-key]").click();
  await page.waitForSelector("[data-agents-left] [data-manager-column-body]", { timeout: 20_000 });
  const shot = async (name) => { if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/${name}.png` }); };

  /* C: "To look at" for the chat: the row's Open press */
  await page.locator("[data-agents-left] [data-manager-pane]").filter({ hasText: "BUBBLE" }).locator("[data-manager-cube]").first().click({ timeout: 8000 }).catch(() => {});
  await page.waitForSelector("[data-agents-left] [data-manager-cube-page]", { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
  await shot("to-look-at");
  const rowOpen = page.locator('[data-agents-left] [data-manager-round="chips-1"] [data-manager-round-open]');
  const openSeen = await rowOpen.first().evaluate((e) => ({ words: e.textContent?.trim() ?? "", bg: getComputedStyle(e).backgroundColor, w: e.getBoundingClientRect().width })).catch(() => null);
  check("C: a round's row on To look at has a plain Open press (white, its own button)", !!openSeen && /open/i.test(openSeen.words) && /255, 255, 255/.test(openSeen.bg) && openSeen.w >= 50, JSON.stringify(openSeen));
  check("C: the row carries the chat's icon", (await page.locator('[data-agents-left] [data-manager-round="chips-1"] [data-manager-emoji]').first().textContent().catch(() => "")) === "💭");
  /* 🧩 SETPICK 3: the row is now the chat's one card; the pointer on it opens the round as its grid (a press fills the right with one picture). */
  await page.locator("[data-agents-left] [data-look-stack] [data-look-frame]").hover({ timeout: 8000 }).catch(() => {});
  await page.waitForSelector('[data-board-stage] [data-manager-slide="chips-1"]', { timeout: 10_000 }).catch(() => {});
  check("C: the pointer on the card opens that round in place of the board", (await page.locator('[data-board-stage] [data-manager-slide="chips-1"]').count()) === 1);
  await page.waitForFunction(() => { const im = [...document.querySelectorAll("[data-manager-slide-picture] img")]; return im.length >= 9 && im.every((i) => i.complete && i.naturalWidth > 0); }, null, { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(300);
  await shot("nine-open");

  /* B: the chat's pane above the options */
  const owner = await page.evaluate((id) => {
    const p = document.querySelector("[data-board-stage] [data-manager-owner]"), t = document.querySelector('[data-board-stage] [data-manager-slide="chips-1"]');
    const firstPic = document.querySelector("[data-board-stage] [data-manager-slide-picture]");
    if (!p) return null;
    const r = p.getBoundingClientRect();
    return { id: p.getAttribute("data-manager-owner"), mine: p.getAttribute("data-manager-owner") === id, state: p.getAttribute("data-manager-owner-state"), block: p.getAttribute("data-manager-block"), emoji: p.querySelector("[data-manager-emoji]")?.textContent ?? "", name: p.querySelector("[data-manager-owner-name]")?.textContent ?? "", holdsQuestion: !!t && p.contains(t), question: t?.textContent ?? "", above: !!firstPic && r.bottom <= firstPic.getBoundingClientRect().top + 1 };
  }, BUBBLE.id);
  check("B: above the options sits the chat's own pane: its icon and code word", !!owner && owner.mine && owner.emoji === "💭" && /BUBBLE/.test(owner.name), JSON.stringify(owner));
  check("B: the pane is in the chat's state colour (needs you: the red block)", !!owner && owner.state === "need" && owner.block === "ember", JSON.stringify(owner && { state: owner.state, block: owner.block }));
  check("B: the pane holds the question whole, and sits above the pictures", !!owner && owner.holdsQuestion && owner.question === "The edit chips, nine designs: pick one per colour" && owner.above, JSON.stringify(owner && { q: owner.question, above: owner.above }));

  /* A: three sets, three choices */
  const state = () => page.evaluate(() => ({
    open: !!document.querySelector('[data-board-stage] [data-manager-slide="chips-1"]'),
    sets: [...document.querySelectorAll("[data-board-stage] [data-round-set]")].map((e) => [e.getAttribute("data-round-set"), e.getAttribute("data-round-set-chosen"), e.querySelectorAll("[data-manager-slide-option]").length]),
    chosen: [...document.querySelectorAll("[data-board-stage] [data-round-chosen]")].map((e) => e.closest("[data-manager-slide-option]")?.getAttribute("data-manager-slide-option")),
  }));
  const s0 = await state();
  check("A: the nine pictures show as three sets of three, none chosen yet", s0.sets.length === 3 && s0.sets.every((x) => x[2] === 3 && !x[1]), JSON.stringify(s0.sets));
  const saved = () => posts.filter((p) => p.path === "/lanes/answer" || (p.path === "/lanes/press" && p.kind === "choose"));
  await page.locator('[data-board-stage] [data-manager-slide-choose="blue-2"]').dblclick({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(900);
  const s1 = await state();
  await shot("nine-one-chosen");
  check("A: one Choose saves one choice, for its own set only", saved().length === 1 && (saved()[0].answer ?? saved()[0].option) === "blue-2", JSON.stringify(saved()));
  check("A: after one choice the round is still open, with red and green still to choose", s1.open && s1.sets.filter((x) => x[1]).length === 1 && s1.chosen.join() === "blue-2", JSON.stringify(s1));
  await page.locator('[data-board-stage] [data-manager-slide-choose="red-3"]').dblclick().catch(() => {});
  await page.waitForTimeout(900);
  const s2 = await state();
  check("A: after two the round is still open, one set left", s2.open && s2.sets.filter((x) => x[1]).length === 2 && saved().length === 2, JSON.stringify(s2));
  await page.locator('[data-board-stage] [data-manager-slide-choose="green-1"]').dblclick().catch(() => {});
  await page.waitForTimeout(1200);
  const s3 = await state();
  check("A: the third choice is saved on its own and only then is the round done", !s3.open && saved().length === 3 && saved().map((p) => p.answer ?? p.option).join() === "blue-2,red-3,green-1", JSON.stringify({ open: s3.open, saved: saved().map((p) => p.answer ?? p.option) }));
  await shot("after-all-three");

  /* a plain round: one Choose, one press, as before */
  const before = posts.length;
  if (!(await page.locator('[data-board-stage] [data-manager-slide="qbar-look-1"]').count())) {
    await page.locator("[data-agents-left] [data-manager-back]").first().click({ timeout: 3000 }).catch(() => {});
    await page.locator("[data-agents-left] [data-manager-pane]").filter({ hasText: "QBAR" }).locator("[data-manager-cube]").first().click({ timeout: 8000 }).catch(() => {});
    await page.locator('[data-agents-left] [data-manager-open-slides="qbar-look-1"]').first().click().catch(() => {});
  }
  await page.waitForSelector('[data-board-stage] [data-manager-slide="qbar-look-1"]', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
  await shot("plain-round");
  const plainSets = await page.locator("[data-board-stage] [data-round-set]").count();
  const plainOwner = await page.locator("[data-board-stage] [data-manager-owner] [data-manager-emoji]").first().textContent().catch(() => "");
  await page.locator('[data-board-stage] [data-manager-slide-choose="b"]').dblclick().catch(() => {});
  await page.waitForTimeout(600);
  const sent = posts.slice(before).filter((p) => p.path === "/lanes/press" && p.kind === "choose");
  check("A: a plain round has no sets and one Choose sends its one press, as before", plainSets === 0 && sent.length === 1 && sent[0].target === "qbar-look-1" && sent[0].option === "b", JSON.stringify(sent));
  check("B: the plain round is under its own chat's pane too (📊)", plainOwner === "📊", String(plainOwner));
  /* A dev server's own manifest hiccup while it compiles is not the page's. */
  const real = errors.filter((e) => !/load-manifest|loadManifest/.test(e));
  check("no page errors", real.length === 0, real.slice(0, 2).join(" | "));
} catch (e) {
  check("the run finished", false, String(e?.message ?? e).slice(0, 300));
} finally { await browser.close(); }

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
