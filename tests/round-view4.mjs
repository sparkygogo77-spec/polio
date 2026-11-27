#!/usr/bin/env node
/**
 * 🧩 SETPICK 4 (coordinator 32's brief, 27 Nov 2026).
 *
 *   G (J, 27 Nov about 00:56: "the cubes should represent any question a chat has sorted by most recent first … I want
 *      every one from every coordinator routed here and none left behind and forgotten"): every open question and
 *      round is on a cube: its own chat's when that chat is in a column, else the green coordinator's; newest first;
 *      the Questions count is the sum of the cubes; a row with no chat yet says "Not started yet".
 *
 *   npx next dev --webpack -p 3197
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/round-view4.mjs http://localhost:3197
 *   (no URL: the pure checks only)
 *
 * Covers: src/features/agents/manager.ts, src/features/agents/lanes.ts, src/features/agents/inbox/inbox.ts,
 *         src/features/agents/AgentsManager.tsx, src/features/agents/RoundSwap.tsx
 */
import { existsSync } from "node:fs";

const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ago = (min) => new Date(Date.now() - min * 60_000).toISOString();
const uid = (n) => `local_${String(n).padStart(8, "0")}-aaaa-4bbb-8ccc-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C32 = row(32, "Coordinator 32", "work", { kind: "coordinator", lane: "coordinator-32", code: "C32", seat: "green", note: "Steering." });
const LINELAB = row(41, "Linelab", "need", { code: "LINELAB", emoji: "📐", runBy: C32.id, area: "Builder", messages: [{ at: ago(9), text: "Fifty line designs are up." }] });
const OLD = row(900, "Progmap", "done", { code: "PROGMAP", runBy: "C20", archived: true });
const PENDING = { id: "pending:SETPICK9", name: "Setpick 9", lane: "setpick9", state: "work", kind: "lane", code: "SETPICK9", emoji: "🧩", runBy: C32.id, note: "Started by coordinator 32.", last: "Started by coordinator 32." };
const q = (id, min, extra) => ({ id, order: 1, question: `Question ${id}?`, options: [{ key: "a", label: "Yes" }, { key: "b", label: "No" }], answer: "", asked: ago(min), ...extra });
const opt = (k, pre) => ({ key: k, label: `Design ${k}`, picture: `pics/${pre}-${k}.svg` });
const FEED = {
  decisions: [
    q("q-dead", 300, { about: "Program board", owner: uid(999) }),            /* its chat is not in the feed at all */
    q("q-old", 200, { about: "Old board", owner: OLD.id }),                  /* its chat finished and is archived */
    q("q-c32", 30, { about: "Phone", owner: C32.id, askedBy: "coordinator 32" }), /* the coordinator's own */
    q("q-line", 12, { about: "linelab" }),                                   /* LINELAB's, between its two rounds */
    q("q-closed", 5, { about: "linelab", closedAt: ago(4) }),                /* closed: not counted */
  ],
  iterations: [
    { id: "lantern-old", lane: "lantern", title: "Lantern nose", at: ago(9000), options: ["a", "b"].map((k) => opt(k, "design")) },
    { id: "linelab-new", lane: "linelab", title: "Line designs", at: ago(5), options: ["19", "49", "7", "8", "9"].map((k) => opt(k, "design")) },
    { id: "linelab-older", lane: "linelab", title: "Line colours", at: ago(20), options: ["a", "b"].map((k) => opt(k, "colour")) },
  ],
  merges: [], checks: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C32, LINELAB, OLD, PENDING] }],
};

/* ---------- G: the pure part ---------- */
try {
  const L = await import("../src/features/agents/lanes.ts");
  const M = await import("../src/features/agents/manager.ts");
  const I = await import("../src/features/agents/inbox/inbox.ts");
  const feed = L.readFeed(FEED);
  const cols = M.columnsOf(feed);
  check("G: cubesOf exists", typeof M.cubesOf === "function");
  const cubes = M.cubesOf?.(feed, cols) ?? new Map();
  const ids = (id) => (cubes.get(id) ?? []).map((a) => a.id);
  check("G1: questions of finished or unknown chats, the coordinator's own and a round of no chat sit on the green coordinator's cube, newest first", ids(C32.id).join() === "q-c32,q-old,q-dead,lantern-old", ids(C32.id).join());
  check("G2: a chat's cube holds its rounds and questions together, newest first", ids(LINELAB.id).join() === "linelab-new,q-line,linelab-older", ids(LINELAB.id).join());
  const sum = [...cubes.values()].reduce((n, l) => n + l.length, 0);
  check("G3: the Questions count is the sum of the cubes (a closed question counts nowhere)", sum === I.waitingCount(feed) && sum === 7, `${sum} vs ${I.waitingCount(feed)}`);
  const pend = feed.coordinators[0].chats.find((x) => x.id === PENDING.id);
  check("G4: a row with no chat yet says Not started yet", pend?.note === "Not started yet" && pend?.last === "Not started yet", JSON.stringify({ note: pend?.note, last: pend?.last }));
} catch (e) { check("the pure part loads", false, String(e?.message ?? e).slice(0, 200)); }

/* ---------- in the Builder ---------- */
if (BASE) {
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const svg = (name, k) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="${name === "design" ? "#2456d6" : "#1f9d55"}"/><text x="600" y="460" font-size="220" text-anchor="middle" fill="#fff" font-family="sans-serif">${k}</text></svg>`;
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
      if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
      return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
    });
    await ctx.route("**/api/lanes/file/**", file);
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); if (!sessionStorage.getItem("rv4.test")) { for (const k of ["polio.manager.swapFirst", "polio.manager.setPicks"]) localStorage.removeItem(k); sessionStorage.setItem("rv4.test", "1"); } } catch {} });
    await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`${e.message} @ ${String(e.stack).split(/\n/).slice(1, 3).join(" ")}`));
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
    await page.locator("[data-agents-key]").click();
    await page.waitForSelector("[data-agents-left] [data-manager-column-body]", { timeout: 20_000 });
    await page.waitForTimeout(800);
    const shot = async (name, sel) => { if (!process.env.SHOT) return; const e = page.locator(sel).first(); if (await e.count()) await e.screenshot({ path: `${process.env.SHOT}/${name}.png` }).catch(() => {}); };
    const L = "[data-agents-left]";
    globalThis.__rv4 = { page, posts, shot, L, check };

    /* ---------- G in the Builder ---------- */
    const g = await page.evaluate((L) => {
      const cubes = [...document.querySelectorAll(`${L} [data-manager-cube]`)].map((e) => Number(e.getAttribute("data-manager-cube")));
      const badge = Number(document.querySelector("[data-head-open='questions']")?.getAttribute("data-count") ?? NaN);
      const pend = [...document.querySelectorAll(`${L} [data-manager-pane]`)].find((p) => /SETPICK9/.test(p.textContent ?? ""));
      return { cubes, badge, pend: pend?.textContent ?? "" };
    }, L);
    const sum = g.cubes.reduce((a, b) => a + b, 0);
    check("G3: in the column, the cubes add up to the Questions count", sum === 7 && (Number.isNaN(g.badge) || g.badge === sum), JSON.stringify(g.cubes) + ` badge ${g.badge}`);
    check("G4: the not-started card says Not started yet, not who started it", /Not started yet/.test(g.pend) && !/Started by coordinator/.test(g.pend), g.pend.slice(0, 160));
    /* the coordinator's own cube, in its head row */
    await page.locator(`${L} [data-manager-column-head] [data-manager-cube], ${L} [data-manager-head] [data-manager-cube]`).first().evaluate((e) => e.click()).catch(() => {});
    await page.waitForSelector(`${L} [data-manager-cube-page="${C32.id}"]`, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(300);
    const order = await page.evaluate((L) => [...document.querySelectorAll(`${L} [data-look-thumb]`)].map((e) => e.getAttribute("data-look-thumb")), L);
    check("G1: the green coordinator's cube opens with the questions of finished chats in it, newest first", order.join() === "q-c32,q-old,q-dead,lantern-old", order.join());
    await shot("g-coordinator-cube", L);
    await page.locator(`${L} [data-manager-back]`).first().click().catch(() => {});
    await page.waitForTimeout(300);

    /* ---------- F1: the chat's line goes in the column's own box ---------- */
    const STAGE = "[data-board-stage]";
    const BOX = `${L} [data-void-text-input]`;
    await page.locator(`${L} [data-manager-pane]`).filter({ hasText: "LINELAB" }).locator("[data-manager-cube]").first().evaluate((e) => e.click()).catch(() => {});
    await page.waitForSelector(`${L} [data-look-stack]`, { timeout: 8000 }).catch(() => {});
    await page.locator(`${L} [data-look-frame]`).hover().catch(() => {});
    await page.waitForSelector(`${STAGE} [data-manager-slide="linelab-new"]`, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(500);
    const f1 = await page.evaluate(({ STAGE, BOX }) => { const b = document.querySelector(BOX); return { slide: !!document.querySelector(`${STAGE} [data-manager-slide]`), lineBox: document.querySelectorAll("[data-slide-chat]").length, to: b?.getAttribute("data-void-to") ?? "", ph: b?.getAttribute("placeholder") ?? "", chat: document.querySelector("[data-void-chat]")?.textContent ?? "" }; }, { STAGE, BOX });
    check("F1: with LINELAB's round open there is no line box under it", f1.slide && f1.lineBox === 0, JSON.stringify(f1));
    check("F1: the column's own box talks to LINELAB (its emoji and code in the box, its newest line above)", f1.to === LINELAB.id && /📐 LINELAB/.test(f1.ph) && /Fifty line designs/.test(f1.chat), JSON.stringify(f1));
    await shot("f1-column-box", L);
    await page.locator(BOX).click();
    await page.keyboard.type("make 19 thinner");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(800);
    const says = posts.filter((p) => p.path === "/lanes/press" && p.kind === "say");
    check("F1: Enter sends a say for LINELAB, tagged with its code and the round, for the coordinator to relay", says.length === 1 && says[0].target === LINELAB.id && says[0].text === `LINELAB, about "Line designs" (linelab-new): make 19 thinner`, JSON.stringify(says));
    /* ---------- F2: at most three options on screen, a ring that wraps ---------- */
    await page.locator(`${STAGE} [data-manager-slides]`).first().hover({ position: { x: 20, y: 200 } }).catch(() => {});
    await page.evaluate(() => document.activeElement?.blur?.());
    const ring = () => page.evaluate((STAGE) => {
      const r = document.querySelector(`${STAGE} [data-option-ring]`);
      const W = innerWidth, H = innerHeight;
      const seen = [...document.querySelectorAll(`${STAGE} [data-manager-slide-option]`)].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.right > 0 && b.left < W && b.bottom > 0 && b.top < H; });
      return { n: r?.getAttribute("data-option-ring") ?? "", at: r?.getAttribute("data-ring-at") ?? "", seen: seen.map((e) => e.getAttribute("data-manager-slide-option")), mid: r?.querySelector('[data-ring-pos="mid"] [data-manager-slide-option]')?.getAttribute("data-manager-slide-option") ?? "", choose: r ? r.querySelectorAll("[data-manager-slide-choose]").length : 0 };
    }, STAGE);
    const r0 = await ring();
    check("F2: five options show three at once, the first in the middle with the last and the second at its sides", r0.n === "5" && r0.seen.length === 3 && r0.mid === "19" && r0.seen.join() === "9,19,49", JSON.stringify(r0));
    check("F2: Choose stays under each option shown", r0.choose === 3, String(r0.choose));
    await page.keyboard.press("ArrowLeft"); await page.waitForTimeout(250);
    const r1 = await ring();
    check("F2: ← from the first wraps round to the last", r1.mid === "9" && r1.seen.join() === "8,9,19", JSON.stringify(r1));
    await page.keyboard.press("ArrowRight"); await page.waitForTimeout(250);
    await page.keyboard.press("5"); await page.waitForTimeout(250);
    const r2 = await ring();
    check("F2: 5 jumps to the fifth", r2.mid === "9" && r2.at === "4", JSON.stringify(r2));
    await page.locator(`${STAGE} [data-option-ring]`).hover(); await page.mouse.wheel(0, 120); await page.waitForTimeout(300);
    const r3 = await ring();
    check("F2: past the last, the wheel comes round to the first", r3.mid === "19" && r3.at === "0" && r3.seen.length === 3, JSON.stringify(r3));
    await shot("f2-options-ring", STAGE);

    /* ---------- E11: the one in view zooms and moves ---------- */
    await page.locator(`${STAGE} [data-ring-pos="mid"] [data-round-open]`).click().catch(() => {});
    await page.waitForSelector("[data-swap-stage]", { timeout: 8000 }).catch(() => {});
    const SW = "[data-swap-stage]";
    const zv = () => page.evaluate((SW) => { const s = document.querySelector(SW), p = s?.querySelector("[data-swap-pan]"); return { z: Number(s?.getAttribute("data-swap-zoom") ?? 0), t: p ? getComputedStyle(p).transform : "" }; }, SW);
    const sb = await page.locator(SW).boundingBox();
    if (sb) { await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2); await page.mouse.wheel(0, -200); await page.waitForTimeout(150); await page.mouse.wheel(0, -200); }
    await page.waitForTimeout(300);
    const e1 = await zv();
    check("E11: the wheel zooms the option in view", e1.z > 1.2, JSON.stringify(e1));
    if (sb) { await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2); await page.mouse.down(); await page.mouse.move(sb.x + sb.width / 2 + 120, sb.y + sb.height / 2 + 40, { steps: 6 }); await page.mouse.up(); }
    await page.waitForTimeout(300);
    const e2 = await zv();
    check("E11: a drag moves it", e2.t !== e1.t && e2.z === e1.z, JSON.stringify([e1.t, e2.t]));
    await shot("e11-zoomed", "[data-swap]");
    await page.keyboard.press("0"); await page.waitForTimeout(300);
    const e3 = await zv();
    check("E11: 0 puts it back to fit", e3.z === 1, JSON.stringify(e3));
    await page.keyboard.press("Escape"); await page.waitForTimeout(300);

    await page.locator("[data-manager-slides-back]").first().click().catch(() => {});
    await page.waitForTimeout(500);
    const back = await page.evaluate((BOX) => { const b = document.querySelector(BOX); return { to: b?.getAttribute("data-void-to") ?? "", ph: b?.getAttribute("placeholder") ?? "" }; }, BOX);
    check("F1: with nothing open the box is the coordinator's again", back.to === "" && /C32/.test(back.ph), JSON.stringify(back));

    /* ---------- D8: live Builder copies, the picture as the fallback ---------- */
    FEED.iterations.push(
      { id: "live-try", lane: "linelab", title: "Live cards", at: ago(0.5), live: { part: "sample" }, options: [{ key: "a", label: "Green", variant: "green", picture: "pics/design-a.svg" }, { key: "b", label: "Round", variant: "round" }, { key: "c", label: "Picture only", picture: "pics/design-c.svg" }] },
      { id: "live-absent", lane: "linelab", title: "Not in this Builder", at: ago(1), live: { part: "absent-part" }, options: ["a", "b"].map((k) => ({ key: k, label: k, variant: k, picture: `pics/colour-${k}.svg` })) },
    );
    await page.waitForFunction(() => [...document.querySelectorAll("[data-agents-left] [data-manager-pane]")].some((p) => /LINELAB/.test(p.textContent ?? "") && p.querySelector('[data-manager-cube="5"]')), null, { timeout: 15_000 }).catch(() => {});
    await page.locator(`${L} [data-manager-pane]`).filter({ hasText: "LINELAB" }).locator("[data-manager-cube]").first().evaluate((e) => e.click()).catch(() => {});
    await page.waitForSelector(`${L} [data-look-stack]`, { timeout: 8000 }).catch(() => {});
    await page.locator(`${L} [data-look-frame]`).hover().catch(() => {});
    await page.waitForSelector(`${STAGE} [data-manager-slide="live-try"]`, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(500);
    const d8 = await page.evaluate((STAGE) => ({ live: [...document.querySelectorAll(`${STAGE} [data-manager-slide-live]`)].map((e) => [e.getAttribute("data-manager-slide-live"), e.querySelector("[data-live-sample]")?.getAttribute("data-live-sample") ?? ""]), pics: [...document.querySelectorAll(`${STAGE} [data-manager-slide-picture]`)].map((e) => e.getAttribute("data-manager-slide-picture")), choose: document.querySelectorAll(`${STAGE} [data-manager-slide-choose]`).length }), STAGE);
    check("D8: a live round draws its registered part in each option's variant", JSON.stringify(d8.live) === JSON.stringify([["a", "green"], ["b", "round"]]), JSON.stringify(d8));
    check("D8: an option with no variant shows its picture, and Choose is under all three", d8.pics.join() === "c" && d8.choose === 3, JSON.stringify(d8));
    await shot("d8-live-round", STAGE);
    await page.keyboard.press("ArrowDown"); await page.waitForTimeout(600);
    const d8b = await page.evaluate((STAGE) => ({ slide: document.querySelector(`${STAGE} [data-manager-slide]`)?.getAttribute("data-manager-slide"), live: document.querySelectorAll(`${STAGE} [data-manager-slide-live]`).length, pics: document.querySelectorAll(`${STAGE} [data-manager-slide-picture]`).length }), STAGE);
    check("D8: a round naming a part this Builder does not have shows its pictures", d8b.slide === "live-absent" && d8b.live === 0 && d8b.pics === 2, JSON.stringify(d8b));
    await page.locator("[data-manager-slides-back]").first().click().catch(() => {});
    await page.waitForTimeout(400);

    if (globalThis.__rv4More) await globalThis.__rv4More();
    const real = errors.filter((e) => !/load-manifest|loadManifest/.test(e));
    check("no page errors", real.length === 0, real.slice(0, 2).join(" | "));
  } catch (e) {
    check("the run finished", false, String(e?.message ?? e).slice(0, 300));
  } finally { await browser.close(); }
}

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
